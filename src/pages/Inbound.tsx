import React, { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { addDoc, collection, doc, getDoc, onSnapshot, query, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useLang } from '../contexts/LangContext';
import { Plus, Trash2, ScanLine, Printer, Check, AlertTriangle, Upload, Camera, FileSpreadsheet } from 'lucide-react';
import { formatVND, formatNumberVN } from '../lib/format';
import { ReceiptA5 } from '../components/ReceiptA5';
import { useWarehouses } from '../lib/useWarehouses';
import { useProducts } from '../lib/useProducts';
import { useSuppliers } from '../lib/useSuppliers';
import { createPurchaseInvoiceAndUpdateSupplierDebt } from '../lib/useInvoices';
import { readFileAsCSV, normalizeHeaders, ITEM_ALIASES, downloadTemplate } from '../lib/csvImport';
import { writeAuditLog } from '../lib/auditLog';
import { normalizeIntDelta, postChunkedStockMovements } from '../lib/stockService';
import { isNetworkOnline, OFFLINE_LEDGER_MESSAGE } from '../lib/networkGuard';
import type { StockMovementRequest } from '../types/inventory';
import OcrImportDialog, { type OcrRow } from '../components/OcrImportDialog';
import SkuAutocomplete from '../components/SkuAutocomplete';
import SupplierAutocomplete from '../components/partners/SupplierAutocomplete';
import PartnerAutocomplete from '../components/partners/PartnerAutocomplete';
import ProductPickerDrawer, { type PickedItem } from '../components/ProductPickerDrawer';
import { useNavigate } from 'react-router-dom';

// Helper component for form fields
interface FieldProps {
  label: string;
  children: React.ReactNode;
  required?: boolean;
}

function Field({ label, children, required = false }: FieldProps) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-foreground/80 mb-1 block">
        {label} {required && <span className="text-red-500">*</span>}
      </span>
      {children}
    </label>
  );
}

// Helper component for info display
interface InfoProps {
  label: string;
  value: string | number;
}

function Info({ label, value }: InfoProps) {
  return (
    <div className="flex justify-between py-1">
      <span className="text-[10px] text-muted-foreground uppercase">{label}</span>
      <span className="text-xs font-medium">{value}</span>
    </div>
  );
}

interface Item { 
  sku: string; 
  name: string; 
  qty: number; 
  cost: number; 
  lot?: string; 
  expiry?: string; 
  unit?: string; 
  category?: string; 
}

