/**
 * Export Module
 *
 * Handles data export in multiple formats for ML training.
 * Supports JSON, JSONL, CSV, and Parquet formats.
 *
 * Features:
 * - Format conversion (JSON/JSONL/CSV/Parquet)
 * - Data filtering and quality control
 * - Anonymization support
 * - R2 storage for large exports
 */

import type { Env } from './index.js';
import type {
  LearningRecord,
  ExportFormat,
  QualityLabel,
  LearningContext,
  LearningDecision,
  LearningOutcome,
} from '@studylog/training-collector';

// ============================================================================
// Types
// ============================================================================

interface ExportOptions {
  studentId: string;
  format: ExportFormat;
  minConfidence?: number;
  minQuality?: QualityLabel;
  includeTeachingMoments?: boolean;
  anonymize?: boolean;
  startDate?: string;
  endDate?: string;
  decisionTypes?: string[];
}

interface ExportResult {
  format: ExportFormat;
  recordsExported: number;
  recordsFiltered: number;
  data?: string;
  url?: string;
  filename: string;
  size: number;
}

interface QLoRARecord {
  instruction: string;
  input: string;
  output: string;
  metadata: Record<string, unknown>;
}

// ============================================================================
// Main Export Function
// ============================================================================

/**
 * Export training data in the specified format.
 *
 * @param env Cloudflare Worker environment
 * @param options Export options and filters
 * @returns Export result with data or URL
 */
export async function exportTrainingData(
  env: Env,
  options: ExportOptions
): Promise<ExportResult> {
  // Query records from D1
  const records = await queryRecords(env, options);

  // Filter records
  const filteredRecords = filterRecords(records, options);

  // Generate export data
  const exportData = generateExport(filteredRecords, options);

  // Determine filename
  const timestamp = Date.now();
  const extension = getFileExtension(options.format);
  const filename = `training_${options.format}_${options.studentId}_${timestamp}${extension}`;

  // Check if we should store to R2 (for large exports)
  const dataSize = new TextEncoder().encode(exportData).length;
  const useR2 = env.R2 && dataSize > 10 * 1024 * 1024; // 10MB threshold

  if (useR2) {
    // Store to R2
    await env.R2.put(`exports/${filename}`, exportData, {
      httpMetadata: {
        contentType: getContentType(options.format),
      },
    });

    return {
      format: options.format,
      recordsExported: filteredRecords.length,
      recordsFiltered: records.length - filteredRecords.length,
      url: filename,
      filename,
      size: dataSize,
    };
  }

  // Return data directly
  return {
    format: options.format,
    recordsExported: filteredRecords.length,
    recordsFiltered: records.length - filteredRecords.length,
    data: exportData,
    filename,
    size: dataSize,
  };
}

// ============================================================================
// Query Functions
// ============================================================================

async function queryRecords(env: Env, options: ExportOptions): Promise<any[]> {
  if (!env.DB) {
    return [];
  }

  const conditions: string[] = [
    'student_id = ?',
    'outcome_data IS NOT NULL',
  ];
  const bindings: any[] = [options.studentId];

  if (options.minConfidence !== undefined) {
    conditions.push('decision_confidence >= ?');
    bindings.push(options.minConfidence);
  }

  if (options.minQuality) {
    const qualityOrder = ['excellent', 'good', 'acceptable', 'needs_improvement'];
    const minIndex = qualityOrder.indexOf(options.minQuality);
    if (minIndex >= 0) {
      conditions.push(`quality_label IN (${qualityOrder.slice(0, minIndex + 1).map(() => '?').join(', ')})`);
      bindings.push(...qualityOrder.slice(0, minIndex + 1));
    }
  }

  if (!options.includeTeachingMoments) {
    conditions.push("quality_label != 'teaching_moment'");
  }

  if (options.startDate) {
    conditions.push('timestamp >= ?');
    bindings.push(new Date(options.startDate).getTime());
  }

  if (options.endDate) {
    conditions.push('timestamp <= ?');
    bindings.push(new Date(options.endDate).getTime());
  }

  if (options.decisionTypes && options.decisionTypes.length > 0) {
    conditions.push(`decision_type IN (${options.decisionTypes.map(() => '?').join(', ')})`);
    bindings.push(...options.decisionTypes);
  }

  const result = await env.DB.prepare(`
    SELECT * FROM training_records
    WHERE ${conditions.join(' AND ')}
    ORDER BY timestamp DESC
    LIMIT 50000
  `).bind(...bindings).all();

  return result.results || [];
}

