import { Save, Sliders, Globe, BellRing, Database } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Settings() {
  return (
    <div className="p-4 md:p-6 space-y-8 max-w-5xl mx-auto">
      <div className="border-b border-zinc-800 pb-4">
        <h1 className="text-2xl font-semibold tracking-tight text-white">Cấu hình Hệ thống (System Config)</h1>
        <p className="text-sm text-zinc-400 mt-1">Quản lý tham số Logistics & WMS Settings</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
        {/* Navigation Sidebar */}
        <div className="space-y-1">
          <button className="w-full justify-start flex items-center gap-3 px-4 py-3 bg-orange-500/10 text-orange-500 rounded-lg text-sm font-bold tracking-tight border border-orange-500/20 shadow-sm">
            <Sliders className="w-4 h-4" /> Operations (WMS)
          </button>
          <button className="w-full justify-start flex items-center gap-3 px-4 py-3 text-zinc-400 hover:bg-zinc-900 rounded-lg text-sm font-medium transition-colors">
            <Globe className="w-4 h-4" /> Integration APIs
          </button>
          <button className="w-full justify-start flex items-center gap-3 px-4 py-3 text-zinc-400 hover:bg-zinc-900 rounded-lg text-sm font-medium transition-colors">
            <BellRing className="w-4 h-4" /> Trigger Alerts
          </button>
          <button className="w-full justify-start flex items-center gap-3 px-4 py-3 text-zinc-400 hover:bg-zinc-900 rounded-lg text-sm font-medium transition-colors">
            <Database className="w-4 h-4" /> Auto-Sync Data
          </button>
        </div>

        {/* Content */}
        <div className="md:col-span-3 space-y-6">
          <div className="bg-zinc-950 border border-zinc-800 rounded-xl shadow-sm">
            <div className="p-6 border-b border-zinc-800/80">
              <h2 className="text-lg font-bold text-white tracking-tight">Quy tắc Vận Hành Kho (Inventory Rules)</h2>
            </div>
            
            <div className="p-6 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pb-6 border-b border-zinc-800/50">
                <div>
                  <label className="block text-sm font-semibold text-zinc-300 mb-2">
                     SKU Safety Net Threshold
                  </label>
                  <input type="number" placeholder="Default: 10" defaultValue={10} className="w-full h-11 px-4 rounded-lg bg-zinc-900 border-zinc-700 text-white font-mono text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/50 shadow-sm" />
                  <p className="text-xs text-zinc-500 mt-2 font-medium leading-relaxed">Mức số lượng tối thiểu để kích hoạt ping bổ sung qua Dashboard Re-order.</p>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-zinc-300 mb-2">
                     Exp. Warning Window (Days)
                  </label>
                  <input type="number" placeholder="Default: 15" defaultValue={15} className="w-full h-11 px-4 rounded-lg bg-zinc-900 border-zinc-700 text-white font-mono text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/50 shadow-sm" />
                  <p className="text-xs text-zinc-500 mt-2 font-medium leading-relaxed">Thời gian báo trước cho các Items cận date (Lô HSD).</p>
                </div>
              </div>

              <div className="space-y-4">
                <label className="flex items-start gap-3 cursor-pointer group">
                  <div className="pt-0.5">
                    <input type="checkbox" defaultChecked className="w-5 h-5 rounded border-zinc-700 bg-zinc-900 text-orange-600 focus:ring-orange-500/20 focus:ring-offset-0" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-zinc-200 group-hover:text-white transition-colors">Yêu cầu Double-Check / 2FA khi Xuất Hàng Giá Trị Cao</div>
                    <div className="text-xs text-zinc-500 mt-1">Dành cho Role Supervisor duyệt đơn hàng vượt định mức phê duyệt ngầm.</div>
                  </div>
                </label>
                
                <label className="flex items-start gap-3 cursor-pointer group">
                  <div className="pt-0.5">
                    <input type="checkbox" className="w-5 h-5 rounded border-zinc-700 bg-zinc-900 text-orange-600 focus:ring-orange-500/20 focus:ring-offset-0" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-zinc-200 group-hover:text-white transition-colors">Cho phép xuất âm (Negative Inventory Booking)</div>
                    <div className="text-xs text-red-400/80 mt-1 font-medium bg-red-500/5 px-2 py-1 inline-block rounded">Cảnh báo: Bỏ qua kiểm tra ràng buộc số lượng khi tạo PO.</div>
                  </div>
                </label>
              </div>
            </div>

            <div className="p-5 flex justify-end border-t border-zinc-800/80 bg-zinc-900/30 rounded-b-xl">
               <Button className="bg-orange-600 hover:bg-orange-700 text-white font-bold tracking-wide uppercase text-xs shadow-sm">
                 <Save className="w-4 h-4 mr-2" /> Lưu Thay Đổi
               </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
