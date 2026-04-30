import { useEffect, useState, type ReactNode } from 'react';
import { Plus, Filter, FileSpreadsheet, Tag, Package } from 'lucide-react';
import { VirtualTable, type VTColumn } from '../components/VirtualTable';
import { useAuth } from '../contexts/AuthContext';
import { collection, onSnapshot, query, orderBy } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { formatNumberVN } from '../lib/format';

interface Product {
  sku: string;
  name: string;
  barcode?: string;
  unit?: string;
  category?: string;
  qty?: number;
  status?: string;
}

export default function HangHoa() {
  const { currentOrgId } = useAuth();
  const [rows, setRows] = useState<Product[]>([]);
  const [filter, setFilter] = useState('');
  const [selected, setSelected] = useState<Product | null>(null);

  useEffect(() => {
    if (!currentOrgId) return;
    const q = query(collection(db, 'organizations', currentOrgId, 'products'), orderBy('sku'));
    const unsub = onSnapshot(q, (snap) => {
      const list: Product[] = [];
      snap.forEach((d) => list.push({ sku: d.id, ...(d.data() as any) }));
      setRows(list);
    }, (err) => console.error('products snapshot', err));
    return () => unsub();
  }, [currentOrgId]);

  const filtered = filter
    ? rows.filter((r) =>
        r.sku.toLowerCase().includes(filter.toLowerCase()) ||
        (r.name?.toLowerCase().includes(filter.toLowerCase())) ||
        (r.barcode?.toLowerCase().includes(filter.toLowerCase())))
    : rows;

  const cols: VTColumn<Product>[] = [
    { key: 'img', header: '', width: 56, render: () => <div className="h-10 w-10 rounded bg-muted flex items-center justify-center text-muted-foreground"><Package className="h-4 w-4" /></div> },
    { key: 'sku', header: 'Mã SKU', width: 140, render: (r) => <span className="mono text-foreground">{r.sku}</span> },
    { key: 'name', header: 'Tên hàng', render: (r) => <span className="font-medium truncate">{r.name ?? '—'}</span> },
    { key: 'barcode', header: 'Barcode', width: 160, render: (r) => <span className="mono text-muted-foreground">{r.barcode ?? '—'}</span> },
    { key: 'unit', header: 'Đơn vị', width: 90, render: (r) => r.unit ?? '—' },
    { key: 'qty', header: 'Tồn', width: 110, align: 'right', render: (r) => <span className="tabular font-medium">{formatNumberVN(r.qty ?? 0)}</span> },
    { key: 'status', header: 'Trạng thái', width: 120, render: (r) => <span className={`tag ${r.status === 'inactive' ? 'tag-muted' : 'tag-success'}`}>{r.status === 'inactive' ? 'Ngưng' : 'Đang bán'}</span> },
  ];

  return (
    <div className="p-4 md:p-6 space-y-4">
      <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Hàng hoá</h1>
          <p className="text-sm text-muted-foreground">CRUD SKU, nhóm, đơn vị quy đổi, lot/serial/HS</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button className="inline-flex items-center gap-2 h-9 px-3 rounded-md border border-input bg-card hover:bg-muted text-sm">
            <FileSpreadsheet className="h-4 w-4" /> Import Excel
          </button>
          <button className="inline-flex items-center gap-2 h-9 px-3 rounded-md border border-input bg-card hover:bg-muted text-sm">
            <Tag className="h-4 w-4" /> In tem
          </button>
          <button className="inline-flex items-center gap-2 h-9 px-3 rounded-md bg-primary text-primary-foreground hover:opacity-90 text-sm font-medium">
            <Plus className="h-4 w-4" /> Thêm SKU
          </button>
        </div>
      </header>

      <div className="flex flex-col md:flex-row gap-2 md:items-center bg-card border border-border rounded-lg p-3">
        <div className="flex-1">
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Tìm SKU, tên, barcode…"
            className="w-full h-9 px-3 rounded-md border border-input bg-background text-sm focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none"
          />
        </div>
        <button className="inline-flex items-center gap-2 h-9 px-3 rounded-md border border-input bg-card text-sm">
          <Filter className="h-4 w-4" /> Lọc
        </button>
      </div>

      <VirtualTable
        rows={filtered}
        columns={cols}
        height="calc(100vh - 260px)"
        getRowKey={(r) => r.sku}
        onRowClick={(r) => setSelected(r)}
        emptyText="Chưa có hàng hoá. Hãy thêm SKU đầu tiên."
      />

      {/* Drawer chi tiết */}
      {selected && (
        <div className="fixed inset-0 z-50 flex">
          <div className="flex-1 bg-black/30" onClick={() => setSelected(null)} />
          <aside className="w-full max-w-md bg-card border-l border-border flex flex-col">
            <div className="p-4 border-b border-border flex items-center justify-between">
              <div>
                <div className="text-xs text-muted-foreground">SKU</div>
                <div className="font-semibold">{selected.sku}</div>
              </div>
              <button onClick={() => setSelected(null)} className="text-muted-foreground hover:text-foreground">✕</button>
            </div>
            <div className="p-4 overflow-auto space-y-3 text-sm">
              <Row label="Tên" value={selected.name ?? '—'} />
              <Row label="Barcode" value={<span className="mono">{selected.barcode ?? '—'}</span>} />
              <Row label="Đơn vị" value={selected.unit ?? '—'} />
              <Row label="Nhóm" value={selected.category ?? '—'} />
              <Row label="Tồn" value={<span className="tabular">{formatNumberVN(selected.qty ?? 0)}</span>} />
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium text-right">{value}</span>
    </div>
  );
}
