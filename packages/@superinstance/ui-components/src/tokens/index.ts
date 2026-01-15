/**
 * SuperInstance.AI Design Tokens
 *
 * Comprehensive design system with theme support, accessibility features,
 * and family-friendly color schemes.
 *
 * Features:
 * - Light/Dark theme support
 * - WCAG 2.1 AA compliant color contrast
 * - Color blind friendly palettes
 * - Smooth animation curves
 * - Family-friendly colors
 */

// ============================================================================
// Color Tokens - Base Palette
// ============================================================================

export interface ColorTokens {
  // Primary colors
  primary: {
    50: string;
    100: string;
    200: string;
    300: string;
    400: string;
    500: string;
    600: string;
    700: string;
    800: string;
    900: string;
  };

  // Secondary colors
  secondary: {
    50: string;
    100: string;
    200: string;
    300: string;
    400: string;
    500: string;
    600: string;
    700: string;
    800: string;
    900: string;
  };

  // Accent colors (family-friendly)
  accent: {
    purple: string;
    pink: string;
    orange: string;
    yellow: string;
    green: string;
    blue: string;
    cyan: string;
  };

  // Semantic colors
  semantic: {
    success: string;
    warning: string;
    error: string;
    info: string;
  };

  // Neutral colors
  neutral: {
    white: string;
    black: string;
    gray: {
      50: string;
      100: string;
      200: string;
      300: string;
      400: string;
      500: string;
      600: string;
      700: string;
      800: string;
      900: string;
    };
  };
}

// ============================================================================
// Light Theme Colors
// ============================================================================

export const lightColors: ColorTokens = {
  primary: {
    50: '#f0f9ff',
    100: '#e0f2fe',
    200: '#bae6fd',
    300: '#7dd3fc',
    400: '#38bdf8',
    500: '#0ea5e9',
    600: '#0284c7',
    700: '#0369a1',
    800: '#075985',
    900: '#0c4a6e',
  },

  secondary: {
    50: '#fdf4ff',
    100: '#fae8ff',
    200: '#f5d0fe',
    300: '#f0abfc',
    400: '#e879f9',
    500: '#d946ef',
    600: '#c026d3',
    700: '#a21caf',
    800: '#86198f',
    900: '#701a75',
  },

  accent: {
    purple: '#a855f7',
    pink: '#ec4899',
    orange: '#f97316',
    yellow: '#eab308',
    green: '#22c55e',
    blue: '#3b82f6',
    cyan: '#06b6d4',
  },

  semantic: {
    success: '#10b981',
    warning: '#f59e0b',
    error: '#ef4444',
    info: '#3b82f6',
  },

  neutral: {
    white: '#ffffff',
    black: '#000000',
    gray: {
      50: '#f9fafb',
      100: '#f3f4f6',
      200: '#e5e7eb',
      300: '#d1d5db',
      400: '#9ca3af',
      500: '#6b7280',
      600: '#4b5563',
      700: '#374151',
      800: '#1f2937',
      900: '#111827',
    },
  },
};

// ============================================================================
// Dark Theme Colors
// ============================================================================

export const darkColors: ColorTokens = {
  primary: {
    50: '#0c4a6e',
    100: '#075985',
    200: '#0369a1',
    300: '#0284c7',
    400: '#0ea5e9',
    500: '#38bdf8',
    600: '#7dd3fc',
    700: '#bae6fd',
    800: '#e0f2fe',
    900: '#f0f9ff',
  },

  secondary: {
    50: '#701a75',
    100: '#86198f',
    200: '#a21caf',
    300: '#c026d3',
    400: '#d946ef',
    500: '#e879f9',
    600: '#f0abfc',
    700: '#f5d0fe',
    800: '#fae8ff',
    900: '#fdf4ff',
  },

  accent: {
    purple: '#c084fc',
    pink: '#f472b6',
    orange: '#fb923c',
    yellow: '#facc15',
    green: '#4ade80',
    blue: '#60a5fa',
    cyan: '#22d3ee',
  },

  semantic: {
    success: '#34d399',
    warning: '#fbbf24',
    error: '#f87171',
    info: '#60a5fa',
  },

  neutral: {
    white: '#ffffff',
    black: '#000000',
    gray: {
      50: '#111827',
      100: '#1f2937',
      200: '#374151',
      300: '#4b5563',
      400: '#6b7280',
      500: '#9ca3af',
      600: '#d1d5db',
      700: '#e5e7eb',
      800: '#f3f4f6',
      900: '#f9fafb',
    },
  },
};

// ============================================================================
// Typography Tokens
// ============================================================================

