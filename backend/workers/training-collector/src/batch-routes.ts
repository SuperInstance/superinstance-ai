import { SecurityUtils } from '@superinstance/security';

/**
 * Training Collector Batch Routes
 *
 * GraphQL-style batch queries for training data operations.
 * Enables efficient bulk export, batch updates, and coalesced queries.
 *
 * Endpoints:
 * - POST /api/training/batch/export - Batch export multiple datasets
 * - POST /api/training/batch/update - Batch update outcomes
 * - POST /api/training/batch/query - Batch query records
 * - POST /api/training/batch/feedback - Batch add feedback
 */

import type { Env } from './index';
import type {
  LearningRecord,
  ExportFormat,
  QualityLabel,
} from '@studylog/training-collector';
import {
  BatchProcessor,
  parseBatchRequest,
  createSuccessResult,
  createErrorResult,
  estimatePayloadSize,
  chunkBatch,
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

const TRAINING_BATCH_CONFIG = {
  maxBatchSize: 50, // Max 50 export operations per batch (exports are heavy)
  maxBatchTimeoutMs: 100, // 100ms aggregation window
  maxPayloadSizeBytes: 10 * 1024 * 1024, // 10MB max payload
  enableCoalescing: true,
  coalesceWindowMs: 50, // 50ms coalescing for duplicate export requests
};

// ============================================================================
// Types
// ============================================================================

interface ExportOperation {
  studentId: string;
  format: ExportFormat;
  minConfidence?: number;
  minQuality?: QualityLabel;
  includeTeachingMoments?: boolean;
  anonymize?: boolean;
}

interface UpdateOutcomeOperation {
  recordId: string;
  outcome: any;
  qualityLabel?: QualityLabel;
  reflectionNotes?: string;
}

interface QueryRecordsOperation {
  studentId?: string;
  sessionId?: string;
  decisionType?: string;
  source?: string;
  startDate?: string;
  endDate?: string;
  limit?: number;
  offset?: number;
  includeOutcomes?: boolean;
  trainingEligibleOnly?: boolean;
}

interface FeedbackOperation {
  recordId: string;
  feedback: {
    qualityLabel?: QualityLabel;
    rating?: number;
    notes?: string;
    helpful?: boolean;
  };
}

interface QualityAnalysisOperation {
  studentId: string;
  startDate?: string;
  endDate?: string;
  decisionTypes?: string[];
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Query records from D1 with filters
 */
async function queryRecords(env: Env, options: QueryRecordsOperation): Promise<any[]> {
  if (!env.DB) {
    return [];
  }

  const conditions: string[] = [];
  const bindings: any[] = [];

  if (options.studentId) {
    conditions.push('student_id = ?');
    bindings.push(options.studentId);
  }
  if (options.sessionId) {
    conditions.push('session_id = ?');
    bindings.push(options.sessionId);
  }
  if (options.decisionType) {
    conditions.push('decision_type = ?');
    bindings.push(options.decisionType);
  }
  if (options.source) {
    conditions.push('decision_source = ?');
    bindings.push(options.source);
  }
  if (options.startDate) {
    conditions.push('timestamp >= ?');
    bindings.push(new Date(options.startDate).getTime());
  }
  if (options.endDate) {
    conditions.push('timestamp <= ?');
    bindings.push(new Date(options.endDate).getTime());
  }
  if (options.trainingEligibleOnly) {
    conditions.push('training_eligible = 1');
  }
  if (options.includeOutcomes === false) {
    conditions.push('outcome_data IS NULL');
  } else if (options.includeOutcomes === true) {
    conditions.push('outcome_data IS NOT NULL');
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const limit = options.limit || 100;
  const offset = options.offset || 0;

  const result = await env.DB.prepare(`
    SELECT * FROM training_records
    ${whereClause}
    ORDER BY timestamp DESC
    LIMIT ? OFFSET ?
  `).bind(...bindings, limit, offset).all();

  return result.results || [];
}

/**
 * Export records in specified format
 */
async function exportRecords(
  env: Env,
  records: any[],
  options: ExportOperation
): Promise<{ data: string; filename: string; contentType: string }> {
  const { exportTrainingData } = await import('./export');

  const result = await exportTrainingData(env, {
    studentId: options.studentId,
    format: options.format,
    minConfidence: options.minConfidence,
    minQuality: options.minQuality,
    includeTeachingMoments: options.includeTeachingMoments,
    anonymize: options.anonymize,
  });

  if (result.data) {
    return {
      data: result.data,
      filename: result.filename,
      contentType: getContentType(options.format),
    };
  }

  // If R2 was used, fetch the data
  if (env.R2 && result.url) {
    const object = await env.R2.get(`exports/${result.url}`);
    if (object) {
      return {
        data: await object.text(),
        filename: result.filename,
        contentType: getContentType(options.format),
      };
    }
  }

  throw new Error('Export failed');
}

function getContentType(format: ExportFormat): string {
  switch (format) {
    case 'json':
      return 'application/json';
    case 'jsonl':
      return 'application/jsonl';
    case 'csv':
      return 'text/csv';
    case 'qlora':
      return 'application/jsonl';
    case 'parquet':
      return 'application/octet-stream';
    default:
      return 'text/plain';
  }
}

/**
 * Build QLoRA input from context
 */
function buildQLoRAInput(context: any, decision: any): string {
  const parts: string[] = [];

  const ls = context.learningState;
  parts.push(`Module: ${ls.module}`);
  if (ls.lesson) parts.push(`Lesson: ${ls.lesson}`);
  if (ls.exercise) parts.push(`Exercise: ${ls.exercise}`);
  parts.push(`Progress: ${Math.round(ls.progress * 100)}%`);

  const ss = context.studentState;
  parts.push(`Knowledge Level: ${Math.round(ss.knowledgeLevel * 100)}%`);
  parts.push(`Engagement: ${Math.round(ss.engagement * 100)}%`);

  return parts.join('\n');
}

/**
 * Build QLoRA output from decision and outcome
 */
function buildQLoRAOutput(decision: any, outcome: any): string {
  const parts: string[] = [];

  parts.push(`Action: ${decision.action}`);
  if (decision.reasoning) {
    parts.push(`Reasoning: ${decision.reasoning}`);
  }
  parts.push(`Confidence: ${Math.round(decision.confidence * 100)}%`);

  if (outcome.immediate) {
    parts.push(`Result: ${outcome.immediate}`);
  }

  if (outcome.success) {
    parts.push('This action was successful.');
  } else {
    parts.push('This action was not successful.');
  }

  return parts.join('\n');
}

/**
 * Get instruction for decision type
 */
function getInstructionForDecisionType(decisionType: string): string {
  const instructions: Record<string, string> = {
    problem_solving: 'How should I solve this problem?',
    viz_interaction: 'How should I interact with this visualization?',
    concept_exploration: 'Explain this AI concept:',
    debugging: 'How do I debug this issue?',
    agent_config: 'How should I configure this agent?',
    training_decision: 'What training strategy should I use?',
    breeding_decision: 'Which agents should I breed?',
    interaction: 'How should I interact with other agents?',
    coalition: 'Should I form a coalition?',
    competition: 'What competitive strategy should I use?',
    negotiation: 'How should I negotiate?',
    help_request: 'The student is asking for help. Provide guidance.',
    hint_usage: 'The student is using a hint. Explain the concept.',
    assessment: 'Evaluate this student response:',
    collaboration: 'How should we collaborate on this task?',
    simulation: 'What should I simulate next?',
    reflection: 'Help the student reflect on their learning:',
    other: 'What action should I take?',
  };
  return instructions[decisionType] || instructions.other;
}

// ============================================================================
// Route Handlers
// ============================================================================

/**
 * POST /api/training/batch/export
 *
 * Export multiple student datasets in parallel.
 *
 * Body:
 * {
 *   "exports": [
 *     { "studentId": "student_1", "format": "jsonl", "minQuality": "good" },
 *     { "studentId": "student_2", "format": "csv", "anonymize": true }
 *   ]
 * }
 */
export async function handleBatchExport(
  request: Request,
  env: Env
): Promise<Response> {
  try {
    const body = await request.json();

    if (!Array.isArray(body.exports)) {
      return new Response(
        JSON.stringify({ error: 'exports must be an array' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    if (body.exports.length > 20) {
      return new Response(
        JSON.stringify({ error: 'Maximum 20 exports per batch' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const startTime = Date.now();

    // Execute exports in parallel (with concurrency control)
    const concurrencyLimit = 5;
    const results: any[] = [];

    for (let i = 0; i < body.exports.length; i += concurrencyLimit) {
      const chunk = body.exports.slice(i, i + concurrencyLimit);

      const chunkResults = await Promise.allSettled(
        chunk.map(async (exportOp: ExportOperation, chunkIndex: number) => {
          const index = i + chunkIndex;

          try {
            if (!exportOp.studentId) {
              throw new Error('studentId is required');
            }

            // Query records first
            const records = await queryRecords(env, {
              studentId: exportOp.studentId,
              includeOutcomes: true,
              limit: 50000,
            });

            // Export the records
            const exported = await exportRecords(env, records, exportOp);

            return {
              index,
              studentId: exportOp.studentId,
              format: exportOp.format,
              success: true,
              recordsExported: records.length,
              data: exported.data,
              filename: exported.filename,
              contentType: exported.contentType,
            };
          } catch (error) {
            return {
              index,
              studentId: exportOp.studentId,
              success: false,
              error: error instanceof Error ? error.message : String(error),
            };
          }
        })
      );

      results.push(...chunkResults.map(r => r.status === 'fulfilled' ? r.value : {
        index: results.length,
        success: false,
        error: r.reason?.message || 'Export failed',
      }));
    }

    // Separate successful exports and failures
    const successful = results.filter((r: any) => r.success);
    const failed = results.filter((r: any) => !r.success);

    // For batch response, include inline data for small exports
    // or indicate R2 storage for large ones
    const response: any = {
      results: successful.map((r: any) => ({
        studentId: r.studentId,
        format: r.format,
        recordsExported: r.recordsExported,
        filename: r.filename,
        // Include data inline if less than 1MB
        data: r.data.length < 1024 * 1024 ? r.data : undefined,
        size: r.data.length,
        storedInR2: r.data.length >= 1024 * 1024,
      })),
      failures: failed.map((r: any) => ({
        studentId: r.studentId,
        error: r.error,
      })),
      stats: {
        totalExports: body.exports.length,
        successful: successful.length,
        failed: failed.length,
        totalRecordsExported: successful.reduce((sum: number, r: any) => sum + r.recordsExported, 0),
        processingTimeMs: Date.now() - startTime,
      },
    };

    return new Response(JSON.stringify(response), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('[Training Batch Export] Error:', error);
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
 * POST /api/training/batch/update
 *
 * Batch update outcomes for multiple records.
 *
 * Body:
 * {
 *   "updates": [
 *     { "recordId": "rec_1", "outcome": { ... }, "qualityLabel": "good" },
 *     { "recordId": "rec_2", "outcome": { ... }, "reflectionNotes": "..." }
 *   ]
 * }
 */
export async function handleBatchUpdateOutcomes(
  request: Request,
  env: Env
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

    if (body.updates.length > 500) {
      return new Response(
        JSON.stringify({ error: 'Maximum 500 updates per batch' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    if (!env.DB) {
      return new Response(
        JSON.stringify({ error: 'Database not configured' }),
        {
          status: 503,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const startTime = Date.now();
    const results: any[] = [];

    // Process updates in chunks
    const chunkSize = 50;
    for (let i = 0; i < body.updates.length; i += chunkSize) {
      const chunk = body.updates.slice(i, i + chunkSize);

      // Check which records exist first (batch query)
      const recordIds = chunk.map((u: any) => u.recordId);
      const placeholders = recordIds.map(() => '?').join(',');
      const existingRecords = await env.DB.prepare(
        `SELECT record_id FROM training_records WHERE record_id IN (${placeholders})`
      ).bind(...recordIds).all();

      const existingIds = new Set((existingRecords.results || []).map((r: any) => r.record_id));

      // Update existing records
      for (const update of chunk) {
        const index = body.updates.indexOf(update);

        if (!existingIds.has(update.recordId)) {
          results.push({
            index,
            recordId: update.recordId,
            success: false,
            error: 'Record not found',
          });
          continue;
        }

        try {
          const updates: string[] = ['outcome_data = ?', 'outcome_timestamp = ?'];
          const bindings: any[] = [
            JSON.stringify(update.outcome),
            update.outcome.timestamp || Date.now(),
          ];

          if (update.outcome.success !== undefined) {
            updates.push('success = ?');
            bindings.push(update.outcome.success ? 1 : 0);
          }

          if (update.outcome.qualityScore !== undefined) {
            updates.push('quality_score = ?');
            bindings.push(update.outcome.qualityScore);
          }

          if (update.qualityLabel) {
            updates.push('quality_label = ?');
            bindings.push(update.qualityLabel);
          }

          if (update.reflectionNotes) {
            updates.push('reflection_notes = ?');
            bindings.push(update.reflectionNotes);
          }

          bindings.push(update.recordId);

          await env.DB.prepare(`
            UPDATE training_records
            SET ${updates.join(', ')}
            WHERE record_id = ?
          `).bind(...bindings).run();

          results.push({
            index,
            recordId: update.recordId,
            success: true,
          });
        } catch (error) {
          results.push({
            index,
            recordId: update.recordId,
            success: false,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }
    }

    return new Response(
      JSON.stringify({
        results,
        stats: {
          totalUpdates: body.updates.length,
          successful: results.filter((r: any) => r.success).length,
          failed: results.filter((r: any) => !r.success).length,
          processingTimeMs: Date.now() - startTime,
        },
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('[Training Batch Update] Error:', error);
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
 * POST /api/training/batch/query
 *
 * Execute multiple queries in parallel.
 *
 * Body:
 * {
 *   "queries": [
 *     { "studentId": "student_1", "limit": 100, "decisionType": "problem_solving" },
 *     { "studentId": "student_2", "limit": 50, "includeOutcomes": true }
 *   ]
 * }
 */
export async function handleBatchQuery(
  request: Request,
  env: Env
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

    if (body.queries.length > 100) {
      return new Response(
        JSON.stringify({ error: 'Maximum 100 queries per batch' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const startTime = Date.now();

    // Execute queries in parallel
    const queryResults = await Promise.allSettled(
      body.queries.map((query: QueryRecordsOperation, index: number) =>
        executeQuery(env, query, index)
      )
    );

    const results = queryResults.map((result, index) => {
      if (result.status === 'fulfilled') {
        return { index, ...result.value, success: true };
      } else {
        return {
          index,
          success: false,
          error: result.reason?.message || 'Query failed',
        };
      }
    });

    return new Response(
      JSON.stringify({
        results,
        stats: {
          totalQueries: body.queries.length,
          successful: results.filter((r: any) => r.success).length,
          failed: results.filter((r: any) => !r.success).length,
          totalRecords: results.reduce((sum: number, r: any) => sum + (r.count || 0), 0),
          processingTimeMs: Date.now() - startTime,
        },
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('[Training Batch Query] Error:', error);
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
 * Execute a single query
 */
async function executeQuery(
  env: Env,
  query: QueryRecordsOperation,
  index: number
): Promise<any> {
  const records = await queryRecords(env, query);

  return {
    index,
    query,
    records,
    count: records.length,
  };
}

/**
 * POST /api/training/batch/feedback
 *
 * Batch add human feedback to multiple records.
 *
 * Body:
 * {
 *   "feedback": [
 *     { "recordId": "rec_1", "feedback": { "qualityLabel": "excellent", "rating": 5 } },
 *     { "recordId": "rec_2", "feedback": { "helpful": true, "notes": "..." } }
 *   ]
 * }
 */
export async function handleBatchFeedback(
  request: Request,
  env: Env
): Promise<Response> {
  try {
    const body = await request.json();

    if (!Array.isArray(body.feedback)) {
      return new Response(
        JSON.stringify({ error: 'feedback must be an array' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    if (body.feedback.length > 500) {
      return new Response(
        JSON.stringify({ error: 'Maximum 500 feedback items per batch' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    if (!env.DB) {
      return new Response(
        JSON.stringify({ error: 'Database not configured' }),
        {
          status: 503,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const startTime = Date.now();
    const results: any[] = [];

    for (const feedbackOp of body.feedback) {
      const index = body.feedback.indexOf(feedbackOp);

      try {
        if (!feedbackOp.recordId || !feedbackOp.feedback) {
          throw new Error('recordId and feedback are required');
        }

        const updates: string[] = [];
        const bindings: any[] = [];

        if (feedbackOp.feedback.qualityLabel) {
          updates.push('quality_label = ?');
          bindings.push(feedbackOp.feedback.qualityLabel);
        }
        if (feedbackOp.feedback.rating !== undefined) {
          updates.push('human_rating = ?');
          bindings.push(feedbackOp.feedback.rating);
        }
        if (feedbackOp.feedback.notes !== undefined) {
          updates.push('feedback_notes = ?');
          bindings.push(feedbackOp.feedback.notes);
        }
        if (feedbackOp.feedback.helpful !== undefined) {
          updates.push('feedback_helpful = ?');
          bindings.push(feedbackOp.feedback.helpful ? 1 : 0);
        }

        if (updates.length > 0) {
          bindings.push(feedbackOp.recordId);
          await env.DB.prepare(`
            UPDATE training_records
            SET ${updates.join(', ')}
            WHERE record_id = ?
          `).bind(...bindings).run();

          results.push({
            index,
            recordId: feedbackOp.recordId,
            success: true,
          });
        } else {
          results.push({
            index,
            recordId: feedbackOp.recordId,
            success: false,
            error: 'No feedback fields to update',
          });
        }
      } catch (error) {
        results.push({
          index,
          recordId: feedbackOp.recordId,
          success: false,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    return new Response(
      JSON.stringify({
        results,
        stats: {
          totalFeedback: body.feedback.length,
          successful: results.filter((r: any) => r.success).length,
          failed: results.filter((r: any) => !r.success).length,
          processingTimeMs: Date.now() - startTime,
        },
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('[Training Batch Feedback] Error:', error);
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
 * POST /api/training/batch/quality
 *
 * Batch quality analysis for multiple students.
 *
 * Body:
 * {
 *   "analyses": [
 *     { "studentId": "student_1" },
 *     { "studentId": "student_2", "startDate": "2024-01-01" }
 *   ]
 * }
 */
export async function handleBatchQualityAnalysis(
  request: Request,
  env: Env
): Promise<Response> {
  try {
    const body = await request.json();

    if (!Array.isArray(body.analyses)) {
      return new Response(
        JSON.stringify({ error: 'analyses must be an array' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    if (body.analyses.length > 50) {
      return new Response(
        JSON.stringify({ error: 'Maximum 50 analyses per batch' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    if (!env.DB) {
      return new Response(
        JSON.stringify({ error: 'Database not configured' }),
        {
          status: 503,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const startTime = Date.now();

    // Execute analyses in parallel
    const analysisResults = await Promise.allSettled(
      body.analyses.map((analysis: QualityAnalysisOperation, index: number) =>
        executeQualityAnalysis(env, analysis, index)
      )
    );

    const results = analysisResults.map((result, index) => {
      if (result.status === 'fulfilled') {
        return { index, ...result.value, success: true };
      } else {
        return {
          index,
          success: false,
          error: result.reason?.message || 'Analysis failed',
        };
      }
    });

    return new Response(
      JSON.stringify({
        results,
        stats: {
          totalAnalyses: body.analyses.length,
          successful: results.filter((r: any) => r.success).length,
          failed: results.filter((r: any) => !r.success).length,
          processingTimeMs: Date.now() - startTime,
        },
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('[Training Batch Quality] Error:', error);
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
 * Execute quality analysis for a single student
 */
async function executeQualityAnalysis(
  env: Env,
  analysis: QualityAnalysisOperation,
  index: number
): Promise<any> {
  if (!analysis.studentId) {
    throw new Error('studentId is required');
  }

  const conditions = ['student_id = ?', 'outcome_data IS NOT NULL'];
  const bindings: any[] = [analysis.studentId];

  if (analysis.startDate) {
    conditions.push('timestamp >= ?');
    bindings.push(new Date(analysis.startDate).getTime());
  }

  if (analysis.endDate) {
    conditions.push('timestamp <= ?');
    bindings.push(new Date(analysis.endDate).getTime());
  }

  if (analysis.decisionTypes && analysis.decisionTypes.length > 0) {
    conditions.push(`decision_type IN (${analysis.decisionTypes.map(() => '?').join(', ')})`);
    bindings.push(...analysis.decisionTypes);
  }

  const result = await env.DB!.prepare(`
    SELECT * FROM training_records
    WHERE ${conditions.join(' AND ')}
    ORDER BY timestamp DESC
  `).bind(...bindings).all();

  const records = result.results || [];

  // Analyze quality
  const qualityDistribution: Record<string, number> = {};
  const byModule: Record<string, number> = {};
  const byDecisionType: Record<string, number> = {};
  const bySource: Record<string, number> = {};

  let totalQualityScore = 0;
  let outlierCount = 0;

  for (const record of records) {
    const quality = record.quality_label || 'unknown';
    qualityDistribution[quality] = (qualityDistribution[quality] || 0) + 1;

    byModule[record.module] = (byModule[record.module] || 0) + 1;
    byDecisionType[record.decision_type] = (byDecisionType[record.decision_type] || 0) + 1;
    bySource[record.decision_source] = (bySource[record.decision_source] || 0) + 1;

    if (record.quality_score !== null) {
      totalQualityScore += record.quality_score;

      const decision = JSON.parse(record.decision_data);
      if (record.quality_score < 0.3 && decision.confidence > 0.8) {
        outlierCount++;
      }
    }
  }

  const avgQuality = records.length > 0 ? totalQualityScore / records.length : 0;

  // Generate recommendations
  const recommendations: string[] = [];
  if (records.length < 100) {
    recommendations.push('Collect more training data (aim for at least 100 records per module)');
  }
  if (avgQuality < 0.6) {
    recommendations.push('Overall quality is below target. Focus on reducing hints and improving accuracy.');
  }
  if (outlierCount > records.length * 0.1) {
    recommendations.push('High number of outliers detected. Review high-confidence, low-quality decisions.');
  }
  if (Object.keys(byModule).length < 3) {
    recommendations.push('Limited module coverage. Collect data across more learning modules.');
  }

  return {
    index,
    studentId: analysis.studentId,
    totalRecords: records.length,
    qualityScore: parseFloat(avgQuality.toFixed(3)),
    qualityDistribution,
    outlierCount,
    coverageAnalysis: {
      byModule,
      byDecisionType,
      bySource,
    },
    recommendations,
  };
}

/**
 * GET /api/training/batch/metrics
 *
 * Get batch processing metrics for monitoring.
 */
export async function handleBatchMetrics(
  request: Request,
  env: Env
): Promise<Response> {
  return new Response(
    JSON.stringify({
      metrics: {
        totalBatchesProcessed: 0,
        totalOperationsProcessed: 0,
        avgBatchSize: 0,
        avgProcessingTimeMs: 0,
        currentConfig: TRAINING_BATCH_CONFIG,
      },
    }),
    {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    }
  );
}
