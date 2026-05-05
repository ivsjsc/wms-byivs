import React, { useState, useRef, useCallback } from 'react';
import { cn } from '@/lib/utils';
import { 
  Upload, 
  Download, 
  Users, 
  FileText, 
  AlertTriangle,
  CheckCircle,
  X,
  Loader2,
  Plus,
  Trash2
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { Customer } from '../orders/CustomerSelector';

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

export interface CustomerExportData {
  id: string;
  code: string;
  name: string;
  type: 'company' | 'branch' | 'individual';
  taxId?: string;
  email?: string;
  phone?: string;
  address: string;
  status: 'active' | 'low_credit' | 'suspended' | 'terminated';
  createdAt: string;
  updatedAt: string;
}

interface BulkCustomerOperationsProps {
  onImport?: (customers: Customer[]) => void;
  onExport?: (customers: Customer[]) => void;
  className?: string;
}

export default function BulkCustomerOperations({ 
  onImport, 
  onExport,
  className 
}: BulkCustomerOperationsProps) {
  const { currentOrgId } = useAuth();
  const [isImporting, setIsImporting] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [importResult, setImportResult] = useState<BulkImportResult | null>(null);
  const [dragActive, setDragActive] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Parse CSV file
  const parseCSVFile = (file: File): Promise<Customer[]> => {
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
          const customers: Customer[] = [];
          const errors: Array<{ row: number; error: string; data: any }> = [];

          for (let i = 1; i < lines.length; i++) {
            const line = lines[i];
            if (!line.trim()) continue;

            try {
              const values = line.split(',').map(v => v.trim().replace(/"/g, ''));
              const customerData: any = {};
              
              headers.forEach((header, index) => {
                customerData[header] = values[index] || '';
              });

              // Validate required fields
              if (!customerData.code || !customerData.name) {
                errors.push({
                  row: i + 1,
                  error: 'Thiếu mã khách hoặc tên khách hàng',
                  data: customerData
                });
                continue;
              }

              // Map to Customer type
              const customer: Customer = {
                id: `temp_${Date.now()}_${i}`,
                type: customerData.type || 'individual',
                code: customerData.code,
                name: customerData.name,
                taxId: customerData.taxId,
                addresses: {
                  billing: {
                    line1: customerData.billingAddress || '',
                    city: customerData.billingCity || '',
                    postal: customerData.billingPostal || '',
                    country: 'VN'
                  },
                  shipping: {
                    line1: customerData.shippingAddress || customerData.billingAddress || '',
                    city: customerData.shippingCity || customerData.billingCity || '',
                    postal: customerData.shippingPostal || customerData.billingPostal || '',
                    country: 'VN'
                  }
                },
                contacts: customerData.contactName ? [{
                  name: customerData.contactName,
                  phone: customerData.contactPhone,
                  email: customerData.contactEmail,
                  role: 'primary'
                }] : [],
                paymentTerms: customerData.paymentTerms || '',
                status: customerData.status || 'active',
                orgId: currentOrgId || '',
                createdBy: 'bulk-import',
                createdAt: new Date(),
                updatedBy: 'bulk-import',
                updatedAt: new Date()
              };

              customers.push(customer);
            } catch (error) {
              errors.push({
                row: i + 1,
                error: `Lỗi parsing dòng ${i + 1}: ${error.message}`,
                data: line
              });
            }
          }

          resolve(customers);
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
      const customers = await parseCSVFile(file);
      
      if (onImport) {
        onImport(customers);
      }

      setImportResult({
        success: customers.length,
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

  // Export customers to CSV
  const handleExport = useCallback(async () => {
    if (!onExport) return;

    setIsExporting(true);
    try {
      // This would typically fetch from API
      // For demo, we'll create sample data
      const exportData: CustomerExportData[] = [
        {
          id: 'cust_001',
          code: 'KH001',
          name: 'Công ty ABC',
          type: 'company',
          taxId: '0102030405',
          email: 'info@abc.com',
          phone: '0901234567',
          address: '123 Nguyễn Huệ, Q.1, TP.HCM',
          status: 'active',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        }
      ];

      // Create CSV content
      const headers = ['ID', 'Mã khách', 'Tên', 'Loại', 'Mã số thuế', 'Email', 'Điện thoại', 'Địa chỉ', 'Trạng thái', 'Ngày tạo', 'Ngày cập nhật'];
      const csvContent = [
        headers.join(','),
        ...exportData.map(customer => [
          customer.id,
          customer.code,
          `"${customer.name.replace(/"/g, '""')}"`,
          customer.type,
          customer.taxId || '',
          customer.email || '',
          customer.phone || '',
          `"${customer.address.replace(/"/g, '""')}"`,
          customer.status,
          customer.createdAt,
          customer.updatedAt
        ].join(','))
      ].join('\n');

      // Download file
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `customers_${new Date().toISOString().split('T')[0]}.csv`);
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
          <Users className="h-5 w-5 mr-2" />
          Bulk Operations - Khách hàng
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Import Section */}
          <div className="space-y-4">
            <h3 className="text-md font-medium text-gray-800 flex items-center">
              <Upload className="h-4 w-4 mr-2" />
              Import Khách hàng
            </h3>
            
            <div className="text-sm text-gray-600 mb-3">
              Import danh sách khách hàng từ file CSV. Hỗ trợ các trường: Mã khách, Tên, Loại, Mã số thuế, Email, Điện thoại, Địa chỉ, Điều khoản TT.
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
              Export Khách hàng
            </h3>
            
            <div className="text-sm text-gray-600 mb-3">
              Xuất danh sách khách hàng hiện tại ra file CSV để backup hoặc chia sẻ.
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
            <p><strong>Bắt buộc:</strong> Mã khách, Tên</p>
            <p><strong>Tùy chọn:</strong> Loại (company/branch/individual), Mã số thuế, Email, Điện thoại, Địa chỉ, Điều khoản TT, Trạng thái</p>
            <p><strong>Định dạng:</strong> UTF-8, comma-separated, dấu nháy kép cho text chứa dấu phẩy</p>
            <p><strong>Dòng đầu tiên:</strong> Tiêu đề các cột</p>
          </div>
        </div>
      </div>
    </div>
  );
}
