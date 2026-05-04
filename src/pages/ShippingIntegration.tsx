import React from 'react';
import WMSLayout from '../components/layout/WMSLayout';
import ShippingIntegration from '../components/shipping/ShippingIntegration';

export default function ShippingIntegrationPage() {
  return (
    <WMSLayout currentModule="shipping">
      <div className="p-6">
        <ShippingIntegration />
      </div>
    </WMSLayout>
  );
}
