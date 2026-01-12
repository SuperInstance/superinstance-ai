/**
 * SuperInstance.AI - React Juice Hooks
 *
 * React hooks for game feel and micro-interaction effects.
 */

import { useEffect, useRef, useState, useCallback } from 'react';
import { useReducedMotion, useSpring, useVectorSpring } from '@superinstance/animation/hooks';
import {
  type ButtonJuiceEffect,
  type TokenCollectEffect,
  type AchievementEffect,
  type ShakeEffect,
  type Particle,
  createButtonJuice,
  updateButtonJuice,
  createTokenCollectEffect,
  updateTokenCollectEffect,
  createAchievementEffect,
  updateAchievementEffect,
  createShakeEffect,
  updateShake,
  createParticles,
  initJuice,
  type JuiceConfig,
} from '@superinstance/juice';

/* ============================================================================
   Button Press Hook
   ============================================================================ */

export interface UseButtonJuiceOptions {
  /** Intensity level */
  intensity?: 'low' | 'medium' | 'high';
  /** Disable juice effect */
  disabled?: boolean;
}

export function useButtonJuice(options: UseButtonJuiceOptions = {}) {
  const { intensity = 'medium', disabled = false } = options;
  const prefersReducedMotion = useReducedMotion();

  const [effect, setEffect] = useState<ButtonJuiceEffect | null>(null);
  const animationRef = useRef<number>();

  const activate = useCallback((x: number, y: number) => {
    if (disabled || prefersReducedMotion) return;

    const newEffect = createButtonJuice(x, y);
    setEffect(newEffect);

    const startTime = performance.now();
    const duration = 300;

    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);

      if (progress < 1) {
        setEffect(updateButtonJuice(newEffect, 0.016));
        animationRef.current = requestAnimationFrame(animate);
      } else {
        setEffect(null);
      }
    };

    animationRef.current = requestAnimationFrame(animate);
  }, [disabled, prefersReducedMotion]);

  useEffect(() => {
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, []);

  return {
    effect,
    activate,
    style: effect ? {
      transform: `scale(${effect.scale})`,
    } : undefined,
  };
}

/* ============================================================================
   Token Collect Hook
   ============================================================================ */

export function useTokenCollect(
  enabled: boolean = true
) {
  const prefersReducedMotion = useReducedMotion();
  const [effects, setEffects] = useState<TokenCollectEffect[]>([]);

  const collect = useCallback((fromX: number, fromY: number, toX: number, toY: number, color?: string) => {
    if (!enabled || prefersReducedMotion) return;

    const effect = createTokenCollectEffect(fromX, fromY, toX, toY, color);
    setEffects(prev => [...prev, effect]);
  }, [enabled, prefersReducedMotion]);

  // Update effects
  useEffect(() => {
    if (effects.length === 0) return;

    const animationFrame = requestAnimationFrame(() => {
      setEffects(prev =>
        prev
          .map(effect => updateTokenCollectEffect(effect, 0.016))
          .filter(effect => effect.progress < 1)
      );
    });

    return () => cancelAnimationFrame(animationFrame);
  }, [effects]);

  return {
    collect,
    effects,
    isCollecting: effects.length > 0,
  };
}

/* ============================================================================
   Achievement Hook
   ============================================================================ */

export function useAchievement() {
  const prefersReducedMotion = useReducedMotion();
  const [effect, setEffect] = useState<AchievementEffect | null>(null);

  const trigger = useCallback((text: string, x: number, y: number) => {
    if (prefersReducedMotion) {
      // Simple version for reduced motion
      alert(text);
      return;
    }

    setEffect(createAchievementEffect(text, x, y));

    // Auto-dismiss after animation
    setTimeout(() => {
      setEffect(null);
    }, 2000);
  }, [prefersReducedMotion]);

  // Update animation
  useEffect(() => {
    if (!effect) return;

    const animationFrame = requestAnimationFrame(() => {
      setEffect(prev => prev ? updateAchievement(prev, 0.016) : null);
    });

    return () => cancelAnimationFrame(animationFrame);
  }, [effect]);

  return {
    trigger,
    effect,
    isVisible: effect !== null,
  };
}

/* ============================================================================
   Screen Shake Hook
   ============================================================================ */

