import { SecurityUtils } from '@superinstance/security';

/**
 * Gamification System Worker
 *
 * Main entry point for the StudyLoG.AI gamification backend.
 * Integrates achievements, badges, leaderboards, XP, streaks, challenges, and rewards.
 *
 * Deployed as a Cloudflare Worker.
 */

import { AchievementSystem } from './achievement-system';
import { BadgeSystem, checkAndAwardBadges } from './badge-system';
import { LeaderboardSystem } from './leaderboard';
import { LevelingSystem, getApplicableMultipliers } from './leveling';
import { StreakTracker } from './streak-tracker';
import { RewardIssuer } from './reward-issuer';
import { ChallengeSystem } from './challenge-system';
import type {
  UserGamificationProfile,
  GamificationNotification,
  GamificationEvent,
  ActivityEvent,
  ProgressEvent,
  AwardXPRequest,
  AwardXPResponse,
  UpdateProgressRequest,
  UpdateProgressResponse,
  GetProfileResponse,
  GetLeaderboardRequest,
  GetLeaderboardResponse,
  GetChallengesRequest,
  GetChallengesResponse,
  StartChallengeRequest,
  ClaimStreakBonusRequest,
  ClaimStreakBonusResponse,
  RedeemRewardRequest,
  RedeemRewardResponse,
  UserStats,
} from './types';

// ============================================================================
// GAMIFICATION ENGINE CLASS
// ============================================================================

export class GamificationEngine {
  private achievements: AchievementSystem;
  private badges: BadgeSystem;
  leaderboards: LeaderboardSystem;
  private leveling: LevelingSystem;
  private streaks: StreakTracker;
  private rewards: RewardIssuer;
  private challenges: ChallengeSystem;
  private notifications: Map<string, GamificationNotification[]>;

  constructor() {
    this.achievements = new AchievementSystem();
    this.badges = new BadgeSystem();
    this.leaderboards = new LeaderboardSystem();
    this.leveling = LevelingSystem();
    this.streaks = StreakTracker();
    this.rewards = RewardIssuer();
    this.challenges = ChallengeSystem();
    this.notifications = new Map();
  }

  // ========================================================================
  // PROFILE MANAGEMENT
  // ========================================================================

  /**
   * Get or create user's gamification profile
   */
  async getUserProfile(userId: string): Promise<UserGamificationProfile> {
    // In production, this would fetch from a database
    const levelData = this.leveling.getUserLevel(userId);
    const streak = this.streaks.getUserStreak(userId);
    const balance = this.rewards.getBalance(userId);
    const achievements = this.achievements.getUserProgress(userId);
    const badgeCollection = this.badges.getUserCollection(userId);
    const challengeProgress = this.challenges.getUserProgress(userId);

    return {
      userId,
      username: `User_${userId.slice(0, 8)}`,
      level: levelData.level,
      totalXP: levelData.totalXP,
      currentLevelXP: levelData.currentLevelXP,
      nextLevelXP: levelData.nextLevelXP,
      streak,
      achievements,
      badges: badgeCollection.badges,
      challenges: challengeProgress,
      rewards: balance,
      stats: this.getUserStats(userId),
      lastActiveAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };
  }

  /**
   * Get user stats (aggregated from all systems)
   */
  private getUserStats(userId: string): UserStats {
    const xpHistory = this.leveling.getXPHistory(userId, 1000);
    const streakHistory = this.streaks.getStreakHistory(userId, 365);

    return {
      totalSessions: xpHistory.filter(e => e.type === 'session_complete').length,
      totalSessionMinutes: xpHistory.reduce((sum, e) => sum + (e.metadata?.minutes as number || 0), 0),
      puzzlesCompleted: xpHistory.filter(e => e.type === 'puzzle_solve').length,
      puzzlesCreated: xpHistory.filter(e => e.type === 'puzzle_create').length,
      tutorialsCompleted: xpHistory.filter(e => e.type === 'tutorial_complete').length,
      agentsTrained: xpHistory.filter(e => e.type === 'agent_train').length,
      simulationsRun: xpHistory.filter(e => e.type === 'simulation_run').length,
      communityContributions: xpHistory.filter(e => e.type === 'community_share').length,
      helpReceived: 0, // Tracked separately
      helpProvided: xpHistory.filter(e => e.type === 'help_provided').length,
      perfectScores: 0, // Tracked by puzzle system
    };
  }

  // ========================================================================
  // XP & LEVELING
  // ========================================================================

