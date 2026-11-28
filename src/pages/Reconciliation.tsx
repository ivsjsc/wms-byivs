import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import {
  ClipboardCheck,
  Plus,
  Lock,
  Download,
  Printer,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Trash2,
} from 'lucide-react';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { assertOnlineForLedgerWrite } from '../lib/networkGuard';
import {
  calculateReconciliationLines,
  confirmAndLockReconciliation,
  createReconciliation,
  exportReconciliationCsv,
  exportReconciliationHtml,
  type ReconciliationDoc,
  type ReconciliationLineInput,
} from '../lib/distributionService';
import { formatNumberVN, formatVND } from '../lib/format';
import { exportCsvFile, printOrShareHtml } from '../lib/fileExport';
import { isNativePlatform } from '../lib/platform';
import type { Store } from '../types/inventory';

const emptyLine = (): ReconciliationLineInput => ({
  sku: '',
  openingQty: 0,
  receivedQty: 0,
  otherInflowQty: 0,
  actualClosingQty: 0,
  otherOutflowQty: 0,
  declaredSoldQty: 0,
  unitPrice: 350000,
});

export default function Reconciliation() {
  const { currentOrgId, user } = useAuth();
  const [stores, setStores] = useState<Store[]>([]);
  const [recs, setRecs] = useState<ReconciliationDoc[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const today = new Date().toISOString().slice(0, 10);
  const weekAgo = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10);

  const [storeId, setStoreId] = useState('');
  const [periodStart, setPeriodStart] = useState(weekAgo);
  const [periodEnd, setPeriodEnd] = useState(today);
  const [lines, setLines] = useState<ReconciliationLineInput[]>([emptyLine()]);

  useEffect(() => {
    if (!currentOrgId) return;
    const unsubs = [
      onSnapshot(collection(db, 'organizations', currentOrgId, 'stores'), (snap) => {
        setStores(snap.docs.map((d) => ({ ...(d.data() as Store), storeId: d.id })));
      }),
      onSnapshot(collection(db, 'organizations', currentOrgId, 'reconciliations'), (snap) => {
        setRecs(snap.docs.map((d) => ({ ...(d.data() as ReconciliationDoc), recId: d.id })));
      }),
    ];
    return () => unsubs.forEach((u) => u());
  }, [currentOrgId]);

  const preview = useMemo(() => {
    try {
      const valid = lines.filter((l) => l.sku.trim());
      if (valid.length === 0) return null;
      return calculateReconciliationLines(valid);
    } catch {
      return null;
    }
  }, [lines]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!currentOrgId || !user?.uid) return;
    const store = stores.find((s) => s.storeId === storeId);
    if (!store) {
      setMsg({ type: 'err', text: 'Vui lòng chọn Cửa hàng.' });
      return;
    }
    const validLines = lines.filter((l) => l.sku.trim());
    if (validLines.length === 0) {
      setMsg({ type: 'err', text: 'Vui lòng nhập ít nhất 1 dòng SKU.' });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      // Fail fast before any runTransaction when the device is offline.
      await assertOnlineForLedgerWrite();
      const recId = `REC-${store.code}-${periodEnd.replace(/-/g, '')}-${Date.now().toString().slice(-4)}`;
      const created = await createReconciliation(db, {
        orgId: currentOrgId,
        recId,
        storeId: store.storeId,
        locationId: store.locationId,
        periodStart,
        periodEnd,
        lines: validLines,
        createdBy: user.uid,
      });
      setMsg({ type: 'ok', text: `Đã tạo kỳ đối soát ${created.recId} (${created.status}) — Tổng bán: ${created.totalCalculatedSoldQty}, AR dự kiến: ${formatVND(created.totalArGenerated)}.` });
      setShowCreate(false);
      setLines([emptyLine()]);
    } catch (err: any) {
      setMsg({ type: 'err', text: err?.message || 'Tạo kỳ đối soát thất bại.' });
    } finally {
      setBusy(false);
    }
  };

  const handleLock = async (rec: ReconciliationDoc) => {
    if (!currentOrgId || !user?.uid) return;
    if (rec.createdBy === user.uid) {
      setMsg({ type: 'err', text: 'Kiểm soát kép (Dual-control): Người duyệt khóa kỳ phải khác người tạo kỳ đối soát.' });
      return;
    }
    if (!confirm(`Khóa kỳ đối soát ${rec.recId}? Sau khi LOCKED không thể chỉnh sửa và sẽ tự động xuất bán + tạo AR.`)) return;
    setBusy(true);
    setMsg(null);
    try {
      // Fail fast before any runTransaction when the device is offline.
      await assertOnlineForLedgerWrite();
      const res = await confirmAndLockReconciliation(db, {
        orgId: currentOrgId,
        recId: rec.recId,
        actorUid: rec.createdBy,
        approvedBy: user.uid,
      });
      setMsg({ type: 'ok', text: `Đã KHÓA KỲ (LOCKED) ${rec.recId}. Tạo AR: ${formatVND(res.totalArGenerated)} (${res.arEntryId ?? '0'}).` });
    } catch (err: any) {
      setMsg({ type: 'err', text: err?.message || 'Khóa kỳ đối soát thất bại.' });
    } finally {
      setBusy(false);
    }
  };

  // Web: browser download / print window. Android: write to cache + native share sheet.
  const downloadCsv = async (rec: ReconciliationDoc) => {
    try {
      await exportCsvFile(`${rec.recId}.csv`, exportReconciliationCsv(rec), `Đối soát ${rec.recId}`);
    } catch (err: any) {
      setMsg({ type: 'err', text: `Xuất CSV thất bại: ${err?.message || err}` });
    }
  };

  const printHtml = async (rec: ReconciliationDoc) => {
    try {
      await printOrShareHtml(`${rec.recId}.html`, exportReconciliationHtml(rec), `Biên bản đối soát ${rec.recId}`);
    } catch (err: any) {
      setMsg({ type: 'err', text: `Xuất biên bản thất bại: ${err?.message || err}` });
    }
  };

  return (
    <div className="page-container space-y-5">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold flex items-center gap-2">
            <ClipboardCheck className="h-5 w-5 text-primary shrink-0" />
            <span>Đối soát tuần Cửa hàng (Weekly Reconciliation)</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            Công thức chuẩn: <code>Bán = Đầu kỳ + Nhập + Nhập khác − Tồn cuối thực tế − Xuất khác</code>. Khóa kỳ (LOCKED) bất biến.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center justify-center gap-1.5 rounded-md bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 w-full md:w-auto"
        >
          <Plus className="h-4 w-4" /> Tạo kỳ đối soát
        </button>
      </div>

      {msg && (
        <div className={`flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm ${msg.type === 'ok' ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300' : 'border-red-300 bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-300'}`}>
          {msg.type === 'ok' ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertTriangle className="h-4 w-4 shrink-0" />}
          <span>{msg.text}</span>
        </div>
      )}

      {showCreate && (
        <form onSubmit={handleCreate} className="rounded-xl border border-border bg-card p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Cửa hàng *</label>
              <select className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={storeId} onChange={(e) => setStoreId(e.target.value)} required>
                <option value="">-- Chọn Store --</option>
                {stores.map((s) => <option key={s.storeId} value={s.storeId}>{s.code} — {s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Từ ngày *</label>
              <input type="date" className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={periodStart} onChange={(e) => setPeriodStart(e.target.value)} required />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Đến ngày *</label>
              <input type="date" className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)} required />
            </div>
          </div>

          <div className="w-full overflow-x-auto -mx-2 px-2">
            <table className="w-full text-xs">
              <thead className="bg-muted/50 text-muted-foreground whitespace-nowrap">
                <tr>
                  <th className="px-2 py-2 text-left">SKU</th>
                  <th className="px-2 py-2 text-right">Đầu kỳ</th>
                  <th className="px-2 py-2 text-right">Nhập</th>
                  <th className="px-2 py-2 text-right">Tồn cuối</th>
                  <th className="px-2 py-2 text-right">Store khai báo</th>
                  <th className="px-2 py-2 text-right">Đơn giá (VND)</th>
                  <th className="px-2 py-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {lines.map((line, idx) => (
                  <tr key={idx}>
                    <td className="p-1.5">
                      <input className="w-44 rounded border border-input bg-background px-2 py-1 font-mono" placeholder="SKU" value={line.sku} onChange={(e) => setLines(lines.map((l, i) => i === idx ? { ...l, sku: e.target.value } : l))} required />
                    </td>
                    <td className="p-1.5"><input type="number" min={0} className="w-16 text-right rounded border border-input bg-background px-2 py-1" value={line.openingQty} onChange={(e) => setLines(lines.map((l, i) => i === idx ? { ...l, openingQty: Number(e.target.value) } : l))} /></td>
                    <td className="p-1.5"><input type="number" min={0} className="w-16 text-right rounded border border-input bg-background px-2 py-1" value={line.receivedQty} onChange={(e) => setLines(lines.map((l, i) => i === idx ? { ...l, receivedQty: Number(e.target.value) } : l))} /></td>
                    <td className="p-1.5"><input type="number" min={0} className="w-16 text-right rounded border border-input bg-background px-2 py-1" value={line.actualClosingQty} onChange={(e) => setLines(lines.map((l, i) => i === idx ? { ...l, actualClosingQty: Number(e.target.value) } : l))} /></td>
                    <td className="p-1.5"><input type="number" min={0} className="w-16 text-right rounded border border-input bg-background px-2 py-1" value={line.declaredSoldQty} onChange={(e) => setLines(lines.map((l, i) => i === idx ? { ...l, declaredSoldQty: Number(e.target.value) } : l))} /></td>
                    <td className="p-1.5"><input type="number" min={0} className="w-24 text-right rounded border border-input bg-background px-2 py-1" value={line.unitPrice} onChange={(e) => setLines(lines.map((l, i) => i === idx ? { ...l, unitPrice: Number(e.target.value) } : l))} /></td>
                    <td className="p-1.5">
                      {lines.length > 1 && (
                        <button type="button" onClick={() => setLines(lines.filter((_, i) => i !== idx))} className="text-muted-foreground hover:text-danger">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button type="button" onClick={() => setLines([...lines, emptyLine()])} className="text-xs text-primary hover:underline">
              + Thêm dòng SKU
            </button>
            {preview && (
              <div className="text-xs">
                Tổng bán (CT): <strong>{formatNumberVN(preview.totalCalculatedSoldQty)}</strong> · Tổng AR: <strong className="text-amber-600">{formatVND(preview.totalArGenerated)}</strong> · {preview.hasDiscrepancy ? <span className="text-red-600 font-semibold">Có chênh lệch</span> : <span className="text-emerald-600 font-semibold">Khớp</span>}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowCreate(false)} className="px-3 py-2 text-xs rounded-md border border-border">Hủy</button>
            <button type="submit" disabled={busy} className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-xs font-medium text-primary-foreground disabled:opacity-50">
              {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Lưu kỳ đối soát
            </button>
          </div>
        </form>
      )}

      {/* Dual-control notice */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 text-xs bg-muted/40 border border-border rounded-lg px-3 py-2">
        <span className="text-muted-foreground">
          Kiểm soát kép (Dual-control): Tài khoản đang đăng nhập (<span className="font-mono font-medium text-foreground">{user?.email || user?.uid}</span>) sẽ là người duyệt khóa kỳ, phải khác người tạo kỳ đối soát.
        </span>
      </div>

      {/* Reconciliations Table */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="w-full overflow-x-auto -mx-2 px-2">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs text-muted-foreground border-b border-border whitespace-nowrap">
              <tr>
                <th className="text-left px-4 py-3">Mã kỳ</th>
                <th className="text-left px-4 py-3">Cửa hàng</th>
                <th className="text-left px-4 py-3">Kỳ đối soát</th>
                <th className="text-right px-4 py-3">Tổng bán (CT)</th>
                <th className="text-right px-4 py-3">Tổng AR</th>
                <th className="text-left px-4 py-3">Trạng thái</th>
                <th className="text-right px-4 py-3">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {recs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">
                    Chưa có kỳ đối soát nào. Nhấn <strong>Tạo kỳ đối soát</strong> để bắt đầu.
                  </td>
                </tr>
              ) : (
                recs.map((rec) => (
                  <tr key={rec.recId} className="hover:bg-muted/30">
                    <td className="px-4 py-3 font-mono text-xs font-semibold whitespace-nowrap">{rec.recId}</td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap">{rec.storeId}</td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap">{rec.periodStart} → {rec.periodEnd}</td>
                    <td className="px-4 py-3 text-right tabular font-semibold whitespace-nowrap">{formatNumberVN(rec.totalCalculatedSoldQty)}</td>
                    <td className="px-4 py-3 text-right tabular font-medium text-amber-600 whitespace-nowrap">{formatVND(rec.totalArGenerated)}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${rec.status === 'LOCKED' ? 'bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900' : rec.status === 'DISCREPANCY' ? 'bg-red-100 text-red-800' : 'bg-blue-100 text-blue-800'}`}>
                        {rec.status === 'LOCKED' && <Lock className="h-3 w-3" />}
                        {rec.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                      {rec.status !== 'LOCKED' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleLock(rec)}
                          className="inline-flex items-center gap-1 rounded bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
                        >
                          <Lock className="h-3 w-3" /> Khóa kỳ
                        </button>
                      )}
                      <button type="button" onClick={() => downloadCsv(rec)} className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-xs hover:bg-muted">
                        <Download className="h-3 w-3" /> CSV
                      </button>
                      <button type="button" onClick={() => printHtml(rec)} className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-xs hover:bg-muted">
                        <Printer className="h-3 w-3" /> {isNativePlatform() ? 'Chia sẻ' : 'In'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
