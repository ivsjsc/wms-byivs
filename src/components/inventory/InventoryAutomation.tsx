import React, { useState } from 'react';
import { cn } from '@/lib/utils';
import { 
  Upload, 
  Download, 
  FileText, 
  Zap, 
  Settings, 
  Play, 
  Pause, 
  RefreshCw,
  CheckCircle,
  AlertTriangle,
  Clock,
  ArrowRight,
  Package,
  Barcode,
  Plus,
  Trash2,
  Save
} from 'lucide-react';
import ProductAutocomplete from './ProductAutocomplete';

interface ImportConfig {
  source: 'csv' | 'api' | 'manual';
  autoPrint: boolean;
  autoAssign: boolean;
  schedule: string;
}

interface ExportConfig {
  source: 'pos' | 'ecommerce' | 'manual';
  autoPrint: boolean;
  autoConfirm: boolean;
  priority: 'normal' | 'urgent' | 'express';
}

interface ManualImportItem {
  id: string;
  sku: string;
  productName: string;
  quantity: number;
  unit: string;
  price: number;
  expiryDate?: string;
  batchNumber?: string;
  notes?: string;
  selectedProduct?: any;
}

export default function InventoryAutomation() {
  const [importConfig, setImportConfig] = useState<ImportConfig>({
    source: 'csv',
    autoPrint: true,
    autoAssign: true,
    schedule: '0 9 * * *'
  });

  const [exportConfig, setExportConfig] = useState<ExportConfig>({
    source: 'ecommerce',
    autoPrint: true,
    autoConfirm: false,
    priority: 'normal'
  });

  const [isImportRunning, setIsImportRunning] = useState(false);
  const [isExportRunning, setIsExportRunning] = useState(false);
  
  // Manual Import State
  const [manualImportItems, setManualImportItems] = useState<ManualImportItem[]>([]);
  const [showManualImport, setShowManualImport] = useState(false);

  // Manual Import Functions
  const addManualImportItem = () => {
    const newItem: ManualImportItem = {
      id: Date.now().toString(),
      sku: '',
      productName: '',
      quantity: 1,
      unit: 'cái',
      price: 0,
      selectedProduct: null,
    };
    setManualImportItems([...manualImportItems, newItem]);
  };

  const updateManualImportItem = (id: string, field: keyof ManualImportItem, value: any) => {
    setManualImportItems(items =>
      items.map(item =>
        item.id === id ? { ...item, [field]: value } : item
      )
    );
  };

  const removeManualImportItem = (id: string) => {
    setManualImportItems(items => items.filter(item => item.id !== id));
  };

  const handleProductSelect = (itemId: string, product: any) => {
    updateManualImportItem(itemId, 'sku', product.sku);
    updateManualImportItem(itemId, 'productName', product.name);
    updateManualImportItem(itemId, 'selectedProduct', product);
    updateManualImportItem(itemId, 'unit', product.unit || 'cái');
    updateManualImportItem(itemId, 'price', product.price || 0);
  };

  const saveManualImport = () => {
    // Here you would save to Firestore
    console.log('Saving manual import:', manualImportItems);
    // Reset form
    setManualImportItems([]);
    setShowManualImport(false);
  };

  return (
    <div className="space-y-6">
      {/* Import Automation */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-blue-50 rounded-lg">
                <Upload className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900">Tự động Nhập kho</h3>
                <p className="text-sm text-gray-500">Quy trình nhập kho tự động từ CSV/API</p>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <button
                onClick={() => setIsImportRunning(!isImportRunning)}
                className={cn(
                  "flex items-center space-x-2 px-4 py-2 rounded-lg font-medium transition-colors",
                  isImportRunning 
                    ? "bg-red-50 text-red-700 hover:bg-red-100" 
                    : "bg-green-50 text-green-700 hover:bg-green-100"
                )}
              >
                {isImportRunning ? (
                  <>
                    <Pause className="w-4 h-4" />
                    <span>Dừng</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" />
                    <span>Bắt đầu</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Source Selection */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { id: 'csv', name: 'File CSV', icon: FileText, desc: 'Tải lên file CSV' },
              { id: 'api', name: 'API Integration', icon: Zap, desc: 'Kết nối API外部' },
              { id: 'manual', name: 'Nhập thủ công', icon: Package, desc: 'Nhập liệu thủ công' }
            ].map((source) => {
              const Icon = source.icon;
              return (
                <button
                  key={source.id}
                  onClick={() => setImportConfig(prev => ({ ...prev, source: source.id as any }))}
                  className={cn(
                    "p-4 border-2 rounded-lg text-left transition-all",
                    importConfig.source === source.id
                      ? "border-blue-500 bg-blue-50"
                      : "border-gray-200 hover:border-gray-300"
                  )}
                >
                  <Icon className={cn(
                    "w-6 h-6 mb-2",
                    importConfig.source === source.id ? "text-blue-600" : "text-gray-400"
                  )} />
                  <h4 className="font-medium text-gray-900">{source.name}</h4>
                  <p className="text-sm text-gray-500 mt-1">{source.desc}</p>
                </button>
              );
            })}
          </div>

          {/* Automation Settings */}
          <div className="space-y-4">
            <h4 className="text-sm font-medium text-gray-900">Cài đặt Tự động hóa</h4>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                <input
                  type="checkbox"
                  checked={importConfig.autoPrint}
                  onChange={(e) => setImportConfig(prev => ({ ...prev, autoPrint: e.target.checked }))}
                  className="w-4 h-4 text-blue-600 rounded border-gray-300"
                />
                <div className="flex-1">
                  <div className="flex items-center space-x-2">
                    <FileText className="w-4 h-4 text-gray-400" />
                    <span className="text-sm font-medium text-gray-900">Tự động in phiếu nhập</span>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">In phiếu nhập kho tự động khi xác nhận</p>
                </div>
              </label>

              <label className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                <input
                  type="checkbox"
                  checked={importConfig.autoAssign}
                  onChange={(e) => setImportConfig(prev => ({ ...prev, autoAssign: e.target.checked }))}
                  className="w-4 h-4 text-blue-600 rounded border-gray-300"
                />
                <div className="flex-1">
                  <div className="flex items-center space-x-2">
                    <Barcode className="w-4 h-4 text-gray-400" />
                    <span className="text-sm font-medium text-gray-900">Tự động gán vị trí</span>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">Gán vị trí kho tự động cho hàng nhập</p>
                </div>
              </label>
            </div>
          </div>

          {/* Manual Import Section */}
          {importConfig.source === 'manual' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-medium text-gray-900">Nhập kho thủ công</h4>
                <button
                  onClick={() => setShowManualImport(!showManualImport)}
                  className="text-sm text-blue-600 hover:text-blue-700 font-medium"
                >
                  {showManualImport ? 'Ẩn form' : 'Hiển thị form'}
                </button>
              </div>
              
              {showManualImport && (
                <div className="border border-gray-200 rounded-lg p-4 space-y-4">
                  {/* Add Item Button */}
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600">
                      {manualImportItems.length} mặt hàng
                    </span>
                    <button
                      onClick={addManualImportItem}
                      className="flex items-center space-x-2 px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                      <span className="text-sm">Thêm hàng hóa</span>
                    </button>
                  </div>

                  {/* Items List */}
                  {manualImportItems.length > 0 && (
                    <div className="space-y-3">
                      {manualImportItems.map((item) => (
                        <div key={item.id} className="border border-gray-200 rounded-lg p-4 space-y-3">
                          <div className="flex items-center justify-between">
                            <h5 className="text-sm font-medium text-gray-900">
                              Hàng hóa #{manualImportItems.indexOf(item) + 1}
                            </h5>
                            <button
                              onClick={() => removeManualImportItem(item.id)}
                              className="text-red-600 hover:text-red-700"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {/* Product Selection */}
                            <div className="md:col-span-2">
                              <label className="block text-sm font-medium text-gray-700 mb-1">
                                Sản phẩm
                              </label>
                              <ProductAutocomplete
                                value={item.sku}
                                onChange={(product) => handleProductSelect(item.id, product)}
                                placeholder="Nhập SKU hoặc Tên hàng..."
                              />
                            </div>

                            {/* Quantity */}
                            <div>
                              <label className="block text-sm font-medium text-gray-700 mb-1">
                                Số lượng
                              </label>
                              <input
                                type="number"
                                min="1"
                                value={item.quantity}
                                onChange={(e) => updateManualImportItem(item.id, 'quantity', parseInt(e.target.value) || 1)}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                              />
                            </div>

                            {/* Unit */}
                            <div>
                              <label className="block text-sm font-medium text-gray-700 mb-1">
                                Đơn vị
                              </label>
                              <select
                                value={item.unit}
                                onChange={(e) => updateManualImportItem(item.id, 'unit', e.target.value)}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                              >
                                <option value="cái">Cái</option>
                                <option value="hộp">Hộp</option>
                                <option value="thùng">Thùng</option>
                                <option value="kg">Kg</option>
                                <option value="lít">Lít</option>
                                <option value="mét">Mét</option>
                              </select>
                            </div>

                            {/* Price */}
                            <div>
                              <label className="block text-sm font-medium text-gray-700 mb-1">
                                Đơn giá (VNĐ)
                              </label>
                              <input
                                type="number"
                                min="0"
                                value={item.price}
                                onChange={(e) => updateManualImportItem(item.id, 'price', parseInt(e.target.value) || 0)}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                              />
                            </div>

                            {/* Batch Number */}
                            <div>
                              <label className="block text-sm font-medium text-gray-700 mb-1">
                                Số lô (tùy chọn)
                              </label>
                              <input
                                type="text"
                                value={item.batchNumber || ''}
                                onChange={(e) => updateManualImportItem(item.id, 'batchNumber', e.target.value)}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                              />
                            </div>

                            {/* Expiry Date */}
                            <div>
                              <label className="block text-sm font-medium text-gray-700 mb-1">
                                Hạn sử dụng (tùy chọn)
                              </label>
                              <input
                                type="date"
                                value={item.expiryDate || ''}
                                onChange={(e) => updateManualImportItem(item.id, 'expiryDate', e.target.value)}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                              />
                            </div>

                            {/* Notes */}
                            <div className="md:col-span-2">
                              <label className="block text-sm font-medium text-gray-700 mb-1">
                                Ghi chú (tùy chọn)
                              </label>
                              <textarea
                                value={item.notes || ''}
                                onChange={(e) => updateManualImportItem(item.id, 'notes', e.target.value)}
                                rows={2}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Save Button */}
                  {manualImportItems.length > 0 && (
                    <div className="flex items-center justify-between pt-4 border-t border-gray-200">
                      <div className="text-sm text-gray-600">
                        Tổng cộng: {manualImportItems.reduce((sum, item) => sum + item.quantity, 0)} sản phẩm
                      </div>
                      <button
                        onClick={saveManualImport}
                        className="flex items-center space-x-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                      >
                        <Save className="w-4 h-4" />
                        <span>Lưu phiếu nhập</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Schedule */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-900">Lịch trình tự động</label>
            <div className="flex items-center space-x-3">
              <Clock className="w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={importConfig.schedule}
                onChange={(e) => setImportConfig(prev => ({ ...prev, schedule: e.target.value }))}
                placeholder="0 9 * * * (9:00 AM hàng ngày)"
                className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
              <button className="p-2 text-gray-400 hover:text-gray-600">
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Export Automation */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-green-50 rounded-lg">
                <Download className="w-5 h-5 text-green-600" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900">Tự động Xuất kho</h3>
                <p className="text-sm text-gray-500">Xuất kho tự động theo đơn hàng</p>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <button
                onClick={() => setIsExportRunning(!isExportRunning)}
                className={cn(
                  "flex items-center space-x-2 px-4 py-2 rounded-lg font-medium transition-colors",
                  isExportRunning 
                    ? "bg-red-50 text-red-700 hover:bg-red-100" 
                    : "bg-green-50 text-green-700 hover:bg-green-100"
                )}
              >
                {isExportRunning ? (
                  <>
                    <Pause className="w-4 h-4" />
                    <span>Dừng</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" />
                    <span>Bắt đầu</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Source Selection */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { id: 'pos', name: 'POS System', icon: Package, desc: 'Đồng bộ từ điểm bán' },
              { id: 'ecommerce', name: 'E-commerce', icon: Zap, desc: 'Từ website TMĐT' },
              { id: 'manual', name: 'Tạo thủ công', icon: FileText, desc: 'Tạo đơn hàng thủ công' }
            ].map((source) => {
              const Icon = source.icon;
              return (
                <button
                  key={source.id}
                  onClick={() => setExportConfig(prev => ({ ...prev, source: source.id as any }))}
                  className={cn(
                    "p-4 border-2 rounded-lg text-left transition-all",
                    exportConfig.source === source.id
                      ? "border-green-500 bg-green-50"
                      : "border-gray-200 hover:border-gray-300"
                  )}
                >
                  <Icon className={cn(
                    "w-6 h-6 mb-2",
                    exportConfig.source === source.id ? "text-green-600" : "text-gray-400"
                  )} />
                  <h4 className="font-medium text-gray-900">{source.name}</h4>
                  <p className="text-sm text-gray-500 mt-1">{source.desc}</p>
                </button>
              );
            })}
          </div>

          {/* Priority Settings */}
          <div className="space-y-4">
            <h4 className="text-sm font-medium text-gray-900">Ưu tiên xử lý</h4>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                { id: 'normal', name: 'Bình thường', color: 'blue', desc: 'Xử lý theo thứ tự' },
                { id: 'urgent', name: 'Khẩn cấp', color: 'orange', desc: 'Ưu tiên cao' },
                { id: 'express', name: 'Giao nhanh', color: 'red', desc: 'Xử lý ngay lập tức' }
              ].map((priority) => (
                <button
                  key={priority.id}
                  onClick={() => setExportConfig(prev => ({ ...prev, priority: priority.id as any }))}
                  className={cn(
                    "p-3 border rounded-lg text-left transition-all",
                    exportConfig.priority === priority.id
                      ? `border-${priority.color}-500 bg-${priority.color}-50`
                      : "border-gray-200 hover:border-gray-300"
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-gray-900">{priority.name}</span>
                    {exportConfig.priority === priority.id && (
                      <CheckCircle className={`w-4 h-4 text-${priority.color}-600`} />
                    )}
                  </div>
                  <p className="text-xs text-gray-500 mt-1">{priority.desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Automation Options */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
              <input
                type="checkbox"
                checked={exportConfig.autoPrint}
                onChange={(e) => setExportConfig(prev => ({ ...prev, autoPrint: e.target.checked }))}
                className="w-4 h-4 text-blue-600 rounded border-gray-300"
              />
              <div className="flex-1">
                <div className="flex items-center space-x-2">
                  <FileText className="w-4 h-4 text-gray-400" />
                  <span className="text-sm font-medium text-gray-900">Tự động in phiếu xuất</span>
                </div>
                <p className="text-xs text-gray-500 mt-1">In phiếu xuất khi xác nhận đơn</p>
              </div>
            </label>

            <label className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
              <input
                type="checkbox"
                checked={exportConfig.autoConfirm}
                onChange={(e) => setExportConfig(prev => ({ ...prev, autoConfirm: e.target.checked }))}
                className="w-4 h-4 text-blue-600 rounded border-gray-300"
              />
              <div className="flex-1">
                <div className="flex items-center space-x-2">
                  <CheckCircle className="w-4 h-4 text-gray-400" />
                  <span className="text-sm font-medium text-gray-900">Tự động xác nhận</span>
                </div>
                <p className="text-xs text-gray-500 mt-1">Xác nhận tự động nếu đủ tồn kho</p>
              </div>
            </label>
          </div>
        </div>
      </div>

      {/* Process Flow */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Luồng xử lý Tự động</h3>
        
        <div className="space-y-4">
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                <Upload className="w-4 h-4 text-blue-600" />
              </div>
              <span className="text-sm font-medium text-gray-900">Nhập dữ liệu</span>
            </div>
            
            <ArrowRight className="w-4 h-4 text-gray-400" />
            
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-purple-100 rounded-full flex items-center justify-center">
                <Settings className="w-4 h-4 text-purple-600" />
              </div>
              <span className="text-sm font-medium text-gray-900">Xử lý tự động</span>
            </div>
            
            <ArrowRight className="w-4 h-4 text-gray-400" />
            
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                <CheckCircle className="w-4 h-4 text-green-600" />
              </div>
              <span className="text-sm font-medium text-gray-900">Cập nhật kho</span>
            </div>
            
            <ArrowRight className="w-4 h-4 text-gray-400" />
            
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-orange-100 rounded-full flex items-center justify-center">
                <FileText className="w-4 h-4 text-orange-600" />
              </div>
              <span className="text-sm font-medium text-gray-900">In phiếu</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
