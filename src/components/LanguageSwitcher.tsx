import React from 'react';
import { useLanguage } from '../hooks/useLanguage';

interface LanguageSwitcherProps {
  className?: string;
  showFlag?: boolean;
}

/**
 * Language switcher component with data-lang-key support
 */
export function LanguageSwitcher({ className = '', showFlag = true }: LanguageSwitcherProps) {
  const { currentLang, changeLanguage, isLoading } = useLanguage();

  const handleLanguageChange = (lang: 'vi' | 'en') => {
    changeLanguage(lang);
  };

  return (
    <div className={`flex items-center space-x-2 ${className}`}>
      {showFlag && (
        <span className="text-lg">
          {currentLang === 'vi' ? '🇻🇳' : '🇺🇸'}
        </span>
      )}
      
      <select
        value={currentLang}
        onChange={(e) => handleLanguageChange(e.target.value as 'vi' | 'en')}
        disabled={isLoading}
        className="px-3 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
        data-lang-key="common.language"
      >
        <option value="vi">Tiếng Việt</option>
        <option value="en">English</option>
      </select>
      
      {isLoading && (
        <span className="text-xs text-gray-500" data-lang-key="common.loading">
          Loading...
        </span>
      )}
    </div>
  );
}

/**
 * Simple button-based language switcher
 */
export function LanguageButtons({ className = '' }: { className?: string }) {
  const { currentLang, changeLanguage, isLoading } = useLanguage();

  return (
    <div className={`flex space-x-2 ${className}`}>
      <button
        onClick={() => changeLanguage('vi')}
        disabled={isLoading}
        className={`px-3 py-1 rounded-md transition-colors ${
          currentLang === 'vi'
            ? 'bg-blue-600 text-white'
            : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
        } disabled:opacity-50`}
        data-lang-key="common.vietnamese"
      >
        🇻🇳 VI
      </button>
      
      <button
        onClick={() => changeLanguage('en')}
        disabled={isLoading}
        className={`px-3 py-1 rounded-md transition-colors ${
          currentLang === 'en'
            ? 'bg-blue-600 text-white'
            : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
        } disabled:opacity-50`}
        data-lang-key="common.english"
      >
        🇺🇸 EN
      </button>
    </div>
  );
}
