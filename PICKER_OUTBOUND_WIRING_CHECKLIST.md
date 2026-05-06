# Picker → Outbound Wiring Implementation Checklist

## 🎯 Objectives
- Wire picker component to Outbound form with proper payload mapping
- Fix CORS issues for Cloud Function `createSubAccount`
- Handle Firebase createUser internal errors with logging and retry
- Implement comprehensive testing and monitoring

---

## 1. Frontend Picker → Outbound Wiring

### ✅ Requirements Checklist
- [ ] **Single-select support**: Select one item and populate Outbound row
- [ ] **Multi-select support**: Select multiple items and add multiple rows
- [ ] **Keyboard navigation**: Arrow keys, Enter to select, Escape to close
- [ ] **Event emission**: Emit `picker:select` event with proper payload
- [ ] **Payload mapping**: Map picker data to Outbound row model
- [ ] **Bulk paste support**: Handle pasted SKUs with batch lookup
- [ ] **Undo functionality**: 10-second undo window with toast notification
- [ ] **Error handling**: Handle not-found items with CTA to create product
- [ ] **Progress indication**: Show progress for bulk operations
- [ ] **Deduplication**: Prevent duplicate SKUs in the same batch

### 🔧 Event Contract

#### Picker Event Emission
```typescript
// Event payload structure
interface PickerSelectEvent {
  type: 'single' | 'multi' | 'bulk';
  items: PickerItem[];
  source: 'picker' | 'paste' | 'scan';
}

interface PickerItem {
  sku: string;
  productId: string;
  name: string;
  unit: string;
  location: string;
  quantity?: number;
  batchNumber?: string;
  expiryDate?: string;
}

// Event emission
const event = new CustomEvent('picker:select', {
  detail: {
    type: 'multi',
    items: [
      {
        sku: 'SKU123',
        productId: 'p_abc',
        name: 'Product Name',
        unit: 'pcs',
        location: 'A1-B2'
      }
    ],
    source: 'picker'
  }
});

document.dispatchEvent(event);
```

#### Outbound Event Listener
```typescript
// Outbound component event listener
function setupPickerListener() {
  document.addEventListener('picker:select', handlePickerSelect);
}

async function handlePickerSelect(event: CustomEvent<PickerSelectEvent>) {
  const { type, items, source } = event.detail;
  
  try {
    // Show loading state
    showProgress(0, items.length);
    
    // Process items
    const processedItems = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      
      // Map to outbound row model
      const outboundRow = mapToOutboundRow(item);
      
      // Add to outbound form
      await addOutboundRow(outboundRow);
      
      processedItems.push(item);
      showProgress(i + 1, items.length);
    }
    
    // Show success toast with undo
    showToast({
      type: 'success',
      message: `${processedItems.length} item(s) added to outbound`,
      action: {
        label: 'Undo',
        onClick: () => undoLastItems(processedItems.length)
      },
      duration: 10000 // 10 seconds for undo
    });
    
  } catch (error) {
    console.error('Error processing picker selection:', error);
    showToast({
      type: 'error',
      message: 'Failed to add items to outbound'
    });
  }
}

function mapToOutboundRow(item: PickerItem): OutboundRow {
  return {
    sku: item.sku,
    productId: item.productId,
    name: item.name,
    unit: item.unit,
    location: item.location,
    quantity: item.quantity || 0,
    batchNumber: item.batchNumber || '',
    expiryDate: item.expiryDate || '',
    status: 'pending'
  };
}
```

### 📋 Bulk Paste Implementation

