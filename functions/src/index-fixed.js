const functions = require('firebase-functions');
const admin = require('firebase-admin');
const express = require('express');

admin.initializeApp();

const app = express();

// Whitelisted origins
const ALLOWED_ORIGINS = [
  'https://wms-byivs.web.app',
  'https://staging-wms-byivs.web.app',
  'http://localhost:3000',
  'http://localhost:8080',
  'http://localhost:5173' // Vite default port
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
        message: 'Missing required fields: email, password, displayName',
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
        message: 'Password must be at least 8 characters long',
        requestId
      });
    }
    
    // Validate display name
    if (displayName.length < 2 || displayName.length > 50) {
      return res.status(400).json({
        error: 'invalid_display_name',
        message: 'Display name must be between 2 and 50 characters',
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
    const userDoc = {
      uid: userRecord.uid,
      email: userRecord.email,
      displayName: userRecord.displayName,
      organizationId: organizationId || null,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      role: 'sub_account',
      isActive: true,
      lastLogin: null
    };
    
    await admin.firestore().collection('users').doc(userRecord.uid).set(userDoc);
    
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
      displayName: userRecord.displayName,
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
        message: 'Email already exists in the system',
        requestId
      });
    }
    
    if (error.code === 'auth/invalid-email') {
      return res.status(400).json({
        error: 'invalid_email',
        message: 'Invalid email address format',
        requestId
      });
    }
    
    if (error.code === 'auth/weak-password') {
      return res.status(400).json({
        error: 'weak_password',
        message: 'Password is too weak. Please use a stronger password.',
        requestId
      });
    }
    
    if (error.code === 'auth/operation-not-allowed') {
      return res.status(403).json({
        error: 'operation_not_allowed',
        message: 'Email/password accounts are not enabled',
        requestId
      });
    }
    
    // Generic error
    return res.status(500).json({
      error: 'internal_error',
      message: 'Internal server error occurred while creating sub-account',
      requestId
    });
  }
});

// Batch product lookup endpoint
app.post('/products/lookup-batch', async (req, res) => {
  const requestId = req.requestId;
  
  try {
    const { skus } = req.body;
    
    if (!Array.isArray(skus) || skus.length === 0) {
      return res.status(400).json({
        error: 'invalid_request',
        message: 'SKUs must be a non-empty array',
        requestId
      });
    }
    
    // Limit batch size to prevent abuse
    if (skus.length > 100) {
      return res.status(400).json({
        error: 'batch_too_large',
        message: 'Maximum 100 SKUs allowed per batch',
        requestId
      });
    }
    
    // Query products
    const productsRef = admin.firestore().collection('products');
    const results = [];
    
    for (const sku of skus) {
      try {
        const snapshot = await productsRef.where('sku', '==', sku.trim()).limit(1).get();
        
        if (snapshot.empty) {
          results.push({
            sku,
            found: false
          });
        } else {
          const doc = snapshot.docs[0];
          const data = doc.data();
          results.push({
            sku,
            found: true,
            id: doc.id,
            name: data.name || '',
            unit: data.unit || '',
            location: data.location || '',
            productId: doc.id
          });
        }
      } catch (error) {
        console.error(`Error looking up SKU ${sku}:`, error);
        results.push({
          sku,
          found: false,
          error: 'lookup_failed'
        });
      }
    }
    
    return res.status(200).json({
      success: true,
      results,
      requestId
    });
    
  } catch (error) {
    console.error('products/lookup-batch error', {
      requestId,
      error: error.message,
      stack: error.stack
    });
    
    return res.status(500).json({
      error: 'internal_error',
      message: 'Failed to lookup products',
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
        error: error.message,
        attempt: i + 1
      });
      
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
}

// Utility function to generate request ID
function generateRequestId() {
  return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

// Health check endpoint
app.get('/health', (req, res) => {
  return res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

// Export the function
exports.api = functions.region('asia-southeast1').https.onRequest(app);
