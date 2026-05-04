import React from 'react';
import { UserRole, hasPermission } from '../../lib/permissions';

interface RoleGuardProps {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
  permission?: keyof import('../../lib/permissions').ROLES;
  fallback?: React.ReactNode;
  userRole: UserRole | null;
}

/**
 * Role-based component guard
 * Either specify allowedRoles or permission (but not both)
 */
export function RoleGuard({ 
  children, 
  allowedRoles, 
  permission, 
  fallback = null,
  userRole 
}: RoleGuardProps) {
  if (!userRole) {
    return <>{fallback}</>;
  }

  let hasAccess = false;

  if (allowedRoles) {
    hasAccess = allowedRoles.includes(userRole);
  } else if (permission) {
    hasAccess = hasPermission(userRole, permission);
  } else {
    // If neither allowedRoles nor permission is specified, allow access
    hasAccess = true;
  }

  return hasAccess ? <>{children}</> : <>{fallback}</>;
}

/**
 * Higher-order component for role-based protection
 */
export function withRoleGuard<P extends object>(
  Component: React.ComponentType<P>,
  options: Omit<RoleGuardProps, 'children' | 'userRole'> & { userRole: UserRole | null }
) {
  return function WrappedComponent(props: P) {
    return (
      <RoleGuard {...options}>
        <Component {...props} />
      </RoleGuard>
    );
  };
}

/**
 * Hook to check if current user has permission
 */
export function useRolePermission(permission: keyof import('../../lib/permissions').ROLES, userRole: UserRole | null) {
  return hasPermission(userRole, permission);
}
