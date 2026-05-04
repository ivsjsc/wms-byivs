/**
 * Error handling utilities for Firebase and other errors
 */

// Simple toast implementation
let toastContainer: HTMLDivElement | null = null;

function createToastContainer() {
  if (toastContainer) return toastContainer;
  
  toastContainer = document.createElement('div');
  toastContainer.id = 'toast-container';
  toastContainer.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    z-index: 9999;
    pointer-events: none;
  `;
  document.body.appendChild(toastContainer);
  
  return toastContainer;
}

function createToast(message: string, type: 'success' | 'error' | 'warning' | 'loading'): string {
  const container = createToastContainer();
  const toastId = `toast-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  
  const toast = document.createElement('div');
  toast.setAttribute('data-toast-id', toastId);
  const bgColor = type === 'success' ? 'bg-success/10 border-success/30 text-success' : 
                   type === 'error' ? 'bg-danger/10 border-danger/30 text-danger' :
                   type === 'warning' ? 'bg-warning/10 border-warning/30 text-warning' :
                   'bg-muted/10 border-muted/30 text-muted-foreground';
  
  toast.className = `flex items-center gap-2 px-4 py-3 rounded-lg text-sm font-medium border ${bgColor} mb-2`;
  toast.style.cssText = `
    pointer-events: auto;
    animation: slideIn 0.3s ease-out;
    max-width: 400px;
  `;
  
  const icon = type === 'success' ? '✅' : type === 'error' ? '❌' : type === 'warning' ? '⚠️' : '⏳';
  toast.innerHTML = `<span>${icon}</span><span>${message}</span>`;
  
  container.appendChild(toast);
  
  // Auto remove after duration
  const duration = type === 'loading' ? 0 : type === 'error' ? 5000 : 3000;
  if (duration > 0) {
    setTimeout(() => {
      toast.style.animation = 'slideOut 0.3s ease-in';
      setTimeout(() => {
        if (toast.parentNode) {
          toast.parentNode.removeChild(toast);
        }
      }, 300);
    }, duration);
  }
  
  return toastId;
}

// Add CSS animations
if (!document.getElementById('toast-styles')) {
  const style = document.createElement('style');
  style.id = 'toast-styles';
  style.textContent = `
    @keyframes slideIn {
      from { transform: translateX(100%); opacity: 0; }
      to { transform: translateX(0); opacity: 1; }
    }
    @keyframes slideOut {
      from { transform: translateX(0); opacity: 1; }
      to { transform: translateX(100%); opacity: 0; }
    }
  `;
  document.head.appendChild(style);
}

const toast = {
  success: (message: string) => createToast(message, 'success'),
  error: (message: string) => createToast(message, 'error'),
  loading: (message: string) => createToast(message, 'loading'),
  dismiss: (toastId?: string) => {
    if (toastId && toastContainer) {
      const toast = toastContainer.querySelector(`[data-toast-id="${toastId}"]`);
      if (toast) {
        toast.remove();
      }
    }
  }
};

export interface AppError {
  code?: string;
  message?: string;
  type: 'firebase' | 'network' | 'validation' | 'permission' | 'unknown';
  userMessage: string;
  originalError?: any;
}

/**
 * Firebase error codes to user-friendly messages mapping
 */
