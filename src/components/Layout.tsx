import { useState } from 'react';
import { Outlet, NavLink, useLocation } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Package, 
  Download, 
  Upload, 
  Settings,
  Menu,
  Bell,
  Search,
  UserCircle,
  ShieldAlert
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { Link } from 'react-router-dom';

const navItems = [
  { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
  { name: 'Hàng Hoá & Định Danh', path: '/inventory', icon: Package },
  { name: 'Nhập Khẩu & Hải Quan', path: '/import', icon: Download },
  { name: 'Xuất Khẩu & Logistics', path: '/export', icon: Upload },
  { name: 'Phân quyền (RBAC)', path: '/rbac', icon: ShieldAlert },
];

export default function Layout() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const location = useLocation();

  const NavLinks = ({ onClick }: { onClick?: () => void }) => (
    <div className="space-y-1">
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = location.pathname.startsWith(item.path);
        return (
          <NavLink
            key={item.path}
            to={item.path}
            onClick={onClick}
            className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
              isActive 
                ? 'bg-zinc-800 text-white font-medium' 
                : 'text-zinc-400 hover:text-white hover:bg-zinc-800/50'
            }`}
          >
            <Icon className="h-4 w-4" />
            {item.name}
          </NavLink>
        );
      })}
    </div>
  );

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-50 font-sans flex text-sm">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-64 flex-col fixed inset-y-0 left-0 border-r border-zinc-800 bg-zinc-950">
        <div className="p-4 border-b border-zinc-800 flex items-center gap-2">
          <div className="h-8 w-8 bg-orange-600 rounded-md flex items-center justify-center font-bold text-white uppercase">IVS</div>
          <span className="font-semibold tracking-tight text-lg text-white">WMS by IVS</span>
        </div>
        <nav className="flex-1 p-3 overflow-y-auto">
          <NavLinks />
        </nav>
        <Link to="/account" className="p-4 border-t border-zinc-800 hover:bg-zinc-900 transition-colors block">
          <div className="flex items-center gap-3 text-zinc-400">
            <UserCircle className="h-8 w-8" />
            <div className="flex flex-col">
              <span className="text-zinc-200 font-medium text-xs leading-none">Admin User</span>
              <span className="text-[10px]">admin@ivs.vn</span>
            </div>
          </div>
        </Link>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col md:pl-64 h-screen overflow-hidden">
        {/* Header */}
        <header className="h-14 border-b border-zinc-800 flex items-center justify-between px-4 lg:px-6 bg-zinc-950 shrink-0">
          <div className="flex items-center gap-2 md:hidden">
            <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
              <SheetTrigger render={<Button variant="ghost" size="icon" className="text-zinc-400 hover:text-white" />}>
                <Menu className="h-5 w-5" />
              </SheetTrigger>
              <SheetContent side="left" className="w-64 p-0 bg-zinc-950 border-zinc-800">
                <div className="p-4 border-b border-zinc-800 flex items-center gap-2">
                  <div className="h-8 w-8 bg-orange-600 rounded-md flex items-center justify-center font-bold text-white uppercase">IVS</div>
                  <span className="font-semibold text-lg text-white">WMS by IVS</span>
                </div>
                <nav className="p-3">
                  <NavLinks onClick={() => setIsMobileMenuOpen(false)} />
                </nav>
              </SheetContent>
            </Sheet>
            <span className="font-bold text-white md:hidden">WMS by IVS</span>
          </div>

          <div className="flex-1 flex items-center justify-end md:justify-between px-4">
            <div className="hidden md:flex items-center relative w-96 text-zinc-400">
               <Search className="h-4 w-4 absolute left-3" />
               <input 
                 type="text" 
                 placeholder="Tìm kiếm phiếu nhập, xuất, mã vận đơn... (Ctrl+F)"
                 className="w-full bg-zinc-900 border border-zinc-800 rounded-md pl-9 pr-4 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-zinc-700"
               />
            </div>
            
            <div className="flex items-center gap-2">
              <Link to="/notifications">
                <Button variant="ghost" size="icon" className="text-zinc-400 hover:text-white relative">
                  <Bell className="h-4 w-4" />
                  <span className="absolute top-1 right-1.5 h-2 w-2 bg-orange-600 rounded-full"></span>
                </Button>
              </Link>
              <Link to="/settings">
                <Button variant="ghost" size="icon" className="text-zinc-400 hover:text-white">
                  <Settings className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <div className="flex-1 overflow-auto bg-[#0a0a0a] text-zinc-300 relative">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