function filterRecords(records: any[], options: ExportOptions): any[] {
  return records.map(r => {
    if (options.anonymize) {
      return anonymizeRecord(r);
    }
    return r;
  });
}

function anonymizeRecord(record: any): any {
  // Generate consistent hash for student ID
  const studentHash = simpleHash(record.student_id);

  return {
    ...record,
    student_id: `student_${studentHash.slice(0, 8)}`,
    session_id: record.session_id ? `session_${simpleHash(record.session_id).slice(0, 8)}` : null,
    // Remove potentially identifying info from context
    learning_context: JSON.stringify({
      ...JSON.parse(record.learning_context),
      studentState: {
        ...JSON.parse(record.learning_context).studentState,
        skillLevels: {},
      },
    }),
  };
}

// ============================================================================
// Format Generators
// ============================================================================

function generateExport(records: any[], options: ExportOptions): string {
  switch (options.format) {
    case ExportFormat.JSON:
      return generateJSON(records, options);
    case ExportFormat.JSONL:
      return generateJSONL(records, options);
    case ExportFormat.CSV:
      return generateCSV(records, options);
    case ExportFormat.QLORA:
      return generateQLoRA(records, options);
    case ExportFormat.PARQUET:
      // Parquet requires additional libraries
      // Fall back to JSONL with note
      return JSON.stringify({
        note: 'Parquet export requires additional processing. Use JSONL format or process with arrow library.',
        recordCount: records.length,
        fallbackFormat: 'jsonl',
        data: records.map(r => JSON.stringify(r)),
      }, null, 2);
    default:
      throw new Error(`Unsupported export format: ${options.format}`);
  }
}

function generateJSON(records: any[], options: ExportOptions): string {
  const exportRecords = records.map(r => mapDbRowToRecord(r));

  return JSON.stringify({
    exportTimestamp: new Date().toISOString(),
    studentId: options.anonymize ? '***anonymous***' : options.studentId,
    format: 'json',
    totalRecords: exportRecords.length,
    metadata: generateMetadata(exportRecords),
    records: exportRecords,
  }, null, 2);
}

function generateJSONL(records: any[], options: ExportOptions): string {
  return records
    .map(r => JSON.stringify(mapDbRowToRecord(r)))
    .join('\n');
}

