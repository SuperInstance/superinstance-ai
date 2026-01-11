/**
 * Monitoring Module for Gamification Worker
 *
 * Performance tracking for XP, leveling, achievements, badges,
 * leaderboards, streaks, challenges, and rewards.
 */

import {
  getMonitoring,
  type MonitoringManager,
  type MonitoringConfig,
} from '../../../shared/monitoring/src/index';

// ============================================================================
// Gamification-Specific Metrics
// ============================================================================

export interface GamificationMetrics {
  recordXPAwarded: (userId: string, amount: number, source: string) => void;
  recordLevelUp: (userId: string, newLevel: number) => void;
  recordAchievementUnlocked: (userId: string, achievementId: string) => void;
  recordBadgeEarned: (userId: string, badgeId: string) => void;
  recordStreakActivity: (userId: string, currentStreak: number) => void;
  recordChallengeCompleted: (userId: string, challengeId: string) => void;
  recordRewardRedeemed: (userId: string, rewardId: string, cost: number) => void;
  recordLeaderboardUpdate: (leaderboardId: string, entryCount: number) => void;
}

// ============================================================================
// Configuration
// ============================================================================

const GAMIFICATION_BUDGETS = [
  {
    name: 'xp_award_latency',
    budget: {
      maxLatency: 100, // 100ms for XP award
      maxErrorRate: 0.01,
      maxMemoryUsage: 60,
      maxCpuTime: 200,
    },
    cooldown: 60000,
    handler: async (alert) => {
      console.warn(`[Gamification Alert] ${alert.name}: ${alert.message}`);
    },
  },
  {
    name: 'leaderboard_update_latency',
    budget: {
      maxLatency: 5000, // 5 seconds for leaderboard update
      maxErrorRate: 0.02,
      maxMemoryUsage: 80,
      maxCpuTime: 8000,
    },
    cooldown: 120000,
    handler: async (alert) => {
      console.warn(`[Gamification Alert] ${alert.name}: ${alert.message}`);
    },
  },
];

// ============================================================================
// Monitoring State
// ============================================================================

let monitoringManager: MonitoringManager | null = null;
let startTime: number = Date.now();

/**
 * Initialize monitoring for gamification worker
 */
export function initializeGamificationMonitoring(): MonitoringManager {
  if (monitoringManager) {
    return monitoringManager;
  }

  const config: MonitoringConfig = {
    serviceName: 'gamification-worker',
    environment: 'development',
    enabled: true,
    sampleRate: 1.0,
    maxSamples: 10000,
    budgets: GAMIFICATION_BUDGETS,
  };

  monitoringManager = getMonitoring(config);

  return monitoringManager;
}

/**
 * Get monitoring instance
 */
export function getGamificationMonitoring(): MonitoringManager | null {
  return monitoringManager;
}

// ============================================================================
// Gamification Metrics
// ============================================================================

/**
 * Create gamification-specific metrics recorder
 */
export function createGamificationMetrics(manager: MonitoringManager): GamificationMetrics {
  return {
    recordXPAwarded: (userId: string, amount: number, source: string) => {
      manager.getStore().incrementCounter('gamification_xp_awarded_total', amount, {
        source,
      });
      manager.getStore().recordTiming('gamification_xp_award_duration', 0, { source });
    },

    recordLevelUp: (userId: string, newLevel: number) => {
      manager.getStore().incrementCounter('gamification_level_ups_total', 1);
      manager.getStore().setGauge('gamification_user_level', newLevel, {
        user_id: hashUserId(userId),
      });
    },

    recordAchievementUnlocked: (userId: string, achievementId: string) => {
      manager.getStore().incrementCounter('gamification_achievements_unlocked_total', 1, {
        achievement_id: achievementId,
      });
    },

    recordBadgeEarned: (userId: string, badgeId: string) => {
      manager.getStore().incrementCounter('gamification_badges_earned_total', 1, {
        badge_id: badgeId,
      });
    },

    recordStreakActivity: (userId: string, currentStreak: number) => {
      manager.getStore().setGauge('gamification_streak_days', currentStreak, {
        user_id: hashUserId(userId),
      });
    },

    recordChallengeCompleted: (userId: string, challengeId: string) => {
      manager.getStore().incrementCounter('gamification_challenges_completed_total', 1, {
        challenge_id: challengeId,
      });
    },

    recordRewardRedeemed: (userId: string, rewardId: string, cost: number) => {
      manager.getStore().incrementCounter('gamification_rewards_redeemed_total', 1, {
        reward_id: rewardId,
      });
      manager.getStore().setGauge('gamification_currency_balance', cost, {
        user_id: hashUserId(userId),
      });
    },

    recordLeaderboardUpdate: (leaderboardId: string, entryCount: number) => {
      manager.getStore().recordTiming('gamification_leaderboard_update_duration', 0, {
        leaderboard_id: leaderboardId,
      });
      manager.getStore().setGauge('gamification_leaderboard_entries', entryCount, {
        leaderboard_id: leaderboardId,
      });
    },
  };
}

