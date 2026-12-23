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
  DEFAULT_LANGUAGE,
} from 'gmp/locale/lang';
import logger from 'gmp/log';
import useGmp from 'web/hooks/useGmp';

interface LanguageContextProps {
  language: string;
  setLanguage: (lang: string) => Promise<void>;
}

interface LanguageProviderProps {
  children: React.ReactNode;
}

const log = logger.getLogger('web.languageprovider');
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
  const [languageState, setLanguageState] = useState<string>(
    getLocale() ?? DEFAULT_LANGUAGE,
  );

  const handleLanguageChange = useCallback(
    (newLang: string) => {
      setLanguageState(currentLang => {
        if (currentLang !== newLang) {
          // Explicitly set date locale
          setDateLocale(newLang);

          // store language in the session
          session.setLocale(newLang);

          void (async () => {
            try {
              await gmp.user.saveSetting(SETTING_ID_LOCALE, newLang);
            } catch (error) {
              log.error('Error saving language setting:', error);
            }
          })();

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
      if (newLang !== languageState) {
        // Set locale in gmp
        changeGmpLocale(newLang);

        // Explicitly set date locale
        setDateLocale(newLang);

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
