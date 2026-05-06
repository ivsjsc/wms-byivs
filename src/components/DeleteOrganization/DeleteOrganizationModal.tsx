import React, { useState, useEffect, useCallback } from 'react';
import { X, AlertTriangle, CheckCircle, Clock, Shield, Download, RotateCcw } from 'lucide-react';
import { StepIndicator } from './StepIndicator';
import { ExportBackupStep } from './steps/ExportBackupStep';
import { OrganizationSummaryStep } from './steps/OrganizationSummaryStep';
import { ConfirmationStep } from './steps/ConfirmationStep';
import { ReauthStep } from './steps/ReauthStep';
import { FinalChoiceStep } from './steps/FinalChoiceStep';
import { ProgressPanel } from './ProgressPanel';
import { ToastNotification } from '../ToastNotification';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useKeyboardShortcuts } from '../../hooks/useKeyboardShortcuts';

// Types
export interface Organization {
  id: string;
  name: string;
  createdAt: string;
  adminEmail: string;
}

export interface CollectionInfo {
  name: string;
  count: number;
  size: string;
}

interface DeleteOrgState {
  currentStep: number;
  organization: Organization | null;
  collections: CollectionInfo[];
  backupId?: string;
  deletionId?: string;
  confirmString: string;
  isConfirmed: boolean;
  isReauthenticated: boolean;
  deletionMode: 'soft' | 'hard';
  reauthEmail?: string;
  progress: {
    percentage: number;
    currentCollection: string;
    totalCollections: number;
    completedCollections: string[];
    deletedRecords: number;
    totalRecords: number;
  };
  logs: Array<{
    timestamp: string;
    level: 'info' | 'success' | 'error' | 'warning';
    message: string;
  }>;
  error?: string;
  isLoading: boolean;
}

interface DeleteOrganizationModalProps {
  isOpen: boolean;
  onClose: () => void;
  organizationId: string;
}

const STEPS = [
  { number: 1, title: 'Export Backup', description: 'Recommended' },
  { number: 2, title: 'Review Details', description: 'Organization info' },
  { number: 3, title: 'Confirm', description: 'Type confirmation' },
  { number: 4, title: 'Re-authenticate', description: 'Google verification' },
  { number: 5, title: 'Choose Method', description: 'Soft or hard delete' },
];

