/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {MantineProvider} from '@mantine/core';
import {Notifications} from '@mantine/notifications';
import {theme} from '@greenbone/ui-lib';
import {Provider as StoreProvider} from 'react-redux';
import {useLocation} from 'react-router';
import {StyleSheetManager} from 'styled-components';
import {DEFAULT_LANGUAGE, getLocale} from 'gmp/locale/lang';
import {isDefined} from 'gmp/utils/identity';
import CapabilitiesContext from 'web/components/provider/CapabilitiesProvider';
import FeaturesContext from 'web/components/provider/FeaturesProvider';
import GmpContext from 'web/components/provider/GmpProvider';
import {LanguageContext} from 'web/components/provider/LanguageProvider';
import {DEFAULT_THEME_ID} from 'web/themes/palettes';
import {ThemeStateProvider} from 'web/themes/ThemeStateContext';

export const Main = ({children}: {children: React.ReactNode}) => {
  return (
    <MantineProvider
      defaultColorScheme="light"
      env="test"
      theme={{
        ...theme,
        // Test mode still runs Mantine's transition hook; disable its timers too.
        respectReducedMotion: true,
        components: {
          ...theme.components,
          Modal: {
            ...theme.components?.Modal,
            defaultProps: {
              ...theme.components?.Modal?.defaultProps,
              transitionProps: {duration: 0, exitDuration: 0},
            },
          },
          ModalOverlay: {
            ...theme.components?.ModalOverlay,
            defaultProps: {
              ...theme.components?.ModalOverlay?.defaultProps,
              transitionProps: {duration: 0, exitDuration: 0},
            },
          },
          Popover: {
            ...theme.components?.Popover,
            defaultProps: {
              ...theme.components?.Popover?.defaultProps,
              transitionProps: {duration: 0, exitDuration: 0},
            },
          },
          Tooltip: {
            ...theme.components?.Tooltip,
            defaultProps: {
              ...theme.components?.Tooltip?.defaultProps,
              transitionProps: {duration: 0, exitDuration: 0},
            },
          },
        },
      }}
    >
      <ThemeStateProvider
        initialState={{version: 1, activeId: DEFAULT_THEME_ID, custom: []}}
      >
        <Notifications position="top-right" transitionDuration={0} />
        <StyleSheetManager enableVendorPrefixes>
          <div data-testid="main-container">{children}</div>
        </StyleSheetManager>
      </ThemeStateProvider>
    </MantineProvider>
  );
};

export const LocationDisplay = () => {
  const location = useLocation();

  return (
    <div>
      <div data-testid="location-pathname">{location.pathname}</div>
      <div data-testid="location-search">{location.search}</div>
      <div data-testid="location-hash">{location.hash}</div>
    </div>
  );
};

const withProvider =
  (name: string, key: string = name) =>
  (Component: React.ElementType) =>
  ({children, ...props}: {children: React.ReactNode; [key: string]: unknown}) =>
    isDefined(props[name]) ? (
      <Component {...{[key]: props[name]}}>{children}</Component>
    ) : (
      children
    );

export const TestingGmpProvider = withProvider(
  'gmp',
  'value',
)(GmpContext.Provider);
export const TestingStoreProvider = withProvider('store')(StoreProvider);
export const TestingCapabilitiesProvider = withProvider(
  'capabilities',
  'value',
)(CapabilitiesContext.Provider);
export const TestingFeaturesProvider = withProvider(
  'features',
  'value',
)(FeaturesContext.Provider);

// Mock LanguageProvider that doesn't use GMP
export const TestingLanguageProvider = ({
  children,
  language,
}: {
  children: React.ReactNode;
  language?: Record<string, unknown>;
}) => {
  // Use provided object or default
  const languageValue = language || {
    language: getLocale() ?? DEFAULT_LANGUAGE,
    setLanguage: async () => {},
  };

  // Ensure we have required properties with correct types
  const value = {
    language:
      (languageValue.language as string) ?? getLocale() ?? DEFAULT_LANGUAGE,
    setLanguage:
      (languageValue.setLanguage as (lang: string) => Promise<void>) ??
      (async () => {}),
  };

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
};
