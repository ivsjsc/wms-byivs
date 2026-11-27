import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogIn,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLang } from '../contexts/LangContext';
import {
  getLastOrgId,
  loginWithEmail,
  loginWithGoogle,
  loginWithUsername,
} from '../lib/auth';
import { isNativePlatform } from '../lib/platform';

// signInWithPopup cannot complete inside the Capacitor Android WebView (no popup window,
// and Google blocks OAuth in embedded WebViews). Hide it until native Google auth is set up.
const googleLoginAvailable = !isNativePlatform();

type LoginMode = 'choose' | 'username' | 'email';

function getLoginError(error: unknown, fallback: string): string {
  const e = error as { code?: string; message?: string } | null;

  if (e?.code === 'auth/popup-closed-by-user') {
    return 'Bạn đã đóng cửa sổ đăng nhập Google.';
  }
  if (e?.code === 'auth/popup-blocked') {
    return 'Trình duyệt đã chặn cửa sổ đăng nhập. Hãy cho phép pop-up và thử lại.';
  }
  if (e?.code === 'auth/network-request-failed') {
    return 'Không thể kết nối đến máy chủ đăng nhập. Vui lòng kiểm tra kết nối mạng.';
  }

  return e?.message?.trim() || fallback;
}

export default function Login() {
  const nav = useNavigate();
  const location = useLocation();
  const { user, loading } = useAuth();
  const { t, lang, setLang } = useLang();

  const [mode, setMode] = useState<LoginMode>('choose');
  const [orgId, setOrgId] = useState<string>(getLastOrgId() ?? '');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const returnPath = useMemo(() => {
    const state = location.state as
      | { from?: { pathname?: string; search?: string; hash?: string } }
      | null;

    const from = state?.from;
    const pathname = typeof from?.pathname === 'string' ? from.pathname : '/dashboard';

    if (!pathname.startsWith('/') || ['/login', '/signup', '/forgot-password', '/privacy'].includes(pathname)) {
      return '/dashboard';
    }

    return `${pathname}${from?.search ?? ''}${from?.hash ?? ''}`;
  }, [location.state]);

  useEffect(() => {
    if (!loading && user) {
      nav(returnPath, { replace: true });
    }
  }, [loading, nav, returnPath, user]);

  const resetFeedback = () => {
    setErr(null);
    setShowPassword(false);
  };

  const switchMode = (next: LoginMode) => {
    resetFeedback();
    setPassword('');
    setMode(next);
  };

  const onGoogle = async () => {
    if (!googleLoginAvailable) return;
    setErr(null);
    setBusy(true);
    try {
      await loginWithGoogle();
      // AuthContext owns the redirect after Firebase has restored the complete session.
    } catch (error) {
      setErr(getLoginError(error, 'Đăng nhập Google thất bại.'));
    } finally {
      setBusy(false);
    }
  };

  const onUsername = async (event: FormEvent) => {
    event.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      await loginWithUsername(orgId, username, password);
      // Do not navigate here. Waiting for AuthContext prevents a login -> protected-route -> login race.
    } catch (error) {
      setErr(getLoginError(error, 'Đăng nhập tài khoản nội bộ thất bại.'));
    } finally {
      setBusy(false);
    }
  };

  const onEmail = async (event: FormEvent) => {
    event.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      await loginWithEmail(email.trim().toLowerCase(), password);
      // AuthContext redirects once the authenticated user state is ready.
    } catch (error) {
      setErr(getLoginError(error, 'Đăng nhập Email thất bại.'));
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div
          className="flex flex-col items-center gap-3 text-center"
          role="status"
          aria-live="polite"
        >
          <img
            src="/icons/icon-128.png"
            alt="WMS by IVS"
            className="h-14 w-14 rounded-xl object-contain"
          />
          <Loader2 className="h-5 w-5 animate-spin text-primary" aria-hidden="true" />
          <p className="text-sm text-muted-foreground">
            {lang === 'vi' ? 'Đang kiểm tra phiên đăng nhập…' : 'Checking your session…'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-[440px]">
        <div className="bg-card rounded-2xl border border-border shadow-sm p-6 sm:p-8 relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1 bg-primary" aria-hidden="true" />

          <button
            type="button"
            onClick={() => setLang(lang === 'vi' ? 'en' : 'vi')}
            className="absolute top-4 right-4 min-h-9 px-3 inline-flex items-center justify-center rounded-md text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            aria-label={lang === 'vi' ? 'Switch to English' : 'Chuyển sang tiếng Việt'}
          >
            {lang === 'vi' ? 'EN' : 'VI'}
          </button>

          <div className="flex flex-col items-center text-center mb-7 pt-2">
            <img
              src="/icons/icon-128.png"
              alt="WMS by IVS"
              className="h-16 w-16 rounded-2xl object-contain mb-4"
            />
            <h1 className="text-2xl font-bold tracking-tight">WMS by IVS</h1>
            <p className="text-sm text-muted-foreground mt-1.5 max-w-xs">
              {mode === 'choose'
                ? t('login.title')
                : mode === 'email'
                  ? (lang === 'vi' ? 'Đăng nhập bằng Email' : 'Sign in with email')
                  : t('login.internal')}
            </p>
          </div>

          {err && (
            <div
              className="mb-4 rounded-lg border border-danger/40 bg-danger/10 text-danger px-3.5 py-3 text-sm"
              role="alert"
              aria-live="assertive"
            >
              {err}
            </div>
          )}

          {mode === 'choose' && (
            <div className="space-y-3">
              {googleLoginAvailable ? (
                <button
                  type="button"
                  onClick={onGoogle}
                  disabled={busy}
                  className="w-full min-h-12 inline-flex items-center justify-center gap-2.5 border border-input bg-card rounded-lg text-sm font-semibold hover:bg-muted disabled:opacity-60 disabled:cursor-not-allowed transition-colors btn-touch"
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <GoogleG />}
                  {t('login.google')}
                </button>
              ) : (
                <p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                  {lang === 'vi'
                    ? 'Ứng dụng Android hiện hỗ trợ đăng nhập bằng Email hoặc Tài khoản nội bộ. Tài khoản Google: vui lòng dùng bản Web hoặc đặt mật khẩu qua "Quên mật khẩu".'
                    : 'The Android app supports Email or internal-account sign-in. For Google accounts, use the web app or set a password via "Forgot password".'}
                </p>
              )}

              <button
                type="button"
                onClick={() => switchMode('email')}
                disabled={busy}
                className="w-full min-h-12 inline-flex items-center justify-center gap-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-semibold hover:opacity-95 disabled:opacity-60 disabled:cursor-not-allowed transition-opacity btn-touch"
              >
                <Mail className="h-4 w-4" />
                {lang === 'vi' ? 'Đăng nhập bằng Email' : 'Sign in with email'}
              </button>

              <button
                type="button"
                onClick={() => switchMode('username')}
                disabled={busy}
                className="w-full min-h-12 inline-flex items-center justify-center gap-2.5 bg-secondary text-secondary-foreground rounded-lg text-sm font-semibold hover:bg-muted disabled:opacity-60 disabled:cursor-not-allowed transition-colors btn-touch"
              >
                <KeyRound className="h-4 w-4" />
                {t('login.internal')}
              </button>

              <div className="pt-2 flex items-start gap-2 text-[12px] leading-relaxed text-muted-foreground">
                <ShieldCheck className="h-4 w-4 mt-0.5 shrink-0 text-primary" />
                <span>{t('login.ownerHint')}</span>
              </div>
            </div>
          )}

          {mode === 'email' && (
            <form onSubmit={onEmail} className="space-y-4" noValidate>
              <Field label="Email">
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  autoFocus
                  autoComplete="email"
                  inputMode="email"
                  className="auth-input"
                  placeholder="email@example.com"
                  disabled={busy}
                />
              </Field>

              <PasswordField
                label={lang === 'vi' ? 'Mật khẩu' : 'Password'}
                value={password}
                onChange={setPassword}
                show={showPassword}
                onToggle={() => setShowPassword((value) => !value)}
                disabled={busy}
              />

              <button
                type="submit"
                disabled={busy || !email.trim() || !password}
                className="w-full min-h-12 inline-flex items-center justify-center gap-2 bg-primary text-primary-foreground rounded-lg text-sm font-semibold disabled:opacity-60 disabled:cursor-not-allowed transition-opacity btn-touch"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
                {lang === 'vi' ? 'Đăng nhập' : 'Sign in'}
              </button>

              <button
                type="button"
                onClick={() => switchMode('choose')}
                disabled={busy}
                className="w-full min-h-10 text-sm text-muted-foreground hover:text-foreground inline-flex items-center justify-center gap-1.5 rounded-md hover:bg-muted transition-colors"
              >
                <ArrowLeft className="h-4 w-4" />
                {lang === 'vi' ? 'Quay lại' : 'Back'}
              </button>
            </form>
          )}

          {mode === 'username' && (
            <form onSubmit={onUsername} className="space-y-4" noValidate>
              <Field label={t('login.orgId')}>
                <input
                  value={orgId}
                  onChange={(event) => setOrgId(event.target.value)}
                  onBlur={() => setOrgId((value) => value.trim())}
                  required
                  autoFocus
                  autoComplete="organization"
                  className="auth-input"
                  placeholder="vd: org-byivs"
                  disabled={busy}
                />
              </Field>

              <Field label={t('login.username')}>
                <input
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  required
                  autoComplete="username"
                  className="auth-input"
                  disabled={busy}
                />
              </Field>

              <PasswordField
                label={t('login.password')}
                value={password}
                onChange={setPassword}
                show={showPassword}
                onToggle={() => setShowPassword((value) => !value)}
                disabled={busy}
              />

              <button
                type="submit"
                disabled={busy || !orgId.trim() || !username.trim() || !password}
                className="w-full min-h-12 inline-flex items-center justify-center gap-2 bg-primary text-primary-foreground rounded-lg text-sm font-semibold disabled:opacity-60 disabled:cursor-not-allowed transition-opacity btn-touch"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
                {t('login.submit')}
              </button>

              <button
                type="button"
                onClick={() => switchMode('choose')}
                disabled={busy}
                className="w-full min-h-10 text-sm text-muted-foreground hover:text-foreground inline-flex items-center justify-center gap-1.5 rounded-md hover:bg-muted transition-colors"
              >
                <ArrowLeft className="h-4 w-4" />
                {t('login.backToOptions')}
              </button>
            </form>
          )}

          <div className="mt-7 pt-5 border-t border-border space-y-2 text-center">
            <p className="text-sm text-muted-foreground">
              {lang === 'vi' ? 'Chưa có tài khoản?' : 'New to WMS by IVS?'}{' '}
              <Link
                to="/signup"
                className="font-semibold text-primary hover:underline underline-offset-4"
              >
                {lang === 'vi' ? 'Đăng ký ngay' : 'Create account'}
              </Link>
            </p>
            <Link
              to="/forgot-password"
              className="inline-flex min-h-9 items-center text-sm font-medium text-primary hover:underline underline-offset-4"
            >
              {lang === 'vi' ? 'Quên mật khẩu?' : 'Forgot password?'}
            </Link>
          </div>
        </div>

        <p className="mt-4 text-center text-[11px] text-muted-foreground">
          {lang === 'vi'
            ? 'Phiên đăng nhập được quản lý an toàn bằng Firebase Authentication.'
            : 'Authentication sessions are securely managed by Firebase Authentication.'}{' '}
          <Link to="/privacy" className="text-primary hover:underline underline-offset-4">
            {lang === 'vi' ? 'Chính sách quyền riêng tư' : 'Privacy Policy'}
          </Link>
        </p>
      </div>

      <style>{`
        .auth-input {
          width: 100%;
          min-height: 44px;
          padding: 0 12px;
          border: 1px solid var(--input);
          border-radius: 8px;
          background: var(--background);
          color: var(--foreground);
          font-size: 14px;
          outline: none;
          transition: border-color 150ms ease, box-shadow 150ms ease;
        }
        .auth-input:focus {
          border-color: var(--primary);
          box-shadow: 0 0 0 3px color-mix(in srgb, var(--primary) 22%, transparent);
        }
        .auth-input:disabled {
          opacity: .65;
          cursor: not-allowed;
        }
      `}</style>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="text-xs font-semibold text-foreground/80 mb-1.5 block">{label}</span>
      {children}
    </label>
  );
}

