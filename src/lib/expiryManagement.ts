/**
 * Expiry Management System
 * Handles expiry tracking, alerts, and automated workflows for expired inventory
 */

import { InventoryItem, ExpiryAlert, ExpiryAlertType, AlertStatus, DisposalRecord, DisposalType, DisposalStatus } from '../types/wms';

export interface ExpiryConfig {
  alertThresholds: {
    expired: number;      // 0 days
    nearExpiry30: number; // 30 days
    nearExpiry60: number; // 60 days
    nearExpiry90: number; // 90 days
  };
  autoQuarantine: boolean;
  autoDisposal: boolean;
  disposalApprovalRequired: boolean;
  notificationRecipients: string[];
}

export interface ExpiryAnalysis {
  totalItems: number;
  expiredItems: number;
  nearExpiryItems: {
    within30Days: number;
    within60Days: number;
    within90Days: number;
  };
  totalValue: number;
  expiredValue: number;
  riskValue: number;
  categories: Record<string, ExpiryCategoryAnalysis>;
}

export interface ExpiryCategoryAnalysis {
  totalItems: number;
  expiredItems: number;
  nearExpiryItems: number;
  totalValue: number;
  expiredValue: number;
  riskPercentage: number;
}

/**
 * Compute expiry status and alerts for inventory items
 */
