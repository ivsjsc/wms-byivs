// Debug script to check user accounts in Firestore
const { initializeApp } = require('firebase/app');
const { getFirestore, collection, getDocs, doc, getDoc } = require('firebase/firestore');
const { getAuth, signInWithEmailAndPassword } = require('firebase/auth');

// Firebase config (same as your app)
const firebaseConfig = {
  // Your config would go here - but we'll use the CLI instead
};

async function debugUsers() {
  try {
    // Use Firebase CLI to get data instead
    console.log('Checking subAccounts collection...');
    console.log('Run: firebase firestore:get organizations/{orgId}/subAccounts/{username}');
    console.log('Replace {orgId} with your actual org ID');
    console.log('Replace {username} with the username you created');
    
    console.log('\nTo get org ID, check the URL or run:');
    console.log('firebase firestore:get organizations --limit 10');
    
  } catch (error) {
    console.error('Debug error:', error);
  }
}

debugUsers();
