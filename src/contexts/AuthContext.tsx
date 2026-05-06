import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { onAuthStateChanged, type User } from '../lib/firebase';
import { auth } from '../lib/firebase';
import {
  getLastOrgId,
  ensureOwnerOrganization,
  setLastOrgId,
  type OrgMembership,
  type Role,
} from '../lib/auth';

interface AuthState {
  user: User | null;
  loading: boolean;
  memberships: OrgMembership[];
  currentOrgId: string | null;
  role: Role | null;
  /** Whitelist of page keys for the active membership. `null` = use role defaults. */
  allowedPages: string[] | null;
  switchOrg: (orgId: string) => void;
  /** Reload Firebase Auth user state — call after updateProfile to push fresh displayName/photoURL into context. */
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthState | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [memberships, setMemberships] = useState<OrgMembership[]>([]);
  const [currentOrgId, setCurrentOrgId] = useState<string | null>(getLastOrgId());
  // Bumped after Firebase Auth profile updates so consumers reading user.displayName re-render.
  const [, setRefreshTick] = useState(0);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        try {
          const list = await ensureOwnerOrganization(u);
          setMemberships(list);
          const stored = getLastOrgId();
          const target = list.find((m) => m.orgId === stored) ?? list[0];
          if (target) {
            setCurrentOrgId(target.orgId);
            setLastOrgId(target.orgId);
          }
        } catch (e) {
          console.error('listMemberships failed', e);
        }
      } else {
        setMemberships([]);
        setCurrentOrgId(null);
      }
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const role = useMemo(() => {
    if (!currentOrgId) return null;
    return memberships.find((m) => m.orgId === currentOrgId)?.role ?? null;
  }, [currentOrgId, memberships]);

  const allowedPages = useMemo<string[] | null>(() => {
    if (!currentOrgId) return null;
    const m = memberships.find((m) => m.orgId === currentOrgId);
    return m?.allowedPages && Array.isArray(m.allowedPages) ? m.allowedPages : null;
  }, [currentOrgId, memberships]);

  const value: AuthState = {
    user,
    loading,
    memberships,
    currentOrgId,
    role,
    allowedPages,
    switchOrg: (orgId: string) => {
      setCurrentOrgId(orgId);
      setLastOrgId(orgId);
    },
    refreshUser: async () => {
      const current = auth.currentUser;
      if (!current) return;
      await current.reload();
      // Reload mutates the User instance in place (same reference). Bump a tick so consumers re-read fields.
      setRefreshTick((n) => n + 1);
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within <AuthProvider>');
  return ctx;
}
