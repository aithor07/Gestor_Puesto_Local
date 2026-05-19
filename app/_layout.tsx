import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';
import { PaperProvider } from 'react-native-paper';
import { ThemeProvider } from '@react-navigation/native';
import 'react-native-reanimated';

import { DatabaseProvider } from '@/src/db';
import {
  paperLightTheme,
  paperDarkTheme,
  navigationLightTheme,
  navigationDarkTheme,
  paperHighContrastTheme,
  navigationHighContrastTheme,
} from '@/src/theme';
import { HighContrastProvider, useHighContrast } from '@/src/context/HighContrastContext';
import { ThemeProvider as AppThemeProvider, useAppTheme } from '@/src/context/ThemeContext';

function ThemeWrapper({ children }: { children: React.ReactNode }) {
  const colorScheme = useColorScheme();
  const { themeMode, isDark } = useAppTheme();
  const { isHighContrast } = useHighContrast();

  const paperTheme = isHighContrast
    ? paperHighContrastTheme
    : isDark
      ? paperDarkTheme
      : paperLightTheme;

  const navTheme = isHighContrast
    ? navigationHighContrastTheme
    : isDark
      ? navigationDarkTheme
      : navigationLightTheme;

  return (
    <PaperProvider theme={paperTheme}>
      <ThemeProvider value={navTheme}>
        {children}
      </ThemeProvider>
    </PaperProvider>
  );
}

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <HighContrastProvider>
      <AppThemeProvider systemColorScheme={colorScheme ?? null}>
        <ThemeWrapper>
          <DatabaseProvider>
            <Stack>
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen
                name="modal"
                options={{ presentation: 'modal', title: 'Modal' }}
              />
            </Stack>
            <StatusBar style="auto" />
          </DatabaseProvider>
        </ThemeWrapper>
      </AppThemeProvider>
    </HighContrastProvider>
  );
}
