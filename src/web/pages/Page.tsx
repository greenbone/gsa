/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {useLocation} from 'react-router';
import {isDefined} from 'gmp/utils/identity';
import ErrorBoundary from 'web/components/error/ErrorBoundary';
import CapabilitiesContext from 'web/components/provider/CapabilitiesProvider';
import FeaturesContext from 'web/components/provider/FeaturesProvider';
import SurAppShell from 'web/components/suricatoos/shell/SurAppShell';
import useLoadCapabilities from 'web/hooks/useLoadCapabilities';
import useLoadFeatures from 'web/hooks/useLoadFeatures';
import useTranslation from 'web/hooks/useTranslation';

interface PageProps {
  children: React.ReactNode;
  contentLayout?: 'fill';
}

const Page = ({children}: PageProps) => {
  const capabilities = useLoadCapabilities();
  const features = useLoadFeatures();
  const location = useLocation();
  const [_] = useTranslation();

  if (!isDefined(capabilities) || !isDefined(features)) {
    // only show content after caps and features have been loaded
    // otherwise missing capabilities or features would throw errors
    return null;
  }

  return (
    <CapabilitiesContext.Provider value={capabilities}>
      <FeaturesContext.Provider value={features}>
        {/* Suricatoos: the shell of the fork (header, navigation and main, on the
            AppShell of Mantine) in place of the one of the ui-lib (Header, Menu,
            the version under the menu and Footer); the version and the notice of
            the license are on the page About */}
        <SurAppShell>
          <ErrorBoundary
            key={location.pathname}
            message={_('An error occurred on this page.')}
          >
            {children}
          </ErrorBoundary>
        </SurAppShell>
      </FeaturesContext.Provider>
    </CapabilitiesContext.Provider>
  );
};

export default Page;
