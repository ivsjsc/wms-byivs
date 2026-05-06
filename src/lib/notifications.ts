import { 
  NotificationCategory, 
  NotificationType, 
  NotificationPriority, 
  NotificationTemplate,
  RoleNotificationDefaults,
  NotificationData
} from '../types/notifications';
import { getStoredLang } from './i18n';

// Get category labels based on current language
export function getNotificationCategories(): Record<NotificationCategory, string> {
  const lang = getStoredLang();
  return {
    inventory: lang === 'en' ? 'Inventory' : 'Tồn kho',
    expiry: lang === 'en' ? 'Expiry' : 'Hạn sử dụng',
    approval: lang === 'en' ? 'Approval & Processing' : 'Phê duyệt & Xử lý',
    stocktake: lang === 'en' ? 'Stocktake & Discrepancy' : 'Kiểm kê & Chênh lệch',
    system: lang === 'en' ? 'System & Sync' : 'Hệ thống & Đồng bộ'
  };
}

// Keep the old constant for backward compatibility
export const NOTIFICATION_CATEGORIES: Record<NotificationCategory, string> = getNotificationCategories();

// Get priority labels and colors based on current language
export function getNotificationPriorities(): Record<NotificationPriority, { 
  label: string; 
  color: string; 
  bgColor: string; 
  icon: string;
}> {
  const lang = getStoredLang();
  return {
    critical: { 
      label: lang === 'en' ? 'Critical' : 'Khẩn cấp', 
      color: 'text-red-600', 
      bgColor: 'bg-red-100',
      icon: '🚨'
    },
    high: { 
      label: lang === 'en' ? 'High' : 'Cao', 
      color: 'text-orange-600', 
      bgColor: 'bg-orange-100',
      icon: '⚠️'
    },
    medium: { 
      label: lang === 'en' ? 'Medium' : 'Trung bình', 
      color: 'text-blue-600', 
      bgColor: 'bg-blue-100',
      icon: 'ℹ️'
    },
    low: { 
      label: lang === 'en' ? 'Low' : 'Thấp', 
      color: 'text-gray-600', 
      bgColor: 'bg-gray-100',
      icon: '📝'
    }
  };
}

// Keep the old constant for backward compatibility
export const NOTIFICATION_PRIORITIES: Record<NotificationPriority, { 
  label: string; 
  color: string; 
  bgColor: string; 
  icon: string;
}> = getNotificationPriorities();

// Get type labels based on current language
export function getNotificationTypes(): Record<NotificationType, string> {
  const lang = getStoredLang();
  return {
    // Inventory
    low_stock: lang === 'en' ? 'Low Stock' : 'Tồn kho thấp',
    out_of_stock: lang === 'en' ? 'Out of Stock' : 'Hết hàng',
    overstock: lang === 'en' ? 'Overstock' : 'Tồn kho cao',
    stock_movement: lang === 'en' ? 'Stock Movement' : 'Di chuyển kho',
    receiving_alert: lang === 'en' ? 'Receiving Alert' : 'Nhận hàng',
    shipping_alert: lang === 'en' ? 'Shipping Alert' : 'Giao hàng',
    
    // Expiry
    expiring_soon: lang === 'en' ? 'Expiring Soon' : 'Sắp hết hạn',
    expired: lang === 'en' ? 'Expired' : 'Đã hết hạn',
    batch_expiry: lang === 'en' ? 'Batch Expiry' : 'Hạn hạn lô hàng',
    
    // Approval
    pending_approval: lang === 'en' ? 'Pending Approval' : 'Chờ phê duyệt',
    approval_approved: lang === 'en' ? 'Approved' : 'Đã phê duyệt',
    approval_rejected: lang === 'en' ? 'Rejected' : 'Bị từ chối',
    workflow_assigned: lang === 'en' ? 'Workflow Assigned' : 'Phân công quy trình',
    task_assigned: lang === 'en' ? 'Task Assigned' : 'Phân công công việc',
    
    // Stocktake
    stocktake_scheduled: lang === 'en' ? 'Stocktake Scheduled' : 'Lên lịch kiểm kê',
    stocktake_completed: lang === 'en' ? 'Stocktake Completed' : 'Hoàn thành kiểm kê',
    discrepancy_found: lang === 'en' ? 'Discrepancy Found' : 'Phát hiện chênh lệch',
    adjustment_required: lang === 'en' ? 'Adjustment Required' : 'Cần điều chỉnh',
    
    // System
    system_maintenance: lang === 'en' ? 'System Maintenance' : 'Bảo trì hệ thống',
    data_sync: lang === 'en' ? 'Data Sync' : 'Đồng bộ dữ liệu',
    user_login: lang === 'en' ? 'User Login' : 'Đăng nhập người dùng',
    backup_completed: lang === 'en' ? 'Backup Completed' : 'Sao lưu hoàn thành',
    error_occurred: lang === 'en' ? 'System Error' : 'Lỗi hệ thống',
    feature_update: lang === 'en' ? 'Feature Update' : 'Cập nhật tính năng'
  };
}

