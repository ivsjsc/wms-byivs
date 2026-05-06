import { useEffect, useState } from 'react';
import { collection, getDocs, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useLang } from '../contexts/LangContext';
import { BarChart3, FileSpreadsheet, Calendar, Mail, Download, Loader2, CheckCircle2 } from 'lucide-react';
import { formatDateVN, formatNumberVN, formatVND } from '../lib/format';

interface Txn {
  id: string;
  type?: string;
  date?: string;
  warehouse?: string;
  supplier?: string;
  customer?: string;
  total?: number;
  status?: string;
  items?: { sku: string; name: string; qty: number; cost: number }[];
}

const reports = [
  { key: 'nxt', label: 'Nhập – Xuất – Tồn', desc: 'Tổng hợp theo SKU, theo kỳ' },
  { key: 'value', label: 'Giá trị tồn kho', desc: 'Theo bình quân gia quyền' },
  { key: 'gross', label: 'Lãi gộp theo SKU', desc: 'Tính theo giá vốn FIFO/Bình quân' },
  { key: 'in', label: 'Chi tiết phiếu nhập', desc: 'Toàn bộ phiếu nhập theo kỳ + NCC' },
  { key: 'out', label: 'Chi tiết phiếu xuất', desc: 'Toàn bộ phiếu xuất theo kỳ + KH + Carrier' },
  { key: 'slow', label: 'Hàng chậm luân chuyển', desc: 'Top SKU tồn lâu chưa xuất' },
  { key: 'expiry', label: 'Cảnh báo HSD', desc: 'Lô đã / sắp hết hạn 30/60/90 ngày' },
  { key: 'lowstock', label: 'Tồn dưới định mức', desc: 'SKU dưới Min Stock — cần đặt hàng' },
  { key: 'supplier_debt', label: 'Công nợ NCC', desc: 'Công nợ phải trả theo nhà cung cấp' },
  { key: 'customer_debt', label: 'Công nợ KH', desc: 'Công nợ phải thu theo khách hàng' },
  { key: 'carrier_debt', label: 'Công nợ Vận chuyển', desc: 'Công nợ phải trả theo carrier' },
  { key: 'invoices', label: 'Danh sách hoá đơn', desc: 'HĐ mua + bán theo kỳ, trạng thái thanh toán' },
  { key: 'carrier_perf', label: 'Hiệu suất Carrier', desc: 'Số lô, đúng hạn, hư hỏng theo carrier' },
  { key: 'disposal', label: 'Hủy / Hết hạn', desc: 'Phiếu xuất hủy hàng / hết hạn theo kỳ' },
];