  /**
   * Award XP to a user
   */
  async awardXP(request: AwardXPRequest): Promise<AwardXPResponse> {
    const { userId, type, amount, source, metadata } = request;

    // Get applicable multipliers
    const profile = await this.getUserProfile(userId);
    const multipliers = getApplicableMultipliers(profile);

    // Add multipliers to leveling system
    for (const mult of multipliers) {
      this.leveling.addMultiplier(userId, mult);
    }

    // Award XP
    const result = this.leveling.addXP(userId, amount, type, source, metadata);

    // Update leaderboard
    await this.getUserProfile(userId); // Refresh profile
    this.leaderboards.updateProfile(profile);

    // Create notification for level up
    if (result.levelUp) {
      this.addNotification(userId, {
        id: `notif-${Date.now()}`,
        userId,
        type: 'level_up',
        title: 'Level Up!',
        message: `Congratulations! You reached level ${result.newLevel}!`,
        icon: 'fa-arrow-up',
        priority: 'high',
        metadata: { newLevel: result.newLevel, totalXP: result.totalXP },
        read: false,
        createdAt: new Date().toISOString(),
      });

      // Issue level rewards
      this.rewards.issueLevelRewards(userId, result.newLevel);
    }

    return {
      success: true,
      xpAwarded: result.awarded,
      multipliers,
      newLevel: result.newLevel,
      levelUp: result.levelUp,
      totalXP: result.totalXP,
    };
  }

  // ========================================================================
  // PROGRESS TRACKING
  // ========================================================================

  /**
   * Update progress on achievements and challenges
   */
  async updateProgress(request: UpdateProgressRequest): Promise<UpdateProgressResponse> {
    const { userId, achievementId, challengeId, objectiveType, amount } = request;

    const profile = await this.getUserProfile(userId);
    const unlockedAchievements: any[] = [];
    const earnedBadges: any[] = [];
    const completedChallenges: any[] = [];

    // Update achievement progress
    if (achievementId) {
      const unlocked = this.achievements.updateProgress(userId, profile.stats, {
        [achievementId]: amount,
      });
      unlockedAchievements.push(...unlocked);

      // Award badges from achievements
      for (const achievement of unlocked) {
        const badge = this.badges.awardFromAchievement(userId, achievement.id);
        if (badge) {
          earnedBadges.push(badge);
          this.addNotification(userId, {
            id: `notif-${Date.now()}`,
            userId,
            type: 'badge_earned',
            title: 'Badge Earned!',
            message: `You earned the ${badge.name} badge!`,
            icon: badge.icon,
            priority: 'normal',
            metadata: { badgeId: badge.id },
            read: false,
            createdAt: new Date().toISOString(),
          });
        }
      }
    }

    // Update challenge progress
    if (challengeId) {
      const result = this.challenges.updateProgress(userId, challengeId, objectiveType, amount);

      if (result.completed) {
        const challenge = this.challenges.getChallenge(challengeId);
        if (challenge) {
          completedChallenges.push(challenge);
          this.addNotification(userId, {
            id: `notif-${Date.now()}`,
            userId,
            type: 'challenge_completed',
            title: 'Challenge Complete!',
            message: `You completed "${challenge.name}"!`,
            icon: 'fa-trophy',
            priority: 'high',
            metadata: { challengeId: challenge.id },
            read: false,
            createdAt: new Date().toISOString(),
          });
        }
      }
    }

    // Auto-unlock badges based on profile
    const newBadges = checkAndAwardBadges(this.badges, userId, profile);
    earnedBadges.push(...newBadges);

    // Check for level up from achievement XP
    let levelUp = false;
    let newLevel = profile.level;

    for (const achievement of unlockedAchievements) {
      const xpResult = await this.awardXP({
        userId,
        type: 'achievement_unlock',
        amount: achievement.xpReward || 0,
        source: 'achievement',
        metadata: { achievementId: achievement.id },
      });
      if (xpResult.levelUp) {
        levelUp = true;
        newLevel = xpResult.newLevel!;
      }
    }

    return {
      achievementsUnlocked: unlockedAchievements,
      badgesEarned: earnedBadges,
      challengesCompleted: completedChallenges,
      levelUp,
      newLevel,
    };
  }

  // ========================================================================
  // STREAK MANAGEMENT
  // ========================================================================

