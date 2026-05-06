// Enhanced Admin Module Types for WMS

import { Role } from '../lib/auth';

// Re-export Role for convenience
export type { Role } from '../lib/auth';

export type UserStatus = 'active' | 'inactive' | 'pending' | 'suspended';

export type AuditAction = 
  | 'CREATE_USER'
  | 'UPDATE_USER'
  | 'DELETE_USER'
  | 'ACTIVATE_USER'
  | 'DEACTIVATE_USER'
  | 'CHANGE_ROLE'
  | 'LOGIN_SUCCESS'
  | 'LOGIN_FAILED'
  | 'LOGOUT'
  | 'PASSWORD_CHANGE'
  | 'PASSWORD_RESET'
  | 'CREATE_WAREHOUSE'
  | 'UPDATE_WAREHOUSE'
  | 'DELETE_WAREHOUSE'
  | 'CREATE_PRODUCT'
  | 'UPDATE_PRODUCT'
  | 'DELETE_PRODUCT'
  | 'INBOUND_CREATE'
  | 'INBOUND_UPDATE'
  | 'INBOUND_DELETE'
  | 'OUTBOUND_CREATE'
  | 'OUTBOUND_UPDATE'
  | 'OUTBOUND_DELETE'
  | 'TRANSFER_CREATE'
  | 'TRANSFER_UPDATE'
  | 'TRANSFER_DELETE'
  | 'STOCKTAKE_CREATE'
  | 'STOCKTAKE_UPDATE'
  | 'STOCKTAKE_DELETE'
  | 'APPROVAL_REQUEST'
  | 'APPROVAL_APPROVE'
  | 'APPROVAL_REJECT'
  | 'EXPORT_DATA'
  | 'IMPORT_DATA'
  | 'SYSTEM_BACKUP'
  | 'SYSTEM_RESTORE'
  | 'SETTINGS_UPDATE'
  | 'VIEW_SENSITIVE_DATA';

export type AuditTargetType = 
  | 'user'
  | 'warehouse'
  | 'product'
  | 'inbound'
  | 'outbound'
  | 'transfer'
  | 'stocktake'
  | 'order'
  | 'batch'
  | 'audit_log'
  | 'system_settings'
  | 'organization'
  | 'report'
  | 'session';

export interface EnhancedUser {
  id: string;
  username: string;
  email: string;
  displayName: string;
  role: Role;
  status: UserStatus;
  
  // Creation and modification tracking
  createdAt: any; // Firestore Timestamp
  createdBy: string;
  createdByName: string;
  updatedAt?: any; // Firestore Timestamp
  updatedBy?: string;
  updatedByName?: string;
  
  // Access control
  warehouseAccess: string[];
  permissions: string[];
  /** Per-user page whitelist (PAGE_REGISTRY keys). Empty/undefined = role default. */
  allowedPages?: string[];
  
  // Session and activity tracking
  lastLoginAt?: any; // Firestore Timestamp
  lastLoginIP?: string;
  lastLoginDevice?: string;
  loginCount: number;
  failedLoginAttempts: number;
  lockedUntil?: any; // Firestore Timestamp
  
  // Profile information
  phone?: string;
  department?: string;
  position?: string;
  avatar?: string;
  
  // Status tracking
  activatedAt?: any; // Firestore Timestamp
  activatedBy?: string;
  deactivatedAt?: any; // Firestore Timestamp
  deactivatedBy?: string;
  deactivationReason?: string;
  
  // Additional metadata
  metadata?: {
    [key: string]: any;
  };
}

export interface UserCreateRequest {
  username: string;
  email: string;
  displayName: string;
  role: Role;
  password: string;
  warehouseAccess: string[];
  /** Optional whitelist of page keys (PAGE_REGISTRY in lib/pagePermissions). */
  allowedPages?: string[];
  phone?: string;
  department?: string;
  position?: string;
  sendWelcomeEmail?: boolean;
  requirePasswordChange?: boolean;
}

