import React, { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

// Language types
export type Language = 'vi' | 'en';

// Language context interface
interface LanguageContextType {
  currentLanguage: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string, fallback?: string) => string;
  isLoading: boolean;
}

// Create context
const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

// Language storage key
const STORAGE_KEY = 'wms-language';

/**
 * WMS Language Provider - Tích hợp hoàn chỉnh hệ thống đa ngôn ngữ
 */
export function WMSLanguageProvider({ children }: { children: ReactNode }) {
  const [currentLanguage, setCurrentLanguage] = useState<Language>('vi');
  const [translations, setTranslations] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(false);

  // Load language file
  const loadLanguage = async (lang: Language) => {
    setIsLoading(true);
    try {
      const response = await fetch(`/lang/${lang}.json`);
      if (!response.ok) {
        throw new Error(`Failed to load language: ${lang}`);
      }
      
      const data = await response.json();
      setTranslations(data);
      setCurrentLanguage(lang);
      
      // Save to localStorage
      localStorage.setItem(STORAGE_KEY, lang);
      
      // Update DOM elements with data-lang-key
      updateDOMElements(data);
      
    } catch (error) {
      console.error('Error loading language:', error);
      // Fallback to Vietnamese
      if (lang !== 'vi') {
        await loadLanguage('vi');
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Update DOM elements with data-lang-key
  const updateDOMElements = (data: Record<string, string>) => {
    if (typeof document === 'undefined') return;
    
    // Update text content
    document.querySelectorAll('[data-lang-key]').forEach((el) => {
      const key = el.getAttribute('data-lang-key');
      if (key && data[key]) {
        // Handle different element types
        if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
          // For input elements, update placeholder if available
          if (el.placeholder) {
            el.placeholder = data[key];
          } else {
            el.value = data[key];
          }
        } else {
          // For other elements, update text content
          el.textContent = data[key];
        }
      }
    });
    
    // Update placeholders with data-lang-placeholder
    document.querySelectorAll('[data-lang-placeholder]').forEach((el) => {
      const key = el.getAttribute('data-lang-placeholder');
      if (key && data[key]) {
        (el as HTMLInputElement).placeholder = data[key];
      }
    });
  };

  // Translation function
  const t = (key: string, fallback?: string): string => {
    return translations[key] || fallback || key;
  };

  // Change language function
  const changeLanguage = (lang: Language) => {
    loadLanguage(lang);
  };

  // Initialize on mount
  useEffect(() => {
    const savedLanguage = (localStorage.getItem(STORAGE_KEY) as Language) || 'vi';
    loadLanguage(savedLanguage);
  }, []);

  // Listen for language changes from other components
  useEffect(() => {
    const handleLanguageChange = (event: CustomEvent) => {
      if (event.detail && event.detail.language) {
        loadLanguage(event.detail.language);
      }
    };

    window.addEventListener('language-change', handleLanguageChange as EventListener);
    
    return () => {
      window.removeEventListener('language-change', handleLanguageChange as EventListener);
    };
  }, []);

  const contextValue: LanguageContextType = {
    currentLanguage,
    setLanguage: changeLanguage,
    t,
    isLoading,
  };

  return (
    <LanguageContext.Provider value={contextValue}>
      {children}
    </LanguageContext.Provider>
  );
}

/**
 * Hook to use language context
 */
export function useWMSLanguage() {
  const context = useContext(LanguageContext);
  if (context === undefined) {
    throw new Error('useWMSLanguage must be used within a WMSLanguageProvider');
  }
  return context;
}

/**
 * Language Switcher Component
 */
export function WMSLanguageSwitcher({ className = '' }: { className?: string }) {
  const { currentLanguage, setLanguage, isLoading } = useWMSLanguage();

  const languages = [
    { code: 'vi' as Language, name: 'Tiếng Việt', flag: '🇻🇳' },
    { code: 'en' as Language, name: 'English', flag: '🇺🇸' },
  ];

  return (
    <div className={`flex items-center space-x-2 ${className}`}>
      <span className="text-lg">{languages.find(l => l.code === currentLanguage)?.flag}</span>
      
      <select
        value={currentLanguage}
        onChange={(e) => setLanguage(e.target.value as Language)}
        disabled={isLoading}
        className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
        data-lang-key="common.language"
      >
        {languages.map((lang) => (
          <option key={lang.code} value={lang.code}>
            {lang.name}
          </option>
        ))}
      </select>
      
      {isLoading && (
        <span className="text-sm text-gray-500" data-lang-key="forms.loading">
          Loading...
        </span>
      )}
    </div>
  );
}

/**
 * Higher-order component to add language support
 */
export function withWMSLanguage<P extends object>(
  Component: React.ComponentType<P>
) {
  return function WithWMSLanguageComponent(props: P) {
    const { updateDOMElements } = useWMSLanguage();
    
    useEffect(() => {
      // Force update of DOM elements when component mounts
      setTimeout(() => {
        const event = new CustomEvent('language-update');
        window.dispatchEvent(event);
      }, 100);
    }, []);

    return <Component {...props} />;
  };
}

/**
 * Utility function to trigger language update manually
 */
export function triggerLanguageUpdate() {
  const event = new CustomEvent('language-update');
  window.dispatchEvent(event);
}

/**
 * Utility function to change language from anywhere
 */
export function changeWMSLanguage(lang: Language) {
  const event = new CustomEvent('language-change', { detail: { language: lang } });
  window.dispatchEvent(event);
}