export const DeleteOrganizationModal: React.FC<DeleteOrganizationModalProps> = ({
  isOpen,
  onClose,
  organizationId,
}) => {
  const [state, setState] = useState<DeleteOrgState>({
    currentStep: 1,
    organization: null,
    collections: [],
    confirmString: '',
    isConfirmed: false,
    isReauthenticated: false,
    deletionMode: 'soft',
    progress: {
      percentage: 0,
      currentCollection: '',
      totalCollections: 0,
      completedCollections: [],
      deletedRecords: 0,
      totalRecords: 0,
    },
    logs: [],
    isLoading: false,
  });

  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastType, setToastType] = useState<'success' | 'error' | 'warning' | 'info'>('info');

  // Focus trap for modal
  useFocusTrap(isOpen);

  // Keyboard shortcuts
  const keyboardActions = {
    export: () => handleExport(),
    skip: () => handleNext(),
    copy: () => copyConfirmationText(),
    reauth: () => handleReauth(),
    delete: () => handleFinalDelete(),
  };

  useKeyboardShortcuts(state.currentStep, keyboardActions);

  // Load organization data when modal opens
  useEffect(() => {
    if (isOpen && organizationId) {
      loadOrganizationData();
    }
  }, [isOpen, organizationId]);

  const loadOrganizationData = async () => {
    setState(prev => ({ ...prev, isLoading: true }));
    try {
      // Mock API calls - replace with actual API
      const orgResponse = await fetch(`/api/orgs/${organizationId}`);
      const orgData = await orgResponse.json();
      
      const collectionsResponse = await fetch(`/api/orgs/${organizationId}/collections`);
      const collectionsData = await collectionsResponse.json();

      setState(prev => ({
        ...prev,
        organization: orgData,
        collections: collectionsData,
        isLoading: false,
      }));
    } catch (error) {
      setState(prev => ({
        ...prev,
        error: 'Failed to load organization data',
        isLoading: false,
      }));
    }
  };

  const canGoNext = useCallback(() => {
    switch (state.currentStep) {
      case 1:
        return true; // Can skip backup
      case 2:
        return true; // Always can proceed from summary
      case 3:
        return state.isConfirmed && state.confirmString === `DELETE ORG-${state.organization?.id}`;
      case 4:
        return state.isReauthenticated;
      case 5:
        return true;
      default:
        return false;
    }
  }, [state.currentStep, state.isConfirmed, state.confirmString, state.organization?.id, state.isReauthenticated]);

  const canGoPrevious = useCallback(() => {
    return state.currentStep > 1 && state.currentStep <= 5;
  }, [state.currentStep]);

  const handleNext = () => {
    if (canGoNext() && state.currentStep < 5) {
      setState(prev => ({ ...prev, currentStep: prev.currentStep + 1 }));
    }
  };

  const handlePrevious = () => {
    if (canGoPrevious()) {
      setState(prev => ({ ...prev, currentStep: prev.currentStep - 1 }));
    }
  };

  const handleExport = async () => {
    setState(prev => ({ ...prev, isLoading: true }));
    try {
      const response = await fetch(`/api/orgs/${organizationId}/backup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          format: 'both',
          includeFiles: true,
          compression: true,
        }),
      });
      
      const data = await response.json();
      setState(prev => ({
        ...prev,
        backupId: data.backupId,
        isLoading: false,
      }));
      
      setToastMessage('Backup created successfully');
      setToastType('success');
      setShowToast(true);
    } catch (error) {
      setState(prev => ({
        ...prev,
        error: 'Failed to create backup',
        isLoading: false,
      }));
    }
  };

  const copyConfirmationText = () => {
    const text = `DELETE ORG-${state.organization?.id}`;
    navigator.clipboard.writeText(text);
    setToastMessage('Confirmation text copied to clipboard');
    setToastType('info');
    setShowToast(true);
  };

  const handleReauth = async () => {
    setState(prev => ({ ...prev, isLoading: true }));
    try {
      // Open Google OAuth popup
      const authWindow = window.open(
        `https://accounts.google.com/oauth/authorize?${new URLSearchParams({
          client_id: process.env.REACT_APP_GOOGLE_CLIENT_ID || '',
          redirect_uri: `${window.location.origin}/auth/callback`,
          response_type: 'id_token',
          scope: 'openid email profile',
          nonce: Math.random().toString(36).substring(7),
        })}`,
        'google-auth',
        'width=500,height=600'
      );

      // Listen for auth response
      const messageHandler = (event: MessageEvent) => {
        if (event.origin !== window.location.origin) return;
        
        if (event.data.type === 'GOOGLE_AUTH_SUCCESS') {
          authWindow?.close();
          setState(prev => ({
            ...prev,
            isReauthenticated: true,
            reauthEmail: event.data.payload.email,
            isLoading: false,
          }));
          window.removeEventListener('message', messageHandler);
        } else if (event.data.type === 'GOOGLE_AUTH_ERROR') {
          authWindow?.close();
          setState(prev => ({
            ...prev,
            error: 'Re-authentication failed',
            isLoading: false,
          }));
          window.removeEventListener('message', messageHandler);
        }
      };

      window.addEventListener('message', messageHandler);
    } catch (error) {
      setState(prev => ({
        ...prev,
        error: 'Failed to start re-authentication',
        isLoading: false,
      }));
    }
  };

  const handleFinalDelete = async () => {
    setState(prev => ({ ...prev, isLoading: true }));
    try {
      const response = await fetch(`/api/orgs/${organizationId}/delete-request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: state.deletionMode,
          confirmString: state.confirmString,
          backupId: state.backupId,
        }),
      });
      
      const data = await response.json();
      setState(prev => ({
        ...prev,
        deletionId: data.deletionId,
        isLoading: false,
      }));

      // Start monitoring deletion progress
      monitorDeletionProgress(data.deletionId);
      
      setToastMessage(
        state.deletionMode === 'soft' 
          ? 'Deletion initiated. Data will be permanently removed after 7 days unless restored.'
          : 'Deletion initiated. This action cannot be undone.'
      );
      setToastType('warning');
      setShowToast(true);
    } catch (error) {
      setState(prev => ({
        ...prev,
        error: 'Failed to start deletion process',
        isLoading: false,
      }));
    }
  };

  const monitorDeletionProgress = async (deletionId: string) => {
    const interval = setInterval(async () => {
      try {
        const response = await fetch(`/api/orgs/${organizationId}/deletion-status/${deletionId}`);
        const data = await response.json();
        
        setState(prev => ({
          ...prev,
          progress: data.progress,
          logs: data.logs,
        }));

        if (data.status === 'completed' || data.status === 'failed') {
          clearInterval(interval);
          if (data.status === 'completed') {
            setToastMessage('Organization data deleted successfully');
            setToastType('success');
            setShowToast(true);
            setTimeout(() => onClose(), 2000);
          } else {
            setToastMessage('Deletion process failed');
            setToastType('error');
            setShowToast(true);
          }
        }
      } catch (error) {
        clearInterval(interval);
      }
    }, 2000);
  };

  const handleClose = () => {
    if (state.deletionId) {
      // Don't allow closing while deletion is in progress
      return;
    }
    onClose();
  };

  if (!isOpen) return null;

  const isDeletionInProgress = state.deletionId && state.progress.percentage > 0;

  return (
    <>
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div 
          className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col"
          role="dialog"
          aria-labelledby="modal-title"
          aria-describedby="modal-description"
          aria-modal="true"
        >
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-gray-200">
            <h2 id="modal-title" className="text-xl font-semibold text-gray-900">
              Delete Entire Organization Data
            </h2>
            {!isDeletionInProgress && (
              <button
                onClick={handleClose}
                className="text-gray-400 hover:text-gray-600 transition-colors"
                aria-label="Close modal"
              >
                <X size={24} />
              </button>
            )}
          </div>

          {/* Step Indicator */}
          <div className="px-6 py-4 border-b border-gray-200">
            <StepIndicator currentStep={state.currentStep} totalSteps={5} steps={STEPS} />
          </div>

          {/* Content */}
          <div id="modal-description" className="flex-1 overflow-y-auto p-6">
            {state.isLoading && (
              <div className="flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              </div>
            )}

            {state.error && (
              <div className="bg-red-50 border border-red-200 rounded-md p-4 mb-6">
                <div className="flex items-center">
                  <AlertTriangle className="text-red-600 mr-2" size={20} />
                  <span className="text-red-800">{state.error}</span>
                </div>
              </div>
            )}

            {!state.isLoading && !state.error && (
              <>
                {state.currentStep === 1 && (
                  <ExportBackupStep
                    organization={state.organization}
                    collections={state.collections}
                    onExport={handleExport}
                    onSkip={handleNext}
                    backupId={state.backupId}
                  />
                )}
                
                {state.currentStep === 2 && (
                  <OrganizationSummaryStep
                    organization={state.organization}
                    collections={state.collections}
                  />
                )}
                
                {state.currentStep === 3 && (
                  <ConfirmationStep
                    confirmString={state.confirmString}
                    onTextChange={(value) => setState(prev => ({ ...prev, confirmString: value }))}
                    onConfirmedChange={(isConfirmed) => setState(prev => ({ ...prev, isConfirmed }))}
                    organizationId={state.organization?.id || ''}
                    onCopyText={copyConfirmationText}
                  />
                )}
                
                {state.currentStep === 4 && (
                  <ReauthStep
                    onReauth={handleReauth}
                    isReauthenticated={state.isReauthenticated}
                    reauthEmail={state.reauthEmail}
                  />
                )}
                
                {state.currentStep === 5 && (
                  <FinalChoiceStep
                    deletionMode={state.deletionMode}
                    onModeChange={(mode) => setState(prev => ({ ...prev, deletionMode: mode }))}
                    onFinalDelete={handleFinalDelete}
                    organization={state.organization}
                  />
                )}
              </>
            )}

            {/* Progress Panel */}
            {isDeletionInProgress && (
              <ProgressPanel
                progress={state.progress}
                logs={state.logs}
                canCancel={false}
              />
            )}
          </div>

          {/* Footer */}
          {!isDeletionInProgress && (
            <div className="flex items-center justify-between p-6 border-t border-gray-200">
              <button
                onClick={handlePrevious}
                disabled={!canGoPrevious()}
                className="px-4 py-2 text-gray-600 hover:text-gray-800 disabled:text-gray-400 disabled:cursor-not-allowed transition-colors"
              >
                Previous
              </button>
              
              <span className="text-sm text-gray-500">
                Step {state.currentStep} of 5
              </span>
              
              <button
                onClick={handleNext}
                disabled={!canGoNext()}
                className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
              >
                {state.currentStep === 5 ? 'Start Deletion' : 'Next'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Toast Notification */}
      {showToast && (
        <ToastNotification
          type={toastType}
          message={toastMessage}
          onClose={() => setShowToast(false)}
        />
      )}
    </>
  );
};
