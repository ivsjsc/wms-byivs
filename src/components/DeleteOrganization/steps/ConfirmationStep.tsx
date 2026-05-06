import React, { useState } from 'react';
import { AlertTriangle, Lock, Copy, CheckCircle, XCircle } from 'lucide-react';

interface ConfirmationStepProps {
  confirmString: string;
  onTextChange: (value: string) => void;
  onConfirmedChange: (isConfirmed: boolean) => void;
  organizationId: string;
  onCopyText: () => void;
}

export const ConfirmationStep: React.FC<ConfirmationStepProps> = ({
  confirmString,
  onTextChange,
  onConfirmedChange,
  organizationId,
  onCopyText,
}) => {
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [copySuccess, setCopySuccess] = useState(false);
  
  const requiredText = `DELETE ORG-${organizationId}`;
  const isMatch = confirmString.trim() === requiredText;
  const showError = confirmString.length > 0 && !isMatch;

  const handleCheckboxChange = (checked: boolean) => {
    setIsConfirmed(checked);
    onConfirmedChange(checked);
  };

  const handleTextChange = (value: string) => {
    onTextChange(value);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(requiredText);
      setCopySuccess(true);
      onCopyText();
      setTimeout(() => setCopySuccess(false), 2000);
    } catch (error) {
      // Fallback for browsers that don't support clipboard API
      const textArea = document.createElement('textarea');
      textArea.value = requiredText;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      setCopySuccess(true);
      onCopyText();
      setTimeout(() => setCopySuccess(false), 2000);
    }
  };

  const canProceed = isConfirmed && isMatch;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center">
        <Lock className="text-red-600 mr-3" size={24} />
        <h3 className="text-lg font-medium text-gray-900">Confirm Deletion</h3>
      </div>

      {/* Warning */}
      <div className="bg-red-50 border border-red-200 rounded-md p-4">
        <div className="flex items-start">
          <AlertTriangle className="text-red-600 mr-3 mt-0.5" size={20} />
          <div>
            <h4 className="text-sm font-medium text-red-800">
              Final Confirmation Required
            </h4>
            <p className="text-sm text-red-700 mt-1">
              This is the final confirmation step. Once you confirm and proceed, the deletion process 
              will begin and cannot be stopped or undone.
            </p>
          </div>
        </div>
      </div>

      {/* Checkbox Confirmation */}
      <div className="space-y-3">
        <label className="flex items-start space-x-3 cursor-pointer">
          <input
            type="checkbox"
            checked={isConfirmed}
            onChange={(e) => handleCheckboxChange(e.target.checked)}
            className="mt-1 h-4 w-4 text-red-600 border-gray-300 rounded focus:ring-red-500"
          />
          <span className="text-sm text-gray-700">
            I understand this action cannot be undone and will permanently delete all organization data, 
            including products, warehouses, inventory, transactions, orders, transfers, stocktakes, 
            audit logs, users, and sub accounts.
          </span>
        </label>
      </div>

      {/* Text Confirmation */}
      {isConfirmed && (
        <div className="space-y-3">
          <label htmlFor="confirm-input" className="block text-sm font-medium text-gray-900">
            Type the confirmation text exactly as shown below:
          </label>
          
          {/* Display Required Text */}
          <div className="bg-gray-100 border border-gray-300 rounded-md p-3">
            <div className="flex items-center justify-between">
              <code className="text-sm font-mono text-gray-900">{requiredText}</code>
              <button
                onClick={handleCopy}
                className="flex items-center px-2 py-1 text-xs text-gray-600 hover:text-gray-800 transition-colors"
                title="Copy to clipboard"
              >
                {copySuccess ? (
                  <>
                    <CheckCircle size={14} className="mr-1 text-green-600" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy size={14} className="mr-1" />
                    Copy
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Input Field */}
          <div className="relative">
            <input
              id="confirm-input"
              type="text"
              value={confirmString}
              onChange={(e) => handleTextChange(e.target.value)}
              placeholder={`Type ${requiredText} to confirm`}
              className={`
                w-full px-3 py-2 border rounded-md font-mono text-sm
                ${showError 
                  ? 'border-red-500 bg-red-50 focus:border-red-500 focus:ring-red-500' 
                  : isMatch 
                    ? 'border-green-500 bg-green-50 focus:border-green-500 focus:ring-green-500'
                    : 'border-gray-300 focus:border-blue-500 focus:ring-blue-500'
                }
              `}
              aria-describedby="confirm-error"
              aria-invalid={showError}
              autoComplete="off"
              spellCheck="false"
            />
            
            {/* Status Icon */}
            <div className="absolute right-3 top-2.5">
              {showError && <XCircle size={16} className="text-red-500" />}
              {isMatch && <CheckCircle size={16} className="text-green-500" />}
            </div>
          </div>

          {/* Error Message */}
          {showError && (
            <div id="confirm-error" role="alert" className="flex items-center text-sm text-red-600">
              <XCircle size={14} className="mr-1" />
              Confirmation text does not match. Please type exactly: <code className="ml-1 font-mono">{requiredText}</code>
            </div>
          )}

          {/* Success Message */}
          {isMatch && (
            <div className="flex items-center text-sm text-green-600">
              <CheckCircle size={14} className="mr-1" />
              Confirmation text matches. You can proceed to the next step.
            </div>
          )}
        </div>
      )}

      {/* Visual Status Indicator */}
      <div className="border border-gray-200 rounded-md p-4">
        <h4 className="text-sm font-medium text-gray-900 mb-3">Confirmation Status</h4>
        <div className="space-y-2">
          <div className="flex items-center">
            <div className={`w-4 h-4 rounded-full mr-3 ${
              isConfirmed ? 'bg-green-500' : 'bg-gray-300'
            }`} />
            <span className={`text-sm ${isConfirmed ? 'text-green-700' : 'text-gray-500'}`}>
              Understanding acknowledged
            </span>
          </div>
          <div className="flex items-center">
            <div className={`w-4 h-4 rounded-full mr-3 ${
              isMatch ? 'bg-green-500' : 'bg-gray-300'
            }`} />
            <span className={`text-sm ${isMatch ? 'text-green-700' : 'text-gray-500'}`}>
              Confirmation text entered correctly
            </span>
          </div>
        </div>
      </div>

      {/* Final Warning */}
      {canProceed && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-md p-4">
          <div className="flex items-center">
            <AlertTriangle className="text-yellow-600 mr-2" size={16} />
            <p className="text-sm text-yellow-800">
              You have successfully confirmed the deletion. Click "Next" to proceed to the final 
              re-authentication step.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