```typescript
// Bulk paste handler
async function handleBulkPaste(text: string) {
  // Extract SKUs from pasted text
  const skus = text.split(/[\n,\s\t]+/)
    .map(s => s.trim())
    .filter(s => s.length > 0);
  
  if (skus.length === 0) return;
  
  // Deduplicate SKUs
  const uniqueSkus = [...new Set(skus)];
  
  try {
    // Batch lookup products
    const products = await lookupProductsBatch(uniqueSkus);
    
    // Separate found and not found items
    const foundItems = products.filter(p => p.found);
    const notFoundSkus = products.filter(p => !p.found).map(p => p.sku);
    
    // Process found items
    if (foundItems.length > 0) {
      const pickerEvent = new CustomEvent('picker:select', {
        detail: {
          type: 'bulk',
          items: foundItems.map(p => ({
            sku: p.sku,
            productId: p.id,
            name: p.name,
            unit: p.unit,
            location: p.location || ''
          })),
          source: 'paste'
        }
      });
      document.dispatchEvent(pickerEvent);
    }
    
    // Handle not found items
    if (notFoundSkus.length > 0) {
      showNotFoundDialog(notFoundSkus);
    }
    
  } catch (error) {
    console.error('Error in bulk paste:', error);
    showToast({
      type: 'error',
      message: 'Failed to lookup products'
    });
  }
}

async function lookupProductsBatch(skus: string[]): Promise<ProductLookupResult[]> {
  const response = await fetch('/api/products/lookup-batch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ skus })
  });
  
  if (!response.ok) {
    throw new Error('Failed to lookup products');
  }
  
  return response.json();
}

function showNotFoundDialog(skus: string[]) {
  // Show dialog with options to create products
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.innerHTML = `
    <div class="modal-content">
      <h3>Products Not Found</h3>
      <p>The following SKUs were not found:</p>
      <ul>${skus.map(sku => `<li>${sku}</li>`).join('')}</ul>
      <div class="modal-actions">
        <button onclick="createProducts(${JSON.stringify(skus)})">Create Products</button>
        <button onclick="closeModal()">Cancel</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
}
```

### ↩️ Undo Implementation

```typescript
// Undo functionality
const undoStack: UndoAction[] = [];

interface UndoAction {
  type: 'add_items';
  items: OutboundRow[];
  timestamp: number;
}

function undoLastItems(count: number) {
  const lastAction = undoStack.pop();
  if (!lastAction) return;
  
  // Remove last N items from outbound
  const outboundItems = getOutboundItems();
  const itemsToRemove = outboundItems.slice(-count);
  
  itemsToRemove.forEach(item => {
    removeOutboundRow(item.id);
  });
  
  showToast({
    type: 'info',
    message: `Removed ${itemsToRemove.length} item(s)`
  });
}

// Add to undo stack when items are added
function addToUndoStack(items: OutboundRow[]) {
  undoStack.push({
    type: 'add_items',
    items: [...items],
    timestamp: Date.now()
  });
  
  // Limit undo stack size
  if (undoStack.length > 10) {
    undoStack.shift();
  }
}
```

### ⌨️ Keyboard Navigation

```typescript
// Keyboard navigation for picker
function setupPickerKeyboardNavigation() {
  const picker = document.querySelector('.product-picker');
  if (!picker) return;
  
  picker.addEventListener('keydown', (event) => {
    const items = picker.querySelectorAll('.picker-item');
    const currentIndex = Array.from(items).findIndex(item => 
      item.classList.contains('selected')
    );
    
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        selectNextItem(items, currentIndex);
        break;
        
      case 'ArrowUp':
        event.preventDefault();
        selectPreviousItem(items, currentIndex);
        break;
        
      case 'Enter':
        event.preventDefault();
        selectCurrentItem(items, currentIndex);
        break;
        
      case 'Escape':
        event.preventDefault();
        closePicker();
        break;
        
      case ' ':
        event.preventDefault();
        toggleMultiSelect(items, currentIndex);
        break;
    }
  });
}

function selectNextItem(items: NodeListOf<Element>, currentIndex: number) {
  const nextIndex = (currentIndex + 1) % items.length;
  updateSelection(items, currentIndex, nextIndex);
}

function selectPreviousItem(items: NodeListOf<Element>, currentIndex: number) {
  const prevIndex = currentIndex <= 0 ? items.length - 1 : currentIndex - 1;
  updateSelection(items, currentIndex, prevIndex);
}

