import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from 'react';
import {
  collection,
  doc,
  onSnapshot,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  getDoc,
  setDoc,
  updateDoc,
  writeBatch,
  startAfter,
  getDocs,
  Timestamp,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from './AuthContext';
import {
  NotificationData,
  NotificationPreferences,
  NotificationStats,
  NotificationCategory,
  NotificationPriority,
  NotificationType,
} from '../types/notifications';
import { getDefaultNotificationPreferences } from '../lib/notifications';

interface NotificationContextType {
  // State
  notifications: NotificationData[];
  unreadCount: number;
  stats: NotificationStats;
  preferences: NotificationPreferences | null;
  loading: boolean;
  
  // Filters
  activeFilter: 'all' | NotificationCategory;
  setActiveFilter: (filter: 'all' | NotificationCategory) => void;
  filteredNotifications: NotificationData[];
  
  // Actions
  markAsRead: (notificationId: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  markAsUnread: (notificationId: string) => Promise<void>;
  deleteNotification: (notificationId: string) => Promise<void>;
  deleteAllRead: () => Promise<void>;
  
  // Preferences
  updatePreferences: (preferences: Partial<NotificationPreferences>) => Promise<void>;
  
  // Sound and visual alerts
  playNotificationSound: (priority: NotificationPriority) => void;
  showDesktopNotification: (notification: NotificationData) => void;
  
  // Notification creation
  createNotification: (
    type: NotificationType,
    data: Record<string, any>,
    userId?: string
  ) => Promise<void>;
  
  // Pagination
  loadMore: () => Promise<void>;
  hasMore: boolean;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { user, currentOrgId, role } = useAuth();
  const [notifications, setNotifications] = useState<NotificationData[]>([]);
  const [preferences, setPreferences] = useState<NotificationPreferences | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState<'all' | NotificationCategory>('all');
  const [hasMore, setHasMore] = useState(true);
  const [lastVisible, setLastVisible] = useState<any>(null);

  // Calculate stats
  const unreadCount = notifications.filter(n => !n.isRead).length;
  
  const stats: NotificationStats = {
    total: notifications.length,
    unread: unreadCount,
    byPriority: {
      critical: notifications.filter(n => n.priority === 'critical' && !n.isRead).length,
      high: notifications.filter(n => n.priority === 'high' && !n.isRead).length,
      medium: notifications.filter(n => n.priority === 'medium' && !n.isRead).length,
      low: notifications.filter(n => n.priority === 'low' && !n.isRead).length,
    },
    byCategory: {
      inventory: notifications.filter(n => n.category === 'inventory' && !n.isRead).length,
      expiry: notifications.filter(n => n.category === 'expiry' && !n.isRead).length,
      approval: notifications.filter(n => n.category === 'approval' && !n.isRead).length,
      stocktake: notifications.filter(n => n.category === 'stocktake' && !n.isRead).length,
      system: notifications.filter(n => n.category === 'system' && !n.isRead).length,
    },
  };

  // Filter notifications
  const filteredNotifications = notifications.filter(notification => {
    if (activeFilter === 'all') return true;
    return notification.category === activeFilter;
  });

  // Load user preferences
  useEffect(() => {
    if (!user?.uid || !currentOrgId || !role) return;

    const loadPreferences = async () => {
      try {
        const prefsRef = doc(db, 'organizations', currentOrgId, 'users', user.uid, 'preferences', 'notifications');
        const prefsSnap = await getDoc(prefsRef);
        const defaultPrefs = getDefaultNotificationPreferences(role);

        if (prefsSnap.exists()) {
          // Merge stored prefs over defaults so users created before new fields
          // (priorityPreferences, per-category desktopEnabled) get sensible values.
          const stored = prefsSnap.data() as Partial<NotificationPreferences>;
          if (defaultPrefs) {
            const mergedCategoryPrefs = Object.fromEntries(
              Object.keys(defaultPrefs.categoryPreferences).map((key) => {
                const storedCat = (stored.categoryPreferences as any)?.[key] ?? {};
                const defaultCat = (defaultPrefs.categoryPreferences as any)[key];
                return [key, { ...defaultCat, ...storedCat, priorities: { ...defaultCat.priorities, ...(storedCat.priorities ?? {}) } }];
              })
            );
            const merged: NotificationPreferences = {
              ...(defaultPrefs as any),
              ...stored,
              userId: user.uid,
              orgId: currentOrgId,
              priorityPreferences: { ...defaultPrefs.priorityPreferences, ...(stored.priorityPreferences ?? {}) },
              categoryPreferences: mergedCategoryPrefs as any,
              typePreferences: { ...(defaultPrefs.typePreferences as any), ...(stored.typePreferences ?? {}) },
              quietHours: { ...defaultPrefs.quietHours, ...(stored.quietHours ?? {}) },
            };
            setPreferences(merged);
          } else {
            setPreferences(stored as NotificationPreferences);
          }
        } else if (defaultPrefs) {
          // First load: persist defaults so the user can edit them.
          const fullPrefs: NotificationPreferences = {
            ...defaultPrefs,
            userId: user.uid,
            orgId: currentOrgId,
            categoryPreferences: defaultPrefs.categoryPreferences as any,
            typePreferences: defaultPrefs.typePreferences as any,
          };
          await setDoc(prefsRef, fullPrefs as any);
          setPreferences(fullPrefs);
        }
      } catch (error) {
        console.error('Error loading notification preferences:', error);
      }
    };

    loadPreferences();
  }, [user?.uid, currentOrgId, role]);

  // Real-time notifications listener
  useEffect(() => {
    if (!user?.uid || !currentOrgId) return;

    setLoading(true);
    
    const q = query(
      collection(db, 'organizations', currentOrgId, 'notifications'),
      where('userId', '==', user.uid),
      limit(50)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const newNotifications: NotificationData[] = [];
        let newLastVisible = null;

        snapshot.forEach((doc) => {
          const data = doc.data() as NotificationData;
          newNotifications.push({
            ...data,
            id: doc.id,
            createdAt: data.createdAt,
          });
          newLastVisible = doc;
        });

        // Sort client-side by createdAt (newest first)
        newNotifications.sort((a, b) => {
          const aTime = a.createdAt?.toDate ? a.createdAt.toDate() : new Date(a.createdAt);
          const bTime = b.createdAt?.toDate ? b.createdAt.toDate() : new Date(b.createdAt);
          return bTime.getTime() - aTime.getTime();
        });

        setNotifications(newNotifications);
        setLastVisible(newLastVisible);
        setHasMore(snapshot.docs.length === 50);
        setLoading(false);

        // Play sound and show desktop notification for new unread notifications.
        // Respects: master enabled, master channel toggles, master priority filter,
        // per-category enable + per-category channel toggle.
        snapshot.docChanges().forEach((change) => {
          if (change.type !== 'added') return;
          const notification = {
            ...(change.doc.data() as NotificationData),
            id: change.doc.id,
          };
          if (notification.isRead || !preferences?.enabled) return;

          // Master priority filter — user can mute "low" alerts globally, etc.
          if (preferences.priorityPreferences && preferences.priorityPreferences[notification.priority] === false) return;

          const catPrefs = preferences.categoryPreferences?.[notification.category];
          if (catPrefs && catPrefs.enabled === false) return;
          if (catPrefs && catPrefs.priorities && catPrefs.priorities[notification.priority] === false) return;

          if (preferences.soundEnabled && (catPrefs ? catPrefs.soundEnabled !== false : true)) {
            playNotificationSound(notification.priority);
          }
          if (preferences.desktopEnabled && (catPrefs ? catPrefs.desktopEnabled !== false : true)) {
            showDesktopNotification(notification);
          }
        });
      },
      (error) => {
        console.error('Error listening to notifications:', error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user?.uid, currentOrgId, preferences]);

  // Mark as read
  const markAsRead = useCallback(async (notificationId: string) => {
    if (!currentOrgId || !user?.uid) return;

    try {
      await updateDoc(
        doc(db, 'organizations', currentOrgId, 'notifications', notificationId),
        {
          isRead: true,
          readAt: serverTimestamp(),
        }
      );
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  }, [currentOrgId, user?.uid]);

  // Mark all as read
  const markAllAsRead = useCallback(async () => {
    if (!currentOrgId || !user?.uid) return;

    try {
      const unreadNotifications = notifications.filter(n => !n.isRead);
      if (unreadNotifications.length === 0) return;

      const batch = writeBatch(db);
      
      unreadNotifications.forEach((notification) => {
        const notificationRef = doc(db, 'organizations', currentOrgId, 'notifications', notification.id);
        batch.update(notificationRef, {
          isRead: true,
          readAt: serverTimestamp(),
        });
      });

      await batch.commit();
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
    }
  }, [currentOrgId, user?.uid, notifications]);

  // Mark as unread
  const markAsUnread = useCallback(async (notificationId: string) => {
    if (!currentOrgId || !user?.uid) return;

    try {
      await updateDoc(
        doc(db, 'organizations', currentOrgId, 'notifications', notificationId),
        {
          isRead: false,
          readAt: null,
        }
      );
    } catch (error) {
      console.error('Error marking notification as unread:', error);
    }
  }, [currentOrgId, user?.uid]);

  // Delete notification
  const deleteNotification = useCallback(async (notificationId: string) => {
    if (!currentOrgId || !user?.uid) return;

    try {
      await updateDoc(
        doc(db, 'organizations', currentOrgId, 'notifications', notificationId),
        {
          deleted: true,
          deletedAt: serverTimestamp(),
        }
      );
    } catch (error) {
      console.error('Error deleting notification:', error);
    }
  }, [currentOrgId, user?.uid]);

  // Delete all read notifications
  const deleteAllRead = useCallback(async () => {
    if (!currentOrgId || !user?.uid) return;

    try {
      const readNotifications = notifications.filter(n => n.isRead);
      if (readNotifications.length === 0) return;

      const batch = writeBatch(db);
      
      readNotifications.forEach((notification) => {
        const notificationRef = doc(db, 'organizations', currentOrgId, 'notifications', notification.id);
        batch.update(notificationRef, {
          deleted: true,
          deletedAt: serverTimestamp(),
        });
      });

      await batch.commit();
    } catch (error) {
      console.error('Error deleting read notifications:', error);
    }
  }, [currentOrgId, user?.uid, notifications]);

  // Update preferences
  const updatePreferences = useCallback(async (newPreferences: Partial<NotificationPreferences>) => {
    if (!currentOrgId || !user?.uid || !preferences) return;

    try {
      const updatedPrefs = { ...preferences, ...newPreferences };
      const prefsRef = doc(db, 'organizations', currentOrgId, 'users', user.uid, 'preferences', 'notifications');
      
      await updateDoc(prefsRef, updatedPrefs);
      setPreferences(updatedPrefs);
    } catch (error) {
      console.error('Error updating notification preferences:', error);
    }
  }, [currentOrgId, user?.uid, preferences]);

  // Load more notifications
  const loadMore = useCallback(async () => {
    if (!currentOrgId || !user?.uid || !hasMore || !lastVisible) return;

    try {
      const moreQuery = query(
        collection(db, 'organizations', currentOrgId, 'notifications'),
        where('userId', '==', user.uid),
        limit(50)
      );

      const snapshot = await getDocs(moreQuery);
      const newNotifications: NotificationData[] = [];

      snapshot.forEach((doc) => {
        const data = doc.data() as NotificationData;
        newNotifications.push({
          ...data,
          id: doc.id,
          createdAt: data.createdAt,
        });
      });

      // Sort client-side by createdAt (newest first)
      newNotifications.sort((a, b) => {
        const aTime = a.createdAt?.toDate ? a.createdAt.toDate() : new Date(a.createdAt);
        const bTime = b.createdAt?.toDate ? b.createdAt.toDate() : new Date(b.createdAt);
        return bTime.getTime() - aTime.getTime();
      });

      setNotifications(prev => [...prev, ...newNotifications]);
      setLastVisible(snapshot.docs[snapshot.docs.length - 1] || null);
      setHasMore(snapshot.docs.length === 50);
    } catch (error) {
      console.error('Error loading more notifications:', error);
    }
  }, [currentOrgId, user?.uid, hasMore, lastVisible]);

  // Play notification sound
  const playNotificationSound = useCallback((priority: NotificationPriority) => {
    if (!preferences?.soundEnabled) return;

    try {
      const audio = new Audio();
      
      switch (priority) {
        case 'critical':
          audio.src = '/sounds/urgent.mp3';
          break;
        case 'high':
          audio.src = '/sounds/gentle.mp3';
          break;
        case 'medium':
          audio.src = '/sounds/default.mp3';
          break;
        case 'low':
          audio.src = '/sounds/soft.mp3';
          break;
      }
      
      audio.volume = 0.3;
      audio.play().catch(() => {
        // Ignore errors from autoplay policy
      });
    } catch (error) {
      console.error('Error playing notification sound:', error);
    }
  }, [preferences?.soundEnabled]);

  // Show desktop notification
  const showDesktopNotification = useCallback((notification: NotificationData) => {
    if (!preferences?.desktopEnabled || !('Notification' in window)) return;

    if (Notification.permission === 'granted') {
      const desktopNotification = new Notification(notification.title, {
        body: notification.message,
        icon: '/favicon.ico',
        tag: notification.id,
        requireInteraction: notification.priority === 'critical',
      });

      desktopNotification.onclick = () => {
        window.focus();
        desktopNotification.close();
        
        // Navigate to the relevant URL if available
        if (notification.actions?.length > 0) {
          const viewAction = notification.actions.find(a => a.action === 'view');
          if (viewAction?.url) {
            window.location.href = viewAction.url;
          }
        }
      };

      // Auto-close after 5 seconds for non-critical notifications
      if (notification.priority !== 'critical') {
        setTimeout(() => {
          desktopNotification.close();
        }, 5000);
      }
    } else if (Notification.permission !== 'denied') {
      Notification.requestPermission();
    }
  }, [preferences?.desktopEnabled]);

  // Create notification
  const createNotification = useCallback(async (
    type: NotificationType,
    data: Record<string, any>,
    targetUserId?: string
  ) => {
    if (!currentOrgId) return;

    const { createNotificationFromTemplate } = await import('../lib/notifications');
    const { addDoc, collection } = await import('firebase/firestore');
    
    try {
      const notificationData = createNotificationFromTemplate(type, data);
      
      const notification: Omit<NotificationData, 'id' | 'createdAt'> = {
        ...notificationData,
        userId: targetUserId || user?.uid || '',
        orgId: currentOrgId,
      };

      await addDoc(collection(db, 'organizations', currentOrgId, 'notifications'), {
        ...notification,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      console.error('Error creating notification:', error);
    }
  }, [currentOrgId, user?.uid]);

  const value: NotificationContextType = {
    notifications,
    unreadCount,
    stats,
    preferences,
    loading,
    activeFilter,
    setActiveFilter,
    filteredNotifications,
    markAsRead,
    markAllAsRead,
    markAsUnread,
    deleteNotification,
    deleteAllRead,
    updatePreferences,
    playNotificationSound,
    showDesktopNotification,
    createNotification,
    loadMore,
    hasMore,
  };

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
}
