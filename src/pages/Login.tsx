import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogIn, KeyRound, Mail, ChevronRight, Loader2, Building2, Package, MapPin, Users } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLang } from '../contexts/LangContext';
import { loginWithGoogle, loginWithUsername, loginWithEmail, getLastOrgId } from '../lib/auth';
import { useWarehouses } from '../lib/useWarehouses';

export default function Login() {
  const nav = useNavigate();
  const { user, memberships, loading } = useAuth();
  const { t, lang, setLang } = useLang();
  const [mode, setMode] = useState<'choose' | 'username' | 'email'>('choose');
  const [orgId, setOrgId] = useState<string>(getLastOrgId() ?? '');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  
  // Get warehouse info for the selected org
  const warehouses = useWarehouses(orgId);
  
  // Get current org info
  const currentOrg = memberships.find(m => m.orgId === orgId);

  useEffect(() => {
    if (!loading && user && memberships.length > 0) nav('/dashboard', { replace: true });
  }, [user, loading, memberships, nav]);

  const onGoogle = async () => {
    setErr(null);
    setBusy(true);
    try {
      await loginWithGoogle();
    } catch (e: any) {
      setErr(e?.message ?? 'Đăng nhập Google thất bại.');
    } finally {
      setBusy(false);
    }
  };

  const onUsername = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      await loginWithUsername(orgId, username, password);
      nav('/dashboard', { replace: true });
    } catch (e: any) {
      setErr(e?.message ?? 'Đăng nhập username thất bại.');
    } finally {
      setBusy(false);
    }
  };

  const onEmail = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      await loginWithEmail(email, password);
      nav('/dashboard', { replace: true });
    } catch (e: any) {
      setErr(e?.message ?? 'Đăng nhập email thất bại.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-card rounded-xl border border-border shadow-sm p-6 md:p-8 relative">
        {/* Language toggle */}
        <button
          onClick={() => setLang(lang === 'vi' ? 'en' : 'vi')}
          className="absolute top-4 right-4 text-xs font-semibold text-muted-foreground hover:text-foreground px-2 py-1 rounded-md hover:bg-muted transition-colors"
        >
          {lang === 'vi' ? 'EN' : 'VI'}
        </button>

        <div className="flex flex-col items-center mb-6">
          <img src="/icons/icon-128.png" alt="WMS by IVS" className="h-14 w-14 rounded-xl object-contain mb-3" />
          <h1 className="text-2xl font-bold">WMS by IVS</h1>
          <p className="text-sm text-muted-foreground mt-1">{t('login.title')}</p>
        </div>

        {err && (
          <div className="mb-4 rounded-md border border-danger/40 bg-danger/10 text-danger px-3 py-2 text-sm">
            {err}
          </div>
        )}

        {mode === 'choose' && (
          <div className="space-y-3">
            <button
              onClick={onGoogle}
              disabled={busy}
              className="w-full h-12 inline-flex items-center justify-center gap-2 border border-input bg-card rounded-lg text-sm font-medium hover:bg-muted disabled:opacity-50 btn-touch"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <GoogleG />}
              {t('login.google')}
            </button>
            <button
              onClick={() => setMode('email')}
              disabled={busy}
              className="w-full h-12 inline-flex items-center justify-center gap-2 bg-secondary text-secondary-foreground rounded-lg text-sm font-medium hover:bg-muted btn-touch"
            >
              <Mail className="h-4 w-4" />
              Đăng nhập bằng Email
            </button>
            <button
              onClick={() => setMode('username')}
              disabled={busy}
              className="w-full h-12 inline-flex items-center justify-center gap-2 bg-secondary text-secondary-foreground rounded-lg text-sm font-medium hover:bg-muted btn-touch"
            >
              <KeyRound className="h-4 w-4" />
              {t('login.internal')}
            </button>
            <p className="text-[11px] text-muted-foreground text-center pt-2">
              {t('login.ownerHint')}
            </p>
          </div>
        )}

        {mode === 'email' && (
          <form onSubmit={onEmail} className="space-y-3">
            <Field label="Email">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                className="input"
                placeholder="email@example.com"
              />
            </Field>
            <Field label="Mật khẩu">
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                className="input"
              />
            </Field>
            <button
              type="submit"
              disabled={busy}
              className="w-full h-12 inline-flex items-center justify-center gap-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium disabled:opacity-50 btn-touch"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
              Đăng nhập
            </button>
            <button
              type="button"
              onClick={() => setMode('choose')}
              className="w-full text-xs text-muted-foreground hover:text-foreground inline-flex items-center justify-center gap-1 py-2"
            >
              Quay lại lựa chọn
            </button>
          </form>
        )}

        {mode === 'username' && (
          <form onSubmit={onUsername} className="space-y-3">
            <Field label={t('login.orgId')}>
              <input
                value={orgId}
                onChange={(e) => setOrgId(e.target.value.trim())}
                required
                className="input"
                placeholder="vd: org-byivs"
              />
            </Field>
            
            {/* Organization Info Display */}
            {currentOrg && (
              <div className="bg-muted/30 rounded-lg p-3 space-y-2">
                <div className="flex items-center gap-2 text-sm">
                  <Building2 className="h-4 w-4 text-primary" />
                  <span className="font-medium">{currentOrg.orgName}</span>
                </div>
                
                {warehouses.length > 0 && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Package className="h-4 w-4" />
                    <span>{warehouses.length} kho{warehouses.length > 1 ? '' : ''}: {warehouses.slice(0, 2).map(w => w.name).join(', ')}{warehouses.length > 2 ? ` +${warehouses.length - 2}` : ''}</span>
                  </div>
                )}
                
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Users className="h-4 w-4" />
                  <span>Vai trò: {currentOrg.role === 'owner' ? 'Chủ sở hữu' : currentOrg.role === 'admin' ? 'Quản trị viên' : currentOrg.role === 'ketoankho' ? 'Kế toán kho' : currentOrg.role === 'thukho' ? 'Thủ kho' : currentOrg.role === 'nhanviensale' ? 'Nhân viên sale' : 'Khách 3PL'}</span>
                </div>
              </div>
            )}
            
            <Field label={t('login.username')}>
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                autoComplete="username"
                className="input"
              />
            </Field>
            <Field label={t('login.password')}>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                className="input"
              />
            </Field>
            <button
              type="submit"
              disabled={busy}
              className="w-full h-12 inline-flex items-center justify-center gap-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium disabled:opacity-50 btn-touch"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
              {t('login.submit')}
            </button>
            <button
              type="button"
              onClick={() => setMode('choose')}
              className="w-full text-xs text-muted-foreground hover:text-foreground inline-flex items-center justify-center gap-1 py-2"
            >
              {t('login.backToOptions')}
            </button>
          </form>
        )}

        {/* Sign Up and Forgot Password Links */}
        <div className="mt-6 pt-6 border-t border-border space-y-3">
          <div className="text-center">
            <p className="text-sm text-muted-foreground">
              Chưa có tài khoản?{' '}
              <Link 
                to="/signup" 
                className="font-medium text-primary hover:text-primary/80 transition-colors"
              >
                Đăng ký ngay
              </Link>
            </p>
          </div>
          
          <div className="text-center">
            <Link 
              to="/forgot-password" 
              className="text-sm text-primary hover:text-primary/80 transition-colors"
            >
              Quên mật khẩu?
            </Link>
          </div>
        </div>

        <style>{`.input{width:100%;height:40px;padding:0 12px;border:1px solid var(--input);border-radius:6px;background:var(--background);font-size:14px;outline:none}.input:focus{border-color:var(--primary);box-shadow:0 0 0 3px color-mix(in srgb, var(--primary) 25%, transparent)}`}</style>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-foreground/80 mb-1 block">{label}</span>
      {children}
    </label>
  );
}

function GoogleG() {
  return (
    <svg viewBox="0 0 48 48" className="h-4 w-4" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.5 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.7 1.1 7.8 3l5.7-5.7C34 6 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.4-.4-3.5z"/>
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.6 16 18.9 13 24 13c3 0 5.7 1.1 7.8 3l5.7-5.7C34 6 29.3 4 24 4 16.3 4 9.7 8.6 6.3 14.7z"/>
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.6 26.7 36.5 24 36.5c-5.3 0-9.7-3.5-11.3-8.4l-6.5 5C9.6 39.4 16.3 44 24 44z"/>
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.3 4.2-4.2 5.6l6.2 5.2C40.7 35.5 44 30.2 44 24c0-1.2-.1-2.4-.4-3.5z"/>
    </svg>
  );
}
