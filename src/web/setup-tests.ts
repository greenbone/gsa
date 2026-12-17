/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// eslint-disable-next-line no-restricted-imports import/no-unassigned-import
import '../setup-tests';

if (typeof document !== 'undefined') {
  await import('./setup-dom-tests');
}
