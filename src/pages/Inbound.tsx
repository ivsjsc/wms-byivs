import { useRef, useState, type ChangeEvent } from 'react';
import { addDoc, collection, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useLang } from '../contexts/LangContext';
import { Plus, Trash2, ScanLine, Printer, Check, Upload, FileSpreadsheet, Camera } from 'lucide-react';
import { formatVND, formatNumberVN } from '../lib/format';
import { ReceiptA5 } from '../components/ReceiptA5';
import { useWarehouses } from '../lib/useWarehouses';
import { useProducts } from '../lib/useProducts';
import { readFileAsCSV, normalizeHeaders, ITEM_ALIASES, downloadTemplate } from '../lib/csvImport';
import { writeAuditLog } from '../lib/auditLog';
import OcrImportDialog, { type OcrRow } from '../components/OcrImportDialog';
import SkuAutocomplete from '../components/SkuAutocomplete';
import SupplierAutocomplete from '../components/partners/SupplierAutocomplete';

interface Item { sku: string; name: string; qty: number; cost: number; lot?: string; expiry?: string; }

const steps = ['Thông tin', 'Thêm hàng', 'Xác nhận'] as const;

export default function NhapKho() {
  const { currentOrgId, user } = useAuth();
  const { t } = useLang();
  const warehouses = useWarehouses(currentOrgId);
  const { lookup, search } = useProducts(currentOrgId);
  const fileRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [info, setInfo] = useState({ supplier: '', warehouse: '', invoice: '', note: '' });
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [showOcr, setShowOcr] = useState(false);

  const importCSV = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const rows = await readFileAsCSV(file);
      const imported: Item[] = rows.map((row) => {
        const m = normalizeHeaders(row, ITEM_ALIASES);
        return { sku: m.sku ?? '', name: m.name ?? '', qty: Number(m.qty) || 1, cost: Number(m.cost) || 0, lot: m.lot };
      }).filter((it) => it.sku);
      setItems((prev) => [...prev, ...imported]);
    } catch { alert('Không đọc được file CSV.'); }
    e.target.value = '';
  };

  const total = items.reduce((s, it) => s + it.qty * it.cost, 0);

  const addItem = () => setItems((arr) => [...arr, { sku: '', name: '', qty: 1, cost: 0 }]);
  const updateItem = (i: number, patch: Partial<Item>) => setItems((arr) => arr.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));
  const removeItem = (i: number) => setItems((arr) => arr.filter((_, idx) => idx !== i));

  const submit = async () => {
    if (!currentOrgId) return;
    setBusy(true);
    try {
      const ref = await addDoc(collection(db, 'organizations', currentOrgId, 'transactions'), {
        orgId: currentOrgId,
        type: 'IN',
        ...info,
        items,
        total,
        status: 'PENDING',
        createdBy: user?.uid,
        createdByName: user?.displayName ?? user?.email ?? '',
        createdAt: serverTimestamp(),
        date: new Date().toISOString(),
      });

      // Update inventory: add qty for each item — lot+expiry preserved per record
      for (const it of items) {
        if (!it.sku) continue;
        // If lot is specified, use sku-warehouse-lot key to keep lots separate (FEFO requires this)
        const invId = it.lot ? `${it.sku}-${info.warehouse}-${it.lot}` : `${it.sku}-${info.warehouse}`;
        const invRef = doc(db, 'organizations', currentOrgId, 'inventory', invId);
        const invSnap = await getDoc(invRef);
        const existing = invSnap.exists() ? (invSnap.data().qty ?? 0) : 0;
        const payload: any = {
          sku: it.sku,
          name: it.name,
          warehouse: info.warehouse,
          zone: invSnap.exists() ? invSnap.data().zone : 'A1',
          qty: existing + it.qty,
          reorderPoint: invSnap.exists() ? invSnap.data().reorderPoint : 10,
          updatedAt: serverTimestamp(),
          updatedBy: user?.uid,
          lastInboundAt: serverTimestamp(),
        };
        if (it.lot) payload.lot = it.lot;
        if (it.expiry) payload.expiry = it.expiry;
        await setDoc(invRef, payload, { merge: true });
      }

      setSavedId(ref.id);
      writeAuditLog(currentOrgId, user!.uid, {
        action: 'CREATE_INBOUND',
        detail: `Tạo phiếu nhập #${ref.id.slice(-8).toUpperCase()} — ${items.length} dòng, NCC: ${info.supplier}, kho: ${info.warehouse}`,
        collectionName: 'transactions',
        docId: ref.id,
        meta: { type: 'IN', itemCount: items.length, total, warehouse: info.warehouse, supplier: info.supplier },
      });
    } catch (e) {
      console.error(e);
      alert('Lưu phiếu nhập thất bại. Kiểm tra mạng / quyền Firestore.');
    } finally {
      setBusy(false);
    }
  };

  if (savedId) {
    return (
      <div className="page-container max-w-3xl mx-auto space-y-4">
        <div className="bg-success/10 border border-success/30 text-success rounded-lg p-4 flex items-center gap-3 no-print">
          <Check className="h-5 w-5" /> Đã lưu phiếu nhập #{savedId.slice(-8).toUpperCase()}
        </div>
        <div className="flex gap-2 no-print">
          <button onClick={() => window.print()} className="inline-flex items-center gap-2 h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium">
            <Printer className="h-4 w-4" /> In phiếu A5
          </button>
          <button onClick={() => { setSavedId(null); setItems([]); setInfo({ supplier: '', warehouse: '', invoice: '', note: '' }); setStep(0); }} className="inline-flex items-center gap-2 h-10 px-4 rounded-md border border-input bg-card text-sm">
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
          <label className="block">
            <span className="text-xs font-medium text-foreground/80 mb-1 block">{t('inbound.supplier')} <span className="text-danger">*</span></span>
            <SupplierAutocomplete
              value={info.supplier}
              onChange={(v) => setInfo({ ...info, supplier: v || '' })}
              placeholder="Chọn hoặc nhập mới NCC"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-foreground/80 mb-1 block">{t('inbound.warehouse')} <span className="text-danger">*</span></span>
            {warehouses.length > 0 ? (
              <select value={info.warehouse} onChange={(e) => setInfo({ ...info, warehouse: e.target.value })} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm">
                <option value="">— Chọn kho —</option>
                {warehouses.filter((w) => w.active).map((w) => <option key={w.id} value={w.code}>{w.name} ({w.code})</option>)}
              </select>
            ) : (
              <input value={info.warehouse} onChange={(e) => setInfo({ ...info, warehouse: e.target.value })} placeholder="Nhập tên kho (hoặc tạo kho ở Quản trị)" className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none" />
            )}
          </label>
          <Field label="Số hoá đơn" value={info.invoice} onChange={(v) => setInfo({ ...info, invoice: v })} />
          <Field label="Ghi chú" value={info.note} onChange={(v) => setInfo({ ...info, note: v })} />
          <div className="md:col-span-2 flex justify-end">
            <button disabled={!info.supplier || !info.warehouse} onClick={() => setStep(1)} className="h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50 btn-touch">Tiếp tục</button>
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="bg-card border border-border rounded-lg p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Danh sách hàng nhập</h2>
            <div className="flex gap-2">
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
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground border-b border-border">
                  <th className="py-2 pr-2">SKU</th>
                  <th className="py-2 pr-2">Tên hàng</th>
                  <th className="py-2 pr-2 w-20 text-right">SL</th>
                  <th className="py-2 pr-2 w-28 text-right">Giá vốn</th>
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
                          onSelect={(p) => updateItem(i, {
                            sku: p.sku,
                            name: p.name || it.name,
                            cost: p.cost ?? it.cost,
                          })}
                          search={search}
                          lookup={lookup}
                          placeholder="SKU / Tên / Barcode…"
                        />
                        {expiryRequired && (
                          <div className="text-[10px] text-warning mt-0.5">⚠ Yêu cầu HSD</div>
                        )}
                      </td>
                      <td className="py-1 pr-2 align-top"><input className="cell" value={it.name} onChange={(e) => updateItem(i, { name: e.target.value })} /></td>
                      <td className="py-1 pr-2 align-top"><input type="number" min={0} className="cell text-right tabular" value={it.qty} onChange={(e) => updateItem(i, { qty: Number(e.target.value) })} /></td>
                      <td className="py-1 pr-2 align-top"><input type="number" min={0} className="cell text-right tabular" value={it.cost} onChange={(e) => updateItem(i, { cost: Number(e.target.value) })} /></td>
                      <td className="py-1 pr-2 align-top"><input className="cell mono" placeholder="Lot..." value={it.lot ?? ''} onChange={(e) => updateItem(i, { lot: e.target.value })} /></td>
                      <td className="py-1 pr-2 align-top"><input type="date" className={`cell tabular ${missingExpiry ? 'border-warning' : ''}`} value={it.expiry ?? ''} onChange={(e) => updateItem(i, { expiry: e.target.value })} /></td>
                      <td className="py-1 pr-2 text-right tabular font-medium align-top pt-2">{formatVND(it.qty * it.cost)}</td>
                      <td className="py-1 align-top"><button className="text-danger hover:opacity-80 mt-1" onClick={() => removeItem(i)}><Trash2 className="h-4 w-4" /></button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-border pt-3">
            <div className="text-sm text-muted-foreground">Đã thêm: <b className="text-foreground">{formatNumberVN(items.length)}</b> dòng</div>
            <div className="flex items-center gap-3">
              <span className="text-sm">Tổng: <b className="text-primary tabular">{formatVND(total)}</b></span>
              <button onClick={() => setStep(0)} className="h-10 px-3 rounded-md border border-input bg-card text-sm">Quay lại</button>
              <button disabled={items.length === 0} onClick={() => setStep(2)} className="h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50">Tiếp tục</button>
            </div>
          </div>
          <style>{`.cell{width:100%;height:32px;padding:0 8px;border:1px solid var(--input);border-radius:6px;background:var(--background);font-size:13px}.cell:focus{outline:none;border-color:var(--primary);box-shadow:0 0 0 2px color-mix(in srgb, var(--primary) 25%, transparent)}`}</style>
        </div>
      )}

      {step === 2 && (
        <div className="bg-card border border-border rounded-lg p-5 space-y-4">
          <h2 className="font-semibold">Xác nhận</h2>
          <dl className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
            <Info label="Nhà cung cấp" value={info.supplier} />
            <Info label="Kho nhận" value={info.warehouse} />
            <Info label="Hoá đơn" value={info.invoice || '—'} />
            <Info label="Ghi chú" value={info.note || '—'} />
          </dl>
          <div className="bg-muted/30 rounded-md p-3 text-sm">
            <b>{items.length}</b> dòng — Tổng <b className="text-primary tabular">{formatVND(total)}</b>
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setStep(1)} className="h-10 px-3 rounded-md border border-input bg-card text-sm">Quay lại</button>
            <button onClick={submit} disabled={busy} className="h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50">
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

function Field({ label, value, onChange, required }: { label: string; value: string; onChange: (v: string) => void; required?: boolean }) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-foreground/80 mb-1 block">{label}{required && <span className="text-danger"> *</span>}</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none" />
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