function PasswordField({
  label,
  value,
  onChange,
  show,
  onToggle,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  show: boolean;
  onToggle: () => void;
  disabled: boolean;
}) {
  return (
    <Field label={label}>
      <div className="relative">
        <input
          type={show ? 'text' : 'password'}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          required
          autoComplete="current-password"
          className="auth-input pr-11"
          disabled={disabled}
        />
        <button
          type="button"
          onClick={onToggle}
          disabled={disabled}
          className="absolute inset-y-0 right-0 w-11 inline-flex items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-50"
          aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
          aria-pressed={show}
        >
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </Field>
  );
}

function GoogleG() {
  return (
    <svg viewBox="0 0 48 48" className="h-4 w-4" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.5 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.7 1.1 7.8 3l5.7-5.7C34 6 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.6 16 18.9 13 24 13c3 0 5.7 1.1 7.8 3l5.7-5.7C34 6 29.3 4 24 4 16.3 4 9.7 8.6 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.6 26.7 36.5 24 36.5c-5.3 0-9.7-3.5-11.3-8.4l-6.5 5C9.6 39.4 16.3 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.3 4.2-4.2 5.6l6.2 5.2C40.7 35.5 44 30.2 44 24c0-1.2-.1-2.4-.4-3.5z" />
    </svg>
  );
}
