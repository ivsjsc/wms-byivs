const admin = require('firebase-admin');
const serviceAccount = require('../serviceAccountKey.json');

// Initialize Firebase Admin
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  projectId: 'wms-byivs'
});

const db = admin.firestore();

// Import data function
async function importData() {
  try {
    console.log('🚀 Bắt đầu import dữ liệu mẫu...');

    // Import warehouses
    console.log('📦 Import kho hàng...');
    const warehouses = require('./warehouses.json');
    for (const warehouse of warehouses) {
      await db.collection('organizations').doc('wms-byivs').collection('warehouses').doc(warehouse.id).set(warehouse);
    }
    console.log(`✅ Đã import ${warehouses.length} kho hàng`);

    // Import products
    console.log('📱 Import sản phẩm...');
    const products = require('./products.json');
    for (const product of products) {
      await db.collection('organizations').doc('wms-byivs').collection('products').doc(product.sku).set(product);
    }
    console.log(`✅ Đã import ${products.length} sản phẩm`);

    // Import suppliers
    console.log('🏢 Import nhà cung cấp...');
    const suppliers = require('./suppliers.json');
    for (const supplier of suppliers) {
      await db.collection('organizations').doc('wms-byivs').collection('suppliers').doc(supplier.id).set(supplier);
    }
    console.log(`✅ Đã import ${suppliers.length} nhà cung cấp`);

    // Import customers
    console.log('👥 Import khách hàng...');
    const customers = require('./customers.json');
    for (const customer of customers) {
      await db.collection('organizations').doc('wms-byivs').collection('customers').doc(customer.id).set(customer);
    }
    console.log(`✅ Đã import ${customers.length} khách hàng`);

    // Import transactions
    console.log('📋 Import giao dịch kho...');
    const transactions = require('./transactions.json');
    for (const transaction of transactions) {
      await db.collection('organizations').doc('wms-byivs').collection('transactions').doc(transaction.id).set(transaction);
    }
    console.log(`✅ Đã import ${transactions.length} giao dịch`);

    // Import orders
    console.log('🛒 Import đơn hàng...');
    const orders = require('./orders.json');
    for (const order of orders) {
      await db.collection('organizations').doc('wms-byivs').collection('orders').doc(order.id).set(order);
    }
    console.log(`✅ Đã import ${orders.length} đơn hàng`);

    // Import stocktakes
    console.log('🔍 Import kiểm kê...');
    const stocktakes = require('./stocktakes.json');
    for (const stocktake of stocktakes) {
      await db.collection('organizations').doc('wms-byivs').collection('stocktakes').doc(stocktake.id).set(stocktake);
    }
    console.log(`✅ Đã import ${stocktakes.length} phiếu kiểm kê`);

    console.log('🎉 Import dữ liệu mẫu hoàn tất!');

  } catch (error) {
    console.error('❌ Lỗi khi import dữ liệu:', error);
  } finally {
    await admin.app().delete();
  }
}

// Clear data function
async function clearData() {
  try {
    console.log('🧹 Bắt đầu xóa dữ liệu...');

    const collections = ['warehouses', 'products', 'suppliers', 'customers', 'transactions', 'orders', 'stocktakes'];
    
    for (const collectionName of collections) {
      const snapshot = await db.collection('organizations').doc('wms-byivs').collection(collectionName).get();
      
      if (!snapshot.empty) {
        const batch = db.batch();
        snapshot.docs.forEach(doc => {
          batch.delete(doc.ref);
        });
        await batch.commit();
        console.log(`🗑️ Đã xóa ${snapshot.size} tài liệu từ ${collectionName}`);
      }
    }

    console.log('✅ Xóa dữ liệu hoàn tất!');

  } catch (error) {
    console.error('❌ Lỗi khi xóa dữ liệu:', error);
  } finally {
    await admin.app().delete();
  }
}

// Command line arguments
const command = process.argv[2];

if (command === 'import') {
  importData();
} else if (command === 'clear') {
  clearData();
} else {
  console.log('Sử dụng:');
  console.log('  node import-data.js import  - Import dữ liệu mẫu');
  console.log('  node import-data.js clear   - Xóa tất cả dữ liệu');
}
