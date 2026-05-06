import React, { useState } from 'react';
import { Settings, Volume2, Bell, Monitor, Smartphone, Moon, Sun, AlertTriangle } from 'lucide-react';
import { useNotifications } from '../../contexts/NotificationContext';
import { getNotificationCategories, getNotificationPriorities } from '../../lib/notifications';
import { NotificationCategory, NotificationPriority } from '../../types/notifications';
import { useLang } from '../../contexts/LangContext';

export default function NotificationSettings() {
  const { preferences, updatePreferences } = useNotifications();
  const [isOpen, setIsOpen] = useState(false);
  const [localPreferences, setLocalPreferences] = useState(preferences);
  const { t } = useLang();
  
  // Get localized labels
  const categories = getNotificationCategories();
  const priorities = getNotificationPriorities();

  React.useEffect(() => {
    setLocalPreferences(preferences);
  }, [preferences]);

  const handleSave = async () => {
    if (localPreferences) {
      await updatePreferences(localPreferences);
      setIsOpen(false);
    }
  };

  const handleToggleGlobal = (key: keyof typeof localPreferences) => {
    if (!localPreferences) return;
    setLocalPreferences({
      ...localPreferences,
      [key]: !localPreferences[key],
    });
  };

  const handleToggleCategory = (category: NotificationCategory, key: string) => {
    if (!localPreferences) return;
    
    setLocalPreferences({
      ...localPreferences,
      categoryPreferences: {
        ...localPreferences.categoryPreferences,
        [category]: {
          ...localPreferences.categoryPreferences[category],
          [key]: !localPreferences.categoryPreferences[category][key as keyof typeof localPreferences.categoryPreferences[typeof category]],
        },
      },
    });
  };

  const handleTogglePriority = (category: NotificationCategory, priority: NotificationPriority) => {
    if (!localPreferences) return;
    
    setLocalPreferences({
      ...localPreferences,
      categoryPreferences: {
        ...localPreferences.categoryPreferences,
        [category]: {
          ...localPreferences.categoryPreferences[category],
          priorities: {
            ...localPreferences.categoryPreferences[category].priorities,
            [priority]: !localPreferences.categoryPreferences[category].priorities[priority],
          },
        },
      },
    });
  };

  const handleQuietHoursChange = (field: 'start' | 'end', value: string) => {
    if (!localPreferences) return;
    
    setLocalPreferences({
      ...localPreferences,
      quietHours: {
        ...localPreferences.quietHours,
        [field]: value,
      },
    });
  };

  if (!localPreferences) return null;

  return (
    <div className="relative">
      {/* Settings Button */}
      <button
        onClick={() => setIsOpen(true)}
        className="p-2 text-muted-foreground hover:text-foreground transition-colors"
        title={t('notifications.settingsTooltip')}
      >
        <Settings className="h-5 w-5" />
      </button>

      {/* Settings Modal */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div className="flex-1 bg-black/30" onClick={() => setIsOpen(false)} />
          <div className="w-full max-w-2xl bg-card border-l border-border p-6 overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <Settings className="h-5 w-5" />
                {t('notifications.settingsTitle')}
              </h2>
              <button
                onClick={() => setIsOpen(false)}
                className="text-muted-foreground hover:text-foreground"
              >
                ×
              </button>
            </div>

            <div className="space-y-6">
              {/* Global Settings */}
              <section>
                <h3 className="font-medium mb-4">{t('notifications.general')}</h3>
                <div className="space-y-3">
                  <label className="flex items-center justify-between">
                    <span className="text-sm flex items-center gap-2">
                      <Bell className="h-4 w-4" />
                      {t('notifications.enable')}
                    </span>
                    <input
                      type="checkbox"
                      checked={localPreferences.enabled}
                      onChange={() => handleToggleGlobal('enabled')}
                      className="h-4 w-4"
                    />
                  </label>

                  <label className="flex items-center justify-between">
                    <span className="text-sm flex items-center gap-2">
                      <Smartphone className="h-4 w-4" />
                      {t('notifications.push')}
                    </span>
                    <input
                      type="checkbox"
                      checked={localPreferences.pushEnabled}
                      onChange={() => handleToggleGlobal('pushEnabled')}
                      className="h-4 w-4"
                    />
                  </label>

                  <label className="flex items-center justify-between">
                    <span className="text-sm flex items-center gap-2">
                      <Volume2 className="h-4 w-4" />
                      {t('notifications.sound')}
                    </span>
                    <input
                      type="checkbox"
                      checked={localPreferences.soundEnabled}
                      onChange={() => handleToggleGlobal('soundEnabled')}
                      className="h-4 w-4"
                    />
                  </label>

                  <label className="flex items-center justify-between">
                    <span className="text-sm flex items-center gap-2">
                      <Monitor className="h-4 w-4" />
                      {t('notifications.desktop')}
                    </span>
                    <input
                      type="checkbox"
                      checked={localPreferences.desktopEnabled}
                      onChange={() => handleToggleGlobal('desktopEnabled')}
                      className="h-4 w-4"
                    />
                  </label>
                </div>
              </section>

              {/* Priority master filter */}
              <section>
                <h3 className="font-medium mb-1 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4" />
                  {t('notifications.priorityFilter')}
                </h3>
                <p className="text-xs text-muted-foreground mb-3">{t('notifications.priorityFilterHint')}</p>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.entries(priorities) as [NotificationPriority, typeof priorities[NotificationPriority]][]).map(([priority, config]) => (
                    <label
                      key={priority}
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-md border ${
                        localPreferences.priorityPreferences?.[priority]
                          ? 'border-primary/40 bg-primary/5'
                          : 'border-border bg-muted/30 opacity-70'
                      }`}
                    >
                      <span className={`text-sm font-medium inline-flex items-center gap-1.5 ${config.color}`}>
                        <span>{config.icon}</span>
                        {config.label}
                      </span>
                      <input
                        type="checkbox"
                        checked={localPreferences.priorityPreferences?.[priority] ?? true}
                        onChange={() => {
                          if (!localPreferences) return;
                          setLocalPreferences({
                            ...localPreferences,
                            priorityPreferences: {
                              ...(localPreferences.priorityPreferences ?? { critical: true, high: true, medium: true, low: false }),
                              [priority]: !(localPreferences.priorityPreferences?.[priority] ?? true),
                            },
                          });
                        }}
                        className="h-4 w-4"
                      />
                    </label>
                  ))}
                </div>
              </section>

              {/* Category Settings */}
              <section>
                <h3 className="font-medium mb-4">{t('notifications.category')}</h3>
                <div className="space-y-4">
                  {Object.entries(categories).map(([key, label]) => {
                    const category = key as NotificationCategory;
                    const categoryPrefs = localPreferences.categoryPreferences[category];

                    return (
                      <div key={category} className="border border-border rounded-lg p-4">
                        <div className="flex items-center justify-between mb-3">
                          <h4 className="font-medium text-sm">{label}</h4>
                          <label className="flex items-center gap-2">
                            <span className="text-xs text-muted-foreground">{t('notifications.enableCategory')}</span>
                            <input
                              type="checkbox"
                              checked={categoryPrefs.enabled}
                              onChange={() => handleToggleCategory(category, 'enabled')}
                              className="h-4 w-4"
                            />
                          </label>
                        </div>

                        {categoryPrefs.enabled && (
                          <div className="space-y-3">
                            <div className="grid grid-cols-3 gap-3 text-xs">
                              <label className="flex items-center gap-2">
                                <Smartphone className="h-3 w-3" />
                                <input
                                  type="checkbox"
                                  checked={categoryPrefs.pushEnabled}
                                  onChange={() => handleToggleCategory(category, 'pushEnabled')}
                                  className="h-3 w-3"
                                />
                                {t('notifications.push')}
                              </label>

                              <label className="flex items-center gap-2">
                                <Volume2 className="h-3 w-3" />
                                <input
                                  type="checkbox"
                                  checked={categoryPrefs.soundEnabled}
                                  onChange={() => handleToggleCategory(category, 'soundEnabled')}
                                  className="h-3 w-3"
                                />
                                {t('notifications.sound')}
                              </label>

                              <label className="flex items-center gap-2">
                                <Monitor className="h-3 w-3" />
                                <input
                                  type="checkbox"
                                  checked={categoryPrefs.desktopEnabled ?? true}
                                  onChange={() => handleToggleCategory(category, 'desktopEnabled')}
                                  className="h-3 w-3"
                                />
                                {t('notifications.desktop')}
                              </label>
                            </div>

                            <div>
                              <p className="text-xs text-muted-foreground mb-2">{t('notifications.priority')}</p>
                              <div className="flex flex-wrap gap-2">
                                {Object.entries(priorities).map(([priority, config]) => (
                                  <label
                                    key={priority}
                                    className="flex items-center gap-1 text-xs"
                                  >
                                    <input
                                      type="checkbox"
                                      checked={categoryPrefs.priorities[priority as NotificationPriority]}
                                      onChange={() => handleTogglePriority(category, priority as NotificationPriority)}
                                      className="h-3 w-3"
                                    />
                                    <span className={config.color}>
                                      {config.icon} {config.label}
                                    </span>
                                  </label>
                                ))}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Quiet Hours */}
              <section>
                <h3 className="font-medium mb-4 flex items-center gap-2">
                  <Moon className="h-4 w-4" />
                  {t('notifications.quietHours')}
                </h3>
                
                <label className="flex items-center justify-between mb-3">
                  <span className="text-sm">{t('notifications.enableQuietHours')}</span>
                  <input
                    type="checkbox"
                    checked={localPreferences.quietHours.enabled}
                    onChange={() => {
                      setLocalPreferences({
                        ...localPreferences,
                        quietHours: {
                          ...localPreferences.quietHours,
                          enabled: !localPreferences.quietHours.enabled,
                        },
                      });
                    }}
                    className="h-4 w-4"
                  />
                </label>

                {localPreferences.quietHours.enabled && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-muted-foreground mb-1">
                        {t('notifications.quietStart')}
                      </label>
                      <input
                        type="time"
                        value={localPreferences.quietHours.start}
                        onChange={(e) => handleQuietHoursChange('start', e.target.value)}
                        className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-muted-foreground mb-1">
                        {t('notifications.quietEnd')}
                      </label>
                      <input
                        type="time"
                        value={localPreferences.quietHours.end}
                        onChange={(e) => handleQuietHoursChange('end', e.target.value)}
                        className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
                      />
                    </div>
                  </div>
                )}
              </section>
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-3 mt-6 pt-6 border-t border-border">
              <button
                onClick={() => setIsOpen(false)}
                className="h-10 px-4 rounded-md border border-input text-sm"
              >
                {t('notifications.cancel')}
              </button>
              <button
                onClick={handleSave}
                className="h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium"
              >
                {t('notifications.save')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
