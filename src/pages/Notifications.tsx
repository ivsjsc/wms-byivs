import { Bell, Search, Filter } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function Notifications() {
  const notifications: any[] = []; // Hook up to genuine Firestore in production

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start gap-4 pb-4 border-b border-zinc-800">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white flex items-center gap-2">
            <Bell className="w-6 h-6 text-orange-500" />
            Nhật ký & Cảnh báo (Logs)
          </h1>
          <p className="text-sm text-zinc-400 mt-1">Lịch sử sự kiện hệ thống tự động theo thời gian thực</p>
        </div>
        <div className="flex items-center gap-3 w-full sm:w-auto">
           <div className="relative flex-1 sm:w-64">
             <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
             <Input placeholder="Tìm kiếm Audit Logs..." className="pl-9 bg-zinc-950 border-zinc-800 h-10 text-sm text-white focus-visible:ring-1 focus-visible:ring-orange-500" />
           </div>
           <Button variant="outline" size="sm" className="bg-zinc-900 border-zinc-800 text-zinc-300 h-10 px-4 hidden sm:flex font-medium">
              <Filter className="w-4 h-4 mr-2" /> Lọc Timeframe
           </Button>
        </div>
      </div>

      <div className="space-y-4">
        {notifications.length === 0 ? (
          <div className="p-16 text-center bg-zinc-950 rounded-xl border border-zinc-800/80 border-dashed text-zinc-500 flex flex-col items-center gap-4">
            <Bell className="w-12 h-12 text-zinc-800" />
            <p className="font-medium text-zinc-400">Hệ thống đang ở trạng thái Sleep.</p>
            <p className="text-sm">Không có System Log nào được ghi nhận gần đây.</p>
          </div>
        ) : (
          notifications.map((n, i) => (
            <div key={i} className="flex items-start gap-4 p-5 bg-zinc-950 rounded-xl border border-zinc-800 shadow-sm hover:border-zinc-700 transition-colors group">
              <div className={`w-10 h-10 rounded-lg flex items-center justify-center text-white shrink-0 font-bold bg-zinc-900 border ${n.type === 'danger' ? 'border-red-500/50 text-red-500' : n.type === 'warning' ? 'border-orange-500/50 text-orange-500' : 'border-blue-500/50 text-blue-500'}`}>
                {n.type === 'danger' ? '!' : n.type === 'warning' ? '⚠' : 'ℹ'}
              </div>
              <div className="flex-1 mt-0.5">
                <p className="text-base font-semibold text-zinc-100 tracking-tight">{n.title}</p>
                <p className="text-sm text-zinc-400 mt-1.5 leading-relaxed">{n.desc}</p>
              </div>
              <div className="text-xs text-zinc-500 whitespace-nowrap font-mono mt-1 group-hover:text-zinc-300 transition-colors bg-zinc-900 px-2 py-1 rounded">
                [{n.time}]
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
