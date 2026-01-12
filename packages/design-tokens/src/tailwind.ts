/**
 * SuperInstance.AI - Tailwind CSS Configuration
 *
 * Extends Tailwind with SuperInstance design tokens.
 */

import { colors, spacing, borderRadius, fontSize, fontFamily, fontWeight, lineHeight, shadows, zIndex, breakpoints, duration, easing } from './index';

type Colors = typeof colors;
type Spacing = typeof spacing;

/**
 * Flatten nested color objects for Tailwind
 */
function flattenColors(obj: Record<string, any>, prefix = ''): Record<string, string> {
  const result: Record<string, string> = {};

  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}-${key}` : key;

    if (typeof value === 'object' && value !== null && !('r' in value && 'g' in value && 'b' in value)) {
      Object.assign(result, flattenColors(value, fullKey));
    } else if (typeof value === 'string') {
      result[fullKey] = value;
    }
  }

  return result;
}

/**
 * Flatten spacing for Tailwind
 */
function flattenSpacing(obj: Spacing): Record<string, string> {
  const result: Record<string, string> = {};

  for (const [key, value] of Object.entries(obj)) {
    result[key] = typeof value === 'number' ? `${value}px` : value;
  }

  return result;
}

/** Flattened color tokens */
export const tailwindColors = flattenColors(colors);

/** Flattened spacing tokens */
export const tailwindSpacing = flattenSpacing(spacing);

/** Complete Tailwind theme extension */
export const tailwindTheme = {
  colors: tailwindColors,
  spacing: tailwindSpacing,
  borderRadius: borderRadius,
  fontSize: fontSize,
  fontFamily: fontFamily,
  fontWeight: fontWeight,
  lineHeight: lineHeight,
  boxShadow: shadows,
  zIndex: zIndex,
  screens: breakpoints,
  transitionDuration: {
    instant: '0ms',
    fast: '150ms',
    normal: '300ms',
    slow: '500ms',
    slower: '1000ms',
  },
  transitionTimingFunction: easing,
  extend: {
    // Custom utilities for SuperInstance-specific needs
    animation: {
      'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      'float': 'float 3s ease-in-out infinite',
      'glow': 'glow 2s ease-in-out infinite alternate',
      'token-flow': 'tokenFlow 1s ease-out',
      'attention': 'attention 1.5s ease-in-out infinite',
    },
    keyframes: {
      float: {
        '0%, 100%': { transform: 'translateY(0px)' },
        '50%': { transform: 'translateY(-10px)' },
      },
      glow: {
        '0%': { opacity: '0.5', filter: 'brightness(1)' },
        '100%': { opacity: '1', filter: 'brightness(1.2)' },
      },
      tokenFlow: {
        '0%': { transform: 'scale(0)', opacity: '0' },
        '50%': { transform: 'scale(1.2)', opacity: '1' },
        '100%': { transform: 'scale(1)', opacity: '1' },
      },
      attention: {
        '0%, 100%': { transform: 'scale(1)' },
        '50%': { transform: 'scale(1.05)' },
      },
    },
  },
};

/** Tailwind config preset */
export const superInstancePreset = {
  theme: tailwindTheme,
};

export default tailwindTheme;
