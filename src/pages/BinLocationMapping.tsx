import React from 'react';
import WMSLayout from '../components/layout/WMSLayout';
import BinLocationMapping from '../components/locations/BinLocationMapping';

export default function BinLocationMappingPage() {
  return (
    <WMSLayout currentModule="locations">
      <div className="p-6">
        <BinLocationMapping />
      </div>
    </WMSLayout>
  );
}
