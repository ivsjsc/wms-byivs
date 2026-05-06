import { useEffect, useState } from 'react';
import { addDoc, collection, onSnapshot, orderBy, query, serverTimestamp, updateDoc, doc, getDoc, setDoc, limit, deleteDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useLang } from '../contexts/LangContext';
import { useWarehouses } from '../lib/useWarehouses';
import { useProducts } from '../lib/useProducts';
import { ShoppingCart, Package, Box, Truck, Plus, X, Loader2, FileSpreadsheet, Trash2, Search, CheckCircle2, AlertTriangle, RotateCcw, Clock, Edit } from 'lucide-react';
import { VirtualTable, type VTColumn } from '../components/VirtualTable';
import { formatDateTimeVN, formatVND, formatNumberVN } from '../lib/format';
import { writeAuditLog } from '../lib/auditLog';
import SkuAutocomplete from '../components/SkuAutocomplete';
import CustomerAutocomplete from '../components/partners/CustomerAutocomplete';

interface OrderItem { sku: string; name: string; qty: number; price: number }

interface Order {
  id: string;
  source?: string;
  customer?: string;
  phone?: string;
  address?: string;
  warehouse?: string;
  total?: number;
  status?: string;
  date?: string;
  createdAt?: any;
  items?: OrderItem[];
  notes?: string;
  createdBy?: string;
}

const statusTone: Record<string, string> = { NEW: 'tag-info', PICKING: 'tag-warning', PACKING: 'tag-warning', SHIPPED: 'tag-success', DONE: 'tag-success', CANCELLED: 'tag-danger', RETURNED: 'tag-warning', PENDING_STOCK: 'tag-warning' };
const allStatuses = ['NEW', 'PICKING', 'PACKING', 'SHIPPED', 'DONE', 'CANCELLED', 'RETURNED', 'PENDING_STOCK'];

