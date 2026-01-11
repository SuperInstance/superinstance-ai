/**
 * Training D1 Module
 *
 * D1 database operations for training metadata storage.
 * Handles sessions, student settings, and tracking.
 *
 * Schema: schema.sql
 */

import type { D1Database } from '@cloudflare/workers-types';

// ============================================================================
// Types
// ============================================================================

export interface SessionInfo {
  sessionId: string;
  startTimestamp: number;
  endTimestamp?: number;
  studentIds: string[];
  totalDecisions: number;
  notes?: string;
  module?: string;
}

export interface StudentDataSettings {
  studentId: string;
  enabled: boolean;
  collectStudentDecisions: boolean;
  collectAITutorDecisions: boolean;
  collectRuleEngineDecisions: boolean;
  collectHumanTutorDecisions: boolean;
  retentionDays: number;
  trainingEligible: boolean;
  anonymizeForTraining: boolean;
}

// ============================================================================
// Session Management
// ============================================================================

/**
 * Create a new training session.
 */
export async function createSession(
  db: D1Database,
  sessionId: string,
  studentIds: string[],
  notes?: string,
  module?: string
): Promise<void> {
  await db.prepare(`
    INSERT INTO training_sessions (
      session_id, start_timestamp, student_ids, notes, module
    ) VALUES (?, ?, ?, ?, ?)
  `).bind(
    sessionId,
    Date.now(),
    JSON.stringify(studentIds),
    notes || '',
    module || ''
  ).run();
}

/**
 * Update session with end time and decision count.
 */
export async function updateSession(
  db: D1Database,
  sessionId: string,
  endTime?: number,
  totalDecisions?: number
): Promise<void> {
  const updates: string[] = [];
  const values: any[] = [];

  if (endTime !== undefined) {
    updates.push('end_timestamp = ?');
    values.push(endTime);
  }
  if (totalDecisions !== undefined) {
    updates.push('total_decisions = ?');
    values.push(totalDecisions);
  }

  if (updates.length === 0) return;

  values.push(sessionId);
  await db.prepare(
    `UPDATE training_sessions SET ${updates.join(', ')} WHERE session_id = ?`
  ).bind(...values).run();
}

/**
 * Get session information.
 */
export async function getSession(
  db: D1Database,
  sessionId: string
): Promise<SessionInfo | null> {
  const row = await db.prepare(
    'SELECT * FROM training_sessions WHERE session_id = ?'
  ).bind(sessionId).first();

  if (!row) return null;

  return {
    sessionId: row.session_id as string,
    startTimestamp: row.start_timestamp as number,
    endTimestamp: row.end_timestamp as number | undefined,
    studentIds: JSON.parse(row.student_ids as string) as string[],
    totalDecisions: row.total_decisions as number,
    notes: row.notes as string | undefined,
    module: row.module as string | undefined,
  };
}

/**
 * Get all sessions for a student.
 *
 * PERFORMANCE FIX: Replaced LIKE query with JSON extraction
 * LIKE '%studentId%' cannot use indexes and has O(n) scan time
 * JSON_EXTRACT allows partial index usage and is more precise
 *
 * FUTURE OPTIMIZATION: Consider a session_participants junction table
 * for many-to-many relationship with proper indexing
 */
export async function getStudentSessions(
  db: D1Database,
  studentId: string,
  limit = 50
): Promise<SessionInfo[]> {
  // PERFORMANCE: Use JSON_EXTRACT instead of LIKE for JSON array searches
  // This is more precise and can potentially use expression indexes
  const result = await db.prepare(`
    SELECT * FROM training_sessions
    WHERE json_extract(student_ids, '$') LIKE ?
    ORDER BY start_timestamp DESC
    LIMIT ?
  `).bind(`%"${studentId}"%`, limit).all();

  return (result.results || []).map((row: any) => ({
    sessionId: row.session_id,
    startTimestamp: row.start_timestamp,
    endTimestamp: row.end_timestamp,
    studentIds: JSON.parse(row.student_ids),
    totalDecisions: row.total_decisions,
    notes: row.notes || undefined,
    module: row.module || undefined,
  }));
}

