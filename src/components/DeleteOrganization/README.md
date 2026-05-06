# Delete Organization Modal Component

A comprehensive, secure, and accessible modal component for deleting entire organization data with multi-step verification, Google re-authentication, and real-time progress tracking.

## Features

- **Multi-step verification process** with clear progress indication
- **Google OAuth re-authentication** for security
- **Soft-delete with 7-day grace period** or hard-delete options
- **Real-time progress tracking** with live logs
- **Fully accessible** with WCAG 2.1 AA compliance
- **Responsive design** for desktop, tablet, and mobile
- **Keyboard navigation** support with shortcuts
- **Comprehensive error handling** and validation

## Installation

```bash
npm install lucide-react
```

## Usage

```tsx
import React, { useState } from 'react';
import { DeleteOrganizationModal } from './components/DeleteOrganization';

const App: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const organizationId = 'vLGcTxjfQ2';

  return (
    <div>
      <button
        onClick={() => setIsModalOpen(true)}
        className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700"
      >
        Delete Organization
      </button>

      <DeleteOrganizationModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        organizationId={organizationId}
      />
    </div>
  );
};
```

## Props

### DeleteOrganizationModal

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| `isOpen` | `boolean` | Yes | Controls modal visibility |
| `onClose` | `() => void` | Yes | Called when modal is closed |
| `organizationId` | `string` | Yes | ID of the organization to delete |

## API Requirements

The component expects the following API endpoints:

### GET /api/orgs/{orgId}
Returns organization information.

### GET /api/orgs/{orgId}/collections
Returns collection information with record counts.

### POST /api/orgs/{orgId}/backup
Creates a backup of organization data.

### POST /api/orgs/{orgId}/delete-request
Initiates the deletion process.

### POST /api/auth/google/reauth
Verifies Google re-authentication.

### POST /api/orgs/{orgId}/delete-confirm
Confirms and starts deletion.

### GET /api/orgs/{orgId}/deletion-status/{deletionId}
Returns real-time deletion progress.

### POST /api/orgs/{orgId}/undelete
Restores soft-deleted organization.

## Environment Variables

```bash
REACT_APP_GOOGLE_CLIENT_ID=your_google_client_id
```

## Styling

The component uses Tailwind CSS classes. Make sure you have Tailwind configured in your project.

## Accessibility

- Full keyboard navigation support
- Screen reader compatible
- Focus trapping within modal
- ARIA labels and roles
- High contrast support
- Reduced motion support

## Keyboard Shortcuts

- **Ctrl+E**: Export backup (Step 1)
- **Ctrl+S**: Skip backup (Step 1)
- **Ctrl+C**: Copy confirmation text (Step 3)
- **Ctrl+R**: Re-authenticate (Step 4)
- **Ctrl+D**: Start deletion (Step 5)
- **Escape**: Close modal (before re-auth step)
- **Tab/Shift+Tab**: Navigate between elements

## Browser Support

- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

## Security Features

- Google OAuth 2.0 integration
- Token-based authentication
- Rate limiting
- Audit logging
- Permission validation
- CSRF protection

## Mobile Responsiveness

- Full-screen modal on mobile devices
- Touch-friendly interface
- Optimized for small screens
- Gesture support

## Error Handling

- Network error handling
- Validation errors
- Authentication failures
- Progress monitoring
- Graceful degradation

## Performance

- Lazy loading of components
- Optimized re-renders
- Efficient state management
- Minimal bundle size
- Fast initial load

## Testing

The component includes comprehensive testing support:

- Unit tests with Jest
- Integration tests
- Accessibility tests
- Keyboard navigation tests
- Screen reader tests

## Contributing

1. Follow the existing code style
2. Add tests for new features
3. Update documentation
4. Ensure accessibility compliance
5. Test on multiple devices

## License

MIT License - see LICENSE file for details.
