/**
 * SuperInstance.AI - Juice Effects Library
 *
 * "Juice" = The satisfying micro-interactions that make games feel great.
 * Based on game feel research and classic juice techniques.
 */

import { easeOutBack, easeOutElastic, springPresets } from '@superinstance/animation';

/* ============================================================================
   Types
   ============================================================================ */

export interface JuiceConfig {
  /** Global intensity multiplier (0-2) */
  intensity: 'low' | 'medium' | 'high';
  /** Respect reduced motion preference */
  reducedMotion: boolean;
}

export interface ButtonJuiceEffect {
  scale: number;
  ripple: { x: number; y: number; radius: number; alpha: number } | null;
}

export interface TokenCollectEffect {
  position: { x: number; y: number };
  target: { x: number; y: number };
  progress: number;
  particles: Particle[];
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  type: 'circle' | 'square' | 'sparkle' | 'heart';
}

/* ============================================================================
   Juice Manager
   ============================================================================ */

class JuiceManagerImpl {
  private config: JuiceConfig = {
    intensity: 'medium',
    reducedMotion: false,
  };

  private intensityMultipliers = {
    low: 0.5,
    medium: 1.0,
    high: 1.5,
  };

  setConfig(config: Partial<JuiceConfig>): void {
    this.config = { ...this.config, ...config };
  }

  getConfig(): JuiceConfig {
    return this.config;
  }

  get intensity(): number {
    return this.intensityMultipliers[this.config.intensity];
  }

  get shouldReduceMotion(): boolean {
    return this.config.reducedMotion;
  }
}

export const JuiceManager = new JuiceManagerImpl();

/* ============================================================================
   Button Press Juice
   ============================================================================ */

export function createButtonJuice(x: number, y: number): ButtonJuiceEffect {
  if (JuiceManager.shouldReduceMotion) {
    return { scale: 0.95, ripple: null };
  }

  return {
    scale: 0.9 + (1 - JuiceManager.intensity * 0.1),
    ripple: {
      x,
      y,
      radius: 0,
      alpha: 1,
    },
  };
}

export function updateButtonJuice(effect: ButtonJuiceEffect, dt: number): ButtonJuiceEffect {
  // Scale springs back
  const newScale = effect.scale + (1 - effect.scale) * 10 * dt;

  // Ripple expands and fades
  let newRipple = effect.ripple;
  if (newRipple) {
    newRipple = {
      ...newRipple,
      radius: newRipple.radius + 200 * dt,
      alpha: newRipple.alpha - 2 * dt,
    };
    if (newRipple.alpha <= 0) newRipple = null;
  }

  return { scale: newScale, ripple: newRipple };
}

/* ============================================================================
   Token Collect Juice
   ============================================================================ */

export function createTokenCollectEffect(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  color: string = '#74B9FF'
): TokenCollectEffect {
  return {
    position: { x: fromX, y: fromY },
    target: { x: toX, y: toY },
    progress: 0,
    particles: createParticles(fromX, fromY, color, 8),
  };
}

export function updateTokenCollect(effect: TokenCollectEffect, dt: number): TokenCollectEffect {
  const speed = 3 * JuiceManager.intensity;
  const newProgress = Math.min(effect.progress + speed * dt, 1);

  // Easing for satisfying "snap" at end
  const t = easeOutBack(newProgress);
  const newX = effect.position.x + (effect.target.x - effect.position.x) * t;
  const newY = effect.position.y + (effect.target.y - effect.position.y) * t;

  // Update particles
  const newParticles = effect.particles
    .map(p => updateParticle(p, dt))
    .filter(p => p.life > 0);

  return {
    position: { x: newX, y: newY },
    target: effect.target,
    progress: newProgress,
    particles: newParticles,
  };
}

/* ============================================================================
   Achievement/Success Juice
   ============================================================================ */

export interface AchievementEffect {
  confetti: Particle[];
  flash: { alpha: number };
  scale: number;
  text: string;
}

export function createAchievementEffect(text: string, x: number, y: number): AchievementEffect {
  const confetti: Particle[] = [];

  // Create confetti burst
  const count = 30 * JuiceManager.intensity;
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count;
    const speed = 200 + Math.random() * 200;
    confetti.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 100, // Upward bias
      life: 1,
      maxLife: 1,
      size: 4 + Math.random() * 6,
      color: `hsl(${Math.random() * 360}, 70%, 60%)`,
      type: Math.random() > 0.5 ? 'square' : 'circle',
    });
  }

  return {
    confetti,
    flash: { alpha: 1 },
    scale: 0,
    text,
  };
}

