import React from 'react';
import WMSLayout from '../components/layout/WMSLayout';
import ERPIntegration from '../components/integration/ERPIntegration';

export default function ERPIntegrationPage() {
  return (
    <WMSLayout currentModule="integration">
      <div className="p-6">
        <ERPIntegration />
      </div>
    </WMSLayout>
  );
}
