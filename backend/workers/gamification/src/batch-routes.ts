import { SecurityUtils } from '@superinstance/security';

/**
 * Gamification Batch Routes
 *
 * GraphQL-style batch queries for gamification operations.
 * Enables efficient bulk achievement checks, XP awards, and leaderboard queries.
 *
 * Endpoints:
 * - POST /api/gamification/batch - Batch gamification operations
 * - POST /api/gamification/batch/xp - Batch award XP
 * - POST /api/gamification/batch/progress - Batch update progress
 * - POST /api/gamification/batch/achievements - Batch check achievements
 * - POST /api/gamification/batch/leaderboard - Batch leaderboard queries
 */

import { GamificationEngine } from './index';
import type {
  UserGamificationProfile,
  AwardXPRequest,
  UpdateProgressRequest,
  GetLeaderboardRequest,
} from './types';
import {
  BatchProcessor,
  parseBatchRequest,
  createSuccessResult,
  createErrorResult,
  estimatePayloadSize,
  type BatchQueryRequest,
  type BatchResponse,
} from '../../../shared/src/batch-manager';

// ============================================================================
// CORS Headers
// ============================================================================

const corsHeaders = {
  'Access-Control-Allow-Origin': process.env.ENVIRONMENT === 'production' ? 'null' : 'https://localhost:3000'*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

// ============================================================================
// Batch Configuration
// ============================================================================

const GAMIFICATION_BATCH_CONFIG = {
  maxBatchSize: 200, // Max 200 operations per batch
  maxBatchTimeoutMs: 25, // 25ms aggregation window (faster for gamification)
  maxPayloadSizeBytes: 2 * 1024 * 1024, // 2MB max payload
  enableCoalescing: true,
  coalesceWindowMs: 10, // 10ms coalescing for duplicate profile requests
};

// ============================================================================
// Types
// ============================================================================

interface GetProfileOperation {
  userId: string;
}

interface AwardXPOperation {
  userId: string;
  type: string;
  amount: number;
  source: string;
  metadata?: Record<string, unknown>;
}

interface UpdateProgressOperation {
  userId: string;
  achievementId?: string;
  challengeId?: string;
  objectiveType?: string;
  amount: number;
}

interface CheckAchievementsOperation {
  userId: string;
  category?: string;
  tier?: string;
}

interface GetLeaderboardOperation {
  userId?: string;
  type: string;
  timeframe: string;
  category?: string;
  limit?: number;
}

interface RecordActivityOperation {
  userId: string;
  activityMinutes?: number;
}

interface GetChallengeOperation {
  userId?: string;
  type?: string;
  active?: boolean;
  includeProgress?: boolean;
}

// ============================================================================
// In-Memory State (would be replaced with D1/KV in production)
// ============================================================================

// Gamification engine instance (cached for batch operations)
let engineInstance: GamificationEngine | null = null;

function getEngine(): GamificationEngine {
  if (!engineInstance) {
    engineInstance = new GamificationEngine();
  }
  return engineInstance;
}

// Batch metrics tracking
const batchMetrics = {
  totalBatches: 0,
  totalOperations: 0,
  avgBatchSize: 0,
  avgProcessingTimeMs: 0,
  operationCounts: {} as Record<string, number>,
};

// ============================================================================
// Route Handlers
// ============================================================================

/**
 * POST /api/gamification/batch
 *
 * Execute multiple gamification operations in a single request.
 * Supports: getProfile, awardXP, updateProgress, checkAchievements, getLeaderboard, recordActivity
 *
 * Body:
 * {
 *   "operations": [
 *     { "id": "op1", "operation": "getProfile", "input": { "userId": "user_123" } },
 *     { "id": "op2", "operation": "awardXP", "input": { "userId": "user_123", "type": "session_complete", "amount": 100, "source": "session" } },
 *     { "id": "op3", "operation": "checkAchievements", "input": { "userId": "user_123" } }
 *   ]
 * }
 */
export async function handleBatchGamification(
  request: Request,
  env?: any
): Promise<Response> {
  try {
    const body = await request.json();

    // Validate request
    const validation = parseBatchRequest(body);
    if (!validation.valid) {
      return new Response(
        JSON.stringify({
          error: 'Invalid batch request',
          details: validation.errors,
        }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const batchRequest = validation.request!;

    // Check payload size
    const payloadSize = estimatePayloadSize(body);
    if (payloadSize > GAMIFICATION_BATCH_CONFIG.maxPayloadSizeBytes) {
      return new Response(
        JSON.stringify({
          error: 'Payload too large',
          maxSize: GAMIFICATION_BATCH_CONFIG.maxPayloadSizeBytes,
          actualSize: payloadSize,
        }),
        {
          status: 413,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Execute batch
    const response = await executeBatch(batchRequest);

    return new Response(JSON.stringify(response), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('[Gamification Batch] Error:', error);
    return new Response(
      JSON.stringify({
        error: 'Internal server error',
        message: error instanceof Error ? error.message : String(error),
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
}

/**
 * Execute batch operations
 */
async function executeBatch(request: BatchQueryRequest): Promise<BatchResponse> {
  const startTime = Date.now();
  const engine = getEngine();
  const results: any[] = [];

  // Track metrics
  batchMetrics.totalBatches++;
  batchMetrics.totalOperations += request.operations.length;

  // Calculate new average batch size
  batchMetrics.avgBatchSize =
    (batchMetrics.avgBatchSize * (batchMetrics.totalBatches - 1) + request.operations.length) /
    batchMetrics.totalBatches;

  // Execute each operation
  for (const op of request.operations) {
    const result = await executeOperation(engine, op);
    results.push(result);

    // Track operation counts
    batchMetrics.operationCounts[op.operation] =
      (batchMetrics.operationCounts[op.operation] || 0) + 1;
  }

  const processingTimeMs = Date.now() - startTime;

  // Update average processing time
  batchMetrics.avgProcessingTimeMs =
    (batchMetrics.avgProcessingTimeMs * (batchMetrics.totalBatches - 1) + processingTimeMs) /
    batchMetrics.totalBatches;

  return {
    results,
    stats: {
      totalOperations: request.operations.length,
      successful: results.filter((r) => r.success).length,
      failed: results.filter((r) => !r.success).length,
      processingTimeMs,
      batchId: `batch_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`,
    },
  };
}

/**
 * Execute a single operation
 */
async function executeOperation(
  engine: GamificationEngine,
  operation: { id: string; operation: string; input?: any }
): Promise<any> {
  try {
    switch (operation.operation) {
      case 'getProfile': {
        const input = operation.input as GetProfileOperation;
        if (!input.userId) {
          throw new Error('userId is required');
        }
        const profile = await engine.getUserProfile(input.userId);
        return {
          id: operation.id,
          success: true,
          data: profile,
        };
      }

      case 'awardXP': {
        const input = operation.input as AwardXPOperation;
        if (!input.userId || !input.type || input.amount === undefined) {
          throw new Error('userId, type, and amount are required');
        }
        const result = await engine.awardXP({
          userId: input.userId,
          type: input.type as any,
          amount: input.amount,
          source: input.source,
          metadata: input.metadata,
        });
        return {
          id: operation.id,
          success: true,
          data: result,
        };
      }

      case 'updateProgress': {
        const input = operation.input as UpdateProgressOperation;
        if (!input.userId) {
          throw new Error('userId is required');
        }
        const result = await engine.updateProgress({
          userId: input.userId,
          achievementId: input.achievementId,
          challengeId: input.challengeId,
          objectiveType: input.objectiveType,
          amount: input.amount,
        });
        return {
          id: operation.id,
          success: true,
          data: result,
        };
      }

      case 'checkAchievements': {
        const input = operation.input as CheckAchievementsOperation;
        if (!input.userId) {
          throw new Error('userId is required');
        }
        const profile = await engine.getUserProfile(input.userId);
        return {
          id: operation.id,
          success: true,
          data: {
            achievements: profile.achievements,
            badges: profile.badges,
            completionStats: calculateCompletionStats(profile),
          },
        };
      }

      case 'getLeaderboard': {
        const input = operation.input as GetLeaderboardOperation;
        const result = await engine.getLeaderboard(input.userId, {
          type: input.type as any,
          timeframe: input.timeframe as any,
          category: input.category,
          limit: input.limit || 100,
        });
        return {
          id: operation.id,
          success: true,
          data: result.leaderboard,
        };
      }

      case 'recordActivity': {
        const input = operation.input as RecordActivityOperation;
        if (!input.userId) {
          throw new Error('userId is required');
        }
        const result = await engine.recordActivity(
          input.userId,
          input.activityMinutes || 5
        );
        return {
          id: operation.id,
          success: true,
          data: result,
        };
      }

      case 'getChallenges': {
        const input = operation.input as GetChallengeOperation;
        const result = await engine.getChallenges({
          type: input.type as any,
          active: input.active,
          includeProgress: input.includeProgress,
        });
        return {
          id: operation.id,
          success: true,
          data: result,
        };
      }

      case 'startChallenge': {
        const input = operation.input;
        if (!input.userId || !input.challengeId) {
          throw new Error('userId and challengeId are required');
        }
        const result = await engine.startChallenge(input.userId, {
          challengeId: input.challengeId,
        });
        return {
          id: operation.id,
          success: true,
          data: result,
        };
      }

      case 'redeemReward': {
        const input = operation.input;
        if (!input.userId || !input.rewardId) {
          throw new Error('userId and rewardId are required');
        }
        const result = await engine.redeemReward(input.userId, {
          rewardId: input.rewardId,
        });
        return {
          id: operation.id,
          success: true,
          data: result,
        };
      }

      case 'claimStreakBonus': {
        const input = operation.input;
        if (!input.userId || input.days === undefined) {
          throw new Error('userId and days are required');
        }
        const result = await engine.claimStreakBonus({
          userId: input.userId,
          days: input.days,
        });
        return {
          id: operation.id,
          success: true,
          data: result,
        };
      }

      case 'getNotifications': {
        const input = operation.input;
        if (!input.userId) {
          throw new Error('userId is required');
        }
        const notifications = engine.getNotifications(
          input.userId,
          input.unreadOnly || false
        );
        return {
          id: operation.id,
          success: true,
          data: notifications,
        };
      }

      case 'markNotificationsRead': {
        const input = operation.input;
        if (!input.userId) {
          throw new Error('userId is required');
        }
        engine.markNotificationsRead(input.userId, input.notificationIds);
        return {
          id: operation.id,
          success: true,
          data: { marked: true },
        };
      }

      default:
        return {
          id: operation.id,
          success: false,
          error: {
            code: 'UNKNOWN_OPERATION',
            message: `Unknown operation: ${operation.operation}`,
          },
        };
    }
  } catch (error) {
    return {
      id: operation.id,
      success: false,
      error: {
        code: 'EXECUTION_ERROR',
        message: error instanceof Error ? error.message : String(error),
      },
    };
  }
}

/**
 * Calculate completion statistics
 */
function calculateCompletionStats(profile: UserGamificationProfile): {
  totalAchievements: number;
  unlockedAchievements: number;
  totalBadges: number;
  earnedBadges: number;
  completionPercentage: number;
} {
  const totalAchievements = profile.achievements?.length || 0;
  const unlockedAchievements =
    profile.achievements?.filter((a: any) => a.status === 'completed').length || 0;
  const totalBadges = profile.badges?.length || 0;
  const earnedBadges =
    profile.badges?.filter((b: any) => b.earned).length || 0;
  const completionPercentage =
    totalAchievements > 0 ? (unlockedAchievements / totalAchievements) * 100 : 0;

  return {
    totalAchievements,
    unlockedAchievements,
    totalBadges,
    earnedBadges,
    completionPercentage: Math.round(completionPercentage),
  };
}

/**
 * POST /api/gamification/batch/profiles
 *
 * Get multiple user profiles in a single request.
 *
 * Body:
 * {
 *   "userIds": ["user_1", "user_2", "user_3"]
 * }
 */
export async function handleBatchGetProfiles(
  request: Request,
  env?: any
): Promise<Response> {
  try {
    const body = await request.json();

    if (!Array.isArray(body.userIds)) {
      return new Response(
        JSON.stringify({ error: 'userIds must be an array' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    if (body.userIds.length > 100) {
      return new Response(
        JSON.stringify({ error: 'Maximum 100 user IDs per batch' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const startTime = Date.now();
    const engine = getEngine();

    // Fetch profiles in parallel
    const profiles = await Promise.all(
      body.userIds.map(async (userId: string) => {
        try {
          return await engine.getUserProfile(userId);
        } catch (error) {
          return { userId, error: 'Profile not found' };
        }
      })
    );

    return new Response(
      JSON.stringify({
        profiles,
        stats: {
          totalRequested: body.userIds.length,
          successful: profiles.filter((p: any) => !p.error).length,
          failed: profiles.filter((p: any) => p.error).length,
          processingTimeMs: Date.now() - startTime,
        },
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('[Gamification Batch Profiles] Error:', error);
    return new Response(
      JSON.stringify({
        error: 'Internal server error',
        message: error instanceof Error ? error.message : String(error),
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
}

/**
 * POST /api/gamification/batch/xp
 *
 * Award XP to multiple users in a single request.
 *
 * Body:
 * {
 *   "awards": [
 *     { "userId": "user_1", "type": "session_complete", "amount": 100, "source": "session" },
 *     { "userId": "user_2", "type": "achievement_unlock", "amount": 50, "source": "achievement" }
 *   ]
 * }
 */
export async function handleBatchAwardXP(
  request: Request,
  env?: any
): Promise<Response> {
  try {
    const body = await request.json();

    if (!Array.isArray(body.awards)) {
      return new Response(
        JSON.stringify({ error: 'awards must be an array' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    if (body.awards.length > 200) {
      return new Response(
        JSON.stringify({ error: 'Maximum 200 awards per batch' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const startTime = Date.now();
    const engine = getEngine();

    // Award XP in parallel
    const results = await Promise.allSettled(
      body.awards.map(async (award: AwardXPOperation, index: number) => {
        try {
          if (!award.userId || !award.type || award.amount === undefined) {
            throw new Error('userId, type, and amount are required');
          }
          const result = await engine.awardXP({
            userId: award.userId,
            type: award.type as any,
            amount: award.amount,
            source: award.source,
            metadata: award.metadata,
          });
          return { index, ...result, success: true };
        } catch (error) {
          return {
            index,
            userId: award.userId,
            success: false,
            error: error instanceof Error ? error.message : String(error),
          };
        }
      })
    );

    const successful = results.filter((r) => r.status === 'fulfilled');
    const failed = results.filter((r) => r.status === 'rejected');

    return new Response(
      JSON.stringify({
        results: results.map((r, i) =>
          r.status === 'fulfilled' ? r.value : { index: i, success: false, error: r.reason }
        ),
        stats: {
          totalAwards: body.awards.length,
          successful: successful.length,
          failed: failed.length,
          totalXPAwarded: successful.reduce(
            (sum: number, r: any) => sum + (r.value?.xpAwarded || 0),
            0
          ),
          levelUps: successful.filter((r: any) => r.value?.levelUp).length,
          processingTimeMs: Date.now() - startTime,
        },
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('[Gamification Batch XP] Error:', error);
    return new Response(
      JSON.stringify({
        error: 'Internal server error',
        message: error instanceof Error ? error.message : String(error),
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
}

/**
 * POST /api/gamification/batch/progress
 *
 * Update progress for multiple users/achievements.
 *
 * Body:
 * {
 *   "updates": [
 *     { "userId": "user_1", "achievementId": "puzzle_master", "amount": 1 },
 *     { "userId": "user_2", "challengeId": "daily_login", "amount": 1 }
 *   ]
 * }
 */
export async function handleBatchUpdateProgress(
  request: Request,
  env?: any
): Promise<Response> {
  try {
    const body = await request.json();

    if (!Array.isArray(body.updates)) {
      return new Response(
        JSON.stringify({ error: 'updates must be an array' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    if (body.updates.length > 200) {
      return new Response(
        JSON.stringify({ error: 'Maximum 200 updates per batch' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const startTime = Date.now();
    const engine = getEngine();

    // Update progress in parallel
    const results = await Promise.allSettled(
      body.updates.map(async (update: UpdateProgressOperation, index: number) => {
        try {
          if (!update.userId) {
            throw new Error('userId is required');
          }
          const result = await engine.updateProgress({
            userId: update.userId,
            achievementId: update.achievementId,
            challengeId: update.challengeId,
            objectiveType: update.objectiveType,
            amount: update.amount,
          });
          return { index, ...result, success: true };
        } catch (error) {
          return {
            index,
            userId: update.userId,
            success: false,
            error: error instanceof Error ? error.message : String(error),
          };
        }
      })
    );

    const successful = results.filter((r) => r.status === 'fulfilled');

    return new Response(
      JSON.stringify({
        results: results.map((r, i) =>
          r.status === 'fulfilled' ? r.value : { index: i, success: false, error: r.reason }
        ),
        stats: {
          totalUpdates: body.updates.length,
          successful: successful.length,
          failed: results.length - successful.length,
          achievementsUnlocked: successful.reduce(
            (sum: number, r: any) => sum + (r.value?.achievementsUnlocked?.length || 0),
            0
          ),
          badgesEarned: successful.reduce(
            (sum: number, r: any) => sum + (r.value?.badgesEarned?.length || 0),
            0
          ),
          challengesCompleted: successful.reduce(
            (sum: number, r: any) => sum + (r.value?.challengesCompleted?.length || 0),
            0
          ),
          processingTimeMs: Date.now() - startTime,
        },
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('[Gamification Batch Progress] Error:', error);
    return new Response(
      JSON.stringify({
        error: 'Internal server error',
        message: error instanceof Error ? error.message : String(error),
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
}

/**
 * POST /api/gamification/batch/leaderboard
 *
 * Query multiple leaderboards in parallel.
 *
 * Body:
 * {
 *   "queries": [
 *     { "type": "global", "timeframe": "weekly", "limit": 50 },
 *     { "type": "global", "timeframe": "all-time", "limit": 10 },
 *     { "userId": "user_1", "type": "friends", "timeframe": "daily" }
 *   ]
 * }
 */
export async function handleBatchLeaderboard(
  request: Request,
  env?: any
): Promise<Response> {
  try {
    const body = await request.json();

    if (!Array.isArray(body.queries)) {
      return new Response(
        JSON.stringify({ error: 'queries must be an array' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    if (body.queries.length > 20) {
      return new Response(
        JSON.stringify({ error: 'Maximum 20 leaderboard queries per batch' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const startTime = Date.now();
    const engine = getEngine();

    // Query leaderboards in parallel
    const results = await Promise.allSettled(
      body.queries.map(async (query: GetLeaderboardOperation, index: number) => {
        try {
          const result = await engine.getLeaderboard(query.userId, {
            type: query.type as any,
            timeframe: query.timeframe as any,
            category: query.category,
            limit: query.limit || 100,
          });
          return { index, query, leaderboard: result.leaderboard, success: true };
        } catch (error) {
          return {
            index,
            query,
            success: false,
            error: error instanceof Error ? error.message : String(error),
          };
        }
      })
    );

    return new Response(
      JSON.stringify({
        results: results.map((r, i) =>
          r.status === 'fulfilled' ? r.value : { index: i, success: false, error: r.reason }
        ),
        stats: {
          totalQueries: body.queries.length,
          successful: results.filter((r) => r.status === 'fulfilled').length,
          failed: results.filter((r) => r.status === 'rejected').length,
          processingTimeMs: Date.now() - startTime,
        },
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('[Gamification Batch Leaderboard] Error:', error);
    return new Response(
      JSON.stringify({
        error: 'Internal server error',
        message: error instanceof Error ? error.message : String(error),
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
}

/**
 * POST /api/gamification/batch/activity
 *
 * Record activity for multiple users.
 *
 * Body:
 * {
 *   "activities": [
 *     { "userId": "user_1", "activityMinutes": 10 },
 *     { "userId": "user_2", "activityMinutes": 15 }
 *   ]
 * }
 */
export async function handleBatchRecordActivity(
  request: Request,
  env?: any
): Promise<Response> {
  try {
    const body = await request.json();

    if (!Array.isArray(body.activities)) {
      return new Response(
        JSON.stringify({ error: 'activities must be an array' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    if (body.activities.length > 500) {
      return new Response(
        JSON.stringify({ error: 'Maximum 500 activities per batch' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const startTime = Date.now();
    const engine = getEngine();

    // Record activities in parallel
    const results = await Promise.allSettled(
      body.activities.map(async (activity: RecordActivityOperation, index: number) => {
        try {
          if (!activity.userId) {
            throw new Error('userId is required');
          }
          const result = await engine.recordActivity(
            activity.userId,
            activity.activityMinutes || 5
          );
          return { index, userId: activity.userId, ...result, success: true };
        } catch (error) {
          return {
            index,
            userId: activity.userId,
            success: false,
            error: error instanceof Error ? error.message : String(error),
          };
        }
      })
    );

    const successful = results.filter((r) => r.status === 'fulfilled');

    return new Response(
      JSON.stringify({
        results: results.map((r, i) =>
          r.status === 'fulfilled' ? r.value : { index: i, success: false, error: r.reason }
        ),
        stats: {
          totalActivities: body.activities.length,
          successful: successful.length,
          failed: results.length - successful.length,
          totalActivityMinutes: body.activities.reduce(
            (sum: number, a: any) => sum + (a.activityMinutes || 5),
            0
          ),
          milestonesReached: successful.filter((r: any) => r.value?.milestoneReached).length,
          processingTimeMs: Date.now() - startTime,
        },
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('[Gamification Batch Activity] Error:', error);
    return new Response(
      JSON.stringify({
        error: 'Internal server error',
        message: error instanceof Error ? error.message : String(error),
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
}

/**
 * GET /api/gamification/batch/metrics
 *
 * Get batch processing metrics for monitoring.
 */
export async function handleBatchMetrics(
  request: Request,
  env?: any
): Promise<Response> {
  return new Response(
    JSON.stringify({
      metrics: {
        ...batchMetrics,
        currentConfig: GAMIFICATION_BATCH_CONFIG,
      },
    }),
    {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    }
  );
}
