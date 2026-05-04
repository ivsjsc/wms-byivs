/**
 * ERP Integration System
 * Provides integration capabilities with external ERP/accounting systems
 */

export interface ERPConfig {
  provider: ERPProvider;
  apiKey?: string;
  apiSecret?: string;
  baseUrl: string;
  version: string;
  timeout: number;
  retryAttempts: number;
  customHeaders?: Record<string, string>;
}

export enum ERPProvider {
  SAP = 'SAP',
  ORACLE = 'ORACLE',
  NETSUITE = 'NETSUITE',
  QUICKBOOKS = 'QUICKBOOKS',
  XERO = 'XERO',
  CUSTOM = 'CUSTOM'
}

export interface ERPProduct {
  id: string;
  sku: string;
  name: string;
  description?: string;
  price: number;
  cost: number;
  category: string;
  unit: string;
  isActive: boolean;
  customFields?: Record<string, any>;
}

export interface ERPInventory {
  productId: string;
  warehouseId: string;
  quantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  cost: number;
  lastUpdated: Date;
}

export interface ERPOrder {
  id: string;
  orderNumber: string;
  customer: ERPCustomer;
  status: string;
  orderDate: Date;
  promisedDate?: Date;
  items: ERPOrderItem[];
  totalAmount: number;
  currency: string;
  shippingAddress?: ERPAddress;
  billingAddress?: ERPAddress;
}

export interface ERPOrderItem {
  productId: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
}

export interface ERPCustomer {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  customerCode?: string;
}

export interface ERPAddress {
  street1: string;
  street2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface ERPTransaction {
  id: string;
  type: 'INVENTORY_ADJUSTMENT' | 'SALE' | 'PURCHASE' | 'TRANSFER';
  date: Date;
  reference: string;
  items: ERPTransactionItem[];
  totalAmount: number;
  status: string;
}

export interface ERPTransactionItem {
  productId: string;
  quantity: number;
  unitCost: number;
  totalCost: number;
  location?: string;
}

export interface SyncResult {
  success: boolean;
  synced: number;
  failed: number;
  errors: string[];
  duration: number;
}

export interface SyncConfig {
  entities: SyncEntity[];
  schedule: SyncSchedule;
  conflictResolution: ConflictResolution;
  batchSize: number;
  maxRetries: number;
}

export enum SyncEntity {
  PRODUCTS = 'PRODUCTS',
  INVENTORY = 'INVENTORY',
  ORDERS = 'ORDERS',
  CUSTOMERS = 'CUSTOMERS',
  TRANSACTIONS = 'TRANSACTIONS'
}

export enum SyncSchedule {
  REAL_TIME = 'REAL_TIME',
  HOURLY = 'HOURLY',
  DAILY = 'DAILY',
  WEEKLY = 'WEEKLY',
  MANUAL = 'MANUAL'
}

export enum ConflictResolution {
  WMS_WINS = 'WMS_WINS',
  ERP_WINS = 'ERP_WINS',
  MANUAL = 'MANUAL',
  MOST_RECENT = 'MOST_RECENT'
}

/**
 * Base ERP Integration Class
 */
export abstract class ERPIntegration {
  protected config: ERPConfig;
  protected isConnected: boolean = false;

  constructor(config: ERPConfig) {
    this.config = config;
  }

  abstract connect(): Promise<boolean>;
  abstract disconnect(): Promise<void>;
  abstract testConnection(): Promise<boolean>;

  // Product synchronization
  abstract syncProducts(products: ERPProduct[]): Promise<SyncResult>;
  abstract getProducts(): Promise<ERPProduct[]>;
  abstract createProduct(product: ERPProduct): Promise<ERPProduct>;
  abstract updateProduct(id: string, product: Partial<ERPProduct>): Promise<ERPProduct>;
  abstract deleteProduct(id: string): Promise<boolean>;

  // Inventory synchronization
  abstract syncInventory(inventory: ERPInventory[]): Promise<SyncResult>;
  abstract getInventory(warehouseId?: string): Promise<ERPInventory[]>;
  abstract updateInventory(productId: string, warehouseId: string, quantity: number): Promise<ERPInventory>;

  // Order synchronization
  abstract syncOrders(orders: ERPOrder[]): Promise<SyncResult>;
  abstract getOrders(status?: string): Promise<ERPOrder[]>;
  abstract createOrder(order: ERPOrder): Promise<ERPOrder>;
  abstract updateOrderStatus(id: string, status: string): Promise<ERPOrder>;

