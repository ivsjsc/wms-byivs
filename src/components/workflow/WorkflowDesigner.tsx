import React, { useState } from 'react';
import { cn } from '@/lib/utils';
import { 
  FileText, 
  Plus, 
  Settings, 
  Play, 
  Pause, 
  Edit, 
  Trash2, 
  Eye, 
  Copy, 
  Save,
  ArrowRight,
  Circle,
  Square,
  Diamond,
  Triangle,
  Hexagon,
  Zap,
  Clock,
  CheckCircle,
  AlertCircle,
  Users,
  Package,
  Mail,
  Phone,
  Calendar,
  Search,
  Filter,
  ChevronRight,
  ChevronDown,
  GripVertical,
  MoreVertical
} from 'lucide-react';

interface WorkflowStep {
  id: string;
  name: string;
  type: 'start' | 'process' | 'decision' | 'end' | 'action';
  description: string;
  position: { x: number; y: number };
  config: {
    assignee?: string;
    duration?: number;
    conditions?: string[];
    actions?: string[];
    autoExecute?: boolean;
    notifications?: boolean;
  };
  connections: Array<{
    to: string;
    condition?: string;
    label?: string;
  }>;
}

interface Workflow {
  id: string;
  name: string;
  description: string;
  category: string;
  status: 'draft' | 'active' | 'inactive' | 'archived';
  steps: WorkflowStep[];
  triggers: Array<{
    type: 'manual' | 'scheduled' | 'event';
    config: any;
  }>;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  version: number;
}

interface WorkflowTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  industry: string;
  steps: Omit<WorkflowStep, 'id' | 'position'>[];
  icon: string;
}