function updateSelection(items: NodeListOf<Element>, oldIndex: number, newIndex: number) {
  if (oldIndex >= 0) {
    items[oldIndex].classList.remove('selected');
  }
  items[newIndex].classList.add('selected');
  items[newIndex].scrollIntoView({ block: 'nearest' });
}
```

---

## 2. Cloud Function CORS Fix

### ✅ CORS Requirements Checklist
- [ ] **Dynamic origin handling**: Whitelist specific origins
- [ ] **Preflight support**: Handle OPTIONS requests properly
- [ ] **Credentials support**: Set appropriate headers for auth
- [ ] **Error handling**: Proper error responses with CORS headers
- [ ] **Security**: Only allow trusted origins
- [ ] **Testing**: Verify with curl and browser tests

### 🔧 CORS Implementation

```javascript
// functions/src/index.js
const functions = require('firebase-functions');
const admin = require('firebase-admin');
const express = require('express');
const cors = require('cors');

admin.initializeApp();

const app = express();

// Whitelisted origins
const ALLOWED_ORIGINS = [
  'https://wms-byivs.web.app',
  'https://staging-wms-byivs.web.app',
  'http://localhost:3000',
  'http://localhost:8080'
];

// CORS middleware
app.use((req, res, next) => {
  const origin = req.get('Origin');
  
  // Set CORS headers for allowed origins
  if (ALLOWED_ORIGINS.includes(origin)) {
    res.set('Access-Control-Allow-Origin', origin);
    res.set('Access-Control-Allow-Credentials', 'true');
    res.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.set('Access-Control-Allow-Headers', 
      'Content-Type, Authorization, X-Requested-With, X-Client-Version'
    );
    res.set('Access-Control-Max-Age', '3600');
  }
  
  // Handle preflight requests
  if (req.method === 'OPTIONS') {
    return res.status(204).send('');
  }
  
  next();
});

// Request logging middleware
app.use((req, res, next) => {
  const requestId = generateRequestId();
  req.requestId = requestId;
  
  console.log('Request started', {
    requestId,
    method: req.method,
    path: req.path,
    origin: req.get('Origin'),
    userAgent: req.get('User-Agent'),
    timestamp: new Date().toISOString()
  });
  
  // Add response logging
  const originalSend = res.send;
  res.send = function(data) {
    console.log('Request completed', {
      requestId,
      statusCode: res.statusCode,
      contentLength: data ? data.length : 0
    });
    return originalSend.call(this, data);
  };
  
  next();
});

// createSubAccount endpoint
app.post('/createSubAccount', async (req, res) => {
  const requestId = req.requestId;
  
  try {
    const { email, password, displayName, organizationId } = req.body;
    
    // Input validation
    if (!email || !password || !displayName) {
      return res.status(400).json({
        error: 'invalid_request',
        message: 'Missing required fields',
        requestId
      });
    }
    
    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({
        error: 'invalid_email',
        message: 'Invalid email format',
        requestId
      });
    }
    
    // Validate password strength
    if (password.length < 8) {
      return res.status(400).json({
        error: 'weak_password',
        message: 'Password must be at least 8 characters',
        requestId
      });
    }
    
    // Create user with retry logic
    const userRecord = await createUserWithRetry({
      email,
      password,
      displayName,
      emailVerified: false
    }, requestId);
    
    // Create user profile in Firestore
    await admin.firestore().collection('users').doc(userRecord.uid).set({
      uid: userRecord.uid,
      email: userRecord.email,
      displayName: userRecord.displayName,
      organizationId,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      role: 'sub_account'
    });
    
    console.log('Sub-account created successfully', {
      requestId,
      uid: userRecord.uid,
      email: userRecord.email,
      organizationId
    });
    
    return res.status(200).json({
      success: true,
      uid: userRecord.uid,
      email: userRecord.email,
      requestId
    });
    
  } catch (error) {
    console.error('createSubAccount error', {
      requestId,
      error: error.message,
      code: error.code,
      stack: error.stack,
      body: req.body,
      origin: req.get('Origin')
    });
    
    // Handle specific Firebase Auth errors
    if (error.code === 'auth/email-already-exists') {
      return res.status(409).json({
        error: 'email_already_exists',
        message: 'Email already exists',
        requestId
      });
    }
    
    if (error.code === 'auth/invalid-email') {
      return res.status(400).json({
        error: 'invalid_email',
        message: 'Invalid email address',
        requestId
      });
    }
    
    if (error.code === 'auth/weak-password') {
      return res.status(400).json({
        error: 'weak_password',
        message: 'Password is too weak',
        requestId
      });
    }
    
    // Generic error
    return res.status(500).json({
      error: 'internal_error',
      message: 'Internal server error',
      requestId
    });
  }
});

