/**
 * Streak Tracker System
 *
 * Manages daily and weekly streaks with milestone rewards.
 * Tracks user activity patterns and calculates streak bonuses.
 */

import type {
  StreakInfo,
  StreakEntry,
  StreakMilestone,
  UserGamificationProfile,
} from './types';

// ============================================================================
// STREAK MILESTONES
// ============================================================================

export const STREAK_MILESTONES: StreakMilestone[] = [
  {
    days: 3,
    bonusXP: 50,
    title: 'Warm Up',
    description: 'Three days in a row! You\'re building momentum.',
  },
  {
    days: 7,
    bonusXP: 150,
    title: 'Week Warrior',
    description: 'A full week of learning! Impressive dedication.',
    reward: 'badge-weekly-streak',
  },
  {
    days: 14,
    bonusXP: 300,
    title: 'Two Week Titian',
    description: 'Two weeks strong! You\'re on fire!',
  },
  {
    days: 30,
    bonusXP: 750,
    title: 'Monthly Master',
    description: 'A whole month! You\'re unstoppable.',
    reward: 'badge-monthly-streak',
  },
  {
    days: 60,
    bonusXP: 1500,
    title: 'Double Month Dynamo',
    description: 'Two months of consistency. Legendary.',
  },
  {
    days: 90,
    bonusXP: 2500,
    title: 'Quarter Century Queen',
    description: '90 days! You\'ve reached legendary status.',
    reward: 'badge-quarter-streak',
  },
  {
    days: 100,
    bonusXP: 3000,
    title: 'Century Club',
    description: '100 day streak! Truly extraordinary.',
  },
  {
    days: 180,
    bonusXP: 5000,
    title: 'Half Year Hero',
    description: 'Six months! You\'re an inspiration.',
  },
  {
    days: 365,
    bonusXP: 15000,
    title: 'Yearly Legend',
    description: 'A full year! You\'ve achieved immortality.',
    reward: 'badge-yearly-streak',
  },
  {
    days: 500,
    bonusXP: 25000,
    title: '500 Day Champion',
    description: 'Unprecedented dedication.',
  },
  {
    days: 730,
    bonusXP: 50000,
    title: 'Two Year Titan',
    description: 'Two years! You are the foundation.',
  },
  {
    days: 1000,
    bonusXP: 100000,
    title: 'Millennium Master',
    description: '1000 days. You transcend ordinary achievement.',
    reward: 'badge-millennium-streak',
  },
];

// ============================================================================
// STREAK CONFIG
// ============================================================================

export const STREAK_CONFIG = {
  // Activity must occur within this window to count
  activityWindowHours: 24,

  // Grace period for streak calculation (timezones, late nights)
  gracePeriodHours: 4,

  // Minimum activity to count as active for a day
  minActivityMinutes: 5,

  // Bonus multiplier for streak XP
  streakXPMultiplier: 0.1, // 10% bonus per streak day

  // Maximum streak bonus multiplier
  maxStreakMultiplier: 3.0,

  // Streak freeze items (can skip days)
  defaultStreakFreezes: 2,
} as const;

// ============================================================================
// STREAK TRACKER CLASS
// ============================================================================

export class StreakTracker {
  private userStreaks: Map<string, StreakInfo>;
  private dailyActivity: Map<string, Set<string>>; // userId -> set of activity dates

  constructor() {
    this.userStreaks = new Map();
    this.dailyActivity = new Map();
  }

  /**
   * Get user's streak info
   */
  getUserStreak(userId: string): StreakInfo {
    let streak = this.userStreaks.get(userId);

    if (!streak) {
      streak = this.initializeStreak(userId);
    }

    // Update if needed (check if streak should be reset)
    this.updateStreak(userId);

    return streak;
  }

  /**
   * Initialize streak for a new user
   */
  private initializeStreak(userId: string): StreakInfo {
    const streak: StreakInfo = {
      currentStreak: 0,
      longestStreak: 0,
      lastActivityDate: '',
      streakHistory: [],
      nextMilestone: this.getNextMilestone(0),
    };

    this.userStreaks.set(userId, streak);
    return streak;
  }

