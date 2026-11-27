import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import {
  ShoppingCart,
  Plus,
  CheckCircle2,
  Truck,
  Banknote,
  RotateCcw,
  XCircle,
  AlertTriangle,
  Loader2,
  Radio,
} from 'lucide-react';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { assertOnlineForLedgerWrite } from '../lib/networkGuard';
import {
  cancelReservedOrder,
  completeOrderAndPostAr,
  computeExactOrderFinancials,
  confirmAndReserveOrder,
  createOrder,
  processCustomerReturnToQc,
  recordCashReceipt,
  shipReservedOrder,
} from '../lib/commercialService';
import { formatNumberVN, formatVND } from '../lib/format';
import type { Location, OrderChannel, OrderItem, OrderV2, PriceTier } from '../types/inventory';

const CHANNEL_LABELS: Record<OrderChannel, string> = {
  WHOLESALE: 'Đơn Sỉ (B2B)',
  RETAIL: 'Đơn Lẻ (POS/Web)',
  LIVESTREAM: 'Đơn Livestream',
  STORE_OUTRIGHT: 'Store Mua đứt',
};

export default function CommercialOrders() {
  const { currentOrgId, user } = useAuth();
  const [orders, setOrders] = useState<OrderV2[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [channelFilter, setChannelFilter] = useState<'ALL' | OrderChannel>('ALL');
  const [showCreate, setShowCreate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Create order form
  const [channel, setChannel] = useState<OrderChannel>('WHOLESALE');
  const [priceTier, setPriceTier] = useState<PriceTier>('L1');
  const [customerId, setCustomerId] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [sku, setSku] = useState('');
  const [qty, setQty] = useState('1');
  const [unitPrice, setUnitPrice] = useState('300000');
  const [unitCost, setUnitCost] = useState('180000');
  const [discount, setDiscount] = useState('0');
  const [creditLimit, setCreditLimit] = useState('');
  const [sizeConfirmed, setSizeConfirmed] = useState(false);
  const [addressConfirmed, setAddressConfirmed] = useState(false);

  useEffect(() => {
    if (!currentOrgId) return;
    const unsubs = [
      onSnapshot(collection(db, 'organizations', currentOrgId, 'orders'), (snap) => {
        const list = snap.docs
          .map((d) => ({ ...(d.data() as OrderV2), orderId: d.id }))
          .filter((o) => Boolean(o.channel && o.items));
        setOrders(list);
      }),
      onSnapshot(collection(db, 'organizations', currentOrgId, 'locations'), (snap) => {
        setLocations(snap.docs.map((d) => ({ ...(d.data() as Location), locationId: d.id })));
      }),
    ];
    return () => unsubs.forEach((u) => u());
  }, [currentOrgId]);

  const previewFin = useMemo(() => {
    try {
      const q = Number(qty) || 0;
      const p = Number(unitPrice) || 0;
      const d = Number(discount) || 0;
      const c = Number(unitCost) || 0;
      if (q <= 0) return null;
      const item: OrderItem = {
        sku: sku || 'PREVIEW',
        qty: q,
        unitPrice: p,
        discount: d,
        lineTotal: q * p - d,
        unitCostSnapshot: c,
      };
      return computeExactOrderFinancials([item]);
    } catch {
      return null;
    }
  }, [sku, qty, unitPrice, discount, unitCost]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!currentOrgId || !user?.uid) return;
    setBusy(true);
    setMsg(null);
    try {
      // Fail fast before any runTransaction when the device is offline.
      await assertOnlineForLedgerWrite();
      const orderId = `ORD-${channel.slice(0, 3)}-${Date.now()}`;
      const q = Number(qty);
      const p = Number(unitPrice);
      const d = Number(discount) || 0;
      const c = Number(unitCost) || 0;
      await createOrder(db, {
        orgId: currentOrgId,
        orderId,
        orderNo: orderId,
        channel,
        customerId: customerId.trim(),
        priceTier,
        warehouseId,
        items: [{ sku: sku.trim(), qty: q, unitPrice: p, discount: d, lineTotal: q * p - d, unitCostSnapshot: c }],
        sizeConfirmed,
        addressConfirmed,
        creditLimit: creditLimit.trim() ? Number(creditLimit) : undefined,
        createdBy: user.uid,
      });
      setMsg({ type: 'ok', text: `Đã tạo đơn ${orderId} (${CHANNEL_LABELS[channel]}). Trạng thái: PENDING_CONFIRMATION.` });
      setShowCreate(false);
      setSku('');
    } catch (err: any) {
      setMsg({ type: 'err', text: err?.message || 'Tạo đơn thất bại.' });
    } finally {
      setBusy(false);
    }
  };

  const runAction = async (label: string, fn: () => Promise<void>) => {
    setBusy(true);
    setMsg(null);
    try {
      // Fail fast before any runTransaction when the device is offline.
      await assertOnlineForLedgerWrite();
      await fn();
      setMsg({ type: 'ok', text: label });
    } catch (err: any) {
      setMsg({ type: 'err', text: err?.message || 'Thao tác thất bại.' });
    } finally {
      setBusy(false);
    }
  };

  const filtered = orders.filter((o) => channelFilter === 'ALL' || o.channel === channelFilter);

  return (
    <div className="page-container space-y-5">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold flex items-center gap-2">
            <ShoppingCart className="h-5 w-5 text-primary shrink-0" />
            <span>Đơn hàng Đa kênh (Sỉ / Lẻ / Livestream)</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            State machine P3: Giữ tồn nguyên tử (RESERVED) → Xuất bán 1 lần (SHIPPED) → Ghi nhận AR / Thu tiền COD / Trả hàng QC.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center justify-center gap-1.5 rounded-md bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 w-full md:w-auto"
        >
          <Plus className="h-4 w-4" /> Tạo đơn đa kênh
        </button>
      </div>

      {msg && (
        <div className={`flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm ${msg.type === 'ok' ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300' : 'border-red-300 bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-300'}`}>
          {msg.type === 'ok' ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertTriangle className="h-4 w-4 shrink-0" />}
          <span>{msg.text}</span>
        </div>
      )}

      {/* Channel Filter */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:flex md:flex-wrap gap-2">
        {(['ALL', 'WHOLESALE', 'RETAIL', 'LIVESTREAM'] as const).map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setChannelFilter(c)}
            className={`w-full md:w-auto rounded-md px-3 py-1.5 text-xs font-medium ${channelFilter === c ? 'bg-primary text-primary-foreground' : 'bg-muted/60 hover:bg-muted'}`}
          >
            {c === 'ALL' ? `Tất cả (${orders.length})` : `${CHANNEL_LABELS[c]} (${orders.filter((o) => o.channel === c).length})`}
          </button>
        ))}
      </div>

      {/* Create Order Form */}
      {showCreate && (
        <form onSubmit={handleCreate} className="rounded-xl border border-border bg-card p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Kênh bán *</label>
              <select className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={channel} onChange={(e) => setChannel(e.target.value as OrderChannel)}>
                <option value="WHOLESALE">Đơn Sỉ (WHOLESALE)</option>
                <option value="RETAIL">Đơn Lẻ (RETAIL)</option>
                <option value="LIVESTREAM">Đơn Livestream (LIVESTREAM)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Bảng giá</label>
              <select className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={priceTier} onChange={(e) => setPriceTier(e.target.value as PriceTier)}>
                <option value="L1">Giá Sỉ L1</option>
                <option value="L2">Giá Sỉ L2</option>
                <option value="L3">Giá Sỉ L3</option>
                <option value="RETAIL">Giá Lẻ</option>
                <option value="CUSTOM">Giá Thỏa thuận</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Mã Khách hàng *</label>
              <input className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" placeholder="VD: CUST-SI-01" value={customerId} onChange={(e) => setCustomerId(e.target.value)} required />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Kho xuất *</label>
              <select className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} required>
                <option value="">-- Chọn kho --</option>
                {locations.filter((l) => l.isActive !== false).map((l) => <option key={l.locationId} value={l.locationId}>{l.code} — {l.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">SKU *</label>
              <input className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-mono" placeholder="NU-RB012-WHT-38-A" value={sku} onChange={(e) => setSku(e.target.value)} required />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Số lượng *</label>
              <input type="number" min={1} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={qty} onChange={(e) => setQty(e.target.value)} required />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Đơn giá bán (VND)</label>
              <input type="number" min={0} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={unitPrice} onChange={(e) => setUnitPrice(e.target.value)} required />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Giá vốn COGS/đôi (VND)</label>
              <input type="number" min={0} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} required />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Chiết khấu dòng (VND)</label>
              <input type="number" min={0} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={discount} onChange={(e) => setDiscount(e.target.value)} />
            </div>
            {channel === 'WHOLESALE' && (
              <div>
                <label className="block text-xs font-medium mb-1">Hạn mức công nợ (VND, tùy chọn)</label>
                <input type="number" min={0} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" placeholder="VD: 50000000" value={creditLimit} onChange={(e) => setCreditLimit(e.target.value)} />
              </div>
            )}
          </div>

          {channel === 'LIVESTREAM' && (
            <div className="rounded-lg border border-amber-300 bg-amber-50/70 dark:bg-amber-950/30 p-3 flex flex-wrap items-center gap-4 text-xs">
              <span className="font-semibold inline-flex items-center gap-1 text-amber-800 dark:text-amber-300">
                <Radio className="h-3.5 w-3.5" /> Guard Livestream (bắt buộc trước khi giữ tồn):
              </span>
              <label className="inline-flex items-center gap-1.5">
                <input type="checkbox" checked={sizeConfirmed} onChange={(e) => setSizeConfirmed(e.target.checked)} />
                Đã chốt Size
              </label>
              <label className="inline-flex items-center gap-1.5">
                <input type="checkbox" checked={addressConfirmed} onChange={(e) => setAddressConfirmed(e.target.checked)} />
                Đã chốt Địa chỉ & SĐT
              </label>
            </div>
          )}

          {previewFin && (
            <div className="text-xs text-muted-foreground flex flex-wrap gap-4">
              <span>Thành tiền: <strong className="text-foreground">{formatVND(previewFin.totalAmount)}</strong></span>
              <span>COGS chính xác: <strong className="text-foreground">{formatVND(previewFin.cogsTotal)}</strong></span>
              <span>Lãi gộp dự kiến: <strong className="text-emerald-600">{formatVND(previewFin.grossProfit)}</strong></span>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowCreate(false)} className="px-3 py-2 text-xs rounded-md border border-border">Hủy</button>
            <button type="submit" disabled={busy} className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-xs font-medium text-primary-foreground disabled:opacity-50">
              {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Tạo đơn
            </button>
          </div>
        </form>
      )}

      {/* Orders Table */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="w-full overflow-x-auto -mx-2 px-2">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs text-muted-foreground border-b border-border whitespace-nowrap">
              <tr>
                <th className="text-left px-4 py-3">Mã đơn</th>
                <th className="text-left px-4 py-3">Kênh / Giá</th>
                <th className="text-left px-4 py-3">Khách hàng / Kho</th>
                <th className="text-right px-4 py-3">Tổng tiền / COGS</th>
                <th className="text-left px-4 py-3">Trạng thái</th>
                <th className="text-right px-4 py-3">Thao tác P3</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">
                    Chưa có đơn hàng đa kênh V2 nào. Nhấn <strong>Tạo đơn đa kênh</strong> để bắt đầu.
                  </td>
                </tr>
              ) : (
                filtered.map((o) => (
                  <tr key={o.orderId} className="hover:bg-muted/30">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="font-mono text-xs font-semibold">{o.orderNo || o.orderId}</div>
                      <div className="text-[11px] text-muted-foreground">{o.items?.length ?? 0} SKU · {formatNumberVN(o.items?.reduce((s, i) => s + i.qty, 0) ?? 0)} đôi</div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="inline-flex rounded-full bg-primary/10 text-primary px-2 py-0.5 text-[11px] font-medium">
                        {o.channel}
                      </span>
                      <div className="text-[11px] text-muted-foreground mt-0.5">Tier: {o.priceTier}</div>
                    </td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap">
                      <div className="font-medium">{o.customerId}</div>
                      <div className="font-mono text-muted-foreground">{o.warehouseId}</div>
                    </td>
                    <td className="px-4 py-3 text-right tabular text-xs whitespace-nowrap">
                      <div className="font-semibold">{formatVND(o.totalAmount ?? 0)}</div>
                      <div className="text-muted-foreground">COGS: {formatVND(o.cogsTotal ?? 0)}</div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${o.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-800' : o.status === 'CANCELLED' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800'}`}>
                        {o.status}
                      </span>
                      <div className="text-[11px] text-muted-foreground mt-0.5">TT: {o.paymentStatus} ({formatVND(o.paidAmount ?? 0)})</div>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                      {o.status === 'PENDING_CONFIRMATION' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => runAction(`Đã giữ tồn cho đơn ${o.orderNo}`, () => confirmAndReserveOrder(db, {
                            orgId: currentOrgId!,
                            orderId: o.orderId,
                            actorUid: user!.uid,
                            sizeConfirmed: o.sizeConfirmed,
                            addressConfirmed: o.addressConfirmed,
                          }))}
                          className="inline-flex items-center gap-1 rounded bg-blue-600 px-2 py-1 text-xs text-white hover:bg-blue-700"
                        >
                          <CheckCircle2 className="h-3 w-3" /> Giữ tồn
                        </button>
                      )}
                      {o.status === 'RESERVED' && (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => runAction(`Đã xuất bán đơn ${o.orderNo}`, async () => {
                              await shipReservedOrder(db, { orgId: currentOrgId!, orderId: o.orderId, actorUid: user!.uid });
                            })}
                            className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2 py-1 text-xs text-white hover:bg-emerald-700"
                          >
                            <Truck className="h-3 w-3" /> Xuất kho
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => runAction(`Đã hủy & nhả tồn đơn ${o.orderNo}`, () => cancelReservedOrder(db, { orgId: currentOrgId!, orderId: o.orderId, actorUid: user!.uid }))}
                            className="inline-flex items-center gap-1 rounded border border-red-300 px-2 py-1 text-xs text-red-600 hover:bg-red-50"
                          >
                            <XCircle className="h-3 w-3" /> Hủy
                          </button>
                        </>
                      )}
                      {['SHIPPED', 'DELIVERED'].includes(o.status) && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => runAction(`Đã hoàn tất & ghi nhận AR đơn ${o.orderNo}`, async () => {
                            await completeOrderAndPostAr(db, { orgId: currentOrgId!, orderId: o.orderId, actorUid: user!.uid });
                          })}
                          className="inline-flex items-center gap-1 rounded bg-primary px-2 py-1 text-xs text-primary-foreground"
                        >
                          Hoàn tất AR
                        </button>
                      )}
                      {['SHIPPED', 'DELIVERED', 'COMPLETED'].includes(o.status) && o.paymentStatus !== 'PAID' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => runAction(`Đã thu tiền đơn ${o.orderNo}`, () => recordCashReceipt(db, {
                            orgId: currentOrgId!,
                            receiptId: `CASH-${o.orderId}-${Date.now().toString().slice(-4)}`,
                            orderId: o.orderId,
                            counterpartyId: o.customerId,
                            method: o.channel === 'LIVESTREAM' ? 'COD' : 'BANK_TRANSFER',
                            amount: Math.max(1, (o.totalAmount ?? 0) - (o.paidAmount ?? 0)),
                            createdBy: user!.uid,
                          }))}
                          className="inline-flex items-center gap-1 rounded border border-emerald-400 px-2 py-1 text-xs text-emerald-700 hover:bg-emerald-50"
                        >
                          <Banknote className="h-3 w-3" /> Thu tiền
                        </button>
                      )}
                      {['SHIPPED', 'DELIVERED', 'COMPLETED'].includes(o.status) && o.items?.[0] && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => runAction(`Đã trả hàng về kho QC cho đơn ${o.orderNo}`, async () => {
                            await processCustomerReturnToQc(db, {
                              orgId: currentOrgId!,
                              returnId: `RET-${o.orderId}-${Date.now().toString().slice(-4)}`,
                              orderId: o.orderId,
                              sku: o.items[0].sku,
                              qty: 1,
                              unitCost: o.items[0].unitCostSnapshot,
                              createdBy: user!.uid,
                            });
                          })}
                          className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-xs hover:bg-muted"
                        >
                          <RotateCcw className="h-3 w-3" /> Trả QC
                        </button>
                      )}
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
