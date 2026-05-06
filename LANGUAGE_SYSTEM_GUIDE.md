# WMS Multi-Language System Guide

## Overview

This guide explains how to use the comprehensive multi-language system for WMS by IVS, which supports both Vietnamese (vi) and English (en) languages with dynamic switching capabilities using `data-lang-key` attributes.

## 📁 File Structure

```
public/lang/
├── vi.json          # Vietnamese translations
└── en.json          # English translations

src/
├── lib/
│   ├── i18n.ts          # Original i18n system (TypeScript)
│   └── lang-loader.ts   # New data-lang-key system
├── hooks/
│   └── useLanguage.ts   # React hook for language management
├── components/
│   ├── LanguageSwitcher.tsx  # Language switcher components
│   └── LanguageDemo.tsx      # Demonstration component
```

## 🚀 Quick Start

### 1. Basic Usage with data-lang-key

```html
<!-- Simple button -->
<button data-lang-key="common.save">Lưu</button>

<!-- Input with placeholder -->
<input 
  type="text" 
  placeholder="Tìm kiếm..." 
  data-lang-key="common.searchPlaceholder"
/>

<!-- Form label -->
<label data-lang-key="inbound.supplier">Nhà cung cấp</label>
```

### 2. Using the React Hook

```tsx
import { useLanguage } from '../hooks/useLanguage';

function MyComponent() {
  const { currentLang, changeLanguage, t } = useLanguage();

  return (
    <div>
      <p>Current language: {currentLang}</p>
      <button onClick={() => changeLanguage('en')}>Switch to English</button>
      <p>{t('common.save')}</p>
    </div>
  );
}
```

### 3. Language Switcher Components

```tsx
import { LanguageSwitcher, LanguageButtons } from '../components/LanguageSwitcher';

// Dropdown style
<LanguageSwitcher showFlag={true} />

// Button style
<LanguageButtons />
```

## 📝 Language Files

### Vietnamese (vi.json)
```json
{
  "common.save": "Lưu",
  "common.cancel": "Huỷ",
  "nav.dashboard": "Tổng quan",
  "inbound.title": "Tạo phiếu nhập"
}
```

### English (en.json)
```json
{
  "common.save": "Save",
  "common.cancel": "Cancel",
  "nav.dashboard": "Dashboard",
  "inbound.title": "Create Inbound Receipt"
}
```

## 🎯 Implementation Steps

### Step 1: Add data-lang-key Attributes

Go through your components and add `data-lang-key` attributes to all translatable elements:

```tsx
// Before
<button>Save</button>
<input placeholder="Search..." />

// After
<button data-lang-key="common.save">Save</button>
<input placeholder="Search..." data-lang-key="common.searchPlaceholder" />
```

### Step 2: Initialize the Language System

In your main App component:

```tsx
import { initLanguage } from '../lib/lang-loader';

function App() {
  React.useEffect(() => {
    initLanguage();
  }, []);

  return <YourApp />;
}
```

### Step 3: Add Language Switcher

Add a language switcher to your layout:

```tsx
import { LanguageSwitcher } from '../components/LanguageSwitcher';

function Header() {
  return (
    <header>
      <div className="logo">WMS</div>
      <LanguageSwitcher />
    </header>
  );
}
```

## 🔧 Advanced Usage

### Dynamic Content Translation

For dynamically added content:

```tsx
import { updateTranslations } from '../lib/lang-loader';

function addDynamicContent() {
  const newElement = document.createElement('button');
  newElement.setAttribute('data-lang-key', 'common.save');
  newElement.textContent = 'Save';
  document.body.appendChild(newElement);
  
  // Update translations for new elements
  updateTranslations();
}
```

### Custom Translation Keys

Add custom translations dynamically:

```tsx
import { addTranslation } from '../lib/lang-loader';

// Add a new translation key
addTranslation('custom.welcome', 'Welcome to WMS!');

// Use it in HTML
<button data-lang-key="custom.welcome">Welcome to WMS!</button>
```

### Integration with Existing i18n System

The new system works alongside the existing TypeScript i18n system:

```tsx
import { useLang } from '../contexts/LangContext';
import { useLanguage } from '../hooks/useLanguage';

function MyComponent() {
  // Original system (TypeScript)
  const { t: oldT } = useLang();
  
  // New system (data-lang-key)
  const { t: newT } = useLanguage();
  
  return (
    <div>
      <p>{oldT('common.save')}</p>
      <button data-lang-key="common.save">Save</button>
    </div>
  );
}
```

