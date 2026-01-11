/**
 * Memory Consolidation
 *
 * Handles scheduled and on-demand memory consolidation.
 * This module manages the conversion of episodic memories to
 * semantic and procedural memories.
 */

import { MemoryConsolidationEngine, MemoryType } from '../../../studylog-github/backend/lib/memory-system';
import type { Env } from './index';

/**
 * Consolidation schedule configuration
 */
export interface ConsolidationSchedule {
  // Trigger consolidation every N milliseconds of accumulated importance
  importanceThreshold: number;

  // Minimum time between consolidations (ms)
  minConsolidationInterval: number;

  // Time of day to trigger daily consolidation (UTC hour)
  dailyConsolidationHour: number;

  // Enable automatic background consolidation
  autoConsolidate: boolean;
}

/**
 * Consolidation task result
 */
export interface ConsolidationTask {
  studentId: string;
  timestamp: number;
  result: {
    consolidatedMemories: number;
    newSemanticMemories: number;
    newProceduralMemories: number;
    forgottenMemories: number;
    updatedStrengths: Record<string, number>;
  };
  duration: number;
}

/**
 * Default consolidation schedule
 */
export const DEFAULT_SCHEDULE: ConsolidationSchedule = {
  importanceThreshold: 15, // From memory-system.ts REFLECTION_THRESHOLD
  minConsolidationInterval: 60 * 60 * 1000, // 1 hour
  dailyConsolidationHour: 2, // 2 AM UTC
  autoConsolidate: true,
};

/**
 * Check if consolidation should run for a student
 */
export function shouldConsolidate(
  env: Env,
  studentId: string,
  schedule: ConsolidationSchedule = DEFAULT_SCHEDULE
): boolean {
  // This would check D1 for last consolidation time and accumulated importance
  return true;
}

/**
 * Run consolidation for a student
 */
export async function runConsolidation(
  env: Env,
  studentId: string,
  force = false
): Promise<ConsolidationTask> {
  const startTime = Date.now();
  const { getMemoryEngine } = await import('../../../studylog-github/backend/lib/memory-system');
  const engine = getMemoryEngine();

  // Load student profile
  await loadStudentProfile(env.DB, engine, studentId);

  // Check if consolidation is needed
  if (!force && !engine.needsConsolidation(studentId)) {
    return {
      studentId,
      timestamp: Date.now(),
      result: {
        consolidatedMemories: 0,
        newSemanticMemories: 0,
        newProceduralMemories: 0,
        forgottenMemories: 0,
        updatedStrengths: {},
      },
      duration: Date.now() - startTime,
    };
  }

  // Run consolidation
  const result = engine.consolidateMemories(studentId);

  // Save results
  await saveConsolidationResults(env.DB, studentId, result);

  return {
    studentId,
    timestamp: Date.now(),
    result: {
      consolidatedMemories: result.consolidatedMemories,
      newSemanticMemories: result.newSemanticMemories.length,
      newProceduralMemories: result.newProceduralMemories.length,
      forgottenMemories: result.forgottenMemories.length,
      updatedStrengths: result.updatedStrengths,
    },
    duration: Date.now() - startTime,
  };
}

/**
 * Scheduled consolidation runner
 * This would be triggered by Cloudflare Cron Triggers
 */
export async function runScheduledConsolidation(
  env: Env,
  schedule: ConsolidationSchedule = DEFAULT_SCHEDULE
): Promise<ConsolidationTask[]> {
  // Get all active students
  const students = await getActiveStudents(env.DB);

  const tasks: ConsolidationTask[] = [];

  for (const studentId of students) {
    if (shouldConsolidate(env, studentId, schedule)) {
      const task = await runConsolidation(env, studentId);
      tasks.push(task);
    }
  }

  return tasks;
}

/**
 * Get consolidation status for a student
 */
export async function getConsolidationStatus(
  env: Env,
  studentId: string
): Promise<{
  needsConsolidation: boolean;
  accumulatedImportance: number;
  lastConsolidation: number;
  consolidationCount: number;
}> {
  const result = await env.DB
    .prepare(
      'SELECT total_importance, last_consolidation, consolidation_count FROM learning_profiles WHERE student_id = ?'
    )
    .bind(studentId)
    .first();

  return {
    needsConsolidation: (result?.total_importance as number) >= DEFAULT_SCHEDULE.importanceThreshold,
    accumulatedImportance: (result?.total_importance as number) || 0,
    lastConsolidation: (result?.last_consolidation as number) || 0,
    consolidationCount: (result?.consolidation_count as number) || 0,
  };
}