const FIREBASE_ERROR_MESSAGES: Record<string, string> = {
  // Auth errors
  'auth/user-not-found': 'Không tìm thấy người dùng',
  'auth/email-already-in-use': 'Email đã được sử dụng',
  'auth/weak-password': 'Mật khẩu quá yếu (tối thiểu 6 ký tự)',
  'auth/invalid-email': 'Email không hợp lệ',
  'auth/user-disabled': 'Tài khoản đã bị vô hiệu hóa',
  'auth/too-many-requests': 'Quá nhiều yêu cầu, vui lòng thử lại sau',
  'auth/requires-recent-login': 'Vui lòng đăng nhập lại để thực hiện thao tác này',
  
  // Firestore errors
  'permission-denied': 'Bạn không có quyền thực hiện thao tác này',
  'not-found': 'Không tìm thấy dữ liệu',
  'already-exists': 'Dữ liệu đã tồn tại',
  'resource-exhausted': 'Vượt quá giới hạn sử dụng',
  'failed-precondition': 'Thiếu thông tin bắt buộc (ví dụ: orgId)',
  'aborted': 'Thao tác bị hủy',
  'out-of-range': 'Dữ liệu không hợp lệ',
  'unimplemented': 'Chức năng chưa được hỗ trợ',
  'internal': 'Lỗi hệ thống, vui lòng thử lại',
  'unavailable': 'Dịch vụ không khả dụng, vui lòng thử lại',
  'data-loss': 'Mất dữ liệu không thể phục hồi',
  'unauthenticated': 'Bạn cần đăng nhập để thực hiện thao tác này',
  
  // Network errors
  'network-error': 'Lỗi kết nối mạng',
  'timeout': 'Yêu cầu hết thời gian chờ',
  'offline': 'Không có kết nối internet',
};

/**
 * Custom application error codes
 */
const APP_ERROR_MESSAGES: Record<string, string> = {
  'MISSING_ORG_ID': 'Thiếu thông tin tổ chức',
  'INSUFFICIENT_PERMISSIONS': 'Bạn không có quyền thực hiện thao tác này',
  'TRANSACTION_LOCKED': 'Phiếu đã bị khóa, không thể chỉnh sửa',
  'INVALID_QUANTITY': 'Số lượng không hợp lệ',
  'REQUIRED_FIELD_MISSING': 'Thiếu thông tin bắt buộc',
  'STOCK_INSUFFICIENT': 'Tồn kho không đủ',
  'PRODUCT_NOT_FOUND': 'Không tìm thấy sản phẩm',
  'WAREHOUSE_NOT_FOUND': 'Không tìm thấy kho',
  'INVALID_STATUS': 'Trạng thái không hợp lệ',
  'DUPLICATE_ENTRY': 'Dữ liệu trùng lặp',
  'VALIDATION_FAILED': 'Dữ liệu không hợp lệ',
};

/**
 * Classify error type based on error properties
 */
function classifyError(error: any): AppError['type'] {
  if (!error) return 'unknown';
  
  // Firebase errors
  if (error.code && typeof error.code === 'string') {
    if (error.code.startsWith('auth/') || error.code.startsWith('firestore/') || FIREBASE_ERROR_MESSAGES[error.code]) {
      return 'firebase';
    }
  }
  
  // Network errors
  if (error.name === 'NetworkError' || error.message?.includes('network') || error.message?.includes('fetch')) {
    return 'network';
  }
  
  // Permission errors
  if (error.code === 'permission-denied' || error.message?.includes('permission') || error.message?.includes('unauthorized')) {
    return 'permission';
  }
  
  // Validation errors
  if (error.name === 'ValidationError' || error.message?.includes('validation') || Array.isArray(error.errors)) {
    return 'validation';
  }
  
  return 'unknown';
}

/**
 * Map error to user-friendly message
 */
export function mapErrorToUserMessage(error: any): AppError {
  const type = classifyError(error);
  let userMessage = 'Đã xảy ra lỗi không xác định';
  let code = error?.code;
  
  if (type === 'firebase' && error.code) {
    userMessage = FIREBASE_ERROR_MESSAGES[error.code] || error.message || userMessage;
  } else if (type === 'permission') {
    userMessage = 'Bạn không có quyền thực hiện thao tác này';
  } else if (type === 'network') {
    userMessage = 'Lỗi kết nối, vui lòng kiểm tra mạng và thử lại';
  } else if (type === 'validation') {
    userMessage = 'Dữ liệu không hợp lệ, vui lòng kiểm tra lại';
  }
  
  // Check for custom app errors
  if (error.code && APP_ERROR_MESSAGES[error.code]) {
    userMessage = APP_ERROR_MESSAGES[error.code];
  }
  
  return {
    code,
    message: error?.message,
    type,
    userMessage,
    originalError: error,
  };
}

/**
 * Handle and display error as toast
 */
