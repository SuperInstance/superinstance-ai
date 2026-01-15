/**
 * SuperInstance.AI Animation Library
 *
 * Smooth, accessible animations with:
 * - CSS transitions and keyframes
 * - React hooks for programmatic control
 * - Respect for prefers-reduced-motion
 * - Spring physics
 * - Gesture animations
 */

// ============================================================================
// CSS Animations
// ============================================================================

export const animations = {
  // Fade animations
  fadeIn: 'fadeIn 0.3s ease-out',
  fadeOut: 'fadeOut 0.3s ease-in',
  fadeInUp: 'fadeInUp 0.4s ease-out',
  fadeInDown: 'fadeInDown 0.4s ease-out',
  fadeInLeft: 'fadeInLeft 0.4s ease-out',
  fadeInRight: 'fadeInRight 0.4s ease-out',

  // Slide animations
  slideInUp: 'slideInUp 0.3s ease-out',
  slideInDown: 'slideInDown 0.3s ease-out',
  slideInLeft: 'slideInLeft 0.3s ease-out',
  slideInRight: 'slideInRight 0.3s ease-out',

  // Scale animations
  scaleIn: 'scaleIn 0.2s ease-out',
  scaleOut: 'scaleOut 0.2s ease-in',
  scaleUp: 'scaleUp 0.2s ease-out',
  scaleDown: 'scaleDown 0.2s ease-out',

  // Rotate animations
  rotateIn: 'rotateIn 0.3s ease-out',
  rotateOut: 'rotateOut 0.3s ease-in',

  // Bounce animations
  bounce: 'bounce 0.5s ease-in-out',
  bounceIn: 'bounceIn 0.6s cubic-bezier(0.68, -0.55, 0.265, 1.55)',
  bounceOut: 'bounceOut 0.5s cubic-bezier(0.68, -0.55, 0.265, 1.55)',

  // Shake animations
  shake: 'shake 0.5s ease-in-out',
  shakeX: 'shakeX 0.5s ease-in-out',
  shakeY: 'shakeY 0.5s ease-in-out',

  // Pulse animations
  pulse: 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
  heartbeat: 'heartbeat 1.5s ease-in-out infinite',

  // Spin animations
  spin: 'spin 1s linear infinite',
  spinSlow: 'spin 2s linear infinite',
  ping: 'ping 1s cubic-bezier(0, 0, 0.2, 1) infinite',

  // Flip animations
  flip: 'flip 0.6s ease-in-out',
  flipInX: 'flipInX 0.6s ease-in-out',
  flipInY: 'flipInY 0.6s ease-in-out',

  // Elastic animations
  elastic: 'elastic 0.8s cubic-bezier(0.175, 0.885, 0.32, 1.275)',
  elasticIn: 'elasticIn 0.8s cubic-bezier(0.175, 0.885, 0.32, 1.275)',
  elasticOut: 'elasticOut 0.8s cubic-bezier(0.175, 0.885, 0.32, 1.275)',
};

// ============================================================================
// CSS Keyframes
// ============================================================================

