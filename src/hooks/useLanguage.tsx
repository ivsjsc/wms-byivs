import React, { useEffect, useState } from 'react';
import { setLanguage, getCurrentLanguage, t as translate, initLanguage, updateTranslations, type Lang } from '../lib/lang-loader';

/**
 * React hook for language management with data-lang-key support
 */
export function useLanguage() {
  const [currentLang, setCurrentLang] = useState<Lang>('vi');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Initialize language system
    initLanguage().then(() => {
      setCurrentLang(getCurrentLanguage());
      setIsLoading(false);
    });
  }, []);

  const changeLanguage = async (lang: Lang) => {
    setIsLoading(true);
    await setLanguage(lang);
    setCurrentLang(lang);
    setIsLoading(false);
  };

  const t = (key: string, fallback?: string): string => {
    return translate(key, fallback);
  };

  return {
    currentLang,
    changeLanguage,
    t,
    isLoading,
    isVietnamese: currentLang === 'vi',
    isEnglish: currentLang === 'en',
  };
}

/**
 * Higher-order component to add data-lang-key functionality
 */
export function withLangKey<P extends object>(
  Component: React.ComponentType<P>
): React.ComponentType<P> {
  return function WithLangKeyComponent(props: P) {
    const { currentLang } = useLanguage();
    
    useEffect(() => {
      // Update translations when component mounts or language changes
      updateTranslations();
    }, [currentLang]);

    return <Component {...props} />;
  };
}