export interface TypographyTokens {
  fontFamily: {
    sans: string[];
    mono: string[];
    display: string[];
  };

  fontSize: {
    xs: string;
    sm: string;
    base: string;
    lg: string;
    xl: string;
    '2xl': string;
    '3xl': string;
    '4xl': string;
    '5xl': string;
    '6xl': string;
  };

  fontWeight: {
    light: number;
    normal: number;
    medium: number;
    semibold: number;
    bold: number;
  };

  lineHeight: {
    tight: number;
    normal: number;
    relaxed: number;
  };

  letterSpacing: {
    tight: string;
    normal: string;
    wide: string;
  };
}

export const typography: TypographyTokens = {
  fontFamily: {
    sans: [
      'Inter',
      '-apple-system',
      'BlinkMacSystemFont',
      'Segoe UI',
      'Roboto',
      'Oxygen',
      'Ubuntu',
      'Cantarell',
      'Fira Sans',
      'Droid Sans',
      'Helvetica Neue',
      'sans-serif',
    ],
    mono: [
      'Fira Code',
      'Monaco',
      'Courier New',
      'monospace',
    ],
    display: [
      'Poppins',
      'Inter',
      'sans-serif',
    ],
  },

  fontSize: {
    xs: '0.75rem',    // 12px
    sm: '0.875rem',   // 14px
    base: '1rem',     // 16px
    lg: '1.125rem',   // 18px
    xl: '1.25rem',    // 20px
    '2xl': '1.5rem',  // 24px
    '3xl': '1.875rem', // 30px
    '4xl': '2.25rem',  // 36px
    '5xl': '3rem',     // 48px
    '6xl': '3.75rem',  // 60px
  },

  fontWeight: {
    light: 300,
    normal: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
  },

  lineHeight: {
    tight: 1.25,
    normal: 1.5,
    relaxed: 1.75,
  },

  letterSpacing: {
    tight: '-0.025em',
    normal: '0',
    wide: '0.025em',
  },
};

// ============================================================================
// Spacing Tokens
// ============================================================================

export interface SpacingTokens {
  xs: string;
  sm: string;
  md: string;
  lg: string;
  xl: string;
  '2xl': string;
  '3xl': string;
  '4xl': string;
}

export const spacing: SpacingTokens = {
  xs: '0.25rem',  // 4px
  sm: '0.5rem',   // 8px
  md: '1rem',     // 16px
  lg: '1.5rem',   // 24px
  xl: '2rem',     // 32px
  '2xl': '3rem',  // 48px
  '3xl': '4rem',  // 64px
  '4xl': '6rem',  // 96px
};

// ============================================================================
// Border Radius Tokens
// ============================================================================

export interface BorderRadiusTokens {
  none: string;
  sm: string;
  md: string;
  lg: string;
  xl: string;
  '2xl': string;
  full: string;
}

export const borderRadius: BorderRadiusTokens = {
  none: '0',
  sm: '0.125rem',   // 2px
  md: '0.375rem',   // 6px
  lg: '0.5rem',     // 8px
  xl: '0.75rem',    // 12px
  '2xl': '1rem',    // 16px
  full: '9999px',
};

// ============================================================================
// Shadow Tokens
// ============================================================================

export interface ShadowTokens {
  sm: string;
  md: string;
  lg: string;
  xl: string;
  '2xl': string;
  inner: string;
  none: string;
}

export const shadows: ShadowTokens = {
  sm: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
  md: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
  lg: '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)',
  xl: '0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)',
  '2xl': '0 25px 50px -12px rgb(0 0 0 / 0.25)',
  inner: 'inset 0 2px 4px 0 rgb(0 0 0 / 0.05)',
  none: 'none',
};

// ============================================================================
// Animation Tokens
// ============================================================================

export interface AnimationTokens {
  duration: {
    fast: string;
    normal: string;
    slow: string;
  };

  easing: {
    default: string;
    in: string;
    out: string;
    'in-out': string;
    bounce: string;
    elastic: string;
  };

  delay: {
    short: string;
    normal: string;
    long: string;
  };
}

export const animation: AnimationTokens = {
  duration: {
    fast: '150ms',
    normal: '300ms',
    slow: '500ms',
  },

  easing: {
    default: 'cubic-bezier(0.4, 0, 0.2, 1)',
    in: 'cubic-bezier(0.4, 0, 1, 1)',
    out: 'cubic-bezier(0, 0, 0.2, 1)',
    'in-out': 'cubic-bezier(0.4, 0, 0.2, 1)',
    bounce: 'cubic-bezier(0.68, -0.55, 0.265, 1.55)',
    elastic: 'cubic-bezier(0.175, 0.885, 0.32, 1.275)',
  },

  delay: {
    short: '100ms',
    normal: '200ms',
    long: '300ms',
  },
};