  /**
   * Record activity for streak tracking
   */
  async recordActivity(
    userId: string,
    activityMinutes: number = 5
  ): Promise<{
    streakMaintained: boolean;
    currentStreak: number;
    isNewDay: boolean;
    milestoneReached?: any;
    streakBonus: number;
  }> {
    const result = this.streaks.recordActivity(userId, activityMinutes);

    // Award streak bonus XP
    if (result.streakBonus > 0) {
      await this.awardXP({
        userId,
        type: 'streak_bonus',
        amount: result.streakBonus,
        source: 'streak',
        metadata: { streakDays: result.currentStreak },
      });
    }

    // Create notification for milestone
    if (result.milestoneReached) {
      this.addNotification(userId, {
        id: `notif-${Date.now()}`,
        userId,
        type: 'streak_milestone',
        title: result.milestoneReached.title,
        message: result.milestoneReached.description,
        icon: 'fa-fire',
        priority: 'high',
        metadata: { days: result.milestoneReached.days, bonusXP: result.milestoneReached.bonusXP },
        read: false,
        createdAt: new Date().toISOString(),
      });

      // Issue streak reward
      this.rewards.issueStreakReward(userId, result.milestoneReached.days, result.milestoneReached.bonusXP);
    }

    return result;
  }

  /**
   * Claim streak milestone bonus
   */
  async claimStreakBonus(request: ClaimStreakBonusRequest): Promise<ClaimStreakBonusResponse> {
    const { userId, days } = request;

    const result = this.streaks.claimMilestoneBonus(userId, days);

    if (result.success) {
      // Award the bonus
      await this.awardXP({
        userId,
        type: 'streak_bonus',
        amount: result.bonusXP,
        source: 'streak-milestone',
        metadata: { milestoneDays: days },
      });
    }

    return {
      success: result.success,
      bonusXP: result.bonusXP,
      newStreak: this.streaks.getUserStreak(userId).currentStreak,
    };
  }

  // ========================================================================
  // CHALLENGE MANAGEMENT
  // ========================================================================

  /**
   * Get available challenges
   */
  async getChallenges(request: GetChallengesRequest): Promise<GetChallengesResponse> {
    const { type, active, includeProgress } = request;

    let challenges = this.challenges.getAllChallenges();

    if (type) {
      challenges = challenges.filter(c => c.type === type);
    }
    if (active !== undefined) {
      challenges = challenges.filter(c => c.active === active);
    }

    return {
      challenges,
      progress: includeProgress ? undefined : undefined, // Would need userId
    };
  }

  /**
   * Start a challenge
   */
  async startChallenge(userId: string, request: StartChallengeRequest): Promise<{
    success: boolean;
    error?: string;
  }> {
    const result = this.challenges.startChallenge(userId, request.challengeId);

    if (result.success) {
      this.addNotification(userId, {
        id: `notif-${Date.now()}`,
        userId,
        type: 'daily_login',
        title: 'Challenge Started!',
        message: `You started a new challenge!`,
        icon: 'fa-flag',
        priority: 'normal',
        metadata: { challengeId: request.challengeId },
        read: false,
        createdAt: new Date().toISOString(),
      });
    }

    return result;
  }

  // ========================================================================
  // REWARD MANAGEMENT
  // ========================================================================

  /**
   * Redeem a reward from the shop
   */
  async redeemReward(userId: string, request: RedeemRewardRequest): Promise<RedeemRewardResponse> {
    const result = this.rewards.redeemReward(userId, request.rewardId);

    if (result.success) {
      this.addNotification(userId, {
        id: `notif-${Date.now()}`,
        userId,
        type: 'reward_earned',
        title: 'Reward Redeemed!',
        message: `You redeemed: ${result.reward?.name}`,
        icon: result.reward?.icon,
        priority: 'normal',
        metadata: { rewardId: request.rewardId },
        read: false,
        createdAt: new Date().toISOString(),
      });
    }

    return result;
  }

  /**
   * Get reward shop items
   */
  getShopItems(): ReturnType<typeof RewardIssuer.prototype.getShopItems> {
    return this.rewards.getShopItems();
  }

  // ========================================================================
  // LEADERBOARD MANAGEMENT
  // ========================================================================

  /**
   * Get leaderboard
   */
  async getLeaderboard(
    userId: string | undefined,
    request: GetLeaderboardRequest
  ): Promise<GetLeaderboardResponse> {
    const { type = 'global', timeframe = 'all-time', category, limit = 100, offset = 0 } = request;

    let leaderboardId = `${type}-${timeframe}`;
    if (category) {
      leaderboardId = `category-${category}`;
    }

    if (userId) {
      const leaderboard = this.leaderboards.getLeaderboardForUser(userId, leaderboardId);
      return { leaderboard: leaderboard || this.createEmptyLeaderboard(leaderboardId, type, timeframe) };
    }

    const leaderboard = this.leaderboards.getLeaderboard(leaderboardId);
    return { leaderboard: leaderboard || this.createEmptyLeaderboard(leaderboardId, type, timeframe) };
  }

