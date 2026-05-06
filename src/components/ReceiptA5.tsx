import { formatDateTimeVN, formatNumberVN, formatVND } from '../lib/format';
import { useAuth } from '../contexts/AuthContext';

interface Item { sku: string; name: string; qty: number; cost: number; lot?: string }

export function ReceiptA5({
  title,
  id,
  info,
  items,
  total,
}: {
  title: string;
  id: string;
  info: { supplier?: string; customer?: string; warehouse?: string; invoice?: string; note?: string };
  items: Item[];
  total: number;
}) {
  const { memberships, currentOrgId, user } = useAuth();
  const org = memberships.find((m) => m.orgId === currentOrgId);
  const code = id.slice(-8).toUpperCase();
  const qrData = `${window.location.origin}/tra-cuu/${id}`;

  return (
    <div className="print-area bg-white text-black p-6 rounded-lg border border-border" style={{ minHeight: '210mm', fontFamily: 'Inter, sans-serif' }}>
      <header className="flex items-start justify-between border-b-2 border-black pb-3">
        <div>
          <div className="text-lg font-bold tracking-wide">{org?.orgName ?? 'TỔ CHỨC'}</div>
          <div className="text-[11px]">MST: ____________________</div>
          <div className="text-[11px]">Địa chỉ: ____________________</div>
        </div>
        <div className="text-right">
          <div className="text-xl font-extrabold">{title}</div>
          <div className="text-[12px]">Số: <b>{code}</b></div>
          <div className="text-[12px]">Ngày: <b>{formatDateTimeVN(new Date())}</b></div>
        </div>
      </header>

      <section className="grid grid-cols-2 gap-3 text-[12px] py-3 border-b border-black/30">
        {info.supplier && <Row label="Nhà cung cấp" value={info.supplier} />}
        {info.customer && <Row label="Khách hàng" value={info.customer} />}
        <Row label="Kho" value={info.warehouse ?? '—'} />
        <Row label="Hoá đơn" value={info.invoice ?? '—'} />
        {info.note && <Row label="Ghi chú" value={info.note} />}
      </section>

      <table className="w-full text-[12px] mt-3">
        <thead>
          <tr className="border-b-2 border-black">
            <th className="text-left py-1.5 w-8">#</th>
            <th className="text-left py-1.5">SKU</th>
            <th data-lang-key="products_name" className="text-left py-1.5">Tên hàng</th>
            <th className="text-right py-1.5 w-16">SL</th>
            <th className="text-right py-1.5 w-28">Đơn giá</th>
            <th className="text-right py-1.5 w-28">Thành tiền</th>
          </tr>
        </thead>
        <tbody>
          {items.map((it, i) => (
            <tr key={i} className="border-b border-black/10">
              <td className="py-1.5">{i + 1}</td>
              <td className="py-1.5 font-mono">{it.sku}</td>
              <td className="py-1.5">{it.name}</td>
              <td className="py-1.5 text-right tabular">{formatNumberVN(it.qty)}</td>
              <td className="py-1.5 text-right tabular">{formatVND(it.cost)}</td>
              <td className="py-1.5 text-right tabular font-semibold">{formatVND(it.qty * it.cost)}</td>
            </tr>
          ))}
          <tr>
            <td colSpan={5} className="py-2 text-right font-semibold">TỔNG CỘNG</td>
            <td className="py-2 text-right font-extrabold tabular">{formatVND(total)}</td>
          </tr>
        </tbody>
      </table>

      <footer className="grid grid-cols-3 gap-4 mt-10 text-[11px]">
        <Sign title="Người lập phiếu" subtitle={user?.email ?? ''} />
        <Sign title="Thủ kho" />
        <Sign title="Người nhận / NCC" />
      </footer>

      <div className="mt-6 flex items-center gap-2 text-[10px] text-black/60">
        <img alt="QR tra cứu" width={64} height={64} src={`https://api.qrserver.com/v1/create-qr-code/?size=128x128&data=${encodeURIComponent(qrData)}`} />
        <div>
          QR tra cứu phiếu trên hệ thống.<br />
          {qrData}
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-black/60">{label}</div>
      <div className="font-medium">{value}</div>
    </div>
  );
}
function Sign({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="text-center">
      <div className="font-semibold">{title}</div>
      <div className="text-black/60 italic">(Ký, ghi rõ họ tên)</div>
      <div className="h-12" />
      {subtitle && <div className="text-[10px] text-black/60">{subtitle}</div>}
    </div>
  );
}