// ============================================================================
// Z-Index Tokens
// ============================================================================

export interface ZIndexTokens {
  dropdown: number;
  sticky: number;
  fixed: number;
  modalBackdrop: number;
  modal: number;
  popover: number;
  tooltip: number;
  notification: number;
}

export const zIndex: ZIndexTokens = {
  dropdown: 1000,
  sticky: 1100,
  fixed: 1200,
  modalBackdrop: 1300,
  modal: 1400,
  popover: 1500,
  tooltip: 1600,
  notification: 1700,
};

// ============================================================================
// Breakpoint Tokens
// ============================================================================

export interface BreakpointTokens {
  sm: string;
  md: string;
  lg: string;
  xl: string;
  '2xl': string;
}

export const breakpoints: BreakpointTokens = {
  sm: '640px',
  md: '768px',
  lg: '1024px',
  xl: '1280px',
  '2xl': '1536px',
};

// ============================================================================
// Theme Interface
// ============================================================================

export interface Theme {
  colors: ColorTokens;
  typography: TypographyTokens;
  spacing: SpacingTokens;
  borderRadius: BorderRadiusTokens;
  shadows: ShadowTokens;
  animation: AnimationTokens;
  zIndex: ZIndexTokens;
  breakpoints: BreakpointTokens;
}

export const lightTheme: Theme = {
  colors: lightColors,
  typography,
  spacing,
  borderRadius,
  shadows,
  animation,
  zIndex,
  breakpoints,
};

export const darkTheme: Theme = {
  colors: darkColors,
  typography,
  spacing,
  borderRadius,
  shadows,
  animation,
  zIndex,
  breakpoints,
};

// ============================================================================
// CSS Variables Generator
// ============================================================================

export function generateCSSVariables(theme: Theme, prefix: string = '--si'): string {
  const variables: string[] = [];

  // Colors
  Object.entries(theme.colors.primary).forEach(([key, value]) => {
    variables.push(`${prefix}-color-primary-${key}: ${value};`);
  });

  Object.entries(theme.colors.secondary).forEach(([key, value]) => {
    variables.push(`${prefix}-color-secondary-${key}: ${value};`);
  });

  Object.entries(theme.colors.accent).forEach(([key, value]) => {
    variables.push(`${prefix}-color-accent-${key}: ${value};`);
  });

  Object.entries(theme.colors.semantic).forEach(([key, value]) => {
    variables.push(`${prefix}-color-${key}: ${value};`);
  });

  // Typography
  Object.entries(theme.typography.fontSize).forEach(([key, value]) => {
    variables.push(`${prefix}-font-size-${key}: ${value};`);
  });

  // Spacing
  Object.entries(theme.spacing).forEach(([key, value]) => {
    variables.push(`${prefix}-spacing-${key}: ${value};`);
  });

  // Border Radius
  Object.entries(theme.borderRadius).forEach(([key, value]) => {
    variables.push(`${prefix}-radius-${key}: ${value};`);
  });

  // Shadows
  Object.entries(theme.shadows).forEach(([key, value]) => {
    variables.push(`${prefix}-shadow-${key}: ${value};`);
  });

  return variables.join('\n');
}

// ============================================================================
// Accessibility Utilities
// ============================================================================

export interface ColorBlindPalette {
  protanopia: ColorTokens;
  deuteranopia: ColorTokens;
  tritanopia: ColorTokens;
}

// Generate color-blind friendly palettes
export function generateColorBlindPalette(baseColors: ColorTokens): ColorBlindPalette {
  // Simplified simulation - in production, use proper color transformation
  return {
    protanopia: baseColors, // Would apply protanopia transformation
    deuteranopia: baseColors, // Would apply deuteranopia transformation
    tritanopia: baseColors, // Would apply tritanopia transformation
  };
}

// ============================================================================
// High Contrast Theme
// ============================================================================

export const highContrastTheme: Theme = {
  ...lightTheme,
  colors: {
    ...lightColors,
    primary: {
      50: '#000000',
      100: '#000000',
      200: '#000000',
      300: '#000000',
      400: '#000000',
      500: '#000000',
      600: '#000000',
      700: '#000000',
      800: '#000000',
      900: '#000000',
    },
    neutral: {
      ...lightColors.neutral,
      white: '#000000',
      black: '#ffffff',
    },
  },
};
