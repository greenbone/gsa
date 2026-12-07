/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// The route /about through the routes of the application (src/web/Routes.tsx),
// and not through a copy of them. The router of Routes.tsx is made when the
// module is imported, from the address of the window: the address is set first,
// and the module is imported after it. A file of its own, so no other test shares
// that router.

import {describe, expect, test} from '@gsa/testing';
import {rendererWith, screen} from 'web/testing';

describe('the route /about', () => {
  test('opens without a session, and the catch-all of the pages without login does not take it', async () => {
    window.history.replaceState({}, '', '/about');
    const {default: AppRoutes} = await import('web/Routes');
    const {render} = rendererWith({
      gmp: {settings: {vendorTitle: 'Suricatoos'}},
      router: false,
    });
    render(<AppRoutes />);
    expect(
      await screen.findByRole('heading', {name: 'About'}),
    ).toBeInTheDocument();
    expect(document.querySelector('[data-sur-about]')).not.toBeNull();
    expect(window.location.pathname).toEqual('/about');
  });
});
