import { LineChart, LayoutDashboard, AlertCircle, Package } from "lucide-react";

export default function Dashboard() {
  const kpis: any[] = []; // Hook up to genuine Firestore in production
  const alerts: any[] = []; // Hook up to genuine Firestore in production

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Tổng quan Vận hành</h1>
          <p className="text-sm text-zinc-400">Trạng thái hệ thống theo thời gian thực</p>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.length === 0 ? (
           [1, 2, 3, 4].map((i) => (
             <div key={i} className="bg-zinc-950 rounded-xl p-5 border border-zinc-800 shadow-sm">
               <div className="flex items-center justify-between mb-4">
                 <div className="w-10 h-10 rounded-lg bg-zinc-900 border border-zinc-800/80 flex items-center justify-center text-zinc-500">
                    <Package className="w-5 h-5" />
                 </div>
               </div>
               <p className="text-sm font-medium text-zinc-500 mb-1 tracking-tight">Đang tải cấu hình...</p>
               <p className="text-3xl font-bold tabular-nums text-zinc-700">-</p>
             </div>
           ))
        ) : (
          kpis.map((kpi, i) => (
            <div key={i} className="bg-zinc-950 rounded-xl p-5 border border-zinc-800 shadow-sm">
              <p className="text-sm font-medium text-zinc-400 mb-1">{kpi.label}</p>
              <p className="text-3xl font-bold tabular-nums text-white tracking-tight">{kpi.value}</p>
              <span className={`text-xs font-semibold uppercase tracking-wider ${kpi.colorId === 'up' ? 'text-green-500' : 'text-orange-500'}`}>{kpi.trend}</span>
            </div>
          ))
        )}
      </div>

      {/* Main Grid: Charts + Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Charts (Placeholder) */}
        <div className="lg:col-span-2 bg-zinc-950 rounded-xl p-5 border border-zinc-800 shadow-sm flex flex-col">
          <h2 className="text-lg font-semibold text-white mb-4">Nhập/Xuất 30 ngày (Moving Avg)</h2>
          <div className="flex-1 min-h-[300px] flex flex-col items-center justify-center bg-zinc-900/40 rounded-lg text-zinc-500 border border-zinc-800/50 border-dashed">
            <LineChart className="w-8 h-8 mb-3 opacity-30" />
            <span className="text-sm">Chưa có đủ Activity để khởi tạo biểu đồ.</span>
          </div>
        </div>

        {/* Alerts Sidebar */}
        <div className="bg-zinc-950 rounded-xl p-5 border border-zinc-800 shadow-sm flex flex-col">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-white mb-4 justify-between border-b border-zinc-800/50 pb-3">
             <span>Cảnh báo Action</span>
             <AlertCircle className="w-4 h-4 text-orange-500" />
          </h2>
          <ul className="space-y-3 flex-1">
            {alerts.length === 0 ? (
              <li className="p-6 text-center text-zinc-500 bg-zinc-900/30 rounded-lg border border-zinc-800/30 font-medium text-sm flex h-full items-center justify-center">
                Trạng thái ổn định.
              </li>
            ) : (
              alerts.map((a, i) => (
                <li key={i} className="flex items-start gap-3 p-3.5 rounded-lg bg-zinc-900/60 border border-zinc-800/60 hover:bg-zinc-900 transition-colors">
                  <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 shadow-sm ${a.status === 'danger' ? 'bg-red-500 shadow-red-500/50' : 'bg-orange-500 shadow-orange-500/50'}`} />
                  <span className="text-sm font-medium text-zinc-300 leading-snug">{a.text}</span>
                </li>
              ))
            )}
          </ul>
        </div>
      </div>
    </div>
  );
}