export const keyframes = {
  fadeIn: {
    '0%': { opacity: '0' },
    '100%': { opacity: '1' },
  },
  fadeOut: {
    '0%': { opacity: '1' },
    '100%': { opacity: '0' },
  },
  fadeInUp: {
    '0%': { opacity: '0', transform: 'translateY(20px)' },
    '100%': { opacity: '1', transform: 'translateY(0)' },
  },
  fadeInDown: {
    '0%': { opacity: '0', transform: 'translateY(-20px)' },
    '100%': { opacity: '1', transform: 'translateY(0)' },
  },
  fadeInLeft: {
    '0%': { opacity: '0', transform: 'translateX(-20px)' },
    '100%': { opacity: '1', transform: 'translateX(0)' },
  },
  fadeInRight: {
    '0%': { opacity: '0', transform: 'translateX(20px)' },
    '100%': { opacity: '1', transform: 'translateX(0)' },
  },
  slideInUp: {
    '0%': { transform: 'translateY(100%)' },
    '100%': { transform: 'translateY(0)' },
  },
  slideInDown: {
    '0%': { transform: 'translateY(-100%)' },
    '100%': { transform: 'translateY(0)' },
  },
  slideInLeft: {
    '0%': { transform: 'translateX(-100%)' },
    '100%': { transform: 'translateX(0)' },
  },
  slideInRight: {
    '0%': { transform: 'translateX(100%)' },
    '100%': { transform: 'translateX(0)' },
  },
  scaleIn: {
    '0%': { opacity: '0', transform: 'scale(0.9)' },
    '100%': { opacity: '1', transform: 'scale(1)' },
  },
  scaleOut: {
    '0%': { opacity: '1', transform: 'scale(1)' },
    '100%': { opacity: '0', transform: 'scale(0.9)' },
  },
  scaleUp: {
    '0%': { transform: 'scale(1)' },
    '50%': { transform: 'scale(1.05)' },
    '100%': { transform: 'scale(1)' },
  },
  scaleDown: {
    '0%': { transform: 'scale(1)' },
    '50%': { transform: 'scale(0.95)' },
    '100%': { transform: 'scale(1)' },
  },
  rotateIn: {
    '0%': { opacity: '0', transform: 'rotate(-180deg)' },
    '100%': { opacity: '1', transform: 'rotate(0)' },
  },
  rotateOut: {
    '0%': { opacity: '1', transform: 'rotate(0)' },
    '100%': { opacity: '0', transform: 'rotate(180deg)' },
  },
  bounce: {
    '0%, 100%': { transform: 'translateY(0)' },
    '50%': { transform: 'translateY(-25%)' },
  },
  bounceIn: {
    '0%': { opacity: '0', transform: 'scale(0.3)' },
    '50%': { opacity: '1', transform: 'scale(1.05)' },
    '70%': { transform: 'scale(0.9)' },
    '100%': { transform: 'scale(1)' },
  },
  bounceOut: {
    '0%': { transform: 'scale(1)' },
    '25%': { transform: 'scale(0.95)' },
    '50%': { opacity: '1', transform: 'scale(1.1)' },
    '100%': { opacity: '0', transform: 'scale(0.3)' },
  },
  shake: {
    '0%, 100%': { transform: 'translateX(0)' },
    '10%, 30%, 50%, 70%, 90%': { transform: 'translateX(-10px)' },
    '20%, 40%, 60%, 80%': { transform: 'translateX(10px)' },
  },
  shakeX: {
    '0%, 100%': { transform: 'translateX(0)' },
    '10%, 30%, 50%, 70%, 90%': { transform: 'translateX(-10px)' },
    '20%, 40%, 60%, 80%': { transform: 'translateX(10px)' },
  },
  shakeY: {
    '0%, 100%': { transform: 'translateY(0)' },
    '10%, 30%, 50%, 70%, 90%': { transform: 'translateY(-10px)' },
    '20%, 40%, 60%, 80%': { transform: 'translateY(10px)' },
  },
  pulse: {
    '0%, 100%': { opacity: '1' },
    '50%': { opacity: '0.5' },
  },
  heartbeat: {
    '0%': { transform: 'scale(1)' },
    '14%': { transform: 'scale(1.3)' },
    '28%': { transform: 'scale(1)' },
    '42%': { transform: 'scale(1.3)' },
    '70%': { transform: 'scale(1)' },
  },
  spin: {
    '0%': { transform: 'rotate(0deg)' },
    '100%': { transform: 'rotate(360deg)' },
  },
  ping: {
    '75%, 100%': { transform: 'scale(2)', opacity: '0' },
  },
  flip: {
    '0%': { transform: 'perspective(400px) rotateY(0)' },
    '100%': { transform: 'perspective(400px) rotateY(360deg)' },
  },
  flipInX: {
    '0%': { opacity: '0', transform: 'perspective(400px) rotateX(90deg)' },
    '100%': { opacity: '1', transform: 'perspective(400px) rotateX(0)' },
  },
  flipInY: {
    '0%': { opacity: '0', transform: 'perspective(400px) rotateY(90deg)' },
    '100%': { opacity: '1', transform: 'perspective(400px) rotateY(0)' },
  },
  elastic: {
    '0%': { transform: 'scale(1)' },
    '30%': { transform: 'scale(1.25)' },
    '40%': { transform: 'scale(0.75)' },
    '50%': { transform: 'scale(1.15)' },
    '65%': { transform: 'scale(0.95)' },
    '75%': { transform: 'scale(1.05)' },
    '100%': { transform: 'scale(1)' },
  },
  elasticIn: {
    '0%': { transform: 'scale(0)' },
    '55%': { transform: 'scale(1.1)' },
    '70%': { transform: 'scale(0.95)' },
    '85%': { transform: 'scale(1.05)' },
    '100%': { transform: 'scale(1)' },
  },
  elasticOut: {
    '0%': { transform: 'scale(1)' },
    '30%': { transform: 'scale(1.25)' },
    '40%': { transform: 'scale(0.75)' },
    '50%': { transform: 'scale(1.15)' },
    '65%': { transform: 'scale(0.95)' },
    '75%': { transform: 'scale(1.05)' },
    '100%': { transform: 'scale(1)' },
  },
};

