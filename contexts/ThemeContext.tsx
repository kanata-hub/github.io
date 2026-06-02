import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { THEMES, THEME_NAMES } from '../constants/themes';
import type { AppTheme, ThemeName } from '../constants/themes';
import { getSetting, setSetting } from '../db/settings';

type ThemeContextValue = {
  theme: AppTheme;
  themeName: ThemeName;
  setThemeName: (name: ThemeName) => void;
};

const ThemeContext = createContext<ThemeContextValue>({
  theme: THEMES.vitamin,
  themeName: 'vitamin',
  setThemeName: () => {},
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [themeName, setThemeNameState] = useState<ThemeName>('vitamin');

  useEffect(() => {
    getSetting('theme_name').then((saved) => {
      if (saved && THEME_NAMES.includes(saved as ThemeName)) {
        setThemeNameState(saved as ThemeName);
      }
    });
  }, []);

  function setThemeName(name: ThemeName) {
    setThemeNameState(name);
    setSetting('theme_name', name).catch(() => {});
  }

  return (
    <ThemeContext.Provider value={{ theme: THEMES[themeName], themeName, setThemeName }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
