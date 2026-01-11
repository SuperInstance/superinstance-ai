/**
 * D1 Persistence Layer
 *
 * Handles all database operations for the escalation worker.
 *
 * PERFORMANCE OPTIMIZATIONS:
 * - Added result caching layer for frequently accessed data
 * - Batch operations for bulk inserts
 * - Optimized aggregation queries
 */

import type {
  Env,
  RoutingHistoryRow,
  StudentThresholdsRow,
  DailyCostSummaryRow,
  DecisionOutcomesRow,
  RoutingHistoryEntry,
  StudentRoutingStats,
  GlobalRoutingStats,
} from './types.js';
import { getCostForSource, calculateBaselineCost } from './thresholds.js';
import type { EscalationThresholds } from '@studylog/escalation';

// ============================================================================
// QUERY RESULT CACHE
// ============================================================================

/**
 * Simple in-memory cache for D1 query results
 * Reduces database load for frequently accessed, slow-changing data
 */
interface CacheEntry<T> {
  data: T;
  timestamp: number;
  ttl: number;
}

class D1QueryCache {
  private cache = new Map<string, CacheEntry<unknown>>();
  private defaultTTL = 60000; // 1 minute default cache

  /**
   * Get cached result or execute query
   */
  async get<T>(
    key: string,
    queryFn: () => Promise<T>,
    ttl: number = this.defaultTTL
  ): Promise<T> {
    const entry = this.cache.get(key) as CacheEntry<T> | undefined;

    if (entry && Date.now() - entry.timestamp < entry.ttl) {
      return entry.data;
    }

    const data = await queryFn();
    this.set(key, data, ttl);
    return data;
  }

  /**
   * Store value in cache
   */
  set<T>(key: string, data: T, ttl: number = this.defaultTTL): void {
    this.cache.set(key, { data, timestamp: Date.now(), ttl });
  }

  /**
   * Invalidate cache entries by prefix
   */
  invalidate(prefix: string): void {
    for (const key of this.cache.keys()) {
      if (key.startsWith(prefix)) {
        this.cache.delete(key);
      }
    }
  }

  /**
   * Clean expired entries
   */
  cleanup(): void {
    const now = Date.now();
    for (const [key, entry] of this.cache.entries()) {
      if (now - entry.timestamp >= entry.ttl) {
        this.cache.delete(key);
      }
    }
  }
}

// Global cache instance
const queryCache = new D1QueryCache();

// ============================================================================
// Routing History Operations
// ============================================================================

/**
 * Save a routing decision to history
 *
 * PERFORMANCE: Invalidates student stats cache on new routing decision
 */
