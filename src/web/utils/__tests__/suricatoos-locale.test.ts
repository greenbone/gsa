/* SPDX-FileCopyrightText: 2026 Suricatoos
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

/// <reference types="node" />

/* Suricatoos: language of the UI — pt-BR by default, the browser language
 * mapped to the catalog that serves it, English as the fallback of a key
 * without translation, and the dates in the language of the UI. */

import {afterEach, describe, expect, test, testing} from '@gsa/testing';
import i18next from 'i18next';
import fs from 'node:fs';
import path from 'node:path';
import {getDateLocale, setDateLocale} from 'gmp/locale/date';
import LanguageDetector from 'gmp/locale/detector';
import {
  _,
  DEFAULT_LANGUAGE,
  FALLBACK_LANGUAGE,
  getLocale,
} from 'gmp/locale/lang';
import {getCatalogLanguage} from 'gmp/locale/languages';
import date from 'gmp/models/date';
import {formatApiDate, formatApiRelativeTime} from 'web/utils/suricatoos-date';
import {formattedUserSettingDateTimeWithTimeZone} from 'web/utils/user-setting-time-date-formatters';

interface DetectInput {
  stored?: string;
  languages?: string[];
}

// The detector of the GSA with the language utils of the i18next instance the
// UI initializes (supportedLngs = the codes of the catalogs).
const detect = ({stored, languages = []}: DetectInput): string | undefined => {
  const detector = new LanguageDetector();
  detector.init(
    i18next.services,
    {
      storage: {locale: stored},
      navigator: {languages},
      defaultLanguage: DEFAULT_LANGUAGE,
    },
    i18next.options,
  );
  return detector.detect();
};

afterEach(async () => {
  await i18next.changeLanguage('en');
});

describe('default language', () => {
  test('is pt-BR, and English is only the fallback of the catalogs', () => {
    expect(DEFAULT_LANGUAGE).toEqual('pt_BR');
    expect(FALLBACK_LANGUAGE).toEqual('en');
    expect(i18next.options.fallbackLng).toEqual(['en']);
  });

  test('a key without translation shows English, never the default', async () => {
    i18next.addResourceBundle('pt_BR', 'gsa', {Hello: 'Olá'}, true, true);
    try {
      await i18next.changeLanguage('en');
      expect(_('Hello')).toEqual('Hello');
      await i18next.changeLanguage('es');
      expect(_('Hello')).toEqual('Hello');
      await i18next.changeLanguage('pt_BR');
      expect(_('Hello')).toEqual('Olá');
      expect(_('Not translated yet')).toEqual('Not translated yet');
    } finally {
      i18next.removeResourceBundle('pt_BR', 'gsa');
    }
  });
});

// Apêndice B.2 of the plan of the F2: the short "New …" labels of pt-BR
// (buttons and titles of dialogs) follow the sentence case
const NEW_IN_SENTENCE_CASE: [string, string][] = [
  ['New Agent', 'Novo agente'],
  ['New Agent Group', 'Novo grupo de agentes'],
  ['New Agent Task', 'Nova tarefa de agente'],
  ['New Alert', 'Novo alerta'],
  ['New Audit', 'Nova auditoria'],
  ['New Container Image Target', 'Novo alvo de imagem de contêiner'],
  ['New Container Image Task', 'Nova tarefa de imagem de contêiner'],
  ['New Credential', 'Nova credencial'],
  ['New Filter', 'Novo filtro'],
  ['New Group', 'Novo grupo'],
  ['New Host', 'Novo host'],
  ['New Import Task', 'Nova tarefa de importação'],
  ['New Note', 'Nova nota'],
  ['New Override', 'Nova exceção'],
  ['New Password', 'Nova senha'],
  ['New Permission', 'Nova permissão'],
  ['New Policy', 'Nova política'],
  ['New Port List', 'Nova lista de portas'],
  ['New Port Range', 'Novo intervalo de portas'],
  ['New Quick Task', 'Nova tarefa rápida'],
  ['New Report Config', 'Nova configuração de relatório'],
  ['New Role', 'Novo papel'],
  ['New Scan Config', 'Nova configuração de varredura'],
  ['New Scanner', 'Novo scanner'],
  ['New Schedule', 'Novo agendamento'],
  ['New Severity', 'Nova severidade'],
  ['New Super Permission', 'Nova super permissão'],
  ['New Tag', 'Nova tag'],
  ['New Target', 'Novo alvo'],
  ['New Task', 'Nova tarefa'],
  ['New Task Menu', 'Menu de nova tarefa'],
  ['New User', 'Novo usuário'],
  ['New Value', 'Novo valor'],
  ['New Web Application Target', 'Novo alvo de aplicação web'],
  ['New Web Application Task', 'Nova tarefa de aplicação web'],
];

