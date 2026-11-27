import { useEffect, useState, type FormEvent } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import {
  ArrowRightLeft,
  Send,
  ShoppingBag,
  Truck,
  ShieldAlert,
  Loader2,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { assertOnlineForLedgerWrite } from '../lib/networkGuard';
import {
  confirmInTransitReceipt,
  dispatchConsignment,
  dispatchInTransitTransfer,
  processStoreRecallQC,
  recordConsignmentSale,
} from '../lib/distributionService';
import { formatNumberVN, formatVND } from '../lib/format';
import type { InventoryBalance, Location, Store, TransferV2 } from '../types/inventory';

type TabKey = 'consign_out' | 'consign_sale' | 'in_transit' | 'recall_qc';

export default function Consignment() {
  const { currentOrgId, user } = useAuth();
  const [tab, setTab] = useState<TabKey>('consign_out');
  const [stores, setStores] = useState<Store[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [balances, setBalances] = useState<InventoryBalance[]>([]);
  const [transfers, setTransfers] = useState<TransferV2[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Tab 1: Consignment Out
  const [coFrom, setCoFrom] = useState('');
  const [coStoreLoc, setCoStoreLoc] = useState('');
  const [coSku, setCoSku] = useState('');
  const [coQty, setCoQty] = useState('1');
  const [coReason, setCoReason] = useState('');

  // Tab 2: Consignment Sale
  const [csStoreId, setCsStoreId] = useState('');
  const [csSku, setCsSku] = useState('');
  const [csQty, setCsQty] = useState('1');
  const [csPrice, setCsPrice] = useState('350000');

  // Tab 3: In-Transit Transfer
  const [trFrom, setTrFrom] = useState('');
  const [trTo, setTrTo] = useState('');
  const [trSku, setTrSku] = useState('');
  const [trQty, setTrQty] = useState('1');
  const [receiveInputs, setReceiveInputs] = useState<Record<string, string>>({});

  // Tab 4: Store Recall QC
  const [rcStoreLoc, setRcStoreLoc] = useState('');
  const [rcDestLoc, setRcDestLoc] = useState('');
  const [rcSku, setRcSku] = useState('');
  const [rcGood, setRcGood] = useState('0');
  const [rcDamaged, setRcDamaged] = useState('0');
  const [rcLost, setRcLost] = useState('0');
  const [rcApprover, setRcApprover] = useState('approver-manager');

  useEffect(() => {
    if (!currentOrgId) return;
    const unsubs = [
      onSnapshot(collection(db, 'organizations', currentOrgId, 'stores'), (snap) => {
        setStores(snap.docs.map((d) => ({ ...(d.data() as Store), storeId: d.id })));
      }),
      onSnapshot(collection(db, 'organizations', currentOrgId, 'locations'), (snap) => {
        setLocations(snap.docs.map((d) => ({ ...(d.data() as Location), locationId: d.id })));
      }),
      onSnapshot(collection(db, 'organizations', currentOrgId, 'inventoryBalances'), (snap) => {
        setBalances(snap.docs.map((d) => d.data() as InventoryBalance));
      }),
      onSnapshot(collection(db, 'organizations', currentOrgId, 'transfers'), (snap) => {
        setTransfers(snap.docs.map((d) => ({ ...(d.data() as TransferV2), transferId: d.id })));
      }),
    ];
    return () => unsubs.forEach((u) => u());
  }, [currentOrgId]);

  const nonStoreLocs = locations.filter((l) => l.type !== 'STORE' && l.isActive !== false);
  const storeLocs = locations.filter((l) => l.type === 'STORE' && l.isActive !== false);
  const inTransitTransfers = transfers.filter((t) => t.status === 'IN_TRANSIT');

  const handleConsignmentOut = async (e: FormEvent) => {
    e.preventDefault();
    if (!currentOrgId || !user?.uid) return;
    setBusy(true);
    setMsg(null);
    try {
      // Fail fast before any runTransaction when the device is offline.
      await assertOnlineForLedgerWrite();
      const id = `CSG-${Date.now()}`;
      const res = await dispatchConsignment(db, {
        orgId: currentOrgId,
        transferId: id,
        transferNo: id,
        fromLocationId: coFrom,
        storeLocationId: coStoreLoc,
        items: [{ sku: coSku.trim(), qty: Number(coQty) }],
        createdBy: user.uid,
        reason: coReason.trim() || `Xuất ký gửi ${id}`,
      });
      setMsg({ type: 'ok', text: `Đã xuất ký gửi ${res.transferId} (0 doanh thu, 0 AR — IVS giữ sở hữu). Ledger: ${res.ledgerIds.join(', ')}` });
      setCoSku('');
      setCoQty('1');
    } catch (err: any) {
      setMsg({ type: 'err', text: err?.message || 'Xuất ký gửi thất bại.' });
    } finally {
      setBusy(false);
    }
  };

  const handleConsignmentSale = async (e: FormEvent) => {
    e.preventDefault();
    if (!currentOrgId || !user?.uid) return;
    const store = stores.find((s) => s.storeId === csStoreId);
    if (!store) {
      setMsg({ type: 'err', text: 'Vui lòng chọn cửa hàng.' });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      // Fail fast before any runTransaction when the device is offline.
      await assertOnlineForLedgerWrite();
      const saleId = `CSALE-${Date.now()}`;
      const res = await recordConsignmentSale(db, {
        orgId: currentOrgId,
        saleId,
        storeId: store.storeId,
        storeLocationId: store.locationId,
        items: [{ sku: csSku.trim(), qty: Number(csQty), unitPrice: Number(csPrice) }],
        createdBy: user.uid,
      });
      setMsg({ type: 'ok', text: `Đã ghi nhận bán ký gửi ${saleId}: giảm sở hữu IVS & tạo công nợ AR ${formatVND(res.arAmount)} (${res.arEntryId}).` });
      setCsSku('');
    } catch (err: any) {
      setMsg({ type: 'err', text: err?.message || 'Ghi nhận bán ký gửi thất bại.' });
    } finally {
      setBusy(false);
    }
  };

  const handleDispatchTransfer = async (e: FormEvent) => {
    e.preventDefault();
    if (!currentOrgId || !user?.uid) return;
    setBusy(true);
    setMsg(null);
    try {
      // Fail fast before any runTransaction when the device is offline.
      await assertOnlineForLedgerWrite();
      const id = `XFER-${Date.now()}`;
      await dispatchInTransitTransfer(db, {
        orgId: currentOrgId,
        transferId: id,
        transferNo: id,
        type: 'WAREHOUSE_TRANSFER',
        fromLocationId: trFrom,
        toLocationId: trTo,
        items: [{ sku: trSku.trim(), sentQty: Number(trQty) }],
        createdBy: user.uid,
      });
      setMsg({ type: 'ok', text: `Đã xuất điều chuyển ${id} sang trạng thái IN_TRANSIT.` });
      setTrSku('');
    } catch (err: any) {
      setMsg({ type: 'err', text: err?.message || 'Tạo phiếu điều chuyển thất bại.' });
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmReceipt = async (t: TransferV2) => {
    if (!currentOrgId || !user?.uid) return;
    setBusy(true);
    setMsg(null);
    try {
      // Fail fast before any runTransaction when the device is offline.
      await assertOnlineForLedgerWrite();
      const receivedItems = t.items.map((it) => {
        const key = `${t.transferId}__${it.sku}`;
        const raw = receiveInputs[key];
        return { sku: it.sku, receivedQty: raw !== undefined ? Number(raw) : it.sentQty };
      });
      const res = await confirmInTransitReceipt(db, {
        orgId: currentOrgId,
        transferId: t.transferId,
        receivedItems,
        receivedBy: user.uid,
        discrepancyReport: 'Xác nhận nhận hàng tại điểm đích',
      });
      setMsg({ type: 'ok', text: `Phiếu ${t.transferNo} chuyển sang ${res.status}.` });
    } catch (err: any) {
      setMsg({ type: 'err', text: err?.message || 'Xác nhận nhận hàng thất bại.' });
    } finally {
      setBusy(false);
    }
  };

  const handleRecallQC = async (e: FormEvent) => {
    e.preventDefault();
    if (!currentOrgId || !user?.uid) return;
    const good = Number(rcGood) || 0;
    const damaged = Number(rcDamaged) || 0;
    const lost = Number(rcLost) || 0;
    const sentQty = good + damaged + lost;
    setBusy(true);
    setMsg(null);
    try {
      // Fail fast before any runTransaction when the device is offline.
      await assertOnlineForLedgerWrite();
      const id = `RECALL-${Date.now()}`;
      const res = await processStoreRecallQC(db, {
        orgId: currentOrgId,
        transferId: id,
        transferNo: id,
        storeLocationId: rcStoreLoc,
        goodDestinationLocationId: rcDestLoc,
        items: [{ sku: rcSku.trim(), sentQty, qcGoodQty: good, qcDamagedQty: damaged, qcLostQty: lost }],
        createdBy: user.uid,
        approvedBy: rcApprover.trim(),
      });
      setMsg({ type: 'ok', text: `Thu hồi QC ${res.transferId} hoàn tất (${res.status}): GOOD=${good}, DAMAGED=${damaged}, LOST=${lost}.` });
      setRcSku('');
    } catch (err: any) {
      setMsg({ type: 'err', text: err?.message || 'Thu hồi QC thất bại.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page-container space-y-5">
      <div>
        <h1 className="text-xl font-semibold flex items-center gap-2">
          <ArrowRightLeft className="h-5 w-5 text-primary" />
          Ký gửi, Điều chuyển In-Transit & Thu hồi QC
        </h1>
        <p className="text-sm text-muted-foreground">
          Mọi dịch chuyển tồn kho đi qua Stock Ledger bất biến (`stockService.ts`). Xuất ký gửi = 0 Doanh thu / 0 AR.
        </p>
      </div>

      {msg && (
        <div className={`flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm ${msg.type === 'ok' ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300' : 'border-red-300 bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-300'}`}>
          {msg.type === 'ok' ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertTriangle className="h-4 w-4 shrink-0" />}
          <span>{msg.text}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:flex md:flex-wrap gap-2 border-b border-border pb-2">
        {[
          { key: 'consign_out', label: '1. Xuất ký gửi (0 AR)', icon: Send },
          { key: 'consign_sale', label: '2. Khai báo bán Store (AR)', icon: ShoppingBag },
          { key: 'in_transit', label: `3. Điều chuyển In-Transit (${inTransitTransfers.length})`, icon: Truck },
          { key: 'recall_qc', label: '4. Thu hồi & QC (GOOD/DMG/LOST)', icon: ShieldAlert },
        ].map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => { setTab(key as TabKey); setMsg(null); }}
            className={`w-full md:w-auto inline-flex items-center justify-center md:justify-start gap-1.5 rounded-md px-3 py-2 text-xs font-medium transition-colors ${tab === key ? 'bg-primary text-primary-foreground' : 'bg-muted/60 text-foreground hover:bg-muted'}`}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" /> {label}
          </button>
        ))}
      </div>

      {/* Tab 1: Consignment Out */}
      {tab === 'consign_out' && (
        <form onSubmit={handleConsignmentOut} className="rounded-xl border border-border bg-card p-5 space-y-4">
          <div className="text-sm font-semibold">Xuất hàng ký gửi sang Cửa hàng (ownershipDelta = 0)</div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Kho nguồn *</label>
              <select className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={coFrom} onChange={(e) => setCoFrom(e.target.value)} required>
                <option value="">-- Chọn kho nguồn --</option>
                {nonStoreLocs.map((l) => <option key={l.locationId} value={l.locationId}>{l.code} — {l.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Kho Cửa hàng (STORE) *</label>
              <select className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={coStoreLoc} onChange={(e) => setCoStoreLoc(e.target.value)} required>
                <option value="">-- Chọn kho Store --</option>
                {storeLocs.map((l) => <option key={l.locationId} value={l.locationId}>{l.code} — {l.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">SKU *</label>
              <input className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-mono" placeholder="VD: NU-RB012-WHT-38-A" value={coSku} onChange={(e) => setCoSku(e.target.value)} required />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Số lượng *</label>
              <input type="number" min={1} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={coQty} onChange={(e) => setCoQty(e.target.value)} required />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Ghi chú</label>
            <input className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" placeholder="Đợt bổ sung hàng tuần" value={coReason} onChange={(e) => setCoReason(e.target.value)} />
          </div>
          <button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-xs font-medium text-primary-foreground disabled:opacity-50">
            {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Xuất ký gửi
          </button>
        </form>
      )}

      {/* Tab 2: Consignment Sale */}
      {tab === 'consign_sale' && (
        <form onSubmit={handleConsignmentSale} className="rounded-xl border border-border bg-card p-5 space-y-4">
          <div className="text-sm font-semibold">Khai báo Cửa hàng đã bán hàng ký gửi (Giảm sở hữu IVS + Tạo AR)</div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Cửa hàng *</label>
              <select className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={csStoreId} onChange={(e) => setCsStoreId(e.target.value)} required>
                <option value="">-- Chọn cửa hàng --</option>
                {stores.map((s) => <option key={s.storeId} value={s.storeId}>{s.code} — {s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">SKU *</label>
              <input className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-mono" value={csSku} onChange={(e) => setCsSku(e.target.value)} required />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">SL đã bán *</label>
              <input type="number" min={1} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={csQty} onChange={(e) => setCsQty(e.target.value)} required />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Đơn giá chốt AR (VND) *</label>
              <input type="number" min={0} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={csPrice} onChange={(e) => setCsPrice(e.target.value)} required />
            </div>
          </div>
          <button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-xs font-medium text-primary-foreground disabled:opacity-50">
            {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Ghi nhận bán & Tạo công nợ AR
          </button>
        </form>
      )}

      {/* Tab 3: In-Transit Transfer */}
      {tab === 'in_transit' && (
        <div className="space-y-4">
          <form onSubmit={handleDispatchTransfer} className="rounded-xl border border-border bg-card p-5 space-y-4">
            <div className="text-sm font-semibold">Tạo phiếu điều chuyển 2 bước qua kho ảo IN_TRANSIT</div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Từ kho *</label>
                <select className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={trFrom} onChange={(e) => setTrFrom(e.target.value)} required>
                  <option value="">-- Kho xuất --</option>
                  {locations.map((l) => <option key={l.locationId} value={l.locationId}>{l.code} — {l.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Đến kho *</label>
                <select className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={trTo} onChange={(e) => setTrTo(e.target.value)} required>
                  <option value="">-- Kho nhận --</option>
                  {locations.map((l) => <option key={l.locationId} value={l.locationId}>{l.code} — {l.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">SKU *</label>
                <input className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-mono" value={trSku} onChange={(e) => setTrSku(e.target.value)} required />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">SL gửi *</label>
                <input type="number" min={1} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={trQty} onChange={(e) => setTrQty(e.target.value)} required />
              </div>
            </div>
            <button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-xs font-medium text-primary-foreground disabled:opacity-50">
              {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Xuất đi (IN_TRANSIT)
            </button>
          </form>

          <div className="rounded-xl border border-border bg-card p-4 space-y-3">
            <div className="text-sm font-semibold">Phiếu đang vận chuyển (IN_TRANSIT) — Xác nhận thực nhận / Chênh lệch</div>
            {inTransitTransfers.length === 0 ? (
              <div className="text-xs text-muted-foreground py-4">Không có phiếu nào đang vận chuyển.</div>
            ) : (
              inTransitTransfers.map((t) => (
                <div key={t.transferId} className="rounded-lg border border-border p-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="font-mono text-xs font-semibold">{t.transferNo} · {t.fromLocationId} → {t.toLocationId}</div>
                    <div className="flex flex-wrap gap-2">
                      {t.items.map((it) => {
                        const key = `${t.transferId}__${it.sku}`;
                        return (
                          <div key={it.sku} className="inline-flex items-center gap-1.5 text-xs bg-muted/50 px-2 py-1 rounded">
                            <span className="font-mono">{it.sku}</span>
                            <span className="text-muted-foreground">Gửi: {it.sentQty} | Nhận:</span>
                            <input
                              type="number"
                              min={0}
                              max={it.sentQty}
                              className="w-16 rounded border border-input bg-background px-1.5 py-0.5 text-xs"
                              value={receiveInputs[key] ?? String(it.sentQty)}
                              onChange={(e) => setReceiveInputs({ ...receiveInputs, [key]: e.target.value })}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleConfirmReceipt(t)}
                    className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    Xác nhận nhận hàng
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Tab 4: Recall QC */}
      {tab === 'recall_qc' && (
        <form onSubmit={handleRecallQC} className="rounded-xl border border-border bg-card p-5 space-y-4">
          <div className="text-sm font-semibold">Thu hồi hàng từ Store & Phân loại QC (GOOD / DAMAGED / LOST)</div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Từ Kho Store *</label>
              <select className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={rcStoreLoc} onChange={(e) => setRcStoreLoc(e.target.value)} required>
                <option value="">-- Chọn kho Store --</option>
                {storeLocs.map((l) => <option key={l.locationId} value={l.locationId}>{l.code} — {l.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Kho nhận hàng GOOD *</label>
              <select className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={rcDestLoc} onChange={(e) => setRcDestLoc(e.target.value)} required>
                <option value="">-- Chọn kho chính --</option>
                {nonStoreLocs.map((l) => <option key={l.locationId} value={l.locationId}>{l.code} — {l.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">SKU *</label>
              <input className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-mono" value={rcSku} onChange={(e) => setRcSku(e.target.value)} required />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">SL Đạt chuẩn (GOOD)</label>
              <input type="number" min={0} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={rcGood} onChange={(e) => setRcGood(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">SL Lỗi/Hư (DAMAGED → kho DAMAGED)</label>
              <input type="number" min={0} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={rcDamaged} onChange={(e) => setRcDamaged(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">SL Thất thoát (LOST → ownership -1)</label>
              <input type="number" min={0} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={rcLost} onChange={(e) => setRcLost(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Người duyệt QC (phải khác người tạo) *</label>
              <input className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-mono" value={rcApprover} onChange={(e) => setRcApprover(e.target.value)} required />
            </div>
          </div>
          <div className="text-xs text-muted-foreground">
            Tổng thu hồi: <strong>{(Number(rcGood) || 0) + (Number(rcDamaged) || 0) + (Number(rcLost) || 0)}</strong> đôi (bảo toàn 100% số lượng).
          </div>
          <button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-xs font-medium text-primary-foreground disabled:opacity-50">
            {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Ghi nhận Thu hồi QC
          </button>
        </form>
      )}

      {/* Live Balances & Recent Transfers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="min-w-0 rounded-xl border border-border bg-card p-4">
          <div className="text-sm font-semibold mb-3">Tồn kho Store / In-Transit / Damaged (P1 Balances)</div>
          <div className="w-full overflow-x-auto -mx-2 px-2">
            <table className="w-full text-xs">
              <thead className="bg-muted/50 text-muted-foreground whitespace-nowrap">
                <tr>
                  <th className="text-left px-3 py-2">SKU</th>
                  <th className="text-left px-3 py-2">Vị trí</th>
                  <th className="text-left px-3 py-2">Loại</th>
                  <th className="text-right px-3 py-2">Thực tồn</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {balances.filter((b) => ['STORE', 'IN_TRANSIT', 'DAMAGED', 'QC'].includes(b.locationType) && b.physicalQty > 0).slice(0, 15).map((b) => (
                  <tr key={`${b.sku}__${b.locationId}`}>
                    <td className="px-3 py-2 font-mono whitespace-nowrap">{b.sku}</td>
                    <td className="px-3 py-2 font-mono text-muted-foreground whitespace-nowrap">{b.locationId}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{b.locationType}</td>
                    <td className="px-3 py-2 text-right font-semibold tabular whitespace-nowrap">{formatNumberVN(b.physicalQty)}</td>
                  </tr>
                ))}
                {balances.filter((b) => ['STORE', 'IN_TRANSIT', 'DAMAGED', 'QC'].includes(b.locationType) && b.physicalQty > 0).length === 0 && (
                  <tr><td colSpan={4} className="px-3 py-6 text-center text-muted-foreground">Chưa có tồn kho Store / In-Transit / QC.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="min-w-0 rounded-xl border border-border bg-card p-4">
          <div className="text-sm font-semibold mb-3">Lịch sử Phiếu Ký gửi & Điều chuyển ({transfers.length})</div>
          <div className="w-full overflow-x-auto -mx-2 px-2">
            <table className="w-full text-xs">
              <thead className="bg-muted/50 text-muted-foreground whitespace-nowrap">
                <tr>
                  <th className="text-left px-3 py-2">Mã phiếu</th>
                  <th className="text-left px-3 py-2">Loại</th>
                  <th className="text-left px-3 py-2">Tuyến</th>
                  <th className="text-left px-3 py-2">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {transfers.slice(0, 15).map((t) => (
                  <tr key={t.transferId}>
                    <td className="px-3 py-2 font-mono font-medium whitespace-nowrap">{t.transferNo || t.transferId}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{t.type}</td>
                    <td className="px-3 py-2 font-mono text-muted-foreground whitespace-nowrap">{t.fromLocationId} → {t.toLocationId}</td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${t.status === 'RECEIVED' ? 'bg-emerald-100 text-emerald-800' : t.status === 'DISCREPANCY' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800'}`}>
                        {t.status}
                      </span>
                    </td>
                  </tr>
                ))}
                {transfers.length === 0 && (
                  <tr><td colSpan={4} className="px-3 py-6 text-center text-muted-foreground">Chưa có phiếu điều chuyển nào.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
