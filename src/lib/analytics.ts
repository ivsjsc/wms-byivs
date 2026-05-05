// Analytics tracking system for WMS
import React, { useState, useCallback } from 'react';

export interface AnalyticsEvent {
  type: string;
  category: 'user' | 'product' | 'customer' | 'order' | 'inventory' | 'system';
  action: string;
  label?: string;
  value?: number;
  metadata?: Record<string, any>;
  timestamp: number;
  userId?: string;
  orgId?: string;
  sessionId: string;
}

export interface PerformanceMetric {
  name: string;
  value: number;
  unit: string;
  timestamp: number;
  tags?: Record<string, string>;
  userId?: string;
  orgId?: string;
}

export interface UsagePattern {
  userId: string;
  orgId: string;
  pattern: string;
  frequency: number;
  lastSeen: number;
  metadata?: Record<string, any>;
}

class AnalyticsService {
  private static instance: AnalyticsService;
  private events: AnalyticsEvent[] = [];
  private metrics: PerformanceMetric[] = [];
  private patterns: UsagePattern[] = [];
  private sessionId: string;
  private userId: string | null = null;
  private orgId: string | null = null;

  private constructor() {
    this.sessionId = this.generateSessionId();
    this.loadStoredData();
    this.startPeriodicSync();
  }

  public static getInstance(): AnalyticsService {
    if (!AnalyticsService.instance) {
      AnalyticsService.instance = new AnalyticsService();
    }
    return AnalyticsService.instance;
  }

  // Initialize user and organization
  public init(userId: string, orgId: string): void {
    this.userId = userId;
    this.orgId = orgId;
    this.trackEvent('user', 'session_start', 'User session started');
  }

  // Track custom events
  public trackEvent(
    category: AnalyticsEvent['category'],
    action: string,
    label?: string,
    value?: number,
    metadata?: Record<string, any>
  ): void {
    const event: AnalyticsEvent = {
      type: 'custom',
      category,
      action,
      label,
      value,
      metadata,
      timestamp: Date.now(),
      userId: this.userId || undefined,
      orgId: this.orgId || undefined,
      sessionId: this.sessionId
    };

    this.events.push(event);
    this.saveToStorage();
  }

  // Track performance metrics
  public trackMetric(
    name: string,
    value: number,
    unit: string = 'ms',
    tags?: Record<string, string>
  ): void {
    const metric: PerformanceMetric = {
      name,
      value,
      unit,
      timestamp: Date.now(),
      tags,
      userId: this.userId || undefined,
      orgId: this.orgId || undefined
    };

    this.metrics.push(metric);
    this.saveToStorage();
  }

  // Track user interactions
  public trackUserAction(action: string, label?: string, value?: number): void {
    this.trackEvent('user', action, label, value);
  }

  // Track product operations
  public trackProductAction(action: string, label?: string, value?: number, metadata?: Record<string, any>): void {
    this.trackEvent('product', action, label, value, metadata);
  }

  // Track customer operations
  public trackCustomerAction(action: string, label?: string, value?: number, metadata?: Record<string, any>): void {
    this.trackEvent('customer', action, label, value, metadata);
  }

  // Track order operations
  public trackOrderAction(action: string, label?: string, value?: number, metadata?: Record<string, any>): void {
    this.trackEvent('order', action, label, value, metadata);
  }

  // Track inventory operations
  public trackInventoryAction(action: string, label?: string, value?: number, metadata?: Record<string, any>): void {
    this.trackEvent('inventory', action, label, value, metadata);
  }

  // Track system events
  public trackSystemAction(action: string, label?: string, value?: number, metadata?: Record<string, any>): void {
    this.trackEvent('system', action, label, value, metadata);
  }

  // Track search patterns
  public trackSearch(category: 'product' | 'customer', query: string, resultCount: number, searchTime?: number): void {
    this.trackEvent(category, 'search', 'query_executed', undefined, {
      query,
      searchTime,
      category,
      resultCount
    });
  }

  // Track page views
  public trackPageView(page: string, title?: string): void {
    this.trackEvent('user', 'page_view', title || page, undefined, {
      page
    });
  }

