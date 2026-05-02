/**
 * Seed Data — Populates Firestore with comprehensive sample data
 * for testing all WMS features: products, inventory, transactions,
 * orders, transfers, warehouses, stocktakes, audit logs, org info.
 */
import {
  addDoc,
  collection,
  doc,
  serverTimestamp,
  setDoc,
  writeBatch,
  Timestamp,
} from 'firebase/firestore';
import { db } from './firebase';

/* ---- helpers ---- */
function daysAgo(n: number): string {
  return new Date(Date.now() - n * 86400000).toISOString();
}
function randomBetween(a: number, b: number) {
  return Math.floor(Math.random() * (b - a + 1)) + a;
}
function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/* ---- Sample data constants ---- */
const categories = ['Điện tử', 'Thực phẩm', 'Gia dụng', 'Văn phòng phẩm', 'Mỹ phẩm', 'Quần áo'];
const units = ['Cái', 'Hộp', 'Kg', 'Thùng', 'Chai', 'Túi', 'Bộ', 'Cuộn'];
const suppliers = ['Công ty TNHH Phú Quý', 'NCC ABC Logistics', 'Trần Văn Minh - HCM', 'Samsung VN', 'Panasonic Việt Nam', 'Hà Nội Foods', 'NCC Hạnh Phúc'];
const customers = ['Nguyễn Văn An', 'Trần Thị Bích', 'Lê Hoàng Nam', 'Phạm Minh Tuấn', 'Shopee Official', 'Lazada VN', 'TikTok Shop', 'Công ty XYZ', 'Anh Dũng - Đà Nẵng'];
const orderSources = ['POS', 'Shopee', 'Lazada', 'TikTok', 'Website', 'Khác'];
const orderStatuses = ['NEW', 'PICKING', 'PACKING', 'SHIPPED', 'DONE', 'CANCELLED'];

const sampleProducts = [
  { sku: 'DT-001', name: 'Tai nghe Bluetooth Pro', barcode: '8901234560001', category: 'Điện tử', unit: 'Cái', cost: 350000, price: 590000 },
  { sku: 'DT-002', name: 'Sạc nhanh USB-C 65W', barcode: '8901234560002', category: 'Điện tử', unit: 'Cái', cost: 180000, price: 320000 },
  { sku: 'DT-003', name: 'Cáp Lightning 2m', barcode: '8901234560003', category: 'Điện tử', unit: 'Cái', cost: 45000, price: 89000 },
  { sku: 'DT-004', name: 'Pin sạc dự phòng 20000mAh', barcode: '8901234560004', category: 'Điện tử', unit: 'Cái', cost: 280000, price: 450000 },
  { sku: 'DT-005', name: 'Loa Bluetooth Mini', barcode: '8901234560005', category: 'Điện tử', unit: 'Cái', cost: 200000, price: 380000 },
  { sku: 'TP-001', name: 'Cà phê rang xay 500g', barcode: '8901234560101', category: 'Thực phẩm', unit: 'Túi', cost: 85000, price: 135000, lot: true },
  { sku: 'TP-002', name: 'Trà xanh Thái Nguyên 200g', barcode: '8901234560102', category: 'Thực phẩm', unit: 'Hộp', cost: 65000, price: 110000, lot: true },
  { sku: 'TP-003', name: 'Mật ong rừng 500ml', barcode: '8901234560103', category: 'Thực phẩm', unit: 'Chai', cost: 120000, price: 220000 },
  { sku: 'TP-004', name: 'Bột ngũ cốc dinh dưỡng 1kg', barcode: '8901234560104', category: 'Thực phẩm', unit: 'Túi', cost: 95000, price: 160000, lot: true },
  { sku: 'TP-005', name: 'Nước mắm truyền thống 750ml', barcode: '8901234560105', category: 'Thực phẩm', unit: 'Chai', cost: 55000, price: 89000 },
  { sku: 'GD-001', name: 'Nồi cơm điện 1.8L', barcode: '8901234560201', category: 'Gia dụng', unit: 'Cái', cost: 450000, price: 750000 },
  { sku: 'GD-002', name: 'Bình giữ nhiệt 500ml', barcode: '8901234560202', category: 'Gia dụng', unit: 'Cái', cost: 120000, price: 220000 },
  { sku: 'GD-003', name: 'Bộ dao nhà bếp 5 món', barcode: '8901234560203', category: 'Gia dụng', unit: 'Bộ', cost: 280000, price: 490000 },
  { sku: 'GD-004', name: 'Máy xay sinh tố đa năng', barcode: '8901234560204', category: 'Gia dụng', unit: 'Cái', cost: 520000, price: 890000 },
  { sku: 'VP-001', name: 'Giấy A4 Double A 500 tờ', barcode: '8901234560301', category: 'Văn phòng phẩm', unit: 'Thùng', cost: 75000, price: 95000 },
  { sku: 'VP-002', name: 'Bút bi Thiên Long TL-027', barcode: '8901234560302', category: 'Văn phòng phẩm', unit: 'Hộp', cost: 32000, price: 48000 },
  { sku: 'VP-003', name: 'Sổ tay bìa cứng A5', barcode: '8901234560303', category: 'Văn phòng phẩm', unit: 'Cuộn', cost: 28000, price: 45000 },
  { sku: 'MP-001', name: 'Kem chống nắng SPF50+ 50ml', barcode: '8901234560401', category: 'Mỹ phẩm', unit: 'Chai', cost: 150000, price: 290000, serial: true },
  { sku: 'MP-002', name: 'Serum vitamin C 30ml', barcode: '8901234560402', category: 'Mỹ phẩm', unit: 'Chai', cost: 180000, price: 350000, serial: true },
  { sku: 'QA-001', name: 'Áo thun nam cotton', barcode: '8901234560501', category: 'Quần áo', unit: 'Cái', cost: 85000, price: 180000 },
  { sku: 'QA-002', name: 'Quần kaki nam Slim Fit', barcode: '8901234560502', category: 'Quần áo', unit: 'Cái', cost: 150000, price: 320000 },
  { sku: 'QA-003', name: 'Áo khoác gió unisex', barcode: '8901234560503', category: 'Quần áo', unit: 'Cái', cost: 200000, price: 390000 },
  { sku: 'DT-006', name: 'Chuột không dây wireless', barcode: '8901234560006', category: 'Điện tử', unit: 'Cái', cost: 150000, price: 280000 },
  { sku: 'DT-007', name: 'Bàn phím cơ RGB', barcode: '8901234560007', category: 'Điện tử', unit: 'Cái', cost: 650000, price: 1100000 },
  { sku: 'TP-006', name: 'Hạt điều rang muối 500g', barcode: '8901234560106', category: 'Thực phẩm', unit: 'Túi', cost: 140000, price: 220000 },
];

