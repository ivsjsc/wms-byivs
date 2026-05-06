import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { addDoc, collection, doc, getDoc, onSnapshot, query, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useLang } from '../contexts/LangContext';
import { Plus, Trash2, ScanLine, Printer, Check, AlertTriangle, Upload, Camera } from 'lucide-react';
import { formatVND, formatNumberVN } from '../lib/format';
import { ReceiptA5 } from '../components/ReceiptA5';
import { useWarehouses } from '../lib/useWarehouses';
import { useProducts } from '../lib/useProducts';
import { useCustomers } from '../lib/useCustomers';
import { useCarriers } from '../lib/useCarriers';
import { createSalesInvoiceAndUpdateCustomerDebt, createCarrierInvoiceAndUpdateCarrierDebt } from '../lib/useInvoices';
import { readFileAsCSV, normalizeHeaders, ITEM_ALIASES } from '../lib/csvImport';
import { writeAuditLog } from '../lib/auditLog';
import OcrImportDialog, { type OcrRow } from '../components/OcrImportDialog';
import SkuAutocomplete from '../components/SkuAutocomplete';
import OutboundRow from '../components/OutboundRow';
import CustomerAutocomplete from '../components/partners/CustomerAutocomplete';
import CarrierAutocomplete from '../components/partners/CarrierAutocomplete';
import PartnerAutocomplete from '../components/partners/PartnerAutocomplete';

// Outbound reasons - Updated with new validation logic
const OUTBOUND_REASONS = [
  { value: 'bán hàng', requiresCustomer: true, requiresCarrier: true, requiresReceivingWarehouse: false, label: 'Bán hàng' },
  { value: 'chuyển kho', requiresCustomer: false, requiresCarrier: false, requiresReceivingWarehouse: true, label: 'Chuyển kho' },
  { value: 'hủy hàng', requiresCustomer: false, requiresCarrier: false, requiresReceivingWarehouse: false, label: 'Hủy hàng/Hết hạn' },
];

function getReasonRules(reason: string) {
  return OUTBOUND_REASONS.find((r) => r.value === reason) ?? OUTBOUND_REASONS[0];
}

interface Item { sku: string; name: string; qty: number; price: number; unit?: string; note?: string; }

