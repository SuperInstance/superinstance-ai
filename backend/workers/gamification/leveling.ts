/**
 * Leveling System
 *
 * Manages XP-based progression, level calculations, and level-up rewards.
 * Features exponential XP curves with milestone rewards.
 */

import type {
  LevelInfo,
  LevelReward,
  XPEvent,
  XPEventType,
  XPMultiplier,
  UserGamificationProfile,
} from './types';

// ============================================================================
// LEVEL CONFIGURATION
// ============================================================================

export const LEVEL_CONFIG = {
  maxLevel: 200,
  baseXP: 100,
  xpMultiplier: 1.15, // 15% increase per level
  xpCurveExponent: 1.5, // Slightly exponential curve
  earlyLevelsBonus: 5, // First 5 levels have reduced XP requirements
  lateLevelBonus: 150, // After level 150, curve flattens
} as const;

// ============================================================================
// XP AMOUNTS
// ============================================================================

export const XP_AMOUNTS: Record<XPEventType, number> = {
  session_complete: 50,
  puzzle_solve: 25,
  puzzle_create: 75,
  achievement_unlock: 100,
  challenge_complete: 150,
  streak_bonus: 100,
  tutorial_complete: 30,
  agent_train: 40,
  simulation_run: 20,
  community_share: 50,
  help_provided: 35,
  level_bonus: 200,
  event_bonus: 0, // Variable
};

// ============================================================================
// LEVEL TITLES
// ============================================================================

export const LEVEL_TITLES: Record<number, string> = {
  1: 'Novice Learner',
  5: 'Apprentice',
  10: 'Journeyman',
  15: 'Scholar',
  20: 'Practitioner',
  25: 'Expert',
  30: 'Adept',
  35: 'Master',
  40: 'Grandmaster',
  45: 'Legend',
  50: 'Enlightened',
  60: 'Sage',
  70: 'Visionary',
  80: 'Prodigy',
  90: 'Genius',
  100: 'Immortal',
  125: 'Transcendent',
  150: 'Ascended',
  175: 'Celestial',
  200: 'Divine',
};

/**
 * Get title for a given level
 */
export function getLevelTitle(level: number): string {
  // Find the highest title that's <= level
  const titles = Object.entries(LEVEL_TITLES)
    .map(([l, t]) => ({ level: parseInt(l, 10), title: t }))
    .sort((a, b) => b.level - a.level);

  for (const { level: titleLevel, title } of titles) {
    if (level >= titleLevel) {
      return title;
    }
  }

  return 'Novice';
}

// ============================================================================
// LEVEL REWARDS
// ============================================================================

