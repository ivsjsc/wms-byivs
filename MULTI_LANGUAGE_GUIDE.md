
# Hướng dẫn sử dụng hệ thống đa ngôn ngữ WMS

## 1. Cấu trúc file ngôn ngữ

### Vietnamese (vi.json)
```json
{
  "dashboard.title": "Tổng quan",
  "products.title": "Hàng hóa",
  "actions.save": "Lưu",
  "actions.cancel": "Huỷ"
}
```

### English (en.json)
```json
{
  "dashboard.title": "Dashboard", 
  "products.title": "Products",
  "actions.save": "Save",
  "actions.cancel": "Cancel"
}
```

## 2. Sử dụng data-lang-key trong React

### Button
```jsx
<button data-lang-key="actions.save">Lưu</button>
```

### Input với placeholder
```jsx
<input 
  type="text" 
  placeholder="Tìm kiếm..." 
  data-lang-key="products.searchPlaceholder"
/>
```

### Label
```jsx
<label data-lang-key="products.name">Tên hàng</label>
```

### Table headers
```jsx
<table>
  <thead>
    <tr>
      <th data-lang-key="products.code">Mã SKU</th>
      <th data-lang-key="products.name">Tên hàng</th>
    </tr>
  </thead>
</table>
```

## 3. Khởi tạo hệ thống ngôn ngữ

### Trong component chính
```jsx
import { useEffect } from 'react';

function App() {
  useEffect(() => {
    // Load ngôn ngữ đã lưu
    const savedLang = localStorage.getItem('wms-language') || 'vi';
    setLanguage(savedLang);
  }, []);
  
  return <YourApp />;
}
```

### Function setLanguage
```javascript
function setLanguage(lang) {
  fetch(`/lang/${lang}.json`)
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
```

## 4. Language Switcher Component
```jsx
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
```

## 5. Best Practices

1. **Naming Convention**: Dùng dot notation (category.key)
2. **Consistency**: Cùng một key cho cùng nội dung
3. **Fallback**: Luôn có text gốc trong HTML
4. **Performance**: Load language file một lần
5. **Testing**: Test cả hai ngôn ngữ

## 6. Tools đã tạo

- `auto-lang-keys.js`: Tự động tạo file ngôn ngữ
- `react-lang-updater.js`: Cập nhật React components
- `sample-wms-with-lang-keys.html`: HTML mẫu hoàn chỉnh

Chạy tools:
```bash
cd scripts
node auto-lang-keys.js
node react-lang-updater.js
```
