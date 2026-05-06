import React, { useState } from 'react';
import { SupplierForm } from '../components/SupplierForm';
import { LanguageSwitcher } from '../components/LanguageSwitcher';

interface SupplierData {
  code: string;
  name: string;
  legalName: string;
  taxCode: string;
  productGroups: string[];
  contactPerson: string;
  phone: string;
  email: string;
  city: string;
  address: string;
  bank: string;
  accountNumber: string;
  paymentTerms: string;
  creditLimit: number;
  rating: number;
  status: string;
  notes: string;
}

/**
 * Add Supplier Page - Complete supplier creation interface
 */
export function AddSupplier() {
  const [isLoading, setIsLoading] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  const handleSave = async (supplierData: SupplierData) => {
    setIsLoading(true);
    
    try {
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      console.log('Supplier data to save:', supplierData);
      
      // Show success message
      setShowSuccess(true);
      
      // Hide success message after 3 seconds
      setTimeout(() => {
        setShowSuccess(false);
      }, 3000);
      
    } catch (error) {
      console.error('Error saving supplier:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancel = () => {
    console.log('Supplier creation cancelled');
    // Navigate back or handle cancel logic
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center space-x-4">
              <button
                onClick={handleCancel}
                className="p-2 rounded-md hover:bg-gray-100"
                data-lang-key="common.back"
              >
                ← Quay lại
              </button>
              <h1 className="text-xl font-semibold text-gray-900" data-lang-key="supplier.addNew">
                Thêm Nhà Cung Cấp Mới
              </h1>
            </div>
            
            <LanguageSwitcher />
          </div>
        </div>
      </div>

      {/* Success Message */}
      {showSuccess && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-4">
          <div className="bg-green-50 border border-green-200 rounded-md p-4">
            <div className="flex">
              <div className="flex-shrink-0">
                <svg className="h-5 w-5 text-green-400" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="ml-3">
                <h3 className="text-sm font-medium text-green-800" data-lang-key="supplier.saveSuccess">
                  Nhà cung cấp đã được tạo thành công!
                </h3>
                <div className="mt-2 text-sm text-green-700">
                  <p data-lang-key="supplier.saveSuccessDesc">
                    Thông tin nhà cung cấp đã được lưu vào hệ thống.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <SupplierForm
          onSave={handleSave}
          onCancel={handleCancel}
          isLoading={isLoading}
        />
      </div>

      {/* Footer */}
      <div className="bg-white border-t border-gray-200 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="text-center text-sm text-gray-500">
            <p data-lang-key="app.footer">
              © 2024 WMS by IVS - Hệ thống quản lý kho thông minh
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
