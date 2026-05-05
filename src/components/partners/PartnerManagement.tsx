import React, { useState, useMemo, useEffect } from 'react';

// Simple utility function for className merging
const cn = (...classes: (string | undefined | null | false)[]) => {
  return classes.filter(Boolean).join(' ');
};

import { 
  Users, 
  Building, 
  User, 
  Truck,
  Link2, 
  History, 
  Search,
  Filter,
  Plus,
  Mail,
  Phone,
  MapPin,
  Star,
  TrendingUp,
  AlertCircle,
  CheckCircle,
  Settings,
  Eye,
  Edit,
  Trash2,
  FileText,
  Calendar,
  BarChart3,
  Package,
  DollarSign,
  Clock,
  Tag,
  ChevronDown,
  Download,
  Upload
} from 'lucide-react';

// Import Firebase hooks for real data
import { useAuth } from '../../contexts/AuthContext';
import { useSuppliers, type Supplier } from '../../lib/useSuppliers';
import { useCustomers, type Customer } from '../../lib/useCustomers';
import { useCarriers, type Carrier } from '../../lib/useCarriers';

interface Partner {
  id: string;
  name: string;
  type: 'supplier' | 'customer' | 'carrier';
  email: string;
  phone: string;
  address: string;
  code: string;
  status: 'active' | 'inactive' | 'pending';
  totalTransactions: number;
  lastTransaction: string;
  rating?: number;
  autoLink: boolean;
  // Enhanced fields for centralized management
  category?: string;
  contactPerson?: string;
  totalValue?: number;
  avgTransactionValue?: number;
  paymentTerms?: string;
  creditLimit?: number;
  outstandingBalance?: number;
  tags?: string[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

interface Transaction {
  id: string;
  partnerId: string;
  partnerName: string;
  type: 'import' | 'export';
  reference: string;
  amount: number;
  date: string;
  status: 'completed' | 'pending' | 'cancelled';
  autoLinked: boolean;
}

export default function PartnerManagement() {
  const { currentOrgId, user } = useAuth();
  const { suppliers } = useSuppliers(currentOrgId);
  const { customers } = useCustomers(currentOrgId);
  const { carriers } = useCarriers(currentOrgId);

  // Transform all partner data into unified format
  const partners = useMemo(() => {
    const allPartners: Partner[] = [];

    // Add suppliers
    suppliers.forEach(supplier => {
      allPartners.push({
        id: supplier.id,
        name: supplier.name,
        type: 'supplier' as const,
        email: supplier.email || '',
        phone: supplier.phone || '',
        address: supplier.address || '',
        code: supplier.code,
        status: supplier.status?.toLowerCase() as 'active' | 'inactive' | 'pending',
        totalTransactions: supplier.txnCount || 0,
        lastTransaction: supplier.updatedAt || '',
        rating: supplier.rating || 0,
        autoLink: true,
        category: supplier.category,
        contactPerson: supplier.contactPerson,
        totalValue: supplier.totalPurchase || 0,
        avgTransactionValue: supplier.txnCount > 0 ? (supplier.totalPurchase || 0) / supplier.txnCount : 0,
        paymentTerms: supplier.paymentTerms,
        creditLimit: supplier.creditLimit,
        outstandingBalance: 0, // Calculate from transactions
        tags: supplier.category ? [supplier.category] : [],
        notes: supplier.notes,
        createdAt: supplier.createdAt || '',
        updatedAt: supplier.updatedAt || ''
      });
    });

    // Add customers
    customers.forEach(customer => {
      allPartners.push({
        id: customer.id,
        name: customer.name,
        type: 'customer' as const,
        email: customer.email || '',
        phone: customer.phone || '',
        address: customer.address || '',
        code: customer.code,
        status: customer.status?.toLowerCase() as 'active' | 'inactive' | 'pending',
        totalTransactions: customer.orderCount || 0,
        lastTransaction: customer.updatedAt || '',
        rating: customer.rating || 0,
        autoLink: true,
        category: customer.category,
        contactPerson: customer.contactPerson,
        totalValue: customer.totalSpent || 0,
        avgTransactionValue: customer.avgOrderValue || 0,
        paymentTerms: customer.paymentTerms,
        creditLimit: customer.creditLimit,
        outstandingBalance: customer.outstandingDebt || 0,
        tags: customer.category ? [customer.category] : [],
        notes: customer.notes,
        createdAt: customer.createdAt || '',
        updatedAt: customer.updatedAt || ''
      });
    });

    // Add carriers
    carriers.forEach(carrier => {
      allPartners.push({
        id: carrier.id,
        name: carrier.name,
        type: 'carrier' as const,
        email: carrier.email || '',
        phone: carrier.phone || '',
        address: carrier.address || '',
        code: carrier.code,
        status: carrier.status?.toLowerCase() as 'active' | 'inactive' | 'pending',
        totalTransactions: carrier.totalShipments || 0,
        lastTransaction: carrier.updatedAt || '',
        rating: 0, // Carriers don't have rating by default
        autoLink: true,
        category: carrier.serviceTypes?.join(', '),
        contactPerson: carrier.contactPerson,
        totalValue: carrier.avgCost ? carrier.avgCost * (carrier.totalShipments || 0) : 0,
        avgTransactionValue: carrier.avgCost || 0,
        paymentTerms: '',
        creditLimit: 0,
        outstandingBalance: 0,
        tags: carrier.serviceTypes || [],
        notes: carrier.notes,
        createdAt: carrier.createdAt || '',
        updatedAt: carrier.updatedAt || ''
      });
    });

    return allPartners.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [suppliers, customers, carriers]);

  // Enhanced state management
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedType, setSelectedType] = useState<'all' | 'supplier' | 'customer' | 'carrier'>('all');
  const [selectedStatus, setSelectedStatus] = useState<'all' | 'active' | 'inactive' | 'pending'>('all');
  const [showTransactions, setShowTransactions] = useState(false);
  const [selectedPartner, setSelectedPartner] = useState<Partner | null>(null);
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [sortBy, setSortBy] = useState<'name' | 'lastTransaction' | 'totalValue' | 'rating'>('lastTransaction');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [showFilters, setShowFilters] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  // Mobile responsive state
  const [isMobile, setIsMobile] = useState(false);
  
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Auto-switch to card view on mobile
  useEffect(() => {
    if (isMobile && viewMode === 'table') {
      setViewMode('cards');
    }
  }, [isMobile, viewMode]);

  const [activeTab, setActiveTab] = useState<'suppliers' | 'customers' | 'transactions'>('suppliers');
  const [transactions] = useState<Transaction[]>([
    {
      id: '1',
      partnerId: '1',
      partnerName: 'Công ty TNHH ABC Supply',
      type: 'import',
      reference: 'PN001',
      amount: 15000000,
      date: '2024-01-15',
      status: 'completed',
      autoLinked: true
    },
    {
      id: '2',
      partnerId: '2',
      partnerName: 'Siêu thị XYZ',
      type: 'export',
      reference: 'PX001',
      amount: 8500000,
      date: '2024-01-18',
      status: 'completed',
      autoLinked: true
    }
  ]);

  // Enhanced filtering and sorting
  const filteredPartners = useMemo(() => {
    let filtered = partners.filter(partner => 
      (selectedType === 'all' || partner.type === selectedType) &&
      (selectedStatus === 'all' || partner.status === selectedStatus) &&
      (selectedCategory === 'all' || partner.category === selectedCategory)
    ).filter(partner =>
      partner.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      partner.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (partner.email && partner.email.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (partner.contactPerson && partner.contactPerson.toLowerCase().includes(searchTerm.toLowerCase()))
    );

    // Apply sorting
    filtered.sort((a, b) => {
      let aValue: any, bValue: any;
      
      switch (sortBy) {
        case 'name':
          aValue = a.name.toLowerCase();
          bValue = b.name.toLowerCase();
          break;
        case 'lastTransaction':
          aValue = new Date(a.lastTransaction || 0);
          bValue = new Date(b.lastTransaction || 0);
          break;
        case 'totalValue':
          aValue = a.totalValue || 0;
          bValue = b.totalValue || 0;
          break;
        case 'rating':
          aValue = a.rating || 0;
          bValue = b.rating || 0;
          break;
        default:
          aValue = a.name.toLowerCase();
          bValue = b.name.toLowerCase();
      }
      
      if (sortOrder === 'asc') {
        return aValue > bValue ? 1 : -1;
      } else {
        return aValue < bValue ? 1 : -1;
      }
    });

    return filtered;
  }, [partners, selectedType, selectedStatus, selectedCategory, searchTerm, sortBy, sortOrder]);

  const getStatusColor = (status: Partner['status'] | Transaction['status']) => {
    switch (status) {
      case 'active':
      case 'completed':
        return 'bg-green-50 text-green-700 border-green-200';
      case 'inactive':
      case 'cancelled':
        return 'bg-red-50 text-red-700 border-red-200';
      case 'pending':
        return 'bg-yellow-50 text-yellow-700 border-yellow-200';
      default:
        return 'bg-gray-50 text-gray-700 border-gray-200';
    }
  };

  const getStatusText = (status: Partner['status'] | Transaction['status']) => {
    switch (status) {
      case 'active':
        return 'Hoạt động';
      case 'inactive':
        return 'Ngừng hoạt động';
      case 'pending':
        return 'Chờ xử lý';
      case 'completed':
        return 'Hoàn thành';
      case 'cancelled':
        return 'Đã hủy';
      default:
        return 'Không xác định';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-blue-50 rounded-lg">
              <Users className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Quản lý Đối tác</h3>
              <p className="text-sm text-gray-500">Nhà cung cấp & Khách hàng tự động liên kết</p>
            </div>
          </div>
          <button className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">
            <Plus className="w-4 h-4" />
            <span className="text-sm font-medium">Thêm đối tác</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        <div className="border-b border-gray-200">
          <nav className="flex space-x-8 px-6">
            {[
              { id: 'suppliers', name: 'Nhà cung cấp', icon: Building },
              { id: 'customers', name: 'Khách hàng', icon: User },
              { id: 'transactions', name: 'Lịch sử giao dịch', icon: History }
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={cn(
                    "flex items-center space-x-2 py-4 border-b-2 transition-colors",
                    activeTab === tab.id
                      ? "border-blue-500 text-blue-600"
                      : "border-transparent text-gray-500 hover:text-gray-700"
                  )}
                >
                  <Icon className="w-4 h-4" />
                  <span className="text-sm font-medium">{tab.name}</span>
                  {tab.id === 'suppliers' && (
                    <span className="px-2 py-0.5 text-xs bg-blue-100 text-blue-700 rounded-full">
                      {partners.filter(p => p.type === 'supplier').length}
                    </span>
                  )}
                  {tab.id === 'customers' && (
                    <span className="px-2 py-0.5 text-xs bg-blue-100 text-blue-700 rounded-full">
                      {partners.filter(p => p.type === 'customer').length}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Search and Filter */}
        <div className="p-6 border-b border-gray-200">
          <div className="flex items-center space-x-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Tìm kiếm theo tên, mã đối tác..."
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
            <button className="flex items-center space-x-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50">
              <Filter className="w-4 h-4" />
              <span className="text-sm font-medium">Lọc</span>
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-6">
          {activeTab === 'transactions' ? (
            <div className="space-y-4">
              {transactions.map((transaction) => (
                <div key={transaction.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                  <div className="flex items-center space-x-4">
                    <div className={cn(
                      "p-2 rounded-lg",
                      transaction.type === 'import' ? 'bg-blue-100' : 'bg-green-100'
                    )}>
                      {transaction.type === 'import' ? 
                        <Building className="w-4 h-4 text-blue-600" /> :
                        <User className="w-4 h-4 text-green-600" />
                      }
                    </div>
                    <div>
                      <h4 className="font-medium text-gray-900">{transaction.partnerName}</h4>
                      <div className="flex items-center space-x-4 mt-1">
                        <span className="text-xs text-gray-500">{transaction.reference}</span>
                        <span className="text-xs text-gray-500">{transaction.date}</span>
                        <span className="text-xs font-medium text-gray-900">
                          {transaction.amount.toLocaleString('vi-VN')} đ
                        </span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center space-x-3">
                    {transaction.autoLinked && (
                      <div className="flex items-center space-x-1 px-2 py-1 bg-blue-50 rounded-full">
                        <Link2 className="w-3 h-3 text-blue-600" />
                        <span className="text-xs text-blue-700">Tự động</span>
                      </div>
                    )}
                    <span className={cn(
                      "px-2 py-1 text-xs font-medium rounded-full border",
                      getStatusColor(transaction.status)
                    )}>
                      {getStatusText(transaction.status)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-4">
              {filteredPartners.map((partner) => (
                <div key={partner.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                  <div className="flex items-center space-x-4">
                    <div className={cn(
                      "p-3 rounded-lg",
                      partner.type === 'supplier' ? 'bg-blue-100' : 'bg-green-100'
                    )}>
                      {partner.type === 'supplier' ? 
                        <Building className="w-5 h-5 text-blue-600" /> :
                        <User className="w-5 h-5 text-green-600" />
                      }
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center space-x-3">
                        <h4 className="font-medium text-gray-900">{partner.name}</h4>
                        <span className="px-2 py-0.5 text-xs bg-gray-100 text-gray-700 rounded-full">
                          {partner.code}
                        </span>
                        {partner.autoLink && (
                          <div className="flex items-center space-x-1 px-2 py-1 bg-blue-50 rounded-full">
                            <Link2 className="w-3 h-3 text-blue-600" />
                            <span className="text-xs text-blue-700">Tự động</span>
                          </div>
                        )}
                      </div>
                      <div className="flex items-center space-x-4 mt-2">
                        <span className="text-xs text-gray-500 flex items-center space-x-1">
                          <Mail className="w-3 h-3" />
                          <span>{partner.email}</span>
                        </span>
                        <span className="text-xs text-gray-500 flex items-center space-x-1">
                          <Phone className="w-3 h-3" />
                          <span>{partner.phone}</span>
                        </span>
                        <span className="text-xs text-gray-500 flex items-center space-x-1">
                          <MapPin className="w-3 h-3" />
                          <span>{partner.address}</span>
                        </span>
                      </div>
                      <div className="flex items-center space-x-4 mt-2">
                        <span className="text-xs text-gray-500 flex items-center space-x-1">
                          <Calendar className="w-3 h-3" />
                          <span>Giao dịch cuối: {partner.lastTransaction}</span>
                        </span>
                        <span className="text-xs text-gray-500 flex items-center space-x-1">
                          <FileText className="w-3 h-3" />
                          <span>{partner.totalTransactions} giao dịch</span>
                        </span>
                        {partner.rating && (
                          <span className="text-xs text-gray-500 flex items-center space-x-1">
                            <Star className="w-3 h-3 text-yellow-500" />
                            <span>{partner.rating}/5.0</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center space-x-3">
                    <span className={cn(
                      "px-2 py-1 text-xs font-medium rounded-full border",
                      getStatusColor(partner.status)
                    )}>
                      {getStatusText(partner.status)}
                    </span>
                    <div className="flex items-center space-x-1">
                      <button className="p-1 text-gray-400 hover:text-gray-600">
                        <Eye className="w-4 h-4" />
                      </button>
                      <button className="p-1 text-gray-400 hover:text-gray-600">
                        <Edit className="w-4 h-4" />
                      </button>
                      <button className="p-1 text-gray-400 hover:text-red-600">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Automation Settings */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900">Cài đặt Tự động hóa</h3>
          <button className="p-2 text-gray-400 hover:text-gray-600">
            <Settings className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 bg-gray-50 rounded-lg">
            <div className="flex items-center space-x-3 mb-3">
              <Link2 className="w-5 h-5 text-blue-600" />
              <h4 className="font-medium text-gray-900">Tự động liên kết</h4>
            </div>
            <p className="text-sm text-gray-600 mb-3">
              Tự động liên kết NCC với phiếu nhập và khách hàng với phiếu xuất dựa trên mã đối tác, email, số điện thoại
            </p>
            <div className="space-y-2">
              <label className="flex items-center space-x-2">
                <input type="checkbox" defaultChecked className="w-4 h-4 text-blue-600 rounded border-gray-300" />
                <span className="text-sm text-gray-700">Liên kết theo mã đối tác</span>
              </label>
              <label className="flex items-center space-x-2">
                <input type="checkbox" defaultChecked className="w-4 h-4 text-blue-600 rounded border-gray-300" />
                <span className="text-sm text-gray-700">Liên kết theo email</span>
              </label>
              <label className="flex items-center space-x-2">
                <input type="checkbox" defaultChecked className="w-4 h-4 text-blue-600 rounded border-gray-300" />
                <span className="text-sm text-gray-700">Liên kết theo số điện thoại</span>
              </label>
            </div>
          </div>

          <div className="p-4 bg-gray-50 rounded-lg">
            <div className="flex items-center space-x-3 mb-3">
              <History className="w-5 h-5 text-green-600" />
              <h4 className="font-medium text-gray-900">Lưu lịch sử</h4>
            </div>
            <p className="text-sm text-gray-600 mb-3">
              Tự động lưu và theo dõi toàn bộ lịch sử giao dịch với đối tác
            </p>
            <div className="space-y-2">
              <label className="flex items-center space-x-2">
                <input type="checkbox" defaultChecked className="w-4 h-4 text-blue-600 rounded border-gray-300" />
                <span className="text-sm text-gray-700">Lưu chi tiết giao dịch</span>
              </label>
              <label className="flex items-center space-x-2">
                <input type="checkbox" defaultChecked className="w-4 h-4 text-blue-600 rounded border-gray-300" />
                <span className="text-sm text-gray-700">Theo dõi thanh toán</span>
              </label>
              <label className="flex items-center space-x-2">
                <input type="checkbox" defaultChecked className="w-4 h-4 text-blue-600 rounded border-gray-300" />
                <span className="text-sm text-gray-700">Báo cáo định kỳ</span>
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