export default function NhapKho() {
  const { currentOrgId, user } = useAuth();
  const { t } = useLang();
  const steps = [t('inbound.info'), t('inbound.addProduct'), t('common.confirm')] as const;
  const navigate = useNavigate();
  const warehouses = useWarehouses(currentOrgId);
  const { lookup, search } = useProducts(currentOrgId);
  const { suppliers } = useSuppliers(currentOrgId);
  const fileRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [info, setInfo] = useState({ supplier: '', warehouse: '', invoice: '', note: '' });
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [showOcr, setShowOcr] = useState(false);
  const [showPicker, setShowPicker] = useState(false);

  const importCSV = async (e: ChangeEvent<HTMLInputElement>) => {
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
          lot: m.lot 
        };
      }).filter((it) => it.sku);
      setItems((prev) => [...prev, ...imported]);
    } catch { 
      alert(t('common.importError')); 
    }
    e.target.value = '';
  };

  const total = items.reduce((s, it) => s + it.qty * it.cost, 0);

  const addItem = () => setItems((arr) => [...arr, { sku: '', name: '', qty: 1, cost: 0 }]);
  const updateItem = (i: number, patch: Partial<Item>) => setItems((arr) => arr.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));
  const removeItem = (i: number) => setItems((arr) => arr.filter((_, idx) => idx !== i));

  // Validation: enforce supplier exists in master data and belongs to current org
  const supplierObj = suppliers.find((s) => s.code === info.supplier);
  const supplierValid = !!supplierObj && supplierObj.orgId === currentOrgId;
  
  // Validation for Step 0 (Continue button)
  const canContinueStep0 = () => {
    if (!info.warehouse) return false;
    if (!info.supplier) return false;
    return true;
  };
  
  // Validation for final submission (Step 2)
  const canSubmit = supplierValid && info.warehouse && items.length > 0;

  const submit = async () => {
    if (!currentOrgId) return;
    if (!info.warehouse) {
      alert(`⚠ ${t('inbound.warehouseRequired')}`);
      return;
    }
    if (!info.supplier) {
      alert(`⚠ ${t('inbound.supplierRequired')}`);
      return;
    }
    if (items.length === 0) {
      alert(`⚠ ${t('inbound.itemsRequired')}`);
      return;
    }
    // Fail fast before creating the voucher / running ledger transactions when offline.
    if (!(await isNetworkOnline())) {
      alert(`⚠ ${OFFLINE_LEDGER_MESSAGE}`);
      return;
    }
    setBusy(true);
    try {
      // 1. Create transaction with snapshot of partner info
      const txDate = new Date().toISOString();
      const ref = await addDoc(collection(db, 'organizations', currentOrgId, 'transactions'), {
        orgId: currentOrgId,
        type: 'IN',
        ...info,
        supplierCode: supplierObj?.code,
        supplierName: supplierObj?.name,
        items,
        total,
        status: 'PENDING',
        createdBy: user?.uid,
        createdByName: user?.displayName ?? user?.email ?? '',
        createdAt: serverTimestamp(),
        date: txDate,
      });

      // 2. Post atomic PURCHASE_RECEIPT movements into P1 stockLedger + inventoryBalances
      const movements: StockMovementRequest[] = items
        .filter((it) => Boolean(it.sku?.trim()) && Number(it.qty) > 0)
        .map((it) => ({
          orgId: currentOrgId,
          txnType: 'PURCHASE_RECEIPT',
          sku: it.sku.trim(),
          qty: normalizeIntDelta(Number(it.qty), 'qty'),
          fromLocationId: null,
          toLocationId: info.warehouse,
          ownershipDelta: 1,
          unitCost: normalizeIntDelta(Math.round(Number(it.cost) || 0), 'unitCost'),
          referenceDocType: 'INBOUND',
          referenceDocId: ref.id,
          reason: `Inbound receipt ${info.invoice || ref.id} (${supplierObj?.code || info.supplier})`,
          idempotencyKey: `INBOUND_${ref.id}_${it.sku.trim()}`,
          createdBy: user?.uid ?? '',
        }));
      if (movements.length > 0) {
        await postChunkedStockMovements(db, movements);
      }

      // 3. Create PURCHASE invoice + update supplier.totalPurchase + supplier.outstandingDebt
      let invoiceId: string | null = null;
      try {
        invoiceId = await createPurchaseInvoiceAndUpdateSupplierDebt({
          orgId: currentOrgId,
          userId: user?.uid ?? '',
          userName: user?.displayName ?? user?.email ?? '',
          transactionId: ref.id,
          invoiceNumber: info.invoice || `HD-${ref.id.slice(-6).toUpperCase()}`,
          supplierCode: supplierObj?.code,
          supplierName: supplierObj?.name,
          warehouse: info.warehouse,
          items,
          total,
          date: txDate,
        });
      } catch (e) {
        console.warn('Invoice/debt sync failed (non-critical):', e);
      }

      // 4. Audit log — emphasize supplier and invoice
      setSavedId(ref.id);
      writeAuditLog(currentOrgId, user!.uid, {
        action: 'CREATE_INBOUND',
        detail: `Tạo phiếu nhập #${ref.id.slice(-8).toUpperCase()} — ${items.length} dòng, NCC: ${supplierObj?.name} (${supplierObj?.code}), kho: ${info.warehouse}${invoiceId ? `, HĐ: ${invoiceId.slice(-8).toUpperCase()}` : ''}`,
        collectionName: 'transactions',
        docId: ref.id,
        meta: { type: 'IN', itemCount: items.length, total, warehouse: info.warehouse, supplierCode: supplierObj?.code, supplierName: supplierObj?.name, invoiceId },
      });

      if (invoiceId) {
        writeAuditLog(currentOrgId, user!.uid, {
          action: 'CREATE_INVOICE',
          detail: `Tạo HĐ mua #${invoiceId.slice(-8).toUpperCase()} cho NCC ${supplierObj?.name} — ${formatVND(total)}`,
          collectionName: 'invoices',
          docId: invoiceId,
          meta: { type: 'PURCHASE', partnerCode: supplierObj?.code, total },
        });
      }
    } catch (e) {
      console.error(e);
      alert(t('inbound.saveError'));
    } finally {
      setBusy(false);
    }
  };

  if (savedId) {
    return (
      <div className="page-container max-w-3xl mx-auto space-y-4">
        <div className="bg-success/10 border border-success/30 text-success rounded-lg p-4 flex items-center gap-3 no-print">
          <Check className="h-5 w-5" /> {t('inbound.saved')} #{savedId.slice(-8).toUpperCase()}
        </div>
        <div className="flex gap-2 no-print">
          <button onClick={() => window.print()} className="inline-flex items-center gap-2 h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium">
            <Printer className="h-4 w-4" /> {t('inbound.print')} A5
          </button>
          <button 
            onClick={() => { 
              setSavedId(null); 
              setItems([]); 
              setInfo({ supplier: '', warehouse: '', invoice: '', note: '' }); 
              setStep(0); 
            }} 
            className="inline-flex items-center gap-2 h-10 px-4 rounded-md border border-input bg-card text-sm"
          >
            Tạo phiếu mới
          </button>
        </div>
        <ReceiptA5 title="PHIẾU NHẬP KHO" id={savedId} info={info} items={items} total={total} />
      </div>
    );
  }

  return (
    <div className="page-container max-w-5xl mx-auto space-y-5">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">{t('inbound.title')}</h1>
        <p className="text-sm text-muted-foreground">3 steps: info → items → confirm</p>
      </header>

      <ol className="flex flex-wrap items-center gap-2 text-sm">
        {steps.map((s, i) => (
          <li key={s} className="flex items-center gap-2">
            <span className={`h-7 w-7 rounded-full inline-flex items-center justify-center text-xs font-semibold ${i <= step ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
              {i + 1}
            </span>
            <span className={i <= step ? 'font-medium text-foreground' : 'text-muted-foreground'}>{s}</span>
            {i < steps.length - 1 && <span className="w-6 h-px bg-border mx-1" />}
          </li>
        ))}
      </ol>

      {/* STEP 0: Information */}
      {step === 0 && (
        <div className="bg-card border border-border rounded-lg p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block">
            <span className="text-xs font-medium text-foreground/80 mb-1 block">
              {t('inbound.supplier')} <span className="text-danger">*</span>
            </span>
            <PartnerAutocomplete
              value={info.supplier}
              onChange={(v) => setInfo({ ...info, supplier: v || '' })}
              placeholder={t('inbound.selectSupplierPlaceholder')}
              filterType="supplier"
              required
            />
            {info.supplier && !supplierValid && (
              <span className="text-[10px] text-danger mt-0.5 block">
                ⚠ {!supplierObj ? 'NCC không có trong danh sách. Vui lòng chọn từ dropdown hoặc tạo NCC mới ở trang Đối tác.' : 'NCC không thuộc tổ chức hiện tại.'}
              </span>
            )}
            {!info.supplier && (
              <span className="text-[10px] text-muted-foreground mt-0.5 block">{t('inbound.supplierRequiredList')}</span>
            )}
          </label>
          <label className="block">
            <span className="text-xs font-medium text-foreground/80 mb-1 block">
              {t('inbound.warehouse')} <span className="text-danger">*</span>
            </span>
            {warehouses.length > 0 ? (
              <select 
                value={info.warehouse} 
                onChange={(e) => setInfo({ ...info, warehouse: e.target.value })} 
                className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
              >
                <option value="">{t('inbound.selectWarehousePlaceholder')}</option>
                {warehouses.filter((w) => w.active).map((w) => (
                  <option key={w.id} value={w.code}>{w.name} ({w.code})</option>
                ))}
              </select>
            ) : (
              <input 
                value={info.warehouse} 
                onChange={(e) => setInfo({ ...info, warehouse: e.target.value })} 
                placeholder="Nhập tên kho (hoặc tạo kho ở Quản trị)" 
                className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none" 
              />
            )}
          </label>
          
          {/* Fixed: Use Field with children containing input */}
          <Field label={t('inbound.invoiceNumber')}>
            <input 
              value={info.invoice} 
              onChange={(e) => setInfo({ ...info, invoice: e.target.value })} 
              className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none"
              placeholder={t('inbound.invoicePlaceholder')}
            />
          </Field>
          
          <Field label={t('inbound.notes')}>
            <input 
              value={info.note} 
              onChange={(e) => setInfo({ ...info, note: e.target.value })} 
              className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none"
              placeholder={t('inbound.notesPlaceholder')}
            />
          </Field>
          
          <div className="md:col-span-2 flex justify-end">
            <button 
              disabled={!canContinueStep0()} 
              onClick={() => {
                if (!canContinueStep0()) {
                  if (!info.warehouse) {
                    alert('⚠ Vui lòng chọn kho nhận.');
                  } else if (!info.supplier || !supplierObj) {
                    alert('⚠ Vui lòng chọn Nhà cung cấp từ danh sách.');
                  } else if (supplierObj?.orgId !== currentOrgId) {
                    alert('⚠ Nhà cung cấp không thuộc tổ chức hiện tại.');
                  } else {
                    alert('⚠ Vui lòng điền đầy đủ thông tin bắt buộc.');
                  }
                  return;
                }
                setStep(1);
              }} 
              className="h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50 btn-touch"
            >
              {t('inbound.continue')}
            </button>
          </div>
        </div>
      )}

      {/* STEP 1: Add Items */}
      {step === 1 && (
        <div className="bg-card border border-border rounded-lg p-5 space-y-3">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2">
            <h2 className="font-semibold">Danh sách hàng nhập</h2>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => setShowOcr(true)} className="inline-flex items-center gap-2 h-9 px-3 rounded-md border border-primary/30 bg-primary/5 hover:bg-primary/10 text-primary text-sm font-medium">
                <Camera className="h-4 w-4" /> Chụp ảnh
              </button>
              <button onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-2 h-9 px-3 rounded-md border border-input bg-card text-sm">
                <Upload className="h-4 w-4" /> Import CSV
              </button>
              <input ref={fileRef} type="file" accept=".csv,.txt" className="hidden" onChange={importCSV} />
              <button
                onClick={() => setShowPicker(true)}
                className="inline-flex items-center gap-2 h-9 px-3 rounded-md border border-primary/40 bg-primary/5 text-primary text-sm font-medium hover:bg-primary/10"
              >
                <FileSpreadsheet className="h-4 w-4" /> Chọn từ danh sách
              </button>
              <button onClick={addItem} className="inline-flex items-center gap-2 h-9 px-3 rounded-md bg-primary text-primary-foreground text-sm font-medium">
                <Plus className="h-4 w-4" /> Thêm dòng
              </button>
            </div>
          </div>
          <div className="w-full overflow-x-auto -mx-2 px-2">
            <table className="w-full min-w-[780px] text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground border-b border-border whitespace-nowrap">
                  <th className="py-2 pr-2">{t('inbound.tableSku')}</th>
                  <th className="py-2 pr-2">{t('inbound.tableName')}</th>
                  <th className="py-2 pr-2 w-20 text-right">{t('inbound.tableQty')}</th>
                  <th className="py-2 pr-2 w-28 text-right">{t('inbound.tableCost')}</th>
                  <th className="py-2 pr-2 w-16">{t('inbound.tableUnit')}</th>
                  <th className="py-2 pr-2 w-24">{t('inbound.tableLot')}</th>
                  <th className="py-2 pr-2 w-32">{t('inbound.tableExpiry')}</th>
                  <th className="py-2 pr-2 w-28 text-right">{t('inbound.tableTotal')}</th>
                  <th className="py-2 w-10" />
                </tr>
              </thead>
              <tbody>
                {items.length === 0 && (
                  <tr>
                    <td colSpan={9} className="text-center py-8 text-muted-foreground">
                      Chưa có dòng. Bấm "Thêm dòng" hoặc quét barcode.
                    </td>
                  </tr>
                )}
                {items.map((it, i) => {
                  const product = lookup(it.sku);
                  const expiryRequired = product?.isExpiryRequired;
                  const missingExpiry = expiryRequired && !it.expiry;
                  return (
                    <tr key={i} className="border-b border-border">
                      <td className="py-1 pr-2 align-top">
                        <SkuAutocomplete
                          value={it.sku}
                          onChange={(v) => updateItem(i, { sku: v })}
                          search={search}
                          lookup={lookup}
                          onSelect={(p) => {
                            updateItem(i, {
                              sku: p.sku,
                              name: p.name || it.name,
                              cost: p.cost ?? it.cost,
                              unit: p.unit,
                            });
                            if (currentOrgId && user?.uid) {
                              writeAuditLog(currentOrgId, user.uid, {
                                action: 'SELECT_PRODUCT_SKU',
                                detail: `Chọn sản phẩm cho phiếu nhập: ${p.sku} - ${p.name}`,
                                collectionName: 'inbound_items',
                                meta: { 
                                  sku: p.sku, 
                                  name: p.name, 
                                  unit: p.unit, 
                                  cost: p.cost 
                                }
                              });
                            }
                          }}
                          placeholder="SKU / Tên / Barcode…"
                        />
                        {expiryRequired && (
                          <div className="text-[10px] text-warning mt-0.5">⚠ Yêu cầu HSD</div>
                        )}
                      </td>
                      <td className="py-1 pr-2 align-top">
                        <input 
                          className="cell w-full px-2 py-1 rounded border border-input bg-background text-sm focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none" 
                          value={it.name} 
                          onChange={(e) => updateItem(i, { name: e.target.value })} 
                        />
                      </td>
                      <td className="py-1 pr-2 align-top">
                        <input 
                          type="number" 
                          min={0} 
                          className="cell text-right tabular w-full px-2 py-1 rounded border border-input bg-background text-sm focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none" 
                          value={it.qty} 
                          onChange={(e) => updateItem(i, { qty: Number(e.target.value) })} 
                        />
                      </td>
                      <td className="py-1 pr-2 align-top">
                        <input 
                          type="number" 
                          min={0} 
                          className="cell text-right tabular w-full px-2 py-1 rounded border border-input bg-background text-sm focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none" 
                          value={it.cost} 
                          onChange={(e) => updateItem(i, { cost: Number(e.target.value) })} 
                        />
                      </td>
                      <td className="py-1 pr-2 align-top">
                        <input 
                          className="cell text-center w-full px-2 py-1 rounded border border-input bg-background text-sm focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none" 
                          value={it.unit || ''} 
                          onChange={(e) => updateItem(i, { unit: e.target.value })} 
                          placeholder="ĐVT"
                        />
                      </td>
                      <td className="py-1 pr-2 align-top">
                        <input 
                          className="cell mono w-full px-2 py-1 rounded border border-input bg-background text-sm focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none" 
                          placeholder="Lot..." 
                          value={it.lot ?? ''} 
                          onChange={(e) => updateItem(i, { lot: e.target.value })} 
                        />
                      </td>
                      <td className="py-1 pr-2 align-top">
                        <input 
                          type="date" 
                          className={`cell tabular w-full px-2 py-1 rounded border ${missingExpiry ? 'border-warning' : 'border-input'} bg-background text-sm focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none`} 
                          value={it.expiry ?? ''} 
                          onChange={(e) => updateItem(i, { expiry: e.target.value })} 
                        />
                      </td>
                      <td className="py-1 pr-2 text-right tabular font-medium align-top pt-2 whitespace-nowrap">
                        {formatVND(it.qty * it.cost)}
                      </td>
                      <td className="py-1 align-top">
                        <button className="text-danger hover:opacity-80 mt-1" onClick={() => removeItem(i)}>
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-border pt-3">
            <div className="text-sm text-muted-foreground">
              Đã thêm: <b className="text-foreground">{formatNumberVN(items.length)}</b> dòng
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <span className="text-sm">
                Tổng: <b className="text-primary tabular">{formatVND(total)}</b>
              </span>
              <button onClick={() => setStep(0)} className="h-10 px-3 rounded-md border border-input bg-card text-sm">
                Quay lại
              </button>
              <button 
                disabled={items.length === 0} 
                onClick={() => setStep(2)} 
                className="h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50"
              >
                {t('inbound.continue')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STEP 2: Confirmation - Fixed: Added proper conditional wrapper */}
      {step === 2 && (
        <div className="bg-card border border-border rounded-lg p-5 space-y-4">
          <h2 className="font-semibold">Xác nhận</h2>
          <dl className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
            <Info label="Nhà cung cấp" value={supplierObj ? `${supplierObj.name} (${supplierObj.code})` : info.supplier || '—'} />
            <Info label="Kho nhận" value={info.warehouse} />
            <Info label="Số hoá đơn" value={info.invoice || '—'} />
            <Info label="Ghi chú" value={info.note || '—'} />
          </dl>
          <div className="bg-muted/30 rounded-md p-3 text-sm">
            <b>{items.length}</b> dòng — Tổng <b className="text-primary tabular">{formatVND(total)}</b>
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setStep(1)} className="h-10 px-3 rounded-md border border-input bg-card text-sm">
              Quay lại
            </button>
            <button 
              onClick={submit} 
              disabled={busy || !canSubmit} 
              className="h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50"
            >
              {busy ? 'Đang lưu…' : 'Lưu phiếu nhập'}
            </button>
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
