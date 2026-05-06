import React, { useState } from 'react';
import { AlertTriangle, Clock, Trash2, Shield, AlertCircle } from 'lucide-react';

interface Organization {
  id: string;
  name: string;
  createdAt: string;
  adminEmail: string;
}

interface FinalChoiceStepProps {
  deletionMode: 'soft' | 'hard';
  onModeChange: (mode: 'soft' | 'hard') => void;
  onFinalDelete: () => void;
  organization: Organization | null;
}

export const FinalChoiceStep: React.FC<FinalChoiceStepProps> = ({
  deletionMode,
  onModeChange,
  onFinalDelete,
  organization,
}) => {
  const [hasConfirmedFinal, setHasConfirmedFinal] = useState(false);
  const [showHardDeleteWarning, setShowHardDeleteWarning] = useState(false);

  const handleModeChange = (mode: 'soft' | 'hard') => {
    if (mode === 'hard') {
      setShowHardDeleteWarning(true);
    }
    onModeChange(mode);
  };

  const handleFinalConfirmation = () => {
    if (deletionMode === 'hard' && !hasConfirmedFinal) {
      setHasConfirmedFinal(true);
      return;
    }
    onFinalDelete();
  };

  const canProceed = deletionMode === 'soft' || (deletionMode === 'hard' && hasConfirmedFinal);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center">
        <Trash2 className="text-red-600 mr-3" size={24} />
        <h3 className="text-lg font-medium text-gray-900">Choose Deletion Method</h3>
      </div>

      {/* Deletion Mode Selection */}
      <div className="space-y-4">
        <h4 className="text-sm font-medium text-gray-900">Select how you want to delete your organization data:</h4>
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Soft Delete Option */}
          <div
            className={`relative border rounded-lg p-4 cursor-pointer transition-all ${
              deletionMode === 'soft'
                ? 'border-blue-500 bg-blue-50 ring-2 ring-blue-500 ring-opacity-20'
                : 'border-gray-300 bg-white hover:border-gray-400'
            }`}
            onClick={() => handleModeChange('soft')}
            role="radio"
            aria-checked={deletionMode === 'soft'}
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleModeChange('soft');
              }
            }}
          >
            <div className="flex items-start">
              <input
                type="radio"
                name="deletion-mode"
                checked={deletionMode === 'soft'}
                onChange={() => handleModeChange('soft')}
                className="mt-1 h-4 w-4 text-blue-600 border-gray-300 focus:ring-blue-500"
                aria-label="Soft delete option"
              />
              <div className="ml-3 flex-1">
                <div className="flex items-center">
                  <Clock size={16} className="text-blue-600 mr-2" />
                  <h5 className="text-sm font-medium text-gray-900">Soft Delete (Recommended)</h5>
                </div>
                <ul className="mt-2 text-sm text-gray-600 space-y-1">
                  <li>• Data hidden immediately from normal UI</li>
                  <li>• 7-day grace period for recovery</li>
                  <li>• Can be restored anytime during grace period</li>
                  <li>• Automatic permanent deletion after 7 days</li>
                  <li>• Safer option for accidental deletions</li>
                </ul>
                <div className="mt-3">
                  <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                    Recommended
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Hard Delete Option */}
          <div
            className={`relative border rounded-lg p-4 cursor-pointer transition-all ${
              deletionMode === 'hard'
                ? 'border-red-500 bg-red-50 ring-2 ring-red-500 ring-opacity-20'
                : 'border-gray-300 bg-white hover:border-gray-400'
            }`}
            onClick={() => handleModeChange('hard')}
            role="radio"
            aria-checked={deletionMode === 'hard'}
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleModeChange('hard');
              }
            }}
          >
            <div className="flex items-start">
              <input
                type="radio"
                name="deletion-mode"
                checked={deletionMode === 'hard'}
                onChange={() => handleModeChange('hard')}
                className="mt-1 h-4 w-4 text-red-600 border-gray-300 focus:ring-red-500"
                aria-label="Hard delete option"
              />
              <div className="ml-3 flex-1">
                <div className="flex items-center">
                  <Trash2 size={16} className="text-red-600 mr-2" />
                  <h5 className="text-sm font-medium text-gray-900">Hard Delete</h5>
                </div>
                <ul className="mt-2 text-sm text-gray-600 space-y-1">
                  <li>• Immediate permanent deletion</li>
                  <li>• No recovery possible</li>
                  <li>• Requires extra admin permission</li>
                  <li>• Additional confirmation required</li>
                  <li>• For compliance/legal requirements</li>
                </ul>
                <div className="mt-3">
                  <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">
                    High Risk
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Hard Delete Warning */}
      {deletionMode === 'hard' && (
        <div className="bg-red-100 border border-red-300 rounded-md p-4">
          <div className="flex items-start">
            <AlertTriangle className="text-red-600 mr-3 mt-0.5" size={20} />
            <div>
              <h4 className="text-sm font-medium text-red-800">
                ⚠️ Permanent Deletion Warning
              </h4>
              <p className="text-sm text-red-700 mt-1">
                Hard delete will immediately and permanently remove all organization data. 
                This action cannot be undone under any circumstances, even by system administrators.
              </p>
              
              {!hasConfirmedFinal && (
                <div className="mt-3">
                  <label className="flex items-start space-x-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasConfirmedFinal}
                      onChange={(e) => setHasConfirmedFinal(e.target.checked)}
                      className="mt-1 h-4 w-4 text-red-600 border-gray-300 rounded focus:ring-red-500"
                    />
                    <span className="text-sm text-red-800">
                      I understand that hard delete is permanent and cannot be undone. 
                      I accept full responsibility for this action.
                    </span>
                  </label>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Final Summary */}
      <div className="bg-gray-50 border border-gray-200 rounded-md p-4">
        <h4 className="text-sm font-medium text-gray-900 mb-3">Final Summary</h4>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-gray-600">Organization:</span>
            <span className="font-medium">{organization?.name || 'Loading...'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-600">Deletion Method:</span>
            <span className={`font-medium ${
              deletionMode === 'soft' ? 'text-blue-600' : 'text-red-600'
            }`}>
              {deletionMode === 'soft' ? 'Soft Delete (7-day grace)' : 'Hard Delete (Immediate)'}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-600">Recovery Option:</span>
            <span className={`font-medium ${
              deletionMode === 'soft' ? 'text-green-600' : 'text-red-600'
            }`}>
              {deletionMode === 'soft' ? 'Available for 7 days' : 'Not available'}
            </span>
          </div>
        </div>
      </div>

      {/* Final Warning */}
      <div className="bg-yellow-50 border border-yellow-200 rounded-md p-4">
        <div className="flex items-start">
          <AlertCircle className="text-yellow-600 mr-3 mt-0.5" size={20} />
          <div>
            <h4 className="text-sm font-medium text-yellow-800">
              Once started, this process cannot be cancelled
            </h4>
            <p className="text-sm text-yellow-700 mt-1">
              After you click the delete button, the deletion process will begin immediately 
              and cannot be stopped. Make sure you have created a backup and are absolutely 
              certain about this decision.
            </p>
          </div>
        </div>
      </div>

      {/* Action Button */}
      <div className="flex justify-center">
        <button
          onClick={handleFinalConfirmation}
          disabled={!canProceed}
          className={`
            px-8 py-3 rounded-md font-medium text-white transition-all duration-200
            ${canProceed
              ? 'bg-red-600 hover:bg-red-700 shadow-lg hover:shadow-xl transform hover:-translate-y-0.5'
              : 'bg-gray-400 cursor-not-allowed'
            }
          `}
        >
          <div className="flex items-center">
            <Trash2 size={18} className="mr-2" />
            {deletionMode === 'hard' && !hasConfirmedFinal 
              ? 'Confirm Hard Delete' 
              : `Delete Organization Data${deletionMode === 'soft' ? ' (Soft Delete)' : ' (Hard Delete)'}`
            }
          </div>
        </button>
      </div>

      {/* Security Badge */}
      <div className="flex justify-center">
        <div className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
          <Shield size={12} className="mr-1" />
          Protected by multi-step verification
        </div>
      </div>
    </div>
  );
};
