/**
 * React Component Language Key Updater
 * Tự động thêm data-lang-key vào các React component trong WMS
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Mapping của các text phổ biến sang lang key
const textToKeyMapping = {
  // Navigation
  "Tổng quan": "dashboard.title",
  "Hàng hóa": "products.title", 
  "Tồn kho": "inventory.title",
  "Kho": "warehouse.title",
  "Khách hàng": "customers.title",
  "Nhà cung cấp": "suppliers.title",
  "Báo cáo": "reports.title",
  "Quản trị": "nav.admin",
  "Cài đặt": "nav.settings",
  "Đăng xuất": "nav.logout",
  
  // Actions
  "Thêm": "actions.add",
  "Sửa": "actions.edit", 
  "Xóa": "actions.delete",
  "Lưu": "actions.save",
  "Huỷ": "actions.cancel",
  "Tìm kiếm": "actions.search",
  "Lọc": "actions.filter",
  "Xuất": "actions.export",
  "Nhập": "actions.import",
  "In": "actions.print",
  "Xem": "actions.view",
  "Quay lại": "actions.back",
  
  // Forms
  "Bắt buộc": "forms.required",
  "Tuỳ chọn": "forms.optional",
  "Đang tải...": "forms.loading",
  "Thành công": "forms.success",
  "Lỗi": "forms.error",
  "Cảnh báo": "forms.warning",
  
  // Status
  "Hoạt động": "status.active",
  "Tạm ngừng": "status.inactive",
  "Chờ xử lý": "status.pending",
  "Hoàn thành": "status.completed",
  "Đã hủy": "status.cancelled",
  "Đang thực hiện": "status.inProgress",
  
  // Product specific
  "Mã SKU": "products.code",
  "Tên hàng": "products.name",
  "Danh mục": "products.category",
  "Giá": "products.price",
  "Số lượng": "products.quantity",
  "Mô tả": "products.description",
  "Thêm hàng hóa mới": "products.addNew",
  "Tìm mã SKU, tên hàng...": "products.searchPlaceholder",
  
  // Supplier specific
  "Mã NCC": "suppliers.code",
  "Tên NCC": "suppliers.name",
  "Thêm nhà cung cấp mới": "suppliers.addNew",
  "Xếp hạng": "suppliers.rating",
  "Trạng thái": "suppliers.status",
  
  // Customer specific
  "Mã KH": "customers.code",
  "Tên khách hàng": "customers.name",
  "Thêm khách hàng mới": "customers.addNew",
  "Công nợ": "customers.debt",
  
  // Transaction specific
  "Mã phiếu": "transactions.code",
  "Loại": "transactions.type",
  "Ngày": "transactions.date",
  "Đối tác": "transactions.partner",
  "Tổng tiền": "transactions.total",
  "Tạo phiếu nhập": "transactions.createInbound",
  "Tạo phiếu xuất": "transactions.createOutbound",
  "Điều chuyển": "transactions.transfer",
  
  // Report specific
  "Từ ngày": "reports.fromDate",
  "Đến ngày": "reports.toDate",
  "Xuất báo cáo": "reports.export",
  "Chọn khoảng thời gian": "reports.dateRange"
};

// Hàm tìm key cho text
function findKeyForText(text) {
  return textToKeyMapping[text.trim()] || null;
}

// Hàm cập nhật file React component
function updateReactComponent(filePath) {
  try {
    let content = fs.readFileSync(filePath, 'utf8');
    let hasChanges = false;
    
    // Pattern để tìm text trong JSX
    const patterns = [
      // Button text: <button>Lưu</button>
      /<([^>]+)>([^<]+)<\/\1>/g,
      // Input placeholder: placeholder="Tìm kiếm"
      /placeholder="([^"]+)"/g,
      // Label text: <label>Tên</label>
      /<label[^>]*>([^<]+)<\/label>/g,
      // Th text: <th>Tên</th>, <td>Tên</td>
      /<(t[hd])([^>]*)>([^<]+)<\/\1>/g,
      // Div text: <div className="title">Tiêu đề</div>
      /<div[^>]*>([^<]+)<\/div>/g,
      // Span text: <span>Text</span>
      /<span[^>]*>([^<]+)<\/span>/g,
      // H1-H6 text: <h1>Tiêu đề</h1>
      /<h([1-6])([^>]*)>([^<]+)<\/h\1>/g,
      // Link text: <a>Link</a>
      /<a[^>]*>([^<]+)<\/a>/g,
      // Option text: <option>Lựa chọn</option>
      /<option[^>]*>([^<]+)<\/option>/g
    ];
    
    patterns.forEach(pattern => {
      content = content.replace(pattern, (match, ...groups) => {
        const text = groups[groups.length - 1]; // Lấy group cuối cùng (text content)
        const key = findKeyForText(text);
        
        if (key && !match.includes('data-lang-key')) {
          hasChanges = true;
          
          // Thêm data-lang-key vào tag
          if (match.includes('<button')) {
            return match.replace('<button', `<button data-lang-key="${key}"`);
          } else if (match.includes('placeholder=')) {
            return match.replace('placeholder=', `data-lang-key="${key}" placeholder=`);
          } else if (match.includes('<label')) {
            return match.replace('<label', `<label data-lang-key="${key}"`);
          } else if (match.includes('<th') || match.includes('<td')) {
            return match.replace(match.substring(0, match.indexOf('>')), 
              match.substring(0, match.indexOf('>')) + ` data-lang-key="${key}"`);
          } else if (match.includes('<div')) {
            return match.replace('<div', `<div data-lang-key="${key}"`);
          } else if (match.includes('<span')) {
            return match.replace('<span', `<span data-lang-key="${key}"`);
          } else if (match.includes('<h')) {
            return match.replace(/<h([1-6])/, `<h$1 data-lang-key="${key}"`);
          } else if (match.includes('<a')) {
            return match.replace('<a', `<a data-lang-key="${key}"`);
          } else if (match.includes('<option')) {
            return match.replace('<option', `<option data-lang-key="${key}"`);
          }
        }
        
        return match;
      });
    });
    
    if (hasChanges) {
      // Tạo backup
      const backupPath = filePath + '.backup';
      fs.writeFileSync(backupPath, fs.readFileSync(filePath, 'utf8'));
      
      // Ghi file đã cập nhật
      fs.writeFileSync(filePath, content);
      console.log(`✅ Đã cập nhật: ${filePath}`);
      console.log(`📁 Backup: ${backupPath}`);
    }
    
    return hasChanges;
  } catch (error) {
    console.error(`❌ Lỗi khi xử lý ${filePath}:`, error.message);
    return false;
  }
}

// Hàm quét và cập nhật tất cả React components
function scanAndUpdateComponents(dir) {
  const componentsDir = path.join(__dirname, '..', 'src', 'components');
  const pagesDir = path.join(__dirname, '..', 'src', 'pages');
  
  console.log('🔍 Đang quét components...');
  
  // Quét components
  if (fs.existsSync(componentsDir)) {
    const files = fs.readdirSync(componentsDir);
    files.forEach(file => {
      if (file.endsWith('.tsx') || file.endsWith('.jsx')) {
        const filePath = path.join(componentsDir, file);
        updateReactComponent(filePath);
      }
    });
  }
  
  // Quét pages
  if (fs.existsSync(pagesDir)) {
    const files = fs.readdirSync(pagesDir);
    files.forEach(file => {
      if (file.endsWith('.tsx') || file.endsWith('.jsx')) {
        const filePath = path.join(pagesDir, file);
        updateReactComponent(filePath);
      }
    });
  }
  
  console.log('🎉 Hoàn thành cập nhật components!');
}

// Tạo file hướng dẫn sử dụng
function createUsageGuide() {
  const guide = `
# Hướng dẫn sử dụng hệ thống đa ngôn ngữ WMS

## 1. Cấu trúc file ngôn ngữ

### Vietnamese (vi.json)
\`\`\`json
{
  "dashboard.title": "Tổng quan",
  "products.title": "Hàng hóa",
  "actions.save": "Lưu",
  "actions.cancel": "Huỷ"
}
\`\`\`

### English (en.json)
\`\`\`json
{
  "dashboard.title": "Dashboard", 
  "products.title": "Products",
  "actions.save": "Save",
  "actions.cancel": "Cancel"
}
\`\`\`

## 2. Sử dụng data-lang-key trong React

### Button
\`\`\`jsx
<button data-lang-key="actions.save">Lưu</button>
\`\`\`

### Input với placeholder
\`\`\`jsx
<input 
  type="text" 
  placeholder="Tìm kiếm..." 
  data-lang-key="products.searchPlaceholder"
/>
\`\`\`

### Label
\`\`\`jsx
<label data-lang-key="products.name">Tên hàng</label>
\`\`\`

### Table headers
\`\`\`jsx
<table>
  <thead>
    <tr>
      <th data-lang-key="products.code">Mã SKU</th>
      <th data-lang-key="products.name">Tên hàng</th>
    </tr>
  </thead>
</table>
\`\`\`

## 3. Khởi tạo hệ thống ngôn ngữ

### Trong component chính
\`\`\`jsx
import { useEffect } from 'react';

function App() {
  useEffect(() => {
    // Load ngôn ngữ đã lưu
    const savedLang = localStorage.getItem('wms-language') || 'vi';
    setLanguage(savedLang);
  }, []);
  
  return <YourApp />;
}
\`\`\`

### Function setLanguage
\`\`\`javascript
function setLanguage(lang) {
  fetch(\`/lang/\${lang}.json\`)
    .then(res => res.json())
    .then(data => {
      // Cập nhật tất cả elements có data-lang-key
      document.querySelectorAll("[data-lang-key]").forEach(el => {
        const key = el.getAttribute("data-lang-key");
        if (data[key]) {
          el.textContent = data[key];
        }
      });
      
      // Cập nhật placeholders
      document.querySelectorAll("[data-lang-placeholder]").forEach(el => {
        const key = el.getAttribute("data-lang-placeholder");
        if (data[key]) {
          el.placeholder = data[key];
        }
      });
      
      // Lưu preference
      localStorage.setItem('wms-language', lang);
    });
}
\`\`\`

## 4. Language Switcher Component
\`\`\`jsx
function LanguageSwitcher() {
  const changeLanguage = (lang) => {
    setLanguage(lang);
  };
  
  return (
    <select onChange={(e) => changeLanguage(e.target.value)}>
      <option value="vi">Tiếng Việt</option>
      <option value="en">English</option>
    </select>
  );
}
\`\`\`

## 5. Best Practices

1. **Naming Convention**: Dùng dot notation (category.key)
2. **Consistency**: Cùng một key cho cùng nội dung
3. **Fallback**: Luôn có text gốc trong HTML
4. **Performance**: Load language file một lần
5. **Testing**: Test cả hai ngôn ngữ

## 6. Tools đã tạo

- \`auto-lang-keys.js\`: Tự động tạo file ngôn ngữ
- \`react-lang-updater.js\`: Cập nhật React components
- \`sample-wms-with-lang-keys.html\`: HTML mẫu hoàn chỉnh

Chạy tools:
\`\`\`bash
cd scripts
node auto-lang-keys.js
node react-lang-updater.js
\`\`\`
`;
  
  fs.writeFileSync(
    path.join(__dirname, '..', 'MULTI_LANGUAGE_GUIDE.md'),
    guide,
    'utf8'
  );
  
  console.log('📖 Đã tạo hướng dẫn sử dụng: MULTI_LANGUAGE_GUIDE.md');
}

// Chạy script
console.log('🚀 Bắt đầu cập nhật React components...');
scanAndUpdateComponents();
createUsageGuide();
console.log('🎉 Hoàn thành!');
