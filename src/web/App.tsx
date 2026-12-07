/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import React from 'react';
import {ThemeProvider} from '@greenbone/ui-lib';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {Provider as StoreProvider} from 'react-redux';
import Gmp from 'gmp/gmp';
import {_, initLocale} from 'gmp/locale/lang';
import {LOG_LEVEL_DEBUG} from 'gmp/log';
import DefaultSession from 'gmp/session/default-session';
import Settings from 'gmp/settings';
import {isDefined} from 'gmp/utils/identity';
import ErrorBoundary from 'web/components/error/ErrorBoundary';
import GlobalStyles from 'web/components/layout/GlobalStyles';
import GmpContext from 'web/components/provider/GmpProvider';
import LanguageProvider from 'web/components/provider/LanguageProvider';
import Routes from 'web/Routes';
import configureStore from 'web/store';
import {clearStore} from 'web/store/actions';
import {applyThemeCss} from 'web/themes/css';
import {loadThemeState, findTheme} from 'web/themes/storage';
import {ThemeStateProvider} from 'web/themes/ThemeStateContext';

void initLocale();
const queryClient = new QueryClient();
const initialThemeState = loadThemeState();
const initialTheme = findTheme(initialThemeState, initialThemeState.activeId);
applyThemeCss(initialTheme);

const settings = new Settings(globalThis.localStorage, globalThis.config);
const session = new DefaultSession(globalThis.localStorage);
const gmp = new Gmp({settings, session});

const store = configureStore({
  debug: isDefined(settings.enableStoreDebugLog)
    ? settings.enableStoreDebugLog
    : settings.logLevel === LOG_LEVEL_DEBUG,
});

// @ts-expect-error
window.gmp = gmp;

class App extends React.Component<{}> {
  private unsubscribeFromLogout!: () => void;

  constructor(props: {}) {
    super(props);

    this.handleLogout = this.handleLogout.bind(this);
  }

  componentDidMount() {
    this.unsubscribeFromLogout = gmp.subscribeToLogout(this.handleLogout);
  }

  componentWillUnmount() {
    if (isDefined(this.unsubscribeFromLogout)) {
      this.unsubscribeFromLogout();
    }
  }

  handleLogout() {
    // cleanup store
    clearStore(store.dispatch);
  }

  render() {
    return (
      <ThemeProvider defaultColorScheme={initialTheme?.scheme ?? 'light'}>
        <ThemeStateProvider initialState={initialThemeState}>
          <GlobalStyles />
          <ErrorBoundary message={_('An error occurred on this page')}>
            <GmpContext.Provider value={gmp}>
              <QueryClientProvider client={queryClient}>
                <StoreProvider store={store}>
                  <LanguageProvider>
                    <Routes />
                  </LanguageProvider>
                </StoreProvider>
              </QueryClientProvider>
            </GmpContext.Provider>
          </ErrorBoundary>
        </ThemeStateProvider>
      </ThemeProvider>
    );
  }
}

export default App;
