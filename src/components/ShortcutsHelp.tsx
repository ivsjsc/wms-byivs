import { useEffect, useRef } from 'react';
import { X, Keyboard } from 'lucide-react';
import { useLang } from '../contexts/LangContext';
import { SHORTCUTS, type ShortcutDef } from '../lib/useKeyboardShortcuts';

export default function ShortcutsHelp({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { lang } = useLang();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const categories: { key: ShortcutDef['category']; label_vi: string; label_en: string }[] = [
    { key: 'general', label_vi: 'Chung', label_en: 'General' },
    { key: 'navigation', label_vi: 'Điều hướng', label_en: 'Navigation' },
    { key: 'actions', label_vi: 'Thao tác', label_en: 'Actions' },
  ];

  return (
    <div className="fixed inset-0 z-[70]">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div ref={ref} className="relative mx-auto mt-[10vh] w-[calc(100%-32px)] max-w-2xl bg-card border border-border rounded-xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-border">
          <div className="flex items-center gap-2">
            <Keyboard className="h-5 w-5 text-primary" />
            <h2 className="font-semibold text-base">
              {lang === 'vi' ? 'Phím tắt' : 'Keyboard Shortcuts'}
            </h2>
          </div>
          <button onClick={onClose} className="p-1 rounded-md hover:bg-muted text-muted-foreground">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="max-h-[60vh] overflow-y-auto p-5 space-y-5">
          {categories.map((cat) => {
            const items = SHORTCUTS.filter((s) => s.category === cat.key);
            if (items.length === 0) return null;
            return (
              <div key={cat.key}>
                <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                  {lang === 'vi' ? cat.label_vi : cat.label_en}
                </h3>
                <div className="space-y-1">
                  {items.map((s, i) => (
                    <div key={i} className="flex items-center justify-between py-1.5 px-2 rounded-md hover:bg-muted/30">
                      <span className="text-sm">{lang === 'vi' ? s.label_vi : s.label_en}</span>
                      <div className="flex items-center gap-1 shrink-0 ml-4">
                        {s.keys.map((k, j) => (
                          <span key={j}>
                            {j > 0 && <span className="text-muted-foreground text-[10px] mx-0.5">+</span>}
                            <kbd className="inline-block min-w-[24px] text-center text-[11px] font-mono bg-muted px-1.5 py-0.5 rounded border border-border text-foreground/80">
                              {k}
                            </kbd>
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-border text-[11px] text-muted-foreground flex items-center gap-4">
          <span>{lang === 'vi' ? 'Nhấn' : 'Press'} <kbd className="bg-muted px-1 py-0.5 rounded border border-border">?</kbd> {lang === 'vi' ? 'để mở bảng này' : 'to open this panel'}</span>
          <span className="flex-1" />
          <span>{lang === 'vi' ? 'Phím tắt chỉ hoạt động khi không nhập liệu' : 'Shortcuts work when not typing in inputs'}</span>
        </div>
      </div>
    </div>
  );
}
