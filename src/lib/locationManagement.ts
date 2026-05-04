/**
 * Advanced Location Management System
 * Handles warehouse zones, shelves, bins, and space optimization
 */

import { Warehouse, Zone, Shelf, Bin, InventoryItem, Product } from '../types/wms';

export interface LocationCapacity {
  totalCapacity: number;
  usedCapacity: number;
  availableCapacity: number;
  utilizationPercentage: number;
  weightUtilization: number;
  volumeUtilization: number;
}

export interface LocationRecommendation {
  locationId: string;
  locationPath: string;
  score: number;
  reasons: string[];
  warnings: string[];
  capacityInfo: LocationCapacity;
}

export interface SpaceOptimizationResult {
  totalItems: number;
  optimizedLocations: string[];
  freedCapacity: number;
  recommendations: LocationRecommendation[];
  consolidationOpportunities: ConsolidationOpportunity[];
}

export interface ConsolidationOpportunity {
  sourceLocations: string[];
  targetLocation: string;
  itemsToMove: Array<{
    sku: string;
    quantity: number;
    currentLocation: string;
  }>;
  freedCapacity: number;
  moveComplexity: 'LOW' | 'MEDIUM' | 'HIGH';
}

export interface LocationPath {
  warehouseId: string;
  warehouseName: string;
  zoneId: string;
  zoneName: string;
  shelfId: string;
  shelfName: string;
  binId: string;
  binName: string;
  fullPath: string;
}

/**
 * Calculate location capacity and utilization
 */
export function calculateLocationCapacity(
  bin: Bin,
  inventoryItems: InventoryItem[]
): LocationCapacity {
  const itemsInBin = inventoryItems.filter(item => item.locationId === bin.id);
  
  const usedCapacity = itemsInBin.reduce((sum, item) => {
    // This would need product dimensions for accurate calculation
    // For now, use quantity as a proxy
    return sum + item.quantity;
  }, 0);

  const totalCapacity = bin.capacity;
  const availableCapacity = Math.max(0, totalCapacity - usedCapacity);
  const utilizationPercentage = totalCapacity > 0 ? (usedCapacity / totalCapacity) * 100 : 0;

  // Calculate weight utilization
  const currentWeight = itemsInBin.reduce((sum, item) => {
    // This would need product weight data
    return sum + item.quantity; // Placeholder
  }, 0);
  const weightUtilization = bin.weightLimit > 0 ? (currentWeight / bin.weightLimit) * 100 : 0;

  // Calculate volume utilization (simplified)
  const volumeUtilization = utilizationPercentage; // Placeholder

  return {
    totalCapacity,
    usedCapacity,
    availableCapacity,
    utilizationPercentage,
    weightUtilization,
    volumeUtilization
  };
}

/**
 * Get full location path for a bin
 */
export function getLocationPath(
  bin: Bin,
  shelf: Shelf,
  zone: Zone,
  warehouse: Warehouse
): LocationPath {
  const fullPath = `${warehouse.name} > ${zone.name} > ${shelf.name} > ${bin.name}`;

  return {
    warehouseId: warehouse.id,
    warehouseName: warehouse.name,
    zoneId: zone.id,
    zoneName: zone.name,
    shelfId: shelf.id,
    shelfName: shelf.name,
    binId: bin.id,
    binName: bin.name,
    fullPath
  };
}

/**
 * Find optimal storage location for a product
 */
