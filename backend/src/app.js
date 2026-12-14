import express from 'express';
import session from 'express-session';
import User from './models/User.js';
import Exam from './models/Exam.js';
import AcademicProgram from './models/AcademicProgram.js';
import AcademicSemester from './models/AcademicSemester.js';
import Subject from './models/Subject.js';
import Topic from './models/Topic.js';
import Chapter from './models/Chapter.js';
import StudyMaterial from './models/StudyMaterial.js';
import Course from './models/Course.js';
import QuestionBank from './models/QuestionBank.js';
import MockTest from './models/MockTest.js';
import TestAttempt from './models/TestAttempt.js';
import Order from './models/Order.js';
import PurchasedAccess from './models/PurchasedAccess.js';
import PaymentWebhookEvent from './models/PaymentWebhookEvent.js';
import PaymentRefund from './models/PaymentRefund.js';
import PasswordResetRateLimit from './models/PasswordResetRateLimit.js';
import RegistrationVerificationChallenge from './models/RegistrationVerificationChallenge.js';
import EmailDeliveryOutbox from './models/EmailDeliveryOutbox.js';
import ProductAccessRevocation from './models/ProductAccessRevocation.js';
import CourseProgress from './models/CourseProgress.js';
import { env } from './config/env.js';
import { createAdminRoutes } from './routes/admin.routes.js';
import { createAuthRoutes } from './routes/auth.routes.js';
import { createCatalogRoutes } from './routes/catalog.routes.js';
import healthRoutes from './routes/health.routes.js';
import { createStudentRoutes } from './routes/student.routes.js';
import { createPracticeRoutes } from './routes/practice.routes.js';
import { createCourseRoutes } from './routes/course.routes.js';
import { createStudentCourseRoutes } from './routes/student-courses.routes.js';
import { createPaymentRoutes } from './routes/payment.routes.js';
import { createRazorpayGateway } from './services/razorpayGateway.js';
import { createResendEmailProvider } from './services/emailProvider.js';
import { createEmailDeliveryOutbox } from './services/emailDeliveryOutbox.js';

