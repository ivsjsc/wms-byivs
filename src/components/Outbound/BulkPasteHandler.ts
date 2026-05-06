// Bulk Paste Handler for Outbound Integration

import { pickerEventSystem, PickerItem } from './PickerEventSystem';

export interface ProductLookupResult {
  sku: string;
  found: boolean;
  id?: string;
  name?: string;
  unit?: string;
  location?: string;
  productId?: string;
  error?: string;
}

export class BulkPasteHandler {
  private static instance: BulkPasteHandler;
  
  public static getInstance(): BulkPasteHandler {
    if (!BulkPasteHandler.instance) {
      BulkPasteHandler.instance = new BulkPasteHandler();
    }
    return BulkPasteHandler.instance;
  }

  async handleBulkPaste(text: string): Promise<void> {
    try {
      // Extract SKUs from pasted text
      const skus = this.extractSkusFromText(text);
      
      if (skus.length === 0) {
        this.showToast({
          type: 'warning',
          message: 'No valid SKUs found in pasted text'
        });
        return;
      }
      
      // Deduplicate SKUs
      const uniqueSkus = this.deduplicateSkus(skus);
      
      if (uniqueSkus.length !== skus.length) {
        this.showToast({
          type: 'info',
          message: `Removed ${skus.length - uniqueSkus.length} duplicate SKUs`
        });
      }
      
      // Show loading state
      this.showToast({
        type: 'info',
        message: `Looking up ${uniqueSkus.length} product(s)...`
      });
      
      // Batch lookup products
      const lookupResults = await this.lookupProductsBatch(uniqueSkus);
      
      // Separate found and not found items
      const foundItems = lookupResults.filter(result => result.found);
      const notFoundSkus = lookupResults.filter(result => !result.found);
      
      // Process found items
      if (foundItems.length > 0) {
        const pickerItems: PickerItem[] = foundItems.map(item => ({
          sku: item.sku,
          productId: item.productId || item.id || '',
          name: item.name || '',
          unit: item.unit || '',
          location: item.location || ''
        }));
        
        // Emit picker event for found items
        pickerEventSystem.emitPickerSelect({
          type: 'bulk',
          items: pickerItems,
          source: 'paste',
          timestamp: Date.now()
        });
      }
      
      // Handle not found items
      if (notFoundSkus.length > 0) {
        this.handleNotFoundItems(notFoundSkus.map(item => item.sku));
      }
      
    } catch (error) {
      console.error('Error in bulk paste:', error);
      this.showToast({
        type: 'error',
        message: 'Failed to process pasted SKUs'
      });
    }
  }

  private extractSkusFromText(text: string): string[] {
    // Split by common delimiters and clean up
    const delimiters = /[\n,\s\t;|]+/;
    return text
      .split(delimiters)
      .map(s => s.trim())
      .filter(s => s.length > 0)
      .filter(s => !s.match(/^[a-zA-Z]*$/)); // Filter out pure letters (likely headers)
  }

  private deduplicateSkus(skus: string[]): string[] {
    return [...new Set(skus.map(sku => sku.toUpperCase()))];
  }

  private async lookupProductsBatch(skus: string[]): Promise<ProductLookupResult[]> {
    try {
      const response = await fetch('/api/products/lookup-batch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${await this.getAuthToken()}`
        },
        body: JSON.stringify({ skus })
      });
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      const data = await response.json();
      
      if (!data.success) {
        throw new Error(data.message || 'Failed to lookup products');
      }
      