export function useScreenShake() {
  const [shake, setShake] = useState<ShakeEffect | null>(null);

  const trigger = useCallback((intensity: number = 10, duration: number = 0.3) => {
    setShake(createShakeEffect(intensity, duration));

    setTimeout(() => {
      setShake(null);
    }, duration * 1000);
  }, []);

  useEffect(() => {
    if (!shake) return;

    const animationFrame = requestAnimationFrame(() => {
      setShake(prev => {
        if (!prev) return null;
        const updated = updateShake(prev, 0.016);
        if (updated.elapsed >= updated.duration) {
          return null;
        }
        return updated;
      });
    });

    return () => cancelAnimationFrame(animationFrame);
  }, [shake]);

  return {
    trigger,
    shake,
    offset: shake ? shake.offset : { x: 0, y: 0 },
  };
}

/* ============================================================================
   Particle System Hook
   ============================================================================ */

export function useParticles() {
  const [particles, setParticles] = useState<Particle[]>([]);

  const emit = useCallback((
    x: number,
    y: number,
    color: string = '#74B9FF',
    count: number = 10,
    type: Particle['type'] = 'circle'
  ) => {
    const newParticles = createParticles(x, y, color, count, type);
    setParticles(prev => [...prev, ...newParticles]);
  }, []);

  // Update particles
  useEffect(() => {
    if (particles.length === 0) return;

    const interval = setInterval(() => {
      setParticles(prev =>
        prev
          .map(p => ({ ...p, x: p.x + p.vx * 0.016, y: p.y + p.vy * 0.016, vy: p.vy + 200 * 0.016, life: p.life - 0.016 }))
          .filter(p => p.life > 0)
      );
    }, 16);

    return () => clearInterval(interval);
  }, [particles]);

  return {
    emit,
    particles,
    count: particles.length,
  };
}

/* ============================================================================
   Haptic Feedback Hook
   ============================================================================ */

export function useHaptic() {
  const trigger = useCallback((pattern: 'light' | 'medium' | 'heavy' | 'success' | 'error') => {
    if (typeof navigator === 'undefined' || !navigator.vibrate) return;

    const patterns = {
      light: 10,
      medium: 20,
      heavy: 30,
      success: [10, 50, 10],
      error: [20, 30, 20, 30, 20],
    };

    navigator.vibrate(patterns[pattern]);
  }, []);

  return { trigger };
}

/* ============================================================================
   Combo/Chain Hook
   ============================================================================ */

export interface UseComboOptions {
  /** Time window to maintain combo (ms) */
  window?: number;
  /** Maximum combo to display */
  maxCombo?: number;
}

export function useCombo(options: UseComboOptions = {}) {
  const { window = 2000, maxCombo = 99 } = options;
  const [combo, setCombo] = useState(0);
  const [displayCombo, setDisplayCombo] = useState(0);
  const timeoutRef = useRef<NodeJS.Timeout>();

  const increment = useCallback(() => {
    setCombo(prev => {
      const newCombo = Math.min(prev + 1, maxCombo);

      // Reset timeout
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      timeoutRef.current = setTimeout(() => {
        setCombo(0);
      }, window);

      return newCombo;
    });
  }, [window, maxCombo]);

  const reset = useCallback(() => {
    setCombo(0);
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
  }, []);

  // Animate display combo
  useEffect(() => {
    if (combo > displayCombo) {
      const timeout = setTimeout(() => {
        setDisplayCombo(combo);
      }, 50);
      return () => clearTimeout(timeout);
    } else if (combo === 0) {
      setDisplayCombo(0);
    }
  }, [combo, displayCombo]);

  return {
    combo: displayCombo,
    increment,
    reset,
    isComboActive: combo > 0,
  };
}

/* ============================================================================
   Init Hook
   ============================================================================ */

export function useJuice(config?: Partial<JuiceConfig>) {
  useEffect(() => {
    initJuice();
  }, []);

  // Update config if provided
  useEffect(() => {
    if (config) {
      // Import JuiceManager from juice package
      // @ts-ignore - dynamic import
      import('@superinstance/juice').then(({ JuiceManager }) => {
        if (config) {
          // Update config would be handled by JuiceManager
        }
      });
    }
  }, [config]);
}