export function findOptimalLocation(
  product: Product,
  quantity: number,
  warehouse: Warehouse,
  inventory: InventoryItem[],
  existingLocations: Map<string, { bin: Bin; shelf: Shelf; zone: Zone }>
): LocationRecommendation[] {
  const recommendations: LocationRecommendation[] = [];
  const productRequirements = product.storageRequirements || {};

  // Filter locations that can accommodate the product
  const suitableLocations = Array.from(existingLocations.entries()).filter(([_, { bin, zone }]) => {
    // Check capacity
    if (bin.capacity < quantity) return false;

    // Check weight limit
    if (bin.weightLimit && product.weight && quantity * product.weight > bin.weightLimit) {
      return false;
    }

    // Check category restrictions
    if (bin.allowedProductCategories && !bin.allowedProductCategories.includes(product.category)) {
      return false;
    }

    // Check mixed product policy
    const itemsInBin = inventory.filter(item => item.locationId === bin.id);
    if (itemsInBin.length > 0 && !bin.isMixedProductAllowed) {
      return false;
    }

    // Check storage requirements
    if (productRequirements.temperature) {
      if (!zone.temperatureRange || 
          zone.temperatureRange.min > productRequirements.temperature.max ||
          zone.temperatureRange.max < productRequirements.temperature.min) {
        return false;
      }
    }

    if (productRequirements.humidity) {
      if (!warehouse.humidityRange ||
          warehouse.humidityRange.min > productRequirements.humidity.max ||
          warehouse.humidityRange.max < productRequirements.humidity.min) {
        return false;
      }
    }

    // Check hazardous material restrictions
    if (productRequirements.hazardous && zone.restrictions?.includes('hazardous') === false) {
      return false;
    }

    return true;
  });

  // Score each location
  for (const [locationId, { bin, shelf, zone }] of suitableLocations) {
    const capacityInfo = calculateLocationCapacity(bin, inventory);
    const score = calculateLocationScore(product, quantity, bin, shelf, zone, capacityInfo, inventory);
    
    const reasons = generateLocationReasons(product, quantity, bin, shelf, zone, score);
    const warnings = generateLocationWarnings(product, quantity, bin, shelf, zone, capacityInfo);

    recommendations.push({
      locationId,
      locationPath: getLocationPath(bin, shelf, zone, warehouse).fullPath,
      score,
      reasons,
      warnings,
      capacityInfo
    });
  }

  // Sort by score (highest first)
  return recommendations.sort((a, b) => b.score - a.score);
}

/**
 * Calculate location score for optimization
 */
function calculateLocationScore(
  product: Product,
  quantity: number,
  bin: Bin,
  shelf: Shelf,
  zone: Zone,
  capacityInfo: LocationCapacity,
  inventory: InventoryItem[]
): number {
  let score = 100; // Start with perfect score

  // Capacity utilization penalty (prefer 70-90% utilization)
  if (capacityInfo.utilizationPercentage < 70) {
    score -= (70 - capacityInfo.utilizationPercentage) * 0.5;
  } else if (capacityInfo.utilizationPercentage > 90) {
    score -= (capacityInfo.utilizationPercentage - 90) * 2;
  }

  // Accessibility bonus
  switch (zone.accessibility) {
    case 'EASY':
      score += 10;
      break;
    case 'MODERATE':
      score += 5;
      break;
    case 'DIFFICULT':
      score -= 5;
      break;
    case 'RESTRICTED':
      score -= 10;
      break;
  }

  // Zone type preference
  if (zone.type === 'PICKING') {
    score += 8; // Prefer picking zones for fast-moving items
  } else if (zone.type === 'STORAGE') {
    score += 5; // Good for general storage
  }

  // Shelf level penalty (lower is better)
  score -= shelf.level * 2;

  // Product category matching bonus
  if (bin.allowedProductCategories?.includes(product.category)) {
    score += 15;
  }

  // Existing product bonus (consolidation)
  const existingItems = inventory.filter(item => 
    item.locationId === bin.id && item.sku === product.sku
  );
  if (existingItems.length > 0) {
    score += 20; // Bonus for consolidating same product
  }

  // Temperature/humidity matching bonus
  if (product.storageRequirements?.temperature && zone.temperatureRange) {
    score += 10;
  }

  // Hazardous material handling
  if (product.storageRequirements?.hazardous && zone.restrictions?.includes('hazardous')) {
    score += 25; // Proper hazardous storage
  } else if (product.storageRequirements?.hazardous && !zone.restrictions?.includes('hazardous')) {
    score -= 50; // Major penalty for improper hazardous storage
  }

  return Math.max(0, Math.min(100, score));
}

/**
 * Generate reasons for location recommendation
 */
function generateLocationReasons(
  product: Product,
  quantity: number,
  bin: Bin,
  shelf: Shelf,
  zone: Zone,
  score: number
): string[] {
  const reasons: string[] = [];

  if (score >= 80) {
    reasons.push('Excellent fit for this product');
  } else if (score >= 60) {
    reasons.push('Good fit for this product');
  }

  if (zone.accessibility === 'EASY') {
    reasons.push('Easy accessibility for frequent access');
  }

  if (zone.type === 'PICKING') {
    reasons.push('Optimized for picking operations');
  }

  if (bin.allowedProductCategories?.includes(product.category)) {
    reasons.push('Category-specific location');
  }

  if (product.storageRequirements?.temperature && zone.temperatureRange) {
    reasons.push('Temperature-controlled environment');
  }

  if (product.storageRequirements?.hazardous && zone.restrictions?.includes('hazardous')) {
    reasons.push('Proper hazardous material storage');
  }

  return reasons;
}

/**
 * Generate warnings for location recommendation
 */
