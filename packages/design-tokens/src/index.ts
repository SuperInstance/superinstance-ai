/**
 * SuperInstance.AI - Design Tokens
 *
 * Central design system tokens used across all products and platforms.
 * Supports the 3-tier progressive quality system (MicroVerse, Luanti, OpenRTS).
 *
 * @packageDocumentation
 *
 * ## Overview
 *
 * Design tokens are the visual design primitives of the SuperInstance platform.
 * They provide a single source of truth for:
 * - Colors (cognitive, learning, environment, token flow, agent types)
 * - Typography (fonts, sizes, weights, line heights)
 * - Spacing (4px base unit scale)
 * - Border radius, shadows, animations
 * - Z-index layers, breakpoints
 * - Platform-specific specifications
 *
 * ## 3-Tier Progressive Quality System
 *
 * The tokens support three visual quality targets:
 *
 * 1. **MicroVerse** - 2D pixel art for mobile/tablet
 *    - Base resolution: 480x270
 *    - Target FPS: 30
 *    - Sprite sizes: 8-48px
 *
 * 2. **Luanti** - Voxel 3D for desktop
 *    - Max agents: 500
 *    - Target FPS: 60
 *    - Voxel-based rendering
 *
 * 3. **OpenRTS** - Cinematic 3D for RTX systems
 *    - Max agents: 10,000
 *    - Target FPS: 60-120
 *    - Full RTX support
 *
 * ## Usage
 *
 * ```typescript
 * import { colors, spacing, typography, cssVars } from '@superinstance/design-tokens';
 *
 * // Access tokens
 * const primaryColor = colors.cognitive.primary;
 * const mediumSpacing = spacing[4]; // 16px
 *
 * // Generate CSS custom properties
 * document.head.appendChild(
 *   document.createElement('style')
 * ).textContent = cssVars();
 * ```
 *
 * @module design-tokens
 * @version 1.0.0
 */

// =============================================================================
// COLOR PALETTE - StudyLoG.AI Core Colors
// =============================================================================

/**
 * Color palette for the SuperInstance platform.
 *
 * Colors are organized into semantic categories:
 * - **cognitive**: AI processing colors (purple spectrum)
 * - **learning**: Knowledge and progress colors (teal/gold/orange)
 * - **environment**: UI and environmental colors
 * - **tokens**: Token flow visualization colors
 * - **agents**: Agent biological type colors
 *
 * @example
 * ```typescript
 * import { colors } from '@superinstance/design-tokens';
 *
 * const aiPrimary = colors.cognitive.primary; // '#6C5CE7'
 * const successGreen = colors.environment.success; // '#00B894'
 * const tokenNeutral = colors.tokens.neutral; // '#74B9FF'
 * ```
 */
export const colors = {
  // Primary System Colors
  cognitive: {
    primary: '#6C5CE7',    // Purple - AI processing
    secondary: '#A29BFE',  // Light purple - AI attention
    accent: '#FD79A8',      // Pink - Neural activation
    dark: '#4834D4',       // Dark purple - Deep processing
  },

  // Learning Progress Colors
  learning: {
    primary: '#00B894',    // Teal - Knowledge/skill
    secondary: '#55EFC4',  // Light teal - Progress
    accent: '#FDCB6E',      // Gold - Achievement
    mastery: '#E17055',    // Orange - Mastery level
  },

  // Environment Colors
  environment: {
    background: '#2D3436',  // Dark slate - Canvas
    surface: '#636E72',     // Gray - Interactive surfaces
    highlight: '#DFE6E9',   // Off-white - UI elements
    border: '#B2BEC3',      // Light gray - Borders
    danger: '#D63031',      // Red - Errors/threats
    warning: '#FDCB6E',     // Orange - Warnings
    success: '#00B894',     // Green - Success states
    info: '#74B9FF',        // Blue - Information
  },

  // Token Flow Visualization (Cognitive Mill)
  tokens: {
    neutral: '#74B9FF',     // Blue - Input tokens
    attention: '#E17055',   // Orange - High attention
    output: '#00CEC9',      // Cyan - Generated tokens
    special: '#E84393',     // Magenta - Special tokens
    suppressed: '#636E72',  // Gray - Low attention
  },

  // Agent Biological Types
  agents: {
    zooplankton: '#74B9FF', // Blue - Token level
    herring: '#00CEC9',     // Cyan - Vector swarm
    deckhand: '#55EFC4',    // Teal - SLM + LoRA
    captain: '#FDCB6E',     // Gold - Director
    whale: '#6C5CE7',       // Purple - Orchestrator
    fleet: '#E84393',       // Pink - A2A Network
    dog: '#E17055',         // Orange - LoRA Adapter
  },
} as const;