export function computeExpiryAlerts(
  inventory: InventoryItem[],
  config: ExpiryConfig
): ExpiryAlert[] {
  const alerts: ExpiryAlert[] = [];
  const now = new Date();

  for (const item of inventory) {
    if (!item.expiryDate || item.quantity <= 0) continue;

    const daysToExpiry = Math.floor((item.expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    let alertType: ExpiryAlertType | null = null;

    // Determine alert type based on days to expiry
    if (daysToExpiry < 0) {
      alertType = ExpiryAlertType.EXPIRED;
    } else if (daysToExpiry <= config.alertThresholds.nearExpiry30) {
      alertType = ExpiryAlertType.NEAR_EXPIRY_30;
    } else if (daysToExpiry <= config.alertThresholds.nearExpiry60) {
      alertType = ExpiryAlertType.NEAR_EXPIRY_60;
    } else if (daysToExpiry <= config.alertThresholds.nearExpiry90) {
      alertType = ExpiryAlertType.NEAR_EXPIRY_90;
    }

    if (alertType) {
      alerts.push({
        id: `alert-${item.id}-${Date.now()}`,
        sku: item.sku,
        warehouseId: item.warehouseId,
        locationId: item.locationId,
        lot: item.lot,
        quantity: item.quantity,
        expiryDate: item.expiryDate,
        alertType,
        daysToExpiry: Math.max(0, daysToExpiry),
        status: AlertStatus.ACTIVE,
        actionRequired: getRecommendedAction(alertType, daysToExpiry),
        createdAt: now
      });
    }
  }

  return alerts;
}

/**
 * Get recommended action based on expiry alert type
 */
function getRecommendedAction(alertType: ExpiryAlertType, daysToExpiry: number): string {
  switch (alertType) {
    case ExpiryAlertType.EXPIRED:
      return 'IMMEDIATE: Remove from inventory and initiate disposal process';
    
    case ExpiryAlertType.NEAR_EXPIRY_30:
      return 'URGENT: Prioritize for immediate sale or use';
    
    case ExpiryAlertType.NEAR_EXPIRY_60:
      return 'HIGH: Consider discount promotion or expedited selling';
    
    case ExpiryAlertType.NEAR_EXPIRY_90:
      return 'MEDIUM: Monitor closely and plan for potential promotion';
    
    default:
      return 'Monitor expiry date';
  }
}

/**
 * Analyze expiry situation across inventory
 */
export function analyzeExpirySituation(
  inventory: InventoryItem[],
  productMap: Record<string, { category?: string; cost?: number }>
): ExpiryAnalysis {
  const now = new Date();
  const analysis: ExpiryAnalysis = {
    totalItems: 0,
    expiredItems: 0,
    nearExpiryItems: {
      within30Days: 0,
      within60Days: 0,
      within90Days: 0
    },
    totalValue: 0,
    expiredValue: 0,
    riskValue: 0,
    categories: {}
  };

  for (const item of inventory) {
    if (!item.expiryDate || item.quantity <= 0) continue;

    const product = productMap[item.sku];
    const category = product?.category || 'Uncategorized';
    const unitCost = product?.cost || 0;
    const itemValue = item.quantity * unitCost;

    // Initialize category if not exists
    if (!analysis.categories[category]) {
      analysis.categories[category] = {
        totalItems: 0,
        expiredItems: 0,
        nearExpiryItems: 0,
        totalValue: 0,
        expiredValue: 0,
        riskPercentage: 0
      };
    }

    const daysToExpiry = Math.floor((item.expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

    // Update overall analysis
    analysis.totalItems += item.quantity;
    analysis.totalValue += itemValue;

    // Update category analysis
    analysis.categories[category].totalItems += item.quantity;
    analysis.categories[category].totalValue += itemValue;

    if (daysToExpiry < 0) {
      analysis.expiredItems += item.quantity;
      analysis.expiredValue += itemValue;
      analysis.categories[category].expiredItems += item.quantity;
      analysis.categories[category].expiredValue += itemValue;
    } else if (daysToExpiry <= 30) {
      analysis.nearExpiryItems.within30Days += item.quantity;
      analysis.riskValue += itemValue;
      analysis.categories[category].nearExpiryItems += item.quantity;
    } else if (daysToExpiry <= 60) {
      analysis.nearExpiryItems.within60Days += item.quantity;
      analysis.riskValue += itemValue * 0.7; // Weighted risk
      analysis.categories[category].nearExpiryItems += item.quantity;
    } else if (daysToExpiry <= 90) {
      analysis.nearExpiryItems.within90Days += item.quantity;
      analysis.riskValue += itemValue * 0.4; // Lower weighted risk
      analysis.categories[category].nearExpiryItems += item.quantity;
    }
  }

  // Calculate risk percentages for categories
  for (const category of Object.keys(analysis.categories)) {
    const catAnalysis = analysis.categories[category];
    const riskItems = catAnalysis.expiredItems + catAnalysis.nearExpiryItems;
    catAnalysis.riskPercentage = catAnalysis.totalItems > 0 
      ? (riskItems / catAnalysis.totalItems) * 100 
      : 0;
  }

  return analysis;
}

/**
 * Generate disposal recommendations for expired inventory
 */
export function generateDisposalRecommendations(
  expiredInventory: InventoryItem[],
  productMap: Record<string, { category?: string; cost?: number; supplierIds?: string[] }>
): DisposalRecord[] {
  const disposalRecords: DisposalRecord[] = [];
  const now = new Date();

  // Group by disposal type and supplier
  const groupedItems = expiredInventory.reduce((groups, item) => {
    const product = productMap[item.sku];
    const disposalType = determineDisposalType(item, product);
    const supplierId = product?.supplierIds?.[0] || 'unknown';

    if (!groups[disposalType]) {
      groups[disposalType] = {};
    }
    if (!groups[disposalType][supplierId]) {
      groups[disposalType][supplierId] = [];
    }
    groups[disposalType][supplierId].push(item);
    return groups;
  }, {} as Record<DisposalType, Record<string, InventoryItem[]>>);

  // Create disposal records
  for (const [disposalType, supplierGroups] of Object.entries(groupedItems)) {
    for (const [supplierId, items] of Object.entries(supplierGroups)) {
      const totalValue = items.reduce((sum, item) => {
        const product = productMap[item.sku];
        return sum + (item.quantity * (product?.cost || 0));
      }, 0);

      disposalRecords.push({
        id: `disposal-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        type: disposalType as DisposalType,
        status: DisposalStatus.PENDING,
        items: items.map(item => ({
          id: `${item.id}-item`,
          recordId: '', // Will be set after record creation
          sku: item.sku,
          quantity: item.quantity,
          lot: item.lot,
          serial: item.serial,
          expiryDate: item.expiryDate,
          reason: generateDisposalReason(disposalType as DisposalType, item),
          unitValue: productMap[item.sku]?.cost || 0,
          totalValue: item.quantity * (productMap[item.sku]?.cost || 0),
          locationId: item.locationId
        })),
        reason: getDisposalTypeDescription(disposalType as DisposalType),
        approvalRequired: disposalType !== DisposalType.OBSOLETE, // Obsolete items may not need approval
        totalValue,
        documents: [],
        createdAt: now,
        createdById: 'system'
      });
    }
  }

  return disposalRecords;
}

/**
 * Determine appropriate disposal type for an item
 */
function determineDisposalType(item: InventoryItem, product?: any): DisposalType {
  const now = new Date();
  const daysExpired = Math.floor((now.getTime() - (item.expiryDate?.getTime() || 0)) / (1000 * 60 * 60 * 24));

  if (item.expiryDate && item.expiryDate < now) {
    if (daysExpired <= 30) {
      return DisposalType.EXPIRED;
    } else if (daysExpired <= 90) {
      return DisposalType.EXPIRED;
    }
  }

  if (item.status === 'DAMAGED') {
    return DisposalType.DAMAGED;
  }

  if (item.status === 'QUALITY_HOLD') {
    return DisposalType.QUALITY_FAILURE;
  }

  // Default to expired if has expiry date and is past
  if (item.expiryDate && item.expiryDate < now) {
    return DisposalType.EXPIRED;
  }

  return DisposalType.OBSOLETE;
}

/**
 * Generate specific disposal reason for an item
 */
function generateDisposalReason(disposalType: DisposalType, item: InventoryItem): string {
  switch (disposalType) {
    case DisposalType.EXPIRED:
      const daysExpired = item.expiryDate 
        ? Math.floor((Date.now() - item.expiryDate.getTime()) / (1000 * 60 * 60 * 24))
        : 0;
      return `Expired ${daysExpired} days ago on ${item.expiryDate?.toLocaleDateString()}`;
    
    case DisposalType.DAMAGED:
      return 'Damaged during handling or storage';
    
    case DisposalType.DEFECTIVE:
      return 'Product defect identified during quality check';
    
    case DisposalType.RECALL:
      return 'Subject to manufacturer recall';
    
    case DisposalType.OBSOLETE:
      return 'Product discontinued or obsolete';
    
    case DisposalType.QUALITY_FAILURE:
      return 'Failed quality control inspection';
    
    default:
      return 'Other disposal reason';
  }
}

/**
 * Get description for disposal type
 */
function getDisposalTypeDescription(disposalType: DisposalType): string {
  switch (disposalType) {
    case DisposalType.EXPIRED:
      return 'Items past their expiry date';
    
    case DisposalType.DAMAGED:
      return 'Items damaged during storage or handling';
    
    case DisposalType.DEFECTIVE:
      return 'Defective products identified during quality checks';
    
    case DisposalType.RECALL:
      return 'Items subject to manufacturer or regulatory recall';
    
    case DisposalType.OBSOLETE:
      return 'Discontinued or obsolete products';
    
    case DisposalType.QUALITY_FAILURE:
      return 'Items that failed quality control standards';
    
    default:
      return 'Other disposal reasons';
  }
}

/**
 * Calculate financial impact of expired inventory
 */
export function calculateExpiryFinancialImpact(
  expiredInventory: InventoryItem[],
  productMap: Record<string, { cost?: number; price?: number; category?: string }>
): {
  totalCost: number;
  totalRevenueLoss: number;
  grossMarginLoss: number;
  impactByCategory: Record<string, {
    cost: number;
    revenueLoss: number;
    marginLoss: number;
    items: number;
  }>;
} {
  const impact = {
    totalCost: 0,
    totalRevenueLoss: 0,
    grossMarginLoss: 0,
    impactByCategory: {} as Record<string, {
      cost: number;
      revenueLoss: number;
      marginLoss: number;
      items: number;
    }>
  };

  for (const item of expiredInventory) {
    if (item.quantity <= 0) continue;

    const product = productMap[item.sku];
    const category = product?.category || 'Uncategorized';
    const unitCost = product?.cost || 0;
    const unitPrice = product?.price || 0;
    const itemCost = item.quantity * unitCost;
    const itemRevenueLoss = item.quantity * unitPrice;
    const itemMarginLoss = itemRevenueLoss - itemCost;

    // Update totals
    impact.totalCost += itemCost;
    impact.totalRevenueLoss += itemRevenueLoss;
    impact.grossMarginLoss += itemMarginLoss;

    // Update category breakdown
    if (!impact.impactByCategory[category]) {
      impact.impactByCategory[category] = {
        cost: 0,
        revenueLoss: 0,
        marginLoss: 0,
        items: 0
      };
    }

    impact.impactByCategory[category].cost += itemCost;
    impact.impactByCategory[category].revenueLoss += itemRevenueLoss;
    impact.impactByCategory[category].marginLoss += itemMarginLoss;
    impact.impactByCategory[category].items += item.quantity;
  }

  return impact;
}

/**
 * Generate expiry prevention recommendations
 */
export function generatePreventionRecommendations(
  analysis: ExpiryAnalysis,
  inventory: InventoryItem[]
): string[] {
  const recommendations: string[] = [];

  // High-level recommendations
  if (analysis.expiredItems > 0) {
    recommendations.push(`Implement FEFO (First-Expired, First-Out) picking strategy to reduce expired items`);
  }

  if (analysis.nearExpiryItems.within30Days > 0) {
    recommendations.push(`Create promotional campaigns for ${analysis.nearExpiryItems.within30Days} items expiring within 30 days`);
  }

  // Category-specific recommendations
  for (const [category, catAnalysis] of Object.entries(analysis.categories)) {
    if (catAnalysis.riskPercentage > 20) {
      recommendations.push(`${category}: Reduce order quantities or improve demand forecasting (${catAnalysis.riskPercentage.toFixed(1)}% at risk)`);
    }

    if (catAnalysis.expiredItems > 0) {
      recommendations.push(`${category}: Review supplier relationships and delivery schedules`);
    }
  }

  // Operational recommendations
  const slowMovingItems = inventory.filter(item => {
    // Items older than 90 days with low turnover
    const daysInInventory = item.createdAt 
      ? Math.floor((Date.now() - item.createdAt.getTime()) / (1000 * 60 * 60 * 24))
      : 0;
    return daysInInventory > 90 && item.quantity > 0;
  });

  if (slowMovingItems.length > 0) {
    recommendations.push(`Review ${slowMovingItems.length} slow-moving items for potential clearance or re-allocation`);
  }

  return recommendations;
}

/**
 * Default expiry configuration
 */
export const DEFAULT_EXPIRY_CONFIG: ExpiryConfig = {
  alertThresholds: {
    expired: 0,
    nearExpiry30: 30,
    nearExpiry60: 60,
    nearExpiry90: 90
  },
  autoQuarantine: true,
  autoDisposal: false,
  disposalApprovalRequired: true,
  notificationRecipients: ['warehouse-manager', 'quality-control']
};
