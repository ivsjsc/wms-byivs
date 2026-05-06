# Delete Organization Data - Design System Specification

## 🎨 Design Tokens

### Colors
```css
/* Danger Colors */
--danger-primary: #D32F2F;
--danger-hover: #B71C1C;
--danger-light: #FFEBEE;
--danger-text: #B71C1C;

/* Warning Colors */
--warning-primary: #FFA726;
--warning-hover: #F57C00;
--warning-light: #FFF8E1;
--warning-text: #F57C00;

/* Success Colors */
--success-primary: #66BB6A;
--success-hover: #43A047;
--success-light: #E8F5E8;
--success-text: #2E7D32;

/* Neutral Colors */
--neutral-50: #FAFAFA;
--neutral-100: #F5F5F5;
--neutral-200: #EEEEEE;
--neutral-300: #E0E0E0;
--neutral-400: #BDBDBD;
--neutral-500: #9E9E9E;
--neutral-600: #757575;
--neutral-700: #616161;
--neutral-800: #424242;
--neutral-900: #212121;

/* Google Brand Colors */
--google-blue: #4285F4;
--google-red: #DB4437;
--google-yellow: #F4B400;
--google-green: #0F9D58;
```

### Typography
```css
/* Font Family */
--font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;

/* Font Sizes */
--text-xs: 12px;
--text-sm: 14px;
--text-base: 16px;
--text-lg: 18px;
--text-xl: 20px;
--text-2xl: 24px;
--text-3xl: 30px;
--text-4xl: 36px;

/* Font Weights */
--font-normal: 400;
--font-medium: 500;
--font-semibold: 600;
--font-bold: 700;

/* Line Heights */
--leading-tight: 1.25;
--leading-normal: 1.5;
--leading-relaxed: 1.75;
```

### Spacing
```css
/* Base 8px Scale */
--space-1: 4px;
--space-2: 8px;
--space-3: 12px;
--space-4: 16px;
--space-5: 20px;
--space-6: 24px;
--space-8: 32px;
--space-10: 40px;
--space-12: 48px;
--space-16: 64px;
--space-20: 80px;
--space-24: 96px;
```

### Elevation
```css
--shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.05);
--shadow-md: 0 4px 6px rgba(0, 0, 0, 0.07);
--shadow-lg: 0 10px 15px rgba(0, 0, 0, 0.1);
--shadow-xl: 0 20px 25px rgba(0, 0, 0, 0.15);
--overlay: rgba(0, 0, 0, 0.5);
```

### Border Radius
```css
--radius-sm: 4px;
--radius-md: 8px;
--radius-lg: 12px;
--radius-xl: 16px;
--radius-full: 9999px;
```

## 📱 Responsive Breakpoints

```css
/* Breakpoints */
--breakpoint-mobile: 375px;
--breakpoint-tablet: 768px;
--breakpoint-laptop: 1024px;
--breakpoint-desktop: 1440px;

/* Container Max Widths */
--container-sm: 640px;
--container-md: 768px;
--container-lg: 1024px;
--container-xl: 1280px;
--container-2xl: 1536px;
```

## 🧩 Component Library Specifications

### 1. Modal Stepper
- **Desktop**: 600px max width, centered overlay
- **Tablet**: 90% width, max 500px
- **Mobile**: Full screen with slide-up animation
- **Header**: Step indicator (1-5), close button
- **Content**: Scrollable area with padding
- **Footer**: Action buttons, progress indicator

### 2. Danger Button
```css
.danger-button {
  background: var(--danger-primary);
  color: white;
  padding: var(--space-3) var(--space-6);
  border-radius: var(--radius-md);
  font-weight: var(--font-medium);
  transition: all 0.2s ease;
}

.danger-button:hover:not(:disabled) {
  background: var(--danger-hover);
  transform: translateY(-1px);
  box-shadow: var(--shadow-md);
}

.danger-button:disabled {
  background: var(--neutral-400);
  cursor: not-allowed;
  transform: none;
}
```

### 3. Confirm Input
```css
.confirm-input {
  border: 2px solid var(--neutral-300);
  border-radius: var(--radius-md);
  padding: var(--space-3) var(--space-4);
  font-family: 'Monaco', 'Courier New', monospace;
  font-size: var(--text-sm);
  transition: border-color 0.2s ease;
}

.confirm-input:focus {
  outline: none;
  border-color: var(--danger-primary);
  box-shadow: 0 0 0 3px rgba(211, 47, 47, 0.1);
}

.confirm-input.error {
  border-color: var(--danger-primary);
}
```

### 4. Google Reauth Button
```css
.google-button {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  background: white;
  border: 1px solid var(--neutral-300);
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-md);
  font-weight: var(--font-medium);
  transition: all 0.2s ease;
}

.google-button:hover {
  box-shadow: var(--shadow-md);
  border-color: var(--neutral-400);
}

.google-icon {
  width: 18px;
  height: 18px;
}
```

### 5. Progress Panel
```css
.progress-panel {
  background: var(--neutral-50);
  border: 1px solid var(--neutral-200);
  border-radius: var(--radius-md);
  padding: var(--space-4);
  max-height: 300px;
  overflow-y: auto;
}

.log-entry {
  font-family: 'Monaco', 'Courier New', monospace;
  font-size: var(--text-xs);
  line-height: var(--leading-tight);
  padding: var(--space-2) 0;
  border-bottom: 1px solid var(--neutral-200);
}

.log-entry:last-child {
  border-bottom: none;
}
```

