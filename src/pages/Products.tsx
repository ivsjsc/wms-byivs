import { useEffect, useState, type ReactNode } from 'react';
import { Plus, Filter, FileSpreadsheet, Tag, Package, X, Save, Loader2, Upload, Camera, Download, ArrowUpCircle } from 'lucide-react';
import { VirtualTable, type VTColumn } from '../components/VirtualTable';
import { ImportDialog } from '../components/ImportDialog';
import OcrImportDialog, { type OcrRow } from '../components/OcrImportDialog';
import { useAuth } from '../contexts/AuthContext';
import { useLang } from '../contexts/LangContext';
import { collection, deleteDoc, doc, getDoc, onSnapshot, query, setDoc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { formatNumberVN } from '../lib/format';
import { normalizeHeaders, PRODUCT_ALIASES, downloadTemplate, type ParsedRow } from '../lib/csvImport';
import { writeAuditLog } from '../lib/auditLog';
import { computeProductStatus, statusLabel, STATUS_TONES, categoryRequiresExpiry } from '../lib/status';

interface Product {
  sku: string;
  name: string;
  barcode?: string;
  unit?: string;
  category?: string;
  qty?: number;
  totalIn?: number;
  totalOut?: number;
  opening?: number; // Computed opening balance: qty - (totalIn - totalOut)
  reconciled?: boolean; // True when opening = 0 (perfect ledger)
  cost?: number;
  price?: number;
  status?: string;
  minStock?: number;
  isExpiryRequired?: boolean;
  lot?: boolean;
  serial?: boolean;
  notes?: string;
}

const defaultProduct: Omit<Product, 'sku'> = {
  name: '', barcode: '', unit: 'Cái', category: '', qty: 0, cost: 0, price: 0, status: 'active', notes: '',
};

export default function HangHoa() {
  const { currentOrgId, user } = useAuth();
  const { t, lang } = useLang();
  const [rows, setRows] = useState<Product[]>([]);
  const [filter, setFilter] = useState('');
  const [selected, setSelected] = useState<Product | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [showOcr, setShowOcr] = useState(false);
  const [catFilter, setCatFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Listen to products, inventory, transactions, orders.
  // Each source has its OWN map to avoid race conditions when listeners
  // fire in different orders. merge() combines all sources atomically.
  useEffect(() => {
    if (!currentOrgId) return;
    let products: Product[] = [];
    let invMap: Record<string, number> = {};       // sku → total qty in inventory (current state)
    let txInMap: Record<string, number> = {};      // sku → IN qty from transactions
    let txOutMap: Record<string, number> = {};     // sku → OUT qty from transactions
    let orderOutMap: Record<string, number> = {};  // sku → OUT qty from shipped/done orders

    const merge = () => {
      const merged = products.map((p) => {
        const qty = invMap[p.sku] ?? p.qty ?? 0;
        const totalIn = txInMap[p.sku] ?? 0;
        const totalOut = (txOutMap[p.sku] ?? 0) + (orderOutMap[p.sku] ?? 0);
        // Opening balance = current qty - net flow (in - out)
        // If perfect ledger: opening = 0 (everything traceable via transactions)
        const opening = qty - (totalIn - totalOut);
        return {
          ...p,
          qty,
          totalIn,
          totalOut,
          opening,
          reconciled: opening === 0,
        };
      });
      merged.sort((a, b) => a.sku.localeCompare(b.sku));
      setRows(merged);
    };

    const unsub1 = onSnapshot(query(collection(db, 'organizations', currentOrgId, 'products')), (snap) => {
      products = [];
      snap.forEach((d) => products.push({ sku: d.id, ...(d.data() as any) }));
      merge();
    }, (err) => console.error('Products snapshot error:', err.code, err.message));

    const unsub2 = onSnapshot(query(collection(db, 'organizations', currentOrgId, 'inventory')), (snap) => {
      invMap = {};
      snap.forEach((d) => {
        const data = d.data();
        const sku = data.sku ?? d.id;
        invMap[sku] = (invMap[sku] ?? 0) + (data.qty ?? 0);
      });
      merge();
    }, (err) => console.error('Inventory snapshot error:', err.code, err.message));

    // Transactions (IN / OUT)
    const unsub3 = onSnapshot(query(collection(db, 'organizations', currentOrgId, 'transactions')), (snap) => {
      txInMap = {};
      txOutMap = {};
      snap.forEach((d) => {
        const data = d.data();
        const type = data.type as string;
        const items = data.items as Array<{ sku: string; qty: number }> | undefined;
        if (!items) return;
        for (const it of items) {
          if (!it.sku) continue;
          if (type === 'IN') {
            txInMap[it.sku] = (txInMap[it.sku] ?? 0) + (it.qty ?? 0);
          } else if (type === 'OUT') {
            txOutMap[it.sku] = (txOutMap[it.sku] ?? 0) + (it.qty ?? 0);
          }
        }
      });
      merge();
    }, (err) => console.error('Transactions snapshot error:', err.code, err.message));

    // Orders (SHIPPED/DONE counted as outbound)
    const unsub4 = onSnapshot(query(collection(db, 'organizations', currentOrgId, 'orders')), (snap) => {
      orderOutMap = {};
      snap.forEach((d) => {
        const data = d.data();
        const st = data.status as string;
        if (st !== 'SHIPPED' && st !== 'DONE') return;
        const items = data.items as Array<{ sku: string; qty: number }> | undefined;
        if (!items) return;
        for (const it of items) {
          if (!it.sku) continue;
          orderOutMap[it.sku] = (orderOutMap[it.sku] ?? 0) + (it.qty ?? 0);
        }
      });
      merge();
    }, (err) => console.error('Orders snapshot error:', err.code, err.message));

    return () => { unsub1(); unsub2(); unsub3(); unsub4(); };
  }, [currentOrgId]);

  const categories = ['all', ...new Set(rows.map((r) => r.category).filter(Boolean) as string[])];

  const filtered = rows.filter((r) => {
    const fOk = !filter || r.sku.toLowerCase().includes(filter.toLowerCase()) || r.name?.toLowerCase().includes(filter.toLowerCase()) || r.barcode?.toLowerCase().includes(filter.toLowerCase());
    const cOk = catFilter === 'all' || r.category === catFilter;
    const computedStatus = computeProductStatus(r);
    const sOk = statusFilter === 'all' || computedStatus === statusFilter;
    return fOk && cOk && sOk;
  });

  const cols: VTColumn<Product>[] = [
    { key: 'img', header: '', width: 56, render: () => <div className="h-10 w-10 rounded bg-muted flex items-center justify-center text-muted-foreground"><Package className="h-4 w-4" /></div> },
    { key: 'sku', header: t('product.sku'), width: 140, render: (r) => <span className="mono text-foreground">{r.sku}</span> },
    { key: 'name', header: t('product.name'), render: (r) => <span className="font-medium truncate">{r.name ?? '—'}</span> },
    { key: 'barcode', header: t('product.barcode'), width: 140, render: (r) => <span className="mono text-muted-foreground">{r.barcode ?? '—'}</span> },
    { key: 'unit', header: t('product.unit'), width: 70, render: (r) => r.unit ?? '—' },
    { key: 'category', header: t('product.category'), width: 100, render: (r) => r.category ? <span className="tag tag-muted">{r.category}</span> : <span className="text-muted-foreground">—</span> },
    { key: 'totalIn', header: t('product.totalIn'), width: 80, align: 'right', render: (r) => <span className="tabular text-success font-medium">{r.totalIn ? formatNumberVN(r.totalIn) : '—'}</span> },
    { key: 'totalOut', header: t('product.totalOut'), width: 80, align: 'right', render: (r) => <span className="tabular text-danger font-medium">{r.totalOut ? formatNumberVN(r.totalOut) : '—'}</span> },
    { key: 'qty', header: t('product.qty'), width: 80, align: 'right', render: (r) => <span className={`tabular font-bold ${(r.qty ?? 0) <= 0 ? 'text-danger' : ''}`}>{formatNumberVN(r.qty ?? 0)}</span> },
    { key: 'status', header: t('product.status'), width: 110, render: (r) => {
      const s = computeProductStatus(r);
      return <span className={`tag ${STATUS_TONES[s]}`}>{statusLabel(s, lang)}</span>;
    } },
  ];

  const exportCSV = () => {
    const BOM = '﻿';
    const headers = ['SKU', 'Tên', 'Barcode', 'Đơn vị', 'Nhóm', 'Nhập', 'Xuất', 'Tồn kho', 'Giá vốn', 'Giá bán', 'Trạng thái'];
    const csvRows = filtered.map((r) => [r.sku, r.name, r.barcode ?? '', r.unit ?? '', r.category ?? '', String(r.totalIn ?? 0), String(r.totalOut ?? 0), String(r.qty ?? 0), String(r.cost ?? 0), String(r.price ?? 0), r.status ?? 'active'].map((c) => `"${c.replace(/"/g, '""')}"`).join(','));
    const blob = new Blob([BOM + headers.join(',') + '\n' + csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `hang-hoa_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  return (
    <div className="page-container space-y-4">
      <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight">{t('product.title')}</h1>
          <p className="text-sm text-muted-foreground">
            {formatNumberVN(rows.length)} SKU
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => setShowOcr(true)} className="inline-flex items-center gap-2 h-9 px-3 rounded-md border border-primary/30 bg-primary/5 hover:bg-primary/10 text-primary text-sm font-medium">
            <Camera className="h-4 w-4" /> <span className="hidden sm:inline">{lang === 'vi' ? 'Chụp ảnh nhập' : 'Scan Image'}</span><span className="sm:hidden">OCR</span>
          </button>
          <button onClick={() => setShowImport(true)} className="inline-flex items-center gap-2 h-9 px-3 rounded-md border border-input bg-card hover:bg-muted text-sm">
            <Upload className="h-4 w-4" /> <span className="hidden sm:inline">{t('product.importCsv')}</span><span className="sm:hidden">CSV</span>
          </button>
          <button onClick={exportCSV} className="inline-flex items-center gap-2 h-9 px-3 rounded-md border border-input bg-card hover:bg-muted text-sm">
            <FileSpreadsheet className="h-4 w-4" /> <span className="hidden sm:inline">{t('product.exportCsv')}</span>
          </button>
          <button onClick={() => setShowCreate(true)} className="inline-flex items-center gap-2 h-9 px-3 rounded-md bg-primary text-primary-foreground hover:opacity-90 text-sm font-medium">
            <Plus className="h-4 w-4" /> {t('product.addSku')}
          </button>
        </div>
      </header>

      <div className="flex flex-col md:flex-row gap-2 md:items-center bg-card border border-border rounded-lg p-3">
        <div className="flex-1 min-w-0">
          <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={t('product.search')} className="w-full h-9 px-3 rounded-md border border-input bg-background text-sm focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none" />
        </div>
        <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="w-full md:w-auto h-9 px-2 rounded-md border border-input bg-background text-sm">
          {categories.map((c) => <option key={c} value={c}>{c === 'all' ? t('product.allGroups') : c}</option>)}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-full md:w-auto h-9 px-2 rounded-md border border-input bg-background text-sm">
          <option value="all">{lang === 'vi' ? 'Tất cả trạng thái' : 'All statuses'}</option>
          <option value="ACTIVE">{statusLabel('ACTIVE', lang)}</option>
          <option value="LOW_STOCK">{statusLabel('LOW_STOCK', lang)}</option>
          <option value="OUT_OF_STOCK">{statusLabel('OUT_OF_STOCK', lang)}</option>
          <option value="QUARANTINE">{statusLabel('QUARANTINE', lang)}</option>
          <option value="DISCONTINUED">{statusLabel('DISCONTINUED', lang)}</option>
        </select>
      </div>

      <VirtualTable rows={filtered} columns={cols} height="calc(100vh - 260px)" getRowKey={(r) => r.sku} onRowClick={(r) => setSelected(r)} emptyText={t('product.empty')} />

      {/* Create Drawer */}
      {showCreate && (
        <ProductDrawer orgId={currentOrgId} userId={user?.uid} rows={rows} onClose={() => setShowCreate(false)} />
      )}

      {/* Detail Drawer */}
      {selected && (
        <ProductDrawer orgId={currentOrgId} userId={user?.uid} product={selected} rows={rows} onClose={() => setSelected(null)} />
      )}

      {/* OCR Import Dialog */}
      <OcrImportDialog
        open={showOcr}
        onClose={() => setShowOcr(false)}
        onImport={async (ocrRows: OcrRow[]) => {
          if (!currentOrgId) throw new Error('Chưa chọn tổ chức.');
          let count = 0;
          for (const r of ocrRows) {
            if (!r.sku) continue;
            await setDoc(doc(db, 'organizations', currentOrgId, 'products', r.sku), {
              orgId: currentOrgId,
              name: r.name ?? '',
              barcode: r.barcode ?? '',
              unit: r.unit ?? 'Cái',
              category: r.category ?? '',
              cost: Number(r.cost) || 0,
              price: Number(r.price) || 0,
              qty: Number(r.qty) || 0,
              status: 'active',
              updatedAt: serverTimestamp(),
            }, { merge: true });
            count++;
          }
          if (count > 0 && user) {
            writeAuditLog(currentOrgId, user.uid, {
              action: 'IMPORT_PRODUCTS',
              detail: `Import ${count} sản phẩm từ OCR (ảnh chụp)`,
              collectionName: 'products',
              meta: { count, source: 'ocr' },
            });
          }
          return count;
        }}
      />

      {/* Import Dialog */}
      {showImport && (
        <ImportDialog
          title="Import hàng hoá từ CSV"
          description="File CSV cần có ít nhất cột SKU và Tên hàng. Các cột khác sẽ tự nhận diện."
          expectedColumns={['SKU', 'Tên hàng', 'Barcode', 'Đơn vị', 'Nhóm', 'Giá vốn', 'Giá bán']}
          onDownloadTemplate={() => downloadTemplate('mau-hang-hoa.csv', ['SKU', 'Tên hàng', 'Barcode', 'Đơn vị', 'Nhóm', 'Giá vốn', 'Giá bán'], [['SP-001', 'Sản phẩm mẫu', '8901234567890', 'Cái', 'Điện tử', '100000', '150000']])}
          onImport={async (rows) => {
            if (!currentOrgId) throw new Error('Chưa chọn tổ chức.');
            let count = 0;
            for (const row of rows) {
              const mapped = normalizeHeaders(row, PRODUCT_ALIASES);
              if (!mapped.sku) continue;
              await setDoc(doc(db, 'organizations', currentOrgId, 'products', mapped.sku), {
                orgId: currentOrgId,
                name: mapped.name ?? '',
                barcode: mapped.barcode ?? '',
                unit: mapped.unit ?? 'Cái',
                category: mapped.category ?? '',
                cost: Number(mapped.cost) || 0,
                price: Number(mapped.price) || 0,
                qty: Number(mapped.qty) || 0,
                status: 'active',
                updatedAt: serverTimestamp(),
              }, { merge: true });
              count++;
            }
            if (count > 0 && user) {
              writeAuditLog(currentOrgId, user.uid, {
                action: 'IMPORT_PRODUCTS',
                detail: `Import ${count} sản phẩm từ CSV`,
                collectionName: 'products',
                meta: { count },
              });
            }
            return count;
          }}
          onClose={() => setShowImport(false)}
        />
      )}
    </div>
  );
}

function ProductDrawer({ orgId, userId, product, rows, onClose }: { orgId: string | null; userId?: string; product?: Product; rows: Product[]; onClose: () => void }) {
  const isEdit = !!product;
  const [form, setForm] = useState({
    sku: product?.sku ?? '',
    name: product?.name ?? '',
    barcode: product?.barcode ?? '',
    unit: product?.unit ?? 'Cái',
    category: product?.category ?? '',
    cost: product?.cost ?? 0,
    price: product?.price ?? 0,
    minStock: product?.minStock ?? 10,
    isExpiryRequired: product?.isExpiryRequired ?? categoryRequiresExpiry(product?.category),
    notes: product?.notes ?? '',
    status: product?.status ?? 'ACTIVE',
    lot: product?.lot ?? false,
    serial: product?.serial ?? false,
  });
  const [busy, setBusy] = useState(false);
  const [searchingSku, setSearchingSku] = useState(false);

  const up = (key: string, val: any) => setForm((p) => ({ ...p, [key]: val }));

  // Auto-fill product data when SKU is entered
  const handleSkuChange = async (sku: string) => {
    up('sku', sku);
    
    // Only search if not in edit mode and SKU has value
    if (!isEdit && sku.trim() && orgId) {
      setSearchingSku(true);
      try {
        const productRef = doc(db, 'organizations', orgId, 'products', sku.trim());
        const productSnap = await getDoc(productRef);
        
        if (productSnap.exists()) {
          const existingProduct = productSnap.data() as Product;
          // Auto-fill all fields with existing data
          setForm(prev => ({
            ...prev,
            name: existingProduct.name || '',
            barcode: existingProduct.barcode || '',
            unit: existingProduct.unit || 'Cái',
            category: existingProduct.category || '',
            cost: existingProduct.cost || 0,
            price: existingProduct.price || 0,
            minStock: existingProduct.minStock || 10,
            isExpiryRequired: existingProduct.isExpiryRequired ?? categoryRequiresExpiry(existingProduct.category),
            notes: existingProduct.notes || '',
            status: existingProduct.status || 'ACTIVE',
            lot: existingProduct.lot || false,
            serial: existingProduct.serial || false,
          }));
          
          // Show notification that product was found and auto-filled
          console.log(`✅ Đã tìm thấy sản phẩm "${sku}" và tự động điền thông tin`);
        }
      } catch (error) {
        console.log('SKU not found or error:', error);
        // SKU doesn't exist, keep form as is for new product
      } finally {
        setSearchingSku(false);
      }
    } else {
      setSearchingSku(false);
    }
  };

  const save = async () => {
    if (!orgId || !form.sku || !form.name) return;
    setBusy(true);
    try {
      const data = {
        orgId,
        sku: form.sku, // Required by Firestore rules validation
        name: form.name,
        barcode: form.barcode,
        unit: form.unit,
        category: form.category,
        cost: form.cost,
        price: form.price,
        minStock: form.minStock,
        isExpiryRequired: form.isExpiryRequired,
        notes: form.notes,
        status: form.status,
        lot: form.lot,
        serial: form.serial,
        updatedAt: serverTimestamp(),
      };
      if (isEdit) {
        await updateDoc(doc(db, 'organizations', orgId, 'products', form.sku), data);
      } else {
        await setDoc(doc(db, 'organizations', orgId, 'products', form.sku), {
          ...data,
          qty: 0,
          createdAt: serverTimestamp(),
        });
      }
      if (orgId && userId) {
        writeAuditLog(orgId, userId, {
          action: isEdit ? 'UPDATE_PRODUCT' : 'CREATE_PRODUCT',
          detail: isEdit
            ? `Cập nhật sản phẩm ${form.sku}: ${form.name}`
            : `Tạo sản phẩm mới ${form.sku}: ${form.name}`,
          collectionName: 'products',
          docId: form.sku,
        });
      }
      onClose();
    } catch (e: any) {
      console.error('Product save error:', e);
      // Show more specific error message
      const errorMsg = e?.message || e?.code || 'Unknown error';
      alert(`Lưu thất bại: ${errorMsg}`);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!orgId || !product) return;
    if (!confirm(`Xoá SKU "${product.sku}"?`)) return;
    try {
      await deleteDoc(doc(db, 'organizations', orgId, 'products', product.sku));
      if (userId) {
        writeAuditLog(orgId, userId, {
          action: 'DELETE_PRODUCT',
          detail: `Xoá sản phẩm ${product.sku}: ${product.name}`,
          collectionName: 'products',
          docId: product.sku,
        });
      }
      onClose();
    } catch (e) {
      console.error(e);
      alert('Xoá thất bại.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="flex-1 bg-black/30" onClick={onClose} />
      <aside className="w-full max-w-md bg-card border-l border-border flex flex-col">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <h2 className="font-semibold">{isEdit ? `SKU: ${product.sku}` : 'Thêm SKU mới'}</h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="h-5 w-5" /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          <div className="relative">
            <Field label="Mã SKU *" value={form.sku} onChange={(v) => handleSkuChange(v)} disabled={isEdit} placeholder="vd: SP-001" />
            {searchingSku && (
              <div className="absolute right-2 top-8">
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              </div>
            )}
            {!isEdit && form.sku && !searchingSku && (
              <div className="absolute right-2 top-8 text-xs text-muted-foreground">
                {rows.find(r => r.sku === form.sku) ? '✓ Đã có' : '✨ Mới'}
              </div>
            )}
          </div>
          <Field label="Tên hàng *" value={form.name} onChange={(v) => up('name', v)} placeholder="Tên sản phẩm" />
          <Field label="Barcode" value={form.barcode} onChange={(v) => up('barcode', v)} placeholder="EAN-13, Code128…" />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Đơn vị tính" value={form.unit} onChange={(v) => up('unit', v)} placeholder="Cái, Hộp, Kg…" />
            <Field label="Nhóm hàng" value={form.category} onChange={(v) => up('category', v)} placeholder="Điện tử, Thực phẩm…" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Giá vốn (₫)" value={String(form.cost)} onChange={(v) => up('cost', Number(v) || 0)} type="number" />
            <Field label="Giá bán (₫)" value={String(form.price)} onChange={(v) => up('price', Number(v) || 0)} type="number" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-medium text-foreground/80 mb-1 block">Tồn tối thiểu (Min Stock)</span>
              <input type="number" min={0} value={form.minStock} onChange={(e) => up('minStock', Number(e.target.value) || 0)} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm tabular focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none" />
              <span className="text-[10px] text-muted-foreground mt-1 block">Cảnh báo khi tồn ≤ ngưỡng này</span>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-foreground/80 mb-1 block">Trạng thái</span>
              <select value={form.status} onChange={(e) => up('status', e.target.value)} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm">
                <option value="ACTIVE">Đang bán (ACTIVE)</option>
                <option value="DISCONTINUED">Ngừng bán (DISCONTINUED)</option>
                <option value="QUARANTINE">Cách ly (QUARANTINE)</option>
              </select>
              <span className="text-[10px] text-muted-foreground mt-1 block">LOW_STOCK / OUT_OF_STOCK tự động theo tồn</span>
            </label>
          </div>
          <Field label="Ghi chú" value={form.notes} onChange={(v) => up('notes', v)} placeholder="Mô tả thêm…" />

          <div className="bg-muted/40 rounded-md p-3 space-y-2">
            <div className="text-xs font-semibold text-muted-foreground uppercase">Quản lý nâng cao</div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <label className="inline-flex items-center gap-2 text-sm">
                <input type="checkbox" checked={form.lot} onChange={(e) => up('lot', e.target.checked)} className="rounded border-input" />
                Quản lý Lot
              </label>
              <label className="inline-flex items-center gap-2 text-sm">
                <input type="checkbox" checked={form.serial} onChange={(e) => up('serial', e.target.checked)} className="rounded border-input" />
                Quản lý Serial
              </label>
              <label className="inline-flex items-center gap-2 text-sm">
                <input type="checkbox" checked={form.isExpiryRequired} onChange={(e) => up('isExpiryRequired', e.target.checked)} className="rounded border-input" />
                <span>Bắt buộc HSD</span>
              </label>
            </div>
            <div className="text-[10px] text-muted-foreground">Bật "Bắt buộc HSD" cho thực phẩm, dược phẩm, hóa chất — sẽ yêu cầu nhập Hạn sử dụng khi nhập kho.</div>
          </div>

          {isEdit && product && (
            <div className="bg-muted/40 rounded-lg p-3 text-sm space-y-2">
              <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Sổ kho (Stock Ledger)</div>
              <Row label="Tồn ban đầu" value={<span className="tabular font-medium text-muted-foreground">{formatNumberVN(product.opening ?? 0)}</span>} />
              <Row label="(+) Tổng nhập" value={<span className="tabular font-bold text-success">{formatNumberVN(product.totalIn ?? 0)}</span>} />
              <Row label="(−) Tổng xuất" value={<span className="tabular font-bold text-danger">{formatNumberVN(product.totalOut ?? 0)}</span>} />
              <div className="border-t border-border pt-1.5 mt-1.5">
                <Row label={<span className="font-semibold">= Tồn kho hiện tại</span>} value={<span className="tabular font-bold text-primary text-base">{formatNumberVN(product.qty ?? 0)}</span>} />
              </div>
              {!product.reconciled && (product.opening ?? 0) !== 0 && (
                <div className="text-[10px] text-warning bg-warning/10 border border-warning/30 rounded p-1.5 mt-2">
                  ⚠ Có {formatNumberVN(Math.abs(product.opening ?? 0))} đơn vị {(product.opening ?? 0) > 0 ? 'chưa có chứng từ nhập' : 'chưa có chứng từ xuất'} — gốc từ dữ liệu seed/legacy.
                </div>
              )}
              {product.reconciled && (
                <div className="text-[10px] text-success bg-success/10 border border-success/30 rounded p-1.5 mt-2">
                  ✓ Sổ kho khớp tuyệt đối — mọi thay đổi đều có chứng từ.
                </div>
              )}
              <div className="pt-1 border-t border-border mt-1">
                <Row label="Barcode" value={<span className="mono text-xs">{product.barcode || '—'}</span>} />
              </div>
            </div>
          )}
        </div>

        <div className="p-4 border-t border-border flex items-center gap-2">
          {isEdit && (
            <button onClick={remove} className="h-10 px-3 rounded-md border border-danger/40 text-danger text-sm hover:bg-danger/10">
              Xoá
            </button>
          )}
          <div className="flex-1" />
          <button data-lang-key="action_cancel" onClick={onClose} className="h-10 px-3 rounded-md border border-input text-sm">Huỷ</button>
          <button onClick={save} disabled={busy || !form.sku || !form.name} className="h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50">
            {busy ? <><Loader2 className="h-4 w-4 animate-spin inline mr-1" /> Đang lưu…</> : <><Save className="h-4 w-4 inline mr-1" /> {isEdit ? 'Cập nhật' : 'Tạo'}</>}
          </button>
        </div>
      </aside>
    </div>
  );
}

function Field({ label, value, onChange, type = 'text', placeholder, disabled }: { label: string; value: string; onChange: (v: string) => void; type?: string; placeholder?: string; disabled?: boolean }) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-foreground/80 mb-1 block">{label}</span>
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} disabled={disabled} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none disabled:opacity-50 disabled:cursor-not-allowed" />
    </label>
  );
}

function Row({ label, value }: { label: ReactNode; value: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium text-right">{value}</span>
    </div>
  );
}
