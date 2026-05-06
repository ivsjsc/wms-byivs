import React, { useState } from 'react';
import { cn } from '@/lib/utils';
import { 
  Package, 
  TrendingUp, 
  Users, 
  MapPin, 
  Truck, 
  Shield, 
  Settings, 
  BarChart3,
  Menu,
  X,
  Home,
  Warehouse,
  FileText,
  Bell,
  ArrowUpDown,
  PackageOpen,
  Receipt,
  ClipboardList
} from 'lucide-react';

interface WMSLayoutProps {
  children: React.ReactNode;
  currentModule?: string;
}

interface NavigationItem {
  id: string;
  name: string;
  href: string;
  icon?: any;
}

interface NavigationModule {
  id: string;
  name: string;
  icon: any;
  href: string;
  description: string;
  subItems?: NavigationItem[];
}

const navigationModules: NavigationModule[] = [
  {
    id: 'dashboard',
    name: 'Dashboard',
    icon: Home,
    href: '/dashboard',
    description: 'Tổng quan hệ thống'
  },
  {
    id: 'warehouse-operations',
    name: 'Xuất Nhập Tồn',
    icon: ArrowUpDown,
    href: '/inventory',
    description: 'Quản lý kho hàng',
    subItems: [
      { id: 'inventory', name: 'Tồn kho', href: '/inventory', icon: Package },
      { id: 'inbound', name: 'Nhập kho', href: '/inbound', icon: PackageOpen },
      { id: 'outbound', name: 'Xuất kho', href: '/outbound', icon: Truck },
      { id: 'receipts', name: 'Phiếu nhập/xuất', href: '/receipts', icon: ClipboardList }
    ]
  },
  {
    id: 'inventory',
    name: 'Quản lý Tồn kho',
    icon: Warehouse,
    href: '/inventory-automation',
    description: 'Nhập/xuất kho tự động'
  },
  {
    id: 'financial',
    name: 'Tài chính',
    icon: TrendingUp,
    href: '/financial-automation',
    description: 'Chi phí & lợi nhuận'
  },
  {
    id: 'partners',
    name: 'Đối tác',
    icon: Users,
    href: '/admin/suppliers',
    description: 'NCC & Khách hàng',
    subItems: [
      { id: 'suppliers', name: 'Nhà cung cấp', href: '/admin/suppliers' },
      { id: 'customers', name: 'Khách hàng', href: '/admin/customers' },
      { id: 'carriers', name: 'Đơn vị vận chuyển', href: '/admin/carriers' }
    ]
  },
  {
    id: 'locations',
    name: 'Vị trí kho',
    icon: MapPin,
    href: '/bin-location-mapping',
    description: 'Bin Location Mapping'
  },
  {
    id: 'shipping',
    name: 'Vận chuyển',
    icon: Truck,
    href: '/shipping-integration',
    description: 'Tích hợp vận chuyển'
  },
  {
    id: 'quality',
    name: 'QA/QC',
    icon: Shield,
    href: '/quality-control',
    description: 'Kiểm tra chất lượng'
  },
  {
    id: 'integration',
    name: 'Tích hợp',
    icon: Settings,
    href: '/erp-integration',
    description: 'ERP/Accounting'
  },
  {
    id: 'workflow',
    name: 'Workflow',
    icon: FileText,
    href: '/workflow-designer',
    description: 'Quy trình tùy chỉnh'
  },
  {
    id: 'analytics',
    name: 'Phân tích',
    icon: BarChart3,
    href: '/inventory-analytics',
    description: 'Inventory Turnover'
  }
];

