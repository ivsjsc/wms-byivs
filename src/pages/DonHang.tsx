import { useEffect, useState } from 'react';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { ShoppingCart, RefreshCw, Package, Box, Truck, Plus } from 'lucide-react';
import { VirtualTable, type VTColumn } from '../components/VirtualTable';
import { formatDateTimeVN, formatVND } from '../lib/format';

interface Order {
  id: string;
  source?: string;
  customer?: string;
  total?: number;
  status?: string;
  date?: string;
}

const statusTone: Record<string, string> = {
  NEW: 'tag-info',
  PICKING: 'tag-warning',
  PACKING: 'tag-warning',
  SHIPPED: 'tag-success',
  DONE: 'tag-success',
  CANCELLED: 'tag-danger',
};

const statusLabel: Record<string, string> = {
  NEW: 'Mới',
  PICKING: 'Đang nhặt',
  PACKING: 'Đóng gói',
  SHIPPED: 'Đã giao',
  DONE: 'Hoàn tất',
  CANCELLED: 'Đã huỷ',
};

export default function DonHang() {
  const { currentOrgId } = useAuth();
  const [rows, setRows] = useState<Order[]>([]);
  const [filter, setFilter] = useState<string>('all');

  useEffect(() => {
    if (!currentOrgId) return;
    const q = query(collection(db, 'organizations', currentOrgId, 'orders'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      const list: Order[] = [];
      snap.forEach((d) => list.push({ id: d.id, ...(d.data() as any) }));
      setRows(list);
    });
    return () => unsub();
  }, [currentOrgId]);

  const filtered = rows.filter((r) => filter === 'all' || r.status === filter);

  const cols: VTColumn<Order>[] = [
    { key: 'id', header: 'Mã đơn', width: 120, render: (r) => <span className="mono">#{r.id.slice(-8).toUpperCase()}</span> },
    { key: 'src', header: 'Nguồn', width: 110, render: (r) => <span className="tag tag-info">{r.source ?? 'POS'}</span> },
    { key: 'cust', header: 'Khách hàng', render: (r) => r.customer ?? '—' },
    { key: 'total', header: 'Tổng tiền', width: 130, align: 'right', render: (r) => <span className="tabular font-medium">{formatVND(r.total ?? 0)}</span> },
    { key: 'date', header: 'Ngày', width: 160, render: (r) => formatDateTimeVN(r.date) },
    { key: 'status', header: 'Trạng thái', width: 130, render: (r) => <span className={`tag ${statusTone[r.status ?? ''] ?? 'tag-muted'}`}>{statusLabel[r.status ?? ''] ?? '—'}</span> },
  ];

  return (
    <div className="p-4 md:p-6 space-y-4">
      <header className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight inline-flex items-center gap-2"><ShoppingCart className="h-6 w-6 text-primary" /> Đơn hàng</h1>
          <p className="text-sm text-muted-foreground">Đồng bộ Shopee/Lazada/TikTok/WooCommerce — gom đơn, picking list.</p>
        </div>
        <div className="flex gap-2">
          <button className="inline-flex items-center gap-2 h-9 px-3 rounded-md border border-input bg-card text-sm">
            <RefreshCw className="h-4 w-4" /> Đồng bộ sàn
          </button>
          <button className="inline-flex items-center gap-2 h-9 px-3 rounded-md bg-primary text-primary-foreground text-sm font-medium">
            <Plus className="h-4 w-4" /> Tạo đơn
          </button>
        </div>
      </header>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
        {[
          { k: 'all', label: 'Tất cả', icon: ShoppingCart },
          { k: 'NEW', label: 'Mới', icon: Package },
          { k: 'PICKING', label: 'Đang nhặt', icon: Box },
          { k: 'PACKING', label: 'Đóng gói', icon: Box },
          { k: 'SHIPPED', label: 'Đã giao', icon: Truck },
        ].map(({ k, label, icon: Icon }) => (
          <button
            key={k}
            onClick={() => setFilter(k)}
            className={`p-3 rounded-lg border text-sm flex items-center gap-2 ${filter === k ? 'border-primary bg-primary/10 text-primary font-medium' : 'border-border bg-card hover:bg-muted'}`}
          >
            <Icon className="h-4 w-4" />
            <span className="flex-1 text-left">{label}</span>
            <span className="tabular text-xs text-muted-foreground">{k === 'all' ? rows.length : rows.filter((r) => r.status === k).length}</span>
          </button>
        ))}
      </div>

      <VirtualTable rows={filtered} columns={cols} height="calc(100vh - 320px)" emptyText="Chưa có đơn hàng." />
    </div>
  );
}
