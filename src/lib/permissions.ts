/**
 * Role-based permissions system
 * Mirrors ROLES from firestore.rules for client-side UI control
 */

export type UserRole = 'owner' | 'admin' | 'thukho' | 'ketoankho' | 'nhanviensale' | 'member';

export interface ROLES {
  ADMIN: UserRole[];
  STOCK: UserRole[];
  ORDER: UserRole[];
  TRANSFER: UserRole[];
}

export const ROLES: ROLES = {
  ADMIN: ['owner', 'admin'],
  STOCK: ['owner', 'admin', 'thukho', 'ketoankho'],
  ORDER: ['owner', 'admin', 'thukho', 'nhanviensale'],
  TRANSFER: ['owner', 'admin', 'thukho']
};

export type Permission = keyof ROLES;

/**
 * Check if user role has specific permission
 */
export function hasPermission(userRole: UserRole | null, permission: Permission): boolean {
  if (!userRole) return false;
  return ROLES[permission].includes(userRole);
}

/**
 * Stock management permissions
 */
export function canManageStock(userRole: UserRole | null): boolean {
  return hasPermission(userRole, 'STOCK');
}

/**
 * Order management permissions
 */
export function canManageOrders(userRole: UserRole | null): boolean {
  return hasPermission(userRole, 'ORDER');
}

/**
 * Transfer and stocktake permissions
 */
export function canManageTransfers(userRole: UserRole | null): boolean {
  return hasPermission(userRole, 'TRANSFER');
}

/**
 * Admin permissions
 */
export function isAdmin(userRole: UserRole | null): boolean {
  return hasPermission(userRole, 'ADMIN');
}

/**
 * Owner permissions (full access)
 */
export function isOwner(userRole: UserRole | null): boolean {
  return userRole === 'owner';
}

/**
 * Check if user can edit transaction
 * Only TRANSFER roles can edit, and only if transaction is not locked
 */
export function canEditTransaction(userRole: UserRole | null, transactionStatus?: string): boolean {
  if (!canManageTransfers(userRole)) return false;
  return transactionStatus !== 'LOCKED';
}

/**
 * Check if user can delete items
 */
export function canDelete(userRole: UserRole | null): boolean {
  return isAdmin(userRole);
}

/**
 * Get menu items based on user role
 */
export function getMenuItems(userRole: UserRole | null) {
  const items = [
    { path: '/dashboard', label: 'Tổng quan', icon: 'LayoutDashboard' },
    { path: '/hang-hoa', label: 'Hàng hóa', icon: 'Package' }
  ];

  if (canManageStock(userRole)) {
    items.push(
      { path: '/ton-kho', label: 'Tồn kho', icon: 'Warehouse' },
      { path: '/nhap-kho', label: 'Nhập kho', icon: 'ArrowDownCircle' },
      { path: '/xuat-kho', label: 'Xuất kho', icon: 'ArrowUpCircle' }
    );
  }

  if (canManageTransfers(userRole)) {
    items.push(
      { path: '/dieu-chuyen', label: 'Điều chuyển', icon: 'ArrowRightLeft' },
      { path: '/kiem-ke', label: 'Kiểm kê', icon: 'ClipboardList' }
    );
  }

  if (canManageOrders(userRole)) {
    items.push({ path: '/don-hang', label: 'Đơn hàng', icon: 'ShoppingCart' });
  }

  if (canManageStock(userRole)) {
    items.push({ path: '/logistic', label: 'Logistics', icon: 'Truck' });
  }

  items.push({ path: '/bao-cao', label: 'Báo cáo', icon: 'FileText' });

  if (isAdmin(userRole)) {
    items.push({ path: '/quan-tri', label: 'Quản trị', icon: 'Settings' });
  }

  items.push({ path: '/help', label: 'Trợ giúp', icon: 'HelpCircle' });

  return items;
}

/**
 * Map Firestore error codes to user-friendly messages
 */
export function mapFirebaseError(error: { code?: string; message?: string }): string {
  if (!error.code) return error.message || 'Đã xảy ra lỗi';

  switch (error.code) {
    case 'permission-denied':
      return 'Bạn không có quyền thực hiện thao tác này';
    case 'not-found':
      return 'Không tìm thấy dữ liệu';
    case 'already-exists':
      return 'Dữ liệu đã tồn tại';
    case 'resource-exhausted':
      return 'Vượt quá giới hạn sử dụng';
    case 'failed-precondition':
      return 'Thiếu thông tin bắt buộc (ví dụ: orgId)';
    case 'aborted':
      return 'Thao tác bị hủy';
    case 'out-of-range':
      return 'Dữ liệu không hợp lệ';
    case 'unimplemented':
      return 'Chức năng chưa được hỗ trợ';
    case 'internal':
      return 'Lỗi hệ thống, vui lòng thử lại';
    case 'unavailable':
      return 'Dịch vụ không khả dụng, vui lòng thử lại';
    case 'data-loss':
      return 'Mất dữ liệu không thể phục hồi';
    case 'unauthenticated':
      return 'Bạn cần đăng nhập để thực hiện thao tác này';
    default:
      return error.message || 'Đã xảy ra lỗi không xác định';
  }
}

/**
 * Role hierarchy for display purposes
 */
export const ROLE_HIERARCHY: Record<UserRole, { label: string; level: number }> = {
  owner: { label: 'Chủ sở hữu', level: 6 },
  admin: { label: 'Quản trị viên', level: 5 },
  thukho: { label: 'Thủ kho', level: 4 },
  ketoankho: { label: 'Kế toán kho', level: 3 },
  nhanviensale: { label: 'Nhân viên bán hàng', level: 2 },
  member: { label: 'Thành viên', level: 1 }
};

/**
 * Get all roles lower than or equal to the given role
 */
export function getManageableRoles(currentRole: UserRole | null): UserRole[] {
  if (!currentRole) return [];
  
  const currentLevel = ROLE_HIERARCHY[currentRole].level;
  return Object.entries(ROLE_HIERARCHY)
    .filter(([, { level }]) => level <= currentLevel)
    .map(([role]) => role as UserRole);
}
