import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { translations, getTranslation, SUPPORTED_LANGUAGES } from '../i18n';
import { nameOf } from '../i18n/names';
import { formatQuantity } from '../utils/hijri';
import { formatNumber, formatPercent, toDigits } from '../utils/locale';
import { translateFormMessages } from '../utils/validity';
import { PREFERENCES_APPLIED, notePreference } from '../utils/preferences';

const LanguageContext = createContext(null);

export const LanguageProvider = ({ children }) => {
  const [language, setLanguageState] = useState(() => {
    try {
      const saved = localStorage.getItem('lifeos_language');
      if (saved && ['en', 'bn', 'ar'].includes(saved)) {
        return saved;
      }
      // Check browser navigator language
      const browserLang = navigator.language?.slice(0, 2);
      if (browserLang === 'bn') return 'bn';
      if (browserLang === 'ar') return 'ar';
    } catch (e) {
      console.error('Failed reading saved language', e);
    }
    return 'en';
  });

  const currentLangObj = useMemo(() => {
    return SUPPORTED_LANGUAGES.find((l) => l.code === language) || SUPPORTED_LANGUAGES[0];
  }, [language]);

  const direction = currentLangObj.dir || 'ltr';

  // Date helpers read the language from <html lang> while the pages render.
  if (document.documentElement.lang !== language) document.documentElement.lang = language;

  // Apply direction and lang attributes to documentElement
  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = direction;
    document.title = getTranslation(language, 'common.appName');
    
    // Set appropriate font class for the language
    if (language === 'bn') {
      document.body.classList.add('font-bengali');
      document.body.classList.remove('font-arabic');
    } else if (language === 'ar') {
      document.body.classList.add('font-arabic');
      document.body.classList.remove('font-bengali');
    } else {
      document.body.classList.remove('font-bengali', 'font-arabic');
    }

    try {
      localStorage.setItem('lifeos_language', language);
    } catch (e) {
      console.error('Failed saving language', e);
    }
  }, [language, direction]);

  const setLanguage = useCallback((newLang) => {
    if (['en', 'bn', 'ar'].includes(newLang)) {
      localStorage.setItem('lifeos_language', newLang);
      setLanguageState(newLang);
      notePreference('language');
    }
  }, []);

  useEffect(translateFormMessages, []);

  // Chosen on another device.
  useEffect(() => {
    const reload = () => {
      const saved = localStorage.getItem('lifeos_language');
      if (['en', 'bn', 'ar'].includes(saved)) setLanguageState(saved);
    };
    window.addEventListener(PREFERENCES_APPLIED, reload);
    return () => window.removeEventListener(PREFERENCES_APPLIED, reload);
  }, []);

  const t = useCallback(
    (key, fallback = '') => {
      return getTranslation(language, key, fallback);
    },
    [language]
  );

  // `num`, `percent` and `qty` write amounts in the reader's digits and units;
  // `digits` swaps the digits in a text; `name` translates what the app itself
  // named (foods, categories …) and leaves the user's own words alone.
  const write = useMemo(
    () => ({
      num: (n, options) => formatNumber(n, language, options),
      percent: (n) => formatPercent(n, language),
      qty: (n, unit, options) => formatQuantity(n, unit, language, options),
      digits: (text) => toDigits(text, language),
      name: (text) => nameOf(language, text),
    }),
    [language]
  );

  const value = useMemo(
    () => ({
      language,
      setLanguage,
      changeLanguage: setLanguage,
      direction,
      isRTL: direction === 'rtl',
      currentLangObj,
      supportedLanguages: SUPPORTED_LANGUAGES,
      t,
      ...write,
    }),
    [language, direction, currentLangObj, setLanguage, t, write]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};

export default LanguageContext;