export default function XuatKho() {
  const { currentOrgId, user } = useAuth();
  const { t, lang } = useLang();
  const steps = [t('outbound.info'), t('outbound.addProduct'), t('common.confirm')] as const;
  const warehouses = useWarehouses(currentOrgId);
  const { lookup, search } = useProducts(currentOrgId);
  const { customers } = useCustomers(currentOrgId);
  const { carriers } = useCarriers(currentOrgId);
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [info, setInfo] = useState({ customer: '', carrier: '', warehouse: '', receivingWarehouse: '', reason: 'bán hàng', strategy: 'FEFO', note: '' });
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [showOcr, setShowOcr] = useState(false);
  const [invMap, setInvMap] = useState<Record<string, number>>({}); // key: `${sku}|${warehouse}` → qty
  
  // Update document title when language changes
  useEffect(() => {
    document.title = t('outbound.pageTitle');
  }, [lang, t]);

  // Fallback variables to prevent white screen issues
  const reason = info.reason || 'bán hàng';
  const customerId = info.customer || '';
  const carrierId = info.carrier || '';
  const warehouseId = info.warehouse || '';

  // Subscribe to inventory for stock-aware autocomplete
  useEffect(() => {
    if (!currentOrgId) return;
    const unsub = onSnapshot(query(collection(db, 'organizations', currentOrgId, 'inventory')), (snap) => {
      const m: Record<string, number> = {};
      snap.forEach((d) => {
        const data = d.data();
        const sku = data.sku ?? d.id;
        const wh = data.warehouse ?? '';
        if (!wh) return;
        const k = `${sku}|${wh}`;
        m[k] = (m[k] ?? 0) + (data.qty ?? 0);
      });
      setInvMap(m);
    });
    return () => unsub();
  }, [currentOrgId]);

  const inventoryQty = (sku: string, warehouse: string) => invMap[`${sku}|${warehouse}`] ?? 0;

  const total = items.reduce((s, it) => s + it.qty * it.price, 0);

  // Conditional validation based on reason
  const reasonRules = getReasonRules(info.reason);
  const customerObj = customers.find((c) => c.code === info.customer);
  const carrierObj = carriers.find((c) => c.code === info.carrier);
  const receivingWarehouseObj = warehouses.find((w) => w.code === info.receivingWarehouse);
  
  // Validate orgId matches current organization
  const customerValid = !reasonRules.requiresCustomer || (!!customerObj && customerObj.orgId === currentOrgId);
  const carrierValid = !reasonRules.requiresCarrier || (!!carrierObj && carrierObj.orgId === currentOrgId);
  const receivingWarehouseValid = !reasonRules.requiresReceivingWarehouse || (!!receivingWarehouseObj && receivingWarehouseObj.active);
  
  // Validation for Step 0 (Continue button)
  const canContinueStep0 = () => {
    if (!info.warehouse) return false;
    
    const reasonRules = getReasonRules(info.reason);
    
    // Validate based on reason
    if (reasonRules.requiresCustomer) {
      if (!info.customer || !customerObj || customerObj.orgId !== currentOrgId) return false;
    }
    
    // Special validation for carrier: required for sales, optional for disposal
    if (info.reason === 'bán hàng') {
      if (!info.carrier || !carrierObj || carrierObj.orgId !== currentOrgId) return false;
    }
    
    if (reasonRules.requiresReceivingWarehouse) {
      if (!info.receivingWarehouse || !receivingWarehouseObj || !receivingWarehouseObj.active) return false;
    }
    
    // Additional validation for transfer
    if (info.reason === 'chuyển kho' && info.warehouse === info.receivingWarehouse) return false;
    
    return true;
  };
  
  // Validation for final submission (Step 2)
  const canSubmit = () => {
    if (!info.warehouse || items.length === 0) return false;
    
    const reasonRules = getReasonRules(info.reason);
    
    // Customer validation
    if (reasonRules.requiresCustomer) {
      if (!customerValid) return false;
    }
    
    // Carrier validation: required only for sales
    if (info.reason === 'bán hàng') {
      if (!carrierValid) return false;
    }
    
    // Receiving warehouse validation
    if (reasonRules.requiresReceivingWarehouse) {
      if (!receivingWarehouseValid) return false;
    }
    
    // Transfer validation
    if (info.reason === 'chuyển kho' && info.warehouse === info.receivingWarehouse) return false;
    
    return true;
  };

  const submit = async () => {
    if (!currentOrgId) return;

    // Validation
    if (reasonRules.requiresCustomer && !customerObj) {
      alert(`⚠ Lý do "${info.reason}" yêu cầu chọn Khách hàng từ danh sách.`);
      return;
    }
    if (reasonRules.requiresCustomer && customerObj && customerObj.orgId !== currentOrgId) {
      alert(`⚠ Khách hàng không thuộc tổ chức hiện tại.`);
      return;
    }
    // Carrier validation: required only for sales
    if (info.reason === 'bán hàng' && !carrierObj) {
      alert(`⚠ Lý do "${info.reason}" yêu cầu chọn Đơn vị vận chuyển.`);
      return;
    }
    if (info.reason === 'bán hàng' && carrierObj && carrierObj.orgId !== currentOrgId) {
      alert(`⚠ Đơn vị vận chuyển không thuộc tổ chức hiện tại.`);
      return;
    }
    if (reasonRules.requiresReceivingWarehouse && !receivingWarehouseObj) {
      alert(`⚠ Lý do "${info.reason}" yêu cầu chọn Kho nhận.`);
      return;
    }
    if (reasonRules.requiresReceivingWarehouse && receivingWarehouseObj && !receivingWarehouseObj.active) {
      alert(`⚠ Kho nhận "${receivingWarehouseObj.name}" không hoạt động.`);
      return;
    }
    if (!info.warehouse) {
      alert('⚠ Vui lòng chọn kho xuất.');
      return;
    }
    if (info.reason === 'chuyển kho' && info.warehouse === info.receivingWarehouse) {
      alert('⚠ Kho xuất và kho nhận không thể trùng nhau.');
      return;
    }
    if (items.length === 0) {
      alert('⚠ Vui lòng thêm ít nhất 1 dòng hàng.');
      return;
    }

    setBusy(true);
    try {
      // 1. Create transaction with snapshot of partner info
      const txDate = new Date().toISOString();
      const ref = await addDoc(collection(db, 'organizations', currentOrgId, 'transactions'), {
        orgId: currentOrgId,
        type: 'OUT',
        ...info,
        customerCode: customerObj?.code ?? null,
        customerName: customerObj?.name ?? (info.customer || null),
        carrierCode: carrierObj?.code ?? null,
        carrierName: carrierObj?.name ?? null,
        receivingWarehouseCode: receivingWarehouseObj?.code ?? null,
        receivingWarehouseName: receivingWarehouseObj?.name ?? null,
        items,
        total,
        status: 'PENDING',
        isDisposal: !reasonRules.requiresCustomer && (info.reason === 'hủy hàng' || info.reason === 'hết hạn'),
        isTransfer: info.reason === 'chuyển kho',
        createdBy: user?.uid,
        createdByName: user?.displayName ?? user?.email ?? '',
        createdAt: serverTimestamp(),
        date: txDate,
      });

      // 2. Update inventory: handle both outbound and inbound for transfers
      for (const it of items) {
        if (!it.sku) continue;

        // Decrease inventory at source warehouse
        const sourceInvId = `${it.sku}-${info.warehouse}`;
        const sourceInvRef = doc(db, 'organizations', currentOrgId, 'inventory', sourceInvId);
        const sourceInvSnap = await getDoc(sourceInvRef);
        if (sourceInvSnap.exists()) {
          const existing = sourceInvSnap.data().qty ?? 0;
          await setDoc(sourceInvRef, {
            orgId: currentOrgId,
            qty: Math.max(0, existing - it.qty),
            updatedAt: serverTimestamp(),
            updatedBy: user?.uid,
            lastOutboundAt: serverTimestamp(),
          }, { merge: true });
        }

        // For transfers, increase inventory at receiving warehouse
        if (info.reason === 'chuyển kho' && info.receivingWarehouse) {
          const targetInvId = `${it.sku}-${info.receivingWarehouse}`;
          const targetInvRef = doc(db, 'organizations', currentOrgId, 'inventory', targetInvId);
          const targetInvSnap = await getDoc(targetInvRef);
          
          const existingTarget = targetInvSnap.exists() ? (targetInvSnap.data().qty ?? 0) : 0;
          await setDoc(targetInvRef, {
            orgId: currentOrgId,
            qty: existingTarget + it.qty,
            updatedAt: serverTimestamp(),
            updatedBy: user?.uid,
            lastInboundAt: serverTimestamp(),
          }, { merge: true });
        }
      }

      // 3. Data synchronization based on export type
      let invoiceId: string | null = null;
      let carrierInvoiceId: string | null = null;
      const isSalesExport = info.reason === 'bán hàng';
      const isTransferExport = info.reason === 'chuyển kho';
      const isDisposalExport = info.reason === 'hủy hàng';

      // Create invoice only for sales, not for transfers or disposals
      if (customerObj && reasonRules.requiresCustomer && isSalesExport) {
        try {
          invoiceId = await createSalesInvoiceAndUpdateCustomerDebt({
            orgId: currentOrgId,
            userId: user?.uid ?? '',
            userName: user?.displayName ?? user?.email ?? '',
            transactionId: ref.id,
            invoiceNumber: `HDB-${ref.id.slice(-6).toUpperCase()}`,
            customerCode: customerObj.code,
            customerName: customerObj.name,
            carrierCode: carrierObj?.code,
            carrierName: carrierObj?.name,
            warehouse: info.warehouse,
            items,
            total,
            date: txDate,
          });
        } catch (e) {
          console.warn('Sales invoice / debt sync failed (non-critical):', e);
        }

        // Create CARRIER invoice (shipping cost we owe carrier).
        // Default fee = carrier.basePrice ?? carrier.avgCost; skip if 0/missing.
        const shippingCost = carrierObj?.basePrice ?? carrierObj?.avgCost ?? 0;
        if (carrierObj && shippingCost > 0) {
          try {
            carrierInvoiceId = await createCarrierInvoiceAndUpdateCarrierDebt({
              orgId: currentOrgId,
              userId: user?.uid ?? '',
              userName: user?.displayName ?? user?.email ?? '',
              transactionId: ref.id,
              invoiceNumber: `HDV-${ref.id.slice(-6).toUpperCase()}`,
              carrierCode: carrierObj.code,
              carrierName: carrierObj.name,
              warehouse: info.warehouse,
              shippingCost,
              date: txDate,
            });
          } catch (e) {
            console.warn('Carrier invoice / debt sync failed (non-critical):', e);
          }
        }
      }

      // 4. Additional logging for transfers and disposals
      if (isTransferExport) {
        try {
          // Create transfer log entry
          await addDoc(collection(db, 'organizations', currentOrgId, 'transferLogs'), {
            orgId: currentOrgId,
            transactionId: ref.id,
            sourceWarehouse: info.warehouse,
            receivingWarehouse: info.receivingWarehouse,
            items: items.map(it => ({
              sku: it.sku,
              name: it.name,
              qty: it.qty,
              value: it.qty * it.price
            })),
            totalValue: total,
            transferDate: txDate,
            createdBy: user?.uid,
            createdByName: user?.displayName ?? user?.email ?? '',
            createdAt: serverTimestamp(),
          });
        } catch (e) {
          console.warn('Transfer log creation failed (non-critical):', e);
        }
      }

      if (isDisposalExport) {
        try {
          // Create disposal log entry
          await addDoc(collection(db, 'organizations', currentOrgId, 'disposalLogs'), {
            orgId: currentOrgId,
            transactionId: ref.id,
            reason: info.reason,
            items: items.map(it => ({
              sku: it.sku,
              name: it.name,
              qty: it.qty,
              value: it.qty * it.price
            })),
            totalValue: total,
            disposalDate: txDate,
            createdBy: user?.uid,
            createdByName: user?.displayName ?? user?.email ?? '',
            createdAt: serverTimestamp(),
          });
        } catch (e) {
          console.warn('Disposal log creation failed (non-critical):', e);
        }
      }

      // 5. Audit log — emphasize transfer and disposal reasons
      setSavedId(ref.id);
      const customerLabel = customerObj ? `${customerObj.name} (${customerObj.code})` : (isDisposalExport ? '— (xuất nội bộ)' : info.customer || '—');
      const carrierLabel = carrierObj ? `${carrierObj.name} (${carrierObj.code})` : '—';
      const receivingWarehouseLabel = receivingWarehouseObj ? `${receivingWarehouseObj.name} (${receivingWarehouseObj.code})` : '—';
      
      let auditDetail = `Tạo phiếu xuất #${ref.id.slice(-8).toUpperCase()} — ${items.length} dòng`;
      if (isTransferExport) {
        auditDetail += `, Chuyển: ${info.warehouse} → ${receivingWarehouseLabel}`;
      } else {
        auditDetail += `, KH: ${customerLabel}, Vận chuyển: ${carrierLabel}, kho: ${info.warehouse}`;
      }
      auditDetail += `, lý do: ${info.reason}${invoiceId ? `, HĐ: ${invoiceId.slice(-8).toUpperCase()}` : ''}${carrierInvoiceId ? `, HĐ vận chuyển: ${carrierInvoiceId.slice(-8).toUpperCase()}` : ''}`;

      writeAuditLog(currentOrgId, user!.uid, {
        action: 'CREATE_OUTBOUND',
        detail: auditDetail,
        collectionName: 'transactions',
        docId: ref.id,
        meta: {
          type: 'OUT',
          itemCount: items.length,
          total,
          warehouse: info.warehouse,
          receivingWarehouse: info.receivingWarehouse,
          customerCode: customerObj?.code,
          customerName: customerObj?.name,
          carrierCode: carrierObj?.code ?? (isDisposalExport ? null : undefined),
          carrierName: carrierObj?.name ?? (isDisposalExport ? null : undefined),
          carrierId: carrierObj?.code ?? (isDisposalExport ? null : undefined),
          reason: info.reason,
          strategy: info.strategy,
          isDisposal: isDisposalExport,
          isTransfer: isTransferExport,
          invoiceId,
          carrierInvoiceId,
        },
      });

      if (invoiceId) {
        writeAuditLog(currentOrgId, user!.uid, {
          action: 'CREATE_INVOICE',
          detail: `Tạo HĐ bán #${invoiceId.slice(-8).toUpperCase()} cho KH ${customerObj!.name} — ${formatVND(total)}`,
          collectionName: 'invoices',
          docId: invoiceId,
          meta: { type: 'SALES', partnerCode: customerObj!.code, total },
        });
      }

      if (carrierInvoiceId && carrierObj) {
        const shipFee = carrierObj.basePrice ?? carrierObj.avgCost ?? 0;
        writeAuditLog(currentOrgId, user!.uid, {
          action: 'CREATE_INVOICE',
          detail: `Tạo HĐ vận chuyển #${carrierInvoiceId.slice(-8).toUpperCase()} cho ${carrierObj.name} — ${formatVND(shipFee)}`,
          collectionName: 'invoices',
          docId: carrierInvoiceId,
          meta: { type: 'CARRIER', partnerCode: carrierObj.code, total: shipFee },
        });
      }
    } catch (e) {
      console.error(e);
      alert('Lưu phiếu xuất thất bại.');
    } finally {
      setBusy(false);
    }
  };

  if (savedId) {
    return (
      <div className="page-container max-w-3xl mx-auto space-y-4">
        <div className="bg-success/10 border border-success/30 text-success rounded-lg p-4 flex items-center gap-3 no-print">
          <Check className="h-5 w-5" /> {t('outbound.saved')} #{savedId.slice(-8).toUpperCase()}
        </div>
        <div className="flex gap-2 no-print">
          <button onClick={() => window.print()} className="inline-flex items-center gap-2 h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium">
            <Printer className="h-4 w-4" /> {t('outbound.print')} A5
          </button>
          <button onClick={() => { setSavedId(null); setItems([]); setInfo({ customer: '', carrier: '', warehouse: '', receivingWarehouse: '', reason: 'bán hàng', strategy: 'FEFO', note: '' }); setStep(0); }} className="inline-flex items-center gap-2 h-10 px-4 rounded-md border border-input bg-card text-sm">
            {t('outbound.new')}
          </button>
        </div>
        <ReceiptA5
          title="PHIẾU XUẤT KHO"
          id={savedId}
          info={info}
          items={items.map((it) => ({ sku: it.sku, name: it.name, qty: it.qty, cost: it.price }))}
          total={total}
        />
      </div>
    );
  }

  return (
    <div className="page-container max-w-5xl mx-auto space-y-5">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">{t('outbound.title')}</h1>
        <p className="text-sm text-muted-foreground">FIFO/FEFO hoặc chỉ định serial. Chặn xuất âm.</p>
      </header>

      <ol className="flex items-center gap-2 text-sm">
        {steps.map((s, i) => (
          <li key={s} className="flex items-center gap-2">
            <span className={`h-7 w-7 rounded-full inline-flex items-center justify-center text-xs font-semibold ${i <= step ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>{i + 1}</span>
            <span className={i <= step ? 'font-medium' : 'text-muted-foreground'}>{s}</span>
            {i < steps.length - 1 && <span className="w-6 h-px bg-border mx-1" />}
          </li>
        ))}
      </ol>

      {step === 0 && (
        <div className="bg-card border border-border rounded-lg p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Reason — drives validation */}
          <label className="block md:col-span-2">
            <span className="text-xs font-medium text-foreground/80 mb-1 block">{t('outbound.reasonLabel')} <span className="text-danger">*</span></span>
            <select
              value={info.reason}
              onChange={(e) => setInfo({ ...info, reason: e.target.value })}
              className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
            >
              {OUTBOUND_REASONS.map((r) => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </select>
            <span className="text-[10px] text-muted-foreground mt-0.5 block">
              {reasonRules.requiresCustomer ? t('outbound.customerRequired') : t('outbound.customerOptional')}
              {' · '}
              {reasonRules.requiresCarrier ? t('outbound.carrierRequired') : t('outbound.carrierOptional')}
              {' · '}
              {reasonRules.requiresReceivingWarehouse ? t('outbound.receivingWarehouseRequired') : t('outbound.receivingWarehouseOptional')}
            </span>
          </label>

          {/* Customer — required only for sales */}
          {reasonRules.requiresCustomer && (
            <label className="block">
              <span className="text-xs font-medium text-foreground/80 mb-1 block">
                {t('outbound.customer')} <span className="text-danger">*</span>
              </span>
              <PartnerAutocomplete
                value={info.customer}
                onChange={(v) => setInfo({ ...info, customer: v || '' })}
                placeholder={t('outbound.selectCustomerPlaceholder')}
                filterType="customer"
                required={reasonRules.requiresCustomer}
              />
            </label>
          )}

          {/* Warehouse */}
          <label className="block">
            <span className="text-xs font-medium text-foreground/80 mb-1 block">{t('outbound.outboundWarehouse')} <span className="text-danger">*</span></span>
            {warehouses.length > 0 ? (
              <select value={info.warehouse} onChange={(e) => setInfo({ ...info, warehouse: e.target.value })} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm">
                <option value="">{t('outbound.selectWarehousePlaceholder')}</option>
                {warehouses.filter((w) => w.active).map((w) => <option key={w.id} value={w.code}>{w.name} ({w.code})</option>)}
              </select>
            ) : (
              <input value={info.warehouse} onChange={(e) => setInfo({ ...info, warehouse: e.target.value })} placeholder={t('outbound.enterWarehouseName')} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none" />
            )}
          </label>

          {/* Receiving Warehouse — only for transfers */}
          {reasonRules.requiresReceivingWarehouse && (
            <label className="block">
              <span className="text-xs font-medium text-foreground/80 mb-1 block">
                Kho nhận <span className="text-danger">*</span>
              </span>
              {warehouses.length > 0 ? (
                <select 
                  value={info.receivingWarehouse} 
                  onChange={(e) => setInfo({ ...info, receivingWarehouse: e.target.value })} 
                  className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
                >
                  <option value="">— Chọn kho nhận —</option>
                  {warehouses
                    .filter((w) => w.active && w.code !== info.warehouse) // Exclude source warehouse
                    .map((w) => <option key={w.id} value={w.code}>{w.name} ({w.code})</option>)}
                </select>
              ) : (
                <input 
                  value={info.receivingWarehouse} 
                  onChange={(e) => setInfo({ ...info, receivingWarehouse: e.target.value })} 
                  placeholder="Nhập tên kho nhận" 
                  className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none" 
                />
              )}
            </label>
          )}

          {/* Carrier - Conditional display based on reason */}
          {info.reason !== 'chuyển kho' && (
            <label className="block">
              <span className="text-xs font-medium text-foreground/80 mb-1 block">
                Đơn vị vận chuyển {info.reason === 'bán hàng' && <span className="text-danger">*</span>}
                {info.reason === 'hủy hàng' && <span className="text-muted-foreground"> (tuỳ chọn)</span>}
              </span>
              <CarrierAutocomplete
                value={info.carrier}
                onChange={(v) => setInfo({ ...info, carrier: v || '' })}
                placeholder={info.reason === 'bán hàng' ? 'Chọn carrier từ danh sách' : 'Không bắt buộc'}
                strict={info.reason === 'bán hàng'}
                required={info.reason === 'bán hàng'}
              />
              {info.reason === 'hủy hàng' && (
                <span className="text-[10px] text-muted-foreground mt-0.5 block">
                  Có chọn carrier hoặc bỏ trống đều được
                </span>
              )}
            </label>
          )}

          <Select label="Chiến lược chọn lô" value={info.strategy} options={['FEFO', 'FIFO', 'Manual']} onChange={(v) => setInfo({ ...info, strategy: v })} />
          <Field label="Ghi chú" value={info.note} onChange={(v) => setInfo({ ...info, note: v })} />

          {/* Transfer/Disposal banner */}
          {(info.reason === 'chuyển kho' || info.reason === 'hủy hàng') && (
            <div className="md:col-span-2 bg-warning/10 border border-warning/30 text-warning rounded-md p-3 text-sm flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 mt-0.5 flex-shrink-0" />
              <div>
                {info.reason === 'chuyển kho' ? (
                  <>
                    <b>Chuyển kho nội bộ — không tạo công nợ KH.</b><br />
                    Phiếu sẽ trừ tồn kho ở "{info.warehouse}" và tăng tồn kho ở "{info.receivingWarehouse || 'kho nhận'}". Không tạo hoá đơn bán hàng.
                  </>
                ) : (
                  <>
                    <b>Xuất nội bộ — không tạo công nợ KH.</b><br />
                    Phiếu sẽ trừ tồn kho và ghi audit log với lý do "${info.reason}". Không tạo hoá đơn bán hàng.
                  </>
                )}
              </div>
            </div>
          )}

          <div className="md:col-span-2 flex justify-end">
            <button
              disabled={!canContinueStep0()}
              onClick={() => {
                if (!canContinueStep0()) {
                  // Show specific error message based on what's missing
                  const reasonRules = getReasonRules(info.reason);
                  if (!info.warehouse) {
                    alert('⚠ Vui lòng chọn kho xuất.');
                  } else if (reasonRules.requiresCustomer && (!info.customer || !customerObj)) {
                    alert(`⚠ Lý do "${info.reason}" yêu cầu chọn Khách hàng từ danh sách.`);
                  } else if (info.reason === 'bán hàng' && (!info.carrier || !carrierObj)) {
                    alert(`⚠ Lý do "${info.reason}" yêu cầu chọn Đơn vị vận chuyển.`);
                  } else if (reasonRules.requiresReceivingWarehouse && (!info.receivingWarehouse || !receivingWarehouseObj)) {
                    alert(`⚠ Lý do "${info.reason}" yêu cầu chọn Kho nhận.`);
                  } else if (info.reason === 'chuyển kho' && info.warehouse === info.receivingWarehouse) {
                    alert('⚠ Kho xuất và kho nhận không thể trùng nhau.');
                  } else {
                    alert('⚠ Vui lòng điền đầy đủ thông tin bắt buộc.');
                  }
                  return;
                }
                setStep(1);
              }}
              className="h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50 btn-touch"
            >
              {t('outbound.continue')}
            </button>
          </div>
        </div>
      )}

      {step === 1 && (
        <ItemEditor
          items={items} setItems={setItems}
          onBack={() => setStep(0)} onNext={() => setStep(2)}
          total={total} onOcr={() => setShowOcr(true)}
          warehouse={info.warehouse}
          lookup={lookup} search={search} inventoryQty={inventoryQty}
        />
      )}

      {step === 2 && (
        <div className="bg-card border border-border rounded-lg p-5 space-y-4">
          <div className="flex items-center gap-2 text-warning">
            <AlertTriangle className="h-4 w-4" />
            <span className="text-sm">{t('outbound.stockCheckWarning', { strategy: info.strategy })}</span>
          </div>
          <h2 className="font-semibold">{t('outbound.confirm')}</h2>
          <dl className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
            {reasonRules.requiresReceivingWarehouse ? (
              <>
                <Info label={t('outbound.sourceWarehouse')} value={info.warehouse} />
                <Info label={t('outbound.receivingWarehouse')} value={receivingWarehouseObj ? `${receivingWarehouseObj.name} (${receivingWarehouseObj.code})` : info.receivingWarehouse || '—'} />
              </>
            ) : (
              <>
                <Info label={t('outbound.customer')} value={customerObj ? `${customerObj.name} (${customerObj.code})` : (reasonRules.requiresCustomer ? info.customer || '—' : t('outbound.internalTransfer'))} />
                <Info label={t('outbound.sourceWarehouse')} value={info.warehouse} />
              </>
            )}
            <Info label={t('outbound.carrier')} value={carrierObj ? `${carrierObj.name} (${carrierObj.code})` : '—'} />
            <Info label={t('outbound.reason')} value={info.reason} />
            <Info label={t('outbound.strategy')} value={info.strategy} />
            <Info label={t('outbound.notes')} value={info.note || '—'} />
          </dl>
          <div className="bg-muted/30 rounded-md p-3 text-sm">
            {t('outbound.linesTotal', { lines: items.length, amount: formatVND(total) })}
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setStep(1)} className="h-10 px-3 rounded-md border border-input bg-card text-sm">{t('outbound.back')}</button>
            <button onClick={submit} disabled={busy || !canSubmit()} className="h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50">
              {busy ? t('outbound.saving') : t('outbound.saveReceipt')}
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
            .map((r) => ({ sku: r.sku, name: r.name, qty: r.qty || 1, price: r.cost || 0 }));
          setItems((prev) => [...prev, ...imported]);
          return imported.length;
        }}
      />
    </div>
  );
}

function ItemEditor({ items, setItems, onBack, onNext, total, onOcr, warehouse, lookup, search, inventoryQty }: {
  items: Item[];
  setItems: (fn: (arr: Item[]) => Item[]) => void;
  onBack: () => void; onNext: () => void;
  total: number; onOcr: () => void;
  warehouse: string;
  lookup: (sku: string) => any;
  search: (q: string, options?: { limit?: number }) => Promise<any[]>;
  inventoryQty: (sku: string, wh: string) => number;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const add = () => setItems((arr) => [...arr, { sku: '', name: '', qty: 1, price: 0, unit: '', note: '' }]);
  const update = (i: number, p: Partial<Item>) => setItems((arr) => arr.map((it, idx) => (idx === i ? { ...it, ...p } : it)));
  const remove = (i: number) => setItems((arr) => arr.filter((_, idx) => idx !== i));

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
          price: Number(m.cost) || 0,
          unit: m.unit ?? '',
          note: m.note ?? ''
        };
      }).filter((it) => it.sku);
      setItems((prev) => [...prev, ...imported]);
    } catch { alert('Không đọc được file CSV.'); }
    e.target.value = '';
  };

  return (
    <div className="bg-card border border-border rounded-lg p-5 space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Danh sách hàng xuất</h2>
        <div className="flex gap-2">
          <button onClick={onOcr} className="inline-flex items-center gap-2 h-9 px-3 rounded-md border border-primary/30 bg-primary/5 hover:bg-primary/10 text-primary text-sm font-medium">
            <Camera className="h-4 w-4" /> Chụp ảnh
          </button>
          <button onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-2 h-9 px-3 rounded-md border border-input bg-card text-sm">
            <Upload className="h-4 w-4" /> Import CSV
          </button>
          <input ref={fileRef} type="file" accept=".csv,.txt" className="hidden" onChange={importCSV} />
          <button onClick={add} className="inline-flex items-center gap-2 h-9 px-3 rounded-md bg-primary text-primary-foreground text-sm font-medium">
            <Plus className="h-4 w-4" /> Thêm dòng
          </button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-muted-foreground border-b border-border">
              <th className="py-2 pr-2">SKU</th>
              <th data-lang-key="products_name" className="py-2 pr-2">Tên hàng</th>
              <th className="py-2 pr-2 w-20 text-right">SL</th>
              <th className="py-2 pr-2 w-24 text-right">Tồn</th>
              <th className="py-2 pr-2 w-28 text-right">Đơn giá</th>
              <th className="py-2 pr-2 w-28 text-right">Thành tiền</th>
              <th className="py-2 w-10" />
            </tr>
          </thead>
          <tbody>
            {items.length === 0 && (
              <tr><td colSpan={7} className="text-center py-8 text-muted-foreground">Chưa có dòng. Bấm "Thêm dòng" hoặc quét.</td></tr>
            )}
            {items.map((it, i) => {
              const stock = warehouse && it.sku ? inventoryQty(it.sku, warehouse) : 0;
              return (
                <OutboundRow
                  key={i}
                  item={it}
                  index={i}
                  onUpdate={update}
                  onRemove={remove}
                  warehouse={warehouse}
                  stock={stock}
                  search={search}
                  lookup={lookup}
                  inventoryQty={inventoryQty}
                />
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between border-t border-border pt-3">
        <div className="text-sm text-muted-foreground">Đã thêm: <b className="text-foreground">{formatNumberVN(items.length)}</b> dòng</div>
        <div className="flex items-center gap-3">
          <span className="text-sm">Tổng: <b className="text-primary tabular">{formatVND(total)}</b></span>
          <button data-lang-key="action_back" onClick={onBack} className="h-10 px-3 rounded-md border border-input bg-card text-sm">Quay lại</button>
          <button disabled={items.length === 0} onClick={onNext} className="h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50">Tiếp tục</button>
        </div>
      </div>
      <style>{`.cell{width:100%;height:32px;padding:0 8px;border:1px solid var(--input);border-radius:6px;background:var(--background);font-size:13px}.cell:focus{outline:none;border-color:var(--primary);box-shadow:0 0 0 2px color-mix(in srgb, var(--primary) 25%, transparent)}`}</style>
    </div>
  );
}

function Field({ label, value, onChange, required }: { label: string; value: string; onChange: (v: string) => void; required?: boolean }) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-foreground/80 mb-1 block">{label}{required && <span className="text-danger"> *</span>}</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none" />
    </label>
  );
}
function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: string[] }) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-foreground/80 mb-1 block">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none">
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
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