  /**
   * Record activity for streak tracking
   */
  recordActivity(
    userId: string,
    activityMinutes: number = 5
  ): {
    streakMaintained: boolean;
    currentStreak: number;
    isNewDay: boolean;
    milestoneReached?: StreakMilestone;
    streakBonus: number;
  } {
    const now = new Date();
    const today = this.formatDate(now);

    // Get or create user activity tracking
    if (!this.dailyActivity.has(userId)) {
      this.dailyActivity.set(userId, new Set());
    }

    const userActivities = this.dailyActivity.get(userId)!;
    const isNewDay = !userActivities.has(today);

    if (isNewDay) {
      userActivities.add(today);
      return this.processNewDay(userId, today, activityMinutes);
    }

    // Same day, just update the existing entry
    const streak = this.getUserStreak(userId);
    const todayEntry = streak.streakHistory.find(h => h.date === today);

    if (todayEntry) {
      todayEntry.activities++;
      todayEntry.xpEarned += Math.round(activityMinutes * STREAK_CONFIG.streakXPMultiplier);
    }

    return {
      streakMaintained: true,
      currentStreak: streak.currentStreak,
      isNewDay: false,
      streakBonus: 0,
    };
  }

  /**
   * Process activity for a new day
   */
  private processNewDay(
    userId: string,
    date: string,
    activityMinutes: number
  ): {
    streakMaintained: boolean;
    currentStreak: number;
    isNewDay: boolean;
    milestoneReached?: StreakMilestone;
    streakBonus: number;
  } {
    const streak = this.getUserStreak(userId);
    const previousDay = this.getPreviousDay(date);

    // Check if streak continues or resets
    const isConsecutive = streak.lastActivityDate === previousDay ||
      streak.lastActivityDate === date || // Already recorded today
      this.isWithinGracePeriod(streak.lastActivityDate, date);

    let newStreak = isConsecutive ? streak.currentStreak + 1 : 1;

    // Update longest streak if needed
    if (newStreak > streak.longestStreak) {
      streak.longestStreak = newStreak;
    }

    streak.currentStreak = newStreak;
    streak.lastActivityDate = date;
    streak.nextMilestone = this.getNextMilestone(newStreak);

    // Calculate streak bonus
    const streakBonus = this.calculateStreakBonus(newStreak);

    // Create history entry
    const historyEntry: StreakEntry = {
      date,
      activities: 1,
      xpEarned: streakBonus,
      bonusClaimed: false,
    };

    // Remove any existing entry for today (in case of re-processing)
    streak.streakHistory = streak.streakHistory.filter(h => h.date !== date);
    streak.streakHistory.push(historyEntry);

    // Keep only last 365 days of history
    if (streak.streakHistory.length > 365) {
      streak.streakHistory = streak.streakHistory.slice(-365);
    }

    // Check for milestone
    const milestoneReached = STREAK_MILESTONES.find(m => m.days === newStreak);

    return {
      streakMaintained: true,
      currentStreak: newStreak,
      isNewDay: true,
      milestoneReached,
      streakBonus,
    };
  }

  /**
   * Update streak (check if should be reset due to inactivity)
   */
  private updateStreak(userId: string): void {
    const streak = this.userStreaks.get(userId);
    if (!streak || !streak.lastActivityDate) return;

    const now = new Date();
    const lastActivity = new Date(streak.lastActivityDate);
    const daysSince = Math.floor((now.getTime() - lastActivity.getTime()) / (1000 * 60 * 60 * 24));

    // Reset if more than 2 days without activity (accounting for grace period)
    if (daysSince > 2) {
      streak.currentStreak = 0;
      streak.nextMilestone = this.getNextMilestone(0);
    }
  }

  /**
   * Calculate streak bonus XP
   */
  private calculateStreakBonus(streak: number): number {
    const milestone = STREAK_MILESTONES.find(m => m.days === streak);
    if (milestone) {
      return milestone.bonusXP;
    }

    // Base streak bonus: 5 XP per day
    const baseBonus = streak * 5;

    // Add milestone progress bonus
    const previousMilestone = this.getPreviousMilestone(streak);
    const nextMilestone = this.getNextMilestone(streak);

    if (nextMilestone) {
      const progressInMilestone = streak - (previousMilestone?.days || 0);
      const milestoneRange = nextMilestone.days - (previousMilestone?.days || 0);
      const progressBonus = Math.round((progressInMilestone / milestoneRange) * 50);

      return baseBonus + progressBonus;
    }

    return baseBonus;
  }

  /**
   * Get the next milestone for a streak
   */
  private getNextMilestone(currentStreak: number): StreakMilestone | undefined {
    return STREAK_MILESTONES.find(m => m.days > currentStreak);
  }

