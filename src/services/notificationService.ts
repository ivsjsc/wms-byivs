import {
  addDoc,
  collection,
  doc,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { createNotificationFromTemplate } from '../lib/notifications';
import {
  NotificationType,
  NotificationData,
  NotificationPriority,
} from '../types/notifications';

export class NotificationService {
  /**
   * Create a notification for a specific user
   */
  static async createNotification(
    orgId: string,
    userId: string,
    type: NotificationType,
    data: Record<string, any>,
    overrides?: Partial<NotificationData>
  ): Promise<void> {
    try {
      const notificationData = createNotificationFromTemplate(type, data, overrides);
      
      const notification: Omit<NotificationData, 'id' | 'createdAt'> = {
        ...notificationData,
        userId,
        orgId,
        ...overrides,
      };

      await addDoc(collection(db, 'organizations', orgId, 'notifications'), {
        ...notification,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      console.error('Error creating notification:', error);
      throw error;
    }
  }

  /**
   * Create notifications for multiple users
   */
  static async createBulkNotifications(
    orgId: string,
    notifications: Array<{
      userId: string;
      type: NotificationType;
      data: Record<string, any>;
      overrides?: Partial<NotificationData>;
    }>
  ): Promise<void> {
    try {
      const batch = writeBatch(db);

      notifications.forEach(({ userId, type, data, overrides }) => {
        const notificationData = createNotificationFromTemplate(type, data, overrides);
        const notification: Omit<NotificationData, 'id' | 'createdAt'> = {
          ...notificationData,
          userId,
          orgId,
          ...overrides,
        };

        const docRef = doc(collection(db, 'organizations', orgId, 'notifications'));
        batch.set(docRef, {
          ...notification,
          createdAt: serverTimestamp(),
        });
      });

      await batch.commit();
    } catch (error) {
      console.error('Error creating bulk notifications:', error);
      throw error;
    }
  }

  /**
   * Create inventory notifications
   */
  static async createInventoryNotification(
    orgId: string,
    userId: string,
    type: 'low_stock' | 'out_of_stock' | 'overstock',
    data: {
      productName: string;
      productId: string;
      currentStock: number;
      unit: string;
      warehouseName: string;
      warehouseId: string;
      minStock?: number;
      maxStock?: number;
    }
  ): Promise<void> {
    await this.createNotification(orgId, userId, type, data);
  }

  /**
   * Create expiry notifications
   */
  static async createExpiryNotification(
    orgId: string,
    userId: string,
    type: 'expiring_soon' | 'expired' | 'batch_expiry',
    data: {
      productName: string;
      productId: string;
      batchNumber: string;
      batchId: string;
      expiryDate: string;
      quantity: number;
      unit: string;
      warehouseName: string;
      warehouseId: string;
    }
  ): Promise<void> {
    await this.createNotification(orgId, userId, type, data);
  }

  /**
   * Create approval notifications
   */
  static async createApprovalNotification(
    orgId: string,
    userId: string,
    type: 'pending_approval' | 'approval_approved' | 'approval_rejected',
    data: {
      documentType: string;
      documentId: string;
      documentNumber: string;
      approverName?: string;
      requesterName?: string;
      amount?: number;
    }
  ): Promise<void> {
    await this.createNotification(orgId, userId, type, data);
  }

  /**
   * Create stocktake notifications
   */
  static async createStocktakeNotification(
    orgId: string,
    userId: string,
    type: 'stocktake_scheduled' | 'stocktake_completed' | 'discrepancy_found',
    data: {
      stocktakeId: string;
      warehouseName: string;
      warehouseId: string;
      scheduledDate?: string;
      completedDate?: string;
      productName?: string;
      productId?: string;
      discrepancyAmount?: number;
      unit?: string;
    }
  ): Promise<void> {
    await this.createNotification(orgId, userId, type, data);
  }

  /**
   * Create system notifications
   */
  static async createSystemNotification(
    orgId: string,
    userId: string,
    type: 'system_maintenance' | 'error_occurred' | 'feature_update',
    data: {
      title?: string;
      message?: string;
      startTime?: string;
      endTime?: string;
      errorMessage?: string;
      featureName?: string;
      logId?: string;
    }
  ): Promise<void> {
    await this.createNotification(orgId, userId, type, data);
  }

  /**
   * Create task assignment notification
   */
  static async createTaskAssignmentNotification(
    orgId: string,
    userId: string,
    data: {
      taskName: string;
      taskId: string;
      assignedBy: string;
      dueDate?: string;
      priority?: NotificationPriority;
    }
  ): Promise<void> {
    await this.createNotification(orgId, userId, 'task_assigned', data);
  }

  /**
   * Create workflow assignment notification
   */
  static async createWorkflowAssignmentNotification(
    orgId: string,
    userId: string,
    data: {
      workflowName: string;
      workflowId: string;
      stepName: string;
      stepId: string;
      assignedBy: string;
    }
  ): Promise<void> {
    await this.createNotification(orgId, userId, 'workflow_assigned', data);
  }

  /**
   * Mark notification as read
   */
  static async markAsRead(
    orgId: string,
    notificationId: string
  ): Promise<void> {
    try {
      await updateDoc(
        doc(db, 'organizations', orgId, 'notifications', notificationId),
        {
          isRead: true,
          readAt: serverTimestamp(),
        }
      );
    } catch (error) {
      console.error('Error marking notification as read:', error);
      throw error;
    }
  }

  /**
   * Mark notification as unread
   */
  static async markAsUnread(
    orgId: string,
    notificationId: string
  ): Promise<void> {
    try {
      await updateDoc(
        doc(db, 'organizations', orgId, 'notifications', notificationId),
        {
          isRead: false,
          readAt: null,
        }
      );
    } catch (error) {
      console.error('Error marking notification as unread:', error);
      throw error;
    }
  }

  /**
   * Delete notification (soft delete)
   */
  static async deleteNotification(
    orgId: string,
    notificationId: string
  ): Promise<void> {
    try {
      await updateDoc(
        doc(db, 'organizations', orgId, 'notifications', notificationId),
        {
          deleted: true,
          deletedAt: serverTimestamp(),
        }
      );
    } catch (error) {
      console.error('Error deleting notification:', error);
      throw error;
    }
  }

  /**
   * Create notifications for role-based users
   */
  static async createRoleBasedNotification(
    orgId: string,
    roles: string[],
    type: NotificationType,
    data: Record<string, any>,
    overrides?: Partial<NotificationData>
  ): Promise<void> {
    // This would need to be implemented based on your user management system
    // For now, we'll create a placeholder implementation
    console.log('Creating role-based notification for roles:', roles, 'type:', type);
    
    // In a real implementation, you would:
    // 1. Query users with the specified roles
    // 2. Create notifications for each user
    // 3. Handle any role-specific preferences
    
    // For now, this is a placeholder that would need to be customized
    // based on your specific user/role management structure
  }

  /**
   * Check if notification should be sent based on quiet hours
   */
  static shouldSendNotification(
    preferences: any,
    priority: NotificationPriority
  ): boolean {
    if (!preferences?.quietHours?.enabled) return true;
    
    // Critical notifications should always be sent
    if (priority === 'critical') return true;
    
    const now = new Date();
    const currentTime = now.getHours() * 60 + now.getMinutes();
    
    const [startHour, startMin] = preferences.quietHours.start.split(':').map(Number);
    const [endHour, endMin] = preferences.quietHours.end.split(':').map(Number);
    
    const startTime = startHour * 60 + startMin;
    const endTime = endHour * 60 + endMin;
    
    // Handle overnight quiet hours (e.g., 22:00 to 07:00)
    if (startTime > endTime) {
      return currentTime < startTime || currentTime > endTime;
    } else {
      return currentTime < startTime || currentTime > endTime;
    }
  }
}

// Export convenience functions for common notification types
export const createLowStockNotification = (
  orgId: string,
  userId: string,
  data: {
    productName: string;
    productId: string;
    currentStock: number;
    unit: string;
    warehouseName: string;
    warehouseId: string;
    minStock?: number;
    maxStock?: number;
  }
) => NotificationService.createInventoryNotification(orgId, userId, 'low_stock', data);

export const createOutOfStockNotification = (
  orgId: string,
  userId: string,
  data: {
    productName: string;
    productId: string;
    currentStock: number;
    unit: string;
    warehouseName: string;
    warehouseId: string;
    minStock?: number;
    maxStock?: number;
  }
) => NotificationService.createInventoryNotification(orgId, userId, 'out_of_stock', data);

export const createExpiryNotification = (
  orgId: string,
  userId: string,
  data: {
    productName: string;
    productId: string;
    batchNumber: string;
    batchId: string;
    expiryDate: string;
    quantity: number;
    unit: string;
    warehouseName: string;
    warehouseId: string;
  }
) => NotificationService.createExpiryNotification(orgId, userId, 'expiring_soon', data);

export const createApprovalNotification = (
  orgId: string,
  userId: string,
  data: {
    documentType: string;
    documentId: string;
    documentNumber: string;
    approverName?: string;
    requesterName?: string;
    amount?: number;
  }
) => NotificationService.createApprovalNotification(orgId, userId, 'pending_approval', data);

export const createStocktakeNotification = (
  orgId: string,
  userId: string,
  data: {
    stocktakeId: string;
    warehouseName: string;
    warehouseId: string;
    scheduledDate?: string;
    completedDate?: string;
    productName?: string;
    productId?: string;
    discrepancyAmount?: number;
    unit?: string;
  }
) => NotificationService.createStocktakeNotification(orgId, userId, 'stocktake_scheduled', data);
