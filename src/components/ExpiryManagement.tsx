/**
 * Expiry Management Component
 * Interface for managing expired inventory, alerts, and disposal workflows
 */

import React, { useState, useEffect } from 'react';
import { 
  AlertTriangle, 
  Clock, 
  Trash2, 
  FileText, 
  CheckCircle, 
  XCircle,
  TrendingDown,
  Calendar,
  Package,
  DollarSign,
  Download,
  Eye,
  AlertCircle,
  BarChart3
} from 'lucide-react';
import { 
  ExpiryAlert, 
  ExpiryAlertType, 
  AlertStatus, 
  DisposalRecord, 
  DisposalType, 
  DisposalStatus 
} from '../types/wms';
import { 
  computeExpiryAlerts, 
  analyzeExpirySituation, 
  generateDisposalRecommendations,
  calculateExpiryFinancialImpact,
  generatePreventionRecommendations,
  ExpiryConfig,
  DEFAULT_EXPIRY_CONFIG
} from '../lib/expiryManagement';

interface ExpiryManagementProps {
  inventory: any[];
  products: Map<string, any>;
  onAlertUpdate: (alertId: string, updates: Partial<ExpiryAlert>) => void;
  onDisposalCreate: (disposal: DisposalRecord) => void;
  onDisposalUpdate: (disposalId: string, updates: Partial<DisposalRecord>) => void;
}

