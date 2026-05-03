import { useEffect, useState } from 'react';
import { addDoc, collection, doc, getDoc, onSnapshot, orderBy, query, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useLang } from '../contexts/LangContext';
import { ArrowLeftRight, Plus, X, Trash2, Check, Loader2, AlertTriangle, Package } from 'lucide-react';
import { formatDateTimeVN, formatNumberVN } from '../lib/format';
import { VirtualTable, type VTColumn } from '../components/VirtualTable';
import { useWarehouses } from '../lib/useWarehouses';
import { writeAuditLog } from '../lib/auditLog';

interface TransferItem { sku: string; name: string; qty: number; available?: number; }

interface Transfer {
  id: string;
  fromWarehouse?: string;
  toWarehouse?: string;
  status?: string;
  date?: string;
  items?: TransferItem[];
  note?: string;
  createdBy?: string;
  createdByName?: string;
  receivedBy?: string;
  receivedByName?: string;
  receivedAt?: any;
}

interface InventoryRow {
  sku: string;
  name?: string;
  warehouse?: string;
  qty: number;
}

export default function DieuChuyen() {
  const { currentOrgId, user } = useAuth();
  const { t, lang } = useLang();
  const warehouses = useWarehouses(currentOrgId);
  const [rows, setRows] = useState<Transfer[]>([]);
  const [inventory, setInventory] = useState<InventoryRow[]>([]);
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

    const unsub2 = onSnapshot(query(collection(db, 'organizations', currentOrgId, 'inventory')), (snap) => {
      const list: InventoryRow[] = [];
      snap.forEach((d) => {
        const data = d.data();
        list.push({ sku: data.sku ?? d.id, name: data.name, warehouse: data.warehouse, qty: data.qty ?? 0 });
      });
      setInventory(list);
    });

    return () => { unsub(); unsub2(); };
  }, [currentOrgId]);

  const cols: VTColumn<Transfer>[] = [
    { key: 'id', header: lang === 'vi' ? 'Mã' : 'ID', width: 130, render: (r) => <span className="mono">#{r.id.slice(-8).toUpperCase()}</span> },
    { key: 'from', header: t('transfer.from'), render: (r) => r.fromWarehouse ?? '—' },
    { key: 'arrow', header: '', width: 32, render: () => <ArrowLeftRight className="h-3.5 w-3.5 text-muted-foreground" /> },
    { key: 'to', header: t('transfer.to'), render: (r) => r.toWarehouse ?? '—' },
    { key: 'items', header: lang === 'vi' ? 'SP' : 'Items', width: 60, align: 'right', render: (r) => <span className="tabular">{r.items?.length ?? 0}</span> },
    { key: 'staff', header: lang === 'vi' ? 'Người tạo' : 'Created By', width: 140, render: (r) => <span className="text-xs">{r.createdByName ?? r.createdBy?.slice(0, 8) ?? '—'}</span> },
    { key: 'date', header: lang === 'vi' ? 'Ngày' : 'Date', width: 160, render: (r) => formatDateTimeVN(r.date) },
    {
      key: 'status', header: t('common.status'), width: 130, render: (r) => (
        <span className={`tag ${r.status === 'RECEIVED' ? 'tag-success' : r.status === 'CANCELLED' ? 'tag-danger' : 'tag-warning'}`}>
          {r.status === 'RECEIVED' ? t('transfer.received') : r.status === 'CANCELLED' ? (lang === 'vi' ? 'Đã huỷ' : 'Cancelled') : t('transfer.inTransit')}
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

      <VirtualTable rows={rows} columns={cols} height="calc(100vh - 240px)" onRowClick={(r) => setDetail(r)} emptyText={lang === 'vi' ? 'Chưa có phiếu điều chuyển.' : 'No transfers yet.'} />

      {showCreate && (
        <TransferCreateDrawer
          orgId={currentOrgId}
          userId={user?.uid}
          userName={user?.displayName ?? user?.email ?? ''}
          warehouses={warehouses}
          inventory={inventory}
          onClose={() => setShowCreate(false)}
        />
      )}

      {detail && (
        <TransferDetailDrawer
          transfer={detail}
          orgId={currentOrgId}
          userId={user?.uid}
          userName={user?.displayName ?? user?.email ?? ''}
          onClose={() => setDetail(null)}
        />
      )}
    </div>
  );
}

/* ─── Create Drawer ─── */
function TransferCreateDrawer({ orgId, userId, userName, warehouses, inventory, onClose }: {
  orgId: string | null;
  userId?: string;
  userName: string;
  warehouses: any[];
  inventory: InventoryRow[];
  onClose: () => void;
}) {
  const { lang, t } = useLang();
  const [form, setForm] = useState({ fromWarehouse: '', toWarehouse: '', note: '' });
  const [items, setItems] = useState<TransferItem[]>([{ sku: '', name: '', qty: 1 }]);
  const [busy, setBusy] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState<string>('');

  // Available SKUs in source warehouse with qty > 0
  const sourceInventory = inventory.filter((i) => i.warehouse === form.fromWarehouse && i.qty > 0);

  // Lookup available qty for a given sku in selected source warehouse
  const getAvailable = (sku: string): number => {
    if (!sku || !form.fromWarehouse) return 0;
    const inv = inventory.find((i) => i.sku === sku && i.warehouse === form.fromWarehouse);
    return inv?.qty ?? 0;
  };

  const addItem = () => setItems([...items, { sku: '', name: '', qty: 1 }]);
  const updateItem = (i: number, patch: Partial<TransferItem>) => {
    setItems(items.map((it, idx) => {
      if (idx !== i) return it;
      const next = { ...it, ...patch };
      // Auto-fill name if sku selected from inventory
      if (patch.sku) {
        const inv = inventory.find((iv) => iv.sku === patch.sku && iv.warehouse === form.fromWarehouse);
        if (inv) {
          next.name = inv.name ?? next.name;
          next.available = inv.qty;
        }
      }
      return next;
    }));
  };
  const removeItem = (i: number) => setItems(items.filter((_, idx) => idx !== i));

  const validItems = items.filter((it) => it.sku && it.qty > 0);

  // Validate: every item must have qty > 0 AND available qty in source >= requested qty
  const validate = (): string => {
    if (!form.fromWarehouse) return lang === 'vi' ? 'Chọn kho nguồn.' : 'Select source warehouse.';
    if (!form.toWarehouse) return lang === 'vi' ? 'Chọn kho đích.' : 'Select destination warehouse.';
    if (form.fromWarehouse === form.toWarehouse) return lang === 'vi' ? 'Kho nguồn và đích phải khác nhau.' : 'Source and destination must differ.';
    if (validItems.length === 0) return lang === 'vi' ? 'Thêm ít nhất 1 sản phẩm.' : 'Add at least 1 item.';
    for (const it of validItems) {
      const avail = getAvailable(it.sku);
      if (avail <= 0) {
        return lang === 'vi'
          ? `Không thể chuyển ${it.sku}: Tồn kho = 0 tại kho ${form.fromWarehouse}.`
          : `Cannot transfer ${it.sku}: Stock = 0 in ${form.fromWarehouse}.`;
      }
      if (it.qty > avail) {
        return lang === 'vi'
          ? `Không đủ tồn cho ${it.sku}: yêu cầu ${it.qty} nhưng chỉ có ${avail}.`
          : `Insufficient stock for ${it.sku}: requested ${it.qty} but only ${avail} available.`;
      }
    }
    return '';
  };

  const tryCreate = () => {
    const err = validate();
    if (err) {
      setError(err);
      return;
    }
    setError('');
    setShowConfirm(true);
  };

  const create = async () => {
    if (!orgId) return;
    setBusy(true);
    try {
      // 1. Create transfer document
      const ref = await addDoc(collection(db, 'organizations', orgId, 'transfers'), {
        orgId,
        ...form,
        items: validItems,
        status: 'IN_TRANSIT',
        createdBy: userId,
        createdByName: userName,
        createdAt: serverTimestamp(),
        date: new Date().toISOString(),
      });

      // 2. Update inventory: subtract from source, add to destination
      for (const it of validItems) {
        // subtract from source
        const srcId = `${it.sku}-${form.fromWarehouse}`;
        const srcRef = doc(db, 'organizations', orgId, 'inventory', srcId);
        const srcSnap = await getDoc(srcRef);
        if (srcSnap.exists()) {
          const existing = srcSnap.data().qty ?? 0;
          await setDoc(srcRef, {
            qty: Math.max(0, existing - it.qty),
            updatedAt: serverTimestamp(),
            updatedBy: userId,
          }, { merge: true });
        }

        // add to destination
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
          updatedBy: userId,
        }, { merge: true });
      }

      writeAuditLog(orgId, userId!, {
        action: 'CREATE_TRANSFER',
        detail: `Tạo phiếu chuyển #${ref.id.slice(-8).toUpperCase()}: ${form.fromWarehouse} → ${form.toWarehouse}, ${validItems.length} SP, người tạo: ${userName}`,
        collectionName: 'transfers',
        docId: ref.id,
        meta: { from: form.fromWarehouse, to: form.toWarehouse, itemCount: validItems.length, staff: userName },
      });

      onClose();
    } catch (e) {
      console.error(e);
      setError(lang === 'vi' ? `Tạo phiếu chuyển thất bại: ${(e as Error).message}` : `Transfer creation failed: ${(e as Error).message}`);
      setShowConfirm(false);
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
          <h2 className="font-semibold">{t('transfer.create')}</h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="h-5 w-5" /></button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {/* Staff info */}
          <div className="bg-muted/40 rounded-md p-2 text-xs flex items-center justify-between">
            <span className="text-muted-foreground">{t('transfer.staff')}:</span>
            <span className="font-medium">{userName || (lang === 'vi' ? 'Không xác định' : 'Unknown')}</span>
          </div>

          {error && (
            <div className="bg-danger/10 border border-danger/30 text-danger rounded-md p-3 text-sm flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 mt-0.5 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Warehouses */}
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-medium text-foreground/80 mb-1 block">{t('transfer.from')} <span className="text-danger">*</span></span>
              {activeWh.length > 0 ? (
                <select value={form.fromWarehouse} onChange={(e) => { setForm({ ...form, fromWarehouse: e.target.value }); setError(''); }} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm">
                  <option value="">— {lang === 'vi' ? 'Chọn' : 'Select'} —</option>
                  {activeWh.map((w: any) => <option key={w.id} value={w.code}>{w.name} ({w.code})</option>)}
                </select>
              ) : (
                <input value={form.fromWarehouse} onChange={(e) => setForm({ ...form, fromWarehouse: e.target.value })} placeholder={lang === 'vi' ? 'Mã kho nguồn' : 'Source code'} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm" />
              )}
            </label>
            <label className="block">
              <span className="text-xs font-medium text-foreground/80 mb-1 block">{t('transfer.to')} <span className="text-danger">*</span></span>
              {activeWh.length > 0 ? (
                <select value={form.toWarehouse} onChange={(e) => { setForm({ ...form, toWarehouse: e.target.value }); setError(''); }} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm">
                  <option value="">— {lang === 'vi' ? 'Chọn' : 'Select'} —</option>
                  {activeWh.filter((w: any) => w.code !== form.fromWarehouse).map((w: any) => <option key={w.id} value={w.code}>{w.name} ({w.code})</option>)}
                </select>
              ) : (
                <input value={form.toWarehouse} onChange={(e) => setForm({ ...form, toWarehouse: e.target.value })} placeholder={lang === 'vi' ? 'Mã kho đích' : 'Dest code'} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm" />
              )}
            </label>
          </div>

          {/* Source warehouse summary */}
          {form.fromWarehouse && (
            <div className="text-xs text-muted-foreground bg-primary/5 border border-primary/20 rounded-md p-2">
              <Package className="h-3 w-3 inline mr-1" />
              {lang === 'vi' ? 'Có' : 'Available:'} <b className="text-primary">{sourceInventory.length}</b> {lang === 'vi' ? 'SKU có tồn tại kho' : 'SKUs in stock at'} <b>{form.fromWarehouse}</b>
              {sourceInventory.length === 0 && (
                <span className="block mt-1 text-danger font-medium">⚠ {lang === 'vi' ? 'Kho nguồn không có hàng để chuyển!' : 'Source warehouse has no stock to transfer!'}</span>
              )}
            </div>
          )}

          <label className="block">
            <span className="text-xs font-medium text-foreground/80 mb-1 block">{t('common.note')}</span>
            <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm" />
          </label>

          {/* Items */}
          <div className="border-t border-border pt-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-muted-foreground uppercase">{lang === 'vi' ? 'Danh sách hàng chuyển' : 'Items to Transfer'}</span>
              <button onClick={addItem} className="text-xs text-primary font-medium inline-flex items-center gap-1"><Plus className="h-3 w-3" /> {lang === 'vi' ? 'Thêm' : 'Add'}</button>
            </div>
            <div className="space-y-2">
              {items.map((it, i) => {
                const avail = getAvailable(it.sku);
                const insufficient = it.sku && it.qty > avail;
                return (
                  <div key={i} className="space-y-1">
                    <div className="grid grid-cols-12 gap-2">
                      {/* SKU - dropdown if source warehouse selected */}
                      {form.fromWarehouse && sourceInventory.length > 0 ? (
                        <select
                          className="col-span-4 h-9 px-2 rounded-md border border-input bg-background text-xs"
                          value={it.sku}
                          onChange={(e) => updateItem(i, { sku: e.target.value })}
                        >
                          <option value="">{lang === 'vi' ? '— Chọn SKU —' : '— Select SKU —'}</option>
                          {sourceInventory.map((inv) => (
                            <option key={inv.sku} value={inv.sku}>{inv.sku} ({formatNumberVN(inv.qty)})</option>
                          ))}
                        </select>
                      ) : (
                        <input className="col-span-4 h-9 px-2 rounded-md border border-input bg-background text-xs" placeholder="SKU" value={it.sku} onChange={(e) => updateItem(i, { sku: e.target.value })} />
                      )}
                      <input className="col-span-4 h-9 px-2 rounded-md border border-input bg-background text-xs" placeholder={lang === 'vi' ? 'Tên hàng' : 'Name'} value={it.name} onChange={(e) => updateItem(i, { name: e.target.value })} />
                      <input
                        type="number"
                        min={1}
                        max={avail || undefined}
                        className={`col-span-3 h-9 px-2 rounded-md border bg-background text-xs text-right tabular ${insufficient ? 'border-danger' : 'border-input'}`}
                        placeholder={lang === 'vi' ? 'SL' : 'Qty'}
                        value={it.qty}
                        onChange={(e) => updateItem(i, { qty: Number(e.target.value) || 0 })}
                      />
                      <button onClick={() => removeItem(i)} className="col-span-1 h-9 flex items-center justify-center text-danger hover:text-danger/80"><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                    {it.sku && (
                      <div className={`text-[10px] pl-1 ${insufficient ? 'text-danger font-medium' : avail === 0 ? 'text-danger' : 'text-muted-foreground'}`}>
                        {avail === 0
                          ? `⚠ ${t('transfer.blockedZeroQty')}`
                          : insufficient
                          ? `⚠ ${lang === 'vi' ? 'Vượt tồn!' : 'Exceeds stock!'} (${t('transfer.availableQty')}: ${formatNumberVN(avail)})`
                          : `${t('transfer.availableQty')}: ${formatNumberVN(avail)}`}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="text-right text-xs text-muted-foreground mt-2">{validItems.length} {lang === 'vi' ? 'dòng hợp lệ' : 'valid rows'}</div>
          </div>
        </div>

        <div className="p-4 border-t border-border flex justify-end gap-2">
          <button onClick={onClose} className="h-10 px-3 rounded-md border border-input text-sm">{t('common.cancel')}</button>
          <button
            disabled={busy}
            onClick={tryCreate}
            className="h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50"
          >
            {busy ? <><Loader2 className="h-4 w-4 animate-spin inline mr-1" /> {lang === 'vi' ? 'Đang tạo…' : 'Creating…'}</> : t('transfer.create')}
          </button>
        </div>

        {/* Confirmation popup */}
        {showConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
            <div className="bg-card border border-border rounded-lg p-5 max-w-md w-full mx-4 space-y-4">
              <div className="flex items-start gap-3">
                <div className="h-10 w-10 rounded-full bg-warning/20 flex items-center justify-center flex-shrink-0">
                  <AlertTriangle className="h-5 w-5 text-warning" />
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold">{t('transfer.confirmTitle')}</h3>
                  <p className="text-sm text-muted-foreground mt-1">{t('transfer.confirmText')}</p>
                </div>
              </div>
              <div className="bg-muted/40 rounded-md p-3 text-sm space-y-2">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('transfer.from')}:</span>
                  <span className="font-medium">{form.fromWarehouse}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('transfer.to')}:</span>
                  <span className="font-medium">{form.toWarehouse}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{lang === 'vi' ? 'Số lượng SKU:' : 'SKU count:'}</span>
                  <span className="font-medium tabular">{validItems.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{lang === 'vi' ? 'Tổng số đơn vị:' : 'Total units:'}</span>
                  <span className="font-medium tabular">{formatNumberVN(validItems.reduce((s, i) => s + i.qty, 0))}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('transfer.staff')}:</span>
                  <span className="font-medium">{userName}</span>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button onClick={() => setShowConfirm(false)} disabled={busy} className="h-10 px-3 rounded-md border border-input text-sm">{t('common.cancel')}</button>
                <button onClick={create} disabled={busy} className="h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50">
                  {busy ? <><Loader2 className="h-4 w-4 animate-spin inline mr-1" /> {lang === 'vi' ? 'Đang xử lý…' : 'Processing…'}</> : t('common.confirm')}
                </button>
              </div>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}

/* ─── Detail Drawer ─── */
function TransferDetailDrawer({ transfer, orgId, userId, userName, onClose }: {
  transfer: Transfer; orgId: string | null; userId?: string; userName: string; onClose: () => void;
}) {
  const { t, lang } = useLang();
  const [busy, setBusy] = useState(false);

  const confirmReceived = async () => {
    if (!orgId) return;
    setBusy(true);
    try {
      await updateDoc(doc(db, 'organizations', orgId, 'transfers', transfer.id), {
        status: 'RECEIVED',
        receivedAt: serverTimestamp(),
        receivedBy: userId,
        receivedByName: userName,
      });
      if (userId) {
        writeAuditLog(orgId, userId, {
          action: 'CONFIRM_TRANSFER',
          detail: `Xác nhận nhận hàng #${transfer.id.slice(-8).toUpperCase()}: ${transfer.fromWarehouse} → ${transfer.toWarehouse}, người nhận: ${userName}`,
          collectionName: 'transfers',
          docId: transfer.id,
          meta: { staff: userName },
        });
      }
      onClose();
    } catch (e) {
      console.error(e);
      alert(lang === 'vi' ? 'Cập nhật thất bại.' : 'Update failed.');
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
            <div className="text-xs text-muted-foreground">{t('transfer.title')}</div>
            <div className="font-semibold mono">#{transfer.id.slice(-8).toUpperCase()}</div>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="h-5 w-5" /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <Info label={t('transfer.from')} value={transfer.fromWarehouse ?? '—'} />
            <Info label={t('transfer.to')} value={transfer.toWarehouse ?? '—'} />
            <Info label={lang === 'vi' ? 'Ngày tạo' : 'Created'} value={formatDateTimeVN(transfer.date)} />
            <Info label={t('common.status')} value={transfer.status === 'RECEIVED' ? t('transfer.received') : transfer.status === 'CANCELLED' ? (lang === 'vi' ? 'Đã huỷ' : 'Cancelled') : t('transfer.inTransit')} />
            <Info label={lang === 'vi' ? 'Người tạo' : 'Created By'} value={transfer.createdByName ?? transfer.createdBy?.slice(0, 12) ?? '—'} />
            {transfer.receivedByName && <Info label={lang === 'vi' ? 'Người nhận' : 'Received By'} value={transfer.receivedByName} />}
          </div>

          {(transfer.items && transfer.items.length > 0) && (
            <div className="border-t border-border pt-3">
              <div className="text-xs font-semibold text-muted-foreground uppercase mb-2">{lang === 'vi' ? 'Danh sách hàng' : 'Items'} ({transfer.items.length})</div>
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

          {transfer.note && (
            <div className="border-t border-border pt-3">
              <div className="text-xs font-semibold text-muted-foreground uppercase mb-1">{t('common.note')}</div>
              <div>{transfer.note}</div>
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
                {lang === 'vi' ? 'Xác nhận đã nhận hàng' : 'Confirm Received'}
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
