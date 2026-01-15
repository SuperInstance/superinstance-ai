/**
 * Celebration Engine
 *
 * Manages celebrations, rewards, and positive reinforcement
 * to build confidence and intrinsic motivation.
 */

import { CelebrationType } from '../types/achievement';

/**
 * Celebration configuration
 */
export interface CelebrationConfig {
  type: CelebrationType;
  duration: number;
  intensity: 'subtle' | 'moderate' | 'high';
  sound?: string;
  music?: string;
  message: string;
  subMessage?: string;
  showBadge?: boolean;
  showPoints?: boolean;
  shareable?: boolean;
}

/**
 * Pre-configured celebrations for different achievement types
 */
export const CELEBRATIONS: Record<CelebrationType, CelebrationConfig> = {
  'confetti-explosion': {
    type: 'confetti-explosion',
    duration: 3000,
    intensity: 'high',
    sound: 'cheer',
    message: 'You did it!',
    subMessage: 'Amazing work!',
    showBadge: true,
    showPoints: true,
    shareable: true,
  },

  'fireworks': {
    type: 'fireworks',
    duration: 5000,
    intensity: 'high',
    sound: 'fireworks',
    music: 'triumphant',
    message: 'Incredible!',
    subMessage: 'You\'re a star!',
    showBadge: true,
    showPoints: true,
    shareable: true,
  },

  'spotlight': {
    type: 'spotlight',
    duration: 4000,
    intensity: 'moderate',
    sound: 'applause',
    message: 'Look at you go!',
    subMessage: 'You\'re making great progress!',
    showBadge: true,
    showPoints: true,
    shareable: false,
  },

  'parade': {
    type: 'parade',
    duration: 6000,
    intensity: 'high',
    sound: 'fanfare',
    music: 'victory',
    message: 'LEGENDARY!',
    subMessage: 'You\'ve achieved something extraordinary!',
    showBadge: true,
    showPoints: true,
    shareable: true,
  },

  'triumphant-fanfare': {
    type: 'triumphant-fanfare',
    duration: 5000,
    intensity: 'high',
    sound: 'trumpet-fanfare',
    music: 'epic',
    message: 'MASTERY ACHIEVED!',
    subMessage: 'You\'ve joined the elite!',
    showBadge: true,
    showPoints: true,
    shareable: true,
  },

  'subtle-glow': {
    type: 'subtle-glow',
    duration: 2000,
    intensity: 'subtle',
    sound: 'gentle-chime',
    message: 'Great job!',
    showBadge: false,
    showPoints: false,
    shareable: false,
  },
};

/**
 * Celebration Engine class
 */
export class CelebrationEngine {
  private activeCelebrations: Map<string, CelebrationConfig> = new Map();
  private celebrationQueue: CelebrationConfig[] = [];
  private isCelebrating = false;

  /**
   * Trigger a celebration
   */
  celebrate(celebrationType: CelebrationType, customMessage?: string): void {
    const config = CELEBRATIONS[celebrationType];

    if (customMessage) {
      config.message = customMessage;
    }

    this.celebrationQueue.push(config);
    this.processQueue();
  }

  /**
   * Process celebration queue (prevent overlapping celebrations)
   */
  private processQueue(): void {
    if (this.isCelebrating || this.celebrationQueue.length === 0) {
      return;
    }

    const celebration = this.celebrationQueue.shift();
    if (!celebration) {
      return;
    }

    this.isCelebrating = true;
    this.runCelebration(celebration);
  }

  /**
   * Run a celebration
   */
  private runCelebration(config: CelebrationConfig): void {
    const celebrationId = `celebration-${Date.now()}`;
    this.activeCelebrations.set(celebrationId, config);

    // Trigger visual effects
    this.triggerVisualEffects(config);

    // Trigger audio
    this.triggerAudio(config);

    // Auto-dismiss after duration
    setTimeout(() => {
      this.endCelebration(celebrationId);
    }, config.duration);
  }

  /**
   * Trigger visual effects
   */
  private triggerVisualEffects(config: CelebrationConfig): void {
    // This would integrate with a visual effects library
    // Examples: confetti, fireworks, spotlight, etc.

    const event = new CustomEvent('celebration-start', {
      detail: {
        type: config.type,
        intensity: config.intensity,
        message: config.message,
        subMessage: config.subMessage,
        showBadge: config.showBadge,
        showPoints: config.showPoints,
      },
    });

    window.dispatchEvent(event);
  }

  /**
   * Trigger audio effects
   */
  private triggerAudio(config: CelebrationConfig): void {
    if (config.sound) {
      this.playSound(config.sound);
    }

    if (config.music) {
      this.playMusic(config.music);
    }
  }

  /**
   * Play sound effect
   */
  private playSound(sound: string): void {
    // Integrate with audio system
    const event = new CustomEvent('play-sound', {
      detail: { sound },
    });
    window.dispatchEvent(event);
  }

  /**
   * Play music
   */
  private playMusic(music: string): void {
    // Integrate with audio system
    const event = new CustomEvent('play-music', {
      detail: { music },
    });
    window.dispatchEvent(event);
  }

  /**
   * End a celebration
   */
  private endCelebration(celebrationId: string): void {
    this.activeCelebrations.delete(celebrationId);
    this.isCelebrating = false;

    // Process next celebration in queue
    this.processQueue();
  }

  /**
   * Get active celebrations
   */
  getActiveCelebrations(): CelebrationConfig[] {
    return Array.from(this.activeCelebrations.values());
  }

  /**
   * Check if currently celebrating
   */
  isCurrentlyCelebrating(): boolean {
    return this.isCelebrating;
  }

  /**
   * Clear all celebrations (emergency stop)
   */
  clearAllCelebrations(): void {
    this.activeCelebrations.clear();
    this.celebrationQueue = [];
    this.isCelebrating = false;
  }
}

/**
 * Singleton instance
 */
let celebrationEngineInstance: CelebrationEngine | null = null;

export function getCelebrationEngine(): CelebrationEngine {
  if (!celebrationEngineInstance) {
    celebrationEngineInstance = new CelebrationEngine();
  }
  return celebrationEngineInstance;
}