export function updateAchievement(effect: AchievementEffect, dt: number): AchievementEffect {
  // Scale up with elastic
  const newScale = Math.min(effect.scale + 5 * dt, 1);

  // Fade flash
  const newFlash = { alpha: Math.max(0, effect.flash.alpha - 3 * dt) };

  // Update confetti
  const newConfetti = effect.confetti
    .map(p => {
      const updated = updateParticle(p, dt);
      // Add gravity
      updated.vy += 500 * dt;
      updated.x += updated.vx * dt;
      updated.y += updated.vy * dt;
      return updated;
    })
    .filter(p => p.life > 0);

  return {
    confetti: newConfetti,
    flash: newFlash,
    scale: newScale,
    text: effect.text,
  };
}

/* ============================================================================
   Error/Shake Juice
   ============================================================================ */

export interface ShakeEffect {
  offset: { x: number; y: number };
  intensity: number;
  duration: number;
  elapsed: number;
}

export function createShakeEffect(intensity: number = 10, duration: number = 0.3): ShakeEffect {
  return {
    offset: { x: 0, y: 0 },
    intensity: intensity * JuiceManager.intensity,
    duration,
    elapsed: 0,
  };
}

export function updateShake(effect: ShakeEffect, dt: number): ShakeEffect {
  const newElapsed = effect.elapsed + dt;
  const progress = newElapsed / effect.duration;

  if (progress >= 1) {
    return { ...effect, offset: { x: 0, y: 0 }, elapsed: effect.duration };
  }

  // Decay intensity over time
  const currentIntensity = effect.intensity * (1 - progress);

  // Random shake offset
  const angle = Math.random() * Math.PI * 2;
  const magnitude = Math.random() * currentIntensity;

  return {
    ...effect,
    offset: {
      x: Math.cos(angle) * magnitude,
      y: Math.sin(angle) * magnitude,
    },
    elapsed: newElapsed,
  };
}

/* ============================================================================
   Particle System
   ============================================================================ */

export function createParticles(
  x: number,
  y: number,
  color: string,
  count: number,
  type: Particle['type'] = 'circle'
): Particle[] {
  const particles: Particle[] = [];

  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 50 + Math.random() * 150;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 50,
      life: 1,
      maxLife: 0.5 + Math.random() * 0.5,
      size: 2 + Math.random() * 4,
      color,
      type,
    });
  }

  return particles;
}

export function updateParticle(p: Particle, dt: number): Particle {
  return {
    ...p,
    x: p.x + p.vx * dt,
    y: p.y + p.vy * dt,
    vy: p.vy + 200 * dt, // Gravity
    life: Math.max(0, p.life - dt / p.maxLife),
  };
}

/* ============================================================================
   Skill Progress Juice
   ============================================================================ */

export interface SkillProgressEffect {
  fillLevel: number;
  targetLevel: number;
  particles: Particle[];
  glowIntensity: number;
}

export function createSkillProgressEffect(from: number, to: number): SkillProgressEffect {
  return {
    fillLevel: from,
    targetLevel: to,
    particles: [],
    glowIntensity: 1,
  };
}

export function updateSkillProgress(effect: SkillProgressEffect, dt: number): SkillProgressEffect {
  // Smooth fill
  const newFillLevel = effect.fillLevel + (effect.targetLevel - effect.fillLevel) * 5 * dt;

  // Emit particles when filling
  const newParticles = [...effect.particles];
  if (newFillLevel < effect.targetLevel && Math.random() < 0.3) {
    // Add particle at the fill edge
    // (would need position context in real implementation)
  }

  // Decay glow
  const newGlowIntensity = Math.max(0, effect.glowIntensity - 2 * dt);

  return {
    fillLevel: newFillLevel,
    targetLevel: effect.targetLevel,
    particles: newParticles.filter(p => p.life > 0).map(p => updateParticle(p, dt)),
    glowIntensity: newGlowIntensity,
  };
}

/* ============================================================================
   Utility Functions
   ============================================================================ */

/**
 * Check if reduced motion is preferred
 */
export function checkReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Initialize juice manager with system preferences
 */
export function initJuice(): void {
  JuiceManager.setConfig({ reducedMotion: checkReducedMotion() });

  // Listen for changes
  if (typeof window !== 'undefined') {
    window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', (e) => {
      JuiceManager.setConfig({ reducedMotion: e.matches });
    });
  }
}

/**
 * Play haptic feedback if available
 */
export function haptic(pattern: 'light' | 'medium' | 'heavy' | 'success' | 'error'): void {
  if (typeof navigator === 'undefined' || !navigator.vibrate) return;

  const patterns = {
    light: 10,
    medium: 20,
    heavy: 30,
    success: [10, 50, 10],
    error: [20, 30, 20, 30, 20],
  };

  navigator.vibrate(patterns[pattern]);
}
