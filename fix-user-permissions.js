/**
 * Fix user permissions script
 * Run with: node fix-user-permissions.js
 */

const { initializeApp } = require('firebase/app');
const { getFirestore, doc, getDoc, setDoc, serverTimestamp } = require('firebase/firestore');
const { getAuth, signInWithEmailAndPassword } = require('firebase/auth');

// Firebase config
const firebaseConfig = {
  // Add your config here or use environment variables
};

async function fixUserPermissions() {
  const app = initializeApp(firebaseConfig);
  const db = getFirestore(app);
  const auth = getAuth(app);

  try {
    // Get current user info from logs
    const orgId = 'org-vLGcTxjfQ2';
    const uid = 'vLGcTxjfQ2VgYSZbzmKcXStEnJ02';
    
    console.log(`Checking user ${uid} in org ${orgId}`);
    
    // Check if user exists in users collection
    const userRef = doc(db, 'organizations', orgId, 'users', uid);
    const userSnap = await getDoc(userRef);
    
    if (!userSnap.exists()) {
      console.log('User not found in users collection - creating...');
      
      // Create user document with owner role
      await setDoc(userRef, {
        uid: uid,
        email: 'owner@example.com', // Update with actual email
        displayName: 'Owner',
        role: 'owner',
        permissions: ['*'],
        warehouseAccess: [],
        accountType: 'owner',
        orgs: [orgId],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      
      console.log('User document created successfully!');
    } else {
      console.log('User exists:', userSnap.data());
      
      // Update role to owner if not set
      const userData = userSnap.data();
      if (userData.role !== 'owner') {
        await setDoc(userRef, {
          ...userData,
          role: 'owner',
          permissions: ['*'],
          updatedAt: serverTimestamp()
        }, { merge: true });
        
        console.log('User role updated to owner!');
      }
    }
    
    // Check organization exists
    const orgRef = doc(db, 'organizations', orgId);
    const orgSnap = await getDoc(orgRef);
    
    if (!orgSnap.exists()) {
      console.log('Organization not found - creating...');
      await setDoc(orgRef, {
        orgId: orgId,
        name: 'Default Organization',
        ownerUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      
      console.log('Organization created successfully!');
    } else {
      console.log('Organization exists:', orgSnap.data());
    }
    
    console.log('✅ User permissions fixed!');
    
  } catch (error) {
    console.error('❌ Error fixing permissions:', error);
  }
}

// Run the function
fixUserPermissions();
