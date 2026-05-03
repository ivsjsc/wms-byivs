/**
 * WMS Status Dictionary — bilingual (VN/EN) with consistent semantics.
 *
 * Status keys for products and inventory items.
 * Computed dynamically from qty + minStock + expiry.
 */

export type ProductStatusKey =
  | 'ACTIVE'
  | 'DISCONTINUED'
  | 'QUARANTINE'
  | 'LOW_STOCK'
  | 'OUT_OF_STOCK';

export type ExpiryStatusKey =
  | 'EXPIRY_OK'
  | 'EXPIRY_NEAR_90'
  | 'EXPIRY_NEAR_60'
  | 'EXPIRY_NEAR_30'
  | 'EXPIRED';

export type StocktakeResultKey = 'MATCH' | 'OVER' | 'SHORT';

/* ─── Status labels ─── */
export const STATUS_LABELS: Record<ProductStatusKey, { vi: string; en: string }> = {
  ACTIVE: { vi: 'Đang bán', en: 'Active' },
  DISCONTINUED: { vi: 'Ngừng bán', en: 'Discontinued' },
  QUARANTINE: { vi: 'Cách ly', en: 'Quarantine' },
  LOW_STOCK: { vi: 'Sắp hết', en: 'Low Stock' },
  OUT_OF_STOCK: { vi: 'Hết hàng', en: 'Out of Stock' },
};

export const EXPIRY_LABELS: Record<ExpiryStatusKey, { vi: string; en: string }> = {
  EXPIRY_OK: { vi: 'Còn hạn', en: 'Valid' },
  EXPIRY_NEAR_90: { vi: 'Còn ≤ 90 ngày', en: '≤ 90 days' },
  EXPIRY_NEAR_60: { vi: 'Còn ≤ 60 ngày', en: '≤ 60 days' },
  EXPIRY_NEAR_30: { vi: 'Cận hạn (≤ 30 ngày)', en: 'Near expiry (≤ 30 days)' },
  EXPIRED: { vi: 'Đã hết hạn', en: 'Expired' },
};

export const STOCKTAKE_RESULT_LABELS: Record<StocktakeResultKey, { vi: string; en: string }> = {
  MATCH: { vi: 'Khớp', en: 'Match' },
  OVER: { vi: 'Thừa', en: 'Over' },
  SHORT: { vi: 'Thiếu', en: 'Short' },
};

/* ─── Status tones (Tailwind classes) ─── */
export const STATUS_TONES: Record<ProductStatusKey, string> = {
  ACTIVE: 'tag-success',
  DISCONTINUED: 'tag-muted',
  QUARANTINE: 'tag-warning',
  LOW_STOCK: 'tag-warning',
  OUT_OF_STOCK: 'tag-danger',
};

export const EXPIRY_TONES: Record<ExpiryStatusKey, string> = {
  EXPIRY_OK: 'tag-success',
  EXPIRY_NEAR_90: 'tag-success',
  EXPIRY_NEAR_60: 'tag-warning',
  EXPIRY_NEAR_30: 'tag-danger',
  EXPIRED: 'tag-danger',
};

/* ─── Helpers ─── */

/**
 * Compute product status from raw fields.
 * Priority: explicit override > qty rules.
 */
export function computeProductStatus(p: {
  status?: string;
  qty?: number;
  minStock?: number;
}): ProductStatusKey {
  // Explicit overrides (DISCONTINUED / QUARANTINE / inactive)
  if (p.status === 'DISCONTINUED' || p.status === 'inactive') return 'DISCONTINUED';
  if (p.status === 'QUARANTINE') return 'QUARANTINE';

  const qty = p.qty ?? 0;
  const min = p.minStock ?? 10;

  if (qty <= 0) return 'OUT_OF_STOCK';
  if (qty <= min) return 'LOW_STOCK';
  return 'ACTIVE';
}

/**
 * Compute expiry status from an ISO date string.
 * Returns null if no expiry set.
 */
export function computeExpiryStatus(expiryISO?: string | null): ExpiryStatusKey | null {
  if (!expiryISO) return null;
  const d = new Date(expiryISO);
  if (isNaN(d.getTime())) return null;
  const diffDays = (d.getTime() - Date.now()) / (1000 * 60 * 60 * 24);
  if (diffDays < 0) return 'EXPIRED';
  if (diffDays <= 30) return 'EXPIRY_NEAR_30';
  if (diffDays <= 60) return 'EXPIRY_NEAR_60';
  if (diffDays <= 90) return 'EXPIRY_NEAR_90';
  return 'EXPIRY_OK';
}

/**
 * Compute stocktake result from system qty vs counted qty.
 */
export function computeStocktakeResult(systemQty: number, countedQty: number): StocktakeResultKey {
  if (countedQty === systemQty) return 'MATCH';
  if (countedQty > systemQty) return 'OVER';
  return 'SHORT';
}

/* ─── Bilingual lookup ─── */
export function statusLabel(key: ProductStatusKey, lang: 'vi' | 'en'): string {
  return STATUS_LABELS[key]?.[lang] ?? key;
}

export function expiryLabel(key: ExpiryStatusKey, lang: 'vi' | 'en'): string {
  return EXPIRY_LABELS[key]?.[lang] ?? key;
}

export function stocktakeResultLabel(key: StocktakeResultKey, lang: 'vi' | 'en'): string {
  return STOCKTAKE_RESULT_LABELS[key]?.[lang] ?? key;
}

/* ─── Categories that require expiry date ─── */
export const EXPIRY_REQUIRED_CATEGORIES = [
  // Food
  'Thực phẩm', 'Food',
  'Đồ uống', 'Beverage',
  // Pharma
  'Dược phẩm', 'Pharmaceutical', 'Pharma',
  'Thuốc', 'Medicine',
  // Chemicals
  'Hoá chất', 'Hóa chất', 'Chemical', 'Chemicals',
  // Cosmetics
  'Mỹ phẩm', 'Cosmetics',
];

export function categoryRequiresExpiry(category?: string): boolean {
  if (!category) return false;
  return EXPIRY_REQUIRED_CATEGORIES.some((c) => c.toLowerCase() === category.toLowerCase());
}
