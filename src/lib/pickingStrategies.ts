/**
 * FIFO/FEFO Picking Strategies Implementation
 * Supports intelligent inventory allocation based on expiry dates and lot tracking
 */

import { InventoryItem, OutboundItem, PickingStrategy } from '../types/wms';

export interface AllocationResult {
  success: boolean;
  allocatedItems: AllocatedItem[];
  remainingQuantity: number;
  errors?: string[];
}

export interface AllocatedItem {
  inventoryId: string;
  sku: string;
  quantity: number;
  lot?: string;
  serial?: string;
  expiryDate?: Date;
  locationId: string;
  reason: string;
}

/**
 * FIFO (First-In, First-Out) Picking Strategy
 * Allocates inventory based on receipt date (oldest first)
 */
export function fifoAllocation(
  inventory: InventoryItem[],
  request: OutboundItem
): AllocationResult {
  const allocatedItems: AllocatedItem[] = [];
  let remainingQuantity = request.requestedQuantity;
  const errors: string[] = [];

  // Filter available inventory for this SKU
  const availableInventory = inventory
    .filter(item => 
      item.sku === request.sku &&
      item.status === 'AVAILABLE' &&
      item.availableQuantity > 0
    )
    .sort((a, b) => {
      // Sort by creation date (oldest first)
      // If no creation date, use manufacture date as fallback
      const dateA = a.createdAt || a.manufactureDate || new Date(0);
      const dateB = b.createdAt || b.manufactureDate || new Date(0);
      return dateA.getTime() - dateB.getTime();
    });

  for (const item of availableInventory) {
    if (remainingQuantity <= 0) break;

    const quantityToAllocate = Math.min(remainingQuantity, item.availableQuantity);
    
    allocatedItems.push({
      inventoryId: item.id,
      sku: item.sku,
      quantity: quantityToAllocate,
      lot: item.lot,
      serial: item.serial,
      expiryDate: item.expiryDate,
      locationId: item.locationId,
      reason: 'FIFO: Oldest inventory first'
    });

    remainingQuantity -= quantityToAllocate;
  }

  if (remainingQuantity > 0) {
    errors.push(`Insufficient inventory for SKU ${request.sku}. Short by ${remainingQuantity} units.`);
  }

  return {
    success: remainingQuantity === 0,
    allocatedItems,
    remainingQuantity,
    errors: errors.length > 0 ? errors : undefined
  };
}

/**
 * FEFO (First-Expired, First-Out) Picking Strategy
 * Allocates inventory based on expiry date (earliest expiry first)
 */
export function fefoAllocation(
  inventory: InventoryItem[],
  request: OutboundItem
): AllocationResult {
  const allocatedItems: AllocatedItem[] = [];
  let remainingQuantity = request.requestedQuantity;
  const errors: string[] = [];

  // Filter available inventory for this SKU
  const availableInventory = inventory
    .filter(item => 
      item.sku === request.sku &&
      item.status === 'AVAILABLE' &&
      item.availableQuantity > 0
    )
    .sort((a, b) => {
      // Sort by expiry date (earliest first)
      // Items without expiry go to the end
      if (!a.expiryDate && !b.expiryDate) return 0;
      if (!a.expiryDate) return 1;
      if (!b.expiryDate) return -1;
      return a.expiryDate.getTime() - b.expiryDate.getTime();
    });

  for (const item of availableInventory) {
    if (remainingQuantity <= 0) break;

    // Check if item is expired
    if (item.expiryDate && item.expiryDate < new Date()) {
      continue; // Skip expired items
    }

    const quantityToAllocate = Math.min(remainingQuantity, item.availableQuantity);
    
    allocatedItems.push({
      inventoryId: item.id,
      sku: item.sku,
      quantity: quantityToAllocate,
      lot: item.lot,
      serial: item.serial,
      expiryDate: item.expiryDate,
      locationId: item.locationId,
      reason: 'FEFO: Earliest expiry first'
    });

    remainingQuantity -= quantityToAllocate;
  }

  if (remainingQuantity > 0) {
    errors.push(`Insufficient inventory for SKU ${request.sku}. Short by ${remainingQuantity} units.`);
  }

  return {
    success: remainingQuantity === 0,
    allocatedItems,
    remainingQuantity,
    errors: errors.length > 0 ? errors : undefined
  };
}

/**
 * LOFO (Least On-hand First) Picking Strategy
 * Allocates from locations with the lowest quantity first
 */
