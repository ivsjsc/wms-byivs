import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useNotifications } from '../contexts/NotificationContext';
import { createSubAccount, type Role } from '../lib/auth';
import { NotificationService } from '../services/notificationService';
import EnhancedUserManagement from '../components/Admin/EnhancedUserManagement';
import AuditLogViewer from '../components/Admin/AuditLogViewer';
import {
  Users,
  Plus,
  Building2,
  FileText,
  ShieldCheck,
  Save,
  Warehouse,
  MapPin,
  Pencil,
  Trash2,
  X,
  ChevronDown,
  ChevronRight,
  Phone,
  Mail,
  Hash,
  Globe,
  Clock,
  Database,
  Download,
  Upload,
  Loader2,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { formatDateVN, formatDateTimeVN } from '../lib/format';
import { writeAuditLog } from '../lib/auditLog';
import { exportOrgData, importOrgData, downloadBackupJSON, readBackupJSON } from '../lib/backup';
import { injectOrgId } from '../lib/firebaseHelpers';

/* ---------- types ---------- */
interface SubAccount {
  id: string;
  username?: string;
  role?: Role;
  warehouseAccess?: string[];
  createdAt?: any;
}

interface OrgInfo {
  name?: string;
  companyName?: string;
  taxId?: string;
  address?: string;
  phone?: string;
  email?: string;
  website?: string;
  bankName?: string;
  bankAccount?: string;
  bankBranch?: string;
  representative?: string;
  representativeTitle?: string;
}

interface WarehouseDoc {
  id: string;
  name?: string;
  code?: string;
  address?: string;
  type?: string;
  zones?: string[];
  contactPerson?: string;
  contactPhone?: string;
  notes?: string;
  active?: boolean;
  createdAt?: any;
}

interface AuditLog {
  id: string;
  action?: string;
  userId?: string;
  detail?: string;
  createdAt?: any;
}

const allRoles: Role[] = ['owner', 'admin', 'ketoankho', 'thukho', 'nhanviensale', 'khach3pl'];
const roleLabels: Record<Role, string> = {
  owner: 'Chủ sở hữu',
  admin: 'Quản trị viên',
  ketoankho: 'Kế toán kho',
  thukho: 'Thủ kho',
  nhanviensale: 'Nhân viên Sale',
  khach3pl: 'Khách 3PL',
};
const warehouseTypes = [
  { value: 'main', label: 'Kho chính' },
  { value: 'branch', label: 'Kho chi nhánh' },
  { value: 'cold', label: 'Kho lạnh' },
  { value: 'bonded', label: 'Kho ngoại quan' },
  { value: '3pl', label: 'Kho 3PL' },
  { value: 'transit', label: 'Kho trung chuyển' },
];

/* ========== Main Component ========== */
export default function Admin() {
  const { user, memberships, currentOrgId: orgId, role } = useAuth();
  const userId = user?.uid ?? null;
  const [tab, setTab] = useState<'users' | 'warehouses' | 'logs' | 'backup'>('users');
  
  console.log('Admin: Main component - currentOrgId:', orgId, 'role:', role, 'user:', user?.uid);

  if (role !== 'owner' && role !== 'admin') {
    console.log('Admin: Access denied - role:', role);
    return (
      <div className="p-6">
        <h1 className="text-lg font-semibold">Cần quyền admin</h1>
        <p className="text-sm text-muted-foreground">
          Vai trò hiện tại: <b>{role ?? '—'}</b>. Chỉ owner/admin được phép vào trang Quản trị.
        </p>
      </div>
    );
  }

  // Debug function to test database access
  const testDatabaseAccess = async () => {
    if (!orgId) {
      console.log('Admin: No orgId for test');
      return;
    }
    try {
      console.log('Admin: Testing database access for orgId:', orgId);
      const testRef = doc(db, 'organizations', orgId, 'subAccounts', 'test-user');
      console.log('Admin: Test doc path:', testRef.path);
      const testSnap = await getDoc(testRef);
      console.log('Admin: Test doc exists:', testSnap.exists());
    } catch (error) {
      console.error('Admin: Database access test failed:', error);
    }
  };

  return (
    <div className="page-container space-y-4">
      <header>
        <h1 className="text-2xl font-bold tracking-tight inline-flex items-center gap-2">
          <ShieldCheck className="h-6 w-6 text-primary" /> Quản trị
        </h1>
        <p className="text-sm text-muted-foreground">
          Người dùng, kho bãi, công ty & nhật ký hệ thống.
        </p>
        <button onClick={testDatabaseAccess} className="ml-4 text-xs bg-blue-500 text-white px-2 py-1 rounded">
          Test DB Access
        </button>
      </header>

      <div className="flex gap-2 border-b border-border overflow-x-auto">
        {([
          { k: 'users', label: 'Người dùng', Icon: Users },
          { k: 'warehouses', label: 'Kho & Công ty', Icon: Building2 },
          { k: 'backup', label: 'Sao lưu', Icon: Database },
          { k: 'logs', label: 'Nhật ký', Icon: FileText },
        ] as const).map(({ k, label, Icon }) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`px-3 py-2 text-sm inline-flex items-center gap-2 border-b-2 -mb-px whitespace-nowrap ${
              tab === k
                ? 'border-primary text-primary font-medium'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>

      {tab === 'users' && <EnhancedUserManagement orgId={orgId} currentUserId={user?.uid || ''} currentUserRole={role || 'admin'} />}
      {tab === 'warehouses' && <TabWarehouses orgId={orgId} isOwner={role === 'owner'} userId={user?.uid} />}
      {tab === 'backup' && <TabBackup orgId={orgId} userId={user?.uid} />}
      {tab === 'logs' && <AuditLogViewer orgId={orgId} />}
    </div>
  );
}

/* ========== Tab: Người dùng ========== */
function TabUsers({ orgId, userId }: { orgId: string | null; userId?: string }) {
  const [subs, setSubs] = useState<SubAccount[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ username: '', password: '', role: 'thukho' as Role, warehouseAccess: '' });
  const [busy, setBusy] = useState(false);
  const { createNotification } = useNotifications();
  const { user, role } = useAuth();

  // Fix user permissions if needed
  const fixUserPermissions = async () => {
    if (!orgId || !userId || role !== 'owner') return;
    
    try {
      const userRef = doc(db, 'organizations', orgId, 'users', userId);
      const userSnap = await getDoc(userRef);
      
      if (!userSnap.exists()) {
        console.log('Admin: Creating missing user document for owner');
        await setDoc(userRef, {
          uid: userId,
          email: user?.email,
          displayName: user?.displayName || 'Owner',
          role: 'owner',
          permissions: ['*'],
          warehouseAccess: [],
          accountType: 'owner',
          orgs: [orgId],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
        console.log('Admin: User document created successfully');
      }
    } catch (error) {
      console.error('Admin: Error fixing user permissions:', error);
    }
  };

  useEffect(() => {
    console.log('Admin: TabUsers useEffect - orgId:', orgId, 'userId:', userId);
    if (!orgId) {
      console.log('Admin: No orgId provided, skipping fetch');
      return;
    }
    
    // Fix user permissions if needed
    fixUserPermissions();
    console.log('Admin: Setting up subAccounts listener for orgId:', orgId);
    const collectionRef = collection(db, 'organizations', orgId, 'subAccounts');
    console.log('Admin: Collection path:', collectionRef.path);
    const unsub = onSnapshot(collectionRef, (snap) => {
      console.log('Admin: Received snapshot, size:', snap.size);
      const list: SubAccount[] = [];
      snap.forEach((d) => {
        console.log('Admin: Found subAccount:', d.id, d.data());
        list.push({ id: d.id, ...(d.data() as any) });
      });
      console.log('Admin: Total subAccounts found:', list.length);
      console.log('Admin: Setting subs state:', list);
      setSubs(list);
    }, (error) => {
      console.error('Admin: Error fetching subAccounts:', error);
      console.error('Admin: Error details:', error.code, error.message);
    });
    return () => {
      console.log('Admin: Cleaning up subAccounts listener');
      unsub();
    };
  }, [orgId, userId]);

  const create = async () => {
    // Enhanced validation
    if (!orgId) {
      alert('⚠ Không tìm thấy tổ chức. Vui lòng đăng nhập lại.');
      return;
    }
    
    if (!form.username.trim()) {
      alert('⚠ Vui lòng nhập tên đăng nhập.');
      return;
    }
    
    if (!form.password.trim()) {
      alert('⚠ Vui lòng nhập mật khẩu.');
      return;
    }
    
    if (form.password.length < 6) {
      alert('⚠ Mật khẩu phải có ít nhất 6 ký tự.');
      return;
    }
    
    if (!form.role) {
      alert('⚠ Vui lòng chọn vai trò.');
      return;
    }
    
    // Check for admin/owner permissions
    if (!role || (role !== 'owner' && role !== 'admin')) {
      alert('⚠ Bạn không có quyền tạo người dùng. Chỉ owner hoặc admin mới có thể tạo tài khoản.');
      return;
    }
    
    setBusy(true);
    try {
      // Check if username already exists (case-insensitive)
      const existingUser = subs.find(sub => sub.username?.toLowerCase() === form.username.toLowerCase());
      if (existingUser) {
        throw new Error(`Tài khoản "${form.username}" đã tồn tại trong tổ chức này.`);
      }
      
      console.log('Admin: Creating subAccount with data:', {
        orgId,
        username: form.username,
        role: form.role,
        warehouseAccess: form.warehouseAccess.split(',').map((s) => s.trim()).filter(Boolean),
      });
      
      const result = await createSubAccount({
        orgId,
        username: form.username,
        password: form.password,
        role: form.role,
        warehouseAccess: form.warehouseAccess.split(',').map((s) => s.trim()).filter(Boolean),
      });
      
      console.log('Admin: subAccount created successfully:', result);
      
      // Success logging
      if (userId) {
        await writeAuditLog(orgId, userId, {
          action: 'CREATE_SUB_ACCOUNT',
          detail: `Tạo tài khoản nội bộ thành công: ${form.username} (${roleLabels[form.role]})`,
          collectionName: 'subAccounts',
          docId: form.username.toLowerCase(),
          meta: { username: form.username, role: form.role, success: true },
        });
      }
      
      setOpen(false);
      setForm({ username: '', password: '', role: 'thukho', warehouseAccess: '' });
      alert('✅ Đã tạo tài khoản nội bộ thành công.');
      
      // Create notification for successful user creation
      if (orgId && userId) {
        await createNotification('task_assigned', {
          taskName: `Tài khoản mới: ${form.username}`,
          taskId: `user-${form.username}`,
          assignedBy: user?.displayName || user?.email || 'Admin',
          priority: 'medium',
        });
      }
    } catch (e: any) {
      console.error('Admin: Error creating subAccount:', e);
      
      // Failure logging
      if (userId && orgId) {
        try {
          await writeAuditLog(orgId, userId, {
            action: 'CREATE_SUB_ACCOUNT',
            detail: `Tạo tài khoản nội bộ thất bại: ${form.username} - ${e?.message || 'Lỗi không xác định'}`,
            collectionName: 'subAccounts',
            docId: form.username.toLowerCase(),
            meta: { username: form.username, role: form.role, success: false, error: e?.message },
          });
        } catch (logError) {
          console.error('Failed to write audit log:', logError);
        }
      }
      
      // Enhanced error messages
      let errorMessage = 'Tạo tài khoản thất bại.';
      
      if (e?.message?.includes('đã tồn tại')) {
        errorMessage = `⚠ ${e.message}`;
      } else if (e?.message?.includes('quyền') || e?.message?.includes('permission')) {
        errorMessage = '⚠ Bạn không có quyền tạo người dùng trong tổ chức này.';
      } else if (e?.message?.includes('không hợp lệ') || e?.message?.includes('invalid')) {
        errorMessage = '⚠ Dữ liệu không hợp lệ. Vui lòng kiểm tra lại thông tin.';
      } else if (e?.message) {
        errorMessage = `⚠ ${e.message}`;
      }
      
      alert(errorMessage);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <button onClick={() => setOpen(true)} className="inline-flex items-center gap-2 h-9 px-3 rounded-md bg-primary text-primary-foreground text-sm font-medium">
          <Plus className="h-4 w-4" /> Tạo tài khoản nội bộ
        </button>
      </div>
      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-xs text-muted-foreground">
            <tr>
              <th className="text-left px-3 py-2">Username</th>
              <th className="text-left px-3 py-2">Vai trò</th>
              <th className="text-left px-3 py-2">Kho được phép</th>
              <th className="text-left px-3 py-2">Tạo lúc</th>
            </tr>
          </thead>
          <tbody>
            {subs.length === 0 && (
              <tr><td colSpan={4} className="text-center text-muted-foreground p-6">Chưa có tài khoản nội bộ.</td></tr>
            )}
            {subs.map((s) => (
              <tr key={s.id} className="border-t border-border hover:bg-muted/30">
                <td className="px-3 py-2 mono">{s.username}</td>
                <td className="px-3 py-2">
                  <span className="tag tag-info">{roleLabels[s.role!] ?? s.role}</span>
                </td>
                <td className="px-3 py-2 text-xs">{s.warehouseAccess?.join(', ') || '— Tất cả —'}</td>
                <td className="px-3 py-2 text-xs">{s.createdAt?.toDate ? formatDateVN(s.createdAt.toDate()) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Drawer tạo tài khoản */}
      {open && (
        <div className="fixed inset-0 z-50 flex">
          <div className="flex-1 bg-black/30" onClick={() => setOpen(false)} />
          <aside className="w-full max-w-md bg-card border-l border-border p-5 space-y-3 overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Tạo tài khoản nội bộ</h2>
              <button onClick={() => setOpen(false)} className="text-muted-foreground hover:text-foreground"><X className="h-5 w-5" /></button>
            </div>
            <Field label="Username" value={form.username} onChange={(v) => setForm({ ...form, username: v })} placeholder="vd: thukho01" />
            <Field label="Mật khẩu (tối thiểu 6 ký tự)" value={form.password} onChange={(v) => setForm({ ...form, password: v })} type="password" />
            <label className="block">
              <span className="text-xs font-medium text-foreground/80 mb-1 block">Vai trò</span>
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm">
                {allRoles.map((r) => <option key={r} value={r}>{roleLabels[r]}</option>)}
              </select>
            </label>
            <Field label="Kho được phép (CSV, để trống = tất cả)" value={form.warehouseAccess} onChange={(v) => setForm({ ...form, warehouseAccess: v })} placeholder="vd: kho-hcm, kho-hn" />
            <div className="text-[11px] text-muted-foreground bg-muted/40 rounded p-2">
              Tài khoản được tạo qua Firebase Auth. Nhân viên dùng username + mật khẩu để đăng nhập.
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setOpen(false)} className="h-10 px-3 rounded-md border border-input text-sm">Huỷ</button>
              <button 
                disabled={busy || !orgId || !role || (role !== 'owner' && role !== 'admin') || !form.username || !form.password || form.password.length < 6 || !form.role} 
                onClick={create} 
                className="h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50"
              >
                {busy ? 'Đang tạo…' : 'Tạo'}
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

/* ========== Tab: Kho & Công ty ========== */
function TabWarehouses({ orgId, isOwner, userId }: { orgId: string | null; isOwner: boolean; userId?: string }) {
  const [section, setSection] = useState<'org' | 'wh'>('org');

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <button
          onClick={() => setSection('org')}
          className={`px-3 py-1.5 text-xs rounded-md font-medium ${section === 'org' ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground hover:text-foreground'}`}
        >
          <Building2 className="inline h-3.5 w-3.5 mr-1" /> Thông tin công ty
        </button>
        <button
          onClick={() => setSection('wh')}
          className={`px-3 py-1.5 text-xs rounded-md font-medium ${section === 'wh' ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground hover:text-foreground'}`}
        >
          <Warehouse className="inline h-3.5 w-3.5 mr-1" /> Danh sách kho
        </button>
      </div>

      {section === 'org' && <OrgInfoSection orgId={orgId} isOwner={isOwner} userId={userId} />}
      {section === 'wh' && <WarehouseSection orgId={orgId} userId={userId} />}
    </div>
  );
}

/* ----- Thông tin công ty ----- */
function OrgInfoSection({ orgId, isOwner, userId }: { orgId: string | null; isOwner: boolean; userId?: string }) {
  const [info, setInfo] = useState<OrgInfo>({});
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!orgId) return;
    const unsub = onSnapshot(doc(db, 'organizations', orgId), (snap) => {
      if (snap.exists()) setInfo(snap.data() as OrgInfo);
    });
    return () => unsub();
  }, [orgId]);

  const save = async () => {
    if (!orgId) return;
    setBusy(true);
    try {
      await updateDoc(doc(db, 'organizations', orgId), {
        ...info,
        updatedAt: serverTimestamp(),
      });
      if (userId) {
        writeAuditLog(orgId, userId, {
          action: 'UPDATE_ORG_INFO',
          detail: `Cập nhật thông tin tổ chức: ${info.name ?? orgId}`,
          collectionName: 'organizations',
          docId: orgId,
        });
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e) {
      console.error(e);
      alert('Lưu thất bại. Kiểm tra quyền truy cập.');
    } finally {
      setBusy(false);
    }
  };

  const up = (key: keyof OrgInfo, val: string) => setInfo((prev) => ({ ...prev, [key]: val }));

  return (
    <div className="bg-card border border-border rounded-lg p-5 space-y-5">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-base inline-flex items-center gap-2">
          <Building2 className="h-5 w-5 text-primary" /> Thông tin tổ chức / Công ty
        </h3>
        <button
          onClick={save}
          disabled={busy}
          className="inline-flex items-center gap-2 h-9 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50"
        >
          <Save className="h-4 w-4" /> {busy ? 'Đang lưu…' : saved ? '✓ Đã lưu' : 'Lưu thay đổi'}
        </button>
      </div>

      {/* Cơ bản */}
      <fieldset className="space-y-3">
        <legend className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Thông tin cơ bản</legend>
        <div className="grid md:grid-cols-2 gap-3">
          <Field label="Tên tổ chức (hiển thị)" value={info.name ?? ''} onChange={(v) => up('name', v)} placeholder="VD: IVS Logistics" icon={<Building2 className="h-4 w-4" />} />
          <Field label="Tên pháp nhân (công ty)" value={info.companyName ?? ''} onChange={(v) => up('companyName', v)} placeholder="VD: Công ty TNHH IVS Việt Nam" icon={<FileText className="h-4 w-4" />} />
        </div>
        <div className="grid md:grid-cols-2 gap-3">
          <Field label="Mã số thuế (MST)" value={info.taxId ?? ''} onChange={(v) => up('taxId', v)} placeholder="VD: 0123456789" icon={<Hash className="h-4 w-4" />} />
          <Field label="Người đại diện" value={info.representative ?? ''} onChange={(v) => up('representative', v)} placeholder="Họ và tên" />
        </div>
        <div className="grid md:grid-cols-2 gap-3">
          <Field label="Chức danh" value={info.representativeTitle ?? ''} onChange={(v) => up('representativeTitle', v)} placeholder="VD: Giám đốc" />
          <Field label="Địa chỉ" value={info.address ?? ''} onChange={(v) => up('address', v)} placeholder="Số nhà, đường, quận/huyện, tỉnh/TP" icon={<MapPin className="h-4 w-4" />} />
        </div>
      </fieldset>

      {/* Liên hệ */}
      <fieldset className="space-y-3">
        <legend className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Liên hệ</legend>
        <div className="grid md:grid-cols-3 gap-3">
          <Field label="Số điện thoại" value={info.phone ?? ''} onChange={(v) => up('phone', v)} placeholder="0901 234 567" icon={<Phone className="h-4 w-4" />} />
          <Field label="Email" value={info.email ?? ''} onChange={(v) => up('email', v)} placeholder="info@company.vn" icon={<Mail className="h-4 w-4" />} type="email" />
          <Field label="Website" value={info.website ?? ''} onChange={(v) => up('website', v)} placeholder="https://company.vn" icon={<Globe className="h-4 w-4" />} />
        </div>
      </fieldset>

      {/* Ngân hàng */}
      <fieldset className="space-y-3">
        <legend className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Thông tin ngân hàng</legend>
        <div className="grid md:grid-cols-3 gap-3">
          <Field label="Ngân hàng" value={info.bankName ?? ''} onChange={(v) => up('bankName', v)} placeholder="VD: Vietcombank" />
          <Field label="Số tài khoản" value={info.bankAccount ?? ''} onChange={(v) => up('bankAccount', v)} placeholder="0123456789" />
          <Field label="Chi nhánh" value={info.bankBranch ?? ''} onChange={(v) => up('bankBranch', v)} placeholder="VD: Hà Nội" />
        </div>
      </fieldset>

      <div className="text-[11px] text-muted-foreground bg-muted/40 rounded p-2">
        Thông tin công ty sẽ hiển thị trên phiếu nhập/xuất kho, biên bản kiểm kê và các mẫu in A5.
        {!isOwner && ' (Chỉ owner được phép thay đổi thông tin tổ chức.)'}
      </div>
    </div>
  );
}

/* ----- Danh sách kho ----- */
function WarehouseSection({ orgId, userId }: { orgId: string | null; userId?: string }) {
  const [whs, setWhs] = useState<WarehouseDoc[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    if (!orgId) return;
    const unsub = onSnapshot(collection(db, 'organizations', orgId, 'warehouses'), (snap) => {
      const list: WarehouseDoc[] = [];
      snap.forEach((d) => list.push({ id: d.id, ...(d.data() as any) }));
      list.sort((a, b) => (a.code ?? '').localeCompare(b.code ?? ''));
      setWhs(list);
    });
    return () => unsub();
  }, [orgId]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{whs.length} kho đã cấu hình</p>
        <button onClick={() => setShowForm(true)} className="inline-flex items-center gap-2 h-9 px-3 rounded-md bg-primary text-primary-foreground text-sm font-medium">
          <Plus className="h-4 w-4" /> Thêm kho
        </button>
      </div>

      {whs.length === 0 && !showForm && (
        <div className="bg-card border border-border border-dashed rounded-lg p-8 text-center">
          <Warehouse className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
          <p className="text-sm text-muted-foreground">Chưa có kho nào. Nhấn "Thêm kho" để bắt đầu.</p>
        </div>
      )}

      {showForm && (
        <WarehouseForm
          orgId={orgId}
          userId={userId}
          onClose={() => setShowForm(false)}
        />
      )}

      {whs.map((wh) => (
        <WarehouseCard
          key={wh.id}
          wh={wh}
          orgId={orgId}
          userId={userId}
          expanded={openId === wh.id}
          onToggle={() => setOpenId(openId === wh.id ? null : wh.id)}
        />
      ))}
    </div>
  );
}

/* ----- Warehouse Card ----- */
function WarehouseCard({
  wh,
  orgId,
  userId,
  expanded,
  onToggle,
}: {
  key?: string;
  wh: WarehouseDoc;
  orgId: string | null;
  userId?: string;
  expanded: boolean;
  onToggle: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [zoneInput, setZoneInput] = useState('');
  const [busy, setBusy] = useState(false);

  const typeLabel = warehouseTypes.find((t) => t.value === wh.type)?.label ?? wh.type ?? '—';

  const addZone = async () => {
    if (!orgId || !zoneInput.trim()) return;
    const newZones = [...(wh.zones ?? []), ...zoneInput.split(',').map((z) => z.trim()).filter(Boolean)];
    const unique = [...new Set(newZones)];
    await updateDoc(doc(db, 'organizations', orgId, 'warehouses', wh.id), { zones: unique, updatedAt: serverTimestamp() });
    setZoneInput('');
  };

  const removeZone = async (zone: string) => {
    if (!orgId) return;
    const newZones = (wh.zones ?? []).filter((z) => z !== zone);
    await updateDoc(doc(db, 'organizations', orgId, 'warehouses', wh.id), { zones: newZones, updatedAt: serverTimestamp() });
  };

  const deleteWh = async () => {
    if (!orgId) return;
    if (!confirm(`Xoá kho "${wh.name}"? Thao tác này không thể hoàn tác.`)) return;
    setBusy(true);
    try {
      await deleteDoc(doc(db, 'organizations', orgId, 'warehouses', wh.id));
      if (userId) {
        writeAuditLog(orgId, userId, {
          action: 'DELETE_WAREHOUSE',
          detail: `Xoá kho: ${wh.name} (${wh.code ?? wh.id})`,
          collectionName: 'warehouses',
          docId: wh.id,
        });
      }
    } catch (e) {
      console.error(e);
      alert('Xoá kho thất bại.');
    } finally {
      setBusy(false);
    }
  };

  const toggleActive = async () => {
    if (!orgId) return;
    const newActive = !(wh.active ?? true);
    await updateDoc(doc(db, 'organizations', orgId, 'warehouses', wh.id), { active: newActive, updatedAt: serverTimestamp() });
    if (userId) {
      writeAuditLog(orgId, userId, {
        action: 'TOGGLE_WAREHOUSE',
        detail: `${newActive ? 'Kích hoạt' : 'Vô hiệu'} kho: ${wh.name} (${wh.code ?? wh.id})`,
        collectionName: 'warehouses',
        docId: wh.id,
        meta: { active: newActive },
      });
    }
  };

  return (
    <div className={`bg-card border rounded-lg overflow-hidden ${wh.active === false ? 'border-border/50 opacity-70' : 'border-border'}`}>
      {/* Header */}
      <button onClick={onToggle} className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-muted/30 transition-colors">
        {expanded ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
        <Warehouse className="h-5 w-5 text-primary" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-medium">{wh.name || 'Chưa đặt tên'}</span>
            {wh.code && <span className="mono text-xs bg-muted px-1.5 py-0.5 rounded">{wh.code}</span>}
            <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${wh.active === false ? 'bg-danger/10 text-danger' : 'bg-success/10 text-success'}`}>
              {wh.active === false ? 'Tạm ngừng' : 'Hoạt động'}
            </span>
          </div>
          <div className="text-xs text-muted-foreground mt-0.5 flex items-center gap-3">
            <span>{typeLabel}</span>
            {wh.address && <span className="truncate"><MapPin className="inline h-3 w-3 mr-0.5" />{wh.address}</span>}
            {wh.zones && <span>{wh.zones.length} zones</span>}
          </div>
        </div>
      </button>

      {/* Expanded detail */}
      {expanded && (
        <div className="border-t border-border px-4 py-4 space-y-4">
          {editing ? (
            <WarehouseForm orgId={orgId} userId={userId} wh={wh} onClose={() => setEditing(false)} />
          ) : (
            <>
              {/* Info grid */}
              <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-3 text-sm">
                <InfoItem label="Mã kho" value={wh.code} />
                <InfoItem label="Loại kho" value={typeLabel} />
                <InfoItem label="Trạng thái" value={wh.active === false ? 'Tạm ngừng' : 'Hoạt động'} />
                <InfoItem label="Địa chỉ" value={wh.address} />
                <InfoItem label="Người liên hệ" value={wh.contactPerson} />
                <InfoItem label="SĐT liên hệ" value={wh.contactPhone} />
                {wh.notes && <div className="sm:col-span-2 md:col-span-3"><InfoItem label="Ghi chú" value={wh.notes} /></div>}
              </div>

              {/* Zones */}
              <div>
                <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                  Zones / Khu vực ({(wh.zones ?? []).length})
                </div>
                <div className="flex flex-wrap gap-2 mb-2">
                  {(wh.zones ?? []).length === 0 && (
                    <span className="text-xs text-muted-foreground">Chưa có zone.</span>
                  )}
                  {(wh.zones ?? []).map((z) => (
                    <span key={z} className="inline-flex items-center gap-1 bg-muted px-2 py-1 rounded text-xs font-medium group">
                      <MapPin className="h-3 w-3 text-primary" /> {z}
                      <button onClick={() => removeZone(z)} className="text-muted-foreground hover:text-danger opacity-0 group-hover:opacity-100 transition-opacity" title="Xoá zone">
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    value={zoneInput}
                    onChange={(e) => setZoneInput(e.target.value)}
                    placeholder="Thêm zone (vd: A1, A2, B1)"
                    className="flex-1 h-8 px-2 text-xs rounded-md border border-input bg-background focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none"
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addZone())}
                  />
                  <button onClick={addZone} className="h-8 px-3 rounded-md bg-primary text-primary-foreground text-xs font-medium">
                    <Plus className="h-3 w-3 inline mr-1" /> Thêm
                  </button>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2 pt-2 border-t border-border">
                <button onClick={() => setEditing(true)} className="inline-flex items-center gap-1 h-8 px-3 rounded-md border border-input text-xs font-medium hover:bg-muted">
                  <Pencil className="h-3 w-3" /> Sửa thông tin
                </button>
                <button onClick={toggleActive} className="inline-flex items-center gap-1 h-8 px-3 rounded-md border border-input text-xs font-medium hover:bg-muted">
                  {wh.active === false ? '▶ Kích hoạt' : '⏸ Tạm ngừng'}
                </button>
                <button onClick={deleteWh} disabled={busy} className="inline-flex items-center gap-1 h-8 px-3 rounded-md border border-danger/40 text-danger text-xs font-medium hover:bg-danger/10 ml-auto disabled:opacity-50">
                  <Trash2 className="h-3 w-3" /> Xoá kho
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/* ----- Warehouse Form (create / edit) ----- */
function WarehouseForm({ orgId, userId, wh, onClose }: { orgId: string | null; userId?: string; wh?: WarehouseDoc; onClose: () => void }) {
  const [form, setForm] = useState({
    name: wh?.name ?? '',
    code: wh?.code ?? '',
    address: wh?.address ?? '',
    type: wh?.type ?? 'main',
    contactPerson: wh?.contactPerson ?? '',
    contactPhone: wh?.contactPhone ?? '',
    notes: wh?.notes ?? '',
    zones: (wh?.zones ?? []).join(', '),
  });
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!orgId || !form.name) return;
    setBusy(true);
    try {
      const data = {
        name: form.name,
        code: form.code || form.name.toLowerCase().replace(/\s+/g, '-'),
        address: form.address,
        type: form.type,
        contactPerson: form.contactPerson,
        contactPhone: form.contactPhone,
        notes: form.notes,
        zones: form.zones.split(',').map((z) => z.trim()).filter(Boolean),
        active: true,
        updatedAt: serverTimestamp(),
      };
      if (wh) {
        await updateDoc(doc(db, 'organizations', orgId, 'warehouses', wh.id), data);
        if (userId) {
          writeAuditLog(orgId, userId, {
            action: 'UPDATE_WAREHOUSE',
            detail: `Cập nhật kho: ${form.name} (${data.code})`,
            collectionName: 'warehouses',
            docId: wh.id,
          });
        }
      } else {
        const ref = await addDoc(collection(db, 'organizations', orgId, 'warehouses'), {
          ...data,
          createdAt: serverTimestamp(),
        });
        if (userId) {
          writeAuditLog(orgId, userId, {
            action: 'CREATE_WAREHOUSE',
            detail: `Tạo kho mới: ${form.name} (${data.code})`,
            collectionName: 'warehouses',
            docId: ref.id,
          });
        }
      }
      onClose();
    } catch (e) {
      console.error(e);
      alert('Lưu kho thất bại.');
    } finally {
      setBusy(false);
    }
  };

  const up = (key: string, val: string) => setForm((p) => ({ ...p, [key]: val }));

  return (
    <form onSubmit={submit} className="bg-card border border-border rounded-lg p-4 space-y-3">
      <h3 className="font-semibold text-sm">{wh ? 'Chỉnh sửa kho' : 'Thêm kho mới'}</h3>
      <div className="grid md:grid-cols-2 gap-3">
        <Field label="Tên kho *" value={form.name} onChange={(v) => up('name', v)} placeholder="VD: Kho Tân Bình" icon={<Warehouse className="h-4 w-4" />} />
        <Field label="Mã kho" value={form.code} onChange={(v) => up('code', v)} placeholder="VD: kho-tb (tự tạo nếu để trống)" icon={<Hash className="h-4 w-4" />} />
      </div>
      <div className="grid md:grid-cols-2 gap-3">
        <label className="block">
          <span className="text-xs font-medium text-foreground/80 mb-1 block">Loại kho</span>
          <select value={form.type} onChange={(e) => up('type', e.target.value)} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm">
            {warehouseTypes.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </label>
        <Field label="Địa chỉ" value={form.address} onChange={(v) => up('address', v)} placeholder="Số nhà, đường, quận, TP" icon={<MapPin className="h-4 w-4" />} />
      </div>
      <div className="grid md:grid-cols-2 gap-3">
        <Field label="Người liên hệ" value={form.contactPerson} onChange={(v) => up('contactPerson', v)} placeholder="Họ tên" />
        <Field label="SĐT liên hệ" value={form.contactPhone} onChange={(v) => up('contactPhone', v)} placeholder="0901 234 567" icon={<Phone className="h-4 w-4" />} />
      </div>
      <Field label="Zones / Khu vực (CSV)" value={form.zones} onChange={(v) => up('zones', v)} placeholder="A1, A2, B1, B2, C1" icon={<MapPin className="h-4 w-4" />} />
      <Field label="Ghi chú" value={form.notes} onChange={(v) => up('notes', v)} placeholder="Mô tả thêm (không bắt buộc)" />
      <div className="flex justify-end gap-2 pt-1">
        <button type="button" onClick={onClose} className="h-9 px-3 rounded-md border border-input text-sm">Huỷ</button>
        <button type="submit" disabled={busy || !form.name} className="h-9 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50">
          {busy ? 'Đang lưu…' : wh ? 'Cập nhật' : 'Tạo kho'}
        </button>
      </div>
    </form>
  );
}

/* ========== Tab: Sao lưu / Khôi phục ========== */
function TabBackup({ orgId, userId }: { orgId: string | null; userId?: string }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [confirmRestore, setConfirmRestore] = useState<{ file: File; data: any } | null>(null);
  const [clearFirst, setClearFirst] = useState(false);

  const handleExport = async () => {
    if (!orgId) return;
    setBusy(true);
    setMsg('');
    try {
      const backup = await exportOrgData(orgId, (m) => setMsg(m));
      downloadBackupJSON(backup);
      const totalDocs = Object.values(backup.collections).reduce((s, arr) => s + (arr?.length ?? 0), 0);
      setMsg(`Xuất thành công ${totalDocs} bản ghi.`);
    } catch (e) {
      console.error(e);
      setMsg('Xuất dữ liệu thất bại.');
    } finally {
      setBusy(false);
    }
  };

  const handleFileSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    try {
      const data = await readBackupJSON(file);
      setConfirmRestore({ file, data });
    } catch (err: any) {
      alert(err?.message ?? 'Không đọc được file JSON.');
    }
  };

  const handleRestore = async () => {
    if (!orgId || !userId || !confirmRestore) return;
    setBusy(true);
    setMsg('');
    try {
      const result = await importOrgData(orgId, userId, confirmRestore.data, { clearFirst }, (m) => setMsg(m));
      setMsg(`Khôi phục thành công ${result.total} bản ghi.`);
      setConfirmRestore(null);
    } catch (e) {
      console.error(e);
      setMsg('Khôi phục dữ liệu thất bại.');
    } finally {
      setBusy(false);
    }
  };

  const handleLoadSample = async () => {
    if (!orgId || !userId) return;
    setBusy(true);
    setMsg('');
    try {
      setMsg('Đang tải file mẫu...');
      const resp = await fetch('/sample-backup.json');
      const data = await resp.json();
      data.orgId = orgId; // Override orgId to current org
      const result = await importOrgData(orgId, userId, data, { clearFirst: false }, (m) => setMsg(m));
      setMsg(`Đã nhập ${result.total} bản ghi dữ liệu mẫu.`);
    } catch (e) {
      console.error(e);
      setMsg('Nhập dữ liệu mẫu thất bại.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Export */}
      <div className="bg-card border border-border rounded-lg p-5 space-y-3">
        <h3 className="font-semibold text-base inline-flex items-center gap-2">
          <Download className="h-5 w-5 text-primary" /> Xuất / Sao lưu dữ liệu
        </h3>
        <p className="text-sm text-muted-foreground">
          Xuất toàn bộ dữ liệu tổ chức ra file JSON. Bao gồm: sản phẩm, kho, tồn kho, phiếu nhập/xuất, đơn hàng, điều chuyển, kiểm kê, nhật ký.
        </p>
        <button
          onClick={handleExport}
          disabled={busy}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50"
        >
          {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> Đang xuất...</> : <><Download className="h-4 w-4" /> Xuất file JSON</>}
        </button>
      </div>

      {/* Import */}
      <div className="bg-card border border-border rounded-lg p-5 space-y-3">
        <h3 className="font-semibold text-base inline-flex items-center gap-2">
          <Upload className="h-5 w-5 text-warning" /> Nhập / Khôi phục dữ liệu
        </h3>
        <p className="text-sm text-muted-foreground">
          Khôi phục dữ liệu từ file JSON backup. Hỗ trợ merge (gộp) hoặc thay thế hoàn toàn.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => fileRef.current?.click()}
            disabled={busy}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-md border border-input bg-card text-sm font-medium disabled:opacity-50"
          >
            <Upload className="h-4 w-4" /> Chọn file JSON
          </button>
          <input ref={fileRef} type="file" accept=".json" className="hidden" onChange={handleFileSelect} />
          <button
            onClick={handleLoadSample}
            disabled={busy}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-md border border-primary/30 bg-primary/5 text-primary text-sm font-medium disabled:opacity-50"
          >
            <Database className="h-4 w-4" /> Nhập dữ liệu mẫu
          </button>
        </div>
      </div>

      {/* Confirm restore dialog */}
      {confirmRestore && (
        <div className="bg-warning/5 border border-warning/30 rounded-lg p-5 space-y-3">
          <div className="flex items-center gap-2 text-warning font-semibold">
            <AlertTriangle className="h-5 w-5" /> Xác nhận khôi phục
          </div>
          <div className="text-sm space-y-1">
            <p>Org gốc: <b>{confirmRestore.data.orgId}</b></p>
            <p>Ngày xuất: <b>{confirmRestore.data.exportedAt}</b></p>
            <p>Collections: <b>{Object.keys(confirmRestore.data.collections).join(', ')}</b></p>
            <p>Tổng bản ghi: <b>{Object.values(confirmRestore.data.collections as Record<string, any[]>).reduce((s: number, arr) => s + (arr?.length ?? 0), 0)}</b></p>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={clearFirst} onChange={(e) => setClearFirst(e.target.checked)} className="rounded border-input" />
            <span className="text-danger font-medium">Xoá dữ liệu cũ trước khi khôi phục</span>
          </label>
          <div className="flex gap-2">
            <button onClick={() => setConfirmRestore(null)} className="h-10 px-3 rounded-md border border-input text-sm">Huỷ</button>
            <button
              onClick={handleRestore}
              disabled={busy}
              className="h-10 px-4 rounded-md bg-warning text-warning-foreground text-sm font-medium disabled:opacity-50"
            >
              {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> Đang khôi phục...</> : 'Khôi phục ngay'}
            </button>
          </div>
        </div>
      )}

      {/* Status message */}
      {msg && (
        <div className={`rounded-lg p-3 text-sm flex items-center gap-2 ${msg.includes('thất bại') ? 'bg-danger/10 text-danger' : 'bg-success/10 text-success'}`}>
          {msg.includes('thất bại') ? <AlertTriangle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
          {msg}
        </div>
      )}
    </div>
  );
}

/* ========== Tab: Nhật ký ========== */
function TabLogs({ orgId }: { orgId: string | null }) {
  const [logs, setLogs] = useState<AuditLog[]>([]);

  useEffect(() => {
    if (!orgId) return;
    const q = query(
      collection(db, 'organizations', orgId, 'auditLogs'),
      orderBy('createdAt', 'desc'),
    );
    const unsub = onSnapshot(q, (snap) => {
      const list: AuditLog[] = [];
      snap.forEach((d) => list.push({ id: d.id, ...(d.data() as any) }));
      setLogs(list);
    });
    return () => unsub();
  }, [orgId]);

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Nhật ký bất biến — ghi lại mọi thao tác nhập/xuất/chỉnh sửa. Không thể xoá hoặc sửa.
      </p>
      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-xs text-muted-foreground">
            <tr>
              <th className="text-left px-3 py-2 w-[160px]">Thời gian</th>
              <th className="text-left px-3 py-2">Hành động</th>
              <th className="text-left px-3 py-2">Người thực hiện</th>
              <th className="text-left px-3 py-2">Chi tiết</th>
            </tr>
          </thead>
          <tbody>
            {logs.length === 0 && (
              <tr>
                <td colSpan={4} className="text-center text-muted-foreground p-8">
                  <Clock className="h-8 w-8 mx-auto mb-2 text-muted-foreground/50" />
                  Chưa có nhật ký. Các thao tác nhập/xuất/kiểm kê sẽ được ghi lại tại đây.
                </td>
              </tr>
            )}
            {logs.map((log) => (
              <tr key={log.id} className="border-t border-border hover:bg-muted/30">
                <td className="px-3 py-2 text-xs tabular whitespace-nowrap">
                  {log.createdAt?.toDate ? formatDateTimeVN(log.createdAt.toDate()) : '—'}
                </td>
                <td className="px-3 py-2">
                  <span className={`tag ${
                    (log.action ?? '').startsWith('CREATE') ? 'tag-success'
                    : (log.action ?? '').startsWith('DELETE') ? 'tag-danger'
                    : (log.action ?? '').startsWith('UPDATE') || (log.action ?? '').startsWith('TOGGLE') ? 'tag-warning'
                    : 'tag-muted'
                  }`}>{log.action ?? '—'}</span>
                </td>
                <td className="px-3 py-2 text-xs mono">{log.userId?.slice(-8) ?? '—'}</td>
                <td className="px-3 py-2 text-xs text-muted-foreground truncate max-w-[300px]">{log.detail ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ========== Shared Components ========== */
function InfoItem({ label, value }: { label: string; value?: string }) {
  return (
    <div>
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className="text-sm font-medium">{value || '—'}</div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = 'text',
  placeholder,
  icon,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
  icon?: ReactNode;
}) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-foreground/80 mb-1 block">{label}</span>
      <div className="relative">
        {icon && <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">{icon}</span>}
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={`w-full h-10 rounded-md border border-input bg-background text-sm focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none ${icon ? 'pl-9 pr-3' : 'px-3'}`}
        />
      </div>
    </label>
  );
}
