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
  listMemberships,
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
  switchOrg: (orgId: string) => void;
}

const AuthContext = createContext<AuthState | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [memberships, setMemberships] = useState<OrgMembership[]>([]);
  const [currentOrgId, setCurrentOrgId] = useState<string | null>(getLastOrgId());

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        try {
          const initial = await listMemberships(u.uid);
          const list = initial.length > 0 ? initial : await ensureOwnerOrganization(u);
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

  const value: AuthState = {
    user,
    loading,
    memberships,
    currentOrgId,
    role,
    switchOrg: (orgId: string) => {
      setCurrentOrgId(orgId);
      setLastOrgId(orgId);
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within <AuthProvider>');
  return ctx;
}
