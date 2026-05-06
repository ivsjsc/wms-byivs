# Component Library Specification - Delete Organization Flow

## 🧩 Component Catalog

### 1. ModalStepper Component

#### Props
```typescript
interface ModalStepperProps {
  isOpen: boolean;
  currentStep: number;
  totalSteps: number;
  title: string;
  onClose: () => void;
  onPrevious: () => void;
  onNext: () => void;
  canGoNext: boolean;
  canGoPrevious: boolean;
  nextLabel?: string;
  previousLabel?: string;
  children: React.ReactNode;
}
```

#### Variants
- **Desktop**: Centered modal, 600px max width
- **Tablet**: 90% width, max 500px
- **Mobile**: Full screen with slide-up animation

#### States
- **Open**: Modal visible with overlay
- **Closed**: Modal hidden
- **Loading**: Disabled navigation buttons
- **Error**: Error state styling

#### Accessibility
- `role="dialog"`
- `aria-labelledby="modal-title"`
- `aria-describedby="modal-description"`
- Focus trap within modal
- Escape key closes modal (before reauth step)

### 2. DangerButton Component

#### Props
```typescript
interface DangerButtonProps {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  loading?: boolean;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'primary' | 'secondary';
  icon?: React.ReactNode;
}
```

#### Variants
```css
/* Primary Danger */
.danger-button-primary {
  background: var(--danger-primary);
  color: white;
  border: none;
}

/* Secondary Danger */
.danger-button-secondary {
  background: transparent;
  color: var(--danger-primary);
  border: 2px solid var(--danger-primary);
}

/* Disabled State */
.danger-button:disabled {
  background: var(--neutral-400);
  color: var(--neutral-600);
  cursor: not-allowed;
}
```

#### Sizes
- **sm**: 32px height, 12px padding
- **md**: 40px height, 16px padding (default)
- **lg**: 48px height, 20px padding

#### States
- **Default**: Normal appearance
- **Hover**: Darker background, slight elevation
- **Active**: Depressed appearance
- **Disabled**: Grayed out, not interactive
- **Loading**: Spinner visible, disabled

### 3. ConfirmInput Component

#### Props
```typescript
interface ConfirmInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  requiredPattern: string;
  error?: string;
  disabled?: boolean;
  label?: string;
  description?: string;
}
```

#### Features
- Real-time validation against pattern
- Visual feedback for match/mismatch
- Error message display
- Monospace font for confirmation text
- Copy button for required pattern

#### Validation
```typescript
const validateConfirmation = (input: string, pattern: string): boolean => {
  return input.trim() === pattern.trim();
};
```

#### States
- **Empty**: Neutral appearance
- **Typing**: Blue border focus
- **Valid**: Green border, checkmark
- **Invalid**: Red border, error message
- **Disabled**: Grayed out

### 4. GoogleReauthButton Component

#### Props
```typescript
interface GoogleReauthButtonProps {
  onSuccess: (token: GoogleReauthResponse) => void;
  onError: (error: string) => void;
  loading?: boolean;
  disabled?: boolean;
}
```

#### Features
- Google OAuth 2.0 integration
- Popup window for authentication
- Token validation
- Loading states
- Error handling

#### Implementation
```typescript
const initiateGoogleReauth = async (): Promise<GoogleReauthResponse> => {
  const authWindow = window.open(
    'https://accounts.google.com/oauth/authorize?' + new URLSearchParams({
      client_id: GOOGLE_CLIENT_ID,
      redirect_uri: `${window.location.origin}/auth/callback`,
      response_type: 'id_token',
      scope: 'openid email profile',
      nonce: generateNonce()
    }),
    'google-auth',
    'width=500,height=600'
  );
  
  return new Promise((resolve, reject) => {
    const messageHandler = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      
      if (event.data.type === 'GOOGLE_AUTH_SUCCESS') {
        authWindow?.close();
        resolve(event.data.payload);
      } else if (event.data.type === 'GOOGLE_AUTH_ERROR') {
        authWindow?.close();
        reject(new Error(event.data.error));
      }
    };
    
    window.addEventListener('message', messageHandler);
  });
};
```

#### States
- **Default**: Google brand button
- **Loading**: Spinner, disabled
- **Success**: Green checkmark with email
- **Error**: Red border, error message

### 5. ProgressPanel Component