// Keep the old constant for backward compatibility
export const NOTIFICATION_TYPES: Record<NotificationType, string> = getNotificationTypes();

// Get localized notification templates
export function getNotificationTemplates(): Record<NotificationType, NotificationTemplate> {
  const lang = getStoredLang();
  const isEn = lang === 'en';
  
  return {
    // Inventory templates
    low_stock: {
      type: 'low_stock',
      category: 'inventory',
      defaultPriority: 'high',
      titleTemplate: isEn ? 'Low Stock: {{productName}}' : 'Tồn kho thấp: {{productName}}',
      messageTemplate: isEn ? 'Product {{productName}} has {{currentStock}} {{unit}} (minimum: {{minStock}} {{unit}}) at {{warehouseName}}' : 'Sản phẩm {{productName}} còn {{currentStock}} {{unit}} (tối thiểu: {{minStock}} {{unit}}) tại {{warehouseName}}',
      defaultActions: [
        {
          id: 'view',
          label: isEn ? 'View Details' : 'Xem chi tiết',
          action: 'view',
          url: '/products/{{productId}}'
        },
        {
          id: 'reorder',
          label: isEn ? 'Reorder' : 'Đặt hàng lại',
          action: 'custom',
          url: '/orders/create?productId={{productId}}'
        }
      ],
      soundType: 'urgent'
    },
    
    out_of_stock: {
      type: 'out_of_stock',
      category: 'inventory',
      defaultPriority: 'critical',
      titleTemplate: isEn ? 'Out of Stock: {{productName}}' : 'Hết hàng: {{productName}}',
      messageTemplate: isEn ? 'Product {{productName}} is out of stock at {{warehouseName}}' : 'Sản phẩm {{productName}} đã hết hàng tại {{warehouseName}}',
      defaultActions: [
        {
          id: 'view',
          label: isEn ? 'View Details' : 'Xem chi tiết',
          action: 'view',
          url: '/products/{{productId}}'
        },
        {
          id: 'reorder',
          label: isEn ? 'Reorder' : 'Đặt hàng lại',
          action: 'custom',
          url: '/orders/create?productId={{productId}}'
        }
      ],
      soundType: 'urgent'
    },
    
    overstock: {
      type: 'overstock',
      category: 'inventory',
      defaultPriority: 'medium',
      titleTemplate: isEn ? 'Overstock: {{productName}}' : 'Tồn kho cao: {{productName}}',
      messageTemplate: isEn ? 'Product {{productName}} has {{currentStock}} {{unit}} (maximum: {{maxStock}} {{unit}})' : 'Sản phẩm {{productName}} đang có {{currentStock}} {{unit}} (tối đa: {{maxStock}} {{unit}})',
      soundType: 'default'
    },
    
    stock_movement: {
      type: 'stock_movement',
      category: 'inventory',
      defaultPriority: 'low',
      titleTemplate: isEn ? 'Stock Movement: {{productName}}' : 'Di chuyển kho: {{productName}}',
      messageTemplate: isEn ? '{{quantity}} {{unit}} {{productName}} moved from {{fromWarehouse}} to {{toWarehouse}}' : '{{quantity}} {{unit}} {{productName}} đã được di chuyển từ {{fromWarehouse}} đến {{toWarehouse}}',
      soundType: 'default'
    },
    
    receiving_alert: {
      type: 'receiving_alert',
      category: 'inventory',
      defaultPriority: 'medium',
      titleTemplate: isEn ? 'New Receiving' : 'Nhận hàng mới',
      messageTemplate: isEn ? 'Received {{quantity}} {{unit}} {{productName}} at {{warehouseName}}' : 'Đã nhận {{quantity}} {{unit}} {{productName}} tại {{warehouseName}}',
      soundType: 'gentle'
    },
    
    shipping_alert: {
      type: 'shipping_alert',
      category: 'inventory',
      defaultPriority: 'medium',
      titleTemplate: isEn ? 'Shipping' : 'Giao hàng',
      messageTemplate: isEn ? 'Shipped {{quantity}} {{unit}} {{productName}} from {{warehouseName}}' : 'Đã giao {{quantity}} {{unit}} {{productName}} từ {{warehouseName}}',
      soundType: 'gentle'
    },
    
    // Expiry templates
    expiring_soon: {
      type: 'expiring_soon',
      category: 'expiry',
      defaultPriority: 'high',
      titleTemplate: isEn ? 'Expiring Soon: {{productName}}' : 'Sắp hết hạn: {{productName}}',
      messageTemplate: isEn ? '{{productName}} (batch: {{batchNumber}}) will expire on {{expiryDate}}' : '{{productName}} (lô: {{batchNumber}}) sẽ hết hạn vào {{expiryDate}}',
      defaultActions: [
        {
          id: 'view',
          label: isEn ? 'View Details' : 'Xem chi tiết',
          action: 'view',
          url: '/batches/{{batchId}}'
        }
      ],
      soundType: 'gentle'
    },
    
    expired: {
      type: 'expired',
      category: 'expiry',
      defaultPriority: 'critical',
      titleTemplate: isEn ? 'Expired: {{productName}}' : 'Đã hết hạn: {{productName}}',
      messageTemplate: isEn ? '{{productName}} (batch: {{batchNumber}}) expired on {{expiryDate}}' : '{{productName}} (lô: {{batchNumber}}) đã hết hạn vào {{expiryDate}}',
      defaultActions: [
        {
          id: 'view',
          label: isEn ? 'View Details' : 'Xem chi tiết',
          action: 'view',
          url: '/batches/{{batchId}}'
        },
        {
          id: 'dispose',
          label: isEn ? 'Dispose' : 'Thanh lý',
          action: 'custom',
          url: '/batches/{{batchId}}/dispose'
        }
      ],
      soundType: 'urgent'
    },
    
    batch_expiry: {
      type: 'batch_expiry',
      category: 'expiry',
      defaultPriority: 'high',
      titleTemplate: isEn ? 'Batch Expiry' : 'Hạn hạn lô hàng',
      messageTemplate: isEn ? 'Batch {{batchNumber}} has many products expiring soon' : 'Lô hàng {{batchNumber}} có nhiều sản phẩm sắp hết hạn',
      soundType: 'gentle'
    },
    
    // Approval templates
    pending_approval: {
      type: 'pending_approval',
      category: 'approval',
      defaultPriority: 'high',
      titleTemplate: isEn ? 'Pending Approval: {{documentType}}' : 'Chờ phê duyệt: {{documentType}}',
      messageTemplate: isEn ? '{{documentType}} #{{documentNumber}} needs approval by {{approverName}}' : '{{documentType}} #{{documentNumber}} cần được phê duyệt bởi {{approverName}}',
      defaultActions: [
        {
          id: 'view',
          label: isEn ? 'View Details' : 'Xem chi tiết',
          action: 'view',
          url: '/{{documentType}}/{{documentId}}'
        },
        {
          id: 'approve',
          label: isEn ? 'Approve' : 'Phê duyệt',
          action: 'approve',
          url: '/{{documentType}}/{{documentId}}/approve'
        },
        {
          id: 'reject',
          label: isEn ? 'Reject' : 'Từ chối',
          action: 'reject',
          url: '/{{documentType}}/{{documentId}}/reject'
        }
      ],
      soundType: 'gentle'
    },
    
    approval_approved: {
      type: 'approval_approved',
      category: 'approval',
      defaultPriority: 'low',
      titleTemplate: isEn ? 'Approved: {{documentType}}' : 'Đã phê duyệt: {{documentType}}',
      messageTemplate: isEn ? '{{documentType}} #{{documentNumber}} was approved by {{approverName}}' : '{{documentType}} #{{documentNumber}} đã được phê duyệt bởi {{approverName}}',
      soundType: 'default'
    },
    
    approval_rejected: {
      type: 'approval_rejected',
      category: 'approval',
      defaultPriority: 'high',
      titleTemplate: isEn ? 'Rejected: {{documentType}}' : 'Bị từ chối: {{documentType}}',
      messageTemplate: isEn ? '{{documentType}} #{{documentNumber}} was rejected by {{approverName}}' : '{{documentType}} #{{documentNumber}} đã bị từ chối bởi {{approverName}}',
      soundType: 'gentle'
    },
    
    workflow_assigned: {
      type: 'workflow_assigned',
      category: 'approval',
      defaultPriority: 'medium',
      titleTemplate: isEn ? 'Workflow Assigned' : 'Phân công quy trình',
      messageTemplate: isEn ? 'Workflow {{workflowName}} has been assigned to you' : 'Quy trình {{workflowName}} đã được phân công cho bạn',
      soundType: 'default'
    },
    
    task_assigned: {
      type: 'task_assigned',
      category: 'approval',
      defaultPriority: 'medium',
      titleTemplate: isEn ? 'Task Assigned' : 'Phân công công việc',
      messageTemplate: isEn ? 'Task "{{taskName}}" has been assigned to you' : 'Công việc "{{taskName}}" đã được phân công cho bạn',
      soundType: 'default'
    },
    
    // Stocktake templates
    stocktake_scheduled: {
      type: 'stocktake_scheduled',
      category: 'stocktake',
      defaultPriority: 'medium',
      titleTemplate: isEn ? 'Stocktake Scheduled' : 'Lên lịch kiểm kê',
      messageTemplate: isEn ? 'Stocktake scheduled for {{scheduledDate}} at {{warehouseName}}' : 'Kiểm kê kho đã được lên lịch cho {{scheduledDate}} tại {{warehouseName}}',
      defaultActions: [
        {
          id: 'view',
          label: isEn ? 'View Details' : 'Xem chi tiết',
          action: 'view',
          url: '/stocktake/{{stocktakeId}}'
        }
      ],
      soundType: 'default'
    },
    
    stocktake_completed: {
      type: 'stocktake_completed',
      category: 'stocktake',
      defaultPriority: 'low',
      titleTemplate: isEn ? 'Stocktake Completed' : 'Hoàn thành kiểm kê',
      messageTemplate: isEn ? 'Stocktake at {{warehouseName}} completed' : 'Kiểm kê tại {{warehouseName}} đã hoàn thành',
      soundType: 'default'
    },
    
    discrepancy_found: {
      type: 'discrepancy_found',
      category: 'stocktake',
      defaultPriority: 'high',
      titleTemplate: isEn ? 'Stocktake Discrepancy Found' : 'Phát hiện chênh lệch kiểm kê',
      messageTemplate: isEn ? 'Discrepancy of {{discrepancyAmount}} {{unit}} for {{productName}} at {{warehouseName}}' : 'Chênh lệch {{discrepancyAmount}} {{unit}} cho {{productName}} tại {{warehouseName}}',
      defaultActions: [
        {
          id: 'view',
          label: isEn ? 'View Report' : 'Xem báo cáo',
          action: 'view',
          url: '/stocktake/{{stocktakeId}}/report'
        },
        {
          id: 'adjust',
          label: isEn ? 'Adjust' : 'Điều chỉnh',
          action: 'custom',
          url: '/stocktake/{{stocktakeId}}/adjust'
        }
      ],
      soundType: 'gentle'
    },
    
    adjustment_required: {
      type: 'adjustment_required',
      category: 'stocktake',
      defaultPriority: 'high',
      titleTemplate: isEn ? 'Adjustment Required' : 'Cần điều chỉnh',
      messageTemplate: isEn ? 'Stock adjustment required for {{productName}} at {{warehouseName}}' : 'Cần điều chỉnh tồn kho cho {{productName}} tại {{warehouseName}}',
      soundType: 'gentle'
    },
    
    // System templates
    system_maintenance: {
      type: 'system_maintenance',
      category: 'system',
      defaultPriority: 'medium',
      titleTemplate: isEn ? 'System Maintenance' : 'Bảo trì hệ thống',
      messageTemplate: isEn ? 'System will be under maintenance from {{startTime}} to {{endTime}}' : 'Hệ thống sẽ được bảo trì từ {{startTime}} đến {{endTime}}',
      defaultActions: [
        {
          id: 'view',
          label: isEn ? 'View Details' : 'Xem chi tiết',
          action: 'view',
          url: '/system/maintenance'
        }
      ],
      soundType: 'default'
    },
    
    data_sync: {
      type: 'data_sync',
      category: 'system',
      defaultPriority: 'low',
      titleTemplate: isEn ? 'Data Sync' : 'Đồng bộ dữ liệu',
      messageTemplate: isEn ? 'Data synchronization completed' : 'Đồng bộ dữ liệu đã hoàn thành',
      soundType: 'default'
    },
    
    user_login: {
      type: 'user_login',
      category: 'system',
      defaultPriority: 'low',
      titleTemplate: isEn ? 'User Login' : 'Đăng nhập người dùng',
      messageTemplate: isEn ? '{{userName}} logged in from {{deviceInfo}}' : '{{userName}} đã đăng nhập từ {{deviceInfo}}',
      soundType: 'default'
    },
    
    backup_completed: {
      type: 'backup_completed',
      category: 'system',
      defaultPriority: 'low',
      titleTemplate: isEn ? 'Backup Completed' : 'Sao lưu hoàn thành',
      messageTemplate: isEn ? 'Data backup completed at {{backupTime}}' : 'Sao lưu dữ liệu đã hoàn thành vào {{backupTime}}',
      soundType: 'default'
    },
    
    error_occurred: {
      type: 'error_occurred',
      category: 'system',
      defaultPriority: 'critical',
      titleTemplate: isEn ? 'System Error' : 'Lỗi hệ thống',
      messageTemplate: isEn ? 'An error occurred: {{errorMessage}}' : 'Đã xảy ra lỗi: {{errorMessage}}',
      defaultActions: [
        {
          id: 'view',
          label: isEn ? 'View Details' : 'Xem chi tiết',
          action: 'view',
          url: '/system/logs/{{logId}}'
        }
      ],
      soundType: 'urgent'
    },
    
    feature_update: {
      type: 'feature_update',
      category: 'system',
      defaultPriority: 'low',
      titleTemplate: isEn ? 'Feature Update' : 'Cập nhật tính năng',
      messageTemplate: isEn ? 'New feature "{{featureName}}" has been added to the system' : 'Tính năng mới "{{featureName}}" đã được thêm vào hệ thống',
      soundType: 'default'
    }
  };
}

