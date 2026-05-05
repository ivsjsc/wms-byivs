import React, { useState, useEffect } from 'react';
import {
  Search,
  Filter,
  Download,
  RefreshCw,
  Calendar,
  User,
  Activity,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Clock,
  FileText,
  Building,
  Package,
  Truck,
  Settings,
  ChevronDown,
  Eye,
  Trash2,
  Edit,
  Plus,
  ArrowRight,
  Info,
  Upload,
} from 'lucide-react';
import {
  AuditLog,
  AuditFilter,
  AuditAction,
  AuditTargetType,
  AUDIT_ACTION_LABELS,
  AUDIT_TARGET_LABELS,
} from '../../types/admin';
import { AuditService } from '../../services/auditService';
import { formatDateTimeVN } from '../../lib/format';
import { Role } from '../../lib/auth';

interface AuditLogViewerProps {
  orgId: string;
  currentUserRole?: Role;
  currentUserId?: string;
}

export default function AuditLogViewer({ orgId, currentUserRole, currentUserId }: AuditLogViewerProps) {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<AuditFilter>({
    sortBy: 'timestamp',
    sortOrder: 'desc',
  });
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);

  // Load audit logs
  useEffect(() => {
    loadLogs();
  }, [orgId, filter]);

  const loadLogs = async () => {
    setLoading(true);
    try {
      const logList = await AuditService.getAuditLogs(orgId, {
        ...filter,
        search: searchTerm || undefined,
      }, 100, currentUserRole, currentUserId);
      setLogs(logList);
    } catch (error) {
      console.error('Error loading audit logs:', error);
      // Show clear error message for permission issues
      if (error?.message?.includes('không có quyền')) {
        alert('Bạn không có quyền xem nhật ký hệ thống');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleExportCSV = () => {
    const csv = AuditService.exportToCSV(logs);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `audit_logs_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getActionIcon = (action: AuditAction) => {
    const iconMap: Record<AuditAction, React.ReactNode> = {
      CREATE_USER: <Plus className="h-4 w-4" />,
      UPDATE_USER: <Edit className="h-4 w-4" />,
      DELETE_USER: <Trash2 className="h-4 w-4" />,
      ACTIVATE_USER: <CheckCircle className="h-4 w-4" />,
      DEACTIVATE_USER: <XCircle className="h-4 w-4" />,
      CHANGE_ROLE: <Settings className="h-4 w-4" />,
      LOGIN_SUCCESS: <User className="h-4 w-4" />,
      LOGIN_FAILED: <XCircle className="h-4 w-4" />,
      LOGOUT: <User className="h-4 w-4" />,
      PASSWORD_CHANGE: <Settings className="h-4 w-4" />,
      PASSWORD_RESET: <RefreshCw className="h-4 w-4" />,
      CREATE_WAREHOUSE: <Building className="h-4 w-4" />,
      UPDATE_WAREHOUSE: <Edit className="h-4 w-4" />,
      DELETE_WAREHOUSE: <Trash2 className="h-4 w-4" />,
      CREATE_PRODUCT: <Package className="h-4 w-4" />,
      UPDATE_PRODUCT: <Edit className="h-4 w-4" />,
      DELETE_PRODUCT: <Trash2 className="h-4 w-4" />,
      INBOUND_CREATE: <Download className="h-4 w-4" />,
      INBOUND_UPDATE: <Edit className="h-4 w-4" />,
      INBOUND_DELETE: <Trash2 className="h-4 w-4" />,
      OUTBOUND_CREATE: <Package className="h-4 w-4" />,
      OUTBOUND_UPDATE: <Edit className="h-4 w-4" />,
      OUTBOUND_DELETE: <Trash2 className="h-4 w-4" />,
      TRANSFER_CREATE: <ArrowRight className="h-4 w-4" />,
      TRANSFER_UPDATE: <Edit className="h-4 w-4" />,
      TRANSFER_DELETE: <Trash2 className="h-4 w-4" />,
      STOCKTAKE_CREATE: <FileText className="h-4 w-4" />,
      STOCKTAKE_UPDATE: <Edit className="h-4 w-4" />,
      STOCKTAKE_DELETE: <Trash2 className="h-4 w-4" />,
      APPROVAL_REQUEST: <Clock className="h-4 w-4" />,
      APPROVAL_APPROVE: <CheckCircle className="h-4 w-4" />,
      APPROVAL_REJECT: <XCircle className="h-4 w-4" />,
      EXPORT_DATA: <Download className="h-4 w-4" />,
      IMPORT_DATA: <Upload className="h-4 w-4" />,
      SYSTEM_BACKUP: <Settings className="h-4 w-4" />,
      SYSTEM_RESTORE: <RefreshCw className="h-4 w-4" />,
      SETTINGS_UPDATE: <Settings className="h-4 w-4" />,
      VIEW_SENSITIVE_DATA: <Eye className="h-4 w-4" />,
    };
    return iconMap[action] || <Activity className="h-4 w-4" />;
  };

  const getSeverityColor = (severity: string) => {
    const colors = {
      low: 'text-gray-600 bg-gray-100',
      medium: 'text-blue-600 bg-blue-100',
      high: 'text-orange-600 bg-orange-100',
      critical: 'text-red-600 bg-red-100',
    };
    return colors[severity as keyof typeof colors] || 'text-gray-600 bg-gray-100';
  };

  const getSuccessIcon = (success: boolean) => {
    return success ? (
      <CheckCircle className="h-4 w-4 text-green-600" />
    ) : (
      <XCircle className="h-4 w-4 text-red-600" />
    );
  };

  const getImpactColor = (impact: string) => {
    const colors = {
      none: 'text-gray-600',
      local: 'text-blue-600',
      department: 'text-purple-600',
      organization: 'text-orange-600',
      system: 'text-red-600',
    };
    return colors[impact as keyof typeof colors] || 'text-gray-600';
  };

  return (
    <div className="space-y-4">
      {/* Header with actions */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <h2 className="text-lg font-semibold">Nhật ký hoạt động</h2>
          <div className="text-sm text-muted-foreground">
            {logs.length} bản ghi
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowFilterPanel(!showFilterPanel)}
            className="inline-flex items-center gap-2 h-9 px-3 rounded-md border border-input text-sm"
          >
            <Filter className="h-4 w-4" />
            Bộ lọc
          </button>
          
          <button
            onClick={handleExportCSV}
            className="inline-flex items-center gap-2 h-9 px-3 rounded-md border border-input text-sm"
          >
            <Download className="h-4 w-4" />
            Xuất CSV
          </button>
          
          <button
            onClick={loadLogs}
            className="inline-flex items-center gap-2 h-9 px-3 rounded-md border border-input text-sm"
          >
            <RefreshCw className="h-4 w-4" />
            Làm mới
          </button>
        </div>
      </div>

      {/* Search bar */}
      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Tìm kiếm theo người dùng, hành động, đối tượng..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full h-10 pl-10 pr-4 rounded-md border border-input bg-background text-sm"
          />
        </div>
      </div>

      {/* Filter panel */}
      {showFilterPanel && (
        <div className="bg-card border border-border rounded-lg p-4">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <div>
              <label className="block text-xs font-medium text-foreground/80 mb-1">
                Hành động
              </label>
              <select
                value={filter.action || 'all'}
                onChange={(e) => setFilter({ ...filter, action: e.target.value as AuditAction | 'all' })}
                className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
              >
                <option value="all">Tất cả</option>
                <optgroup label="Người dùng">
                  <option value="CREATE_USER">Tạo người dùng</option>
                  <option value="UPDATE_USER">Cập nhật người dùng</option>
                  <option value="DELETE_USER">Xóa người dùng</option>
                  <option value="CHANGE_ROLE">Thay đổi vai trò</option>
                </optgroup>
                <optgroup label="Đăng nhập">
                  <option value="LOGIN_SUCCESS">Đăng nhập thành công</option>
                  <option value="LOGIN_FAILED">Đăng nhập thất bại</option>
                  <option value="LOGOUT">Đăng xuất</option>
                </optgroup>
                <optgroup label="Dữ liệu">
                  <option value="CREATE_WAREHOUSE">Tạo kho</option>
                  <option value="CREATE_PRODUCT">Tạo sản phẩm</option>
                  <option value="INBOUND_CREATE">Tạo phiếu nhập</option>
                  <option value="OUTBOUND_CREATE">Tạo phiếu xuất</option>
                </optgroup>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-foreground/80 mb-1">
                Đối tượng
              </label>
              <select
                value={filter.targetType || 'all'}
                onChange={(e) => setFilter({ ...filter, targetType: e.target.value as AuditTargetType | 'all' })}
                className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
              >
                <option value="all">Tất cả</option>
                <option value="user">Người dùng</option>
                <option value="warehouse">Kho</option>
                <option value="product">Sản phẩm</option>
                <option value="inbound">Phiếu nhập</option>
                <option value="outbound">Phiếu xuất</option>
                <option value="transfer">Phiếu điều chuyển</option>
                <option value="stocktake">Phiếu kiểm kê</option>
                <option value="order">Đơn hàng</option>
                <option value="system_settings">Cài đặt hệ thống</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-foreground/80 mb-1">
                Mức độ nghiêm trọng
              </label>
              <select
                value={filter.severity || 'all'}
                onChange={(e) => setFilter({ ...filter, severity: e.target.value as any })}
                className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
              >
                <option value="all">Tất cả</option>
                <option value="critical">Khẩn cấp</option>
                <option value="high">Cao</option>
                <option value="medium">Trung bình</option>
                <option value="low">Thấp</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-foreground/80 mb-1">
                Từ ngày
              </label>
              <input
                type="date"
                value={filter.dateFrom?.toISOString().split('T')[0] || ''}
                onChange={(e) => setFilter({ ...filter, dateFrom: e.target.value ? new Date(e.target.value) : undefined })}
                className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-foreground/80 mb-1">
                Đến ngày
              </label>
              <input
                type="date"
                value={filter.dateTo?.toISOString().split('T')[0] || ''}
                onChange={(e) => setFilter({ ...filter, dateTo: e.target.value ? new Date(e.target.value) : undefined })}
                className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
              />
            </div>
          </div>
        </div>
      )}

      {/* Audit logs table */}
      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-xs text-muted-foreground">
              <tr>
                <th className="text-left px-3 py-2">⏰ Thời gian</th>
                <th className="text-left px-3 py-2">👤 Người thực hiện</th>
                <th className="text-left px-3 py-2">🔄 Hành động</th>
                <th className="text-left px-3 py-2">🎯 Đối tượng</th>
                <th className="text-left px-3 py-2">📝 Mô tả</th>
                <th className="text-left px-3 py-2">⚡ Mức độ</th>
                <th className="text-left px-3 py-2">✅ Kết quả</th>
                <th className="text-left px-3 py-2">🔧 Chi tiết</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="text-center p-8">
                    <div className="flex items-center justify-center gap-2">
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      Đang tải...
                    </div>
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center p-8 text-muted-foreground">
                    <div className="flex flex-col items-center gap-2">
                      <FileText className="h-8 w-8 opacity-50" />
                      <span>Chưa có bản ghi nào</span>
                    </div>
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="border-t border-border hover:bg-muted/30">
                    <td className="px-3 py-2">
                      <div className="text-xs">
                        {formatDateTimeVN(log.timestamp?.toDate?.() || new Date())}
                      </div>
                    </td>
                    
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 bg-primary/10 rounded-full flex items-center justify-center">
                          <User className="h-3 w-3 text-primary" />
                        </div>
                        <div>
                          <div className="font-medium text-xs">{log.userName}</div>
                          <div className="text-xs text-muted-foreground">{log.userRole}</div>
                        </div>
                      </div>
                    </td>
                    
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        {getActionIcon(log.action)}
                        <span className="text-xs">{AUDIT_ACTION_LABELS[log.action]}</span>
                      </div>
                    </td>
                    
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs px-2 py-1 rounded bg-muted text-muted-foreground">
                          {AUDIT_TARGET_LABELS[log.targetType]}
                        </span>
                        {log.targetName && (
                          <span className="text-xs font-medium">{log.targetName}</span>
                        )}
                      </div>
                    </td>
                    
                    <td className="px-3 py-2">
                      <div className="text-xs max-w-xs truncate" title={log.description}>
                        {log.description}
                      </div>
                    </td>
                    
                    <td className="px-3 py-2">
                      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium ${getSeverityColor(log.severity)}`}>
                        <AlertTriangle className="h-3 w-3" />
                        {log.severity}
                      </span>
                    </td>
                    
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-1">
                        {getSuccessIcon(log.success)}
                        {log.errorMessage && (
                          <span className="text-xs text-red-600" title={log.errorMessage}>
                            Lỗi
                          </span>
                        )}
                      </div>
                    </td>
                    
                    <td className="px-3 py-2">
                      <button
                        onClick={() => {
                          setSelectedLog(log);
                          setShowDetailModal(true);
                        }}
                        className="p-1 rounded hover:bg-muted"
                        title="Xem chi tiết"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail Modal */}
      {showDetailModal && selectedLog && (
        <div className="fixed inset-0 z-50 flex">
          <div className="flex-1 bg-black/30" onClick={() => setShowDetailModal(false)} />
          <div className="w-full max-w-2xl bg-card border-l border-border p-6 overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Chi tiết nhật ký</h2>
              <button
                onClick={() => setShowDetailModal(false)}
                className="text-muted-foreground hover:text-foreground"
              >
                ×
              </button>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="font-medium">Thời gian:</span>
                  <div>{formatDateTimeVN(selectedLog.timestamp?.toDate?.() || new Date())}</div>
                </div>
                <div>
                  <span className="font-medium">Người thực hiện:</span>
                  <div>{selectedLog.userName} ({selectedLog.userEmail})</div>
                  <div className="text-muted-foreground">{selectedLog.userRole}</div>
                </div>
                <div>
                  <span className="font-medium">Hành động:</span>
                  <div className="flex items-center gap-2">
                    {getActionIcon(selectedLog.action)}
                    {AUDIT_ACTION_LABELS[selectedLog.action]}
                  </div>
                </div>
                <div>
                  <span className="font-medium">Đối tượng:</span>
                  <div>{AUDIT_TARGET_LABELS[selectedLog.targetType]}</div>
                  {selectedLog.targetName && <div>{selectedLog.targetName}</div>}
                </div>
                <div>
                  <span className="font-medium">Mức độ nghiêm trọng:</span>
                  <div className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium ${getSeverityColor(selectedLog.severity)}`}>
                    {selectedLog.severity}
                  </div>
                </div>
                <div>
                  <span className="font-medium">Tác động:</span>
                  <div className={`text-xs ${getImpactColor(selectedLog.impact)}`}>
                    {selectedLog.impact}
                  </div>
                </div>
              </div>

              <div>
                <span className="font-medium">Mô tả:</span>
                <div className="mt-1 p-3 bg-muted rounded text-sm">
                  {selectedLog.description}
                </div>
              </div>

              <div>
                <span className="font-medium">Thông tin hệ thống:</span>
                <div className="mt-1 p-3 bg-muted rounded text-sm space-y-1">
                  <div><strong>IP Address:</strong> {selectedLog.ipAddress}</div>
                  <div><strong>User Agent:</strong> {selectedLog.userAgent}</div>
                  <div><strong>Device ID:</strong> {selectedLog.deviceId}</div>
                  {selectedLog.sessionId && (
                    <div><strong>Session ID:</strong> {selectedLog.sessionId}</div>
                  )}
                </div>
              </div>

              {selectedLog.details && Object.keys(selectedLog.details).length > 0 && (
                <div>
                  <span className="font-medium">Chi tiết bổ sung:</span>
                  <div className="mt-1 p-3 bg-muted rounded text-sm">
                    <pre className="whitespace-pre-wrap">
                      {JSON.stringify(selectedLog.details, null, 2)}
                    </pre>
                  </div>
                </div>
              )}

              {selectedLog.errorMessage && (
                <div>
                  <span className="font-medium text-red-600">Lỗi:</span>
                  <div className="mt-1 p-3 bg-red-50 border border-red-200 rounded text-sm text-red-700">
                    {selectedLog.errorMessage}
                  </div>
                </div>
              )}

              {selectedLog.targetData && (
                <div>
                  <span className="font-medium">Dữ liệu đối tượng:</span>
                  <div className="mt-1 p-3 bg-muted rounded text-sm">
                    <pre className="whitespace-pre-wrap">
                      {JSON.stringify(selectedLog.targetData, null, 2)}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
