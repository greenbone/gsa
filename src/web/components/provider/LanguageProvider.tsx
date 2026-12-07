/* SPDX-FileCopyrightText: 2024 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {createContext, useState, useEffect, useCallback, useMemo} from 'react';
import {setDateLocale} from 'gmp/locale/date';
import {
  getLocale,
  setLocale as changeGmpLocale,
  onLanguageChange,
  FALLBACK_LANGUAGE,
} from 'gmp/locale/lang';
import useGmp from 'web/hooks/useGmp';

interface LanguageContextProps {
  language: string;
  setLanguage: (lang: string) => Promise<void>;
}

interface LanguageProviderProps {
  children: React.ReactNode;
}

const SETTING_ID_LOCALE = '6765549a-934e-11e3-b358-406186ea4fc5';

export const LanguageContext = createContext<LanguageContextProps>({
  language: '',
  setLanguage: async () => {},
});

/**
 * LanguageProvider component that provides the current language and a function
 * to update it to its children via context. It listens for language changes and
 * updates the context accordingly.
 *
 * The language is stored in the session and saved as a user setting in GMP.
 */
const LanguageProvider = ({children}: LanguageProviderProps) => {
  const gmp = useGmp();
  const {session} = gmp;
  // Suricatoos: before the first detection the texts on screen are the keys
  // (English), so the state starts as English: the detected language (pt-BR
  // by default) is then a change, and everything renders again translated.
  const [languageState, setLanguageState] = useState<string>(
    getLocale() ?? FALLBACK_LANGUAGE,
  );

  const handleLanguageChange = useCallback(
    (newLang: string, initial = false) => {
      setLanguageState(currentLang => {
        if (currentLang !== newLang) {
          // Explicitly set date locale
          setDateLocale(newLang);

          // Suricatoos: the language detected at start (the browser's, or the
          // default pt-BR) is shown, not kept as the choice of the user: neither
          // saved as the setting nor stored in the session. The session writes
          // it to localStorage.locale, which the detector reads first on the
          // next visit, so the language of the browser of today would stay
          // after the browser changes.
          if (!initial) {
            // store language in the session
            session.setLocale(newLang);

            void (async () => {
              try {
                await gmp.user.saveSetting(SETTING_ID_LOCALE, newLang);
              } catch (error) {
                console.error('Error saving language setting:', error);
              }
            })();
          }

          return newLang;
        }
        return currentLang;
      });
    },
    [gmp, session],
  );

  useEffect(() => {
    const unsubscribe = onLanguageChange(handleLanguageChange);

    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, [handleLanguageChange]);

  const setLanguage = useCallback(
    async (newLang: string) => {
      // Suricatoos: the language that is shown may only have been detected (the
      // browser's, or the default), which is not kept in the session. Choosing it
      // is then a choice of the user and is saved, so the language stops following
      // the browser. When the session already has it (the choice of the user),
      // choosing it again does nothing.
      const changes = newLang !== languageState;
      if (changes || session.locale !== newLang) {
        if (changes) {
          // Set locale in gmp
          changeGmpLocale(newLang);

          // Explicitly set date locale
          setDateLocale(newLang);
        }

        // store language in the session
        session.setLocale(newLang);

        // Save the setting permanently
        await gmp.user.saveSetting(SETTING_ID_LOCALE, newLang);
      }
    },
    [gmp, session, languageState],
  );

  const value = useMemo(
    () => ({
      language: languageState,
      setLanguage,
    }),
    [languageState, setLanguage],
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
};

export default LanguageProvider;
