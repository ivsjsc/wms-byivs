import { useEffect, useState } from 'react';
import { addDoc, collection, onSnapshot, orderBy, query, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useLang } from '../contexts/LangContext';
import { ArrowLeftRight, Plus, X } from 'lucide-react';
import { formatDateTimeVN } from '../lib/format';
import { VirtualTable, type VTColumn } from '../components/VirtualTable';
import { useWarehouses } from '../lib/useWarehouses';
import { writeAuditLog } from '../lib/auditLog';

interface Transfer {
  id: string;
  fromWarehouse?: string;
  toWarehouse?: string;
  status?: string;
  date?: string;
  items?: any[];
}

export default function DieuChuyen() {
  const { currentOrgId, user } = useAuth();
  const { t } = useLang();
  const warehouses = useWarehouses(currentOrgId);
  const [rows, setRows] = useState<Transfer[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ fromWarehouse: '', toWarehouse: '', note: '' });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!currentOrgId) return;
    const q = query(collection(db, 'organizations', currentOrgId, 'transfers'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      const list: Transfer[] = [];
      snap.forEach((d) => list.push({ id: d.id, ...(d.data() as any) }));
      setRows(list);
    });
    return () => unsub();
  }, [currentOrgId]);

  const create = async () => {
    if (!currentOrgId) return;
    setBusy(true);
    try {
      const ref = await addDoc(collection(db, 'organizations', currentOrgId, 'transfers'), {
        orgId: currentOrgId,
        ...form,
        status: 'IN_TRANSIT',
        createdBy: user?.uid,
        createdAt: serverTimestamp(),
        date: new Date().toISOString(),
      });
      writeAuditLog(currentOrgId, user!.uid, {
        action: 'CREATE_TRANSFER',
        detail: `Tạo phiếu chuyển kho #${ref.id.slice(-8).toUpperCase()}: ${form.fromWarehouse} → ${form.toWarehouse}`,
        collectionName: 'transfers',
        docId: ref.id,
        meta: { from: form.fromWarehouse, to: form.toWarehouse },
      });
      setOpen(false);
      setForm({ fromWarehouse: '', toWarehouse: '', note: '' });
    } catch (e) {
      console.error(e);
    } finally {
      setBusy(false);
    }
  };

  const cols: VTColumn<Transfer>[] = [
    { key: 'id', header: 'Mã', width: 130, render: (r) => <span className="mono">{r.id.slice(-8).toUpperCase()}</span> },
    { key: 'from', header: 'Từ kho', render: (r) => r.fromWarehouse ?? '—' },
    { key: 'arrow', header: '', width: 32, render: () => <ArrowLeftRight className="h-3.5 w-3.5 text-muted-foreground" /> },
    { key: 'to', header: 'Đến kho', render: (r) => r.toWarehouse ?? '—' },
    { key: 'date', header: 'Ngày', width: 160, render: (r) => formatDateTimeVN(r.date) },
    {
      key: 'status', header: 'Trạng thái', width: 140, render: (r) => (
        <span className={`tag ${r.status === 'RECEIVED' ? 'tag-success' : 'tag-warning'}`}>
          {r.status === 'RECEIVED' ? t('transfer.received') : t('transfer.inTransit')}
        </span>
      ),
    },
  ];

  return (
    <div className="page-container space-y-4">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t('transfer.title')}</h1>
          <p className="text-sm text-muted-foreground">{t('transfer.inTransit')} → {t('transfer.received')}</p>
        </div>
        <button onClick={() => setOpen(true)} className="inline-flex items-center gap-2 h-9 px-3 rounded-md bg-primary text-primary-foreground text-sm font-medium">
          <Plus className="h-4 w-4" /> {t('transfer.create')}
        </button>
      </header>

      <VirtualTable rows={rows} columns={cols} height="calc(100vh - 240px)" emptyText="Chưa có phiếu điều chuyển." />

      {open && (
        <div className="fixed inset-0 z-50 flex">
          <div className="flex-1 bg-black/30" onClick={() => setOpen(false)} />
          <aside className="w-full max-w-md bg-card border-l border-border p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Tạo phiếu chuyển kho</h2>
              <button onClick={() => setOpen(false)} className="text-muted-foreground hover:text-foreground"><X className="h-5 w-5" /></button>
            </div>
            {warehouses.length > 0 ? (
              <>
                <label className="block">
                  <span className="text-xs font-medium text-foreground/80 mb-1 block">Từ kho</span>
                  <select value={form.fromWarehouse} onChange={(e) => setForm({ ...form, fromWarehouse: e.target.value })} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm">
                    <option value="">— Chọn kho nguồn —</option>
                    {warehouses.filter((w) => w.active).map((w) => <option key={w.id} value={w.code}>{w.name} ({w.code})</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-foreground/80 mb-1 block">Đến kho</span>
                  <select value={form.toWarehouse} onChange={(e) => setForm({ ...form, toWarehouse: e.target.value })} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm">
                    <option value="">— Chọn kho đích —</option>
                    {warehouses.filter((w) => w.active && w.code !== form.fromWarehouse).map((w) => <option key={w.id} value={w.code}>{w.name} ({w.code})</option>)}
                  </select>
                </label>
              </>
            ) : (
              <>
                <Field label="Từ kho" value={form.fromWarehouse} onChange={(v) => setForm({ ...form, fromWarehouse: v })} />
                <Field label="Đến kho" value={form.toWarehouse} onChange={(v) => setForm({ ...form, toWarehouse: v })} />
              </>
            )}
            <Field label="Ghi chú" value={form.note} onChange={(v) => setForm({ ...form, note: v })} />
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setOpen(false)} className="h-10 px-3 rounded-md border border-input text-sm">Huỷ</button>
              <button disabled={busy || !form.fromWarehouse || !form.toWarehouse} onClick={create} className="h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50">
                {busy ? 'Đang tạo…' : 'Tạo'}
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-foreground/80 mb-1 block">{label}</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none" />
    </label>
  );
}
