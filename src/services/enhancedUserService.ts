import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { stripUndefined } from '../lib/firestoreSafe';
import { createSubAccount, updateSubAccountUsername } from '../lib/auth';
import {
  EnhancedUser,
  UserCreateRequest,
  UserUpdateRequest,
  UserFilter,
  UserStats,
  UserStatus,
  Role,
} from '../types/admin';
import { AuditService } from './auditService';

export class EnhancedUserService {
  /**
   * Create a new user with enhanced tracking
   */
  static async createUser(
    orgId: string,
    request: UserCreateRequest,
    creatorId: string,
    creatorName: string,
    creatorEmail: string,
    creatorRole: Role
  ): Promise<string> {
    try {
      // Create Firebase Auth user
      const result = await createSubAccount({
        orgId,
        username: request.username,
        password: request.password,
        role: request.role,
        warehouseAccess: request.warehouseAccess,
      });

      // Create enhanced user profile
      const userProfile: Omit<EnhancedUser, 'id' | 'createdAt'> = {
        username: request.username,
        email: `${request.username.toLowerCase()}--${orgId}@sub.wms-byivs.app`,
        displayName: request.displayName,
        role: request.role,
        status: 'pending', // Start as pending, will be activated after first login
        createdBy: creatorId,
        createdByName: creatorName,
        warehouseAccess: request.warehouseAccess,
        permissions: this.getRolePermissions(request.role),
        allowedPages: request.allowedPages,
        loginCount: 0,
        failedLoginAttempts: 0,
        phone: request.phone,
        department: request.department,
        position: request.position,
      };

      // Strip undefined optional fields (phone/department/position) — Firestore
      // rejects writes containing undefined values, which previously masked the
      // create with an opaque "saveFailed" alert.
      const userRef = await addDoc(
        collection(db, 'organizations', orgId, 'userProfiles'),
        stripUndefined({
          ...userProfile,
          createdAt: serverTimestamp(),
        })
      );

      // Mirror displayName/department/position into the subAccount doc the function created
      // so any list keyed by username (e.g. login picker) carries the same friendly name.
      try {
        await setDoc(
          doc(db, 'organizations', orgId, 'subAccounts', request.username.toLowerCase()),
          stripUndefined({
            displayName: request.displayName,
            department: request.department ?? null,
            position: request.position ?? null,
            phone: request.phone ?? null,
            updatedAt: serverTimestamp(),
          }),
          { merge: true }
        );
      } catch (e) {
        console.warn('subAccount displayName backfill failed (non-critical):', e);
      }

      // Mirror allowedPages + displayName into organizations/{orgId}/users/{uid}.
      // AuthContext reads this doc to compute membership.allowedPages, so without
      // this write the per-user permission whitelist would never reach the client.
      if (request.allowedPages && request.allowedPages.length >= 0) {
        try {
          // We need the sub-account UID — derive it the same way the Cloud Function does.
          const subAcctSnap = await getDoc(
            doc(db, 'organizations', orgId, 'subAccounts', request.username.toLowerCase())
          );
          const subUid = subAcctSnap.exists() ? subAcctSnap.data()?.uid : undefined;
          if (subUid) {
            await setDoc(
              doc(db, 'organizations', orgId, 'users', subUid),
              stripUndefined({
                allowedPages: request.allowedPages,
                displayName: request.displayName,
                updatedAt: serverTimestamp(),
              }),
              { merge: true }
            );
          }
        } catch (e) {
          console.warn('users/{uid} allowedPages mirror failed (non-critical):', e);
        }
      }

      // Log the user creation
      await AuditService.logUserManagement(
        orgId,
        'CREATE_USER',
        userRef.id,
        request.displayName,
        creatorId,
        creatorName,
        creatorEmail,
        creatorRole
      );

      return userRef.id;
    } catch (error) {
      console.error('Error creating user:', error);
      throw error;
    }
  }

