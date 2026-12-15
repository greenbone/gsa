/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import React from 'react';
import {notifications, notificationsStore} from '@mantine/notifications';
import {afterEach, testing} from '@gsa/testing';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {
  render as reactTestingRender,
  cleanup,
  renderHook as rtlRenderHook,
  act,
} from '@testing-library/react/pure';
import {type InitialEntry, MemoryRouter} from 'react-router';
import {type Store} from 'redux';
import Capabilities from 'gmp/capabilities/capabilities';
import EverythingCapabilities from 'gmp/capabilities/everything';
import Features from 'gmp/capabilities/features';
import {isDefined} from 'gmp/utils/identity';
import configureStore from 'web/store';
import {
  LocationDisplay,
  Main,
  TestingCapabilitiesProvider,
  TestingFeaturesProvider,
  TestingGmpProvider,
  TestingLanguageProvider,
  TestingStoreProvider,
} from 'web/testing/Components';
import {userEvent, PointerEventsCheckLevel} from 'web/testing/event';

export interface RendererOptions {
  capabilities?: Capabilities | boolean;
  features?: Features;
  gmp?: Record<string, unknown>;
  store?: Store | boolean;
  license?: Record<string, unknown>;
  router?: boolean;
  route?: InitialEntry;
  showLocation?: boolean;
  language?: string | Record<string, unknown>;
}

const createTestQueryClient = () =>
  new QueryClient({
    //@ts-expect-error
    logger: {log: () => {}, warn: () => {}, error: () => {}},
    defaultOptions: {
      queries: {retry: false, gcTime: 0},
      mutations: {retry: false},
    },
  });

export {renderHook} from '@testing-library/react/pure';

let hasEnqueuedNotifications = false;
notificationsStore.subscribe(({notifications, queue}) => {
  hasEnqueuedNotifications ||= notifications.length > 0 || queue.length > 0;
});

export const cleanupRender = async () => {
  cleanup();
  // A notification can be dismissed while its forceUpdate is still pending.
  if (!hasEnqueuedNotifications) {
    return;
  }
  hasEnqueuedNotifications = false;
  // Unmount before clearing the shared store to avoid starting exit transitions.
  notifications.clean();
  // Notifications schedules an untracked zero-delay forceUpdate on additions.
  // Let it settle while jsdom still exists, also when a test uses fake timers.
  await act(async () => {
    if (testing.isFakeTimers()) {
      await testing.advanceTimersByTimeAsync(0);
    } else {
      await new Promise(resolve => setTimeout(resolve, 0));
    }
  });
};

afterEach(cleanupRender);

export const render = (ui: React.ReactNode) => {
  const {
    container: rtlContainer,
    baseElement,
    rerender,
    unmount,
  } = reactTestingRender(<Main>{ui}</Main>);

  const container = rtlContainer.querySelector<HTMLElement>(
    '[data-testid="main-container"]',
  ) as HTMLElement;

  let user: ReturnType<typeof userEvent.setup> | undefined;
  return {
    get userEvent() {
      return (user ??= userEvent.setup({
        pointerEventsCheck: PointerEventsCheckLevel.Never,
      }));
    },
    baseElement,
    baseContainer: rtlContainer,
    container,
    element: container?.firstChild as HTMLElement,
    rerender: (component: React.ReactNode) =>
      rerender(<Main>{component}</Main>),
    unmount,
  };
};

export const rendererWith = ({
  capabilities,
  features,
  gmp,
  license,
  store = true,
  router = true,
  route = '/',
  showLocation = false,
  language = 'en',
}: RendererOptions = {}) => {
  if (store === true) {
    store = configureStore({testing: true});
  }

  if (capabilities === true) {
    capabilities = new EverythingCapabilities();
  } else if (capabilities === false) {
    capabilities = new Capabilities();
  }

  if (!isDefined(features)) {
    features = new Features();
  }

  const Providers: React.FC<{children: React.ReactNode}> = ({children}) => {
    const queryClient = React.useMemo(() => createTestQueryClient(), []);

    return (
      <TestingGmpProvider gmp={gmp}>
        <TestingCapabilitiesProvider capabilities={capabilities}>
          <TestingFeaturesProvider features={features}>
            <TestingStoreProvider store={store}>
              <TestingLanguageProvider
                language={typeof language === 'string' ? {language} : language}
              >
                <QueryClientProvider client={queryClient}>
                  {router ? (
                    <MemoryRouter initialEntries={[route]}>
                      {children}
                      {showLocation && <LocationDisplay />}
                    </MemoryRouter>
                  ) : (
                    children
                  )}
                </QueryClientProvider>
              </TestingLanguageProvider>
            </TestingStoreProvider>
          </TestingFeaturesProvider>
        </TestingCapabilitiesProvider>
      </TestingGmpProvider>
    );
  };

  const wrapper = ({children}: {children: React.ReactNode}) => (
    <Providers>{children}</Providers>
  );

  return {
    render: (ui: React.ReactNode) => {
      const result = render(<Providers>{ui}</Providers>);
      const {rerender} = result;
      result.rerender = updatedUi =>
        rerender(<Providers>{updatedUi}</Providers>);
      return result;
    },
    gmp,
    store: (store ?? {}) as Store,
    renderHook: <Result, Props>(hook: (initialProps: Props) => Result) =>
      rtlRenderHook<Result, Props>(hook, {wrapper}),
  };
};

export const rendererWithComponent =
  (Component: React.ComponentType<{children: React.ReactNode}>) =>
  (options: RendererOptions = {}) => {
    const {render, ...other} = rendererWith(options);
    return {
      ...other,
      render: (element: React.ReactNode) => {
        const result = render(<Component>{element}</Component>);
        const {rerender} = result;
        result.rerender = updatedElement =>
          rerender(<Component>{updatedElement}</Component>);
        return result;
      },
    };
  };

export const rendererWithTable = rendererWithComponent(({children}) => (
  <table>{children}</table>
));

export const rendererWithTableBody = rendererWithComponent(({children}) => (
  <table>
    <tbody>{children}</tbody>
  </table>
));

export const rendererWithTableRow = rendererWithComponent(({children}) => (
  <table>
    <tbody>
      <tr>{children}</tr>
    </tbody>
  </table>
));

export const rendererWithTableHeader = rendererWithComponent(({children}) => (
  <table>
    <thead>{children}</thead>
  </table>
));
