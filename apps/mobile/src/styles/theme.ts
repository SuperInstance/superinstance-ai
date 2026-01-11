/**
 * Theme Configuration for StudyLoG.AI Mobile App
 * Supports light/dark mode with color tokens
 */

import { StyleSheet, DimensionValue } from 'react-native';

// Color palette
export const Colors = {
  // Primary brand colors
  primary: {
    50: '#E3F2FD',
    100: '#BBDEFB',
    200: '#90CAF9',
    300: '#64B5F6',
    400: '#42A5F5',
    500: '#2196F3',
    600: '#1E88E5',
    700: '#1976D2',
    800: '#1565C0',
    900: '#0D47A1',
  },

  // Secondary brand colors
  secondary: {
    50: '#F3E5F5',
    100: '#E1BEE7',
    200: '#CE93D8',
    300: '#BA68C8',
    400: '#AB47BC',
    500: '#9C27B0',
    600: '#8E24AA',
    700: '#7B1FA2',
    800: '#6A1B9A',
    900: '#4A148C',
  },

  // Accent colors for different learning stages
  accent: {
    cognitiveMill: '#FF6B6B',    // Red for Cognitive Mill
    intelligenceRanch: '#4ECDC4', // Teal for Intelligence Ranch
    sitkaSound: '#45B7D1',        // Blue for Sitka Sound
    digitalTwins: '#96CEB4',      // Green for Digital Twins
    success: '#51CF66',
    warning: '#FFD43B',
    error: '#FF6B6B',
    info: '#339AF0',
  },

  // Neutral colors
  gray: {
    50: '#F8F9FA',
    100: '#F1F3F5',
    200: '#E9ECEF',
    300: '#DEE2E6',
    400: '#CED4DA',
    500: '#ADB5BD',
    600: '#868E96',
    700: '#495057',
    800: '#343A40',
    900: '#212529',
  },

  // Semantic colors
  semantic: {
    success: '#22C55E',
    warning: '#F59E0B',
    error: '#EF4444',
    info: '#3B82F6',
  },
};

// Base theme interface
export interface Theme {
  mode: 'light' | 'dark';
  colors: typeof Colors.light;
  spacing: typeof Spacing;
  typography: typeof Typography;
  borderRadius: typeof BorderRadius;
  shadows: typeof Shadows;
}

// Spacing scale (4px base unit)
export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
  xxxl: 64,
} as const;

// Typography scale
export const Typography = {
  // Font families
  fontFamily: {
    regular: 'System',
    medium: 'System',
    semibold: 'System',
    bold: 'System',
  },

  // Font sizes
  fontSize: {
    xs: 10,
    sm: 12,
    base: 14,
    lg: 16,
    xl: 18,
    '2xl': 20,
    '3xl': 24,
    '4xl': 30,
    '5xl': 36,
  },

  // Line heights
  lineHeight: {
    tight: 1.2,
    normal: 1.5,
    relaxed: 1.75,
  },

  // Font weights
  fontWeight: {
    regular: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
  },
} as const;

// Border radius scale
export const BorderRadius = {
  sm: 4,
  md: 8,
  lg: 12,
  xl: 16,
  full: 9999,
} as const;

// Shadow definitions
export const Shadows = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  xl: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 8,
  },
} as const;

// Light theme colors
const lightColors = {
  background: {
    primary: '#FFFFFF',
    secondary: '#F8F9FA',
    tertiary: '#F1F3F5',
    inverse: '#212529',
  },

  text: {
    primary: '#212529',
    secondary: '#495057',
    tertiary: '#868E96',
    inverse: '#FFFFFF',
    disabled: '#ADB5BD',
  },

  border: {
    default: '#DEE2E6',
    focus: '#2196F3',
    error: '#EF4444',
    success: '#22C55E',
  },

  overlay: {
    default: 'rgba(0, 0, 0, 0.5)',
    light: 'rgba(0, 0, 0, 0.25)',
    dark: 'rgba(0, 0, 0, 0.75)',
  },
};

// Dark theme colors
const darkColors = {
  background: {
    primary: '#121212',
    secondary: '#1E1E1E',
    tertiary: '#2D2D2D',
    inverse: '#FFFFFF',
  },

  text: {
    primary: '#FFFFFF',
    secondary: '#E9ECEF',
    tertiary: '#ADB5BD',
    inverse: '#212529',
    disabled: '#495057',
  },

  border: {
    default: '#343A40',
    focus: '#64B5F6',
    error: '#FF6B6B',
    success: '#51CF66',
  },

  overlay: {
    default: 'rgba(0, 0, 0, 0.75)',
    light: 'rgba(0, 0, 0, 0.5)',
    dark: 'rgba(0, 0, 0, 0.9)',
  },
};

// Complete theme definitions
export const lightTheme: Theme = {
  mode: 'light',
  colors: {
    ...Colors,
    ...lightColors,
  },
  spacing: Spacing,
  typography: Typography,
  borderRadius: BorderRadius,
  shadows: Shadows,
};

export const darkTheme: Theme = {
  mode: 'dark',
  colors: {
    ...Colors,
    ...darkColors,
  },
  spacing: Spacing,
  typography: Typography,
  borderRadius: BorderRadius,
  shadows: Shadows,
};

// Theme context type
export interface ThemeContextType {
  theme: Theme;
  isDark: boolean;
  toggleTheme: () => void;
  setTheme: (mode: 'light' | 'dark' | 'auto') => void;
}

// Helper function to get themed value
export function getThemedValue<T>(
  theme: Theme,
  lightValue: T,
  darkValue: T
): T {
  return theme.mode === 'dark' ? darkValue : lightValue;
}

// Helper function to create themed style
export function createThemedStyle<T extends StyleSheet.NamedStyles<T>>(
  styleFn: (theme: Theme) => T
): (theme: Theme) => T {
  return styleFn;
}

export default {
  Colors,
  Spacing,
  Typography,
  BorderRadius,
  Shadows,
  lightTheme,
  darkTheme,
};
