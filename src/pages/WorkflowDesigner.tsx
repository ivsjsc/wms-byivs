import React from 'react';
import WMSLayout from '../components/layout/WMSLayout';
import WorkflowDesigner from '../components/workflow/WorkflowDesigner';

export default function WorkflowDesignerPage() {
  return (
    <WMSLayout currentModule="workflow">
      <div className="p-6">
        <WorkflowDesigner />
      </div>
    </WMSLayout>
  );
}
