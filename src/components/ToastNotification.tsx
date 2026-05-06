import React, { useEffect } from 'react';
import { CheckCircle, XCircle, AlertTriangle, Info, X } from 'lucide-react';

interface ToastNotificationProps {
  type: 'success' | 'error' | 'warning' | 'info';
  message: string;
  onClose: () => void;
  duration?: number;
  action?: {
    label: string;
    onClick: () => void;
  };
}

export const ToastNotification: React.FC<ToastNotificationProps> = ({
  type,
  message,
  onClose,
  duration = 5000,
  action,
}) => {
  useEffect(() => {
    if (duration > 0) {
      const timer = setTimeout(() => {
        onClose();
      }, duration);

      return () => clearTimeout(timer);
    }
  }, [duration, onClose]);

  const getIcon = () => {
    switch (type) {
      case 'success':
        return <CheckCircle size={20} className="text-green-600" />;
      case 'error':
        return <XCircle size={20} className="text-red-600" />;
      case 'warning':
        return <AlertTriangle size={20} className="text-yellow-600" />;
      default:
        return <Info size={20} className="text-blue-600" />;
    }
  };

  const getBorderColor = () => {
    switch (type) {
      case 'success':
        return 'border-l-green-600';
      case 'error':
        return 'border-l-red-600';
      case 'warning':
        return 'border-l-yellow-600';
      default:
        return 'border-l-blue-600';
    }
  };

  const getBackgroundColor = () => {
    switch (type) {
      case 'success':
        return 'bg-green-50';
      case 'error':
        return 'bg-red-50';
      case 'warning':
        return 'bg-yellow-50';
      default:
        return 'bg-blue-50';
    }
  };

  return (
    <div
      className={`
        fixed bottom-6 right-6 z-50 w-full max-w-md
        ${getBackgroundColor()} 
        border border-gray-200 rounded-lg shadow-xl
        ${getBorderColor()} border-l-4
        transform transition-all duration-300 ease-in-out
        animate-slide-up
      `}
      role="alert"
      aria-live={type === 'error' ? 'assertive' : 'polite'}
      aria-atomic="true"
    >
      <div className="p-4">
        <div className="flex items-start">
          <div className="flex-shrink-0">
            {getIcon()}
          </div>
          
          <div className="ml-3 flex-1">
            <p className={`text-sm ${
              type === 'error' ? 'text-red-800' : 
              type === 'warning' ? 'text-yellow-800' : 
              type === 'success' ? 'text-green-800' : 
              'text-blue-800'
            }`}>
              {message}
            </p>
            
            {action && (
              <button
                onClick={action.onClick}
                className={`mt-2 text-sm font-medium underline ${
                  type === 'error' ? 'text-red-600 hover:text-red-800' : 
                  type === 'warning' ? 'text-yellow-600 hover:text-yellow-800' : 
                  type === 'success' ? 'text-green-600 hover:text-green-800' : 
                  'text-blue-600 hover:text-blue-800'
                }`}
              >
                {action.label}
              </button>
            )}
          </div>
          
          <div className="ml-4 flex-shrink-0">
            <button
              onClick={onClose}
              className={`
                inline-flex text-gray-400 hover:text-gray-600
                focus:outline-none focus:text-gray-600
                transition-colors duration-200
              `}
              aria-label="Dismiss notification"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      </div>
      
      <style jsx>{`
        @keyframes slide-up {
          from {
            transform: translateY(100%);
            opacity: 0;
          }
          to {
            transform: translateY(0);
            opacity: 1;
          }
        }
        
        .animate-slide-up {
          animation: slide-up 0.3s ease-out;
        }
      `}</style>
    </div>
  );
};
