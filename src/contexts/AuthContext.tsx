import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { onAuthStateChanged, type User } from '../lib/firebase';
import { auth } from '../lib/firebase';
import {
  getLastOrgId,
  setLastOrgId,
  type OrgMembership,
  type Role,
} from '../lib/auth';
import { ensureSessionMemberships } from '../lib/sessionBootstrap';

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
  // Guards against stale async membership loads winning after a rapid sign-in/sign-out/account switch.
  const authGeneration = useRef(0);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      const generation = ++authGeneration.current;

      // Authentication and authorization are one session transition from the UI's
      // point of view. Keep protected routes in a loading state until memberships
      // for this exact Firebase user have been resolved.
      setLoading(true);
      setUser(u);
      setMemberships([]);
      setCurrentOrgId(null);

      if (!u) {
        if (generation === authGeneration.current) {
          setLoading(false);
        }
        return;
      }

      try {
        const list = await ensureSessionMemberships(u);

        // Firebase may emit another auth event while the Firestore membership
        // request is still in flight. Never commit stale organization data.
        if (
          generation !== authGeneration.current ||
          auth.currentUser?.uid !== u.uid
        ) {
          return;
        }

        setMemberships(list);
        const stored = getLastOrgId();
        const target = list.find((m) => m.orgId === stored) ?? list[0];

        if (target) {
          setCurrentOrgId(target.orgId);
          setLastOrgId(target.orgId);
        }
      } catch (e) {
        if (generation === authGeneration.current) {
          console.error('membership bootstrap failed', e);
        }
      } finally {
        if (generation === authGeneration.current) {
          setLoading(false);
        }
      }
    });

    return () => {
      authGeneration.current += 1;
      unsub();
    };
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
