import React from 'react';
import WMSLayout from '../components/layout/WMSLayout';
import InventoryAutomation from '../components/inventory/InventoryAutomation';

export default function InventoryAutomationPage() {
  return (
    <WMSLayout currentModule="inventory">
      <div className="p-6">
        <InventoryAutomation />
      </div>
    </WMSLayout>
  );
}
