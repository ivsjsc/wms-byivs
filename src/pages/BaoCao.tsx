import { useState } from 'react';
import { BarChart3, FileSpreadsheet, Calendar, Mail } from 'lucide-react';
import { formatDateVN } from '../lib/format';

const reports = [
  { key: 'nxt', label: 'Nhập – Xuất – Tồn', desc: 'Theo kho / lot / serial' },
  { key: 'value', label: 'Giá trị tồn kho', desc: 'Theo bình quân gia quyền' },
  { key: 'gross', label: 'Lãi gộp theo SKU', desc: 'Tính theo giá vốn FIFO/Bình quân' },
  { key: 'vat', label: 'Thuế GTGT', desc: 'Bảng kê đầu vào / đầu ra theo kỳ' },
  { key: 'slow', label: 'Hàng chậm luân chuyển', desc: 'Top hàng tồn lâu chưa xuất' },
  { key: 'audit', label: 'Nhật ký kiểm toán', desc: 'Bất biến, phục vụ thanh tra thuế' },
];

export default function BaoCao() {
  const [from, setFrom] = useState<string>(new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10));
  const [to, setTo] = useState<string>(new Date().toISOString().slice(0, 10));

  return (
    <div className="p-4 md:p-6 space-y-4">
      <header>
        <h1 className="text-2xl font-bold tracking-tight inline-flex items-center gap-2"><BarChart3 className="h-6 w-6 text-primary" /> Báo cáo</h1>
        <p className="text-sm text-muted-foreground">Export Excel chuẩn kế toán Việt Nam, schedule gửi email.</p>
      </header>

      <div className="bg-card border border-border rounded-lg p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
        <div>
          <label className="text-xs font-medium text-foreground/80 mb-1 block inline-flex items-center gap-1"><Calendar className="h-3.5 w-3.5" /> Từ ngày</label>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm" />
          <p className="text-[10px] text-muted-foreground mt-1">Hiển thị: {formatDateVN(from)}</p>
        </div>
        <div>
          <label className="text-xs font-medium text-foreground/80 mb-1 block inline-flex items-center gap-1"><Calendar className="h-3.5 w-3.5" /> Đến ngày</label>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm" />
          <p className="text-[10px] text-muted-foreground mt-1">Hiển thị: {formatDateVN(to)}</p>
        </div>
        <div className="md:flex md:items-end">
          <button className="w-full inline-flex items-center justify-center gap-2 h-10 rounded-md bg-primary text-primary-foreground text-sm font-medium">
            <FileSpreadsheet className="h-4 w-4" /> Xuất Excel toàn bộ
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {reports.map((r) => (
          <div key={r.key} className="bg-card border border-border rounded-lg p-4 hover:shadow-sm transition-shadow flex flex-col">
            <div className="flex-1">
              <h3 className="font-semibold">{r.label}</h3>
              <p className="text-xs text-muted-foreground mt-1">{r.desc}</p>
            </div>
            <div className="flex items-center gap-2 mt-3">
              <button className="flex-1 inline-flex items-center justify-center gap-1.5 h-9 rounded-md bg-primary text-primary-foreground text-sm font-medium">
                <FileSpreadsheet className="h-4 w-4" /> Xuất
              </button>
              <button className="inline-flex items-center justify-center h-9 px-3 rounded-md border border-input bg-card text-sm" title="Schedule gửi email">
                <Mail className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
