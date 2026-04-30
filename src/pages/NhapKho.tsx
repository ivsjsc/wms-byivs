import React from 'react';
import { PackageSearch, QrCode, ClipboardList, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NhapKho() {
  const [step, setStep] = React.useState(1);
  const [items, setItems] = React.useState<any[]>([]); // Hook up to genuine Firestore in production
  
  return (
    <div className="p-4 md:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start gap-4 border-b border-zinc-800 pb-4">
        <div>
           <h1 className="text-2xl font-semibold tracking-tight text-white flex items-center gap-2">
             <PackageSearch className="w-6 h-6 text-orange-500" />
             Nhập Khẩu & Hải Quan (Inbound)
           </h1>
           <p className="text-sm text-zinc-400 mt-1">Quét mã vạch và đối chiếu phiếu ASN từ Vendor</p>
        </div>
      </div>

      {/* Progress Steps */}
      <div className="flex items-center justify-between md:justify-start md:gap-12 relative my-8 px-4">
        <div className="absolute top-1/2 left-4 right-4 h-0.5 bg-zinc-800 -z-10 -translate-y-1/2"></div>
        {[
          { num: 1, label: 'Xác thực ASN', icon: ClipboardList },
          { num: 2, label: 'Scan & Tally', icon: QrCode },
          { num: 3, label: 'Phê duyệt', icon: CheckCircle2 }
        ].map((s) => {
           const isActive = step >= s.num;
           const Icon = s.icon;
           return (
             <div key={s.num} className="flex flex-col items-center bg-[#09090b] p-2 md:p-0">
               <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm tracking-tight border-4 border-[#09090b] shadow-sm ${isActive ? 'bg-orange-500 text-white' : 'bg-zinc-800 text-zinc-500'}`}>
                 {isActive && step > s.num ? <CheckCircle2 className="w-5 h-5 text-white" /> : s.num}
               </div>
               <span className={`text-xs md:text-sm mt-3 font-semibold tracking-tight ${isActive ? 'text-white' : 'text-zinc-600'}`}>
                 {s.label}
               </span>
             </div>
           );
        })}
      </div>

      {/* Step Content */}
      <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 md:p-6 shadow-sm">
        {step === 1 && (
          <div className="space-y-4 max-w-xl mx-auto py-8">
            <label className="block text-sm font-semibold text-zinc-300">Biên bản báo trước (ASN / PO)</label>
            <div className="flex gap-3">
              <input type="text" placeholder="Tìm hoặc quét mã Barcode ASN..." className="flex-1 h-12 px-4 rounded-lg bg-zinc-900 border-zinc-800 text-white placeholder:text-zinc-600 focus:outline-none focus:ring-1 focus:ring-orange-500 font-mono text-sm" />
              <Button onClick={() => setStep(2)} className="h-12 px-6 bg-orange-600 hover:bg-orange-700 text-white tracking-widest font-bold text-xs uppercase">Tải Data</Button>
            </div>
            <p className="text-xs text-zinc-500 mt-2 font-medium">Đảm bảo máy quét đang ở mode Keyboard Wedge.</p>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row gap-4 justify-between items-start md:items-end">
              <div className="flex-1 w-full max-w-md">
                <label className="block text-sm font-semibold text-zinc-300 mb-2">Input Máy Quét (Barcode / RFID)</label>
                <div className="relative shadow-sm rounded-lg">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                     <QrCode className="w-5 h-5 text-orange-500" />
                  </div>
                  <input autoFocus type="text" placeholder="Scanning..." className="w-full h-12 pl-10 px-4 rounded-lg bg-zinc-900 border-zinc-700 text-white placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-orange-500/50 font-mono" />
                </div>
              </div>
            </div>

            <div className="overflow-x-auto rounded-lg border border-zinc-800 shadow-sm hidden md:block">
              <table className="w-full text-left text-sm text-zinc-300">
                <thead className="bg-zinc-900/80 text-zinc-400">
                  <tr><th className="p-4 font-semibold">Cụm Mã SKU</th><th className="p-4 font-semibold">Tên hàng / Mô tả</th><th className="p-4 font-semibold text-right">Qty (+/-)</th><th className="p-4 font-semibold">Tracking Serial / Lot</th><th className="p-4 font-semibold text-right"></th></tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60 bg-zinc-950">
                  {items.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-16 text-center text-zinc-500 border-zinc-800 border-dashed rounded-lg bg-zinc-900/20 font-medium">
                        Waiting for sensor input... Bíp để quét kiện hàng đầu tiên.
                      </td>
                    </tr>
                  ) : (
                    items.map((item, index) => (
                      <tr key={index} className="hover:bg-zinc-900/50 transition-colors">
                        <td className="p-4 font-mono text-white tracking-tight">{item.sku}</td><td className="p-4 font-medium">{item.name}</td><td className="p-4 tabular-nums text-right font-bold text-white tracking-widest">{item.qty}</td><td className="p-4 font-mono text-xs text-zinc-400">{item.serial}</td>
                        <td className="p-4 text-right"><button className="text-red-500 hover:text-red-400 text-[10px] uppercase tracking-wider font-bold bg-red-500/10 hover:bg-red-500/20 px-2 py-1 rounded">Xóa</button></td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="md:hidden space-y-3">
               {items.length === 0 ? (
                  <div className="p-8 text-center text-zinc-500 border border-zinc-800 border-dashed rounded-lg bg-zinc-900/20 text-sm font-medium">
                    Waiting for scanner...
                  </div>
               ) : items.map((item, index) => (
                 <div key={index} className="p-4 border border-zinc-800 rounded-xl bg-zinc-900/40 flex flex-col gap-2 shadow-sm">
                    <div className="flex justify-between items-start">
                       <div>
                         <div className="font-mono text-white font-semibold tracking-tight">{item.sku}</div>
                         <div className="text-xs text-zinc-400 mt-1 font-medium">{item.name}</div>
                       </div>
                    </div>
                    <div className="flex justify-between items-end mt-2 pt-2 border-t border-zinc-800/60">
                       <div className="text-[10px] uppercase font-mono tracking-widest text-zinc-500">SN: {item.serial || 'N/A'}</div>
                       <div className="text-sm font-semibold">Qty: <span className="text-white text-base">{item.qty}</span></div>
                    </div>
                 </div>
               ))}
            </div>

            <div className="flex flex-col sm:flex-row justify-between items-center bg-zinc-900 p-4 rounded-lg border border-zinc-800 gap-4 mt-6 shadow-sm">
              <span className="text-zinc-400 text-sm font-medium">Actual Checked Count: <strong className="text-white text-xl tabular-nums tracking-widest">{items.length}</strong></span>
              <div className="flex gap-3 w-full sm:w-auto">
                <Button onClick={() => setStep(1)} variant="outline" className="flex-1 sm:flex-none bg-zinc-950 border-zinc-800 text-zinc-400 hover:bg-zinc-800 hover:text-white">Thoát</Button>
                <Button onClick={() => setStep(3)} className="flex-1 sm:flex-none bg-orange-600 hover:bg-orange-700 text-white font-bold uppercase tracking-wider text-xs">Verify & Post</Button>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="py-16 flex flex-col items-center justify-center text-center space-y-5">
            <div className="w-20 h-20 bg-green-500/10 rounded-full flex items-center justify-center border border-green-500/20 shadow-xl shadow-green-500/10">
              <CheckCircle2 className="w-10 h-10 text-green-500" />
            </div>
            <div>
              <h3 className="text-2xl font-bold text-white mb-2 tracking-tight">Tích hợp dữ liệu thành công!</h3>
              <p className="text-zinc-400 text-sm font-medium">WMS Engine đã cập nhật Block-State cho Goods Receipt. <br/>Mã tham chiếu: <strong className="text-white font-mono bg-zinc-800 px-1 py-0.5 rounded">GRN-2408-091</strong></p>
            </div>
            <div className="pt-6 flex gap-4 w-full justify-center max-w-sm">
               <Button onClick={() => setStep(1)} variant="outline" className="flex-1 border-zinc-800 bg-zinc-950 text-zinc-300 hover:bg-zinc-800">Print Tags</Button>
               <Button onClick={() => setStep(1)} className="flex-1 bg-orange-600 hover:bg-orange-700 text-white font-bold tracking-wide uppercase text-xs">New Batch</Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
