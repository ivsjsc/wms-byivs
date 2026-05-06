# API Contract Documentation - Delete Organization Flow

## 🔌 API Endpoints

### 1. Export Organization Backup

#### POST /api/orgs/{orgId}/backup

**Description**: Creates and exports a complete backup of organization data before deletion.

**Authentication**: Requires `can_delete_org` permission

**Request Body**:
```typescript
interface BackupRequest {
  format: 'json' | 'csv' | 'both';
  collections?: string[]; // Optional - defaults to all collections
  includeFiles: boolean;
  compression: boolean;
}
```

**Response**:
```typescript
interface BackupResponse {
  backupId: string;
  downloadUrl: string;
  createdAt: string; // ISO 8601 timestamp
  expiresAt: string; // ISO 8601 timestamp (24 hours)
  size: {
    total: number; // bytes
    compressed?: number; // bytes if compression enabled
  };
  collections: {
    name: string;
    count: number;
    size: number;
  }[];
  status: 'pending' | 'processing' | 'completed' | 'failed';
}
```

**Example Request**:
```json
POST /api/orgs/vLGcTxjfQ2/backup
Content-Type: application/json
Authorization: Bearer <token>

{
  "format": "both",
  "includeFiles": true,
  "compression": true
}
```

**Example Response**:
```json
{
  "backupId": "backup_1234567890",
  "downloadUrl": "https://storage.googleapis.com/backups/backup_1234567890.zip",
  "createdAt": "2024-01-15T10:30:00.000Z",
  "expiresAt": "2024-01-16T10:30:00.000Z",
  "size": {
    "total": 26214400,
    "compressed": 8388608
  },
  "collections": [
    {
      "name": "products",
      "count": 1234,
      "size": 2097152
    },
    {
      "name": "transactions",
      "count": 5678,
      "size": 8388608
    }
  ],
  "status": "completed"
}
```

### 2. Initiate Delete Request

#### POST /api/orgs/{orgId}/delete-request

**Description**: Initiates the organization deletion process after confirmation.

**Authentication**: Requires `can_delete_org` permission

**Request Body**:
```typescript
interface DeleteRequest {
  mode: 'soft' | 'hard';
  confirmString: string; // Must match "DELETE ORG-{orgId}"
  backupId?: string; // Optional but recommended
  reason?: string; // Optional audit reason
}
```

**Response**:
```typescript
interface DeleteRequestResponse {
  deletionId: string;
  status: 'pending_reauth' | 'queued';
  orgId: string;
  mode: 'soft' | 'hard';
  createdAt: string;
  estimatedDuration?: number; // seconds
  backupId?: string;
}
```

**Example Request**:
```json
POST /api/orgs/vLGcTxjfQ2/delete-request
Content-Type: application/json
Authorization: Bearer <token>

{
  "mode": "soft",
  "confirmString": "DELETE ORG-vLGcTxjfQ2",
  "backupId": "backup_1234567890",
  "reason": "Company closure"
}
```

**Example Response**:
```json
{
  "deletionId": "del_1234567890",
  "status": "pending_reauth",
  "orgId": "vLGcTxjfQ2",
  "mode": "soft",
  "createdAt": "2024-01-15T10:35:00.000Z",
  "estimatedDuration": 300,
  "backupId": "backup_1234567890"
}
```

### 3. Google Re-authentication

#### POST /api/auth/google/reauth

**Description**: Verifies Google ID token for re-authentication before deletion.

**Authentication**: Valid session token required

**Request Body**:
```typescript
interface GoogleReauthRequest {
  idToken: string; // Google ID token
  deletionId: string; // Associated deletion request
}
```

**Response**:
```typescript
interface GoogleReauthResponse {
  reauthVerified: boolean;
  email: string;
  emailVerified: boolean;
  name?: string;
  picture?: string;
  reauthToken: string; // Short-lived token for deletion confirmation
  expiresAt: string; // ISO 8601 timestamp (5 minutes)
}
```

**Google ID Token Verification**:
```typescript
interface GoogleTokenPayload {
  iss: string; // Must be "https://accounts.google.com"
  aud: string; // Must match your Google Client ID
  sub: string; // Google user ID
  email: string;
  email_verified: boolean;
  name?: string;
  picture?: string;
  iat: number; // Issued at timestamp
  exp: number; // Expiration timestamp
  nonce?: string;
}
```

