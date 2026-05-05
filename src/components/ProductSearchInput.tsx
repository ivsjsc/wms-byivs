/**
 * ProductSearchInput — Autocomplete thông minh cho trường "Tên hàng".
 *
 * Tính năng:
 *  - Gõ → debounce 250ms → Fuse.js fuzzy search (client) → dropdown gợi ý
 *  - Hiển thị SKU · đơn vị · tồn kho bên cạnh tên
 *  - Cho phép nhập tự do nếu không tìm thấy sản phẩm
 *  - Keyboard navigation: ↑↓ để di chuyển, Enter để chọn, Escape để đóng
 *  - Khi chọn sản phẩm: tự động điền SKU và giá nếu các ô đó đang rỗng
 */
import React, {
  useState,
  useRef,
  useEffect,
  useCallback,
  type KeyboardEvent,
} from 'react';
import { useProductSearch, type ProductSuggestion, normalizeVietnamese } from '../lib/useProductSearch';
import { formatVND } from '../lib/format';

interface ProductSearchInputProps {
  orgId: string | null;
  value: string;
  onChange: (name: string) => void;
  onSelect?: (product: ProductSuggestion) => void;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
}

export function ProductSearchInput({
  orgId,
  value,
  onChange,
  onSelect,
  disabled,
  placeholder = 'Tên hàng hoá...',
  className = '',
}: ProductSearchInputProps) {
  const { suggestions, isSearching, search, clearSuggestions } =
    useProductSearch(orgId);

  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Đóng dropdown khi click ra ngoài
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
        setActiveIdx(-1);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Mở dropdown khi có suggestions
  useEffect(() => {
    if (suggestions.length > 0) {
      setOpen(true);
      setActiveIdx(-1);
    } else {
      setOpen(false);
    }
  }, [suggestions]);

  const handleInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const v = e.target.value;
      onChange(v);
      if (v.trim().length >= 1) {
        search(v);
      } else {
        clearSuggestions();
        setOpen(false);
      }
    },
    [onChange, search, clearSuggestions],
  );

  const handleSelect = useCallback(
    (product: ProductSuggestion) => {
      onChange(product.name);
      onSelect?.(product);
      clearSuggestions();
      setOpen(false);
      setActiveIdx(-1);
      // Trả focus về input để user tiếp tục gõ trường tiếp theo
      setTimeout(() => inputRef.current?.blur(), 0);
    },
    [onChange, onSelect, clearSuggestions],
  );

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLInputElement>) => {
      if (!open) return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIdx((i) => Math.min(i + 1, suggestions.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIdx((i) => Math.max(i - 1, 0));
      } else if (e.key === 'Enter' && activeIdx >= 0) {
        e.preventDefault();
        handleSelect(suggestions[activeIdx]);
      } else if (e.key === 'Escape') {
        setOpen(false);
        setActiveIdx(-1);
      }
    },
    [open, suggestions, activeIdx, handleSelect],
  );

  // Scroll active item vào view
  useEffect(() => {
    if (activeIdx >= 0 && listRef.current) {
      const item = listRef.current.children[activeIdx] as HTMLElement;
      item?.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIdx]);

  // Highlight từ khớp
  const highlight = (text: string, query: string) => {
    const normQuery = normalizeVietnamese(query);
    const normText = normalizeVietnamese(text);
    const idx = normText.indexOf(normQuery);
    if (!normQuery || idx === -1) return text;
    return (
      <>
        {text.slice(0, idx)}
        <mark className="psi-mark">{text.slice(idx, idx + normQuery.length)}</mark>
        {text.slice(idx + normQuery.length)}
      </>
    );
  };

  return (
    <div ref={containerRef} className="psi-root">
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={handleInput}
        onKeyDown={handleKeyDown}
        onFocus={() => value.trim() && suggestions.length > 0 && setOpen(true)}
        disabled={disabled}
        placeholder={placeholder}
        autoComplete="off"
        className={`cell ${className}`}
        aria-autocomplete="list"
        aria-controls="psi-list"
        aria-expanded={open}
        aria-activedescendant={activeIdx >= 0 ? `psi-item-${activeIdx}` : undefined}
      />

      {isSearching && (
        <span className="psi-spinner" aria-label="Đang tìm kiếm..." />
      )}

      {open && suggestions.length > 0 && (
        <ul
          ref={listRef}
          id="psi-list"
          role="listbox"
          className="psi-list"
        >
          {suggestions.map((p, i) => (
            <li
              key={p.id}
              id={`psi-item-${i}`}
              role="option"
              aria-selected={i === activeIdx}
              className={`psi-item ${i === activeIdx ? 'psi-item--active' : ''}`}
              onMouseDown={(e) => {
                e.preventDefault(); // giữ focus vào input
                handleSelect(p);
              }}
              onMouseEnter={() => setActiveIdx(i)}
            >
              <span className="psi-name">
                {highlight(p.name, value)}
              </span>
              <span className="psi-meta">
                {p.sku && <span className="psi-tag psi-tag--sku">{p.sku}</span>}
                {p.unit && <span className="psi-tag">{p.unit}</span>}
                {typeof p.stock === 'number' && (
                  <span className={`psi-tag ${p.stock <= 0 ? 'psi-tag--low' : 'psi-tag--stock'}`}>
                    Tồn: {p.stock}
                  </span>
                )}
                {p.cost != null && p.cost > 0 && (
                  <span className="psi-tag psi-tag--price">{formatVND(p.cost)}</span>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}

      <style>{PSI_STYLES}</style>
    </div>
  );
}

// ─── Scoped CSS ─────────────────────────────────────────────────────────────

const PSI_STYLES = `
.psi-root {
  position: relative;
  width: 100%;
}

.psi-spinner {
  position: absolute;
  right: 8px;
  top: 50%;
  transform: translateY(-50%);
  width: 14px;
  height: 14px;
  border: 2px solid color-mix(in srgb, var(--primary) 30%, transparent);
  border-top-color: var(--primary);
  border-radius: 50%;
  animation: psi-spin 0.6s linear infinite;
  pointer-events: none;
}
@keyframes psi-spin { to { transform: translateY(-50%) rotate(360deg); } }

.psi-list {
  position: absolute;
  z-index: 9999;
  left: 0;
  right: 0;
  top: calc(100% + 4px);
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: 8px;
  box-shadow: 0 8px 24px -4px rgba(0,0,0,0.18), 0 2px 8px -2px rgba(0,0,0,0.10);
  max-height: 280px;
  overflow-y: auto;
  padding: 4px;
  margin: 0;
  list-style: none;
  scroll-behavior: smooth;
}

.psi-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 7px 10px;
  border-radius: 6px;
  cursor: pointer;
  transition: background 0.12s;
}
.psi-item:hover,
.psi-item--active {
  background: color-mix(in srgb, var(--primary) 10%, transparent);
}

.psi-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--foreground);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.psi-mark {
  background: color-mix(in srgb, var(--primary) 25%, transparent);
  color: var(--primary);
  border-radius: 2px;
  font-weight: 600;
  font-style: normal;
}

.psi-meta {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
}

.psi-tag {
  display: inline-flex;
  align-items: center;
  padding: 0 6px;
  height: 18px;
  border-radius: 4px;
  font-size: 10px;
  font-weight: 500;
  background: var(--muted);
  color: var(--muted-foreground);
  white-space: nowrap;
}
.psi-tag--sku {
  background: color-mix(in srgb, var(--primary) 12%, transparent);
  color: var(--primary);
  font-family: monospace;
  font-size: 10px;
}
.psi-tag--stock {
  background: color-mix(in srgb, #22c55e 12%, transparent);
  color: #16a34a;
}
.psi-tag--low {
  background: color-mix(in srgb, #ef4444 12%, transparent);
  color: #dc2626;
}
.psi-tag--price {
  background: color-mix(in srgb, #f59e0b 10%, transparent);
  color: #b45309;
  font-family: 'Geist Variable', monospace;
}
`;
