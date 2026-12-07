/* SPDX-FileCopyrightText: 2026 Greenbone AG
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {useMantineColorScheme} from '@mantine/core';
import {applyThemeCss} from 'web/themes/css';
import {
  BUILT_IN_THEMES,
  DEFAULT_THEME_ID,
  type BuiltInTheme,
} from 'web/themes/palettes';
import {
  findTheme,
  saveThemeState,
  type CustomTheme,
  type ThemeState,
} from 'web/themes/storage';

interface ThemeStateValue {
  state: ThemeState;
  activeTheme: BuiltInTheme | undefined;
  builtIns: typeof BUILT_IN_THEMES;
  selectTheme: (id: string) => void;
  saveCustom: (theme: CustomTheme) => void;
  deleteCustom: (id: string) => void;
  previewTheme: (theme: BuiltInTheme | undefined) => void;
}

const ThemeStateContext = createContext<ThemeStateValue | undefined>(undefined);

export function ThemeStateProvider({
  initialState,
  children,
}: {
  initialState: ThemeState;
  children: ReactNode;
}) {
  const [state, setState] = useState(initialState);
  const {setColorScheme} = useMantineColorScheme();
  const activeTheme = findTheme(state, state.activeId);
  const previewTheme = useCallback(
    (theme: BuiltInTheme | undefined) => {
      const selected = theme ?? findTheme(state, state.activeId);
      applyThemeCss(selected);
      setColorScheme(selected?.scheme ?? 'light');
    },
    [state, setColorScheme],
  );

  useEffect(() => {
    const theme = findTheme(state, state.activeId);
    applyThemeCss(theme);
    setColorScheme(theme?.scheme ?? 'light');
  }, [state, setColorScheme]);

  useEffect(() => saveThemeState(state), [state]);

  return (
    <ThemeStateContext.Provider
      value={{
        state,
        activeTheme,
        builtIns: BUILT_IN_THEMES,
        selectTheme: id => setState(previous => ({...previous, activeId: id})),
        saveCustom: theme =>
          setState(previous => ({
            ...previous,
            custom: [
              ...previous.custom.filter(item => item.id !== theme.id),
              theme,
            ],
          })),
        deleteCustom: id =>
          setState(previous => ({
            ...previous,
            custom: previous.custom.filter(item => item.id !== id),
            activeId:
              previous.activeId === id ? DEFAULT_THEME_ID : previous.activeId,
          })),
        previewTheme,
      }}
    >
      {children}
    </ThemeStateContext.Provider>
  );
}

export function useThemeState(): ThemeStateValue {
  const context = useContext(ThemeStateContext);
  if (!context) throw new Error('useThemeState requires ThemeStateProvider');
  return context;
}
