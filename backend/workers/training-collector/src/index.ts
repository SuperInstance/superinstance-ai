import { SecurityUtils } from '@superinstance/security';

/**
 * Training Collector Worker
 *
 * Cloudflare Worker that wraps the @studylog/training-collector package
 * for RL data pipeline integration. Collects learning events, tracks outcomes,
 * and exports training data for AI model fine-tuning.
 *
 * Deploy to: wrangler publish
 *
 * Endpoints:
 * - POST /api/training/record - Record decision/outcome pair
 * - POST /api/training/batch - Batch record
 * - GET /api/training/export - Export dataset
 * - GET /api/training/quality/:studentId - Quality analysis
 * - POST /api/training/feedback - Add human feedback
 * - GET /api/training/stats - Collection statistics
 * - POST /api/training/clear - Clear collected data
 *
 * Batch Endpoints:
 * - POST /api/training/batch/export - Batch export multiple datasets
 * - POST /api/training/batch/update - Batch update outcomes
 * - POST /api/training/batch/query - Batch query records
 * - POST /api/training/batch/feedback - Batch add feedback
 * - POST /api/training/batch/quality - Batch quality analysis
 */

import { Router } from 'itty-router';
import SecurityUtils from '@superinstance/security';

// Initialize security configuration
SecurityUtils.initialize(process.env);
import {
  handleBatchExport,
  handleBatchUpdateOutcomes,
  handleBatchQuery,
  handleBatchFeedback,
  handleBatchQualityAnalysis,
  handleBatchMetrics,
} from './batch-routes';

// ============================================================================
// Validation Utilities
// ============================================================================

import {
  validateRequest,
  validateStudentId,
  validateUuid,
  sanitizeString,
  validationErrorResponse,
  sanitizeErrorResponse,
  VALIDATION_CORS_HEADERS,
  MAX_REQUEST_SIZE,
  MAX_STRING_LENGTH,
} from '../../../shared/src/validator';

// ============================================================================
// Environment Types
// ============================================================================

export interface Env {
  // D1 Database for training metadata
  DB?: D1Database;

  // R2 for large dataset storage
  R2?: R2Bucket;

  // KV for caching
  CACHE?: KVNamespace;

  // API Keys for external services
  ANTHROPIC_API_KEY?: string;
  OPENAI_API_KEY?: string;
}

// ============================================================================
// Types (re-exported from training-collector)
// ============================================================================

export type {
  LearningContext,
  LearningDecision,
  LearningOutcome,
  LearningRecord,
  SessionInfo,
  StudentDataSettings,
  QualityLabel,
  CollectionStatistics,
  LearningDecisionType,
  DecisionSource,
  LearningModule,
  LearningPhase,
  ExportFormat,
  Reward,
  Penalty,
} from '@studylog/training-collector';

export {
  DecisionSource,
  LearningDecisionType,
  LearningModule,
  LearningPhase,
  QualityLabel,
  ExportFormat,
} from '@studylog/training-collector';

// ============================================================================
// Request/Response Types
// ============================================================================

interface RecordRequest {
  studentId: string;
  sessionId?: string;
  context: LearningContext;
  decision: LearningDecision;
  trainingEligible?: boolean;
}

interface RecordResponse {
  recordId: string;
  success: boolean;
  timestamp: number;
}

interface BatchRecordRequest {
  records: Array<{
    studentId: string;
    sessionId?: string;
    context: LearningContext;
    decision: LearningDecision;
    trainingEligible?: boolean;
  }>;
}

interface BatchRecordResponse {
  recordIds: string[];
  success: boolean;
  count: number;
}

interface UpdateOutcomeRequest {
  recordId: string;
  outcome: LearningOutcome;
}

interface UpdateOutcomeResponse {
  success: boolean;
  recordId: string;
}

interface ExportRequest {
  studentId: string;
  format: ExportFormat;
  minConfidence?: number;
  minQuality?: QualityLabel;
  includeTeachingMoments?: boolean;
  anonymize?: boolean;
}

interface ExportResponse {
  format: ExportFormat;
  recordsExported: number;
  url?: string;
  data?: string;
}

interface QualityAnalysisRequest {
  studentId: string;
  startDate?: string;
  endDate?: string;
  decisionTypes?: LearningDecisionType[];
}

interface QualityAnalysisResponse {
  studentId: string;
  totalRecords: number;
  qualityScore: number;
  qualityDistribution: Record<string, number>;
  outlierCount: number;
  coverageAnalysis: {
    byModule: Record<string, number>;
    byDecisionType: Record<string, number>;
    bySource: Record<string, number>;
  };
  recommendations: string[];
}