describe('the short New … keys of pt-BR are in sentence case', () => {
  const catalog = JSON.parse(
    fs.readFileSync(
      path.join(process.cwd(), 'public/locales/gsa-pt_BR.json'),
      'utf8',
    ),
  ) as Record<string, string>;

  test('the list has the 35 keys of the plan', () => {
    expect(new Set(NEW_IN_SENTENCE_CASE.map(([key]) => key)).size).toEqual(35);
  });

  test.each(NEW_IN_SENTENCE_CASE)('%s is "%s"', (key, value) => {
    expect(catalog[key]).toEqual(value);
  });
});

describe('the key of the empty list (Apêndice B.1 of the plan of the F2)', () => {
  test.each([
    ['pt_BR', 'O filtro escondeu todos os itens.'],
    ['es', 'El filtro ocultó todos los elementos.'],
  ])('in %s, "The filter hid all items." is "%s"', (lang, value) => {
    const catalog = JSON.parse(
      fs.readFileSync(
        path.join(process.cwd(), `public/locales/gsa-${lang}.json`),
        'utf8',
      ),
    ) as Record<string, string>;
    expect(catalog['The filter hid all items.']).toEqual(value);
  });
});

describe('the name of the X of the dialogs (the plan of the F4)', () => {
  test.each([
    ['pt_BR', 'Fechar'],
    ['es', 'Cerrar'],
  ])('in %s, "Close" is "%s"', (lang, value) => {
    const catalog = JSON.parse(
      fs.readFileSync(
        path.join(process.cwd(), `public/locales/gsa-${lang}.json`),
        'utf8',
      ),
    ) as Record<string, string>;
    expect(catalog.Close).toEqual(value);
  });
});

describe('getCatalogLanguage', () => {
  test.each([
    ['pt-BR', 'pt_BR'],
    ['pt', 'pt_BR'],
    ['pt-PT', 'pt_BR'],
    ['pt_BR', 'pt_BR'],
    ['PT-br', 'pt_BR'],
    ['es', 'es'],
    ['es-ES', 'es'],
    ['es-419', 'es'],
    ['es-MX', 'es'],
    ['en', 'en'],
    ['en-US', 'en'],
    ['en-GB', 'en'],
  ])('%s is served by %s', (tag, code) => {
    expect(getCatalogLanguage(tag)).toEqual(code);
  });

  test.each(['de-DE', 'fr', 'zh-CN', '', 'Browser Language'])(
    '%s has no catalog',
    tag => {
      expect(getCatalogLanguage(tag)).toBeUndefined();
    },
  );
});

describe('language detection', () => {
  test.each([
    [['pt-BR', 'pt', 'en-US', 'en'], 'pt_BR'],
    [['pt'], 'pt_BR'],
    [['pt-PT'], 'pt_BR'],
    [['es-MX', 'es', 'en'], 'es'],
    [['es-419'], 'es'],
    [['en-US'], 'en'],
    [['en-US', 'en', 'pt-BR'], 'en'],
    [['de-DE', 'fr-FR'], 'pt_BR'],
    [[], 'pt_BR'],
  ])('browser %j -> %s', (languages, lang) => {
    expect(detect({languages})).toEqual(lang);
  });

  test('the language of the last session wins over the browser', () => {
    expect(detect({stored: 'en', languages: ['pt-BR']})).toEqual('en');
    expect(detect({stored: 'es', languages: ['pt-BR']})).toEqual('es');
  });

  test('"Browser Language" and a code without catalog go to the browser', () => {
    expect(detect({stored: 'Browser Language', languages: ['es-AR']})).toEqual(
      'es',
    );
    expect(detect({stored: 'de', languages: ['pt-BR']})).toEqual('pt_BR');
    expect(detect({stored: 'zh_CN'})).toEqual('pt_BR');
  });
});