export interface UserUpdateRequest {
  displayName?: string;
  username?: string;
  role?: Role;
  status?: UserStatus;
  warehouseAccess?: string[];
  /** Optional whitelist of page keys (PAGE_REGISTRY in lib/pagePermissions). */
  allowedPages?: string[];
  phone?: string;
  department?: string;
  position?: string;
  deactivationReason?: string;
}

export interface AuditLog {
  id: string;
  action: AuditAction;
  targetType: AuditTargetType;
  targetId: string;
  targetName?: string;
  targetData?: any; // Before/after state for updates
  
  // User who performed the action
  userId: string;
  userName: string;
  userEmail: string;
  userRole: Role;
  
  // Timestamp and context
  timestamp: any; // Firestore Timestamp
  ipAddress: string;
  userAgent: string;
  deviceId?: string;
  
  // Additional details
  description: string;
  details?: {
    [key: string]: any;
  };
  
  // Organization context
  orgId: string;
  
  // Severity and impact
  severity: 'low' | 'medium' | 'high' | 'critical';
  impact: 'none' | 'local' | 'department' | 'organization' | 'system';
  
  // Session information
  sessionId?: string;
  
  // Result and error handling
  success: boolean;
  errorMessage?: string;
  errorCode?: string;
}

export interface UserSession {
  id: string;
  userId: string;
  userName: string;
  startTime: any; // Firestore Timestamp
  lastActivity: any; // Firestore Timestamp
  ipAddress: string;
  userAgent: string;
  deviceId: string;
  isActive: boolean;
  endTime?: any; // Firestore Timestamp
  logoutReason?: 'manual' | 'timeout' | 'forced' | 'system';
}

export interface UserFilter {
  search?: string;
  role?: Role | 'all';
  status?: UserStatus | 'all';
  createdBy?: string;
  department?: string;
  warehouseAccess?: string;
  dateFrom?: Date;
  dateTo?: Date;
  sortBy?: 'createdAt' | 'updatedAt' | 'lastLoginAt' | 'displayName';
  sortOrder?: 'asc' | 'desc';
}

export interface AuditFilter {
  search?: string;
  action?: AuditAction | 'all';
  targetType?: AuditTargetType | 'all';
  userId?: string;
  severity?: 'low' | 'medium' | 'high' | 'critical' | 'all';
  impact?: 'none' | 'local' | 'department' | 'organization' | 'system' | 'all';
  dateFrom?: Date;
  dateTo?: Date;
  sortBy?: 'timestamp' | 'action' | 'userName' | 'severity';
  sortOrder?: 'asc' | 'desc';
}

export interface UserStats {
  total: number;
  active: number;
  inactive: number;
  pending: number;
  suspended: number;
  byRole: {
    [key in Role]: number;
  };
  byDepartment: {
    [department: string]: number;
  };
  recentLogins: number; // Last 24 hours
  failedLogins: number; // Last 24 hours
}

export interface AuditStats {
  total: number;
  today: number;
  thisWeek: number;
  thisMonth: number;
  byAction: {
    [key in AuditAction]: number;
  };
  bySeverity: {
    low: number;
    medium: number;
    high: number;
    critical: number;
  };
  byUser: {
    [userId: string]: {
      userName: string;
      count: number;
    };
  };
  failedActions: number;
  criticalActions: number;
}

export interface AdminDashboard {
  userStats: UserStats;
  auditStats: AuditStats;
  recentActivity: AuditLog[];
  pendingUsers: EnhancedUser[];
  systemAlerts: {
    type: 'security' | 'performance' | 'compliance';
    message: string;
    severity: 'low' | 'medium' | 'high' | 'critical';
    timestamp: any;
  }[];
}

