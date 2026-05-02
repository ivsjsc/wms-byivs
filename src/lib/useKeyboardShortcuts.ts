import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

/**
 * All global keyboard shortcuts for the WMS app.
 * Returns setters for the modals that shortcuts can open.
 */
export interface ShortcutHandlers {
  openSearch: () => void;
  openShortcuts: () => void;
  openGuide: () => void;
  toggleTheme: () => void;
  toggleLang: () => void;
}

export function useKeyboardShortcuts(handlers: ShortcutHandlers) {
  const nav = useNavigate();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const isInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target as HTMLElement)?.isContentEditable;
      const ctrl = e.ctrlKey || e.metaKey;

      // ── Ctrl shortcuts (work even in inputs) ──
      if (ctrl && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        handlers.openSearch();
        return;
      }

      // ── Don't handle non-ctrl shortcuts if user is typing ──
      if (isInput) return;

      // ── Navigation shortcuts: Ctrl + Alt + number ──
      if (e.altKey && ctrl && !e.shiftKey) {
        const num = parseInt(e.key, 10);
        const routes = [
          '/dashboard', '/hang-hoa', '/ton-kho', '/nhap-kho', '/xuat-kho',
          '/dieu-chuyen', '/kiem-ke', '/don-hang', '/logistic',
        ];
        if (num >= 1 && num <= routes.length) {
          e.preventDefault();
          nav(routes[num - 1]);
          return;
        }
      }

      // ── Ctrl + Alt + Arrow navigation ──
      if (e.altKey && ctrl && !e.shiftKey) {
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          e.preventDefault();
          // Navigate sidebar menu items
          const navLinks = document.querySelectorAll('aside.sidebar a[href]');
          const currentPath = window.location.pathname;
          let currentIndex = -1;
          
          navLinks.forEach((link, index) => {
            if ((link as HTMLAnchorElement).getAttribute('href') === currentPath) {
              currentIndex = index;
            }
          });
          
          let newIndex = currentIndex;
          if (e.key === 'ArrowUp') {
            newIndex = currentIndex > 0 ? currentIndex - 1 : navLinks.length - 1;
          } else {
            newIndex = currentIndex < navLinks.length - 1 ? currentIndex + 1 : 0;
          }
          
          const targetLink = navLinks[newIndex] as HTMLAnchorElement;
          if (targetLink) {
            nav(targetLink.getAttribute('href') || '/');
          }
          return;
        }
      }

      // ── Alt shortcuts for other navigation ──
      if (e.altKey && !ctrl && !e.shiftKey) {
        if (e.key.toLowerCase() === 'r') { e.preventDefault(); nav('/bao-cao'); return; }
        if (e.key.toLowerCase() === 'a') { e.preventDefault(); nav('/quan-tri'); return; }
        if (e.key.toLowerCase() === 'h') { e.preventDefault(); nav('/help'); return; }
        if (e.key.toLowerCase() === 't') { e.preventDefault(); handlers.toggleTheme(); return; }
        if (e.key.toLowerCase() === 'l') { e.preventDefault(); handlers.toggleLang(); return; }
        return;
      }

      // ── Single-key shortcuts (not in input) ──
      if (!ctrl && !e.altKey && !e.shiftKey) {
        switch (e.key) {
          case '?':
            e.preventDefault();
            handlers.openShortcuts();
            return;
          case 'Escape':
            // Let modals handle their own ESC
            return;
        }
      }

      // ── Shift shortcuts ──
      if (e.shiftKey && !ctrl && !e.altKey) {
        if (e.key === '?') {
          e.preventDefault();
          handlers.openShortcuts();
          return;
        }
      }

      // ── Ctrl shortcuts ──
      if (ctrl && !e.altKey) {
        switch (e.key.toLowerCase()) {
          case '/':
            e.preventDefault();
            handlers.openShortcuts();
            return;
          case 'h':
            // Don't override browser history
            return;
          case 'l':
            // Ctrl+L is address bar in browser, skip
            return;
        }
      }

      // ── G then X (vim-style go-to, single press) ──
      // Implemented as simple letter navigation when no modifier
      if (!ctrl && !e.altKey && !e.shiftKey) {
        switch (e.key.toLowerCase()) {
          case 'g':
            // 'g' by itself goes to dashboard (like 'go home')
            // Disabled — too easy to trigger accidentally
            return;
        }
      }
    };

    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [nav, handlers]);
}