      return data.results;
      
    } catch (error) {
      console.error('Error in batch product lookup:', error);
      
      // Return error results for all SKUs
      return skus.map(sku => ({
        sku,
        found: false,
        error: error.message
      }));
    }
  }

  private handleNotFoundItems(skus: string[]): void {
    // Create modal dialog for not found items
    const modal = this.createNotFoundModal(skus);
    document.body.appendChild(modal);
    
    // Show modal
    setTimeout(() => {
      modal.classList.add('show');
    }, 100);
  }

  private createNotFoundModal(skus: string[]): HTMLElement {
    const modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.innerHTML = `
      <div class="modal-content bulk-paste-modal">
        <div class="modal-header">
          <h3>Products Not Found</h3>
          <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
              <path fill-rule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clip-rule="evenodd"/>
            </svg>
          </button>
        </div>
        <div class="modal-body">
          <p>The following ${skus.length} SKU(s) were not found in the system:</p>
          <div class="sku-list">
            ${skus.map(sku => `<div class="sku-item">${sku}</div>`).join('')}
          </div>
          <div class="modal-actions">
            <button class="btn btn-primary" onclick="window.bulkPasteHandler.createProducts(${JSON.stringify(skus)})">
              Create Products
            </button>
            <button class="btn btn-secondary" onclick="this.closest('.modal-overlay').remove()">
              Cancel
            </button>
          </div>
        </div>
      </div>
      <style>
        .modal-overlay {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: rgba(0, 0, 0, 0.5);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
          opacity: 0;
          transition: opacity 0.3s ease;
        }
        
        .modal-overlay.show {
          opacity: 1;
        }
        
        .bulk-paste-modal {
          background: white;
          border-radius: 8px;
          max-width: 500px;
          width: 90%;
          max-height: 80vh;
          overflow-y: auto;
          box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1);
        }
        
        .modal-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 1.5rem;
          border-bottom: 1px solid #e5e7eb;
        }
        
        .modal-header h3 {
          margin: 0;
          font-size: 1.25rem;
          font-weight: 600;
        }
        
        .modal-close {
          background: none;
          border: none;
          padding: 0.5rem;
          border-radius: 4px;
          cursor: pointer;
          color: #6b7280;
        }
        
        .modal-close:hover {
          background: #f3f4f6;
          color: #374151;
        }
        
        .modal-body {
          padding: 1.5rem;
        }
        
        .sku-list {
          margin: 1rem 0;
          max-height: 200px;
          overflow-y: auto;
          border: 1px solid #e5e7eb;
          border-radius: 4px;
          padding: 0.5rem;
        }
        
        .sku-item {
          padding: 0.25rem 0.5rem;
          font-family: monospace;
          background: #f9fafb;
          margin: 0.25rem 0;
          border-radius: 4px;
        }
        
        .modal-actions {
          display: flex;
          gap: 0.75rem;
          margin-top: 1.5rem;
        }
        
        .btn {
          padding: 0.5rem 1rem;
          border-radius: 4px;
          font-weight: 500;
          cursor: pointer;
          border: none;
          transition: all 0.2s;
        }
        
        .btn-primary {
          background: #3b82f6;
          color: white;
        }
        
        .btn-primary:hover {
          background: #2563eb;
        }
        
        .btn-secondary {
          background: #f3f4f6;
          color: #374151;
          border: 1px solid #d1d5db;
        }
        
        .btn-secondary:hover {
          background: #e5e7eb;
        }
      </style>
    `;
    
    // Make instance available globally for onclick handlers
    (window as any).bulkPasteHandler = this;
    
    return modal;
  }

  async createProducts(skus: string[]): Promise<void> {
    try {
      this.showToast({
        type: 'info',
        message: `Creating ${skus.length} product(s)...`
      });
      
      // This would integrate with your product creation flow
      // For now, we'll just close the modal and show a message
      document.querySelector('.modal-overlay')?.remove();
      
      this.showToast({
        type: 'success',
        message: `Product creation initiated for ${skus.length} SKU(s)`
      });
      
    } catch (error) {
      console.error('Error creating products:', error);
      this.showToast({
        type: 'error',
        message: 'Failed to create products'
      });
    }
  }

  private async getAuthToken(): Promise<string> {
    // Get Firebase auth token
    return new Promise((resolve, reject) => {
      const unsubscribe = (window as any).firebase.auth().onAuthStateChanged(
        async (user: any) => {
          unsubscribe();
          if (user) {
            try {
              const token = await user.getIdToken();
              resolve(token);
            } catch (error) {
              reject(error);
            }
          } else {
            reject(new Error('User not authenticated'));
          }
        },
        reject
      );
    });
  }

  private showToast(options: {
    type: 'success' | 'error' | 'warning' | 'info';
    message: string;
    duration?: number;
  }): void {
    // Emit toast event through the event system
    pickerEventSystem.notifyListeners('toast', options);
  }
}

// Export singleton instance
export const bulkPasteHandler = BulkPasteHandler.getInstance();

// Setup paste event listener
export function setupBulkPasteListener(): void {
  document.addEventListener('paste', async (event: ClipboardEvent) => {
    // Only handle paste in outbound context
    const target = event.target as HTMLElement;
    if (!target.closest('.outbound-container')) {
      return;
    }
    
    // Don't handle paste in input fields
    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
      return;
    }
    
    event.preventDefault();
    
    const text = event.clipboardData?.getData('text') || '';
    if (text.trim()) {
      await bulkPasteHandler.handleBulkPaste(text);
    }
  });
}

// Auto-setup when module loads
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setupBulkPasteListener);
  } else {
    setupBulkPasteListener();
  }
}
