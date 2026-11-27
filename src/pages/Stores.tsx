import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { collection, doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { Building2, Plus, Store as StoreIcon, ArrowRightLeft, ClipboardCheck, Loader2, CheckCircle2, AlertTriangle } from 'lucide-react';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { createStore } from '../lib/distributionService';
import { formatNumberVN, formatVND } from '../lib/format';
import type { InventoryBalance, Store } from '../types/inventory';

interface ArRow {
  counterpartyType?: string;
  counterpartyId?: string;
  amount?: number;
}

export default function Stores() {
  const { currentOrgId, user } = useAuth();
  const [stores, setStores] = useState<Store[]>([]);
  const [balances, setBalances] = useState<InventoryBalance[]>([]);
  const [arRows, setArRows] = useState<ArRow[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [form, setForm] = useState({
    code: '',
    name: '',
    contractType: 'CONSIGNMENT' as 'CONSIGNMENT' | 'OUTRIGHT',
    creditLimit: '50000000',
    salespersonUid: '',
  });

  useEffect(() => {
    if (!currentOrgId) return;
    const unsubs = [
      onSnapshot(collection(db, 'organizations', currentOrgId, 'stores'), (snap) => {
        setStores(snap.docs.map((d) => ({ ...(d.data() as Store), storeId: d.id })));
      }),
      onSnapshot(collection(db, 'organizations', currentOrgId, 'inventoryBalances'), (snap) => {
        setBalances(snap.docs.map((d) => d.data() as InventoryBalance));
      }),
      onSnapshot(collection(db, 'organizations', currentOrgId, 'arLedger'), (snap) => {
        setArRows(snap.docs.map((d) => d.data() as ArRow));
      }),
    ];
    return () => unsubs.forEach((u) => u());
  }, [currentOrgId]);

  const statsByStore = useMemo(() => {
    const map = new Map<string, { skus: number; qty: number; ar: number }>();
    for (const s of stores) {
      const storeBals = balances.filter((b) => b.locationId === s.locationId && b.physicalQty > 0);
      const qty = storeBals.reduce((sum, b) => sum + (b.physicalQty || 0), 0);
      const ar = arRows
        .filter((a) => a.counterpartyType === 'STORE' && a.counterpartyId === s.storeId)
        .reduce((sum, a) => sum + (a.amount || 0), 0);
      map.set(s.storeId, { skus: storeBals.length, qty, ar });
    }
    return map;
  }, [stores, balances, arRows]);

  const handleCreateStore = async (e: FormEvent) => {
    e.preventDefault();
    if (!currentOrgId || !user?.uid) return;
    const cleanCode = form.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (!cleanCode || !form.name.trim()) {
      setFeedback({ type: 'err', text: 'Vui lòng nhập Mã Store và Tên cửa hàng.' });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      const storeId = `store-${cleanCode.toLowerCase()}`;
      const locationId = `loc-${storeId}`;
      // Create backing STORE location so stockService can validate locationType === 'STORE'
      await setDoc(doc(db, 'organizations', currentOrgId, 'locations', locationId), {
        orgId: currentOrgId,
        locationId,
        code: cleanCode,
        name: form.name.trim(),
        type: 'STORE',
        storeId,
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await createStore(db, {
        orgId: currentOrgId,
        storeId,
        code: cleanCode,
        name: form.name.trim(),
        contractType: form.contractType,
        locationId,
        creditLimit: form.creditLimit.trim() ? Number(form.creditLimit) : undefined,
        salespersonUid: form.salespersonUid.trim() || user.uid,
        status: 'ACTIVE',
      });
      setFeedback({ type: 'ok', text: `Đã tạo cửa hàng ${cleanCode} (${form.name.trim()}) cùng kho ký gửi ${locationId}.` });
      setForm({
        code: '',
        name: '',
        contractType: 'CONSIGNMENT',
        creditLimit: '50000000',
        salespersonUid: '',
      });
      setShowForm(false);
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Không thể tạo cửa hàng.' });
    } finally {
      setSaving(false);
    }
  };

  const totalConsigned = balances
    .filter((b) => b.locationType === 'STORE')
    .reduce((s, b) => s + (b.physicalQty || 0), 0);
  const totalStoreAr = arRows
    .filter((a) => a.counterpartyType === 'STORE')
    .reduce((s, a) => s + (a.amount || 0), 0);

  return (
    <div className="page-container space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold flex items-center gap-2">
            <StoreIcon className="h-5 w-5 text-primary" />
            Quản lý Cửa hàng (Store)
          </h1>
          <p className="text-sm text-muted-foreground">
            Danh sách cửa hàng ký gửi & mua đứt, tồn kho tại điểm bán và công nợ AR theo Store.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/ky-gui" className="btn btn-outline text-xs inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-border hover:bg-muted">
            <ArrowRightLeft className="h-3.5 w-3.5" /> Ký gửi & Điều chuyển
          </Link>
          <Link to="/doi-soat-tuan" className="btn btn-outline text-xs inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-border hover:bg-muted">
            <ClipboardCheck className="h-3.5 w-3.5" /> Đối soát tuần
          </Link>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground hover:opacity-90"
          >
            <Plus className="h-4 w-4" /> Thêm Cửa hàng
          </button>
        </div>
      </div>

      {feedback && (
        <div className={`flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm ${feedback.type === 'ok' ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300' : 'border-red-300 bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-300'}`}>
          {feedback.type === 'ok' ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertTriangle className="h-4 w-4 shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">Tổng số Cửa hàng</div>
          <div className="mt-1 text-2xl font-bold tabular">{formatNumberVN(stores.length)}</div>
          <div className="text-xs text-muted-foreground mt-1">
            {stores.filter((s) => s.contractType === 'CONSIGNMENT').length} ký gửi · {stores.filter((s) => s.contractType === 'OUTRIGHT').length} mua đứt
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">Tồn kho ký gửi tại Store (IVS sở hữu)</div>
          <div className="mt-1 text-2xl font-bold tabular text-primary">{formatNumberVN(totalConsigned)}</div>
          <div className="text-xs text-muted-foreground mt-1">Tổng physicalQty tại các locationType=STORE</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">Tổng Công nợ AR Cửa hàng</div>
          <div className="mt-1 text-2xl font-bold tabular text-amber-600">{formatVND(totalStoreAr)}</div>
          <div className="text-xs text-muted-foreground mt-1">Phát sinh từ bán ký gửi & đối soát khóa kỳ</div>
        </div>
      </div>

      {/* Create Store Form */}
      {showForm && (
        <form onSubmit={handleCreateStore} className="rounded-xl border border-border bg-card p-4 space-y-4">
          <div className="font-medium text-sm flex items-center gap-2">
            <Building2 className="h-4 w-4 text-primary" /> Tạo Cửa hàng mới (tự động tạo Location loại STORE)
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Mã Store *</label>
              <input
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                placeholder="VD: ST01"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Tên Cửa hàng *</label>
              <input
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                placeholder="VD: Store Quận 1 - Nguyễn Trãi"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Loại hợp đồng</label>
              <select
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={form.contractType}
                onChange={(e) => setForm({ ...form, contractType: e.target.value as 'CONSIGNMENT' | 'OUTRIGHT' })}
              >
                <option value="CONSIGNMENT">Ký gửi (CONSIGNMENT)</option>
                <option value="OUTRIGHT">Mua đứt (OUTRIGHT)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Hạn mức công nợ (VND)</label>
              <input
                type="number"
                min={0}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={form.creditLimit}
                onChange={(e) => setForm({ ...form, creditLimit: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">UID Nhân viên phụ trách</label>
              <input
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-mono"
                placeholder="Mặc định: người tạo"
                value={form.salespersonUid}
                onChange={(e) => setForm({ ...form, salespersonUid: e.target.value })}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="px-3 py-2 text-xs rounded-md border border-border">
              Hủy
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-xs font-medium text-primary-foreground disabled:opacity-50"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Lưu Cửa hàng
            </button>
          </div>
        </form>
      )}

      {/* Store Table */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs text-muted-foreground border-b border-border">
              <tr>
                <th className="text-left px-4 py-3">Mã / Store ID</th>
                <th className="text-left px-4 py-3">Tên Cửa hàng</th>
                <th className="text-left px-4 py-3">Hợp đồng</th>
                <th className="text-left px-4 py-3">Location ID</th>
                <th className="text-right px-4 py-3">SKU tồn</th>
                <th className="text-right px-4 py-3">SL ký gửi</th>
                <th className="text-right px-4 py-3">Công nợ AR</th>
                <th className="text-right px-4 py-3">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {stores.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-muted-foreground">
                    Chưa có cửa hàng nào. Nhấn <strong>Thêm Cửa hàng</strong> để khởi tạo điểm bán ký gửi đầu tiên.
                  </td>
                </tr>
              ) : (
                stores.map((s) => {
                  const st = statsByStore.get(s.storeId) ?? { skus: 0, qty: 0, ar: 0 };
                  return (
                    <tr key={s.storeId} className="hover:bg-muted/30">
                      <td className="px-4 py-3">
                        <div className="font-mono font-semibold text-xs">{s.code}</div>
                        <div className="text-[11px] text-muted-foreground">{s.storeId}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium">{s.name}</div>
                        <div className="text-xs text-muted-foreground">{s.creditLimit ? `Hạn mức: ${formatVND(s.creditLimit)}` : s.status}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${s.contractType === 'CONSIGNMENT' ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300' : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'}`}>
                          {s.contractType}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{s.locationId}</td>
                      <td className="px-4 py-3 text-right tabular">{formatNumberVN(st.skus)}</td>
                      <td className="px-4 py-3 text-right tabular font-semibold">{formatNumberVN(st.qty)}</td>
                      <td className="px-4 py-3 text-right tabular font-medium text-amber-600">{formatVND(st.ar)}</td>
                      <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                        <Link to="/ky-gui" className="text-xs text-primary hover:underline">Xuất ký gửi</Link>
                        <Link to="/doi-soat-tuan" className="text-xs text-primary hover:underline">Đối soát</Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