describe('dates follow the language of the UI', () => {
  test('setDateLocale maps the UI codes to the dayjs locales', () => {
    setDateLocale('pt_BR');
    expect(getDateLocale()).toEqual('pt-br');
    setDateLocale('es');
    expect(getDateLocale()).toEqual('es');
    setDateLocale('en');
    expect(getDateLocale()).toEqual('en');
  });

  test('changing the language changes the date locale', async () => {
    // A dayjs object keeps the locale it was created with: each one here is
    // created after the change, as the pages do on every render.
    const sunday = () => date('2026-10-11').format('dddd, D MMMM');
    const fiveMinutesAgo = () => date().subtract(5, 'minute').fromNow();

    await i18next.changeLanguage('pt_BR');
    expect(getLocale()).toEqual('pt_BR');
    expect(getDateLocale()).toEqual('pt-br');
    expect(sunday()).toEqual('domingo, 11 outubro');
    expect(fiveMinutesAgo()).toEqual('há 5 minutos');

    await i18next.changeLanguage('es');
    expect(getDateLocale()).toEqual('es');
    expect(sunday()).toEqual('domingo, 11 octubre');
    expect(fiveMinutesAgo()).toEqual('hace 5 minutos');

    await i18next.changeLanguage('en');
    expect(getDateLocale()).toEqual('en');
    expect(sunday()).toEqual('Sunday, 11 October');
    expect(fiveMinutesAgo()).toEqual('5 minutes ago');
  });
});

describe('the language of the page follows the UI', () => {
  test('<html lang> is the BCP 47 tag of the language', async () => {
    await i18next.changeLanguage('pt_BR');
    expect(document.documentElement.lang).toEqual('pt-BR');
    await i18next.changeLanguage('es');
    expect(document.documentElement.lang).toEqual('es');
    await i18next.changeLanguage('en');
    expect(document.documentElement.lang).toEqual('en');
  });
});

describe('dates of the Suricatoos APIs', () => {
  test('a valid date goes through the formatter of the GSA', async () => {
    await i18next.changeLanguage('pt_BR');
    const iso = '2026-10-12T18:30:00Z';
    expect(formatApiDate(iso, 'America/Sao_Paulo')).toEqual(
      formattedUserSettingDateTimeWithTimeZone(date(iso), 'America/Sao_Paulo'),
    );
    expect(formatApiDate(iso, 'America/Sao_Paulo')).toMatch(/out/);
    // no time zone: the wall clock of the value, in the language of the UI
    expect(formatApiDate('2026-10-11 02:00:05')).toMatch(/11 de out/);
    expect(formatApiDate('2026-10-11 02:00:05')).toMatch(/02:00/);
  });

  test('what is not a date is shown as it came', () => {
    expect(formatApiDate('soon')).toEqual('soon');
    expect(formatApiDate('n/a')).toEqual('n/a');
    expect(formatApiDate('')).toEqual('');
  });

  test('relative time: in the language of the UI, never in the future', async () => {
    await i18next.changeLanguage('pt_BR');
    expect(
      formatApiRelativeTime(date().subtract(3, 'hour').toISOString()),
    ).toEqual('há 3 horas');
    // ahead of this clock (another clock): now
    expect(formatApiRelativeTime(date().add(1, 'hour').toISOString())).toEqual(
      date().fromNow(),
    );
    expect(formatApiRelativeTime('')).toEqual('—');
    expect(formatApiRelativeTime('not a date')).toEqual('—');
    await i18next.changeLanguage('es');
    expect(
      formatApiRelativeTime(date().subtract(3, 'hour').toISOString()),
    ).toEqual('hace 3 horas');
  });
});

