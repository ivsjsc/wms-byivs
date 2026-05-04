import React from 'react';
import WMSLayout from '../components/layout/WMSLayout';
import PartnerManagement from '../components/partners/PartnerManagement';

export default function PartnerManagementPage() {
  return (
    <WMSLayout currentModule="partners">
      <div className="p-6">
        <PartnerManagement />
      </div>
    </WMSLayout>
  );
}