export function lofoAllocation(
  inventory: InventoryItem[],
  request: OutboundItem
): AllocationResult {
  const allocatedItems: AllocatedItem[] = [];
  let remainingQuantity = request.requestedQuantity;
  const errors: string[] = [];

  // Group inventory by location and sort by quantity (least first)
  const locationGroups = inventory
    .filter(item => 
      item.sku === request.sku &&
      item.status === 'AVAILABLE' &&
      item.availableQuantity > 0
    )
    .reduce((groups, item) => {
      const locationId = item.locationId;
      if (!groups[locationId]) {
        groups[locationId] = [];
      }
      groups[locationId].push(item);
      return groups;
    }, {} as Record<string, InventoryItem[]>);

  // Sort locations by total quantity (least first)
  const sortedLocations = Object.entries(locationGroups)
    .map(([locationId, items]) => ({
      locationId,
      items,
      totalQuantity: items.reduce((sum, item) => sum + item.availableQuantity, 0)
    }))
    .sort((a, b) => a.totalQuantity - b.totalQuantity);

  for (const { locationId, items } of sortedLocations) {
    if (remainingQuantity <= 0) break;

    // Sort items within location by expiry (FEFO within location)
    items.sort((a, b) => {
      if (!a.expiryDate && !b.expiryDate) return 0;
      if (!a.expiryDate) return 1;
      if (!b.expiryDate) return -1;
      return a.expiryDate.getTime() - b.expiryDate.getTime();
    });

    for (const item of items) {
      if (remainingQuantity <= 0) break;

      const quantityToAllocate = Math.min(remainingQuantity, item.availableQuantity);
      
      allocatedItems.push({
        inventoryId: item.id,
        sku: item.sku,
        quantity: quantityToAllocate,
        lot: item.lot,
        serial: item.serial,
        expiryDate: item.expiryDate,
        locationId: item.locationId,
        reason: 'LOFO: Least on-hand first'
      });

      remainingQuantity -= quantityToAllocate;
    }
  }

  if (remainingQuantity > 0) {
    errors.push(`Insufficient inventory for SKU ${request.sku}. Short by ${remainingQuantity} units.`);
  }

  return {
    success: remainingQuantity === 0,
    allocatedItems,
    remainingQuantity,
    errors: errors.length > 0 ? errors : undefined
  };
}

/**
 * Fixed Location Picking Strategy
 * Allocates from predefined preferred locations first
 */
export function fixedLocationAllocation(
  inventory: InventoryItem[],
  request: OutboundItem,
  preferredLocations: string[]
): AllocationResult {
  const allocatedItems: AllocatedItem[] = [];
  let remainingQuantity = request.requestedQuantity;
  const errors: string[] = [];

  // Filter available inventory for this SKU
  const availableInventory = inventory
    .filter(item => 
      item.sku === request.sku &&
      item.status === 'AVAILABLE' &&
      item.availableQuantity > 0
    );

  // Sort by preferred locations first, then by FEFO
  availableInventory.sort((a, b) => {
    const aPreferred = preferredLocations.includes(a.locationId);
    const bPreferred = preferredLocations.includes(b.locationId);
    
    if (aPreferred && !bPreferred) return -1;
    if (!aPreferred && bPreferred) return 1;
    
    // Within same preference level, use FEFO
    if (!a.expiryDate && !b.expiryDate) return 0;
    if (!a.expiryDate) return 1;
    if (!b.expiryDate) return -1;
    return a.expiryDate.getTime() - b.expiryDate.getTime();
  });

  for (const item of availableInventory) {
    if (remainingQuantity <= 0) break;

    const quantityToAllocate = Math.min(remainingQuantity, item.availableQuantity);
    
    allocatedItems.push({
      inventoryId: item.id,
      sku: item.sku,
      quantity: quantityToAllocate,
      lot: item.lot,
      serial: item.serial,
      expiryDate: item.expiryDate,
      locationId: item.locationId,
      reason: preferredLocations.includes(item.locationId) 
        ? 'Fixed location: Preferred location'
        : 'Fixed location: Overflow location'
    });

    remainingQuantity -= quantityToAllocate;
  }

  if (remainingQuantity > 0) {
    errors.push(`Insufficient inventory for SKU ${request.sku}. Short by ${remainingQuantity} units.`);
  }

  return {
    success: remainingQuantity === 0,
    allocatedItems,
    remainingQuantity,
    errors: errors.length > 0 ? errors : undefined
  };
}