export default function WMSLayout({ children, currentModule = 'dashboard' }: WMSLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({});

  const toggleModule = (moduleId: string) => {
    setExpandedModules(prev => ({ ...prev, [moduleId]: !prev[moduleId] }));
  };

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 z-40 bg-gray-600 bg-opacity-75 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div className={cn(
        "fixed inset-y-0 left-0 z-50 w-64 bg-white shadow-xl transform transition-transform duration-300 ease-in-out lg:translate-x-0 lg:static lg:inset-0",
        sidebarOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="flex items-center justify-between h-16 px-6 border-b border-gray-200">
            <div className="flex items-center">
              <Package className="w-8 h-8 text-blue-600" />
              <span className="ml-2 text-xl font-bold text-gray-900">WMS Pro</span>
            </div>
            <button
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-1 rounded-md text-gray-400 hover:text-gray-500"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* Navigation */}
          <nav className="flex-1 px-4 py-6 space-y-2 overflow-y-auto">
            {navigationModules.map((module) => {
              const Icon = module.icon;
              const isActive = currentModule === module.id;
              const hasSubItems = module.subItems && module.subItems.length > 0;
              const isExpanded = expandedModules[module.id];
              
              return (
                <div key={module.id}>
                  <button
                    onClick={() => hasSubItems ? toggleModule(module.id) : null}
                    className={cn(
                      "w-full flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-colors duration-200",
                      isActive
                        ? "bg-blue-50 text-blue-700 border-r-2 border-blue-700"
                        : "text-gray-700 hover:bg-gray-50 hover:text-gray-900"
                    )}
                  >
                    <Icon className={cn(
                      "w-5 h-5 mr-3",
                      isActive ? "text-blue-700" : "text-gray-400"
                    )} />
                    <div className="flex-1 text-left">
                      <div className="font-medium">{module.name}</div>
                      <div className="text-xs text-gray-500 mt-0.5">{module.description}</div>
                    </div>
                    {hasSubItems && (
                      <span className="text-gray-400">
                        {isExpanded ? '▼' : '▶'}
                      </span>
                    )}
                  </button>
                  
                  {/* Sub-items */}
                  {hasSubItems && isExpanded && (
                    <div className="ml-8 mt-1 space-y-1">
                      {module.subItems.map((subItem) => {
                        const isSubActive = currentModule === subItem.id;
                        const SubIcon = subItem.icon;
                        return (
                          <a
                            key={subItem.id}
                            href={subItem.href}
                            className={cn(
                              "flex items-center px-3 py-2 text-sm rounded-lg transition-colors duration-200",
                              isSubActive
                                ? "bg-blue-100 text-blue-700 font-medium"
                                : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                            )}
                          >
                            {SubIcon && (
                              <SubIcon className={cn(
                                "w-4 h-4 mr-2",
                                isSubActive ? "text-blue-700" : "text-gray-500"
                              )} />
                            )}
                            {subItem.name}
                          </a>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-gray-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                <span className="ml-2 text-xs text-gray-500">System Online</span>
              </div>
              <button className="p-1 rounded-md text-gray-400 hover:text-gray-500">
                <Bell className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top bar */}
        <header className="bg-white shadow-sm border-b border-gray-200">
          <div className="flex items-center justify-between h-16 px-4 sm:px-6 lg:px-8">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-md text-gray-400 hover:text-gray-500"
            >
              <Menu className="w-6 h-6" />
            </button>

            <div className="flex items-center space-x-4">
              <h1 className="text-xl font-semibold text-gray-900">
                {(() => {
                  const module = navigationModules.find(m => m.id === currentModule);
                  if (module) return module.name;
                  
                  // Check sub-items
                  for (const m of navigationModules) {
                    if (m.subItems) {
                      const subItem = m.subItems.find(s => s.id === currentModule);
                      if (subItem) return subItem.name;
                    }
                  }
                  return 'Dashboard';
                })()}
              </h1>
            </div>

            <div className="flex items-center space-x-4">
              {/* Automation Status */}
              <div className="hidden md:flex items-center space-x-2 px-3 py-1 bg-green-50 rounded-full">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                <span className="text-xs font-medium text-green-700">Auto Mode</span>
              </div>

              {/* User menu */}
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center">
                  <span className="text-white text-sm font-medium">AD</span>
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-auto">
          <div className="py-6">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