export function handleError(error: any, customMessage?: string): void {
  const appError = mapErrorToUserMessage(error);
  const message = customMessage || appError.userMessage;
  
  // Log to console for debugging
  console.error('App Error:', {
    type: appError.type,
    code: appError.code,
    message: appError.message,
    userMessage: appError.userMessage,
    originalError: appError.originalError,
  });
  
  // Show toast notification
  toast.error(message);
}

/**
 * Handle error with custom toast options
 */
export function handleErrorWithToast(error: any, options?: {
  message?: string;
  duration?: number;
  position?: 'top-left' | 'top-center' | 'top-right' | 'bottom-left' | 'bottom-center' | 'bottom-right';
}): void {
  const appError = mapErrorToUserMessage(error);
  const message = options?.message || appError.userMessage;
  
  // Log to console for debugging
  console.error('App Error:', appError);
  
  // Show toast notification
  toast.error(message);
}

/**
 * Handle success message
 */
export function handleSuccess(message: string, options?: {
  duration?: number;
  position?: 'top-left' | 'top-center' | 'top-right' | 'bottom-left' | 'bottom-center' | 'bottom-right';
}): void {
  toast.success(message);
}

/**
 * Handle warning message
 */
export function handleWarning(message: string, options?: {
  duration?: number;
  position?: 'top-left' | 'top-center' | 'top-right' | 'bottom-left' | 'bottom-center' | 'bottom-right';
}): void {
  const toastId = createToast(message, 'warning');
  const duration = options?.duration || 4000;
  if (duration > 0) {
    setTimeout(() => dismissToast(toastId), duration);
  }
}

/**
 * Handle loading state
 */
export function handleLoading(message: string): string {
  return createToast(message, 'loading');
}

/**
 * Dismiss toast
 */
export function dismissToast(toastId: string): void {
  toast.dismiss(toastId);
}

/**
 * Error boundary fallback component message
 */
export function getErrorBoundaryMessage(error: Error): string {
  const appError = mapErrorToUserMessage(error);
  return appError.userMessage;
}

/**
 * Async error wrapper
 */
export async function withErrorHandling<T>(
  asyncFn: () => Promise<T>,
  options?: {
    successMessage?: string;
    errorMessage?: string;
    onSuccess?: (result: T) => void;
    onError?: (error: AppError) => void;
  }
): Promise<T | null> {
  try {
    const result = await asyncFn();
    
    if (options?.successMessage) {
      handleSuccess(options.successMessage);
    }
    
    if (options?.onSuccess) {
      options.onSuccess(result);
    }
    
    return result;
  } catch (error) {
    const appError = mapErrorToUserMessage(error);
    
    if (options?.errorMessage) {
      handleError(error, options.errorMessage);
    } else {
      handleError(error);
    }
    
    if (options?.onError) {
      options.onError(appError);
    }
    
    return null;
  }
}

/**
 * Create custom app error
 */
export function createAppError(
  code: keyof typeof APP_ERROR_MESSAGES,
  originalError?: any
): AppError {
  return {
    code,
    type: 'validation',
    userMessage: APP_ERROR_MESSAGES[code],
    originalError,
  };
}

/**
 * Check if error is permission-related
 */
export function isPermissionError(error: any): boolean {
  const appError = mapErrorToUserMessage(error);
  return appError.type === 'permission' || appError.code === 'permission-denied';
}

/**
 * Check if error is network-related
 */
export function isNetworkError(error: any): boolean {
  const appError = mapErrorToUserMessage(error);
  return appError.type === 'network';
}

/**
 * Check if error is validation-related
 */
export function isValidationError(error: any): boolean {
  const appError = mapErrorToUserMessage(error);
  return appError.type === 'validation';
}

/**
 * Error context for React components
 */
export interface ErrorContextType {
  error: AppError | null;
  setError: (error: AppError | null) => void;
  clearError: () => void;
  handleError: (error: any, customMessage?: string) => void;
}

/**
 * Hook for error handling in components
 */
export function useErrorHandler() {
  const handleError = (error: any, customMessage?: string) => {
    const appError = mapErrorToUserMessage(error);
    const message = customMessage || appError.userMessage;
    
    console.error('Component Error:', appError);
    toast.error(message);
  };
  
  return { handleError };
}