interface FeedbackRequest {
  recordId: string;
  feedback: {
    qualityLabel?: QualityLabel;
    rating?: number;
    notes?: string;
    helpful?: boolean;
  };
}

interface FeedbackResponse {
  success: boolean;
  recordId: string;
}

interface StatsResponse {
  totalRecords: number;
  bySource: Record<string, number>;
  byType: Record<string, number>;
  byModule: Record<string, number>;
  successes: number;
  failures: number;
  pendingOutcomes: number;
  successRate: number;
  byQuality: Record<string, number>;
  trainingEligible: number;
  averageConfidence: number;
  averageQuality: number;
}

// ============================================================================
// Router Setup
// ============================================================================

const router = Router();

// ============================================================================
// Health Check
// ============================================================================

router.get('/', () => {
  return new Response(JSON.stringify({
    service: 'training-collector',
    version: '1.0.0',
    status: 'healthy',
    endpoints: {
      record: 'POST /api/training/record',
      batch: 'POST /api/training/batch',
      export: 'GET /api/training/export',
      quality: 'GET /api/training/quality/:studentId',
      feedback: 'POST /api/training/feedback',
      stats: 'GET /api/training/stats',
      clear: 'POST /api/training/clear',
    },
  }), {
    headers: { 'Content-Type': 'application/json' },
  });
});

// ============================================================================
// Data Collection Routes
// ============================================================================

/**
 * POST /api/training/record
 *
 * Record a single learning decision with context.
 * Returns the recordId for later outcome association.
 */