**Example Request**:
```json
POST /api/auth/google/reauth
Content-Type: application/json
Authorization: Bearer <session_token>

{
  "idToken": "eyJhbGciOiJSUzI1NiIsImtpZCI6...",
  "deletionId": "del_1234567890"
}
```

**Example Response**:
```json
{
  "reauthVerified": true,
  "email": "john@acme.com",
  "emailVerified": true,
  "name": "John Doe",
  "picture": "https://lh3.googleusercontent.com/...",
  "reauthToken": "reauth_abcdef123456",
  "expiresAt": "2024-01-15T10:40:00.000Z"
}
```

### 4. Confirm Deletion

#### POST /api/orgs/{orgId}/delete-confirm

**Description**: Final confirmation to start the deletion process after re-authentication.

**Authentication**: Requires valid reauth token

**Request Body**:
```typescript
interface DeleteConfirmRequest {
  deletionId: string;
  reauthToken: string;
}
```

**Response**:
```typescript
interface DeleteConfirmResponse {
  deletionId: string;
  status: 'queued' | 'in_progress' | 'completed';
  startedAt: string;
  estimatedCompletion?: string;
  collections: {
    name: string;
    status: 'pending' | 'in_progress' | 'completed' | 'failed';
    count: number;
  }[];
}
```

**Example Request**:
```json
POST /api/orgs/vLGcTxjfQ2/delete-confirm
Content-Type: application/json
Authorization: Bearer <reauth_token>

{
  "deletionId": "del_1234567890",
  "reauthToken": "reauth_abcdef123456"
}
```

**Example Response**:
```json
{
  "deletionId": "del_1234567890",
  "status": "queued",
  "startedAt": "2024-01-15T10:36:00.000Z",
  "estimatedCompletion": "2024-01-15T10:41:00.000Z",
  "collections": [
    {
      "name": "products",
      "status": "pending",
      "count": 1234
    },
    {
      "name": "transactions",
      "status": "pending",
      "count": 5678
    }
  ]
}
```

### 5. Get Deletion Status

#### GET /api/orgs/{orgId}/deletion-status/{deletionId}

**Description**: Retrieves real-time status and progress of the deletion process.

**Authentication**: Requires `can_delete_org` permission

**Response**:
```typescript
interface DeletionStatusResponse {
  deletionId: string;
  status: 'pending' | 'in_progress' | 'completed' | 'failed' | 'cancelled';
  progress: {
    percentage: number;
    currentCollection: string;
    totalCollections: number;
    completedCollections: string[];
    deletedRecords: number;
    totalRecords: number;
  };
  logs: LogEntry[];
  startTime: string;
  endTime?: string;
  estimatedCompletion?: string;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
}

interface LogEntry {
  timestamp: string;
  level: 'info' | 'success' | 'error' | 'warning';
  collection?: string;
  message: string;
  details?: any;
}
```

**Example Response**:
```json
{
  "deletionId": "del_1234567890",
  "status": "in_progress",
  "progress": {
    "percentage": 65,
    "currentCollection": "inventory",
    "totalCollections": 10,
    "completedCollections": ["products", "warehouses"],
    "deletedRecords": 20821,
    "totalRecords": 32032
  },
  "logs": [
    {
      "timestamp": "2024-01-15T10:36:00.000Z",
      "level": "info",
      "message": "Starting deletion process"
    },
    {
      "timestamp": "2024-01-15T10:36:05.000Z",
      "level": "success",
      "collection": "products",
      "message": "Successfully deleted 1,234 products"
    },
    {
      "timestamp": "2024-01-15T10:36:12.000Z",
      "level": "info",
      "collection": "inventory",
      "message": "Deleting inventory records (5,234/8,901)"
    }
  ],
  "startTime": "2024-01-15T10:36:00.000Z",
  "estimatedCompletion": "2024-01-15T10:41:00.000Z"
}
```

### 6. Undelete Organization (Soft Delete Recovery)

#### POST /api/orgs/{orgId}/undelete

**Description**: Restores an organization that was soft-deleted within the grace period.

**Authentication**: Requires `can_delete_org` permission

**Request Body**:
```typescript
interface UndeleteRequest {
  deletionId: string;
  reason?: string;
}
```