  // Transaction synchronization
  abstract syncTransactions(transactions: ERPTransaction[]): Promise<SyncResult>;
  abstract createTransaction(transaction: ERPTransaction): Promise<ERPTransaction>;

  // Utility methods
  protected abstract makeRequest(endpoint: string, method: string, data?: any): Promise<any>;
  protected abstract handleError(error: any): void;
  protected abstract transformData(data: any, direction: 'toERP' | 'fromERP'): any;

  // Health check
  abstract getHealthStatus(): Promise<{
    connected: boolean;
    lastSync?: Date;
    errors: string[];
    latency?: number;
  }>;
}

/**
 * SAP ERP Integration
 */
export class SAPIntegration extends ERPIntegration {
  private sessionId?: string;

  async connect(): Promise<boolean> {
    try {
      // Authenticate with SAP
      const authResponse = await this.makeRequest('/login', 'POST', {
        username: this.config.apiKey,
        password: this.config.apiSecret
      });

      this.sessionId = authResponse.sessionId;
      this.isConnected = true;
      return true;
    } catch (error) {
      this.handleError(error);
      return false;
    }
  }

  async disconnect(): Promise<void> {
    if (this.sessionId) {
      try {
        await this.makeRequest('/logout', 'POST');
      } catch (error) {
        // Ignore logout errors
      }
      this.sessionId = undefined;
    }
    this.isConnected = false;
  }

  async testConnection(): Promise<boolean> {
    try {
      const response = await this.makeRequest('/ping', 'GET');
      return response.status === 'ok';
    } catch (error) {
      return false;
    }
  }

  async syncProducts(products: ERPProduct[]): Promise<SyncResult> {
    const startTime = Date.now();
    let synced = 0;
    let failed = 0;
    const errors: string[] = [];

    for (const product of products) {
      try {
        const transformedProduct = this.transformData(product, 'toERP');
        await this.makeRequest('/api/products', 'POST', transformedProduct);
        synced++;
      } catch (error) {
        failed++;
        errors.push(`Failed to sync product ${product.sku}: ${error}`);
      }
    }

    return {
      success: failed === 0,
      synced,
      failed,
      errors,
      duration: Date.now() - startTime
    };
  }

  async getProducts(): Promise<ERPProduct[]> {
    try {
      const response = await this.makeRequest('/api/products', 'GET');
      return response.map((item: any) => this.transformData(item, 'fromERP'));
    } catch (error) {
      this.handleError(error);
      return [];
    }
  }

  async createProduct(product: ERPProduct): Promise<ERPProduct> {
    const transformedProduct = this.transformData(product, 'toERP');
    const response = await this.makeRequest('/api/products', 'POST', transformedProduct);
    return this.transformData(response, 'fromERP');
  }

  async updateProduct(id: string, product: Partial<ERPProduct>): Promise<ERPProduct> {
    const transformedProduct = this.transformData(product, 'toERP');
    const response = await this.makeRequest(`/api/products/${id}`, 'PUT', transformedProduct);
    return this.transformData(response, 'fromERP');
  }

  async deleteProduct(id: string): Promise<boolean> {
    try {
      await this.makeRequest(`/api/products/${id}`, 'DELETE');
      return true;
    } catch (error) {
      return false;
    }
  }

  async syncInventory(inventory: ERPInventory[]): Promise<SyncResult> {
    const startTime = Date.now();
    let synced = 0;
    let failed = 0;
    const errors: string[] = [];

    // Batch update inventory
    const batchSize = Number(this.config.customHeaders?.batchSize) || 100;
    for (let i = 0; i < inventory.length; i += batchSize) {
      const batch = inventory.slice(i, i + batchSize);
      try {
        const transformedBatch = batch.map(item => this.transformData(item, 'toERP'));
        const response = await this.makeRequest('/api/inventory/batch', 'POST', { items: transformedBatch });
        synced += batch.length;
      } catch (error) {
        failed += batch.length;
        errors.push(`Failed to sync inventory batch ${Math.floor(i / batchSize) + 1}: ${error}`);
      }
    }

    return {
      success: failed === 0,
      synced,
      failed,
      errors,
      duration: Date.now() - startTime
    };
  }

  async getInventory(warehouseId?: string): Promise<ERPInventory[]> {
    try {
      const endpoint = warehouseId ? `/api/inventory?warehouse=${warehouseId}` : '/api/inventory';
      const response = await this.makeRequest(endpoint, 'GET');
      return response.map((item: any) => this.transformData(item, 'fromERP'));
    } catch (error) {
      this.handleError(error);
      return [];
    }
  }

