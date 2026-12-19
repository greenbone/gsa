/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {useState, useEffect} from 'react';
import {notifications} from '@mantine/notifications';
import styled from 'styled-components';
import {ResponseRejection} from 'gmp/http/rejection';
import logger from 'gmp/log';
import {isDefined} from 'gmp/utils/identity';
import {isEmpty} from 'gmp/utils/string';
import Image from 'web/components/img/Image';
import Layout from 'web/components/layout/Layout';
import PageTitle from 'web/components/layout/PageTitle';
import useGmp from 'web/hooks/useGmp';
import useTranslation from 'web/hooks/useTranslation';
import LoginForm from 'web/pages/login/LoginForm';
import Theme from 'web/utils/Theme';

const log = logger.getLogger('web.login');

const StyledLayout = styled(Layout)`
  background: var(
    --sur-login-bg,
    radial-gradient(
      51.84% 102.52% at 58.54% 44.97%,
      #a1ddba 0%,
      ${Theme.green} 67.26%
    )
  );
  flex-direction: column;
  justify-content: center;
  align-items: center;
  height: 100vh;
`;

const BackgroundTopImage = styled(Image)`
  position: fixed;
  top: 0;
  right: 0;
`;

const BackgroundBottomImage = styled(Image)`
  position: fixed;
  bottom: 0;
  left: 0;
`;

const LoginPage = () => {
  const gmp = useGmp();
  const [error, setError] = useState<Error>();
  const [_] = useTranslation();

  useEffect(() => {
    notifications.clean();
  }, []);

  const login = async (username: string, password: string) => {
    // Suricatoos: the message of the last attempt leaves the page when a new one
    // starts. Wrong credentials sent again give the same message, which would
    // change nothing in the live region of the error and so would not be told.
    setError(undefined);
    try {
      await gmp.login(username, password);
    } catch (error) {
      log.error(error);
      setError(error as Error);
    }

    try {
      const {data: userSettings} = await gmp.user.currentSettings();

      localStorage.setItem(
        'userInterfaceTimeFormat',
        userSettings.userinterfacetimeformat?.value as string,
      );
      localStorage.setItem(
        'userInterfaceDateFormat',
        userSettings.userinterfacedateformat?.value as string,
      );
    } catch (error) {
      log.error(error);
    }
  };

  const handleSubmit = async (username: string, password: string) => {
    await login(username, password);
  };

  const handleGuestLogin = async () => {
    await login(
      gmp.settings.guestUsername ?? 'guest',
      gmp.settings.guestPassword ?? 'guest',
    );
  };

  let message: string | undefined;

  if (error) {
    if (error instanceof ResponseRejection && error.status === 401) {
      message = _('Login Failed. Invalid password or username.');
    } else if (isEmpty(error.message)) {
      message = _('Unknown error on login.');
    } else {
      message = error.message;
    }
  }

  const showGuestLogin =
    isDefined(gmp.settings.guestUsername) &&
    isDefined(gmp.settings.guestPassword);

  const showLogin = !gmp.settings.disableLoginForm;
  const showProtocolInsecure = globalThis.location.protocol !== 'https:';

  return (
    <StyledLayout>
      <PageTitle />
      <BackgroundTopImage src="login-top.svg" />
      <BackgroundBottomImage src="login-bottom.svg" />
      <LoginForm
        error={message}
        showGuestLogin={showGuestLogin}
        showLogin={showLogin}
        showProtocolInsecure={showProtocolInsecure}
        onGuestLoginClick={handleGuestLogin}
        onSubmit={handleSubmit}
      />
      {/* Suricatoos: no footer; the notice of the license and the source code
          are on the page About, linked from the card */}
    </StyledLayout>
  );
};

export default LoginPage;