/**
 * Hash user ID for metrics (privacy)
 */
function hashUserId(userId: string): string {
  let hash = 0;
  for (let i = 0; i < Math.min(userId.length, 50); i++) {
    hash = ((hash << 5) - hash) + userId.charCodeAt(i);
    hash = hash & hash;
  }
  return `u${Math.abs(hash).toString(36)}`;
}

// ============================================================================
// Health Check
// ============================================================================

export interface GamificationHealthCheck {
  xp: {
    totalAwarded: number;
    avgPerUser: number;
  };
  levels: {
    totalLevelUps: number;
    avgLevel: number;
  };
  achievements: {
    totalUnlocked: number;
    unlockRate: number;
  };
  leaderboards: {
    activeCount: number;
    totalEntries: number;
  };
  streaks: {
    activeUsers: number;
    avgStreak: number;
  };
}

/**
 * Perform gamification health check
 */
export async function performGamificationHealthCheck(
  manager: MonitoringManager
): Promise<GamificationHealthCheck> {
  // XP metrics
  const totalXPAwarded = manager.getStore()['counters'].get('gamification_xp_awarded_total') || 0;

  // Level metrics
  const totalLevelUps = manager.getStore()['counters'].get('gamification_level_ups_total') || 0;

  // Achievement metrics
  const totalAchievements = manager.getStore()['counters'].get('gamification_achievements_unlocked_total') || 0;

  // Streak metrics
  const streakGauge = manager.getStore()['gauges'].get('gamification_streak_days');

  return {
    xp: {
      totalAwarded: totalXPAwarded,
      avgPerUser: 0, // Would calculate from user count
    },
    levels: {
      totalLevelUps,
      avgLevel: 0, // Would calculate from level gauges
    },
    achievements: {
      totalUnlocked: totalAchievements,
      unlockRate: 0, // Would calculate from total attempts
    },
    leaderboards: {
      activeCount: 0, // Would track from leaderboard manager
      totalEntries: 0, // Would sum from leaderboard entry gauges
    },
    streaks: {
      activeUsers: 0, // Would count active streaks
      avgStreak: 0, // Would average from streak gauges
    },
  };
}

// ============================================================================
// Middleware
// ============================================================================

/**
 * Wrap request handler with gamification monitoring
 */
export function withGamificationMonitoring<T extends Request>(
  manager: MonitoringManager,
  handler: (request: T, env: any, ctx: ExecutionContext) => Promise<Response>
) {
  return async (request: T, env: any, ctx: ExecutionContext): Promise<Response> => {
    const url = new URL(request.url);
    const startTime = Date.now();
    const requestId = crypto.randomUUID();

    try {
      manager.recordRequest(request.method, url.pathname, 0);

      const response = await handler(request, env, ctx);

      const duration = Date.now() - startTime;
      manager.completeRequest(requestId, duration, request.method, url.pathname, response.status);

      response.headers.set('X-Request-ID', requestId);
      response.headers.set('X-Server-Timing', `total;dur=${duration}`);

      return response;
    } catch (error) {
      if (error instanceof Error) {
        manager.getStore().recordError(error, {
          type: error.name,
          endpoint: url.pathname,
        });
      }
      throw error;
    }
  };
}

// ============================================================================
// Re-exports
// ============================================================================

export { getMonitoring, type MonitoringManager, type MonitoringConfig };
