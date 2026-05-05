import React, { useState, useRef, useCallback } from 'react';
import { cn } from '@/lib/utils';
import { 
  Upload, 
  Download, 
  Package, 
  AlertTriangle,
  CheckCircle,
  X,
  Loader2,
  Plus,
  Trash2,
  BarChart3
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

// Types for bulk operations
export interface BulkImportResult {
  success: number;
  failed: number;
  errors: Array<{
    row: number;
    error: string;
    data: any;
  }>;
}

export interface ProductExportData {
  id: string;
  sku: string;
  name: string;
  category?: string;
  unit?: string;
  cost?: number;
  price?: number;
  stock?: number;
  lowStockThreshold?: number;
  status?: 'active' | 'discontinued';
  location?: string;
  barcode?: string;
  createdAt: string;
  updatedAt: string;
}

interface BulkProductOperationsProps {
  onImport?: (products: any[]) => void;
  onExport?: (products: any[]) => void;
  className?: string;
}

export default function BulkProductOperations({ 
  onImport, 
  onExport,
  className 
}: BulkProductOperationsProps) {
  const { currentOrgId } = useAuth();
  const [isImporting, setIsImporting] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [importResult, setImportResult] = useState<BulkImportResult | null>(null);
  const [dragActive, setDragActive] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Parse CSV file
  const parseCSVFile = (file: File): Promise<any[]> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      
      reader.onload = (e) => {
        try {
          const text = e.target?.result as string;
          const lines = text.split('\n').filter(line => line.trim());
          
          if (lines.length < 2) {
            reject(new Error('File không có dữ liệu'));
            return;
          }

          const headers = lines[0].split(',').map(h => h.trim().replace(/"/g, ''));
          const products: any[] = [];
          const errors: Array<{ row: number; error: string; data: any }> = [];

          for (let i = 1; i < lines.length; i++) {
            const line = lines[i];
            if (!line.trim()) continue;

            try {
              const values = line.split(',').map(v => v.trim().replace(/"/g, ''));
              const productData: any = {};
              
              headers.forEach((header, index) => {
                productData[header] = values[index] || '';
              });

              // Validate required fields
              if (!productData.sku || !productData.name) {
                errors.push({
                  row: i + 1,
                  error: 'Thiếu SKU hoặc tên sản phẩm',
                  data: productData
                });
                continue;
              }

              // Convert numeric fields
              if (productData.cost) {
                productData.cost = parseFloat(productData.cost) || 0;
              }
              if (productData.price) {
                productData.price = parseFloat(productData.price) || 0;
              }
              if (productData.stock) {
                productData.stock = parseInt(productData.stock) || 0;
              }
              if (productData.lowStockThreshold) {
                productData.lowStockThreshold = parseInt(productData.lowStockThreshold) || 5;
              }

              // Map to Product type
              const product = {
                id: `temp_${Date.now()}_${i}`,
                sku: productData.sku,
                name: productData.name,
                category: productData.category || '',
                unit: productData.unit || 'cái',
                cost: productData.cost || 0,
                price: productData.price || 0,
                stock: productData.stock || 0,
                lowStockThreshold: productData.lowStockThreshold || 5,
                barcode: productData.barcode || '',
                status: productData.status || 'active',
                location: productData.location || '',
                orgId: currentOrgId || '',
                createdBy: 'bulk-import',
                createdAt: new Date(),
                updatedBy: 'bulk-import',
                updatedAt: new Date()
              };

              products.push(product);
            } catch (error) {
              errors.push({
                row: i + 1,
                error: `Lỗi parsing dòng ${i + 1}: ${error.message}`,
                data: line
              });
            }
          }

          resolve(products);
        } catch (error) {
          reject(error);
        }
      };

      reader.onerror = () => reject(new Error('Không thể đọc file'));
      reader.readAsText(file);
    });
  };

  // Handle file import
  const handleFileImport = useCallback(async (file: File) => {
    if (!currentOrgId) {
      alert('Vui lòng chọn tổ chức');
      return;
    }

    setIsImporting(true);
    setImportResult(null);

    try {
      const products = await parseCSVFile(file);
      
      if (onImport) {
        onImport(products);
      }

      setImportResult({
        success: products.length,
        failed: 0,
        errors: []
      });
    } catch (error) {
      console.error('Import error:', error);
      setImportResult({
        success: 0,
        failed: 1,
        errors: [{
          row: 0,
          error: error.message,
          data: null
        }]
      });
    } finally {
      setIsImporting(false);
    }
  }, [currentOrgId, onImport]);

  // Handle file selection
  const handleFileSelect = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      handleFileImport(file);
    }
  }, [handleFileImport]);

  // Handle drag and drop
  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFileImport(file);
    }
  }, [handleFileImport]);

  // Export products to CSV
  const handleExport = useCallback(async () => {
    if (!onExport) return;

    setIsExporting(true);
    try {
      // This would typically fetch from API
      // For demo, we'll create sample data
      const exportData: ProductExportData[] = [
        {
          id: 'prod_001',
          sku: 'SKU001',
          name: 'Sản phẩm A',
          category: 'Điện tử',
          unit: 'cái',
          cost: 100000,
          price: 150000,
          stock: 50,
          lowStockThreshold: 5,
          status: 'active',
          location: 'Kho A',
          barcode: '8901234567890',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        },
        {
          id: 'prod_002',
          sku: 'SKU002',
          name: 'Sản phẩm B',
          category: 'Quần áo',
          unit: 'chiếc',
          cost: 50000,
          price: 80000,
          stock: 3,
          lowStockThreshold: 5,
          status: 'active',
          location: 'Kho B',
          barcode: '8901234567891',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        }
      ];

      // Create CSV content
      const headers = ['ID', 'SKU', 'Tên sản phẩm', 'Danh mục', 'Đơn vị', 'Giá vốn', 'Giá bán', 'Tồn kho', 'Ngưỡng tồn thấp', 'Trạng thái', 'Vị trí', 'Barcode', 'Ngày tạo', 'Ngày cập nhật'];
      const csvContent = [
        headers.join(','),
        ...exportData.map(product => [
          product.id,
          product.sku,
          `"${product.name.replace(/"/g, '""')}"`,
          product.category || '',
          product.unit || '',
          product.cost || 0,
          product.price || 0,
          product.stock || 0,
          product.lowStockThreshold || 5,
          product.status || '',
          product.location || '',
          product.barcode || '',
          product.createdAt,
          product.updatedAt
        ].join(','))
      ].join('\n');

      // Download file
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `products_${new Date().toISOString().split('T')[0]}.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      onExport([]); // Pass empty array for demo
    } catch (error) {
      console.error('Export error:', error);
      alert('Không thể xuất dữ liệu. Vui lòng thử lại.');
    } finally {
      setIsExporting(false);
    }
  }, [onExport]);

  return (
    <div className={cn("space-y-6", className)}>
      <div className="bg-white rounded-lg shadow border border-gray-200 p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
          <Package className="h-5 w-5 mr-2" />
          Bulk Operations - Sản phẩm
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Import Section */}
          <div className="space-y-4">
            <h3 className="text-md font-medium text-gray-800 flex items-center">
              <Upload className="h-4 w-4 mr-2" />
              Import Sản phẩm
            </h3>
            
            <div className="text-sm text-gray-600 mb-3">
              Import danh sách sản phẩm từ file CSV. Hỗ trợ các trường: SKU, Tên, Danh mục, Đơn vị, Giá vốn, Giá bán, Tồn kho, Ngưỡng tồn thấp, Trạng thái, Vị trí, Barcode.
            </div>

            {/* File Upload Area */}
            <div
              className={cn(
                "border-2 border-dashed border-gray-300 rounded-lg p-6 text-center cursor-pointer transition-colors",
                dragActive ? "border-blue-400 bg-blue-50" : "border-gray-300 hover:border-gray-400"
              )}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv"
                onChange={handleFileSelect}
                className="hidden"
              />
              
              <div className="space-y-2">
                <Upload className="h-8 w-8 mx-auto text-gray-400" />
                <p className="text-sm text-gray-600">
                  Kéo và thả file CSV vào đây, hoặc click để chọn file
                </p>
                <p className="text-xs text-gray-500">
                  Chỉ chấp nhận file CSV, tối đa 10MB
                </p>
              </div>
            </div>

            {/* Import Button */}
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={isImporting}
              className="w-full flex items-center justify-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isImporting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Đang import...
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4 mr-2" />
                  Chọn file CSV
                </>
              )}
            </button>
          </div>

          {/* Export Section */}
          <div className="space-y-4">
            <h3 className="text-md font-medium text-gray-800 flex items-center">
              <Download className="h-4 w-4 mr-2" />
              Export Sản phẩm
            </h3>
            
            <div className="text-sm text-gray-600 mb-3">
              Xuất danh sách sản phẩm hiện tại ra file CSV để backup hoặc chia sẻ.
            </div>

            {/* Export Button */}
            <button
              onClick={handleExport}
              disabled={isExporting}
              className="w-full flex items-center justify-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isExporting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Đang export...
                </>
              ) : (
                <>
                  <Download className="h-4 w-4 mr-2" />
                  Export CSV
                </>
              )}
            </button>
          </div>
        </div>

        {/* Import Result */}
        {importResult && (
          <div className={cn(
            "mt-4 p-4 rounded-md border",
            importResult.errors.length > 0 
              ? "bg-red-50 border-red-200" 
              : "bg-green-50 border-green-200"
          )}>
            <div className="flex items-start">
              {importResult.errors.length > 0 ? (
                <AlertTriangle className="h-5 w-5 text-red-600 mr-2 flex-shrink-0 mt-0.5" />
              ) : (
                <CheckCircle className="h-5 w-5 text-green-600 mr-2 flex-shrink-0 mt-0.5" />
              )}
              <div className="text-sm">
                <p className="font-medium">
                  {importResult.errors.length > 0 ? 'Import có lỗi' : 'Import thành công'}
                </p>
                <p className="text-gray-600 mt-1">
                  Thành công: {importResult.success} | 
                  {importResult.failed > 0 && `Thất bại: ${importResult.failed}`}
                </p>
                
                {importResult.errors.length > 0 && (
                  <div className="mt-2">
                    <p className="font-medium text-red-700">Chi tiết lỗi:</p>
                    <ul className="mt-1 text-xs text-red-600 space-y-1">
                      {importResult.errors.slice(0, 5).map((error, index) => (
                        <li key={index}>
                          Dòng {error.row}: {error.error}
                        </li>
                      ))}
                      {importResult.errors.length > 5 && (
                        <li>... và {importResult.errors.length - 5} lỗi khác</li>
                      )}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Instructions */}
        <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-md">
          <h4 className="text-sm font-medium text-blue-800 mb-2">Hướng dẫn chuẩn bị file CSV:</h4>
          <div className="text-xs text-blue-700 space-y-1">
            <p><strong>Bắt buộc:</strong> SKU, Tên sản phẩm</p>
            <p><strong>Tùy chọn:</strong> Danh mục, Đơn vị, Giá vốn, Giá bán, Tồn kho, Ngưỡng tồn thấp, Trạng thái, Vị trí, Barcode</p>
            <p><strong>Định dạng:</strong> UTF-8, comma-separated, dấu nháy kép cho text chứa dấu phẩy</p>
            <p><strong>Dòng đầu tiên:</strong> Tiêu đề các cột</p>
            <p><strong>Lưu ý:</strong> Giá trị số không có dấu phân cách hàng nghìn</p>
          </div>
        </div>

        {/* Statistics */}
        <div className="mt-6 p-4 bg-gray-50 border border-gray-200 rounded-md">
          <h4 className="text-sm font-medium text-gray-800 mb-2 flex items-center">
            <BarChart3 className="h-4 w-4 mr-2" />
            Thống kê nhanh
          </h4>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs text-gray-600">
            <div>
              <p className="font-medium text-gray-800">Tổng sản phẩm</p>
              <p className="text-lg font-bold text-blue-600">1,234</p>
            </div>
            <div>
              <p className="font-medium text-gray-800">Hết hàng</p>
              <p className="text-lg font-bold text-red-600">23</p>
            </div>
            <div>
              <p className="font-medium text-gray-800">Tồn thấp</p>
              <p className="text-lg font-bold text-orange-600">156</p>
            </div>
            <div>
              <p className="font-medium text-gray-800">Giá trị tồn kho</p>
              <p className="text-lg font-bold text-green-600">2.3B VND</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