// Keep the old constant for backward compatibility
export const NOTIFICATION_TEMPLATES: Record<NotificationType, NotificationTemplate> = getNotificationTemplates();

// Role-based notification defaults
export const ROLE_NOTIFICATION_DEFAULTS: Record<string, RoleNotificationDefaults> = {
  owner: {
    role: 'owner',
    enabledCategories: ['inventory', 'expiry', 'approval', 'stocktake', 'system'],
    enabledTypes: Object.keys(getNotificationTypes()) as NotificationType[],
    defaultPriority: 'medium',
    quietHoursEnabled: false
  },
  
  admin: {
    role: 'admin',
    enabledCategories: ['inventory', 'expiry', 'approval', 'stocktake', 'system'],
    enabledTypes: Object.keys(getNotificationTypes()) as NotificationType[],
    defaultPriority: 'medium',
    quietHoursEnabled: false
  },
  
  ketoankho: {
    role: 'ketoankho',
    enabledCategories: ['inventory', 'expiry', 'stocktake', 'system'],
    enabledTypes: [
      'low_stock', 'out_of_stock', 'overstock',
      'expiring_soon', 'expired', 'batch_expiry',
      'stocktake_scheduled', 'stocktake_completed', 'discrepancy_found',
      'data_sync', 'backup_completed'
    ] as NotificationType[],
    defaultPriority: 'medium',
    quietHoursEnabled: true
  },
  
  thukho: {
    role: 'thukho',
    enabledCategories: ['inventory', 'expiry', 'approval', 'stocktake'],
    enabledTypes: [
      'low_stock', 'out_of_stock', 'overstock',
      'expiring_soon', 'expired',
      'receiving_alert', 'shipping_alert',
      'stocktake_scheduled', 'discrepancy_found',
      'pending_approval'
    ] as NotificationType[],
    defaultPriority: 'high',
    quietHoursEnabled: true
  },
  
  nhanviensale: {
    role: 'nhanviensale',
    enabledCategories: ['inventory', 'approval'],
    enabledTypes: [
      'low_stock', 'out_of_stock',
      'receiving_alert', 'shipping_alert',
      'pending_approval', 'approval_approved', 'approval_rejected'
    ] as NotificationType[],
    defaultPriority: 'high',
    quietHoursEnabled: true
  },
  
  khach3pl: {
    role: 'khach3pl',
    enabledCategories: ['inventory', 'approval'],
    enabledTypes: [
      'receiving_alert', 'shipping_alert',
      'stock_movement'
    ] as NotificationType[],
    defaultPriority: 'medium',
    quietHoursEnabled: true
  }
};

