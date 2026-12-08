/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {useCallback, useSyncExternalStore} from 'react';
import {type Date} from 'gmp/models/date';
import useGmp from 'web/hooks/useGmp';

/**
 * Custom hook to manage user session timeout.
 *
 * This hook provides the current session timeout, represented as a Date object, and a function to renew the session timeout through an API call.
 * The `renewSessionAndUpdateTimeout` function makes an API call to renew the session and updates the session timeout based on the response, also represented as a Date object.
 * This function does not require any parameters and will update the session timeout to the new value obtained from the API response.
 *
 * @returns An array containing the current `sessionTimeout` as a Date object and the `renewSessionAndUpdateTimeout` function.
 */

const useSessionTimeout = (): [
  sessionTimeout: Date | undefined,
  renewSessionAndUpdateTimeout: () => Promise<void>,
] => {
  const gmp = useGmp();
  const sessionTimeout = useSyncExternalStore(
    listener => gmp.session.subscribeToChanges(listener),
    () => gmp.session.sessionTimeout,
  );

  const renewSessionAndUpdateTimeout = useCallback(async () => {
    if (gmp.isLoggingOut() || !gmp.session.isLoggedIn()) {
      return;
    }
    if (gmp.session.jwt) {
      await gmp.refreshSession();
      return;
    }
    const response = await gmp.user.renewSession();
    gmp.session.setSessionTimeout(response.data);
  }, [gmp]);

  return [sessionTimeout, renewSessionAndUpdateTimeout];
};

export default useSessionTimeout;
