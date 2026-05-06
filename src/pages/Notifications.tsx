import { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Check,
  CheckCheck,
  Trash2,
  Download,
  Search,
  Filter as FilterIcon,
  RefreshCw,
} from 'lucide-react';
import { useNotifications } from '../contexts/NotificationContext';
import { useLang } from '../contexts/LangContext';
import {
  getNotificationCategories,
  getNotificationPriorities,
  getNotificationTypes,
} from '../lib/notifications';
import {
  NotificationCategory,
  NotificationData,
  NotificationPriority,
} from '../types/notifications';
import { formatDateTimeVN } from '../lib/format';

type StatusFilter = 'all' | 'unread' | 'read';

const CATEGORY_ICON: Record<NotificationCategory, string> = {
  inventory: '📦',
  expiry: '⏰',
  approval: '✅',
  stocktake: '🔍',
  system: '⚙️',
};

export default function NotificationsPage() {
  const { t } = useLang();
  const {
    notifications,
    unreadCount,
    loading,
    markAsRead,
    markAsUnread,
    markAllAsRead,
    deleteNotification,
    deleteAllRead,
    loadMore,
    hasMore,
  } = useNotifications();

  const categories = getNotificationCategories();
  const priorities = getNotificationPriorities();
  const types = getNotificationTypes();

  const [tab, setTab] = useState<'all' | NotificationCategory>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | NotificationPriority>('all');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());

  useEffect(() => {
    document.title = t('notifications.pageTitle');
  }, [t]);

  // Reset selection when filters change so we don't act on hidden items.
  useEffect(() => {
    setSelected(new Set());
  }, [tab, statusFilter, priorityFilter, search]);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return notifications.filter((n) => {
      if (tab !== 'all' && n.category !== tab) return false;
      if (statusFilter === 'unread' && n.isRead) return false;
      if (statusFilter === 'read' && !n.isRead) return false;
      if (priorityFilter !== 'all' && n.priority !== priorityFilter) return false;
      if (!term) return true;
      const haystack = `${n.title} ${n.message} ${n.entityName ?? ''}`.toLowerCase();
      return haystack.includes(term);
    });
  }, [notifications, tab, statusFilter, priorityFilter, search]);

  const counts = useMemo(() => {
    const out: Record<'all' | NotificationCategory, number> = {
      all: notifications.length,
      inventory: 0,
      expiry: 0,
      approval: 0,
      stocktake: 0,
      system: 0,
    };
    notifications.forEach((n) => {
      out[n.category] = (out[n.category] ?? 0) + 1;
    });
    return out;
  }, [notifications]);

  const allSelected = visible.length > 0 && visible.every((n) => selected.has(n.id));
  const toggleSelectAll = () => {
    if (allSelected) {
      setSelected(new Set());
    } else {
      setSelected(new Set(visible.map((n) => n.id)));
    }
  };
  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const bulkMarkRead = async () => {
    for (const id of selected) {
      const n = notifications.find((x) => x.id === id);
      if (n && !n.isRead) await markAsRead(id);
    }
    setSelected(new Set());
  };
  const bulkDelete = async () => {
    if (!confirm(t('notifications.confirmDeleteSelected', { count: selected.size }))) return;
    for (const id of selected) {
      await deleteNotification(id);
    }
    setSelected(new Set());
  };

  const handleExport = () => {
    if (visible.length === 0) {
      alert(t('notifications.exportEmpty'));
      return;
    }
    const headers = [
      t('notifications.col.title'),
      t('notifications.col.message'),
      t('notifications.col.category'),
      t('notifications.col.type'),
      t('notifications.col.priority'),
      t('notifications.col.status'),
      t('notifications.col.entity'),
      t('notifications.col.createdAt'),
    ];
    const rows = visible.map((n) => [
      n.title,
      n.message,
      categories[n.category] ?? n.category,
      types[n.type] ?? n.type,
      priorities[n.priority]?.label ?? n.priority,
      n.isRead ? t('notifications.statusRead') : t('notifications.statusUnread'),
      n.entityName ?? n.entityId ?? '',
      n.createdAt?.toDate ? formatDateTimeVN(n.createdAt.toDate()) : '',
    ]);
    // CSV with UTF-8 BOM so Excel renders Vietnamese correctly when opened directly.
    const escape = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = '﻿' + [headers, ...rows].map((row) => row.map(escape).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const stamp = new Date().toISOString().slice(0, 10);
    a.download = `notifications-${stamp}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="page-container space-y-4">
      <header className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight inline-flex items-center gap-2">
            <Bell className="h-6 w-6 text-primary" /> {t('notifications.pageTitle')}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t('notifications.pageSubtitle', { unread: unreadCount, total: notifications.length })}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {unreadCount > 0 && (
            <button
              onClick={markAllAsRead}
              className="h-9 px-3 rounded-md border border-input text-sm inline-flex items-center gap-2 hover:bg-muted"
            >
              <CheckCheck className="h-4 w-4" /> {t('notifications.markAllRead')}
            </button>
          )}
          <button
            onClick={deleteAllRead}
            className="h-9 px-3 rounded-md border border-input text-sm inline-flex items-center gap-2 hover:bg-muted"
          >
            <Trash2 className="h-4 w-4" /> {t('notifications.deleteAllRead')}
          </button>
          <button
            onClick={handleExport}
            className="h-9 px-3 rounded-md bg-primary text-primary-foreground text-sm font-medium inline-flex items-center gap-2"
          >
            <Download className="h-4 w-4" /> {t('notifications.exportExcel')}
          </button>
        </div>
      </header>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-border overflow-x-auto">
        {(['all', 'inventory', 'expiry', 'approval', 'stocktake', 'system'] as const).map((k) => {
          const label = k === 'all' ? t('notifications.tabAll') : (categories[k] ?? k);
          const count = counts[k] ?? 0;
          return (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`px-3 py-2 text-sm inline-flex items-center gap-2 border-b-2 -mb-px whitespace-nowrap ${
                tab === k
                  ? 'border-primary text-primary font-medium'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              {k !== 'all' && <span aria-hidden>{CATEGORY_ICON[k]}</span>}
              {label}
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('notifications.searchPlaceholder')}
            className="w-full h-9 pl-9 pr-3 rounded-md border border-input bg-background text-sm"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
          className="h-9 px-3 rounded-md border border-input bg-background text-sm"
        >
          <option value="all">{t('notifications.statusAll')}</option>
          <option value="unread">{t('notifications.statusUnread')}</option>
          <option value="read">{t('notifications.statusRead')}</option>
        </select>

        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value as 'all' | NotificationPriority)}
          className="h-9 px-3 rounded-md border border-input bg-background text-sm"
        >
          <option value="all">{t('notifications.priorityAll')}</option>
          {(Object.entries(priorities) as [NotificationPriority, typeof priorities[NotificationPriority]][]).map(([p, cfg]) => (
            <option key={p} value={p}>
              {cfg.icon} {cfg.label}
            </option>
          ))}
        </select>

        <button
          onClick={() => {
            setSearch('');
            setStatusFilter('all');
            setPriorityFilter('all');
          }}
          className="h-9 px-3 rounded-md border border-input text-xs inline-flex items-center gap-2 text-muted-foreground hover:text-foreground"
          title={t('notifications.clearFilters')}
        >
          <FilterIcon className="h-3.5 w-3.5" /> {t('notifications.clearFilters')}
        </button>
      </div>

      {/* Bulk actions bar */}
      {selected.size > 0 && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-primary/5 border border-primary/30">
          <span className="text-xs font-medium">
            {t('notifications.selectedCount', { count: selected.size })}
          </span>
          <div className="flex-1" />
          <button
            onClick={bulkMarkRead}
            className="h-7 px-2 rounded-md text-xs inline-flex items-center gap-1 hover:bg-muted"
          >
            <Check className="h-3 w-3" /> {t('notifications.markAllRead')}
          </button>
          <button
            onClick={bulkDelete}
            className="h-7 px-2 rounded-md text-xs inline-flex items-center gap-1 hover:bg-danger/10 text-danger"
          >
            <Trash2 className="h-3 w-3" /> {t('common.delete')}
          </button>
          <button
            onClick={() => setSelected(new Set())}
            className="h-7 px-2 rounded-md text-xs hover:bg-muted text-muted-foreground"
          >
            {t('common.cancel')}
          </button>
        </div>
      )}

      {/* Table */}
      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-xs text-muted-foreground">
            <tr>
              <th className="text-left px-3 py-2 w-8">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleSelectAll}
                  className="h-3.5 w-3.5"
                  aria-label={t('notifications.selectAll')}
                />
              </th>
              <th className="text-left px-3 py-2 w-[40%]">{t('notifications.col.title')}</th>
              <th className="text-left px-3 py-2">{t('notifications.col.category')}</th>
              <th className="text-left px-3 py-2">{t('notifications.col.priority')}</th>
              <th className="text-left px-3 py-2">{t('notifications.col.status')}</th>
              <th className="text-left px-3 py-2 w-[160px]">{t('notifications.col.createdAt')}</th>
              <th className="text-left px-3 py-2 w-[100px]">{t('notifications.col.actions')}</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="text-center text-muted-foreground p-8">
                  <RefreshCw className="h-5 w-5 mx-auto animate-spin mb-2" />
                  {t('notifications.loading')}
                </td>
              </tr>
            ) : visible.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-center text-muted-foreground p-12">
                  <Bell className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">{t('notifications.empty')}</p>
                </td>
              </tr>
            ) : (
              visible.map((n) => (
                <Row
                  key={n.id}
                  notification={n}
                  selected={selected.has(n.id)}
                  onToggle={() => toggleSelect(n.id)}
                  onMarkRead={() => markAsRead(n.id)}
                  onMarkUnread={() => markAsUnread(n.id)}
                  onDelete={() => deleteNotification(n.id)}
                  categoryLabel={categories[n.category] ?? n.category}
                  priorityLabel={priorities[n.priority]?.label ?? n.priority}
                  priorityColor={priorities[n.priority]?.color ?? ''}
                  priorityBg={priorities[n.priority]?.bgColor ?? ''}
                  t={t as TFn}
                />
              ))
            )}
          </tbody>
        </table>
        {hasMore && !loading && visible.length > 0 && (
          <div className="p-3 text-center border-t border-border">
            <button
              onClick={loadMore}
              className="h-8 px-3 rounded-md text-sm hover:bg-muted text-primary inline-flex items-center gap-2"
            >
              <RefreshCw className="h-3.5 w-3.5" /> {t('notifications.loadMore')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

type TFn = (key: any, params?: any) => any;

interface RowProps {
  key?: string;
  notification: NotificationData;
  selected: boolean;
  onToggle: () => void;
  onMarkRead: () => void;
  onMarkUnread: () => void;
  onDelete: () => void;
  categoryLabel: string;
  priorityLabel: string;
  priorityColor: string;
  priorityBg: string;
  t: TFn;
}

function Row({
  notification: n,
  selected,
  onToggle,
  onMarkRead,
  onMarkUnread,
  onDelete,
  categoryLabel,
  priorityLabel,
  priorityColor,
  priorityBg,
  t,
}: RowProps) {
  return (
    <tr className={`border-t border-border hover:bg-muted/30 ${!n.isRead ? 'bg-primary/5' : ''}`}>
      <td className="px-3 py-2">
        <input
          type="checkbox"
          checked={selected}
          onChange={onToggle}
          className="h-3.5 w-3.5"
          aria-label={t('notifications.selectOne')}
        />
      </td>
      <td className="px-3 py-2">
        <div className={`text-sm font-medium ${n.isRead ? 'text-muted-foreground' : 'text-foreground'}`}>
          {n.title}
        </div>
        <div className="text-xs text-muted-foreground line-clamp-2">{n.message}</div>
      </td>
      <td className="px-3 py-2">
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-muted text-xs font-medium">
          {CATEGORY_ICON[n.category]} {categoryLabel}
        </span>
      </td>
      <td className="px-3 py-2">
        <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${priorityBg} ${priorityColor}`}>
          {priorityLabel}
        </span>
      </td>
      <td className="px-3 py-2">
        <span
          className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${
            n.isRead ? 'bg-muted text-muted-foreground' : 'bg-primary/10 text-primary'
          }`}
        >
          {n.isRead ? t('notifications.statusRead') : t('notifications.statusUnread')}
        </span>
      </td>
      <td className="px-3 py-2 text-xs tabular text-muted-foreground whitespace-nowrap">
        {n.createdAt?.toDate ? formatDateTimeVN(n.createdAt.toDate()) : '—'}
      </td>
      <td className="px-3 py-2">
        <div className="inline-flex items-center gap-1">
          {n.isRead ? (
            <button
              onClick={onMarkUnread}
              className="p-1 rounded hover:bg-muted text-muted-foreground"
              title={t('notifications.markUnread')}
            >
              <Bell className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              onClick={onMarkRead}
              className="p-1 rounded hover:bg-muted text-muted-foreground"
              title={t('notifications.markReadTooltip')}
            >
              <Check className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            onClick={onDelete}
            className="p-1 rounded hover:bg-danger/10 text-muted-foreground hover:text-danger"
            title={t('notifications.deleteTooltip')}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </td>
    </tr>
  );
}