**Response**:
```typescript
interface UndeleteResponse {
  deletionId: string;
  orgId: string;
  status: 'restored' | 'failed';
  restoredAt: string;
  collections: {
    name: string;
    status: 'restored' | 'failed';
    count: number;
  }[];
  error?: {
    code: string;
    message: string;
  };
}
```

**Example Request**:
```json
POST /api/orgs/vLGcTxjfQ2/undelete
Content-Type: application/json
Authorization: Bearer <token>

{
  "deletionId": "del_1234567890",
  "reason": "Restored by user request"
}
```

**Example Response**:
```json
{
  "deletionId": "del_1234567890",
  "orgId": "vLGcTxjfQ2",
  "status": "restored",
  "restoredAt": "2024-01-15T11:00:00.000Z",
  "collections": [
    {
      "name": "products",
      "status": "restored",
      "count": 1234
    },
    {
      "name": "transactions",
      "status": "restored",
      "count": 5678
    }
  ]
}
```

## 🔐 Security Requirements

### Google OAuth Configuration
```typescript
const GOOGLE_OAUTH_CONFIG = {
  clientId: process.env.GOOGLE_CLIENT_ID,
  clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  redirectUri: `${process.env.BASE_URL}/auth/callback`,
  scopes: ['openid', 'email', 'profile'],
  tokenEndpoint: 'https://oauth2.googleapis.com/token',
  userInfoEndpoint: 'https://www.googleapis.com/oauth2/v2/userinfo'
};
```

### Token Verification
```typescript
const verifyGoogleToken = async (idToken: string): Promise<GoogleTokenPayload> => {
  const response = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${idToken}`);
  const payload = await response.json();
  
  // Verify required fields
  if (!payload.email_verified) {
    throw new Error('Email not verified');
  }
  
  if (payload.aud !== GOOGLE_OAUTH_CONFIG.clientId) {
    throw new Error('Invalid audience');
  }
  
  if (payload.iss !== 'https://accounts.google.com') {
    throw new Error('Invalid issuer');
  }
  
  // Check token expiration (should be valid for at least 5 minutes)
  if (payload.exp < Date.now() / 1000 + 300) {
    throw new Error('Token expired or too old');
  }
  
  return payload;
};
```

### Permission Validation
```typescript
const validateDeletePermission = async (
  userId: string,
  orgId: string
): Promise<boolean> => {
  // Check if user has can_delete_org permission
  const userDoc = await firestore.collection('users').doc(userId).get();
  const userData = userDoc.data();
  
  if (!userData?.organizations?.[orgId]?.permissions?.includes('can_delete_org')) {
    return false;
  }
  
  // Additional checks for hard delete
  const orgDoc = await firestore.collection('organizations').doc(orgId).get();
  const orgData = orgDoc.data();
  
  if (orgData?.requireMultipleAdminsForDelete) {
    // Check if multiple admins approve
    return await checkMultipleAdminApproval(orgId, userId);
  }
  
  return true;
};
```

### Rate Limiting
```typescript
const RATE_LIMITS = {
  deleteRequest: {
    windowMs: 24 * 60 * 60 * 1000, // 24 hours
    maxRequests: 1, // 1 delete request per day per org
  },
  reauth: {
    windowMs: 5 * 60 * 1000, // 5 minutes
    maxRequests: 5, // 5 reauth attempts per 5 minutes
  },
  backup: {
    windowMs: 60 * 60 * 1000, // 1 hour
    maxRequests: 3, // 3 backup requests per hour
  }
};
```

## 📊 Audit Logging

### Audit Log Entry Structure
```typescript
interface AuditLogEntry {
  id: string;
  orgId: string;
  userId: string;
  action: 'delete_org' | 'backup_export' | 'reauth' | 'undelete';
  timestamp: string;
  ipAddress: string;
  userAgent: string;
  details: {
    deletionId?: string;
    backupId?: string;
    mode?: 'soft' | 'hard';
    reauthEmail?: string;
    collections?: string[];
    recordCount?: number;
    reason?: string;
  };
  status: 'success' | 'failed';
  error?: string;
}
```

### Audit Log Creation
```typescript
const createAuditLog = async (entry: Omit<AuditLogEntry, 'id' | 'timestamp'>): Promise<void> => {
  const auditLog: AuditLogEntry = {
    ...entry,
    id: generateId(),
    timestamp: new Date().toISOString(),
  };
  
  await firestore.collection('auditLogs').add(auditLog);
  
  // Also send to external monitoring service
  await sendToMonitoring(auditLog);
};
```

## 🔧 Error Handling

### Error Response Format
```typescript
interface ErrorResponse {
  error: {
    code: string;
    message: string;
    details?: any;
    timestamp: string;
    requestId: string;
  };
}
```

### Common Error Codes
```typescript
const ERROR_CODES = {
  // Permission errors
  INSUFFICIENT_PERMISSIONS: 'INSUFFICIENT_PERMISSIONS',
  ORG_NOT_FOUND: 'ORG_NOT_FOUND',
  
  // Validation errors
  INVALID_CONFIRMATION_STRING: 'INVALID_CONFIRMATION_STRING',
  INVALID_DELETION_MODE: 'INVALID_DELETION_MODE',
  
  // Authentication errors
  REAUTH_FAILED: 'REAUTH_FAILED',
  REAUTH_TOKEN_EXPIRED: 'REAUTH_TOKEN_EXPIRED',
  INVALID_GOOGLE_TOKEN: 'INVALID_GOOGLE_TOKEN',
  
  // Process errors
  DELETION_ALREADY_IN_PROGRESS: 'DELETION_ALREADY_IN_PROGRESS',
  BACKUP_CREATION_FAILED: 'BACKUP_CREATION_FAILED',
  UNDELETE_EXPIRED: 'UNDELETE_EXPIRED',
  
  // Rate limiting
  RATE_LIMIT_EXCEEDED: 'RATE_LIMIT_EXCEEDED',
  
  // System errors
  INTERNAL_SERVER_ERROR: 'INTERNAL_SERVER_ERROR',
  DATABASE_ERROR: 'DATABASE_ERROR',
};
```

## 📈 Monitoring and Alerts

### Metrics to Track
- Delete request initiation rate
- Deletion completion time
- Reauth success/failure rate
- Backup creation success rate
- Undelete requests within grace period
- Error rates by type

### Alert Conditions
- High delete request rate (potential security issue)
- Deletion process failures
- Reauth failures above threshold
- Backup creation failures
- Unusual access patterns

### Monitoring Integration
```typescript
const trackMetric = (name: string, value: number, tags?: Record<string, string>): void => {
  // Send to monitoring service (e.g., DataDog, New Relic)
  monitoringService.gauge(name, value, tags);
};