export function createApp({
  sessionStore,
  UserModel = User,
  ExamModel = Exam,
  AcademicProgramModel: providedAcademicProgramModel,
  AcademicSemesterModel: providedAcademicSemesterModel,
  SubjectModel = Subject,
  TopicModel = Topic,
  ChapterModel = Chapter,
  ProductModel = StudyMaterial,
  CourseModel = Course,
  QuestionBankModel = QuestionBank,
  MockTestModel = MockTest,
  TestAttemptModel = TestAttempt,
  OrderModel = Order,
  PurchasedAccessModel = PurchasedAccess,
  WebhookEventModel = PaymentWebhookEvent,
  RefundModel = PaymentRefund,
  PasswordResetRateLimitModel = PasswordResetRateLimit,
  RegistrationVerificationChallengeModel = RegistrationVerificationChallenge,
  EmailOutboxModel = EmailDeliveryOutbox,
  ProductAccessRevocationModel = ProductAccessRevocation,
  emailOutbox,
  CourseProgressModel = CourseProgress,
  privateStorageOrigin = env.privateStorageOrigin,
  privateStorageDir = env.privateStorageDir,
  privateAssetFetch = globalThis.fetch,
  backgroundTaskScheduler,
  trustProxy = env.trustProxy,
  secureCookies = env.secureCookies,
  launchConfig = {
    registrationEnabled: env.publicRegistrationEnabled,
    paidPurchasesEnabled: env.paidPurchasesEnabled,
  },
  passwordResetEmailEnabled = env.passwordResetEmailEnabled,
  passwordResetOtpPepper = env.passwordResetOtpPepper,
  passwordResetEmailProvider,
  passwordResetRateLimitSecret = env.sessionSecret,
  passwordResetNow,
  registrationEmailVerificationEnabled = env.registrationEmailVerificationEnabled,
  stagingRestrictedRegistrationEnabled = env.stagingRestrictedRegistrationEnabled,
  stagingControlledRegistrationEnabled = env.stagingControlledRegistrationEnabled,
  stagingRegistrationEmailAllowlist = env.stagingRegistrationEmailAllowlist,
  stagingRegistrationInvitationTtlMinutes = env.stagingRegistrationInvitationTtlMinutes,
  registrationOtpPepper = env.registrationOtpPepper,
  registrationNow,
  registrationEmailProvider,
  paymentConfig = {
    keyId: env.razorpayKeyId,
    keySecret: env.razorpayKeySecret,
    webhookSecret: env.razorpayWebhookSecret,
    mode: env.razorpayMode,
  },
  paymentGateway,
} = {}) {
  const AcademicProgramModel = providedAcademicProgramModel ?? (ExamModel === Exam ? AcademicProgram : undefined);
  const AcademicSemesterModel = providedAcademicSemesterModel ?? (ExamModel === Exam ? AcademicSemester : undefined);
  if (!sessionStore && env.nodeEnv === 'test') sessionStore = new session.MemoryStore();
  if (!sessionStore) throw new Error('A persistent session store is required outside tests.');
  const effectiveEmailProvider = registrationEmailProvider ?? passwordResetEmailProvider ?? createResendEmailProvider({
    apiKey: env.resendApiKey,
    from: env.passwordResetFromEmail,
  });
  const effectiveEmailOutbox = emailOutbox ?? createEmailDeliveryOutbox({
    OutboxModel: EmailOutboxModel,
    UserModel,
    ChallengeModel: RegistrationVerificationChallengeModel,
    emailProvider: effectiveEmailProvider,
    passwordResetEmailProvider: passwordResetEmailProvider ?? effectiveEmailProvider,
    registrationEmailProvider: registrationEmailProvider ?? effectiveEmailProvider,
    passwordResetOtpPepper,
    registrationOtpPepper,
    passwordResetEmailEnabled,
    registrationEmailVerificationEnabled,
    registrationEnabled: launchConfig.registrationEnabled === true,
    stagingRestrictedRegistrationEnabled,
    now: passwordResetNow ?? registrationNow,
    scheduler: backgroundTaskScheduler,
  });

  const app = express();
  app.locals.emailOutbox = effectiveEmailOutbox;
  app.disable('x-powered-by');
  if (trustProxy) app.set('trust proxy', trustProxy);
  app.use((_request, response, next) => {
    response.set('X-Content-Type-Options', 'nosniff');
    response.set('X-Frame-Options', 'DENY');
    response.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    response.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (env.nodeEnv === 'production') response.set('Strict-Transport-Security', 'max-age=31536000');
    next();
  });
  app.use(express.json({
    limit: '1mb',
    verify(request, _response, buffer) {
      if (request.originalUrl?.split('?')[0] === '/api/payments/webhook') request.rawBody = Buffer.from(buffer);
    },
  }));
  app.get('/api/launch/status', (_request, response) => {
    response.set('Cache-Control', 'no-store');
    return response.status(200).json({
      registrationEnabled: launchConfig.registrationEnabled === true,
      paidPurchasesEnabled: launchConfig.paidPurchasesEnabled === true,
    });
  });
  app.use('/api/health', healthRoutes);
  const sessionOptions = {
    secret: env.sessionSecret,
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
      httpOnly: true,
      secure: secureCookies,
      sameSite: 'lax',
      maxAge: env.sessionMaxAgeMs,
      path: '/',
    },
  };
  const studentSession = session({ ...sessionOptions, name: env.sessionCookieName });
  const adminSession = session({ ...sessionOptions, name: env.adminSessionCookieName });

  app.use('/api/auth', (_request, response, next) => {
    response.set('Cache-Control', 'no-store');
    next();
  }, studentSession, createAuthRoutes({
    UserModel,
    PasswordResetRateLimitModel,
    registrationEnabled: launchConfig.registrationEnabled === true,
    stagingRestrictedRegistrationEnabled,
    stagingControlledRegistrationEnabled,
    stagingRegistrationEmailAllowlist,
    stagingRegistrationInvitationTtlMinutes,
    registrationEmailVerificationEnabled,
    registrationOtpPepper,
    RegistrationVerificationChallengeModel,
    emailOutbox: effectiveEmailOutbox,
    registrationNow,
    passwordResetEmailEnabled,
    passwordResetOtpPepper,
    passwordResetEmailProvider: effectiveEmailProvider,
    registrationEmailProvider: effectiveEmailProvider,
    passwordResetRateLimitSecret,
    passwordResetNow,
    backgroundTaskScheduler,
  }));
  const practiceModels = { UserModel, QuestionBankModel, MockTestModel, ProductModel, PurchasedAccessModel, OrderModel, ProductAccessRevocationModel, TestAttemptModel, ExamModel, AcademicProgramModel, AcademicSemesterModel, SubjectModel, TopicModel, ChapterModel };
  app.use('/api/student/practice', (_request, response, next) => {
    response.set('Cache-Control', 'no-store');
    next();
  }, studentSession, createPracticeRoutes(practiceModels));
  const courseModels = { CourseModel, ProductModel, ExamModel, AcademicProgramModel, AcademicSemesterModel, SubjectModel, CourseProgressModel, PurchasedAccessModel, OrderModel, ProductAccessRevocationModel };
  app.use('/api/student/courses', (_request, response, next) => {
    response.set('Cache-Control', 'no-store');
    next();
  }, studentSession, createStudentCourseRoutes({ UserModel, ...courseModels }));
  app.use('/api/student', (_request, response, next) => {
    response.set('Cache-Control', 'no-store');
    next();
  }, studentSession, createStudentRoutes({
    UserModel,
    ProductModel,
    CourseModel,
    CourseProgressModel,
    TestAttemptModel,
    PurchasedAccessModel,
    OrderModel,
    ProductAccessRevocationModel,
    QuestionBankModel,
    MockTestModel,
    SubjectModel,
    TopicModel,
    privateStorageOrigin,
    privateStorageDir,
    assetFetch: privateAssetFetch,
  }));
  app.use('/api/payments', (_request, response, next) => {
    response.set('Cache-Control', 'no-store');
    next();
  }, studentSession, createPaymentRoutes({
    UserModel,
    OrderModel,
    ProductModel,
    CourseModel,
    SubjectModel,
    AcademicProgramModel,
    AcademicSemesterModel,
    PurchasedAccessModel,
    WebhookEventModel,
    RefundModel,
    ProductAccessRevocationModel,
    paymentConfig,
    paidPurchasesEnabled: launchConfig.paidPurchasesEnabled === true,
    gateway: paymentGateway ?? createRazorpayGateway({ keyId: paymentConfig.keyId, keySecret: paymentConfig.keySecret }),
  }));
  const catalogueModels = { ProductModel, ExamModel, AcademicProgramModel, AcademicSemesterModel, SubjectModel, ChapterModel, TopicModel, CourseModel, QuestionBankModel, MockTestModel, TestAttemptModel };
  app.use('/api/courses', createCourseRoutes(courseModels));
  app.use('/api', createCatalogRoutes(catalogueModels));
  app.use('/api/admin', (_request, response, next) => {
    response.set('Cache-Control', 'no-store');
    next();
  }, adminSession, createAdminRoutes({
    UserModel,
    OrderModel,
    PurchasedAccessModel,
    ProductAccessRevocationModel,
    RefundModel,
    CourseProgressModel,
    RegistrationVerificationChallengeModel,
    PasswordResetRateLimitModel,
    stagingRestrictedRegistrationEnabled,
    stagingRegistrationInvitationTtlMinutes,
    stagingRegistrationNow: registrationNow,
    passwordResetRateLimitSecret,
    privateStorageDir,
    ...catalogueModels,
  }));

  app.use((error, _request, response, next) => {
    if (response.headersSent) return next(error);
    if (error?.type === 'entity.parse.failed') {
      return response.status(400).json({ message: 'Request body must contain valid JSON.' });
    }
    if (Number.isInteger(error?.status) && error.status >= 400 && error.status < 500) {
      return response.status(error.status).json({ message: error.message || 'The request could not be completed.' });
    }
    console.error('Unhandled API error:', error?.name ?? 'UnknownError');
    return response.status(500).json({ message: 'Something went wrong. Please try again later.' });
  });

  return app;
}