function downloadCSV(filename: string, headers: string[], rows: string[][]) {
  const BOM = '﻿'; // UTF-8 BOM for Excel
  const csvContent = BOM + [headers.join(','), ...rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function BaoCao() {
  const { currentOrgId } = useAuth();
  const { t } = useLang();
  const [from, setFrom] = useState<string>(new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10));
  const [to, setTo] = useState<string>(new Date().toISOString().slice(0, 10));
  const [txns, setTxns] = useState<Txn[]>([]);
  const [loading, setLoading] = useState(false);
  const [exported, setExported] = useState<string | null>(null);

  // Load transactions for the period
  useEffect(() => {
    if (!currentOrgId) return;
    const q = query(
      collection(db, 'organizations', currentOrgId, 'transactions'),
      orderBy('createdAt', 'desc'),
    );
    const unsub = onSnapshot(q, (snap) => {
      const list: Txn[] = [];
      snap.forEach((d) => list.push({ id: d.id, ...(d.data() as any) }));
      setTxns(list);
    });
    return () => unsub();
  }, [currentOrgId]);

  const filteredTxns = txns.filter((t) => {
    if (!t.date) return false;
    const d = t.date.slice(0, 10);
    return d >= from && d <= to;
  });

  const inTxns = filteredTxns.filter((t) => t.type === 'IN');
  const outTxns = filteredTxns.filter((t) => t.type === 'OUT');

  const showExported = (key: string) => {
    setExported(key);
    setTimeout(() => setExported(null), 2000);
  };

  const exportAll = () => {
    const headers = ['Mã phiếu', 'Loại', 'Ngày', 'Kho', 'NCC/KH', 'Số dòng', 'Tổng tiền', 'Trạng thái'];
    const rows = filteredTxns.map((t) => [
      t.id.slice(-8).toUpperCase(),
      t.type === 'IN' ? 'Nhập' : 'Xuất',
      formatDateVN(t.date),
      t.warehouse ?? '',
      t.supplier ?? t.customer ?? '',
      String(t.items?.length ?? 0),
      String(t.total ?? 0),
      t.status ?? '',
    ]);
    downloadCSV(`bao-cao-tong-hop_${from}_${to}.csv`, headers, rows);
    showExported('all');
  };

  const exportReport = async (key: string) => {
    setLoading(true);
    setTimeout(async () => {
      try {
        switch (key) {
          case 'nxt': {
            // NXT summary: aggregate by SKU
            const skuMap = new Map<string, { name: string; nhap: number; xuat: number; nhapVal: number; xuatVal: number }>();
            filteredTxns.forEach((t) => {
              (t.items ?? []).forEach((item) => {
                const prev = skuMap.get(item.sku) ?? { name: item.name, nhap: 0, xuat: 0, nhapVal: 0, xuatVal: 0 };
                if (t.type === 'IN') {
                  prev.nhap += item.qty;
                  prev.nhapVal += item.qty * item.cost;
                } else {
                  prev.xuat += item.qty;
                  prev.xuatVal += item.qty * item.cost;
                }
                prev.name = item.name || prev.name;
                skuMap.set(item.sku, prev);
              });
            });
            const headers = ['SKU', 'Tên hàng', 'SL Nhập', 'GT Nhập', 'SL Xuất', 'GT Xuất', 'Tồn cuối kỳ'];
            const rows = Array.from(skuMap.entries()).map(([sku, d]) => [
              sku, d.name, String(d.nhap), String(d.nhapVal), String(d.xuat), String(d.xuatVal), String(d.nhap - d.xuat),
            ]);
            downloadCSV(`NXT_${from}_${to}.csv`, headers, rows);
            break;
          }
          case 'value': {
            const skuMap = new Map<string, { name: string; qty: number; totalCost: number }>();
            inTxns.forEach((t) => {
              (t.items ?? []).forEach((item) => {
                const prev = skuMap.get(item.sku) ?? { name: item.name, qty: 0, totalCost: 0 };
                prev.qty += item.qty;
                prev.totalCost += item.qty * item.cost;
                prev.name = item.name || prev.name;
                skuMap.set(item.sku, prev);
              });
            });
            const headers = ['SKU', 'Tên hàng', 'Tổng SL nhập', 'Tổng giá vốn', 'Giá BQ'];
            const rows = Array.from(skuMap.entries()).map(([sku, d]) => [
              sku, d.name, String(d.qty), String(d.totalCost), String(d.qty > 0 ? Math.round(d.totalCost / d.qty) : 0),
            ]);
            downloadCSV(`gia-tri-ton-kho_${from}_${to}.csv`, headers, rows);
            break;
          }
          case 'gross': {
            const skuMap = new Map<string, { name: string; nhapQty: number; nhapVal: number; xuatQty: number; xuatVal: number }>();
            filteredTxns.forEach((t) => {
              (t.items ?? []).forEach((item) => {
                const prev = skuMap.get(item.sku) ?? { name: item.name, nhapQty: 0, nhapVal: 0, xuatQty: 0, xuatVal: 0 };
                if (t.type === 'IN') { prev.nhapQty += item.qty; prev.nhapVal += item.qty * item.cost; }
                else { prev.xuatQty += item.qty; prev.xuatVal += item.qty * item.cost; }
                prev.name = item.name || prev.name;
                skuMap.set(item.sku, prev);
              });
            });
            const headers = ['SKU', 'Tên hàng', 'GT Nhập', 'GT Xuất', 'Lãi gộp'];
            const rows = Array.from(skuMap.entries()).map(([sku, d]) => [
              sku, d.name, String(d.nhapVal), String(d.xuatVal), String(d.xuatVal - d.nhapVal),
            ]);
            downloadCSV(`lai-gop-sku_${from}_${to}.csv`, headers, rows);
            break;
          }
          case 'in': {
            const headers = ['Mã phiếu', 'Ngày', 'NCC', 'Kho', 'SKU', 'Tên hàng', 'SL', 'Giá vốn', 'Thành tiền'];
            const rows: string[][] = [];
            inTxns.forEach((t) => {
              (t.items ?? []).forEach((item) => {
                rows.push([
                  t.id.slice(-8).toUpperCase(), formatDateVN(t.date), t.supplier ?? '', t.warehouse ?? '',
                  item.sku, item.name, String(item.qty), String(item.cost), String(item.qty * item.cost),
                ]);
              });
            });
            downloadCSV(`chi-tiet-nhap_${from}_${to}.csv`, headers, rows);
            break;
          }
          case 'out': {
            const headers = ['Mã phiếu', 'Ngày', 'Khách', 'Kho', 'SKU', 'Tên hàng', 'SL', 'Đơn giá', 'Thành tiền'];
            const rows: string[][] = [];
            outTxns.forEach((t) => {
              (t.items ?? []).forEach((item) => {
                rows.push([
                  t.id.slice(-8).toUpperCase(), formatDateVN(t.date), t.customer ?? '', t.warehouse ?? '',
                  item.sku, item.name, String(item.qty), String(item.cost), String(item.qty * item.cost),
                ]);
              });
            });
            downloadCSV(`chi-tiet-xuat_${from}_${to}.csv`, headers, rows);
            break;
          }
          case 'slow': {
            // Items that appeared in IN but never in OUT
            const inSkus = new Map<string, { name: string; qty: number; lastDate: string }>();
            const outSkus = new Set<string>();
            inTxns.forEach((t) => (t.items ?? []).forEach((item) => {
              const prev = inSkus.get(item.sku);
              inSkus.set(item.sku, { name: item.name, qty: (prev?.qty ?? 0) + item.qty, lastDate: t.date ?? prev?.lastDate ?? '' });
            }));
            outTxns.forEach((t) => (t.items ?? []).forEach((item) => outSkus.add(item.sku)));
            const headers = ['SKU', 'Tên hàng', 'SL Nhập', 'Ngày nhập cuối', 'Có xuất?'];
            const rows = Array.from(inSkus.entries())
              .filter(([sku]) => !outSkus.has(sku))
              .map(([sku, d]) => [sku, d.name, String(d.qty), formatDateVN(d.lastDate), 'Chưa xuất']);
            downloadCSV(`hang-cham-luan-chuyen_${from}_${to}.csv`, headers, rows);
            break;
          }
          case 'expiry': {
            // Inventory rows with expiry close to / past due
            const invSnap = await getDocs(collection(db, 'organizations', currentOrgId!, 'inventory'));
            const headers = ['SKU', 'Tên hàng', 'Lô', 'Kho', 'Tồn', 'HSD', 'Số ngày', 'Mức cảnh báo'];
            const rows: string[][] = [];
            invSnap.forEach((d) => {
              const data = d.data() as any;
              if (!data.expiry) return;
              const daysLeft = Math.floor((new Date(data.expiry).getTime() - Date.now()) / 86400000);
              let level = '';
              if (daysLeft < 0) level = 'HẾT HẠN';
              else if (daysLeft <= 30) level = '<30 ngày';
              else if (daysLeft <= 60) level = '<60 ngày';
              else if (daysLeft <= 90) level = '<90 ngày';
              else return;
              rows.push([data.sku ?? d.id, data.name ?? '', data.lot ?? '', data.warehouse ?? '', String(data.qty ?? 0), data.expiry, String(daysLeft), level]);
            });
            downloadCSV(`canh-bao-hsd_${from}_${to}.csv`, headers, rows);
            break;
          }
          case 'lowstock': {
            // Products with qty below minStock
            const prodSnap = await getDocs(collection(db, 'organizations', currentOrgId!, 'products'));
            const headers = ['SKU', 'Tên hàng', 'Tồn', 'Tồn tối thiểu', 'Trạng thái'];
            const rows: string[][] = [];
            prodSnap.forEach((d) => {
              const p = d.data() as any;
              const qty = p.qty ?? 0;
              const min = p.minStock ?? 10;
              if (qty > min) return;
              rows.push([d.id, p.name ?? '', String(qty), String(min), qty <= 0 ? 'HẾT HÀNG' : 'SẮP HẾT']);
            });
            downloadCSV(`ton-duoi-dinh-muc_${from}_${to}.csv`, headers, rows);
            break;
          }
          case 'supplier_debt': {
            const sSnap = await getDocs(collection(db, 'organizations', currentOrgId!, 'suppliers'));
            const headers = ['Mã NCC', 'Tên NCC', 'Tổng nhập', 'Còn nợ', 'Số phiếu', 'Lần nhập gần nhất', 'Trạng thái'];
            const rows: string[][] = [];
            sSnap.forEach((d) => {
              const s = d.data() as any;
              rows.push([s.code ?? d.id, s.name ?? '', String(s.totalPurchase ?? 0), String(s.outstandingDebt ?? 0), String(s.txnCount ?? 0), s.lastPurchaseDate ?? '', s.status ?? '']);
            });
            downloadCSV(`cong-no-ncc_${from}_${to}.csv`, headers, rows);
            break;
          }
          case 'customer_debt': {
            const cSnap = await getDocs(collection(db, 'organizations', currentOrgId!, 'customers'));
            const headers = ['Mã KH', 'Tên KH', 'Loại', 'Hạng', 'Tổng chi', 'Còn nợ', 'Số đơn', 'Đơn TB', 'Trạng thái'];
            const rows: string[][] = [];
            cSnap.forEach((d) => {
              const c = d.data() as any;
              rows.push([c.code ?? d.id, c.name ?? '', c.type ?? '', c.tier ?? '', String(c.totalSpent ?? 0), String(c.outstandingDebt ?? 0), String(c.orderCount ?? 0), String(c.avgOrderValue ?? 0), c.status ?? '']);
            });
            downloadCSV(`cong-no-kh_${from}_${to}.csv`, headers, rows);
            break;
          }
          case 'carrier_debt': {
            const carrSnap = await getDocs(collection(db, 'organizations', currentOrgId!, 'carriers'));
            const headers = ['Mã', 'Tên', 'Tổng phí VC', 'Còn nợ', 'Số lô', '0-30', '31-60', '61-90', '>90', 'Trạng thái'];
            const rows: string[][] = [];
            carrSnap.forEach((d) => {
              const c = d.data() as any;
              rows.push([
                c.code ?? d.id,
                c.name ?? '',
                String(c.totalCost ?? 0),
                String(c.outstandingDebt ?? 0),
                String(c.totalShipments ?? 0),
                String(c.days30 ?? 0),
                String(c.days60 ?? 0),
                String(c.days90 ?? 0),
                String(c.daysOver90 ?? 0),
                c.debtStatus ?? c.status ?? '',
              ]);
            });
            downloadCSV(`cong-no-vc_${from}_${to}.csv`, headers, rows);
            break;
          }
          case 'invoices': {
            const invSnap = await getDocs(collection(db, 'organizations', currentOrgId!, 'invoices'));
            const headers = ['Mã HĐ', 'Số HĐ', 'Loại', 'Đối tác', 'Mã đối tác', 'Tổng', 'Đã trả', 'Còn nợ', 'TT thanh toán', 'Ngày', 'Người tạo'];
            const rows: string[][] = [];
            invSnap.forEach((d) => {
              const inv = d.data() as any;
              const dt = (inv.date ?? '').slice(0, 10);
              if (dt && (dt < from || dt > to)) return;
              rows.push([
                d.id.slice(-8).toUpperCase(),
                inv.invoiceNumber ?? '',
                inv.type === 'PURCHASE' ? 'Mua' : 'Bán',
                inv.partnerName ?? '',
                inv.partnerCode ?? '',
                String(inv.total ?? 0),
                String(inv.paidAmount ?? 0),
                String(inv.outstandingAmount ?? 0),
                inv.paymentStatus ?? '',
                formatDateVN(inv.date),
                inv.createdByName ?? '',
              ]);
            });
            downloadCSV(`danh-sach-hoa-don_${from}_${to}.csv`, headers, rows);
            break;
          }
          case 'carrier_perf': {
            const carrSnap = await getDocs(collection(db, 'organizations', currentOrgId!, 'carriers'));
            const headers = ['Mã', 'Tên', 'Loại DV', 'Số lô', 'Đúng hạn %', 'Hư hỏng %', 'Chi phí TB', 'Số ngày TB', 'Trạng thái'];
            const rows: string[][] = [];
            carrSnap.forEach((d) => {
              const c = d.data() as any;
              rows.push([
                c.code ?? d.id,
                c.name ?? '',
                (c.serviceTypes ?? []).join('|'),
                String(c.totalShipments ?? 0),
                String(((c.onTimeRate ?? 0) * 100).toFixed(1)),
                String(((c.damageRate ?? 0) * 100).toFixed(1)),
                String(c.avgCost ?? 0),
                String(c.avgDeliveryDays ?? 0),
                c.status ?? '',
              ]);
            });
            downloadCSV(`hieu-suat-carrier_${from}_${to}.csv`, headers, rows);
            break;
          }
          case 'disposal': {
            // OUT transactions where reason is hủy/hết hạn/tiêu hao
            const headers = ['Mã phiếu', 'Ngày', 'Lý do', 'Kho', 'Số dòng', 'Tổng giá trị', 'Người tạo'];
            const rows: string[][] = [];
            outTxns.forEach((t: any) => {
              const reason = (t.reason ?? '').toLowerCase();
              if (!reason.includes('hủy') && !reason.includes('hết hạn') && !reason.includes('tiêu hao')) return;
              rows.push([
                t.id.slice(-8).toUpperCase(),
                formatDateVN(t.date),
                t.reason ?? '',
                t.warehouse ?? '',
                String(t.items?.length ?? 0),
                String(t.total ?? 0),
                t.createdByName ?? '',
              ]);
            });
            downloadCSV(`huy-hang-het-han_${from}_${to}.csv`, headers, rows);
            break;
          }
        }
        showExported(key);
      } catch (e) {
        console.error(e);
        alert(t('report.exportFailed'));
      } finally {
        setLoading(false);
      }
    }, 300);
  };

  return (
    <div className="page-container space-y-4">
      <header>
        <h1 className="text-2xl font-bold tracking-tight inline-flex items-center gap-2">
          <BarChart3 className="h-6 w-6 text-primary" /> {t('report.title')}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t('report.subtitle')}
        </p>
      </header>

      {/* Date range + summary */}
      <div className="bg-card border border-border rounded-lg p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <label className="text-xs font-medium text-foreground/80 mb-1 block inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" /> {t('report.fromDate')}
            </label>
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm" />
            <p className="text-[10px] text-muted-foreground mt-1">{formatDateVN(from)}</p>
          </div>
          <div>
            <label className="text-xs font-medium text-foreground/80 mb-1 block inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" /> {t('report.toDate')}
            </label>
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm" />
            <p className="text-[10px] text-muted-foreground mt-1">{formatDateVN(to)}</p>
          </div>
          <div className="md:col-span-2 flex flex-col justify-end">
            <button
              onClick={exportAll}
              className="w-full inline-flex items-center justify-center gap-2 h-10 rounded-md bg-primary text-primary-foreground text-sm font-medium"
            >
              {exported === 'all' ? <><CheckCircle2 className="h-4 w-4" /> {t('report.downloaded')}</> : <><FileSpreadsheet className="h-4 w-4" /> {t('report.exportSummary')}</>}
            </button>
          </div>
        </div>

        {/* Period summary */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-2 border-t border-border text-sm">
          <div>
            <div className="text-[11px] text-muted-foreground">{t('report.receiptsInPeriod')}</div>
            <div className="font-bold tabular">{formatNumberVN(filteredTxns.length)}</div>
          </div>
          <div>
            <div className="text-[11px] text-muted-foreground">{t('report.inboundReceipts')}</div>
            <div className="font-bold tabular text-success">{formatNumberVN(inTxns.length)}</div>
          </div>
          <div>
            <div className="text-[11px] text-muted-foreground">{t('report.outboundReceipts')}</div>
            <div className="font-bold tabular text-warning">{formatNumberVN(outTxns.length)}</div>
          </div>
          <div>
            <div className="text-[11px] text-muted-foreground">{t('report.totalValue')}</div>
            <div className="font-bold tabular">{formatVND(filteredTxns.reduce((s, t) => s + (t.total ?? 0), 0))}</div>
          </div>
        </div>
      </div>

      {/* Report cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[
          { key: 'nxt', label: t('report.inventoryInOut'), desc: t('report.summaryBySku') },
          { key: 'value', label: t('report.inventoryValue'), desc: t('report.byAverageCost') },
          { key: 'gross', label: t('report.grossMargin'), desc: t('report.byFifoAverage') },
          { key: 'in', label: t('report.inboundDetails'), desc: t('report.allInboundPeriod') },
          { key: 'out', label: t('report.outboundDetails'), desc: t('report.allOutboundPeriod') },
          { key: 'slow', label: t('report.slowMoving'), desc: t('report.expiryWarning') },
          { key: 'expiry', label: t('report.expiryWarning'), desc: t('report.expiry30') },
          { key: 'lowstock', label: t('report.lowStock'), desc: t('report.expiry60') },
          { key: 'supplier_debt', label: t('report.supplierDebt') },
          { key: 'customer_debt', label: t('report.customerDebt') },
          { key: 'carrier_debt', label: t('report.carrierDebt') },
          { key: 'invoices', label: t('report.invoices'), desc: t('report.carrierPerformance') },
          { key: 'disposal', label: t('report.disposalByPeriod'), desc: t('report.expiry90') },
        ].map((r) => (
          <div key={r.key} className="bg-card border border-border rounded-lg p-4 hover:shadow-sm transition-shadow flex flex-col">
            <div className="flex-1">
              <h3 className="font-semibold">{r.label}</h3>
              <p className="text-xs text-muted-foreground mt-1">{r.desc}</p>
            </div>
            <div className="flex items-center gap-2 mt-3">
              <button
                onClick={() => exportReport(r.key)}
                disabled={loading}
                className="flex-1 inline-flex items-center justify-center gap-1.5 h-9 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50"
              >
                {exported === r.key ? (
                  <><CheckCircle2 className="h-4 w-4" /> {t('report.downloaded')}</>
                ) : loading ? (
                  <><Loader2 className="h-4 w-4 animate-spin" /> {t('report.exporting')}</>
                ) : (
                  <><Download className="h-4 w-4" /> {t('report.exportSummary')}</>
                )}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
