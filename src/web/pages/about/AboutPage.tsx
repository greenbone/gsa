/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {
  Anchor,
  Button,
  Container,
  Paper,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import {useLocation, useNavigate} from 'react-router';
import GSA_VERSION from 'version';
import {isDefined} from 'gmp/utils/identity';
import useGmp from 'web/hooks/useGmp';
import useTranslation from 'web/hooks/useTranslation';
import {productName} from 'web/utils/suricatoos-product';

/**
 * The public page "About" (docs/gsa-identidade-design.md, §6.2): the notices that
 * the AGPL asks of an interactive interface (copyright, no warranty, the license
 * and how to read it) and the offer of the source code of the version in use,
 * which travels inside the image (/codigo-fonte/). It reads the settings of the
 * config.js, which any visitor of the login already gets, and calls nothing on the
 * gvmd. The links are plain ones, out of the router: they open static files.
 */
const AboutPage = () => {
  const [_] = useTranslation();
  const {settings} = useGmp();
  const location = useLocation();
  const navigate = useNavigate();

  const version = isDefined(settings.vendorVersion)
    ? settings.vendorVersion
    : _('Version {{version}}', {version: GSA_VERSION});

  // Back to the previous page inside the application. React Router gives the first
  // location of a document the key "default": without a previous page (an address
  // opened directly, or a visit from another site), back is the login.
  const handleBack = () => {
    void (location.key === 'default' ? navigate('/login') : navigate(-1));
  };

  return (
    <Container data-sur-about py="xl" size="sm">
      <Paper p="xl">
        <Stack gap="md">
          <Title order={1}>{_('About')}</Title>
          <Text fw={600} size="lg">
            {productName(settings)}
          </Text>
          <Text>{version}</Text>
          <Text>
            {_(
              'Based on the Greenbone Security Assistant (GSA), © Greenbone AG and contributors.',
            )}
          </Text>
          <Text>{_('Modifications © 2026 Suricatoos.')}</Text>
          <Text>
            {_(
              'This program is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version.',
            )}
          </Text>
          <Text>
            {_(
              'This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero General Public License for more details.',
            )}
          </Text>
          <Text c="dimmed" size="sm">
            {_(
              'Translations of this notice are for information only; the English text of the license prevails.',
            )}
          </Text>
          <Anchor href="/codigo-fonte/LICENSE.txt">
            {_('License text (GNU AGPL v3)')}
          </Anchor>
          <Anchor href="/codigo-fonte/">
            {_('Source code of the version in use')}
          </Anchor>
          <Button type="button" variant="subtle" onClick={handleBack}>
            {_('Back')}
          </Button>
        </Stack>
      </Paper>
    </Container>
  );
};

export default AboutPage;
