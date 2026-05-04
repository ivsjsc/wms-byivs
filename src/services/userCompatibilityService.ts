import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { EnhancedUser, UserFilter, UserStats, Role } from '../types/admin';

/**
 * Compatibility service to handle both old users collection and new userProfiles
 */
export class UserCompatibilityService {
  /**
   * Get users from both collections with fallback
   */
  static async getUsers(
    orgId: string,
    filter: UserFilter = {},
    limitCount: number = 50
  ): Promise<EnhancedUser[]> {
    try {
      // Try userProfiles first (new system)
      let users: EnhancedUser[] = [];
      
      try {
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
        users = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
        })) as EnhancedUser[];
      } catch (profileError) {
        console.warn('Failed to fetch from userProfiles, trying users collection:', profileError);
        
        // Fallback to old users collection
        try {
          let q = query(
            collection(db, 'organizations', orgId, 'users'),
            orderBy('createdAt', 'desc'),
            limit(limitCount)
          );

          // Apply basic filters
          if (filter.role && filter.role !== 'all') {
            q = query(q, where('role', '==', filter.role));
          }

          const snapshot = await getDocs(q);
          users = snapshot.docs.map(doc => {
            const data = doc.data();
            return {
              id: doc.id,
              username: data.username || '',
              email: data.email || `${data.username || ''}--${orgId}@sub.wms-byivs.app`,
              displayName: data.displayName || data.username || '',
              role: data.role || 'nhanviensale',
              status: data.status || 'active',
              createdBy: data.createdBy || '',
              createdByName: data.createdByName || '',
              warehouseAccess: data.warehouseAccess || [],
              permissions: [],
              loginCount: data.loginCount || 0,
              failedLoginAttempts: data.failedLoginAttempts || 0,
              phone: data.phone || '',
              department: data.department || '',
              position: data.position || '',
              createdAt: data.createdAt || serverTimestamp(),
            } as EnhancedUser;
          });
        } catch (usersError) {
          console.warn('Failed to fetch from users collection too:', usersError);
          return [];
        }
      }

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
      return [];
    }
  }

  /**
   * Get user by ID from both collections
   */
  static async getUserById(orgId: string, userId: string): Promise<EnhancedUser | null> {
    try {
      // Try userProfiles first
      const userRef = doc(db, 'organizations', orgId, 'userProfiles', userId);
      const userSnap = await getDoc(userRef);
      
      if (userSnap.exists()) {
        return {
          id: userSnap.id,
          ...userSnap.data(),
        } as EnhancedUser;
      }

      // Fallback to old users collection
      const oldUserRef = doc(db, 'organizations', orgId, 'users', userId);
      const oldUserSnap = await getDoc(oldUserRef);
      
      if (oldUserSnap.exists()) {
        const userData = oldUserSnap.data();
        return {
          id: oldUserSnap.id,
          ...userData,
          // Map old fields to new structure
          displayName: userData.displayName || userData.username,
          status: userData.status || 'active',
          warehouseAccess: userData.warehouseAccess || [],
          department: userData.department || '',
          position: userData.position || '',
          phone: userData.phone || '',
          loginCount: userData.loginCount || 0,
          failedLoginAttempts: userData.failedLoginAttempts || 0,
          permissions: [],
        } as EnhancedUser;
      }

      return null;
    } catch (error) {
      console.error('Error fetching user:', error);
      return null;
    }
  }

  /**
   * Get user statistics from both collections
   */
  static async getUserStats(orgId: string): Promise<UserStats> {
    try {
      let users: EnhancedUser[] = [];
      
      // Try userProfiles first
      try {
        const snapshot = await getDocs(collection(db, 'organizations', orgId, 'userProfiles'));
        users = snapshot.docs.map(doc => doc.data() as EnhancedUser);
      } catch (profileError) {
        console.warn('Failed to get stats from userProfiles, trying users collection:', profileError);
        
        // Fallback to old users collection
        try {
          const oldSnapshot = await getDocs(collection(db, 'organizations', orgId, 'users'));
          users = oldSnapshot.docs.map(doc => {
            const data = doc.data();
            return {
              id: doc.id,
              username: data.username || '',
              email: data.email || `${data.username || ''}--${orgId}@sub.wms-byivs.app`,
              displayName: data.displayName || data.username || '',
              role: data.role || 'nhanviensale',
              status: data.status || 'active',
              createdBy: data.createdBy || '',
              createdByName: data.createdByName || '',
              warehouseAccess: data.warehouseAccess || [],
              permissions: [],
              loginCount: data.loginCount || 0,
              failedLoginAttempts: data.failedLoginAttempts || 0,
              phone: data.phone || '',
              department: data.department || '',
              position: data.position || '',
              createdAt: data.createdAt || serverTimestamp(),
            } as EnhancedUser;
          });
        } catch (usersError) {
          console.warn('Failed to get stats from users collection too:', usersError);
          return this.getDefaultStats();
        }
      }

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
      return this.getDefaultStats();
    }
  }

  /**
   * Get default stats when all collections fail
   */
  private static getDefaultStats(): UserStats {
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

// Export convenience functions
export const getUsers = (
  orgId: string,
  filter: UserFilter = {},
  limitCount: number = 50
) => UserCompatibilityService.getUsers(orgId, filter, limitCount);

export const getUserById = (orgId: string, userId: string) => 
  UserCompatibilityService.getUserById(orgId, userId);

export const getUserStats = (orgId: string) => 
  UserCompatibilityService.getUserStats(orgId);
