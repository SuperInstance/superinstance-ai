/**
 * SuperInstance.AI - React Animation Hooks
 *
 * React hooks for spring physics and easing animations.
 */

import { useEffect, useRef, useState, useCallback, useReducer } from 'react';
import {
  Spring,
  createSpringState,
  stepSpring,
  createVectorSpringState,
  stepVectorSpring,
  type SpringConfig,
  type VectorSpringState,
} from './springs';
import { easeOutCubic, type EasingFunction } from './easing';

/* ============================================================================
   Types
   ============================================================================ */

export interface UseSpringOptions {
  /** Initial value */
  from: number;
  /** Target value */
  to: number;
  /** Spring configuration */
  config?: SpringConfig;
  /** Called when value changes */
  onUpdate?: (value: number) => void;
  /** Called when animation settles */
  onSettle?: () => void;
}

export interface UseSpringReturn {
  /** Current value */
  value: number;
  /** Set new target */
  setTarget: (value: number) => void;
  /** Immediately set value (no animation) */
  setValue: (value: number) => void;
  /** Stop animation */
  stop: () => void;
  /** Check if animating */
  isAnimating: boolean;
}

export interface UseAnimationOptions {
  /** Duration in milliseconds */
  duration?: number;
  /** Easing function */
  easing?: EasingFunction;
  /** Auto-start animation */
  autoPlay?: boolean;
  /** Number of iterations (-1 for infinite) */
  iterations?: number;
  /** Direction */
  direction?: 'normal' | 'alternate' | 'reverse';
}

/* ============================================================================
   Spring Hook
   ============================================================================ */

export function useSpring(options: UseSpringOptions): UseSpringReturn {
  const { from, to, config, onUpdate, onSettle } = options;

  const springRef = useRef<Spring | null>(null);
  const [value, setValue] = useState(from);
  const [isAnimating, setIsAnimating] = useState(false);

  // Initialize spring
  useEffect(() => {
    const spring = new Spring(from, config);
    springRef.current = spring;

    // Start animation
    spring.start((newValue) => {
      setValue(newValue);
      onUpdate?.(newValue);
    });

    return () => spring.stop();
  }, []);

  // Update target when 'to' changes
  useEffect(() => {
    const spring = springRef.current;
    if (spring && to !== undefined) {
      setIsAnimating(true);
      spring.setTarget(to);
    }
  }, [to]);

  // Handle settle
  useEffect(() => {
    if (value === to && isAnimating) {
      setIsAnimating(false);
      onSettle?.();
    }
  }, [value, to, isAnimating]);

  const setTarget = useCallback((newValue: number) => {
    const spring = springRef.current;
    if (spring) {
      setIsAnimating(true);
      spring.setTarget(newValue);
    }
  }, []);

  const setValueImmediate = useCallback((newValue: number) => {
    const spring = springRef.current;
    if (spring) {
      spring.setValue(newValue);
      setValue(newValue);
    }
  }, []);

  const stop = useCallback(() => {
    const spring = springRef.current;
    if (spring) {
      spring.stop();
      setIsAnimating(false);
    }
  }, []);

  return {
    value,
    setTarget,
    setValue: setValueImmediate,
    stop,
    isAnimating,
  };
}

/* ============================================================================
   Vector Spring Hook (2D animation)
   ============================================================================ */

export interface UseVectorSpringOptions {
  from: { x: number; y: number };
  to?: { x: number; y: number };
  config?: SpringConfig;
  onUpdate?: (value: { x: number; y: number }) => void;
}

export function useVectorSpring(options: UseVectorSpringOptions) {
  const { from, to, config, onUpdate } = options;

  const stateRef = useRef(createVectorSpringState(from.x, from.y));
  const targetRef = useRef(to ?? from);
  const [value, setValue] = useState(from);

  const requestRef = useRef<number>();

  const animate = useCallback(() => {
    const state = stateRef.current;
    const target = targetRef.current;

    const settled = stepVectorSpring(
      state,
      target.x,
      target.y,
      config ?? {},
      1 / 60
    );

    setValue({ x: state.x, y: state.y });
    onUpdate?.({ x: state.x, y: state.y });

    if (!settled) {
      requestRef.current = requestAnimationFrame(animate);
    }
  }, [config, onUpdate]);

  useEffect(() => {
    requestRef.current = requestAnimationFrame(animate);
    return () => {
      if (requestRef.current) {
        cancelAnimationFrame(requestRef.current);
      }
    };
  }, [animate]);

  const setTarget = useCallback((newTarget: { x: number; y: number }) => {
    targetRef.current = newTarget;
  }, []);

  const setValueImmediate = useCallback((newValue: { x: number; y: number }) => {
    stateRef.current = createVectorSpringState(newValue.x, newValue.y);
    setValue(newValue);
  }, []);

  return {
    value,
    setTarget,
    setValue: setValueImmediate,
  };
}

