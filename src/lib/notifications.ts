import { 
  NotificationCategory, 
  NotificationType, 
  NotificationPriority, 
  NotificationTemplate,
  RoleNotificationDefaults,
  NotificationData
} from '../types/notifications';

// Category labels in Vietnamese
export const NOTIFICATION_CATEGORIES: Record<NotificationCategory, string> = {
  inventory: 'Tồn kho',
  expiry: 'Hạn sử dụng',
  approval: 'Phê duyệt & Xử lý',
  stocktake: 'Kiểm kê & Chênh lệch',
  system: 'Hệ thống & Đồng bộ'
};

// Priority labels and colors
export const NOTIFICATION_PRIORITIES: Record<NotificationPriority, { 
  label: string; 
  color: string; 
  bgColor: string; 
  icon: string;
}> = {
  critical: { 
    label: 'Khẩn cấp', 
    color: 'text-red-600', 
    bgColor: 'bg-red-100',
    icon: '🚨'
  },
  high: { 
    label: 'Cao', 
    color: 'text-orange-600', 
    bgColor: 'bg-orange-100',
    icon: '⚠️'
  },
  medium: { 
    label: 'Trung bình', 
    color: 'text-blue-600', 
    bgColor: 'bg-blue-100',
    icon: 'ℹ️'
  },
  low: { 
    label: 'Thấp', 
    color: 'text-gray-600', 
    bgColor: 'bg-gray-100',
    icon: '📝'
  }
};

// Type labels in Vietnamese
export const NOTIFICATION_TYPES: Record<NotificationType, string> = {
  // Inventory
  low_stock: 'Tồn kho thấp',
  out_of_stock: 'Hết hàng',
  overstock: 'Tồn kho cao',
  stock_movement: 'Di chuyển kho',
  receiving_alert: 'Nhận hàng',
  shipping_alert: 'Giao hàng',
  
  // Expiry
  expiring_soon: 'Sắp hết hạn',
  expired: 'Đã hết hạn',
  batch_expiry: 'Hạn hạn lô hàng',
  
  // Approval
  pending_approval: 'Chờ phê duyệt',
  approval_approved: 'Đã phê duyệt',
  approval_rejected: 'Bị từ chối',
  workflow_assigned: 'Phân công quy trình',
  task_assigned: 'Phân công công việc',
  
  // Stocktake
  stocktake_scheduled: 'Lên lịch kiểm kê',
  stocktake_completed: 'Hoàn thành kiểm kê',
  discrepancy_found: 'Phát hiện chênh lệch',
  adjustment_required: 'Cần điều chỉnh',
  
  // System
  system_maintenance: 'Bảo trì hệ thống',
  data_sync: 'Đồng bộ dữ liệu',
  user_login: 'Đăng nhập người dùng',
  backup_completed: 'Sao lưu hoàn thành',
  error_occurred: 'Lỗi hệ thống',
  feature_update: 'Cập nhật tính năng'
};

