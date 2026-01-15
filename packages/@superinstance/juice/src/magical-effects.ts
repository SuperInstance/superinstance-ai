/**
 * SuperInstance.AI - Magical Effects for Vibe-Coding
 *
 * Creates delightful, magical experiences during coding sessions.
 * Particle effects, sound effects, haptic feedback, and celebrations.
 *
 * @module magical-effects
 */

export interface ParticleConfig {
  count: number;
  colors: string[];
  size: { min: number; max: number };
  speed: { min: number; max: number };
  lifetime: number;
  gravity: number;
  spread: number;
}

export interface SoundEffect {
  type: 'success' | 'error' | 'typing' | 'complete' | 'magic' | 'celebration';
  volume?: number;
  pitch?: number;
}

export interface HapticPattern {
  intensity: number;
  duration: number;
  pattern: number[];
}

export interface CelebrationConfig {
  type: 'confetti' | 'fireworks' | 'sparkles' | 'rainbow' | 'cascade';
  duration: number;
  intensity: number;
}

// ============================================================================
// Particle System
// ============================================================================

export class ParticleSystem {
  private particles: Map<string, Particle[]> = new Map();
  private animationFrame: number | null = null;

  /**
   * Create a burst of particles at a specific location
   */
  burst(
    canvasId: string,
    x: number,
    y: number,
    config: Partial<ParticleConfig> = {}
  ): void {
    const canvas = document.getElementById(canvasId) as HTMLCanvasElement;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const particleConfig: ParticleConfig = {
      count: 50,
      colors: ['#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', '#98D8C8'],
      size: { min: 2, max: 6 },
      speed: { min: 1, max: 3 },
      lifetime: 1000,
      gravity: 0.1,
      spread: Math.PI * 2,
      ...config,
    };

    const particles: Particle[] = [];

    for (let i = 0; i < particleConfig.count; i++) {
      const angle = Math.random() * particleConfig.spread;
      const speed =
        particleConfig.speed.min +
        Math.random() * (particleConfig.speed.max - particleConfig.speed.min);

      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size:
          particleConfig.size.min +
          Math.random() * (particleConfig.size.max - particleConfig.size.min),
        color: particleConfig.colors[Math.floor(Math.random() * particleConfig.colors.length)],
        alpha: 1,
        lifetime: particleConfig.lifetime,
        birth: Date.now(),
      });
    }

    if (!this.particles.has(canvasId)) {
      this.particles.set(canvasId, []);
    }
    this.particles.get(canvasId)!.push(...particles);

    if (!this.animationFrame) {
      this.startAnimation(canvas, ctx);
    }
  }

  /**
   * Create magical sparkle trail following cursor
   */
  sparkleTrail(canvasId: string, x: number, y: number): void {
    this.burst(canvasId, x, y, {
      count: 5,
      colors: ['#FFD700', '#FFA500', '#FF69B4', '#00CED1'],
      size: { min: 1, max: 3 },
      speed: { min: 0.5, max: 1.5 },
      lifetime: 500,
      gravity: 0,
      spread: Math.PI * 2,
    });
  }

  /**
   * Create code generation visualization
   */
  codeGenEffect(canvasId: string, line: number, column: number): void {
    const canvas = document.getElementById(canvasId) as HTMLCanvasElement;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = column * 8; // Approximate character width
    const y = line * 16; // Approximate line height

    this.burst(canvasId, x, y, {
      count: 20,
      colors: ['#00FF00', '#00FFFF', '#FFFFFF'],
      size: { min: 2, max: 4 },
      speed: { min: 1, max: 2 },
      lifetime: 800,
      gravity: -0.05,
      spread: Math.PI,
    });
  }

  private startAnimation(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D): void {
    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      let hasParticles = false;

      for (const [canvasId, particles] of this.particles.entries()) {
        if (particles.length === 0) continue;

        hasParticles = true;
        const now = Date.now();

        // Update and draw particles
        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i];
          const age = now - p.birth;

          if (age > p.lifetime) {
            particles.splice(i, 1);
            continue;
          }

          // Physics
          p.vy += p.gravity;
          p.x += p.vx;
          p.y += p.vy;
          p.alpha = 1 - age / p.lifetime;

          // Draw
          ctx.globalAlpha = p.alpha;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }

        // Clean up empty particle arrays
        if (particles.length === 0) {
          this.particles.delete(canvasId);
        }
      }

      ctx.globalAlpha = 1;

      if (hasParticles) {
        this.animationFrame = requestAnimationFrame(animate);
      } else {
        this.animationFrame = null;
      }
    };

    animate();
  }

  /**
   * Clear all particles
   */
  clear(): void {
    this.particles.clear();
    if (this.animationFrame) {
      cancelAnimationFrame(this.animationFrame);
      this.animationFrame = null;
    }
  }
}