  /**
   * Update user with audit logging
   */
  static async updateUser(
    orgId: string,
    userId: string,
    request: UserUpdateRequest,
    updaterId: string,
    updaterName: string,
    updaterEmail: string,
    updaterRole: Role
  ): Promise<void> {
    try {
      const userRef = doc(db, 'organizations', orgId, 'userProfiles', userId);
      const userSnap = await getDoc(userRef);
      
      let currentUser: EnhancedUser;
      
      if (!userSnap.exists()) {
        // Create user profile if it doesn't exist
        // First, we need to find the subAccount by UID since we don't have the username yet
        const subAccountsQuery = query(
          collection(db, 'organizations', orgId, 'subAccounts'),
          where('uid', '==', userId)
        );
        const subAccountsSnap = await getDocs(subAccountsQuery);
        
        if (subAccountsSnap.empty) {
          throw new Error('User not found in subAccounts');
        }

        const subAccountRef = subAccountsSnap.docs[0].ref;
        const subAccountData = subAccountsSnap.docs[0].data();
        
        await setDoc(userRef, {
          id: userId,
          username: subAccountData.username,
          email: subAccountData.email,
          displayName: subAccountData.displayName || subAccountData.username,
          role: subAccountData.role,
          status: 'active',
          createdBy: subAccountData.createdBy,
          createdByName: subAccountData.createdByName,
          createdAt: subAccountData.createdAt,
          warehouseAccess: subAccountData.warehouseAccess || [],
          permissions: this.getRolePermissions(subAccountData.role),
          loginCount: 0,
          failedLoginAttempts: 0,
          phone: subAccountData.phone,
          department: subAccountData.department,
          position: subAccountData.position,
        });

        // Get the newly created user data
        const newUserSnap = await getDoc(userRef);
        currentUser = newUserSnap.data() as EnhancedUser;
      } else {
        currentUser = userSnap.data() as EnhancedUser;
      }
      
      const updateData: any = {
        ...request,
        updatedBy: updaterId,
        updatedByName: updaterName,
        updatedAt: serverTimestamp(),
      };

      // Track username changes
      if (request.username && request.username !== currentUser.username) {
        try {
          // Update username in all collections
          await updateSubAccountUsername(orgId, currentUser.username, request.username);
          
          await AuditService.logUserManagement(
            orgId,
            'UPDATE_USER',
            userId,
            currentUser.displayName,
            updaterId,
            updaterName,
            updaterEmail,
            updaterRole
          );
        } catch (error) {
          console.error('Error updating username:', error);
          throw new Error('Không thể cập nhật username. Vui lòng thử lại sau.');
        }
      }

      // Track role changes
      if (request.role && request.role !== currentUser.role) {
        updateData.permissions = this.getRolePermissions(request.role);
        
        await AuditService.logUserManagement(
          orgId,
          'CHANGE_ROLE',
          userId,
          currentUser.displayName,
          updaterId,
          updaterName,
          updaterEmail,
          updaterRole,
          {
            oldRole: currentUser.role,
            newRole: request.role,
          }
        );
      }

      // Track status changes
      if (request.status && request.status !== currentUser.status) {
        if (request.status === 'active' && currentUser.status !== 'active') {
          updateData.activatedAt = serverTimestamp();
          updateData.activatedBy = updaterId;
          
          await AuditService.logUserManagement(
            orgId,
            'ACTIVATE_USER',
            userId,
            currentUser.displayName,
            updaterId,
            updaterName,
            updaterEmail,
            updaterRole
          );
        } else if (request.status !== 'active' && currentUser.status === 'active') {
          updateData.deactivatedAt = serverTimestamp();
          updateData.deactivatedBy = updaterId;
          updateData.deactivationReason = request.deactivationReason;
          
          await AuditService.logUserManagement(
            orgId,
            'DEACTIVATE_USER',
            userId,
            currentUser.displayName,
            updaterId,
            updaterName,
            updaterEmail,
            updaterRole,
            {
              deactivationReason: request.deactivationReason,
            }
          );
        }
      }

      // Use setDoc with merge to handle case where doc was just created or has incomplete data.
      // stripUndefined guards against partial-update payloads that include keys with undefined
      // values (e.g. status without deactivationReason) — Firestore rejects those at write time.
      await setDoc(userRef, stripUndefined(updateData), { merge: true });

      // Propagate displayName/role changes to the subAccounts collection so the username
      // dropdown, list-by-username queries and audit-log fallbacks see the same value.
      if (currentUser.username && (request.displayName !== undefined || request.role !== undefined)) {
        const subAccountUpdate: Record<string, any> = { updatedAt: serverTimestamp() };
        if (request.displayName !== undefined) subAccountUpdate.displayName = request.displayName;
        if (request.role !== undefined) subAccountUpdate.role = request.role;
        try {
          await setDoc(
            doc(db, 'organizations', orgId, 'subAccounts', currentUser.username.toLowerCase()),
            subAccountUpdate,
            { merge: true }
          );
        } catch (e) {
          // Non-fatal: userProfiles is the source of truth for the admin UI.
          console.warn('subAccount displayName mirror failed (non-critical):', e);
        }
      }

      // Mirror displayName + allowedPages + role into organizations/{orgId}/users/{uid}.
      // This doc is what AuthContext.loadSubAccountMemberships reads, so without
      // mirroring the new whitelist a user's allowedPages change wouldn't take
      // effect until the function rewrote the doc (which it never does on update).
      if (request.displayName !== undefined || request.allowedPages !== undefined || request.role !== undefined) {
        const userMirror: Record<string, any> = { updatedAt: serverTimestamp() };
        if (request.displayName !== undefined) userMirror.displayName = request.displayName;
        if (request.allowedPages !== undefined) userMirror.allowedPages = request.allowedPages;
        if (request.role !== undefined) userMirror.role = request.role;
        try {
          await setDoc(
            doc(db, 'organizations', orgId, 'users', userId),
            stripUndefined(userMirror),
            { merge: true }
          );
        } catch (e) {
          console.warn('users/{uid} permission mirror failed (non-critical):', e);
        }
      }

      // Log general update if no specific action was taken
      if (!request.role && !request.status) {
        await AuditService.logUserManagement(
          orgId,
          'UPDATE_USER',
          userId,
          currentUser.displayName,
          updaterId,
          updaterName,
          updaterEmail,
          updaterRole
        );
      }
    } catch (error) {
      console.error('Error updating user:', error);
      throw error;
    }
  }

