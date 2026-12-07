/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {describe, test, expect, testing} from '@gsa/testing';
import {
  _,
  DEFAULT_LANGUAGE,
  setLocale,
  getLocale,
  onLanguageChange,
  _l,
} from 'gmp/locale/lang';
import {isFunction} from 'gmp/utils/identity';

describe('setLocale tests', () => {
  test('should change the i18n locale', () => {
    setLocale('en');
    expect(getLocale()).toEqual('en');

    setLocale('es');
    expect(getLocale()).toEqual('es');
  });

  test('should allow to use en-US for en', () => {
    setLocale('en');
    expect(getLocale()).toEqual('en');

    setLocale('es-MX');
    expect(getLocale()).toEqual('es');
  });

  test('should fallback to the default language for unknown locales', () => {
    setLocale('en');
    expect(getLocale()).toEqual('en');

    setLocale('foo');
    expect(getLocale()).toEqual(DEFAULT_LANGUAGE);
  });

  test('should notify language change listeners', () => {
    const callback = testing.fn();

    setLocale('en');
    expect(getLocale()).toEqual('en');

    const unsubscribe = onLanguageChange(callback);
    expect(isFunction(unsubscribe)).toEqual(true);

    setLocale('es');
    expect(getLocale()).toEqual('es');
    expect(callback).toHaveBeenCalledWith('es', false);
  });

  test('should not be notify when unsubscribed', () => {
    const callback = testing.fn();

    setLocale('en');
    expect(getLocale()).toEqual('en');

    const unsubscribe = onLanguageChange(callback);
    expect(isFunction(unsubscribe)).toEqual(true);

    setLocale('es');
    expect(getLocale()).toEqual('es');
    expect(callback).toHaveBeenCalledWith('es', false);

    callback.mockClear();

    unsubscribe();
    setLocale('en');
    expect(getLocale()).toEqual('en');
    expect(callback).not.toHaveBeenCalled();
  });

  test('should change the date locale too', () => {
    setLocale('en');
    expect(getLocale()).toEqual('en');

    setLocale('es');
    expect(getLocale()).toEqual('es');
  });
});

describe('translate tests', () => {
  test('should return english "translation"', () => {
    setLocale('en');

    expect(_('Foo')).toEqual('Foo');
  });
});

describe('translateLazy tests', () => {
  test('should lazy translate', () => {
    setLocale('en');

    expect(_l('Foo').toString).toBeDefined();
    expect(_l('Foo').toString()).toEqual('Foo');
    expect('' + _l('Foo')).toEqual('Foo');
    expect(`${_l('Foo')}`).toEqual('Foo');
    expect(String(_l('Foo'))).toEqual('Foo');
  });
});