  async updateInventory(productId: string, warehouseId: string, quantity: number): Promise<ERPInventory> {
    const data = {
      productId,
      warehouseId,
      quantity
    };
    const response = await this.makeRequest('/api/inventory/update', 'POST', this.transformData(data, 'toERP'));
    return this.transformData(response, 'fromERP');
  }

  async syncOrders(orders: ERPOrder[]): Promise<SyncResult> {
    const startTime = Date.now();
    let synced = 0;
    let failed = 0;
    const errors: string[] = [];

    for (const order of orders) {
      try {
        const transformedOrder = this.transformData(order, 'toERP');
        await this.makeRequest('/api/sales-orders', 'POST', transformedOrder);
        synced++;
      } catch (error) {
        failed++;
        errors.push(`Failed to sync order ${order.orderNumber}: ${error}`);
      }
    }

    return {
      success: failed === 0,
      synced,
      failed,
      errors,
      duration: Date.now() - startTime
    };
  }

  async getOrders(status?: string): Promise<ERPOrder[]> {
    try {
      const endpoint = status ? `/api/sales-orders?status=${status}` : '/api/sales-orders';
      const response = await this.makeRequest(endpoint, 'GET');
      return response.map((item: any) => this.transformData(item, 'fromERP'));
    } catch (error) {
      this.handleError(error);
      return [];
    }
  }

  async createOrder(order: ERPOrder): Promise<ERPOrder> {
    const transformedOrder = this.transformData(order, 'toERP');
    const response = await this.makeRequest('/api/sales-orders', 'POST', transformedOrder);
    return this.transformData(response, 'fromERP');
  }

  async updateOrderStatus(id: string, status: string): Promise<ERPOrder> {
    const response = await this.makeRequest(`/api/sales-orders/${id}/status`, 'PUT', { status });
    return this.transformData(response, 'fromERP');
  }

  async syncTransactions(transactions: ERPTransaction[]): Promise<SyncResult> {
    const startTime = Date.now();
    let synced = 0;
    let failed = 0;
    const errors: string[] = [];

    for (const transaction of transactions) {
      try {
        const transformedTransaction = this.transformData(transaction, 'toERP');
        await this.makeRequest('/api/financial-transactions', 'POST', transformedTransaction);
        synced++;
      } catch (error) {
        failed++;
        errors.push(`Failed to sync transaction ${transaction.reference}: ${error}`);
      }
    }

    return {
      success: failed === 0,
      synced,
      failed,
      errors,
      duration: Date.now() - startTime
    };
  }

  async createTransaction(transaction: ERPTransaction): Promise<ERPTransaction> {
    const transformedTransaction = this.transformData(transaction, 'toERP');
    const response = await this.makeRequest('/api/financial-transactions', 'POST', transformedTransaction);
    return this.transformData(response, 'fromERP');
  }

  protected async makeRequest(endpoint: string, method: string, data?: any): Promise<any> {
    const url = `${this.config.baseUrl}${endpoint}`;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      ...this.config.customHeaders
    };

    if (this.sessionId) {
      headers['Session-Id'] = this.sessionId;
    }

    const options: RequestInit = {
      method,
      headers
    };

    if (data && (method === 'POST' || method === 'PUT')) {
      options.body = JSON.stringify(data);
    }

    const response = await fetch(url, {
      ...options,
      signal: AbortSignal.timeout(this.config.timeout)
    });

    if (!response.ok) {
      throw new Error(`SAP API error: ${response.status} ${response.statusText}`);
    }

    return response.json();
  }

  protected handleError(error: any): void {
    console.error('SAP Integration Error:', error);
    // Could implement error logging, notifications, etc.
  }

  protected transformData(data: any, direction: 'toERP' | 'fromERP'): any {
    if (direction === 'toERP') {
      // Transform WMS data to SAP format
      return {
        MATNR: data.sku, // Material number
        MAKTX: data.name, // Material description
        MATKL: data.category, // Material group
        VERPR: data.cost, // Valuation price
        STPRS: data.price, // Standard price
        MEINS: data.unit, // Unit of measure
        MATST: data.isActive ? 'A' : 'I', // Material status
        ...data.customFields
      };
    } else {
      // Transform SAP data to WMS format
      return {
        id: data.MATNR,
        sku: data.MATNR,
        name: data.MAKTX,
        category: data.MATKL,
        cost: data.VERPR,
        price: data.STPRS,
        unit: data.MEINS,
        isActive: data.MATST === 'A',
        customFields: Object.fromEntries(
          Object.entries(data).filter(([key]) => 
            !['MATNR', 'MAKTX', 'MATKL', 'VERPR', 'STPRS', 'MEINS', 'MATST'].includes(key)
          )
        )
      };
    }
  }