router.post('/api/training/record', async (request: Request, env: Env) => {
  // Validate request size and body
  const validation = await validateRequest(request, {
    maxSize: MAX_REQUEST_SIZE.DEFAULT,
    schema: {
      studentId: { type: 'string', required: true },
      sessionId: { type: 'string', required: false },
      context: { type: 'object', required: true },
      decision: { type: 'object', required: true },
      trainingEligible: { type: 'boolean', required: false },
    },
    sanitize: false, // Don't sanitize as this contains complex nested objects
  });

  if (!validation.valid) {
    return validationErrorResponse(validation.errors!, 400, VALIDATION_CORS_HEADERS);
  }

  const body = validation.data as RecordRequest;

  // Validate student ID
  if (!validateStudentId(body.studentId)) {
    return validationErrorResponse(['Invalid studentId format'], 400, VALIDATION_CORS_HEADERS);
  }

  try {
    // Generate record ID
    const recordId = `rec_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;

    // Store in D1
    if (env.DB) {
      await env.DB.prepare(`
        INSERT INTO training_records (
          record_id, student_id, session_id, timestamp,
          learning_context, decision_data,
          decision_type, decision_source, module,
          training_eligible
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
        recordId,
        body.studentId,
        body.sessionId || null,
        Date.now(),
        JSON.stringify(body.context),
        JSON.stringify(body.decision),
        body.decision.decisionType,
        body.decision.source,
        body.context.learningState.module,
        body.trainingEligible !== false ? 1 : 0
      ).run();
    }

    const response: RecordResponse = {
      recordId,
      success: true,
      timestamp: Date.now(),
    };

    return new Response(JSON.stringify(response), {
      headers: { ...VALIDATION_CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error recording decision:', error);
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

/**
 * POST /api/training/batch
 *
 * Record multiple learning decisions in a single request.
 * More efficient for bulk data collection.
 */
router.post('/api/training/batch', async (request: Request, env: Env) => {
  // Validate request size - batch can be larger
  const validation = await validateRequest(request, {
    maxSize: MAX_REQUEST_SIZE.BATCH,
    schema: {
      records: { type: 'array', required: true },
    },
    sanitize: false,
  });

  if (!validation.valid) {
    return validationErrorResponse(validation.errors!, 400, VALIDATION_CORS_HEADERS);
  }

  const body = validation.data as BatchRecordRequest;

  if (!body.records || !Array.isArray(body.records)) {
    return validationErrorResponse(['Missing or invalid records array'], 400, VALIDATION_CORS_HEADERS);
  }

  if (body.records.length > 100) {
    return validationErrorResponse(['Cannot batch more than 100 records at once'], 400, VALIDATION_CORS_HEADERS);
  }

  try {
    const recordIds: string[] = [];

    // Batch insert into D1
    if (env.DB) {
      const stmt = env.DB.prepare(`
        INSERT INTO training_records (
          record_id, student_id, session_id, timestamp,
          learning_context, decision_data,
          decision_type, decision_source, module,
          training_eligible
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      for (const record of body.records) {
        // Validate each record's studentId
        if (!validateStudentId(record.studentId)) {
          return validationErrorResponse([`Invalid studentId format in record`], 400, VALIDATION_CORS_HEADERS);
        }

        const recordId = `rec_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
        recordIds.push(recordId);

        await stmt.bind(
          recordId,
          record.studentId,
          record.sessionId || null,
          Date.now(),
          JSON.stringify(record.context),
          JSON.stringify(record.decision),
          record.decision.decisionType,
          record.decision.source,
          record.context.learningState.module,
          record.trainingEligible !== false ? 1 : 0
        ).run();
      }
    } else {
      // Fallback: just generate IDs without storage
      for (const _ of body.records) {
        const recordId = `rec_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
        recordIds.push(recordId);
      }
    }

    const response: BatchRecordResponse = {
      recordIds,
      success: true,
      count: recordIds.length,
    };

    return new Response(JSON.stringify(response), {
      headers: { ...VALIDATION_CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error batch recording:', error);
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

/**
 * GET /api/training/export
 *
 * Export training data in various formats (JSON, JSONL, CSV, Parquet).
 * Supports filtering by quality, confidence, and anonymization.
 */
router.get('/api/training/export', async (request: Request, env: Env, ctx: ExecutionContext) => {
  try {
    const url = new URL(request.url);
    const params = new URLSearchParams(url.search);

    const studentId = params.get('studentId');
    const format = (params.get('format') || 'json') as ExportFormat;
    const minConfidence = params.get('minConfidence')
      ? parseFloat(params.get('minConfidence')!)
      : undefined;
    const minQuality = params.get('minQuality') as QualityLabel | undefined;
    const includeTeachingMoments = params.get('includeTeachingMoments') !== 'false';
    const anonymize = params.get('anonymize') === 'true';

    if (!studentId) {
      return new Response(JSON.stringify({
        error: 'Missing required parameter: studentId',
      }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Query records from D1
    let records: any[] = [];
    if (env.DB) {
      const conditions = ['student_id = ?', 'outcome_data IS NOT NULL'];
      const bindings: any[] = [studentId];

      if (minConfidence !== undefined) {
        conditions.push('decision_confidence >= ?');
        bindings.push(minConfidence);
      }

      if (minQuality) {
        const qualityOrder = ['excellent', 'good', 'acceptable', 'needs_improvement'];
        const minIndex = qualityOrder.indexOf(minQuality);
        if (minIndex >= 0) {
          conditions.push(`quality_label IN (${qualityOrder.slice(0, minIndex + 1).map(() => '?').join(', ')})`);
          bindings.push(...qualityOrder.slice(0, minIndex + 1));
        }
      }

      if (!includeTeachingMoments) {
        conditions.push("quality_label != 'teaching_moment'");
      }

      const result = await env.DB.prepare(`
        SELECT * FROM training_records
        WHERE ${conditions.join(' AND ')}
        ORDER BY timestamp DESC
        LIMIT 10000
      `).bind(...bindings).all();

      records = result.results || [];
    }

    // Format output based on requested format
    let data: string;
    let contentType: string;
    let filename: string;

    switch (format) {
      case ExportFormat.JSON:
        data = JSON.stringify({
          exportTimestamp: new Date().toISOString(),
          studentId: anonymize ? '***anonymous***' : studentId,
          totalRecords: records.length,
          records,
        }, null, 2);
        contentType = 'application/json';
        filename = `training_export_${studentId}_${Date.now()}.json`;
        break;

      case ExportFormat.JSONL:
        data = records.map(r => JSON.stringify(r)).join('\n');
        contentType = 'application/jsonl';
        filename = `training_export_${studentId}_${Date.now()}.jsonl`;
        break;

      case ExportFormat.CSV:
        const headers = ['recordId', 'timestamp', 'studentId', 'module', 'decisionType', 'decisionSource', 'action', 'confidence', 'success', 'qualityScore'];
        const rows = records.map(r => [
          r.record_id,
          new Date(r.timestamp).toISOString(),
          anonymize ? '***anonymous***' : r.student_id,
          r.module,
          r.decision_type,
          r.decision_source,
          `"${(JSON.parse(r.decision_data).action || '').replace(/"/g, '""')}"`,
          JSON.parse(r.decision_data).confidence || 0,
          r.success || false,
          r.quality_score || 0,
        ].join(','));
        data = [headers.join(','), ...rows].join('\n');
        contentType = 'text/csv';
        filename = `training_export_${studentId}_${Date.now()}.csv`;
        break;

      case ExportFormat.QLORA:
        const qloraRecords = records.map(r => {
          const decision = JSON.parse(r.decision_data);
          const context = JSON.parse(r.learning_context);
          const outcome = JSON.parse(r.outcome_data);

          return {
            instruction: getInstructionForDecisionType(r.decision_type),
            input: buildQLoRAInput(context, decision),
            output: buildQLoRAOutput(decision, outcome),
            metadata: {
              recordId: anonymize ? `***${r.record_id.slice(-8)}` : r.record_id,
              studentId: anonymize ? '***anonymous***' : r.student_id,
              decisionType: r.decision_type,
              module: r.module,
              qualityLabel: r.quality_label,
            },
          };
        });
        data = qloraRecords.map(r => JSON.stringify(r)).join('\n');
        contentType = 'application/jsonl';
        filename = `training_qlora_${studentId}_${Date.now()}.jsonl`;
        break;

      case ExportFormat.PARQUET:
        // Parquet export requires additional libraries
        // Fall back to JSONL with note
        data = JSON.stringify({
          note: 'Parquet export requires additional processing. JSONL format provided.',
          records: records.map(r => JSON.stringify(r)),
        }, null, 2);
        contentType = 'application/json';
        filename = `training_export_${studentId}_${Date.now()}.json`;
        break;

      default:
        return new Response(JSON.stringify({
          error: `Unsupported format: ${format}`,
        }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        });
    }

    // Optionally store to R2 for large exports
    if (env.R2 && data.length > 10 * 1024 * 1024) { // 10MB threshold
      const key = `exports/${filename}`;
      await env.R2.put(key, data, {
        httpMetadata: {
          contentType,
        },
      });

      const response: ExportResponse = {
        format,
        recordsExported: records.length,
        url: `${filename}`,
      };

      return new Response(JSON.stringify(response), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Return data directly for smaller exports
    return new Response(data, {
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    console.error('Error exporting data:', error);
    return new Response(JSON.stringify({
      error: 'Failed to export data',
      details: error instanceof Error ? error.message : String(error),
    }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
});

/**
 * GET /api/training/quality/:studentId
 *
 * Analyze data quality for a student's training data.
 * Includes outlier detection, coverage analysis, and recommendations.
 */
router.get('/api/training/quality/:studentId', async (request: Request, env: Env) => {
  try {
    const url = new URL(request.url);
    const studentId = url.pathname.split('/').pop();

    if (!studentId) {
      return new Response(JSON.stringify({
        error: 'Missing studentId',
      }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Query records
    let records: any[] = [];
    if (env.DB) {
      const result = await env.DB.prepare(`
        SELECT * FROM training_records
        WHERE student_id = ?
        AND outcome_data IS NOT NULL
        ORDER BY timestamp DESC
      `).bind(studentId).all();

      records = result.results || [];
    }

    // Analyze quality
    const qualityDistribution: Record<string, number> = {};
    const byModule: Record<string, number> = {};
    const byDecisionType: Record<string, number> = {};
    const bySource: Record<string, number> = {};

    let totalQualityScore = 0;
    let outlierCount = 0;

    for (const record of records) {
      // Quality distribution
      const quality = record.quality_label || 'unknown';
      qualityDistribution[quality] = (qualityDistribution[quality] || 0) + 1;

      // Coverage analysis
      byModule[record.module] = (byModule[record.module] || 0) + 1;
      byDecisionType[record.decision_type] = (byDecisionType[record.decision_type] || 0) + 1;
      bySource[record.decision_source] = (bySource[record.decision_source] || 0) + 1;

      // Quality score
      if (record.quality_score !== null) {
        totalQualityScore += record.quality_score;

        // Outlier detection (very low quality with high confidence)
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

    const response: QualityAnalysisResponse = {
      studentId,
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

    return new Response(JSON.stringify(response), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error analyzing quality:', error);
    return new Response(JSON.stringify({
      error: 'Failed to analyze quality',
      details: error instanceof Error ? error.message : String(error),
    }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
});

/**
 * POST /api/training/feedback
 *
 * Add human feedback to a training record.
 * Used for reinforcement learning from human feedback (RLHF).
 */
router.post('/api/training/feedback', async (request: Request, env: Env) => {
  // Validate request size and body
  const validation = await validateRequest(request, {
    maxSize: MAX_REQUEST_SIZE.DEFAULT,
    schema: {
      recordId: { type: 'string', required: true },
      feedback: { type: 'object', required: true },
    },
    sanitize: true,
  });

  if (!validation.valid) {
    return validationErrorResponse(validation.errors!, 400, VALIDATION_CORS_HEADERS);
  }

  const body = validation.data as FeedbackRequest;

  // Validate record ID
  if (!validateUuid(body.recordId)) {
    return validationErrorResponse(['Invalid recordId format'], 400, VALIDATION_CORS_HEADERS);
  }

  try {
    // Update record with feedback
    if (env.DB) {
      const updates: string[] = [];
      const bindings: any[] = [];

      if (body.feedback.qualityLabel) {
        updates.push('quality_label = ?');
        bindings.push(body.feedback.qualityLabel);
      }
      if (body.feedback.rating !== undefined) {
        updates.push('human_rating = ?');
        bindings.push(body.feedback.rating);
      }
      if (body.feedback.notes !== undefined) {
        updates.push('feedback_notes = ?');
        bindings.push(body.feedback.notes);
      }
      if (body.feedback.helpful !== undefined) {
        updates.push('feedback_helpful = ?');
        bindings.push(body.feedback.helpful ? 1 : 0);
      }

      if (updates.length > 0) {
        bindings.push(body.recordId);
        await env.DB.prepare(`
          UPDATE training_records
          SET ${updates.join(', ')}
          WHERE record_id = ?
        `).bind(...bindings).run();
      }
    }

    const response: FeedbackResponse = {
      success: true,
      recordId: body.recordId,
    };

    return new Response(JSON.stringify(response), {
      headers: { ...VALIDATION_CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error adding feedback:', error);
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

/**
 * GET /api/training/stats
 *
 * Get collection statistics across all students or filtered by student.
 */
router.get('/api/training/stats', async (request: Request, env: Env) => {
  try {
    const url = new URL(request.url);
    const params = new URLSearchParams(url.search);
    const studentId = params.get('studentId');

    if (!env.DB) {
      return new Response(JSON.stringify({
        error: 'Database not configured',
      }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Build query conditions
    const conditions: string[] = [];
    const bindings: any[] = [];

    if (studentId) {
      conditions.push('student_id = ?');
      bindings.push(studentId);
    }

    const whereClause = conditions.length > 0
      ? `WHERE ${conditions.join(' AND ')}`
      : '';

    // Total records
    const totalResult = await env.DB.prepare(`
      SELECT COUNT(*) as count FROM training_records
      ${whereClause}
    `).bind(...bindings).first();

    const totalRecords = totalResult?.count as number || 0;

    // By source
    const bySourceResult = await env.DB.prepare(`
      SELECT decision_source, COUNT(*) as count
      FROM training_records
      ${whereClause}
      GROUP BY decision_source
    `).bind(...bindings).all();

    const bySource: Record<string, number> = {};
    for (const row of bySourceResult.results || []) {
      bySource[row.decision_source] = row.count;
    }

    // By type
    const byTypeResult = await env.DB.prepare(`
      SELECT decision_type, COUNT(*) as count
      FROM training_records
      ${whereClause}
      GROUP BY decision_type
    `).bind(...bindings).all();

    const byType: Record<string, number> = {};
    for (const row of byTypeResult.results || []) {
      byType[row.decision_type] = row.count;
    }

    // By module
    const byModuleResult = await env.DB.prepare(`
      SELECT module, COUNT(*) as count
      FROM training_records
      ${whereClause}
      GROUP BY module
    `).bind(...bindings).all();

    const byModule: Record<string, number> = {};
    for (const row of byModuleResult.results || []) {
      byModule[row.module] = row.count;
    }

    // Success/failure counts
    const outcomeResult = await env.DB.prepare(`
      SELECT
        COUNT(CASE WHEN success = 1 THEN 1 END) as successes,
        COUNT(CASE WHEN success = 0 THEN 1 END) as failures,
        COUNT(CASE WHEN outcome_data IS NULL THEN 1 END) as pending
      FROM training_records
      ${whereClause}
    `).bind(...bindings).first();

    const successes = outcomeResult?.successes as number || 0;
    const failures = outcomeResult?.failures as number || 0;
    const pendingOutcomes = outcomeResult?.pending as number || 0;

    // By quality
    const byQualityResult = await env.DB.prepare(`
      SELECT quality_label, COUNT(*) as count
      FROM training_records
      ${whereClause}
      AND quality_label IS NOT NULL
      GROUP BY quality_label
    `).bind(...bindings).all();

    const byQuality: Record<string, number> = {};
    for (const row of byQualityResult.results || []) {
      byQuality[row.quality_label] = row.count;
    }

    // Training eligible
    const trainingEligibleResult = await env.DB.prepare(`
      SELECT COUNT(*) as count
      FROM training_records
      ${whereClause}
      AND training_eligible = 1
      AND outcome_data IS NOT NULL
    `).bind(...bindings).first();

    const trainingEligible = trainingEligibleResult?.count as number || 0;

    // Average confidence and quality
    const avgResult = await env.DB.prepare(`
      SELECT
        AVG(decision_confidence) as avg_confidence,
        AVG(quality_score) as avg_quality
      FROM training_records
      ${whereClause}
      AND decision_confidence IS NOT NULL
    `).bind(...bindings).first();

    const averageConfidence = avgResult?.avg_confidence || 0;
    const averageQuality = avgResult?.avg_quality || 0;

    const response: StatsResponse = {
      totalRecords,
      bySource,
      byType,
      byModule,
      successes,
      failures,
      pendingOutcomes,
      successRate: successes + failures > 0 ? successes / (successes + failures) : 0,
      byQuality,
      trainingEligible,
      averageConfidence: parseFloat(averageConfidence.toFixed(3)),
      averageQuality: parseFloat(averageQuality.toFixed(3)),
    };

    return new Response(JSON.stringify(response), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error getting stats:', error);
    return new Response(JSON.stringify({
      error: 'Failed to get stats',
      details: error instanceof Error ? error.message : String(error),
    }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
});

/**
 * POST /api/training/clear
 *
 * Clear collected data for a student (with confirmation).
 * Used for data privacy and testing.
 */
router.post('/api/training/clear', async (request: Request, env: Env) => {
  // Validate request size and body
  const validation = await validateRequest(request, {
    maxSize: MAX_REQUEST_SIZE.DEFAULT,
    schema: {
      studentId: { type: 'string', required: true },
      confirmed: { type: 'boolean', required: true },
    },
    sanitize: true,
  });

  if (!validation.valid) {
    return validationErrorResponse(validation.errors!, 400, VALIDATION_CORS_HEADERS);
  }

  const body = validation.data as { studentId: string; confirmed: boolean };

  if (!body.studentId) {
    return validationErrorResponse(['Missing required field: studentId'], 400, VALIDATION_CORS_HEADERS);
  }

  if (!validateStudentId(body.studentId)) {
    return validationErrorResponse(['Invalid studentId format'], 400, VALIDATION_CORS_HEADERS);
  }

  if (!body.confirmed) {
    return validationErrorResponse(['Must confirm deletion by setting confirmed: true'], 400, VALIDATION_CORS_HEADERS);
  }

  try {
    let deletedCount = 0;
    if (env.DB) {
      const result = await env.DB.prepare(`
        DELETE FROM training_records
        WHERE student_id = ?
      `).bind(body.studentId).run();

      deletedCount = result.meta.changes || 0;
    }

    return new Response(JSON.stringify({
      success: true,
      studentId: body.studentId,
      deletedCount,
    }), {
      headers: { ...VALIDATION_CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error clearing data:', error);
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

// ============================================================================
// Batch Routes
// ============================================================================

/**
 * POST /api/training/batch/export
 * Batch export multiple datasets
 */
router.post('/api/training/batch/export', handleBatchExport);

/**
 * POST /api/training/batch/update
 * Batch update outcomes
 */
router.post('/api/training/batch/update', handleBatchUpdateOutcomes);

/**
 * POST /api/training/batch/query
 * Batch query records
 */
router.post('/api/training/batch/query', handleBatchQuery);

/**
 * POST /api/training/batch/feedback
 * Batch add feedback
 */
router.post('/api/training/batch/feedback', handleBatchFeedback);

/**
 * POST /api/training/batch/quality
 * Batch quality analysis
 */
router.post('/api/training/batch/quality', handleBatchQualityAnalysis);

/**
 * GET /api/training/batch/metrics
 * Batch processing metrics
 */
router.get('/api/training/batch/metrics', handleBatchMetrics);

// ============================================================================
// Helper Functions
// ============================================================================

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

// ============================================================================
// Cloudflare Workers Fetch Handler
// ============================================================================

export default {
  fetch: (request: Request, env: Env, ctx: ExecutionContext) =>
    router.handle(request, env, ctx),
};
