/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {describe, expect, test} from '@gsa/testing';
import {productName} from 'web/utils/suricatoos-product';

describe('productName', () => {
  test('is the vendorTitle of the settings when there is one', () => {
    expect(
      productName({
        vendorTitle: 'Suricatoos',
        vendorLabel: 'gsm-150_label.svg',
      }),
    ).toEqual('Suricatoos');
  });

  test('without it, is the title of the appliance of the vendorLabel', () => {
    expect(productName({vendorLabel: 'gsm-150_label.svg'})).toEqual(
      'OPENVAS SCAN - 150',
    );
  });

  test('without both, is the title of the default appliance, as the title of the page', () => {
    expect(productName({})).toEqual('OPENVAS');
    expect(productName(undefined)).toEqual('OPENVAS');
    expect(productName({vendorLabel: 'no-such-label.svg'})).toEqual('OPENVAS');
  });
});