export default function ExpiryManagement({
  inventory,
  products,
  onAlertUpdate,
  onDisposalCreate,
  onDisposalUpdate
}: ExpiryManagementProps) {
  const [activeTab, setActiveTab] = useState<'alerts' | 'analysis' | 'disposals' | 'prevention'>('alerts');
  const [expiryConfig, setExpiryConfig] = useState<ExpiryConfig>(DEFAULT_EXPIRY_CONFIG);
  const [alerts, setAlerts] = useState<ExpiryAlert[]>([]);
  const [expiryAnalysis, setExpiryAnalysis] = useState<any>(null);
  const [disposalRecords, setDisposalRecords] = useState<DisposalRecord[]>([]);
  const [selectedAlert, setSelectedAlert] = useState<ExpiryAlert | null>(null);
  const [showDisposalDialog, setShowDisposalDialog] = useState(false);
  const [filterType, setFilterType] = useState<ExpiryAlertType | 'all'>('all');
  const [filterStatus, setFilterStatus] = useState<AlertStatus | 'all'>('all');

  // Calculate expiry alerts and analysis
  useEffect(() => {
    const computedAlerts = computeExpiryAlerts(inventory, expiryConfig);
    setAlerts(computedAlerts);

    const analysis = analyzeExpirySituation(inventory, Object.fromEntries(products));
    setExpiryAnalysis(analysis);

    // Generate disposal recommendations for expired items
    const expiredInventory = inventory.filter(item => 
      item.expiryDate && new Date(item.expiryDate) < new Date()
    );
    const disposalRecs = generateDisposalRecommendations(expiredInventory, Object.fromEntries(products));
    setDisposalRecords(disposalRecs);
  }, [inventory, products, expiryConfig]);

  // Filter alerts
  const filteredAlerts = alerts.filter(alert => {
    const typeMatch = filterType === 'all' || alert.alertType === filterType;
    const statusMatch = filterStatus === 'all' || alert.status === filterStatus;
    return typeMatch && statusMatch;
  });

  // Handle alert resolution
  const handleResolveAlert = (alertId: string, resolution: 'resolved' | 'ignored') => {
    const updates = {
      status: resolution === 'resolved' ? AlertStatus.RESOLVED : AlertStatus.IGNORED,
      resolvedAt: new Date(),
      resolvedBy: 'current-user' // Would come from auth context
    };
    
    onAlertUpdate(alertId, updates);
    setAlerts(prev => prev.map(alert => 
      alert.id === alertId ? { ...alert, ...updates } : alert
    ));
  };

  // Handle disposal approval
  const handleApproveDisposal = (disposalId: string) => {
    onDisposalUpdate(disposalId, {
      status: DisposalStatus.APPROVED,
      approvedBy: 'current-user',
      approvedAt: new Date()
    });
    
    setDisposalRecords(prev => prev.map(record => 
      record.id === disposalId 
        ? { ...record, status: DisposalStatus.APPROVED, approvedBy: 'current-user', approvedAt: new Date() }
        : record
    ));
  };

  // Get alert type icon and color
  const getAlertTypeInfo = (type: ExpiryAlertType) => {
    switch (type) {
      case ExpiryAlertType.EXPIRED:
        return { icon: XCircle, color: 'text-red-600', bgColor: 'bg-red-100' };
      case ExpiryAlertType.NEAR_EXPIRY_30:
        return { icon: AlertTriangle, color: 'text-orange-600', bgColor: 'bg-orange-100' };
      case ExpiryAlertType.NEAR_EXPIRY_60:
        return { icon: Clock, color: 'text-yellow-600', bgColor: 'bg-yellow-100' };
      case ExpiryAlertType.NEAR_EXPIRY_90:
        return { icon: Calendar, color: 'text-blue-600', bgColor: 'bg-blue-100' };
      default:
        return { icon: AlertCircle, color: 'text-gray-600', bgColor: 'bg-gray-100' };
    }
  };

  // Render alerts tab
  const renderAlerts = () => (
    <div className="space-y-6">
      {/* Filters */}
      <div className="flex items-center space-x-4">
        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value as any)}
          className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="all">All Types</option>
          <option value={ExpiryAlertType.EXPIRED}>Expired</option>
          <option value={ExpiryAlertType.NEAR_EXPIRY_30}>≤ 30 Days</option>
          <option value={ExpiryAlertType.NEAR_EXPIRY_60}>≤ 60 Days</option>
          <option value={ExpiryAlertType.NEAR_EXPIRY_90}>≤ 90 Days</option>
        </select>

        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value as any)}
          className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="all">All Status</option>
          <option value={AlertStatus.ACTIVE}>Active</option>
          <option value={AlertStatus.IN_PROGRESS}>In Progress</option>
          <option value={AlertStatus.RESOLVED}>Resolved</option>
          <option value={AlertStatus.IGNORED}>Ignored</option>
        </select>
      </div>

      {/* Alert Summary */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[
          { type: ExpiryAlertType.EXPIRED, label: 'Expired', count: alerts.filter(a => a.alertType === ExpiryAlertType.EXPIRED).length },
          { type: ExpiryAlertType.NEAR_EXPIRY_30, label: '≤ 30 Days', count: alerts.filter(a => a.alertType === ExpiryAlertType.NEAR_EXPIRY_30).length },
          { type: ExpiryAlertType.NEAR_EXPIRY_60, label: '≤ 60 Days', count: alerts.filter(a => a.alertType === ExpiryAlertType.NEAR_EXPIRY_60).length },
          { type: ExpiryAlertType.NEAR_EXPIRY_90, label: '≤ 90 Days', count: alerts.filter(a => a.alertType === ExpiryAlertType.NEAR_EXPIRY_90).length }
        ].map(({ type, label, count }) => {
          const info = getAlertTypeInfo(type);
          const Icon = info.icon;
          return (
            <div key={type} className={`${info.bgColor} p-4 rounded-lg border`}>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">{label}</p>
                  <p className="text-2xl font-bold">{count}</p>
                </div>
                <Icon className={`w-8 h-8 ${info.color}`} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Alerts List */}
      <div className="bg-white rounded-lg border">
        <div className="p-4 border-b">
          <h3 className="font-semibold">Expiry Alerts</h3>
        </div>
        <div className="divide-y">
          {filteredAlerts.map(alert => {
            const info = getAlertTypeInfo(alert.alertType);
            const Icon = info.icon;
            const product = products.get(alert.sku);
            
            return (
              <div key={alert.id} className="p-4 hover:bg-gray-50">
                <div className="flex items-start justify-between">
                  <div className="flex items-start space-x-3">
                    <div className={`${info.bgColor} p-2 rounded-lg`}>
                      <Icon className={`w-5 h-5 ${info.color}`} />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center space-x-2 mb-1">
                        <span className="font-medium">{alert.sku}</span>
                        <span className="text-sm text-gray-600">{product?.name}</span>
                        {alert.lot && (
                          <span className="text-sm text-gray-500">Lot: {alert.lot}</span>
                        )}
                      </div>
                      <div className="text-sm text-gray-600 space-y-1">
                        <p>Location: {alert.locationId}</p>
                        <p>Quantity: {alert.quantity}</p>
                        <p>Expiry: {alert.expiryDate?.toLocaleDateString()}</p>
                        <p>Days to expiry: {alert.daysToExpiry}</p>
                        {alert.actionRequired && (
                          <p className="font-medium text-orange-600">{alert.actionRequired}</p>
                        )}
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <span className={`px-2 py-1 text-xs rounded-full ${
                      alert.status === AlertStatus.ACTIVE ? 'bg-red-100 text-red-800' :
                      alert.status === AlertStatus.IN_PROGRESS ? 'bg-yellow-100 text-yellow-800' :
                      alert.status === AlertStatus.RESOLVED ? 'bg-green-100 text-green-800' :
                      'bg-gray-100 text-gray-800'
                    }`}>
                      {alert.status}
                    </span>
                    
                    {alert.status === AlertStatus.ACTIVE && (
                      <div className="flex items-center space-x-1">
                        <button
                          onClick={() => handleResolveAlert(alert.id, 'resolved')}
                          className="p-1 hover:bg-green-100 rounded text-green-600"
                          title="Mark as resolved"
                        >
                          <CheckCircle className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleResolveAlert(alert.id, 'ignored')}
                          className="p-1 hover:bg-gray-100 rounded text-gray-600"
                          title="Ignore alert"
                        >
                          <XCircle className="w-4 h-4" />
                        </button>
                        {alert.alertType === ExpiryAlertType.EXPIRED && (
                          <button
                            onClick={() => {
                              setSelectedAlert(alert);
                              setShowDisposalDialog(true);
                            }}
                            className="p-1 hover:bg-red-100 rounded text-red-600"
                            title="Create disposal record"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );

  // Render analysis tab
  const renderAnalysis = () => {
    if (!expiryAnalysis) return null;

    const financialImpact = calculateExpiryFinancialImpact(
      inventory.filter(item => item.expiryDate && new Date(item.expiryDate) < new Date()),
      Object.fromEntries(products)
    );

    return (
      <div className="space-y-6">
        {/* Overall Statistics */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-lg border">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Total Items</p>
                <p className="text-2xl font-bold">{expiryAnalysis.totalItems.toLocaleString()}</p>
              </div>
              <Package className="w-8 h-8 text-blue-500" />
            </div>
          </div>
          
          <div className="bg-white p-4 rounded-lg border">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Expired Items</p>
                <p className="text-2xl font-bold text-red-600">{expiryAnalysis.expiredItems.toLocaleString()}</p>
              </div>
              <XCircle className="w-8 h-8 text-red-500" />
            </div>
          </div>
          
          <div className="bg-white p-4 rounded-lg border">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Total Value</p>
                <p className="text-2xl font-bold">${expiryAnalysis.totalValue.toLocaleString()}</p>
              </div>
              <DollarSign className="w-8 h-8 text-green-500" />
            </div>
          </div>
          
          <div className="bg-white p-4 rounded-lg border">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Expired Value</p>
                <p className="text-2xl font-bold text-red-600">${expiryAnalysis.expiredValue.toLocaleString()}</p>
              </div>
              <TrendingDown className="w-8 h-8 text-red-500" />
            </div>
          </div>
        </div>

        {/* Near Expiry Breakdown */}
        <div className="bg-white rounded-lg border">
          <div className="p-4 border-b">
            <h3 className="font-semibold">Near Expiry Breakdown</h3>
          </div>
          <div className="p-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="text-center p-4 bg-orange-50 rounded-lg">
                <p className="text-sm text-orange-600 mb-1">≤ 30 Days</p>
                <p className="text-2xl font-bold text-orange-600">{expiryAnalysis.nearExpiryItems.within30Days}</p>
              </div>
              <div className="text-center p-4 bg-yellow-50 rounded-lg">
                <p className="text-sm text-yellow-600 mb-1">≤ 60 Days</p>
                <p className="text-2xl font-bold text-yellow-600">{expiryAnalysis.nearExpiryItems.within60Days}</p>
              </div>
              <div className="text-center p-4 bg-blue-50 rounded-lg">
                <p className="text-sm text-blue-600 mb-1">≤ 90 Days</p>
                <p className="text-2xl font-bold text-blue-600">{expiryAnalysis.nearExpiryItems.within90Days}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Category Analysis */}
        <div className="bg-white rounded-lg border">
          <div className="p-4 border-b">
            <h3 className="font-semibold">Category Analysis</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="px-4 py-2 text-left text-sm font-medium">Category</th>
                  <th className="px-4 py-2 text-left text-sm font-medium">Total Items</th>
                  <th className="px-4 py-2 text-left text-sm font-medium">Expired Items</th>
                  <th className="px-4 py-2 text-left text-sm font-medium">Near Expiry</th>
                  <th className="px-4 py-2 text-left text-sm font-medium">Total Value</th>
                  <th className="px-4 py-2 text-left text-sm font-medium">Expired Value</th>
                  <th className="px-4 py-2 text-left text-sm font-medium">Risk %</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(expiryAnalysis.categories || {}).map(([category, analysis]: [string, any]) => (
                  <tr key={category} className="border-b hover:bg-gray-50">
                    <td className="px-4 py-2 font-medium">{category}</td>
                    <td className="px-4 py-2">{analysis.totalItems.toLocaleString()}</td>
                    <td className="px-4 py-2 text-red-600">{analysis.expiredItems.toLocaleString()}</td>
                    <td className="px-4 py-2 text-orange-600">{analysis.nearExpiryItems.toLocaleString()}</td>
                    <td className="px-4 py-2">${analysis.totalValue.toLocaleString()}</td>
                    <td className="px-4 py-2 text-red-600">${analysis.expiredValue.toLocaleString()}</td>
                    <td className="px-4 py-2">
                      <span className={`px-2 py-1 text-xs rounded-full ${
                        analysis.riskPercentage > 20 ? 'bg-red-100 text-red-800' :
                        analysis.riskPercentage > 10 ? 'bg-yellow-100 text-yellow-800' :
                        'bg-green-100 text-green-800'
                      }`}>
                        {analysis.riskPercentage.toFixed(1)}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Financial Impact */}
        <div className="bg-white rounded-lg border">
          <div className="p-4 border-b">
            <h3 className="font-semibold">Financial Impact</h3>
          </div>
          <div className="p-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="text-center p-4 bg-red-50 rounded-lg">
                <p className="text-sm text-red-600 mb-1">Total Cost</p>
                <p className="text-2xl font-bold text-red-600">${financialImpact.totalCost.toLocaleString()}</p>
              </div>
              <div className="text-center p-4 bg-orange-50 rounded-lg">
                <p className="text-sm text-orange-600 mb-1">Revenue Loss</p>
                <p className="text-2xl font-bold text-orange-600">${financialImpact.totalRevenueLoss.toLocaleString()}</p>
              </div>
              <div className="text-center p-4 bg-yellow-50 rounded-lg">
                <p className="text-sm text-yellow-600 mb-1">Margin Loss</p>
                <p className="text-2xl font-bold text-yellow-600">${financialImpact.grossMarginLoss.toLocaleString()}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Render disposals tab
  const renderDisposals = () => (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">Disposal Records</h3>
        <button
          onClick={() => setShowDisposalDialog(true)}
          className="flex items-center space-x-2 px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors"
        >
          <Trash2 className="w-4 h-4" />
          <span>Create Disposal</span>
        </button>
      </div>

      <div className="bg-white rounded-lg border">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="px-4 py-2 text-left text-sm font-medium">ID</th>
                <th className="px-4 py-2 text-left text-sm font-medium">Type</th>
                <th className="px-4 py-2 text-left text-sm font-medium">Status</th>
                <th className="px-4 py-2 text-left text-sm font-medium">Items</th>
                <th className="px-4 py-2 text-left text-sm font-medium">Total Value</th>
                <th className="px-4 py-2 text-left text-sm font-medium">Created</th>
                <th className="px-4 py-2 text-left text-sm font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {disposalRecords.map(record => (
                <tr key={record.id} className="border-b hover:bg-gray-50">
                  <td className="px-4 py-2 font-mono text-sm">{record.id.substring(0, 8)}...</td>
                  <td className="px-4 py-2">
                    <span className="px-2 py-1 text-xs rounded-full bg-gray-100 text-gray-800">
                      {record.type}
                    </span>
                  </td>
                  <td className="px-4 py-2">
                    <span className={`px-2 py-1 text-xs rounded-full ${
                      record.status === DisposalStatus.PENDING ? 'bg-yellow-100 text-yellow-800' :
                      record.status === DisposalStatus.APPROVED ? 'bg-green-100 text-green-800' :
                      record.status === DisposalStatus.REJECTED ? 'bg-red-100 text-red-800' :
                      record.status === DisposalStatus.COMPLETED ? 'bg-blue-100 text-blue-800' :
                      'bg-gray-100 text-gray-800'
                    }`}>
                      {record.status}
                    </span>
                  </td>
                  <td className="px-4 py-2">{record.items.length}</td>
                  <td className="px-4 py-2">${record.totalValue.toLocaleString()}</td>
                  <td className="px-4 py-2">{record.createdAt.toLocaleDateString()}</td>
                  <td className="px-4 py-2">
                    <div className="flex items-center space-x-1">
                      <button
                        onClick={() => {/* View details */}}
                        className="p-1 hover:bg-gray-100 rounded"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      {record.status === DisposalStatus.PENDING && record.approvalRequired && (
                        <button
                          onClick={() => handleApproveDisposal(record.id)}
                          className="p-1 hover:bg-green-100 rounded text-green-600"
                        >
                          <CheckCircle className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        onClick={() => {/* Download documents */}}
                        className="p-1 hover:bg-gray-100 rounded"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  // Render prevention tab
  const renderPrevention = () => {
    const recommendations = generatePreventionRecommendations(expiryAnalysis, inventory);
    
    return (
      <div className="space-y-6">
        <div className="bg-white rounded-lg border">
          <div className="p-4 border-b">
            <h3 className="font-semibold">Prevention Recommendations</h3>
          </div>
          <div className="p-4">
            <div className="space-y-3">
              {recommendations.map((recommendation, index) => (
                <div key={index} className="flex items-start space-x-3 p-3 bg-blue-50 rounded-lg">
                  <AlertCircle className="w-5 h-5 text-blue-600 mt-0.5" />
                  <p className="text-sm text-blue-800">{recommendation}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Configuration */}
        <div className="bg-white rounded-lg border">
          <div className="p-4 border-b">
            <h3 className="font-semibold">Alert Configuration</h3>
          </div>
          <div className="p-4 space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">Alert Thresholds (days)</label>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs text-gray-600 mb-1">Near Expiry 90</label>
                  <input
                    type="number"
                    value={expiryConfig.alertThresholds.nearExpiry90}
                    onChange={(e) => setExpiryConfig(prev => ({
                      ...prev,
                      alertThresholds: { ...prev.alertThresholds, nearExpiry90: parseInt(e.target.value) || 90 }
                    }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-600 mb-1">Near Expiry 60</label>
                  <input
                    type="number"
                    value={expiryConfig.alertThresholds.nearExpiry60}
                    onChange={(e) => setExpiryConfig(prev => ({
                      ...prev,
                      alertThresholds: { ...prev.alertThresholds, nearExpiry60: parseInt(e.target.value) || 60 }
                    }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-600 mb-1">Near Expiry 30</label>
                  <input
                    type="number"
                    value={expiryConfig.alertThresholds.nearExpiry30}
                    onChange={(e) => setExpiryConfig(prev => ({
                      ...prev,
                      alertThresholds: { ...prev.alertThresholds, nearExpiry30: parseInt(e.target.value) || 30 }
                    }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-600 mb-1">Expired</label>
                  <input
                    type="number"
                    value={expiryConfig.alertThresholds.expired}
                    onChange={(e) => setExpiryConfig(prev => ({
                      ...prev,
                      alertThresholds: { ...prev.alertThresholds, expired: parseInt(e.target.value) || 0 }
                    }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    disabled
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <label className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  checked={expiryConfig.autoQuarantine}
                  onChange={(e) => setExpiryConfig(prev => ({ ...prev, autoQuarantine: e.target.checked }))}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="text-sm">Auto-quarantine expired items</span>
              </label>
              
              <label className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  checked={expiryConfig.autoDisposal}
                  onChange={(e) => setExpiryConfig(prev => ({ ...prev, autoDisposal: e.target.checked }))}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="text-sm">Auto-create disposal records</span>
              </label>
              
              <label className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  checked={expiryConfig.disposalApprovalRequired}
                  onChange={(e) => setExpiryConfig(prev => ({ ...prev, disposalApprovalRequired: e.target.checked }))}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="text-sm">Require approval for disposals</span>
              </label>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold">Expiry Management</h2>
          <p className="text-gray-600">Monitor and manage expired inventory</p>
        </div>
        <div className="flex items-center space-x-2">
          <button className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors">
            <Download className="w-4 h-4 mr-2" />
            Export Report
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex space-x-1 bg-gray-100 p-1 rounded-lg">
        {[
          { id: 'alerts', label: 'Alerts', icon: AlertTriangle },
          { id: 'analysis', label: 'Analysis', icon: BarChart3 },
          { id: 'disposals', label: 'Disposals', icon: Trash2 },
          { id: 'prevention', label: 'Prevention', icon: FileText }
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
        {activeTab === 'alerts' && renderAlerts()}
        {activeTab === 'analysis' && renderAnalysis()}
        {activeTab === 'disposals' && renderDisposals()}
        {activeTab === 'prevention' && renderPrevention()}
      </div>
    </div>
  );
}