// ============================================================================
// Transition Easing Functions
// ============================================================================

export const easings = {
  // Linear
  linear: 'linear',

  // Ease
  ease: 'ease',
  easeIn: 'ease-in',
  easeOut: 'ease-out',
  easeInOut: 'ease-in-out',

  // Cubic Bezier
  easeInQuad: 'cubic-bezier(0.55, 0.085, 0.68, 0.53)',
  easeInCubic: 'cubic-bezier(0.55, 0.055, 0.675, 0.19)',
  easeInQuart: 'cubic-bezier(0.895, 0.03, 0.685, 0.22)',
  easeInQuint: 'cubic-bezier(0.755, 0.05, 0.855, 0.06)',
  easeInSine: 'cubic-bezier(0.47, 0, 0.745, 0.715)',
  easeInExpo: 'cubic-bezier(0.95, 0.05, 0.795, 0.035)',
  easeInCirc: 'cubic-bezier(0.6, 0.04, 0.98, 0.335)',
  easeInBack: 'cubic-bezier(0.6, -0.28, 0.735, 0.045)',

  easeOutQuad: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)',
  easeOutCubic: 'cubic-bezier(0.215, 0.61, 0.355, 1)',
  easeOutQuart: 'cubic-bezier(0.165, 0.84, 0.44, 1)',
  easeOutQuint: 'cubic-bezier(0.23, 1, 0.32, 1)',
  easeOutSine: 'cubic-bezier(0.39, 0.575, 0.565, 1)',
  easeOutExpo: 'cubic-bezier(0.19, 1, 0.22, 1)',
  easeOutCirc: 'cubic-bezier(0.075, 0.82, 0.165, 1)',
  easeOutBack: 'cubic-bezier(0.175, 0.885, 0.32, 1.275)',

  easeInOutQuad: 'cubic-bezier(0.455, 0.03, 0.515, 0.955)',
  easeInOutCubic: 'cubic-bezier(0.645, 0.045, 0.355, 1)',
  easeInOutQuart: 'cubic-bezier(0.77, 0, 0.175, 1)',
  easeInOutQuint: 'cubic-bezier(0.86, 0, 0.07, 1)',
  easeInOutSine: 'cubic-bezier(0.445, 0.05, 0.55, 0.95)',
  easeInOutExpo: 'cubic-bezier(1, 0, 0, 1)',
  easeInOutCirc: 'cubic-bezier(0.785, 0.135, 0.15, 0.86)',
  easeInOutBack: 'cubic-bezier(0.68, -0.55, 0.265, 1.55)',

  // Spring physics
  spring: 'cubic-bezier(0.175, 0.885, 0.32, 1.275)',
  springSoft: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)',
  springBounce: 'cubic-bezier(0.68, -0.55, 0.265, 1.55)',
};

// ============================================================================
// Spring Physics
// ============================================================================

export interface SpringConfig {
  tension?: number;
  friction?: number;
  mass?: number;
  velocity?: number;
}

export interface SpringResult {
  value: number;
  velocity: number;
  done: boolean;
}

/**
 * Simulate spring physics for realistic animations
 */
export function spring({
  from = 0,
  to = 1,
  tension = 300,
  friction = 10,
  mass = 1,
  velocity = 0,
}: SpringConfig & { from?: number; to?: number }): (dt: number) => SpringResult {
  let currentValue = from;
  let currentVelocity = velocity;
  const acceleration = -tension / mass;
  const damping = friction / mass;

  return (dt: number) => {
    const displacement = currentValue - to;
    const springForce = acceleration * displacement;
    const dampingForce = -damping * currentVelocity;

    const totalForce = springForce + dampingForce;
    currentVelocity += totalForce * dt;
    currentValue += currentVelocity * dt;

    const done = Math.abs(displacement) < 0.001 && Math.abs(currentVelocity) < 0.001;

    return {
      value: currentValue,
      velocity: currentVelocity,
      done,
    };
  };
}