#### Props
```typescript
interface ProgressPanelProps {
  progress: DeletionProgress;
  logs: LogEntry[];
  onCancel?: () => void;
  canCancel: boolean;
}
```

#### Features
- Real-time progress updates
- Streaming log display
- Percentage indicator
- Cancel button (when allowed)
- Auto-scroll to latest log

#### Progress Interface
```typescript
interface DeletionProgress {
  percentage: number;
  currentCollection: string;
  totalCollections: number;
  completedCollections: string[];
  startTime: Date;
  estimatedCompletion?: Date;
}
```

#### Log Entry Interface
```typescript
interface LogEntry {
  timestamp: Date;
  level: 'info' | 'success' | 'error' | 'warning';
  message: string;
  details?: any;
}
```

#### States
- **Idle**: Not started
- **Running**: Active progress
- **Completed**: 100% progress
- **Error**: Failed state
- **Cancelled**: User cancelled

### 6. ExportBackupModal Component

#### Props
```typescript
interface ExportBackupModalProps {
  isOpen: boolean;
  onClose: () => void;
  organization: Organization;
  onExport: (options: BackupOptions) => void;
}
```

#### Features
- Backup format selection (JSON, CSV, Both)
- Collection selection
- Estimated size calculation
- Progress tracking
- Download link generation

#### Backup Options
```typescript
interface BackupOptions {
  format: 'json' | 'csv' | 'both';
  collections: string[];
  includeFiles: boolean;
  compression: boolean;
}
```

### 7. ToastNotification Component

#### Props
```typescript
interface ToastNotificationProps {
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message?: string;
  duration?: number;
  action?: {
    label: string;
    onClick: () => void;
  };
  onClose: () => void;
}
```

#### Variants
- **Success**: Green accent, checkmark icon
- **Error**: Red accent, X icon
- **Warning**: Yellow accent, warning icon
- **Info**: Blue accent, info icon

#### Features
- Auto-dismiss after duration
- Manual dismiss option
- Action button support
- Stacking support for multiple toasts
- Screen reader announcements

### 8. StepIndicator Component

#### Props
```typescript
interface StepIndicatorProps {
  currentStep: number;
  totalSteps: number;
  steps: StepInfo[];
  onStepClick?: (step: number) => void;
}
```

#### Step Info Interface
```typescript
interface StepInfo {
  number: number;
  title: string;
  description?: string;
  completed?: boolean;
  error?: boolean;
}
```

#### Variants
- **Horizontal**: Desktop layout
- **Vertical**: Mobile layout
- **Compact**: Minimal version

### 9. CollectionSummary Component

#### Props
```typescript
interface CollectionSummaryProps {
  collections: CollectionInfo[];
  totalRecords: number;
  estimatedSize: string;
  loading?: boolean;
}
```

#### Collection Info Interface
```typescript
interface CollectionInfo {
  name: string;
  count: number;
  size: string;
  icon?: React.ReactNode;
}
```

#### Features
- Expandable/collapsible sections
- Search/filter collections
- Select individual collections
- Real-time count updates

### 10. DeletionModeSelector Component

#### Props
```typescript
interface DeletionModeSelectorProps {
  value: 'soft' | 'hard';
  onChange: (value: 'soft' | 'hard') => void;
  hasHardDeletePermission: boolean;
}
```

#### Features
- Radio button or segmented control
- Detailed descriptions for each mode
- Permission-based enable/disable
- Warning messages for hard delete

## 🎨 Component Styling

### CSS Custom Properties
```css
:root {
  /* Danger Colors */
  --danger-50: #FFEBEE;
  --danger-100: #FFCDD2;
  --danger-500: #D32F2F;
  --danger-600: #B71C1C;
  --danger-900: #B71C1C;
  
  /* Warning Colors */
  --warning-50: #FFF8E1;
  --warning-100: #FFECB3;
  --warning-500: #FFA726;
  --warning-600: #F57C00;
  
  /* Success Colors */
  --success-50: #E8F5E8;
  --success-100: #C8E6C9;
  --success-500: #66BB6A;
  --success-600: #43A047;
  
  /* Animation Duration */
  --duration-fast: 150ms;
  --duration-normal: 250ms;
  --duration-slow: 350ms;
  
  /* Border Radius */
  --radius-sm: 4px;
  --radius-md: 8px;
  --radius-lg: 12px;
  --radius-xl: 16px;
}
```

