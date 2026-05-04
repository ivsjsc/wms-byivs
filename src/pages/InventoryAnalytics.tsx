import React from 'react';
import WMSLayout from '../components/layout/WMSLayout';
import InventoryAnalytics from '../components/analytics/InventoryAnalytics';

export default function InventoryAnalyticsPage() {
  return (
    <WMSLayout currentModule="analytics">
      <div className="p-6">
        <InventoryAnalytics />
      </div>
    </WMSLayout>
  );
}