  /**
   * Get the previous milestone for a streak
   */
  private getPreviousMilestone(currentStreak: number): StreakMilestone | undefined {
    const milestones = STREAK_MILESTONES.filter(m => m.days <= currentStreak);
    return milestones[milestones.length - 1];
  }

  /**
   * Check if two dates are within the grace period
   */
  private isWithinGracePeriod(lastDate: string, currentDate: string): boolean {
    if (!lastDate) return false;

    const last = new Date(lastDate);
    const current = new Date(currentDate);
    const diffMs = current.getTime() - last.getTime();
    const diffHours = diffMs / (1000 * 60 * 60);

    return diffHours <= (STREAK_CONFIG.activityWindowHours + STREAK_CONFIG.gracePeriodHours);
  }

  /**
   * Get previous day's date string
   */
  private getPreviousDay(date: string): string {
    const d = new Date(date);
    d.setDate(d.getDate() - 1);
    return this.formatDate(d);
  }

  /**
   * Format date as YYYY-MM-DD
   */
  private formatDate(date: Date): string {
    return date.toISOString().split('T')[0];
  }

  /**
   * Claim streak bonus for a milestone
   */
  claimMilestoneBonus(
    userId: string,
    milestoneDays: number
  ): {
    success: boolean;
    bonusXP: number;
    alreadyClaimed: boolean;
  } {
    const streak = this.getUserStreak(userId);

    if (streak.currentStreak < milestoneDays) {
      return { success: false, bonusXP: 0, alreadyClaimed: false };
    }

    const milestone = STREAK_MILESTONES.find(m => m.days === milestoneDays);
    if (!milestone) {
      return { success: false, bonusXP: 0, alreadyClaimed: false };
    }

    // Find and update the history entry
    const historyEntry = streak.streakHistory.find(h => {
      const entryDate = new Date(h.date);
      const milestoneDate = new Date();
      milestoneDate.setDate(milestoneDate.getDate() - (streak.currentStreak - milestoneDays));
      return this.formatDate(entryDate) === this.formatDate(milestoneDate);
    });

    if (historyEntry?.bonusClaimed) {
      return { success: false, bonusXP: milestone.bonusXP, alreadyClaimed: true };
    }

    if (historyEntry) {
      historyEntry.bonusClaimed = true;
    }

    return { success: true, bonusXP: milestone.bonusXP, alreadyClaimed: false };
  }

  /**
   * Get streak history for a user
   */
  getStreakHistory(userId: string, days = 30): StreakEntry[] {
    const streak = this.getUserStreak(userId);
    return streak.streakHistory.slice(-days);
  }

  /**
   * Get streak heatmap data (for visualization)
   */
  getStreakHeatmap(userId: string, weeks = 52): Array<{
    date: string;
    level: number; // 0 = no activity, 1-4 = activity level
  }> {
    const activities = this.dailyActivity.get(userId) || new Set();
    const heatmap: Array<{ date: string; level: number }> = [];

    const today = new Date();
    for (let i = weeks * 7 - 1; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      const dateStr = this.formatDate(date);

      if (activities.has(dateStr)) {
        const streak = this.userStreaks.get(userId);
        const entry = streak?.streakHistory.find(h => h.date === dateStr);
        const level = entry ? Math.min(4, Math.ceil(entry.activities / 2)) : 1;
        heatmap.push({ date: dateStr, level });
      } else {
        heatmap.push({ date: dateStr, level: 0 });
      }
    }

    return heatmap;
  }

  /**
   * Get streak statistics
   */
  getStreakStats(userId: string): {
    currentStreak: number;
    longestStreak: number;
    totalActiveDays: number;
    averageDailyActivities: number;
    currentMilestoneProgress: {
      milestone: StreakMilestone | null;
      progress: number;
      daysToMilestone: number;
    };
  } {
    const streak = this.getUserStreak(userId);
    const activities = this.dailyActivity.get(userId) || new Set();

    const totalActiveDays = activities.size;
    const totalActivities = streak.streakHistory.reduce((sum, h) => sum + h.activities, 0);
    const averageDailyActivities = totalActiveDays > 0
      ? Math.round((totalActivities / totalActiveDays) * 10) / 10
      : 0;

    const nextMilestone = this.getNextMilestone(streak.currentStreak);
    const currentMilestoneProgress = {
      milestone: nextMilestone || null,
      progress: nextMilestone
        ? Math.round(((streak.currentStreak - (this.getPreviousMilestone(streak.currentStreak)?.days || 0)) /
          (nextMilestone.days - (this.getPreviousMilestone(streak.currentStreak)?.days || 0))) * 100)
        : 100,
      daysToMilestone: nextMilestone ? nextMilestone.days - streak.currentStreak : 0,
    };

    return {
      currentStreak: streak.currentStreak,
      longestStreak: streak.longestStreak,
      totalActiveDays,
      averageDailyActivities,
      currentMilestoneProgress,
    };
  }