// ============================================================================
// Sound Effects
// ============================================================================

export class SoundEffects {
  private audioContext: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private enabled = true;
  private volume = 0.3;

  /**
   * Initialize the Web Audio API
   */
  private initContext(): void {
    if (!this.audioContext) {
      this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      this.masterGain = this.audioContext.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.audioContext.destination);
    }
  }

  /**
   * Play a sound effect
   */
  play(effect: SoundEffect): void {
    if (!this.enabled) return;

    this.initContext();
    if (!this.audioContext || !this.masterGain) return;

    const { type, volume = 1, pitch = 1 } = effect;
    const now = this.audioContext.currentTime;

    switch (type) {
      case 'success':
        this.playChord([523.25, 659.25, 783.99], 0.1, volume * pitch); // C major
        break;
      case 'error':
        this.playChord([200, 150], 0.2, volume * pitch); // Dissonant
        break;
      case 'typing':
        this.playTypingSound(volume * pitch);
        break;
      case 'complete':
        this.playChord([523.25, 659.25, 783.99, 1046.50], 0.3, volume * pitch); // C major octave
        break;
      case 'magic':
        this.playMagicSound(volume * pitch);
        break;
      case 'celebration':
        this.playCelebrationSound(volume * pitch);
        break;
    }
  }

  private playChord(frequencies: number[], duration: number, volume: number): void {
    if (!this.audioContext || !this.masterGain) return;

    const now = this.audioContext.currentTime;

    frequencies.forEach(freq => {
      const oscillator = this.audioContext!.createOscillator();
      const gainNode = this.audioContext!.createGain();

      oscillator.type = 'sine';
      oscillator.frequency.value = freq;

      gainNode.gain.setValueAtTime(volume * 0.3, now);
      gainNode.gain.exponentialRampToValueAtTime(0.01, now + duration);

      oscillator.connect(gainNode);
      gainNode.connect(this.masterGain!);

      oscillator.start(now);
      oscillator.stop(now + duration);
    });
  }

  private playTypingSound(volume: number): void {
    if (!this.audioContext || !this.masterGain) return;

    const now = this.audioContext.currentTime;
    const oscillator = this.audioContext.createOscillator();
    const gainNode = this.audioContext.createGain();

    oscillator.type = 'triangle';
    oscillator.frequency.value = 800 + Math.random() * 200;

    gainNode.gain.setValueAtTime(volume * 0.1, now);
    gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.05);

    oscillator.connect(gainNode);
    gainNode.connect(this.masterGain);

    oscillator.start(now);
    oscillator.stop(now + 0.05);
  }

  private playMagicSound(volume: number): void {
    if (!this.audioContext || !this.masterGain) return;

    const now = this.audioContext.currentTime;

    // Create ascending magical sweep
    for (let i = 0; i < 5; i++) {
      const oscillator = this.audioContext.createOscillator();
      const gainNode = this.audioContext.createGain();

      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(400 + i * 200, now);
      oscillator.frequency.exponentialRampToValueAtTime(800 + i * 200, now + 0.3);

      gainNode.gain.setValueAtTime(volume * 0.2, now);
      gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.3);

      oscillator.connect(gainNode);
      gainNode.connect(this.masterGain);

      oscillator.start(now);
      oscillator.stop(now + 0.3);
    }
  }

  private playCelebrationSound(volume: number): void {
    if (!this.audioContext || !this.masterGain) return;

    const now = this.audioContext.currentTime;

    // Fanfare
    const notes = [523.25, 659.25, 783.99, 1046.50, 783.99, 659.25, 523.25];
    notes.forEach((freq, i) => {
      const oscillator = this.audioContext!.createOscillator();
      const gainNode = this.audioContext!.createGain();

      oscillator.type = 'square';
      oscillator.frequency.value = freq;

      const startTime = now + i * 0.1;
      gainNode.gain.setValueAtTime(volume * 0.2, startTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, startTime + 0.2);

      oscillator.connect(gainNode);
      gainNode.connect(this.masterGain!);

      oscillator.start(startTime);
      oscillator.stop(startTime + 0.2);
    });
  }

  /**
   * Enable or disable sound effects
   */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  /**
   * Set master volume
   */
  setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.masterGain) {
      this.masterGain.gain.value = this.volume;
    }
  }
}