// ============================================================================
// Helper Functions
// ============================================================================

async function loadStudentProfile(
  db: D1Database,
  engine: MemoryConsolidationEngine,
  studentId: string
): Promise<void> {
  // Implementation from index.ts
  const episodicResult = await db
    .prepare('SELECT * FROM memories WHERE student_id = ? AND memory_type = ?')
    .bind(studentId, 'episodic')
    .all();

  const semanticResult = await db
    .prepare('SELECT * FROM semantic_memories WHERE student_id = ?')
    .bind(studentId)
    .all();

  const proceduralResult = await db
    .prepare('SELECT * FROM procedural_memories WHERE student_id = ?')
    .bind(studentId)
    .all();

  const profileResult = await db
    .prepare('SELECT * FROM learning_profiles WHERE student_id = ?')
    .bind(studentId)
    .first();

  if (!profileResult && episodicResult.results.length === 0) {
    return;
  }

  const state = {
    profiles: {
      [studentId]: {
        episodicMemories: episodicResult.results,
        semanticMemories: semanticResult.results,
        proceduralMemories: proceduralResult.results,
        workingMemory: JSON.parse((profileResult?.working_memory as string) || '[]'),
        shortTermMemory: JSON.parse((profileResult?.short_term_memory as string) || '[]'),
        longTermMemory: JSON.parse((profileResult?.long_term_memory as string) || '[]'),
        totalImportanceAccumulated: (profileResult?.total_importance as number) || 0,
        lastConsolidation: (profileResult?.last_consolidation as number) || Date.now(),
        consolidationCount: (profileResult?.consolidation_count as number) || 0,
        landmarks: [],
        memoriesByTopic: JSON.parse((profileResult?.memories_by_topic as string) || '{}'),
        avgRetention: (profileResult?.avg_retention as number) || 1.0,
      },
    },
    globalConsolidations: 0,
  };

  engine.restoreState(state);
}

async function saveConsolidationResults(
  db: D1Database,
  studentId: string,
  result: any
): Promise<void> {
  // Implementation from index.ts
  for (const semantic of result.newSemanticMemories) {
    await db
      .prepare(
        `INSERT OR REPLACE INTO semantic_memories (
          id, student_id, content, patterns, rules, confidence,
          source_memory_ids, timestamp, last_updated, topic, examples
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        semantic.id,
        semantic.studentId,
        semantic.content,
        JSON.stringify(semantic.patterns),
        JSON.stringify(semantic.rules),
        semantic.confidence,
        JSON.stringify(semantic.sourceMemoryIds),
        semantic.timestamp,
        semantic.lastUpdated,
        semantic.topic,
        JSON.stringify(semantic.examples)
      )
      .run();
  }

  for (const procedural of result.newProceduralMemories) {
    await db
      .prepare(
        `INSERT OR REPLACE INTO procedural_memories (
          id, student_id, skill, proficiency_level, practice_count,
          success_count, last_practiced, strength, source_memory_ids, metadata
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        procedural.id,
        procedural.studentId,
        procedural.skill,
        procedural.proficiencyLevel,
        procedural.practiceCount,
        procedural.successCount,
        procedural.lastPracticed,
        procedural.strength,
        JSON.stringify(procedural.sourceMemoryIds),
        JSON.stringify(procedural.metadata)
      )
      .run();
  }

  const { getMemoryEngine } = await import('../../../studylog-github/backend/lib/memory-system');
  const engine = getMemoryEngine();
  const state = engine.getState();
  const profile = state.profiles[studentId];

  if (profile) {
    await db
      .prepare(
        `INSERT OR REPLACE INTO learning_profiles (
          student_id, working_memory, short_term_memory, long_term_memory,
          total_importance, last_consolidation, consolidation_count,
          memories_by_topic, avg_retention
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        studentId,
        JSON.stringify(Array.from(profile.workingMemory)),
        JSON.stringify(Array.from(profile.shortTermMemory)),
        JSON.stringify(Array.from(profile.longTermMemory)),
        profile.totalImportanceAccumulated,
        profile.lastConsolidation,
        profile.consolidationCount,
        JSON.stringify(Object.fromEntries(profile.memoriesByTopic)),
        profile.avgRetention
      )
      .run();
  }
}

async function getActiveStudents(db: D1Database): Promise<string[]> {
  const result = await db
    .prepare('SELECT DISTINCT student_id FROM memories')
    .all();

  return result.results.map((row: any) => row.student_id);
}
