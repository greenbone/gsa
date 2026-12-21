/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {applianceTitle} from 'web/utils/appliance-data';

interface ProductSettings {
  vendorTitle?: string;
  vendorLabel?: string;
}

/**
 * The name of the product: the vendorTitle of the settings (config.js), or else
 * the title of the appliance of the vendorLabel, or else the one of the default
 * appliance. It is the chain of the title of the page (PageTitle.tsx).
 */
export const productName = (settings?: ProductSettings): string =>
  settings?.vendorTitle ??
  applianceTitle[settings?.vendorLabel ?? 'defaultVendorLabel'] ??
  applianceTitle.defaultVendorLabel;