// ============================================================================
// Haptic Feedback
// ============================================================================

export class HapticFeedback {
  private supported = false;

  constructor() {
    this.checkSupport();
  }

  private checkSupport(): void {
    this.supported =
      'vibrate' in navigator && typeof (navigator as any).vibrate === 'function';
  }

  /**
   * Trigger haptic feedback
   */
  trigger(pattern: HapticPattern): void {
    if (!this.supported) return;

    const { intensity, duration, pattern: patternArray } = pattern;

    // Scale pattern by intensity
    const scaledPattern = patternArray.map(t => t * intensity * duration);
    (navigator as any).vibrate(scaledPattern);
  }

  /**
   * Success feedback pattern
   */
  success(): void {
    this.trigger({
      intensity: 0.7,
      duration: 100,
      pattern: [0, 50, 50, 50],
    });
  }

  /**
   * Error feedback pattern
   */
  error(): void {
    this.trigger({
      intensity: 0.5,
      duration: 100,
      pattern: [0, 100, 50, 100],
    });
  }

  /**
   * Typing feedback pattern
   */
  typing(): void {
    this.trigger({
      intensity: 0.3,
      duration: 10,
      pattern: [0, 10],
    });
  }

  /**
   * Magic feedback pattern
   */
  magic(): void {
    this.trigger({
      intensity: 0.6,
      duration: 50,
      pattern: [0, 30, 20, 30, 20, 50],
    });
  }
}

// ============================================================================
// Celebrations
// ============================================================================

export class Celebrations {
  private particleSystem: ParticleSystem;
  private soundEffects: SoundEffects;
  private haptic: HapticFeedback;

  constructor() {
    this.particleSystem = new ParticleSystem();
    this.soundEffects = new SoundEffects();
    this.haptic = new HapticFeedback();
  }

