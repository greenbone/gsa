/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {useComputedColorScheme} from '@mantine/core';
import styled from 'styled-components';
import Image from 'web/components/img/Image';
import useGmp from 'web/hooks/useGmp';

const OPENVAS_LOGO = 'openvasHorizontal.svg';
const OPENVAS_SCAN_LOGO = 'openvasHorizontal-scan.svg';
const OPENVAS_DARK_LOGO = 'openvasHorizontal-dark.svg';
const OPENVAS_SCAN_DARK_LOGO = 'openvasHorizontal-scan-dark.svg';

const StyledImage = styled(Image)`
  display: flex;
  width: 300px;
  max-width: 100%;
`;

const LoginLogo = () => {
  const gmp = useGmp();
  const isDark = useComputedColorScheme('light') === 'dark';
  const isScanLogo = Boolean(gmp?.settings?.vendorLabel);
  const loginTopLogo = isScanLogo
    ? isDark
      ? OPENVAS_SCAN_DARK_LOGO
      : OPENVAS_SCAN_LOGO
    : isDark
      ? OPENVAS_DARK_LOGO
      : OPENVAS_LOGO;

  // The wordmark is the product's own (vendorTitle, as in the page title);
  // without a configured title the text stays what the upstream shows.
  const alt =
    gmp?.settings?.vendorTitle ?? (isScanLogo ? 'OPENVAS SCAN' : 'OPENVAS');

  return <StyledImage alt={alt} data-testid="login-logo" src={loginTopLogo} />;
};

export default LoginLogo;