## 📋 Best Practices

### 1. Naming Convention

Use dot notation for organization:
- `common.save` - Common actions
- `nav.dashboard` - Navigation items
- `inbound.title` - Feature-specific titles
- `error.required` - Error messages

### 2. Consistent Keys

Ensure the same key is used in both language files:
```json
// vi.json
"common.save": "Lưu"

// en.json  
"common.save": "Save"
```

### 3. Fallback Values

Always provide fallback text in your components:
```tsx
<button data-lang-key="common.save">Save</button>
```

### 4. Performance Considerations

- The language system loads translations once and caches them
- DOM updates are batched for better performance
- Use the hook for programmatic access to translations

## 🎨 Component Examples

### Form Component

```tsx
function ProductForm() {
  return (
    <form>
      <div>
        <label data-lang-key="product.name">Product Name</label>
        <input 
          placeholder="Enter product name" 
          data-lang-key="product.namePlaceholder"
        />
      </div>
      
      <div>
        <label data-lang-key="product.category">Category</label>
        <select data-lang-key="product.selectCategory">
          <option>Select category</option>
        </select>
      </div>
      
      <div className="actions">
        <button type="button" data-lang-key="common.cancel">Cancel</button>
        <button type="submit" data-lang-key="common.save">Save</button>
      </div>
    </form>
  );
}
```

### Table Component

```tsx
function ProductTable() {
  return (
    <table>
      <thead>
        <tr>
          <th data-lang-key="product.sku">SKU</th>
          <th data-lang-key="product.name">Name</th>
          <th data-lang-key="product.price">Price</th>
          <th data-lang-key="common.actions">Actions</th>
        </tr>
      </thead>
      <tbody>
        {/* Table rows */}
      </tbody>
    </table>
  );
}
```

## 🔄 Migration Guide

### From Static Text to data-lang-key

1. **Identify translatable text** in your components
2. **Add appropriate keys** following the naming convention
3. **Update both language files** with translations
4. **Test language switching** functionality

### Example Migration

```tsx
// Before
function Header() {
  return (
    <header>
      <h1>Warehouse Management</h1>
      <button>Logout</button>
    </header>
  );
}

// After
function Header() {
  return (
    <header>
      <h1 data-lang-key="app.title">Warehouse Management</h1>
      <button data-lang-key="common.logout">Logout</button>
    </header>
  );
}
```

## 🐛 Troubleshooting

### Common Issues

1. **Translations not loading**
   - Check that language files are in `/public/lang/`
   - Verify JSON syntax is valid
   - Check browser console for errors

2. **Some elements not translating**
   - Ensure `data-lang-key` attribute is correctly set
   - Call `updateTranslations()` for dynamic content
   - Check if the key exists in language files

3. **Performance issues**
   - Language files are loaded asynchronously
   - Use the React hook for better performance
   - Minimize DOM queries by batching updates

### Debug Mode

Enable debug logging:

```tsx
import { setLanguage } from '../lib/lang-loader';

// Enable debug mode
window.WMS_DEBUG = true;

// Load language with debug info
setLanguage('en');
```

## 📚 API Reference

### Functions

- `setLanguage(lang: Lang): Promise<void>` - Switch language
- `getCurrentLanguage(): Lang` - Get current language
- `t(key: string, fallback?: string): string` - Get translation
- `initLanguage(): Promise<void>` - Initialize system
- `addTranslation(key: string, value: string): void` - Add custom translation
- `updateTranslations(): void` - Update DOM elements

### React Hook

```tsx
const {
  currentLang,      // Current language ('vi' | 'en')
  changeLanguage,    // Function to change language
  t,                // Translation function
  isLoading,        // Loading state
  isVietnamese,     // Boolean: is Vietnamese?
  isEnglish         // Boolean: is English?
} = useLanguage();
```

### Components

- `<LanguageSwitcher />` - Dropdown language selector
- `<LanguageButtons />` - Button-based language selector

## 🎉 Conclusion

The WMS multi-language system provides a robust and flexible way to implement internationalization with minimal code changes. The `data-lang-key` approach makes it easy to add translations to existing components while maintaining clean and maintainable code.

For questions or support, refer to the source code or contact the development team.
