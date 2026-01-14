import { SecurityUtils } from '@superinstance/security';

/**
 * Collector Routes Module
 *
 * Organized route handlers for training data collection.
 * This module provides a clean separation of concerns for the main worker.
 *
 * Routes:
 * - POST /api/training/record - Record decision/outcome pair
 * - POST /api/training/batch - Batch record
 * - PUT /api/training/outcome/:recordId - Update outcome
 * - GET /api/training/records/:recordId - Get single record
 * - GET /api/training/records - List records (with filters)
 */

import type { Env } from './index.js';
import type {
  LearningContext,
  LearningDecision,
  LearningOutcome,
  LearningRecord,
  QualityLabel,
  LearningDecisionType,
  DecisionSource,
} from '@studylog/training-collector';

// ============================================================================
// Types
// ============================================================================

interface RecordDecisionRequest {
  studentId: string;
  sessionId?: string;
  context: LearningContext;
  decision: LearningDecision;
  trainingEligible?: boolean;
}

interface UpdateOutcomeRequest {
  outcome: LearningOutcome;
  qualityLabel?: QualityLabel;
  reflectionNotes?: string;
}

interface ListRecordsOptions {
  studentId?: string;
  sessionId?: string;
  decisionType?: LearningDecisionType;
  source?: DecisionSource;
  startDate?: string;
  endDate?: string;
  limit?: number;
  offset?: number;
  includeOutcomes?: boolean;
  trainingEligibleOnly?: boolean;
}

// ============================================================================
// Route Handlers
// ============================================================================

/**
 * POST /api/training/record
 *
 * Record a learning decision with full context.
 * The decision can be updated later with an outcome.
 */
export async function handleRecordDecision(
  request: Request,
  env: Env
): Promise<Response> {
  try {
    const body = await request.json() as RecordDecisionRequest;

    // Validate
    if (!body.studentId) {
      return errorResponse('Missing required field: studentId', 400);
    }
    if (!body.context) {
      return errorResponse('Missing required field: context', 400);
    }
    if (!body.decision) {
      return errorResponse('Missing required field: decision', 400);
    }

    // Generate record ID
    const recordId = `rec_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;

    // Extract decision confidence for indexed column
    const confidence = body.decision.confidence ?? 0.5;

    // Store in D1
    if (env.DB) {
      await env.DB.prepare(`
        INSERT INTO training_records (
          record_id, student_id, session_id, timestamp,
          learning_context, decision_data,
          decision_type, decision_source, decision_confidence,
          module, training_eligible
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
        recordId,
        body.studentId,
        body.sessionId || null,
        Date.now(),
        JSON.stringify(body.context),
        JSON.stringify(body.decision),
        body.decision.decisionType,
        body.decision.source,
        confidence,
        body.context.learningState.module,
        body.trainingEligible !== false ? 1 : 0
      ).run();
    }

    return jsonResponse({
      recordId,
      success: true,
      timestamp: Date.now(),
    });
  } catch (error) {
    console.error('Error recording decision:', error);
    return errorResponse('Failed to record decision', 500, error);
  }
}

/**
 * POST /api/training/batch
 *
 * Record multiple learning decisions efficiently.
 * Uses batch insert for better performance.
 */
