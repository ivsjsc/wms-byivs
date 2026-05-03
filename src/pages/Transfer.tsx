import { useEffect, useState } from 'react';
import { addDoc, collection, doc, getDoc, onSnapshot, orderBy, query, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useLang } from '../contexts/LangContext';
import { ArrowLeftRight, Plus, X, Trash2, Check, Loader2, Package } from 'lucide-react';
import { formatDateTimeVN, formatNumberVN } from '../lib/format';
import { VirtualTable, type VTColumn } from '../components/VirtualTable';
import { useWarehouses } from '../lib/useWarehouses';
import { writeAuditLog } from '../lib/auditLog';

interface TransferItem { sku: string; name: string; qty: number; }

interface Transfer {
  id: string;
  fromWarehouse?: string;
  toWarehouse?: string;
  status?: string;
  date?: string;
  items?: TransferItem[];
  note?: string;
}

export default function DieuChuyen() {
  const { currentOrgId, user } = useAuth();
  const { t } = useLang();
  const warehouses = useWarehouses(currentOrgId);
  const [rows, setRows] = useState<Transfer[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [detail, setDetail] = useState<Transfer | null>(null);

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

  const cols: VTColumn<Transfer>[] = [
    { key: 'id', header: 'Mã', width: 130, render: (r) => <span className="mono">#{r.id.slice(-8).toUpperCase()}</span> },
    { key: 'from', header: 'Từ kho', render: (r) => r.fromWarehouse ?? '—' },
    { key: 'arrow', header: '', width: 32, render: () => <ArrowLeftRight className="h-3.5 w-3.5 text-muted-foreground" /> },
    { key: 'to', header: 'Đến kho', render: (r) => r.toWarehouse ?? '—' },
    { key: 'items', header: 'SP', width: 60, align: 'right', render: (r) => <span className="tabular">{r.items?.length ?? 0}</span> },
    { key: 'date', header: 'Ngày', width: 160, render: (r) => formatDateTimeVN(r.date) },
    {
      key: 'status', header: 'Trạng thái', width: 140, render: (r) => (
        <span className={`tag ${r.status === 'RECEIVED' ? 'tag-success' : r.status === 'CANCELLED' ? 'tag-danger' : 'tag-warning'}`}>
          {r.status === 'RECEIVED' ? t('transfer.received') : r.status === 'CANCELLED' ? 'Đã huỷ' : t('transfer.inTransit')}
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
        <button onClick={() => setShowCreate(true)} className="inline-flex items-center gap-2 h-9 px-3 rounded-md bg-primary text-primary-foreground text-sm font-medium">
          <Plus className="h-4 w-4" /> {t('transfer.create')}
        </button>
      </header>

      <VirtualTable rows={rows} columns={cols} height="calc(100vh - 240px)" onRowClick={(r) => setDetail(r)} emptyText="Chưa có phiếu điều chuyển." />

      {showCreate && (
        <TransferCreateDrawer orgId={currentOrgId} userId={user?.uid} warehouses={warehouses} onClose={() => setShowCreate(false)} />
      )}

      {detail && (
        <TransferDetailDrawer transfer={detail} orgId={currentOrgId} userId={user?.uid} onClose={() => setDetail(null)} />
      )}
    </div>
  );
}

/* ─── Create Drawer ─── */
function TransferCreateDrawer({ orgId, userId, warehouses, onClose }: {
  orgId: string | null; userId?: string; warehouses: any[]; onClose: () => void;
}) {
  const [form, setForm] = useState({ fromWarehouse: '', toWarehouse: '', note: '' });
  const [items, setItems] = useState<TransferItem[]>([{ sku: '', name: '', qty: 1 }]);
  const [busy, setBusy] = useState(false);

  const addItem = () => setItems([...items, { sku: '', name: '', qty: 1 }]);
  const updateItem = (i: number, patch: Partial<TransferItem>) =>
    setItems(items.map((it, idx) => idx === i ? { ...it, ...patch } : it));
  const removeItem = (i: number) => setItems(items.filter((_, idx) => idx !== i));

  const validItems = items.filter((it) => it.sku && it.qty > 0);

  const create = async () => {
    if (!orgId || !form.fromWarehouse || !form.toWarehouse || validItems.length === 0) return;
    setBusy(true);
    try {
      // 1. Create transfer document
      const ref = await addDoc(collection(db, 'organizations', orgId, 'transfers'), {
        orgId,
        ...form,
        items: validItems,
        status: 'IN_TRANSIT',
        createdBy: userId,
        createdAt: serverTimestamp(),
        date: new Date().toISOString(),
      });

      // 2. Update inventory: subtract from source warehouse
      for (const it of validItems) {
        const srcId = `${it.sku}-${form.fromWarehouse}`;
        const srcRef = doc(db, 'organizations', orgId, 'inventory', srcId);
        const srcSnap = await getDoc(srcRef);
        if (srcSnap.exists()) {
          const existing = srcSnap.data().qty ?? 0;
          await setDoc(srcRef, {
            qty: Math.max(0, existing - it.qty),
            updatedAt: serverTimestamp(),
          }, { merge: true });
        }

        // 3. Update inventory: add to destination warehouse
        const dstId = `${it.sku}-${form.toWarehouse}`;
        const dstRef = doc(db, 'organizations', orgId, 'inventory', dstId);
        const dstSnap = await getDoc(dstRef);
        const dstExisting = dstSnap.exists() ? (dstSnap.data().qty ?? 0) : 0;
        await setDoc(dstRef, {
          sku: it.sku,
          name: it.name,
          warehouse: form.toWarehouse,
          zone: dstSnap.exists() ? dstSnap.data().zone : 'A1',
          qty: dstExisting + it.qty,
          reorderPoint: dstSnap.exists() ? dstSnap.data().reorderPoint : 10,
          updatedAt: serverTimestamp(),
        }, { merge: true });
      }

      writeAuditLog(orgId, userId!, {
        action: 'CREATE_TRANSFER',
        detail: `Tạo phiếu chuyển #${ref.id.slice(-8).toUpperCase()}: ${form.fromWarehouse} → ${form.toWarehouse}, ${validItems.length} SP`,
        collectionName: 'transfers',
        docId: ref.id,
        meta: { from: form.fromWarehouse, to: form.toWarehouse, itemCount: validItems.length },
      });

      onClose();
    } catch (e) {
      console.error(e);
      alert('Tạo phiếu chuyển thất bại.');
    } finally {
      setBusy(false);
    }
  };

  const activeWh = warehouses.filter((w) => w.active);

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="flex-1 bg-black/30" onClick={onClose} />
      <aside className="w-full max-w-lg bg-card border-l border-border flex flex-col">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <h2 className="font-semibold">Tạo phiếu chuyển kho</h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="h-5 w-5" /></button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {/* Warehouses */}
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-medium text-foreground/80 mb-1 block">Từ kho <span className="text-danger">*</span></span>
              {activeWh.length > 0 ? (
                <select value={form.fromWarehouse} onChange={(e) => setForm({ ...form, fromWarehouse: e.target.value })} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm">
                  <option value="">— Chọn —</option>
                  {activeWh.map((w: any) => <option key={w.id} value={w.code}>{w.name} ({w.code})</option>)}
                </select>
              ) : (
                <input value={form.fromWarehouse} onChange={(e) => setForm({ ...form, fromWarehouse: e.target.value })} placeholder="Mã kho nguồn" className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm" />
              )}
            </label>
            <label className="block">
              <span className="text-xs font-medium text-foreground/80 mb-1 block">Đến kho <span className="text-danger">*</span></span>
              {activeWh.length > 0 ? (
                <select value={form.toWarehouse} onChange={(e) => setForm({ ...form, toWarehouse: e.target.value })} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm">
                  <option value="">— Chọn —</option>
                  {activeWh.filter((w: any) => w.code !== form.fromWarehouse).map((w: any) => <option key={w.id} value={w.code}>{w.name} ({w.code})</option>)}
                </select>
              ) : (
                <input value={form.toWarehouse} onChange={(e) => setForm({ ...form, toWarehouse: e.target.value })} placeholder="Mã kho đích" className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm" />
              )}
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-foreground/80 mb-1 block">Ghi chú</span>
            <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm" />
          </label>

          {/* Items */}
          <div className="border-t border-border pt-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-muted-foreground uppercase">Danh sách hàng chuyển</span>
              <button onClick={addItem} className="text-xs text-primary font-medium inline-flex items-center gap-1"><Plus className="h-3 w-3" /> Thêm</button>
            </div>
            <div className="space-y-2">
              {items.map((it, i) => (
                <div key={i} className="grid grid-cols-12 gap-2">
                  <input className="col-span-4 h-9 px-2 rounded-md border border-input bg-background text-xs" placeholder="SKU" value={it.sku} onChange={(e) => updateItem(i, { sku: e.target.value })} />
                  <input className="col-span-4 h-9 px-2 rounded-md border border-input bg-background text-xs" placeholder="Tên hàng" value={it.name} onChange={(e) => updateItem(i, { name: e.target.value })} />
                  <input type="number" min={1} className="col-span-3 h-9 px-2 rounded-md border border-input bg-background text-xs text-right tabular" placeholder="SL" value={it.qty} onChange={(e) => updateItem(i, { qty: Number(e.target.value) || 0 })} />
                  <button onClick={() => removeItem(i)} className="col-span-1 h-9 flex items-center justify-center text-danger hover:text-danger/80"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              ))}
            </div>
            <div className="text-right text-xs text-muted-foreground mt-2">{validItems.length} dòng hợp lệ</div>
          </div>
        </div>

        <div className="p-4 border-t border-border flex justify-end gap-2">
          <button onClick={onClose} className="h-10 px-3 rounded-md border border-input text-sm">Huỷ</button>
          <button
            disabled={busy || !form.fromWarehouse || !form.toWarehouse || validItems.length === 0}
            onClick={create}
            className="h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50"
          >
            {busy ? <><Loader2 className="h-4 w-4 animate-spin inline mr-1" /> Đang tạo…</> : 'Tạo phiếu chuyển'}
          </button>
        </div>
      </aside>
    </div>
  );
}

/* ─── Detail Drawer ─── */
function TransferDetailDrawer({ transfer, orgId, userId, onClose }: {
  transfer: Transfer; orgId: string | null; userId?: string; onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);

  const confirmReceived = async () => {
    if (!orgId) return;
    setBusy(true);
    try {
      await updateDoc(doc(db, 'organizations', orgId, 'transfers', transfer.id), {
        status: 'RECEIVED',
        receivedAt: serverTimestamp(),
        receivedBy: userId,
      });
      if (userId) {
        writeAuditLog(orgId, userId, {
          action: 'CONFIRM_TRANSFER',
          detail: `Xác nhận nhận hàng #${transfer.id.slice(-8).toUpperCase()}: ${transfer.fromWarehouse} → ${transfer.toWarehouse}`,
          collectionName: 'transfers',
          docId: transfer.id,
        });
      }
      onClose();
    } catch (e) {
      console.error(e);
      alert('Cập nhật thất bại.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="flex-1 bg-black/30" onClick={onClose} />
      <aside className="w-full max-w-md bg-card border-l border-border flex flex-col">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <div>
            <div className="text-xs text-muted-foreground">Phiếu chuyển kho</div>
            <div className="font-semibold mono">#{transfer.id.slice(-8).toUpperCase()}</div>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="h-5 w-5" /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <Info label="Từ kho" value={transfer.fromWarehouse ?? '—'} />
            <Info label="Đến kho" value={transfer.toWarehouse ?? '—'} />
            <Info label="Ngày tạo" value={formatDateTimeVN(transfer.date)} />
            <Info label="Trạng thái" value={transfer.status === 'RECEIVED' ? 'Đã nhận' : transfer.status === 'CANCELLED' ? 'Đã huỷ' : 'Đang chuyển'} />
          </div>

          {(transfer.items && transfer.items.length > 0) && (
            <div className="border-t border-border pt-3">
              <div className="text-xs font-semibold text-muted-foreground uppercase mb-2">Danh sách hàng ({transfer.items.length})</div>
              {transfer.items.map((it, i) => (
                <div key={i} className="flex items-center justify-between py-1.5 border-b border-border last:border-0">
                  <div>
                    <div className="font-medium">{it.name || it.sku}</div>
                    <div className="text-xs text-muted-foreground mono">{it.sku}</div>
                  </div>
                  <div className="text-right tabular font-medium">{formatNumberVN(it.qty)}</div>
                </div>
              ))}
            </div>
          )}

          {transfer.status === 'IN_TRANSIT' && (
            <div className="border-t border-border pt-3">
              <button
                onClick={confirmReceived}
                disabled={busy}
                className="w-full h-10 rounded-md bg-success text-white text-sm font-medium inline-flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                Xác nhận đã nhận hàng
              </button>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className="font-medium">{value}</div>
    </div>
  );
}
