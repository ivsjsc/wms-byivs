import { useRef, useState, type ChangeEvent, useEffect } from 'react';
import { addDoc, collection, doc, getDoc, updateDoc, serverTimestamp, setDoc, query, where, getDocs } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../contexts/AuthContext';
import { useLang } from '../../contexts/LangContext';
import { UserRole, canManageTransfers, mapFirebaseError } from '../../lib/permissions';
import { Plus, Trash2, ScanLine, Printer, Check, Upload, FileSpreadsheet, Camera, Lock, Unlock, Edit3, Save } from 'lucide-react';
import { formatVND, formatNumberVN } from '../../lib/format';
import { ReceiptA5 } from '../../components/ReceiptA5';
import { useWarehouses } from '../../lib/useWarehouses';
import { readFileAsCSV, normalizeHeaders, ITEM_ALIASES, downloadTemplate } from '../../lib/csvImport';
import { writeAuditLog } from '../../lib/auditLog';
import OcrImportDialog, { type OcrRow } from '../../components/OcrImportDialog';
import { ProductSearchInput } from '../../components/ProductSearchInput';
import type { ProductSuggestion } from '../../lib/useProductSearch';

interface Item { 
  sku: string; 
  name: string; 
  qty: number; 
  cost: number; 
  lot?: string; 
  expiry?: string; 
  barcode?: string;
}

interface TransactionInfo {
  supplier?: string;
  customer?: string;
  warehouse: string;
  invoice: string;
  note: string;
  type: 'IN' | 'OUT';
  status?: 'PENDING' | 'LOCKED';
}

interface TransactionFormProps {
  userRole: UserRole | null;
  existingTransaction?: any;
  isEdit?: boolean;
}

const steps = ['Thông tin', 'Thêm hàng', 'Xác nhận'] as const;

