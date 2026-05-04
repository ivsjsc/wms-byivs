import { useAuth } from '../contexts/AuthContext';

/**
 * Form validation utilities with automatic orgId injection
 */

export interface ValidationRule {
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  pattern?: RegExp;
  custom?: (value: any, formData?: Record<string, any>) => string | null;
}

export interface ValidationRules {
  [fieldName: string]: ValidationRule;
}

export interface ValidationErrors {
  [fieldName: string]: string;
}

/**
 * Validate a form object against validation rules
 */
export function validateForm(
  data: Record<string, any>,
  rules: ValidationRules
): ValidationErrors {
  const errors: ValidationErrors = {};

  Object.keys(rules).forEach(fieldName => {
    const value = data[fieldName];
    const rule = rules[fieldName];

    // Required validation
    if (rule.required && (!value || (typeof value === 'string' && value.trim() === ''))) {
      errors[fieldName] = 'Trường này là bắt buộc';
      return;
    }

    // Skip other validations if field is empty and not required
    if (!value || (typeof value === 'string' && value.trim() === '')) {
      return;
    }

    // String validations
    if (typeof value === 'string') {
      if (rule.minLength && value.length < rule.minLength) {
        errors[fieldName] = `Tối thiểu ${rule.minLength} ký tự`;
        return;
      }

      if (rule.maxLength && value.length > rule.maxLength) {
        errors[fieldName] = `Tối đa ${rule.maxLength} ký tự`;
        return;
      }

      if (rule.pattern && !rule.pattern.test(value)) {
        errors[fieldName] = 'Định dạng không hợp lệ';
        return;
      }
    }

    // Number validations
    if (typeof value === 'number') {
      if (rule.minLength && value < rule.minLength) {
        errors[fieldName] = `Giá trị tối thiểu là ${rule.minLength}`;
        return;
      }

      if (rule.maxLength && value > rule.maxLength) {
        errors[fieldName] = `Giá trị tối đa là ${rule.maxLength}`;
        return;
      }
    }

    // Custom validation
    if (rule.custom) {
      const customError = rule.custom(value, data);
      if (customError) {
        errors[fieldName] = customError;
        return;
      }
    }
  });

  return errors;
}

/**
 * Inject orgId into form data from auth context
 */
export function injectOrgId(data: Record<string, any>, currentOrgId?: string): Record<string, any> {
  if (!currentOrgId) {
    throw new Error('Organization ID is required but not available');
  }

  return {
    ...data,
    orgId: currentOrgId,
  };
}

/**
 * Hook for form validation with automatic orgId injection
 */
export function useFormValidation(currentOrgId?: string) {
  const validateAndInject = (
    data: Record<string, any>,
    rules: ValidationRules
  ): { isValid: boolean; errors: ValidationErrors; data: Record<string, any> } => {
    // Validate first
    const errors = validateForm(data, rules);
    const isValid = Object.keys(errors).length === 0;

    // Inject orgId if valid
    let finalData = data;
    if (isValid) {
      try {
        finalData = injectOrgId(data, currentOrgId);
      } catch (error) {
        errors.orgId = 'Thiếu thông tin tổ chức';
        return { isValid: false, errors, data };
      }
    }

    return { isValid, errors, data: finalData };
  };

  return { validateAndInject };
}

/**
 * Common validation rules
 */
export const COMMON_RULES: ValidationRules = {
  orgId: {
    required: true,
  },
  name: {
    required: true,
    minLength: 2,
    maxLength: 100,
  },
  sku: {
    required: true,
    minLength: 1,
    maxLength: 50,
    pattern: /^[A-Z0-9_-]+$/i,
  },
  email: {
    required: true,
    pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  },
  phone: {
    pattern: /^[0-9+\-\s()]+$/,
  },
  quantity: {
    required: true,
    custom: (value: number) => {
      if (isNaN(value) || value < 0) {
        return 'Số lượng phải là số dương';
      }
      return null;
    },
  },
  price: {
    required: true,
    custom: (value: number) => {
      if (isNaN(value) || value < 0) {
        return 'Giá phải là số dương';
      }
      return null;
    },
  },
};

/**
 * Product-specific validation rules
 */