export const LEVEL_REWARDS: Record<number, LevelReward[]> = {
  1: [
    { type: 'title', name: 'Novice Learner', id: 'title-novice' },
    { type: 'currency', amount: 50, name: 'Welcome Gift (Copper)' },
  ],
  5: [
    { type: 'badge', name: 'Rising Star', id: 'badge-rising-star' },
    { type: 'currency', amount: 100, name: 'Level 5 Bonus' },
  ],
  10: [
    { type: 'title', name: 'Journeyman', id: 'title-journeyman' },
    { type: 'currency', amount: 150, name: 'Level 10 Bonus' },
    { type: 'unlock', name: 'Custom Avatar Frame', id: 'unlock-frame' },
  ],
  15: [
    { type: 'badge', name: 'Scholar Badge', id: 'badge-scholar' },
    { type: 'xp', amount: 500, name: 'XP Bonus' },
  ],
  20: [
    { type: 'title', name: 'Practitioner', id: 'title-practitioner' },
    { type: 'theme', name: 'Expert Theme', id: 'theme-expert' },
  ],
  25: [
    { type: 'badge', name: 'Expert Badge', id: 'badge-expert' },
    { type: 'currency', amount: 500, name: 'Level 25 Bonus' },
  ],
  30: [
    { type: 'title', name: 'Adept', id: 'title-adept' },
    { type: 'unlock', name: 'Premium Badge Slots', id: 'unlock-badge-slots' },
  ],
  40: [
    { type: 'badge', name: 'Master Badge', id: 'badge-master' },
    { type: 'xp', amount: 1000, name: 'Master XP Bonus' },
  ],
  50: [
    { type: 'title', name: 'Enlightened', id: 'title-enlightened' },
    { type: 'badge', name: 'Enlightened Badge', id: 'badge-enlightened' },
    { type: 'theme', name: 'Enlightened Theme', id: 'theme-enlightened' },
  ],
  75: [
    { type: 'badge', name: 'Visionary Badge', id: 'badge-visionary' },
    { type: 'currency', amount: 1000, name: 'Level 75 Bonus' },
  ],
  100: [
    { type: 'title', name: 'Immortal', id: 'title-immortal' },
    { type: 'badge', name: 'Century Badge', id: 'badge-century' },
    { type: 'theme', name: 'Legendary Theme', id: 'theme-legendary' },
    { type: 'unlock', name: 'Custom Profile Banner', id: 'unlock-banner' },
  ],
  125: [
    { type: 'badge', name: 'Transcendent Badge', id: 'badge-transcendent' },
    { type: 'xp', amount: 5000, name: 'Transcendent XP Bonus' },
  ],
  150: [
    { type: 'title', name: 'Ascended', id: 'title-ascended' },
    { type: 'badge', name: 'Ascended Badge', id: 'badge-ascended' },
  ],
  175: [
    { type: 'badge', name: 'Celestial Badge', id: 'badge-celestial' },
    { type: 'currency', amount: 5000, name: 'Level 175 Bonus' },
  ],
  200: [
    { type: 'title', name: 'Divine', id: 'title-divine' },
    { type: 'badge', name: 'Divine Badge', id: 'badge-divine', name: 'The Divine One' },
    { type: 'theme', name: 'Divine Theme', id: 'theme-divine' },
    { type: 'unlock', name: 'All Features Unlocked', id: 'unlock-all' },
  ],
};

// ============================================================================
// LEVELING SYSTEM CLASS
// ============================================================================

export class LevelingSystem {
  private xpEvents: Map<string, XPEvent[]>;
  private activeMultipliers: Map<string, XPMultiplier[]>;
  private userLevels: Map<string, { level: number; totalXP: number; currentLevelXP: number }>;

  constructor() {
    this.xpEvents = new Map();
    this.activeMultipliers = new Map();
    this.userLevels = new Map();
  }

  /**
   * Calculate XP required for a specific level
   */
  getXPForLevel(level: number): number {
    if (level <= 1) return 0;

    const { baseXP, xpMultiplier, xpCurveExponent, earlyLevelsBonus, lateLevelBonus } = LEVEL_CONFIG;

    // Early levels have reduced requirements
    if (level <= earlyLevelsBonus) {
      return baseXP * level;
    }

    // Late levels have a flatter curve
    if (level > lateLevelBonus) {
      const baseAt150 = this.getXPForLevel(lateLevelBonus);
      const additionalXP = (level - lateLevelBonus) * baseXP * Math.pow(xpMultiplier, lateLevelBonus);
      return baseAt150 + additionalXP;
    }

    // Standard exponential curve
    let totalXP = 0;
    for (let i = 2; i <= level; i++) {
      const levelXP = baseXP * Math.pow(i, xpCurveExponent - 1) * Math.pow(xpMultiplier, i / 10);
      totalXP += Math.round(levelXP);
    }

    return totalXP;
  }

  /**
   * Get level info for a given level
   */
  getLevelInfo(level: number): LevelInfo {
    const minXP = this.getXPForLevel(level);
    const maxXP = this.getXPForLevel(level + 1);
    const rewards = LEVEL_REWARDS[level] || [];

    return {
      level,
      minXP,
      maxXP,
      title: getLevelTitle(level),
      rewards,
      unlocks: rewards.filter(r => r.type === 'unlock').map(r => r.id!),
    };
  }

  /**
   * Calculate level from total XP
   */
  getLevelFromXP(totalXP: number): number {
    let level = 1;
    while (level < LEVEL_CONFIG.maxLevel && this.getXPForLevel(level + 1) <= totalXP) {
      level++;
    }
    return Math.min(level, LEVEL_CONFIG.maxLevel);
  }