describe('the language detected at start is not a choice of the user', () => {
  // Fresh modules: no language seen yet, as when the page loads. The provider is
  // mounted BEFORE the detection finishes, which is what happens when the catalog
  // is slow (the first paint does not wait for it for more than 2 s).
  const mountProvider = async (gmp: Record<string, unknown>) => {
    testing.resetModules();
    const {default: i18n} = await import('i18next');
    const {onLanguageChange} = await import('gmp/locale/lang');
    const {default: LanguageProvider, LanguageContext} =
      await import('web/components/provider/LanguageProvider');
    const {default: GmpContext} =
      await import('web/components/provider/GmpProvider');
    const {createElement, useContext} = await import('react');
    const {act, render} = await import('@testing-library/react');

    const seen: Array<[string, boolean | undefined]> = [];
    const unsubscribe = onLanguageChange((lang, initial) => {
      seen.push([lang, initial]);
    });
    // what the page does when the user picks a language
    const chosen: {setLanguage?: (lang: string) => Promise<void>} = {};
    const Consumer = () => {
      chosen.setLanguage = useContext(LanguageContext).setLanguage;
      return null;
    };
    const view = render(
      createElement(
        GmpContext.Provider,
        {value: gmp as never},
        createElement(LanguageProvider, null, createElement(Consumer)),
      ),
    );
    return {
      act,
      chosen,
      i18n,
      seen,
      unmount: () => {
        view.unmount();
        unsubscribe();
      },
    };
  };

  test('LanguageProvider saves the setting only on a later change', async () => {
    const saveSetting = testing.fn().mockResolvedValue(undefined);
    const setLocale = testing.fn();
    const {act, i18n, seen, unmount} = await mountProvider({
      user: {saveSetting},
      session: {setLocale},
    });

    try {
      // the detection (the browser language, or the default)
      await act(async () => {
        await i18n.changeLanguage('es');
      });
      expect(seen).toEqual([['es', true]]);
      expect(saveSetting).not.toHaveBeenCalled();
      // not kept in the session either: the session is what the detector reads
      // first on the next visit, so it would turn the language of the browser of
      // today into the choice of the user
      expect(setLocale).not.toHaveBeenCalled();

      // a later change: the choice of the user, saved as before
      await act(async () => {
        await i18n.changeLanguage('en');
      });
      expect(seen).toEqual([
        ['es', true],
        ['en', false],
      ]);
      expect(saveSetting).toHaveBeenCalledWith(
        '6765549a-934e-11e3-b358-406186ea4fc5',
        'en',
      );
      expect(setLocale).toHaveBeenCalledTimes(1);
      expect(setLocale).toHaveBeenCalledWith('en');
    } finally {
      unmount();
    }
  });

  describe('in the storage of the browser (localStorage.locale)', () => {
    // A logged in session on the real storage: the writes of the session land in
    // localStorage, where the language detector reads the language of the last
    // visit before it looks at the browser.
    const loggedInSession = async () => {
      localStorage.clear();
      const {default: DefaultSession} =
        await import('gmp/session/default-session');
      const {default: date} = await import('gmp/models/date');
      localStorage.setItem('token', 'tok');
      localStorage.setItem('username', 'ana');
      localStorage.setItem(
        'sessionTimeout',
        date().add(1, 'hour').toISOString(),
      );
      const session = new DefaultSession(localStorage);
      expect(session.isLoggedIn()).toBe(true);
      return session;
    };

    afterEach(() => {
      localStorage.clear();
    });

    test('the detected language is not written', async () => {
      const session = await loggedInSession();
      const saveSetting = testing.fn().mockResolvedValue(undefined);
      const {act, i18n, unmount} = await mountProvider({
        user: {saveSetting},
        session,
      });

      try {
        await act(async () => {
          await i18n.changeLanguage('pt_BR');
        });
        expect(localStorage.getItem('locale')).toBeNull();
        expect(session.locale).toBeUndefined();
      } finally {
        unmount();
      }
    });

    test('the language the user picks is written, also when it is the first change', async () => {
      const session = await loggedInSession();
      const saveSetting = testing.fn().mockResolvedValue(undefined);
      const {act, chosen, i18n, seen, unmount} = await mountProvider({
        user: {saveSetting},
        session,
      });

      try {
        // before the detection ended: this change reaches the listeners as the
        // first one, so as "initial", but it is a choice
        await act(async () => {
          await chosen.setLanguage?.('es');
        });
        expect(seen[0]).toEqual(['es', true]);
        expect(localStorage.getItem('locale')).toEqual('es');
        expect(saveSetting).toHaveBeenCalledWith(
          '6765549a-934e-11e3-b358-406186ea4fc5',
          'es',
        );

        // and a later one
        await act(async () => {
          await i18n.changeLanguage('en');
        });
        expect(localStorage.getItem('locale')).toEqual('en');
      } finally {
        unmount();
      }
    });

    // Choosing the language that is shown: a choice when what is shown was only
    // detected (nothing in the session), nothing to do when it already is the choice
    // of the user.
    const SETTING = '6765549a-934e-11e3-b358-406186ea4fc5';

    test('choosing the language that is shown but was only detected saves it as the choice of the user', async () => {
      const session = await loggedInSession();
      const saveSetting = testing.fn().mockResolvedValue(undefined);
      const {act, chosen, i18n, unmount} = await mountProvider({
        user: {saveSetting},
        session,
      });

      try {
        // the detection: shown, not kept
        await act(async () => {
          await i18n.changeLanguage('pt_BR');
        });
        expect(session.locale).toBeUndefined();
        expect(saveSetting).not.toHaveBeenCalled();

        // the user picks the language that is already shown
        await act(async () => {
          await chosen.setLanguage?.('pt_BR');
        });
        expect(localStorage.getItem('locale')).toEqual('pt_BR');
        expect(saveSetting).toHaveBeenCalledTimes(1);
        expect(saveSetting).toHaveBeenCalledWith(SETTING, 'pt_BR');
      } finally {
        unmount();
      }
    });

    test('choosing the language that already is the choice of the user does nothing', async () => {
      const session = await loggedInSession();
      // the choice of a previous visit: what the detector reads first and shows
      localStorage.setItem('locale', 'pt_BR');
      const saveSetting = testing.fn().mockResolvedValue(undefined);
      const setLocale = testing.spyOn(session, 'setLocale');
      const {act, chosen, i18n, unmount} = await mountProvider({
        user: {saveSetting},
        session,
      });

      try {
        await act(async () => {
          await i18n.changeLanguage('pt_BR');
        });
        await act(async () => {
          await chosen.setLanguage?.('pt_BR');
        });
        expect(saveSetting).not.toHaveBeenCalled();
        expect(setLocale).not.toHaveBeenCalled();
        expect(localStorage.getItem('locale')).toEqual('pt_BR');
      } finally {
        unmount();
      }
    });

    test('and so does choosing again the language that the user picked in this page', async () => {
      const session = await loggedInSession();
      const saveSetting = testing.fn().mockResolvedValue(undefined);
      const {act, chosen, unmount} = await mountProvider({
        user: {saveSetting},
        session,
      });

      try {
        await act(async () => {
          await chosen.setLanguage?.('es');
        });
        expect(session.locale).toEqual('es');
        saveSetting.mockClear();

        await act(async () => {
          await chosen.setLanguage?.('es');
        });
        expect(saveSetting).not.toHaveBeenCalled();
        expect(localStorage.getItem('locale')).toEqual('es');
      } finally {
        unmount();
      }
    });
  });
});

describe('interpolation of free text', () => {
  // i18next escapes {{x}} as HTML (a date 11/10/2026 would show &#x2F;):
  // dates, hosts and server messages go in {{- x}}.
  test('{{- x}} keeps the text as is', () => {
    expect(_('at {{- time}}', {time: '11/10/2026 02:00'})).toEqual(
      'at 11/10/2026 02:00',
    );
    expect(_('at {{time}}', {time: '11/10/2026'})).toEqual(
      'at 11&#x2F;10&#x2F;2026',
    );
  });
});
