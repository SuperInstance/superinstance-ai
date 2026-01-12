/**
 * SuperInstance.AI - Tailwind CSS Configuration
 *
 * Extends Tailwind with SuperInstance design tokens for seamless
 * integration with the design system.
 *
 * ## Usage
 *
 * In your tailwind.config.js:
 *
 * ```js
 * import { superInstancePreset } from '@superinstance/design-tokens/tailwind';
 *
 * export default {
 *   content: ['./src/**/*.{js,ts,jsx,tsx}'],
 *   presets: [superInstancePreset],
 *   // Add your custom extensions here
 * };
 * ```
 *
 * Or use individual modules:
 *
 * ```js
 * import { tailwindColors, tailwindSpacing, tailwindTheme } from '@superinstance/design-tokens/tailwind';
 *
 * export default {
 *   theme: {
 *     ...tailwindTheme,
 *     // Your custom theme extensions
 *   },
 * };
 * ```
 *
 * @module design-tokens/tailwind
 */

import { colors, spacing, borderRadius, typography, shadows, zIndex, breakpoints, duration, easing } from './index';

type Colors = typeof colors;
type Spacing = typeof spacing;

/**
 * Flatten nested color objects for Tailwind compatibility.
 *
 * Tailwind expects flat color objects (e.g., 'cognitive-primary' rather than
 * nested 'cognitive.primary'). This function recursively flattens the
 * color structure while preserving all color values.
 *
 * @param obj - Nested color object
 * @param prefix - Current key prefix (used internally for recursion)
 * @returns Flat color object with hyphenated keys
 *
 * @example
 * ```typescript
 * flattenColors(colors.cognitive);
 * // Returns: { 'cognitive-primary': '#6C5CE7', 'cognitive-secondary': '#A29BFE', ... }
 * ```
 */
function flattenColors(obj: Record<string, any>, prefix = ''): Record<string, string> {
  const result: Record<string, string> = {};

  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}-${key}` : key;

    // Recursively flatten nested objects
    if (typeof value === 'object' && value !== null && !('r' in value && 'g' in value && 'b' in value)) {
      Object.assign(result, flattenColors(value, fullKey));
    } else if (typeof value === 'string') {
      result[fullKey] = value;
    }
  }

  return result;
}

/**
 * Flatten spacing values for Tailwind compatibility.
 *
 * Converts numeric spacing values to pixel strings for Tailwind.
 *
 * @param obj - Spacing object with numeric values
 * @returns Spacing object with pixel string values
 *
 * @example
 * ```typescript
 * flattenSpacing(spacing);
 * // Returns: { '0': '0px', '1': '4px', '2': '8px', ... }
 * ```
 */
function flattenSpacing(obj: Spacing): Record<string, string> {
  const result: Record<string, string> = {};

  for (const [key, value] of Object.entries(obj)) {
    result[key] = typeof value === 'number' ? `${value}px` : value;
  }

  return result;
}

/** Flattened color tokens for Tailwind */
export const tailwindColors = flattenColors(colors);

/** Flattened spacing tokens for Tailwind */
export const tailwindSpacing = flattenSpacing(spacing);

/**
 * Complete Tailwind theme extension.
 *
 * Contains all design tokens formatted for Tailwind's theme configuration.
 * Includes custom animations and keyframes for SuperInstance-specific effects.
 *
 * @example
 * ```typescript
 * // tailwind.config.js
 * import { tailwindTheme } from '@superinstance/design-tokens/tailwind';
 *
 * export default {
 *   theme: tailwindTheme,
 * };
 * ```
 */
export const tailwindTheme = {
  colors: tailwindColors,
  spacing: tailwindSpacing,
  borderRadius: borderRadius,
  fontSize: typography.fontSize,
  fontFamily: typography.fontFamily,
  fontWeight: typography.fontWeight,
  lineHeight: typography.lineHeight,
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
      // Gentle floating animation for elements
      float: {
        '0%, 100%': { transform: 'translateY(0px)' },
        '50%': { transform: 'translateY(-10px)' },
      },
      // Pulsing glow effect for emphasis
      glow: {
        '0%': { opacity: '0.5', filter: 'brightness(1)' },
        '100%': { opacity: '1', filter: 'brightness(1.2)' },
      },
      // Token appearance animation
      tokenFlow: {
        '0%': { transform: 'scale(0)', opacity: '0' },
        '50%': { transform: 'scale(1.2)', opacity: '1' },
        '100%': { transform: 'scale(1)', opacity: '1' },
      },
      // Attention-grabbing pulse
      attention: {
        '0%, 100%': { transform: 'scale(1)' },
        '50%': { transform: 'scale(1.05)' },
      },
    },
  },
};

/**
 * Tailwind config preset for SuperInstance design tokens.
 *
 * Use this as a preset in your tailwind.config.js to automatically
 * include all design tokens.
 *
 * @example
 * ```js
 * import { superInstancePreset } from '@superinstance/design-tokens/tailwind';
 *
 * export default {
 *   presets: [superInstancePreset],
 *   content: ['./src/**/*.{js,ts,jsx,tsx}'],
 * };
 * ```
 */
export const superInstancePreset = {
  theme: tailwindTheme,
};

export default tailwindTheme;
