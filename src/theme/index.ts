import {
  MD3DarkTheme,
  MD3LightTheme,
  adaptNavigationTheme,
} from 'react-native-paper';
import {
  DarkTheme as NavigationDarkTheme,
  DefaultTheme as NavigationDefaultTheme,
} from '@react-navigation/native';

// ─────────────────────────────────────────────
// Paleta de colores "Puesto Luna" - Temática cálida de postres
// Generada con Material Theme Builder
// ─────────────────────────────────────────────

const customLightColors = {
  primary: '#8B5E3C',           // Marrón chocolate cálido
  onPrimary: '#FFFFFF',
  primaryContainer: '#FFDCC2',  // Marrón suave
  onPrimaryContainer: '#321300',
  secondary: '#755846',         // Marrón tostado
  onSecondary: '#FFFFFF',
  secondaryContainer: '#FFDCC2',
  onSecondaryContainer: '#2B1709',
  tertiary: '#616033',          // Verde oliva (contraste)
  onTertiary: '#FFFFFF',
  tertiaryContainer: '#E7E5AB',
  onTertiaryContainer: '#1D1D00',
  error: '#BA1A1A',
  onError: '#FFFFFF',
  errorContainer: '#FFDAD6',
  onErrorContainer: '#410002',
  background: '#FFF8F5',        // Crema suave
  onBackground: '#211A15',
  surface: '#FFF8F5',
  onSurface: '#211A15',
  surfaceVariant: '#F3DED2',
  onSurfaceVariant: '#52443B',
  outline: '#85746A',
  outlineVariant: '#D7C3B7',
  inverseSurface: '#372F29',
  inverseOnSurface: '#FDEDE4',
  inversePrimary: '#FFB77C',
  elevation: {
    level0: 'transparent',
    level1: '#FBF1EA',
    level2: '#F8ECE2',
    level3: '#F5E7DA',
    level4: '#F4E5D7',
    level5: '#F2E1D1',
  },
  surfaceDisabled: 'rgba(33, 26, 21, 0.12)',
  onSurfaceDisabled: 'rgba(33, 26, 21, 0.38)',
  backdrop: 'rgba(59, 46, 37, 0.4)',
};

const customDarkColors = {
  primary: '#FFB77C',           // Naranja cálido
  onPrimary: '#000000',
  primaryContainer: '#6C3F17',  // Marrón medio
  onPrimaryContainer: '#FFDCC2',
  secondary: '#E5BFA8',         // Rosa salmón
  onSecondary: '#000000',
  secondaryContainer: '#5C4130',
  onSecondaryContainer: '#FFDCC2',
  tertiary: '#CBC991',          // Verde oliva claro
  onTertiary: '#000000',
  tertiaryContainer: '#4A491E',
  onTertiaryContainer: '#E7E5AB',
  error: '#FFB4AB',
  onError: '#000000',
  errorContainer: '#93000A',
  onErrorContainer: '#FFDAD6',
  background: '#000000',        // Negro puro para OLED
  onBackground: '#F0DFD5',
  surface: '#000000',           // Negro puro para OLED
  onSurface: '#F0DFD5',
  surfaceVariant: '#1A120D',
  onSurfaceVariant: '#D7C3B7',
  outline: '#9F8D82',
  outlineVariant: '#52443B',
  inverseSurface: '#F0DFD5',
  inverseOnSurface: '#372F29',
  inversePrimary: '#8B5E3C',
  elevation: {
    level0: 'transparent',
    level1: '#0A0806',
    level2: '#100C0A',
    level3: '#16100E',
    level4: '#1C1410',
    level5: '#221A16',
  },
  surfaceDisabled: 'rgba(240, 223, 213, 0.12)',
  onSurfaceDisabled: 'rgba(240, 223, 213, 0.38)',
  backdrop: 'rgba(0, 0, 0, 0.6)',
};

const customHighContrastColors = {
  primary: '#FF6D00',           // Naranja brillante saturado
  onPrimary: '#000000',
  primaryContainer: '#FFAB40',  // Naranja claro saturado
  onPrimaryContainer: '#000000',
  secondary: '#000000',         // Negro puro para máximo contraste
  onSecondary: '#FFFFFF',
  secondaryContainer: '#E0E0E0',
  onSecondaryContainer: '#000000',
  tertiary: '#FF6D00',
  onTertiary: '#000000',
  tertiaryContainer: '#FFAB40',
  onTertiaryContainer: '#000000',
  error: '#D50000',
  onError: '#FFFFFF',
  errorContainer: '#FFCDD2',
  onErrorContainer: '#000000',
  background: '#FFFFFF',        // Blanco puro
  onBackground: '#000000',
  surface: '#FFFFFF',
  onSurface: '#000000',
  surfaceVariant: '#F5F5F5',
  onSurfaceVariant: '#000000',
  outline: '#424242',
  outlineVariant: '#9E9E9E',
  inverseSurface: '#000000',
  inverseOnSurface: '#FFFFFF',
  inversePrimary: '#FF6D00',
  elevation: {
    level0: 'transparent',
    level1: '#FAFAFA',
    level2: '#F5F5F5',
    level3: '#EEEEEE',
    level4: '#E0E0E0',
    level5: '#BDBDBD',
  },
  surfaceDisabled: 'rgba(0, 0, 0, 0.12)',
  onSurfaceDisabled: 'rgba(0, 0, 0, 0.38)',
  backdrop: 'rgba(0, 0, 0, 0.5)',
};

// ── Temas Paper (Material Design 3) ──

export const paperLightTheme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    ...customLightColors,
  },
};

export const paperDarkTheme = {
  ...MD3DarkTheme,
  colors: {
    ...MD3DarkTheme.colors,
    ...customDarkColors,
  },
};

export const paperHighContrastTheme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    ...customHighContrastColors,
  },
};

// ── Temas de Navegación adaptados a Paper ──

const { LightTheme: navLight, DarkTheme: navDark } = adaptNavigationTheme({
  reactNavigationLight: NavigationDefaultTheme,
  reactNavigationDark: NavigationDarkTheme,
  materialLight: paperLightTheme,
  materialDark: paperDarkTheme,
});

export const navigationLightTheme = navLight;
export const navigationDarkTheme = navDark;

export const navigationHighContrastTheme = {
  ...navigationLightTheme,
  colors: {
    ...navigationLightTheme.colors,
    primary: customHighContrastColors.primary,
    background: customHighContrastColors.background,
    card: customHighContrastColors.surface,
    text: customHighContrastColors.onSurface,
    border: customHighContrastColors.outline,
    notification: customHighContrastColors.error,
  },
};

// ── Colores de las categorías (para uso rápido en la UI) ──

export const categoryColors: Record<string, string> = {
  Crepes: '#F4A261',
  Helados: '#90CAF9',
  Batidos: '#CE93D8',
  Bebidas: '#64B5F6',
  Sandwiches: '#A5D6A7',
  Otros: '#B0BEC5',
  Extras: '#A5D6A7',
};

// ── Tipos ──

export type AppTheme = typeof paperLightTheme;