  /**
   * Calculate progress percentage for current level
   */
  getLevelProgress(totalXP: number): {
    level: number;
    currentXP: number;
    nextLevelXP: number;
    progress: number; // 0-100
  } {
    const level = this.getLevelFromXP(totalXP);
    const minXP = this.getXPForLevel(level);
    const maxXP = this.getXPForLevel(level + 1);
    const currentXP = totalXP - minXP;
    const neededXP = maxXP - minXP;
    const progress = neededXP > 0 ? Math.round((currentXP / neededXP) * 100) : 100;

    return {
      level,
      currentXP,
      nextLevelXP: neededXP,
      progress,
    };
  }

  /**
   * Add XP to a user
   */
  addXP(
    userId: string,
    amount: number,
    type: XPEventType,
    source: string,
    metadata?: Record<string, unknown>
  ): {
    awarded: number;
    totalXP: number;
    newLevel: number;
    levelUp: boolean;
    multipliers: XPMultiplier[];
  } {
    // Get user's current state
    let userState = this.userLevels.get(userId);
    if (!userState) {
      userState = { level: 1, totalXP: 0, currentLevelXP: 0 };
      this.userLevels.set(userId, userState);
    }

    // Apply active multipliers
    const multipliers = this.activeMultipliers.get(userId) || [];
    let finalAmount = amount;
    for (const mult of multipliers) {
      if (!mult.expiresAt || new Date(mult.expiresAt) > new Date()) {
        finalAmount = Math.round(finalAmount * mult.multiplier);
      }
    }

    // Record XP event
    const event: XPEvent = {
      id: this.generateEventId(),
      userId,
      type,
      amount: finalAmount,
      source,
      metadata,
      timestamp: new Date().toISOString(),
      multiplier: multipliers.length > 0 ? multipliers[0].multiplier : undefined,
    };

    if (!this.xpEvents.has(userId)) {
      this.xpEvents.set(userId, []);
    }
    this.xpEvents.get(userId)!.push(event);

    // Update user state
    const newTotalXP = userState.totalXP + finalAmount;
    const newLevel = this.getLevelFromXP(newTotalXP);
    const levelUp = newLevel > userState.level;

    userState.totalXP = newTotalXP;
    userState.level = newLevel;
    userState.currentLevelXP = newTotalXP - this.getXPForLevel(newLevel);

    return {
      awarded: finalAmount,
      totalXP: newTotalXP,
      newLevel,
      levelUp,
      multipliers,
    };
  }

  /**
   * Add XP multiplier to a user
   */
  addMultiplier(
    userId: string,
    multiplier: XPMultiplier
  ): void {
    if (!this.activeMultipliers.has(userId)) {
      this.activeMultipliers.set(userId, []);
    }

    const userMultipliers = this.activeMultipliers.get(userId)!;

    // Remove expired multipliers first
    const now = new Date();
    const active = userMultipliers.filter(
      m => !m.expiresAt || new Date(m.expiresAt) > now
    );

    // Add new multiplier
    active.push(multiplier);
    this.activeMultipliers.set(userId, active);
  }

  /**
   * Remove expired multipliers
   */
  cleanExpiredMultipliers(userId: string): void {
    const multipliers = this.activeMultipliers.get(userId);
    if (!multipliers) return;

    const now = new Date();
    const active = multipliers.filter(
      m => !m.expiresAt || new Date(m.expiresAt) > now
    );

    this.activeMultipliers.set(userId, active);
  }

  /**
   * Get user's active multipliers
   */
  getMultipliers(userId: string): XPMultiplier[] {
    this.cleanExpiredMultipliers(userId);
    return this.activeMultipliers.get(userId) || [];
  }

  /**
   * Get user's level state
   */
  getUserLevel(userId: string): {
    level: number;
    totalXP: number;
    currentLevelXP: number;
    nextLevelXP: number;
    progress: number;
  } {
    const userState = this.userLevels.get(userId);
    if (!userState) {
      return {
        level: 1,
        totalXP: 0,
        currentLevelXP: 0,
        nextLevelXP: this.getXPForLevel(2),
        progress: 0,
      };
    }

    const levelInfo = this.getLevelProgress(userState.totalXP);

    return {
      level: userState.level,
      totalXP: userState.totalXP,
      currentLevelXP: userState.currentLevelXP,
      nextLevelXP: levelInfo.nextLevelXP,
      progress: levelInfo.progress,
    };
  }