  /**
   * Trigger a celebration effect
   */
  celebrate(config: CelebrationConfig): void {
    const canvasId = 'celebration-canvas';

    // Create canvas if it doesn't exist
    if (!document.getElementById(canvasId)) {
      const canvas = document.createElement('canvas');
      canvas.id = canvasId;
      canvas.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
        z-index: 9999;
      `;
      document.body.appendChild(canvas);
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    }

    switch (config.type) {
      case 'confetti':
        this.confetti(canvasId, config);
        break;
      case 'fireworks':
        this.fireworks(canvasId, config);
        break;
      case 'sparkles':
        this.sparkles(canvasId, config);
        break;
      case 'rainbow':
        this.rainbow(canvasId, config);
        break;
      case 'cascade':
        this.cascade(canvasId, config);
        break;
    }

    // Play sound
    this.soundEffects.play({ type: 'celebration' });

    // Haptic feedback
    this.haptic.magic();
  }

  private confetti(canvasId: string, config: CelebrationConfig): void {
    const canvas = document.getElementById(canvasId) as HTMLCanvasElement;
    if (!canvas) return;

    const colors = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', '#98D8C8', '#F7DC6F'];

    for (let i = 0; i < config.intensity * 100; i++) {
      setTimeout(() => {
        this.particleSystem.burst(canvasId, {
          x: Math.random() * canvas.width,
          y: -50,
        } as any, {
          count: 10,
          colors,
          size: { min: 5, max: 10 },
          speed: { min: 2, max: 5 },
          lifetime: 3000,
          gravity: 0.2,
          spread: Math.PI,
        });
      }, i * 20);
    }
  }

  private fireworks(canvasId: string, config: CelebrationConfig): void {
    const canvas = document.getElementById(canvasId) as HTMLCanvasElement;
    if (!canvas) return;

    const colors = ['#FF0080', '#FF8C00', '#40E0D0', '#FFD700', '#9400D3'];

    for (let i = 0; i < config.intensity * 5; i++) {
      setTimeout(() => {
        const x = Math.random() * canvas.width;
        const y = Math.random() * canvas.height * 0.5;

        this.particleSystem.burst(canvasId, x, y, {
          count: 50,
          colors: [colors[Math.floor(Math.random() * colors.length)]],
          size: { min: 3, max: 6 },
          speed: { min: 3, max: 6 },
          lifetime: 1500,
          gravity: 0.15,
          spread: Math.PI * 2,
        });
      }, i * 300);
    }
  }

  private sparkles(canvasId: string, config: CelebrationConfig): void {
    const canvas = document.getElementById(canvasId) as HTMLCanvasElement;
    if (!canvas) return;

    for (let i = 0; i < config.intensity * 200; i++) {
      setTimeout(() => {
        this.particleSystem.burst(canvasId, {
          x: Math.random() * canvas.width,
          y: Math.random() * canvas.height,
        } as any, {
          count: 3,
          colors: ['#FFD700', '#FFA500', '#FFFF00'],
          size: { min: 2, max: 4 },
          speed: { min: 0.5, max: 1 },
          lifetime: 800,
          gravity: 0,
          spread: Math.PI * 2,
        });
      }, i * 10);
    }
  }

  private rainbow(canvasId: string, config: CelebrationConfig): void {
    const canvas = document.getElementById(canvasId) as HTMLCanvasElement;
    if (!canvas) return;

    const colors = ['#FF0000', '#FF7F00', '#FFFF00', '#00FF00', '#0000FF', '#4B0082', '#9400D3'];

    for (let i = 0; i < colors.length; i++) {
      setTimeout(() => {
        for (let j = 0; j < config.intensity * 20; j++) {
          this.particleSystem.burst(canvasId, {
            x: (canvas.width / colors.length) * i + Math.random() * 100,
            y: canvas.height,
          } as any, {
            count: 5,
            colors: [colors[i]],
            size: { min: 4, max: 8 },
            speed: { min: 3, max: 6 },
            lifetime: 2500,
            gravity: -0.1,
            spread: Math.PI / 4,
          });
        }
      }, i * 200);
    }
  }

  private cascade(canvasId: string, config: CelebrationConfig): void {
    const canvas = document.getElementById(canvasId) as HTMLCanvasElement;
    if (!canvas) return;

    const colors = ['#00CED1', '#20B2AA', '#48D1CC', '#40E0D0', '#00FFFF'];

    for (let i = 0; i < config.intensity * 50; i++) {
      setTimeout(() => {
        const x = Math.random() * canvas.width;

        for (let j = 0; j < 5; j++) {
          setTimeout(() => {
            this.particleSystem.burst(canvasId, x, -j * 20, {
              count: 8,
              colors,
              size: { min: 3, max: 6 },
              speed: { min: 2, max: 4 },
              lifetime: 2000,
              gravity: 0.15,
              spread: Math.PI / 3,
            });
          }, j * 100);
        }
      }, i * 100);
    }
  }
}

// ============================================================================
// Types
// ============================================================================

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  lifetime: number;
  birth: number;
}

// ============================================================================
// Exports
// ============================================================================

export const particleSystem = new ParticleSystem();
export const soundEffects = new SoundEffects();
export const hapticFeedback = new HapticFeedback();
export const celebrations = new Celebrations();
