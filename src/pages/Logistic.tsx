import { useEffect, useState } from 'react';
import { addDoc, collection, onSnapshot, orderBy, query, serverTimestamp, updateDoc, doc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useLang } from '../contexts/LangContext';
import { Truck, BoxIcon, AlertTriangle, Plus, X, Ship, CheckCircle2, Loader2 } from 'lucide-react';
import { formatDateVN } from '../lib/format';
import { writeAuditLog } from '../lib/auditLog';
import CarrierAutocomplete from '../components/partners/CarrierAutocomplete';

/* ─── Types ──────────────────────────────────────── */
interface ContainerDoc {
  id: string;
  containerNo?: string;
  type?: '20DC' | '40DC' | '40HC' | '20RF' | '40RF' | 'LCL';
  status?: 'BOOKED' | 'LOADING' | 'IN_TRANSIT' | 'AT_PORT' | 'CLEARED' | 'DELIVERED';
  shipLine?: string;
  vessel?: string;
  voyage?: string;
  pol?: string;
  pod?: string;
  etd?: string;
  eta?: string;
  freeTimeDays?: number;
  freeTimeEnd?: string;
  billNo?: string;
  customsNo?: string;
  notes?: string;
  createdAt?: any;
}

const containerTypes = ['20DC', '40DC', '40HC', '20RF', '40RF', 'LCL'] as const;
const containerStatuses = ['BOOKED', 'LOADING', 'IN_TRANSIT', 'AT_PORT', 'CLEARED', 'DELIVERED'] as const;