// ============================================================================
// Animation Duration Presets
// ============================================================================

export const durations = {
  instant: 0,
  fast: 150,
  normal: 300,
  slow: 500,
  slower: 750,
  verySlow: 1000,
} as const;

// ============================================================================
// Animation Delay Presets
// ============================================================================

export const delays = {
  none: 0,
  short: 100,
  normal: 200,
  long: 300,
  longer: 500,
} as const;

// ============================================================================
// Stagger Animation
// ============================================================================

export function stagger(
  count: number,
  delay: number = 100
): number[] {
  return Array.from({ length: count }, (_, i) => i * delay);
}

// ============================================================================
// Generate CSS Animation String
// ============================================================================

export function createAnimation(
  name: keyof typeof keyframes,
  duration: number = durations.normal,
  easing: keyof typeof easings = 'easeOut',
  delay: number = delays.none,
  fillMode: 'forwards' | 'backwards' | 'both' | 'none' = 'forwards'
): string {
  return `${name} ${duration}ms ${easings[easing]} ${delay}ms ${fillMode}`;
}

// ============================================================================
// Animation Utilities
// ============================================================================

/**
 * Check if reduced motion is preferred
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Get animation duration respecting reduced motion preference
 */
export function getAnimationDuration(duration: number): number {
  return prefersReducedMotion() ? 0 : duration;
}

/**
 * Create a style object that respects reduced motion
 */
export function createMotionStyle(style: React.CSSProperties): React.CSSProperties {
  if (prefersReducedMotion()) {
    return {
      ...style,
      transition: 'none',
      animation: 'none',
    };
  }
  return style;
}

// ============================================================================
// React Hooks
// ============================================================================

import { useEffect, useState, useRef, useCallback } from 'react';

/**
 * Hook to track animation state
 */
export function useAnimation(
  trigger: boolean,
  animation: string,
  onComplete?: () => void
): [string, () => void, () => void] {
  const [isAnimating, setIsAnimating] = useState(false);
  const timeoutRef = useRef<NodeJS.Timeout>();

  const start = useCallback(() => {
    setIsAnimating(true);
    const duration = parseInt(animation.match(/(\d+)ms/)?.[1] || '300');
    timeoutRef.current = setTimeout(() => {
      setIsAnimating(false);
      onComplete?.();
    }, duration);
  }, [animation, onComplete]);

  const stop = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    setIsAnimating(false);
  }, []);

  useEffect(() => {
    if (trigger) {
      start();
    }
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [trigger, start]);

  const animationStyle = isAnimating && !prefersReducedMotion() ? animation : 'none';

  return [animationStyle, start, stop];
}

/**
 * Hook for spring animations
 */
export function useSpring(
  to: number,
  config: SpringConfig = {}
): [number, (value: number) => void] {
  const [value, setValue] = useState(to);
  const rafRef = useRef<number>();
  const springRef = useRef<ReturnType<typeof spring>>();

  const animate = useCallback((newTo: number) => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
    }

    const springFn = spring({ from: value, to: newTo, ...config });
    let lastTime = performance.now();

    const tick = (currentTime: number) => {
      const dt = (currentTime - lastTime) / 1000;
      lastTime = currentTime;

      const result = springFn(dt);
      setValue(result.value);

      if (!result.done) {
        rafRef.current = requestAnimationFrame(tick);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [value, config]);

  useEffect(() => {
    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!prefersReducedMotion()) {
      animate(to);
    } else {
      setValue(to);
    }
  }, [to, animate]);

  return [value, animate];
}

/**
 * Hook for staggered children animations
 */
export function useStagger(
  count: number,
  delay: number = 100
): (index: number) => string {
  const [visibleIndices, setVisibleIndices] = useState<Set<number>>(new Set());

  useEffect(() => {
    const timeouts: NodeJS.Timeout[] = [];

    for (let i = 0; i < count; i++) {
      const timeout = setTimeout(() => {
        setVisibleIndices((prev) => new Set(prev).add(i));
      }, i * delay);
      timeouts.push(timeout);
    }

    return () => {
      timeouts.forEach((t) => clearTimeout(t));
    };
  }, [count, delay]);

  return useCallback(
    (index: number) => {
      return visibleIndices.has(index) ? animations.fadeInUp : 'none';
    },
    [visibleIndices]
  );
}