  // Track errors
  public trackError(error: Error, context?: string, metadata?: Record<string, any>): void {
    this.trackEvent('system', 'error', error.message, undefined, {
      errorType: error.constructor.name,
      context,
      stack: error.stack,
      ...metadata
    });
  }

  // Track performance timing
  public trackTiming(name: string, startTime: number, endTime?: number, tags?: Record<string, string>): void {
    const duration = (endTime || Date.now()) - startTime;
    this.trackMetric(name, duration, 'ms', tags);
  }

  // Track usage patterns
  public trackUsagePattern(pattern: string, frequency: number = 1, metadata?: Record<string, any>): void {
    if (!this.userId || !this.orgId) return;

    const existingPattern = this.patterns.find(p => 
      p.userId === this.userId && 
      p.orgId === this.orgId && 
      p.pattern === pattern
    );

    if (existingPattern) {
      existingPattern.frequency += frequency;
      existingPattern.lastSeen = Date.now();
      if (metadata) {
        existingPattern.metadata = { ...existingPattern.metadata, ...metadata };
      }
    } else {
      const newPattern: UsagePattern = {
        userId: this.userId!,
        orgId: this.orgId!,
        pattern,
        frequency,
        lastSeen: Date.now(),
        metadata: metadata || {}
      };
      this.patterns.push(newPattern);
    }

    this.saveToStorage();
  }

  // Get analytics summary
  public getSummary(timeRange?: { start: Date; end: Date }) {
    const filteredEvents = timeRange 
      ? this.events.filter(e => e.timestamp >= timeRange.start.getTime() && e.timestamp <= timeRange.end.getTime())
      : this.events;

    const filteredMetrics = timeRange
      ? this.metrics.filter(m => m.timestamp >= timeRange.start.getTime() && m.timestamp <= timeRange.end.getTime())
      : this.metrics;

    return {
      events: {
        total: filteredEvents.length,
        byCategory: this.groupBy(filteredEvents, 'category'),
        byAction: this.groupBy(filteredEvents, 'action'),
        recent: filteredEvents.slice(-10)
      },
      metrics: {
        total: filteredMetrics.length,
        averages: this.calculateAverages(filteredMetrics),
        recent: filteredMetrics.slice(-20)
      },
      patterns: this.patterns.filter(p => 
        !timeRange || (p.lastSeen >= timeRange.start.getTime() && p.lastSeen <= timeRange.end.getTime())
      )
    };
  }

  // Export analytics data
  public exportData(format: 'json' | 'csv' = 'json'): string {
    const data = {
      events: this.events,
      metrics: this.metrics,
      patterns: this.patterns,
      exportedAt: new Date().toISOString(),
      sessionId: this.sessionId
    };

    if (format === 'json') {
      return JSON.stringify(data, null, 2);
    } else {
      // CSV format
      const headers = ['Type', 'Category', 'Action', 'Label', 'Value', 'Timestamp', 'UserId', 'OrgId', 'SessionId'];
      const rows = [
        headers.join(','),
        ...this.events.map(event => [
          event.type,
          event.category,
          event.action,
          event.label || '',
          event.value || '',
          new Date(event.timestamp).toISOString(),
          event.userId || '',
          event.orgId || '',
          event.sessionId
        ].join(','))
      ];
      return rows.join('\n');
    }
  }

  // Clear analytics data
  public clearData(): void {
    this.events = [];
    this.metrics = [];
    this.patterns = [];
    this.saveToStorage();
  }