  private createEmptyLeaderboard(id: string, type: string, timeframe: string): any {
    return {
      id,
      name: `${type} ${timeframe} Leaderboard`,
      description: `Top performers in ${timeframe}`,
      type,
      timeframe,
      entries: [],
      updatedAt: new Date().toISOString(),
      totalParticipants: 0,
    };
  }

  // ========================================================================
  // NOTIFICATIONS
  // ========================================================================

  /**
   * Add a notification for a user
   */
  private addNotification(userId: string, notification: GamificationNotification): void {
    if (!this.notifications.has(userId)) {
      this.notifications.set(userId, []);
    }
    this.notifications.get(userId)!.push(notification);
  }

  /**
   * Get user's notifications
   */
  getNotifications(userId: string, unreadOnly = false): GamificationNotification[] {
    const notifications = this.notifications.get(userId) || [];

    if (unreadOnly) {
      return notifications.filter(n => !n.read);
    }

    return notifications;
  }

  /**
   * Mark notifications as read
   */
  markNotificationsRead(userId: string, notificationIds?: string[]): void {
    const notifications = this.notifications.get(userId);
    if (!notifications) return;

    if (notificationIds) {
      for (const id of notificationIds) {
        const notif = notifications.find(n => n.id === id);
        if (notif) notif.read = true;
      }
    } else {
      for (const notif of notifications) {
        notif.read = true;
      }
    }
  }

  // ========================================================================
  // EVENT PROCESSING
  // ========================================================================

  /**
   * Process a gamification event
   */
  async processEvent(event: GamificationEvent): Promise<void> {
    switch (event.eventType) {
      case 'activity': {
        const activityEvent = event as ActivityEvent;
        if (activityEvent.amount) {
          await this.awardXP({
            userId: event.userId,
            type: activityEvent.activityType,
            amount: activityEvent.amount,
            source: event.data.source as string || 'system',
            metadata: event.data,
          });
        }
        break;
      }
      case 'progress': {
        const progressEvent = event as ProgressEvent;
        await this.updateProgress({
          userId: event.userId,
          achievementId: progressEvent.achievementId,
          challengeId: progressEvent.challengeId,
          objectiveType: progressEvent.objectiveType || 'custom',
          amount: progressEvent.progress,
        });
        break;
      }
    }
  }

  // ========================================================================
  // ADMIN FUNCTIONS
  // ========================================================================

  /**
   * Refresh daily challenges (called by cron)
   */
  refreshDailyChallenges(): Challenge[] {
    return this.challenges.refreshDailyChallenges();
  }

  /**
   * Refresh weekly challenges (called by cron)
   */
  refreshWeeklyChallenges(): Challenge[] {
    return this.challenges.refreshWeeklyChallenges();
  }

  /**
   * Create leaderboard snapshot (called by cron)
   */
  createLeaderboardSnapshot(leaderboardId: string): any {
    return this.leaderboards.createSnapshot(leaderboardId);
  }

  /**
   * Cleanup old data (called by cron)
   */
  cleanup(): void {
    this.challenges.cleanupExpiredChallenges();
    this.leaderboards.cleanupSnapshots();
  }
}

// ============================================================================
// CLOUDFLARE WORKER ENTRY POINT
// ============================================================================

interface Env {
  KV: KVNamespace;
  DB: D1Database;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const engine = new GamificationEngine();
    const url = new URL(request.url);
    const path = url.pathname;

