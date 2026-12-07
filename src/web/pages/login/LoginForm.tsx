/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {Anchor} from '@mantine/core';
import styled from 'styled-components';
import {KeyCode} from 'gmp/utils/event';
import {isDefined} from 'gmp/utils/identity';
import ErrorContainer from 'web/components/error/ErrorContainer';
import Button from 'web/components/form/Button';
import FormGroup from 'web/components/form/FormGroup';
import PasswordField from 'web/components/form/PasswordField';
import TextField from 'web/components/form/TextField';
import useFormValues from 'web/components/form/useFormValues';
import LoginLogo from 'web/components/img/LoginLogo';
import ProductImage from 'web/components/img/ProductImage';
import Divider from 'web/components/layout/Divider';
import Layout from 'web/components/layout/Layout';
import useTranslation from 'web/hooks/useTranslation';
import {SurColors} from 'web/utils/suricatoosColors';
import LiveRegion from 'web/utils/suricatoosLive';
import Theme from 'web/utils/theme';

interface LoginFormProps {
  error?: string;
  showGuestLogin?: boolean;
  showLogin?: boolean;
  showProtocolInsecure?: boolean;
  onGuestLoginClick: () => void;
  onSubmit: (username: string, password: string) => void;
}

const Paper = styled(Layout)`
  background: var(--sur-surface, ${Theme.white});
  box-shadow:
    0 1px 2px rgba(15, 28, 50, 0.06),
    0 14px 38px rgba(15, 28, 50, 0.16),
    0 34px 64px rgba(15, 28, 50, 0.10);
  border: 1px solid var(--sur-border, #e6eaf2);
  border-radius: 18px;
  padding: 4rem;
  width: min(30rem, calc(100vw - 2rem));
  z-index: ${Theme.Layers.higher};
`;

const Panel = styled.div`
  margin: 5px auto;
  padding-bottom: 10px;
  font-size: 9pt;
  padding: 10px;
  margin-bottom: 10px;
`;

const StyledWarningError = styled.p`
  color: ${SurColors.dangerText};
  font-weight: bold;
  text-align: center;
  margin: 10px;
`;

const StyledErrorContainer = styled(ErrorContainer)`
  margin: 0 0 0 0;
  font-size: 15px;
  border-radius: 4px;
`;

const StyledPanel = styled(Panel)`
  margin-top: 20px;
`;

const H1 = styled.h1`
  display: flex;
  flex-grow: 1;
`;

const ProductImageContainer = styled(Layout)`
  margin-top: 30px;
`;

const LoginForm = ({
  error,
  showGuestLogin = false,
  showLogin = true,
  showProtocolInsecure = false,
  onGuestLoginClick,
  onSubmit,
}: LoginFormProps) => {
  const [_] = useTranslation();
  const [{username, password}, handleValueChange] = useFormValues({
    username: '',
    password: '',
  });
  const hasError = isDefined(error);

  const handleSubmit = () => {
    if (isDefined(onSubmit)) {
      onSubmit(username, password);
    }
  };

  const handleKeyDown = event => {
    if (event.keyCode === KeyCode.ENTER) {
      handleSubmit();
    }
  };

  return (
    <Paper data-suricatoos-login>
      <Divider flex="column" grow="1" margin="10px">
        <Layout align="center">
          <LoginLogo />
        </Layout>

        <Layout flex="column">
          {showProtocolInsecure && (
            <StyledPanel data-testid="protocol-insecure">
              <StyledWarningError>
                {_('Warning: Connection unencrypted')}
              </StyledWarningError>
              <p>
                {_(
                  'The connection to this web application is not encrypted, allowing ' +
                    'anyone listening to the traffic to steal your credentials.',
                )}
              </p>
              <p>
                {_(
                  'Please configure a TLS certificate for the HTTPS service ' +
                    'or ask your administrator to do so as soon as possible.',
                )}
              </p>
            </StyledPanel>
          )}
        </Layout>

        <>
          {/* Suricatoos: the region is on the page before the message. The page
              empties it when a new attempt starts, so the same message after the
              same wrong credentials goes into the region again and is told again. */}
          <LiveRegion role="alert">
            {hasError && (
              <StyledErrorContainer data-testid="error">
                {error}
              </StyledErrorContainer>
            )}
          </LiveRegion>

          {showLogin && (
            <FormGroup>
              <H1>{_('Sign in to your account')}</H1>
              {/* Suricatoos: the error is tied to the two fields: while it is there
                  they are invalid and described by it (errorContent: the text
                  that Mantine puts under a field and links to it; the page keeps
                  it for assistive technology only, the message shows once, in the
                  box above) */}
              <TextField
                autoComplete="username"
                autoFocus={true}
                errorContent={error}
                name="username"
                placeholder={_('Username')}
                title={_('Username')}
                value={username}
                onChange={handleValueChange}
              />
              <PasswordField
                aria-invalid={hasError ? true : undefined}
                autoComplete="current-password"
                errorContent={error}
                name="password"
                placeholder={_('Password')}
                title={_('Password')}
                value={password}
                onChange={handleValueChange}
                onKeyDown={handleKeyDown}
              />
              <Button data-testid="login-button" onClick={handleSubmit}>
                {_('Sign in')}
              </Button>
            </FormGroup>
          )}
        </>

        {showGuestLogin && (
          <FormGroup data-testid="guest-login">
            <Button
              data-testid="guest-login-button"
              onClick={onGuestLoginClick}
            >
              {_('Sign in as Guest')}
            </Button>
          </FormGroup>
        )}

        {/* Suricatoos: the public page About (the license and the source code of
            the version in use). A plain link: the login has no state to keep, and
            the page needs no router. Its color is the one of the links of the
            theme (--mantine-color-anchor). */}
        <Layout align="center">
          <Anchor data-sur-about-link href="/about" size="sm">
            {_('About, license and source code')}
          </Anchor>
        </Layout>
      </Divider>
    </Paper>
  );
};

export default LoginForm;