function generateCSV(records: any[], options: ExportOptions): string {
  const headers = [
    'recordId',
    'timestamp',
    'studentId',
    'sessionId',
    'module',
    'decisionType',
    'decisionSource',
    'action',
    'reasoning',
    'confidence',
    'success',
    'qualityScore',
    'qualityLabel',
    'timeTaken',
  ];

  const rows = records.map(r => {
    const decision = JSON.parse(r.decision_data);
    const outcome = r.outcome_data ? JSON.parse(r.outcome_data) : null;

    return [
      options.anonymize ? `***${r.record_id.slice(-8)}` : r.record_id,
      new Date(r.timestamp).toISOString(),
      options.anonymize ? '***anonymous***' : r.student_id,
      r.session_id || '',
      r.module,
      r.decision_type,
      r.decision_source,
      escapeCsv((decision.action || '').slice(0, 100)),
      escapeCsv((decision.reasoning || '').slice(0, 200)),
      (decision.confidence || 0).toFixed(3),
      outcome?.success ? 'true' : 'false',
      (outcome?.qualityScore || 0).toFixed(3),
      outcome?.qualityLabel || '',
      outcome?.metrics?.timeTaken || '',
    ].join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}

function generateQLoRA(records: any[], options: ExportOptions): string {
  const qloraRecords = records.map(r => {
    const decision = JSON.parse(r.decision_data);
    const context = JSON.parse(r.learning_context);
    const outcome = JSON.parse(r.outcome_data);

    return {
      instruction: getInstructionForDecisionType(r.decision_type),
      input: buildQLoRAInput(context, decision),
      output: buildQLoRAOutput(decision, outcome),
      metadata: {
        recordId: options.anonymize ? `***${r.record_id.slice(-8)}` : r.record_id,
        studentId: options.anonymize ? '***anonymous***' : r.student_id,
        decisionType: r.decision_type,
        module: r.module,
        qualityLabel: r.quality_label,
        success: r.success,
      },
    };
  });

  return qloraRecords.map(r => JSON.stringify(r)).join('\n');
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

function generateMetadata(records: LearningRecord[]): Record<string, unknown> {
  const byStudent = new Map<string, number>();
  const byType = new Map<string, number>();
  const byModule = new Map<string, number>();
  const byQuality = new Map<string, number>();
  let successCount = 0;

  for (const record of records) {
    byStudent.set(record.studentId, (byStudent.get(record.studentId) || 0) + 1);
    byType.set(record.decision.decisionType, (byType.get(record.decision.decisionType) || 0) + 1);
    byModule.set(record.context.learningState.module, (byModule.get(record.context.learningState.module) || 0) + 1);

    if (record.outcome?.qualityLabel) {
      byQuality.set(record.outcome.qualityLabel, (byQuality.get(record.outcome.qualityLabel) || 0) + 1);
    }
    if (record.outcome?.success) {
      successCount++;
    }
  }

  return {
    studentCounts: Object.fromEntries(byStudent),
    decisionTypeCounts: Object.fromEntries(byType),
    moduleCounts: Object.fromEntries(byModule),
    qualityLabelCounts: Object.fromEntries(byQuality),
    successCount,
    successRate: successCount / records.length,
    exportDate: new Date().toISOString(),
  };
}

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

function buildQLoRAInput(context: LearningContext, decision: LearningDecision): string {
  const parts: string[] = [];

  const ls = context.learningState;
  parts.push(`Module: ${formatModule(ls.module)}`);
  if (ls.lesson) parts.push(`Lesson: ${ls.lesson}`);
  if (ls.exercise) parts.push(`Exercise: ${ls.exercise}`);
  parts.push(`Progress: ${Math.round(ls.progress * 100)}%`);
  if (ls.phase) parts.push(`Phase: ${ls.phase}`);

  const ss = context.studentState;
  parts.push(`Knowledge Level: ${Math.round(ss.knowledgeLevel * 100)}%`);
  parts.push(`Engagement: ${Math.round(ss.engagement * 100)}%`);
  if (ss.consecutiveMistakes > 0) parts.push(`Recent Mistakes: ${ss.consecutiveMistakes}`);
  if (ss.streak > 0) parts.push(`Success Streak: ${ss.streak}`);

  if (decision.stakes > 0) {
    parts.push(`Importance: ${Math.round(decision.stakes * 100)}%`);
  }

  return parts.join('\n');
}

function buildQLoRAOutput(decision: LearningDecision, outcome: LearningOutcome): string {
  const parts: string[] = [];

  parts.push(`Action: ${decision.action}`);

  if (decision.reasoning) {
    parts.push(`Reasoning: ${decision.reasoning}`);
  }

  parts.push(`Confidence: ${Math.round(decision.confidence * 100)}%`);

  if (outcome.immediate) {
    parts.push(`Result: ${outcome.immediate}`);
  }

  if (outcome.delayed) {
    parts.push(`Follow-up: ${outcome.delayed}`);
  }

  if (outcome.success) {
    parts.push('This action was successful.');
  } else {
    parts.push('This action was not successful.');
  }

  if (outcome.rewards && outcome.rewards.length > 0) {
    parts.push(`Rewards: ${outcome.rewards.map(r => `${r.type}: ${r.value}`).join(', ')}`);
  }

  return parts.join('\n');
}

function formatModule(module: string): string {
  return module
    .split('_')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function escapeCsv(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16);
}

function getFileExtension(format: ExportFormat): string {
  switch (format) {
    case ExportFormat.JSON:
      return '.json';
    case ExportFormat.JSONL:
      return '.jsonl';
    case ExportFormat.CSV:
      return '.csv';
    case ExportFormat.QLORA:
      return '.jsonl';
    case ExportFormat.PARQUET:
      return '.parquet';
    default:
      return '.txt';
  }
}

function getContentType(format: ExportFormat): string {
  switch (format) {
    case ExportFormat.JSON:
      return 'application/json';
    case ExportFormat.JSONL:
      return 'application/jsonl';
    case ExportFormat.CSV:
      return 'text/csv';
    case ExportFormat.QLORA:
      return 'application/jsonl';
    case ExportFormat.PARQUET:
      return 'application/octet-stream';
    default:
      return 'text/plain';
  }
}