const trackEvent = (name: string, data?: any): void => {
  // Send event to monitoring service
  monitoringService.event(name, data);
};
```

## 🧪 Testing Scenarios

### API Integration Tests
1. **Happy Path**: Complete deletion flow from backup to completion
2. **Permission Tests**: Various permission levels and edge cases
3. **Reauth Flow**: Valid and invalid Google tokens
4. **Error Recovery**: Network failures, partial deletions
5. **Concurrent Operations**: Multiple delete attempts
6. **Undelete Flow**: Valid and invalid undelete attempts

### Load Tests
- Concurrent delete requests
- Large dataset deletions (>1M records)
- Backup creation under load
- Reauth endpoint performance

### Security Tests
- Token manipulation attempts
- Permission escalation attempts
- Rate limiting effectiveness
- Audit log integrity

## 📝 Implementation Checklist

### Backend Implementation
- [ ] Implement all API endpoints
- [ ] Add Google OAuth integration
- [ ] Implement rate limiting
- [ ] Add comprehensive audit logging
- [ ] Set up monitoring and alerts
- [ ] Create database indexes for performance
- [ ] Implement idempotent deletion operations
- [ ] Add comprehensive error handling
- [ ] Set up automated backups
- [ ] Create admin dashboard for monitoring

### Security Implementation
- [ ] Validate all input parameters
- [ ] Implement proper authentication/authorization
- [ ] Add CSRF protection
- [ ] Implement proper session management
- [ ] Add input sanitization
- [ ] Implement secure token storage
- [ ] Add security headers
- [ ] Set up security monitoring

### Testing Implementation
- [ ] Unit tests for all endpoints
- [ ] Integration tests for complete flow
- [ ] Load testing for performance
- [ ] Security testing for vulnerabilities
- [ ] Error scenario testing
- [ ] Accessibility testing
- [ ] Cross-browser testing
- [ ] Mobile device testing