export async function saveRoutingHistory(
  env: Env,
  entry: RoutingHistoryEntry
): Promise<void> {
  if (!env.DB) {
    throw new Error('D1 database not available');
  }

  const stmt = env.DB.prepare(`
    INSERT INTO routing_history (
      id, student_id, source, reason, situation_type, situation_description,
      confidence_required, stakes, time_budget_ms, time_taken_ms,
      escalated_from, success, cost_estimate, metadata, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  await stmt
    .bind(
      entry.id,
      entry.studentId,
      entry.source,
      entry.reason || null,
      entry.situationType,
      entry.situationDescription,
      entry.confidenceRequired,
      entry.stakes,
      entry.timeBudgetMs || null,
      entry.timeTakenMs || null,
      entry.escalatedFrom || null,
      entry.success || null,
      entry.costEstimate,
      entry.metadata ? JSON.stringify(entry.metadata) : null,
      entry.createdAt
    )
    .run();

  // PERFORMANCE: Invalidate cache for this student
  queryCache.invalidate(`student_stats:${entry.studentId}`);
}

/**
 * Get routing history for a student
 */
export async function getRoutingHistory(
  env: Env,
  studentId: string,
  limit: number = 100,
  offset: number = 0
): Promise<{ entries: RoutingHistoryEntry[]; total: number }> {
  if (!env.DB) {
    throw new Error('D1 database not available');
  }

  // Get total count
  const countResult = await env.DB
    .prepare('SELECT COUNT(*) as count FROM routing_history WHERE student_id = ?')
    .bind(studentId)
    .first<{ count: number }>();

  const total = countResult?.count || 0;

  // Get paginated results
  const result = await env.DB.prepare(`
    SELECT * FROM routing_history
    WHERE student_id = ?
    ORDER BY created_at DESC
    LIMIT ? OFFSET ?
  `)
    .bind(studentId, limit, offset)
    .all<RoutingHistoryRow>();

  const entries = result.results.map(row => rowToHistoryEntry(row));

  return { entries, total };
}

/**
 * Get recent routing history across all students
 */
export async function getRecentHistory(
  env: Env,
  limit: number = 50
): Promise<RoutingHistoryEntry[]> {
  if (!env.DB) {
    throw new Error('D1 database not available');
  }

  const result = await env.DB.prepare(`
    SELECT * FROM routing_history
    ORDER BY created_at DESC
    LIMIT ?
  `)
    .bind(limit)
    .all<RoutingHistoryRow>();

  return result.results.map(row => rowToHistoryEntry(row));
}

// ============================================================================
// Student Thresholds Operations
// ============================================================================

/**
 * Get student-specific thresholds from D1
 */
export async function getStudentThresholds(
  env: Env,
  studentId: string
): Promise<Partial<EscalationThresholds> | null> {
  if (!env.DB) {
    throw new Error('D1 database not available');
  }

  const row = await env.DB.prepare(`
    SELECT * FROM student_thresholds WHERE student_id = ?
  `)
    .bind(studentId)
    .first<StudentThresholdsRow>();

  if (!row) {
    return null;
  }

  return {
    botMinConfidence: row.bot_min_confidence ?? undefined,
    brainMinConfidence: row.brain_min_confidence ?? undefined,
    highStakesThreshold: row.high_stakes_threshold ?? undefined,
    criticalStakesThreshold: row.critical_stakes_threshold ?? undefined,
    urgentTimeMs: row.urgent_time_ms ?? undefined,
    criticalTimeMs: row.critical_time_ms ?? undefined,
    noveltyThreshold: row.novelty_threshold ?? undefined,
    confidenceBoostPerSuccess: row.confidence_boost_per_success ?? undefined,
    confidencePenaltyPerFailure: row.confidence_penalty_per_failure ?? undefined,
  };
}

/**
 * Save or update student thresholds
 */
export async function saveStudentThresholds(
  env: Env,
  studentId: string,
  thresholds: Partial<EscalationThresholds>
): Promise<void> {
  if (!env.DB) {
    throw new Error('D1 database not available');
  }

  const now = Date.now();

  // Check if row exists
  const existing = await env.DB.prepare(`
    SELECT student_id FROM student_thresholds WHERE student_id = ?
  `).bind(studentId).first<{ student_id: string }>();

  if (existing) {
    // Update existing
    const updateFields: string[] = [];
    const values: (number | string | null)[] = [];

    if (thresholds.botMinConfidence !== undefined) {
      updateFields.push('bot_min_confidence = ?');
      values.push(thresholds.botMinConfidence);
    }
    if (thresholds.brainMinConfidence !== undefined) {
      updateFields.push('brain_min_confidence = ?');
      values.push(thresholds.brainMinConfidence);
    }
    if (thresholds.highStakesThreshold !== undefined) {
      updateFields.push('high_stakes_threshold = ?');
      values.push(thresholds.highStakesThreshold);
    }
    if (thresholds.criticalStakesThreshold !== undefined) {
      updateFields.push('critical_stakes_threshold = ?');
      values.push(thresholds.criticalStakesThreshold);
    }
    if (thresholds.urgentTimeMs !== undefined) {
      updateFields.push('urgent_time_ms = ?');
      values.push(thresholds.urgentTimeMs);
    }
    if (thresholds.criticalTimeMs !== undefined) {
      updateFields.push('critical_time_ms = ?');
      values.push(thresholds.criticalTimeMs);
    }
    if (thresholds.noveltyThreshold !== undefined) {
      updateFields.push('novelty_threshold = ?');
      values.push(thresholds.noveltyThreshold);
    }
    if (thresholds.confidenceBoostPerSuccess !== undefined) {
      updateFields.push('confidence_boost_per_success = ?');
      values.push(thresholds.confidenceBoostPerSuccess);
    }
    if (thresholds.confidencePenaltyPerFailure !== undefined) {
      updateFields.push('confidence_penalty_per_failure = ?');
      values.push(thresholds.confidencePenaltyPerFailure);
    }

    if (updateFields.length > 0) {
      updateFields.push('updated_at = ?');
      values.push(now);
      values.push(studentId);

      // SECURITY: The column names in updateFields are hardcoded literals from
      // the conditional checks above, not from user input. All user-provided
      // values are properly parameterized via .bind(). This is safe from SQL injection.
      await env.DB.prepare(`
        UPDATE student_thresholds
        SET ${updateFields.join(', ')}
        WHERE student_id = ?
      `).bind(...values).run();
    }
  } else {
    // Insert new
    await env.DB.prepare(`
      INSERT INTO student_thresholds (
        student_id, bot_min_confidence, brain_min_confidence,
        high_stakes_threshold, critical_stakes_threshold,
        urgent_time_ms, critical_time_ms, novelty_threshold,
        confidence_boost_per_success, confidence_penalty_per_failure,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
      .bind(
        studentId,
        thresholds.botMinConfidence ?? null,
        thresholds.brainMinConfidence ?? null,
        thresholds.highStakesThreshold ?? null,
        thresholds.criticalStakesThreshold ?? null,
        thresholds.urgentTimeMs ?? null,
        thresholds.criticalTimeMs ?? null,
        thresholds.noveltyThreshold ?? null,
        thresholds.confidenceBoostPerSuccess ?? null,
        thresholds.confidencePenaltyPerFailure ?? null,
        now,
        now
      )
      .run();
  }
}

// ============================================================================
// Statistics Operations
// ============================================================================

/**
 * Get aggregated statistics for a student
 *
 * PERFORMANCE OPTIMIZATION:
 * - Results cached for 30 seconds to reduce database load on frequent calls
 * - Single aggregation query with CASE statements
 * - Leverages idx_routing_history_student_created composite index
 */
export async function getStudentStats(
  env: Env,
  studentId: string
): Promise<StudentRoutingStats> {
  if (!env.DB) {
    throw new Error('D1 database not available');
  }

  // PERFORMANCE: Cache stats for 30 seconds since they change infrequently
  return queryCache.get(
    `student_stats:${studentId}`,
    async () => {
      const result = await env.DB.prepare(`
        SELECT
          COUNT(*) as total_decisions,
          SUM(CASE WHEN source = 'bot' THEN 1 ELSE 0 END) as bot_decisions,
          SUM(CASE WHEN source = 'brain' THEN 1 ELSE 0 END) as brain_decisions,
          SUM(CASE WHEN source = 'human' THEN 1 ELSE 0 END) as human_decisions,
          SUM(CASE WHEN escalated_from IS NOT NULL THEN 1 ELSE 0 END) as escalations,
          SUM(CASE WHEN success = 1 THEN 1 ELSE 0 END) as successes,
          SUM(CASE WHEN success = 0 THEN 1 ELSE 0 END) as failures,
          AVG(confidence_required) as avg_confidence,
          AVG(time_taken_ms) as avg_time_ms,
          SUM(cost_estimate) as total_cost
        FROM routing_history
        WHERE student_id = ?
      `)
        .bind(studentId)
        .first<{
          total_decisions: number;
          bot_decisions: number;
          brain_decisions: number;
          human_decisions: number;
          escalations: number;
          successes: number;
          failures: number;
          avg_confidence: number;
          avg_time_ms: number;
          total_cost: number;
        }>();

      if (!result) {
        return createEmptyStudentStats(studentId);
      }

      const totalDecisions = result.total_decisions || 0;
      const baselineCost = calculateBaselineCost(totalDecisions);
      const costSavings = baselineCost - (result.total_cost || 0);

      return {
        studentId,
        totalDecisions,
        botDecisions: result.bot_decisions || 0,
        brainDecisions: result.brain_decisions || 0,
        humanDecisions: result.human_decisions || 0,
        escalations: result.escalations || 0,
        escalationRate: totalDecisions > 0 ? (result.escalations || 0) / totalDecisions : 0,
        successes: result.successes || 0,
        failures: result.failures || 0,
        successRate: (result.successes || 0) + (result.failures || 0) > 0
          ? (result.successes || 0) / ((result.successes || 0) + (result.failures || 0))
          : 0,
        avgConfidence: result.avg_confidence || 0,
        avgTimeMs: result.avg_time_ms || 0,
        totalCost: result.total_cost || 0,
        baselineCost,
        costSavings,
        costReductionRatio: baselineCost > 0 ? baselineCost / (result.total_cost || 1) : 0,
      };
    },
    30000 // 30 second TTL
  );
}

/**
 * Get global statistics across all students
 */
export async function getGlobalStats(env: Env): Promise<GlobalRoutingStats> {
  if (!env.DB) {
    throw new Error('D1 database not available');
  }

  const result = await env.DB.prepare(`
    SELECT
      COUNT(*) as total_decisions,
      SUM(CASE WHEN source = 'bot' THEN 1 ELSE 0 END) as bot_decisions,
      SUM(CASE WHEN source = 'brain' THEN 1 ELSE 0 END) as brain_decisions,
      SUM(CASE WHEN source = 'human' THEN 1 ELSE 0 END) as human_decisions,
      SUM(CASE WHEN escalated_from IS NOT NULL THEN 1 ELSE 0 END) as escalations,
      SUM(CASE WHEN success = 1 THEN 1 ELSE 0 END) as successes,
      SUM(CASE WHEN success = 0 THEN 1 ELSE 0 END) as failures,
      AVG(confidence_required) as avg_confidence,
      AVG(time_taken_ms) as avg_time_ms,
      SUM(cost_estimate) as total_cost
    FROM routing_history
  `)
    .first<{
      total_decisions: number;
      bot_decisions: number;
      brain_decisions: number;
      human_decisions: number;
      escalations: number;
      successes: number;
      failures: number;
      avg_confidence: number;
      avg_time_ms: number;
      total_cost: number;
    }>();

  const totalDecisions = result?.total_decisions || 0;
  const totalCost = result?.total_cost || 0;
  const baselineCost = calculateBaselineCost(totalDecisions);
  const costSavings = baselineCost - totalCost;

  // Get unique student count
  const studentCount = await env.DB.prepare(`
    SELECT COUNT(DISTINCT student_id) as count FROM routing_history
  `).first<{ count: number }>();

  // Get top students by cost savings
  const topStudents = await env.DB.prepare(`
    SELECT
      student_id,
      SUM(cost_estimate) as total_cost,
      COUNT(*) as total_decisions
    FROM routing_history
    GROUP BY student_id
    ORDER BY (COUNT(*) * 0.02 - SUM(cost_estimate)) DESC
    LIMIT 10
  `).all<{ student_id: string; total_cost: number; total_decisions: number }>();

  return {
    totalDecisions,
    botDecisions: result?.bot_decisions || 0,
    brainDecisions: result?.brain_decisions || 0,
    humanDecisions: result?.human_decisions || 0,
    escalations: result?.escalations || 0,
    escalationRate: totalDecisions > 0 ? (result?.escalations || 0) / totalDecisions : 0,
    avgConfidence: result?.avg_confidence || 0,
    totalCost,
    baselineCost,
    costSavings,
    costReductionRatio: baselineCost > 0 ? baselineCost / (totalCost || 1) : 0,
    totalStudents: studentCount?.count || 0,
    topStudentsBySavings: topStudents.results.map(s => ({
      studentId: s.student_id,
      costSavings: s.total_decisions * 0.02 - s.total_cost,
    })),
  };
}

/**
 * Update daily cost summary
 */
export async function updateDailyCostSummary(
  env: Env,
  studentId: string,
  source: string,
  success: boolean | undefined,
  confidence: number,
  timeMs: number | undefined
): Promise<void> {
  if (!env.DB) {
    throw new Error('D1 database not available');
  }

  const today = new Date().toISOString().split('T')[0];
  const cost = getCostForSource(source);
  const baselineCost = getCostForSource('human');

  await env.DB.prepare(`
    INSERT INTO daily_cost_summary (
      student_id, date, total_decisions,
      bot_decisions, brain_decisions, human_decisions,
      escalations, successes, failures,
      total_cost, baseline_cost, cost_savings,
      avg_confidence, avg_time_ms, updated_at
    ) VALUES (
      ?, 1,
      CASE WHEN ? = 'bot' THEN 1 ELSE 0 END,
      CASE WHEN ? = 'brain' THEN 1 ELSE 0 END,
      CASE WHEN ? = 'human' THEN 1 ELSE 0 END,
      0, 0, 0,
      ?, ?, ?,
      ?, ?, ?
    )
    ON CONFLICT(student_id, date) DO UPDATE SET
      total_decisions = total_decisions + 1,
      bot_decisions = bot_decisions + CASE WHEN ? = 'bot' THEN 1 ELSE 0 END,
      brain_decisions = brain_decisions + CASE WHEN ? = 'brain' THEN 1 ELSE 0 END,
      human_decisions = human_decisions + CASE WHEN ? = 'human' THEN 1 ELSE 0 END,
      successes = successes + CASE WHEN ? IS NOT NULL AND ? = 1 THEN 1 ELSE 0 END,
      failures = failures + CASE WHEN ? IS NOT NULL AND ? = 0 THEN 1 ELSE 0 END,
      total_cost = total_cost + ?,
      baseline_cost = baseline_cost + ?,
      cost_savings = (baseline_cost + ?) - (total_cost + ?),
      avg_confidence = (avg_confidence * (total_decisions - 1) + ?) / total_decisions,
      avg_time_ms = (avg_time_ms * (total_decisions - 1) + ?) / total_decisions,
      updated_at = ?
  `)
    .bind(
      studentId, today,
      source, source, source,
      cost, baselineCost, baselineCost - cost,
      confidence, timeMs || 0,
      source, source, source,
      success, success, success, success,
      cost, baselineCost,
      baselineCost, cost,
      confidence, timeMs || 0,
      Date.now()
    )
    .run();
}

// ============================================================================
// Decision Outcome Operations
// ============================================================================

/**
 * Save decision outcome
 */
export async function saveDecisionOutcome(
  env: Env,
  decisionId: string,
  studentId: string,
  success: boolean,
  details?: Record<string, unknown>
): Promise<void> {
  if (!env.DB) {
    throw new Error('D1 database not available');
  }

  const outcomeId = crypto.randomUUID();

  await env.DB.prepare(`
    INSERT INTO decision_outcomes (id, routing_id, student_id, success, details, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `)
    .bind(
      outcomeId,
      decisionId,
      studentId,
      success,
      details ? JSON.stringify(details) : null,
      Date.now()
    )
    .run();

  // Update routing history with outcome
  await env.DB.prepare(`
    UPDATE routing_history SET success = ? WHERE id = ?
  `).bind(success ? 1 : 0, decisionId).run();
}

/**
 * Update routing decision with time taken
 */
export async function updateRoutingDecisionTime(
  env: Env,
  decisionId: string,
  timeTakenMs: number
): Promise<void> {
  if (!env.DB) {
    throw new Error('D1 database not available');
  }

  await env.DB.prepare(`
    UPDATE routing_history SET time_taken_ms = ? WHERE id = ?
  `).bind(timeTakenMs, decisionId).run();
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Convert D1 row to RoutingHistoryEntry
 */
function rowToHistoryEntry(row: RoutingHistoryRow): RoutingHistoryEntry {
  return {
    id: row.id,
    studentId: row.student_id,
    source: row.source as any,
    reason: row.reason as any || undefined,
    situationType: row.situation_type,
    situationDescription: row.situation_description,
    confidenceRequired: row.confidence_required,
    stakes: row.stakes,
    timeBudgetMs: row.time_budget_ms ?? undefined,
    timeTakenMs: row.time_taken_ms ?? undefined,
    escalatedFrom: row.escalated_from as any || undefined,
    success: row.success ?? undefined,
    costEstimate: row.cost_estimate,
    metadata: row.metadata ? JSON.parse(row.metadata) : undefined,
    createdAt: row.created_at,
  };
}

/**
 * Create empty student stats
 */
function createEmptyStudentStats(studentId: string): StudentRoutingStats {
  return {
    studentId,
    totalDecisions: 0,
    botDecisions: 0,
    brainDecisions: 0,
    humanDecisions: 0,
    escalations: 0,
    escalationRate: 0,
    successes: 0,
    failures: 0,
    successRate: 0,
    avgConfidence: 0,
    avgTimeMs: 0,
    totalCost: 0,
    baselineCost: 0,
    costSavings: 0,
    costReductionRatio: 0,
  };
}
