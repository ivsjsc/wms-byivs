import type { Role } from './auth';

/**
 * Single source of truth for which pages an admin can toggle on/off per user.
 *
 * `key`     stable identifier persisted on the user profile.
 * `path`    URL path under the protected layout (no leading slash).
 * `labelKey` i18n key used by the admin UI and the sidebar.
 * `defaultByRole` is the fallback when a user has no explicit allowedPages
 *           configuration (backwards-compat for accounts created before this
 *           feature shipped). When `undefined` for a role, the default is
 *           "allowed only if you are owner/admin" — anything else must be
 *           explicitly granted.
 */
export interface PageEntry {
  key: string;
  path: string;
  labelKey: string;
  defaultByRole: Partial<Record<Role, boolean>>;
}

export const PAGE_REGISTRY: PageEntry[] = [
  { key: 'dashboard', path: 'dashboard', labelKey: 'nav.dashboard', defaultByRole: { owner: true, admin: true, ketoankho: true, thukho: true, nhanviensale: true, khach3pl: true } },
  { key: 'products', path: 'hang-hoa', labelKey: 'nav.products', defaultByRole: { owner: true, admin: true, ketoankho: true, thukho: true, nhanviensale: true, khach3pl: true } },
  { key: 'inventory', path: 'ton-kho', labelKey: 'nav.inventory', defaultByRole: { owner: true, admin: true, ketoankho: true, thukho: true, nhanviensale: true, khach3pl: true } },
  { key: 'inbound', path: 'nhap-kho', labelKey: 'nav.inbound', defaultByRole: { owner: true, admin: true, ketoankho: true, thukho: true } },
  { key: 'outbound', path: 'xuat-kho', labelKey: 'nav.outbound', defaultByRole: { owner: true, admin: true, ketoankho: true, thukho: true, nhanviensale: true } },
  { key: 'receipts', path: 'phieu-nhap-xuat', labelKey: 'nav.receipts', defaultByRole: { owner: true, admin: true, ketoankho: true, thukho: true } },
  { key: 'stocktake', path: 'kiem-ke', labelKey: 'nav.stocktake', defaultByRole: { owner: true, admin: true, ketoankho: true, thukho: true } },
  { key: 'orders', path: 'don-hang', labelKey: 'nav.orders', defaultByRole: { owner: true, admin: true, nhanviensale: true } },
  { key: 'stores', path: 'cua-hang', labelKey: 'nav.stores', defaultByRole: { owner: true, admin: true, thukho: true, ketoankho: true, nhanviensale: true, khach3pl: true } },
  { key: 'consignment', path: 'ky-gui', labelKey: 'nav.consignment', defaultByRole: { owner: true, admin: true, thukho: true, ketoankho: true, khach3pl: true } },
  { key: 'reconciliation', path: 'doi-soat-tuan', labelKey: 'nav.reconciliation', defaultByRole: { owner: true, admin: true, thukho: true, ketoankho: true, khach3pl: true } },
  { key: 'commercialOrders', path: 'don-hang-kenh', labelKey: 'nav.commercialOrders', defaultByRole: { owner: true, admin: true, thukho: true, ketoankho: true, nhanviensale: true } },
  { key: 'logistics', path: 'logistic', labelKey: 'nav.logistics', defaultByRole: { owner: true, admin: true, ketoankho: true, thukho: true } },
  { key: 'reports', path: 'bao-cao', labelKey: 'nav.reports', defaultByRole: { owner: true, admin: true, ketoankho: true } },
  { key: 'debts', path: 'cong-no', labelKey: 'nav.debts', defaultByRole: { owner: true, admin: true, ketoankho: true } },
  { key: 'partners.suppliers', path: 'admin/suppliers', labelKey: 'nav.suppliers', defaultByRole: { owner: true, admin: true, ketoankho: true, thukho: true, nhanviensale: true } },
  { key: 'partners.customers', path: 'admin/customers', labelKey: 'nav.customers', defaultByRole: { owner: true, admin: true, ketoankho: true, nhanviensale: true } },
  { key: 'partners.carriers', path: 'admin/carriers', labelKey: 'nav.carriers', defaultByRole: { owner: true, admin: true, thukho: true } },
  { key: 'notifications', path: 'thong-bao', labelKey: 'nav.notifications', defaultByRole: { owner: true, admin: true, ketoankho: true, thukho: true, nhanviensale: true, khach3pl: true } },
  { key: 'admin', path: 'quan-tri', labelKey: 'nav.admin', defaultByRole: { owner: true, admin: true } },
  { key: 'help', path: 'help', labelKey: 'nav.help', defaultByRole: { owner: true, admin: true, ketoankho: true, thukho: true, nhanviensale: true, khach3pl: true } },
];

const PAGE_BY_PATH = new Map<string, PageEntry>(
  PAGE_REGISTRY.map((p) => [p.path, p])
);
const PAGE_BY_KEY = new Map<string, PageEntry>(
  PAGE_REGISTRY.map((p) => [p.key, p])
);

/** Lookup a registry entry by URL path (without leading slash). */
export function findPageByPath(path: string): PageEntry | undefined {
  // Strip leading slash if present and trailing slash too.
  const normalized = path.replace(/^\/+|\/+$/g, '');
  if (PAGE_BY_PATH.has(normalized)) return PAGE_BY_PATH.get(normalized);
  // Allow nested routes (e.g. admin/suppliers/abc) to match the parent.
  for (const entry of PAGE_REGISTRY) {
    if (normalized === entry.path || normalized.startsWith(entry.path + '/')) {
      return entry;
    }
  }
  return undefined;
}

export function findPageByKey(key: string): PageEntry | undefined {
  return PAGE_BY_KEY.get(key);
}

/** Default allowed page keys for a given role — used when no explicit list set. */
export function getDefaultAllowedPages(role: Role | null | undefined): string[] {
  if (!role) return [];
  return PAGE_REGISTRY.filter((p) => p.defaultByRole[role]).map((p) => p.key);
}

/**
 * Decide whether a user can see/visit a given page.
 *
 * - Owner and admin always pass (per requirement: only Thủ kho / Kế toán style
 *   accounts get restricted; managers keep full access).
 * - If the user has an explicit `allowedPages` list, treat it as a whitelist.
 * - If they don't, fall back to the role default in the registry.
 */
export function isPageAllowed(
  pageKey: string,
  allowedPages: string[] | null | undefined,
  role: Role | null | undefined
): boolean {
  if (role === 'owner' || role === 'admin') return true;
  if (Array.isArray(allowedPages)) return allowedPages.includes(pageKey);
  if (!role) return false;
  const entry = findPageByKey(pageKey);
  if (!entry) return false;
  return entry.defaultByRole[role] === true;
}

/** Same check but for a URL path — used by Protected.tsx. */
export function isPathAllowed(
  path: string,
  allowedPages: string[] | null | undefined,
  role: Role | null | undefined
): boolean {
  if (role === 'owner' || role === 'admin') return true;
  const entry = findPageByPath(path);
  // If a path isn't registered we don't restrict it (defensive — any new route
  // not yet listed in the registry should remain accessible until the admin
  // explicitly toggles it).
  if (!entry) return true;
  return isPageAllowed(entry.key, allowedPages, role);
}