export const PRODUCT_RULES: ValidationRules = {
  name: {
    required: true,
    minLength: 2,
    maxLength: 100,
  },
  sku: {
    required: true,
    minLength: 1,
    maxLength: 50,
    pattern: /^[A-Z0-9_-]+$/i,
    custom: (value: string) => {
      if (!/^[A-Z0-9_-]+$/i.test(value)) {
        return 'SKU chỉ chứa ký tự chữ, số, gạch nối và gạch dưới';
      }
      return null;
    },
  },
  barcode: {
    maxLength: 50,
    pattern: /^[0-9]+$/,
    custom: (value: string) => {
      if (value && !/^[0-9]+$/.test(value)) {
        return 'Barcode chỉ chứa số';
      }
      return null;
    },
  },
  unit: {
    required: true,
  },
  cost: {
    custom: (value: number) => {
      if (value !== undefined && (isNaN(value) || value < 0)) {
        return 'Giá vốn phải là số dương';
      }
      return null;
    },
  },
  price: {
    custom: (value: number) => {
      if (value !== undefined && (isNaN(value) || value < 0)) {
        return 'Giá bán phải là số dương';
      }
      return null;
    },
  },
  minStock: {
    custom: (value: number) => {
      if (value !== undefined && (isNaN(value) || value < 0)) {
        return 'Tồn kho tối thiểu phải là số dương';
      }
      return null;
    },
  },
};

/**
 * Transaction-specific validation rules
 */
export const TRANSACTION_RULES: ValidationRules = {
  warehouse: {
    required: true,
    minLength: 1,
  },
  type: {
    required: true,
    custom: (value: string) => {
      if (!['IN', 'OUT'].includes(value)) {
        return 'Loại giao dịch phải là IN hoặc OUT';
      }
      return null;
    },
  },
  items: {
    required: true,
    custom: (items: any[]) => {
      if (!Array.isArray(items) || items.length === 0) {
        return 'Phải có ít nhất một mặt hàng';
      }
      
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (!item.sku || !item.qty || item.qty <= 0) {
          return `Mặt hàng ${i + 1} thiếu thông tin hoặc số lượng không hợp lệ`;
        }
      }
      
      return null;
    },
  },
  supplier: {
    custom: (value: string, formData: any) => {
      if (formData.type === 'IN' && (!value || value.trim() === '')) {
        return 'Nhà cung cấp là bắt buộc đối với phiếu nhập';
      }
      return null;
    },
  },
  customer: {
    custom: (value: string, formData: any) => {
      if (formData.type === 'OUT' && (!value || value.trim() === '')) {
        return 'Khách hàng là bắt buộc đối với phiếu xuất';
      }
      return null;
    },
  },
};

/**
 * Stocktake-specific validation rules
 */
export const STOCKTAKE_RULES: ValidationRules = {
  warehouse: {
    required: true,
    minLength: 1,
  },
  zone: {
    required: true,
    minLength: 1,
  },
  target: {
    required: true,
    custom: (value: number) => {
      if (isNaN(value) || value < 0) {
        return 'Mục tiêu phải là số dương';
      }
      return null;
    },
  },
  items: {
    custom: (items: any[]) => {
      if (!Array.isArray(items)) {
        return 'Danh sách mặt hàng không hợp lệ';
      }
      
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (!item.sku) {
          return `Mặt hàng ${i + 1} thiếu SKU`;
        }
        if (item.actualQty < 0) {
          return `Số lượng thực tế của ${item.sku} không thể âm`;
        }
      }
      
      return null;
    },
  },
};

/**
 * Enhanced validation function that supports cross-field validation
 */
export function validateFormAdvanced(
  data: Record<string, any>,
  rules: ValidationRules
): ValidationErrors {
  const errors: ValidationErrors = {};

  Object.keys(rules).forEach(fieldName => {
    const value = data[fieldName];
    const rule = rules[fieldName];

    // Required validation
    if (rule.required && (!value || (typeof value === 'string' && value.trim() === ''))) {
      errors[fieldName] = 'Trường này là bắt buộc';
      return;
    }

    // Skip other validations if field is empty and not required
    if (!value || (typeof value === 'string' && value.trim() === '')) {
      return;
    }

    // Custom validation with access to entire form data
    if (rule.custom) {
      const customError = rule.custom(value, data);
      if (customError) {
        errors[fieldName] = customError;
        return;
      }
    }

    // Other validations remain the same
    if (typeof value === 'string') {
      if (rule.minLength && value.length < rule.minLength) {
        errors[fieldName] = `Tối thiểu ${rule.minLength} ký tự`;
        return;
      }

      if (rule.maxLength && value.length > rule.maxLength) {
        errors[fieldName] = `Tối đa ${rule.maxLength} ký tự`;
        return;
      }

      if (rule.pattern && !rule.pattern.test(value)) {
        errors[fieldName] = 'Định dạng không hợp lệ';
        return;
      }
    }

    if (typeof value === 'number') {
      if (rule.minLength && value < rule.minLength) {
        errors[fieldName] = `Giá trị tối thiểu là ${rule.minLength}`;
        return;
      }

      if (rule.maxLength && value > rule.maxLength) {
        errors[fieldName] = `Giá trị tối đa là ${rule.maxLength}`;
        return;
      }
    }
  });

  return errors;
}