export async function handleBatchRecord(
  request: Request,
  env: Env
): Promise<Response> {
  try {
    const body = await request.json() as { records: RecordDecisionRequest[] };

    if (!body.records || !Array.isArray(body.records)) {
      return errorResponse('Missing or invalid records array', 400);
    }

    if (body.records.length > 1000) {
      return errorResponse('Batch size too large. Maximum 1000 records per batch.', 400);
    }

    const recordIds: string[] = [];
    const timestamp = Date.now();

    if (env.DB) {
      // Prepare batch statement
      const stmt = env.DB.prepare(`
        INSERT INTO training_records (
          record_id, student_id, session_id, timestamp,
          learning_context, decision_data,
          decision_type, decision_source, decision_confidence,
          module, training_eligible
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      // Insert each record
      for (const record of body.records) {
        if (!record.studentId || !record.context || !record.decision) {
          console.warn('Skipping invalid record in batch');
          continue;
        }

        const recordId = `rec_${timestamp}_${crypto.randomUUID().slice(0, 8)}`;
        const confidence = record.decision.confidence ?? 0.5;

        await stmt.bind(
          recordId,
          record.studentId,
          record.sessionId || null,
          timestamp,
          JSON.stringify(record.context),
          JSON.stringify(record.decision),
          record.decision.decisionType,
          record.decision.source,
          confidence,
          record.context.learningState.module,
          record.trainingEligible !== false ? 1 : 0
        ).run();

        recordIds.push(recordId);
      }
    } else {
      // Fallback: just generate IDs
      for (let i = 0; i < body.records.length; i++) {
        const recordId = `rec_${timestamp}_${crypto.randomUUID().slice(0, 8)}`;
        recordIds.push(recordId);
      }
    }

    return jsonResponse({
      recordIds,
      success: true,
      count: recordIds.length,
    });
  } catch (error) {
    console.error('Error batch recording:', error);
    return errorResponse('Failed to batch record', 500, error);
  }
}

/**
 * PUT /api/training/outcome/:recordId
 *
 * Update a record with its learning outcome.
 * This completes the decision-outcome pair for RL training.
 */
export async function handleUpdateOutcome(
  request: Request,
  env: Env,
  recordId: string
): Promise<Response> {
  try {
    const body = await request.json() as UpdateOutcomeRequest;

    if (!body.outcome) {
      return errorResponse('Missing required field: outcome', 400);
    }

    if (!env.DB) {
      return errorResponse('Database not configured', 503);
    }

    // Check if record exists
    const existing = await env.DB.prepare(
      'SELECT record_id FROM training_records WHERE record_id = ?'
    ).bind(recordId).first();

    if (!existing) {
      return errorResponse('Record not found', 404);
    }

    // Update with outcome
    const updates: string[] = [
      'outcome_data = ?',
      'outcome_timestamp = ?',
      'success = ?',
      'quality_score = ?',
    ];
    const bindings: any[] = [
      JSON.stringify(body.outcome),
      body.outcome.timestamp || Date.now(),
      body.outcome.success ? 1 : 0,
      body.outcome.qualityScore ?? 0.5,
    ];

    if (body.qualityLabel) {
      updates.push('quality_label = ?');
      bindings.push(body.qualityLabel);
    }

    if (body.reflectionNotes) {
      updates.push('reflection_notes = ?');
      bindings.push(body.reflectionNotes);
    }

    bindings.push(recordId);

    await env.DB.prepare(`
      UPDATE training_records
      SET ${updates.join(', ')}
      WHERE record_id = ?
    `).bind(...bindings).run();

    return jsonResponse({
      success: true,
      recordId,
    });
  } catch (error) {
    console.error('Error updating outcome:', error);
    return errorResponse('Failed to update outcome', 500, error);
  }
}

/**
 * GET /api/training/records/:recordId
 *
 * Get a single training record by ID.
 */
export async function handleGetRecord(
  request: Request,
  env: Env,
  recordId: string
): Promise<Response> {
  try {
    if (!env.DB) {
      return errorResponse('Database not configured', 503);
    }

    const result = await env.DB.prepare(
      'SELECT * FROM training_records WHERE record_id = ?'
    ).bind(recordId).first();

    if (!result) {
      return errorResponse('Record not found', 404);
    }

    const record = mapDbRowToRecord(result);

    return jsonResponse(record);
  } catch (error) {
    console.error('Error getting record:', error);
    return errorResponse('Failed to get record', 500, error);
  }
}

/**
 * GET /api/training/records
 *
 * List training records with optional filtering.
 */
export async function handleListRecords(
  request: Request,
  env: Env
): Promise<Response> {
  try {
    const url = new URL(request.url);
    const params = new URLSearchParams(url.search);

    const studentId = params.get('studentId') || undefined;
    const sessionId = params.get('sessionId') || undefined;
    const decisionType = params.get('decisionType') || undefined;
    const source = params.get('source') || undefined;
    const startDate = params.get('startDate') || undefined;
    const endDate = params.get('endDate') || undefined;
    const limit = params.get('limit')
      ? parseInt(params.get('limit')!)
      : 100;
    const offset = params.get('offset')
      ? parseInt(params.get('offset')!)
      : 0;
    const includeOutcomes = params.get('includeOutcomes') !== 'false';
    const trainingEligibleOnly = params.get('trainingEligibleOnly') === 'true';

    if (!env.DB) {
      return errorResponse('Database not configured', 503);
    }

    // Build query conditions
    const conditions: string[] = [];
    const bindings: any[] = [];

    if (studentId) {
      conditions.push('student_id = ?');
      bindings.push(studentId);
    }
    if (sessionId) {
      conditions.push('session_id = ?');
      bindings.push(sessionId);
    }
    if (decisionType) {
      conditions.push('decision_type = ?');
      bindings.push(decisionType);
    }
    if (source) {
      conditions.push('decision_source = ?');
      bindings.push(source);
    }
    if (startDate) {
      conditions.push('timestamp >= ?');
      bindings.push(new Date(startDate).getTime());
    }
    if (endDate) {
      conditions.push('timestamp <= ?');
      bindings.push(new Date(endDate).getTime());
    }
    if (trainingEligibleOnly) {
      conditions.push('training_eligible = 1');
    }
    if (!includeOutcomes) {
      conditions.push('outcome_data IS NULL');
    } else if (includeOutcomes) {
      conditions.push('outcome_data IS NOT NULL');
    }

    const whereClause = conditions.length > 0
      ? `WHERE ${conditions.join(' AND ')}`
      : '';

    // Query records
    const result = await env.DB.prepare(`
      SELECT * FROM training_records
      ${whereClause}
      ORDER BY timestamp DESC
      LIMIT ? OFFSET ?
    `).bind(...bindings, limit, offset).all();

    const records = (result.results || []).map(mapDbRowToRecord);

    return jsonResponse({
      records,
      count: records.length,
      limit,
      offset,
    });
  } catch (error) {
    console.error('Error listing records:', error);
    return errorResponse('Failed to list records', 500, error);
  }
}

// ============================================================================
// Helper Functions
// ============================================================================

function mapDbRowToRecord(row: any): LearningRecord {
  return {
    recordId: row.record_id,
    studentId: row.student_id,
    sessionId: row.session_id,
    timestamp: row.timestamp,
    context: JSON.parse(row.learning_context),
    decision: JSON.parse(row.decision_data),
    outcome: row.outcome_data ? JSON.parse(row.outcome_data) : undefined,
    trainingEligible: row.training_eligible === 1,
    qualityLabel: row.quality_label || undefined,
    reflectionNotes: row.reflection_notes || undefined,
  };
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function errorResponse(
  message: string,
  status = 400,
  error?: unknown
): Response {
  const body: any = { error: message };
  if (error instanceof Error) {
    body.details = error.message;
  }
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
