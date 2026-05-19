import React, { createContext, useContext, useState, useCallback, type ReactNode } from 'react';

export type AppThemeMode = 'light' | 'dark' | 'system';

type ThemeContextType = {
  themeMode: AppThemeMode;
  setThemeMode: (mode: AppThemeMode) => void;
  toggleTheme: () => void;
  isDark: boolean;
};

const ThemeContext = createContext<ThemeContextType>({
  themeMode: 'system',
  setThemeMode: () => {},
  toggleTheme: () => {},
  isDark: false,
});

export function useAppTheme() {
  return useContext(ThemeContext);
}

type ThemeProviderProps = {
  children: ReactNode;
  systemColorScheme: 'light' | 'dark' | null;
};

export function ThemeProvider({ children, systemColorScheme }: ThemeProviderProps) {
  const [themeMode, setThemeMode] = useState<AppThemeMode>('system');

  const isDark = themeMode === 'dark' || (themeMode === 'system' && systemColorScheme === 'dark');

  const toggleTheme = useCallback(() => {
    setThemeMode((prev) => {
      if (prev === 'system') return systemColorScheme === 'dark' ? 'light' : 'dark';
      return prev === 'dark' ? 'light' : 'dark';
    });
  }, [systemColorScheme]);

  return (
    <ThemeContext.Provider value={{ themeMode, setThemeMode, toggleTheme, isDark }}>
      {children}
    </ThemeContext.Provider>
  );
}
