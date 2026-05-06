import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useLang } from '../contexts/LangContext';
import type { Role } from '../lib/auth';
import type { ReactNode } from 'react';

export function Protected({ children, allow }: { children: ReactNode; allow?: Role[] }) {
  const { user, loading, role } = useAuth();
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

  return <>{children}</>;
}
