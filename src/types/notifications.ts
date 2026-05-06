// Notification System Types for WMS

export type NotificationPriority = 'critical' | 'high' | 'medium' | 'low';

export type NotificationCategory = 
  | 'inventory'      // Tồn kho
  | 'expiry'         // Hạn sử dụng
  | 'approval'       // Phê duyệt & xử lý
  | 'stocktake'      // Kiểm kê & chênh lệch
  | 'system';        // Hệ thống & đồng bộ

export type NotificationType = 
  // Inventory notifications
  | 'low_stock'
  | 'out_of_stock'
  | 'overstock'
  | 'stock_movement'
  | 'receiving_alert'
  | 'shipping_alert'
  
  // Expiry notifications
  | 'expiring_soon'
  | 'expired'
  | 'batch_expiry'
  
  // Approval notifications
  | 'pending_approval'
  | 'approval_approved'
  | 'approval_rejected'
  | 'workflow_assigned'
  | 'task_assigned'
  
  // Stocktake notifications
  | 'stocktake_scheduled'
  | 'stocktake_completed'
  | 'discrepancy_found'
  | 'adjustment_required'
  
  // System notifications
  | 'system_maintenance'
  | 'data_sync'
  | 'user_login'
  | 'backup_completed'
  | 'error_occurred'
  | 'feature_update';

export interface NotificationAction {
  id: string;
  label: string;
  action: 'approve' | 'reject' | 'view' | 'edit' | 'delete' | 'custom';
  url?: string;
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  payload?: any;
}

export interface NotificationData {
  id: string;
  title: string;
  message: string;
  category: NotificationCategory;
  type: NotificationType;
  priority: NotificationPriority;
  isRead: boolean;
  createdAt: any; // Firestore Timestamp
  expiresAt?: any; // Firestore Timestamp
  userId: string;
  orgId: string;
  
  // Related entity information
  entityType?: 'product' | 'order' | 'warehouse' | 'user' | 'stocktake' | 'batch';
  entityId?: string;
  entityName?: string;
  
  // Actions available for this notification
  actions?: NotificationAction[];
  
  // Additional metadata
  metadata?: {
    [key: string]: any;
  };
  
  // Push notification settings
  pushEnabled?: boolean;
  pushSent?: boolean;
  
  // Sound settings
  soundEnabled?: boolean;
  soundType?: 'default' | 'urgent' | 'gentle' | 'custom';
}

export interface NotificationPreferences {
  userId: string;
  orgId: string;

  // Global settings
  enabled: boolean;
  pushEnabled: boolean;
  soundEnabled: boolean;
  desktopEnabled: boolean;

  /**
   * Master priority filter — alerts of priorities set to false are still stored
   * but suppressed from sound/desktop alerts and badge counts. UI shows them
   * dimmed so the user can still find them.
   */
  priorityPreferences: {
    [key in NotificationPriority]: boolean;
  };

  // Category preferences
  categoryPreferences: {
    [key in NotificationCategory]: {
      enabled: boolean;
      pushEnabled: boolean;
      soundEnabled: boolean;
      desktopEnabled: boolean;
      priorities: {
        [key in NotificationPriority]: boolean;
      };
    };
  };
  
  // Type-specific preferences
  typePreferences: {
    [key in NotificationType]: {
      enabled: boolean;
      pushEnabled: boolean;
      soundEnabled: boolean;
    };
  };
  
  // Quiet hours
  quietHours: {
    enabled: boolean;
    start: string; // HH:mm
    end: string;   // HH:mm
    timezone: string;
  };
  
  // Role-based overrides
  roleOverrides?: {
    [role: string]: Partial<NotificationPreferences>;
  };
}

export interface NotificationStats {
  total: number;
  unread: number;
  byPriority: {
    critical: number;
    high: number;
    medium: number;
    low: number;
  };
  byCategory: {
    [key in NotificationCategory]: number;
  };
}

// Notification templates for different types
export interface NotificationTemplate {
  type: NotificationType;
  category: NotificationCategory;
  defaultPriority: NotificationPriority;
  titleTemplate: string; // Template with placeholders like {{productName}}
  messageTemplate: string;
  defaultActions?: NotificationAction[];
  soundType?: 'default' | 'urgent' | 'gentle';
  expiresAfter?: number; // in hours
}

// Role-based notification defaults
export interface RoleNotificationDefaults {
  role: 'owner' | 'admin' | 'ketoankho' | 'thukho' | 'nhanviensale' | 'khach3pl';
  enabledCategories: NotificationCategory[];
  enabledTypes: NotificationType[];
  defaultPriority: NotificationPriority;
  quietHoursEnabled: boolean;
}
