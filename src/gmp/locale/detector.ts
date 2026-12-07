/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {BROWSER_LANGUAGE, getCatalogLanguage} from 'gmp/locale/languages';
import logger from 'gmp/log';
import {isArray, isDefined} from 'gmp/utils/identity';

const log = logger.getLogger('gmp.locale.detector');

const detectLanguageFromStorage = (options: {
  storage: {locale: string | undefined};
}) => options.storage.locale;

const detectLanguageFromNavigator = ({navigator = globalThis.navigator}) => {
  if (navigator) {
    if (navigator.languages) {
      return [...navigator.languages];
    }
    if (navigator.language) {
      return navigator.language;
    }
    const {userLanguage} = navigator as {userLanguage?: string};
    if (userLanguage) {
      return userLanguage;
    }
  }

  return undefined;
};

class LanguageDetector {
  static readonly type = 'languageDetector';

  private services;
  private options;

  init(services, options = {}, i18nOptions = {}) {
    this.services = services;
    this.options = {
      ...i18nOptions,
      ...options,
    };
  }

  detect() {
    const detectors = [detectLanguageFromStorage, detectLanguageFromNavigator];
    let detected: string[] = [];

    for (const detector of detectors) {
      const lookup: string | string[] | undefined = detector(this.options);
      if (isArray(lookup)) {
        detected = [...detected, ...lookup];
      } else if (isDefined(lookup)) {
        detected.push(lookup);
      }
    }

    detected = detected.filter(l => isDefined(l) && l !== BROWSER_LANGUAGE);

    let lang: string | undefined;
    for (const l of detected) {
      const cleaned = this.services.languageUtils.formatLanguageCode(l);
      if (this.services.languageUtils.isSupportedCode(cleaned)) {
        lang = cleaned;
        break;
      }
      // Suricatoos: pt-BR, pt and pt-PT are served by the pt_BR catalog, es-*
      // by es and en-* by en (i18next does not match pt-BR with pt_BR).
      const catalog = getCatalogLanguage(l);
      if (
        isDefined(catalog) &&
        this.services.languageUtils.isSupportedCode(catalog)
      ) {
        lang = catalog;
        break;
      }
    }

    if (!isDefined(lang)) {
      // Suricatoos: the default language of the UI (detection option
      // defaultLanguage) comes before the fallback language of the catalogs.
      const {defaultLanguage, fallbackLng} = this.options;
      if (isDefined(defaultLanguage)) {
        lang = defaultLanguage;
      } else {
        lang = isArray(fallbackLng) ? fallbackLng[0] : fallbackLng;
      }
    }

    log.debug('Detected language', lang);
    return lang;
  }

  cacheUserLanguage() {
    // don't cache anything
  }
}

export default LanguageDetector;
