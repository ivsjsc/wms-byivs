import React from 'react';
import { Download, AlertTriangle, Package, FileText, Database } from 'lucide-react';

interface Organization {
  id: string;
  name: string;
  createdAt: string;
  adminEmail: string;
}

interface CollectionInfo {
  name: string;
  count: number;
  size: string;
}

interface ExportBackupStepProps {
  organization: Organization | null;
  collections: CollectionInfo[];
  onExport: () => void;
  onSkip: () => void;
  backupId?: string;
}

export const ExportBackupStep: React.FC<ExportBackupStepProps> = ({
  organization,
  collections,
  onExport,
  onSkip,
  backupId,
}) => {
  const totalRecords = collections.reduce((sum, collection) => sum + collection.count, 0);
  const totalSize = collections.reduce((sum, collection) => sum + parseInt(collection.size || '0'), 0);
  const formattedSize = totalSize > 0 ? `${(totalSize / (1024 * 1024)).toFixed(1)} MB` : '~25 MB';

  const getCollectionIcon = (name: string) => {
    switch (name.toLowerCase()) {
      case 'products':
        return <Package size={16} />;
      case 'transactions':
      case 'orders':
        return <FileText size={16} />;
      default:
        return <Database size={16} />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Warning Banner */}
      <div className="bg-yellow-50 border border-yellow-200 rounded-md p-4">
        <div className="flex items-start">
          <AlertTriangle className="text-yellow-600 mr-3 mt-0.5" size={20} />
          <div>
            <h3 className="text-sm font-medium text-yellow-800">
              Export Backup (Recommended)
            </h3>
            <p className="text-sm text-yellow-700 mt-1">
              We strongly recommend exporting a backup before proceeding. This ensures you have a copy 
              of all data in case you need to restore it later.
            </p>
          </div>
        </div>
      </div>

      {/* Backup Status */}
      {backupId ? (
        <div className="bg-green-50 border border-green-200 rounded-md p-4">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                <svg className="w-5 h-5 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
              </div>
            </div>
            <div className="ml-3">
              <h3 className="text-sm font-medium text-green-800">
                Backup Created Successfully
              </h3>
              <p className="text-sm text-green-700 mt-1">
                Your backup has been created and is ready for download.
              </p>
              <button className="mt-2 inline-flex items-center px-3 py-1.5 border border-green-600 text-sm font-medium rounded-md text-green-600 bg-white hover:bg-green-50 transition-colors">
                <Download size={14} className="mr-1" />
                Download Backup
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Backup Details */
        <div className="bg-gray-50 border border-gray-200 rounded-md p-4">
          <div className="flex items-center mb-4">
            <Package className="text-gray-600 mr-2" size={20} />
            <h3 className="text-sm font-medium text-gray-900">Backup Details</h3>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-gray-600">Organization:</span>
              <span className="ml-2 font-medium">{organization?.name || 'Loading...'}</span>
            </div>
            <div>
              <span className="text-gray-600">Total Records:</span>
              <span className="ml-2 font-medium">{totalRecords.toLocaleString()}</span>
            </div>
            <div>
              <span className="text-gray-600">Estimated Size:</span>
              <span className="ml-2 font-medium">{formattedSize}</span>
            </div>
            <div>
              <span className="text-gray-600">Format:</span>
              <span className="ml-2 font-medium">JSON + CSV</span>
            </div>
          </div>

          {/* Collections Breakdown */}
          <div className="mt-4">
            <h4 className="text-sm font-medium text-gray-900 mb-2">Collections to Include:</h4>
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {collections.map((collection, index) => (
                <div key={index} className="flex items-center justify-between text-xs">
                  <div className="flex items-center">
                    <span className="mr-2 text-gray-500">
                      {getCollectionIcon(collection.name)}
                    </span>
                    <span className="text-gray-700">{collection.name}</span>
                  </div>
                  <span className="text-gray-500">
                    {collection.count.toLocaleString()} records
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row gap-3">
        {!backupId ? (
          <>
            <button
              onClick={onExport}
              className="flex-1 flex items-center justify-center px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
            >
              <Download size={16} className="mr-2" />
              Export Backup
            </button>
            <button
              onClick={onSkip}
              className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 transition-colors"
            >
              Skip and Continue
            </button>
          </>
        ) : (
          <button
            onClick={onSkip}
            className="w-full px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
          >
            Continue
          </button>
        )}
      </div>

      {/* Information Note */}
      <div className="text-xs text-gray-500 bg-blue-50 border border-blue-200 rounded-md p-3">
        <strong>Note:</strong> Backups are stored securely and will be available for download for 24 hours. 
        After that, you'll need to create a new backup if needed.
      </div>
    </div>
  );
};