// Retry logic for createUser
async function createUserWithRetry(params, requestId, attempts = 3) {
  for (let i = 0; i < attempts; i++) {
    try {
      return await admin.auth().createUser(params);
    } catch (error) {
      const isTransient = /internal|timeout|rateLimit|unavailable/i.test(error.code || error.message);
      
      if (!isTransient || i === attempts - 1) {
        throw error;
      }
      
      const delay = 500 * Math.pow(2, i); // Exponential backoff
      console.log(`Retrying createUser attempt ${i + 2}/${attempts} after ${delay}ms`, {
        requestId,
        error: error.message
      });
      
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
}

// Utility function to generate request ID
function generateRequestId() {
  return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

// Export the function
exports.api = functions.region('asia-southeast1').https.onRequest(app);
```

### 🧪 CORS Testing

```bash
# Test preflight request
curl -i -X OPTIONS \
  'https://asia-southeast1-your-project.cloudfunctions.net/api/createSubAccount' \
  -H 'Origin: https://wms-byivs.web.app' \
  -H 'Access-Control-Request-Method: POST' \
  -H 'Access-Control-Request-Headers: Content-Type, Authorization'

# Test actual request
curl -i -X POST \
  'https://asia-southeast1-your-project.cloudfunctions.net/api/createSubAccount' \
  -H 'Origin: https://wms-byivs.web.app' \
  -H 'Content-Type: application/json' \
  -d '{
    "email": "test@example.com",
    "password": "password123",
    "displayName": "Test User",
    "organizationId": "org123"
  }'
```

---

## 3. Firebase createUser Error Handling

### ✅ Error Handling Checklist
- [ ] **Input validation**: Validate email, password, displayName
- [ ] **Structured error responses**: Return specific error codes
- [ ] **Retry logic**: Implement exponential backoff for transient errors
- [ ] **Comprehensive logging**: Log request context and error details
- [ ] **Client-side handling**: Show user-friendly error messages
- [ ] **Monitoring**: Alert on repeated failures

### 🔧 Error Handling Implementation

```typescript
// Client-side error handling
async function createSubAccount(userData: SubAccountData): Promise<void> {
  try {
    const response = await fetch('/api/createSubAccount', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${await getAuthToken()}`
      },
      body: JSON.stringify(userData)
    });
    
    const result = await response.json();
    
    if (!response.ok) {
      handleCreateUserError(result, userData);
      return;
    }
    
    // Success handling
    showToast({
      type: 'success',
      message: `Sub-account created: ${result.email}`
    });
    
    // Update UI
    addSubAccountToList(result);
    
  } catch (error) {
    console.error('Network error creating sub-account:', error);
    showToast({
      type: 'error',
      message: 'Network error. Please check your connection and try again.'
    });
  }
}

function handleCreateUserError(error: any, userData: SubAccountData) {
  const { error: errorCode, message, requestId } = error;
  
  switch (errorCode) {
    case 'email_already_exists':
      showToast({
        type: 'warning',
        message: 'Email already exists. Would you like to reset the password?',
        action: {
          label: 'Reset Password',
          onClick: () => initiatePasswordReset(userData.email)
        }
      });
      break;
      
    case 'invalid_email':
      showToast({
        type: 'error',
        message: 'Invalid email address. Please check and try again.'
      });
      break;
      
    case 'weak_password':
      showToast({
        type: 'error',
        message: 'Password is too weak. Please use at least 8 characters.'
      });
      break;
      
    case 'invalid_request':
      showToast({
        type: 'error',
        message: 'Please fill in all required fields.'
      });
      break;
      
    case 'internal_error':
      showToast({
        type: 'error',
        message: 'Server error occurred. Please try again in a few moments.',
        action: {
          label: 'Retry',
          onClick: () => createSubAccount(userData)
        }
      });
      break;
      
    default:
      showToast({
        type: 'error',
        message: `Error creating sub-account: ${message || 'Unknown error'}`
      });
  }
  
  // Log error for monitoring
  logError('createSubAccount', {
    errorCode,
    message,
    requestId,
    userData: {
      email: userData.email,
      displayName: userData.displayName
    }
  });
}

// Retry logic for client
async function createSubAccountWithRetry(
  userData: SubAccountData, 
  maxRetries: number = 3
): Promise<void> {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      await createSubAccount(userData);
      return; // Success, exit retry loop
    } catch (error) {
      if (attempt === maxRetries) {
        throw error; // Final attempt failed
      }
      
      // Wait before retrying
      const delay = 1000 * Math.pow(2, attempt - 1); // 1s, 2s, 4s
      await new Promise(resolve => setTimeout(resolve, delay));
      
      showToast({
        type: 'info',
        message: `Retrying... (${attempt}/${maxRetries})`
      });
    }
  }
}
```

---

## 4. End-to-End Testing Checklist

### ✅ Testing Requirements

#### Picker → Outbound Integration
- [ ] **Single item selection**: Selecting one item populates correct fields
- [ ] **Multi-item selection**: Selecting multiple items adds multiple rows
- [ ] **Keyboard navigation**: Arrow keys, Enter, Escape work correctly
- [ ] **Bulk paste**: Pasting SKUs looks up and adds items correctly
- [ ] **Undo functionality**: Undo button removes recently added items
- [ ] **Error handling**: Not found items show create product option
- [ ] **Progress indication**: Bulk operations show progress bar

#### CORS and Cloud Function
- [ ] **Preflight request**: OPTIONS returns 204 with correct headers
- [ ] **Actual request**: POST succeeds from production origin
- [ ] **Error responses**: Errors include proper CORS headers
- [ ] **Request logging**: All requests logged with request ID
- [ ] **Origin validation**: Only whitelisted origins allowed

#### User Creation
- [ ] **Success case**: Valid data creates user successfully
- [ ] **Duplicate email**: Returns proper error code
- [ ] **Invalid email**: Returns validation error
- [ ] **Weak password**: Returns validation error
- [ ] **Retry logic**: Transient errors are retried
- [ ] **Structured errors**: Client receives proper error format

#### Monitoring and Logging
- [ ] **Request tracking**: All requests have unique IDs
- [ ] **Error logging**: Errors logged with full context
- [ ] **Performance monitoring**: Request times tracked
- [ ] **Alert setup**: Alerts for repeated failures

### 🧪 Test Scripts

```javascript
// E2E Test Suite
describe('Picker → Outbound → Create Sub Account Flow', () => {
  beforeEach(() => {
    // Setup test environment
    cy.login('admin@test.com');
    cy.visit('/outbound');
  });
  
  it('should select single item and add to outbound', () => {
    // Open picker
    cy.get('[data-testid="product-picker-button"]').click();
    
    // Search for product
    cy.get('[data-testid="product-search"]').type('SKU123');
    
    // Select first item
    cy.get('[data-testid="picker-item-0"]').click();
    cy.get('[data-testid="picker-select-button"]').click();
    
    // Verify item added to outbound
    cy.get('[data-testid="outbound-row-0"]').should('contain', 'SKU123');
    cy.get('[data-testid="outbound-row-0"]').should('contain', 'Product Name');
  });
  
  it('should handle multi-select with undo', () => {
    // Open picker and select multiple items
    cy.get('[data-testid="product-picker-button"]').click();
    cy.get('[data-testid="picker-item-0"]').click();
    cy.get('[data-testid="picker-item-1"]').click({ shiftKey: true });
    cy.get('[data-testid="picker-select-button"]').click();
    
    // Verify items added
    cy.get('[data-testid="outbound-row"]').should('have.length', 2);
    
    // Test undo
    cy.get('[data-testid="toast-undo"]').click();
    cy.get('[data-testid="outbound-row"]').should('have.length', 0);
  });
  
  it('should handle bulk paste', () => {
    // Paste SKUs
    cy.get('[data-testid="outbound-paste-area"]').paste('SKU123,SKU456,SKU789');
    
    // Verify items added
    cy.get('[data-testid="outbound-row"]').should('have.length', 3);
  });
  
  it('should create sub-account successfully', () => {
    cy.visit('/admin/sub-accounts');
    cy.get('[data-testid="create-sub-account-button"]').click();
    
    cy.get('[data-testid="email-input"]').type('newuser@test.com');
    cy.get('[data-testid="password-input"]').type('password123');
    cy.get('[data-testid="display-name-input"]').type('New User');
    cy.get('[data-testid="create-button"]').click();
    
    // Verify success
    cy.get('[data-testid="success-toast"]').should('contain', 'Sub-account created');
    cy.get('[data-testid="user-list"]').should('contain', 'newuser@test.com');
  });
  
  it('should handle duplicate email error', () => {
    cy.visit('/admin/sub-accounts');
    cy.get('[data-testid="create-sub-account-button"]').click();
    
    cy.get('[data-testid="email-input"]').type('existing@test.com');
    cy.get('[data-testid="password-input"]').type('password123');
    cy.get('[data-testid="display-name-input"]').type('Existing User');
    cy.get('[data-testid="create-button"]').click();
    
    // Verify error handling
    cy.get('[data-testid="error-toast"]').should('contain', 'Email already exists');
    cy.get('[data-testid="reset-password-option"]').should('be.visible');
  });
});
```

---

## 5. Monitoring and Alerting

### 📊 Monitoring Setup

```javascript
// Cloud Function monitoring
exports.monitorCreateSubAccount = functions.analytics.event('create_sub_account').onLog((event) => {
  const data = event.data;
  const params = data.params;
  
  // Track success rate
  const successRate = params.success === 'true' ? 1 : 0;
  
  // Send to monitoring service
  admin.analytics().logEvent('sub_account_creation', {
    success: successRate,
    error_code: params.error_code || null,
    origin: params.origin,
    response_time: params.response_time
  });
});

// Error alerting
exports.alertOnRepeatedFailures = functions.firestore
  .document('errors/{errorId}')
  .onCreate((snap, context) => {
    const error = snap.data();
    
    // Alert on repeated failures
    if (error.count >= 5) {
      admin.messaging().send({
        topic: 'admin-alerts',
        notification: {
          title: 'High Error Rate Detected',
          body: `${error.count} failures for ${error.endpoint} in last hour`
        }
      });
    }
  });
```

### 📋 Implementation Checklist

#### Immediate Actions (High Priority)
- [ ] **Implement picker event system**: Add event emission and handling
- [ ] **Fix CORS middleware**: Deploy updated Cloud Function with proper CORS
- [ ] **Add input validation**: Validate all inputs before API calls
- [ ] **Implement retry logic**: Add exponential backoff for transient errors

#### Secondary Actions (Medium Priority)
- [ ] **Add comprehensive logging**: Log all requests with unique IDs
- [ ] **Implement monitoring**: Set up alerts for repeated failures
- [ ] **Add E2E tests**: Create automated test suite
- [ ] **Update documentation**: Document new APIs and workflows

#### Long-term Actions (Low Priority)
- [ ] **Performance optimization**: Optimize batch lookup operations
- [ ] **Advanced error handling**: Add more sophisticated error recovery
- [ ] **User analytics**: Track user behavior and success rates
- [ ] **Security audit**: Review and enhance security measures

---

## 🚀 Quick Implementation Guide

### Step 1: Fix CORS (Deploy First)
```bash
# Deploy updated Cloud Function
firebase deploy --only functions

# Test CORS
curl -i -X OPTIONS 'https://asia-southeast1-your-project.cloudfunctions.net/api/createSubAccount' \
  -H 'Origin: https://wms-byivs.web.app' \
  -H 'Access-Control-Request-Method: POST'
```

### Step 2: Implement Picker Wiring
```bash
# Add event system to existing components
# Update Outbound component to listen for picker events
# Test with single and multi-select
```

### Step 3: Add Error Handling
```bash
# Update client-side error handling
# Add retry logic for transient errors
# Test with various error scenarios
```

### Step 4: Testing and Monitoring
```bash
# Run E2E tests
# Set up monitoring dashboards
# Verify all functionality works end-to-end
```

This comprehensive checklist and implementation guide should resolve all the identified issues and provide a robust foundation for the picker → outbound integration and user creation functionality.
