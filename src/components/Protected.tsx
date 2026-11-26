import { useState, type ReactNode } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useLang } from '../contexts/LangContext';
import { logout, type Role } from '../lib/auth';
import { PAGE_REGISTRY, isPageAllowed, isPathAllowed } from '../lib/pagePermissions';

export function Protected({ children, allow }: { children: ReactNode; allow?: Role[] }) {
  const { user, loading, role, allowedPages } = useAuth();
  const loc = useLocation();
  const navigate = useNavigate();
  const { t, lang } = useLang();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  const firstAllowedPage = PAGE_REGISTRY.find((page) =>
    isPageAllowed(page.key, allowedPages, role)
  );
  const firstAllowedPath = firstAllowedPage ? `/${firstAllowedPage.path}` : null;

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    setSignOutError(null);
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch (error) {
      console.error('AccessDenied logout failed', error);
      setSignOutError(
        lang === 'vi'
          ? 'Không thể đăng xuất. Vui lòng kiểm tra kết nối và thử lại.'
          : 'Could not sign out. Check your connection and try again.'
      );
    } finally {
      setSigningOut(false);
    }
  };

  const renderAccessDenied = (message: ReactNode) => (
    <div className="min-h-[60vh] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-xl rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-sm">
        <div className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          403 · {lang === 'vi' ? 'Quyền truy cập' : 'Access control'}
        </div>
        <h1 className="mt-2 text-xl font-semibold text-foreground">
          {t('protected.accessDenied')}
        </h1>
        <div className="mt-2 text-sm leading-6 text-muted-foreground">
          {message}
        </div>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          {firstAllowedPath && firstAllowedPath !== loc.pathname && (
            <button
              type="button"
              onClick={() => navigate(firstAllowedPath, { replace: true })}
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-95"
            >
              {lang === 'vi' ? 'Đi tới trang được phép' : 'Go to an allowed page'}
            </button>
          )}

          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-input bg-background px-4 text-sm font-semibold text-foreground hover:bg-muted"
          >
            {lang === 'vi' ? 'Tải lại quyền truy cập' : 'Reload access permissions'}
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-input bg-background px-4 text-sm font-semibold text-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
          >
            {signingOut
              ? (lang === 'vi' ? 'Đang đăng xuất…' : 'Signing out…')
              : (lang === 'vi' ? 'Đăng xuất / Đăng nhập lại' : 'Sign out / Sign in again')}
          </button>
        </div>

        {signOutError && (
          <div className="mt-4 rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger" role="alert">
            {signOutError}
          </div>
        )}

        <p className="mt-5 text-xs leading-5 text-muted-foreground">
          {lang === 'vi'
            ? 'Nếu tài khoản vừa được quản trị viên cấp lại quyền, hãy chọn “Tải lại quyền truy cập”. Nếu đang đăng nhập nhầm tài khoản, hãy đăng xuất và đăng nhập lại.'
            : 'If an administrator just changed your permissions, reload access permissions. If you signed in with the wrong account, sign out and sign in again.'}
        </p>
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-sm text-muted-foreground">⏳ {t('common.loadingData')}</div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: loc }} replace />;
  }

  if (allow && role && !allow.includes(role)) {
    return renderAccessDenied(
      <span dangerouslySetInnerHTML={{ __html: t('protected.roleNotPermitted', { role }) }} />
    );
  }

  // Per-page allowedPages check — sub-accounts can be restricted by the admin
  // to a subset of pages. Owner/admin always pass (handled inside isPathAllowed).
  if (!isPathAllowed(loc.pathname, allowedPages, role)) {
    // /dashboard is the application's default post-login landing path. If an
    // admin intentionally disabled Dashboard for a sub-account, route that user
    // to the first page they are actually allowed to use instead of trapping the
    // session on an access-denied screen immediately after login.
    const normalizedPath = loc.pathname.replace(/^\/+|\/+$/g, '');
    if (normalizedPath === 'dashboard' && firstAllowedPage?.path !== 'dashboard') {
      if (firstAllowedPath) {
        return <Navigate to={firstAllowedPath} replace />;
      }
    }

    return renderAccessDenied(t('protected.pageNotPermitted'));
  }

  return <>{children}</>;
}