function generateLocationWarnings(
  product: Product,
  quantity: number,
  bin: Bin,
  shelf: Shelf,
  zone: Zone,
  capacityInfo: LocationCapacity
): string[] {
  const warnings: string[] = [];

  if (capacityInfo.utilizationPercentage > 90) {
    warnings.push('High capacity utilization - limited space for additional items');
  }

  if (capacityInfo.utilizationPercentage < 30) {
    warnings.push('Low utilization - consider consolidating to save space');
  }

  if (zone.accessibility === 'DIFFICULT' || zone.accessibility === 'RESTRICTED') {
    warnings.push('Limited accessibility may increase picking time');
  }

  if (shelf.level > 3) {
    warnings.push('High shelf location - may require equipment for access');
  }

  if (product.weight && bin.weightLimit && (quantity * product.weight) > (bin.weightLimit * 0.8)) {
    warnings.push('Approaching weight limit');
  }

  return warnings;
}

/**
 * Optimize warehouse space and identify consolidation opportunities
 */
export function optimizeWarehouseSpace(
  warehouse: Warehouse,
  inventory: InventoryItem[],
  products: Map<string, Product>,
  locationMap: Map<string, { bin: Bin; shelf: Shelf; zone: Zone }>
): SpaceOptimizationResult {
  const consolidationOpportunities: ConsolidationOpportunity[] = [];
  const optimizedLocations: string[] = [];
  let totalFreedCapacity = 0;

  // Find consolidation opportunities
  const productLocations = new Map<string, string[]>(); // sku -> locationIds

  // Group inventory by product
  for (const item of inventory) {
    if (!productLocations.has(item.sku)) {
      productLocations.set(item.sku, []);
    }
    productLocations.get(item.sku)!.push(item.locationId);
  }

  // Identify products in multiple locations
  for (const [sku, locationIds] of productLocations) {
    if (locationIds.length > 1) {
      const product = products.get(sku);
      if (!product) continue;

      // Find best target location
      const targetLocation = findBestConsolidationTarget(sku, locationIds, inventory, locationMap);
      if (!targetLocation) continue;

      const sourceLocations = locationIds.filter(id => id !== targetLocation.locationId);
      const itemsToMove = [];

      for (const sourceLocationId of sourceLocations) {
        const items = inventory.filter(item => item.sku === sku && item.locationId === sourceLocationId);
        for (const item of items) {
          itemsToMove.push({
            sku: item.sku,
            quantity: item.quantity,
            currentLocation: sourceLocationId
          });
        }
      }

      if (itemsToMove.length > 0) {
        const targetBin = locationMap.get(targetLocation.locationId)?.bin;
        if (targetBin) {
          const freedCapacity = calculateFreedCapacity(sourceLocations, inventory, locationMap);
          
          consolidationOpportunities.push({
            sourceLocations,
            targetLocation: targetLocation.locationId,
            itemsToMove,
            freedCapacity,
            moveComplexity: calculateMoveComplexity(sourceLocations, targetLocation.locationId, locationMap)
          });

          totalFreedCapacity += freedCapacity;
          optimizedLocations.push(...sourceLocations);
        }
      }
    }
  }

  // Generate recommendations for underutilized space
  const recommendations = generateUnderutilizationRecommendations(warehouse, inventory, locationMap);

  return {
    totalItems: inventory.length,
    optimizedLocations,
    freedCapacity: totalFreedCapacity,
    recommendations,
    consolidationOpportunities
  };
}

/**
 * Find best target location for consolidation
 */
function findBestConsolidationTarget(
  sku: string,
  locationIds: string[],
  inventory: InventoryItem[],
  locationMap: Map<string, { bin: Bin; shelf: Shelf; zone: Zone }>
): { locationId: string; score: number } | null {
  let bestLocation: { locationId: string; score: number } | null = null;

  for (const locationId of locationIds) {
    const locationData = locationMap.get(locationId);
    if (!locationData) continue;

    const { bin, shelf, zone } = locationData;
    const itemsInLocation = inventory.filter(item => item.locationId === locationId);
    const skuItems = itemsInLocation.filter(item => item.sku === sku);
    
    // Score based on existing quantity and location quality
    let score = skuItems.reduce((sum, item) => sum + item.quantity, 0) * 10;

    // Accessibility bonus
    if (zone.accessibility === 'EASY') score += 20;
    else if (zone.accessibility === 'MODERATE') score += 10;

    // Zone type bonus
    if (zone.type === 'PICKING') score += 15;
    else if (zone.type === 'STORAGE') score += 10;

    // Shelf level penalty
    score -= shelf.level * 3;

    if (!bestLocation || score > bestLocation.score) {
      bestLocation = { locationId, score };
    }
  }

  return bestLocation;
}