  /**
   * Get XP history for a user
   */
  getXPHistory(
    userId: string,
    limit = 50,
    type?: XPEventType
  ): XPEvent[] {
    const events = this.xpEvents.get(userId) || [];

    let filtered = events;
    if (type) {
      filtered = events.filter(e => e.type === type);
    }

    return filtered.slice(-limit).reverse();
  }

  /**
   * Get XP summary by type for a user
   */
  getXPSummary(userId: string): Record<XPEventType, {
    count: number;
    totalXP: number;
  }> {
    const events = this.xpEvents.get(userId) || [];
    const summary: Record<string, { count: number; totalXP: number }> = {};

    for (const event of events) {
      if (!summary[event.type]) {
        summary[event.type] = { count: 0, totalXP: 0 };
      }
      summary[event.type].count++;
      summary[event.type].totalXP += event.amount;
    }

    return summary as Record<XPEventType, { count: number; totalXP: number }>;
  }

  /**
   * Calculate remaining XP to next level
   */
  getXPToNextLevel(userId: string): number {
    const userState = this.userLevels.get(userId);
    if (!userState || userState.level >= LEVEL_CONFIG.maxLevel) {
      return 0;
    }

    return this.getXPForLevel(userState.level + 1) - userState.totalXP;
  }

  /**
   * Simulate level up with rewards
   */
  simulateLevelUp(currentLevel: number, targetLevel: number): {
    levels: number;
    totalRewards: LevelReward[];
    xpNeeded: number;
  } {
    const levels = Math.max(0, targetLevel - currentLevel);
    const totalRewards: LevelReward[] = [];
    let xpNeeded = 0;

    for (let i = currentLevel + 1; i <= targetLevel; i++) {
      const rewards = LEVEL_REWARDS[i] || [];
      totalRewards.push(...rewards);
      xpNeeded += this.getXPForLevel(i) - this.getXPForLevel(i - 1);
    }

    return {
      levels,
      totalRewards,
      xpNeeded,
    };
  }

  /**
   * Get level rewards for a range of levels
   */
  getRewardsForLevels(startLevel: number, endLevel: number): LevelReward[] {
    const rewards: LevelReward[] = [];

    for (let i = startLevel; i <= endLevel; i++) {
      const levelRewards = LEVEL_REWARDS[i] || [];
      rewards.push(...levelRewards);
    }

    return rewards;
  }

  /**
   * Check if user has reached a milestone level
   */
  getMilestoneLevels(userId: number): number[] {
    return Object.keys(LEVEL_REWARDS).map(k => parseInt(k, 10)).sort((a, b) => a - b);
  }

  /**
   * Get next milestone level for user
   */
  getNextMilestone(currentLevel: number): number | undefined {
    const milestones = this.getMilestoneLevels(currentLevel);
    return milestones.find(m => m > currentLevel);
  }

