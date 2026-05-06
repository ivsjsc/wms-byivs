// Picker Event System for Outbound Integration

export interface PickerItem {
  sku: string;
  productId: string;
  name: string;
  unit: string;
  location: string;
  quantity?: number;
  batchNumber?: string;
  expiryDate?: string;
}

export interface PickerSelectEvent {
  type: 'single' | 'multi' | 'bulk';
  items: PickerItem[];
  source: 'picker' | 'paste' | 'scan';
  timestamp: number;
}

export interface OutboundRow {
  id: string;
  sku: string;
  productId: string;
  name: string;
  unit: string;
  location: string;
  quantity: number;
  batchNumber: string;
  expiryDate: string;
  status: 'pending' | 'confirmed' | 'shipped';
}

export interface UndoAction {
  type: 'add_items';
  items: OutboundRow[];
  timestamp: number;
}

class PickerEventSystem {
  private undoStack: UndoAction[] = [];
  private maxUndoStackSize = 10;
  private listeners: Map<string, Function[]> = new Map();

  constructor() {
    this.setupEventListeners();
  }

  // Event emission
  emitPickerSelect(event: PickerSelectEvent): void {
    const customEvent = new CustomEvent('picker:select', {
      detail: event
    });
    document.dispatchEvent(customEvent);
  }

  // Event listening
  addEventListener(event: string, callback: Function): void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event)!.push(callback);
  }

  removeEventListener(event: string, callback: Function): void {
    const callbacks = this.listeners.get(event);
    if (callbacks) {
      const index = callbacks.indexOf(callback);
      if (index > -1) {
        callbacks.splice(index, 1);
      }
    }
  }

  private setupEventListeners(): void {
    // Listen for picker events
    document.addEventListener('picker:select', this.handlePickerSelect.bind(this));
  }

  private async handlePickerSelect(event: CustomEvent<PickerSelectEvent>): Promise<void> {
    const { type, items, source } = event.detail;
    
    try {
      // Show loading state
      this.showProgress(0, items.length);
      
      // Process items
      const processedItems: OutboundRow[] = [];
      
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        
        // Map to outbound row model
        const outboundRow = this.mapToOutboundRow(item);
        
        // Add to outbound form
        await this.addOutboundRow(outboundRow);
        
        processedItems.push(outboundRow);
        
        // Update progress
        this.showProgress(i + 1, items.length);
      }
      
      // Add to undo stack
      this.addToUndoStack(processedItems);
      
      // Show success toast with undo
      this.showToast({
        type: 'success',
        message: `${processedItems.length} item(s) added to outbound`,
        action: {
          label: 'Undo',
          onClick: () => this.undoLastItems(processedItems.length)
        },
        duration: 10000 // 10 seconds for undo
      });
      
      // Notify listeners
      this.notifyListeners('itemsAdded', {
        items: processedItems,
        source
      });
      
    } catch (error) {
      console.error('Error processing picker selection:', error);
      this.showToast({
        type: 'error',
        message: 'Failed to add items to outbound'
      });
      
      // Notify listeners of error
      this.notifyListeners('error', {
        error,
        source
      });
    }
  }

  private mapToOutboundRow(item: PickerItem): OutboundRow {
    return {
      id: this.generateId(),
      sku: item.sku,
      productId: item.productId,
      name: item.name,
      unit: item.unit,
      location: item.location,
      quantity: item.quantity || 0,
      batchNumber: item.batchNumber || '',
      expiryDate: item.expiryDate || '',
      status: 'pending'
    };
  }

  private async addOutboundRow(row: OutboundRow): Promise<void> {
    // This would integrate with your existing Outbound component
    // For now, we'll emit an event that the Outbound component can listen to
    this.notifyListeners('addRow', { row });
  }

  private addToUndoStack(items: OutboundRow[]): void {
    this.undoStack.push({
      type: 'add_items',
      items: [...items],
      timestamp: Date.now()
    });
    
    // Limit undo stack size
    if (this.undoStack.length > this.maxUndoStackSize) {
      this.undoStack.shift();
    }
  }

  undoLastItems(count: number): void {
    const lastAction = this.undoStack.pop();
    if (!lastAction) return;
    
    // Remove items from outbound
    const itemsToRemove = lastAction.items.slice(-count);
    
    itemsToRemove.forEach(item => {
      this.removeOutboundRow(item.id);
    });
    
    this.showToast({
      type: 'info',
      message: `Removed ${itemsToRemove.length} item(s)`
    });
    
    // Notify listeners
    this.notifyListeners('itemsRemoved', {
      items: itemsToRemove
    });
  }

  private removeOutboundRow(rowId: string): void {
    // Emit removal event
    this.notifyListeners('removeRow', { rowId });
  }

  private showProgress(current: number, total: number): void {
    // Emit progress event
    this.notifyListeners('progress', { current, total });
  }

  private showToast(options: {
    type: 'success' | 'error' | 'warning' | 'info';
    message: string;
    action?: {
      label: string;
      onClick: () => void;
    };
    duration?: number;
  }): void {
    // Emit toast event
    this.notifyListeners('toast', options);
  }

  public notifyListeners(event: string, data: any): void {
    const callbacks = this.listeners.get(event);
    if (callbacks) {
      callbacks.forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error(`Error in ${event} listener:`, error);
        }
      });
    }
  }

  private generateId(): string {
    return `row_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // Public methods for external components
  public getUndoStack(): UndoAction[] {
    return [...this.undoStack];
  }

  public clearUndoStack(): void {
    this.undoStack = [];
  }
}

// Singleton instance
export const pickerEventSystem = new PickerEventSystem();

// Export for use in components
export default pickerEventSystem;