const warehouseData = [
  {
    name: 'Kho Tân Bình',
    code: 'KHO-TB',
    address: '123 Trường Chinh, P.12, Q.Tân Bình, TP.HCM',
    type: 'main',
    zones: ['A1', 'A2', 'A3', 'B1', 'B2', 'C1'],
    contactPerson: 'Nguyễn Văn Hùng',
    contactPhone: '0901 234 567',
    notes: 'Kho chính, hoạt động 24/7',
    active: true,
  },
  {
    name: 'Kho Thủ Đức',
    code: 'KHO-TD',
    address: '456 Xa lộ Hà Nội, P.Hiệp Phú, TP.Thủ Đức',
    type: 'branch',
    zones: ['D1', 'D2', 'E1'],
    contactPerson: 'Trần Thị Mai',
    contactPhone: '0912 345 678',
    notes: 'Kho chi nhánh phía Đông',
    active: true,
  },
  {
    name: 'Kho Lạnh Bình Dương',
    code: 'KHO-BD',
    address: '789 DT743, TX Dĩ An, Bình Dương',
    type: 'cold',
    zones: ['COLD-1', 'COLD-2', 'FREEZE-1'],
    contactPerson: 'Lê Hoàng Phúc',
    contactPhone: '0923 456 789',
    notes: 'Chuyên hàng thực phẩm, -18°C đến 5°C',
    active: true,
  },
  {
    name: 'Kho 3PL Long An',
    code: 'KHO-LA',
    address: 'KCN Đức Hòa, Long An',
    type: '3pl',
    zones: ['3PL-A', '3PL-B'],
    contactPerson: 'Phạm Thanh Sơn',
    contactPhone: '0934 567 890',
    notes: 'Kho thuê 3PL — hợp đồng đến 12/2026',
    active: false,
  },
];

