import { I18n } from 'i18n-js';
import * as Localization from 'expo-localization';
import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';

import en from '@/locales/en.json';
import zh from '@/locales/zh.json';

// Create i18n instance
export const i18n = new I18n({
  en,
  zh,
});

// Set default locale
i18n.defaultLocale = 'en';
i18n.enableFallback = true;

// Language options
export type LanguageOption = 'system' | 'en' | 'zh';

// Storage key
const LANGUAGE_STORAGE_KEY = 'languageOption';

// Get device locale
const getDeviceLocale = (): string => {
  const locale = Localization.getLocales()[0]?.languageCode ?? 'en';
  return locale.startsWith('zh') ? 'zh' : 'en';
};

// Language store interface
interface LanguageState {
  languageOption: LanguageOption;
  currentLocale: string;
  isLoaded: boolean;
  setLanguageOption: (option: LanguageOption) => void;
  loadLanguageFromStorage: () => Promise<void>;
}

// Create language store
export const useLanguageStore = create<LanguageState>((set, get) => ({
  languageOption: 'system',
  currentLocale: getDeviceLocale(),
  isLoaded: false,

  setLanguageOption: (option: LanguageOption) => {
    let locale: string;
    
    if (option === 'system') {
      locale = getDeviceLocale();
    } else {
      locale = option;
    }

    i18n.locale = locale;
    
    // Save to AsyncStorage
    AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, option).catch(console.error);
    
    set({ languageOption: option, currentLocale: locale });
  },

  loadLanguageFromStorage: async () => {
    try {
      const savedOption = await AsyncStorage.getItem(LANGUAGE_STORAGE_KEY) as LanguageOption | null;
      const option = savedOption || 'system';
      
      let locale: string;
      if (option === 'system') {
        locale = getDeviceLocale();
      } else {
        locale = option;
      }

      i18n.locale = locale;
      set({ languageOption: option, currentLocale: locale, isLoaded: true });
    } catch (e) {
      console.error('Failed to load language:', e);
      set({ isLoaded: true });
    }
  },
}));

// Translation hook
export const useTranslation = () => {
  const { currentLocale } = useLanguageStore();
  
  const t = (key: string, options?: object): string => {
    return i18n.t(key, options);
  };

  return { t, locale: currentLocale };
};

// Set initial locale based on device
i18n.locale = getDeviceLocale();
