import React from 'react';
import WMSLayout from '../components/layout/WMSLayout';
import FinancialAutomation from '../components/financial/FinancialAutomation';

export default function FinancialAutomationPage() {
  return (
    <WMSLayout currentModule="financial">
      <div className="p-6">
        <FinancialAutomation />
      </div>
    </WMSLayout>
  );
}
