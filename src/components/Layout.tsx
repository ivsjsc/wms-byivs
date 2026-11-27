import React, { useMemo, useState, useEffect, useRef } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  Boxes,
  Download,
  Upload,
  ArrowLeftRight,
  ClipboardList,
  ShoppingCart,
  Truck,
  BarChart3,
  Settings,
  Bell,
  Search,
  LogOut,
  Loader2,
  Building2,
  ScanLine,
  Plus,
  Menu,
  X,
  Sun,
  Moon,
  HelpCircle,
  Keyboard,
  Users,
  User,
  UserCircle,
  Building,
  FileText,
  Wallet,
  ChevronDown,
  Store,
  ClipboardCheck,
  Radio,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { useLang } from '../contexts/LangContext';
import { logout } from '../lib/auth';
import { useOnline } from '../lib/useOnline';
import { useKeyboardShortcuts } from '../lib/useKeyboardShortcuts';
import CommandPalette from './CommandPalette';
import ShortcutsHelp from './ShortcutsHelp';
import NotificationBell from './Notifications/NotificationBell';
import NotificationSettings from './Notifications/NotificationSettings';
import ProfileModal from './ProfileModal';
import { isPathAllowed } from '../lib/pagePermissions';
import type { TranslationKey } from '../lib/i18n';

// Sidebar layout — note: notifications now lives only in the header (bell icon).
// "Xuất Nhập Tồn" is a grouping that bundles 5 stock-flow pages under one parent
// so the sidebar stays compact. The parent navigates to the first sub-item.
const baseNavItems: { key: TranslationKey; path: string; icon: any; subItems?: { key: TranslationKey; path: string; icon: any }[] }[] = [
  { key: 'nav.dashboard', path: '/dashboard', icon: LayoutDashboard },
  { key: 'nav.products', path: '/hang-hoa', icon: Package },
  {
    key: 'nav.warehouseOps',
    path: '/ton-kho',
    icon: ArrowLeftRight,
    subItems: [
      { key: 'nav.inventory', path: '/ton-kho', icon: Boxes },
      { key: 'nav.inbound', path: '/nhap-kho', icon: Download },
      { key: 'nav.outbound', path: '/xuat-kho', icon: Upload },
      { key: 'nav.receipts', path: '/phieu-nhap-xuat', icon: FileText },
      { key: 'nav.stocktake', path: '/kiem-ke', icon: ClipboardList },
    ],
  },
  { key: 'nav.orders', path: '/don-hang', icon: ShoppingCart },
  {
    key: 'nav.distribution',
    path: '/cua-hang',
    icon: Store,
    subItems: [
      { key: 'nav.stores', path: '/cua-hang', icon: Store },
      { key: 'nav.consignment', path: '/ky-gui', icon: ArrowLeftRight },
      { key: 'nav.reconciliation', path: '/doi-soat-tuan', icon: ClipboardCheck },
      { key: 'nav.commercialOrders', path: '/don-hang-kenh', icon: Radio },
    ],
  },
  { key: 'nav.logistics', path: '/logistic', icon: Truck },
  { key: 'nav.reports', path: '/bao-cao', icon: BarChart3 },
  { key: 'nav.debts', path: '/cong-no', icon: Wallet },
  { key: 'nav.admin', path: '/quan-tri', icon: Settings },
  { key: 'nav.help', path: '/help', icon: HelpCircle },
];