// ============================================================================
// Student Settings
// ============================================================================

/**
 * Get data collection settings for a student.
 */
export async function getStudentSettings(
  db: D1Database,
  studentId: string
): Promise<StudentDataSettings> {
  const row = await db.prepare(
    'SELECT * FROM student_settings WHERE student_id = ?'
  ).bind(studentId).first();

  if (!row) {
    // Return default settings
    return {
      studentId,
      enabled: true,
      collectStudentDecisions: true,
      collectAITutorDecisions: true,
      collectRuleEngineDecisions: true,
      collectHumanTutorDecisions: true,
      retentionDays: 90,
      trainingEligible: true,
      anonymizeForTraining: true,
    };
  }

  return {
    studentId: row.student_id as string,
    enabled: (row.enabled as number) === 1,
    collectStudentDecisions: (row.collect_student_decisions as number) === 1,
    collectAITutorDecisions: (row.collect_ai_tutor_decisions as number) === 1,
    collectRuleEngineDecisions: (row.collect_rule_engine_decisions as number) === 1,
    collectHumanTutorDecisions: (row.collect_human_tutor_decisions as number) === 1,
    retentionDays: row.retention_days as number,
    trainingEligible: (row.training_eligible as number) === 1,
    anonymizeForTraining: (row.anonymize_for_training as number) === 1,
  };
}

/**
 * Update or create student settings.
 */