export default function Logistic() {
  const { currentOrgId, user } = useAuth();
  const { t } = useLang();
  
  const statusLabels: Record<string, string> = {
    BOOKED: t('logistic.statusBooked'), LOADING: t('logistic.statusLoading'), IN_TRANSIT: t('logistic.statusInTransit'),
    AT_PORT: t('logistic.statusAtPort'), CLEARED: t('logistic.statusCleared'), DELIVERED: t('logistic.statusDelivered'),
  };
  const statusTone: Record<string, string> = {
    BOOKED: 'tag-muted', LOADING: 'tag-info', IN_TRANSIT: 'tag-warning',
    AT_PORT: 'tag-warning', CLEARED: 'tag-success', DELIVERED: 'tag-success',
  };
  const [containers, setContainers] = useState<ContainerDoc[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [selected, setSelected] = useState<ContainerDoc | null>(null);
  const [tab, setTab] = useState<'all' | 'active' | 'alert'>('all');

  useEffect(() => {
    if (!currentOrgId) return;
    const q = query(collection(db, 'organizations', currentOrgId, 'containers'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      const list: ContainerDoc[] = [];
      snap.forEach((d) => list.push({ id: d.id, ...(d.data() as any) }));
      setContainers(list);
    });
    return () => unsub();
  }, [currentOrgId]);

  const now = new Date();
  const activeContainers = containers.filter((c) => c.status && !['DELIVERED', 'CLEARED'].includes(c.status));
  const alertContainers = containers.filter((c) => {
    if (!c.freeTimeEnd) return false;
    const end = new Date(c.freeTimeEnd);
    const daysLeft = Math.ceil((end.getTime() - now.getTime()) / 86400000);
    return daysLeft <= 3 && c.status !== 'DELIVERED';
  });

  const filtered = tab === 'active' ? activeContainers : tab === 'alert' ? alertContainers : containers;

  return (
    <div className="page-container space-y-4">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight inline-flex items-center gap-2">
            <Truck className="h-6 w-6 text-primary" /> {t('nav.logistics')}
          </h1>
          <h1 className="text-2xl font-bold">{t('logistic.subtitle')}</h1>
          <p className="text-sm text-muted-foreground">{t('logistic.subtitleDesc')}</p>
        </div>
        <button onClick={() => setShowCreate(true)} className="inline-flex items-center gap-2 h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium">
          <Plus className="h-4 w-4" /> {t('logistic.createShipment')}
        </button>
      </header>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard title={t('logistic.kpiTotal')} value={containers.length} icon={BoxIcon} tone="primary" />
        <KpiCard title={t('logistic.kpiInTransit')} value={activeContainers.length} icon={Ship} tone="info" />
        <KpiCard title={t('logistic.kpiAlert')} value={alertContainers.length} icon={AlertTriangle} tone="warning" />
        <KpiCard title={t('logistic.kpiDelivered')} value={containers.filter((c) => c.status === 'DELIVERED').length} icon={CheckCircle2} tone="success" />
      </div>

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto">
        {([
          { k: 'all', label: `${t('logistic.tabAll')} (${containers.length})` },
          { k: 'active', label: `${t('logistic.tabActive')} (${activeContainers.length})` },
          { k: 'alert', label: `${t('logistic.tabAlert')} (${alertContainers.length})` },
        ] as const).map(({ k, label }) => (
          <button key={k} onClick={() => setTab(k)} className={`px-3 py-1.5 text-xs rounded-md font-medium whitespace-nowrap ${tab === k ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground hover:text-foreground'}`}>
            {label}
          </button>
        ))}
      </div>

      {/* Container list */}
      {filtered.length === 0 ? (
        <div className="bg-card border border-border border-dashed rounded-lg p-8 text-center">
          <BoxIcon className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
          <p className="text-sm text-muted-foreground">
            {tab === 'alert' ? t('logistic.noAlerts') : t('logistic.noShipments')}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((c) => (
            <ContainerCard key={c.id} container={c} onClick={() => setSelected(c)} />
          ))}
        </div>
      )}

      {/* Create drawer */}
      {showCreate && (
        <ContainerDrawer
          orgId={currentOrgId}
          userId={user?.uid}
          onClose={() => setShowCreate(false)}
        />
      )}

      {/* Detail drawer */}
      {selected && (
        <ContainerDetailDrawer
          container={selected}
          orgId={currentOrgId}
          userId={user?.uid}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}

/* ─── KPI Card ────────────────────────────────────── */
function KpiCard({ title, value, icon: Icon, tone }: { title: string; value: number; icon: any; tone: string }) {
  const toneMap: Record<string, string> = {
    primary: 'text-primary bg-primary/10',
    info: 'text-blue-500 bg-blue-500/10',
    warning: 'text-warning bg-warning/10',
    success: 'text-success bg-success/10',
  };
  return (
    <div className="bg-card border border-border rounded-lg p-3 md:p-4">
      <div className="flex items-center justify-between mb-1">
        <span className="text-[11px] text-muted-foreground">{title}</span>
        <span className={`h-7 w-7 rounded-md inline-flex items-center justify-center ${toneMap[tone] ?? ''}`}><Icon className="h-3.5 w-3.5" /></span>
      </div>
      <div className="text-xl md:text-2xl font-bold tabular">{value}</div>
    </div>
  );
}

/* ─── Container Card ──────────────────────────────── */
function ContainerCard({ container: c, onClick, ...rest }: { container: ContainerDoc; onClick: () => void; key?: string }) {
  const { t } = useLang();
  const now = new Date();
  
  const statusLabels: Record<string, string> = {
    BOOKED: t('logistic.statusBooked'), LOADING: t('logistic.statusLoading'), IN_TRANSIT: t('logistic.statusInTransit'),
    AT_PORT: t('logistic.statusAtPort'), CLEARED: t('logistic.statusCleared'), DELIVERED: t('logistic.statusDelivered'),
  };
  const statusTone: Record<string, string> = {
    BOOKED: 'tag-muted', LOADING: 'tag-info', IN_TRANSIT: 'tag-warning',
    AT_PORT: 'tag-warning', CLEARED: 'tag-success', DELIVERED: 'tag-success',
  };
  const daysLeft = c.freeTimeEnd ? Math.ceil((new Date(c.freeTimeEnd).getTime() - now.getTime()) / 86400000) : null;
  const isAlert = daysLeft !== null && daysLeft <= 3 && c.status !== 'DELIVERED';

  return (
    <button onClick={onClick} className={`w-full text-left bg-card border rounded-lg p-4 hover:shadow-sm transition-shadow ${isAlert ? 'border-warning/50' : 'border-border'}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold">{c.containerNo || '—'}</span>
            <span className="text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded">{c.type ?? '—'}</span>
            <span className={`tag ${statusTone[c.status ?? ''] ?? 'tag-muted'}`}>{statusLabels[c.status ?? ''] ?? c.status ?? '—'}</span>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1.5 text-xs text-muted-foreground">
            {c.shipLine && <span>{t('logistic.shipLine')}: <b className="text-foreground">{c.shipLine}</b></span>}
            {c.vessel && <span>{t('logistic.vessel')}: <b className="text-foreground">{c.vessel}</b></span>}
            {c.pol && c.pod && <span>{c.pol} → {c.pod}</span>}
            {c.billNo && <span>{t('logistic.billNo')}: <b className="text-foreground">{c.billNo}</b></span>}
          </div>
          {c.etd && c.eta && (
            <div className="flex gap-4 mt-1 text-xs text-muted-foreground">
              <span>{t('logistic.etd')}: {formatDateVN(c.etd)}</span>
              <span>{t('logistic.eta')}: {formatDateVN(c.eta)}</span>
            </div>
          )}
        </div>
        {daysLeft !== null && (
          <div className={`text-right shrink-0 ${isAlert ? 'text-warning' : 'text-muted-foreground'}`}>
            {isAlert && <AlertTriangle className="h-4 w-4 mb-0.5 mx-auto" />}
            <div className="text-xs font-medium">{daysLeft > 0 ? `${daysLeft} ngày` : t('logistic.expired')}</div>
            <div className="text-[10px]">{t('logistic.freeTime')}</div>
          </div>
        )}
      </div>
    </button>
  );
}

/* ─── Create Drawer ──────────────────────────────── */
function ContainerDrawer({ orgId, userId, onClose }: { orgId: string | null; userId?: string; onClose: () => void }) {
  const { t } = useLang();
  const [form, setForm] = useState({
    containerNo: '', type: '40HC' as string, shipLine: '', vessel: '', voyage: '',
    pol: '', pod: '', etd: '', eta: '', freeTimeDays: 14,
    billNo: '', customsNo: '', notes: '',
  });
  const [busy, setBusy] = useState(false);

  const up = (k: string, v: string | number) => setForm((p) => ({ ...p, [k]: v }));

  const save = async () => {
    if (!orgId || !form.containerNo) return;
    setBusy(true);
    try {
      const freeTimeEnd = form.eta && form.freeTimeDays
        ? new Date(new Date(form.eta).getTime() + form.freeTimeDays * 86400000).toISOString().slice(0, 10)
        : '';
      const ref = await addDoc(collection(db, 'organizations', orgId, 'containers'), {
        ...form,
        freeTimeEnd,
        orgId,
        status: 'BOOKED',
        createdBy: userId,
        createdAt: serverTimestamp(),
      });
      if (userId) {
        writeAuditLog(orgId, userId, {
          action: 'CREATE_CONTAINER',
          detail: `Tạo lô hàng container ${form.containerNo} (${form.type}), ${form.pol} → ${form.pod}`,
          collectionName: 'containers',
          docId: ref.id,
        });
      }
      onClose();
    } catch (e) {
      console.error(e);
      alert(t('logistic.createFailed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="flex-1 bg-black/30" onClick={onClose} />
      <aside className="w-full max-w-md bg-card border-l border-border p-5 overflow-y-auto space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-base">{t('logistic.createShipment')}</h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="h-5 w-5" /></button>
        </div>

        <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider pt-2">{t('logistic.containerInfo')}</h3>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('logistic.containerNo')} value={form.containerNo} onChange={(v) => up('containerNo', v)} placeholder="MSKU1234567" />
          <label className="block">
            <span className="text-xs font-medium text-foreground/80 mb-1 block">{t('logistic.type')}</span>
            <select value={form.type} onChange={(e) => up('type', e.target.value)} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm">
              {containerTypes.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </label>
        </div>

        <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider pt-2">{t('logistic.transportation')}</h3>
        <label className="block">
          <span className="text-xs font-medium text-foreground/80 mb-1 block">{t('logistic.shipLine')}</span>
          <CarrierAutocomplete
            value={form.shipLine}
            onChange={(v) => up('shipLine', v || '')}
            placeholder={t('logistic.selectShipLine')}
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('logistic.vessel')} value={form.vessel} onChange={(v) => up('vessel', v)} placeholder="EVER GIVEN" />
          <Field label={t('logistic.voyage')} value={form.voyage} onChange={(v) => up('voyage', v)} placeholder="E001W" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('logistic.pol')} value={form.pol} onChange={(v) => up('pol', v)} placeholder="VNSGN" />
          <Field label={t('logistic.pod')} value={form.pod} onChange={(v) => up('pod', v)} placeholder="CNSHA" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="text-xs font-medium text-foreground/80 mb-1 block">{t('logistic.etd')}</span>
            <input type="date" value={form.etd} onChange={(e) => up('etd', e.target.value)} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm" />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-foreground/80 mb-1 block">{t('logistic.eta')}</span>
            <input type="date" value={form.eta} onChange={(e) => up('eta', e.target.value)} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm" />
          </label>
        </div>

        <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider pt-2">{t('logistic.documents')}</h3>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('logistic.billNo')} value={form.billNo} onChange={(v) => up('billNo', v)} placeholder="MAEU123456789" />
          <Field label={t('logistic.customsNo')} value={form.customsNo} onChange={(v) => up('customsNo', v)} placeholder="302.2026.01.ABC" />
        </div>
        <label className="block">
          <span className="text-xs font-medium text-foreground/80 mb-1 block">{t('logistic.freeTime')}</span>
          <input type="number" min={0} value={form.freeTimeDays} onChange={(e) => up('freeTimeDays', Number(e.target.value))} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm" />
        </label>
        <Field label={t('logistic.notes')} value={form.notes} onChange={(v) => up('notes', v)} placeholder={t('logistic.notesPlaceholder')} />

        <div className="flex justify-end gap-2 pt-3 border-t border-border">
          <button onClick={onClose} className="h-10 px-3 rounded-md border border-input text-sm">{t('logistic.cancel')}</button>
          <button onClick={save} disabled={busy || !form.containerNo} className="h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50">
            {busy ? <><Loader2 className="h-4 w-4 animate-spin inline mr-1" />{t('logistic.creating')}...</> : t('logistic.createShipment')}
          </button>
        </div>
      </aside>
    </div>
  );
}

/* ─── Detail Drawer ──────────────────────────────── */
function ContainerDetailDrawer({ container, orgId, userId, onClose }: { container: ContainerDoc; orgId: string | null; userId?: string; onClose: () => void }) {
  const { t } = useLang();
  const [status, setStatus] = useState(container.status ?? 'BOOKED');
  const [busy, setBusy] = useState(false);
  
  const statusLabels: Record<string, string> = {
    BOOKED: t('logistic.statusBooked'), LOADING: t('logistic.statusLoading'), IN_TRANSIT: t('logistic.statusInTransit'),
    AT_PORT: t('logistic.statusAtPort'), CLEARED: t('logistic.statusCleared'), DELIVERED: t('logistic.statusDelivered'),
  };
  const statusTone: Record<string, string> = {
    BOOKED: 'tag-muted', LOADING: 'tag-info', IN_TRANSIT: 'tag-warning',
    AT_PORT: 'tag-warning', CLEARED: 'tag-success', DELIVERED: 'tag-success',
  };

  const updateStatus = async (newStatus: string) => {
    if (!orgId) return;
    const old = status;
    setBusy(true);
    try {
      await updateDoc(doc(db, 'organizations', orgId, 'containers', container.id), {
        status: newStatus,
        updatedAt: serverTimestamp(),
      });
      setStatus(newStatus);
      if (userId) {
        writeAuditLog(orgId, userId, {
          action: 'UPDATE_CONTAINER_STATUS',
          detail: `Container ${container.containerNo}: ${statusLabels[old] ?? old} → ${statusLabels[newStatus] ?? newStatus}`,
          collectionName: 'containers',
          docId: container.id,
          meta: { oldStatus: old, newStatus },
        });
      }
    } catch (e) {
      console.error(e);
      alert(t('logistic.updateFailed'));
    } finally {
      setBusy(false);
    }
  };

  const now = new Date();
  const daysLeft = container.freeTimeEnd ? Math.ceil((new Date(container.freeTimeEnd).getTime() - now.getTime()) / 86400000) : null;

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="flex-1 bg-black/30" onClick={onClose} />
      <aside className="w-full max-w-md bg-card border-l border-border p-5 overflow-y-auto space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-base">{t('logistic.shipmentDetails')}</h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="h-5 w-5" /></button>
        </div>

        {/* Header */}
        <div className="bg-muted/30 rounded-lg p-4 space-y-2">
          <div className="flex items-center gap-2">
            <BoxIcon className="h-5 w-5 text-primary" />
            <span className="text-lg font-bold">{container.containerNo}</span>
            <span className="text-xs bg-muted px-1.5 py-0.5 rounded">{container.type}</span>
          </div>
          <span className={`tag ${statusTone[status] ?? 'tag-muted'}`}>{statusLabels[status] ?? status}</span>
        </div>

        {/* Free-time alert */}
        {daysLeft !== null && daysLeft <= 5 && status !== 'DELIVERED' && (
          <div className={`rounded-lg p-3 text-sm flex items-center gap-2 ${daysLeft <= 0 ? 'bg-danger/10 text-danger' : daysLeft <= 3 ? 'bg-warning/10 text-warning' : 'bg-muted/30 text-muted-foreground'}`}>
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              {daysLeft <= 0
                ? `Free-time đã hết! Quá hạn ${Math.abs(daysLeft)} ngày — phí lưu container.`
                : `Còn ${daysLeft} ngày free-time (hết ${formatDateVN(container.freeTimeEnd)}).`}
            </span>
          </div>
        )}

        {/* Info grid */}
        <div className="grid grid-cols-2 gap-3 text-sm">
          <Info label="Hãng tàu" value={container.shipLine} />
          <Info label="Tàu / Chuyến" value={`${container.vessel ?? ''} ${container.voyage ?? ''}`.trim()} />
          <Info label="Cảng đi (POL)" value={container.pol} />
          <Info label="Cảng đến (POD)" value={container.pod} />
          <Info label="ETD" value={container.etd ? formatDateVN(container.etd) : undefined} />
          <Info label="ETA" value={container.eta ? formatDateVN(container.eta) : undefined} />
          <Info label="Bill of Lading" value={container.billNo} />
          <Info label="Tờ khai HQ" value={container.customsNo} />
          <Info label="Free-time" value={container.freeTimeDays ? `${container.freeTimeDays} ngày` : undefined} />
          <Info label="Hạn free-time" value={container.freeTimeEnd ? formatDateVN(container.freeTimeEnd) : undefined} />
        </div>
        {container.notes && (
          <div className="text-sm"><span className="text-xs text-muted-foreground">Ghi chú:</span> {container.notes}</div>
        )}

        {/* Status update */}
        <div className="border-t border-border pt-3 space-y-2">
          <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Cập nhật trạng thái</h3>
          <div className="flex flex-wrap gap-2">
            {containerStatuses.map((s) => (
              <button
                key={s}
                onClick={() => updateStatus(s)}
                disabled={busy || s === status}
                className={`px-3 py-1.5 text-xs rounded-md font-medium disabled:opacity-40 ${s === status ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground hover:bg-muted/80'}`}
              >
                {statusLabels[s]}
              </button>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}

/* ─── Shared Components ──────────────────────────── */
function Field({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-foreground/80 mb-1 block">{label}</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none" />
    </label>
  );
}

function Info({ label, value }: { label: string; value?: string }) {
  return (
    <div>
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className="font-medium text-sm">{value || '—'}</div>
    </div>
  );
}