export default function DonHang() {
  const { currentOrgId, user } = useAuth();
  const { t } = useLang();
  const warehouses = useWarehouses(currentOrgId);
  const [rows, setRows] = useState<Order[]>([]);
  const [filter, setFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [editOrder, setEditOrder] = useState<Order | null>(null);
  const [detail, setDetail] = useState<Order | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  // Status labels with translation
  const statusLabel: Record<string, string> = { 
    NEW: t('orders.new'), 
    PICKING: t('orders.picking'), 
    PACKING: t('orders.packing'), 
    SHIPPED: t('orders.delivered'), 
    DONE: 'Hoàn tất', 
    CANCELLED: t('orders.cancelled'), 
    RETURNED: t('orders.returned'), 
    PENDING_STOCK: t('orders.pending') 
  };

  useEffect(() => {
    if (!currentOrgId) return;
    const q = query(collection(db, 'organizations', currentOrgId, 'orders'), limit(100));
    const unsub = onSnapshot(q, (snap) => {
      const list: Order[] = [];
      snap.forEach((d) => list.push({ id: d.id, ...(d.data() as any) }));
      
      // Sort client-side by createdAt (newest first)
      list.sort((a, b) => {
        const aTime = a.createdAt?.toDate ? a.createdAt.toDate() : new Date(a.createdAt || 0);
        const bTime = b.createdAt?.toDate ? b.createdAt.toDate() : new Date(b.createdAt || 0);
        return bTime.getTime() - aTime.getTime();
      });
      
      setRows(list);
    });
    return () => unsub();
  }, [currentOrgId]);

  // Auto-hide toast after 4s
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  // Filter by status + search by SKU, customer, order ID
  const filtered = rows.filter((r) => {
    const statusOk = filter === 'all' || r.status === filter;
    if (!statusOk) return false;
    if (!search) return true;
    const q = search.toLowerCase();
    // Search in order ID
    if (r.id.toLowerCase().includes(q)) return true;
    // Search in customer name
    if (r.customer?.toLowerCase().includes(q)) return true;
    // Search in phone
    if (r.phone?.toLowerCase().includes(q)) return true;
    // Search in warehouse
    if (r.warehouse?.toLowerCase().includes(q)) return true;
    // Search in item SKUs and names
    if (r.items?.some((it) => it.sku.toLowerCase().includes(q) || it.name?.toLowerCase().includes(q))) return true;
    return false;
  });

  const exportCSV = () => {
    const BOM = '﻿';
    const headers = t('orders.csvHeaders').split(',');
    const csvRows: string[] = [];
    for (const r of rows) {
      if (!r.items || r.items.length === 0) {
        csvRows.push([r.id.slice(-8).toUpperCase(), r.source ?? 'POS', r.customer ?? '', r.phone ?? '', r.warehouse ?? '', String(r.total ?? 0), r.date ?? '', statusLabel[r.status ?? ''] ?? '', '', '', '', ''].map((c) => `"${c.replace(/"/g, '""')}"`).join(','));
      } else {
        for (const it of r.items) {
          csvRows.push([r.id.slice(-8).toUpperCase(), r.source ?? 'POS', r.customer ?? '', r.phone ?? '', r.warehouse ?? '', String(r.total ?? 0), r.date ?? '', statusLabel[r.status ?? ''] ?? '', it.sku, it.name, String(it.qty), String(it.price)].map((c) => `"${c.replace(/"/g, '""')}"`).join(','));
        }
      }
    }
    const blob = new Blob([BOM + headers.join(',') + '\n' + csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${t('orders.csvFilename')}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  const handleDeleteOrder = async (orderId: string) => {
    if (!currentOrgId || !user?.uid) return;
    
    if (!confirm('Bạn có chắc chắn muốn xóa đơn hàng này?')) return;
    
    try {
      await deleteDoc(doc(db, 'organizations', currentOrgId, 'orders', orderId));
      
      writeAuditLog(currentOrgId, user.uid, {
        action: 'DELETE' as any,
        detail: `Xóa đơn hàng #${orderId.slice(-8).toUpperCase()}`,
        collectionName: 'orders',
        docId: orderId,
      });
      
      setToast({ type: 'success', msg: 'Xóa đơn hàng thành công' });
    } catch (error) {
      console.error('Error deleting order:', error);
      setToast({ type: 'error', msg: 'Xóa đơn hàng thất bại' });
    }
  };

  const cols: VTColumn<Order>[] = [
    { key: 'id', header: t('orders.tableCode'), width: 120, render: (r) => <span className="mono">#{r.id.slice(-8).toUpperCase()}</span> },
    { key: 'src', header: t('orders.tableSource'), width: 90, render: (r) => <span className="tag tag-info">{r.source ?? 'POS'}</span> },
    { key: 'cust', header: t('orders.tableCustomer'), render: (r) => r.customer ?? '—' },
    { key: 'wh', header: t('orders.tableWarehouse'), width: 100, render: (r) => r.warehouse ? <span className="mono text-xs">{r.warehouse}</span> : <span className="text-muted-foreground">—</span> },
    { key: 'items', header: t('orders.tableItems'), width: 60, align: 'right', render: (r) => <span className="tabular">{r.items?.length ?? 0}</span> },
    { key: 'total', header: t('orders.tableTotal'), width: 130, align: 'right', render: (r) => <span className="tabular font-medium">{formatVND(r.total ?? 0)}</span> },
    { key: 'date', header: t('orders.tableDate'), width: 140, render: (r) => formatDateTimeVN(r.date) },
    { key: 'status', header: t('orders.tableStatus'), width: 110, render: (r) => <span className={`tag ${statusTone[r.status ?? ''] ?? 'tag-muted'}`}>{statusLabel[r.status ?? ''] ?? '—'}</span> },
  ];

  return (
    <div className="page-container space-y-4">
      <header className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight inline-flex items-center gap-2"><ShoppingCart className="h-6 w-6 text-primary" /> {t('order.title')}</h1>
          <p className="text-sm text-muted-foreground">{formatNumberVN(rows.length)}{t('orders.subtitle')}</p>
        </div>
        <div className="flex gap-2">
          <button onClick={exportCSV} className="inline-flex items-center gap-2 h-9 px-3 rounded-md border border-input bg-card text-sm">
            <FileSpreadsheet className="h-4 w-4" /> {t('product.exportCsv')}
          </button>
          <button onClick={() => setShowCreate(true)} className="inline-flex items-center gap-2 h-9 px-3 rounded-md bg-primary text-primary-foreground text-sm font-medium">
            <Plus className="h-4 w-4" /> {t('order.create')}
          </button>
        </div>
      </header>

      {/* Toast notification */}
      {toast && (
        <div className={`flex items-center gap-2 px-4 py-3 rounded-lg text-sm font-medium ${toast.type === 'success' ? 'bg-success/10 border border-success/30 text-success' : 'bg-danger/10 border border-danger/30 text-danger'}`}>
          {toast.type === 'success' ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
          {toast.msg}
        </div>
      )}

      {/* Search bar */}
      <div className="bg-card border border-border rounded-lg p-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('orders.searchPlaceholder')}
            className="w-full h-9 pl-9 pr-3 rounded-md border border-input bg-background text-sm focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-7 gap-2">
        {[
          { k: 'all', label: t('orders.all'), icon: ShoppingCart },
          { k: 'NEW', label: t('orders.new'), icon: Package },
          { k: 'PICKING', label: t('orders.picking'), icon: Box },
          { k: 'PACKING', label: t('orders.packing'), icon: Box },
          { k: 'SHIPPED', label: t('orders.delivered'), icon: Truck },
          { k: 'CANCELLED', label: t('orders.cancelled'), icon: X },
          { k: 'RETURNED', label: t('orders.returned'), icon: RotateCcw },
          { k: 'PENDING_STOCK', label: t('orders.pending'), icon: Clock },
        ].map(({ k, label, icon: Icon }) => (
          <button key={k} onClick={() => setFilter(k)} className={`p-3 rounded-lg border text-sm flex items-center gap-2 ${filter === k ? 'border-primary bg-primary/10 text-primary font-medium' : 'border-border bg-card hover:bg-muted'}`}>
            <Icon className="h-4 w-4" />
            <span className="flex-1 text-left">{label}</span>
            <span className="tabular text-xs text-muted-foreground">{k === 'all' ? rows.length : rows.filter((r) => r.status === k).length}</span>
          </button>
        ))}
      </div>

      <VirtualTable rows={filtered} columns={cols} height="calc(100vh - 380px)" onRowClick={(r) => setDetail(r)} emptyText={search ? `${t('orders.noOrdersSearch')} "${search}"` : t('orders.noOrdersFound')} />

      {showCreate && <OrderCreateDrawer orgId={currentOrgId} userId={user?.uid} warehouses={warehouses} onClose={() => setShowCreate(false)} onToast={setToast} t={t} />}
      {showEdit && editOrder && <OrderEditDrawer order={editOrder} orgId={currentOrgId} userId={user?.uid} warehouses={warehouses} onClose={() => { setShowEdit(false); setEditOrder(null); }} onToast={setToast} t={t} />}
      {detail && <OrderDetailDrawer order={detail} orgId={currentOrgId} userId={user?.uid} onClose={() => setDetail(null)} onToast={setToast} onEdit={(order) => { setEditOrder(order); setShowEdit(true); setDetail(null); }} onDelete={(orderId) => handleDeleteOrder(orderId)} t={t} />}
    </div>
  );
}

/* ---- Create drawer ---- */
function OrderCreateDrawer({ orgId, userId, warehouses, onClose, onToast, t }: { orgId: string | null; userId?: string; warehouses: { id: string; code: string; name: string; active: boolean }[]; onClose: () => void; onToast: (t: { type: 'success' | 'error'; msg: string }) => void; t: (key: string) => string }) {
  const { lookup, search } = useProducts(orgId);
  const [form, setForm] = useState({ customer: '', phone: '', address: '', source: 'POS', warehouse: '', notes: '' });
  const [items, setItems] = useState<OrderItem[]>([{ sku: '', name: '', qty: 1, price: 0 }]);
  const [busy, setBusy] = useState(false);

  const total = items.reduce((s, it) => s + it.qty * it.price, 0);

  const save = async () => {
    if (!orgId || !form.customer) {
      onToast({ type: 'error', msg: 'Vui lòng nhập tên khách hàng' });
      return;
    }

    if (!form.warehouse) {
      onToast({ type: 'error', msg: 'Vui lòng chọn kho' });
      return;
    }

    // Validate that order has at least one product with SKU
    const validItems = items.filter((it) => it.sku && it.sku.trim() !== '');
    if (validItems.length === 0) {
      onToast({ type: 'error', msg: 'Đơn hàng phải có ít nhất một sản phẩm' });
      return;
    }

    setBusy(true);
    try {
      const ref = await addDoc(collection(db, 'organizations', orgId, 'orders'), {
        orgId,
        ...form,
        items: validItems,
        total,
        status: 'NEW',
        createdBy: userId,
        createdAt: serverTimestamp(),
        date: new Date().toISOString(),
      });
      if (userId) {
        writeAuditLog(orgId, userId, {
          action: 'CREATE_ORDER',
          detail: `Tạo đơn hàng #${ref.id.slice(-8).toUpperCase()} — KH: ${form.customer}, ${validItems.length} dòng, kho: ${form.warehouse}`,
          collectionName: 'orders',
          docId: ref.id,
          meta: { customer: form.customer, source: form.source, total, warehouse: form.warehouse },
        });
      }
      onClose();
    } catch (e) {
      console.error(e);
      onToast({ type: 'error', msg: 'Tạo đơn hàng thất bại' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="flex-1 bg-black/30" onClick={onClose} />
      <aside className="w-full max-w-lg bg-card border-l border-border flex flex-col">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <h2 className="font-semibold">{t('orders.createTitle')}</h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="h-5 w-5" /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          <label className="block">
            <span className="text-xs font-medium text-foreground/80 mb-1 block">{t('orders.customerRequired')} <span className="text-danger">*</span></span>
            <CustomerAutocomplete
              value={form.customer}
              onChange={(v) => setForm({ ...form, customer: v || '' })}
              placeholder={t('orders.customerPlaceholder')}
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('orders.phone')} value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} />
            <label className="block">
              <span className="text-xs font-medium text-foreground/80 mb-1 block">{t('orders.source')}</span>
              <select value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm">
                {['POS', 'Shopee', 'Lazada', 'TikTok', 'Website', 'Khác'].map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
          </div>
          <label className="block">
            <span className="text-xs font-medium text-foreground/80 mb-1 block">{t('orders.warehouseRequired')} <span className="text-danger">*</span></span>
            {warehouses.length > 0 ? (
              <select value={form.warehouse} onChange={(e) => setForm({ ...form, warehouse: e.target.value })} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm">
                <option value="">{t('orders.selectWarehouse')}</option>
                {warehouses.filter((w) => w.active).map((w) => <option key={w.id} value={w.code}>{w.name} ({w.code})</option>)}
              </select>
            ) : (
              <input value={form.warehouse} onChange={(e) => setForm({ ...form, warehouse: e.target.value })} placeholder={t('orders.enterWarehouse')} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none" />
            )}
          </label>
          <Field label={t('orders.deliveryAddress')} value={form.address} onChange={(v) => setForm({ ...form, address: v })} />
          <Field label={t('orders.notes')} value={form.notes} onChange={(v) => setForm({ ...form, notes: v })} />

          <div className="pt-2 border-t border-border">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-muted-foreground uppercase">{t('orders.products')}</span>
              <button onClick={() => setItems([...items, { sku: '', name: '', qty: 1, price: 0 }])} className="text-xs text-primary font-medium inline-flex items-center gap-1"><Plus className="h-3 w-3" /> {t('orders.addProduct')}</button>
            </div>
            {items.map((it, i) => (
              <div key={i} className="grid grid-cols-12 gap-2 mb-2">
                <div className="col-span-3">
                  <SkuAutocomplete
                    value={it.sku}
                    onChange={(v) => { const n = [...items]; n[i] = { ...it, sku: v }; setItems(n); }}
                    onSelect={(p) => {
                      const n = [...items];
                      n[i] = { ...it, sku: p.sku, name: p.name || it.name, price: p.price ?? it.price };
                      setItems(n);
                    }}
                    search={search}
                    lookup={lookup}
                    placeholder={t('orders.skuPlaceholder')}
                  />
                </div>
                <input className="col-span-4 h-9 px-2 rounded-md border border-input bg-background text-xs" placeholder={t('orders.namePlaceholder')} value={it.name} onChange={(e) => { const n = [...items]; n[i] = { ...it, name: e.target.value }; setItems(n); }} />
                <input type="number" className="col-span-2 h-9 px-2 rounded-md border border-input bg-background text-xs text-right tabular" placeholder={t('orders.qtyPlaceholder')} value={it.qty} onChange={(e) => { const n = [...items]; n[i] = { ...it, qty: Number(e.target.value) }; setItems(n); }} />
                <input type="number" className="col-span-2 h-9 px-2 rounded-md border border-input bg-background text-xs text-right tabular" placeholder={t('orders.pricePlaceholder')} value={it.price} onChange={(e) => { const n = [...items]; n[i] = { ...it, price: Number(e.target.value) }; setItems(n); }} />
                <button onClick={() => setItems(items.filter((_, j) => j !== i))} className="col-span-1 h-9 text-danger hover:text-danger/80 flex items-center justify-center"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
            ))}
            {items.filter((it) => it.sku && it.sku.trim() !== '').length === 0 && (
              <div className="text-xs text-warning bg-warning/10 border border-warning/30 rounded-md p-2">
                Đơn hàng phải có ít nhất một sản phẩm với SKU
              </div>
            )}
            <div className="text-right text-sm font-semibold mt-1">{t('orders.totalLabel')} <span className="text-primary tabular">{formatVND(total)}</span></div>
          </div>
        </div>
        <div className="p-4 border-t border-border flex justify-end gap-2">
          <button onClick={onClose} className="h-10 px-3 rounded-md border border-input text-sm">{t('orders.cancelBtn')}</button>
          <button onClick={save} disabled={busy || !form.customer || !form.warehouse || items.filter((it) => it.sku && it.sku.trim() !== '').length === 0} className="h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50">
            {busy ? <><Loader2 className="h-4 w-4 animate-spin inline mr-1" /> {t('orders.creating')}</> : t('orders.createBtn')}
          </button>
        </div>
      </aside>
    </div>
  );
}

/* ---- Detail drawer ---- */
function OrderDetailDrawer({ order, orgId, userId, onClose, onToast, onEdit, onDelete, t }: { 
  order: Order; 
  orgId: string | null; 
  userId?: string; 
  onClose: () => void; 
  onToast: (t: { type: 'success' | 'error'; msg: string }) => void; 
  onEdit?: (order: Order) => void;
  onDelete?: (orderId: string) => void;
  t: (key: string) => string 
}) {
  const [status, setStatus] = useState(order.status ?? 'NEW');
  const [busy, setBusy] = useState(false);
  const [itemSearch, setItemSearch] = useState('');

  // Status labels with translation
  const statusLabel: Record<string, string> = { 
    NEW: t('orders.new'), 
    PICKING: t('orders.picking'), 
    PACKING: t('orders.packing'), 
    SHIPPED: t('orders.delivered'), 
    DONE: 'Hoàn tất', 
    CANCELLED: t('orders.cancelled'), 
    RETURNED: t('orders.returned'), 
    PENDING_STOCK: t('orders.pending') 
  };

  const filteredItems = (order.items ?? []).filter((it) => {
    if (!itemSearch) return true;
    const q = itemSearch.toLowerCase();
    return it.sku.toLowerCase().includes(q) || it.name?.toLowerCase().includes(q);
  });

  // Check inventory availability for order items
  const checkInventoryAvailability = async (items: OrderItem[], warehouse: string): Promise<{ available: boolean; insufficientItems: { sku: string; name: string; requested: number; available: number }[] }> => {
    const insufficientItems: { sku: string; name: string; requested: number; available: number }[] = [];
    
    for (const item of items) {
      if (!item.sku) continue;
      const invId = `${item.sku}-${warehouse}`;
      const invRef = doc(db, 'organizations', orgId, 'inventory', invId);
      const invSnap = await getDoc(invRef);
      const availableQty = invSnap.exists() ? (invSnap.data().qty ?? 0) : 0;
      
      if (item.qty > availableQty) {
        insufficientItems.push({
          sku: item.sku,
          name: item.name || item.sku,
          requested: item.qty,
          available: availableQty
        });
      }
    }
    
    return {
      available: insufficientItems.length === 0,
      insufficientItems
    };
  };

  const updateStatus = async (newStatus: string) => {
    if (!orgId) return;
    const oldStatus = status;
    setBusy(true);

    // Inventory synchronization logic based on requirements
    const warehouse = order.warehouse;
    const orderItems = order.items ?? [];
    
    // Check inventory availability for status transitions that require stock validation
    if (newStatus === 'PICKING' && warehouse && orderItems.length > 0) {
      const stockCheck = await checkInventoryAvailability(orderItems, warehouse);
      
      if (!stockCheck.available) {
        // Set status to PENDING_STOCK if insufficient inventory
        try {
          await updateDoc(doc(db, 'organizations', orgId, 'orders', order.id), { 
            status: 'PENDING_STOCK', 
            updatedAt: serverTimestamp(),
            insufficientItems: stockCheck.insufficientItems
          });
          setStatus('PENDING_STOCK');
          
          const insufficientList = stockCheck.insufficientItems.map(item => 
            `${item.sku}: cần ${item.requested}, có ${item.available}`
          ).join(', ');
          
          onToast({ 
            type: 'error', 
            msg: `Không đủ tồn kho. ${insufficientList}` 
          });
          setBusy(false);
          return;
        } catch (e) {
          console.error(e);
          onToast({ type: 'error', msg: `Cập nhật trạng thái thất bại: ${(e as Error).message}` });
          setBusy(false);
          return;
        }
      }
    }

    // Step 1: Update the order status
    try {
      await updateDoc(doc(db, 'organizations', orgId, 'orders', order.id), { status: newStatus, updatedAt: serverTimestamp() });
      setStatus(newStatus);
    } catch (e) {
      console.error(e);
      onToast({ type: 'error', msg: `Cập nhật trạng thái thất bại: ${(e as Error).message}` });
      setBusy(false);
      return;
    }

    // Step 2: Update inventory (separate try/catch — status already saved)
    let inventoryWarning = '';

    try {
      // Deduct inventory when SHIPPED (only if transitioning from non-shipped state)
      if (newStatus === 'SHIPPED' && oldStatus !== 'SHIPPED' && oldStatus !== 'DONE' && warehouse) {
        for (const it of orderItems) {
          if (!it.sku) continue;
          const invId = `${it.sku}-${warehouse}`;
          const invRef = doc(db, 'organizations', orgId, 'inventory', invId);
          const invSnap = await getDoc(invRef);
          if (invSnap.exists()) {
            const existing = invSnap.data().qty ?? 0;
            await setDoc(invRef, {
              qty: Math.max(0, existing - it.qty),
              updatedAt: serverTimestamp(),
            }, { merge: true });
          }
        }
      }

      // Reverse inventory if CANCELLED from a shipped/done state
      if (newStatus === 'CANCELLED' && (oldStatus === 'SHIPPED' || oldStatus === 'DONE') && warehouse) {
        for (const it of orderItems) {
          if (!it.sku) continue;
          const invId = `${it.sku}-${warehouse}`;
          const invRef = doc(db, 'organizations', orgId, 'inventory', invId);
          const invSnap = await getDoc(invRef);
          const existing = invSnap.exists() ? (invSnap.data().qty ?? 0) : 0;
          await setDoc(invRef, {
            sku: it.sku,
            name: it.name,
            warehouse,
            qty: existing + it.qty,
            updatedAt: serverTimestamp(),
          }, { merge: true });
        }
      }

      // Return inventory if RETURNED from a shipped/done state
      if (newStatus === 'RETURNED' && (oldStatus === 'SHIPPED' || oldStatus === 'DONE') && warehouse) {
        for (const it of orderItems) {
          if (!it.sku) continue;
          const invId = `${it.sku}-${warehouse}`;
          const invRef = doc(db, 'organizations', orgId, 'inventory', invId);
          const invSnap = await getDoc(invRef);
          const existing = invSnap.exists() ? (invSnap.data().qty ?? 0) : 0;
          await setDoc(invRef, {
            sku: it.sku,
            name: it.name,
            warehouse,
            qty: existing + it.qty,
            updatedAt: serverTimestamp(),
          }, { merge: true });
        }
      }

      // Handle CANCELLED from PENDING_STOCK - no inventory changes needed
      if (newStatus === 'CANCELLED' && oldStatus === 'PENDING_STOCK') {
        // No inventory changes as stock was never deducted
        console.log('Order cancelled from pending stock status - no inventory changes');
      }

      // Handle transition from PENDING_STOCK to PICKING when stock becomes available
      if (newStatus === 'PICKING' && oldStatus === 'PENDING_STOCK' && warehouse) {
        // Re-check inventory availability before proceeding
        const stockCheck = await checkInventoryAvailability(orderItems, warehouse);
        
        if (!stockCheck.available) {
          // Revert to PENDING_STOCK if still insufficient
          await updateDoc(doc(db, 'organizations', orgId, 'orders', order.id), { 
            status: 'PENDING_STOCK', 
            updatedAt: serverTimestamp(),
            insufficientItems: stockCheck.insufficientItems
          });
          setStatus('PENDING_STOCK');
          
          const insufficientList = stockCheck.insufficientItems.map(item => 
            `${item.sku}: cần ${item.requested}, có ${item.available}`
          ).join(', ');
          
          onToast({ 
            type: 'error', 
            msg: `Vẫn không đủ tồn kho. ${insufficientList}` 
          });
          setBusy(false);
          return;
        }
      }
    } catch (e) {
      console.error('Inventory update warning:', e);
      inventoryWarning = ' (Lưu ý: cập nhật tồn kho có lỗi, kiểm tra lại)';
    }

    // Step 3: Audit log
    try {
      if (userId) {
        writeAuditLog(orgId, userId, {
          action: 'UPDATE_ORDER_STATUS',
          detail: `Đơn #${order.id.slice(-8).toUpperCase()}: ${statusLabel[oldStatus] ?? oldStatus} → ${statusLabel[newStatus] ?? newStatus}`,
          collectionName: 'orders',
          docId: order.id,
          meta: { oldStatus, newStatus, warehouse, itemCount: orderItems.length },
        });
      }
    } catch { /* audit log failure is non-critical */ }

    onToast({
      type: inventoryWarning ? 'error' : 'success',
      msg: `Đơn #${order.id.slice(-8).toUpperCase()}: ${statusLabel[oldStatus]} → ${statusLabel[newStatus]}${inventoryWarning}`,
    });
    setBusy(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="flex-1 bg-black/30" onClick={onClose} />
      <aside className="w-full max-w-md bg-card border-l border-border flex flex-col">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <div>
            <div className="text-xs text-muted-foreground">{t('orders.detailTitle')}</div>
            <div className="font-semibold mono">#{order.id.slice(-8).toUpperCase()}</div>
          </div>
          <div className="flex items-center gap-2">
            {onEdit && (order.status === 'NEW' || order.status === 'PENDING_STOCK') && (
              <button onClick={() => onEdit(order)} className="text-primary hover:text-primary/80" title="Chỉnh sửa">
                <Edit className="h-4 w-4" />
              </button>
            )}
            {onDelete && (order.status === 'NEW' || order.status === 'PENDING_STOCK') && (
              <button onClick={() => onDelete(order.id)} className="text-danger hover:text-danger/80" title="Xóa">
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="h-5 w-5" /></button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <Info label={t('orders.customerLabel')} value={order.customer ?? '—'} />
            <Info label={t('orders.phoneLabel')} value={order.phone ?? '—'} />
            <Info label={t('orders.sourceLabel')} value={order.source ?? 'POS'} />
            <Info label={t('orders.warehouseLabel')} value={order.warehouse ?? '—'} />
            <Info label={t('orders.createdDateLabel')} value={formatDateTimeVN(order.date)} />
            <Info label={t('orders.statusLabel')} value={statusLabel[status] ?? status} />
          </div>
          {order.address && <Info label={t('orders.deliveryAddressLabel')} value={order.address} />}
          {order.notes && <Info label={t('orders.notesLabel')} value={order.notes} />}
          
          {/* Show insufficient items if status is PENDING_STOCK */}
          {status === 'PENDING_STOCK' && (order as any).insufficientItems && (
            <div className="bg-warning/10 border border-warning/30 rounded-lg p-3">
              <div className="flex items-center gap-2 mb-2">
                <AlertTriangle className="h-4 w-4 text-warning" />
                <span className="text-xs font-semibold text-warning uppercase">{t('orders.insufficientStock')}</span>
              </div>
              <div className="space-y-1">
                {((order as any).insufficientItems || []).map((item: any, i: number) => (
                  <div key={i} className="text-xs flex justify-between">
                    <span>{item.sku}</span>
                    <span className="text-warning">{t('orders.neededAvailable')} {item.requested} / {t('orders.available')} {item.available}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="border-t border-border pt-3">
            <div className="flex items-center justify-between mb-2">
              <div className="text-xs font-semibold text-muted-foreground uppercase">{t('orders.productCount')} ({order.items?.length ?? 0})</div>
            </div>
            {/* Item search */}
            {(order.items?.length ?? 0) > 3 && (
              <div className="relative mb-2">
                <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <input
                  value={itemSearch}
                  onChange={(e) => setItemSearch(e.target.value)}
                  placeholder={t('orders.searchItemsPlaceholder')}
                  className="w-full h-8 pl-7 pr-2 rounded-md border border-input bg-background text-xs focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none"
                />
              </div>
            )}
            {filteredItems.map((it, i) => (
              <div key={i} className="flex items-center justify-between py-1.5 border-b border-border last:border-0">
                <div>
                  <div className="font-medium">{it.name || it.sku}</div>
                  <div className="text-xs text-muted-foreground mono">{it.sku}</div>
                </div>
                <div className="text-right">
                  <div className="tabular">{it.qty} × {formatVND(it.price)}</div>
                  <div className="text-xs font-medium tabular">{formatVND(it.qty * it.price)}</div>
                </div>
              </div>
            ))}
            {itemSearch && filteredItems.length === 0 && (
              <div className="text-center py-3 text-muted-foreground text-xs">{t('orders.noItemsFound')} "{itemSearch}" {t('orders.inOrder')}</div>
            )}
            <div className="flex justify-between pt-2 font-semibold">
              <span>{t('orders.grandTotal')}</span>
              <span className="tabular text-primary">{formatVND(order.total ?? 0)}</span>
            </div>
          </div>

          <div className="border-t border-border pt-3">
            <div className="text-xs font-semibold text-muted-foreground uppercase mb-2">{t('orders.updateStatus')}</div>
            <div className="flex flex-wrap gap-2">
              {allStatuses.map((s) => (
                <button
                  key={s}
                  onClick={() => updateStatus(s)}
                  disabled={busy || status === s}
                  className={`h-8 px-3 rounded-md text-xs font-medium transition-colors ${status === s ? 'bg-primary text-primary-foreground' : 'border border-input bg-card hover:bg-muted disabled:opacity-50'}`}
                >
                  {busy ? <Loader2 className="h-3 w-3 animate-spin inline mr-1" /> : null}
                  {statusLabel[s]}
                </button>
              ))}
            </div>
          </div>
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

function Field({ label, value, onChange, type = 'text', placeholder }: { label: string; value: string; onChange: (v: string) => void; type?: string; placeholder?: string }) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-foreground/80 mb-1 block">{label}</span>
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none" />
    </label>
  );
}

/* ---- Edit drawer ---- */
function OrderEditDrawer({ order, orgId, userId, warehouses, onClose, onToast, t }: { 
  order: Order; 
  orgId: string | null; 
  userId?: string; 
  warehouses: { id: string; code: string; name: string; active: boolean }[]; 
  onClose: () => void; 
  onToast: (t: { type: 'success' | 'error'; msg: string }) => void; 
  t: (key: string) => string 
}) {
  const { lookup, search } = useProducts(orgId);
  const [form, setForm] = useState({ 
    customer: order.customer || '', 
    phone: order.phone || '', 
    address: order.address || '', 
    source: order.source || 'POS', 
    warehouse: order.warehouse || '', 
    notes: order.notes || '' 
  });
  const [items, setItems] = useState<OrderItem[]>(order.items && order.items.length > 0 ? order.items : [{ sku: '', name: '', qty: 1, price: 0 }]);
  const [busy, setBusy] = useState(false);

  const total = items.reduce((s, it) => s + it.qty * it.price, 0);

  const save = async () => {
    if (!orgId || !form.customer) {
      onToast({ type: 'error', msg: 'Vui lòng nhập tên khách hàng' });
      return;
    }

    if (!form.warehouse) {
      onToast({ type: 'error', msg: 'Vui lòng chọn kho' });
      return;
    }

    // Validate that order has at least one product with SKU
    const validItems = items.filter((it) => it.sku && it.sku.trim() !== '');
    if (validItems.length === 0) {
      onToast({ type: 'error', msg: 'Đơn hàng phải có ít nhất một sản phẩm' });
      return;
    }

    setBusy(true);
    try {
      await updateDoc(doc(db, 'organizations', orgId, 'orders', order.id), {
        ...form,
        items: validItems,
        total,
        updatedAt: serverTimestamp(),
      });

      if (userId) {
        writeAuditLog(orgId, userId, {
          action: 'UPDATE' as any,
          detail: `Cập nhật đơn hàng #${order.id.slice(-8).toUpperCase()} — KH: ${form.customer}, ${validItems.length} dòng, kho: ${form.warehouse}`,
          collectionName: 'orders',
          docId: order.id,
          meta: { customer: form.customer, source: form.source, total, warehouse: form.warehouse },
        });
      }

      onToast({ type: 'success', msg: 'Cập nhật đơn hàng thành công' });
      onClose();
    } catch (e) {
      console.error(e);
      onToast({ type: 'error', msg: 'Cập nhật đơn hàng thất bại' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="flex-1 bg-black/30" onClick={onClose} />
      <aside className="w-full max-w-lg bg-card border-l border-border flex flex-col">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <h2 className="font-semibold">Chỉnh sửa đơn hàng #{order.id.slice(-8).toUpperCase()}</h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="h-5 w-5" /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          <label className="block">
            <span className="text-xs font-medium text-foreground/80 mb-1 block">{t('orders.customerRequired')} <span className="text-danger">*</span></span>
            <CustomerAutocomplete
              value={form.customer}
              onChange={(v) => setForm({ ...form, customer: v || '' })}
              placeholder={t('orders.customerPlaceholder')}
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('orders.phone')} value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} />
            <label className="block">
              <span className="text-xs font-medium text-foreground/80 mb-1 block">{t('orders.source')}</span>
              <select value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm">
                {['POS', 'Shopee', 'Lazada', 'TikTok', 'Website', 'Khác'].map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
          </div>
          <label className="block">
            <span className="text-xs font-medium text-foreground/80 mb-1 block">{t('orders.warehouseRequired')} <span className="text-danger">*</span></span>
            {warehouses.length > 0 ? (
              <select value={form.warehouse} onChange={(e) => setForm({ ...form, warehouse: e.target.value })} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm">
                <option value="">{t('orders.selectWarehouse')}</option>
                {warehouses.filter((w) => w.active).map((w) => <option key={w.id} value={w.code}>{w.name} ({w.code})</option>)}
              </select>
            ) : (
              <input value={form.warehouse} onChange={(e) => setForm({ ...form, warehouse: e.target.value })} placeholder={t('orders.enterWarehouse')} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none" />
            )}
          </label>
          <Field label={t('orders.deliveryAddress')} value={form.address} onChange={(v) => setForm({ ...form, address: v })} />
          <Field label={t('orders.notes')} value={form.notes} onChange={(v) => setForm({ ...form, notes: v })} />

          <div className="pt-2 border-t border-border">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-muted-foreground uppercase">{t('orders.products')}</span>
              <button onClick={() => setItems([...items, { sku: '', name: '', qty: 1, price: 0 }])} className="text-xs text-primary font-medium inline-flex items-center gap-1"><Plus className="h-3 w-3" /> {t('orders.addProduct')}</button>
            </div>
            {items.map((it, i) => (
              <div key={i} className="grid grid-cols-12 gap-2 mb-2">
                <div className="col-span-3">
                  <SkuAutocomplete
                    value={it.sku}
                    onChange={(v) => { const n = [...items]; n[i] = { ...it, sku: v }; setItems(n); }}
                    onSelect={(p) => {
                      const n = [...items];
                      n[i] = { ...it, sku: p.sku, name: p.name || it.name, price: p.price ?? it.price };
                      setItems(n);
                    }}
                    search={search}
                    lookup={lookup}
                    placeholder={t('orders.skuPlaceholder')}
                  />
                </div>
                <input className="col-span-4 h-9 px-2 rounded-md border border-input bg-background text-xs" placeholder={t('orders.namePlaceholder')} value={it.name} onChange={(e) => { const n = [...items]; n[i] = { ...it, name: e.target.value }; setItems(n); }} />
                <input type="number" className="col-span-2 h-9 px-2 rounded-md border border-input bg-background text-xs text-right tabular" placeholder={t('orders.qtyPlaceholder')} value={it.qty} onChange={(e) => { const n = [...items]; n[i] = { ...it, qty: Number(e.target.value) }; setItems(n); }} />
                <input type="number" className="col-span-2 h-9 px-2 rounded-md border border-input bg-background text-xs text-right tabular" placeholder={t('orders.pricePlaceholder')} value={it.price} onChange={(e) => { const n = [...items]; n[i] = { ...it, price: Number(e.target.value) }; setItems(n); }} />
                <button onClick={() => setItems(items.filter((_, j) => j !== i))} className="col-span-1 h-9 text-danger hover:text-danger/80 flex items-center justify-center"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
            ))}
            {items.filter((it) => it.sku && it.sku.trim() !== '').length === 0 && (
              <div className="text-xs text-warning bg-warning/10 border border-warning/30 rounded-md p-2">
                Đơn hàng phải có ít nhất một sản phẩm với SKU
              </div>
            )}
            <div className="text-right text-sm font-semibold mt-1">{t('orders.totalLabel')} <span className="text-primary tabular">{formatVND(total)}</span></div>
          </div>
        </div>
        <div className="p-4 border-t border-border flex justify-end gap-2">
          <button onClick={onClose} className="h-10 px-3 rounded-md border border-input text-sm">{t('orders.cancelBtn')}</button>
          <button onClick={save} disabled={busy || !form.customer || !form.warehouse || items.filter((it) => it.sku && it.sku.trim() !== '').length === 0} className="h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50">
            {busy ? <><Loader2 className="h-4 w-4 animate-spin inline mr-1" /> Đang cập nhật...</> : 'Cập nhật'}
          </button>
        </div>
      </aside>
    </div>
  );
}
