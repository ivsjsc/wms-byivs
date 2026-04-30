import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { UserCircle, Mail, KeyRound, ShieldCheck } from "lucide-react";

export default function Account() {
  // In production, sync with genuine Firebase Auth context
  const user = {
    name: "Đang tải...",
    email: "Đang tải...",
    phone: "",
    department: "",
    role: "User",
  };

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white mb-1">Tài khoản Cá nhân</h1>
          <p className="text-sm text-zinc-400">Quản lý bảo mật và thông tin hồ sơ của bạn</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-1">
          <Card className="bg-zinc-900 border-zinc-800 text-white text-center pt-6">
            <CardContent className="space-y-4">
              <div className="mx-auto w-24 h-24 bg-zinc-800 rounded-full flex items-center justify-center">
                <UserCircle className="w-16 h-16 text-zinc-500" />
              </div>
              <div>
                <h3 className="font-semibold text-lg text-white">{user.name}</h3>
                <p className="text-sm text-zinc-400">{user.email}</p>
              </div>
              <div className="flex justify-center pt-2">
                 <div className="flex items-center gap-1.5 bg-green-500/10 text-green-500 border border-green-500/20 px-3 py-1 rounded-full text-xs font-medium">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {user.role}
                 </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="md:col-span-2 space-y-6">
          <Card className="bg-zinc-900 border-zinc-800 text-white">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2"><UserCircle className="w-4 h-4" />Hồ sơ Cơ bản</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
               <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-zinc-400">Họ và tên</Label>
                    <Input placeholder="Nhập họ và tên" defaultValue={user.name} className="bg-zinc-950 border-zinc-800" />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-zinc-400">Số điện thoại</Label>
                    <Input placeholder="Nhập số điện thoại" defaultValue={user.phone} className="bg-zinc-950 border-zinc-800" />
                  </div>
                  <div className="space-y-2 col-span-2">
                    <Label className="text-zinc-400">Phòng ban</Label>
                    <Input placeholder="Chưa cập nhật" defaultValue={user.department} className="bg-zinc-950 border-zinc-800" disabled />
                  </div>
               </div>
               <div className="flex justify-end pt-2">
                  <Button className="bg-zinc-800 text-white hover:bg-zinc-700">Cập nhật hồ sơ</Button>
               </div>
            </CardContent>
          </Card>

          <Card className="bg-zinc-900 border-zinc-800 text-white">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2"><KeyRound className="w-4 h-4" />Bảo mật & Đăng nhập</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between p-3 border border-zinc-800 rounded bg-zinc-950/50">
                 <div className="flex items-center gap-3">
                   <Mail className="w-5 h-5 text-zinc-500" />
                   <div>
                     <div className="text-sm font-medium">Tài khoản Google liên kết</div>
                     <div className="text-xs text-zinc-400">Đăng nhập nhanh bằng SSO</div>
                   </div>
                 </div>
                 <Button variant="outline" size="sm" className="bg-transparent border-zinc-700 text-zinc-300">Kết nối</Button>
              </div>

              <div className="space-y-3 pt-2">
                 <h4 className="text-sm font-medium">Đổi mật khẩu</h4>
                 <Input type="password" placeholder="Mật khẩu hiện tại" className="bg-zinc-950 border-zinc-800" />
                 <Input type="password" placeholder="Mật khẩu mới" className="bg-zinc-950 border-zinc-800" />
                 <Input type="password" placeholder="Xác nhận mật khẩu mới" className="bg-zinc-950 border-zinc-800" />
                 <div className="flex justify-end">
                    <Button variant="outline" className="border-zinc-700 text-zinc-300">Đổi mật khẩu</Button>
                 </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