### 6. Toast Notifications
```css
.toast {
  position: fixed;
  bottom: var(--space-6);
  right: var(--space-6);
  background: white;
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-xl);
  padding: var(--space-4);
  min-width: 300px;
  z-index: 9999;
}

.toast.success {
  border-left: 4px solid var(--success-primary);
}

.toast.warning {
  border-left: 4px solid var(--warning-primary);
}

.toast.error {
  border-left: 4px solid var(--danger-primary);
}
```

## 🔄 Interaction Specifications

### Keyboard Shortcuts
- **Enter**: Confirm action when input is valid
- **Escape**: Cancel modal (only before reauth step)
- **Tab**: Navigate between interactive elements
- **Shift+Tab**: Navigate backwards

### Focus Management
- Modal traps focus within modal boundaries
- First focusable element receives focus on open
- Focus returns to trigger element on close
- Skip links for screen readers

### Animation Timing
```css
/* Standard Transitions */
--transition-fast: 150ms;
--transition-normal: 250ms;
--transition-slow: 350ms;

/* Easing Functions */
--ease-in: cubic-bezier(0.4, 0, 1, 1);
--ease-out: cubic-bezier(0, 0, 0.2, 1);
--ease-in-out: cubic-bezier(0.4, 0, 0.2, 1);
```

## 📋 Wireframe Specifications

### Desktop (1440px+)
- Modal: 600px max width, centered
- 2-column layout for summary step
- Side-by-side action buttons
- Progress bar horizontal at top

### Laptop (1024px)
- Modal: 500px max width
- Single column layout
- Stacked action buttons
- Compact progress indicator

### Tablet (768px)
- Modal: 90% width, max 450px
- Larger touch targets (44px min)
- Simplified layout
- Full-width buttons

### Mobile (375px)
- Full-screen modal with slide-up
- Bottom sheet for actions
- Large touch targets (48px min)
- Single column layout
- Sticky action buttons

## ♿ Accessibility Requirements

### ARIA Roles and Labels
```html
<!-- Modal -->
<div role="dialog" aria-labelledby="modal-title" aria-describedby="modal-description">
  <h2 id="modal-title">Delete Entire Organization Data</h2>
  <div id="modal-description" role="document">
    <!-- Content -->
  </div>
</div>

<!-- Progress -->
<div role="status" aria-live="polite" aria-atomic="true">
  <!-- Live progress updates -->
</div>

<!-- Form Validation -->
<div role="alert" aria-live="assertive">
  <!-- Error messages -->
</div>
```

### Color Contrast Requirements
- Normal text: 4.5:1 minimum
- Large text (18px+): 3:1 minimum
- Interactive elements: 3:1 minimum
- Custom error states must meet contrast requirements

### Screen Reader Support
- All icons have aria-label or alt text
- Form fields have proper labels and descriptions
- Progress updates announced via live regions
- Step changes announced to screen readers

## 🎯 Microcopy Specifications

### Headings
- **Modal Title**: "Delete Entire Organization Data"
- **Step 1**: "Export Backup (Recommended)"
- **Step 2**: "Review Organization Details"
- **Step 3**: "Confirm Deletion"
- **Step 4**: "Re-authenticate"
- **Step 5**: "Choose Deletion Method"

### Warning Messages
- **Primary Warning**: "This action will permanently delete products, warehouses, inventory, transactions, orders, transfers, stocktakes, audit logs, users, and sub accounts. This cannot be undone."
- **Backup Recommendation**: "We strongly recommend exporting a backup before proceeding."
- **Final Confirmation**: "Type DELETE ORG-{orgId} to confirm"

### Success Messages
- **Deletion Started**: "Deletion initiated. Data will be permanently removed after 7 days unless restored."
- **Backup Created**: "Backup exported successfully. Download link sent to your email."
- **Reauth Success**: "Successfully re-authenticated as {email}"

### Error Messages
- **Invalid Confirmation**: "Confirmation text does not match. Please type exactly: DELETE ORG-{orgId}"
- **Reauth Failed**: "Re-authentication failed. Please try again."
- **Network Error**: "Connection error. Please check your internet connection and try again."

## 🔧 Technical Implementation Notes

### State Management
```typescript
interface DeleteOrgState {
  currentStep: number;
  organization: Organization;
  backupId?: string;
  deletionId?: string;
  confirmString: string;
  isConfirmed: boolean;
  isReauthenticated: boolean;
  deletionMode: 'soft' | 'hard';
  progress: DeletionProgress;
  error?: string;
}
```

### Validation Rules
- Confirmation string must match exactly: `DELETE ORG-{orgId}`
- Checkbox must be checked before enabling confirmation input
- Reauthentication required before final deletion
- Soft delete is default, hard delete requires extra permission

### Error Handling
- Network timeouts handled gracefully
- Retry mechanisms for failed operations
- Clear error messages with actionable steps
- Fallback states for API failures

### Performance Considerations
- Lazy load heavy components
- Debounce input validation
- Optimize re-renders with proper memoization
- Use virtual scrolling for large log lists
