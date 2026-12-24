import { vi } from './vi';
import { en } from './en';
import { publicEn } from './publicEn';
import type { LocaleType } from '@/stores/localeStore';

export const dictionaries = {
  vi,
  en,
};

export type TranslationKey = keyof typeof vi;

export const translate = (locale: LocaleType, key: TranslationKey | string, defaultText?: string): string => {
  if (locale === 'en' && publicEn[key]) return publicEn[key];
  const dict = dictionaries[locale] || dictionaries.vi;
  const val = (dict as Record<string, string>)[key];
  if (val) return val;
  return defaultText || key;
};

