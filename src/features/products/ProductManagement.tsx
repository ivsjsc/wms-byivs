import React, { useEffect, useState, type ReactNode } from 'react';
import { Plus, Filter, FileSpreadsheet, Tag, Package, X, Save, Loader2, Upload, Camera, Download, ArrowUpCircle, DollarSign, Eye, EyeOff } from 'lucide-react';
import { VirtualTable, type VTColumn } from '../../components/VirtualTable';
import { ImportDialog } from '../../components/ImportDialog';
import OcrImportDialog, { type OcrRow } from '../../components/OcrImportDialog';
import { useAuth } from '../../contexts/AuthContext';
import { useLang } from '../../contexts/LangContext';
import { UserRole, canManageStock, mapFirebaseError } from '../../lib/permissions';
import { collection, deleteDoc, doc, getDoc, onSnapshot, query, setDoc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { formatNumberVN, formatVND } from '../../lib/format';
import { normalizeHeaders, PRODUCT_ALIASES, downloadTemplate, type ParsedRow } from '../../lib/csvImport';
import { writeAuditLog } from '../../lib/auditLog';
import { computeProductStatus, statusLabel, STATUS_TONES, categoryRequiresExpiry } from '../../lib/status';

interface Product {
  sku: string;
  name: string;
  barcode?: string;
  unit?: string;
  category?: string;
  qty?: number;
  totalIn?: number;
  totalOut?: number;
  opening?: number;
  reconciled?: boolean;
  cost?: number;
  price?: number;
  status?: string;
  minStock?: number;
  isExpiryRequired?: boolean;
  lot?: boolean;
  serial?: boolean;
  notes?: string;
}

interface ProductManagementProps {
  userRole: UserRole | null;
}

const defaultProduct: Omit<Product, 'sku'> = {
  name: '', 
  barcode: '', 
  unit: 'Cái', 
  category: '', 
  qty: 0, 
  cost: 0, 
  price: 0, 
  status: 'active', 
  notes: '',
};

export default function ProductManagement({ userRole }: ProductManagementProps) {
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
  const [activeTab, setActiveTab] = useState<'general' | 'pricing'>('general');
  const [loading, setLoading] = useState(false);
  const [showCostColumn, setShowCostColumn] = useState(false);

  // Check if user can see pricing information
  const canSeePricing = canManageStock(userRole);

  // Listen to products, inventory, transactions, orders
  useEffect(() => {
    if (!currentOrgId) return;
    let products: Product[] = [];
    let invMap: Record<string, number> = {};
    let txInMap: Record<string, number> = {};
    let txOutMap: Record<string, number> = {};
    let orderOutMap: Record<string, number> = {};

    const merge = () => {
      const merged = products.map((p) => {
        const qty = invMap[p.sku] ?? p.qty ?? 0;
        const totalIn = txInMap[p.sku] ?? 0;
        const totalOut = (txOutMap[p.sku] ?? 0) + (orderOutMap[p.sku] ?? 0);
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

  const createProduct = async (product: Omit<Product, 'sku'>) => {
    if (!currentOrgId || !canManageStock(userRole)) return;
    
    setLoading(true);
    try {
      const sku = product.name.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
      const ref = doc(collection(db, 'organizations', currentOrgId, 'products'), sku);
      
      await setDoc(ref, {
        ...product,
        orgId: currentOrgId,
        createdBy: user?.uid,
        createdByName: user?.displayName ?? user?.email ?? '',
        createdAt: serverTimestamp(),
      });

      writeAuditLog(currentOrgId, user!.uid, {
        action: 'CREATE_PRODUCT',
        detail: `Tạo sản phẩm ${sku} - ${product.name}`,
        collectionName: 'products',
        docId: sku,
      });

      setShowCreate(false);
      setSelected(null);
    } catch (error) {
      console.error('Create product error:', error);
      alert(mapFirebaseError(error as any));
    } finally {
      setLoading(false);
    }
  };

  const updateProduct = async (sku: string, updates: Partial<Product>) => {
    if (!currentOrgId || !canManageStock(userRole)) return;
    
    setLoading(true);
    try {
      await updateDoc(doc(db, 'organizations', currentOrgId, 'products', sku), {
        ...updates,
        updatedAt: serverTimestamp(),
        updatedBy: user?.uid,
      });

      writeAuditLog(currentOrgId, user!.uid, {
        action: 'UPDATE_PRODUCT',
        detail: `Cập nhật sản phẩm ${sku}`,
        collectionName: 'products',
        docId: sku,
      });

      setSelected(null);
    } catch (error) {
      console.error('Update product error:', error);
      alert(mapFirebaseError(error as any));
    } finally {
      setLoading(false);
    }
  };

  const deleteProduct = async (sku: string) => {
    if (!currentOrgId || !canManageStock(userRole)) return;
    
    if (!confirm(`Xóa sản phẩm ${sku}?`)) return;
    
    setLoading(true);
    try {
      await deleteDoc(doc(db, 'organizations', currentOrgId, 'products', sku));

      writeAuditLog(currentOrgId, user!.uid, {
        action: 'DELETE_PRODUCT',
        detail: `Xóa sản phẩm ${sku}`,
        collectionName: 'products',
        docId: sku,
      });

      setSelected(null);
    } catch (error) {
      console.error('Delete product error:', error);
      alert(mapFirebaseError(error as any));
    } finally {
      setLoading(false);
    }
  };

  const exportCSV = () => {
    const BOM = '﻿';
    const headers = ['SKU', 'Tên', 'Barcode', 'Đơn vị', 'Nhóm', 'Nhập', 'Xuất', 'Tồn kho'];
    
    if (canSeePricing) {
      headers.push('Giá vốn', 'Giá bán');
    }
    
    headers.push('Trạng thái');

    const csvRows = filtered.map((r) => {
      const row = [
        r.sku, 
        r.name, 
        r.barcode ?? '', 
        r.unit ?? '', 
        r.category ?? '', 
        String(r.totalIn ?? 0), 
        String(r.totalOut ?? 0), 
        String(r.qty ?? 0)
      ];
      
      if (canSeePricing) {
        row.push(String(r.cost ?? 0), String(r.price ?? 0));
      }
      
      row.push(r.status ?? 'active');
      
      return row.map((c) => `"${c.replace(/"/g, '""')}"`).join(',');
    });
    
    const blob = new Blob([BOM + headers.join(',') + '\n' + csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `hang-hoa_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  // Define columns based on active tab and permissions
  const getColumns = (): VTColumn<Product>[] => {
    const baseCols: VTColumn<Product>[] = [
      { key: 'img', header: '', width: 56, render: () => <div className="h-10 w-10 rounded bg-muted flex items-center justify-center text-muted-foreground"><Package className="h-4 w-4" /></div> },
      { key: 'sku', header: 'Mã SKU', width: 140, render: (r) => <span className="mono text-foreground">{r.sku}</span> },
      { key: 'name', header: 'Tên hàng', render: (r) => <span className="font-medium truncate">{r.name ?? '—'}</span> },
      { key: 'barcode', header: 'Barcode', width: 140, render: (r) => <span className="mono text-muted-foreground">{r.barcode ?? '—'}</span> },
      { key: 'unit', header: 'ĐVT', width: 70, render: (r) => r.unit ?? '—' },
      { key: 'category', header: 'Nhóm', width: 100, render: (r) => r.category ? <span className="tag tag-muted">{r.category}</span> : <span className="text-muted-foreground">—</span> },
    ];

    if (activeTab === 'general') {
      baseCols.push(
        { key: 'totalIn', header: 'Nhập', width: 80, align: 'right', render: (r) => <span className="tabular text-success font-medium">{r.totalIn ? formatNumberVN(r.totalIn) : '—'}</span> },
        { key: 'totalOut', header: 'Xuất', width: 80, align: 'right', render: (r) => <span className="tabular text-danger font-medium">{r.totalOut ? formatNumberVN(r.totalOut) : '—'}</span> },
        { key: 'qty', header: 'Tồn', width: 80, align: 'right', render: (r) => <span className={`tabular font-bold ${(r.qty ?? 0) <= 0 ? 'text-danger' : ''}`}>{formatNumberVN(r.qty ?? 0)}</span> }
      );
    }

    if (activeTab === 'pricing' && canSeePricing) {
      baseCols.push(
        { key: 'cost', header: 'Giá vốn', width: 100, align: 'right', render: (r) => <span className="tabular">{r.cost ? formatVND(r.cost) : '—'}</span> },
        { key: 'price', header: 'Giá bán', width: 100, align: 'right', render: (r) => <span className="tabular">{r.price ? formatVND(r.price) : '—'}</span> }
      );
    }

    baseCols.push(
      { key: 'status', header: 'TT', width: 110, render: (r) => {
        const s = computeProductStatus(r);
        return <span className={`tag ${STATUS_TONES[s]}`}>{statusLabel(s, lang)}</span>;
      } }
    );

    return baseCols;
  };

  return (
    <div className="page-container space-y-4">
      <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t('product.title')}</h1>
          <p className="text-sm text-muted-foreground">
            {formatNumberVN(rows.length)} SKU
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canManageStock(userRole) && (
            <>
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
            </>
          )}
        </div>
      </header>

      {/* Tabs */}
      <div className="bg-card border border-border rounded-lg">
        <div className="border-b border-border">
          <nav className="flex">
            <button
              onClick={() => setActiveTab('general')}
              className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                activeTab === 'general'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              <Package className="h-4 w-4 inline mr-2" />
              Thông tin chung
            </button>
            {canSeePricing && (
              <button
                onClick={() => setActiveTab('pricing')}
                className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === 'pricing'
                    ? 'border-primary text-primary'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                }`}
              >
                <DollarSign className="h-4 w-4 inline mr-2" />
                Giá vốn & Bán
              </button>
            )}
          </nav>
        </div>

        {/* Filters */}
        <div className="p-4 border-b border-border">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="Tìm SKU, tên, barcode..."
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                className="h-9 px-3 rounded-md border border-input bg-background text-sm w-64"
              />
            </div>
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="h-9 px-3 rounded-md border border-input bg-background text-sm"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === 'all' ? 'Tất cả nhóm' : cat}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 px-3 rounded-md border border-input bg-background text-sm"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="active">Hoạt động</option>
              <option value="low_stock">Sắp hết</option>
              <option value="out_of_stock">Hết hàng</option>
              <option value="inactive">Ngừng hoạt động</option>
            </select>
            {canSeePricing && (
              <button
                onClick={() => setShowCostColumn(!showCostColumn)}
                className="inline-flex items-center gap-2 h-9 px-3 rounded-md border border-input bg-card hover:bg-muted text-sm"
              >
                {showCostColumn ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                {showCostColumn ? 'Ẩn' : 'Hiện'} giá vốn
              </button>
            )}
          </div>
        </div>

        {/* Table */}
        <div className="p-4">
          <VirtualTable
            rows={filtered}
            columns={getColumns()}
            onRowClick={(row) => canManageStock(userRole) && setSelected(row)}
            height={500}
          />
        </div>
      </div>

      {/* Create/Edit Dialog */}
      {showCreate && (
        <ProductDialog
          product={selected || defaultProduct}
          onSave={selected ? (p) => updateProduct(selected.sku, p) : createProduct}
          onCancel={() => {
            setShowCreate(false);
            setSelected(null);
          }}
          loading={loading}
          canEditPricing={canSeePricing}
          activeTab={activeTab}
        />
      )}

      {/* Import Dialog */}
      <ImportDialog
        title="Nhập sản phẩm từ CSV"
        description="Tải lên file CSV có các cột: SKU, Tên, Barcode, Đơn vị, Nhóm, Giá vốn, Giá bán"
        expectedColumns={['SKU', 'Tên', 'Barcode', 'Đơn vị', 'Nhóm', 'Giá vốn', 'Giá bán']}
        onClose={() => setShowImport(false)}
        onImport={async (parsedRows: ParsedRow[]) => {
          if (!canManageStock(userRole)) return 0;
          
          const products = parsedRows.map((row) => ({
            ...defaultProduct,
            ...row,
          }));
          
          for (const product of products) {
            await createProduct(product);
          }
          
          return products.length;
        }}
        onDownloadTemplate={() => downloadTemplate('products-template.csv', ['SKU', 'Tên', 'Barcode', 'Đơn vị', 'Nhóm', 'Giá vốn', 'Giá bán'])}
      />

      {/* OCR Dialog */}
      <OcrImportDialog
        open={showOcr}
        onClose={() => setShowOcr(false)}
        onImport={async (ocrRows: OcrRow[]) => {
          if (!canManageStock(userRole)) return 0;
          
          const products = ocrRows
            .filter((r) => r.sku)
            .map((r) => ({
              ...defaultProduct,
              sku: r.sku,
              name: r.name,
              barcode: r.barcode,
            }));
          
          for (const product of products) {
            await createProduct(product);
          }
          
          return products.length;
        }}
      />
    </div>
  );
}

function ProductDialog({ 
  product, 
  onSave, 
  onCancel, 
  loading, 
  canEditPricing,
  activeTab 
}: {
  product: Product | Omit<Product, 'sku'>;
  onSave: (product: Omit<Product, 'sku'>) => Promise<void>;
  onCancel: () => void;
  loading: boolean;
  canEditPricing: boolean;
  activeTab: 'general' | 'pricing';
}) {
  const [formData, setFormData] = useState(product);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave(formData);
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
      <div className="bg-card border border-border rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          <h2 className="text-lg font-semibold mb-4">
          {'sku' in product ? 'Chỉnh sửa sản phẩm' : 'Thêm sản phẩm mới'}
        </h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* General Tab */}
            {activeTab === 'general' && (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">Tên sản phẩm *</label>
                    <input
                      type="text"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Barcode</label>
                    <input
                      type="text"
                      value={formData.barcode || ''}
                      onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
                      className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Đơn vị</label>
                    <select
                      value={formData.unit || 'Cái'}
                      onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                      className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
                    >
                      <option value="Cái">Cái</option>
                      <option value="Hộp">Hộp</option>
                      <option value="Thùng">Thùng</option>
                      <option value="Kg">Kg</option>
                      <option value="Lít">Lít</option>
                      <option value="Mét">Mét</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Nhóm hàng</label>
                    <input
                      type="text"
                      value={formData.category || ''}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                      className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Tồn kho tối thiểu</label>
                    <input
                      type="number"
                      min="0"
                      value={formData.minStock || 0}
                      onChange={(e) => setFormData({ ...formData, minStock: Number(e.target.value) })}
                      className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Trạng thái</label>
                    <select
                      value={formData.status || 'active'}
                      onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                      className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
                    >
                      <option value="active">Hoạt động</option>
                      <option value="inactive">Ngừng hoạt động</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Ghi chú</label>
                  <textarea
                    value={formData.notes || ''}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    rows={3}
                    className="w-full px-3 py-2 rounded-md border border-input bg-background text-sm"
                  />
                </div>
              </>
            )}

            {/* Pricing Tab */}
            {activeTab === 'pricing' && canEditPricing && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Giá vốn</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={formData.cost || 0}
                    onChange={(e) => setFormData({ ...formData, cost: Number(e.target.value) })}
                    className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Giá bán</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={formData.price || 0}
                    onChange={(e) => setFormData({ ...formData, price: Number(e.target.value) })}
                    className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
                  />
                </div>
              </div>
            )}

            <div className="flex justify-end gap-3 pt-4">
              <button
                type="button"
                onClick={onCancel}
                className="h-10 px-4 rounded-md border border-input bg-card text-sm"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={loading}
                className="h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50"
              >
                {loading ? 'Đang lưu...' : 'Lưu'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
