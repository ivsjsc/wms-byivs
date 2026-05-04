/**
 * Reporting and Analytics System
 * Comprehensive reporting for inventory aging, turnover, and loss analysis
 */

import { InventoryItem, Product, InventoryAging, StockTurnover } from '../types/wms';

export interface InventoryMetrics {
  totalProducts: number;
  totalInventoryValue: number;
  totalQuantity: number;
  lowStockItems: number;
  outOfStockItems: number;
  expiredItems: number;
  nearExpiryItems: number;
  turnoverRate: number;
  daysOfSupply: number;
}

export interface CategoryMetrics {
  category: string;
  totalProducts: number;
  totalValue: number;
  totalQuantity: number;
  lowStockCount: number;
  expiredCount: number;
  turnoverRate: number;
  profitMargin: number;
}

export interface WarehouseMetrics {
  warehouseId: string;
  warehouseName: string;
  totalValue: number;
  totalQuantity: number;
  utilizationRate: number;
  pickingEfficiency: number;
  accuracyRate: number;
}

export interface TimeSeriesData {
  date: string;
  value: number;
  change?: number;
  changePercent?: number;
}

export interface ReportConfiguration {
  dateRange: {
    start: Date;
    end: Date;
  };
  warehouses: string[];
  categories: string[];
  products: string[];
  includeZeroQuantity: boolean;
  groupBy: 'day' | 'week' | 'month' | 'quarter' | 'year';
}

/**
 * Calculate comprehensive inventory metrics
 */
