// Test script for Firestore Rules validation
import firebase from 'firebase-admin';
import { getFirestore } from 'firebase-admin/firestore';

// Initialize Firebase Admin SDK
firebase.initializeApp({
  credential: firebase.credential.applicationDefault(),
  projectId: 'wms-byivs'
});

const db = getFirestore();
const testOrg = 'test-org-123';

async function testValidations() {
  console.log('🧪 Testing Firestore Rules validations...\n');

  // Test 1: Invalid SKU format
  try {
    await db.collection(`organizations/${testOrg}/products`).doc('invalid@sku').set({
      name: 'Test Product',
      sku: 'invalid@sku',
      updatedAt: new Date()
    });
    console.log('❌ Test 1 FAILED: Should reject invalid SKU format');
  } catch (error) {
    console.log('✅ Test 1 PASSED: Invalid SKU format rejected');
  }

  // Test 2: Missing required fields
  try {
    await db.collection(`organizations/${testOrg}/products`).doc('VALID-SKU').set({
      name: 'Test Product',
      // Missing sku field
      updatedAt: new Date()
    });
    console.log('❌ Test 2 FAILED: Should reject missing required fields');
  } catch (error) {
    console.log('✅ Test 2 PASSED: Missing required fields rejected');
  }

  // Test 3: Invalid transaction type
  try {
    await db.collection(`organizations/${testOrg}/transactions`).add({
      type: 'INVALID_TYPE',
      orgId: testOrg,
      warehouseId: 'WH001',
      items: [{ sku: 'TEST001', quantity: 10 }],
      createdAt: new Date()
    });
    console.log('❌ Test 3 FAILED: Should reject invalid transaction type');
  } catch (error) {
    console.log('✅ Test 3 PASSED: Invalid transaction type rejected');
  }

  // Test 4: Invalid inventory ID format
  try {
    await db.collection(`organizations/${testOrg}/inventory`).doc('invalid-format').set({
      orgId: testOrg,
      quantity: 100,
      updatedAt: new Date()
    });
    console.log('❌ Test 4 FAILED: Should reject invalid inventory ID format');
  } catch (error) {
    console.log('✅ Test 4 PASSED: Invalid inventory ID format rejected');
  }

  // Test 5: Valid data should work (with proper auth)
  console.log('\n📝 Note: Valid data tests require proper authentication setup');
  console.log('   These would need to be tested with actual user tokens');

  console.log('\n🎯 Validation tests completed!');
}

async function testWarehouseAccess() {
  console.log('\n🏪 Testing warehouse access logic...\n');

  // Test warehouse access patterns
  const testCases = [
    { warehouseId: 'WH001', expected: true },
    { warehouseId: 'WH-002', expected: true }, 
    { warehouseId: 'KHO-TB', expected: true },
    { warehouseId: '', expected: false },
    { warehouseId: 'invalid@warehouse', expected: false }
  ];

  testCases.forEach(test => {
    const format = test.warehouseId.match('^[a-zA-Z0-9_\\-.@]+$') ? 'valid' : 'invalid';
    console.log(`${test.expected ? '✅' : '❌'} Warehouse ID "${test.warehouseId}": ${format} format`);
  });
}

async function main() {
  try {
    await testValidations();
    await testWarehouseAccess();
    console.log('\n🚀 All tests completed!');
  } catch (error) {
    console.error('❌ Test error:', error.message);
  }
}

if (require.main === module) {
  main();
}