/**
 * Calculate freed capacity from consolidation
 */
function calculateFreedCapacity(
  sourceLocations: string[],
  inventory: InventoryItem[],
  locationMap: Map<string, { bin: Bin; shelf: Shelf; zone: Zone }>
): number {
  let freedCapacity = 0;

  for (const locationId of sourceLocations) {
    const locationData = locationMap.get(locationId);
    if (!locationData) continue;

    const itemsInLocation = inventory.filter(item => item.locationId === locationId);
    const usedCapacity = itemsInLocation.reduce((sum, item) => sum + item.quantity, 0);
    
    freedCapacity += usedCapacity;
  }

  return freedCapacity;
}

/**
 * Calculate move complexity for consolidation
 */
function calculateMoveComplexity(
  sourceLocations: string[],
  targetLocation: string,
  locationMap: Map<string, { bin: Bin; shelf: Shelf; zone: Zone }>
): 'LOW' | 'MEDIUM' | 'HIGH' {
  const targetData = locationMap.get(targetLocation);
  if (!targetData) return 'HIGH';

  let totalDistance = 0;
  let levelChanges = 0;

  for (const sourceId of sourceLocations) {
    const sourceData = locationMap.get(sourceId);
    if (!sourceData) continue;

    // Simple distance calculation (zone changes + level changes)
    if (sourceData.zone.id !== targetData.zone.id) {
      totalDistance += 10; // Zone change penalty
    }

    if (sourceData.shelf.level !== targetData.shelf.level) {
      levelChanges += Math.abs(sourceData.shelf.level - targetData.shelf.level);
    }
  }

  if (totalDistance <= 10 && levelChanges <= 2) return 'LOW';
  if (totalDistance <= 30 && levelChanges <= 5) return 'MEDIUM';
  return 'HIGH';
}

/**
 * Generate recommendations for underutilized space
 */
function generateUnderutilizationRecommendations(
  warehouse: Warehouse,
  inventory: InventoryItem[],
  locationMap: Map<string, { bin: Bin; shelf: Shelf; zone: Zone }>
): LocationRecommendation[] {
  const recommendations: LocationRecommendation[] = [];

  for (const [locationId, { bin, shelf, zone }] of locationMap) {
    const capacityInfo = calculateLocationCapacity(bin, inventory);

    if (capacityInfo.utilizationPercentage < 30) {
      recommendations.push({
        locationId,
        locationPath: getLocationPath(bin, shelf, zone, warehouse).fullPath,
        score: 50, // Moderate score for underutilized space
        reasons: ['Underutilized space available for consolidation'],
        warnings: ['Low utilization may indicate inefficient space usage'],
        capacityInfo
      });
    }
  }

  return recommendations.sort((a, b) => a.capacityInfo.utilizationPercentage - b.capacityInfo.utilizationPercentage);
}

/**
 * Generate location assignment strategy
 */
export function generateLocationAssignmentStrategy(
  product: Product,
  warehouse: Warehouse,
  inventory: InventoryItem[],
  locationMap: Map<string, { bin: Bin; shelf: Shelf; zone: Zone }>
): {
  strategy: 'CONSOLIDATE' | 'NEARBY' | 'OPTIMAL' | 'ANY_AVAILABLE';
  reason: string;
  targetLocations?: string[];
} {
  // Check if product already exists in warehouse
  const existingLocations = new Set(
    inventory
      .filter(item => item.sku === product.sku)
      .map(item => item.locationId)
  );

  if (existingLocations.size > 0) {
    return {
      strategy: 'CONSOLIDATE',
      reason: 'Product already exists in warehouse - consolidate for efficiency',
      targetLocations: Array.from(existingLocations)
    };
  }

  // Check product characteristics
  if (product.storageRequirements?.hazardous) {
    return {
      strategy: 'OPTIMAL',
      reason: 'Hazardous material requires specialized storage location'
    };
  }

  if (product.storageRequirements?.temperature) {
    return {
      strategy: 'OPTIMAL',
      reason: 'Temperature-controlled storage required'
    };
  }

  // Check if product is fast-moving (would benefit from picking zone)
  if (product.category === 'Fast-Moving' || product.minStock > 100) {
    return {
      strategy: 'OPTIMAL',
      reason: 'Fast-moving product - prioritize picking zone access'
    };
  }

  // Default to optimal placement
  return {
    strategy: 'OPTIMAL',
    reason: 'Find optimal location based on product characteristics'
  };
}
