import { useState } from 'react';
import { 
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow 
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Plus, SlidersHorizontal, FileText, ScanLine, Inbox } from "lucide-react";

export default function Inventory() {
  const [searchTerm, setSearchTerm] = useState('');
  const [inventory, setInventory] = useState([]); // Hook up to genuine Firestore in production

  const filtered = inventory.filter((item: any) => 
    item.name?.toLowerCase().includes(searchTerm.toLowerCase()) || 
    item.serial?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    item.id?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="p-4 md:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Hàng Hoá & Định Danh</h1>
          <p className="text-sm text-zinc-400">Quản lý SKU, Serial Number, HS Code</p>
        </div>
        <div className="flex gap-2 w-full sm:w-auto">
          {/* Mobile quick scan button */}
          <Button className="sm:hidden flex-1 bg-zinc-800 text-orange-500 hover:bg-zinc-700">
            <ScanLine className="w-4 h-4 mr-2" />
            Quét Mã QR 
          </Button>
          <Button variant="outline" className="hidden sm:flex bg-zinc-900 border-zinc-800 text-white hover:bg-zinc-800">
            <FileText className="w-4 h-4 mr-2" />
            Xuất Excel
          </Button>
          <Button className="bg-orange-600 hover:bg-orange-700 text-white flex-1 sm:flex-none">
            <Plus className="w-4 h-4 mr-2 sm:mr-0" />
            <span className="sm:hidden ml-2">Thêm</span>
            <span className="hidden sm:inline ml-2">Thêm mới</span>
          </Button>
        </div>
      </div>

      <div className="bg-zinc-900 border border-zinc-800 rounded-lg overflow-hidden">
        <div className="p-4 border-b border-zinc-800 flex flex-col md:flex-row gap-3 justify-between">
          <div className="relative w-full md:w-96">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
            <Input 
              placeholder="Tìm theo SKU, Serial, Tên..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 bg-zinc-950 border-zinc-800 text-zinc-200"
            />
          </div>
          <Button variant="outline" className="bg-zinc-950 border-zinc-800 text-zinc-300 w-full md:w-auto">
            <SlidersHorizontal className="w-4 h-4 mr-2" />
            Bộ lọc nâng cao
          </Button>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-zinc-950/50">
              <TableRow className="border-zinc-800 hover:bg-zinc-800/20">
                <TableHead className="font-medium text-zinc-400">SKU / Serial</TableHead>
                <TableHead className="font-medium text-zinc-400">Tên Hàng Hóa</TableHead>
                <TableHead className="font-medium text-zinc-400">HS Code</TableHead>
                <TableHead className="font-medium text-zinc-400">Batch / Lot</TableHead>
                <TableHead className="font-medium text-zinc-400">Trạng thái</TableHead>
                <TableHead className="font-medium text-zinc-400">Thông số</TableHead>
                <TableHead className="font-medium text-zinc-400 text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-64 text-center">
                    <div className="flex flex-col items-center justify-center text-zinc-500 space-y-3">
                      <Inbox className="w-12 h-12 text-zinc-800" />
                      <p>Không có dữ liệu hàng hoá.</p>
                      <Button variant="outline" className="mt-2 bg-zinc-950 border-zinc-800 text-zinc-300">
                        <Plus className="w-4 h-4 mr-2" />
                        Thêm sản phẩm đầu tiên
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((item: any, i: number) => (
                  <TableRow key={i} className="border-zinc-800 hover:bg-zinc-800/40 transition-colors">
                    <TableCell>
                      <div className="font-medium text-white">{item.id}</div>
                      <div className="text-xs text-zinc-500 font-mono mt-0.5">{item.serial}</div>
                    </TableCell>
                    <TableCell className="text-zinc-300">{item.name}</TableCell>
                    <TableCell className="text-zinc-400 font-mono text-xs">{item.hsCode}</TableCell>
                    <TableCell className="text-zinc-400">{item.lot}</TableCell>
                    <TableCell>
                      <span className="text-zinc-400">{item.status}</span>
                    </TableCell>
                    <TableCell className="text-zinc-400 text-sm">{item.weight}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm" className="text-zinc-400 hover:text-white">
                        Chi tiết
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}