export function calculateInventoryMetrics(
  inventory: InventoryItem[],
  products: Map<string, Product>,
  config: ReportConfiguration
): InventoryMetrics {
  const now = new Date();
  const productMap = Object.fromEntries(products);
  
  // Basic counts
  const totalProducts = new Set(inventory.map(item => item.sku)).size;
  let totalInventoryValue = 0;
  let totalQuantity = 0;
  let lowStockItems = 0;
  let outOfStockItems = 0;
  let expiredItems = 0;
  let nearExpiryItems = 0;

  // Calculate metrics for each inventory item
  for (const item of inventory) {
    const product = productMap[item.sku];
    if (!product) continue;

    const itemValue = item.quantity * (product.cost || 0);
    totalInventoryValue += itemValue;
    totalQuantity += item.quantity;

    // Stock status
    if (item.quantity <= 0) {
      outOfStockItems++;
    } else if (item.quantity <= (product.minStock || 10)) {
      lowStockItems++;
    }

    // Expiry status
    if (item.expiryDate) {
      const daysToExpiry = Math.floor((item.expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      if (daysToExpiry < 0) {
        expiredItems++;
      } else if (daysToExpiry <= 30) {
        nearExpiryItems++;
      }
    }
  }

  // Calculate turnover rate (simplified - would need historical data)
  const turnoverRate = calculateTurnoverRate(inventory, products, config);
  const daysOfSupply = turnoverRate > 0 ? 365 / turnoverRate : 0;

  return {
    totalProducts,
    totalInventoryValue,
    totalQuantity,
    lowStockItems,
    outOfStockItems,
    expiredItems,
    nearExpiryItems,
    turnoverRate,
    daysOfSupply
  };
}

/**
 * Calculate metrics by category
 */
export function calculateCategoryMetrics(
  inventory: InventoryItem[],
  products: Map<string, Product>,
  config: ReportConfiguration
): CategoryMetrics[] {
  const productMap = Object.fromEntries(products);
  const categoryMap = new Map<string, {
    products: Set<string>;
    totalValue: number;
    totalQuantity: number;
    lowStockCount: number;
    expiredCount: number;
    totalCost: number;
    totalRevenue: number;
  }>();

  // Group by category
  for (const item of inventory) {
    const product = productMap[item.sku];
    if (!product) continue;

    const category = product.category || 'Uncategorized';
    
    if (!categoryMap.has(category)) {
      categoryMap.set(category, {
        products: new Set(),
        totalValue: 0,
        totalQuantity: 0,
        lowStockCount: 0,
        expiredCount: 0,
        totalCost: 0,
        totalRevenue: 0
      });
    }

    const categoryData = categoryMap.get(category)!;
    categoryData.products.add(item.sku);
    
    const itemValue = item.quantity * (product.cost || 0);
    categoryData.totalValue += itemValue;
    categoryData.totalQuantity += item.quantity;
    categoryData.totalCost += item.quantity * (product.cost || 0);
    categoryData.totalRevenue += item.quantity * (product.price || 0);

    // Stock status
    if (item.quantity <= (product.minStock || 10)) {
      categoryData.lowStockCount++;
    }

    // Expiry status
    if (item.expiryDate && item.expiryDate < new Date()) {
      categoryData.expiredCount++;
    }
  }

  // Convert to metrics array
  return Array.from(categoryMap.entries()).map(([category, data]) => ({
    category,
    totalProducts: data.products.size,
    totalValue: data.totalValue,
    totalQuantity: data.totalQuantity,
    lowStockCount: data.lowStockCount,
    expiredCount: data.expiredCount,
    turnoverRate: calculateTurnoverRate(
      inventory.filter(item => productMap[item.sku]?.category === category),
      products,
      config
    ),
    profitMargin: data.totalRevenue > 0 ? ((data.totalRevenue - data.totalCost) / data.totalRevenue) * 100 : 0
  }));
}

/**
 * Generate inventory aging report
 */
export function generateInventoryAgingReport(
  inventory: InventoryItem[],
  products: Map<string, Product>,
  config: ReportConfiguration
): InventoryAging[] {
  const productMap = Object.fromEntries(products);
  const agingReport: InventoryAging[] = [];
  const now = new Date();

  for (const item of inventory) {
    const product = productMap[item.sku];
    if (!product || item.quantity <= 0) continue;

    // Calculate age in days
    const createdDate = item.createdAt || item.manufactureDate || now;
    const ageDays = Math.floor((now.getTime() - createdDate.getTime()) / (1000 * 60 * 60 * 24));
    
    // Calculate days to expiry if applicable
    let daysToExpiry: number | undefined;
    if (item.expiryDate) {
      daysToExpiry = Math.floor((item.expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    }

    const value = item.quantity * (product.cost || 0);

    agingReport.push({
      sku: item.sku,
      warehouseId: item.warehouseId,
      locationId: item.locationId,
      lot: item.lot,
      quantity: item.quantity,
      ageDays,
      expiryDate: item.expiryDate,
      daysToExpiry,
      value,
      category: product.category || 'Uncategorized'
    });
  }

  // Sort by age (oldest first)
  return agingReport.sort((a, b) => b.ageDays - a.ageDays);
}

/**
 * Generate stock turnover analysis
 */
export function generateStockTurnoverAnalysis(
  inventory: InventoryItem[],
  products: Map<string, Product>,
  salesData: any[], // Would need historical sales data
  config: ReportConfiguration
): StockTurnover[] {
  const productMap = Object.fromEntries(products);
  const turnoverAnalysis: StockTurnover[] = [];

  // Group by period (based on config.groupBy)
  const periods = generatePeriods(config.dateRange.start, config.dateRange.end, config.groupBy);

  for (const period of periods) {
    // Calculate opening and closing stock for this period
    const openingStock = calculatePeriodStock(inventory, products, period.start, 'opening');
    const closingStock = calculatePeriodStock(inventory, products, period.end, 'closing');
    
    // Calculate quantity sold in this period (from sales data)
    const quantitySold = calculatePeriodSales(salesData, period.start, period.end);

    for (const sku of new Set([...openingStock.keys(), ...closingStock.keys()])) {
      const opening = openingStock.get(sku) || 0;
      const closing = closingStock.get(sku) || 0;
      const sold = quantitySold.get(sku) || 0;
      
      const product = productMap[sku];
      if (!product) continue;

      const averageStock = (opening + closing) / 2;
      const turnoverRatio = averageStock > 0 ? sold / averageStock : 0;
      const daysOfSupply = turnoverRatio > 0 ? (period.duration / turnoverRatio) : 0;
      const value = closing * (product.cost || 0);

      turnoverAnalysis.push({
        sku,
        period: period.key,
        openingStock: opening,
        closingStock: closing,
        quantitySold: sold,
        turnoverRatio,
        daysOfSupply,
        value
      });
    }
  }

  return turnoverAnalysis;
}

/**
 * Generate loss report due to expiry
 */
export function generateLossReport(
  inventory: InventoryItem[],
  products: Map<string, Product>,
  disposalRecords: any[], // Disposal records for expired items
  config: ReportConfiguration
): {
  totalLoss: number;
  lossByCategory: Record<string, number>;
  lossByReason: Record<string, number>;
  trendData: TimeSeriesData[];
  recommendations: string[];
} {
  const productMap = Object.fromEntries(products);
  const now = new Date();
  
  // Calculate current expired inventory value
  let totalLoss = 0;
  const lossByCategory: Record<string, number> = {};
  const lossByReason: Record<string, number> = {};

  // Current expired inventory
  for (const item of inventory) {
    if (item.expiryDate && item.expiryDate < now) {
      const product = productMap[item.sku];
      if (!product) continue;

      const lossValue = item.quantity * (product.cost || 0);
      totalLoss += lossValue;

      const category = product.category || 'Uncategorized';
      lossByCategory[category] = (lossByCategory[category] || 0) + lossValue;
      lossByReason['expired'] = (lossByReason['expired'] || 0) + lossValue;
    }
  }

  // Add disposal records
  for (const disposal of disposalRecords) {
    if (disposal.status === 'completed') {
      totalLoss += disposal.totalValue;
      
      for (const disposalItem of disposal.items) {
        const product = productMap[disposalItem.sku];
        if (!product) continue;

        const category = product.category || 'Uncategorized';
        lossByCategory[category] = (lossByCategory[category] || 0) + disposalItem.totalValue;
        lossByReason[disposal.reason] = (lossByReason[disposal.reason] || 0) + disposalItem.totalValue;
      }
    }
  }

  // Generate trend data (simplified - would need historical data)
  const trendData = generateLossTrend(disposalRecords, config);

  // Generate recommendations
  const recommendations = generateLossRecommendations(lossByCategory, lossByReason, inventory, products);

  return {
    totalLoss,
    lossByCategory,
    lossByReason,
    trendData,
    recommendations
  };
}

/**
 * Generate warehouse performance metrics
 */
export function generateWarehouseMetrics(
  inventory: InventoryItem[],
  products: Map<string, Product>,
  warehouses: any[],
  transactions: any[], // Picking, receiving, etc.
  config: ReportConfiguration
): WarehouseMetrics[] {
  const productMap = Object.fromEntries(products);
  const warehouseMap = new Map(warehouses.map(w => [w.id, w]));

  return warehouses.map(warehouse => {
    const warehouseInventory = inventory.filter(item => item.warehouseId === warehouse.id);
    const warehouseTransactions = transactions.filter(tx => tx.warehouseId === warehouse.id);

    // Calculate basic metrics
    let totalValue = 0;
    let totalQuantity = 0;

    for (const item of warehouseInventory) {
      const product = productMap[item.sku];
      if (!product) continue;

      totalValue += item.quantity * (product.cost || 0);
      totalQuantity += item.quantity;
    }

    // Calculate utilization rate
    const totalCapacity = warehouse.totalCapacity || 1000; // Would come from warehouse data
    const utilizationRate = totalCapacity > 0 ? (totalQuantity / totalCapacity) * 100 : 0;

    // Calculate picking efficiency (orders per hour)
    const pickingTransactions = warehouseTransactions.filter(tx => tx.type === 'picking');
    const pickingHours = pickingTransactions.length > 0 
      ? pickingTransactions.reduce((sum, tx) => sum + (tx.duration || 1), 0) / 60 
      : 1;
    const pickingEfficiency = pickingHours > 0 ? pickingTransactions.length / pickingHours : 0;

    // Calculate accuracy rate
    const accurateTransactions = pickingTransactions.filter(tx => tx.accurate !== false).length;
    const accuracyRate = pickingTransactions.length > 0 ? (accurateTransactions / pickingTransactions.length) * 100 : 100;

    return {
      warehouseId: warehouse.id,
      warehouseName: warehouse.name,
      totalValue,
      totalQuantity,
      utilizationRate,
      pickingEfficiency,
      accuracyRate
    };
  });
}

// Helper functions

function calculateTurnoverRate(
  inventory: InventoryItem[],
  products: Map<string, Product>,
  config: ReportConfiguration
): number {
  // Simplified turnover calculation
  // In reality, this would use historical sales data
  const totalInventory = inventory.reduce((sum, item) => sum + item.quantity, 0);
  const daysInRange = Math.floor((config.dateRange.end.getTime() - config.dateRange.start.getTime()) / (1000 * 60 * 60 * 24));
  
  // Assume average daily sales based on inventory and typical turnover
  return totalInventory > 0 && daysInRange > 0 ? (totalInventory / daysInRange) * 0.1 : 0;
}

function generatePeriods(start: Date, end: Date, groupBy: string): Array<{ key: string; start: Date; end: Date; duration: number }> {
  const periods = [];
  const current = new Date(start);

  while (current < end) {
    let periodStart = new Date(current);
    let periodEnd: Date;
    let duration: number;

    switch (groupBy) {
      case 'day':
        periodEnd = new Date(current);
        periodEnd.setDate(periodEnd.getDate() + 1);
        duration = 1;
        break;
      case 'week':
        periodEnd = new Date(current);
        periodEnd.setDate(periodEnd.getDate() + 7);
        duration = 7;
        break;
      case 'month':
        periodEnd = new Date(current);
        periodEnd.setMonth(periodEnd.getMonth() + 1);
        duration = 30;
        break;
      case 'quarter':
        periodEnd = new Date(current);
        periodEnd.setMonth(periodEnd.getMonth() + 3);
        duration = 90;
        break;
      case 'year':
        periodEnd = new Date(current);
        periodEnd.setFullYear(periodEnd.getFullYear() + 1);
        duration = 365;
        break;
      default:
        periodEnd = new Date(current);
        periodEnd.setDate(periodEnd.getDate() + 1);
        duration = 1;
    }

    if (periodEnd > end) {
      periodEnd = new Date(end);
    }

    periods.push({
      key: periodStart.toISOString().split('T')[0],
      start: periodStart,
      end: periodEnd,
      duration
    });

    current.setTime(periodEnd.getTime());
  }

  return periods;
}

function calculatePeriodStock(
  inventory: InventoryItem[],
  products: Map<string, Product>,
  date: Date,
  type: 'opening' | 'closing'
): Map<string, number> {
  const stockMap = new Map<string, number>();
  
  // Simplified - in reality would need historical inventory snapshots
  for (const item of inventory) {
    const itemDate = item.createdAt || new Date();
    if ((type === 'opening' && itemDate <= date) || (type === 'closing' && itemDate <= date)) {
      stockMap.set(item.sku, (stockMap.get(item.sku) || 0) + item.quantity);
    }
  }

  return stockMap;
}

function calculatePeriodSales(salesData: any[], startDate: Date, endDate: Date): Map<string, number> {
  const salesMap = new Map<string, number>();
  
  for (const sale of salesData) {
    const saleDate = new Date(sale.date);
    if (saleDate >= startDate && saleDate <= endDate) {
      salesMap.set(sale.sku, (salesMap.get(sale.sku) || 0) + sale.quantity);
    }
  }

  return salesMap;
}

function generateLossTrend(disposalRecords: any[], config: ReportConfiguration): TimeSeriesData[] {
  // Generate monthly loss trend
  const monthlyLoss = new Map<string, number>();
  
  for (const disposal of disposalRecords) {
    if (disposal.status === 'completed' && disposal.disposalDate) {
      const month = new Date(disposal.disposalDate).toISOString().substring(0, 7);
      monthlyLoss.set(month, (monthlyLoss.get(month) || 0) + disposal.totalValue);
    }
  }

  return Array.from(monthlyLoss.entries())
    .map(([date, value]) => ({ date, value }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

function generateLossRecommendations(
  lossByCategory: Record<string, number>,
  lossByReason: Record<string, number>,
  inventory: InventoryItem[],
  products: Map<string, Product>
): string[] {
  const recommendations: string[] = [];

  // Category-specific recommendations
  const totalLoss = Object.values(lossByCategory).reduce((sum, loss) => sum + loss, 0);
  for (const [category, loss] of Object.entries(lossByCategory)) {
    const percentage = totalLoss > 0 ? (loss / totalLoss) * 100 : 0;
    if (percentage > 30) {
      recommendations.push(`${category}: High loss concentration (${percentage.toFixed(1)}%). Review ordering patterns and shelf life.`);
    }
  }

  // Reason-specific recommendations
  if (lossByReason['expired'] > 0) {
    recommendations.push('Implement FEFO (First-Expired, First-Out) picking strategy to reduce expired losses');
  }

  // General recommendations
  const expiredItems = inventory.filter(item => item.expiryDate && item.expiryDate < new Date());
  if (expiredItems.length > 0) {
    recommendations.push(`${expiredItems.length} items currently expired - process disposals promptly`);
  }

  const nearExpiryItems = inventory.filter(item => {
    if (!item.expiryDate) return false;
    const daysToExpiry = Math.floor((item.expiryDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    return daysToExpiry > 0 && daysToExpiry <= 30;
  });

  if (nearExpiryItems.length > 0) {
    recommendations.push(`${nearExpiryItems.length} items expiring within 30 days - consider promotional activities`);
  }

  return recommendations;
}

/**
 * Export data to various formats
 */
export function exportToCSV(data: any[], filename: string): void {
  const headers = Object.keys(data[0] || {});
  const csvContent = [
    headers.join(','),
    ...data.map(row => headers.map(header => `"${row[header] || ''}"`).join(','))
  ].join('\n');

  downloadFile(csvContent, filename, 'text/csv');
}

export function exportToJSON(data: any, filename: string): void {
  const jsonContent = JSON.stringify(data, null, 2);
  downloadFile(jsonContent, filename, 'application/json');
}

function downloadFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