export default function Layout() {
  const nav = useNavigate();
  const { user, memberships, currentOrgId, role, allowedPages, switchOrg } = useAuth();
  const { resolved, setTheme } = useTheme();
  const { lang, setLang, t } = useLang();
  const online = useOnline();

  // Dynamic nav items with role-based access control + per-user page whitelist.
  const navItems = useMemo(() => {
    const items = [...baseNavItems];

    // Add Partners menu for authorized roles
    if (role && ['owner', 'admin', 'thukho', 'ketoankho', 'nhanviensale'].includes(role)) {
      const partnersIndex = items.findIndex(item => item.key === 'nav.admin');
      const partnersMenu = {
        key: 'nav.partners' as TranslationKey,
        path: '/admin/suppliers',
        icon: Users,
        subItems: [
          { key: 'nav.suppliers' as TranslationKey, path: '/admin/suppliers', icon: Building },
          { key: 'nav.customers' as TranslationKey, path: '/admin/customers', icon: User },
          { key: 'nav.carriers' as TranslationKey, path: '/admin/carriers', icon: Truck },
        ]
      };

      if (partnersIndex > -1) {
        items.splice(partnersIndex, 0, partnersMenu);
      }
    }

    // Owner/admin see everything; sub-accounts get filtered by their per-user
    // allowedPages whitelist (with fallback to role defaults via isPathAllowed).
    if (role === 'owner' || role === 'admin') return items;

    return items
      .map((item) => {
        if (!item.subItems) return item;
        const filteredSubs = item.subItems.filter((s) => isPathAllowed(s.path, allowedPages, role));
        if (filteredSubs.length === 0) return null;
        // If the parent's default path isn't reachable for this user, redirect
        // parent click to the first allowed sub-item so clicking the group label
        // doesn't dump them on a "page disabled" screen.
        const parentPath = isPathAllowed(item.path, allowedPages, role) ? item.path : filteredSubs[0].path;
        return { ...item, path: parentPath, subItems: filteredSubs };
      })
      .filter((item): item is NonNullable<typeof item> => {
        if (!item) return false;
        if (item.subItems && item.subItems.length > 0) return true;
        return isPathAllowed(item.path, allowedPages, role);
      });
  }, [role, allowedPages]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [logoutBusy, setLogoutBusy] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  // Close the user dropdown on outside click.
  useEffect(() => {
    if (!userMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [userMenuOpen]);

  // Initialize all keyboard shortcuts
  useKeyboardShortcuts({
    openSearch: () => setSearchOpen(true),
    openShortcuts: () => setShortcutsOpen(true),
    openGuide: () => nav('/help'),
    toggleTheme: () => setTheme(resolved === 'dark' ? 'light' : 'dark'),
    toggleLang: () => setLang(lang === 'vi' ? 'en' : 'vi'),
  });

  const onLogout = async () => {
    if (logoutBusy) return;

    setLogoutBusy(true);
    setUserMenuOpen(false);
    setDrawerOpen(false);

    try {
      await logout();
      nav('/login', { replace: true });
    } catch (error) {
      console.error('Logout failed:', error);
      setLogoutBusy(false);
    }
  };

  const currentOrg = memberships.find((m) => m.orgId === currentOrgId);

  return (
    <div className="min-h-screen bg-background text-foreground flex overflow-x-hidden max-w-full">
      {/* Desktop Sidebar — 248px exact */}
      <aside className="sidebar sidebar-fixed hidden lg:flex flex-col fixed inset-y-0 left-0 border-r border-border bg-sidebar">
        <div className="h-14 px-4 flex items-center gap-2 border-b border-sidebar-border">
          <img src="/icons/icon-48.png" alt="WMS by IVS" className="h-8 w-8 rounded-md object-contain" />
          <div className="leading-tight">
            <div className="text-[15px] font-semibold tracking-tight">WMS by IVS</div>
            <div className="text-[11px] text-muted-foreground">{t('sidebar.subtitle')}</div>
          </div>
        </div>
        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {navItems.map(({ key, path, icon: Icon, subItems }) => (
            <div key={path}>
              <NavLink
                to={path}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors ${
                    isActive
                      ? 'bg-primary/10 text-primary font-semibold'
                      : 'text-foreground/80 hover:bg-muted'
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                <span>{t(key)}</span>
              </NavLink>
              {subItems && (
                <div className="ml-6 mt-1 space-y-1">
                  {subItems.map(({ key: subKey, path: subPath, icon: SubIcon }) => (
                    <NavLink
                      key={subPath}
                      to={subPath}
                      className={({ isActive }) =>
                        `flex items-center gap-2 px-3 py-1.5 rounded-md text-xs transition-colors ${
                          isActive
                            ? 'bg-primary/10 text-primary font-medium'
                            : 'text-foreground/60 hover:bg-muted'
                        }`
                      }
                    >
                      <SubIcon className="h-3.5 w-3.5" />
                      <span>{t(subKey)}</span>
                    </NavLink>
                  ))}
                </div>
              )}
            </div>
          ))}
        </nav>
        <div className="p-3 border-t border-sidebar-border space-y-2">
          {memberships.length > 1 && (
            <select
              className="w-full text-xs rounded-md border border-input bg-background px-2 py-1.5"
              value={currentOrgId ?? ''}
              onChange={(e) => switchOrg(e.target.value)}
            >
              {memberships.map((m) => (
                <option key={m.orgId} value={m.orgId}>{m.orgName}</option>
              ))}
            </select>
          )}
          <div className="flex items-center gap-2 text-xs">
            <Building2 className="h-3.5 w-3.5 text-muted-foreground" />
            <div className="flex-1 truncate">
              <div className="font-medium truncate">{currentOrg?.orgName ?? t('topbar.noOrg')}</div>
              <div className="text-muted-foreground">{role ?? '—'}</div>
            </div>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="text-[11px] text-muted-foreground truncate flex-1">{user?.email}</div>
            <button
              type="button"
              onClick={onLogout}
              disabled={logoutBusy}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-danger disabled:opacity-50 disabled:cursor-not-allowed"
              title={t('topbar.logout')}
              aria-label={t('topbar.logout')}
            >
              {logoutBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50">
          <div className="absolute inset-0 bg-black/40" onClick={() => setDrawerOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-sidebar border-r border-border flex flex-col">
            <div className="h-14 px-4 flex items-center justify-between border-b border-sidebar-border">
              <span className="font-semibold inline-flex items-center gap-2">
                <img src="/icons/icon-48.png" alt="" className="h-7 w-7 rounded-md object-contain" />
                WMS by IVS
              </span>
              <button onClick={() => setDrawerOpen(false)} className="text-muted-foreground"><X className="h-5 w-5" /></button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {navItems.map(({ key, path, icon: Icon, subItems }) => (
                <div key={path}>
                  <NavLink
                    to={path}
                    onClick={() => setDrawerOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-3 rounded-md text-sm ${
                        isActive ? 'bg-primary/10 text-primary font-semibold' : 'text-foreground/80'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4" />
                    <span>{t(key)}</span>
                  </NavLink>
                  {subItems && (
                    <div className="ml-6 mt-1 space-y-1">
                      {subItems.map(({ key: subKey, path: subPath, icon: SubIcon }) => (
                        <NavLink
                          key={subPath}
                          to={subPath}
                          onClick={() => setDrawerOpen(false)}
                          className={({ isActive }) =>
                            `flex items-center gap-2 px-3 py-2 rounded-md text-xs ${
                              isActive ? 'bg-primary/10 text-primary font-medium' : 'text-foreground/60'
                            }`
                          }
                        >
                          <SubIcon className="h-3.5 w-3.5" />
                          <span>{t(subKey)}</span>
                        </NavLink>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </nav>

            <div className="border-t border-sidebar-border p-3 space-y-3">
              <div className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium truncate">
                    {user?.displayName?.trim() || user?.email || t('topbar.guest')}
                  </div>
                  <div className="text-[11px] text-muted-foreground truncate">
                    {currentOrg?.orgName ?? t('topbar.noOrg')} · {role ?? '—'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onLogout}
                disabled={logoutBusy}
                className="w-full min-h-11 inline-flex items-center justify-center gap-2 rounded-md border border-border bg-background text-sm font-medium text-danger hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {logoutBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
                {t('topbar.logout')}
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main */}
      <main className="flex-1 min-w-0 flex flex-col lg:pl-[248px] min-h-screen">
        {/* Topbar */}
        <header className="topbar h-14 min-w-0 border-b border-border bg-card flex items-center px-3 md:px-4 gap-2 md:gap-3 sticky top-0 z-40">
          <button className="lg:hidden p-2 -ml-1 rounded-md hover:bg-muted" onClick={() => setDrawerOpen(true)} aria-label="Menu">
            <Menu className="h-5 w-5" />
          </button>
          {/* Search trigger — opens CommandPalette */}
          <div className="flex-1 min-w-0 flex items-center max-w-2xl">
            <button
              onClick={() => setSearchOpen(true)}
              className="hidden md:flex w-full items-center gap-2 bg-background border border-input rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:border-primary/50 hover:bg-muted/30 transition-colors cursor-pointer"
            >
              <Search className="h-4 w-4 shrink-0" />
              <span className="flex-1 text-left truncate">{t('nav.search')}</span>
              <kbd className="text-[10px] bg-muted px-1.5 py-0.5 rounded border border-border">Ctrl+K</kbd>
            </button>
            {/* Mobile: just the logo text */}
            <span className="md:hidden text-sm font-semibold text-foreground">WMS by IVS</span>
          </div>
          <div className="ml-auto flex items-center gap-1 md:gap-2">
            {/* Mobile search button */}
            <button className="md:hidden p-2 rounded-md hover:bg-muted" onClick={() => setSearchOpen(true)} aria-label="Search">
              <Search className="h-4 w-4" />
            </button>
            <button
              className="p-2 rounded-md hover:bg-muted text-xs font-semibold"
              aria-label={t('topbar.lang')}
              onClick={() => setLang(lang === 'vi' ? 'en' : 'vi')}
              title={t('topbar.lang')}
            >
              {lang === 'vi' ? 'EN' : 'VI'}
            </button>
            <button
              className="p-2 rounded-md hover:bg-muted"
              aria-label={t('topbar.theme')}
              onClick={() => setTheme(resolved === 'dark' ? 'light' : 'dark')}
            >
              {resolved === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              className="p-2 rounded-md hover:bg-muted"
              aria-label={lang === 'vi' ? 'Phím tắt' : 'Keyboard shortcuts'}
              onClick={() => setShortcutsOpen(true)}
              title={lang === 'vi' ? 'Phím tắt (?)' : 'Keyboard shortcuts (?)'}
            >
              <Keyboard className="h-4 w-4" />
            </button>
            <NotificationBell />
            <NotificationSettings />
            <div className="hidden md:flex items-center pl-2 border-l border-border relative" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => setUserMenuOpen((v) => !v)}
                className="flex items-center gap-2 px-2 py-1 rounded-md hover:bg-muted transition-colors"
                aria-haspopup="menu"
                aria-expanded={userMenuOpen}
                title={t('profile.openMenu')}
              >
                <div className="text-right leading-tight">
                  <div className="text-xs font-medium truncate max-w-[160px]">{user?.displayName?.trim() || user?.email || t('topbar.guest')}</div>
                  <div className="text-[10px] text-muted-foreground">{role ?? '—'}</div>
                </div>
                <ChevronDown className={`h-3.5 w-3.5 text-muted-foreground transition-transform ${userMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              {userMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-full mt-1 w-60 bg-card border border-border rounded-md shadow-lg z-50 py-1"
                >
                  <div className="px-3 py-2 border-b border-border">
                    <div className="text-sm font-medium truncate">{user?.displayName?.trim() || user?.email || t('topbar.guest')}</div>
                    {user?.email && <div className="text-[11px] text-muted-foreground truncate">{user.email}</div>}
                  </div>
                  <button
                    role="menuitem"
                    onClick={() => { setUserMenuOpen(false); setProfileOpen(true); }}
                    className="w-full text-left px-3 py-2 text-sm hover:bg-muted inline-flex items-center gap-2"
                  >
                    <UserCircle className="h-4 w-4 text-muted-foreground" />
                    {t('profile.editProfile')}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={onLogout}
                    disabled={logoutBusy}
                    className="w-full text-left px-3 py-2 text-sm hover:bg-muted inline-flex items-center gap-2 text-danger disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {logoutBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
                    {t('topbar.logout')}
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Offline banner */}
        {!online && (
          <div className="offline-banner bg-warning/10 text-warning border-b border-warning/30 px-4 py-2 text-xs font-medium flex items-center gap-2">
            <span>{t('offline.banner')}</span>
          </div>
        )}

        {/* Content */}
        <div className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden pb-20 lg:pb-0">
          <Outlet />
        </div>

        {/* Mobile bottom bar (4 actions per Styles.md) */}
        <nav className="bottombar lg:hidden fixed bottom-0 inset-x-0 bg-card border-t border-border z-40">
          <div className="grid grid-cols-4">
            <NavLink to="/kiem-ke" className={({ isActive }) => `flex flex-col items-center justify-center py-2.5 text-[11px] btn-touch transition-colors ${isActive ? 'text-primary font-semibold' : 'text-foreground/70'}`}>
              <ScanLine className="h-5 w-5 mb-0.5" /><span>{t('nav.stocktake')}</span>
            </NavLink>
            <NavLink to="/nhap-kho" className={({ isActive }) => `flex flex-col items-center justify-center py-2.5 text-[11px] btn-touch transition-colors ${isActive ? 'text-primary font-semibold' : 'text-foreground/70'}`}>
              <Download className="h-5 w-5 mb-0.5" /><span>{t('common.inbound')}</span>
            </NavLink>
            <NavLink to="/xuat-kho" className={({ isActive }) => `flex flex-col items-center justify-center py-2.5 text-[11px] btn-touch transition-colors ${isActive ? 'text-primary font-semibold' : 'text-foreground/70'}`}>
              <Upload className="h-5 w-5 mb-0.5" /><span>{t('common.outbound')}</span>
            </NavLink>
            <NavLink to="/hang-hoa" className={({ isActive }) => `flex flex-col items-center justify-center py-2.5 text-[11px] btn-touch transition-colors ${isActive ? 'text-primary font-semibold' : 'text-foreground/70'}`}>
              <Plus className="h-5 w-5 mb-0.5" /><span>{t('common.create')}</span>
            </NavLink>
          </div>
        </nav>
      </main>

      {/* Command Palette (Ctrl+K) */}
      <CommandPalette open={searchOpen} onClose={() => setSearchOpen(false)} />

      {/* Keyboard Shortcuts Help (?, Ctrl+/) */}
      <ShortcutsHelp open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      {/* Profile editor */}
      <ProfileModal open={profileOpen} onClose={() => setProfileOpen(false)} />
    </div>
  );
}
