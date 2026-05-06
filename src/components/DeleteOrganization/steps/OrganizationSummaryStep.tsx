import React from 'react';
import { AlertTriangle, Building, Users, Package, FileText, Database } from 'lucide-react';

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

interface OrganizationSummaryStepProps {
  organization: Organization | null;
  collections: CollectionInfo[];
}

export const OrganizationSummaryStep: React.FC<OrganizationSummaryStepProps> = ({
  organization,
  collections,
}) => {
  const totalRecords = collections.reduce((sum, collection) => sum + collection.count, 0);
  const formattedDate = organization?.createdAt 
    ? new Date(organization.createdAt).toLocaleDateString('en-US', { 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric' 
      })
    : 'Unknown';

  const getCollectionIcon = (name: string) => {
    switch (name.toLowerCase()) {
      case 'products':
        return <Package size={16} className="text-blue-600" />;
      case 'users':
        return <Users size={16} className="text-green-600" />;
      case 'transactions':
      case 'orders':
      case 'transfers':
        return <FileText size={16} className="text-purple-600" />;
      default:
        return <Database size={16} className="text-gray-600" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center">
        <Building className="text-gray-600 mr-3" size={24} />
        <h3 className="text-lg font-medium text-gray-900">Review Organization Details</h3>
      </div>

      {/* Two Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Organization Info */}
        <div className="bg-gray-50 border border-gray-200 rounded-md p-4">
          <h4 className="text-sm font-medium text-gray-900 mb-4">Organization Information</h4>
          <div className="space-y-3">
            <div>
              <span className="text-xs text-gray-500 uppercase tracking-wider">Organization ID</span>
              <p className="text-sm font-mono font-medium text-gray-900">{organization?.id || 'Loading...'}</p>
            </div>
            <div>
              <span className="text-xs text-gray-500 uppercase tracking-wider">Name</span>
              <p className="text-sm font-medium text-gray-900">{organization?.name || 'Loading...'}</p>
            </div>
            <div>
              <span className="text-xs text-gray-500 uppercase tracking-wider">Created</span>
              <p className="text-sm text-gray-900">{formattedDate}</p>
            </div>
            <div>
              <span className="text-xs text-gray-500 uppercase tracking-wider">Admin</span>
              <p className="text-sm text-gray-900">{organization?.adminEmail || 'Loading...'}</p>
            </div>
          </div>
        </div>

        {/* Collections to be Deleted */}
        <div className="bg-red-50 border border-red-200 rounded-md p-4">
          <h4 className="text-sm font-medium text-red-900 mb-4">Collections to be Deleted</h4>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {collections.map((collection, index) => (
              <div key={index} className="flex items-center justify-between">
                <div className="flex items-center">
                  <span className="mr-2">
                    {getCollectionIcon(collection.name)}
                  </span>
                  <span className="text-sm text-gray-900">{collection.name}</span>
                </div>
                <div className="text-right">
                  <span className="text-sm font-medium text-gray-900">
                    {collection.count.toLocaleString()}
                  </span>
                  <span className="text-xs text-gray-500 ml-1">records</span>
                </div>
              </div>
            ))}
          </div>
          
          {/* Total */}
          <div className="mt-4 pt-4 border-t border-red-200">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-red-900">Total Records</span>
              <span className="text-lg font-bold text-red-900">
                {totalRecords.toLocaleString()}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Irreversible Warning */}
      <div className="bg-red-100 border border-red-300 rounded-md p-4">
        <div className="flex items-start">
          <AlertTriangle className="text-red-600 mr-3 mt-0.5" size={20} />
          <div>
            <h3 className="text-sm font-medium text-red-800">
              This Action is Irreversible
            </h3>
            <p className="text-sm text-red-700 mt-1">
              Once you proceed with the deletion, all organization data will be permanently removed 
              and cannot be recovered unless you have created a backup. This includes all products, 
              transactions, orders, user accounts, and historical data.
            </p>
            <ul className="mt-2 text-sm text-red-700 list-disc list-inside">
              <li>No recovery option without backup</li>
              <li>All user accounts will be deleted</li>
              <li>All historical data will be lost</li>
              <li>This action cannot be undone</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Additional Information */}
      <div className="bg-blue-50 border border-blue-200 rounded-md p-4">
        <h4 className="text-sm font-medium text-blue-900 mb-2">What Happens Next?</h4>
        <ol className="text-sm text-blue-800 space-y-1 list-decimal list-inside">
          <li>You'll need to type a confirmation string to proceed</li>
          <li>Re-authenticate with your Google account for security</li>
          <li>Choose between soft-delete (7-day grace period) or hard-delete</li>
          <li>Monitor the deletion progress in real-time</li>
          <li>Receive confirmation when deletion is complete</li>
        </ol>
      </div>
    </div>
  );
};
