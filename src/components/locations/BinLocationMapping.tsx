import React, { useState } from 'react';
import { cn } from '@/lib/utils';
import { 
  MapPin, 
  Search, 
  Plus, 
  Edit, 
  Trash2, 
  Package, 
  Box, 
  Layers,
  Grid3X3,
  Move,
  AlertTriangle,
  CheckCircle,
  Settings,
  Eye,
  Maximize2,
  Navigation,
  Barcode,
  PackageOpen,
  Warehouse,
  ArrowRight,
  Route,
  TrendingUp
} from 'lucide-react';

interface BinLocation {
  id: string;
  code: string;
  zone: string;
  aisle: string;
  shelf: string;
  level: string;
  position: string;
  capacity: number;
  occupied: number;
  available: number;
  status: 'empty' | 'partial' | 'full' | 'reserved';
  products: Array<{
    sku: string;
    name: string;
    quantity: number;
  }>;
  lastUpdated: string;
}

interface PickRoute {
  id: string;
  name: string;
  locations: string[];
  estimatedTime: number;
  efficiency: number;
  status: 'active' | 'inactive';
}

export default function BinLocationMapping() {
  const [locations] = useState<BinLocation[]>([
    {
      id: '1',
      code: 'A-01-01-01',
      zone: 'A',
      aisle: '01',
      shelf: '01',
      level: '01',
      position: 'A-01-01-01',
      capacity: 100,
      occupied: 75,
      available: 25,
      status: 'partial',
      products: [
        { sku: 'SKU001', name: 'Sản phẩm A', quantity: 50 },
        { sku: 'SKU002', name: 'Sản phẩm B', quantity: 25 }
      ],
      lastUpdated: '2024-01-18 10:30'
    },
    {
      id: '2',
      code: 'A-01-01-02',
      zone: 'A',
      aisle: '01',
      shelf: '01',
      level: '02',
      position: 'A-01-01-02',
      capacity: 100,
      occupied: 0,
      available: 100,
      status: 'empty',
      products: [],
      lastUpdated: '2024-01-18 09:00'
    },
    {
      id: '3',
      code: 'B-02-03-01',
      zone: 'B',
      aisle: '02',
      shelf: '03',
      level: '01',
      position: 'B-02-03-01',
      capacity: 50,
      occupied: 50,
      available: 0,
      status: 'full',
      products: [
        { sku: 'SKU003', name: 'Sản phẩm C', quantity: 50 }
      ],
      lastUpdated: '2024-01-18 14:15'
    }
  ]);

  const [pickRoutes] = useState<PickRoute[]>([
    {
      id: '1',
      name: 'Tuyến A - Hàng nhanh',
      locations: ['A-01-01-01', 'A-01-01-02', 'A-01-02-01'],
      estimatedTime: 15,
      efficiency: 95,
      status: 'active'
    },
    {
      id: '2',
      name: 'Tuyến B - Hàng nặng',
      locations: ['B-01-01-01', 'B-01-02-01', 'B-02-01-01'],
      estimatedTime: 25,
      efficiency: 88,
      status: 'active'
    }
  ]);

  const [selectedZone, setSelectedZone] = useState('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list' | 'map'>('grid');
  const [searchTerm, setSearchTerm] = useState('');

  const getStatusColor = (status: BinLocation['status']) => {
    switch (status) {
      case 'empty':
        return 'bg-green-50 text-green-700 border-green-200';
      case 'partial':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'full':
        return 'bg-red-50 text-red-700 border-red-200';
      case 'reserved':
        return 'bg-yellow-50 text-yellow-700 border-yellow-200';
      default:
        return 'bg-gray-50 text-gray-700 border-gray-200';
    }
  };

  const getStatusText = (status: BinLocation['status']) => {
    switch (status) {
      case 'empty':
        return 'Trống';
      case 'partial':
        return 'Có hàng';
      case 'full':
        return 'Đầy';
      case 'reserved':
        return 'Đã giữ';
      default:
        return 'Không xác định';
    }
  };

  const getOccupancyPercentage = (occupied: number, capacity: number) => {
    return Math.round((occupied / capacity) * 100);
  };

  const filteredLocations = locations.filter(location =>
    (selectedZone === 'all' || location.zone === selectedZone) &&
    (location.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
     location.products.some(p => p.name.toLowerCase().includes(searchTerm.toLowerCase())))
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-blue-50 rounded-lg">
              <MapPin className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Bin Location Mapping</h3>
              <p className="text-sm text-gray-500">Quản lý vị trí chi tiết trong kho</p>
            </div>
          </div>
          <div className="flex items-center space-x-3">
            <button className="flex items-center space-x-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50">
              <Settings className="w-4 h-4" />
              <span className="text-sm font-medium">Cài đặt</span>
            </button>
            <button className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
              <Plus className="w-4 h-4" />
              <span className="text-sm font-medium">Thêm vị trí</span>
            </button>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between space-y-4 lg:space-y-0">
          <div className="flex flex-col sm:flex-row space-y-3 sm:space-y-0 sm:space-x-4">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Tìm vị trí, sản phẩm..."
                className="w-full sm:w-64 pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            {/* Zone Filter */}
            <select
              value={selectedZone}
              onChange={(e) => setSelectedZone(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="all">Tất cả khu vực</option>
              <option value="A">Khu A</option>
              <option value="B">Khu B</option>
              <option value="C">Khu C</option>
            </select>
          </div>

          {/* View Mode */}
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setViewMode('grid')}
              className={cn(
                "p-2 rounded-lg transition-colors",
                viewMode === 'grid' ? "bg-blue-50 text-blue-600" : "text-gray-400 hover:text-gray-600"
              )}
            >
              <Grid3X3 className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={cn(
                "p-2 rounded-lg transition-colors",
                viewMode === 'list' ? "bg-blue-50 text-blue-600" : "text-gray-400 hover:text-gray-600"
              )}
            >
              <Layers className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('map')}
              className={cn(
                "p-2 rounded-lg transition-colors",
                viewMode === 'map' ? "bg-blue-50 text-blue-600" : "text-gray-400 hover:text-gray-600"
              )}
            >
              <Warehouse className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Warehouse Map View */}
      {viewMode === 'map' && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <h4 className="text-lg font-semibold text-gray-900 mb-4">Sơ đồ kho trực quan</h4>
          
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Zone A */}
            <div className="space-y-3">
              <h5 className="font-medium text-gray-900 flex items-center space-x-2">
                <div className="w-3 h-3 bg-blue-500 rounded"></div>
                <span>Khu A</span>
              </h5>
              <div className="grid grid-cols-3 gap-2">
                {locations.filter(l => l.zone === 'A').map((location) => (
                  <div
                    key={location.id}
                    className={cn(
                      "p-3 border-2 rounded-lg cursor-pointer transition-all hover:shadow-md",
                      location.status === 'empty' && "border-green-300 bg-green-50",
                      location.status === 'partial' && "border-blue-300 bg-blue-50",
                      location.status === 'full' && "border-red-300 bg-red-50",
                      location.status === 'reserved' && "border-yellow-300 bg-yellow-50"
                    )}
                  >
                    <div className="text-xs font-medium text-gray-900">{location.code}</div>
                    <div className="text-xs text-gray-500 mt-1">
                      {location.occupied}/{location.capacity}
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-1 mt-2">
                      <div
                        className={cn(
                          "h-1 rounded-full",
                          location.status === 'empty' && "bg-green-500",
                          location.status === 'partial' && "bg-blue-500",
                          location.status === 'full' && "bg-red-500",
                          location.status === 'reserved' && "bg-yellow-500"
                        )}
                        style={{ width: `${getOccupancyPercentage(location.occupied, location.capacity)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Zone B */}
            <div className="space-y-3">
              <h5 className="font-medium text-gray-900 flex items-center space-x-2">
                <div className="w-3 h-3 bg-green-500 rounded"></div>
                <span>Khu B</span>
              </h5>
              <div className="grid grid-cols-3 gap-2">
                {locations.filter(l => l.zone === 'B').map((location) => (
                  <div
                    key={location.id}
                    className={cn(
                      "p-3 border-2 rounded-lg cursor-pointer transition-all hover:shadow-md",
                      location.status === 'empty' && "border-green-300 bg-green-50",
                      location.status === 'partial' && "border-blue-300 bg-blue-50",
                      location.status === 'full' && "border-red-300 bg-red-50",
                      location.status === 'reserved' && "border-yellow-300 bg-yellow-50"
                    )}
                  >
                    <div className="text-xs font-medium text-gray-900">{location.code}</div>
                    <div className="text-xs text-gray-500 mt-1">
                      {location.occupied}/{location.capacity}
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-1 mt-2">
                      <div
                        className={cn(
                          "h-1 rounded-full",
                          location.status === 'empty' && "bg-green-500",
                          location.status === 'partial' && "bg-blue-500",
                          location.status === 'full' && "bg-red-500",
                          location.status === 'reserved' && "bg-yellow-500"
                        )}
                        style={{ width: `${getOccupancyPercentage(location.occupied, location.capacity)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Statistics */}
            <div className="space-y-4">
              <h5 className="font-medium text-gray-900">Thống kê</h5>
              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <span className="text-sm text-gray-600">Tổng vị trí</span>
                  <span className="text-sm font-medium text-gray-900">{locations.length}</span>
                </div>
                <div className="flex items-center justify-between p-3 bg-green-50 rounded-lg">
                  <span className="text-sm text-gray-600">Trống</span>
                  <span className="text-sm font-medium text-green-700">
                    {locations.filter(l => l.status === 'empty').length}
                  </span>
                </div>
                <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg">
                  <span className="text-sm text-gray-600">Có hàng</span>
                  <span className="text-sm font-medium text-blue-700">
                    {locations.filter(l => l.status === 'partial').length}
                  </span>
                </div>
                <div className="flex items-center justify-between p-3 bg-red-50 rounded-lg">
                  <span className="text-sm text-gray-600">Đầy</span>
                  <span className="text-sm font-medium text-red-700">
                    {locations.filter(l => l.status === 'full').length}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Grid/List View */}
      {(viewMode === 'grid' || viewMode === 'list') && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200">
          <div className="p-6">
            <div className={viewMode === 'grid' ? 
              "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" : 
              "space-y-4"
            }>
              {filteredLocations.map((location) => (
                <div
                  key={location.id}
                  className={cn(
                    "border rounded-lg p-4 transition-all hover:shadow-md",
                    viewMode === 'list' && "flex items-center justify-between"
                  )}
                >
                  <div className={viewMode === 'list' ? "flex items-center space-x-4" : "space-y-3"}>
                    <div className={cn(
                      "p-3 rounded-lg",
                      location.status === 'empty' && "bg-green-100",
                      location.status === 'partial' && "bg-blue-100",
                      location.status === 'full' && "bg-red-100",
                      location.status === 'reserved' && "bg-yellow-100"
                    )}>
                      <Box className={cn(
                        "w-6 h-6",
                        location.status === 'empty' && "text-green-600",
                        location.status === 'partial' && "text-blue-600",
                        location.status === 'full' && "text-red-600",
                        location.status === 'reserved' && "text-yellow-600"
                      )} />
                    </div>

                    <div className={viewMode === 'list' ? "flex-1" : ""}>
                      <div className="flex items-center space-x-2">
                        <h4 className="font-medium text-gray-900">{location.code}</h4>
                        <span className={cn(
                          "px-2 py-0.5 text-xs font-medium rounded-full border",
                          getStatusColor(location.status)
                        )}>
                          {getStatusText(location.status)}
                        </span>
                      </div>

                      <div className="text-sm text-gray-500 mt-1">
                        Khu {location.zone} - Lối {location.aisle} - Kệ {location.shelf} - Tầng {location.level}
                      </div>

                      <div className="mt-2">
                        <div className="flex items-center justify-between text-xs text-gray-600 mb-1">
                          <span>Sức chứa</span>
                          <span>{location.occupied}/{location.capacity}</span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2">
                          <div
                            className={cn(
                              "h-2 rounded-full transition-all",
                              location.status === 'empty' && "bg-green-500",
                              location.status === 'partial' && "bg-blue-500",
                              location.status === 'full' && "bg-red-500",
                              location.status === 'reserved' && "bg-yellow-500"
                            )}
                            style={{ width: `${getOccupancyPercentage(location.occupied, location.capacity)}%` }}
                          />
                        </div>
                      </div>

                      {location.products.length > 0 && (
                        <div className="mt-3 space-y-1">
                          {location.products.slice(0, 2).map((product, index) => (
                            <div key={index} className="flex items-center justify-between text-xs">
                              <span className="text-gray-600">{product.name}</span>
                              <span className="text-gray-900 font-medium">x{product.quantity}</span>
                            </div>
                          ))}
                          {location.products.length > 2 && (
                            <div className="text-xs text-gray-500">
                              +{location.products.length - 2} sản phẩm khác
                            </div>
                          )}
                        </div>
                      )}

                      <div className="flex items-center justify-between mt-3 text-xs text-gray-500">
                        <span>Cập nhật: {location.lastUpdated}</span>
                        <div className="flex items-center space-x-1">
                          <button className="p-1 hover:text-gray-700">
                            <Eye className="w-3 h-3" />
                          </button>
                          <button className="p-1 hover:text-gray-700">
                            <Edit className="w-3 h-3" />
                          </button>
                          <button className="p-1 hover:text-red-600">
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Pick Routes */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900">Tuyến Pick/Pack Tối ưu</h3>
          <button className="flex items-center space-x-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700">
            <Route className="w-4 h-4" />
            <span className="text-sm font-medium">Tối ưu tuyến</span>
          </button>
        </div>

        <div className="space-y-4">
          {pickRoutes.map((route) => (
            <div key={route.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
              <div className="flex items-center space-x-4">
                <div className="p-2 bg-green-100 rounded-lg">
                  <Navigation className="w-5 h-5 text-green-600" />
                </div>
                <div>
                  <h4 className="font-medium text-gray-900">{route.name}</h4>
                  <div className="flex items-center space-x-4 mt-1">
                    <span className="text-xs text-gray-500 flex items-center space-x-1">
                      <MapPin className="w-3 h-3" />
                      <span>{route.locations.length} điểm</span>
                    </span>
                    <span className="text-xs text-gray-500 flex items-center space-x-1">
                      <Package className="w-3 h-3" />
                      <span>{route.estimatedTime} phút</span>
                    </span>
                    <span className="text-xs text-gray-500 flex items-center space-x-1">
                      <TrendingUp className="w-3 h-3" />
                      <span>Hiệu suất {route.efficiency}%</span>
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center space-x-3">
                <span className={cn(
                  "px-2 py-1 text-xs font-medium rounded-full border",
                  route.status === 'active' 
                    ? "bg-green-50 text-green-700 border-green-200"
                    : "bg-gray-50 text-gray-700 border-gray-200"
                )}>
                  {route.status === 'active' ? 'Đang hoạt động' : 'Ngừng'}
                </span>
                <button className="p-2 text-gray-400 hover:text-gray-600">
                  <Eye className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Automation Settings */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Cài đặt Tự động hóa</h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <h4 className="font-medium text-gray-900">Tự động gán vị trí</h4>
            <div className="space-y-3">
              <label className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                <input type="checkbox" defaultChecked className="w-4 h-4 text-blue-600 rounded border-gray-300" />
                <div className="flex-1">
                  <span className="text-sm font-medium text-gray-900">Gán tự động khi nhập hàng</span>
                  <p className="text-xs text-gray-500 mt-1">Tự động tìm vị trí trống phù hợp</p>
                </div>
              </label>
              <label className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                <input type="checkbox" defaultChecked className="w-4 h-4 text-blue-600 rounded border-gray-300" />
                <div className="flex-1">
                  <span className="text-sm font-medium text-gray-900">Tối ưu theo loại sản phẩm</span>
                  <p className="text-xs text-gray-500 mt-1">Phân loại theo kích thước, trọng lượng</p>
                </div>
              </label>
              <label className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                <input type="checkbox" defaultChecked className="w-4 h-4 text-blue-600 rounded border-gray-300" />
                <div className="flex-1">
                  <span className="text-sm font-medium text-gray-900">Gom nhóm sản phẩm liên quan</span>
                  <p className="text-xs text-gray-500 mt-1">Đặt sản phẩm cùng loại gần nhau</p>
                </div>
              </label>
            </div>
          </div>

          <div className="space-y-4">
            <h4 className="font-medium text-gray-900">Tối ưu hóa tuyến đường</h4>
            <div className="space-y-3">
              <label className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                <input type="checkbox" defaultChecked className="w-4 h-4 text-blue-600 rounded border-gray-300" />
                <div className="flex-1">
                  <span className="text-sm font-medium text-gray-900">Tính toán tuyến tối ưu</span>
                  <p className="text-xs text-gray-500 mt-1">Tự động tìm đường đi ngắn nhất</p>
                </div>
              </label>
              <label className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                <input type="checkbox" defaultChecked className="w-4 h-4 text-blue-600 rounded border-gray-300" />
                <div className="flex-1">
                  <span className="text-sm font-medium text-gray-900">Phân bổ công việc</span>
                  <p className="text-xs text-gray-500 mt-1">Chia tuyến cho nhân viên phù hợp</p>
                </div>
              </label>
              <label className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                <input type="checkbox" defaultChecked className="w-4 h-4 text-blue-600 rounded border-gray-300" />
                <div className="flex-1">
                  <span className="text-sm font-medium text-gray-900">Cập nhật thời gian thực</span>
                  <p className="text-xs text-gray-500 mt-1">Theo dõi tiến độ pick/pack</p>
                </div>
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
