import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Truck, Map, Box, FileText } from "lucide-react";

export default function ExportLogistics() {
  const plans: any[] = []; // Hook up to genuine Firestore in production
  
  return (
    <div className="p-4 md:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Xuất Khẩu & Logistics</h1>
          <p className="text-sm text-zinc-400">Tạo Packing List, Quản lý Yard, Điều phối Container</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="bg-zinc-900 border-zinc-800 text-white">
            <Truck className="w-4 h-4 mr-2" />
            Điều xe
          </Button>
          <Button className="bg-orange-600 hover:bg-orange-700 text-white">
            <FileText className="w-4 h-4 mr-2" />
            Tạo Packing List
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card className="bg-zinc-900 border-zinc-800 text-white">
            <CardHeader>
              <CardTitle className="text-lg">Kế hoạch xuất hàng (Incoterms)</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {plans.length === 0 ? (
                  <div className="text-center p-8 text-zinc-500 border border-zinc-800 rounded-lg bg-zinc-950/50">
                    Chưa có kế hoạch xuất hàng nào.
                  </div>
                ) : (
                  plans.map((item, i) => (
                    <div key={i} className="flex flex-col md:flex-row p-4 border border-zinc-800 rounded-lg bg-zinc-950 justify-between gap-4">
                       <div>
                         <div className="flex items-center gap-2 mb-2">
                           <span className="font-mono text-white font-medium">{item.pId}</span>
                           <Badge variant="outline" className="border-orange-500/50 text-orange-500 text-[10px]">{item.term}</Badge>
                         </div>
                         <div className="flex items-center gap-2 text-sm text-zinc-400">
                           <Map className="w-3.5 h-3.5" />
                           {item.dest}
                         </div>
                       </div>
                       <div className="flex items-center gap-6">
                         <div className="flex flex-col items-end">
                           <span className="text-xs text-zinc-500 mb-1">Fill Rate</span>
                           <div className="flex items-center gap-2">
                              <div className="w-24 h-2 bg-zinc-800 rounded-full overflow-hidden">
                                 <div className="h-full bg-orange-600" style={{ width: item.load }}></div>
                              </div>
                              <span className="text-xs font-mono">{item.load}</span>
                           </div>
                         </div>
                         <Button size="sm" variant="secondary" className="bg-zinc-800 text-white hover:bg-zinc-700">Chi tiết</Button>
                       </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="bg-zinc-900 border-zinc-800 text-white">
            <CardHeader>
              <CardTitle className="text-lg">Yard Status (Bãi cont)</CardTitle>
            </CardHeader>
            <CardContent>
               <div className="grid grid-cols-2 gap-2">
                 {[1, 2, 3, 4].map(zone => (
                   <div key={zone} className="border border-zinc-800 rounded-lg p-3 bg-zinc-950">
                     <div className="text-xs text-zinc-500 mb-2">Zone {String.fromCharCode(64 + zone)}</div>
                     <div className="flex flex-wrap gap-1">
                        <div className="w-full h-6 bg-zinc-800/50 rounded flex items-center justify-center text-[10px] text-zinc-600">Trống</div>
                        <div className="w-full h-6 bg-zinc-800/50 rounded flex items-center justify-center text-[10px] text-zinc-600">Trống</div>
                     </div>
                   </div>
                 ))}
               </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