  async getHealthStatus(): Promise<{
    connected: boolean;
    lastSync?: Date;
    errors: string[];
    latency?: number;
  }> {
    const startTime = Date.now();
    try {
      await this.makeRequest('/ping', 'GET');
      return {
        connected: true,
        errors: [],
        latency: Date.now() - startTime
      };
    } catch (error) {
      return {
        connected: false,
        errors: [error.message],
        latency: Date.now() - startTime
      };
    }
  }
}

/**
 * ERP Integration Manager
 */
export class ERPIntegrationManager {
  private integrations: Map<ERPProvider, ERPIntegration> = new Map();
  private syncConfigs: Map<ERPProvider, SyncConfig> = new Map();

  constructor() {}

  registerIntegration(provider: ERPProvider, integration: ERPIntegration): void {
    this.integrations.set(provider, integration);
  }

  setSyncConfig(provider: ERPProvider, config: SyncConfig): void {
    this.syncConfigs.set(provider, config);
  }

  async connectAll(): Promise<Record<ERPProvider, boolean>> {
    const results: Record<ERPProvider, boolean> = {} as any;
    
    for (const [provider, integration] of this.integrations) {
      try {
        results[provider] = await integration.connect();
      } catch (error) {
        results[provider] = false;
      }
    }

    return results;
  }

  async disconnectAll(): Promise<void> {
    for (const integration of this.integrations.values()) {
      try {
        await integration.disconnect();
      } catch (error) {
        // Ignore disconnect errors
      }
    }
  }

  async syncAll(entities?: SyncEntity[]): Promise<Record<ERPProvider, Record<SyncEntity, SyncResult>>> {
    const results: Record<ERPProvider, Record<SyncEntity, SyncResult>> = {} as any;

    for (const [provider, integration] of this.integrations) {
      results[provider] = {} as any;
      const config = this.syncConfigs.get(provider);

      if (!config) {
        continue;
      }

      const entitiesToSync = entities || config.entities;

      for (const entity of entitiesToSync) {
        try {
          switch (entity) {
            case SyncEntity.PRODUCTS:
              // Get products from WMS and sync
              break;
            case SyncEntity.INVENTORY:
              // Get inventory from WMS and sync
              break;
            case SyncEntity.ORDERS:
              // Get orders from WMS and sync
              break;
            // Add other entities as needed
          }
        } catch (error) {
          results[provider][entity] = {
            success: false,
            synced: 0,
            failed: 0,
            errors: [error.message],
            duration: 0
          };
        }
      }
    }

    return results;
  }

  async getHealthStatus(): Promise<Record<ERPProvider, any>> {
    const status: Record<ERPProvider, any> = {} as any;

    for (const [provider, integration] of this.integrations) {
      try {
        status[provider] = await integration.getHealthStatus();
      } catch (error) {
        status[provider] = {
          connected: false,
          errors: [error.message]
        };
      }
    }

    return status;
  }

  getIntegration(provider: ERPProvider): ERPIntegration | undefined {
    return this.integrations.get(provider);
  }
}

/**
 * API Endpoints for external systems
 */
export class WMSAPI {
  private integrationManager: ERPIntegrationManager;

  constructor(integrationManager: ERPIntegrationManager) {
    this.integrationManager = integrationManager;
  }

