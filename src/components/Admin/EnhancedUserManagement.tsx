import React, { useState, useEffect } from 'react';
import {
  Search,
  Filter,
  Plus,
  Edit,
  Trash2,
  Eye,
  UserPlus,
  UserX,
  Settings,
  Download,
  RefreshCw,
  ChevronDown,
  Calendar,
  Building,
  Phone,
  Mail,
  MapPin,
  Shield,
  Clock,
  CheckCircle,
  XCircle,
  AlertTriangle,
} from 'lucide-react';
import {
  EnhancedUser,
  UserCreateRequest,
  UserUpdateRequest,
  UserFilter,
  UserStatus,
  Role,
  USER_STATUS_CONFIG,
} from '../../types/admin';
import { EnhancedUserService } from '../../services/enhancedUserService';
import { formatDateVN, formatDateTimeVN } from '../../lib/format';
import { useLang } from '../../contexts/LangContext';
import { PAGE_REGISTRY, getDefaultAllowedPages } from '../../lib/pagePermissions';

interface EnhancedUserManagementProps {
  orgId: string;
  currentUserId: string;
  currentUserRole: Role;
  currentUserName?: string;
  currentUserEmail?: string;
}

export default function EnhancedUserManagement({
  orgId,
  currentUserId,
  currentUserRole,
  currentUserName,
  currentUserEmail,
}: EnhancedUserManagementProps) {
  const { t } = useLang();
  const [users, setUsers] = useState<EnhancedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<UserFilter>({
    sortBy: 'createdAt',
    sortOrder: 'desc',
  });
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState<EnhancedUser | null>(null);
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);

  const showToast = (kind: 'success' | 'error', message: string) => {
    setToast({ kind, message });
    setTimeout(() => setToast(null), 4000);
  };

  // Fall back to whatever the auth context can give us — never the literal string "Current User".
  const creatorName = currentUserName?.trim() || currentUserEmail?.trim() || currentUserId;
  const creatorEmail = currentUserEmail?.trim() || '';

  // Load users
  useEffect(() => {
    loadUsers();
  }, [orgId, filter]);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const userList = await EnhancedUserService.getUsers(orgId, {
        ...filter,
        search: searchTerm || undefined,
      }, 50, currentUserRole, currentUserId);
      setUsers(userList);
    } catch (error) {
      console.error('Error loading users:', error);
      // Show clear error message for permission issues
      if (error?.message?.includes('không có quyền')) {
        alert(t('admin.noPermission'));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCreateUser = async (request: UserCreateRequest): Promise<{ ok: true } | { ok: false; message: string }> => {
    try {
      await EnhancedUserService.createUser(
        orgId,
        request,
        currentUserId,
        creatorName,
        creatorEmail,
        currentUserRole
      );
      setShowCreateModal(false);
      showToast('success', t('admin.userCreated'));
      loadUsers();
      return { ok: true };
    } catch (error: any) {
      console.error('Error creating user:', error);
      const message = error?.message || t('admin.userCreateFailed');
      return { ok: false, message };
    }
  };

  const handleUpdateUser = async (request: UserUpdateRequest) => {
    if (!selectedUser) return;

    try {
      await EnhancedUserService.updateUser(
        orgId,
        selectedUser.id,
        request,
        currentUserId,
        creatorName,
        creatorEmail,
        currentUserRole
      );
      setShowEditModal(false);
      setSelectedUser(null);
      showToast('success', t('admin.userUpdated'));
      loadUsers();
    } catch (error: any) {
      console.error('Error updating user:', error);
      showToast('error', error?.message || t('admin.userUpdateFailed'));
    }
  };

  const handleDeleteUser = async (user: EnhancedUser) => {
    if (!confirm(t('admin.confirmDeleteUser', {name: user.displayName}))) {
      return;
    }

    try {
      await EnhancedUserService.deleteUser(
        orgId,
        user.id,
        currentUserId,
        creatorName,
        creatorEmail,
        currentUserRole
      );
      loadUsers();
    } catch (error: any) {
      console.error('Error deleting user:', error);
      showToast('error', error?.message || t('admin.userDeleteFailed'));
    }
  };

  const handleToggleUserStatus = async (user: EnhancedUser) => {
    const newStatus = user.status === 'active' ? 'inactive' : 'active';
    const reason = newStatus === 'inactive' ? t('admin.deactivationReason') : undefined;

    try {
      await EnhancedUserService.updateUser(
        orgId,
        user.id,
        { status: newStatus, deactivationReason: reason },
        currentUserId,
        creatorName,
        creatorEmail,
        currentUserRole
      );
      loadUsers();
    } catch (error: any) {
      console.error('Error updating user status:', error);
      showToast('error', error?.message || t('admin.statusUpdateFailed'));
    }
  };

  const handleExportCSV = () => {
    const csv = EnhancedUserService.exportToCSV(users);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `users_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getStatusConfig = (status: UserStatus) => USER_STATUS_CONFIG[status];

  const getRoleLabel = (role: Role) => {
    const labels: Record<Role, string> = {
      owner: t('role.owner'),
      admin: t('role.admin'),
      ketoankho: t('role.ketoankho'),
      thukho: t('role.thukho'),
      nhanviensale: t('role.nhanviensale'),
      khach3pl: t('role.khach3pl'),
    };
    return labels[role] || role;
  };

  return (
    <div className="space-y-4 relative">
      {toast && (
        <div
          role="status"
          className={`fixed top-4 right-4 z-50 px-4 py-3 rounded-md shadow-lg border text-sm max-w-sm ${
            toast.kind === 'success'
              ? 'bg-success/10 border-success/40 text-success'
              : 'bg-danger/10 border-danger/40 text-danger'
          }`}
        >
          <div className="flex items-start gap-2">
            {toast.kind === 'success'
              ? <CheckCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
              : <AlertTriangle className="h-4 w-4 mt-0.5 flex-shrink-0" />}
            <span className="whitespace-pre-line">{toast.message}</span>
          </div>
        </div>
      )}
      {/* Header with actions */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <h2 className="text-lg font-semibold">{t('admin.userManagement')}</h2>
          <div className="text-sm text-muted-foreground">
            {users.length} {t('admin.userCount')}
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowFilterPanel(!showFilterPanel)}
            className="inline-flex items-center gap-2 h-9 px-3 rounded-md border border-input text-sm"
          >
            <Filter className="h-4 w-4" />
            {t('admin.filter')}
          </button>
          
          <button
            onClick={handleExportCSV}
            className="inline-flex items-center gap-2 h-9 px-3 rounded-md border border-input text-sm"
          >
            <Download className="h-4 w-4" />
            {t('admin.exportCsv')}
          </button>
          
          <button
            onClick={loadUsers}
            className="inline-flex items-center gap-2 h-9 px-3 rounded-md border border-input text-sm"
          >
            <RefreshCw className="h-4 w-4" />
            {t('admin.refresh')}
          </button>
          
          <button
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-2 h-9 px-3 rounded-md bg-primary text-primary-foreground text-sm font-medium"
          >
            <Plus className="h-4 w-4" />
            {t('admin.createUser')}
          </button>
        </div>
      </div>

      {/* Search bar */}
      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            placeholder={t('admin.searchPlaceholder')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full h-10 pl-10 pr-4 rounded-md border border-input bg-background text-sm"
          />
        </div>
      </div>

      {/* Filter panel */}
      {showFilterPanel && (
        <div className="bg-card border border-border rounded-lg p-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-foreground/80 mb-1">
                {t('admin.role')}
              </label>
              <select
                value={filter.role || 'all'}
                onChange={(e) => setFilter({ ...filter, role: e.target.value as Role | 'all' })}
                className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
              >
                <option value="all">Tất cả</option>
                <option value="owner">Chủ sở hữu</option>
                <option value="admin">Quản trị viên</option>
                <option value="ketoankho">Kế toán kho</option>
                <option value="thukho">Thủ kho</option>
                <option value="nhanviensale">Nhân viên Sale</option>
                <option value="khach3pl">Khách 3PL</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-foreground/80 mb-1">
                {t('admin.status')}
              </label>
              <select
                value={filter.status || 'all'}
                onChange={(e) => setFilter({ ...filter, status: e.target.value as UserStatus | 'all' })}
                className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
              >
                <option value="all">Tất cả</option>
                <option value="active">Hoạt động</option>
                <option value="inactive">Không hoạt động</option>
                <option value="pending">Chờ kích hoạt</option>
                <option value="suspended">Bị khóa</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-foreground/80 mb-1">
                {t('admin.sortBy')}
              </label>
              <select
                value={filter.sortBy}
                onChange={(e) => setFilter({ ...filter, sortBy: e.target.value as any })}
                className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
              >
                <option value="createdAt">{t('admin.createdDate')}</option>
                <option value="updatedAt">Cập nhật</option>
                <option value="lastLoginAt">Đăng nhập cuối</option>
                <option value="displayName">Họ tên</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-foreground/80 mb-1">
                {t('admin.sortOrder')}
              </label>
              <select
                value={filter.sortOrder}
                onChange={(e) => setFilter({ ...filter, sortOrder: e.target.value as 'asc' | 'desc' })}
                className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
              >
                <option value="desc">{t('admin.newest')}</option>
                <option value="asc">{t('admin.oldest')}</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Users table */}
      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-xs text-muted-foreground">
              <tr>
                <th className="text-left px-3 py-2">{t('admin.fullName')}</th>
                <th className="text-left px-3 py-2">{t('admin.usernameEmail')}</th>
                <th className="text-left px-3 py-2">{t('admin.userRole')}</th>
                <th className="text-left px-3 py-2">{t('admin.userStatus')}</th>
                <th className="text-left px-3 py-2">{t('admin.createdDate')}</th>
                <th className="text-left px-3 py-2">{t('admin.createdBy')}</th>
                <th className="text-left px-3 py-2">{t('admin.lastLogin')}</th>
                <th className="text-left px-3 py-2">{t('admin.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="text-center p-8">
                    <div className="flex items-center justify-center gap-2">
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      {t('admin.loading')}
                    </div>
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center p-8 text-muted-foreground">
                    <div className="flex flex-col items-center gap-2">
                      <UserPlus className="h-8 w-8 opacity-50" />
                      <span>{t('admin.noUsers')}</span>
                      <button
                        onClick={() => setShowCreateModal(true)}
                        className="text-primary hover:underline"
                      >
                        {t('admin.createFirstUser')}
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                users.map((user) => {
                  const statusConfig = getStatusConfig(user.status);
                  return (
                    <tr key={user.id} className="border-t border-border hover:bg-muted/30">
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center">
                            <span className="text-xs font-medium text-primary">
                              {user.displayName.charAt(0).toUpperCase()}
                            </span>
                          </div>
                          <div>
                            <div className="font-medium flex items-center gap-1.5 flex-wrap">
                              <span>{user.displayName}</span>
                              {user.username && (
                                <span className="text-[11px] font-mono text-muted-foreground">·&nbsp;@{user.username}</span>
                              )}
                            </div>
                            {user.position && (
                              <div className="text-xs text-muted-foreground">{user.position}</div>
                            )}
                          </div>
                        </div>
                      </td>
                      
                      <td className="px-3 py-2">
                        <div>
                          <div className="font-mono text-xs">{user.username}</div>
                          <div className="text-xs text-muted-foreground truncate max-w-[200px]">
                            {user.email}
                          </div>
                        </div>
                      </td>
                      
                      <td className="px-3 py-2">
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-primary/10 text-primary text-xs font-medium">
                          <Shield className="h-3 w-3" />
                          {getRoleLabel(user.role)}
                        </span>
                      </td>
                      
                      <td className="px-3 py-2">
                        <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium ${statusConfig.bgColor} ${statusConfig.color}`}>
                          {statusConfig.icon}
                          {statusConfig.label}
                        </span>
                      </td>
                      
                      <td className="px-3 py-2">
                        <div className="text-xs">
                          <div>{formatDateVN(user.createdAt?.toDate?.() || new Date())}</div>
                          <div className="text-muted-foreground">{t('admin.by')} {user.createdByName}</div>
                        </div>
                      </td>
                      
                      <td className="px-3 py-2">
                        <div className="text-xs text-muted-foreground">
                          {user.createdByName}
                        </div>
                      </td>
                      
                      <td className="px-3 py-2">
                        <div className="text-xs">
                          {user.lastLoginAt ? (
                            <div>{formatDateTimeVN(user.lastLoginAt.toDate())}</div>
                          ) : (
                            <div className="text-muted-foreground">{t('admin.neverLoggedIn')}</div>
                          )}
                          {user.loginCount > 0 && (
                            <div className="text-muted-foreground">
                              {user.loginCount} {t('admin.loginCount')}
                            </div>
                          )}
                        </div>
                      </td>
                      
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => {
                              setSelectedUser(user);
                              setShowEditModal(true);
                            }}
                            className="p-1 rounded hover:bg-muted"
                            title={t('admin.editUser')}
                          >
                            <Edit className="h-4 w-4" />
                          </button>
                          
                          <button
                            onClick={() => handleToggleUserStatus(user)}
                            className="p-1 rounded hover:bg-muted"
                            title={user.status === 'active' ? t('admin.deactivateUser') : t('admin.activateUser')}
                          >
                            {user.status === 'active' ? (
                              <UserX className="h-4 w-4" />
                            ) : (
                              <UserPlus className="h-4 w-4" />
                            )}
                          </button>
                          
                          <button
                            onClick={() => handleDeleteUser(user)}
                            className="p-1 rounded hover:bg-muted text-danger"
                            title={t('admin.deleteUser')}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create User Modal */}
      {showCreateModal && (
        <CreateUserModal
          onClose={() => setShowCreateModal(false)}
          onSubmit={handleCreateUser}
          t={t}
        />
      )}

      {/* Edit User Modal */}
      {showEditModal && selectedUser && (
        <EditUserModal
          user={selectedUser}
          onClose={() => {
            setShowEditModal(false);
            setSelectedUser(null);
          }}
          onSubmit={handleUpdateUser}
        />
      )}
    </div>
  );
}

