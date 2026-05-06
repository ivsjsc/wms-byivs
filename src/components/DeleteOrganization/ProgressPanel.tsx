import React from 'react';
import { Clock, CheckCircle, AlertTriangle, XCircle } from 'lucide-react';

interface LogEntry {
  timestamp: string;
  level: 'info' | 'success' | 'error' | 'warning';
  message: string;
  collection?: string;
}

interface ProgressData {
  percentage: number;
  currentCollection: string;
  totalCollections: number;
  completedCollections: string[];
  deletedRecords: number;
  totalRecords: number;
}

interface ProgressPanelProps {
  progress: ProgressData;
  logs: LogEntry[];
  canCancel: boolean;
  onCancel?: () => void;
}

export const ProgressPanel: React.FC<ProgressPanelProps> = ({
  progress,
  logs,
  canCancel,
  onCancel,
}) => {
  const getLogIcon = (level: LogEntry['level']) => {
    switch (level) {
      case 'success':
        return <CheckCircle size={14} className="text-green-600" />;
      case 'error':
        return <XCircle size={14} className="text-red-600" />;
      case 'warning':
        return <AlertTriangle size={14} className="text-yellow-600" />;
      default:
        return <Clock size={14} className="text-blue-600" />;
    }
  };

  const formatTimestamp = (timestamp: string) => {
    return new Date(timestamp).toLocaleTimeString();
  };

  return (
    <div className="space-y-4">
      {/* Progress Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-medium text-gray-900">Deletion Progress</h3>
        {canCancel && onCancel && (
          <button
            onClick={onCancel}
            className="px-3 py-1 text-sm text-gray-600 hover:text-gray-800 transition-colors"
          >
            Cancel
          </button>
        )}
      </div>

      {/* Progress Bar */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm">
          <span className="text-gray-600">Overall Progress</span>
          <span className="font-medium">{progress.percentage}%</span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-2">
          <div
            className="bg-blue-600 h-2 rounded-full transition-all duration-300 ease-out"
            style={{ width: `${progress.percentage}%` }}
            role="progressbar"
            aria-valuenow={progress.percentage}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Deletion progress: ${progress.percentage} percent complete`}
          />
        </div>
        <div className="flex items-center justify-between text-xs text-gray-500">
          <span>
            {progress.deletedRecords.toLocaleString()} of {progress.totalRecords.toLocaleString()} records
          </span>
          <span>
            {progress.completedCollections.length} of {progress.totalCollections} collections
          </span>
        </div>
      </div>

      {/* Current Activity */}
      {progress.currentCollection && (
        <div className="bg-blue-50 border border-blue-200 rounded-md p-3">
          <div className="flex items-center">
            <Clock size={16} className="text-blue-600 mr-2" />
            <span className="text-sm font-medium text-blue-900">
              Currently deleting: {progress.currentCollection}
            </span>
          </div>
        </div>
      )}

      {/* Activity Log */}
      <div className="space-y-2">
        <h4 className="text-sm font-medium text-gray-900">Activity Log</h4>
        <div 
          className="bg-gray-50 border border-gray-200 rounded-md p-3 max-h-64 overflow-y-auto"
          role="log"
          aria-live="polite"
          aria-atomic="true"
          aria-label="Deletion activity log"
        >
          <div className="space-y-2">
            {logs.map((log, index) => (
              <div
                key={index}
                className="flex items-start space-x-2 text-xs font-mono"
              >
                <span className="flex-shrink-0 mt-0.5">
                  {getLogIcon(log.level)}
                </span>
                <span className="text-gray-500 flex-shrink-0">
                  [{formatTimestamp(log.timestamp)}]
                </span>
                <span className="text-gray-900 flex-1">
                  {log.message}
                </span>
              </div>
            ))}
            {logs.length === 0 && (
              <div className="text-center text-gray-500 py-4">
                No activity yet...
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Completed Collections */}
      {progress.completedCollections.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-sm font-medium text-gray-900">Completed Collections</h4>
          <div className="flex flex-wrap gap-2">
            {progress.completedCollections.map((collection, index) => (
              <span
                key={index}
                className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800"
              >
                <CheckCircle size={12} className="mr-1" />
                {collection}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