// =============================================================================
// TYPOGRAPHY
// =============================================================================

/**
 * Typography tokens for the design system.
 *
 * Includes font families, sizes, weights, and line heights optimized
 * for each platform tier.
 *
 * @example
 * ```typescript
 * import { typography } from '@superinstance/design-tokens';
 *
 * const fontStack = typography.fontFamily.primary;
 * const pixelFontSize = typography.fontSize.pixel.lg; // 16
 * const standardSize = typography.fontSize.standard.xl; // 24
 * ```
 */
export const typography = {
  /**
   * Font family stacks with fallbacks.
   *
   * - primary: Main UI font (Inter, system fonts)
   * - mono: Code and technical content (JetBrains Mono, Fira Code)
   * - pixel: Retro pixel art style (Press Start 2P, VT323)
   */
  fontFamily: {
    primary: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    mono: '"JetBrains Mono", "Fira Code", "Cascadia Code", monospace',
    pixel: '"Press Start 2P", "VT323", "Courier New", monospace',
  },

  /**
   * Font sizes for different contexts.
   *
   * - pixel: For MicroVerse retro aesthetic
   * - standard: For Luanti, OpenRTS, and web UI
   * - mono: For code display
   */
  fontSize: {
    // Pixel art font sizes (MicroVerse)
    pixel: {
      xs: 8,
      sm: 10,
      md: 12,
      lg: 16,
      xl: 20,
      '2xl': 24,
      '3xl': 32,
    },
    // Standard font sizes (Luanti, OpenRTS, Web)
    standard: {
      xs: 12,
      sm: 14,
      md: 16,
      lg: 18,
      xl: 24,
      '2xl': 32,
      '3xl': 40,
      '4xl': 48,
    },
    // Mono font for code/technical
    mono: {
      xs: 11,
      sm: 12,
      md: 13,
      lg: 14,
      xl: 16,
    },
  },

  /** Font weights for typography hierarchy */
  fontWeight: {
    light: 300,
    normal: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
  },

  /** Line heights for readability and vertical rhythm */
  lineHeight: {
    tight: 1.25,
    normal: 1.5,
    relaxed: 1.75,
  },
} as const;

// =============================================================================
// SPACING - 4px Base Unit Scale
// =============================================================================

/**
 * Spacing scale based on 4px base unit.
 *
 * This scale ensures consistent spacing across the UI.
 * Values are multiples of 4 for pixel-perfect alignment.
 *
 * @example
 * ```typescript
 * import { spacing } from '@superinstance/design-tokens';
 *
 * const padding = spacing[4]; // 16px
 * const margin = spacing[8]; // 32px
 * ```
 */
export const spacing = {
  // Base scale (multiples of 4)
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
  16: 64,
  20: 80,
  24: 96,
  32: 128,
  40: 160,
  48: 192,
  56: 224,
  64: 256,
} as const;

// =============================================================================
// BORDER RADIUS
// ============================================================================

/**
 * Border radius tokens for UI elements.
 *
 * @example
 * ```typescript
 * import { borderRadius } from '@superinstance/design-tokens';
 *
 * const roundedCorners = borderRadius.lg; // 8px
 * const fullyRounded = borderRadius.full; // 9999px (circle)
 * ```
 */
