import React from 'react';
import WMSLayout from '../components/layout/WMSLayout';
import QualityControl from '../components/quality/QualityControl';

export default function QualityControlPage() {
  return (
    <WMSLayout currentModule="quality">
      <div className="p-6">
        <QualityControl />
      </div>
    </WMSLayout>
  );
}
