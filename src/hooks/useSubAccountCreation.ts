// Hook for creating sub-accounts with error handling and retry logic

import { useState, useCallback } from 'react';
import { httpsCallable } from '../lib/firebase';
import { functions } from '../lib/firebase';

export interface SubAccountData {
  orgId: string;
  username: string;
  password: string;
  role: 'owner' | 'admin' | 'ketoankho' | 'thukho' | 'nhanviensale' | 'khach3pl';
  warehouseAccess: string[];
}

export interface CreateSubAccountResult {
  success: boolean;
  uid?: string;
  message?: string;
  error?: {
    code: string;
    message: string;
    requestId?: string;
  };
}

export interface UseSubAccountCreationOptions {
  onSuccess?: (result: CreateSubAccountResult) => void;
  onError?: (error: any) => void;
  maxRetries?: number;
}

export const useSubAccountCreation = (options: UseSubAccountCreationOptions = {}) => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<any>(null);
  const [result, setResult] = useState<CreateSubAccountResult | null>(null);

  const maxRetries = options.maxRetries || 3;

  const createSubAccount = useCallback(async (
    userData: SubAccountData,
    attempt: number = 1
  ): Promise<CreateSubAccountResult> => {
    setIsLoading(true);
    setError(null);

    try {
      // Use Firebase callable function instead of REST API
      const createSubAccountFn = httpsCallable(functions, 'createSubAccount');
      
      const response = await createSubAccountFn({
        orgId: userData.orgId,
        username: userData.username,
        password: userData.password,
        role: userData.role,
        warehouseAccess: userData.warehouseAccess,
      });

      const data = response.data as any;

      const successResult: CreateSubAccountResult = {
        success: true,
        uid: data.uid,
        message: data.message,
        error: undefined
      };

      setResult(successResult);
      options.onSuccess?.(successResult);
      
      return successResult;

    } catch (error: any) {
      const errorResult: CreateSubAccountResult = {
        success: false,
        error: {
          code: error.code || 'unknown_error',
          message: error.message || 'Unknown error occurred',
          requestId: error.details?.requestId
        }
      };

      // Check if this is a transient error that should be retried
      const isTransient = /internal|timeout|rateLimit|unavailable/i.test(error.code || error.message);
      
      if (isTransient && attempt < maxRetries) {
        console.log(`Retrying sub-account creation attempt ${attempt + 1}/${maxRetries}`, {
          error: error.message,
          attempt
        });

        // Exponential backoff
        const delay = 1000 * Math.pow(2, attempt - 1);
        await new Promise(resolve => setTimeout(resolve, delay));

        return createSubAccount(userData, attempt + 1);
      }

      setError(error);
      setResult(errorResult);
      options.onError?.(error);
      
      return errorResult;

    } finally {
      setIsLoading(false);
    }
  }, [maxRetries, options]);

  const reset = useCallback(() => {
    setIsLoading(false);
    setError(null);
    setResult(null);
  }, []);

  return {
    createSubAccount,
    isLoading,
    error,
    result,
    reset
  };
};

// Hook for displaying user-friendly error messages
export const useSubAccountErrorHandler = () => {
  const getErrorMessage = useCallback((error: any): string => {
    const { code, message } = error.error || error;

    switch (code) {
      case 'email_already_exists':
        return 'Email already exists in the system';
      
      case 'invalid_email':
        return 'Invalid email address format';
      
      case 'weak_password':
        return 'Password is too weak. Please use at least 8 characters';
      
      case 'invalid_display_name':
        return 'Display name must be between 2 and 50 characters';
      
      case 'invalid_request':
        return 'Please fill in all required fields';
      
      case 'operation_not_allowed':
        return 'Email/password accounts are not enabled';
      
      case 'internal_error':
        return 'Server error occurred. Please try again in a few moments';
      
      default:
        return message || 'An unknown error occurred';
    }
  }, []);

  const getErrorAction = useCallback((error: any) => {
    const { code } = error.error || error;

    switch (code) {
      case 'email_already_exists':
        return {
          label: 'Reset Password',
          action: () => initiatePasswordReset(error.email)
        };
      
      case 'internal_error':
        return {
          label: 'Retry',
          action: () => {
            // This would trigger a retry of the last operation
            window.location.reload();
          }
        };
      
      default:
        return null;
    }
  }, []);

  return {
    getErrorMessage,
    getErrorAction
  };
};

// Function to initiate password reset
function initiatePasswordReset(email: string): void {
  // This would integrate with your password reset flow
  console.log('Initiating password reset for:', email);
  // Implementation would depend on your existing password reset system
}

// Hook for logging errors
export const useErrorLogger = () => {
  const logError = useCallback((context: string, error: any, additionalData?: any) => {
    const logEntry = {
      context,
      error: {
        code: error.code,
        message: error.message,
        stack: error.stack
      },
      additionalData,
      timestamp: new Date().toISOString(),
      userAgent: navigator.userAgent,
      url: window.location.href
    };

    console.error(`Error in ${context}:`, logEntry);

    // Send to logging service
    if (typeof (window as any).gtag !== 'undefined') {
      (window as any).gtag('event', 'exception', {
        description: `${context}: ${error.message}`,
        fatal: false
      });
    }

    // You could also send to your own logging endpoint
    fetch('/api/log-error', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(logEntry)
    }).catch(() => {
      // Silently fail if logging fails
    });
  }, []);

  return { logError };
};