export const borderRadius = {
  none: 0,
  sm: 2,
  md: 4,
  lg: 8,
  xl: 12,
  '2xl': 16,
  full: 9999,
} as const;

// =============================================================================
// SHADOWS
// =============================================================================

/**
 * Shadow tokens for depth and elevation.
 *
 * Includes both standard elevation shadows and colored glows
 * for semantic emphasis (success, danger, token highlighting).
 *
 * @example
 * ```typescript
 * import { shadows } from '@superinstance/design-tokens';
 *
 * const cardShadow = shadows.md;
 * const tokenGlow = shadows.glow.token;
 * ```
 */
export const shadows = {
  xs: '0 1px 2px rgba(0, 0, 0, 0.05)',
  sm: '0 1px 3px rgba(0, 0, 0, 0.1)',
  md: '0 4px 6px rgba(0, 0, 0, 0.1)',
  lg: '0 10px 15px rgba(0, 0, 0, 0.1)',
  xl: '0 20px 25px rgba(0, 0, 0, 0.1)',
  '2xl': '0 25px 50px rgba(0, 0, 0, 0.15)',

  // Colored shadows for semantic use
  glow: {
    primary: '0 0 20px rgba(108, 92, 231, 0.3)',
    success: '0 0 20px rgba(0, 184, 148, 0.3)',
    danger: '0 0 20px rgba(214, 48, 49, 0.3)',
    token: '0 0 12px rgba(116, 185, 255, 0.5)',
  },
} as const;

// =============================================================================
// ANIMATION DURATION
// =============================================================================

/**
 * Animation duration tokens.
 *
 * Includes standard durations plus game-specific timings for
 * token animations and feedback effects.
 *
 * @example
 * ```typescript
 * import { duration } from '@superinstance/design-tokens';
 *
 * const fadeIn = duration.normal; // 300ms
 * const tokenMerge = duration.token.merge; // 300ms
 * ```
 */
export const duration = {
  instant: 0,
  fast: 150,
  normal: 300,
  slow: 500,
  slower: 1000,

  // Game-specific timings
  token: {
    float: 1000,    // Token floating animation
    merge: 300,     // Token merge transition
    split: 200,     // Token split transition
    decay: 2000,    // Token fade out
  },

  feedback: {
    screenShake: 200,  // Screen shake effect
    flash: 100,        // Flash effect
    particles: 500,    // Particle animation
  },
} as const;

// =============================================================================
// EASING
// =============================================================================

/**
 * Easing function tokens for animations.
 *
 * Includes standard CSS easing curves plus custom curves for
 * specific animation feels (smooth, bouncy, sharp).
 *
 * @example
 * ```typescript
 * import { easing } from '@superinstance/design-tokens';
 *
 * const transition = `all ${duration.normal}ms ${easing.smooth}`;
 * ```
 */
export const easing = {
  linear: 'linear',
  ease: 'ease',
  easeIn: 'ease-in',
  easeOut: 'ease-out',
  easeInOut: 'ease-in-out',

  // Custom easing curves
  smooth: 'cubic-bezier(0.4, 0, 0.2, 1)',
  bouncy: 'cubic-bezier(0.68, -0.55, 0.265, 1.55)',
  sharp: 'cubic-bezier(0.4, 0, 0.6, 1)',
} as const;

// =============================================================================
// Z-INDEX SCALE
// =============================================================================

/**
 * Z-index scale for layering elements.
 *
 * Organized by layer type (game elements, effects, UI).
 * Ensures consistent stacking context.
 *
 * @example
 * ```typescript
 * import { zIndex } from '@superinstance/design-tokens';
 *
 * const modalZ = zIndex.modal; // 300
 * const characterZ = zIndex.character; // 30
 * ```
 */
