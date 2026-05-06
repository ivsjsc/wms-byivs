import React, { useState, useRef, useEffect } from 'react';
import { Bell, BellRing, X, Check, Filter, Settings, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useNotifications } from '../../contexts/NotificationContext';
import { getNotificationCategories, getNotificationPriorities } from '../../lib/notifications';
import { NotificationCategory, NotificationData } from '../../types/notifications';
import { formatDateVN, formatDateTimeVN } from '../../lib/format';
import { useLang } from '../../contexts/LangContext';

export default function NotificationBell() {
  const {
    notifications,
    unreadCount,
    stats,
    activeFilter,
    setActiveFilter,
    filteredNotifications,
    markAsRead,
    markAllAsRead,
    markAsUnread,
    deleteNotification,
    deleteAllRead,
    loading,
  } = useNotifications();

  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const { t } = useLang();
  const nav = useNavigate();
  
  // Get localized labels
  const categories = getNotificationCategories();
  const priorities = getNotificationPriorities();

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleMarkAllAsRead = async () => {
    await markAllAsRead();
  };

  const handleDeleteAllRead = async () => {
    await deleteAllRead();
  };

  const handleNotificationClick = async (notification: NotificationData) => {
    if (!notification.isRead) {
      await markAsRead(notification.id);
    }

    // Navigate to the relevant URL if available
    if (notification.actions?.length > 0) {
      const viewAction = notification.actions.find(a => a.action === 'view');
      if (viewAction?.url) {
        window.location.href = viewAction.url;
      }
    }
  };

  const handleActionClick = async (
    e: React.MouseEvent,
    notification: NotificationData,
    action: any
  ) => {
    e.stopPropagation();

    switch (action.action) {
      case 'approve':
      case 'reject':
        // Handle approval/rejection actions
        if (action.url) {
          window.location.href = action.url;
        }
        break;
      case 'view':
        handleNotificationClick(notification);
        break;
      case 'custom':
        if (action.url) {
          window.location.href = action.url;
        }
        break;
    }
  };

  const getPriorityColor = (priority: string) => {
    const config = priorities[priority as keyof typeof priorities];
    return config?.color || 'text-gray-600';
  };

  const getPriorityBgColor = (priority: string) => {
    const config = priorities[priority as keyof typeof priorities];
    return config?.bgColor || 'bg-gray-100';
  };

  const getCategoryIcon = (category: NotificationCategory) => {
    switch (category) {
      case 'inventory':
        return '📦';
      case 'expiry':
        return '⏰';
      case 'approval':
        return '✅';
      case 'stocktake':
        return '🔍';
      case 'system':
        return '⚙️';
      default:
        return '📢';
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bell Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 text-muted-foreground hover:text-foreground transition-colors"
        title={t('notifications.tooltip')}
      >
        {unreadCount > 0 ? (
          <BellRing className="h-5 w-5" />
        ) : (
          <Bell className="h-5 w-5" />
        )}
        
        {/* Badge */}
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 h-5 w-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center font-medium">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-96 bg-card border border-border rounded-lg shadow-lg z-50 max-h-[80vh] flex flex-col">
          {/* Header */}
          <div className="p-4 border-b border-border">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-foreground">{t('notifications.title')}</h3>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    onClick={handleMarkAllAsRead}
                    className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
                  >
                    <Check className="h-3 w-3" />
                    {t('notifications.markAllRead')}
                  </button>
                )}
                <button
                  onClick={() => setIsOpen(false)}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Filter Tabs */}
            <div className="flex gap-1 overflow-x-auto">
              <button
                onClick={() => setActiveFilter('all')}
                className={`px-3 py-1.5 text-xs rounded-md font-medium whitespace-nowrap transition-colors ${
                  activeFilter === 'all'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground hover:text-foreground'
                }`}
              >
                {t('notifications.filterAll', { count: notifications.length })}
              </button>
              
              {Object.entries(categories).map(([key, label]) => {
                const category = key as NotificationCategory;
                const count = notifications.filter(n => n.category === category).length;
                
                return (
                  <button
                    key={category}
                    onClick={() => setActiveFilter(category)}
                    className={`px-3 py-1.5 text-xs rounded-md font-medium whitespace-nowrap transition-colors ${
                      activeFilter === category
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {t('notifications.filterCategory', { category: label, count })}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Notifications List */}
          <div className="flex-1 overflow-y-auto">
            {loading ? (
              <div className="p-4 text-center text-muted-foreground">
                <div className="animate-spin h-4 w-4 border-2 border-primary border-t-transparent rounded-full mx-auto mb-2"></div>
                {t('notifications.loading')}
              </div>
            ) : filteredNotifications.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground">
                <Bell className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">
                  {activeFilter === 'all' 
                    ? t('notifications.none')
                    : t('notifications.noneCategory', { category: categories[activeFilter as NotificationCategory] })
                  }
                </p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {filteredNotifications.map((notification) => (
                  <div
                    key={notification.id}
                    onClick={() => handleNotificationClick(notification)}
                    className={`p-4 hover:bg-muted/30 cursor-pointer transition-colors ${
                      !notification.isRead ? 'bg-primary/5' : ''
                    }`}
                  >
                    <div className="flex gap-3">
                      {/* Icon */}
                      <div className="flex-shrink-0 text-lg">
                        {getCategoryIcon(notification.category)}
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2 mb-1">
                          <h4 className={`text-sm font-medium truncate ${
                            !notification.isRead ? 'text-foreground' : 'text-muted-foreground'
                          }`}>
                            {notification.title}
                          </h4>
                          <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${getPriorityBgColor(notification.priority)} ${getPriorityColor(notification.priority)}`}>
                            {priorities[notification.priority]?.label}
                          </span>
                        </div>
                        
                        <p className="text-xs text-muted-foreground mb-2 line-clamp-2">
                          {notification.message}
                        </p>

                        {/* Actions */}
                        {notification.actions && notification.actions.length > 0 && (
                          <div className="flex gap-2 mb-2">
                            {notification.actions.map((action) => (
                              <button
                                key={action.id}
                                onClick={(e) => handleActionClick(e, notification, action)}
                                className="text-xs px-2 py-1 bg-primary/10 text-primary rounded hover:bg-primary/20 transition-colors"
                              >
                                {action.label}
                              </button>
                            ))}
                          </div>
                        )}

                        {/* Footer */}
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-muted-foreground">
                            {formatDateTimeVN(notification.createdAt?.toDate?.() || new Date())}
                          </span>
                          
                          <div className="flex items-center gap-1">
                            {!notification.isRead && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  markAsRead(notification.id);
                                }}
                                className="text-xs text-muted-foreground hover:text-foreground"
                                title={t('notifications.markReadTooltip')}
                              >
                                <Check className="h-3 w-3" />
                              </button>
                            )}
                            
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteNotification(notification.id);
                              }}
                              className="text-xs text-muted-foreground hover:text-danger"
                              title={t('notifications.deleteTooltip')}
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="p-3 border-t border-border bg-muted/30">
            <div className="flex items-center justify-between text-xs text-muted-foreground gap-2">
              <button
                onClick={() => { setIsOpen(false); nav('/thong-bao'); }}
                className="text-primary font-medium hover:underline"
              >
                {t('notifications.viewAll')}
              </button>
              {notifications.length > 0 && (
                <span>
                  {t('notifications.unreadCount', { count: unreadCount, total: notifications.length })}
                </span>
              )}
              {notifications.some(n => n.isRead) && (
                <button
                  onClick={handleDeleteAllRead}
                  className="hover:text-danger flex items-center gap-1"
                >
                  <Trash2 className="h-3 w-3" />
                  {t('notifications.deleteAllRead')}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
