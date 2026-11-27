import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

export interface VTColumn<T> {
  key: string;
  header: ReactNode;
  width?: number;
  align?: 'left' | 'right' | 'center';
  render: (row: T, index: number) => ReactNode;
  className?: string;
}

interface Props<T> {
  rows: T[];
  columns: VTColumn<T>[];
  rowHeight?: number;
  emptyText?: string;
  getRowKey?: (row: T, index: number) => string | number;
  onRowClick?: (row: T) => void;
  className?: string;
  height?: number | string;
}

export function VirtualTable<T>({
  rows,
  columns,
  rowHeight = 44,
  emptyText = 'Chưa có dữ liệu.',
  getRowKey,
  onRowClick,
  className,
  height = '60vh',
}: Props<T>) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewport, setViewport] = useState(600);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    setViewport(el.clientHeight);
    const ro = new ResizeObserver(() => setViewport(el.clientHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const total = rows.length;
  const buffer = 6;
  const start = Math.max(0, Math.floor(scrollTop / rowHeight) - buffer);
  const visibleCount = Math.ceil(viewport / rowHeight) + buffer * 2;
  const end = Math.min(total, start + visibleCount);

  const visible = useMemo(() => rows.slice(start, end), [rows, start, end]);

  return (
    <div className={`w-full min-w-0 bg-card border border-border rounded-lg overflow-hidden ${className ?? ''}`}>
      {/* Scrollable wrapper for mobile */}
      <div className="w-full overflow-x-auto">
      {/* Header */}
      <div className="flex bg-muted/50 border-b border-border text-xs font-semibold text-foreground/80 sticky top-0 min-w-[600px]">
        {columns.map((c) => (
          <div
            key={c.key}
            style={{ width: c.width, flex: c.width ? '0 0 auto' : 1, textAlign: c.align ?? 'left' }}
            className="px-3 py-2.5"
          >
            {c.header}
          </div>
        ))}
      </div>
      {/* Body */}
      <div
        ref={containerRef}
        onScroll={(e) => setScrollTop((e.target as HTMLDivElement).scrollTop)}
        style={{ height }}
        className="overflow-auto min-w-[600px]"
      >
        {total === 0 ? (
          <div className="h-full flex items-center justify-center text-sm text-muted-foreground p-6">
            {emptyText}
          </div>
        ) : (
          <div style={{ height: total * rowHeight, position: 'relative' }}>
            <div style={{ position: 'absolute', top: start * rowHeight, left: 0, right: 0 }}>
              {visible.map((row, i) => {
                const idx = start + i;
                const key = getRowKey ? getRowKey(row, idx) : idx;
                return (
                  <div
                    key={key}
                    onClick={() => onRowClick?.(row)}
                    style={{ height: rowHeight }}
                    className={`flex border-b border-border text-sm hover:bg-accent/40 ${onRowClick ? 'cursor-pointer' : ''} ${idx % 2 === 1 ? 'bg-muted/20' : ''}`}
                  >
                    {columns.map((c) => (
                      <div
                        key={c.key}
                        style={{ width: c.width, flex: c.width ? '0 0 auto' : 1, textAlign: c.align ?? 'left' }}
                        className={`px-3 py-2 truncate flex items-center ${c.align === 'right' ? 'justify-end' : c.align === 'center' ? 'justify-center' : ''} ${c.className ?? ''}`}
                      >
                        {c.render(row, idx)}
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
      </div>{/* end scrollable wrapper */}
    </div>
  );
}
