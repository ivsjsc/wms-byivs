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
  { key: 'nxt', label: 'Nhập – Xuất – Tồn', desc: 'Tổng hợp theo kho, theo kỳ' },
  { key: 'value', label: 'Giá trị tồn kho', desc: 'Theo bình quân gia quyền' },
  { key: 'gross', label: 'Lãi gộp theo SKU', desc: 'Tính theo giá vốn FIFO/Bình quân' },
  { key: 'in', label: 'Chi tiết phiếu nhập', desc: 'Danh sách toàn bộ phiếu nhập theo kỳ' },
  { key: 'out', label: 'Chi tiết phiếu xuất', desc: 'Danh sách toàn bộ phiếu xuất theo kỳ' },
  { key: 'slow', label: 'Hàng chậm luân chuyển', desc: 'Top hàng tồn lâu chưa xuất' },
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

  const exportReport = (key: string) => {
    setLoading(true);
    setTimeout(() => {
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
        }
        showExported(key);
      } catch (e) {
        console.error(e);
        alert('Xuất báo cáo thất bại.');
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
          CSV — Excel / Google Sheets
        </p>
      </header>

      {/* Date range + summary */}
      <div className="bg-card border border-border rounded-lg p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <label className="text-xs font-medium text-foreground/80 mb-1 block inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" /> {t('report.from')}
            </label>
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm" />
            <p className="text-[10px] text-muted-foreground mt-1">{formatDateVN(from)}</p>
          </div>
          <div>
            <label className="text-xs font-medium text-foreground/80 mb-1 block inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" /> {t('report.to')}
            </label>
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm" />
            <p className="text-[10px] text-muted-foreground mt-1">{formatDateVN(to)}</p>
          </div>
          <div className="md:col-span-2 flex flex-col justify-end">
            <button
              onClick={exportAll}
              className="w-full inline-flex items-center justify-center gap-2 h-10 rounded-md bg-primary text-primary-foreground text-sm font-medium"
            >
              {exported === 'all' ? <><CheckCircle2 className="h-4 w-4" /> Đã tải!</> : <><FileSpreadsheet className="h-4 w-4" /> Xuất tổng hợp CSV</>}
            </button>
          </div>
        </div>

        {/* Period summary */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-2 border-t border-border text-sm">
          <div>
            <div className="text-[11px] text-muted-foreground">Phiếu trong kỳ</div>
            <div className="font-bold tabular">{formatNumberVN(filteredTxns.length)}</div>
          </div>
          <div>
            <div className="text-[11px] text-muted-foreground">Phiếu nhập</div>
            <div className="font-bold tabular text-success">{formatNumberVN(inTxns.length)}</div>
          </div>
          <div>
            <div className="text-[11px] text-muted-foreground">Phiếu xuất</div>
            <div className="font-bold tabular text-warning">{formatNumberVN(outTxns.length)}</div>
          </div>
          <div>
            <div className="text-[11px] text-muted-foreground">Tổng giá trị</div>
            <div className="font-bold tabular">{formatVND(filteredTxns.reduce((s, t) => s + (t.total ?? 0), 0))}</div>
          </div>
        </div>
      </div>

      {/* Report cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {reports.map((r) => (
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
                  <><CheckCircle2 className="h-4 w-4" /> Đã tải!</>
                ) : loading ? (
                  <><Loader2 className="h-4 w-4 animate-spin" /> Đang xuất…</>
                ) : (
                  <><Download className="h-4 w-4" /> Xuất CSV</>
                )}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