export default function WorkflowDesigner() {
  const [workflows] = useState<Workflow[]>([
    {
      id: '1',
      name: 'Quy trình nhập kho tự động',
      description: 'Tự động hóa quy trình nhập hàng từ nhà cung cấp',
      category: 'Inventory',
      status: 'active',
      steps: [
        {
          id: '1',
          name: 'Bắt đầu',
          type: 'start',
          description: 'Khi có đơn đặt hàng',
          position: { x: 100, y: 100 },
          config: {},
          connections: [{ to: '2' }]
        },
        {
          id: '2',
          name: 'Kiểm tra đơn hàng',
          type: 'process',
          description: 'Xác thực thông tin đơn hàng',
          position: { x: 250, y: 100 },
          config: {
            assignee: 'warehouse_staff',
            duration: 15,
            autoExecute: true
          },
          connections: [{ to: '3' }]
        },
        {
          id: '3',
          name: 'Nhận hàng',
          type: 'process',
          description: 'Tiến hành nhận hàng vào kho',
          position: { x: 400, y: 100 },
          config: {
            assignee: 'warehouse_staff',
            duration: 30,
            autoExecute: false
          },
          connections: [{ to: '4' }]
        },
        {
          id: '4',
          name: 'Kết thúc',
          type: 'end',
          description: 'Hoàn tất quy trình',
          position: { x: 550, y: 100 },
          config: {},
          connections: []
        }
      ],
      triggers: [
        {
          type: 'event',
          config: { event: 'purchase_order_created' }
        }
      ],
      createdAt: '2024-01-15',
      updatedAt: '2024-01-18',
      createdBy: 'Admin',
      version: 2
    },
    {
      id: '2',
      name: 'Quy trình xuất kho',
      description: 'Xử lý đơn hàng xuất kho tự động',
      category: 'Inventory',
      status: 'active',
      steps: [
        {
          id: '1',
          name: 'Bắt đầu',
          type: 'start',
          description: 'Khi có đơn hàng mới',
          position: { x: 100, y: 100 },
          config: {},
          connections: [{ to: '2' }]
        },
        {
          id: '2',
          name: 'Kiểm tra tồn kho',
          type: 'decision',
          description: 'Kiểm tra số lượng tồn kho',
          position: { x: 250, y: 100 },
          config: {
            conditions: ['quantity_available'],
            autoExecute: true
          },
          connections: [
            { to: '3', condition: 'available', label: 'Đủ hàng' },
            { to: '4', condition: 'insufficient', label: 'Thiếu hàng' }
          ]
        }
      ],
      triggers: [
        {
          type: 'event',
          config: { event: 'sales_order_created' }
        }
      ],
      createdAt: '2024-01-10',
      updatedAt: '2024-01-16',
      createdBy: 'Admin',
      version: 1
    }
  ]);

  const [templates] = useState<WorkflowTemplate[]>([
    {
      id: '1',
      name: 'Quy trình bán lẻ',
      description: 'Workflow chuẩn cho ngành bán lẻ',
      category: 'Retail',
      industry: 'Retail',
      steps: [
        {
          name: 'Tiếp nhận đơn hàng',
          type: 'start',
          description: 'Nhận đơn hàng từ khách hàng',
          config: {}
        },
        {
          name: 'Xác nhận đơn hàng',
          type: 'process',
          description: 'Kiểm tra và xác nhận thông tin',
          config: { autoExecute: true }
        },
        {
          name: 'Chuẩn bị hàng',
          type: 'process',
          description: 'Lấy hàng và đóng gói',
          config: { assignee: 'picker' }
        }
      ],
      icon: '🛒'
    },
    {
      id: '2',
      name: 'Quy trình sản xuất',
      description: 'Workflow cho ngành sản xuất',
      category: 'Manufacturing',
      industry: 'Manufacturing',
      steps: [
        {
          name: 'Đặt nguyên vật liệu',
          type: 'start',
          description: 'Yêu cầu nguyên vật liệu',
          config: {}
        },
        {
          name: 'Kiểm tra chất lượng',
          type: 'process',
          description: 'QC nguyên vật liệu',
          config: { autoExecute: true }
        }
      ],
      icon: '🏭'
    }
  ]);

  const [activeTab, setActiveTab] = useState<'workflows' | 'templates' | 'designer'>('workflows');
  const [selectedWorkflow, setSelectedWorkflow] = useState<Workflow | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  const getStatusColor = (status: Workflow['status']) => {
    switch (status) {
      case 'active':
        return 'bg-green-50 text-green-700 border-green-200';
      case 'draft':
        return 'bg-gray-50 text-gray-700 border-gray-200';
      case 'inactive':
        return 'bg-red-50 text-red-700 border-red-200';
      case 'archived':
        return 'bg-yellow-50 text-yellow-700 border-yellow-200';
      default:
        return 'bg-gray-50 text-gray-700 border-gray-200';
    }
  };

  const getStatusText = (status: Workflow['status']) => {
    switch (status) {
      case 'active':
        return 'Đang hoạt động';
      case 'draft':
        return 'Bản nháp';
      case 'inactive':
        return 'Ngừng hoạt động';
      case 'archived':
        return 'Lưu trữ';
      default:
        return 'Không xác định';
    }
  };

  const getStepIcon = (type: WorkflowStep['type']) => {
    switch (type) {
      case 'start':
        return Circle;
      case 'process':
        return Square;
      case 'decision':
        return Diamond;
      case 'end':
        return Circle;
      case 'action':
        return Hexagon;
      default:
        return Square;
    }
  };

  const getStepColor = (type: WorkflowStep['type']) => {
    switch (type) {
      case 'start':
        return 'bg-green-100 border-green-300 text-green-700';
      case 'process':
        return 'bg-blue-100 border-blue-300 text-blue-700';
      case 'decision':
        return 'bg-yellow-100 border-yellow-300 text-yellow-700';
      case 'end':
        return 'bg-red-100 border-red-300 text-red-700';
      case 'action':
        return 'bg-purple-100 border-purple-300 text-purple-700';
      default:
        return 'bg-gray-100 border-gray-300 text-gray-700';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-indigo-50 rounded-lg">
              <FileText className="w-5 h-5 text-indigo-600" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Workflow Tùy chỉnh</h3>
              <p className="text-sm text-gray-500">Thiết lập quy trình riêng theo ngành</p>
            </div>
          </div>
          <div className="flex items-center space-x-3">
            <button className="flex items-center space-x-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50">
              <Settings className="w-4 h-4" />
              <span className="text-sm font-medium">Cài đặt</span>
            </button>
            <button className="flex items-center space-x-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700">
              <Plus className="w-4 h-4" />
              <span className="text-sm font-medium">Tạo workflow</span>
            </button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        <div className="border-b border-gray-200">
          <nav className="flex space-x-8 px-6">
            {[
              { id: 'workflows', name: 'Workflow', icon: FileText },
              { id: 'templates', name: 'Mẫu workflow', icon: Copy },
              { id: 'designer', name: 'Thiết kế', icon: Edit }
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={cn(
                    "flex items-center space-x-2 py-4 border-b-2 transition-colors",
                    activeTab === tab.id
                      ? "border-indigo-500 text-indigo-600"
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

        {/* Search and Filter */}
        {(activeTab === 'workflows' || activeTab === 'templates') && (
          <div className="p-6 border-b border-gray-200">
            <div className="flex items-center space-x-4">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Tìm kiếm workflow..."
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
              <button className="flex items-center space-x-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50">
                <Filter className="w-4 h-4" />
                <span className="text-sm font-medium">Lọc</span>
              </button>
            </div>
          </div>
        )}

        {/* Content */}
        <div className="p-6">
          {activeTab === 'workflows' && (
            <div className="space-y-4">
              {workflows.filter(workflow =>
                workflow.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                workflow.description.toLowerCase().includes(searchTerm.toLowerCase())
              ).map((workflow) => (
                <div key={workflow.id} className="border rounded-lg p-4">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center space-x-4">
                      <div className="p-3 bg-indigo-100 rounded-lg">
                        <FileText className="w-6 h-6 text-indigo-600" />
                      </div>
                      <div>
                        <div className="flex items-center space-x-3">
                          <h4 className="font-medium text-gray-900">{workflow.name}</h4>
                          <span className={cn(
                            "px-2 py-0.5 text-xs font-medium rounded-full border",
                            getStatusColor(workflow.status)
                          )}>
                            {getStatusText(workflow.status)}
                          </span>
                          <span className="px-2 py-0.5 text-xs bg-gray-100 text-gray-700 rounded-full">
                            v{workflow.version}
                          </span>
                        </div>
                        <p className="text-sm text-gray-600 mt-1">{workflow.description}</p>
                        <div className="flex items-center space-x-4 mt-2">
                          <span className="text-xs text-gray-500">
                            {workflow.steps.length} bước
                          </span>
                          <span className="text-xs text-gray-500">
                            Danh mục: {workflow.category}
                          </span>
                          <span className="text-xs text-gray-500">
                            Tạo bởi: {workflow.createdBy}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center space-x-3">
                      <button className={cn(
                        "flex items-center space-x-2 px-3 py-1 rounded-lg text-sm font-medium transition-colors",
                        workflow.status === 'active' 
                          ? "bg-red-50 text-red-700 hover:bg-red-100" 
                          : "bg-green-50 text-green-700 hover:bg-green-100"
                      )}>
                        {workflow.status === 'active' ? (
                          <>
                            <Pause className="w-3 h-3" />
                            <span>Dừng</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3 h-3" />
                            <span>Bắt đầu</span>
                          </>
                        )}
                      </button>
                      <div className="flex items-center space-x-1">
                        <button className="p-2 text-gray-400 hover:text-gray-600">
                          <Eye className="w-4 h-4" />
                        </button>
                        <button className="p-2 text-gray-400 hover:text-gray-600">
                          <Edit className="w-4 h-4" />
                        </button>
                        <button className="p-2 text-gray-400 hover:text-gray-600">
                          <Copy className="w-4 h-4" />
                        </button>
                        <button className="p-2 text-gray-400 hover:text-red-600">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Workflow Preview */}
                  <div className="border-t pt-4">
                    <div className="flex items-center space-x-2 overflow-x-auto">
                      {workflow.steps.slice(0, 5).map((step, index) => {
                        const Icon = getStepIcon(step.type);
                        return (
                          <React.Fragment key={step.id}>
                            <div className={cn(
                              "flex items-center space-x-2 px-3 py-2 rounded-lg border min-w-0",
                              getStepColor(step.type)
                            )}>
                              <Icon className="w-4 h-4 flex-shrink-0" />
                              <span className="text-sm font-medium truncate">{step.name}</span>
                              {step.config.autoExecute && (
                                <Zap className="w-3 h-3 flex-shrink-0" />
                              )}
                            </div>
                            {index < workflow.steps.slice(0, 5).length - 1 && (
                              <ChevronRight className="w-4 h-4 text-gray-400 flex-shrink-0" />
                            )}
                          </React.Fragment>
                        );
                      })}
                      {workflow.steps.length > 5 && (
                        <>
                          <ChevronRight className="w-4 h-4 text-gray-400" />
                          <span className="text-sm text-gray-500">+{workflow.steps.length - 5} bước</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'templates' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {templates.filter(template =>
                template.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                template.description.toLowerCase().includes(searchTerm.toLowerCase())
              ).map((template) => (
                <div key={template.id} className="border rounded-lg p-4 hover:shadow-md transition-shadow">
                  <div className="flex items-center space-x-3 mb-3">
                    <div className="text-2xl">{template.icon}</div>
                    <div>
                      <h4 className="font-medium text-gray-900">{template.name}</h4>
                      <p className="text-xs text-gray-500">{template.industry}</p>
                    </div>
                  </div>
                  <p className="text-sm text-gray-600 mb-3">{template.description}</p>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-500">{template.steps.length} bước</span>
                    <button className="px-3 py-1 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700">
                      Sử dụng
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'designer' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between mb-4">
                <h4 className="text-lg font-semibold text-gray-900">Thiết kế Workflow</h4>
                <div className="flex items-center space-x-2">
                  <button className="flex items-center space-x-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50">
                    <Save className="w-4 h-4" />
                    <span className="text-sm font-medium">Lưu</span>
                  </button>
                  <button className="flex items-center space-x-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700">
                    <Play className="w-4 h-4" />
                    <span className="text-sm font-medium">Test</span>
                  </button>
                </div>
              </div>

              {/* Canvas Area */}
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 min-h-[500px] bg-gray-50">
                <div className="text-center text-gray-500">
                  <FileText className="w-12 h-12 mx-auto mb-4 text-gray-400" />
                  <p className="text-lg font-medium mb-2">Kéo và thả các bước để tạo workflow</p>
                  <p className="text-sm">Bắt đầu bằng cách thêm một bước bắt đầu hoặc chọn từ mẫu có sẵn</p>
                </div>
              </div>

              {/* Step Palette */}
              <div className="border rounded-lg p-4">
                <h5 className="text-sm font-medium text-gray-900 mb-3">Các loại bước</h5>
                <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                  {[
                    { type: 'start', name: 'Bắt đầu', icon: Circle, color: 'green' },
                    { type: 'process', name: 'Xử lý', icon: Square, color: 'blue' },
                    { type: 'decision', name: 'Quyết định', icon: Diamond, color: 'yellow' },
                    { type: 'action', name: 'Hành động', icon: Hexagon, color: 'purple' },
                    { type: 'end', name: 'Kết thúc', icon: Circle, color: 'red' }
                  ].map((stepType) => {
                    const Icon = stepType.icon;
                    return (
                      <button
                        key={stepType.type}
                        className="flex flex-col items-center space-y-2 p-3 border rounded-lg hover:bg-gray-50"
                      >
                        <Icon className={cn(
                          "w-6 h-6",
                          stepType.color === 'green' ? 'text-green-600' :
                          stepType.color === 'blue' ? 'text-blue-600' :
                          stepType.color === 'yellow' ? 'text-yellow-600' :
                          stepType.color === 'purple' ? 'text-purple-600' :
                          'text-red-600'
                        )} />
                        <span className="text-xs text-gray-700">{stepType.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Automation Settings */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Cài đặt Tự động hóa</h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <h4 className="font-medium text-gray-900">Thực thi tự động</h4>
            <div className="space-y-3">
              <label className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                <input type="checkbox" defaultChecked className="w-4 h-4 text-indigo-600 rounded border-gray-300" />
                <div className="flex-1">
                  <span className="text-sm font-medium text-gray-900">Thực thi bước tự động</span>
                  <p className="text-xs text-gray-500 mt-1">Tự động thực hiện các bước được cấu hình</p>
                </div>
              </label>
              <label className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                <input type="checkbox" defaultChecked className="w-4 h-4 text-indigo-600 rounded border-gray-300" />
                <div className="flex-1">
                  <span className="text-sm font-medium text-gray-900">Gửi thông báo tự động</span>
                  <p className="text-xs text-gray-500 mt-1">Thông báo khi có bước hoàn thành/lỗi</p>
                </div>
              </label>
              <label className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                <input type="checkbox" defaultChecked className="w-4 h-4 text-indigo-600 rounded border-gray-300" />
                <div className="flex-1">
                  <span className="text-sm font-medium text-gray-900">Gán người xử lý tự động</span>
                  <p className="text-xs text-gray-500 mt-1">Tự động gán cho người phù hợp</p>
                </div>
              </label>
            </div>
          </div>

          <div className="space-y-4">
            <h4 className="font-medium text-gray-900">Monitor & Optimize</h4>
            <div className="space-y-3">
              <label className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                <input type="checkbox" defaultChecked className="w-4 h-4 text-indigo-600 rounded border-gray-300" />
                <div className="flex-1">
                  <span className="text-sm font-medium text-gray-900">Theo dõi hiệu suất</span>
                  <p className="text-xs text-gray-500 mt-1">Theo dõi thời gian thực thi workflow</p>
                </div>
              </label>
              <label className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                <input type="checkbox" defaultChecked className="w-4 h-4 text-indigo-600 rounded border-gray-300" />
                <div className="flex-1">
                  <span className="text-sm font-medium text-gray-900">Tối ưu hóa tự động</span>
                  <p className="text-xs text-gray-500 mt-1">Gợi ý cải thiện workflow</p>
                </div>
              </label>
              <label className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                <input type="checkbox" defaultChecked className="w-4 h-4 text-indigo-600 rounded border-gray-300" />
                <div className="flex-1">
                  <span className="text-sm font-medium text-gray-900">Backup tự động</span>
                  <p className="text-xs text-gray-500 mt-1">Tự động backup các workflow</p>
                </div>
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