    try {
      // CORS headers
      const corsHeaders = {
        'Access-Control-Allow-Origin': process.env.ENVIRONMENT === 'production' ? 'null' : 'https://localhost:3000'*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      };

      // Handle CORS preflight
      if (request.method === 'OPTIONS') {
        return new Response(null, { headers: corsHeaders });
      }

      // Parse request body for non-GET requests
      let body: any = {};
      if (request.method !== 'GET') {
        try {
          body = await request.json();
        } catch {
          // Empty body
        }
      }

      // Extract user ID from header or body
      const userId = request.headers.get('X-User-ID') || body.userId || url.searchParams.get('userId');

      if (!userId && !path.startsWith('/public')) {
        return new Response(
          JSON.stringify({ error: 'User ID required' }),
          { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Route handling
      let response: any;

      switch (true) {
        // GET /profile
        case path === '/profile' && request.method === 'GET':
          response = await engine.getUserProfile(userId);
          break;

        // POST /xp
        case path === '/xp' && request.method === 'POST':
          response = await engine.awardXP(body);
          break;

        // POST /progress
        case path === '/progress' && request.method === 'POST':
          response = await engine.updateProgress(body);
          break;

        // POST /activity
        case path === '/activity' && request.method === 'POST':
          response = await engine.recordActivity(userId, body.minutes || 5);
          break;

        // GET /streak
        case path === '/streak' && request.method === 'GET':
          response = engine.streaks.getUserStreak(userId);
          break;

        // POST /streak/claim
        case path === '/streak/claim' && request.method === 'POST':
          response = await engine.claimStreakBonus(body);
          break;

        // GET /achievements
        case path === '/achievements' && request.method === 'GET':
          response = engine.achievements.getAchievements(body.filter);
          break;

        // GET /achievements/progress
        case path === '/achievements/progress' && request.method === 'GET':
          response = engine.achievements.getUserProgress(userId);
          break;

        // GET /badges
        case path === '/badges' && request.method === 'GET':
          response = engine.badges.getAllBadges();
          break;

        // GET /badges/collection
        case path === '/badges/collection' && request.method === 'GET':
          response = engine.badges.getUserCollection(userId);
          break;

        // GET /leaderboard
        case path === '/leaderboard' && request.method === 'GET':
          response = await engine.getLeaderboard(userId, {
            type: url.searchParams.get('type') as any || 'global',
            timeframe: url.searchParams.get('timeframe') as any || 'all-time',
            category: url.searchParams.get('category') || undefined,
            limit: parseInt(url.searchParams.get('limit') || '100'),
            offset: parseInt(url.searchParams.get('offset') || '0'),
          });
          break;

        // GET /leaderboard/friends
        case path === '/leaderboard/friends' && request.method === 'GET':
          response = engine.leaderboards.getFriendsLeaderboard(
            userId,
            url.searchParams.get('timeframe') as any || 'weekly'
          );
          break;

        // GET /challenges
        case path === '/challenges' && request.method === 'GET':
          response = await engine.getChallenges({
            type: url.searchParams.get('type') as any,
            active: url.searchParams.get('active') === 'true' ? true : undefined,
            includeProgress: url.searchParams.get('includeProgress') === 'true',
          });
          break;

        // POST /challenges/start
        case path === '/challenges/start' && request.method === 'POST':
          response = await engine.startChallenge(userId, body);
          break;

        // GET /rewards/shop
        case path === '/rewards/shop' && request.method === 'GET':
          response = engine.getShopItems();
          break;

        // GET /rewards/balance
        case path === '/rewards/balance' && request.method === 'GET':
          response = engine.rewards.getBalance(userId);
          break;

        // POST /rewards/redeem
        case path === '/rewards/redeem' && request.method === 'POST':
          response = await engine.redeemReward(userId, body);
          break;

        // GET /notifications
        case path === '/notifications' && request.method === 'GET':
          response = engine.getNotifications(userId, url.searchParams.get('unread') === 'true');
          break;

        // PUT /notifications/read
        case path === '/notifications/read' && request.method === 'PUT':
          engine.markNotificationsRead(userId, body.notificationIds);
          response = { success: true };
          break;

        // POST /event
        case path === '/event' && request.method === 'POST':
          await engine.processEvent(body);
          response = { success: true };
          break;

        // GET /health
        case path === '/health':
          response = { status: 'healthy', timestamp: new Date().toISOString() };
          break;

        default:
          return new Response(
            JSON.stringify({ error: 'Not found' }),
            { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
      }

      return new Response(
        JSON.stringify(response),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );

    } catch (error) {
      console.error('Gamification worker error:', error);
      return new Response(
        JSON.stringify({ error: 'Internal server error', message: String(error) }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }
  },

  // Scheduled event handler (cron triggers)
  async scheduled(event: ScheduledEvent, env: Env): Promise<void> {
    const engine = new GamificationEngine();

    switch (event.cron) {
      // Refresh daily challenges at midnight UTC
      case '0 0 * * *':
        engine.refreshDailyChallenges();
        break;

      // Refresh weekly challenges on Monday at midnight UTC
      case '0 0 * * 1':
        engine.refreshWeeklyChallenges();
        break;

      // Create leaderboard snapshots every hour
      case '0 * * * *':
        for (const id of ['global-all-time', 'global-weekly', 'global-daily']) {
          engine.createLeaderboardSnapshot(id);
        }
        break;

      // Cleanup old data daily at 3 AM UTC
      case '0 3 * * *':
        engine.cleanup();
        break;
    }
  },
};

// Re-export types for external use
export * from './types';
export { AchievementSystem } from './achievement-system';
export { BadgeSystem } from './badge-system';
export { LeaderboardSystem } from './leaderboard';
export { LevelingSystem } from './leveling';
export { StreakTracker } from './streak-tracker';
export { RewardIssuer } from './reward-issuer';
export { ChallengeSystem } from './challenge-system';
