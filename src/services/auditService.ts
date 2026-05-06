import {
  addDoc,
  collection,
  doc,
  serverTimestamp,
  updateDoc,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  Timestamp,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { stripUndefined } from '../lib/firestoreSafe';
import {
  AuditLog,
  AuditAction,
  AuditTargetType,
  AuditFilter,
  AuditStats,
  UserSession,
} from '../types/admin';
import { Role } from '../lib/auth';

export class AuditService {
  /**
   * Create an audit log entry
   */
  static async createLog(
    orgId: string,
    action: AuditAction,
    targetType: AuditTargetType,
    targetId: string,
    userId: string,
    userName: string,
    userEmail: string,
    userRole: Role,
    description: string,
    options?: {
      targetName?: string;
      targetData?: any;
      details?: any;
      severity?: 'low' | 'medium' | 'high' | 'critical';
      impact?: 'none' | 'local' | 'department' | 'organization' | 'system';
      sessionId?: string;
      success?: boolean;
      errorMessage?: string;
      errorCode?: string;
    }
  ): Promise<void> {
    try {
      // Build the entry then strip undefined fields — Firestore rejects undefined,
      // and many of these option fields are legitimately optional.
      const rawEntry = {
        action,
        targetType,
        targetId,
        targetName: options?.targetName,
        targetData: options?.targetData,
        userId,
        userName,
        userEmail,
        userRole,
        ipAddress: this.getClientIP(),
        userAgent: navigator.userAgent,
        deviceId: this.getDeviceId(),
        description,
        details: options?.details,
        severity: options?.severity || this.getDefaultSeverity(action),
        impact: options?.impact || this.getDefaultImpact(action),
        sessionId: options?.sessionId,
        success: options?.success !== false,
        errorMessage: options?.errorMessage,
        errorCode: options?.errorCode,
      };

      // If a required field came in undefined we still record an entry, but mark
      // it incomplete so the debug log surfaces what was missing.
      const required = ['action', 'targetType', 'targetId', 'userId', 'userName', 'userRole', 'description'] as const;
      const missing = required.filter((k) => (rawEntry as any)[k] === undefined || (rawEntry as any)[k] === '');
      if (missing.length > 0) {
        console.warn('[audit] writing incomplete log; missing fields:', missing);
        (rawEntry as any).status = 'incomplete';
        (rawEntry as any).missingFields = missing;
      }

      await addDoc(collection(db, 'organizations', orgId, 'auditLogs'), stripUndefined({
        ...rawEntry,
        timestamp: serverTimestamp(),
        orgId,
      }));
    } catch (error) {
      console.error('Error creating audit log:', error);
      // Don't throw error to avoid breaking the main flow
    }
  }

  /**
   * Create user activity logs
   */
  static async logUserActivity(
    orgId: string,
    userId: string,
    userName: string,
    userEmail: string,
    userRole: Role,
    action: 'LOGIN_SUCCESS' | 'LOGIN_FAILED' | 'LOGOUT' | 'PASSWORD_CHANGE',
    options?: {
      errorMessage?: string;
      sessionId?: string;
    }
  ): Promise<void> {
    await this.createLog(
      orgId,
      action,
      'user',
      userId,
      userId,
      userName,
      userEmail,
      userRole,
      this.getActionDescription(action),
      {
        severity: action === 'LOGIN_FAILED' ? 'medium' : 'low',
        impact: 'local',
        sessionId: options?.sessionId,
        success: action !== 'LOGIN_FAILED',
        errorMessage: options?.errorMessage,
      }
    );
  }

  /**
   * Create user management logs
   */
  static async logUserManagement(
    orgId: string,
    action: 'CREATE_USER' | 'UPDATE_USER' | 'DELETE_USER' | 'ACTIVATE_USER' | 'DEACTIVATE_USER' | 'CHANGE_ROLE',
    targetUserId: string,
    targetUserName: string,
    performerUserId: string,
    performerUserName: string,
    performerUserEmail: string,
    performerRole: Role,
    options?: {
      oldRole?: Role;
      newRole?: Role;
      oldStatus?: string;
      newStatus?: string;
      deactivationReason?: string;
    }
  ): Promise<void> {
    let description = this.getActionDescription(action);
    const details: any = {};

    if (action === 'CHANGE_ROLE' && options?.oldRole && options?.newRole) {
      description = `Thay đổi vai trò của ${targetUserName} từ ${options.oldRole} thành ${options.newRole}`;
      details.oldRole = options.oldRole;
      details.newRole = options.newRole;
    }

    if (action === 'DEACTIVATE_USER' && options?.deactivationReason) {
      description = `Vô hiệu hóa người dùng ${targetUserName}: ${options.deactivationReason}`;
      details.deactivationReason = options.deactivationReason;
    }

    if (options?.oldStatus && options?.newStatus) {
      description = `Thay đổi trạng thái của ${targetUserName} từ ${options.oldStatus} thành ${options.newStatus}`;
      details.oldStatus = options.oldStatus;
      details.newStatus = options.newStatus;
    }

    await this.createLog(
      orgId,
      action,
      'user',
      targetUserId,
      performerUserId,
      performerUserName,
      performerUserEmail,
      performerRole,
      description,
      {
        targetName: targetUserName,
        details,
        severity: action === 'DELETE_USER' ? 'high' : 'medium',
        impact: 'department',
      }
    );
  }

  /**
   * Create data operation logs
   */
  static async logDataOperation(
    orgId: string,
    action: AuditAction,
    targetType: AuditTargetType,
    targetId: string,
    targetName: string,
    userId: string,
    userName: string,
    userEmail: string,
    userRole: Role,
    options?: {
      details?: any;
      severity?: 'low' | 'medium' | 'high' | 'critical';
    }
  ): Promise<void> {
    await this.createLog(
      orgId,
      action,
      targetType,
      targetId,
      userId,
      userName,
      userEmail,
      userRole,
      `${this.getActionDescription(action)}: ${targetName}`,
      {
        targetName,
        details: options?.details,
        severity: options?.severity || this.getDefaultSeverity(action),
        impact: this.getDefaultImpact(action),
      }
    );
  }

  /**
   * Query audit logs with filtering
   */
  static async getAuditLogs(
    orgId: string,
    filter: AuditFilter = {},
    limitCount: number = 100,
    currentUserRole?: Role,
    currentUserId?: string
  ): Promise<AuditLog[]> {
    try {
      // Role-based access control
      if (currentUserRole && currentUserId) {
        // If not admin/owner, only fetch user's own logs
        if (currentUserRole !== 'admin' && currentUserRole !== 'owner') {
          // Force filter by current user's ID
          filter.userId = currentUserId;
        }
      }

      let q = query(
        collection(db, 'organizations', orgId, 'auditLogs'),
        orderBy('timestamp', 'desc'),
        limit(limitCount)
      );

      // Apply filters
      if (filter.action && filter.action !== 'all') {
        q = query(q, where('action', '==', filter.action));
      }

      if (filter.targetType && filter.targetType !== 'all') {
        q = query(q, where('targetType', '==', filter.targetType));
      }

      if (filter.userId) {
        q = query(q, where('userId', '==', filter.userId));
      }

      if (filter.severity && filter.severity !== 'all') {
        q = query(q, where('severity', '==', filter.severity));
      }

      if (filter.dateFrom) {
        q = query(q, where('timestamp', '>=', Timestamp.fromDate(filter.dateFrom)));
      }

      if (filter.dateTo) {
        q = query(q, where('timestamp', '<=', Timestamp.fromDate(filter.dateTo)));
      }

      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
      })) as AuditLog[];
    } catch (error) {
      console.error('Error fetching audit logs:', error);
      // Throw error with clear message for permission issues
      if (error?.message?.includes('Missing or insufficient permissions')) {
        throw new Error('Bạn không có quyền xem nhật ký hệ thống');
      }
      return [];
    }
  }

  /**
   * Get audit statistics
   */
  static async getAuditStats(orgId: string): Promise<AuditStats> {
    try {
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const weekStart = new Date(today);
      weekStart.setDate(today.getDate() - today.getDay());
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

      const [totalSnapshot, todaySnapshot, weekSnapshot, monthSnapshot] = await Promise.all([
        getDocs(query(collection(db, 'organizations', orgId, 'auditLogs'))),
        getDocs(query(
          collection(db, 'organizations', orgId, 'auditLogs'),
          where('timestamp', '>=', Timestamp.fromDate(today))
        )),
        getDocs(query(
          collection(db, 'organizations', orgId, 'auditLogs'),
          where('timestamp', '>=', Timestamp.fromDate(weekStart))
        )),
        getDocs(query(
          collection(db, 'organizations', orgId, 'auditLogs'),
          where('timestamp', '>=', Timestamp.fromDate(monthStart))
        )),
      ]);

      const allLogs = totalSnapshot.docs.map(doc => doc.data() as AuditLog);
      
      const stats: AuditStats = {
        total: totalSnapshot.size,
        today: todaySnapshot.size,
        thisWeek: weekSnapshot.size,
        thisMonth: monthSnapshot.size,
        byAction: {} as any,
        bySeverity: {
          low: 0,
          medium: 0,
          high: 0,
          critical: 0,
        },
        byUser: {},
        failedActions: allLogs.filter(log => !log.success).length,
        criticalActions: allLogs.filter(log => log.severity === 'critical').length,
      };

      // Calculate byAction and byUser stats
      allLogs.forEach(log => {
        // By action
        stats.byAction[log.action] = (stats.byAction[log.action] || 0) + 1;
        
        // By severity
        stats.bySeverity[log.severity]++;
        
        // By user
        if (!stats.byUser[log.userId]) {
          stats.byUser[log.userId] = {
            userName: log.userName,
            count: 0,
          };
        }
        stats.byUser[log.userId].count++;
      });

      return stats;
    } catch (error) {
      console.error('Error fetching audit stats:', error);
      return {
        total: 0,
        today: 0,
        thisWeek: 0,
        thisMonth: 0,
        byAction: {} as any,
        bySeverity: {
          low: 0,
          medium: 0,
          high: 0,
          critical: 0,
        },
        byUser: {},
        failedActions: 0,
        criticalActions: 0,
      };
    }
  }

  /**
   * Export audit logs to CSV
   */
  static exportToCSV(logs: AuditLog[]): string {
    const headers = [
      'Thời gian',
      'Người thực hiện',
      'Email',
      'Vai trò',
      'Hành động',
      'Đối tượng',
      'Tên đối tượng',
      'Mô tả',
      'Mức độ nghiêm trọng',
      'Tác động',
      'IP Address',
      'Thành công',
      'Lỗi',
    ];

    const rows = logs.map(log => [
      this.formatTimestamp(log.timestamp),
      log.userName,
      log.userEmail,
      log.userRole,
      this.getActionLabel(log.action),
      this.getTargetLabel(log.targetType),
      log.targetName || '',
      log.description,
      log.severity,
      log.impact,
      log.ipAddress,
      log.success ? 'Có' : 'Không',
      log.errorMessage || '',
    ]);

    const csvContent = [headers, ...rows]
      .map(row => row.map(cell => `"${cell}"`).join(','))
      .join('\n');

    return csvContent;
  }

  /**
   * Get device ID from browser
   */
  private static getDeviceId(): string {
    let deviceId = localStorage.getItem('device_id');
    if (!deviceId) {
      deviceId = 'device_' + Math.random().toString(36).substr(2, 9) + '_' + Date.now();
      localStorage.setItem('device_id', deviceId);
    }
    return deviceId;
  }

  /**
   * Get client IP address (fallback, actual IP should be set by backend)
   */
  private static getClientIP(): string {
    return 'client'; // This should be replaced with actual IP from backend
  }

  /**
   * Get default severity for action
   */
  private static getDefaultSeverity(action: AuditAction): 'low' | 'medium' | 'high' | 'critical' {
    const criticalActions = ['DELETE_USER', 'SYSTEM_RESTORE', 'VIEW_SENSITIVE_DATA'];
    const highActions = ['CREATE_USER', 'CHANGE_ROLE', 'DELETE_WAREHOUSE', 'SYSTEM_BACKUP'];
    const mediumActions = ['UPDATE_USER', 'LOGIN_FAILED', 'DEACTIVATE_USER'];

    if (criticalActions.includes(action)) return 'critical';
    if (highActions.includes(action)) return 'high';
    if (mediumActions.includes(action)) return 'medium';
    return 'low';
  }

  /**
   * Get default impact for action
   */
  private static getDefaultImpact(action: AuditAction): 'none' | 'local' | 'department' | 'organization' | 'system' {
    const systemActions = ['SYSTEM_BACKUP', 'SYSTEM_RESTORE', 'SETTINGS_UPDATE'];
    const organizationActions = ['CREATE_USER', 'DELETE_USER', 'CHANGE_ROLE'];
    const departmentActions = ['CREATE_WAREHOUSE', 'DELETE_WAREHOUSE'];

    if (systemActions.includes(action)) return 'system';
    if (organizationActions.includes(action)) return 'organization';
    if (departmentActions.includes(action)) return 'department';
    return 'local';
  }

  /**
   * Get action description in Vietnamese
   */
  private static getActionDescription(action: AuditAction): string {
    const descriptions: Record<AuditAction, string> = {
      CREATE_USER: 'Tạo người dùng mới',
      UPDATE_USER: 'Cập nhật thông tin người dùng',
      DELETE_USER: 'Xóa người dùng',
      ACTIVATE_USER: 'Kích hoạt người dùng',
      DEACTIVATE_USER: 'Vô hiệu hóa người dùng',
      CHANGE_ROLE: 'Thay đổi vai trò người dùng',
      LOGIN_SUCCESS: 'Đăng nhập thành công',
      LOGIN_FAILED: 'Đăng nhập thất bại',
      LOGOUT: 'Đăng xuất',
      PASSWORD_CHANGE: 'Đổi mật khẩu',
      PASSWORD_RESET: 'Đặt lại mật khẩu',
      CREATE_WAREHOUSE: 'Tạo kho mới',
      UPDATE_WAREHOUSE: 'Cập nhật thông tin kho',
      DELETE_WAREHOUSE: 'Xóa kho',
      CREATE_PRODUCT: 'Tạo sản phẩm mới',
      UPDATE_PRODUCT: 'Cập nhật thông tin sản phẩm',
      DELETE_PRODUCT: 'Xóa sản phẩm',
      INBOUND_CREATE: 'Tạo phiếu nhập kho',
      INBOUND_UPDATE: 'Cập nhật phiếu nhập kho',
      INBOUND_DELETE: 'Xóa phiếu nhập kho',
      OUTBOUND_CREATE: 'Tạo phiếu xuất kho',
      OUTBOUND_UPDATE: 'Cập nhật phiếu xuất kho',
      OUTBOUND_DELETE: 'Xóa phiếu xuất kho',
      TRANSFER_CREATE: 'Tạo phiếu điều chuyển',
      TRANSFER_UPDATE: 'Cập nhật phiếu điều chuyển',
      TRANSFER_DELETE: 'Xóa phiếu điều chuyển',
      STOCKTAKE_CREATE: 'Tạo phiếu kiểm kê',
      STOCKTAKE_UPDATE: 'Cập nhật phiếu kiểm kê',
      STOCKTAKE_DELETE: 'Xóa phiếu kiểm kê',
      APPROVAL_REQUEST: 'Gửi yêu cầu phê duyệt',
      APPROVAL_APPROVE: 'Phê duyệt',
      APPROVAL_REJECT: 'Từ chối phê duyệt',
      EXPORT_DATA: 'Xuất dữ liệu',
      IMPORT_DATA: 'Nhập dữ liệu',
      SYSTEM_BACKUP: 'Sao lưu hệ thống',
      SYSTEM_RESTORE: 'Khôi phục hệ thống',
      SETTINGS_UPDATE: 'Cập nhật cài đặt',
      VIEW_SENSITIVE_DATA: 'Xem dữ liệu nhạy cảm',
    };

    return descriptions[action] || action;
  }

  /**
   * Get action label
   */
  private static getActionLabel(action: AuditAction): string {
    const labels: Record<AuditAction, string> = {
      CREATE_USER: 'Tạo người dùng',
      UPDATE_USER: 'Cập nhật người dùng',
      DELETE_USER: 'Xóa người dùng',
      ACTIVATE_USER: 'Kích hoạt',
      DEACTIVATE_USER: 'Vô hiệu hóa',
      CHANGE_ROLE: 'Thay đổi vai trò',
      LOGIN_SUCCESS: 'Đăng nhập',
      LOGIN_FAILED: 'Đăng nhập thất bại',
      LOGOUT: 'Đăng xuất',
      PASSWORD_CHANGE: 'Đổi mật khẩu',
      PASSWORD_RESET: 'Đặt lại mật khẩu',
      CREATE_WAREHOUSE: 'Tạo kho',
      UPDATE_WAREHOUSE: 'Cập nhật kho',
      DELETE_WAREHOUSE: 'Xóa kho',
      CREATE_PRODUCT: 'Tạo sản phẩm',
      UPDATE_PRODUCT: 'Cập nhật sản phẩm',
      DELETE_PRODUCT: 'Xóa sản phẩm',
      INBOUND_CREATE: 'Tạo phiếu nhập',
      INBOUND_UPDATE: 'Cập nhật phiếu nhập',
      INBOUND_DELETE: 'Xóa phiếu nhập',
      OUTBOUND_CREATE: 'Tạo phiếu xuất',
      OUTBOUND_UPDATE: 'Cập nhật phiếu xuất',
      OUTBOUND_DELETE: 'Xóa phiếu xuất',
      TRANSFER_CREATE: 'Tạo phiếu điều chuyển',
      TRANSFER_UPDATE: 'Cập nhật phiếu điều chuyển',
      TRANSFER_DELETE: 'Xóa phiếu điều chuyển',
      STOCKTAKE_CREATE: 'Tạo phiếu kiểm kê',
      STOCKTAKE_UPDATE: 'Cập nhật phiếu kiểm kê',
      STOCKTAKE_DELETE: 'Xóa phiếu kiểm kê',
      APPROVAL_REQUEST: 'Yêu cầu phê duyệt',
      APPROVAL_APPROVE: 'Phê duyệt',
      APPROVAL_REJECT: 'Từ chối',
      EXPORT_DATA: 'Xuất dữ liệu',
      IMPORT_DATA: 'Nhập dữ liệu',
      SYSTEM_BACKUP: 'Sao lưu hệ thống',
      SYSTEM_RESTORE: 'Khôi phục hệ thống',
      SETTINGS_UPDATE: 'Cập nhật cài đặt',
      VIEW_SENSITIVE_DATA: 'Xem dữ liệu nhạy cảm',
    };

    return labels[action] || action;
  }

  /**
   * Get target label
   */
  private static getTargetLabel(targetType: AuditTargetType): string {
    const labels: Record<AuditTargetType, string> = {
      user: 'Người dùng',
      warehouse: 'Kho',
      product: 'Sản phẩm',
      inbound: 'Phiếu nhập',
      outbound: 'Phiếu xuất',
      transfer: 'Phiếu điều chuyển',
      stocktake: 'Phiếu kiểm kê',
      order: 'Đơn hàng',
      batch: 'Lô hàng',
      audit_log: 'Nhật ký',
      system_settings: 'Cài đặt hệ thống',
      organization: 'Tổ chức',
      report: 'Báo cáo',
      session: 'Phiên làm việc',
    };

    return labels[targetType] || targetType;
  }

  /**
   * Format timestamp for display
   */
  private static formatTimestamp(timestamp: any): string {
    if (!timestamp) return '';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleString('vi-VN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  }
}

// Export convenience functions
export const logUserLogin = (
  orgId: string,
  userId: string,
  userName: string,
  userEmail: string,
  userRole: Role,
  success: boolean,
  errorMessage?: string
) => AuditService.logUserActivity(
  orgId,
  userId,
  userName,
  userEmail,
  userRole,
  success ? 'LOGIN_SUCCESS' : 'LOGIN_FAILED',
  { errorMessage }
);

export const logUserLogout = (
  orgId: string,
  userId: string,
  userName: string,
  userEmail: string,
  userRole: Role
) => AuditService.logUserActivity(
  orgId,
  userId,
  userName,
  userEmail,
  userRole,
  'LOGOUT'
);

export const logUserManagement = (
  orgId: string,
  action: 'CREATE_USER' | 'UPDATE_USER' | 'DELETE_USER' | 'ACTIVATE_USER' | 'DEACTIVATE_USER' | 'CHANGE_ROLE',
  targetUserId: string,
  targetUserName: string,
  performerUserId: string,
  performerUserName: string,
  performerUserEmail: string,
  performerRole: Role,
  options?: any
) => AuditService.logUserManagement(
  orgId,
  action,
  targetUserId,
  targetUserName,
  performerUserId,
  performerUserName,
  performerUserEmail,
  performerRole,
  options
);

export const logDataOperation = (
  orgId: string,
  action: AuditAction,
  targetType: AuditTargetType,
  targetId: string,
  targetName: string,
  userId: string,
  userName: string,
  userEmail: string,
  userRole: Role,
  options?: any
) => AuditService.logDataOperation(
  orgId,
  action,
  targetType,
  targetId,
  targetName,
  userId,
  userName,
  userEmail,
  userRole,
  options
);