// Helper functions
export function getNotificationTemplate(type: NotificationType): NotificationTemplate {
  return getNotificationTemplates()[type];
}

export function getPriorityConfig(priority: NotificationPriority) {
  return getNotificationPriorities()[priority];
}

export function getCategoryLabel(category: NotificationCategory): string {
  return getNotificationCategories()[category];
}

export function getTypeLabel(type: NotificationType): string {
  return getNotificationTypes()[type];
}

export function getDefaultNotificationPreferences(role: string) {
  const roleDefaults = ROLE_NOTIFICATION_DEFAULTS[role];
  if (!roleDefaults) return null;
  
  return {
    enabled: true,
    pushEnabled: true,
    soundEnabled: true,
    desktopEnabled: true,
    priorityPreferences: {
      critical: true,
      high: true,
      medium: true,
      low: false,
    },
    categoryPreferences: Object.fromEntries(
      Object.entries(getNotificationCategories()).map(([key, _]) => [
        key,
        {
          enabled: roleDefaults.enabledCategories.includes(key as NotificationCategory),
          pushEnabled: roleDefaults.enabledCategories.includes(key as NotificationCategory),
          soundEnabled: roleDefaults.enabledCategories.includes(key as NotificationCategory),
          desktopEnabled: roleDefaults.enabledCategories.includes(key as NotificationCategory),
          priorities: {
            critical: true,
            high: true,
            medium: true,
            low: false
          }
        }
      ])
    ),
    typePreferences: Object.fromEntries(
      Object.keys(getNotificationTypes()).map((type) => [
        type,
        {
          enabled: roleDefaults.enabledTypes.includes(type as NotificationType),
          pushEnabled: roleDefaults.enabledTypes.includes(type as NotificationType),
          soundEnabled: roleDefaults.enabledTypes.includes(type as NotificationType)
        }
      ])
    ),
    quietHours: {
      enabled: roleDefaults.quietHoursEnabled,
      start: '22:00',
      end: '07:00',
      timezone: 'Asia/Ho_Chi_Minh'
    }
  };
}

export function interpolateTemplate(template: string, data: Record<string, any>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (match, key) => {
    return data[key] !== undefined ? String(data[key]) : match;
  });
}

export function createNotificationFromTemplate(
  type: NotificationType,
  data: Record<string, any>,
  overrides?: Partial<NotificationData>
): Omit<NotificationData, 'id' | 'createdAt' | 'userId' | 'orgId'> {
  const template = getNotificationTemplate(type);
  
  return {
    title: interpolateTemplate(template.titleTemplate, data),
    message: interpolateTemplate(template.messageTemplate, data),
    category: template.category,
    type: template.type,
    priority: overrides?.priority || template.defaultPriority,
    isRead: false,
    actions: template.defaultActions?.map(action => ({
      ...action,
      url: action.url ? interpolateTemplate(action.url, data) : undefined
    })),
    entityType: data.entityType,
    entityId: data.entityId,
    entityName: data.entityName,
    metadata: data,
    pushEnabled: true,
    pushSent: false,
    soundEnabled: true,
    soundType: template.soundType || 'default',
    ...overrides
  };
}