// Role permissions matrix
export const ROLE_PERMISSIONS: Record<Role, string[]> = {
  owner: [
    'users.create', 'users.read', 'users.update', 'users.delete',
    'users.activate', 'users.deactivate', 'users.change_role',
    'warehouses.create', 'warehouses.read', 'warehouses.update', 'warehouses.delete',
    'products.create', 'products.read', 'products.update', 'products.delete',
    'inbound.create', 'inbound.read', 'inbound.update', 'inbound.delete',
    'outbound.create', 'outbound.read', 'outbound.update', 'outbound.delete',
    'transfer.create', 'transfer.read', 'transfer.update', 'transfer.delete',
    'stocktake.create', 'stocktake.read', 'stocktake.update', 'stocktake.delete',
    'orders.create', 'orders.read', 'orders.update', 'orders.delete',
    'audit.read', 'audit.export',
    'reports.read', 'reports.export',
    'system.backup', 'system.restore', 'system.settings',
    'notifications.read', 'notifications.manage'
  ],
  admin: [
    'users.create', 'users.read', 'users.update',
    'warehouses.create', 'warehouses.read', 'warehouses.update',
    'products.create', 'products.read', 'products.update',
    'inbound.create', 'inbound.read', 'inbound.update',
    'outbound.create', 'outbound.read', 'outbound.update',
    'transfer.create', 'transfer.read', 'transfer.update',
    'stocktake.create', 'stocktake.read', 'stocktake.update',
    'orders.create', 'orders.read', 'orders.update',
    'audit.read', 'reports.read', 'reports.export'
  ],
  ketoankho: [
    'users.read',
    'warehouses.read',
    'products.read', 'products.update',
    'inbound.read', 'inbound.update',
    'outbound.read', 'outbound.update',
    'transfer.read', 'transfer.update',
    'stocktake.create', 'stocktake.read', 'stocktake.update',
    'orders.read',
    'audit.read', 'reports.read', 'reports.export'
  ],
  thukho: [
    'users.read',
    'warehouses.read',
    'products.read',
    'inbound.create', 'inbound.read', 'inbound.update',
    'outbound.create', 'outbound.read', 'outbound.update',
    'transfer.create', 'transfer.read', 'transfer.update',
    'stocktake.create', 'stocktake.read', 'stocktake.update',
    'orders.read',
    'audit.read'
  ],
  nhanviensale: [
    'users.read',
    'warehouses.read',
    'products.read',
    'orders.create', 'orders.read', 'orders.update',
    'outbound.read',
    'audit.read'
  ],
  khach3pl: [
    'warehouses.read',
    'products.read',
    'inbound.read',
    'outbound.read',
    'transfer.read',
    'orders.read',
    'audit.read'
  ]
};

// Status configuration
export const USER_STATUS_CONFIG: Record<UserStatus, {
  label: string;
  color: string;
  bgColor: string;
  icon: string;
  description: string;
}> = {
  active: {
    label: 'Hoạt động',
    color: 'text-green-600',
    bgColor: 'bg-green-100',
    icon: '✅',
    description: 'Tài khoản đang hoạt động bình thường'
  },
  inactive: {
    label: 'Không hoạt động',
    color: 'text-gray-600',
    bgColor: 'bg-gray-100',
    icon: '⏸️',
    description: 'Tài khoản tạm thời không hoạt động'
  },
  pending: {
    label: 'Chờ kích hoạt',
    color: 'text-yellow-600',
    bgColor: 'bg-yellow-100',
    icon: '⏳',
    description: 'Tài khoản đang chờ kích hoạt'
  },
  suspended: {
    label: 'Bị khóa',
    color: 'text-red-600',
    bgColor: 'bg-red-100',
    icon: '🔒',
    description: 'Tài khoản bị khóa do vi phạm'
  }
};

// Action labels in Vietnamese
export const AUDIT_ACTION_LABELS: Record<AuditAction, string> = {
  CREATE_USER: 'Tạo người dùng',
  UPDATE_USER: 'Cập nhật người dùng',
  DELETE_USER: 'Xóa người dùng',
  ACTIVATE_USER: 'Kích hoạt người dùng',
  DEACTIVATE_USER: 'Vô hiệu hóa người dùng',
  CHANGE_ROLE: 'Thay đổi vai trò',
  LOGIN_SUCCESS: 'Đăng nhập thành công',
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
  VIEW_SENSITIVE_DATA: 'Xem dữ liệu nhạy cảm'
};

// Target type labels in Vietnamese
export const AUDIT_TARGET_LABELS: Record<AuditTargetType, string> = {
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
  session: 'Phiên làm việc'
};