  // Private methods
  private generateSessionId(): string {
    return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private saveToStorage(): void {
    try {
      const data = {
        events: this.events.slice(-1000), // Keep last 1000 events
        metrics: this.metrics.slice(-500), // Keep last 500 metrics
        patterns: this.patterns.slice(-200), // Keep last 200 patterns
        lastSync: Date.now()
      };

      localStorage.setItem('wms_analytics', JSON.stringify(data));
    } catch (error) {
      console.warn('Failed to save analytics data:', error);
    }
  }

  
  private loadStoredData(): void {
    try {
      const stored = localStorage.getItem('wms_analytics');
      if (stored) {
        const data = JSON.parse(stored);
        this.events = data.events || [];
        this.metrics = data.metrics || [];
        this.patterns = data.patterns || [];
      }
    } catch (error) {
      console.warn('Failed to load analytics data:', error);
    }
  }

  private startPeriodicSync(): void {
    // Sync to server every 5 minutes
    setInterval(() => {
      this.syncToServer();
    }, 5 * 60 * 1000);
  }

  private async syncToServer(): Promise<void> {
    try {
      // This would typically send to your analytics backend
      // For demo, we'll just log to console
      console.log('Analytics sync:', {
        eventsCount: this.events.length,
        metricsCount: this.metrics.length,
        patternsCount: this.patterns.length
      });
    } catch (error) {
      console.error('Failed to sync analytics:', error);
    }
  }

  private groupBy<T extends AnalyticsEvent>(items: T[], field: keyof T): Record<string, number> {
    return items.reduce((groups, item) => {
      const key = String(item[field]);
      groups[key] = (groups[key] || 0) + 1;
      return groups;
    }, {} as Record<string, number>);
  }

  private calculateAverages(metrics: PerformanceMetric[]): Record<string, number> {
    const grouped = metrics.reduce((groups, item) => {
      const key = String(item.name);
      groups[key] = (groups[key] || 0) + 1;
      return groups;
    }, {} as Record<string, number>);
    
    return Object.keys(grouped).reduce((averages, name) => {
      const values = metrics.filter(m => m.name === name).map(m => m.value);
      if (values.length > 0) {
        averages[name] = values.reduce((sum, val) => sum + val, 0) / values.length;
      }
      return averages;
    }, {} as Record<string, number>);
  }
}

// React hook for analytics
export function useAnalytics() {
  const analytics = AnalyticsService.getInstance();

  return {
    trackEvent: analytics.trackEvent.bind(analytics),
    trackMetric: analytics.trackMetric.bind(analytics),
    trackUserAction: analytics.trackUserAction.bind(analytics),
    trackProductAction: analytics.trackProductAction.bind(analytics),
    trackCustomerAction: analytics.trackCustomerAction.bind(analytics),
    trackOrderAction: analytics.trackOrderAction.bind(analytics),
    trackInventoryAction: analytics.trackInventoryAction.bind(analytics),
    trackSystemAction: analytics.trackSystemAction.bind(analytics),
    trackSearch: analytics.trackSearch.bind(analytics),
    trackPageView: analytics.trackPageView.bind(analytics),
    trackError: analytics.trackError.bind(analytics),
    trackTiming: analytics.trackTiming.bind(analytics),
    trackUsagePattern: analytics.trackUsagePattern.bind(analytics),
    getSummary: analytics.getSummary.bind(analytics),
    exportData: analytics.exportData.bind(analytics),
    clearData: analytics.clearData.bind(analytics),
    init: analytics.init.bind(analytics)
  };
}

// Performance monitoring hook
export function usePerformanceMonitor() {
  const [metrics, setMetrics] = useState<PerformanceMetric[]>([]);

  const addMetric = useCallback((name: string, value: number, unit: string = 'ms', tags?: Record<string, string>) => {
    const metric: PerformanceMetric = {
      name,
      value,
      unit,
      timestamp: Date.now(),
      tags
    };
    setMetrics(prev => [...prev.slice(-99), metric]); // Keep last 100 metrics
  }, []);

  const getMetricStats = useCallback((metricName: string) => {
    const filtered = metrics.filter(m => m.name === metricName);
    if (filtered.length === 0) return null;

    const values = filtered.map(m => m.value);
    return {
      count: values.length,
      min: Math.min(...values),
      max: Math.max(...values),
      avg: values.reduce((sum, val) => sum + val, 0) / values.length,
      latest: filtered[filtered.length - 1]
    };
  }, [metrics]);

  return {
    metrics,
    addMetric,
    getMetricStats,
    clearMetrics: () => setMetrics([])
  };
}

// Higher-order component for performance tracking
export function withPerformanceTracking<P extends object>(WrappedComponent: React.ComponentType<P>) {
  return function PerformanceTrackedComponent(props: P) {
    const startTime = Date.now();
    
    return React.createElement(WrappedComponent, props);
  };
}