// Notification templates
export const NOTIFICATION_TEMPLATES: Record<NotificationType, NotificationTemplate> = {
  // Inventory templates
  low_stock: {
    type: 'low_stock',
    category: 'inventory',
    defaultPriority: 'high',
    titleTemplate: 'Tồn kho thấp: {{productName}}',
    messageTemplate: 'Sản phẩm {{productName}} còn {{currentStock}} {{unit}} (tối thiểu: {{minStock}} {{unit}}) tại {{warehouseName}}',
    defaultActions: [
      {
        id: 'view',
        label: 'Xem chi tiết',
        action: 'view',
        url: '/products/{{productId}}'
      },
      {
        id: 'reorder',
        label: 'Đặt hàng lại',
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
    titleTemplate: 'Hết hàng: {{productName}}',
    messageTemplate: 'Sản phẩm {{productName}} đã hết hàng tại {{warehouseName}}',
    defaultActions: [
      {
        id: 'view',
        label: 'Xem chi tiết',
        action: 'view',
        url: '/products/{{productId}}'
      },
      {
        id: 'reorder',
        label: 'Đặt hàng lại',
        action: 'custom',
        url: '/orders/create?productId={{productId}}'
      }
    ],
    soundType: 'urgent'
  },
  
  // Expiry templates
  expiring_soon: {
    type: 'expiring_soon',
    category: 'expiry',
    defaultPriority: 'high',
    titleTemplate: 'Sắp hết hạn: {{productName}}',
    messageTemplate: '{{productName}} (lô: {{batchNumber}}) sẽ hết hạn vào {{expiryDate}}',
    defaultActions: [
      {
        id: 'view',
        label: 'Xem chi tiết',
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
    titleTemplate: 'Đã hết hạn: {{productName}}',
    messageTemplate: '{{productName}} (lô: {{batchNumber}}) đã hết hạn vào {{expiryDate}}',
    defaultActions: [
      {
        id: 'view',
        label: 'Xem chi tiết',
        action: 'view',
        url: '/batches/{{batchId}}'
      },
      {
        id: 'dispose',
        label: 'Thanh lý',
        action: 'custom',
        url: '/batches/{{batchId}}/dispose'
      }
    ],
    soundType: 'urgent'
  },
  
  // Approval templates
  pending_approval: {
    type: 'pending_approval',
    category: 'approval',
    defaultPriority: 'high',
    titleTemplate: 'Chờ phê duyệt: {{documentType}}',
    messageTemplate: '{{documentType}} #{{documentNumber}} cần được phê duyệt bởi {{approverName}}',
    defaultActions: [
      {
        id: 'view',
        label: 'Xem chi tiết',
        action: 'view',
        url: '/{{documentType}}/{{documentId}}'
      },
      {
        id: 'approve',
        label: 'Phê duyệt',
        action: 'approve',
        url: '/{{documentType}}/{{documentId}}/approve'
      },
      {
        id: 'reject',
        label: 'Từ chối',
        action: 'reject',
        url: '/{{documentType}}/{{documentId}}/reject'
      }
    ],
    soundType: 'gentle'
  },
  
  // Stocktake templates
  stocktake_scheduled: {
    type: 'stocktake_scheduled',
    category: 'stocktake',
    defaultPriority: 'medium',
    titleTemplate: 'Lên lịch kiểm kê',
    messageTemplate: 'Kiểm kê kho đã được lên lịch cho {{scheduledDate}} tại {{warehouseName}}',
    defaultActions: [
      {
        id: 'view',
        label: 'Xem chi tiết',
        action: 'view',
        url: '/stocktake/{{stocktakeId}}'
      }
    ],
    soundType: 'default'
  },
  
  discrepancy_found: {
    type: 'discrepancy_found',
    category: 'stocktake',
    defaultPriority: 'high',
    titleTemplate: 'Phát hiện chênh lệch kiểm kê',
    messageTemplate: 'Chênh lệch {{discrepancyAmount}} {{unit}} cho {{productName}} tại {{warehouseName}}',
    defaultActions: [
      {
        id: 'view',
        label: 'Xem báo cáo',
        action: 'view',
        url: '/stocktake/{{stocktakeId}}/report'
      },
      {
        id: 'adjust',
        label: 'Điều chỉnh',
        action: 'custom',
        url: '/stocktake/{{stocktakeId}}/adjust'
      }
    ],
    soundType: 'gentle'
  },
  
  // System templates
  system_maintenance: {
    type: 'system_maintenance',
    category: 'system',
    defaultPriority: 'medium',
    titleTemplate: 'Bảo trì hệ thống',
    messageTemplate: 'Hệ thống sẽ được bảo trì từ {{startTime}} đến {{endTime}}',
    defaultActions: [
      {
        id: 'view',
        label: 'Xem chi tiết',
        action: 'view',
        url: '/system/maintenance'
      }
    ],
    soundType: 'default'
  },
  
  error_occurred: {
    type: 'error_occurred',
    category: 'system',
    defaultPriority: 'critical',
    titleTemplate: 'Lỗi hệ thống',
    messageTemplate: 'Đã xảy ra lỗi: {{errorMessage}}',
    defaultActions: [
      {
        id: 'view',
        label: 'Xem chi tiết',
        action: 'view',
        url: '/system/logs/{{logId}}'
      }
    ],
    soundType: 'urgent'
  },
  
  // Add other templates...
  overstock: {
    type: 'overstock',
    category: 'inventory',
    defaultPriority: 'medium',
    titleTemplate: 'Tồn kho cao: {{productName}}',
    messageTemplate: 'Sản phẩm {{productName}} đang có {{currentStock}} {{unit}} (tối đa: {{maxStock}} {{unit}})',
    soundType: 'default'
  },
  
  stock_movement: {
    type: 'stock_movement',
    category: 'inventory',
    defaultPriority: 'low',
    titleTemplate: 'Di chuyển kho: {{productName}}',
    messageTemplate: '{{quantity}} {{unit}} {{productName}} đã được di chuyển từ {{fromWarehouse}} đến {{toWarehouse}}',
    soundType: 'default'
  },
  
  receiving_alert: {
    type: 'receiving_alert',
    category: 'inventory',
    defaultPriority: 'medium',
    titleTemplate: 'Nhận hàng mới',
    messageTemplate: 'Đã nhận {{quantity}} {{unit}} {{productName}} tại {{warehouseName}}',
    soundType: 'gentle'
  },
  
  shipping_alert: {
    type: 'shipping_alert',
    category: 'inventory',
    defaultPriority: 'medium',
    titleTemplate: 'Giao hàng',
    messageTemplate: 'Đã giao {{quantity}} {{unit}} {{productName}} từ {{warehouseName}}',
    soundType: 'gentle'
  },
  
  batch_expiry: {
    type: 'batch_expiry',
    category: 'expiry',
    defaultPriority: 'high',
    titleTemplate: 'Hạn hạn lô hàng',
    messageTemplate: 'Lô hàng {{batchNumber}} có nhiều sản phẩm sắp hết hạn',
    soundType: 'gentle'
  },
  
  approval_approved: {
    type: 'approval_approved',
    category: 'approval',
    defaultPriority: 'low',
    titleTemplate: 'Đã phê duyệt: {{documentType}}',
    messageTemplate: '{{documentType}} #{{documentNumber}} đã được phê duyệt bởi {{approverName}}',
    soundType: 'default'
  },
  
  approval_rejected: {
    type: 'approval_rejected',
    category: 'approval',
    defaultPriority: 'high',
    titleTemplate: 'Bị từ chối: {{documentType}}',
    messageTemplate: '{{documentType}} #{{documentNumber}} đã bị từ chối bởi {{approverName}}',
    soundType: 'gentle'
  },
  
  workflow_assigned: {
    type: 'workflow_assigned',
    category: 'approval',
    defaultPriority: 'medium',
    titleTemplate: 'Phân công quy trình',
    messageTemplate: 'Quy trình {{workflowName}} đã được phân công cho bạn',
    soundType: 'default'
  },
  
  task_assigned: {
    type: 'task_assigned',
    category: 'approval',
    defaultPriority: 'medium',
    titleTemplate: 'Phân công công việc',
    messageTemplate: 'Công việc "{{taskName}}" đã được phân công cho bạn',
    soundType: 'default'
  },
  
  stocktake_completed: {
    type: 'stocktake_completed',
    category: 'stocktake',
    defaultPriority: 'low',
    titleTemplate: 'Hoàn thành kiểm kê',
    messageTemplate: 'Kiểm kê tại {{warehouseName}} đã hoàn thành',
    soundType: 'default'
  },
  
  adjustment_required: {
    type: 'adjustment_required',
    category: 'stocktake',
    defaultPriority: 'high',
    titleTemplate: 'Cần điều chỉnh',
    messageTemplate: 'Cần điều chỉnh tồn kho cho {{productName}} tại {{warehouseName}}',
    soundType: 'gentle'
  },
  
  data_sync: {
    type: 'data_sync',
    category: 'system',
    defaultPriority: 'low',
    titleTemplate: 'Đồng bộ dữ liệu',
    messageTemplate: 'Đồng bộ dữ liệu đã hoàn thành',
    soundType: 'default'
  },
  
  user_login: {
    type: 'user_login',
    category: 'system',
    defaultPriority: 'low',
    titleTemplate: 'Đăng nhập người dùng',
    messageTemplate: '{{userName}} đã đăng nhập từ {{deviceInfo}}',
    soundType: 'default'
  },
  
  backup_completed: {
    type: 'backup_completed',
    category: 'system',
    defaultPriority: 'low',
    titleTemplate: 'Sao lưu hoàn thành',
    messageTemplate: 'Sao lưu dữ liệu đã hoàn thành vào {{backupTime}}',
    soundType: 'default'
  },
  
  feature_update: {
    type: 'feature_update',
    category: 'system',
    defaultPriority: 'low',
    titleTemplate: 'Cập nhật tính năng',
    messageTemplate: 'Tính năng mới "{{featureName}}" đã được thêm vào hệ thống',
    soundType: 'default'
  }
};

// Role-based notification defaults
export const ROLE_NOTIFICATION_DEFAULTS: Record<string, RoleNotificationDefaults> = {
  owner: {
    role: 'owner',
    enabledCategories: ['inventory', 'expiry', 'approval', 'stocktake', 'system'],
    enabledTypes: Object.keys(NOTIFICATION_TYPES) as NotificationType[],
    defaultPriority: 'medium',
    quietHoursEnabled: false
  },
  
  admin: {
    role: 'admin',
    enabledCategories: ['inventory', 'expiry', 'approval', 'stocktake', 'system'],
    enabledTypes: Object.keys(NOTIFICATION_TYPES) as NotificationType[],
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
  return NOTIFICATION_TEMPLATES[type];
}

export function getPriorityConfig(priority: NotificationPriority) {
  return NOTIFICATION_PRIORITIES[priority];
}

export function getCategoryLabel(category: NotificationCategory): string {
  return NOTIFICATION_CATEGORIES[category];
}

export function getTypeLabel(type: NotificationType): string {
  return NOTIFICATION_TYPES[type];
}

export function getDefaultNotificationPreferences(role: string) {
  const roleDefaults = ROLE_NOTIFICATION_DEFAULTS[role];
  if (!roleDefaults) return null;
  
  return {
    enabled: true,
    pushEnabled: true,
    soundEnabled: true,
    desktopEnabled: true,
    categoryPreferences: Object.fromEntries(
      Object.entries(NOTIFICATION_CATEGORIES).map(([key, _]) => [
        key,
        {
          enabled: roleDefaults.enabledCategories.includes(key as NotificationCategory),
          pushEnabled: roleDefaults.enabledCategories.includes(key as NotificationCategory),
          soundEnabled: roleDefaults.enabledCategories.includes(key as NotificationCategory),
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
      Object.keys(NOTIFICATION_TYPES).map((type) => [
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