  /**
   * Use a streak freeze (skip a day without losing streak)
   */
  useStreakFreeze(userId: string): boolean {
    // In a full implementation, this would check for purchased/consumed freeze items
    // For now, just return true if the user has default freezes available
    const streak = this.getUserStreak(userId);
    // Simulate a freeze by extending the grace period
    return streak.currentStreak > 0;
  }

  /**
   * Reset user streak (for testing)
   */
  resetStreak(userId: string): void {
    this.userStreaks.delete(userId);
    this.dailyActivity.delete(userId);
  }

  /**
   * Check if streak should be frozen (user hasn't logged in but has freeze)
   */
  shouldFreezeStreak(userId: string): boolean {
    const streak = this.getUserStreak(userId);
    if (!streak || streak.currentStreak === 0) return false;

    const now = new Date();
    const lastActivity = new Date(streak.lastActivityDate);
    const daysSince = Math.floor((now.getTime() - lastActivity.getTime()) / (1000 * 60 * 60 * 24));

    return daysSince >= 1 && daysSince <= 2;
  }

  /**
   * Export streak data
   */
  exportStreakData(userId: string): string {
    const streak = this.getUserStreak(userId);
    const activities = this.dailyActivity.get(userId);

    return JSON.stringify({
      streak,
      activities: Array.from(activities || []),
    }, null, 2);
  }

  /**
   * Import streak data
   */
  importStreakData(userId: string, data: string): boolean {
    try {
      const parsed = JSON.parse(data);

      if (parsed.streak) {
        this.userStreaks.set(userId, parsed.streak);
      }
      if (parsed.activities) {
        this.dailyActivity.set(userId, new Set(parsed.activities));
      }

      return true;
    } catch {
      return false;
    }
  }
}

// ============================================================================
// STREAK PREDICTION
// ============================================================================

export interface StreakPrediction {
  currentDate: string;
  currentStreak: number;
  predictionDate: string;
  predictedStreak: number;
  milestones: Array<{
    date: string;
    milestone: StreakMilestone;
  }>;
}

/**
 * Predict streak progression based on current pattern
 */
export function predictStreakProgression(
  tracker: StreakTracker,
  userId: string,
  daysAhead = 30
): StreakPrediction {
  const streak = tracker.getUserStreak(userId);
  const now = new Date();

  const predictionDate = new Date(now);
  predictionDate.setDate(predictionDate.getDate() + daysAhead);

  const milestones: Array<{ date: string; milestone: StreakMilestone }> = [];
  let predictedStreak = streak.currentStreak;

  for (let i = 1; i <= daysAhead; i++) {
    const date = new Date(now);
    date.setDate(date.getDate() + i);
    const dateStr = date.toISOString().split('T')[0];

    predictedStreak++;

    const milestone = STREAK_MILESTONES.find(m => m.days === predictedStreak);
    if (milestone) {
      milestones.push({ date: dateStr, milestone });
    }
  }

  return {
    currentDate: now.toISOString().split('T')[0],
    currentStreak: streak.currentStreak,
    predictionDate: predictionDate.toISOString().split('T')[0],
    predictedStreak,
    milestones,
  };
}

/**
 * Calculate streak motivation message
 */
export function getStreakMotivation(streak: number): string {
  if (streak === 0) {
    return 'Start your learning journey today! Every expert was once a beginner.';
  }
  if (streak < 3) {
    return 'You\'re just getting started! Keep the momentum going.';
  }
  if (streak < 7) {
    return 'Building momentum! You\'re doing great.';
  }
  if (streak < 14) {
    return 'Impressive consistency! You\'re forming a powerful habit.';
  }
  if (streak < 30) {
    return 'You\'re on fire! Your dedication is inspiring.';
  }
  if (streak < 100) {
    return 'Legendary status! You\'re in a league of your own.';
  }

  return 'You\'ve achieved the impossible. You are a true champion of learning!';
}
