import React, { useState } from 'react';
import { cn } from '@/lib/utils';
import { 
  Settings, 
  Database, 
  ArrowRightLeft, 
  CheckCircle, 
  AlertCircle, 
  Clock, 
  Play, 
  Pause, 
  RefreshCw,
  FileText,
  Download,
  Upload,
  Eye,
  Edit,
  Plus,
  Search,
  Filter,
  Calendar,
  BarChart3,
  Zap,
  Map,
  ArrowRight,
  ArrowUpDown,
  AlertTriangle,
  TrendingUp,
  Users,
  Package,
  DollarSign
} from 'lucide-react';

interface ERPSystem {
  id: string;
  name: string;
  type: 'sap' | 'oracle' | 'microsoft' | 'custom';
  version: string;
  status: 'connected' | 'disconnected' | 'error';
  lastSync: string;
  autoSync: boolean;
  endpoints: Array<{
    name: string;
    url: string;
    method: string;
    status: 'active' | 'inactive';
  }>;
  credentials: {
    apiKey?: string;
    username?: string;
    password?: string;
  };
}

interface DataMapping {
  id: string;
  sourceField: string;
  targetField: string;
  dataType: 'string' | 'number' | 'date' | 'boolean';
  transformation?: string;
  required: boolean;
  status: 'mapped' | 'unmapped' | 'error';
}

interface SyncLog {
  id: string;
  timestamp: string;
  type: 'full' | 'incremental' | 'manual';
  direction: 'wms_to_erp' | 'erp_to_wms';
  status: 'success' | 'failed' | 'in_progress';
  recordsProcessed: number;
  recordsTotal: number;
  errors?: string[];
  duration: number;
}

interface ReconciliationReport {
  id: string;
  period: string;
  generatedAt: string;
  status: 'completed' | 'in_progress' | 'failed';
  summary: {
    totalRecords: number;
    matchedRecords: number;
    unmatchedRecords: number;
    discrepancies: number;
  };
  details: Array<{
    entityType: string;
    wmsCount: number;
    erpCount: number;
    difference: number;
    issues: string[];
  }>;
}