const orgInfo = {
  name: 'IVS Logistics',
  companyName: 'Công ty TNHH Thương mại IVS Việt Nam',
  taxId: '0316789012',
  representative: 'Nguyễn Bảo Anh',
  representativeTitle: 'Giám đốc',
  address: '88 Nguyễn Huệ, P.Bến Nghé, Q.1, TP.Hồ Chí Minh',
  phone: '028 3823 4567',
  email: 'info@ivs-logistics.vn',
  website: 'https://ivs-logistics.vn',
  bankName: 'Vietcombank',
  bankAccount: '0071000123456',
  bankBranch: 'Chi nhánh Hồ Chí Minh',
};

/* ---- Main seed function ---- */
export async function seedAllData(orgId: string, userId: string, onProgress?: (msg: string) => void) {
  const log = (msg: string) => {
    console.log(`[seed] ${msg}`);
    onProgress?.(msg);
  };

  // 1. Update organization info
  log('Cập nhật thông tin tổ chức...');
  await setDoc(doc(db, 'organizations', orgId), {
    ...orgInfo,
    updatedAt: serverTimestamp(),
  }, { merge: true });

  // 2. Create warehouses
  log('Tạo 4 kho mẫu...');
  for (const wh of warehouseData) {
    await addDoc(collection(db, 'organizations', orgId, 'warehouses'), {
      ...wh,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // 3. Create products
  log(`Tạo ${sampleProducts.length} sản phẩm mẫu...`);
  for (const p of sampleProducts) {
    await setDoc(doc(db, 'organizations', orgId, 'products', p.sku), {
      name: p.name,
      barcode: p.barcode,
      category: p.category,
      unit: p.unit,
      cost: p.cost,
      price: p.price,
      qty: 0,
      status: 'active',
      lot: p.lot ?? false,
      serial: p.serial ?? false,
      notes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // 4. Create inbound transactions (last 45 days)
  log('Tạo 18 phiếu nhập kho mẫu...');
  const inboundTxns: { id: string; items: any[]; warehouse: string; date: string }[] = [];
  for (let i = 0; i < 18; i++) {
    const dayOffset = randomBetween(0, 45);
    const wh = pick(['KHO-TB', 'KHO-TD', 'KHO-BD']);
    const numItems = randomBetween(2, 5);
    const items = [];
    const usedSkus = new Set<string>();
    for (let j = 0; j < numItems; j++) {
      let prod;
      do { prod = pick(sampleProducts); } while (usedSkus.has(prod.sku));
      usedSkus.add(prod.sku);
      const qty = randomBetween(10, 200);
      items.push({ sku: prod.sku, name: prod.name, qty, cost: prod.cost, lot: prod.lot ? `LOT-${dayOffset}-${j}` : undefined });
    }
    const total = items.reduce((s, it) => s + it.qty * it.cost, 0);
    const date = daysAgo(dayOffset);
    const ref = await addDoc(collection(db, 'organizations', orgId, 'transactions'), {
      orgId,
      type: 'IN',
      supplier: pick(suppliers),
      warehouse: wh,
      invoice: `HD-${String(i + 1).padStart(4, '0')}`,
      note: i % 3 === 0 ? 'Hàng nhập đợt đầu tuần' : '',
      items,
      total,
      status: i < 15 ? 'CONFIRMED' : 'PENDING',
      createdBy: userId,
      createdAt: serverTimestamp(),
      date,
    });
    inboundTxns.push({ id: ref.id, items, warehouse: wh, date });
  }

  // 5. Create outbound transactions (last 40 days)
  log('Tạo 14 phiếu xuất kho mẫu...');
  for (let i = 0; i < 14; i++) {
    const dayOffset = randomBetween(0, 40);
    const wh = pick(['KHO-TB', 'KHO-TD']);
    const numItems = randomBetween(1, 4);
    const items = [];
    const usedSkus = new Set<string>();
    for (let j = 0; j < numItems; j++) {
      let prod;
      do { prod = pick(sampleProducts); } while (usedSkus.has(prod.sku));
      usedSkus.add(prod.sku);
      const qty = randomBetween(1, 30);
      items.push({ sku: prod.sku, name: prod.name, qty, price: prod.price });
    }
    const total = items.reduce((s, it) => s + it.qty * it.price, 0);
    await addDoc(collection(db, 'organizations', orgId, 'transactions'), {
      orgId,
      type: 'OUT',
      customer: pick(customers),
      warehouse: wh,
      reason: pick(['Bán hàng', 'Bán hàng', 'Bán hàng', 'Trả NCC', 'Tiêu hao']),
      strategy: pick(['FEFO', 'FIFO']),
      note: i % 4 === 0 ? 'Xuất theo đơn hàng online' : '',
      items,
      total,
      status: i < 11 ? 'CONFIRMED' : 'PENDING',
      createdBy: userId,
      createdAt: serverTimestamp(),
      date: daysAgo(dayOffset),
    });
  }

  // 6. Create inventory records & track totals to update product qty
  log('Tạo dữ liệu tồn kho...');
  const whCodes = ['KHO-TB', 'KHO-TD', 'KHO-BD'];
  const invZones: Record<string, string[]> = {
    'KHO-TB': ['A1', 'A2', 'A3', 'B1', 'B2'],
    'KHO-TD': ['D1', 'D2', 'E1'],
    'KHO-BD': ['COLD-1', 'COLD-2'],
  };

  // Track total qty per SKU to update products
  const skuTotalQty: Record<string, number> = {};

  for (const prod of sampleProducts) {
    const wh = pick(whCodes);
    const zone = pick(invZones[wh] ?? ['A1']);
    const qty = randomBetween(5, 500);
    const reorderPoint = randomBetween(10, 50);
    const isFood = prod.category === 'Thực phẩm';
    const expiry = isFood
      ? new Date(Date.now() + randomBetween(7, 180) * 86400000).toISOString().slice(0, 10)
      : undefined;

    skuTotalQty[prod.sku] = (skuTotalQty[prod.sku] ?? 0) + qty;

    await setDoc(doc(db, 'organizations', orgId, 'inventory', `${prod.sku}-${wh}`), {
      sku: prod.sku,
      name: prod.name,
      warehouse: wh,
      zone,
      qty,
      reorderPoint,
      lot: prod.lot ? `LOT-2025-${randomBetween(1, 99).toString().padStart(2, '0')}` : undefined,
      serial: prod.serial ? `SN-${randomBetween(10000, 99999)}` : undefined,
      expiry,
      updatedAt: serverTimestamp(),
    });
  }

  // Add a few items with LOW stock for alert testing
  skuTotalQty['DT-001'] = (skuTotalQty['DT-001'] ?? 0) + 3;
  await setDoc(doc(db, 'organizations', orgId, 'inventory', 'DT-001-KHO-TB-LOW'), {
    sku: 'DT-001', name: 'Tai nghe Bluetooth Pro', warehouse: 'KHO-TB', zone: 'A1',
    qty: 3, reorderPoint: 20, updatedAt: serverTimestamp(),
  });

  skuTotalQty['TP-001'] = (skuTotalQty['TP-001'] ?? 0) + 45;
  await setDoc(doc(db, 'organizations', orgId, 'inventory', 'TP-001-KHO-BD-EXP'), {
    sku: 'TP-001', name: 'Cà phê rang xay 500g', warehouse: 'KHO-BD', zone: 'COLD-1',
    qty: 45, reorderPoint: 10, lot: 'LOT-2025-EXP',
    expiry: new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10),
    updatedAt: serverTimestamp(),
  });

  // Update product qty to match total inventory
  log('Đồng bộ tồn kho sản phẩm...');
  for (const [sku, totalQty] of Object.entries(skuTotalQty)) {
    await setDoc(doc(db, 'organizations', orgId, 'products', sku), {
      qty: totalQty,
      updatedAt: serverTimestamp(),
    }, { merge: true });
  }

  // 7. Create orders (various statuses)
  log('Tạo 12 đơn hàng mẫu...');
  for (let i = 0; i < 12; i++) {
    const numItems = randomBetween(1, 4);
    const items = [];
    const usedSkus = new Set<string>();
    for (let j = 0; j < numItems; j++) {
      let prod;
      do { prod = pick(sampleProducts); } while (usedSkus.has(prod.sku));
      usedSkus.add(prod.sku);
      const qty = randomBetween(1, 10);
      items.push({ sku: prod.sku, name: prod.name, qty, price: prod.price });
    }
    const total = items.reduce((s, it) => s + it.qty * it.price, 0);
    const status = i < 3 ? 'NEW' : i < 5 ? 'PICKING' : i < 7 ? 'PACKING' : i < 9 ? 'SHIPPED' : i < 11 ? 'DONE' : 'CANCELLED';
    await addDoc(collection(db, 'organizations', orgId, 'orders'), {
      orgId,
      customer: pick(customers),
      phone: `09${randomBetween(10, 99)} ${randomBetween(100, 999)} ${randomBetween(100, 999)}`,
      address: pick([
        '12 Nguyễn Trãi, Q.1, TP.HCM',
        '456 Lê Văn Sỹ, Q.3, TP.HCM',
        '78 Hai Bà Trưng, Q.1, TP.HCM',
        '99 Cách Mạng Tháng 8, Q.10, TP.HCM',
        '234 Điện Biên Phủ, Bình Thạnh, TP.HCM',
        '567 Nguyễn Thị Minh Khai, Q.3, TP.HCM',
      ]),
      source: pick(orderSources),
      items,
      total,
      status,
      notes: i % 3 === 0 ? 'Khách yêu cầu giao trước 17h' : '',
      createdBy: userId,
      createdAt: serverTimestamp(),
      date: daysAgo(randomBetween(0, 20)),
    });
  }

  // 8. Create transfers
  log('Tạo 5 phiếu điều chuyển...');
  const transferPairs = [
    ['KHO-TB', 'KHO-TD'],
    ['KHO-TD', 'KHO-TB'],
    ['KHO-TB', 'KHO-BD'],
    ['KHO-BD', 'KHO-TB'],
    ['KHO-TD', 'KHO-BD'],
  ];
  for (let i = 0; i < 5; i++) {
    const [from, to] = transferPairs[i];
    await addDoc(collection(db, 'organizations', orgId, 'transfers'), {
      orgId,
      fromWarehouse: from,
      toWarehouse: to,
      status: i < 2 ? 'IN_TRANSIT' : 'RECEIVED',
      note: i === 0 ? 'Chuyển hàng bổ sung tồn kho' : '',
      createdBy: userId,
      createdAt: serverTimestamp(),
      date: daysAgo(randomBetween(1, 25)),
    });
  }

  // 9. Create stocktake records
  log('Tạo 2 phiên kiểm kê mẫu...');
  const scans1 = sampleProducts.slice(0, 8).map((p) => ({
    code: p.barcode,
    ts: Date.now() - randomBetween(100, 5000) * 1000,
    ok: true,
  }));
  await addDoc(collection(db, 'organizations', orgId, 'stocktakes'), {
    orgId,
    zone: 'A1',
    target: 20,
    scans: scans1,
    createdBy: userId,
    createdAt: serverTimestamp(),
  });

  const scans2 = sampleProducts.slice(8, 14).map((p) => ({
    code: p.barcode,
    ts: Date.now() - randomBetween(100, 3000) * 1000,
    ok: Math.random() > 0.1,
  }));
  await addDoc(collection(db, 'organizations', orgId, 'stocktakes'), {
    orgId,
    zone: 'D1',
    target: 15,
    scans: scans2,
    createdBy: userId,
    createdAt: serverTimestamp(),
  });

  // 10. Create audit logs
  log('Tạo 10 nhật ký hệ thống...');
  const auditActions = [
    { action: 'CREATE_INBOUND', detail: 'Tạo phiếu nhập #HD-0001' },
    { action: 'CONFIRM_INBOUND', detail: 'Xác nhận phiếu nhập #HD-0001 — 5 dòng' },
    { action: 'CREATE_OUTBOUND', detail: 'Tạo phiếu xuất cho KH Nguyễn Văn An' },
    { action: 'CREATE_ORDER', detail: 'Tạo đơn hàng #ORD-0001 từ Shopee' },
    { action: 'UPDATE_ORDER_STATUS', detail: 'Chuyển đơn #ORD-0001 sang PICKING' },
    { action: 'CREATE_PRODUCT', detail: 'Thêm SKU DT-001: Tai nghe Bluetooth Pro' },
    { action: 'IMPORT_CSV', detail: 'Import 25 sản phẩm từ file CSV' },
    { action: 'CREATE_TRANSFER', detail: 'Tạo phiếu chuyển KHO-TB → KHO-TD' },
    { action: 'CREATE_WAREHOUSE', detail: 'Tạo kho mới: Kho Tân Bình (KHO-TB)' },
    { action: 'UPDATE_ORG_INFO', detail: 'Cập nhật thông tin công ty IVS Logistics' },
  ];
  for (const a of auditActions) {
    await addDoc(collection(db, 'organizations', orgId, 'auditLogs'), {
      ...a,
      orgId,
      userId,
      createdAt: serverTimestamp(),
    });
  }

  log(`✅ Hoàn tất! Đã tạo dữ liệu mẫu cho tổ chức ${orgId}`);
}