  /**
   * Delete user with audit logging
   */
  static async deleteUser(
    orgId: string,
    userId: string,
    deleterId: string,
    deleterName: string,
    deleterEmail: string,
    deleterRole: Role
  ): Promise<void> {
    try {
      const userRef = doc(db, 'organizations', orgId, 'userProfiles', userId);
      const userSnap = await getDoc(userRef);
      
      if (!userSnap.exists()) {
        throw new Error('User not found');
      }

      const user = userSnap.data() as EnhancedUser;

      // Soft delete by marking as deleted
      await updateDoc(userRef, {
        status: 'inactive',
        deleted: true,
        deletedAt: serverTimestamp(),
        deletedBy: deleterId,
        deletedByName: deleterName,
      });

      // Log the deletion
      await AuditService.logUserManagement(
        orgId,
        'DELETE_USER',
        userId,
        user.displayName,
        deleterId,
        deleterName,
        deleterEmail,
        deleterRole
      );
    } catch (error) {
      console.error('Error deleting user:', error);
      throw error;
    }
  }

  /**
   * Get users with filtering and pagination
   */
  static async getUsers(
    orgId: string,
    filter: UserFilter = {},
    limitCount: number = 50,
    currentUserRole?: Role,
    currentUserId?: string
  ): Promise<EnhancedUser[]> {
    try {
      // Role-based access control
      if (currentUserRole && currentUserId) {
        // If not admin/owner, only fetch user's own data
        if (currentUserRole !== 'admin' && currentUserRole !== 'owner') {
          const userRef = doc(db, 'organizations', orgId, 'userProfiles', currentUserId);
          const userSnap = await getDoc(userRef);
          
          if (!userSnap.exists()) {
            return [];
          }
          
          return [{
            id: userSnap.id,
            ...userSnap.data(),
          }] as EnhancedUser[];
        }
      }

      let q = query(
        collection(db, 'organizations', orgId, 'userProfiles'),
        orderBy('createdAt', 'desc'),
        limit(limitCount)
      );

      // Apply filters
      if (filter.role && filter.role !== 'all') {
        q = query(q, where('role', '==', filter.role));
      }

      if (filter.status && filter.status !== 'all') {
        q = query(q, where('status', '==', filter.status));
      }

      if (filter.createdBy) {
        q = query(q, where('createdBy', '==', filter.createdBy));
      }

      if (filter.department) {
        q = query(q, where('department', '==', filter.department));
      }

      if (filter.warehouseAccess) {
        q = query(q, where('warehouseAccess', 'array-contains', filter.warehouseAccess));
      }

      if (filter.dateFrom) {
        q = query(q, where('createdAt', '>=', Timestamp.fromDate(filter.dateFrom)));
      }

      if (filter.dateTo) {
        q = query(q, where('createdAt', '<=', Timestamp.fromDate(filter.dateTo)));
      }

      const snapshot = await getDocs(q);
      let users = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
      })) as EnhancedUser[];

      // Apply search filter (client-side)
      if (filter.search) {
        const searchLower = filter.search.toLowerCase();
        users = users.filter(user =>
          user.displayName.toLowerCase().includes(searchLower) ||
          user.username.toLowerCase().includes(searchLower) ||
          user.email.toLowerCase().includes(searchLower) ||
          user.department?.toLowerCase().includes(searchLower) ||
          user.position?.toLowerCase().includes(searchLower)
        );
      }

      // Apply sorting
      if (filter.sortBy) {
        users.sort((a, b) => {
          let aValue: any = a[filter.sortBy!];
          let bValue: any = b[filter.sortBy!];

          // Handle timestamp fields
          if (aValue?.toDate) aValue = aValue.toDate();
          if (bValue?.toDate) bValue = bValue.toDate();

          if (filter.sortOrder === 'desc') {
            return aValue > bValue ? -1 : aValue < bValue ? 1 : 0;
          } else {
            return aValue < bValue ? -1 : aValue > bValue ? 1 : 0;
          }
        });
      }

      return users;
    } catch (error) {
      console.error('Error fetching users:', error);
      // Throw error with clear message for permission issues
      if (error?.message?.includes('Missing or insufficient permissions')) {
        throw new Error('Bạn không có quyền xem danh sách người dùng');
      }
      return [];
    }
  }

  /**
   * Get user by ID
   */
  static async getUserById(orgId: string, userId: string): Promise<EnhancedUser | null> {
    try {
      const userRef = doc(db, 'organizations', orgId, 'userProfiles', userId);
      const userSnap = await getDoc(userRef);
      
      if (!userSnap.exists()) {
        return null;
      }

      return {
        id: userSnap.id,
        ...userSnap.data(),
      } as EnhancedUser;
    } catch (error) {
      console.error('Error fetching user:', error);
      return null;
    }
  }

  /**
   * Get user statistics
   */
  static async getUserStats(orgId: string): Promise<UserStats> {
    try {
      const snapshot = await getDocs(collection(db, 'organizations', orgId, 'userProfiles'));
      const users = snapshot.docs.map(doc => doc.data() as EnhancedUser);

      const now = new Date();
      const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);

      const stats: UserStats = {
        total: users.length,
        active: users.filter(u => u.status === 'active').length,
        inactive: users.filter(u => u.status === 'inactive').length,
        pending: users.filter(u => u.status === 'pending').length,
        suspended: users.filter(u => u.status === 'suspended').length,
        byRole: {
          owner: users.filter(u => u.role === 'owner').length,
          admin: users.filter(u => u.role === 'admin').length,
          ketoankho: users.filter(u => u.role === 'ketoankho').length,
          thukho: users.filter(u => u.role === 'thukho').length,
          nhanviensale: users.filter(u => u.role === 'nhanviensale').length,
          khach3pl: users.filter(u => u.role === 'khach3pl').length,
        },
        byDepartment: {},
        recentLogins: users.filter(u => 
          u.lastLoginAt && 
          u.lastLoginAt.toDate && 
          u.lastLoginAt.toDate() > yesterday
        ).length,
        failedLogins: users.filter(u => u.failedLoginAttempts > 0).length,
      };

      // Calculate department stats
      users.forEach(user => {
        if (user.department) {
          stats.byDepartment[user.department] = (stats.byDepartment[user.department] || 0) + 1;
        }
      });

      return stats;
    } catch (error) {
      console.error('Error fetching user stats:', error);
      return {
        total: 0,
        active: 0,
        inactive: 0,
        pending: 0,
        suspended: 0,
        byRole: {
          owner: 0,
          admin: 0,
          ketoankho: 0,
          thukho: 0,
          nhanviensale: 0,
          khach3pl: 0,
        },
        byDepartment: {},
        recentLogins: 0,
        failedLogins: 0,
      };
    }
  }

  /**
   * Update user login tracking
   */
  static async trackUserLogin(
    orgId: string,
    userId: string,
    ipAddress: string,
    userAgent: string,
    success: boolean
  ): Promise<void> {
    try {
      const userRef = doc(db, 'organizations', orgId, 'userProfiles', userId);
      const updateData: any = {
        lastLoginIP: ipAddress,
        lastLoginDevice: userAgent,
      };

      if (success) {
        updateData.lastLoginAt = serverTimestamp();
        updateData.loginCount = serverTimestamp();
        updateData.failedLoginAttempts = 0;
        updateData.lockedUntil = null; // Clear lock if any
        
        // Activate pending user on first successful login
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          const user = userSnap.data() as EnhancedUser;
          if (user.status === 'pending') {
            updateData.status = 'active';
            updateData.activatedAt = serverTimestamp();
            updateData.activatedBy = userId; // Self-activation
          }
        }
      } else {
        updateData.failedLoginAttempts = serverTimestamp();
        
        // Lock account after 5 failed attempts
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          const user = userSnap.data() as EnhancedUser;
          if (user.failedLoginAttempts >= 4) {
            updateData.status = 'suspended';
            updateData.lockedUntil = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes
          }
        }
      }

      await updateDoc(userRef, updateData);
    } catch (error) {
      console.error('Error tracking user login:', error);
    }
  }

  /**
   * Get role permissions
   */
  private static getRolePermissions(role: Role): string[] {
    const permissions = {
      owner: ['*'],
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

    return permissions[role] || [];
  }

  /**
   * Export users to CSV
   */
  static exportToCSV(users: EnhancedUser[]): string {
    const headers = [
      'Họ tên',
      'Username',
      'Email',
      'Vai trò',
      'Trạng thái',
      'Kho được phép',
      'Phòng ban',
      'Chức vụ',
      'Số điện thoại',
      'Ngày tạo',
      'Người tạo',
      'Lần đăng nhập cuối',
      'Số lần đăng nhập',
      'Số lần thất bại',
    ];

    const rows = users.map(user => [
      user.displayName,
      user.username,
      user.email,
      user.role,
      this.getStatusLabel(user.status),
      user.warehouseAccess.join(', '),
      user.department || '',
      user.position || '',
      user.phone || '',
      this.formatTimestamp(user.createdAt),
      user.createdByName,
      this.formatTimestamp(user.lastLoginAt),
      user.loginCount || 0,
      user.failedLoginAttempts || 0,
    ]);

    const csvContent = [headers, ...rows]
      .map(row => row.map(cell => `"${cell}"`).join(','))
      .join('\n');

    return csvContent;
  }

  /**
   * Get status label
   */
  private static getStatusLabel(status: UserStatus): string {
    const labels: Record<UserStatus, string> = {
      active: 'Hoạt động',
      inactive: 'Không hoạt động',
      pending: 'Chờ kích hoạt',
      suspended: 'Bị khóa',
    };

    return labels[status] || status;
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
    });
  }
}

// Export convenience functions
export const createUser = (
  orgId: string,
  request: UserCreateRequest,
  creatorId: string,
  creatorName: string,
  creatorEmail: string,
  creatorRole: Role
) => EnhancedUserService.createUser(
  orgId,
  request,
  creatorId,
  creatorName,
  creatorEmail,
  creatorRole
);

export const updateUser = (
  orgId: string,
  userId: string,
  request: UserUpdateRequest,
  updaterId: string,
  updaterName: string,
  updaterEmail: string,
  updaterRole: Role
) => EnhancedUserService.updateUser(
  orgId,
  userId,
  request,
  updaterId,
  updaterName,
  updaterEmail,
  updaterRole
);

export const deleteUser = (
  orgId: string,
  userId: string,
  deleterId: string,
  deleterName: string,
  deleterEmail: string,
  deleterRole: Role
) => EnhancedUserService.deleteUser(
  orgId,
  userId,
  deleterId,
  deleterName,
  deleterEmail,
  deleterRole
);