/** Definition of all shortcuts for display in help modal */
export interface ShortcutDef {
  keys: string[];
  label_vi: string;
  label_en: string;
  category: 'general' | 'navigation' | 'actions';
}

export const SHORTCUTS: ShortcutDef[] = [
  // General
  { keys: ['Ctrl', 'K'], label_vi: 'Mở tìm kiếm nhanh', label_en: 'Open quick search', category: 'general' },
  { keys: ['?'], label_vi: 'Hiển thị phím tắt', label_en: 'Show keyboard shortcuts', category: 'general' },
  { keys: ['Ctrl', '/'], label_vi: 'Hiển thị phím tắt', label_en: 'Show keyboard shortcuts', category: 'general' },
  { keys: ['Alt', 'T'], label_vi: 'Chuyển đổi sáng/tối', label_en: 'Toggle light/dark theme', category: 'general' },
  { keys: ['Alt', 'L'], label_vi: 'Chuyển ngôn ngữ VI/EN', label_en: 'Toggle language VI/EN', category: 'general' },
  { keys: ['Esc'], label_vi: 'Đóng popup / drawer', label_en: 'Close popup / drawer', category: 'general' },

  // Navigation
  { keys: ['Ctrl', 'Alt', '1'], label_vi: 'Tổng quan (Dashboard)', label_en: 'Dashboard', category: 'navigation' },
  { keys: ['Ctrl', 'Alt', '2'], label_vi: 'Hàng hoá', label_en: 'Products', category: 'navigation' },
  { keys: ['Ctrl', 'Alt', '3'], label_vi: 'Tồn kho', label_en: 'Inventory', category: 'navigation' },
  { keys: ['Ctrl', 'Alt', '4'], label_vi: 'Nhập kho', label_en: 'Inbound', category: 'navigation' },
  { keys: ['Ctrl', 'Alt', '5'], label_vi: 'Xuất kho', label_en: 'Outbound', category: 'navigation' },
  { keys: ['Ctrl', 'Alt', '6'], label_vi: 'Điều chuyển', label_en: 'Transfer', category: 'navigation' },
  { keys: ['Ctrl', 'Alt', '7'], label_vi: 'Kiểm kê', label_en: 'Stocktake', category: 'navigation' },
  { keys: ['Ctrl', 'Alt', '8'], label_vi: 'Đơn hàng', label_en: 'Orders', category: 'navigation' },
  { keys: ['Ctrl', 'Alt', '9'], label_vi: 'Logistic', label_en: 'Logistics', category: 'navigation' },
  { keys: ['Alt', 'R'], label_vi: 'Báo cáo', label_en: 'Reports', category: 'navigation' },
  { keys: ['Alt', 'A'], label_vi: 'Quản trị', label_en: 'Admin', category: 'navigation' },
  { keys: ['Alt', 'H'], label_vi: 'Trợ giúp', label_en: 'Help', category: 'navigation' },
  { keys: ['Ctrl', 'Alt', '↑'], label_vi: 'Di chuyển lên menu điều hướng', label_en: 'Navigate up in menu', category: 'navigation' },
  { keys: ['Ctrl', 'Alt', '↓'], label_vi: 'Di chuyển xuống menu điều hướng', label_en: 'Navigate down in menu', category: 'navigation' },

  // In-app actions (contextual)
  { keys: ['↑', '↓'], label_vi: 'Di chuyển trong danh sách', label_en: 'Move in list', category: 'actions' },
  { keys: ['Enter'], label_vi: 'Chọn / Mở mục đang chọn', label_en: 'Select / Open focused item', category: 'actions' },
  { keys: ['Tab'], label_vi: 'Chuyển ô trong bảng nhập liệu', label_en: 'Move between table cells', category: 'actions' },
];