export const zIndex = {
  // Base layer
  base: 0,

  // Game elements
  ground: 10,
  prop: 20,
  character: 30,
  agent: 35,

  // Effects
  particle: 40,
  overlay: 50,

  // UI
  ui: 100,
  tooltip: 200,
  modal: 300,
  notification: 400,
  toast: 500,
} as const;

// =============================================================================
// BREAKPOINTS - Responsive Design
// =============================================================================

/**
 * Responsive breakpoints for the design system.
 *
 * Covers mobile to ultra-wide displays, aligning with the
 * 3-tier quality system.
 *
 * @example
 * ```typescript
 * import { breakpoints } from '@superinstance/design-tokens';
 *
 * const mediaQuery = `@media (min-width: ${breakpoints.desktop})`;
 * ```
 */
export const breakpoints = {
  // Mobile (MicroVerse primary)
  mobile: '320px',
  mobileLandscape: '568px',

  // Tablet (MicroVerse secondary)
  tablet: '768px',
  tabletLandscape: '1024px',

  // Desktop (Luanti minimum)
  desktop: '1280px',
  desktopWide: '1440px',

  // Large screens (OpenRTS target)
  '2xl': '1920px',
  '3xl': '2560px',
  '4xl': '3840px', // 4K
  '5xl': '5120px', // 5K
  '6xl': '7680px', // 8K
} as const;

// =============================================================================
// PLATFORM SPECIFICATIONS
// =============================================================================

/**
 * Platform-specific specifications for the 3-tier quality system.
 *
 * Each platform has its own resolution, target FPS, and asset
 * specifications optimized for the target hardware.
 *
 * @example
 * ```typescript
 * import { platform } from '@superinstance/design-tokens';
 *
 * const microverseFPS = platform.microverse.targetFPS; // 30
 * const openRTSResolution = platform.openrts.maxResolution; // { width: 7680, height: 4320 }
 * ```
 */
export const platform = {
  /**
   * MicroVerse specifications (2D pixel art, mobile/tablet)
   *
   * Optimized for touch devices with simple 2D graphics.
   * Uses pixel art aesthetic for consistent visual style.
   */
  microverse: {
    baseResolution: { width: 480, height: 270 },
    pixelRatio: 1,
    maxAgents: 50,
    targetFPS: 30,
    spriteSize: {
      character: { width: 32, height: 48 },
      npc: { width: 32, height: 32 },
      token: { width: 8, height: 8 },
      prop: { width: 16, height: 16 },
      tile: { width: 16, height: 16 },
      icon: { width: 16, height: 16 },
    },
    animationFPS: {
      ambient: 12,
      action: 24,
    },
  },

  /**
   * Luanti specifications (voxel 3D, desktop)
   *
   * Voxel-based rendering for desktop platforms.
   * Balances visual quality with broad compatibility.
   */
  luanti: {
    maxAgents: 500,
    targetFPS: 60,
    voxelSize: 1,
    renderDistance: 8,
    chunkSize: 16,
  },

  /**
   * OpenRTS specifications (cinematic 3D, RTX)
   *
   * High-end 3D rendering with full RTX support.
   * Optimized for gaming PCs with dedicated GPUs.
   */
  openrts: {
    maxAgents: 10000,
    targetFPS: 60,
    targetFPSHighEnd: 120,
    renderDistance: 2000,
    maxResolution: { width: 7680, height: 4320 },
  },
} as const;

// =============================================================================
// EXPORT ALL TOKENS
// =============================================================================

/**
 * Complete design token collection.
 *
 * Use this to import all tokens at once.
 *
 * @example
 * ```typescript
 * import { designTokens } from '@superinstance/design-tokens';
 *
 * const { colors, spacing, typography } = designTokens;
 * ```
 */
export const designTokens = {
  colors,
  typography,
  spacing,
  borderRadius,
  shadows,
  duration,
  easing,
  zIndex,
  breakpoints,
  platform,
} as const;

