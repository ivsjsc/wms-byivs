/**
 * Language Loader for WMS by IVS
 * Supports data-lang-key attributes for dynamic language switching
 */

export type Lang = 'vi' | 'en';

let currentLang: Lang = 'vi';
let translations: Record<string, string> = {};

/**
 * Load language file and apply translations to elements with data-lang-key
 */
export async function setLanguage(lang: Lang): Promise<void> {
  currentLang = lang;
  
  try {
    // Load translations from JSON file
    const response = await fetch(`/lang/${lang}.json`);
    if (!response.ok) {
      throw new Error(`Failed to load language file: ${lang}`);
    }
    
    translations = await response.json();
    
    // Apply translations to DOM elements
    applyTranslations();
    
    // Store preference
    if (typeof window !== 'undefined') {
      localStorage.setItem('wms.lang', lang);
    }
  } catch (error) {
    console.error('Error loading language:', error);
    // Fallback to current language or Vietnamese
    if (lang !== 'vi') {
      await setLanguage('vi');
    }
  }
}

/**
 * Apply translations to all elements with data-lang-key attribute
 */
export function applyTranslations(): void {
  if (typeof document === 'undefined') return;
  
  const elements = document.querySelectorAll('[data-lang-key]');
  
  elements.forEach(element => {
    const key = element.getAttribute('data-lang-key');
    if (key && translations[key]) {
      // Handle different element types
      if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
        element.placeholder = translations[key];
      } else if (element instanceof HTMLButtonElement || element instanceof HTMLAnchorElement) {
        // For buttons and links, set text content
        element.textContent = translations[key];
      } else {
        // For other elements, set text content
        element.textContent = translations[key];
      }
    }
  });
}

/**
 * Get current language
 */
export function getCurrentLanguage(): Lang {
  return currentLang;
}

/**
 * Get translation for a specific key
 */
export function t(key: string, fallback?: string): string {
  return translations[key] || fallback || key;
}

/**
 * Initialize language system
 */
export async function initLanguage(): Promise<void> {
  // Get stored language or default to Vietnamese
  let storedLang: Lang = 'vi';
  
  if (typeof window !== 'undefined') {
    const stored = localStorage.getItem('wms.lang');
    if (stored === 'en' || stored === 'vi') {
      storedLang = stored;
    }
  }
  
  await setLanguage(storedLang);
}

/**
 * Add new translation key dynamically
 */
export function addTranslation(key: string, value: string): void {
  translations[key] = value;
  applyTranslations(); // Reapply to update any elements with this key
}

/**
 * Update translations for new elements (useful for dynamic content)
 */
export function updateTranslations(): void {
  applyTranslations();
}

// Auto-initialize when DOM is ready
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initLanguage);
  } else {
    initLanguage();
  }
}