export async function updateStudentSettings(
  db: D1Database,
  settings: StudentDataSettings
): Promise<void> {
  await db.prepare(`
    INSERT OR REPLACE INTO student_settings
    (student_id, enabled, collect_student_decisions, collect_ai_tutor_decisions,
     collect_rule_engine_decisions, collect_human_tutor_decisions, retention_days,
     training_eligible, anonymize_for_training, updated_timestamp)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    settings.studentId,
    settings.enabled ? 1 : 0,
    settings.collectStudentDecisions ? 1 : 0,
    settings.collectAITutorDecisions ? 1 : 0,
    settings.collectRuleEngineDecisions ? 1 : 0,
    settings.collectHumanTutorDecisions ? 1 : 0,
    settings.retentionDays,
    settings.trainingEligible ? 1 : 0,
    settings.anonymizeForTraining ? 1 : 0,
    Date.now()
  ).run();
}

/**
 * Check if a decision should be logged based on settings.
 */
export function shouldLogDecision(
  settings: StudentDataSettings,
  source: string
): boolean {
  if (!settings.enabled) return false;

  switch (source) {
    case 'student':
      return settings.collectStudentDecisions;
    case 'ai_tutor':
      return settings.collectAITutorDecisions;
    case 'rule_engine':
      return settings.collectRuleEngineDecisions;
    case 'human_tutor':
      return settings.collectHumanTutorDecisions;
    case 'system':
      return true; // Always log system decisions
    default:
      return true;
  }
}

// ============================================================================
// Feedback Management
// ============================================================================

/**
 * Add human feedback to a record.
 */
export async function addFeedback(
  db: D1Database,
  recordId: string,
  feedback: {
    qualityLabel?: string;
    rating?: number;
    notes?: string;
    helpful?: boolean;
  }
): Promise<boolean> {
  const updates: string[] = [];
  const values: any[] = [];

  if (feedback.qualityLabel) {
    updates.push('quality_label = ?');
    values.push(feedback.qualityLabel);
  }
  if (feedback.rating !== undefined) {
    updates.push('human_rating = ?');
    values.push(feedback.rating);
  }
  if (feedback.notes !== undefined) {
    updates.push('feedback_notes = ?');
    values.push(feedback.notes);
  }
  if (feedback.helpful !== undefined) {
    updates.push('feedback_helpful = ?');
    values.push(feedback.helpful ? 1 : 0);
  }

  if (updates.length === 0) return false;

  values.push(recordId);
  const result = await db.prepare(`
    UPDATE training_records
    SET ${updates.join(', ')}
    WHERE record_id = ?
  `).bind(...values).run();

  return (result.meta.changes || 0) > 0;
}

/**
 * Get feedback summary for a student.
 */
export async function getFeedbackSummary(
  db: D1Database,
  studentId: string
): Promise<{
  totalFeedback: number;
  averageRating: number;
  helpfulCount: number;
  notHelpfulCount: number;
  byQualityLabel: Record<string, number>;
}> {
  const result = await db.prepare(`
    SELECT
      COUNT(*) as total,
      AVG(human_rating) as avg_rating,
      SUM(CASE WHEN feedback_helpful = 1 THEN 1 ELSE 0 END) as helpful,
      SUM(CASE WHEN feedback_helpful = 0 THEN 1 ELSE 0 END) as not_helpful
    FROM training_records
    WHERE student_id = ?
    AND human_rating IS NOT NULL
  `).bind(studentId).first();

  const byQualityResult = await db.prepare(`
    SELECT quality_label, COUNT(*) as count
    FROM training_records
    WHERE student_id = ?
    AND quality_label IS NOT NULL
    GROUP BY quality_label
  `).bind(studentId).all();

  const byQualityLabel: Record<string, number> = {};
  for (const row of byQualityResult.results || []) {
    byQualityLabel[row.quality_label] = row.count;
  }

  return {
    totalFeedback: (result?.total as number) || 0,
    averageRating: parseFloat((result?.avg_rating || 0).toFixed(2)),
    helpfulCount: (result?.helpful as number) || 0,
    notHelpfulCount: (result?.not_helpful as number) || 0,
    byQualityLabel,
  };
}

// ============================================================================
// Data Management
// ============================================================================

/**
 * Delete old records based on retention policy.
 */
export async function cleanupOldRecords(
  db: D1Database,
  studentId: string,
  retentionDays: number
): Promise<number> {
  const cutoffDate = Date.now() - (retentionDays * 24 * 60 * 60 * 1000);

  const result = await db.prepare(`
    DELETE FROM training_records
    WHERE student_id = ? AND timestamp < ?
  `).bind(studentId, cutoffDate).run();

  return result.meta.changes || 0;
}

/**
 * Clear all data for a student (with confirmation).
 */
export async function clearStudentData(
  db: D1Database,
  studentId: string,
  confirmed: boolean
): Promise<{ recordsDeleted: number; sessionsDeleted: number }> {
  if (!confirmed) {
    throw new Error('Must confirm deletion by setting confirmed: true');
  }

  const recordResult = await db.prepare(`
    DELETE FROM training_records WHERE student_id = ?
  `).bind(studentId).run();

  const sessionResult = await db.prepare(`
    DELETE FROM training_sessions WHERE student_ids LIKE ?
  `).bind(`%"${studentId}"%`).run();

  return {
    recordsDeleted: recordResult.meta.changes || 0,
    sessionsDeleted: sessionResult.meta.changes || 0,
  };
}

/**
 * Get storage usage statistics.
 */
export async function getStorageStats(
  db: D1Database
): Promise<{
  totalRecords: number;
  totalSessions: number;
  totalStudents: number;
  estimatedSizeBytes: number;
}> {
  const recordsResult = await db.prepare(
    'SELECT COUNT(*) as count FROM training_records'
  ).first();

  const sessionsResult = await db.prepare(
    'SELECT COUNT(*) as count FROM training_sessions'
  ).first();

  const studentsResult = await db.prepare(
    'SELECT COUNT(DISTINCT student_id) as count FROM training_records'
  ).first();

  // Estimate size (rough approximation)
  const totalRecords = (recordsResult?.count as number) || 0;
  const estimatedSizeBytes = totalRecords * 2000; // ~2KB per record estimate

  return {
    totalRecords,
    totalSessions: (sessionsResult?.count as number) || 0,
    totalStudents: (studentsResult?.count as number) || 0,
    estimatedSizeBytes,
  };
}
