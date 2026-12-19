/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {describe, test, expect} from '@gsa/testing';
import Languages, {
  getCatalogLanguage,
  getLanguageCodes,
} from 'gmp/locale/languages';
import {isString} from 'gmp/utils/identity';

describe('Language tests', () => {
  test('should contain list of languages', () => {
    // Upstream languages plus Spanish and Brazilian Portuguese.
    expect(Object.keys(Languages).length).toEqual(9);
    expect(Object.keys(Languages).sort()).toEqual([
      'de',
      'en',
      'es',
      'it',
      'ja',
      'pt_BR',
      'sv',
      'zh_CN',
      'zh_TW',
    ]);

    let called = false;

    for (const lang of Object.values(Languages)) {
      called = true;

      expect(isString(lang.name)).toEqual(true);
      expect(isString(lang.native_name)).toEqual(true);
    }

    expect(called).toEqual(true);
  });
});

describe('getCatalogLanguage test', () => {
  test.each([
    ['pt-BR', 'pt_BR'],
    ['pt', 'pt_BR'],
    ['pt-PT', 'pt_BR'],
    ['es-419', 'es'],
    ['de-DE', 'de'],
    ['zh-TW', 'zh_TW'],
    ['zh-CN', 'zh_CN'],
  ])('should map %s to %s', (tag, expected) => {
    expect(getCatalogLanguage(tag)).toEqual(expected);
  });

  test('should return undefined when no catalog serves the tag', () => {
    expect(getCatalogLanguage('ru')).toBeUndefined();
    expect(getCatalogLanguage('')).toBeUndefined();
  });
});

describe('getLanguageCodes test', () => {
  test('should return list of language codes', () => {
    const codes = getLanguageCodes();

    expect(codes.length).toEqual(9);
    expect([...codes].sort()).toEqual([
      'de',
      'en',
      'es',
      'it',
      'ja',
      'pt_BR',
      'sv',
      'zh_CN',
      'zh_TW',
    ]);

    let called = false;

    for (const code of codes) {
      called = true;
      expect(isString(code)).toEqual(true);
    }

    expect(called).toEqual(true);
  });
});