// =============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Get a color value with optional opacity.
 *
 * Converts hex colors to rgba format when opacity is less than 1.
 *
 * @param colorPath - Dot-notation path to color (e.g., 'cognitive.primary')
 * @param opacity - Opacity value from 0 to 1 (default: 1)
 * @returns Color value as hex or rgba string
 *
 * @example
 * ```typescript
 * getColor('cognitive.primary'); // '#6C5CE7'
 * getColor('cognitive.primary', 0.5); // 'rgba(108, 92, 231, 0.5)'
 * ```
 */
export function getColor(colorPath: string, opacity = 1): string {
  const parts = colorPath.split('.');
  let color: string | unknown = colors.cognitive.primary;

  for (const part of parts) {
    if (color && typeof color === 'object' && part in color) {
      color = (color as Record<string, unknown>)[part];
    }
  }

  if (typeof color === 'string' && opacity < 1) {
    const r = parseInt(color.slice(1, 3), 16);
    const g = parseInt(color.slice(3, 5), 16);
    const b = parseInt(color.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${opacity})`;
  }

  return color as string;
}

/**
 * Get a responsive breakpoint value.
 *
 * @param breakpointKey - Key of the breakpoint
 * @returns Breakpoint value as CSS string
 *
 * @example
 * ```typescript
 * responsiveValue('desktop'); // '1280px'
 * ```
 */
export function responsiveValue(breakpointKey: keyof typeof breakpoints): string {
  return breakpoints[breakpointKey];
}

/**
 * Generate CSS custom properties string.
 *
 * Creates a CSS block with all design tokens as CSS variables,
 * suitable for injection into a style tag or CSS file.
 *
 * @returns CSS string with custom properties
 *
 * @example
 * ```typescript
 * // Inject into document
 * document.head.appendChild(
 *   document.createElement('style')
 * ).textContent = cssVars();
 *
 * // Or use in a CSS-in-JS solution
 * const globalStyles = cssVars();
 * ```
 */
export function cssVars(): string {
  return `
    :root {
      /* Colors */
      --color-cognitive-primary: ${colors.cognitive.primary};
      --color-cognitive-secondary: ${colors.cognitive.secondary};
      --color-cognitive-accent: ${colors.cognitive.accent};
      --color-learning-primary: ${colors.learning.primary};
      --color-learning-secondary: ${colors.learning.secondary};
      --color-learning-accent: ${colors.learning.accent};
      --color-env-background: ${colors.environment.background};
      --color-env-surface: ${colors.environment.surface};
      --color-env-highlight: ${colors.environment.highlight};
      --color-env-danger: ${colors.environment.danger};
      --color-env-success: ${colors.environment.success};

      /* Typography */
      --font-family-primary: ${typography.fontFamily.primary};
      --font-family-mono: ${typography.fontFamily.mono};
      --font-family-pixel: ${typography.fontFamily.pixel};

      /* Spacing */
      --space-1: ${spacing[1]}px;
      --space-2: ${spacing[2]}px;
      --space-3: ${spacing[3]}px;
      --space-4: ${spacing[4]}px;
      --space-5: ${spacing[5]}px;
      --space-6: ${spacing[6]}px;
      --space-8: ${spacing[8]}px;
      --space-10: ${spacing[10]}px;
      --space-12: ${spacing[12]}px;

      /* Border Radius */
      --radius-sm: ${borderRadius.sm}px;
      --radius-md: ${borderRadius.md}px;
      --radius-lg: ${borderRadius.lg}px;
      --radius-xl: ${borderRadius.xl}px;
      --radius-full: ${borderRadius.full}px;

      /* Duration */
      --duration-fast: ${duration.fast}ms;
      --duration-normal: ${duration.normal}ms;
      --duration-slow: ${duration.slow}ms;

      /* Z-Index */
      --z-base: ${zIndex.base};
      --z-ui: ${zIndex.ui};
      --z-modal: ${zIndex.modal};
      --z-toast: ${zIndex.toast};
    }
  `;
}
