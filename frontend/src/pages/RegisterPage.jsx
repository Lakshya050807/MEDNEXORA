import { useEffect, useRef, useState } from 'react';
import Icon from '../components/Icon.jsx';
import AuthPageShell from '../components/AuthPageShell.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { authApi } from '../services/authApi.js';
import { getExplicitLaunchStatus } from '../services/launchApi.js';
import { registrationErrorMessage, validateRegistration } from '../utils/registrationValidation.js';

const cooldownSeconds = 60;
const otpRegistrationModes = new Set(['email_verification', 'invitation_email_verification']);
const usableRegistrationModes = new Set([
  'password_only',
  'email_verification',
  'invitation_email_verification',
  'controlled_password_only',
]);

export default function RegisterPage({ navigate = (path) => window.location.assign(path) } = {}) {
  const { user, register } = useAuth();
  const [stage, setStage] = useState('loading');
  const [registrationConfig, setRegistrationConfig] = useState(null);
  const [configStatus, setConfigStatus] = useState('loading');
  const [configAttempt, setConfigAttempt] = useState(0);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [invitationToken, setInvitationToken] = useState('');
  const [otp, setOtp] = useState('');
  const [verificationToken, setVerificationToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [resendSeconds, setResendSeconds] = useState(0);
  const emailRef = useRef(null);
  const otpRef = useRef(null);

  useEffect(() => {
    let active = true;
    setConfigStatus('loading');
    const loadRegistrationConfig = async () => {
      let config;
      try {
        config = await authApi.registrationConfig();
      } catch (error) {
        if (error?.status !== 404) throw error;
        const launchStatus = await getExplicitLaunchStatus();
        if (!launchStatus || launchStatus.registrationEnabled !== false) throw error;
        config = {
          registrationMode: 'closed',
          registrationAvailable: false,
          controlledRegistrationAvailable: false,
          emailVerificationRequired: false,
          invitationRequired: false,
        };
      }

      if (!['closed', ...usableRegistrationModes].includes(config?.registrationMode)
        || typeof config?.registrationAvailable !== 'boolean'
        || typeof config?.emailVerificationRequired !== 'boolean'
        || typeof config?.invitationRequired !== 'boolean') {
        throw new Error('Registration configuration is unavailable.');
      }
      const expected = {
        registrationAvailable: usableRegistrationModes.has(config.registrationMode)
          && config.registrationMode !== 'controlled_password_only',
        controlledRegistrationAvailable: config.registrationMode === 'controlled_password_only',
        emailVerificationRequired: otpRegistrationModes.has(config.registrationMode),
        invitationRequired: config.registrationMode === 'invitation_email_verification',
      };
      if (Object.entries(expected).some(([key, value]) => config[key] !== value)) {
        throw new Error('Registration configuration is unavailable.');
      }
      if (!active) return;
      setRegistrationConfig(config);
      setConfigStatus('ready');
      setStage(config.registrationMode === 'closed'
        ? 'unavailable'
        : otpRegistrationModes.has(config.registrationMode) ? 'email' : 'details');
    };

    loadRegistrationConfig().catch(() => {
      if (!active) return;
      setRegistrationConfig(null);
      setConfigStatus('error');
      setStage('configuration-error');
    });
    return () => { active = false; };
  }, [configAttempt]);

  useEffect(() => {
    if (!resendSeconds) return undefined;
    const timer = window.setTimeout(() => setResendSeconds((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [resendSeconds]);

  useEffect(() => {
    if (stage === 'email') emailRef.current?.focus();
    if (stage === 'otp') otpRef.current?.focus();
  }, [stage]);

  if (user) {
    return (
      <AuthPageShell title="You’re signed in." description="Continue to your student dashboard.">
        <a className="auth-submit" href="/student/dashboard">Open dashboard <Icon name="arrow" size={17} /></a>
      </AuthPageShell>
    );
  }

  const normalizedEmail = email.trim();
  const registrationMode = registrationConfig?.registrationMode;
  const emailVerificationRequired = otpRegistrationModes.has(registrationMode);
  const passwordOnlyRegistration = registrationMode === 'password_only'
    || registrationMode === 'controlled_password_only';

  const handleRequestOtp = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    const emailError = validateRegistration({ name: 'Candidate', email, password: '', confirmPassword: '' }).email;
    const invitationError = registrationConfig?.invitationRequired && !invitationToken.trim()
      ? 'Enter the administrator invitation code.'
      : '';
    if (emailError || invitationError) {
      setFieldErrors({ ...(emailError ? { email: emailError } : {}), ...(invitationError ? { invitationToken: invitationError } : {}) });
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const result = await authApi.requestRegistrationOtp({
        email: normalizedEmail,
        ...(invitationToken.trim() ? { invitationToken: invitationToken.trim() } : {}),
      });
      setNotice(result?.message || 'If this email address can be used for registration, a verification code will be sent.');
      setResendSeconds(cooldownSeconds);
      setStage('otp');
    } catch (requestError) {
      setError(registrationErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    if (!/^\d{6}$/u.test(otp)) {
      setFieldErrors({ otp: 'Enter the six-digit verification code.' });
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const result = await authApi.verifyRegistrationOtp({ email: normalizedEmail, otp });
      if (typeof result?.verificationToken !== 'string' || !/^[A-Za-z0-9_-]{43}$/u.test(result.verificationToken)) {
        setError('Email verification could not be completed. Please request a new code.');
        return;
      }
      setVerificationToken(result.verificationToken);
      setOtp('');
      setNotice(result.message || 'Email verified. Continue creating your student account.');
      setStage('details');
    } catch (requestError) {
      setError(registrationErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (submitting || resendSeconds > 0) return;
    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      const result = await authApi.requestRegistrationOtp({
        email: normalizedEmail,
        ...(invitationToken.trim() ? { invitationToken: invitationToken.trim() } : {}),
      });
      setNotice(result?.message || 'If this email address can be used for registration, a verification code will be sent.');
      setOtp('');
      setResendSeconds(cooldownSeconds);
    } catch (requestError) {
      setError(registrationErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  const handleChangeEmail = () => {
    setStage('email');
    setInvitationToken('');
    setOtp('');
    setVerificationToken('');
    setError('');
    setNotice('');
    setFieldErrors({});
    setResendSeconds(0);
  };

  const handleCreateAccount = async (event) => {
    event.preventDefault();
    setError('');
    const trimmedName = name.trim();
    const nextErrors = validateRegistration({ name, email, password, confirmPassword });
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    if (emailVerificationRequired && !verificationToken) {
      setStage('email');
      setError('Verify your email address before creating an account.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await register({
        name: trimmedName,
        email: normalizedEmail,
        password,
        ...(emailVerificationRequired ? { verificationToken } : {}),
        ...(invitationToken.trim() ? { invitationToken: invitationToken.trim() } : {}),
      });
      if (result?.authenticated !== true) {
        setStage('created-unverified');
        setNotice(result?.message || 'Your account was created, but your email is unverified. You are not signed in and cannot access student features.');
        return;
      }
      setStage('success');
      navigate('/student/dashboard');
    } catch (requestError) {
      setError(registrationErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  if (configStatus === 'loading') {
    return <AuthPageShell title="Checking registration availability." description="Loading the current student registration options." footer={<span>Already have an account? <a href="/login">Log in</a></span>} />;
  }

  if (configStatus === 'error') {
    return (
      <AuthPageShell title="Registration is temporarily unavailable." description="We could not confirm the current registration options. Please try again shortly." footer={<span>Already have an account? <a href="/login">Log in</a></span>}>
        <div className="auth-error" role="alert">Student registration options could not be loaded.</div>
        <button className="auth-submit" type="button" onClick={() => setConfigAttempt((attempt) => attempt + 1)}>Try again <Icon name="arrow" size={17} /></button>
      </AuthPageShell>
    );
  }

  if (stage === 'unavailable') {
    return (
      <AuthPageShell title="Student registration is closed." description="New student accounts are not being accepted right now." footer={<span>Already have an account? <a href="/login">Log in</a></span>}>
        <p className="auth-privacy-note" role="status">Registration will be available after the MEDNEXORA team opens the student launch.</p>
      </AuthPageShell>
    );
  }

  return (
    <AuthPageShell
      eyebrow="B.SC. NURSING STUDENT REGISTRATION"
      title={stage === 'details' ? 'Create your student account.' : stage === 'success' ? 'Your account is ready.' : stage === 'created-unverified' ? 'Account created, but you are not signed in.' : 'Verify your email to begin.'}
      description={stage === 'details'
        ? emailVerificationRequired
          ? 'Your email is verified. Add your account details to finish registration.'
          : 'Enter your email and choose a password to create your student account.'
        : stage === 'success'
          ? 'Your MEDNEXORA student account has been created.'
          : stage === 'created-unverified'
            ? 'The server did not create an authenticated student session for this account.'
          : 'Confirm your email address before creating a student account.'}
      footer={<span>Already have an account? <a href="/login">Log in</a></span>}
    >
      {registrationMode === 'controlled_password_only' && (
        <p className="auth-privacy-note">Staging test registration is limited to pre-approved email addresses.</p>
      )}
      {passwordOnlyRegistration && (
        <p className="auth-privacy-note" role="note">This address will not be verified. Email password recovery is unavailable during the initial launch, so use an address you can continue to access and keep your password safe.</p>
      )}
      {error && <div className="auth-error" role="alert">{error}</div>}
      {notice && <p className="auth-feedback" role="status">{notice}</p>}

      {stage === 'email' && emailVerificationRequired && (
        <form className="auth-form" onSubmit={handleRequestOtp} noValidate>
          <label className="auth-field" htmlFor="register-email">
            <span>Email address</span>
            <input
              ref={emailRef}
              id="register-email"
              aria-label="Email address"
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              maxLength={254}
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? 'register-email-error' : undefined}
            />
            {fieldErrors.email && <small id="register-email-error" className="field-error">{fieldErrors.email}</small>}
          </label>
          <label className="auth-field" htmlFor="register-invitation-code">
            <span>Administrator invitation code <small>{registrationConfig.invitationRequired ? 'required' : 'if provided'}</small></span>
            <input
              id="register-invitation-code"
              aria-label="Administrator invitation code"
              name="invitationToken"
              type="text"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck="false"
              maxLength={64}
              required={registrationConfig.invitationRequired}
              value={invitationToken}
              onChange={(event) => setInvitationToken(event.target.value.trim())}
              aria-invalid={Boolean(fieldErrors.invitationToken)}
              aria-describedby={fieldErrors.invitationToken ? 'register-invitation-error' : undefined}
            />
            {fieldErrors.invitationToken && <small id="register-invitation-error" className="field-error">{fieldErrors.invitationToken}</small>}
          </label>
          <button className="auth-submit" type="submit" disabled={submitting}>
            {submitting ? 'Sending code…' : 'Send Verification Code'} <Icon name="arrow" size={17} />
          </button>
          <p className="auth-privacy-note">Email verification is required before an account can be created. Restricted staging registration also requires a valid code issued by an administrator.</p>
        </form>
      )}

      {stage === 'otp' && (
        <form className="auth-form" onSubmit={handleVerifyOtp} noValidate>
          <p className="auth-field-hint">Verification for <strong>{normalizedEmail}</strong></p>
          <label className="auth-field" htmlFor="register-otp">
            <span>Six-digit verification code</span>
            <input
              ref={otpRef}
              id="register-otp"
              aria-label="Six-digit verification code"
              name="otp"
              type="text"
              autoComplete="one-time-code"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              value={otp}
              onChange={(event) => setOtp(event.target.value.replace(/\D/gu, '').slice(0, 6))}
              aria-invalid={Boolean(fieldErrors.otp)}
              aria-describedby={fieldErrors.otp ? 'register-otp-error' : 'register-otp-hint'}
            />
            {fieldErrors.otp
              ? <small id="register-otp-error" className="field-error">{fieldErrors.otp}</small>
              : <small id="register-otp-hint" className="auth-field-hint">Enter the code from your email. It expires after 10 minutes.</small>}
          </label>
          <button className="auth-submit" type="submit" disabled={submitting || otp.length !== 6}>
            {submitting ? 'Verifying…' : 'Verify Email'} <Icon name="arrow" size={17} />
          </button>
          <div className="auth-resend-row">
            <button className="auth-resend-button" type="button" onClick={handleResend} disabled={submitting || resendSeconds > 0}>
              {resendSeconds > 0 ? 'Resend code in ' + resendSeconds + 's' : 'Resend verification code'}
            </button>
            <button className="auth-resend-button" type="button" onClick={handleChangeEmail} disabled={submitting}>Change email</button>
          </div>
        </form>
      )}

      {stage === 'details' && (
        <form className="auth-form" onSubmit={handleCreateAccount} noValidate>
          <label className="auth-field" htmlFor="register-name">
            <span>Full name</span>
            <input id="register-name" aria-label="Full name" name="name" type="text" autoComplete="name" maxLength={80} required value={name} onChange={(event) => setName(event.target.value)} aria-invalid={Boolean(fieldErrors.name)} aria-describedby={fieldErrors.name ? 'register-name-error' : undefined} />
            {fieldErrors.name && <small id="register-name-error" className="field-error">{fieldErrors.name}</small>}
          </label>
          <label className="auth-field" htmlFor={emailVerificationRequired ? 'register-verified-email' : 'register-details-email'}>
            <span>{emailVerificationRequired ? 'Verified email address' : 'Email address'}</span>
            <input
              id={emailVerificationRequired ? 'register-verified-email' : 'register-details-email'}
              aria-label={emailVerificationRequired ? 'Verified email address' : 'Email address'}
              name="email"
              type="email"
              autoComplete="email"
              maxLength={254}
              value={emailVerificationRequired ? normalizedEmail : email}
              readOnly={emailVerificationRequired}
              onChange={(event) => { if (!emailVerificationRequired) setEmail(event.target.value); }}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? 'register-details-email-error' : emailVerificationRequired ? 'register-verified-email-hint' : undefined}
            />
            {fieldErrors.email
              ? <small id="register-details-email-error" className="field-error">{fieldErrors.email}</small>
              : emailVerificationRequired && <small id="register-verified-email-hint" className="auth-field-hint">This address was verified for this registration.</small>}
          </label>
          <label className="auth-field" htmlFor="register-password">
            <span>Password <small>12+ characters</small></span>
            <input id="register-password" aria-label="Password" name="password" type="password" autoComplete="new-password" maxLength={72} required value={password} onChange={(event) => setPassword(event.target.value)} aria-invalid={Boolean(fieldErrors.password)} aria-describedby={fieldErrors.password ? 'register-password-error' : 'password-guidance'} />
            {fieldErrors.password ? <small id="register-password-error" className="field-error">{fieldErrors.password}</small> : <small id="password-guidance" className="auth-field-hint">Use at least 12 characters; no more than 72 UTF-8 bytes.</small>}
          </label>
          <label className="auth-field" htmlFor="register-confirm-password">
            <span>Confirm password</span>
            <input id="register-confirm-password" aria-label="Confirm password" name="confirmPassword" type="password" autoComplete="new-password" maxLength={72} required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} aria-invalid={Boolean(fieldErrors.confirmPassword)} aria-describedby={fieldErrors.confirmPassword ? 'register-confirm-error' : undefined} />
            {fieldErrors.confirmPassword && <small id="register-confirm-error" className="field-error">{fieldErrors.confirmPassword}</small>}
          </label>
          <button className="auth-submit" type="submit" disabled={submitting}>
            {submitting ? 'Creating account…' : 'Create account'} <Icon name="arrow" size={17} />
          </button>
          <p className="auth-privacy-note">Your password is securely hashed and never returned by the API.{passwordOnlyRegistration ? ' Email verification is not part of this initial registration flow.' : ''}</p>
        </form>
      )}
    </AuthPageShell>
  );
}
