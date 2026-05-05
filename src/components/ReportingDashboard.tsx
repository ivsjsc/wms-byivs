/**
 * Reporting and Analytics Dashboard
 * Comprehensive dashboard for WMS reporting and analytics
 */

import React, { useState, useEffect } from 'react';
import { 
  BarChart3, 
  TrendingUp, 
  TrendingDown, 
  Package, 
  DollarSign, 
  AlertTriangle,
  Download,
  Calendar,
  Filter,
  RefreshCw,
  FileText,
  PieChart,
  Activity,
  Clock,
  Target
} from 'lucide-react';
import {
  InventoryMetrics,
  CategoryMetrics,
  WarehouseMetrics,
  TimeSeriesData,
  ReportConfiguration
} from '../lib/reportingAnalytics';
import {
  calculateInventoryMetrics,
  calculateCategoryMetrics,
  generateInventoryAgingReport,
  generateStockTurnoverAnalysis,
  generateLossReport,
  generateWarehouseMetrics,
  exportToCSV,
  exportToJSON
} from '../lib/reportingAnalytics';

interface ReportingDashboardProps {
  inventory: any[];
  products: Map<string, any>;
  warehouses: any[];
  transactions: any[];
  salesData: any[];
  disposalRecords: any[];
}

export default function ReportingDashboard({
  inventory,
  products,
  warehouses,
  transactions,
  salesData,
  disposalRecords
}: ReportingDashboardProps) {
  const [activeTab, setActiveTab] = useState<'overview' | 'aging' | 'turnover' | 'loss' | 'warehouse'>('overview');
  const [reportConfig, setReportConfig] = useState<ReportConfiguration>({
    dateRange: {
      start: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000), // 90 days ago
      end: new Date()
    },
    warehouses: [],
    categories: [],
    products: [],
    includeZeroQuantity: false,
    groupBy: 'month'
  });

  // Update warehouses in config when warehouses prop changes
  useEffect(() => {
    setReportConfig(prev => ({
      ...prev,
      warehouses: warehouses.map(w => w.id)
    }));
  }, [warehouses]);
  const [inventoryMetrics, setInventoryMetrics] = useState<InventoryMetrics | null>(null);
  const [categoryMetrics, setCategoryMetrics] = useState<CategoryMetrics[]>([]);
  const [warehouseMetrics, setWarehouseMetrics] = useState<WarehouseMetrics[]>([]);
  const [agingReport, setAgingReport] = useState<any[]>([]);
  const [turnoverAnalysis, setTurnoverAnalysis] = useState<any[]>([]);
  const [lossReport, setLossReport] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  // Calculate metrics when data or config changes
  useEffect(() => {
    setLoading(true);
    
    // Simulate async calculation
    setTimeout(() => {
      const metrics = calculateInventoryMetrics(inventory, products, reportConfig);
      const categories = calculateCategoryMetrics(inventory, products, reportConfig);
      const warehouseMetricsResult = generateWarehouseMetrics(inventory, products, warehouses, transactions, reportConfig);
      const aging = generateInventoryAgingReport(inventory, products, reportConfig);
      const turnover = generateStockTurnoverAnalysis(inventory, products, salesData, reportConfig);
      const loss = generateLossReport(inventory, products, disposalRecords, reportConfig);

      setInventoryMetrics(metrics);
      setCategoryMetrics(categories);
      setWarehouseMetrics(warehouseMetricsResult);
      setAgingReport(aging);
      setTurnoverAnalysis(turnover);
      setLossReport(loss);
      setLoading(false);
    }, 500);
  }, [inventory, products, warehouses, transactions, salesData, disposalRecords, reportConfig]);

  // Handle export
  const handleExport = (format: 'csv' | 'json', data: any, filename: string) => {
    if (format === 'csv') {
      exportToCSV(data, filename);
    } else {
      exportToJSON(data, filename);
    }
  };

  // Render overview tab
  const renderOverview = () => {
    if (!inventoryMetrics) return null;

    return (
      <div className="space-y-6">
        {/* Key Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-6 rounded-lg border">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Total Products</p>
                <p className="text-2xl font-bold">{inventoryMetrics.totalProducts.toLocaleString()}</p>
                <p className="text-xs text-gray-500 mt-1">Active SKUs</p>
              </div>
              <Package className="w-8 h-8 text-blue-500" />
            </div>
          </div>

          <div className="bg-white p-6 rounded-lg border">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Inventory Value</p>
                <p className="text-2xl font-bold">${inventoryMetrics.totalInventoryValue.toLocaleString()}</p>
                <p className="text-xs text-gray-500 mt-1">Total cost value</p>
              </div>
              <DollarSign className="w-8 h-8 text-green-500" />
            </div>
          </div>

          <div className="bg-white p-6 rounded-lg border">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Turnover Rate</p>
                <p className="text-2xl font-bold">{inventoryMetrics.turnoverRate.toFixed(2)}</p>
                <p className="text-xs text-gray-500 mt-1">Per period</p>
              </div>
              <TrendingUp className="w-8 h-8 text-purple-500" />
            </div>
          </div>

          <div className="bg-white p-6 rounded-lg border">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Days of Supply</p>
                <p className="text-2xl font-bold">{inventoryMetrics.daysOfSupply.toFixed(0)}</p>
                <p className="text-xs text-gray-500 mt-1">Inventory coverage</p>
              </div>
              <Clock className="w-8 h-8 text-orange-500" />
            </div>
          </div>
        </div>

        {/* Stock Status */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-red-50 p-4 rounded-lg border border-red-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-red-600 font-medium">Out of Stock</p>
                <p className="text-xl font-bold text-red-700">{inventoryMetrics.outOfStockItems}</p>
              </div>
              <AlertTriangle className="w-6 h-6 text-red-500" />
            </div>
          </div>

          <div className="bg-yellow-50 p-4 rounded-lg border border-yellow-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-yellow-600 font-medium">Low Stock</p>
                <p className="text-xl font-bold text-yellow-700">{inventoryMetrics.lowStockItems}</p>
              </div>
              <AlertTriangle className="w-6 h-6 text-yellow-500" />
            </div>
          </div>

          <div className="bg-orange-50 p-4 rounded-lg border border-orange-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-orange-600 font-medium">Expired/Near Expiry</p>
                <p className="text-xl font-bold text-orange-700">
                  {inventoryMetrics.expiredItems + inventoryMetrics.nearExpiryItems}
                </p>
              </div>
              <Clock className="w-6 h-6 text-orange-500" />
            </div>
          </div>
        </div>

        {/* Category Performance */}
        <div className="bg-white rounded-lg border">
          <div className="p-4 border-b flex items-center justify-between">
            <h3 className="font-semibold">Category Performance</h3>
            <button
              onClick={() => handleExport('csv', categoryMetrics, 'category-metrics.csv')}
              className="flex items-center space-x-2 px-3 py-1 text-sm border border-gray-300 rounded hover:bg-gray-50"
            >
              <Download className="w-4 h-4" />
              <span>Export</span>
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="px-4 py-2 text-left text-sm font-medium">Category</th>
                  <th className="px-4 py-2 text-left text-sm font-medium">Products</th>
                  <th className="px-4 py-2 text-left text-sm font-medium">Value</th>
                  <th className="px-4 py-2 text-left text-sm font-medium">Quantity</th>
                  <th className="px-4 py-2 text-left text-sm font-medium">Low Stock</th>
                  <th className="px-4 py-2 text-left text-sm font-medium">Expired</th>
                  <th className="px-4 py-2 text-left text-sm font-medium">Turnover</th>
                  <th className="px-4 py-2 text-left text-sm font-medium">Margin %</th>
                </tr>
              </thead>
              <tbody>
                {categoryMetrics.map((category, index) => (
                  <tr key={index} className="border-b hover:bg-gray-50">
                    <td className="px-4 py-2 font-medium">{category.category}</td>
                    <td className="px-4 py-2">{category.totalProducts}</td>
                    <td className="px-4 py-2">${category.totalValue.toLocaleString()}</td>
                    <td className="px-4 py-2">{category.totalQuantity.toLocaleString()}</td>
                    <td className="px-4 py-2">
                      <span className={`px-2 py-1 text-xs rounded-full ${
                        category.lowStockCount > 0 ? 'bg-yellow-100 text-yellow-800' : 'bg-green-100 text-green-800'
                      }`}>
                        {category.lowStockCount}
                      </span>
                    </td>
                    <td className="px-4 py-2">
                      <span className={`px-2 py-1 text-xs rounded-full ${
                        category.expiredCount > 0 ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'
                      }`}>
                        {category.expiredCount}
                      </span>
                    </td>
                    <td className="px-4 py-2">{category.turnoverRate.toFixed(2)}</td>
                    <td className="px-4 py-2">
                      <span className={`px-2 py-1 text-xs rounded-full ${
                        category.profitMargin > 20 ? 'bg-green-100 text-green-800' :
                        category.profitMargin > 10 ? 'bg-yellow-100 text-yellow-800' :
                        'bg-red-100 text-red-800'
                      }`}>
                        {category.profitMargin.toFixed(1)}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Warehouse Performance */}
        <div className="bg-white rounded-lg border">
          <div className="p-4 border-b">
            <h3 className="font-semibold">Warehouse Performance</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 p-4">
            {warehouseMetrics.map((warehouse, index) => (
              <div key={index} className="border rounded-lg p-4">
                <h4 className="font-medium mb-3">{warehouse.warehouseName}</h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Total Value:</span>
                    <span className="font-medium">${warehouse.totalValue.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Utilization:</span>
                    <span className={`font-medium ${
                      warehouse.utilizationRate > 90 ? 'text-red-600' :
                      warehouse.utilizationRate > 70 ? 'text-yellow-600' : 'text-green-600'
                    }`}>
                      {warehouse.utilizationRate.toFixed(1)}%
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Picking Efficiency:</span>
                    <span className="font-medium">{warehouse.pickingEfficiency.toFixed(1)} orders/hr</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Accuracy Rate:</span>
                    <span className={`font-medium ${
                      warehouse.accuracyRate > 98 ? 'text-green-600' :
                      warehouse.accuracyRate > 95 ? 'text-yellow-600' : 'text-red-600'
                    }`}>
                      {warehouse.accuracyRate.toFixed(1)}%
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  // Render aging report tab
  const renderAgingReport = () => (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">Inventory Aging Report</h3>
        <div className="flex items-center space-x-2">
          <button
            onClick={() => handleExport('csv', agingReport, 'inventory-aging.csv')}
            className="flex items-center space-x-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Aging Summary */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[
          { label: '0-30 Days', color: 'bg-green-100 text-green-800', count: agingReport.filter(item => item.ageDays <= 30).length },
          { label: '31-60 Days', color: 'bg-yellow-100 text-yellow-800', count: agingReport.filter(item => item.ageDays > 30 && item.ageDays <= 60).length },
          { label: '61-90 Days', color: 'bg-orange-100 text-orange-800', count: agingReport.filter(item => item.ageDays > 60 && item.ageDays <= 90).length },
          { label: '> 90 Days', color: 'bg-red-100 text-red-800', count: agingReport.filter(item => item.ageDays > 90).length }
        ].map(({ label, color, count }) => (
          <div key={label} className={`${color} p-4 rounded-lg`}>
            <p className="text-sm font-medium">{label}</p>
            <p className="text-2xl font-bold">{count}</p>
          </div>
        ))}
      </div>

      {/* Aging Table */}
      <div className="bg-white rounded-lg border">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="px-4 py-2 text-left text-sm font-medium">SKU</th>
                <th className="px-4 py-2 text-left text-sm font-medium">Location</th>
                <th className="px-4 py-2 text-left text-sm font-medium">Lot</th>
                <th className="px-4 py-2 text-left text-sm font-medium">Quantity</th>
                <th className="px-4 py-2 text-left text-sm font-medium">Age (Days)</th>
                <th className="px-4 py-2 text-left text-sm font-medium">Value</th>
                <th className="px-4 py-2 text-left text-sm font-medium">Expiry</th>
              </tr>
            </thead>
            <tbody>
              {agingReport.slice(0, 50).map((item, index) => (
                <tr key={index} className="border-b hover:bg-gray-50">
                  <td className="px-4 py-2 font-medium">{item.sku}</td>
                  <td className="px-4 py-2">{item.locationId}</td>
                  <td className="px-4 py-2">{item.lot || '-'}</td>
                  <td className="px-4 py-2">{item.quantity.toLocaleString()}</td>
                  <td className="px-4 py-2">
                    <span className={`px-2 py-1 text-xs rounded-full ${
                      item.ageDays > 90 ? 'bg-red-100 text-red-800' :
                      item.ageDays > 60 ? 'bg-orange-100 text-orange-800' :
                      item.ageDays > 30 ? 'bg-yellow-100 text-yellow-800' :
                      'bg-green-100 text-green-800'
                    }`}>
                      {item.ageDays}
                    </span>
                  </td>
                  <td className="px-4 py-2">${item.value.toLocaleString()}</td>
                  <td className="px-4 py-2">
                    {item.expiryDate ? (
                      <span className={`px-2 py-1 text-xs rounded-full ${
                        item.daysToExpiry && item.daysToExpiry < 0 ? 'bg-red-100 text-red-800' :
                        item.daysToExpiry && item.daysToExpiry <= 30 ? 'bg-orange-100 text-orange-800' :
                        'bg-green-100 text-green-800'
                      }`}>
                        {item.expiryDate.toLocaleDateString()}
                      </span>
                    ) : '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {agingReport.length > 50 && (
          <div className="p-4 text-center text-sm text-gray-600">
            Showing first 50 of {agingReport.length} items
          </div>
        )}
      </div>
    </div>
  );

  // Render turnover analysis tab
  const renderTurnoverAnalysis = () => (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">Stock Turnover Analysis</h3>
        <div className="flex items-center space-x-2">
          <select
            value={reportConfig.groupBy}
            onChange={(e) => setReportConfig(prev => ({ ...prev, groupBy: e.target.value as any }))}
            className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="day">Daily</option>
            <option value="week">Weekly</option>
            <option value="month">Monthly</option>
            <option value="quarter">Quarterly</option>
            <option value="year">Yearly</option>
          </select>
          <button
            onClick={() => handleExport('csv', turnoverAnalysis, 'stock-turnover.csv')}
            className="flex items-center space-x-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            <Download className="w-4 h-4" />
            <span>Export</span>
          </button>
        </div>
      </div>

      {/* Turnover Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-lg border">
          <p className="text-sm text-gray-600 mb-2">Average Turnover Rate</p>
          <p className="text-2xl font-bold">
            {turnoverAnalysis.length > 0 
              ? (turnoverAnalysis.reduce((sum, item) => sum + item.turnoverRatio, 0) / turnoverAnalysis.length).toFixed(2)
              : '0.00'
            }
          </p>
        </div>
        <div className="bg-white p-4 rounded-lg border">
          <p className="text-sm text-gray-600 mb-2">Average Days of Supply</p>
          <p className="text-2xl font-bold">
            {turnoverAnalysis.length > 0 
              ? (turnoverAnalysis.reduce((sum, item) => sum + item.daysOfSupply, 0) / turnoverAnalysis.length).toFixed(0)
              : '0'
            }
          </p>
        </div>
        <div className="bg-white p-4 rounded-lg border">
          <p className="text-sm text-gray-600 mb-2">Total Periods Analyzed</p>
          <p className="text-2xl font-bold">{turnoverAnalysis.length}</p>
        </div>
      </div>

      {/* Turnover Table */}
      <div className="bg-white rounded-lg border">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="px-4 py-2 text-left text-sm font-medium">SKU</th>
                <th className="px-4 py-2 text-left text-sm font-medium">Period</th>
                <th className="px-4 py-2 text-left text-sm font-medium">Opening Stock</th>
                <th className="px-4 py-2 text-left text-sm font-medium">Closing Stock</th>
                <th className="px-4 py-2 text-left text-sm font-medium">Quantity Sold</th>
                <th className="px-4 py-2 text-left text-sm font-medium">Turnover Ratio</th>
                <th className="px-4 py-2 text-left text-sm font-medium">Days of Supply</th>
                <th className="px-4 py-2 text-left text-sm font-medium">Value</th>
              </tr>
            </thead>
            <tbody>
              {turnoverAnalysis.slice(0, 100).map((item, index) => (
                <tr key={index} className="border-b hover:bg-gray-50">
                  <td className="px-4 py-2 font-medium">{item.sku}</td>
                  <td className="px-4 py-2">{item.period}</td>
                  <td className="px-4 py-2">{item.openingStock.toLocaleString()}</td>
                  <td className="px-4 py-2">{item.closingStock.toLocaleString()}</td>
                  <td className="px-4 py-2">{item.quantitySold.toLocaleString()}</td>
                  <td className="px-4 py-2">
                    <span className={`px-2 py-1 text-xs rounded-full ${
                      item.turnoverRatio > 2 ? 'bg-green-100 text-green-800' :
                      item.turnoverRatio > 1 ? 'bg-yellow-100 text-yellow-800' :
                      'bg-red-100 text-red-800'
                    }`}>
                      {item.turnoverRatio.toFixed(2)}
                    </span>
                  </td>
                  <td className="px-4 py-2">{item.daysOfSupply.toFixed(0)}</td>
                  <td className="px-4 py-2">${item.value.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  // Render loss report tab
  const renderLossReport = () => {
    if (!lossReport) return null;

    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">Loss Analysis Report</h3>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => handleExport('csv', lossReport, 'loss-analysis.csv')}
              className="flex items-center space-x-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              <Download className="w-4 h-4" />
              <span>Export</span>
            </button>
          </div>
        </div>

        {/* Loss Summary */}
        <div className="bg-white p-6 rounded-lg border">
          <h4 className="font-semibold mb-4">Total Loss: ${lossReport.totalLoss.toLocaleString()}</h4>
          
          {/* Loss by Category */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h5 className="font-medium mb-3">Loss by Category</h5>
              <div className="space-y-2">
                {Object.entries(lossReport.lossByCategory).map(([category, loss]) => (
                  <div key={category} className="flex justify-between items-center">
                    <span className="text-sm">{category}</span>
                    <span className="font-medium">${loss.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h5 className="font-medium mb-3">Loss by Reason</h5>
              <div className="space-y-2">
                {Object.entries(lossReport.lossByReason).map(([reason, loss]) => (
                  <div key={reason} className="flex justify-between items-center">
                    <span className="text-sm">{reason}</span>
                    <span className="font-medium">${loss.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Recommendations */}
        {lossReport.recommendations.length > 0 && (
          <div className="bg-white rounded-lg border">
            <div className="p-4 border-b">
              <h4 className="font-semibold">Recommendations</h4>
            </div>
            <div className="p-4">
              <div className="space-y-2">
                {lossReport.recommendations.map((recommendation, index) => (
                  <div key={index} className="flex items-start space-x-2 p-3 bg-blue-50 rounded-lg">
                    <Target className="w-4 h-4 text-blue-600 mt-0.5" />
                    <p className="text-sm text-blue-800">{recommendation}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  // Render warehouse performance tab
  const renderWarehousePerformance = () => (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">Warehouse Performance</h3>
        <button
          onClick={() => handleExport('csv', warehouseMetrics, 'warehouse-performance.csv')}
          className="flex items-center space-x-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
        >
          <Download className="w-4 h-4" />
          <span>Export</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {warehouseMetrics.map((warehouse, index) => (
          <div key={index} className="bg-white p-6 rounded-lg border">
            <h4 className="font-semibold mb-4">{warehouse.warehouseName}</h4>
            
            <div className="space-y-4">
              <div>
                <div className="flex justify-between items-center mb-1">
                  <span className="text-sm text-gray-600">Utilization Rate</span>
                  <span className="text-sm font-medium">{warehouse.utilizationRate.toFixed(1)}%</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div 
                    className={`h-2 rounded-full ${
                      warehouse.utilizationRate > 90 ? 'bg-red-500' :
                      warehouse.utilizationRate > 70 ? 'bg-yellow-500' : 'bg-green-500'
                    }`}
                    style={{ width: `${Math.min(100, warehouse.utilizationRate)}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <span className="text-sm text-gray-600">Accuracy Rate</span>
                  <span className="text-sm font-medium">{warehouse.accuracyRate.toFixed(1)}%</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div 
                    className={`h-2 rounded-full ${
                      warehouse.accuracyRate > 98 ? 'bg-green-500' :
                      warehouse.accuracyRate > 95 ? 'bg-yellow-500' : 'bg-red-500'
                    }`}
                    style={{ width: `${Math.min(100, warehouse.accuracyRate)}%` }}
                  />
                </div>
              </div>

              <div className="pt-2 border-t">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Total Value:</span>
                  <span className="font-medium">${warehouse.totalValue.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-sm mt-1">
                  <span className="text-gray-600">Picking Efficiency:</span>
                  <span className="font-medium">{warehouse.pickingEfficiency.toFixed(1)} orders/hr</span>
                </div>
                <div className="flex justify-between text-sm mt-1">
                  <span className="text-gray-600">Total Quantity:</span>
                  <span className="font-medium">{warehouse.totalQuantity.toLocaleString()}</span>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <RefreshCw className="w-8 h-8 animate-spin text-blue-500" />
        <span className="ml-2 text-gray-600">Generating reports...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold">Reporting & Analytics</h2>
          <p className="text-gray-600">Comprehensive WMS reporting and analysis</p>
        </div>
        <div className="flex items-center space-x-2">
          <div className="flex items-center space-x-2 text-sm text-gray-600">
            <Calendar className="w-4 h-4" />
            <span>
              {reportConfig.dateRange.start.toLocaleDateString()} - {reportConfig.dateRange.end.toLocaleDateString()}
            </span>
          </div>
          <button
            onClick={() => {/* Refresh data */}}
            className="p-2 hover:bg-gray-100 rounded-lg"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex space-x-1 bg-gray-100 p-1 rounded-lg">
        {[
          { id: 'overview', label: 'Overview', icon: BarChart3 },
          { id: 'aging', label: 'Aging Report', icon: Clock },
          { id: 'turnover', label: 'Turnover', icon: Activity },
          { id: 'loss', label: 'Loss Analysis', icon: TrendingDown },
          { id: 'warehouse', label: 'Warehouse', icon: Package }
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id as any)}
            className={`flex items-center space-x-2 px-3 py-2 rounded-md transition-colors ${
              activeTab === id 
                ? 'bg-white text-blue-600 shadow-sm' 
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Icon className="w-4 h-4" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Content */}
      <div>
        {activeTab === 'overview' && renderOverview()}
        {activeTab === 'aging' && renderAgingReport()}
        {activeTab === 'turnover' && renderTurnoverAnalysis()}
        {activeTab === 'loss' && renderLossReport()}
        {activeTab === 'warehouse' && renderWarehousePerformance()}
      </div>
    </div>
  );
}
