/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/* Suricatoos: the first visit. The UI comes up in the language detected for
 * the browser (pt-BR by default) once its catalog loads — on the login page
 * too —, the first paint waits for that catalog (bounded), and the detected
 * language is not saved as a choice of the user. Each test is a page load:
 * fresh modules, a backend that answers after the first render. */

import {type ReactNode} from 'react';
import {afterEach, describe, expect, test, testing} from '@gsa/testing';

const CATALOGS: Record<string, Record<string, string>> = {
  pt_BR: {
    Refresh: 'Atualizar',
    'Sign in to your account': 'Entre na sua conta',
  },
  es: {
    Refresh: 'Actualizar',
    'Sign in to your account': 'Inicie sesión en su cuenta',
  },
};

// The catalog arrives 30 ms after it is asked for, like over HTTP.
class SlowBackend {
  static readonly type = 'backend';

  init() {}

  read(
    language: string,
    _namespace: string,
    callback: (error: unknown, data?: unknown) => void,
  ) {
    setTimeout(() => callback(null, CATALOGS[language] ?? {}), 30);
  }
}

// A catalog that never comes.
class SilentBackend {
  static readonly type = 'backend';

  init() {}

  read() {}
}

const pageLoad = async (
  languages: string[],
  stored?: string,
  backend: unknown = SlowBackend,
) => {
  testing.resetModules();
  Object.defineProperty(window.navigator, 'languages', {
    value: languages,
    configurable: true,
  });
  window.localStorage.clear();
  if (stored !== undefined) {
    window.localStorage.setItem('locale', stored);
  }
  const lang = await import('gmp/locale/lang');
  const {default: Detector} = await import('gmp/locale/detector');
  const {default: LanguageProvider} =
    await import('web/components/provider/LanguageProvider');
  const {default: GmpContext} =
    await import('web/components/provider/GmpProvider');
  const {default: useTranslation} = await import('web/hooks/useTranslation');
  const rtl = await import('@testing-library/react');
  // what App.tsx does when it is imported
  const ready = lang.initLocale({
    backend: backend as never,
    detector: Detector,
  });
  const saveSetting = testing.fn().mockResolvedValue(undefined);
  const gmp = {
    user: {saveSetting},
    session: {setLocale: testing.fn()},
    settings: {},
  };
  const seen: string[] = [];
  const Probe = () => {
    const [_] = useTranslation();
    const text = _('Refresh');
    seen.push(text);
    return <span data-testid="probe">{text}</span>;
  };
  const page = (children: ReactNode) => (
    <GmpContext.Provider value={gmp as never}>
      <LanguageProvider>{children}</LanguageProvider>
    </GmpContext.Provider>
  );
  return {lang, ready, rtl, saveSetting, seen, Probe, page};
};

// What each test rendered: unmounted after it, even when it fails.
let mounted: Array<() => void> = [];
afterEach(() => {
  for (const unmount of mounted) {
    unmount();
  }
  mounted = [];
});

describe('first visit', () => {
  test.each([
    [['pt-BR', 'pt', 'en-US', 'en'], undefined, 'Atualizar'],
    [['pt-BR'], undefined, 'Atualizar'],
    [['fr-FR'], undefined, 'Atualizar'],
    [['fr-FR'], 'pt_BR', 'Atualizar'],
    [['pt-BR'], 'pt_BR', 'Atualizar'],
    [['es-MX', 'es'], undefined, 'Actualizar'],
    [['en-US'], undefined, 'Refresh'],
  ])(
    'browser %j, last session %s: the page shows %s once the catalog loads',
    async (languages, stored, expected) => {
      const {ready, rtl, saveSetting, Probe, page} = await pageLoad(
        languages as string[],
        stored as string | undefined,
      );
      // painted at once, before the catalog (the fallback of src/index.tsx)
      mounted.push(rtl.render(page(<Probe />)).unmount);
      await rtl.act(async () => {
        await ready;
      });
      expect(rtl.screen.getByTestId('probe')).toHaveTextContent(
        expected as string,
      );
      expect(saveSetting).not.toHaveBeenCalled();
    },
  );

  test('the login page comes up in pt-BR', async () => {
    const {ready, rtl, page} = await pageLoad(['pt-BR', 'pt', 'en-US', 'en']);
    const {default: LoginPage} = await import('web/pages/login/LoginPage');
    const {ThemeProvider} = await import('@greenbone/ui-lib');
    mounted.push(
      rtl.render(
        <ThemeProvider defaultColorScheme="light">
          {page(<LoginPage />)}
        </ThemeProvider>,
      ).unmount,
    );
    await rtl.act(async () => {
      await ready;
    });
    expect(
      rtl.screen.getByRole('heading', {name: 'Entre na sua conta'}),
    ).toBeInTheDocument();
    expect(document.documentElement.lang).toEqual('pt-BR');
  }, 30000); // the whole login page is imported again (fresh modules): slow

  test('the first paint waits for the catalog: no English first', async () => {
    const {lang, rtl, seen, Probe, page} = await pageLoad(['pt-BR']);
    // what src/index.tsx does
    await rtl.act(async () => {
      await new Promise<void>(resolve =>
        lang.onLocaleReady(() => {
          mounted.push(rtl.render(page(<Probe />)).unmount);
          resolve();
        }),
      );
    });
    expect(seen[0]).toEqual('Atualizar');
    expect(seen).not.toContain('Refresh');
  });

  test('a catalog that never comes does not leave the page blank', async () => {
    const {lang} = await pageLoad(['pt-BR'], undefined, SilentBackend);
    const start = Date.now();
    await new Promise<void>(resolve => lang.onLocaleReady(resolve, 50));
    expect(Date.now() - start).toBeLessThan(1000);
  });
});