export default function TransactionForm({ userRole, existingTransaction, isEdit = false }: TransactionFormProps) {
  const { currentOrgId, user } = useAuth();
  const { t } = useLang();
  const warehouses = useWarehouses(currentOrgId);
  const fileRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [info, setInfo] = useState<TransactionInfo>({
    supplier: '',
    customer: '',
    warehouse: '',
    invoice: '',
    note: '',
    type: 'IN',
    status: 'PENDING'
  });
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [showOcr, setShowOcr] = useState(false);
  const [barcodeInput, setBarcodeInput] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [editMode, setEditMode] = useState(isEdit);

  // Initialize with existing transaction data
  useEffect(() => {
    if (existingTransaction && isEdit) {
      setInfo({
        supplier: existingTransaction.supplier || '',
        customer: existingTransaction.customer || '',
        warehouse: existingTransaction.warehouse || '',
        invoice: existingTransaction.invoice || '',
        note: existingTransaction.note || '',
        type: existingTransaction.type || 'IN',
        status: existingTransaction.status || 'PENDING'
      });
      setItems(existingTransaction.items || []);
    }
  }, [existingTransaction, isEdit]);

  // Check if user can edit this transaction
  const canEdit = canManageTransfers(userRole) && 
    (!isEdit || existingTransaction?.status !== 'LOCKED') && 
    editMode;

  const importCSV = async (e: ChangeEvent<HTMLInputElement>) => {
    if (!canEdit) return;
    
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const rows = await readFileAsCSV(file);
      const imported: Item[] = rows.map((row) => {
        const m = normalizeHeaders(row, ITEM_ALIASES);
        return { 
          sku: m.sku ?? '', 
          name: m.name ?? '', 
          qty: Number(m.qty) || 1, 
          cost: Number(m.cost) || 0, 
          lot: m.lot,
          barcode: m.barcode
        };
      }).filter((it) => it.sku);
      setItems((prev) => [...prev, ...imported]);
    } catch { 
      alert('Không đọc được file CSV.'); 
    }
    e.target.value = '';
  };

  const handleBarcodeScan = async (barcode: string) => {
    if (!canEdit || !currentOrgId) return;
    
    setIsScanning(true);
    try {
      // Look up product by barcode
      const productsQuery = query(
        collection(db, 'organizations', currentOrgId, 'products'),
        where('barcode', '==', barcode)
      );
      const productSnap = await getDocs(productsQuery);
      
      if (productSnap.empty) {
        alert('Không tìm thấy sản phẩm với barcode này');
        return;
      }
      
      const product = productSnap.docs[0].data();
      const newItem: Item = {
        sku: product.sku || barcode,
        name: product.name || '',
        qty: 1,
        cost: product.cost || 0,
        barcode
      };
      
      setItems(prev => [...prev, newItem]);
      setBarcodeInput('');
    } catch (error) {
      console.error('Barcode scan error:', error);
      alert('Lỗi khi quét barcode');
    } finally {
      setIsScanning(false);
    }
  };

  const total = items.reduce((s, it) => s + it.qty * it.cost, 0);

  const addItem = () => {
    if (!canEdit) return;
    setItems((arr) => [...arr, { sku: '', name: '', qty: 1, cost: 0 }]);
  };

  const updateItem = (i: number, patch: Partial<Item>) => {
    if (!canEdit) return;
    setItems((arr) => arr.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));
  };

  const removeItem = (i: number) => {
    if (!canEdit) return;
    setItems((arr) => arr.filter((_, idx) => idx !== i));
  };

  const lockTransaction = async () => {
    if (!currentOrgId || !existingTransaction?.id || !canManageTransfers(userRole)) return;
    
    setBusy(true);
    try {
      await updateDoc(doc(db, 'organizations', currentOrgId, 'transactions', existingTransaction.id), {
        status: 'LOCKED',
        updatedAt: serverTimestamp(),
        updatedBy: user?.uid
      });
      
      writeAuditLog(currentOrgId, user!.uid, {
        action: 'LOCK_TRANSACTION',
        detail: `Khóa phiếu #${existingTransaction.id.slice(-8).toUpperCase()}`,
        collectionName: 'transactions',
        docId: existingTransaction.id,
      });
      
      setEditMode(false);
      setInfo(prev => ({ ...prev, status: 'LOCKED' }));
    } catch (error) {
      console.error('Lock transaction error:', error);
      alert(mapFirebaseError(error as any));
    } finally {
      setBusy(false);
    }
  };

  const submit = async () => {
    if (!currentOrgId || !canEdit) return;
    
    setBusy(true);
    try {
      const transactionData = {
        orgId: currentOrgId,
        type: info.type,
        ...info,
        items,
        total,
        status: info.status || 'PENDING',
        createdBy: user?.uid,
        createdByName: user?.displayName ?? user?.email ?? '',
        createdAt: serverTimestamp(),
        date: new Date().toISOString(),
      };

      let ref;
      if (isEdit && existingTransaction?.id) {
        // Update existing transaction
        ref = doc(db, 'organizations', currentOrgId, 'transactions', existingTransaction.id);
        await updateDoc(ref, {
          ...transactionData,
          updatedAt: serverTimestamp(),
          updatedBy: user?.uid
        });
        
        writeAuditLog(currentOrgId, user!.uid, {
          action: 'UPDATE_TRANSACTION',
          detail: `Cập nhật phiếu #${existingTransaction.id.slice(-8).toUpperCase()} — ${items.length} dòng`,
          collectionName: 'transactions',
          docId: existingTransaction.id,
        });
      } else {
        // Create new transaction
        ref = await addDoc(collection(db, 'organizations', currentOrgId, 'transactions'), transactionData);

        // Update inventory based on transaction type
        for (const it of items) {
          if (!it.sku) continue;
          
          const invId = it.lot ? `${it.sku}-${info.warehouse}-${it.lot}` : `${it.sku}-${info.warehouse}`;
          const invRef = doc(db, 'organizations', currentOrgId, 'inventory', invId);
          const invSnap = await getDoc(invRef);
          const existing = invSnap.exists() ? (invSnap.data().qty ?? 0) : 0;
          
          const qtyChange = info.type === 'IN' ? it.qty : -it.qty;
          const payload: any = {
            orgId: currentOrgId, // Required by Firestore rules
            sku: it.sku,
            name: it.name,
            warehouse: info.warehouse,
            zone: invSnap.exists() ? invSnap.data().zone : 'A1',
            qty: existing + qtyChange,
            reorderPoint: invSnap.exists() ? invSnap.data().reorderPoint : 10,
            updatedAt: serverTimestamp(),
            updatedBy: user?.uid,
          };
          
          if (info.type === 'IN') {
            payload.lastInboundAt = serverTimestamp();
          } else {
            payload.lastOutboundAt = serverTimestamp();
          }
          
          if (it.lot) payload.lot = it.lot;
          if (it.expiry) payload.expiry = it.expiry;
          
          await setDoc(invRef, payload, { merge: true });
        }

        writeAuditLog(currentOrgId, user!.uid, {
          action: info.type === 'IN' ? 'CREATE_INBOUND' : 'CREATE_OUTBOUND',
          detail: `Tạo phiếu ${info.type === 'IN' ? 'nhập' : 'xuất'} #${ref.id.slice(-8).toUpperCase()} — ${items.length} dòng, ${info.type === 'IN' ? 'NCC' : 'KH'}: ${info.type === 'IN' ? info.supplier : info.customer}, kho: ${info.warehouse}`,
          collectionName: 'transactions',
          docId: ref.id,
          meta: { type: info.type, itemCount: items.length, total, warehouse: info.warehouse },
        });
      }

      setSavedId(ref.id);
    } catch (error) {
      console.error(error);
      alert(mapFirebaseError(error as any));
    } finally {
      setBusy(false);
    }
  };

  if (savedId) {
    return (
      <div className="page-container max-w-3xl mx-auto space-y-4">
        <div className="bg-success/10 border border-success/30 text-success rounded-lg p-4 flex items-center gap-3 no-print">
          <Check className="h-5 w-5" /> Đã lưu phiếu {info.type === 'IN' ? 'nhập' : 'xuất'} #{savedId.slice(-8).toUpperCase()}
        </div>
        <div className="flex gap-2 no-print">
          <button onClick={() => window.print()} className="inline-flex items-center gap-2 h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium">
            <Printer className="h-4 w-4" /> In phiếu A5
          </button>
          <button onClick={() => { 
            setSavedId(null); 
            setItems([]); 
            setInfo({ supplier: '', customer: '', warehouse: '', invoice: '', note: '', type: 'IN', status: 'PENDING' }); 
            setStep(0); 
          }} className="inline-flex items-center gap-2 h-10 px-4 rounded-md border border-input bg-card text-sm">
            Tạo phiếu mới
          </button>
        </div>
        <ReceiptA5 title={`PHIẾU ${info.type === 'IN' ? 'NHẬP' : 'XUẤT'} KHO`} id={savedId} info={info} items={items} total={total} />
      </div>
    );
  }

  const isLocked = info.status === 'LOCKED';

  return (
    <div className="page-container max-w-5xl mx-auto space-y-5">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {isEdit ? 'Chỉnh sửa phiếu' : (info.type === 'IN' ? t('inbound.title') : t('outbound.title'))}
          </h1>
          <p className="text-sm text-muted-foreground">3 steps: info → items → confirm</p>
        </div>
        {isEdit && (
          <div className="flex items-center gap-2">
            {isLocked && (
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-warning/10 text-warning text-xs font-medium">
                <Lock className="h-3 w-3" /> Đã khóa
              </span>
            )}
            {canManageTransfers(userRole) && (
              <button
                onClick={() => isLocked ? setEditMode(!editMode) : lockTransaction()}
                disabled={busy}
                className="inline-flex items-center gap-2 h-9 px-3 rounded-md border border-input bg-card text-sm"
              >
                {isLocked ? (editMode ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />) : <Lock className="h-4 w-4" />}
                {isLocked ? (editMode ? 'Chế độ xem' : 'Chỉnh sửa') : 'Khóa phiếu'}
              </button>
            )}
          </div>
        )}
      </header>

      <ol className="flex items-center gap-2 text-sm">
        {steps.map((s, i) => (
          <li key={s} className="flex items-center gap-2">
            <span className={`h-7 w-7 rounded-full inline-flex items-center justify-center text-xs font-semibold ${i <= step ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>{i + 1}</span>
            <span className={i <= step ? 'font-medium text-foreground' : 'text-muted-foreground'}>{s}</span>
            {i < steps.length - 1 && <span className="w-6 h-px bg-border mx-1" />}
          </li>
        ))}
      </ol>

      {step === 0 && (
        <div className="bg-card border border-border rounded-lg p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          {info.type === 'IN' ? (
            <Field label="Nhà cung cấp" value={info.supplier || ''} onChange={(v) => setInfo({ ...info, supplier: v })} required disabled={!canEdit} />
          ) : (
            <Field label="Khách hàng" value={info.customer || ''} onChange={(v) => setInfo({ ...info, customer: v })} required disabled={!canEdit} />
          )}
          <label className="block">
            <span className="text-xs font-medium text-foreground/80 mb-1 block">
              {t('inbound.warehouse')} <span className="text-danger">*</span>
            </span>
            {warehouses.length > 0 ? (
              <select 
                value={info.warehouse} 
                onChange={(e) => setInfo({ ...info, warehouse: e.target.value })} 
                className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
                disabled={!canEdit}
              >
                <option value="">— Chọn kho —</option>
                {warehouses.filter((w) => w.active).map((w) => <option key={w.id} value={w.code}>{w.name} ({w.code})</option>)}
              </select>
            ) : (
              <input 
                value={info.warehouse} 
                onChange={(e) => setInfo({ ...info, warehouse: e.target.value })} 
                placeholder="Nhập tên kho (hoặc tạo kho ở Quản trị)" 
                className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none"
                disabled={!canEdit}
              />
            )}
          </label>
          <Field label="Số hoá đơn" value={info.invoice} onChange={(v) => setInfo({ ...info, invoice: v })} disabled={!canEdit} />
          <Field label="Ghi chú" value={info.note} onChange={(v) => setInfo({ ...info, note: v })} disabled={isLocked && !editMode} />
          <div className="md:col-span-2 flex justify-end">
            <button 
              disabled={!canEdit || ((info.type === 'IN' ? !info.supplier : !info.customer) || !info.warehouse)} 
              onClick={() => setStep(1)} 
              className="h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50 btn-touch"
            >
              Tiếp tục
            </button>
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="bg-card border border-border rounded-lg p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Danh sách hàng {info.type === 'IN' ? 'nhập' : 'xuất'}</h2>
            {canEdit && (
              <div className="flex gap-2">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Quét barcode..."
                    value={barcodeInput}
                    onChange={(e) => setBarcodeInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && barcodeInput.trim()) {
                        handleBarcodeScan(barcodeInput.trim());
                      }
                    }}
                    className="h-9 px-3 rounded-md border border-input bg-background text-sm w-40"
                    disabled={isScanning}
                  />
                  <button
                    onClick={() => barcodeInput.trim() && handleBarcodeScan(barcodeInput.trim())}
                    disabled={isScanning || !barcodeInput.trim()}
                    className="inline-flex items-center gap-2 h-9 px-3 rounded-md border border-primary/30 bg-primary/5 hover:bg-primary/10 text-primary text-sm font-medium"
                  >
                    <ScanLine className="h-4 w-4" />
                    {isScanning ? 'Đang quét...' : 'Quét'}
                  </button>
                </div>
                <button onClick={() => setShowOcr(true)} className="inline-flex items-center gap-2 h-9 px-3 rounded-md border border-primary/30 bg-primary/5 hover:bg-primary/10 text-primary text-sm font-medium">
                  <Camera className="h-4 w-4" /> Chụp ảnh
                </button>
                <button onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-2 h-9 px-3 rounded-md border border-input bg-card text-sm">
                  <Upload className="h-4 w-4" /> Import CSV
                </button>
                <input ref={fileRef} type="file" accept=".csv,.txt" className="hidden" onChange={importCSV} />
                <button onClick={addItem} className="inline-flex items-center gap-2 h-9 px-3 rounded-md bg-primary text-primary-foreground text-sm font-medium">
                  <Plus className="h-4 w-4" /> Thêm dòng
                </button>
              </div>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground border-b border-border">
                  <th className="py-2 pr-2">SKU</th>
                  <th className="py-2 pr-2">Tên hàng</th>
                  <th className="py-2 pr-2 w-20 text-right">SL</th>
                  <th className="py-2 pr-2 w-28 text-right">Giá</th>
                  <th className="py-2 pr-2 w-24">Lot</th>
                  <th className="py-2 pr-2 w-32">Hạn SD</th>
                  <th className="py-2 pr-2 w-28 text-right">Thành tiền</th>
                  <th className="py-2 w-10" />
                </tr>
              </thead>
              <tbody>
                {items.length === 0 && (
                  <tr><td colSpan={8} className="text-center py-8 text-muted-foreground">Chưa có dòng. Bấm "Thêm dòng" hoặc quét barcode.</td></tr>
                )}
                {items.map((it, i) => (
                  <tr key={i} className="border-b border-border">
                    <td className="py-1 pr-2">
                      <input 
                        className="cell" 
                        value={it.sku} 
                        onChange={(e) => updateItem(i, { sku: e.target.value })} 
                        disabled={!canEdit}
                      />
                    </td>
                    <td className="py-1 pr-2">
                      <ProductSearchInput
                        orgId={currentOrgId}
                        value={it.name}
                        onChange={(name) => updateItem(i, { name })}
                        onSelect={(p: ProductSuggestion) => {
                          // Auto-fill SKU nếu đang rỗng
                          const patch: Partial<Item> = { name: p.name };
                          if (!it.sku && p.sku) patch.sku = p.sku;
                          if (!it.cost && p.cost) patch.cost = p.cost;
                          updateItem(i, patch);
                        }}
                        disabled={!canEdit}
                      />
                    </td>
                    <td className="py-1 pr-2">
                      <input 
                        type="number" 
                        min={0} 
                        className="cell text-right tabular" 
                        value={it.qty} 
                        onChange={(e) => updateItem(i, { qty: Number(e.target.value) })} 
                        disabled={!canEdit}
                      />
                    </td>
                    <td className="py-1 pr-2">
                      <input 
                        type="number" 
                        min={0} 
                        className="cell text-right tabular" 
                        value={it.cost} 
                        onChange={(e) => updateItem(i, { cost: Number(e.target.value) })} 
                        disabled={!canEdit}
                      />
                    </td>
                    <td className="py-1 pr-2">
                      <input 
                        className="cell mono" 
                        placeholder="Lot..." 
                        value={it.lot ?? ''} 
                        onChange={(e) => updateItem(i, { lot: e.target.value })} 
                        disabled={!canEdit}
                      />
                    </td>
                    <td className="py-1 pr-2">
                      <input 
                        type="date" 
                        className="cell tabular" 
                        value={it.expiry ?? ''} 
                        onChange={(e) => updateItem(i, { expiry: e.target.value })} 
                        disabled={!canEdit}
                      />
                    </td>
                    <td className="py-1 pr-2 text-right tabular font-medium">{formatVND(it.qty * it.cost)}</td>
                    <td className="py-1">
                      {canEdit && (
                        <button className="text-danger hover:opacity-80" onClick={() => removeItem(i)}>
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-border pt-3">
            <div className="text-sm text-muted-foreground">Đã thêm: <b className="text-foreground">{formatNumberVN(items.length)}</b> dòng</div>
            <div className="flex items-center gap-3">
              <span className="text-sm">Tổng: <b className="text-primary tabular">{formatVND(total)}</b></span>
              <button onClick={() => setStep(0)} className="h-10 px-3 rounded-md border border-input bg-card text-sm">Quay lại</button>
              <button disabled={items.length === 0} onClick={() => setStep(2)} className="h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50">
                Tiếp tục
              </button>
            </div>
          </div>
          <style>{`.cell{width:100%;height:32px;padding:0 8px;border:1px solid var(--input);border-radius:6px;background:var(--background);font-size:13px}.cell:focus{outline:none;border-color:var(--primary);box-shadow:0 0 0 2px color-mix(in srgb, var(--primary) 25%, transparent)}.cell:disabled{opacity:0.5;cursor:not-allowed}`}</style>
        </div>
      )}

      {step === 2 && (
        <div className="bg-card border border-border rounded-lg p-5 space-y-4">
          <h2 className="font-semibold">Xác nhận</h2>
          <dl className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
            <Info label={info.type === 'IN' ? 'Nhà cung cấp' : 'Khách hàng'} value={info.type === 'IN' ? (info.supplier || '—') : (info.customer || '—')} />
            <Info label="Kho" value={info.warehouse} />
            <Info label="Hoá đơn" value={info.invoice || '—'} />
            <Info label="Ghi chú" value={info.note || '—'} />
          </dl>
          <div className="bg-muted/30 rounded-md p-3 text-sm">
            <b>{items.length}</b> dòng — Tổng <b className="text-primary tabular">{formatVND(total)}</b>
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setStep(1)} className="h-10 px-3 rounded-md border border-input bg-card text-sm">Quay lại</button>
            {canEdit && (
              <button onClick={submit} disabled={busy} className="h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50">
                {busy ? 'Đang lưu…' : (isEdit ? 'Cập nhật phiếu' : `Lưu phiếu ${info.type === 'IN' ? 'nhập' : 'xuất'}`)}
              </button>
            )}
          </div>
        </div>
      )}

      {/* OCR Import Dialog */}
      <OcrImportDialog
        open={showOcr}
        onClose={() => setShowOcr(false)}
        onImport={async (ocrRows: OcrRow[]) => {
          const imported: Item[] = ocrRows
            .filter((r) => r.sku)
            .map((r) => ({ sku: r.sku, name: r.name, qty: r.qty || 1, cost: r.cost || 0, lot: '' }));
          setItems((prev) => [...prev, ...imported]);
          return imported.length;
        }}
      />
    </div>
  );
}

function Field({ label, value, onChange, required, disabled }: { 
  label: string; 
  value: string; 
  onChange: (v: string) => void; 
  required?: boolean;
  disabled?: boolean;
}) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-foreground/80 mb-1 block">
        {label}{required && <span className="text-danger"> *</span>}
      </span>
      <input 
        value={value} 
        onChange={(e) => onChange(e.target.value)} 
        className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none disabled:opacity-50"
        disabled={disabled}
      />
    </label>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-medium">{value}</div>
    </div>
  );
}