/* ============================================================================
   Animation Hook (Time-based)
   ============================================================================ */

export function useAnimation(
  duration: number = 300,
  easing: EasingFunction = easeOutCubic
) {
  const [progress, setProgress] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const startTimeRef = useRef<number>();
  const requestRef = useRef<number>();

  const play = useCallback(() => {
    startTimeRef.current = performance.now();
    setIsPlaying(true);
  }, []);

  const pause = useCallback(() => {
    setIsPlaying(false);
    if (requestRef.current) {
      cancelAnimationFrame(requestRef.current);
    }
  }, []);

  const reset = useCallback(() => {
    setProgress(0);
    setIsPlaying(false);
    if (requestRef.current) {
      cancelAnimationFrame(requestRef.current);
    }
  }, []);

  useEffect(() => {
    if (!isPlaying) return;

    const animate = (currentTime: number) => {
      const startTime = startTimeRef.current ?? currentTime;
      const elapsed = currentTime - startTime;
      const newProgress = Math.min(elapsed / duration, 1);

      setProgress(easing(newProgress));

      if (newProgress < 1) {
        requestRef.current = requestAnimationFrame(animate);
      } else {
        setIsPlaying(false);
      }
    };

    requestRef.current = requestAnimationFrame(animate);

    return () => {
      if (requestRef.current) {
        cancelAnimationFrame(requestRef.current);
      }
    };
  }, [isPlaying, duration, easing]);

  return {
    progress,
    isPlaying,
    play,
    pause,
    reset,
  };
}

/* ============================================================================
   Reduced Motion Hook
   ============================================================================ */

export function useReducedMotion(): boolean {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mediaQuery.matches);

    const listener = (event: MediaQueryListEvent) => {
      setPrefersReducedMotion(event.matches);
    };

    mediaQuery.addEventListener('change', listener);
    return () => mediaQuery.removeEventListener('change', listener);
  }, []);

  return prefersReducedMotion;
}

/* ============================================================================
   Transition Hook (State machine for enter/exit)
   ============================================================================ */

export type TransitionState = 'idle' | 'entering' | 'entered' | 'exiting' | 'exited';

export interface UseTransitionOptions {
  /** Enter duration (ms) */
  enterDuration?: number;
  /** Exit duration (ms) */
  exitDuration?: number;
  /** Enter easing */
  enterEasing?: EasingFunction;
  /** Exit easing */
  exitEasing?: EasingFunction;
}

export function useTransition(options: UseTransitionOptions = {}) {
  const {
    enterDuration = 300,
    exitDuration = 300,
    enterEasing = easeOutCubic,
    exitEasing = easeOutCubic,
  } = options;

  const [state, setState] = useState<TransitionState>('idle');
  const [progress, setProgress] = useState(0);

  const enter = useCallback(() => {
    setState('entering');
    setProgress(0);

    const startTime = performance.now();
    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      const newProgress = Math.min(elapsed / enterDuration, 1);

      setProgress(enterEasing(newProgress));

      if (newProgress < 1) {
        requestAnimationFrame(animate);
      } else {
        setState('entered');
      }
    };

    requestAnimationFrame(animate);
  }, [enterDuration, enterEasing]);

  const exit = useCallback(() => {
    setState('exiting');
    setProgress(0);

    const startTime = performance.now();
    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      const newProgress = Math.min(elapsed / exitDuration, 1);

      setProgress(exitEasing(newProgress));

      if (newProgress < 1) {
        requestAnimationFrame(animate);
      } else {
        setState('exited');
      }
    };

    requestAnimationFrame(animate);
  }, [exitDuration, exitEasing]);

  return {
    state,
    progress,
    isEntering: state === 'entering' || state === 'entered',
    isExiting: state === 'exiting' || state === 'exited',
    enter,
    exit,
  };
}

/* ============================================================================
   Tween Hook (Simple A to B animation)
   ============================================================================ */

export function useTween(
  from: number,
  to: number,
  duration: number = 300,
  easing: EasingFunction = easeOutCubic
) {
  const [value, setValue] = useState(from);
  const [isAnimating, setIsAnimating] = useState(false);

  const start = useCallback(() => {
    setIsAnimating(true);
    const startTime = performance.now();

    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      const t = Math.min(elapsed / duration, 1);
      const easedT = easing(t);

      setValue(from + (to - from) * easedT);

      if (t < 1) {
        requestAnimationFrame(animate);
      } else {
        setIsAnimating(false);
      }
    };

    requestAnimationFrame(animate);
  }, [from, to, duration, easing]);

  return { value, start, isAnimating };
}
