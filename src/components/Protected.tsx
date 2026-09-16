import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useLang } from '../contexts/LangContext';
import type { Role } from '../lib/auth';
import type { ReactNode } from 'react';
import { PAGE_REGISTRY, isPageAllowed, isPathAllowed } from '../lib/pagePermissions';

export function Protected({ children, allow }: { children: ReactNode; allow?: Role[] }) {
  const { user, loading, role, allowedPages } = useAuth();
  const loc = useLocation();
  const { t } = useLang();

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
    return (
      <div className="p-6">
        <h1 className="text-lg font-semibold">{t('protected.accessDenied')}</h1>
        <p className="text-sm text-muted-foreground mt-1" dangerouslySetInnerHTML={{ __html: t('protected.roleNotPermitted', { role }) }} />
      </div>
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
    if (normalizedPath === 'dashboard') {
      const fallback = PAGE_REGISTRY.find((page) =>
        isPageAllowed(page.key, allowedPages, role)
      );
      if (fallback && fallback.path !== 'dashboard') {
        return <Navigate to={`/${fallback.path}`} replace />;
      }
    }

    return (
      <div className="p-6">
        <h1 className="text-lg font-semibold">{t('protected.accessDenied')}</h1>
        <p className="text-sm text-muted-foreground mt-1">
          {t('protected.pageNotPermitted')}
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
