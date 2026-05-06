import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { getStoredLang, setStoredLang, t, type Lang, type TranslationKey } from '../lib/i18n';

interface LangState {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
}

const LangContext = createContext<LangState | undefined>(undefined);

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangRaw] = useState<Lang>(getStoredLang);

  const setLang = useCallback((l: Lang) => {
    setLangRaw(l);
    setStoredLang(l);
  }, []);

  const translate = useCallback((key: TranslationKey, params?: Record<string, string | number>) => {
    let text = t(key, lang);
    if (params) {
      Object.entries(params).forEach(([param, value]) => {
        // Support both %param% and {param} formats
        text = text.replace(new RegExp(`%${param}%`, 'g'), String(value));
        text = text.replace(new RegExp(`\\{${param}\\}`, 'g'), String(value));
      });
    }
    return text;
  }, [lang]);

  return (
    <LangContext.Provider value={{ lang, setLang, t: translate }}>
      {children}
    </LangContext.Provider>
  );
}

export function useLang(): LangState {
  const ctx = useContext(LangContext);
  if (!ctx) throw new Error('useLang must be used within <LangProvider>');
  return ctx;
}
