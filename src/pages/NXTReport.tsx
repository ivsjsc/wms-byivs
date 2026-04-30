import { FileBarChart2, Download, Table2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NXTReport() {
  return (
    <div className="p-4 md:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start gap-4 border-b border-zinc-800 pb-4">
        <div>
           <h1 className="text-2xl font-semibold tracking-tight text-white flex items-center gap-2">
             <FileBarChart2 className="w-6 h-6 text-orange-500" />
             Báo cáo Nhập-Xuất-Tồn (Inventory Report)
           </h1>
           <p className="text-sm text-zinc-400 mt-1">Dữ liệu luân chuyển hàng hoá và trạng thái End-of-Day</p>
        </div>
        <div className="flex gap-3 w-full sm:w-auto">
          <Button variant="outline" className="flex-1 sm:flex-none border-zinc-800 text-zinc-300 bg-zinc-950 hover:bg-zinc-900 hover:text-white shadow-sm">
            <Table2 className="w-4 h-4 mr-2" /> Pivot View
          </Button>
          <Button className="flex-1 sm:flex-none bg-orange-600 hover:bg-orange-700 text-white font-bold tracking-wide uppercase text-xs shadow-sm">
            <Download className="w-4 h-4 mr-2" /> Export CSV
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-5 items-center p-5 bg-zinc-950 border border-zinc-800 rounded-xl shadow-sm">
        <label className="text-sm font-semibold tracking-tight text-zinc-300">Kỳ báo cáo:</label>
        <select className="h-10 px-4 rounded-lg bg-zinc-900 border border-zinc-700 text-white text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/50 shadow-sm font-medium">
          <option>Tháng hiện tại (Current)</option>
          <option>Tháng trước (Last Month)</option>
          <option>YTD (Year-to-Date)</option>
          <option>Tùy chọn Custom...</option>
        </select>
        
        <label className="text-sm font-semibold tracking-tight text-zinc-300 ml-2">Kho (Warehouse Matrix):</label>
        <select className="h-10 px-4 rounded-lg bg-zinc-900 border border-zinc-700 text-white text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/50 shadow-sm font-medium">
          <option>Global (All Warehouses)</option>
          <option>Kho Trung Tâm - Cụm KV1</option>
          <option>Kho Lạnh - Cụm KV2</option>
        </select>
      </div>

      <div className="bg-zinc-950 border border-zinc-800 rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-zinc-300">
            <thead className="bg-zinc-900/80 text-zinc-400 border-b border-zinc-800/80">
              <tr>
                <th className="p-5 font-semibold text-xs tracking-widest uppercase">Mã SKU</th>
                <th className="p-5 font-semibold text-xs tracking-widest uppercase">Tên Cụm Hàng Hóa</th>
                <th className="p-5 font-semibold text-xs tracking-widest uppercase tabular-nums text-right">Tồn Đầu Kỳ</th>
                <th className="p-5 font-semibold text-xs tracking-widest uppercase tabular-nums text-right text-emerald-500/90">Nhập Mới</th>
                <th className="p-5 font-semibold text-xs tracking-widest uppercase tabular-nums text-right text-rose-500/90">Đã Xuất</th>
                <th className="p-5 font-semibold text-xs tracking-widest uppercase tabular-nums text-right text-white">Tồn Cuối Kỳ</th>
              </tr>
            </thead>
             <tbody className="divide-y divide-zinc-800/50">
               <tr>
                 <td colSpan={6} className="p-16 text-center text-zinc-500 border-b border-zinc-800/30 border-dashed bg-zinc-900/10 font-medium">
                   Fetching telemetry and snapshot...
                 </td>
               </tr>
             </tbody>
             <tfoot className="bg-zinc-900 font-semibold border-t-2 border-zinc-700">
               <tr>
                 <td colSpan={2} className="p-5 text-white tracking-widest text-right uppercase text-xs">Total Aggregate</td>
                 <td className="p-5 tabular-nums text-zinc-500 text-right">-</td>
                 <td className="p-5 tabular-nums text-emerald-500 text-right">-</td>
                 <td className="p-5 tabular-nums text-rose-500 text-right">-</td>
                 <td className="p-5 tabular-nums text-white text-right">-</td>
               </tr>
             </tfoot>
          </table>
        </div>
        
        <div className="p-4 flex flex-col md:flex-row justify-between items-center bg-zinc-950 gap-4 text-sm mt-1 border-t border-zinc-800/50">
          <span className="text-zinc-500 font-mono text-xs uppercase tracking-widest">Query Result: 0 Nodes</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" className="h-8 border-zinc-800 text-zinc-500 bg-zinc-900 hover:bg-zinc-800" disabled>Previous Page</Button>
            <Button variant="outline" size="sm" className="h-8 border-zinc-800 text-zinc-500 bg-zinc-900 hover:bg-zinc-800" disabled>Next Page</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
