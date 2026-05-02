import { useCallback, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, getDocs, limit, orderBy, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useLang } from '../contexts/LangContext';
import {
  Search,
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
  CornerDownLeft,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import type { TranslationKey } from '../lib/i18n';

/* ─── Static nav items ──────────────────────────────── */
const navItems: { key: TranslationKey; path: string; icon: any; keywords: string }[] = [
  { key: 'nav.dashboard', path: '/dashboard', icon: LayoutDashboard, keywords: 'tổng quan dashboard home trang chủ' },
  { key: 'nav.products', path: '/hang-hoa', icon: Package, keywords: 'hàng hoá products sản phẩm sku mặt hàng' },
  { key: 'nav.inventory', path: '/ton-kho', icon: Boxes, keywords: 'tồn kho inventory stock kho' },
  { key: 'nav.inbound', path: '/nhap-kho', icon: Download, keywords: 'nhập kho inbound phiếu nhập mua hàng' },
  { key: 'nav.outbound', path: '/xuat-kho', icon: Upload, keywords: 'xuất kho outbound phiếu xuất bán hàng' },
  { key: 'nav.transfer', path: '/dieu-chuyen', icon: ArrowLeftRight, keywords: 'điều chuyển transfer nội bộ' },
  { key: 'nav.stocktake', path: '/kiem-ke', icon: ClipboardList, keywords: 'kiểm kê stocktake quét barcode' },
  { key: 'nav.orders', path: '/don-hang', icon: ShoppingCart, keywords: 'đơn hàng orders đặt hàng khách hàng' },
  { key: 'nav.logistics', path: '/logistic', icon: Truck, keywords: 'logistic logistics vận chuyển container 3pl bill hải quan' },
  { key: 'nav.reports', path: '/bao-cao', icon: BarChart3, keywords: 'báo cáo reports thống kê biểu đồ' },
  { key: 'nav.admin', path: '/quan-tri', icon: Settings, keywords: 'quản trị admin cài đặt người dùng kho backup' },
];

interface SearchResult {
  id: string;
  type: 'nav' | 'product' | 'order' | 'transaction' | 'container';
  label: string;
  sublabel?: string;
  icon: any;
  path: string;
}

export default function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const nav = useNavigate();
  const { currentOrgId } = useAuth();
  const { t } = useLang();
  const inputRef = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [active, setActive] = useState(0);
  const [loading, setLoading] = useState(false);

  // Focus input when opened
  useEffect(() => {
    if (open) {
      setQ('');
      setResults([]);
      setActive(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  // Search logic
  useEffect(() => {
    if (!open) return;
    const term = q.trim().toLowerCase();

    // Always show nav results
    const navResults: SearchResult[] = navItems
      .filter((n) => {
        if (!term) return true; // show all nav when empty
        const label = t(n.key).toLowerCase();
        return label.includes(term) || n.keywords.includes(term) || n.path.includes(term);
      })
      .map((n) => ({
        id: `nav-${n.path}`,
        type: 'nav' as const,
        label: t(n.key),
        sublabel: n.path,
        icon: n.icon,
        path: n.path,
      }));

    if (!term || term.length < 2) {
      setResults(navResults);
      setActive(0);
      return;
    }

    // Search Firestore collections
    if (!currentOrgId) {
      setResults(navResults);
      setActive(0);
      return;
    }

    let cancelled = false;
    setLoading(true);

    (async () => {
      const firestoreResults: SearchResult[] = [];

      try {
        // Search products
        const prodSnap = await getDocs(
          query(collection(db, 'organizations', currentOrgId, 'products'), limit(200)),
        );
        prodSnap.forEach((d) => {
          const data = d.data();
          const name = (data.name ?? '').toLowerCase();
          const sku = (d.id ?? '').toLowerCase();
          const barcode = (data.barcode ?? '').toLowerCase();
          const category = (data.category ?? '').toLowerCase();
          if (name.includes(term) || sku.includes(term) || barcode.includes(term) || category.includes(term)) {
            firestoreResults.push({
              id: `product-${d.id}`,
              type: 'product',
              label: `${d.id} — ${data.name ?? ''}`,
              sublabel: `${data.category ?? ''} ${data.unit ?? ''}`.trim() || 'Hàng hoá',
              icon: Package,
              path: `/hang-hoa?sku=${encodeURIComponent(d.id)}`,
            });
          }
        });

        // Search orders
        const orderSnap = await getDocs(
          query(collection(db, 'organizations', currentOrgId, 'orders'), orderBy('createdAt', 'desc'), limit(100)),
        );
        orderSnap.forEach((d) => {
          const data = d.data();
          const orderId = d.id.toLowerCase();
          const customer = (data.customer ?? '').toLowerCase();
          const shortId = d.id.slice(-8).toUpperCase();
          if (orderId.includes(term) || customer.includes(term) || shortId.toLowerCase().includes(term)) {
            firestoreResults.push({
              id: `order-${d.id}`,
              type: 'order',
              label: `#${shortId} — ${data.customer ?? 'Đơn hàng'}`,
              sublabel: data.status ?? '',
              icon: ShoppingCart,
              path: `/don-hang?id=${d.id}`,
            });
          }
        });

        // Search transactions (inbound/outbound)
        const txnSnap = await getDocs(
          query(collection(db, 'organizations', currentOrgId, 'transactions'), orderBy('createdAt', 'desc'), limit(100)),
        );
        txnSnap.forEach((d) => {
          const data = d.data();
          const shortId = d.id.slice(-8).toUpperCase();
          const supplier = (data.supplier ?? '').toLowerCase();
          const customer = (data.customer ?? '').toLowerCase();
          const warehouse = (data.warehouse ?? '').toLowerCase();
          if (
            shortId.toLowerCase().includes(term) ||
            supplier.includes(term) ||
            customer.includes(term) ||
            warehouse.includes(term)
          ) {
            const isIn = data.type === 'IN';
            firestoreResults.push({
              id: `txn-${d.id}`,
              type: 'transaction',
              label: `${isIn ? 'Phiếu nhập' : 'Phiếu xuất'} #${shortId}`,
              sublabel: `${isIn ? data.supplier : data.customer} — ${data.warehouse ?? ''}`.trim(),
              icon: isIn ? Download : Upload,
              path: isIn ? `/nhap-kho?id=${d.id}` : `/xuat-kho?id=${d.id}`,
            });
          }
        });

        // Search containers
        const contSnap = await getDocs(
          query(collection(db, 'organizations', currentOrgId, 'containers'), orderBy('createdAt', 'desc'), limit(100)),
        );
        contSnap.forEach((d) => {
          const data = d.data();
          const containerNo = (data.containerNo ?? '').toLowerCase();
          const billNo = (data.billNo ?? '').toLowerCase();
          const shipLine = (data.shipLine ?? '').toLowerCase();
          if (containerNo.includes(term) || billNo.includes(term) || shipLine.includes(term)) {
            firestoreResults.push({
              id: `container-${d.id}`,
              type: 'container',
              label: data.containerNo ?? d.id,
              sublabel: `${data.shipLine ?? ''} ${data.pol ?? ''} → ${data.pod ?? ''}`.trim(),
              icon: Truck,
              path: `/logistic?id=${d.id}`,
            });
          }
        });
      } catch (e) {
        console.warn('[search] Firestore query failed:', e);
      }

      if (!cancelled) {
        setResults([...navResults, ...firestoreResults.slice(0, 20)]);
        setActive(0);
        setLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [q, open, currentOrgId, t]);

  // Keyboard navigation
  const go = useCallback(
    (result: SearchResult) => {
      onClose();
      nav(result.path);
    },
    [nav, onClose],
  );

  const onKeyDown = useCallback(
    (e: ReactKeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActive((a) => Math.min(a + 1, results.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActive((a) => Math.max(a - 1, 0));
      } else if (e.key === 'Enter' && results[active]) {
        e.preventDefault();
        go(results[active]);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    },
    [results, active, go, onClose],
  );

  if (!open) return null;

  // Group results by type
  const navGroup = results.filter((r) => r.type === 'nav');
  const dataGroup = results.filter((r) => r.type !== 'nav');
  let globalIdx = -1;

  const typeLabels: Record<string, string> = {
    product: 'Hàng hoá',
    order: 'Đơn hàng',
    transaction: 'Phiếu nhập/xuất',
    container: 'Container',
  };

  return (
    <div className="fixed inset-0 z-[60]" onKeyDown={onKeyDown}>
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />

      {/* Palette */}
      <div className="relative mx-auto mt-[15vh] w-[calc(100%-32px)] max-w-lg bg-card border border-border rounded-xl shadow-2xl overflow-hidden">
        {/* Search input */}
        <div className="flex items-center gap-3 px-4 h-12 border-b border-border">
          <Search className="h-4 w-4 text-muted-foreground shrink-0" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Tìm trang, hàng hoá, đơn hàng, phiếu, container…"
            className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            autoComplete="off"
            spellCheck={false}
          />
          {loading && (
            <div className="h-4 w-4 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
          )}
          <kbd className="text-[10px] bg-muted px-1.5 py-0.5 rounded border border-border text-muted-foreground shrink-0">ESC</kbd>
        </div>

        {/* Results */}
        <div className="max-h-[50vh] overflow-y-auto py-1">
          {results.length === 0 && q.length >= 2 && !loading && (
            <div className="px-4 py-8 text-center text-sm text-muted-foreground">
              Không tìm thấy kết quả cho "{q}"
            </div>
          )}

          {/* Nav group */}
          {navGroup.length > 0 && (
            <>
              <div className="px-3 pt-2 pb-1 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                Trang
              </div>
              {navGroup.map((r) => {
                globalIdx++;
                const idx = globalIdx;
                return (
                  <ResultRow
                    key={r.id}
                    result={r}
                    isActive={idx === active}
                    onHover={() => setActive(idx)}
                    onClick={() => go(r)}
                  />
                );
              })}
            </>
          )}

          {/* Data group */}
          {dataGroup.length > 0 && (
            <>
              <div className="px-3 pt-3 pb-1 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                Dữ liệu
              </div>
              {dataGroup.map((r) => {
                globalIdx++;
                const idx = globalIdx;
                return (
                  <ResultRow
                    key={r.id}
                    result={r}
                    isActive={idx === active}
                    onHover={() => setActive(idx)}
                    onClick={() => go(r)}
                  />
                );
              })}
            </>
          )}
        </div>

        {/* Footer hints */}
        <div className="flex items-center gap-4 px-4 py-2 border-t border-border text-[10px] text-muted-foreground">
          <span className="inline-flex items-center gap-1"><ArrowUp className="h-3 w-3" /><ArrowDown className="h-3 w-3" /> di chuyển</span>
          <span className="inline-flex items-center gap-1"><CornerDownLeft className="h-3 w-3" /> mở</span>
          <span className="inline-flex items-center gap-1"><kbd className="bg-muted px-1 py-0.5 rounded border border-border">ESC</kbd> đóng</span>
        </div>
      </div>
    </div>
  );
}

function ResultRow({ result, isActive, onHover, onClick }: { key?: string; result: SearchResult; isActive: boolean; onHover: () => void; onClick: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  const Icon = result.icon;

  useEffect(() => {
    if (isActive) ref.current?.scrollIntoView({ block: 'nearest' });
  }, [isActive]);

  return (
    <button
      ref={ref}
      className={`w-full flex items-center gap-3 px-3 py-2 text-left text-sm transition-colors ${
        isActive ? 'bg-primary/10 text-primary' : 'text-foreground hover:bg-muted/50'
      }`}
      onMouseMove={onHover}
      onClick={onClick}
    >
      <Icon className="h-4 w-4 shrink-0 opacity-60" />
      <div className="flex-1 min-w-0">
        <div className="truncate font-medium text-[13px]">{result.label}</div>
        {result.sublabel && <div className="truncate text-[11px] text-muted-foreground">{result.sublabel}</div>}
      </div>
      {isActive && <CornerDownLeft className="h-3.5 w-3.5 text-muted-foreground shrink-0" />}
    </button>
  );
}
