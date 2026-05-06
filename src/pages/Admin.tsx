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
import { useLang } from '../contexts/LangContext';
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

/* ========== Main Component ========== */
export default function Admin() {
  const { user, memberships, currentOrgId: orgId, role } = useAuth();
  const { t } = useLang();
  
  const allRoles: Role[] = ['owner', 'admin', 'ketoankho', 'thukho', 'nhanviensale', 'khach3pl'];
  const roleLabels: Record<Role, string> = {
    owner: t('role.owner'),
    admin: t('role.admin'),
    ketoankho: t('role.ketoankho'),
    thukho: t('role.thukho'),
    nhanviensale: t('role.nhanviensale'),
    khach3pl: t('role.khach3pl'),
  };
  const warehouseTypes = [
    { value: 'main', label: t('admin.warehouseMain') },
    { value: 'branch', label: t('admin.warehouseBranch') },
    { value: 'cold', label: t('admin.warehouseCold') },
    { value: 'bonded', label: t('admin.warehouseBonded') },
    { value: '3pl', label: t('admin.warehouse3pl') },
    { value: 'transit', label: t('admin.warehouseTransit') },
  ];
  const userId = user?.uid ?? null;
  const [tab, setTab] = useState<'users' | 'warehouses' | 'logs' | 'backup'>('users');
  
  
  if (role !== 'owner' && role !== 'admin') {
    return (
      <div className="p-6">
        <h1 className="text-lg font-semibold" data-lang-key="admin.accessRequired">{t('admin.accessRequired')}</h1>
        <p className="text-sm text-muted-foreground" data-lang-key="admin.accessDenied">
          {t('admin.accessDenied')}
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
          <ShieldCheck className="h-6 w-6 text-primary" /> <span data-lang-key="nav.admin">{t('nav.admin')}</span>
        </h1>
        <p className="text-sm text-muted-foreground" data-lang-key="admin.subtitle">
          {t('admin.subtitle')}
        </p>
        <button onClick={testDatabaseAccess} className="ml-4 text-xs bg-blue-500 text-white px-2 py-1 rounded" data-lang-key="admin_test_db">
          {t('admin_test_db')}
        </button>
      </header>

      <div className="flex gap-2 border-b border-border overflow-x-auto">
        {([
          { k: 'users', label: t('admin.users'), Icon: Users },
          { k: 'warehouses', label: t('admin.warehouses'), Icon: Building2 },
          { k: 'backup', label: t('admin.backup'), Icon: Database },
          { k: 'logs', label: t('admin.logs'), Icon: FileText },
        ] as const).map(({ k, label, Icon }) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`px-3 py-2 text-sm inline-flex items-center gap-2 border-b-2 -mb-px whitespace-nowrap ${
              tab === k
                ? 'border-primary text-primary font-medium'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
            data-lang-key={`admin.${k}`}
          >
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>

      {tab === 'users' && <EnhancedUserManagement
        orgId={orgId}
        currentUserId={user?.uid || ''}
        currentUserRole={role || 'admin'}
        currentUserName={user?.displayName || user?.email || ''}
        currentUserEmail={user?.email || ''}
      />}
      {tab === 'warehouses' && <TabWarehouses orgId={orgId} isOwner={role === 'owner'} userId={user?.uid} />}
      {tab === 'backup' && <TabBackup orgId={orgId} userId={user?.uid} />}
      {tab === 'logs' && <AuditLogViewer orgId={orgId} currentUserRole={role} currentUserId={user?.uid || ''} />}
    </div>
  );
}


/* ========== Tab: Kho & Công ty ========== */
function TabWarehouses({ orgId, isOwner, userId }: { orgId: string | null; isOwner: boolean; userId?: string }) {
  const { t } = useLang();
  const [section, setSection] = useState<'org' | 'wh'>('org');

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <button
          onClick={() => setSection('org')}
          className={`px-3 py-1.5 text-xs rounded-md font-medium ${section === 'org' ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground hover:text-foreground'}`}
          data-lang-key="admin.companyInfo"
        >
          <Building2 className="inline h-3.5 w-3.5 mr-1" /> {t('admin.companyInfo')}
        </button>
        <button
          onClick={() => setSection('wh')}
          className={`px-3 py-1.5 text-xs rounded-md font-medium ${section === 'wh' ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground hover:text-foreground'}`}
          data-lang-key="admin.warehouseList"
        >
          <Warehouse className="inline h-3.5 w-3.5 mr-1" /> {t('admin.warehouseList')}
        </button>
      </div>

      {section === 'org' && <OrgInfoSection orgId={orgId} isOwner={isOwner} userId={userId} />}
      {section === 'wh' && <WarehouseSection orgId={orgId} userId={userId} />}
    </div>
  );
}

/* ----- Thông tin công ty ----- */
function OrgInfoSection({ orgId, isOwner, userId }: { orgId: string | null; isOwner: boolean; userId?: string }) {
  const { t } = useLang();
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
      alert(t('admin.saveFailed'));
    } finally {
      setBusy(false);
    }
  };

  const up = (key: keyof OrgInfo, val: string) => setInfo((prev) => ({ ...prev, [key]: val }));

  return (
    <div className="bg-card border border-border rounded-lg p-5 space-y-5">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-base inline-flex items-center gap-2" data-lang-key="admin.companyInfo">
          <Building2 className="h-5 w-5 text-primary" /> {t('admin.companyInfo')}
        </h3>
        <button
          onClick={save}
          disabled={busy}
          className="inline-flex items-center gap-2 h-9 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50"
        >
          <Save className="h-4 w-4" /> {busy ? t('common.loading') : saved ? t('admin.saved') : t('admin.save')}
        </button>
      </div>

      {/* Cơ bản */}
      <fieldset className="space-y-3">
        <legend className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2" data-lang-key="common.basicInfo">
          {t('common.basicInfo')}
        </legend>
        <div className="grid md:grid-cols-2 gap-3">
          <Field label={t('common.orgName')} value={info.name ?? ''} onChange={(v) => up('name', v)} placeholder={t('common.orgNamePlaceholder')} icon={<Building2 className="h-4 w-4" />} />
          <Field label={t('common.companyLegalName')} value={info.companyName ?? ''} onChange={(v) => up('companyName', v)} placeholder={t('common.companyLegalNamePlaceholder')} icon={<FileText className="h-4 w-4" />} />
        </div>
        <div className="grid md:grid-cols-2 gap-3">
          <Field label={t('common.taxId')} value={info.taxId ?? ''} onChange={(v) => up('taxId', v)} placeholder={t('common.taxIdPlaceholder')} icon={<Hash className="h-4 w-4" />} />
          <Field label={t('common.representative')} value={info.representative ?? ''} onChange={(v) => up('representative', v)} placeholder={t('common.representativePlaceholder')} />
        </div>
        <div className="grid md:grid-cols-2 gap-3">
          <Field label={t('common.representativeTitle')} value={info.representativeTitle ?? ''} onChange={(v) => up('representativeTitle', v)} placeholder={t('common.representativeTitlePlaceholder')} />
          <Field label={t('common.address')} value={info.address ?? ''} onChange={(v) => up('address', v)} placeholder={t('common.addressPlaceholder')} icon={<MapPin className="h-4 w-4" />} />
        </div>
      </fieldset>

      {/* Liên hệ */}
      <fieldset className="space-y-3">
        <legend className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2" data-lang-key="common.contactInfo">
          {t('common.contactInfo')}
        </legend>
        <div className="grid md:grid-cols-3 gap-3">
          <Field label={t('common.phone')} value={info.phone ?? ''} onChange={(v) => up('phone', v)} placeholder={t('common.phonePlaceholder')} icon={<Phone className="h-4 w-4" />} />
          <Field label={t('common.email')} value={info.email ?? ''} onChange={(v) => up('email', v)} placeholder={t('common.emailPlaceholder')} icon={<Mail className="h-4 w-4" />} type="email" />
          <Field label={t('common.website')} value={info.website ?? ''} onChange={(v) => up('website', v)} placeholder={t('common.websitePlaceholder')} icon={<Globe className="h-4 w-4" />} />
        </div>
      </fieldset>

      {/* Ngân hàng */}
      <fieldset className="space-y-3">
        <legend className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2" data-lang-key="common.bankInfo">
          {t('common.bankInfo')}
        </legend>
        <div className="grid md:grid-cols-3 gap-3">
          <Field label={t('common.bankName')} value={info.bankName ?? ''} onChange={(v) => up('bankName', v)} placeholder={t('common.bankNamePlaceholder')} />
          <Field label={t('common.accountNumber')} value={info.bankAccount ?? ''} onChange={(v) => up('bankAccount', v)} placeholder={t('common.accountNumberPlaceholder')} />
          <Field label={t('common.branch')} value={info.bankBranch ?? ''} onChange={(v) => up('bankBranch', v)} placeholder={t('common.branchPlaceholder')} />
        </div>
      </fieldset>

      <div className="text-[11px] text-muted-foreground bg-muted/40 rounded p-2">
        {t('common.orgInfoMessage')}
        {!isOwner && ` ${t('common.ownerOnlyChangeInfo')}`}
      </div>
    </div>
  );
}

/* ----- Danh sách kho ----- */
function WarehouseSection({ orgId, userId }: { orgId: string | null; userId?: string }) {
  const { t } = useLang();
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
          <p className="text-sm text-muted-foreground">{whs.length} {t('admin.warehouseList').toLowerCase()}</p>
        <button onClick={() => setShowForm(true)} className="inline-flex items-center gap-2 h-9 px-3 rounded-md bg-primary text-primary-foreground text-sm font-medium" data-lang-key="admin_add_warehouse">
          <Plus className="h-4 w-4" /> {t('admin_add_warehouse')}
        </button>
      </div>

      {whs.length === 0 && !showForm && (
        <div className="bg-card border border-border border-dashed rounded-lg p-8 text-center">
          <Warehouse className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
          <p className="text-sm text-muted-foreground" data-lang-key="common.noData">{t('common.noData')}</p>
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
  const { t } = useLang();
  const warehouseTypes = [
    { value: 'main', label: t('admin.warehouseMain') },
    { value: 'branch', label: t('admin.warehouseBranch') },
    { value: 'cold', label: t('admin.warehouseCold') },
    { value: 'bonded', label: t('admin.warehouseBonded') },
    { value: '3pl', label: t('admin.warehouse3pl') },
    { value: 'transit', label: t('admin.warehouseTransit') },
  ];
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
    if (!confirm(t('admin.confirmDeleteWarehouse'))) return;
    setBusy(true);
    try {
      await deleteDoc(doc(db, 'organizations', orgId, 'warehouses', wh.id));
      if (userId) {
        writeAuditLog(orgId, userId, {
          action: 'DELETE_WAREHOUSE',
          detail: t('admin.warehouseDeleteDetail', { name: wh.name, code: wh.code ?? wh.id }),
          collectionName: 'warehouses',
          docId: wh.id,
        });
      }
    } catch (e) {
      console.error(e);
      alert(t('admin.warehouseDeleteFailed'));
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
        detail: t('admin.warehouseToggleDetail', { status: newActive ? t('admin.activateStatus') : t('admin.deactivate'), name: wh.name, code: wh.code ?? wh.id }),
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
            <span className="font-medium">{wh.name || t('admin.noName')}</span>
            {wh.code && <span className="mono text-xs bg-muted px-1.5 py-0.5 rounded">{wh.code}</span>}
            <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${wh.active === false ? 'bg-danger/10 text-danger' : 'bg-success/10 text-success'}`}>
              {wh.active === false ? t('common.inactive') : t('common.active')}
            </span>
          </div>
          <div className="text-xs text-muted-foreground mt-0.5 flex items-center gap-3">
            <span>{typeLabel}</span>
            {wh.address && <span className="truncate"><MapPin className="inline h-3 w-3 mr-0.5" />{wh.address}</span>}
            {wh.zones && <span>{wh.zones.length} {t('admin.zones')}</span>}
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
                <InfoItem label={t('admin.warehouseCode')} value={wh.code} />
                <InfoItem label={t('admin.warehouseType')} value={typeLabel} />
                <InfoItem label={t('common.status')} value={wh.active === false ? t('common.inactive') : t('common.active')} />
                <InfoItem label={t('common.address')} value={wh.address} />
                <InfoItem label={t('admin.contactPerson')} value={wh.contactPerson} />
                <InfoItem label={t('admin.contactPhone')} value={wh.contactPhone} />
                {wh.notes && <div className="sm:col-span-2 md:col-span-3"><InfoItem label={t('common.note')} value={wh.notes} /></div>}
              </div>

              {/* Zones */}
              <div>
                <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                  {t('admin.zones')} ({(wh.zones ?? []).length})
                </div>
                <div className="flex flex-wrap gap-2 mb-2">
                  {(wh.zones ?? []).length === 0 && (
                    <span className="text-xs text-muted-foreground">{t('admin.noZones')}</span>
                  )}
                  {(wh.zones ?? []).map((z) => (
                    <span key={z} className="inline-flex items-center gap-1 bg-muted px-2 py-1 rounded text-xs font-medium group">
                      <MapPin className="h-3 w-3 text-primary" /> {z}
                      <button onClick={() => removeZone(z)} className="text-muted-foreground hover:text-danger opacity-0 group-hover:opacity-100 transition-opacity" title={t('admin.removeZone')}>
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    value={zoneInput}
                    onChange={(e) => setZoneInput(e.target.value)}
                    placeholder={t('admin.zonePlaceholder')}
                    className="flex-1 h-8 px-2 text-xs rounded-md border border-input bg-background focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none"
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addZone())}
                  />
                  <button onClick={addZone} className="h-8 px-3 rounded-md bg-primary text-primary-foreground text-xs font-medium">
                    <Plus className="h-3 w-3 inline mr-1" /> {t('common.add')}
                  </button>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2 pt-2 border-t border-border">
                <button onClick={() => setEditing(true)} className="inline-flex items-center gap-1 h-8 px-3 rounded-md border border-input text-xs font-medium hover:bg-muted">
                  <Pencil className="h-3 w-3" /> {t('common.edit')}
                </button>
                <button onClick={toggleActive} className="inline-flex items-center gap-1 h-8 px-3 rounded-md border border-input text-xs font-medium hover:bg-muted">
                  {wh.active === false ? t('admin.activate') : t('admin.pause')}
                </button>
                <button onClick={deleteWh} disabled={busy} className="inline-flex items-center gap-1 h-8 px-3 rounded-md border border-danger/40 text-danger text-xs font-medium hover:bg-danger/10 ml-auto disabled:opacity-50">
                  <Trash2 className="h-3 w-3" /> {t('admin.deleteWarehouse')}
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
  const { t } = useLang();
  const warehouseTypes = [
    { value: 'main', label: t('admin.warehouseMain') },
    { value: 'branch', label: t('admin.warehouseBranch') },
    { value: 'cold', label: t('admin.warehouseCold') },
    { value: 'bonded', label: t('admin.warehouseBonded') },
    { value: '3pl', label: t('admin.warehouse3pl') },
    { value: 'transit', label: t('admin.warehouseTransit') },
  ];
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
            detail: t('admin.warehouseUpdateDetail', { name: form.name, code: data.code }),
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
            detail: t('admin.warehouseCreateDetail', { name: form.name, code: data.code }),
            collectionName: 'warehouses',
            docId: ref.id,
          });
        }
      }
      onClose();
    } catch (e) {
      console.error(e);
      alert(t('admin.warehouseSaveFailed'));
    } finally {
      setBusy(false);
    }
  };

  const up = (key: string, val: string) => setForm((p) => ({ ...p, [key]: val }));

  return (
    <form onSubmit={submit} className="bg-card border border-border rounded-lg p-4 space-y-3">
      <h3 className="font-semibold text-sm">{wh ? t('admin.editWarehouse') : t('admin.addWarehouse')}</h3>
      <div className="grid md:grid-cols-2 gap-3">
        <Field label={t('admin.warehouseName')} value={form.name} onChange={(v) => up('name', v)} placeholder={t('admin.warehouseNamePlaceholder')} icon={<Warehouse className="h-4 w-4" />} />
        <Field label={t('admin.warehouseCode')} value={form.code} onChange={(v) => up('code', v)} placeholder={t('admin.warehouseCodePlaceholder')} icon={<Hash className="h-4 w-4" />} />
      </div>
      <div className="grid md:grid-cols-2 gap-3">
        <label className="block">
          <span className="text-xs font-medium text-foreground/80 mb-1 block">{t('admin.warehouseType')}</span>
          <select value={form.type} onChange={(e) => up('type', e.target.value)} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm">
            {warehouseTypes.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </label>
        <Field label={t('common.address')} value={form.address} onChange={(v) => up('address', v)} placeholder={t('common.addressPlaceholder')} icon={<MapPin className="h-4 w-4" />} />
      </div>
      <div className="grid md:grid-cols-2 gap-3">
        <Field label={t('admin.contactPerson')} value={form.contactPerson} onChange={(v) => up('contactPerson', v)} placeholder={t('admin.contactPersonPlaceholder')} />
        <Field label={t('admin.contactPhone')} value={form.contactPhone} onChange={(v) => up('contactPhone', v)} placeholder={t('admin.contactPhonePlaceholder')} icon={<Phone className="h-4 w-4" />} />
      </div>
      <Field label={t('admin.zones')} value={form.zones} onChange={(v) => up('zones', v)} placeholder={t('admin.zonesPlaceholder')} icon={<MapPin className="h-4 w-4" />} />
      <Field label={t('common.note')} value={form.notes} onChange={(v) => up('notes', v)} placeholder={t('admin.notesPlaceholder')} />
      <div className="flex justify-end gap-2 pt-1">
        <button data-lang-key="common.cancel" type="button" onClick={onClose} className="h-9 px-3 rounded-md border border-input text-sm">{t('common.cancel')}</button>
        <button type="submit" disabled={busy || !form.name} className="h-9 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50">
          {busy ? t('common.loading') : wh ? t('common.update') : t('common.create')}
        </button>
      </div>
    </form>
  );
}

/* ========== Tab: Sao lưu / Khôi phục ========== */
function TabBackup({ orgId, userId }: { orgId: string | null; userId?: string }) {
  const { t } = useLang();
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
      setMsg(`${t('admin.exportSuccess')} ${totalDocs} ${t('admin.records')}.`);
    } catch (e) {
      console.error(e);
      setMsg(t('admin.exportFailed'));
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
      alert(err?.message ?? t('admin.invalidJson'));
    }
  };

  const handleRestore = async () => {
    if (!orgId || !userId || !confirmRestore) return;
    setBusy(true);
    setMsg('');
    try {
      const result = await importOrgData(orgId, userId, confirmRestore.data, { clearFirst }, (m) => setMsg(m));
      setMsg(`${t('admin.restoreSuccess')} ${result.total} ${t('admin.records')}.`);
      setConfirmRestore(null);
    } catch (e) {
      console.error(e);
      setMsg(t('admin.restoreFailed'));
    } finally {
      setBusy(false);
    }
  };

  const handleLoadSample = async () => {
    if (!orgId || !userId) return;
    setBusy(true);
    setMsg('');
    try {
      setMsg(t('admin.loadingSample'));
      const resp = await fetch('/sample-backup.json');
      const data = await resp.json();
      data.orgId = orgId; // Override orgId to current org
      const result = await importOrgData(orgId, userId, data, { clearFirst: false }, (m) => setMsg(m));
      setMsg(`${t('admin.sampleImportSuccess')} ${result.total} ${t('admin.records')}.`);
    } catch (e) {
      console.error(e);
      setMsg(t('admin.sampleImportFailed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Export */}
      <div className="bg-card border border-border rounded-lg p-5 space-y-3">
        <h3 className="font-semibold text-base inline-flex items-center gap-2" data-lang-key="admin.backup">
          <Download className="h-5 w-5 text-primary" /> {t('admin.backup')}
        </h3>
        <p className="text-sm text-muted-foreground" data-lang-key="admin.backupDescription">
          {t('admin.backupDescription')}
        </p>
        <button
          onClick={handleExport}
          disabled={busy}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50"
        >
          {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> {t('common.loading')}...</> : <><Download className="h-4 w-4" /> {t('admin.exportJson')}</>}
        </button>
      </div>

      {/* Import */}
      <div className="bg-card border border-border rounded-lg p-5 space-y-3">
        <h3 className="font-semibold text-base inline-flex items-center gap-2" data-lang-key="admin.restore">
          <Upload className="h-5 w-5 text-warning" /> {t('admin.restore')}
        </h3>
        <p className="text-sm text-muted-foreground" data-lang-key="admin.restoreDescription">
          {t('admin.restoreDescription')}
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => fileRef.current?.click()}
            disabled={busy}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-md border border-input bg-card text-sm font-medium disabled:opacity-50"
          >
            <Upload className="h-4 w-4" /> {t('admin.selectJson')}
          </button>
          <input ref={fileRef} type="file" accept=".json" className="hidden" onChange={handleFileSelect} />
          <button
            onClick={handleLoadSample}
            disabled={busy}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-md border border-primary/30 bg-primary/5 text-primary text-sm font-medium disabled:opacity-50"
          >
            <Database className="h-4 w-4" /> {t('admin.loadSample')}
          </button>
        </div>
      </div>

      {/* Confirm restore dialog */}
      {confirmRestore && (
        <div className="bg-warning/5 border border-warning/30 rounded-lg p-5 space-y-3">
          <div className="flex items-center gap-2 text-warning font-semibold">
            <AlertTriangle className="h-5 w-5" /> {t('admin.confirmRestore')}
          </div>
          <div className="text-sm space-y-1">
            <p>{t('admin.orgId')}: <b>{confirmRestore.data.orgId}</b></p>
            <p>{t('admin.exportDate')}: <b>{confirmRestore.data.exportedAt}</b></p>
            <p>{t('admin.collections')}: <b>{Object.keys(confirmRestore.data.collections).join(', ')}</b></p>
            <p>{t('admin.totalRecords')}: <b>{Object.values(confirmRestore.data.collections as Record<string, any[]>).reduce((s: number, arr) => s + (arr?.length ?? 0), 0)}</b></p>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={clearFirst} onChange={(e) => setClearFirst(e.target.checked)} className="rounded border-input" />
            <span className="text-danger font-medium">{t('admin.clearBeforeRestore')}</span>
          </label>
          <div className="flex gap-2">
            <button onClick={() => setConfirmRestore(null)} className="h-10 px-3 rounded-md border border-input text-sm">{t('common.cancel')}</button>
            <button
              onClick={handleRestore}
              disabled={busy}
              className="h-10 px-4 rounded-md bg-warning text-warning-foreground text-sm font-medium disabled:opacity-50"
            >
              {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> {t('admin.restoring')}...</> : t('admin.restoreNow')}
            </button>
          </div>
        </div>
      )}

      {/* Status message */}
      {msg && (
        <div className={`rounded-lg p-3 text-sm flex items-center gap-2 ${msg.includes(t('admin.failed')) ? 'bg-danger/10 text-danger' : 'bg-success/10 text-success'}`}>
          {msg.includes(t('admin.failed')) ? <AlertTriangle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
          {msg}
        </div>
      )}
    </div>
  );
}

/* ========== Tab: Nhật ký ========== */
function TabLogs({ orgId }: { orgId: string | null }) {
  const { t } = useLang();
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
      <p className="text-sm text-muted-foreground" data-lang-key="admin.auditLogDescription">
        {t('admin.auditLogDescription')}
      </p>
      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-xs text-muted-foreground">
            <tr>
              <th className="text-left px-3 py-2 w-[160px]" data-lang-key="common.timestamp">{t('common.timestamp')}</th>
              <th className="text-left px-3 py-2" data-lang-key="common.action">{t('common.action')}</th>
              <th className="text-left px-3 py-2" data-lang-key="common.user">{t('common.user')}</th>
              <th className="text-left px-3 py-2" data-lang-key="common.detail">{t('common.detail')}</th>
            </tr>
          </thead>
          <tbody>
            {logs.length === 0 && (
              <tr>
                <td colSpan={4} className="text-center text-muted-foreground p-8">
                  <Clock className="h-8 w-8 mx-auto mb-2 text-muted-foreground/50" />
                  <span data-lang-key="admin.noAuditLogs">{t('admin.noAuditLogs')}</span>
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
  const { t } = useLang();
  return (
    <div>
      <div className="text-[11px] text-muted-foreground" data-lang-key={`admin.${label.replace(/\s+/g, '').toLowerCase()}`}>
        {label}
      </div>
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
  const { t } = useLang();
  return (
    <label className="block">
      <span className="text-xs font-medium text-foreground/80 mb-1 block" data-lang-key={`common.${label.replace(/\s+/g, '')}`}>
        {label}
      </span>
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