/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {useEffect} from 'react';
import {
  CancelledError,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import {act, render} from '@testing-library/react/pure';
import {expect, test, vi} from 'vitest';
import type Gmp from 'gmp/gmp';
import App from 'web/App';
import useGmp from 'web/hooks/useGmp';

const {onReady} = vi.hoisted(() => ({
  onReady: vi.fn<(gmp: Gmp, client: QueryClient) => void>(),
}));

vi.mock('web/Routes', () => ({
  default: function SessionProbe() {
    const gmp = useGmp();
    const client = useQueryClient();
    useEffect(() => onReady(gmp, client), [gmp, client]);
    return null;
  },
}));

test('clears cached and in-flight queries on logout before another login', async () => {
  const {unmount} = render(<App />);
  const [gmp, client] = onReady.mock.calls[0];
  const cachedKey = ['entity', 'first-token', 'shared-id'];
  const pendingKey = ['entity', 'first-token', 'pending-id'];
  const pending = Promise.withResolvers<string>();

  try {
    act(() => gmp.session.login({username: 'first', token: 'first-token'}));
    client.setQueryData(cachedKey, 'first-session data');
    const outcome = client
      .query({
        queryKey: pendingKey,
        queryFn: () => pending.promise,
      })
      .catch((failure: unknown) => failure);

    act(() => gmp.logout());
    act(() => gmp.session.login({username: 'second', token: 'second-token'}));
    pending.resolve('late first-session data');
    expect(await outcome).toBeInstanceOf(CancelledError);

    expect(gmp.session.token).toBe('second-token');
    expect(client.getQueryState(cachedKey)).toBeUndefined();
    expect(client.getQueryState(pendingKey)).toBeUndefined();
  } finally {
    act(() => gmp.logout());
    unmount();
  }
});