  /**
   * Generate unique event ID
   */
  private generateEventId(): string {
    return `xp-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Reset user data (for testing)
   */
  resetUser(userId: string): void {
    this.userLevels.delete(userId);
    this.xpEvents.delete(userId);
    this.activeMultipliers.delete(userId);
  }

  /**
   * Export user data
   */
  exportUserData(userId: string): string {
    const data = {
      level: this.userLevels.get(userId),
      events: this.xpEvents.get(userId),
      multipliers: this.activeMultipliers.get(userId),
    };

    return JSON.stringify(data, null, 2);
  }

  /**
   * Import user data
   */
  importUserData(userId: string, data: string): boolean {
    try {
      const parsed = JSON.parse(data);

      if (parsed.level) {
        this.userLevels.set(userId, parsed.level);
      }
      if (parsed.events) {
        this.xpEvents.set(userId, parsed.events);
      }
      if (parsed.multipliers) {
        this.activeMultipliers.set(userId, parsed.multipliers);
      }

      return true;
    } catch {
      return false;
    }
  }
}

// ============================================================================
// PREDEFINED MULTIPLIERS
// ============================================================================

export const PREDEFINED_MULTIPLIERS = {
  weekend: {
    id: 'multiplier-weekend',
    name: ' Weekend Boost',
    multiplier: 1.5,
    reason: '2x XP on weekends!',
    source: 'system',
  },
  streak: {
    id: 'multiplier-streak',
    name: 'Streak Bonus',
    multiplier: 1.2,
    reason: '+20% XP for maintaining your streak!',
    source: 'streak',
  },
  event: {
    id: 'multiplier-event',
    name: 'Event Bonus',
    multiplier: 2.0,
    reason: '2x XP during special events!',
    source: 'event',
  },
  premium: {
    id: 'multiplier-premium',
    name: 'Premium Boost',
    multiplier: 1.5,
    reason: '+50% XP for premium members',
    source: 'premium',
  },
  first_daily: {
    id: 'multiplier-first-daily',
    name: 'First of the Day',
    multiplier: 2.0,
    reason: '2x XP for your first session today!',
    source: 'daily-bonus',
  },
  helper: {
    id: 'multiplier-helper',
    name: 'Helper\'s Reward',
    multiplier: 1.3,
    reason: '+30% XP for helping others',
    source: 'community',
  },
};

/**
 * Check if weekend multiplier should apply
 */
export function isWeekend(): boolean {
  const now = new Date();
  const day = now.getDay();
  return day === 0 || day === 6; // Sunday or Saturday
}

/**
 * Get applicable multipliers for a user
 */
export function getApplicableMultipliers(
  profile: UserGamificationProfile
): XPMultiplier[] {
  const multipliers: XPMultiplier[] = [];

  // Weekend multiplier
  if (isWeekend()) {
    multipliers.push({
      ...PREDEFINED_MULTIPLIERS.weekend,
      expiresAt: getNextWeekday().toISOString(),
    });
  }

  // Streak multiplier (for streaks >= 7)
  if (profile.streak.currentStreak >= 7) {
    multipliers.push({
      ...PREDEFINED_MULTIPLIERS.streak,
      expiresAt: undefined, // Active while streak continues
    });
  }

  return multipliers;
}

/**
 * Get next weekday (Monday) timestamp
 */
function getNextWeekday(): Date {
  const now = new Date();
  const day = now.getDay();
  const daysUntilMonday = day === 0 ? 1 : 8 - day;

  const nextMonday = new Date(now);
  nextMonday.setDate(now.getDate() + daysUntilMonday);
  nextMonday.setHours(0, 0, 0, 0);

  return nextMonday;
}

// ============================================================================
// XP CALCULATION HELPERS
// ============================================================================

/**
 * Calculate XP for completing a session with time bonus
 */
export function calculateSessionXP(minutes: number, baseXP: number = XP_AMOUNTS.session_complete): number {
  const timeBonus = Math.min(Math.floor(minutes / 10) * 10, 100);
  return baseXP + timeBonus;
}

/**
 * Calculate XP for puzzle completion with difficulty bonus
 */
export function calculatePuzzleXP(
  difficulty: 'easy' | 'medium' | 'hard' | 'extreme',
  perfectScore: boolean = false
): number {
  const baseXP = {
    easy: 15,
    medium: 25,
    hard: 40,
    extreme: 60,
  }[difficulty];

  const perfectMultiplier = perfectScore ? 1.5 : 1;
  return Math.round(baseXP * perfectMultiplier);
}

/**
 * Calculate XP for helping others
 */
export function calculateHelpXP(helpfulnessScore: number): number {
  // helpfulnessScore is 0-100
  const baseXP = XP_AMOUNTS.help_provided;
  const bonus = Math.round((helpfulnessScore / 100) * baseXP);
  return baseXP + bonus;
}

/**
 * Calculate XP for community contribution
 */
export function calculateContributionXP(
  likes: number,
  forks: number,
  isFeatured: boolean = false
): number {
  let xp = XP_AMOUNTS.community_share;
  xp += Math.min(likes * 2, 100);
  xp += forks * 10;
  if (isFeatured) xp += 200;

  return Math.round(xp);
}
