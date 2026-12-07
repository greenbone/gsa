/* SPDX-FileCopyrightText: 2025 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import i18next, {type InitOptions, type TFunction} from 'i18next';
import HttpBackend from 'i18next-http-backend';
import {initReactI18next} from 'react-i18next';
import {setDateLocale} from 'gmp/locale/date';
import Detector from 'gmp/locale/detector';
import {
  BROWSER_LANGUAGE,
  getLanguageCodes,
  isLanguageCode,
} from 'gmp/locale/languages';
import logger from 'gmp/log';
import {isDefined} from 'gmp/utils/identity';
import {split} from 'gmp/utils/string';

export interface TranslateOptions {
  [key: string]: string | number;
}

export interface LazyTranslate {
  toString(): string;
}

interface InitLocaleOptions {
  backend?: typeof HttpBackend;
  detector?: unknown;
  options?: InitOptions;
}

export type TranslateFunc = (key: string, options?: TranslateOptions) => string;

const log = logger.getLogger('gmp.locale.lang');

declare module 'i18next' {
  interface InitOptions {
    storage?: unknown;
    showSupportNotice?: boolean;
  }
}

let languageChangeListeners: Array<(lang: string, initial?: boolean) => void> =
  [];
let currentLocale: string;

const notifyLanguageChangeListeners = (lang: string, initial = false): void => {
  for (const listener of languageChangeListeners) {
    listener(lang, initial);
  }
};

// Suricatoos: pt-BR is the language of the UI when the user has not chosen one
// and no language of the browser has a catalog. The keys of the catalogs are
// the English texts, so a key without translation falls back to English
// (FALLBACK_LANGUAGE), never to the default language.
export const DEFAULT_LANGUAGE = 'pt_BR';
export const FALLBACK_LANGUAGE = 'en';
const whitelist = getLanguageCodes();

// We need to use unknown type for the localStorage access since it's not properly typed in Node environment
const I18N_OPTIONS: InitOptions = {
  // @ts-ignore: using localStorage in Node environment
  storage: typeof window !== 'undefined' ? window.localStorage : undefined,
  nsSeparator: false, // don't use a namespace separator in keys
  keySeparator: false as const, // don't use a key separator in keys
  fallbackLng: FALLBACK_LANGUAGE,
  // read by the language detector (gmp/locale/detector)
  detection: {defaultLanguage: DEFAULT_LANGUAGE},
  ns: ['gsa'], // use gsa as namespace
  defaultNS: 'gsa',
  fallbackNS: 'gsa',
  backend: {
    loadPath: '/locales/{{ns}}-{{lng}}.json', // e.g. /locales/gsa-en.json
  },
  supportedLngs: whitelist,
  nonExplicitSupportedLngs: false,
  returnEmptyString: false,
  interpolation: {
    skipOnVariables: false,
  },
  showSupportNotice: false,
};

i18next.on('languageChanged', (lang: string) => {
  if (currentLocale !== lang) {
    log.debug('Language changed to', lang);

    // Suricatoos: the first language is the detected one (the browser's or
    // the default), not a choice of the user: listeners get initial = true.
    const initial = !isDefined(currentLocale);

    currentLocale = lang;

    // Suricatoos: the dates follow the language from the first detection on
    // (the LanguageProvider sets them only on a later change).
    setDateLocale(lang);

    // Suricatoos: so does the language of the page (index.html says "en"),
    // which screen readers and the translate offer of the browser read.
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang.replace('_', '-');
    }

    notifyLanguageChangeListeners(lang, initial);
  }
});

export const initLocale = ({
  backend = HttpBackend,
  detector = Detector,
  options = I18N_OPTIONS,
}: InitLocaleOptions = {}): Promise<TFunction> => {
  // @ts-ignore: detector typing issue
  return i18next.use(backend).use(detector).use(initReactI18next).init(options);
};

/**
 * Suricatoos: calls `ready` once, when i18next has initialized (the catalog of
 * the detected language loaded, or its load failed) or after `timeout` ms,
 * whichever comes first. The first paint then comes in the language of the
 * UI, and a slow catalog never leaves the page blank.
 */
export const onLocaleReady = (ready: () => void, timeout = 2000): void => {
  if (i18next.isInitialized && !i18next.isInitializing) {
    ready();
    return;
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  const once = () => {
    if (timer === undefined) {
      return;
    }
    clearTimeout(timer);
    timer = undefined;
    i18next.off('initialized', once);
    ready();
  };
  timer = setTimeout(once, timeout);
  i18next.on('initialized', once);
};

/**
 * Subscribe to get notified about locale changes
 *
 * @param listener - Function to get called when language changes
 * @returns Unsubscribe function
 */

export const onLanguageChange = (
  listener: (lang: string, initial?: boolean) => void,
): (() => void) => {
  languageChangeListeners.push(listener);

  return () =>
    (languageChangeListeners = languageChangeListeners.filter(
      l => l !== listener,
    ));
};

/**
 * Get the current used locale
 *
 * @returns Language code of the current used language
 */

export const getLocale = (): string => currentLocale;

/**
 * Change the current used locale
 *
 * @param lang - Language (code) to be set. Pass undefined or BROWSER_LANGUAGE
 * to use the browser language. Pass an unsupported language code to fall back
 * to the default language.
 */

export const setLocale = (lang?: string): void => {
  if (lang === BROWSER_LANGUAGE) {
    lang = undefined;
  } else if (isDefined(lang)) {
    const code = lang.includes('-') ? split(lang, '-', 1)[0] : lang;

    if (!isLanguageCode(lang) && !isLanguageCode(code)) {
      log.warn(`Unknown locale ${lang}. Possible locales are ${whitelist}
        Falling back to ${DEFAULT_LANGUAGE}.`);
      lang = DEFAULT_LANGUAGE;
    }
  }

  void i18next.changeLanguage(lang, err => {
    if (isDefined(err)) {
      log.warn('Error while setting language to', lang, err);
    }
  });
};

class LazyTranslateImpl implements LazyTranslate {
  private readonly key: string;
  private readonly options?: TranslateOptions;

  constructor(key: string, options?: TranslateOptions) {
    this.key = key;
    this.options = options;
  }

  toString(): string {
    return this.options === undefined
      ? i18next.t(this.key)
      : i18next.t(this.key, this.options);
  }
}

/**
 * Localizes a given string key.
 * @param key - The key to be localized.
 * @param options - Optional parameters for the translation.
 * @returns The localized string.
 */

export const _ = (key: string, options?: TranslateOptions): string =>
  options === undefined ? i18next.t(key) : i18next.t(key, options);

/**
 * Localizes a given string lazily.
 *
 * When using this function, the key will be localized when the string is actually used.
 * That means it will be localized when the returned object is used in a string context.
 * For example when it is concatenated with another string or when used inside a template string.
 *
 * @param key - The key to be localized.
 * @param options - Optional parameters for the translation.
 * @returns The localized string.
 */

export const _l = (key: string, options?: TranslateOptions): LazyTranslate =>
  new LazyTranslateImpl(key, options);
