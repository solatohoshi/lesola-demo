import { useEffect, useEffectEvent, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { ArrowLeft, Eye, EyeOff, LogIn, UserPlus } from 'lucide-react';
import type { AuthMode, RegistrationResult } from '../settings/types';
import { trackAnalyticsEvent } from '../../utils/analytics';
import { isStrongPassword, PASSWORD_HELP_TEXT } from './password';
import logo from '../../assets/logo.png';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function EmailVerificationPage({
  token,
  busy,
  onSubmit,
  onDone,
}: {
  token: string;
  busy: string;
  onSubmit: (token: string) => Promise<string | null>;
  onDone: () => void;
}) {
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const submitVerificationEffect = useEffectEvent(onSubmit);

  useEffect(() => {
    void (async () => {
      const result = await submitVerificationEffect(token);
      if (result) setError(result);
      else setDone(true);
    })();
  }, [token]);

  return (
    <main className="resetShell">
      <section className="authCard">
        <div className="authHeader">
          <img className="siteLogo authMark" src={logo} alt="LESOLA" />
          <h2>{done ? 'Email verified' : error ? 'Verification failed' : 'Verifying your email…'}</h2>
          <p className="muted">
            {done ? 'Your account is ready. You can now sign in.' : error || 'Please wait while we securely verify this link.'}
          </p>
        </div>
        {(done || error) && (
          <button className="authSubmit" type="button" onClick={onDone} disabled={busy === 'verify-email'}>
            <LogIn size={16} />
            Back to sign in
          </button>
        )}
      </section>
    </main>
  );
}

export function ResetPasswordPage({
  token,
  busy,
  onSubmit,
  onDone,
}: {
  token: string;
  busy: string;
  onSubmit: (token: string, newPassword: string) => Promise<string | null>;
  onDone: () => void;
}) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const submitting = busy === 'reset';

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (!isStrongPassword(password)) return setError(PASSWORD_HELP_TEXT);
    if (password !== confirm) return setError('Passwords do not match.');
    const result = await onSubmit(token, password);
    if (result) {
      setError(result);
      return;
    }
    setPassword('');
    setConfirm('');
    setDone(true);
  }

  return (
    <main className="resetShell">
      <section className="authCard">
        <div className="authHeader">
          <img className="siteLogo authMark" src={logo} alt="LESOLA" />
          <h2>{done ? 'Password updated' : 'Choose a new password'}</h2>
          <p className="muted">
            {done ? 'You can now sign in with your new password.' : 'Enter a new password for your account.'}
          </p>
        </div>

        {done ? (
          <button className="authSubmit" type="button" onClick={onDone}>
            <LogIn size={16} />
            Back to sign in
          </button>
        ) : (
          <form className="authForm" onSubmit={handleSubmit} noValidate>
            {error && <p className="authError" role="alert">{error}</p>}
            <label className="field">
              <span>New password</span>
              <div className="passwordField">
                <input
                  type={show ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="8+ characters, upper/lowercase, number, symbol"
                />
                <button
                  type="button"
                  className="passwordToggle"
                  onClick={() => setShow((v) => !v)}
                  aria-label={show ? 'Hide password' : 'Show password'}
                >
                  {show ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </label>
            <label className="field">
              <span>Confirm password</span>
              <input
                type={show ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
              />
            </label>
            <button className="authSubmit" type="submit" disabled={submitting}>
              {submitting ? 'Updating…' : 'Update password'}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}

export function AuthPage({
  email,
  password,
  displayName,
  busy,
  initialMode,
  onModeChange,
  onBack,
  onEmail,
  onPassword,
  onDisplayName,
  onRegister,
  onLogin,
  onRequestReset,
  onResendVerification,
}: {
  email: string;
  password: string;
  displayName: string;
  busy: string;
  initialMode: Exclude<AuthMode, 'forgot'>;
  onModeChange: (mode: Exclude<AuthMode, 'forgot'>) => void;
  onBack: () => void;
  onEmail: (value: string) => void;
  onPassword: (value: string) => void;
  onDisplayName: (value: string) => void;
  onRegister: (acceptedTerms: boolean) => Promise<RegistrationResult>;
  onLogin: () => Promise<string | null>;
  onRequestReset: (email: string) => Promise<{ resetUrl?: string; error?: string }>;
  onResendVerification: (email: string) => Promise<{ verificationUrl?: string; error?: string }>;
}) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string; displayName?: string; terms?: string }>({});
  const [formError, setFormError] = useState('');
  const [resetSent, setResetSent] = useState<{ resetUrl?: string } | null>(null);
  const [registrationSent, setRegistrationSent] = useState<RegistrationResult | null>(null);
  const [resentVerification, setResentVerification] = useState<{ verificationUrl?: string } | null>(null);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const registrationStartTracked = useRef(false);

  const isRegister = mode === 'register';
  const isForgot = mode === 'forgot';
  const submitting = busy === 'login' || busy === 'register' || busy === 'forgot';

  useEffect(() => {
    if (!isRegister || registrationStartTracked.current) return;
    trackAnalyticsEvent('sign_up_started', {
      source: initialMode === 'register' ? 'register_route' : 'auth_switch',
    });
    registrationStartTracked.current = true;
  }, [initialMode, isRegister]);

  function switchMode(next: AuthMode) {
    setMode(next);
    if (next !== 'forgot') onModeChange(next);
    setErrors({});
    setFormError('');
    setResetSent(null);
    setRegistrationSent(null);
    setResentVerification(null);
    setAcceptedTerms(false);
  }

  async function handleForgot(event: FormEvent) {
    event.preventDefault();
    setFormError('');
    if (!EMAIL_PATTERN.test(email.trim())) {
      setErrors({ email: 'Enter a valid email address.' });
      return;
    }
    setErrors({});
    const result = await onRequestReset(email.trim());
    if (result.error) {
      setFormError(result.error);
      return;
    }
    setResetSent({ resetUrl: result.resetUrl });
  }

  function validate(): boolean {
    const next: typeof errors = {};
    if (!EMAIL_PATTERN.test(email.trim())) {
      next.email = 'Enter a valid email address.';
    }
    if (isRegister) {
      if (!isStrongPassword(password)) next.password = PASSWORD_HELP_TEXT;
      const name = displayName.trim();
      if (name.length < 2) next.displayName = 'Display name needs at least 2 characters.';
      else if (name.length > 40) next.displayName = 'Display name can be at most 40 characters.';
      if (!acceptedTerms) next.terms = 'You must agree to the Terms of Use and confirm you have read the Privacy Policy.';
    } else if (!password) {
      next.password = 'Enter your password.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError('');
    if (submitting || !validate()) return;
    if (isRegister) {
      const result = await onRegister(acceptedTerms);
      if (result.error) setFormError(result.error);
      else setRegistrationSent(result);
      return;
    }
    const error = await onLogin();
    if (error) setFormError(error);
  }

  async function resendVerification() {
    setFormError('');
    if (!EMAIL_PATTERN.test(email.trim())) {
      setErrors({ email: 'Enter the email address you registered with.' });
      return;
    }
    const result = await onResendVerification(email.trim());
    if (result.error) setFormError(result.error);
    else setResentVerification({ verificationUrl: result.verificationUrl });
  }

  return (
    <div className="stackPage authPage">
      <button className="secondaryButton backButton" type="button" onClick={onBack}>
        <ArrowLeft size={16} />
        Back
      </button>

      <section className="authCard">
        <div className="authHeader">
          <img className="siteLogo authMark" src={logo} alt="LESOLA" />
          <h2>{isForgot ? 'Reset your password' : isRegister ? 'Create your account' : 'Welcome back'}</h2>
          <p className="muted">
            {isForgot
              ? "Enter your email and we'll send a reset link."
              : isRegister
                ? 'Join LESOLA to mark, rate, review, and post.'
                : 'Sign in to mark, rate, review, and post.'}
          </p>
        </div>

        {!isForgot && !registrationSent && (
          <div className="authTabs" role="tablist" aria-label="Authentication mode">
            <button
              type="button"
              role="tab"
              aria-selected={!isRegister}
              className={isRegister ? 'authTab' : 'authTab active'}
              onClick={() => switchMode('login')}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isRegister}
              className={isRegister ? 'authTab active' : 'authTab'}
              onClick={() => switchMode('register')}
            >
              Create account
            </button>
          </div>
        )}

        {isForgot ? (
          resetSent ? (
            <div className="authForm">
              <p className="authSuccess" role="status">
                If an account exists for {email.trim()}, a reset link is on its way.
              </p>
              {resetSent.resetUrl && (
                <p className="devHint">
                  Dev mode — no email is sent. Use this link to reset:{' '}
                  <a href={resetSent.resetUrl}>{resetSent.resetUrl}</a>
                </p>
              )}
              <button className="authSubmit" type="button" onClick={() => switchMode('login')}>
                Back to sign in
              </button>
            </div>
          ) : (
            <form className="authForm" onSubmit={handleForgot} noValidate>
              {formError && <p className="authError" role="alert">{formError}</p>}
              <label className="field">
                <span>Email</span>
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => onEmail(event.target.value)}
                  aria-invalid={!!errors.email}
                  placeholder="you@example.com"
                />
                {errors.email && <small className="fieldError">{errors.email}</small>}
              </label>
              <button className="authSubmit" type="submit" disabled={submitting}>
                {submitting ? 'Sending…' : 'Send reset link'}
              </button>
              <p className="authSwitch muted">
                <button type="button" className="linkButton" onClick={() => switchMode('login')}>
                  Back to sign in
                </button>
              </p>
            </form>
          )
        ) : registrationSent ? (
          <div className="authForm">
            <p className={registrationSent.emailDeliveryFailed || registrationSent.status === 'verification_required' ? 'authNotice' : 'authSuccess'} role="status">
              {registrationSent.message ?? 'Check your inbox to verify your email and activate your account.'}
            </p>
            {registrationSent.verificationUrl && <p className="devHint">Dev mode — verify with: <a href={registrationSent.verificationUrl}>{registrationSent.verificationUrl}</a></p>}
            {resentVerification && (
              <p className="authSuccess" role="status">
                If that account needs verification, a fresh link is on its way.
                {resentVerification.verificationUrl && <> Dev mode: <a href={resentVerification.verificationUrl}>verify email</a>.</>}
              </p>
            )}
            <button type="button" className="secondaryButton" onClick={() => void resendVerification()} disabled={busy === 'resend-verification'}>
              {busy === 'resend-verification' ? 'Sending verification…' : 'Resend verification email'}
            </button>
            <button className="authSubmit" type="button" onClick={() => switchMode('login')}>Back to sign in</button>
          </div>
        ) : (
          <>
            <form className="authForm" onSubmit={handleSubmit} noValidate>
              {formError && (
                <p className="authError" role="alert">{formError}</p>
              )}
              {resentVerification && (
                <p className="authSuccess" role="status">
                  If that account needs verification, a fresh link is on its way.
                  {resentVerification.verificationUrl && <> Dev mode: <a href={resentVerification.verificationUrl}>verify email</a>.</>}
                </p>
              )}

              <label className="field">
                <span>Email</span>
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => onEmail(event.target.value)}
                  aria-invalid={!!errors.email}
                  placeholder="you@example.com"
                />
                {errors.email && <small className="fieldError">{errors.email}</small>}
              </label>

              {isRegister && (
                <label className="field">
                  <span>Display name</span>
                  <input
                    type="text"
                    autoComplete="nickname"
                    value={displayName}
                    onChange={(event) => onDisplayName(event.target.value)}
                    aria-invalid={!!errors.displayName}
                    placeholder="How others see you"
                  />
                  {errors.displayName && <small className="fieldError">{errors.displayName}</small>}
                </label>
              )}

              <label className="field">
                <div className="fieldLabelRow">
                  <span>Password</span>
                  {!isRegister && (
                    <button type="button" className="linkButton small" onClick={() => switchMode('forgot')}>
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="passwordField">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={isRegister ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(event) => onPassword(event.target.value)}
                    aria-invalid={!!errors.password}
                    placeholder={isRegister ? '8+ characters, upper/lowercase, number, symbol' : 'Your password'}
                  />
                  <button
                    type="button"
                    className="passwordToggle"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {errors.password && <small className="fieldError">{errors.password}</small>}
              </label>

              {isRegister && (
                <div className="authLegalBlock">
                  <div className="authLegalAgreement">
                    <input
                      id="registration-legal-agreement"
                      type="checkbox"
                      checked={acceptedTerms}
                      onChange={(event) => {
                        setAcceptedTerms(event.target.checked);
                        if (event.target.checked) setErrors((current) => ({ ...current, terms: undefined }));
                      }}
                      aria-invalid={Boolean(errors.terms)}
                      aria-describedby={errors.terms ? 'registration-legal-error' : undefined}
                    />
                    <label htmlFor="registration-legal-agreement">
                      I agree to the <Link to="/terms">Terms of Use</Link> and confirm that I have read the <Link to="/privacy">Privacy Policy</Link>.
                    </label>
                  </div>
                  {errors.terms && <small className="fieldError" id="registration-legal-error">{errors.terms}</small>}
                </div>
              )}

              <button className="authSubmit" type="submit" disabled={submitting}>
                {isRegister ? <UserPlus size={16} /> : <LogIn size={16} />}
                {submitting
                  ? isRegister ? 'Creating account…' : 'Signing in…'
                  : isRegister ? 'Create account' : 'Sign in'}
              </button>
              {!isRegister && formError.includes('Verify your email') && (
                <button type="button" className="linkButton" onClick={() => void resendVerification()} disabled={busy === 'resend-verification'}>
                  {busy === 'resend-verification' ? 'Sending verification…' : 'Resend verification email'}
                </button>
              )}
            </form>

            <p className="authSwitch muted">
              {isRegister ? 'Already have an account?' : "Don't have an account?"}{' '}
              <button type="button" className="linkButton" onClick={() => switchMode(isRegister ? 'login' : 'register')}>
                {isRegister ? 'Sign in' : 'Create one'}
              </button>
            </p>
          </>
        )}
      </section>
    </div>
  );
}