/**
 * Main allocation function that routes to the appropriate strategy
 */
export function allocateInventory(
  inventory: InventoryItem[],
  request: OutboundItem,
  strategy: PickingStrategy,
  preferredLocations?: string[]
): AllocationResult {
  switch (strategy) {
    case PickingStrategy.FIFO:
      return fifoAllocation(inventory, request);
    
    case PickingStrategy.FEFO:
      return fefoAllocation(inventory, request);
    
    case PickingStrategy.LOFO:
      return lofoAllocation(inventory, request);
    
    case PickingStrategy.FIXED_LOCATION:
      if (!preferredLocations) {
        return {
          success: false,
          allocatedItems: [],
          remainingQuantity: request.requestedQuantity,
          errors: ['Preferred locations required for fixed location strategy']
        };
      }
      return fixedLocationAllocation(inventory, request, preferredLocations);
    
    default:
      return {
        success: false,
        allocatedItems: [],
        remainingQuantity: request.requestedQuantity,
        errors: [`Unsupported picking strategy: ${strategy}`]
      };
  }
}

/**
 * Batch allocation for multiple items in an order
 */
export function batchAllocateInventory(
  inventory: InventoryItem[],
  requests: OutboundItem[],
  strategy: PickingStrategy,
  preferredLocations?: string[]
): {
  success: boolean;
  allocations: Record<string, AllocationResult>;
  totalErrors: string[];
} {
  const allocations: Record<string, AllocationResult> = {};
  const totalErrors: string[] = [];
  let overallSuccess = true;

  // Create a copy of inventory for simulation
  let availableInventory = [...inventory];

  for (const request of requests) {
    const result = allocateInventory(availableInventory, request, strategy, preferredLocations);
    
    allocations[request.id] = result;
    
    if (!result.success) {
      overallSuccess = false;
      totalErrors.push(...(result.errors || []));
    } else {
      // Update available inventory to reflect allocations
      for (const allocated of result.allocatedItems) {
        const inventoryItem = availableInventory.find(item => item.id === allocated.inventoryId);
        if (inventoryItem) {
          inventoryItem.availableQuantity -= allocated.quantity;
          inventoryItem.reservedQuantity += allocated.quantity;
        }
      }
    }
  }

  return {
    success: overallSuccess,
    allocations,
    totalErrors
  };
}

/**
 * Check inventory availability and provide recommendations
 */
export function checkInventoryAvailability(
  inventory: InventoryItem[],
  requests: OutboundItem[],
  strategy: PickingStrategy
): {
  canFulfill: boolean;
  totalRequested: number;
  totalAvailable: number;
  shortages: Record<string, number>;
  recommendations: string[];
} {
  const shortages: Record<string, number> = {};
  const recommendations: string[] = [];
  let totalRequested = 0;
  let totalAvailable = 0;

  // Group inventory by SKU
  const inventoryBySku = inventory.reduce((groups, item) => {
    if (item.status === 'AVAILABLE' && item.availableQuantity > 0) {
      if (!groups[item.sku]) {
        groups[item.sku] = [];
      }
      groups[item.sku].push(item);
    }
    return groups;
  }, {} as Record<string, InventoryItem[]>);

  for (const request of requests) {
    totalRequested += request.requestedQuantity;
    
    const availableForSku = inventoryBySku[request.sku] || [];
    const totalAvailableForSku = availableForSku.reduce((sum, item) => sum + item.availableQuantity, 0);
    totalAvailable += totalAvailableForSku;

    if (totalAvailableForSku < request.requestedQuantity) {
      shortages[request.sku] = request.requestedQuantity - totalAvailableForSku;
    }
  }

  const canFulfill = Object.keys(shortages).length === 0;

  // Generate recommendations
  if (!canFulfill) {
    recommendations.push('Consider alternative picking strategies or partial fulfillment');
    
    for (const [sku, shortage] of Object.entries(shortages)) {
      recommendations.push(`SKU ${sku}: Need ${shortage} additional units`);
    }
  }

  // Strategy-specific recommendations
  if (strategy === PickingStrategy.FEFO) {
    const expiringItems = inventory.filter(item => 
      item.expiryDate && 
      item.expiryDate < new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days
    );
    
    if (expiringItems.length > 0) {
      recommendations.push(`${expiringItems.length} items will expire within 30 days - consider prioritizing these orders`);
    }
  }

  return {
    canFulfill,
    totalRequested,
    totalAvailable,
    shortages,
    recommendations
  };
}
