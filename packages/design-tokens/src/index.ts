/**
 * SuperInstance.AI - Design Tokens
 *
 * Central design system tokens used across all products and platforms.
 * Supports the 3-tier progressive quality system (MicroVerse, Luanti, OpenRTS).
 *
 * @version 1.0.0
 * @module design-tokens
 */

// =============================================================================
// COLOR PALETTE - StudyLoG.AI Core Colors
// =============================================================================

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

export const typography = {
  fontFamily: {
    primary: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    mono: '"JetBrains Mono", "Fira Code", "Cascadia Code", monospace',
    pixel: '"Press Start 2P", "VT323", "Courier New", monospace',
  },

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
} as const;

// =============================================================================
// SPACING - 4px Base Unit Scale
// =============================================================================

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
// =============================================================================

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

export const duration = {
  instant: 0,
  fast: 150,
  normal: 300,
  slow: 500,
  slower: 1000,

  // Game-specific timings
  token: {
    float: 1000,
    merge: 300,
    split: 200,
    decay: 2000,
  },

  feedback: {
    screenShake: 200,
  flash: 100,
  particles: 500,
  },
} as const;

// =============================================================================
// EASING
// =============================================================================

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

export const platform = {
  microverse: {
    // 2D Pixel Art (Mobile/Tablet)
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

  luanti: {
    // Voxel 3D (Desktop)
    maxAgents: 500,
    targetFPS: 60,
    voxelSize: 1,
    renderDistance: 8,
    chunkSize: 16,
  },

  openrts: {
    // Cinematic 3D (RTX)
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
// =============================================================================

/**
 * Get color value with optional opacity
 */
export function getColor(colorPath: string, opacity = 1): string {
  const parts = colorPath.split('.');
  let color: string = colors.environment.primary;

  for (const part of parts) {
    if (color && typeof color === 'object' && part in color) {
      color = color[part as keyof typeof color];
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
 * Get responsive value for breakpoint
 */
export function responsiveValue(breakpointKey: keyof typeof breakpoints): string {
  return breakpoints[breakpointKey];
}

/**
 * Create CSS custom properties string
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