export default function ERPIntegration() {
  const [erpSystems] = useState<ERPSystem[]>([
    {
      id: '1',
      name: 'SAP Business One',
      type: 'sap',
      version: '10.0',
      status: 'connected',
      lastSync: '2024-01-18 15:30',
      autoSync: true,
      endpoints: [
        { name: 'Products', url: '/api/products', method: 'GET', status: 'active' },
        { name: 'Orders', url: '/api/orders', method: 'POST', status: 'active' },
        { name: 'Inventory', url: '/api/inventory', method: 'PUT', status: 'active' }
      ],
      credentials: {
        apiKey: 'sap_************'
      }
    },
    {
      id: '2',
      name: 'Custom Accounting System',
      type: 'custom',
      version: '2.1',
      status: 'disconnected',
      lastSync: '-',
      autoSync: false,
      endpoints: [
        { name: 'Journal Entries', url: '/api/journal', method: 'POST', status: 'inactive' },
        { name: 'Chart of Accounts', url: '/api/accounts', method: 'GET', status: 'inactive' }
      ],
      credentials: {}
    }
  ]);

  const [dataMappings] = useState<DataMapping[]>([
    {
      id: '1',
      sourceField: 'product_sku',
      targetField: 'ItemCode',
      dataType: 'string',
      required: true,
      status: 'mapped'
    },
    {
      id: '2',
      sourceField: 'product_name',
      targetField: 'ItemName',
      dataType: 'string',
      required: true,
      status: 'mapped'
    },
    {
      id: '3',
      sourceField: 'quantity',
      targetField: 'Quantity',
      dataType: 'number',
      transformation: 'Math.round',
      required: true,
      status: 'mapped'
    },
    {
      id: '4',
      sourceField: 'unit_price',
      targetField: 'UnitPrice',
      dataType: 'number',
      transformation: 'parseFloat',
      required: true,
      status: 'mapped'
    }
  ]);

  const [syncLogs] = useState<SyncLog[]>([
    {
      id: '1',
      timestamp: '2024-01-18 15:30:00',
      type: 'incremental',
      direction: 'wms_to_erp',
      status: 'success',
      recordsProcessed: 45,
      recordsTotal: 45,
      duration: 12
    },
    {
      id: '2',
      timestamp: '2024-01-18 14:00:00',
      type: 'full',
      direction: 'erp_to_wms',
      status: 'success',
      recordsProcessed: 1024,
      recordsTotal: 1024,
      duration: 45
    }
  ]);

  const [reconciliationReports] = useState<ReconciliationReport[]>([
    {
      id: '1',
      period: 'Tháng 1/2024',
      generatedAt: '2024-01-18 16:00',
      status: 'completed',
      summary: {
        totalRecords: 1250,
        matchedRecords: 1245,
        unmatchedRecords: 5,
        discrepancies: 2
      },
      details: [
        {
          entityType: 'Products',
          wmsCount: 500,
          erpCount: 498,
          difference: 2,
          issues: ['Missing products in ERP', 'Inactive products not synced']
        },
        {
          entityType: 'Orders',
          wmsCount: 750,
          erpCount: 750,
          difference: 0,
          issues: []
        }
      ]
    }
  ]);

  const [activeTab, setActiveTab] = useState<'systems' | 'mapping' | 'sync' | 'reconciliation'>('systems');
  const [searchTerm, setSearchTerm] = useState('');

  const getStatusColor = (status: ERPSystem['status'] | DataMapping['status'] | SyncLog['status'] | ReconciliationReport['status']) => {
    switch (status) {
      case 'connected':
      case 'mapped':
      case 'success':
      case 'completed':
        return 'bg-green-50 text-green-700 border-green-200';
      case 'disconnected':
      case 'unmapped':
      case 'failed':
        return 'bg-red-50 text-red-700 border-red-200';
      case 'error':
        return 'bg-orange-50 text-orange-700 border-orange-200';
      case 'in_progress':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      default:
        return 'bg-gray-50 text-gray-700 border-gray-200';
    }
  };

  const getStatusText = (status: ERPSystem['status'] | DataMapping['status'] | SyncLog['status'] | ReconciliationReport['status']) => {
    switch (status) {
      case 'connected':
        return 'Đã kết nối';
      case 'disconnected':
        return 'Chưa kết nối';
      case 'error':
        return 'Lỗi';
      case 'mapped':
        return 'Đã ánh xạ';
      case 'unmapped':
        return 'Chưa ánh xạ';
      case 'success':
        return 'Thành công';
      case 'failed':
        return 'Thất bại';
      case 'in_progress':
        return 'Đang xử lý';
      case 'completed':
        return 'Hoàn thành';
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
            <div className="p-2 bg-purple-50 rounded-lg">
              <Database className="w-5 h-5 text-purple-600" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Tích hợp ERP/Accounting</h3>
              <p className="text-sm text-gray-500">Tự động đồng bộ dữ liệu sang ERP/kế toán</p>
            </div>
          </div>
          <div className="flex items-center space-x-3">
            <button className="flex items-center space-x-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50">
              <RefreshCw className="w-4 h-4" />
              <span className="text-sm font-medium">Đồng bộ ngay</span>
            </button>
            <button className="flex items-center space-x-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700">
              <Plus className="w-4 h-4" />
              <span className="text-sm font-medium">Thêm ERP</span>
            </button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        <div className="border-b border-gray-200">
          <nav className="flex space-x-8 px-6">
            {[
              { id: 'systems', name: 'Hệ thống ERP', icon: Database },
              { id: 'mapping', name: 'Mapping dữ liệu', icon: Map },
              { id: 'sync', name: 'Lịch sử đồng bộ', icon: ArrowUpDown },
              { id: 'reconciliation', name: 'Đối chiếu', icon: BarChart3 }
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={cn(
                    "flex items-center space-x-2 py-4 border-b-2 transition-colors",
                    activeTab === tab.id
                      ? "border-purple-500 text-purple-600"
                      : "border-transparent text-gray-500 hover:text-gray-700"
                  )}
                >
                  <Icon className="w-4 h-4" />
                  <span className="text-sm font-medium">{tab.name}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Content */}
        <div className="p-6">
          {activeTab === 'systems' && (
            <div className="space-y-4">
              {erpSystems.map((system) => (
                <div key={system.id} className="border rounded-lg p-4">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center space-x-4">
                      <div className={cn(
                        "w-12 h-12 rounded-lg flex items-center justify-center font-bold text-white",
                        system.type === 'sap' ? 'bg-blue-500' :
                        system.type === 'oracle' ? 'bg-red-500' :
                        system.type === 'microsoft' ? 'bg-green-500' : 'bg-gray-500'
                      )}>
                        {system.name.charAt(0)}
                      </div>
                      <div>
                        <div className="flex items-center space-x-3">
                          <h4 className="font-medium text-gray-900">{system.name}</h4>
                          <span className={cn(
                            "px-2 py-0.5 text-xs font-medium rounded-full border",
                            getStatusColor(system.status)
                          )}>
                            {getStatusText(system.status)}
                          </span>
                          {system.autoSync && (
                            <span className="text-xs text-purple-600 flex items-center space-x-1">
                              <Zap className="w-3 h-3" />
                              <span>Tự động</span>
                            </span>
                          )}
                        </div>
                        <div className="flex items-center space-x-4 mt-1">
                          <span className="text-sm text-gray-600">Version {system.version}</span>
                          <span className="text-sm text-gray-500">
                            Đồng bộ cuối: {system.lastSync}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center space-x-3">
                      <button className={cn(
                        "flex items-center space-x-2 px-3 py-1 rounded-lg text-sm font-medium transition-colors",
                        system.status === 'connected' 
                          ? "bg-red-50 text-red-700 hover:bg-red-100" 
                          : "bg-green-50 text-green-700 hover:bg-green-100"
                      )}>
                        {system.status === 'connected' ? (
                          <>
                            <Pause className="w-3 h-3" />
                            <span>Ngắt kết nối</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3 h-3" />
                            <span>Kết nối</span>
                          </>
                        )}
                      </button>
                      <button className="p-2 text-gray-400 hover:text-gray-600">
                        <Settings className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Endpoints */}
                  <div className="space-y-2">
                    <h5 className="text-sm font-medium text-gray-900">Endpoints</h5>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                      {system.endpoints.map((endpoint, index) => (
                        <div key={index} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                          <div className="flex items-center space-x-2">
                            <div className={cn(
                              "w-2 h-2 rounded-full",
                              endpoint.status === 'active' ? 'bg-green-500' : 'bg-gray-400'
                            )} />
                            <span className="text-sm text-gray-700">{endpoint.name}</span>
                          </div>
                          <span className="text-xs text-gray-500">{endpoint.method}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'mapping' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between mb-4">
                <h4 className="text-lg font-semibold text-gray-900">Mapping dữ liệu chuẩn</h4>
                <button className="flex items-center space-x-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700">
                  <Plus className="w-4 h-4" />
                  <span className="text-sm font-medium">Thêm mapping</span>
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-3 px-4 text-sm font-medium text-gray-900">Trường WMS</th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-gray-900">Trường ERP</th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-gray-900">Kiểu dữ liệu</th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-gray-900">Transform</th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-gray-900">Bắt buộc</th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-gray-900">Trạng thái</th>
                      <th className="text-left py-3 px-4 text-sm font-medium text-gray-900">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dataMappings.map((mapping) => (
                      <tr key={mapping.id} className="border-b">
                        <td className="py-3 px-4">
                          <div className="flex items-center space-x-2">
                            <Package className="w-4 h-4 text-gray-400" />
                            <span className="text-sm text-gray-900">{mapping.sourceField}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center space-x-2">
                            <Database className="w-4 h-4 text-gray-400" />
                            <span className="text-sm text-gray-900">{mapping.targetField}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-1 text-xs bg-gray-100 text-gray-700 rounded">
                            {mapping.dataType}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          {mapping.transformation ? (
                            <span className="text-sm text-gray-600">{mapping.transformation}</span>
                          ) : (
                            <span className="text-sm text-gray-400">-</span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          {mapping.required ? (
                            <CheckCircle className="w-4 h-4 text-green-500" />
                          ) : (
                            <span className="text-sm text-gray-400">-</span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <span className={cn(
                            "px-2 py-1 text-xs font-medium rounded-full border",
                            getStatusColor(mapping.status)
                          )}>
                            {getStatusText(mapping.status)}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center space-x-1">
                            <button className="p-1 text-gray-400 hover:text-gray-600">
                              <Edit className="w-3 h-3" />
                            </button>
                            <button className="p-1 text-gray-400 hover:text-gray-600">
                              <Eye className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'sync' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between mb-4">
                <h4 className="text-lg font-semibold text-gray-900">Lịch sử đồng bộ</h4>
                <button className="flex items-center space-x-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700">
                  <RefreshCw className="w-4 h-4" />
                  <span className="text-sm font-medium">Đồng bộ thủ công</span>
                </button>
              </div>

              {syncLogs.map((log) => (
                <div key={log.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                  <div className="flex items-center space-x-4">
                    <div className={cn(
                      "p-2 rounded-lg",
                      log.status === 'success' ? 'bg-green-100' :
                      log.status === 'failed' ? 'bg-red-100' : 'bg-blue-100'
                    )}>
                      {log.status === 'success' ? 
                        <CheckCircle className="w-5 h-5 text-green-600" /> :
                        log.status === 'failed' ?
                        <AlertCircle className="w-5 h-5 text-red-600" /> :
                        <Clock className="w-5 h-5 text-blue-600" />
                      }
                    </div>
                    <div>
                      <div className="flex items-center space-x-3">
                        <h4 className="font-medium text-gray-900">
                          {log.type === 'full' ? 'Đồng bộ đầy đủ' : 'Đồng bộ tăng dần'}
                        </h4>
                        <span className={cn(
                          "px-2 py-0.5 text-xs font-medium rounded-full border",
                          getStatusColor(log.status)
                        )}>
                          {getStatusText(log.status)}
                        </span>
                      </div>
                      <div className="flex items-center space-x-4 mt-1">
                        <span className="text-sm text-gray-600">
                          {log.direction === 'wms_to_erp' ? 'WMS → ERP' : 'ERP → WMS'}
                        </span>
                        <span className="text-sm text-gray-500">{log.timestamp}</span>
                        <span className="text-sm text-gray-500">
                          {log.recordsProcessed}/{log.recordsTotal} bản ghi
                        </span>
                        <span className="text-sm text-gray-500">{log.duration}s</span>
                      </div>
                      {log.errors && log.errors.length > 0 && (
                        <div className="mt-2">
                          <div className="text-sm text-red-600 font-medium">Lỗi:</div>
                          {log.errors.map((error, index) => (
                            <div key={index} className="text-xs text-red-600">• {error}</div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center space-x-2">
                    <button className="p-2 text-gray-400 hover:text-gray-600">
                      <Eye className="w-4 h-4" />
                    </button>
                    <button className="p-2 text-gray-400 hover:text-gray-600">
                      <Download className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'reconciliation' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between mb-4">
                <h4 className="text-lg font-semibold text-gray-900">Báo cáo đối chiếu</h4>
                <button className="flex items-center space-x-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700">
                  <BarChart3 className="w-4 h-4" />
                  <span className="text-sm font-medium">Tạo báo cáo</span>
                </button>
              </div>

              {reconciliationReports.map((report) => (
                <div key={report.id} className="border rounded-lg p-4">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <div className="flex items-center space-x-3">
                        <h4 className="font-medium text-gray-900">Báo cáo {report.period}</h4>
                        <span className={cn(
                          "px-2 py-0.5 text-xs font-medium rounded-full border",
                          getStatusColor(report.status)
                        )}>
                          {getStatusText(report.status)}
                        </span>
                      </div>
                      <p className="text-sm text-gray-500 mt-1">Tạo lúc: {report.generatedAt}</p>
                    </div>

                    <div className="flex items-center space-x-2">
                      <button className="p-2 text-gray-400 hover:text-gray-600">
                        <Eye className="w-4 h-4" />
                      </button>
                      <button className="p-2 text-gray-400 hover:text-gray-600">
                        <Download className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Summary */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                    <div className="bg-gray-50 p-3 rounded-lg">
                      <div className="text-xs text-gray-500 mb-1">Tổng bản ghi</div>
                      <div className="text-lg font-medium text-gray-900">{report.summary.totalRecords}</div>
                    </div>
                    <div className="bg-green-50 p-3 rounded-lg">
                      <div className="text-xs text-green-600 mb-1">Khớp</div>
                      <div className="text-lg font-medium text-green-700">{report.summary.matchedRecords}</div>
                    </div>
                    <div className="bg-yellow-50 p-3 rounded-lg">
                      <div className="text-xs text-yellow-600 mb-1">Không khớp</div>
                      <div className="text-lg font-medium text-yellow-700">{report.summary.unmatchedRecords}</div>
                    </div>
                    <div className="bg-red-50 p-3 rounded-lg">
                      <div className="text-xs text-red-600 mb-1">Chênh lệch</div>
                      <div className="text-lg font-medium text-red-700">{report.summary.discrepancies}</div>
                    </div>
                  </div>

                  {/* Details */}
                  <div className="space-y-3">
                    <h5 className="text-sm font-medium text-gray-900">Chi tiết theo đối tượng</h5>
                    {report.details.map((detail, index) => (
                      <div key={index} className="p-3 bg-gray-50 rounded-lg">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm font-medium text-gray-900">{detail.entityType}</span>
                          {detail.difference !== 0 && (
                            <span className="text-sm text-red-600 font-medium">
                              Chênh lệch: {detail.difference}
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-3 gap-4 text-sm">
                          <div>
                            <span className="text-gray-500">WMS: </span>
                            <span className="text-gray-900">{detail.wmsCount}</span>
                          </div>
                          <div>
                            <span className="text-gray-500">ERP: </span>
                            <span className="text-gray-900">{detail.erpCount}</span>
                          </div>
                          <div>
                            <span className="text-gray-500">Khớp: </span>
                            <span className="text-gray-900">{Math.min(detail.wmsCount, detail.erpCount)}</span>
                          </div>
                        </div>
                        {detail.issues.length > 0 && (
                          <div className="mt-2">
                            <div className="text-xs text-red-600 font-medium mb-1">Vấn đề:</div>
                            {detail.issues.map((issue, issueIndex) => (
                              <div key={issueIndex} className="text-xs text-red-600">• {issue}</div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Automation Settings */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Cài đặt Tự động hóa</h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <h4 className="font-medium text-gray-900">Đồng bộ tự động</h4>
            <div className="space-y-3">
              <label className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                <input type="checkbox" defaultChecked className="w-4 h-4 text-purple-600 rounded border-gray-300" />
                <div className="flex-1">
                  <span className="text-sm font-medium text-gray-900">Đồng bộ thời gian thực</span>
                  <p className="text-xs text-gray-500 mt-1">Đồng bộ ngay khi có thay đổi dữ liệu</p>
                </div>
              </label>
              <label className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                <input type="checkbox" defaultChecked className="w-4 h-4 text-purple-600 rounded border-gray-300" />
                <div className="flex-1">
                  <span className="text-sm font-medium text-gray-900">Đồng bộ theo lịch</span>
                  <p className="text-xs text-gray-500 mt-1">Đồng bộ định kỳ theo lịch đã cài đặt</p>
                </div>
              </label>
              <label className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                <input type="checkbox" defaultChecked className="w-4 h-4 text-purple-600 rounded border-gray-300" />
                <div className="flex-1">
                  <span className="text-sm font-medium text-gray-900">Xử lý lỗi tự động</span>
                  <p className="text-xs text-gray-500 mt-1">Tự động thử lại khi đồng bộ thất bại</p>
                </div>
              </label>
            </div>
          </div>

          <div className="space-y-4">
            <h4 className="font-medium text-gray-900">Đối chiếu định kỳ</h4>
            <div className="space-y-3">
              <label className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                <input type="checkbox" defaultChecked className="w-4 h-4 text-purple-600 rounded border-gray-300" />
                <div className="flex-1">
                  <span className="text-sm font-medium text-gray-900">Đối chiếu hàng ngày</span>
                  <p className="text-xs text-gray-500 mt-1">Tự động đối chiếu số liệu cuối ngày</p>
                </div>
              </label>
              <label className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                <input type="checkbox" defaultChecked className="w-4 h-4 text-purple-600 rounded border-gray-300" />
                <div className="flex-1">
                  <span className="text-sm font-medium text-gray-900">Báo cáo tự động</span>
                  <p className="text-xs text-gray-500 mt-1">Gửi báo cáo đối chiếu qua email</p>
                </div>
              </label>
              <label className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                <input type="checkbox" defaultChecked className="w-4 h-4 text-purple-600 rounded border-gray-300" />
                <div className="flex-1">
                  <span className="text-sm font-medium text-gray-900">Cảnh báo chênh lệch</span>
                  <p className="text-xs text-gray-500 mt-1">Thông báo khi phát hiện chênh lệch</p>
                </div>
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
