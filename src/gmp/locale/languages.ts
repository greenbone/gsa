/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

export type LanguageCode = (typeof LANGUAGE_CODES)[number];

export type Language = {
  readonly name: string;
  readonly native_name: string;
};

export type LanguagesType = Record<LanguageCode, Language>;

export const BROWSER_LANGUAGE = 'Browser Language';

export const LANGUAGE_CODES = [
  'en',
  'de',
  'it',
  'sv',
  'ja',
  'zh_CN',
  'zh_TW',
  'es',
  'pt_BR',
] as const;

export const isLanguageCode = (value: string): value is LanguageCode =>
  LANGUAGE_CODES.includes(value as LanguageCode);

const Languages = {
  de: {
    name: 'German',
    native_name: 'Deutsch',
  },
  en: {
    name: 'English',
    native_name: 'English',
  },
  ja: {
    name: 'Japanese',
    native_name: '日本語',
  },
  zh_CN: {
    name: 'Simplified Chinese',
    native_name: '简体中文',
  },
  zh_TW: {
    name: 'Traditional Chinese',
    native_name: '繁體中文',
  },
  it: {
    name: 'Italian',
    native_name: 'Italiano',
  },
  sv: {
    name: 'Swedish',
    native_name: 'Svenska',
  },
  es: {
    name: 'Spanish',
    native_name: 'Español',
  },
  pt_BR: {
    name: 'Brazilian Portuguese',
    native_name: 'Português (Brasil)',
  },
} as const satisfies LanguagesType;

export const getLanguageCodes = (): LanguageCode[] => [...LANGUAGE_CODES];

/**
 * the code of the catalog that serves a language tag of the
 * browser, or undefined when no catalog does: a code of the list wins, then
 * the code with the same base language.
 */
export const getCatalogLanguage = (tag: string): string | undefined => {
  const wanted = tag.trim().replace(/-/g, '_').toLowerCase();
  const base = wanted.split('_')[0];
  const codes: string[] = getLanguageCodes();
  return (
    codes.find(code => code.toLowerCase() === wanted) ??
    codes.find(code => code.split('_')[0].toLowerCase() === base)
  );
};

export default Languages;
