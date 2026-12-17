/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {describe, test, expect} from '@gsa/testing';
import {screen} from 'web/testing';

describe('screen', () => {
  test('should export screen', () => {
    expect(screen).toBeDefined();
    expect(typeof screen.getByRole).toBe('function');
    expect(typeof screen.getByTestId).toBe('function');
  });

  test('should have custom queries', () => {
    expect(screen.getRadioInputs).toBeDefined();
    expect(typeof screen.getRadioInputs).toBe('function');
    expect(screen.getSelectItemElements).toBeDefined();
    expect(typeof screen.getSelectItemElements).toBe('function');
    expect(screen.getSelectElement).toBeDefined();
    expect(typeof screen.getSelectElement).toBe('function');
    expect(screen.getSelectElementByLabel).toBeDefined();
    expect(typeof screen.getSelectElementByLabel).toBe('function');
    expect(screen.querySelectElementByLabel).toBeDefined();
    expect(typeof screen.querySelectElementByLabel).toBe('function');
    expect(screen.findTab).toBeDefined();
    expect(typeof screen.findTab).toBe('function');
    expect(screen.getTab).toBeDefined();
    expect(typeof screen.getTab).toBe('function');
  });

  test('should have debug function', () => {
    expect(screen.debug).toBeDefined();
    expect(typeof screen.debug).toBe('function');
  });
});