  // Product endpoints
  async getProducts(req: any, res: any): Promise<void> {
    try {
      const { provider } = req.query;
      
      if (!provider) {
        return res.status(400).json({ error: 'Provider is required' });
      }

      const integration = this.integrationManager.getIntegration(provider as ERPProvider);
      if (!integration) {
        return res.status(404).json({ error: 'Integration not found' });
      }

      const products = await integration.getProducts();
      res.json(products);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }

  async createProduct(req: any, res: any): Promise<void> {
    try {
      const { provider } = req.query;
      const productData = req.body;

      if (!provider) {
        return res.status(400).json({ error: 'Provider is required' });
      }

      const integration = this.integrationManager.getIntegration(provider as ERPProvider);
      if (!integration) {
        return res.status(404).json({ error: 'Integration not found' });
      }

      const product = await integration.createProduct(productData);
      res.status(201).json(product);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }

  // Inventory endpoints
  async getInventory(req: any, res: any): Promise<void> {
    try {
      const { provider, warehouseId } = req.query;

      if (!provider) {
        return res.status(400).json({ error: 'Provider is required' });
      }

      const integration = this.integrationManager.getIntegration(provider as ERPProvider);
      if (!integration) {
        return res.status(404).json({ error: 'Integration not found' });
      }

      const inventory = await integration.getInventory(warehouseId as string);
      res.json(inventory);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }

  async updateInventory(req: any, res: any): Promise<void> {
    try {
      const { provider } = req.query;
      const { productId, warehouseId, quantity } = req.body;

      if (!provider) {
        return res.status(400).json({ error: 'Provider is required' });
      }

      const integration = this.integrationManager.getIntegration(provider as ERPProvider);
      if (!integration) {
        return res.status(404).json({ error: 'Integration not found' });
      }

      const updatedInventory = await integration.updateInventory(productId, warehouseId, quantity);
      res.json(updatedInventory);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }

  // Order endpoints
  async getOrders(req: any, res: any): Promise<void> {
    try {
      const { provider, status } = req.query;

      if (!provider) {
        return res.status(400).json({ error: 'Provider is required' });
      }

      const integration = this.integrationManager.getIntegration(provider as ERPProvider);
      if (!integration) {
        return res.status(404).json({ error: 'Integration not found' });
      }

      const orders = await integration.getOrders(status as string);
      res.json(orders);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }

  async createOrder(req: any, res: any): Promise<void> {
    try {
      const { provider } = req.query;
      const orderData = req.body;

      if (!provider) {
        return res.status(400).json({ error: 'Provider is required' });
      }

      const integration = this.integrationManager.getIntegration(provider as ERPProvider);
      if (!integration) {
        return res.status(404).json({ error: 'Integration not found' });
      }

      const order = await integration.createOrder(orderData);
      res.status(201).json(order);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }

  // Health check endpoint
  async getHealthStatus(req: any, res: any): Promise<void> {
    try {
      const status = await this.integrationManager.getHealthStatus();
      res.json(status);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }

  // Sync endpoint
  async triggerSync(req: any, res: any): Promise<void> {
    try {
      const { provider, entities } = req.body;

      if (!provider) {
        return res.status(400).json({ error: 'Provider is required' });
      }

      const integration = this.integrationManager.getIntegration(provider as ERPProvider);
      if (!integration) {
        return res.status(404).json({ error: 'Integration not found' });
      }

      // Trigger sync based on entities
      const results = await this.integrationManager.syncAll(entities);
      res.json(results);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }
}

/**
 * Export utilities
 */
export function exportToERPFormat(data: any[], format: 'CSV' | 'JSON' | 'XML'): string {
  switch (format) {
    case 'CSV':
      return convertToCSV(data);
    case 'JSON':
      return JSON.stringify(data, null, 2);
    case 'XML':
      return convertToXML(data);
    default:
      throw new Error(`Unsupported export format: ${format}`);
  }
}

function convertToCSV(data: any[]): string {
  if (data.length === 0) return '';

  const headers = Object.keys(data[0]);
  const csvRows = [
    headers.join(','),
    ...data.map(row => 
      headers.map(header => {
        const value = row[header];
        return typeof value === 'string' ? `"${value.replace(/"/g, '""')}"` : value;
      }).join(',')
    )
  ];

  return csvRows.join('\n');
}

function convertToXML(data: any[]): string {
  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n<data>\n';
  
  for (const item of data) {
    xml += '  <item>\n';
    for (const [key, value] of Object.entries(item)) {
      xml += `    <${key}>${value}</${key}>\n`;
    }
    xml += '  </item>\n';
  }
  
  xml += '</data>';
  return xml;
}

/**
 * Default ERP configurations
 */
export const DEFAULT_ERP_CONFIGS: Record<ERPProvider, Partial<ERPConfig>> = {
  [ERPProvider.SAP]: {
    version: 'v1',
    timeout: 30000,
    retryAttempts: 3,
    customHeaders: {
      'X-SAP-Client': '100'
    }
  },
  [ERPProvider.ORACLE]: {
    version: 'v2',
    timeout: 30000,
    retryAttempts: 3
  },
  [ERPProvider.NETSUITE]: {
    version: '2023_1',
    timeout: 60000,
    retryAttempts: 3
  },
  [ERPProvider.QUICKBOOKS]: {
    version: 'v3',
    timeout: 30000,
    retryAttempts: 3
  },
  [ERPProvider.XERO]: {
    version: '2.0',
    timeout: 30000,
    retryAttempts: 3
  },
  [ERPProvider.CUSTOM]: {
    version: 'v1',
    timeout: 30000,
    retryAttempts: 3
  }
};
