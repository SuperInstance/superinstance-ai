/**
 * SuperInstance.AI - Animation Easing Functions
 *
 * Natural motion curves for smooth animations.
 * Based on Robert Penner's easing functions.
 */

/**
 * Linear easing (no easing)
 */
export function linear(t: number): number {
  return t;
}

/**
 * Quad easing
 */
export function easeInQuad(t: number): number { return t * t; }
export function easeOutQuad(t: number): number { return t * (2 - t); }
export function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
}

/**
 * Cubic easing
 */
export function easeInCubic(t: number): number { return t * t * t; }
export function easeOutCubic(t: number): number { return --t * t * t + 1; }
export function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : (t - 1) * (2 * t - 2) * (2 * t - 2) + 1;
}

/**
 * Quart easing
 */
export function easeInQuart(t: number): number { return t * t * t * t; }
export function easeOutQuart(t: number): number { return 1 - --t * t * t * t; }
export function easeInOutQuart(t: number): number {
  return t < 0.5 ? 8 * t * t * t * t : 1 - 8 * --t * t * t * t;
}

/**
 * Quint easing
 */
export function easeInQuint(t: number): number { return t * t * t * t * t; }
export function easeOutQuint(t: number): number { return 1 + --t * t * t * t * t; }
export function easeInOutQuint(t: number): number {
  return t < 0.5 ? 16 * t * t * t * t * t : 1 + 16 * --t * t * t * t * t;
}

/**
 * Sine easing
 */
export function easeInSine(t: number): number { return 1 - Math.cos((t * Math.PI) / 2); }
export function easeOutSine(t: number): number { return Math.sin((t * Math.PI) / 2); }
export function easeInOutSine(t: number): number { return -(Math.cos(Math.PI * t) - 1) / 2; }

/**
 * Exponential easing
 */
export function easeInExpo(t: number): number { return (t === 0 ? 0 : Math.pow(2, 10 * t - 10)); }
export function easeOutExpo(t: number): number { return (t === 1 ? 1 : 1 - Math.pow(2, -10 * t)); }
export function easeInOutExpo(t: number): number {
  if (t === 0) return 0;
  if (t === 1) return 1;
  if (t < 0.5) return Math.pow(2, 20 * t - 10) / 2;
  return (2 - Math.pow(2, -20 * t + 10)) / 2;
}

/**
 * Circular easing
 */
export function easeInCirc(t: number): number { return 1 - Math.sqrt(1 - t * t); }
export function easeOutCirc(t: number): number { return Math.sqrt(1 - --t * t); }
export function easeInOutCirc(t: number): number {
  return t < 0.5
    ? (1 - Math.sqrt(1 - 4 * t * t)) / 2
    : (Math.sqrt(1 - Math.pow(-2 * t + 2, 2)) + 1) / 2;
}

/**
 * Back easing (overshoot)
 */
const c1 = 1.70158;
const c2 = c1 * 1.525;
const c3 = c1 + 1;
const c4 = (2 * Math.PI) / 3;
const c5 = (2 * Math.PI) / 4.5;

export function easeInBack(t: number): number { return c3 * t * t * t - c1 * t * t; }
export function easeOutBack(t: number): number { return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }
export function easeInOutBack(t: number): number {
  return t < 0.5
    ? (Math.pow(2 * t, 2) * ((c2 + 1) * 2 * t - c2)) / 2
    : (Math.pow(2 * t - 2, 2) * ((c2 + 1) * (t * 2 - 2) + c2) + 2) / 2;
}

/**
 * Elastic easing
 */
export function easeInElastic(t: number): number {
  return t === 0 ? 0 : t === 1 ? 1 : -Math.pow(2, 10 * t - 10) * Math.sin((t * 10 - 10.75) * c4);
}
export function easeOutElastic(t: number): number {
  return t === 0 ? 0 : t === 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
}
export function easeInOutElastic(t: number): number {
  return t === 0
    ? 0
    : t === 1
    ? 1
    : t < 0.5
    ? -(Math.pow(2, 20 * t - 10) * Math.sin((20 * t - 11.125) * c5)) / 2
    : (Math.pow(2, -20 * t + 10) * Math.sin((20 * t - 11.125) * c5)) / 2 + 1;
}

/**
 * Bounce easing
 */
export function easeInBounce(t: number): number { return 1 - easeOutBounce(1 - t); }
export function easeOutBounce(t: number): number {
  const n1 = 7.5625;
  const d1 = 2.75;
  if (t < 1 / d1) {
    return n1 * t * t;
  } else if (t < 2 / d1) {
    return n1 * (t -= 1.5 / d1) * t + 0.75;
  } else if (t < 2.5 / d1) {
    return n1 * (t -= 2.25 / d1) * t + 0.9375;
  } else {
    return n1 * (t -= 2.625 / d1) * t + 0.984375;
  }
}
export function easeInOutBounce(t: number): number {
  return t < 0.5 ? (1 - easeOutBounce(1 - 2 * t)) / 2 : (1 + easeOutBounce(2 * t - 1)) / 2;
}

/**
 * Easing function type
 */
export type EasingFunction = (t: number) => number;

/**
 * Easing function map
 */
export const easingFunctions: Record<string, EasingFunction> = {
  linear,
  easeInQuad, easeOutQuad, easeInOutQuad,
  easeInCubic, easeOutCubic, easeInOutCubic,
  easeInQuart, easeOutQuart, easeInOutQuart,
  easeInQuint, easeOutQuint, easeInOutQuint,
  easeInSine, easeOutSine, easeInOutSine,
  easeInExpo, easeOutExpo, easeInOutExpo,
  easeInCirc, easeOutCirc, easeInOutCirc,
  easeInBack, easeOutBack, easeInOutBack,
  easeInElastic, easeOutElastic, easeInOutElastic,
  easeInBounce, easeOutBounce, easeInOutBounce,
};

/**
 * Get easing function by name
 */
export function getEasing(name: string): EasingFunction {
  return easingFunctions[name] || easeOutCubic;
}

/**
 * Interpolate between two values using easing
 */
export function ease(from: number, to: number, progress: number, easing: EasingFunction = easeOutCubic): number {
  return from + (to - from) * easing(Math.max(0, Math.min(1, progress)));
}

/**
 * Interpolate a vector using easing
 */
export function easeVector(
  from: { x: number; y: number },
  to: { x: number; y: number },
  progress: number,
  easing: EasingFunction = easeOutCubic
): { x: number; y: number } {
  return {
    x: ease(from.x, to.x, progress, easing),
    y: ease(from.y, to.y, progress, easing),
  };
}

/**
 * Interpolate a color using easing
 */
export function easeColor(
  from: string,
  to: string,
  progress: number,
  easing: EasingFunction = easeOutCubic
): string {
  const fromRgb = hexToRgb(from);
  const toRgb = hexToRgb(to);
  const t = easing(Math.max(0, Math.min(1, progress)));

  const r = Math.round(ease(fromRgb.r, toRgb.r, t));
  const g = Math.round(ease(fromRgb.g, toRgb.g, t));
  const b = Math.round(ease(fromRgb.b, toRgb.b, t));

  return rgbToHex(r, g, b);
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? { r: parseInt(result[1], 16), g: parseInt(result[2], 16), b: parseInt(result[3], 16) }
    : { r: 0, g: 0, b: 0 };
}

function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join('');
}