// Mirror the server-side rules in functions/src/index.ts so users see errors before the round-trip.
const USERNAME_RE = /^[a-zA-Z0-9_.@-]+$/;
const USERNAME_MIN = 3;
const USERNAME_MAX = 32;
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 128;

function validateCreateUserForm(form: UserCreateRequest, t: (key: string) => string): string | null {
  const username = form.username.trim();
  if (!form.displayName.trim()) return t('admin.fullNameRequired');
  if (!username) return t('admin.usernameRequired');
  if (username.length < USERNAME_MIN || username.length > USERNAME_MAX || !USERNAME_RE.test(username)) {
    return t('admin.usernameInvalid');
  }
  if (form.password.length < PASSWORD_MIN || form.password.length > PASSWORD_MAX) {
    return t('admin.passwordTooShort');
  }
  return null;
}

// Create User Modal Component
function CreateUserModal({ onClose, onSubmit, t }: {
  onClose: () => void;
  onSubmit: (request: UserCreateRequest) => Promise<{ ok: true } | { ok: false; message: string }>;
  t: (key: any, params?: any) => string;
}) {
  const [form, setForm] = useState<UserCreateRequest>({
    username: '',
    email: '',
    displayName: '',
    role: 'thukho',
    password: '',
    warehouseAccess: [],
    allowedPages: getDefaultAllowedPages('thukho'),
    phone: '',
    department: '',
    position: '',
    sendWelcomeEmail: true,
    requirePasswordChange: false,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** When the admin manually toggles a page we stop snapping to role defaults on role change. */
  const [pagesEdited, setPagesEdited] = useState(false);

  const handleRoleChange = (role: Role) => {
    setForm((prev) => ({
      ...prev,
      role,
      // Reset to the role's default page set unless the admin already customised it.
      allowedPages: pagesEdited ? prev.allowedPages : getDefaultAllowedPages(role),
    }));
  };

  const togglePage = (key: string) => {
    setPagesEdited(true);
    setForm((prev) => {
      const current = new Set(prev.allowedPages ?? []);
      if (current.has(key)) current.delete(key);
      else current.add(key);
      return { ...prev, allowedPages: Array.from(current) };
    });
  };

  const setAllPages = (enabled: boolean) => {
    setPagesEdited(true);
    setForm((prev) => ({
      ...prev,
      allowedPages: enabled ? PAGE_REGISTRY.map((p) => p.key) : [],
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const validationError = validateCreateUserForm(form, t);
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);
    try {
      // Normalize username to lowercase (server lowercases it anyway).
      const result = await onSubmit({ ...form, username: form.username.trim().toLowerCase() });
      if (result.ok === false) setError(result.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="flex-1 bg-black/30" onClick={onClose} />
      <div className="w-full max-w-md bg-card border-l border-border p-6 overflow-y-auto">
        <h2 className="text-lg font-semibold mb-4">{t('admin.createUserTitle')}</h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-md border border-danger/40 bg-danger/10 text-danger text-sm p-3" role="alert">
              {error}
            </div>
          )}
          <div>
            <label className="block text-sm font-medium mb-1">{t('admin.fullNameRequired')}</label>
            <input
              type="text"
              required
              value={form.displayName}
              onChange={(e) => setForm({ ...form, displayName: e.target.value })}
              className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">{t('admin.usernameRequired')}</label>
            <input
              type="text"
              required
              minLength={USERNAME_MIN}
              maxLength={USERNAME_MAX}
              pattern="[a-zA-Z0-9_.@\-]+"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
            />
            <p className="mt-1 text-xs text-muted-foreground">{t('admin.usernameHint')}</p>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">{t('admin.passwordRequired')}</label>
            <input
              type="password"
              required
              minLength={PASSWORD_MIN}
              maxLength={PASSWORD_MAX}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
            />
            <p className="mt-1 text-xs text-muted-foreground">{t('admin.passwordHint')}</p>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">{t('admin.roleRequired')}</label>
            <select
              value={form.role}
              onChange={(e) => handleRoleChange(e.target.value as Role)}
              className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
            >
              <option value="thukho">{t('admin.role.warehouse')}</option>
              <option value="ketoankho">{t('admin.role.accountant')}</option>
              <option value="nhanviensale">{t('admin.role.sales')}</option>
              <option value="khach3pl">{t('admin.role.customer3pl')}</option>
              <option value="admin">{t('admin.role.admin')}</option>
              <option value="owner">{t('admin.role.owner')}</option>
            </select>
          </div>

          {/* Per-page access whitelist. Owner/admin still bypass at runtime; this is mainly for
              warehouse/accountant/sales/3pl users. */}
          {form.role !== 'owner' && form.role !== 'admin' && (
            <div className="rounded-md border border-border bg-muted/30 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-sm font-medium">{t('admin.pageAccess')}</label>
                <div className="flex items-center gap-2 text-xs">
                  <button type="button" onClick={() => setAllPages(true)} className="text-primary hover:underline">{t('admin.pageAccessEnableAll')}</button>
                  <span className="text-muted-foreground">|</span>
                  <button type="button" onClick={() => setAllPages(false)} className="text-danger hover:underline">{t('admin.pageAccessDisableAll')}</button>
                  {pagesEdited && (
                    <>
                      <span className="text-muted-foreground">|</span>
                      <button
                        type="button"
                        onClick={() => { setPagesEdited(false); setForm((p) => ({ ...p, allowedPages: getDefaultAllowedPages(p.role) })); }}
                        className="text-muted-foreground hover:underline"
                      >
                        {t('admin.pageAccessReset')}
                      </button>
                    </>
                  )}
                </div>
              </div>
              <p className="text-xs text-muted-foreground">{t('admin.pageAccessHint')}</p>
              <div className="grid grid-cols-2 gap-1.5 max-h-56 overflow-y-auto pr-1">
                {PAGE_REGISTRY.map((page) => {
                  const enabled = (form.allowedPages ?? []).includes(page.key);
                  return (
                    <label
                      key={page.key}
                      className={`flex items-center gap-2 px-2 py-1.5 rounded text-xs cursor-pointer ${
                        enabled ? 'bg-primary/10 text-foreground' : 'bg-background text-muted-foreground'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={enabled}
                        onChange={() => togglePage(page.key)}
                        className="h-3.5 w-3.5"
                      />
                      <span className="truncate">{t(page.labelKey as any)}</span>
                    </label>
                  );
                })}
              </div>
              <p className="text-[11px] text-muted-foreground">
                {t('admin.pageAccessSelectedCount', { selected: (form.allowedPages ?? []).length, total: PAGE_REGISTRY.length })}
              </p>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium mb-1">{t('admin.department')}</label>
            <input
              type="text"
              value={form.department}
              onChange={(e) => setForm({ ...form, department: e.target.value })}
              className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">{t('admin.position')}</label>
            <input
              type="text"
              value={form.position}
              onChange={(e) => setForm({ ...form, position: e.target.value })}
              className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">{t('admin.phoneNumber')}</label>
            <input
              type="tel"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-md border border-input text-sm"
            >
              {t('admin.cancel')}
            </button>
            <button
              type="submit"
              disabled={loading}
              className="h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50"
            >
              {loading ? t('admin.creating') : t('admin.createUserButton')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// Edit User Modal Component
function EditUserModal({ 
  user, 
  onClose, 
  onSubmit 
}: {
  user: EnhancedUser;
  onClose: () => void;
  onSubmit: (request: UserUpdateRequest) => void;
}) {
  const [form, setForm] = useState<UserUpdateRequest>({
    displayName: user.displayName,
    role: user.role,
    status: user.status,
    warehouseAccess: user.warehouseAccess,
    allowedPages: Array.isArray(user.allowedPages) ? user.allowedPages : getDefaultAllowedPages(user.role),
    phone: user.phone,
    department: user.department,
    position: user.position,
  });
  const [loading, setLoading] = useState(false);
  const [pagesEdited, setPagesEdited] = useState(false);

  const togglePage = (key: string) => {
    setPagesEdited(true);
    setForm((prev) => {
      const current = new Set(prev.allowedPages ?? []);
      if (current.has(key)) current.delete(key);
      else current.add(key);
      return { ...prev, allowedPages: Array.from(current) };
    });
  };

  const setAllPages = (enabled: boolean) => {
    setPagesEdited(true);
    setForm((prev) => ({
      ...prev,
      allowedPages: enabled ? PAGE_REGISTRY.map((p) => p.key) : [],
    }));
  };

  const { t: tEdit } = useLang();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await onSubmit(form);
      onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="flex-1 bg-black/30" onClick={onClose} />
      <div className="w-full max-w-md bg-card border-l border-border p-6 overflow-y-auto">
        <h2 className="text-lg font-semibold mb-4">Chỉnh sửa người dùng</h2>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Họ tên đầy đủ</label>
            <input
              type="text"
              value={form.displayName}
              onChange={(e) => setForm({ ...form, displayName: e.target.value })}
              className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Username</label>
            <input
              type="text"
              value={form.username || user.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              placeholder="Nhập username mới"
              className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
            />
            <div className="text-xs text-muted-foreground mt-1">
              Username sẽ được dùng để đăng nhập
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Vai trò</label>
            <select
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value as Role })}
              className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
            >
              <option value="thukho">Thủ kho</option>
              <option value="ketoankho">Kế toán kho</option>
              <option value="nhanviensale">Nhân viên Sale</option>
              <option value="khach3pl">Khách 3PL</option>
              <option value="admin">Quản trị viên</option>
              <option value="owner">Chủ sở hữu</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Trạng thái</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as UserStatus })}
              className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
            >
              <option value="active">Hoạt động</option>
              <option value="inactive">Không hoạt động</option>
              <option value="pending">Chờ kích hoạt</option>
              <option value="suspended">Bị khóa</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Phòng ban</label>
            <input
              type="text"
              value={form.department}
              onChange={(e) => setForm({ ...form, department: e.target.value })}
              className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Chức vụ</label>
            <input
              type="text"
              value={form.position}
              onChange={(e) => setForm({ ...form, position: e.target.value })}
              className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Số điện thoại</label>
            <input
              type="tel"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
            />
          </div>

          {/* Per-page access whitelist (mirrors CreateUserModal). */}
          {form.role !== 'owner' && form.role !== 'admin' && (
            <div className="rounded-md border border-border bg-muted/30 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-sm font-medium">{tEdit('admin.pageAccess')}</label>
                <div className="flex items-center gap-2 text-xs">
                  <button type="button" onClick={() => setAllPages(true)} className="text-primary hover:underline">{tEdit('admin.pageAccessEnableAll')}</button>
                  <span className="text-muted-foreground">|</span>
                  <button type="button" onClick={() => setAllPages(false)} className="text-danger hover:underline">{tEdit('admin.pageAccessDisableAll')}</button>
                  {pagesEdited && form.role && (
                    <>
                      <span className="text-muted-foreground">|</span>
                      <button
                        type="button"
                        onClick={() => { setPagesEdited(false); setForm((p) => ({ ...p, allowedPages: getDefaultAllowedPages(p.role!) })); }}
                        className="text-muted-foreground hover:underline"
                      >
                        {tEdit('admin.pageAccessReset')}
                      </button>
                    </>
                  )}
                </div>
              </div>
              <p className="text-xs text-muted-foreground">{tEdit('admin.pageAccessHint')}</p>
              <div className="grid grid-cols-2 gap-1.5 max-h-56 overflow-y-auto pr-1">
                {PAGE_REGISTRY.map((page) => {
                  const enabled = (form.allowedPages ?? []).includes(page.key);
                  return (
                    <label
                      key={page.key}
                      className={`flex items-center gap-2 px-2 py-1.5 rounded text-xs cursor-pointer ${
                        enabled ? 'bg-primary/10 text-foreground' : 'bg-background text-muted-foreground'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={enabled}
                        onChange={() => togglePage(page.key)}
                        className="h-3.5 w-3.5"
                      />
                      <span className="truncate">{tEdit(page.labelKey as any)}</span>
                    </label>
                  );
                })}
              </div>
              <p className="text-[11px] text-muted-foreground">
                {tEdit('admin.pageAccessSelectedCount', { selected: (form.allowedPages ?? []).length, total: PAGE_REGISTRY.length })}
              </p>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-md border border-input text-sm"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={loading}
              className="h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50"
            >
              {loading ? 'Đang cập nhật...' : 'Cập nhật'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