### Animation Keyframes
```css
@keyframes slideUp {
  from {
    transform: translateY(100%);
    opacity: 0;
  }
  to {
    transform: translateY(0);
    opacity: 1;
  }
}

@keyframes fadeIn {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes pulse {
  0%, 100% {
    opacity: 1;
  }
  50% {
    opacity: 0.5;
  }
}

@keyframes slideDown {
  from {
    transform: translateY(-100%);
    opacity: 0;
  }
  to {
    transform: translateY(0);
    opacity: 1;
  }
}
```

## 🔧 Component Composition

### Delete Organization Modal Structure
```typescript
<ModalStepper
  isOpen={isOpen}
  currentStep={currentStep}
  totalSteps={5}
  title="Delete Entire Organization Data"
  onClose={handleClose}
  onPrevious={handlePrevious}
  onNext={handleNext}
  canGoNext={canGoNext}
  canGoPrevious={canGoPrevious}
>
  <StepIndicator currentStep={currentStep} totalSteps={5} steps={steps} />
  
  {currentStep === 1 && (
    <ExportBackupStep
      organization={organization}
      onExport={handleExport}
      onSkip={handleSkip}
    />
  )}
  
  {currentStep === 2 && (
    <OrganizationSummaryStep
      organization={organization}
      collections={collections}
    />
  )}
  
  {currentStep === 3 && (
    <ConfirmationStep
      confirmString={confirmString}
      onConfirm={handleConfirm}
      isConfirmed={isConfirmed}
    />
  )}
  
  {currentStep === 4 && (
    <ReauthStep
      onReauthSuccess={handleReauthSuccess}
      onReauthError={handleReauthError}
    />
  )}
  
  {currentStep === 5 && (
    <FinalChoiceStep
      deletionMode={deletionMode}
      onModeChange={setDeletionMode}
      onFinalDelete={handleFinalDelete}
    />
  )}
</ModalStepper>
```

## 📱 Responsive Behavior

### Breakpoint-Specific Adjustments
```css
/* Desktop (1440px+) */
@media (min-width: 1440px) {
  .modal-stepper {
    max-width: 600px;
  }
  
  .step-content {
    padding: 32px;
  }
}

/* Laptop (1024px) */
@media (min-width: 1024px) and (max-width: 1439px) {
  .modal-stepper {
    max-width: 500px;
  }
  
  .step-content {
    padding: 24px;
  }
}

/* Tablet (768px) */
@media (min-width: 768px) and (max-width: 1023px) {
  .modal-stepper {
    width: 90%;
    max-width: 450px;
  }
  
  .step-content {
    padding: 20px;
  }
}

/* Mobile (376px - 767px) */
@media (max-width: 767px) {
  .modal-stepper {
    width: 100%;
    height: 100vh;
    border-radius: 0;
  }
  
  .step-content {
    padding: 16px;
    flex: 1;
    overflow-y: auto;
  }
}
```

## 🧪 Testing Requirements

### Unit Tests
- Component rendering
- Props validation
- State changes
- Event handlers
- Accessibility attributes

### Integration Tests
- Modal flow navigation
- Form validation
- API integration
- Error handling
- Responsive behavior

### Accessibility Tests
- Screen reader compatibility
- Keyboard navigation
- Focus management
- Color contrast
- ARIA attributes

### Performance Tests
- Component render times
- Memory usage
- Animation performance
- Large dataset handling

## 📋 Component Documentation

### Storybook Stories
```typescript
// ModalStepper.stories.tsx
export default {
  title: 'Components/ModalStepper',
  component: ModalStepper,
  parameters: {
    layout: 'centered',
  },
};

export const Default = {
  args: {
    isOpen: true,
    currentStep: 1,
    totalSteps: 5,
    title: 'Delete Entire Organization Data',
    canGoNext: true,
    canGoPrevious: false,
  },
};

export const Step3Confirmation = {
  args: {
    isOpen: true,
    currentStep: 3,
    totalSteps: 5,
    title: 'Delete Entire Organization Data',
    canGoNext: false,
    canGoPrevious: true,
  },
};
```

### Props Documentation
- Detailed prop descriptions
- Default values
- Usage examples
- TypeScript interfaces
- Accessibility notes

### Best Practices
- Component composition
- State management
- Error boundaries
- Performance optimization
- Accessibility guidelines
