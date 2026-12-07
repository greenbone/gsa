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
const DARK_LOGO = 'openvasHorizontal-dark.svg';

const StyledImage = styled(Image)`
  display: flex;
  width: 300px;
`;

const LoginLogo = () => {
  const gmp = useGmp();
  const colorScheme = useComputedColorScheme('light');
  const loginTopLogo =
    colorScheme === 'dark'
      ? DARK_LOGO
      : gmp?.settings?.vendorLabel
        ? OPENVAS_SCAN_LOGO
        : OPENVAS_LOGO;

  // The wordmark is the product's own (GSA_VENDOR_TITLE, as in the page title);
  // without a configured title the text stays what the upstream shows.
  const alt =
    gmp.settings.vendorTitle ??
    (gmp.settings.vendorLabel ? 'OPENVAS SCAN' : 'OPENVAS');

  return <StyledImage alt={alt} data-testid="login-logo" src={loginTopLogo} />;
};

export default LoginLogo;
