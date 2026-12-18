import test, { afterEach, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.SESSION_SECRET = 'test-session-secret-with-at-least-32-bytes';
process.env.APP_ORIGIN = 'http://localhost:5173';

const [{ createApp }, session, bcrypt, UserModule] = await Promise.all([
  import('../src/app.js'),
  import('express-session'),
  import('bcryptjs'),
  import('../src/models/User.js'),
]);
const User = UserModule.default;
const {
  resetRegistrationTestModels,
  registrationTestAppOptions,
  withVerifiedRegistration,
} = await import('./helpers/registration.js');

class EmptyQuery {
  constructor(value) { this.value = value; }
  select() { return this; }
  populate() { return this; }
  sort() { return this; }
  limit() { return this; }
  async lean() { return this.value; }
  then(resolve, reject) { return Promise.resolve(this.value).then(resolve, reject); }
}

class EmptyDashboardModel {
  static find() { return new EmptyQuery([]); }
  static findOne() { return new EmptyQuery(null); }
  static async countDocuments() { return 0; }
}

let usersByEmail;
let usersById;
let nextId;
let createFailure;
let duplicateOnCreate;
let server;
let baseUrl;
let sessionStore;

class FakeUserModel {
  static async exists({ email }) {
    return usersByEmail.has(email) ? { _id: usersByEmail.get(email)._id } : null;
  }

  static findOne({ email }) {
    return { select: async () => usersByEmail.get(email) ?? null };
  }

  static async create(data) {
    if (createFailure) throw createFailure;
    if (duplicateOnCreate) {
      const error = new Error('Duplicate email');
      error.code = 11000;
      error.keyPattern = { email: 1 };
      throw error;
    }
    if (usersByEmail.has(data.email)) {
      const error = new Error('Duplicate email');
      error.code = 11000;
      error.keyPattern = { email: 1 };
      throw error;
    }
    const id = String(nextId++);
    const user = { emailVerified: true, ...data, _id: id, id, createdAt: new Date(), updatedAt: new Date() };
    usersByEmail.set(user.email, user);
    usersById.set(id, user);
    return user;
  }

  static async findById(id) {
    return usersById.get(String(id)) ?? null;
  }
}

beforeEach(async () => {
  resetRegistrationTestModels();
  usersByEmail = new Map();
  usersById = new Map();
  nextId = 1;
  createFailure = null;
  duplicateOnCreate = false;
  sessionStore = new session.MemoryStore();
  server = createApp({
    ...registrationTestAppOptions(),
    sessionStore,
    UserModel: FakeUserModel,
    ProductModel: EmptyDashboardModel,
    CourseModel: EmptyDashboardModel,
    CourseProgressModel: EmptyDashboardModel,
    TestAttemptModel: EmptyDashboardModel,
    PurchasedAccessModel: EmptyDashboardModel,
    OrderModel: EmptyDashboardModel,
    QuestionBankModel: EmptyDashboardModel,
    MockTestModel: EmptyDashboardModel,
    SubjectModel: EmptyDashboardModel,
    TopicModel: EmptyDashboardModel,
  });
  await new Promise((resolve) => {
    server = server.listen(0, '127.0.0.1', resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

afterEach(async () => {
  if (!server?.listening) return;
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

async function request(path, { method = 'GET', body, cookie, origin, fetchSite, verifiedRegistration = true } = {}) {
  return requestAt(baseUrl, path, { method, body, cookie, origin, fetchSite, verifiedRegistration });
}

async function requestAt(url, path, { method = 'GET', body, cookie, origin, fetchSite, forwardedProto, verifiedRegistration = true } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (cookie) headers.Cookie = cookie;
  if (origin) headers.Origin = origin;
  if (fetchSite) headers['Sec-Fetch-Site'] = fetchSite;
  if (forwardedProto) headers['X-Forwarded-Proto'] = forwardedProto;
  const requestBody = verifiedRegistration && path === '/api/auth/register' && body && typeof body === 'object'
    ? withVerifiedRegistration(body)
    : body;
  const response = await fetch(`${url}${path}`, {
    method,
    headers,
    body: requestBody === undefined ? undefined : JSON.stringify(requestBody),
  });
  const responseBody = response.status === 204 ? null : await response.json();
  const setCookie = response.headers.get('set-cookie');
  return {
    response,
    body: responseBody,
    cookie: setCookie ? setCookie.split(';')[0] : null,
    setCookie,
  };
}

function createAuthTestApp(overrides = {}) {
  return createApp({
    ...registrationTestAppOptions(),
    sessionStore: new session.MemoryStore(),
    UserModel: FakeUserModel,
    ProductModel: EmptyDashboardModel,
    CourseModel: EmptyDashboardModel,
    CourseProgressModel: EmptyDashboardModel,
    TestAttemptModel: EmptyDashboardModel,
    PurchasedAccessModel: EmptyDashboardModel,
    OrderModel: EmptyDashboardModel,
    QuestionBankModel: EmptyDashboardModel,
    MockTestModel: EmptyDashboardModel,
    SubjectModel: EmptyDashboardModel,
    TopicModel: EmptyDashboardModel,
    ...overrides,
  });
}

async function listen(app) {
  const instance = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    instance.once('listening', resolve);
    instance.once('error', reject);
  });
  return instance;
}

async function withControlledRegistrationServer(run, allowlist = ['approved@example.test']) {
  const controlledServer = await listen(createAuthTestApp({
    launchConfig: { registrationEnabled: false, paidPurchasesEnabled: false },
    stagingRestrictedRegistrationEnabled: false,
    stagingControlledRegistrationEnabled: true,
    stagingRegistrationEmailAllowlist: allowlist,
    registrationEmailVerificationEnabled: false,
    registrationOtpPepper: '',
  }));
  const url = `http://127.0.0.1:${controlledServer.address().port}`;
  try {
    return await run(url);
  } finally {
    await new Promise((resolve, reject) => controlledServer.close((error) => error ? reject(error) : resolve()));
  }
}

function sessionIdFromCookie(cookie) {
  const pair = cookie.split(';', 1)[0];
  const signedValue = decodeURIComponent(pair.slice(pair.indexOf('=') + 1));
  assert.match(signedValue, /^s:/u);
  return signedValue.slice(2).split('.')[0];
}

function readStoredSession(store, cookie) {
  return new Promise((resolve, reject) => {
    store.get(sessionIdFromCookie(cookie), (error, stored) => error ? reject(error) : resolve(stored));
  });
}

function writeStoredSession(store, cookie, value) {
  return new Promise((resolve, reject) => {
    store.set(sessionIdFromCookie(cookie), value, (error) => error ? reject(error) : resolve());
  });
}

test('registration and login create a safe profile, access dashboard, and logout', async () => {
  const registration = await request('/api/auth/register', {
    method: 'POST',
    body: { name: 'Asha Student', email: ' ASHA@example.com ', password: 'careful-study-pass-42', role: 'admin' },
  });
  assert.equal(registration.response.status, 201);
  assert.equal(registration.body.authenticated, true);
  assert.equal(registration.body.user.email, 'asha@example.com');
  assert.equal(registration.body.user.name, 'Asha Student');
  assert.equal('passwordHash' in registration.body.user, false);
  assert.equal('role' in registration.body.user, false);
  assert.match(registration.setCookie, /HttpOnly/i);
  assert.match(registration.setCookie, /SameSite=Lax/i);
  assert.equal(registration.response.headers.get('cache-control'), 'no-store');
  assert.equal(registration.response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(registration.response.headers.get('x-frame-options'), 'DENY');
  assert.equal(registration.response.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
  assert.equal(usersByEmail.get('asha@example.com').role, 'student');
  assert.equal(usersByEmail.get('asha@example.com').emailVerified, true);
  assert.equal(usersByEmail.get('asha@example.com').emailVerificationPolicy, 'required');
  assert.notEqual(usersByEmail.get('asha@example.com').passwordHash, 'careful-study-pass-42');
  assert.equal(await bcrypt.compare('careful-study-pass-42', usersByEmail.get('asha@example.com').passwordHash), true);
  assert.equal((await readStoredSession(sessionStore, registration.cookie)).studentSessionVersion, 0);

  const login = await request('/api/auth/login', {
    method: 'POST',
    body: { email: 'asha@example.com', password: 'careful-study-pass-42' },
  });
  assert.equal(login.response.status, 200);
  assert.ok(login.cookie);
  assert.equal(login.response.headers.get('cache-control'), 'no-store');
  assert.notEqual(login.cookie, registration.cookie, 'login should rotate the session identifier');
  assert.equal((await readStoredSession(sessionStore, login.cookie)).studentSessionVersion, 0);

  const profile = await request('/api/auth/me', { cookie: login.cookie });
  assert.equal(profile.response.status, 200);
  assert.equal(profile.body.user.email, 'asha@example.com');
  assert.equal(profile.response.headers.get('cache-control'), 'no-store');
  assert.equal('passwordHash' in profile.body.user, false);

  const dashboard = await request('/api/student/dashboard', { cookie: login.cookie });
  assert.equal(dashboard.response.status, 200);
  assert.equal(dashboard.body.user.email, 'asha@example.com');
  assert.equal(dashboard.response.headers.get('cache-control'), 'no-store');

  const refreshedDashboard = await request('/api/student/dashboard', { cookie: login.cookie });
  assert.equal(refreshedDashboard.response.status, 200, 'a valid session can refresh the protected dashboard');
  assert.equal(refreshedDashboard.body.user.email, 'asha@example.com');
  assert.equal(refreshedDashboard.response.headers.get('cache-control'), 'no-store');

  const logout = await request('/api/auth/logout', { method: 'POST', cookie: login.cookie });
  assert.equal(logout.response.status, 204);
  assert.equal(logout.response.headers.get('cache-control'), 'no-store');
  assert.match(logout.setCookie, /(?:Max-Age=0|Expires=Thu, 01 Jan 1970)/i, 'logout expires the browser session cookie');
  const afterLogout = await request('/api/auth/me', { cookie: login.cookie });
  assert.equal(afterLogout.response.status, 401);
  assert.equal(afterLogout.response.headers.get('cache-control'), 'no-store');
  const dashboardAfterLogout = await request('/api/student/dashboard', { cookie: login.cookie });
  assert.equal(dashboardAfterLogout.response.status, 401, 'the destroyed session cannot reopen private dashboard data');
  assert.equal(dashboardAfterLogout.response.headers.get('cache-control'), 'no-store');
});

test('shared registration fixture explicitly opens ordinary registration without opening paid purchases', () => {
  assert.deepEqual(registrationTestAppOptions().launchConfig, {
    registrationEnabled: true,
    paidPurchasesEnabled: false,
  });
});

test('registration configuration reports only safe availability flags without caching', async () => {
  const response = await request('/api/auth/registration/config');
  assert.equal(response.response.status, 200);
  assert.equal(response.response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(response.body, {
    registrationMode: 'email_verification',
    registrationAvailable: true,
    controlledRegistrationAvailable: false,
    emailVerificationRequired: true,
    invitationRequired: false,
  });
  assert.deepEqual(Object.keys(response.body).sort(), ['controlledRegistrationAvailable', 'emailVerificationRequired', 'invitationRequired', 'registrationAvailable', 'registrationMode']);
});

test('password-only registration creates an unverified student session and login remains available', async () => {
  const password = 'safe-password-only-student-2026';
  const server = await listen(createAuthTestApp({
    registrationEmailVerificationEnabled: false,
    registrationOtpPepper: '',
  }));
  const url = `http://127.0.0.1:${server.address().port}`;
  try {
    const config = await requestAt(url, '/api/auth/registration/config');
    assert.deepEqual(config.body, {
      registrationMode: 'password_only',
      registrationAvailable: true,
      controlledRegistrationAvailable: false,
      emailVerificationRequired: false,
      invitationRequired: false,
    });

    const registration = await requestAt(url, '/api/auth/register', {
      method: 'POST',
      verifiedRegistration: false,
      body: {
        name: 'Asha Student',
        email: ' ASHA@example.com ',
        password,
        role: 'admin',
        emailVerified: true,
        emailVerificationPolicy: 'required',
      },
    });
    assert.equal(registration.response.status, 201);
    assert.equal(registration.body.authenticated, true);
    assert.ok(registration.cookie);
    assert.equal(registration.body.user.email, 'asha@example.com');
    assert.equal(registration.body.user.role, undefined);
    assert.equal('passwordHash' in registration.body.user, false);
    const savedUser = usersByEmail.get('asha@example.com');
    assert.equal(savedUser.role, 'student');
    assert.equal(savedUser.emailVerified, false);
    assert.equal(savedUser.emailVerificationPolicy, 'password_only');
    assert.equal(registration.body.user.emailVerificationPolicy, undefined);
    assert.notEqual(savedUser.passwordHash, password);
    assert.equal(await bcrypt.compare(password, savedUser.passwordHash), true);

    const profile = await requestAt(url, '/api/auth/me', { cookie: registration.cookie });
    assert.equal(profile.response.status, 200);
    assert.equal(profile.body.user.email, 'asha@example.com');

    const login = await requestAt(url, '/api/auth/login', {
      method: 'POST',
      body: { email: 'asha@example.com', password },
    });
    assert.equal(login.response.status, 200);
    assert.ok(login.cookie);
    assert.equal((await requestAt(url, '/api/auth/me', { cookie: login.cookie })).response.status, 200);
    const deniedAdmin = await requestAt(url, '/api/admin/overview', { cookie: login.cookie });
    assert.equal(deniedAdmin.response.status, 401);
    const checkout = await requestAt(url, '/api/payments/orders', {
      method: 'POST', cookie: login.cookie, origin: 'http://localhost:5173',
      body: { idempotencyKey: 'password-only-checkout-1', items: [] },
    });
    assert.equal(checkout.response.status, 503);
    assert.equal(checkout.body.code, 'PUBLIC_LAUNCH_GATE_CLOSED');
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});

test('an existing student session is destroyed and its cookie cleared if the account becomes unverified', async () => {
  const registration = await request('/api/auth/register', {
    method: 'POST',
    body: { name: 'Verified Student', email: 'verified@example.com', password: 'safe-verified-student-password-2026' },
  });
  assert.equal(registration.response.status, 201);
  assert.equal(registration.body.authenticated, true);
  assert.ok(registration.cookie);

  usersByEmail.get('verified@example.com').emailVerified = false;
  const dashboard = await request('/api/student/dashboard', { cookie: registration.cookie });
  assert.equal(dashboard.response.status, 401);
  assert.deepEqual(dashboard.body, { message: 'Please log in to continue.' });
  assert.match(dashboard.setCookie, /(?:Max-Age=0|Expires=Thu, 01 Jan 1970)/i);
  const profile = await request('/api/auth/me', { cookie: registration.cookie });
  assert.equal(profile.response.status, 401);
});

test('an unverified legacy account without a policy fails closed and its restored session is invalidated', async () => {
  const registration = await request('/api/auth/register', {
    method: 'POST',
    body: { name: 'Legacy Student', email: 'legacy-unverified@example.com', password: 'safe-legacy-student-password-2026' },
  });
  assert.equal(registration.response.status, 201);
  const legacy = usersByEmail.get('legacy-unverified@example.com');
  legacy.emailVerified = false;
  delete legacy.emailVerificationPolicy;

  const dashboard = await request('/api/student/dashboard', { cookie: registration.cookie });
  assert.equal(dashboard.response.status, 401);
  assert.match(dashboard.setCookie, /(?:Max-Age=0|Expires=Thu, 01 Jan 1970)/i);
  const login = await request('/api/auth/login', {
    method: 'POST',
    body: { email: legacy.email, password: 'safe-legacy-student-password-2026' },
  });
  assert.equal(login.response.status, 401);
  assert.deepEqual(login.body, { message: 'Email or password is incorrect.' });
});

test('password-only registration keeps email verification endpoints unavailable and does not create an account by OTP', async () => {
  const server = await listen(createAuthTestApp({
    registrationEmailVerificationEnabled: false,
    registrationOtpPepper: '',
  }));
  const url = `http://127.0.0.1:${server.address().port}`;
  try {
    const requestOtp = await requestAt(url, '/api/auth/registration/request-otp', {
      method: 'POST', body: { email: 'student@example.com' },
    });
    const verifyOtp = await requestAt(url, '/api/auth/registration/verify-otp', {
      method: 'POST', body: { email: 'student@example.com', otp: '123456' },
    });
    assert.equal(requestOtp.response.status, 503);
    assert.equal(verifyOtp.response.status, 503);
    assert.equal(usersByEmail.size, 0);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});

test('password-only registration rejects duplicate email without creating a second user', async () => {
  const server = await listen(createAuthTestApp({ registrationEmailVerificationEnabled: false, registrationOtpPepper: '' }));
  const url = `http://127.0.0.1:${server.address().port}`;
  try {
    const details = { name: 'Mina Student', email: 'mina@example.com', password: 'safe-password-only-student-2026' };
    const first = await requestAt(url, '/api/auth/register', { method: 'POST', verifiedRegistration: false, body: details });
    const duplicate = await requestAt(url, '/api/auth/register', { method: 'POST', verifiedRegistration: false, body: details });
    assert.equal(first.response.status, 201);
    assert.equal(duplicate.response.status, 400);
    assert.deepEqual(duplicate.body, {
      message: 'Account creation could not be completed. Check your details or sign in if you already have an account.',
    });
    assert.equal(usersByEmail.size, 1);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});

test('controlled Staging config reports allowlist mode separately while public gates stay closed', async () => {
  await withControlledRegistrationServer(async (url) => {
    const config = await requestAt(url, '/api/auth/registration/config');
    assert.equal(config.response.status, 200);
    assert.deepEqual(config.body, {
      registrationMode: 'controlled_password_only',
      registrationAvailable: false,
      controlledRegistrationAvailable: true,
      emailVerificationRequired: false,
      invitationRequired: false,
    });
    const launchStatus = await requestAt(url, '/api/launch/status');
    assert.deepEqual(launchStatus.body, { registrationEnabled: false, paidPurchasesEnabled: false });
  });
});

test('allowlisted Staging password-only registration creates an unverified student session without admin or paid access', async () => {
  const password = 'controlled-staging-student-password-2026';
  await withControlledRegistrationServer(async (url) => {
    const registration = await requestAt(url, '/api/auth/register', {
      method: 'POST',
      verifiedRegistration: false,
      body: {
        name: 'Staging Student', email: ' APPROVED@example.test ', password, role: 'admin',
        emailVerified: true, emailVerificationPolicy: 'required',
      },
    });
    assert.equal(registration.response.status, 201);
    assert.equal(registration.body.authenticated, true);
    assert.ok(registration.cookie);
    assert.equal(registration.body.user.email, 'approved@example.test');
    assert.equal(registration.body.user.role, undefined);
    assert.equal('passwordHash' in registration.body.user, false);
    const saved = usersByEmail.get('approved@example.test');
    assert.equal(saved.role, 'student');
    assert.equal(saved.emailVerified, false);
    assert.equal(saved.emailVerificationPolicy, 'password_only');
    assert.equal(await bcrypt.compare(password, saved.passwordHash), true);
    assert.equal('entitlements' in saved, false);
    const availableProfile = await requestAt(url, '/api/auth/me', { cookie: registration.cookie });
    assert.equal(availableProfile.response.status, 200);
    assert.equal(availableProfile.body.user.email, 'approved@example.test');

    const login = await requestAt(url, '/api/auth/login', { method: 'POST', body: { email: 'approved@example.test', password } });
    assert.equal(login.response.status, 200);
    assert.ok(login.cookie);

    const deniedAdmin = await requestAt(url, '/api/admin/overview', { cookie: login.cookie });
    assert.equal(deniedAdmin.response.status, 401);
    const launchStatus = await requestAt(url, '/api/launch/status');
    assert.deepEqual(launchStatus.body, { registrationEnabled: false, paidPurchasesEnabled: false });
    const checkout = await requestAt(url, '/api/payments/orders', {
      method: 'POST', cookie: login.cookie, origin: 'http://localhost:5173',
      body: { idempotencyKey: 'controlled-checkout-1', items: [] },
    });
    assert.equal(checkout.response.status, 503);
    assert.equal(checkout.body.code, 'PUBLIC_LAUNCH_GATE_CLOSED');
  });
});

test('controlled Staging registration rejects addresses outside the allowlist without exposing the list', async () => {
  await withControlledRegistrationServer(async (url) => {
    const rejected = await requestAt(url, '/api/auth/register', {
      method: 'POST',
      verifiedRegistration: false,
      body: { name: 'Other Student', email: 'not-approved@example.test', password: 'controlled-staging-student-password-2026' },
    });
    assert.equal(rejected.response.status, 400);
    assert.deepEqual(rejected.body, {
      message: 'Account creation could not be completed. Check your details or sign in if you already have an account.',
    });
    assert.equal(usersByEmail.size, 0);
    assert.equal(JSON.stringify(rejected.body).includes('approved@example.test'), false);
  });
});

test('controlled Staging registration rejects duplicates and invalid passwords', async () => {
  await withControlledRegistrationServer(async (url) => {
    const invalidPassword = await requestAt(url, '/api/auth/register', {
      method: 'POST',
      verifiedRegistration: false,
      body: { name: 'Approved Student', email: 'approved@example.test', password: 'short' },
    });
    assert.equal(invalidPassword.response.status, 400);
    assert.deepEqual(invalidPassword.body, { message: 'Password must be at least 12 characters.' });
    assert.equal(usersByEmail.size, 0);

    const details = { name: 'Approved Student', email: 'approved@example.test', password: 'controlled-staging-student-password-2026' };
    const first = await requestAt(url, '/api/auth/register', { method: 'POST', verifiedRegistration: false, body: details });
    const duplicate = await requestAt(url, '/api/auth/register', { method: 'POST', verifiedRegistration: false, body: details });
    assert.equal(first.response.status, 201);
    assert.equal(duplicate.response.status, 400);
    assert.equal(usersByEmail.size, 1);
  });
});

test('closed public launch gates block only new registration and leave login, profile, logout, and safe launch status available', async () => {
  const existingPassword = 'existing-student-account-password-42';
  const gatedSessionStore = new session.MemoryStore();
  const existingUser = await FakeUserModel.create({
    name: 'Existing Student',
    email: 'existing.student@example.com',
    passwordHash: await bcrypt.hash(existingPassword, 10),
    role: 'student',
    studentSessionVersion: 5,
    passwordResetOtpHash: 'private-otp-hmac-digest',
    passwordResetOtpExpiresAt: new Date(),
    passwordResetOtpAttempts: 2,
    passwordResetOtpLastSentAt: new Date(),
    passwordResetOtpResendWindowStartedAt: new Date(),
    passwordResetOtpResendCount: 3,
  });
  const gatedServer = await listen(createAuthTestApp({
    sessionStore: gatedSessionStore,
    launchConfig: { registrationEnabled: false, paidPurchasesEnabled: false },
  }));
  const gatedUrl = `http://127.0.0.1:${gatedServer.address().port}`;
  try {
    const status = await requestAt(gatedUrl, '/api/launch/status');
    assert.equal(status.response.status, 200);
    assert.equal(status.response.headers.get('cache-control'), 'no-store');
    assert.deepEqual(status.body, { registrationEnabled: false, paidPurchasesEnabled: false });
    assert.deepEqual(Object.keys(status.body).sort(), ['paidPurchasesEnabled', 'registrationEnabled']);

    const registration = await requestAt(gatedUrl, '/api/auth/register', {
      method: 'POST',
      body: { name: 'New Student', email: 'new.student@example.com', password: 'new-student-password-42' },
    });
    assert.equal(registration.response.status, 503);
    assert.equal(registration.body.code, 'PUBLIC_LAUNCH_GATE_CLOSED');
    assert.equal(usersByEmail.has('new.student@example.com'), false);

    const login = await requestAt(gatedUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: existingUser.email, password: existingPassword },
    });
    assert.equal(login.response.status, 200);
    assert.ok(login.cookie);
    assert.equal((await readStoredSession(gatedSessionStore, login.cookie)).studentSessionVersion, 5);

    const profile = await requestAt(gatedUrl, '/api/auth/me', { cookie: login.cookie });
    assert.equal(profile.response.status, 200);
    assert.equal(profile.body.user.email, existingUser.email);
    const serializedProfile = JSON.stringify(profile.body);
    for (const sensitiveValue of ['private-otp-hmac-digest', 'passwordResetOtpExpiresAt', 'passwordResetOtpAttempts', 'passwordResetOtpLastSentAt', 'passwordResetOtpResendWindowStartedAt', 'passwordResetOtpResendCount', 'studentSessionVersion']) {
      assert.equal(serializedProfile.includes(sensitiveValue), false, `${sensitiveValue} must not appear in the profile response`);
    }

    const logout = await requestAt(gatedUrl, '/api/auth/logout', { method: 'POST', cookie: login.cookie });
    assert.equal(logout.response.status, 204);
    const afterLogout = await requestAt(gatedUrl, '/api/auth/me', { cookie: login.cookie });
    assert.equal(afterLogout.response.status, 401);
  } finally {
    await new Promise((resolve, reject) => gatedServer.close((error) => error ? reject(error) : resolve()));
  }
});

test('legacy student sessions without a version remain valid; incrementing the user version rejects old sessions', async () => {
  const legacyStore = new session.MemoryStore();
  const legacyUser = await FakeUserModel.create({
    name: 'Legacy Student',
    email: 'legacy.student@example.com',
    passwordHash: await bcrypt.hash('legacy-student-password-42', 10),
    role: 'student',
  });
  const legacyServer = await listen(createAuthTestApp({ sessionStore: legacyStore }));
  const legacyUrl = `http://127.0.0.1:${legacyServer.address().port}`;
  try {
    const login = await requestAt(legacyUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: legacyUser.email, password: 'legacy-student-password-42' },
    });
    assert.equal(login.response.status, 200);
    const originalSession = await readStoredSession(legacyStore, login.cookie);
    assert.equal(originalSession.studentSessionVersion, 0, 'missing database versions are treated as version zero on login');

    delete originalSession.studentSessionVersion;
    await writeStoredSession(legacyStore, login.cookie, originalSession);
    const legacyProfile = await requestAt(legacyUrl, '/api/auth/me', { cookie: login.cookie });
    assert.equal(legacyProfile.response.status, 200, 'sessions created before versioning remain valid at version zero');
    assert.equal(legacyUser.studentSessionVersion, undefined, 'the legacy user record does not need a migration');

    legacyUser.studentSessionVersion = 1;
    const staleProfile = await requestAt(legacyUrl, '/api/auth/me', { cookie: login.cookie });
    assert.equal(staleProfile.response.status, 401, 'version increment invalidates the prior student session');
    assert.match(staleProfile.setCookie, /(?:Max-Age=0|Expires=Thu, 01 Jan 1970)/i);

    const refreshedLogin = await requestAt(legacyUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: legacyUser.email, password: 'legacy-student-password-42' },
    });
    assert.equal(refreshedLogin.response.status, 200);
    assert.equal((await readStoredSession(legacyStore, refreshedLogin.cookie)).studentSessionVersion, 1);
    assert.equal((await requestAt(legacyUrl, '/api/auth/me', { cookie: refreshedLogin.cookie })).response.status, 200);
  } finally {
    await new Promise((resolve, reject) => legacyServer.close((error) => error ? reject(error) : resolve()));
  }
});

test('student session and password-reset fields are hidden from Mongoose serialization', () => {
  const resetFieldNames = [
    'passwordResetOtpHash',
    'passwordResetOtpExpiresAt',
    'passwordResetOtpActivationConfirmed',
    'passwordResetOtpAttempts',
    'passwordResetOtpLastSentAt',
    'passwordResetOtpResendWindowStartedAt',
    'passwordResetOtpResendCount',
  ];
  assert.equal(User.schema.path('studentSessionVersion').options.default, 0);
  assert.equal(User.schema.path('studentSessionVersion').options.select, false);
  assert.equal(new User({}).studentSessionVersion, 0);
  for (const field of resetFieldNames) assert.equal(User.schema.path(field).options.select, false);

  const user = new User({
    name: 'Serialized Student',
    email: 'serialized@example.com',
    passwordHash: 'private-password-hash',
    studentSessionVersion: 9,
    passwordResetOtpHash: 'private-otp-hmac-digest',
    passwordResetOtpExpiresAt: new Date(),
    passwordResetOtpActivationConfirmed: true,
    passwordResetOtpAttempts: 2,
    passwordResetOtpLastSentAt: new Date(),
    passwordResetOtpResendWindowStartedAt: new Date(),
    passwordResetOtpResendCount: 3,
  });
  const serialized = user.toJSON();
  for (const field of ['studentSessionVersion', ...resetFieldNames, 'passwordHash']) {
    assert.equal(Object.hasOwn(serialized, field), false, `${field} must not serialize`);
  }
});

test('all authentication mutation routes reject an untrusted Origin before processing', async () => {
  const requests = [
    ['/api/auth/login', { email: 'student@example.test', password: 'incorrect-password' }],
    ['/api/auth/register', { email: 'student@example.test', name: 'Test Student', password: 'safe-student-password-2026' }],
    ['/api/auth/logout', {}],
    ['/api/auth/password-reset/request', { email: 'student@example.test' }],
    ['/api/auth/registration/request-otp', { email: 'student@example.test' }],
  ];

  for (const [path, body] of requests) {
    const result = await request(path, {
      method: 'POST',
      body,
      origin: 'https://attacker.example',
      fetchSite: 'same-origin',
    });
    assert.equal(result.response.status, 403, path);
    assert.deepEqual(result.body, { message: 'This request origin is not allowed.' }, path);
    assert.equal(result.cookie, null, path);
  }
});
test('Secure student cookies are emitted behind Railway’s trusted HTTPS proxy and persist across profile refresh', async () => {
  const details = { name: 'Asha Student', email: 'asha@example.com', password: 'careful-study-pass-42' };
  const registration = await request('/api/auth/register', { method: 'POST', body: details });
  assert.equal(registration.response.status, 201);

  const untrustedServer = await listen(createAuthTestApp({ secureCookies: true, trustProxy: false }));
  const untrustedUrl = `http://127.0.0.1:${untrustedServer.address().port}`;
  try {
    const missingProxyTrust = await requestAt(untrustedUrl, '/api/auth/login', {
      method: 'POST', body: { email: details.email, password: details.password }, forwardedProto: 'https',
    });
    assert.equal(missingProxyTrust.response.status, 200);
    assert.equal(missingProxyTrust.setCookie, null, 'express-session omits Secure cookies when the HTTPS proxy is not trusted');
  } finally {
    await new Promise((resolve, reject) => untrustedServer.close((error) => error ? reject(error) : resolve()));
  }

  const trustedServer = await listen(createAuthTestApp({ secureCookies: true, trustProxy: 1 }));
  const trustedUrl = `http://127.0.0.1:${trustedServer.address().port}`;
  try {
    const login = await requestAt(trustedUrl, '/api/auth/login', {
      method: 'POST', body: { email: details.email, password: details.password }, forwardedProto: 'https',
    });
    assert.equal(login.response.status, 200);
    assert.ok(login.cookie);
    assert.match(login.setCookie, /HttpOnly/i);
    assert.match(login.setCookie, /Secure/i);
    assert.match(login.setCookie, /SameSite=Lax/i);
    assert.match(login.setCookie, /Path=\//i);
    assert.doesNotMatch(login.setCookie, /Domain=/i);

    const profile = await requestAt(trustedUrl, '/api/auth/me', { cookie: login.cookie, forwardedProto: 'https' });
    assert.equal(profile.response.status, 200);
    assert.equal(profile.body.user.email, details.email);

    const refreshedDashboard = await requestAt(trustedUrl, '/api/student/dashboard', { cookie: login.cookie, forwardedProto: 'https' });
    assert.equal(refreshedDashboard.response.status, 200);
    assert.equal(refreshedDashboard.body.user.email, details.email);
  } finally {
    await new Promise((resolve, reject) => trustedServer.close((error) => error ? reject(error) : resolve()));
  }
});

test('invalid credentials return the same safe authentication error', async () => {
  await request('/api/auth/register', {
    method: 'POST',
    body: { name: 'Riya Student', email: 'riya@example.com', password: 'learning-safely-123' },
  });
  const wrongPassword = await request('/api/auth/login', {
    method: 'POST',
    body: { email: 'riya@example.com', password: 'incorrect-password-123' },
  });
  const unknownEmail = await request('/api/auth/login', {
    method: 'POST',
    body: { email: 'nobody@example.com', password: 'incorrect-password-123' },
  });
  assert.equal(wrongPassword.response.status, 401);
  assert.deepEqual(wrongPassword.body, { message: 'Email or password is incorrect.' });
  assert.deepEqual(unknownEmail.body, wrongPassword.body);
});

test('duplicate registration is rejected with the safe login instruction', async () => {
  const details = { name: 'Devika Student', email: 'devika@example.com', password: 'student-nursing-pass-3' };
  const first = await request('/api/auth/register', { method: 'POST', body: details });
  const duplicate = await request('/api/auth/register', { method: 'POST', body: details });
  assert.equal(first.response.status, 201);
  assert.equal(duplicate.response.status, 400);
  assert.equal(duplicate.body.message, 'The email verification could not be completed. Request a new code and try again.');
  assert.equal(usersByEmail.size, 1);
  assert.equal('passwordHash' in duplicate.body, false);
});

test('the MongoDB duplicate-key race path returns a safe registration error', async () => {
  duplicateOnCreate = true;
  const result = await request('/api/auth/register', {
    method: 'POST',
    body: { name: 'Devika Student', email: 'devika@example.com', password: 'student-nursing-pass-3' },
  });
  assert.equal(result.response.status, 400);
  assert.deepEqual(result.body, { message: 'The email verification could not be completed. Request a new code and try again.' });
  assert.equal(usersByEmail.size, 0);
});

test('profile and student-only routes reject unauthenticated requests', async () => {
  const profile = await request('/api/auth/me');
  const dashboard = await request('/api/student/dashboard');
  assert.equal(profile.response.status, 401);
  assert.equal(dashboard.response.status, 401);
  assert.equal(profile.response.headers.get('cache-control'), 'no-store');
  assert.equal(dashboard.response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(profile.body, { message: 'Please log in to continue.' });
  assert.deepEqual(dashboard.body, profile.body);
});

test('registration gives safe, specific validation messages and identifies missing fields', async () => {
  const badEmail = await request('/api/auth/register', {
    method: 'POST',
    body: { name: 'Mina Student', email: 'invalid', password: 'nursing-student-pass-4' },
  });
  const shortPassword = await request('/api/auth/register', {
    method: 'POST',
    body: { name: 'Mina Student', email: 'mina@example.com', password: 'short' },
  });
  const longPassword = await request('/api/auth/register', {
    method: 'POST',
    body: { name: 'Mina Student', email: 'long@example.com', password: '🩺'.repeat(19) },
  });
  const missing = await request('/api/auth/register', {
    method: 'POST',
    body: { name: 'Mina Student', password: 'nursing-student-pass-4' },
  });
  const allMissing = await request('/api/auth/register', { method: 'POST', body: {} });

  assert.equal(badEmail.response.status, 400);
  assert.deepEqual(badEmail.body, { message: 'Please enter a valid email address.' });
  assert.equal(shortPassword.response.status, 400);
  assert.deepEqual(shortPassword.body, { message: 'Password must be at least 12 characters.' });
  assert.equal(longPassword.response.status, 400);
  assert.deepEqual(longPassword.body, { message: 'Password must be no more than 72 UTF-8 bytes.' });
  assert.equal(missing.response.status, 400);
  assert.deepEqual(missing.body, { message: 'Missing required fields: email address.' });
  assert.equal(allMissing.response.status, 400);
  assert.deepEqual(allMissing.body, { message: 'Missing required fields: name, email address, password.' });
  assert.equal(usersByEmail.size, 0);
});

test('unexpected registration errors return only the generic safe message', async () => {
  createFailure = new Error('MongoServerError: confidential database detail');
  const result = await request('/api/auth/register', {
    method: 'POST',
    body: { name: 'Nisha Student', email: 'nisha@example.com', password: 'nursing-student-pass-4' },
  });
  assert.equal(result.response.status, 500);
  assert.deepEqual(result.body, { message: 'Something went wrong. Please try again later.' });
  assert.equal(JSON.stringify(result.body).includes('confidential'), false);
  assert.equal('stack' in result.body, false);
});

test('the user email field is protected by a unique MongoDB index', () => {
  assert.equal(User.schema.path('email').options.unique, true);
  assert.ok(User.schema.indexes().some(([fields, options]) => fields.email === 1 && options.unique === true));
  assert.equal(User.schema.path('adminUsername').options.unique, true);
  assert.equal(User.schema.path('adminUsername').options.sparse, true);
  assert.ok(User.schema.indexes().some(([fields, options]) => fields.adminUsername === 1 && options.unique === true && options.sparse === true));
});

test('account mutation routes reject requests from a different origin', async () => {
  const result = await request('/api/auth/register', {
    method: 'POST',
    origin: 'https://untrusted.example',
    body: { name: 'Sara Student', email: 'sara@example.com', password: 'nursing-student-pass-5' },
  });
  assert.equal(result.response.status, 403);
  assert.deepEqual(result.body, { message: 'This request origin is not allowed.' });
  assert.equal(usersByEmail.size, 0);
});

test('account mutation routes reject cross-site browser requests even when Origin is missing', async () => {
  const result = await request('/api/auth/register', {
    method: 'POST',
    fetchSite: 'cross-site',
    body: { name: 'Sara Student', email: 'sara@example.com', password: 'nursing-student-pass-5' },
  });
  assert.equal(result.response.status, 403);
  assert.deepEqual(result.body, { message: 'This request origin is not allowed.' });
  assert.equal(usersByEmail.size, 0);
});

test('registration endpoint applies its per-IP request limit', async () => {
  let lastResponse;
  for (let index = 0; index < 21; index += 1) {
    lastResponse = await request('/api/auth/register', {
      method: 'POST',
      body: { name: 'A', email: `invalid-${index}@example.com`, password: 'safe-student-password-2026' },
    });
    if (index < 20) assert.equal(lastResponse.response.status, 400);
  }
  assert.equal(lastResponse.response.status, 429);
  assert.ok(Number(lastResponse.response.headers.get('retry-after')) > 0);
  assert.equal(usersByEmail.size, 0);
});
