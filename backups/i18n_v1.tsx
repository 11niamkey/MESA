import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

export type Language = 'it' | 'en';

const STORAGE_KEY = 'mesa_lang_v1';

const detectInitialLanguage = (): Language => {
  if (typeof window === 'undefined') return 'it';
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'it') return saved;
  } catch {
    // Ignora limiti storage
  }
  try {
    const browserLang = (navigator.language || '').toLowerCase();
    if (browserLang.startsWith('en')) return 'en';
  } catch {
    // Fallback italiano
  }
  return 'it';
};

interface LanguageContextValue {
  lang: Language;
  isEn: boolean;
  setLang: (next: Language) => void;
  toggleLang: () => void;
  tr: (it: string, en: string) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'it',
  isEn: false,
  setLang: () => {},
  toggleLang: () => {},
  tr: (it) => it,
});

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Language>(detectInitialLanguage);

  const setLang = (next: Language) => {
    setLangState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignora limiti storage
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = next;
    }
  };

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      lang,
      isEn: lang === 'en',
      setLang,
      toggleLang: () => setLang(lang === 'it' ? 'en' : 'it'),
      tr: (it, en) => (lang === 'en' ? en : it),
    }),
    [lang]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export const useLanguage = (): LanguageContextValue => useContext(LanguageContext);

export const translateUnavailableLabel = (
  label: 'Cucina in pausa' | 'Esaurito oggi' | 'Disponibile a breve' | string,
  lang: Language
): string => {
  if (lang !== 'en') return label;
  if (label === 'Cucina in pausa') return 'Kitchen Paused';
  if (label === 'Esaurito oggi') return 'Sold Out Today';
  if (label === 'Disponibile a breve') return 'Coming Soon';
  return label;
};

const CONTINENT_EN: Record<string, string> = {
  'Tutto il Mondo': 'Worldwide',
  Europa: 'Europe',
  Africa: 'Africa',
  Asia: 'Asia',
  Americhe: 'Americas',
  Oceania: 'Oceania',
};

export const translateContinent = (continent: string, lang: Language): string => {
  if (lang !== 'en') return continent;
  return CONTINENT_EN[continent] || continent;
};

const ALLERGEN_EN: Record<string, string> = {
  Glutine: 'Gluten',
  Lattosio: 'Dairy',
  Latte: 'Dairy',
  Uova: 'Eggs',
  'Frutta a guscio': 'Tree Nuts',
  Arachidi: 'Peanuts',
  Crostacei: 'Crustaceans',
  Molluschi: 'Molluscs',
  Pesce: 'Fish',
  Sedano: 'Celery',
  Senape: 'Mustard',
  Sesamo: 'Sesame',
  Soia: 'Soy',
  Solfiti: 'Sulfites',
  Lupini: 'Lupin',
};

export const translateAllergen = (allergen: string, lang: Language): string => {
  if (lang !== 'en') return allergen;
  return ALLERGEN_EN[allergen] || allergen;
};

const TAG_EN: Record<string, string> = {
  Carne: 'Meat',
  Pesce: 'Fish',
  Piccante: 'Spicy',
  Veg: 'Veg',
  Vegetariano: 'Vegetarian',
  Vegano: 'Vegan',
  Tradizionale: 'Traditional',
  Pasta: 'Pasta',
  Riso: 'Rice',
  Dolci: 'Desserts',
  Antipasti: 'Starters',
  Agrumato: 'Citrus',
  Arachidi: 'Peanuts',
  'Disponibile a breve': 'Coming Soon',
};

export const translateDishTag = (tag: string, lang: Language): string => {
  if (lang !== 'en') return tag;
  return TAG_EN[tag] || tag;
};
