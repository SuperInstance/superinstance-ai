/**
 * Quality Analysis Module
 *
 * Analyzes training data quality with outlier detection,
 * coverage analysis, and actionable recommendations.
 *
 * Features:
 * - Data validation and integrity checks
 * - Outlier detection (high confidence, low quality)
 * - Coverage analysis (modules, decision types, sources)
 * - Quality distribution analysis
 * - Actionable recommendations
 */

import type { Env } from './index.js';
import type { QualityLabel } from '@studylog/training-collector';

// ============================================================================
// Types
// ============================================================================

interface QualityAnalysisOptions {
  studentId: string;
  startDate?: string;
  endDate?: string;
  decisionTypes?: string[];
}

interface QualityAnalysisResult {
  studentId: string;
  totalRecords: number;
  qualityMetrics: {
    averageQualityScore: number;
    qualityDistribution: Record<string, number>;
    highQualityRate: number; // % of excellent + good
    lowQualityRate: number; // % of needs_improvement
  };
  outlierAnalysis: {
    outlierCount: number;
    outlierRate: number;
    examples: OutlierExample[];
  };
  coverageAnalysis: {
    byModule: Record<string, number>;
    byDecisionType: Record<string, number>;
    bySource: Record<string, number>;
    coverageScore: number;
    gaps: string[];
  };
  completenessAnalysis: {
    withOutcomes: number;
    withoutOutcomes: number;
    completionRate: number;
  };
  recommendations: string[];
}

interface OutlierExample {
  recordId: string;
  timestamp: number;
  decisionType: string;
  confidence: number;
  qualityScore: number;
  action: string;
}

// ============================================================================
// Main Analysis Function
// ============================================================================

/**
 * Perform comprehensive quality analysis on training data.
 *
 * @param env Cloudflare Worker environment
 * @param options Analysis options and filters
 * @returns Quality analysis result with recommendations
 */
export async function analyzeQuality(
  env: Env,
  options: QualityAnalysisOptions
): Promise<QualityAnalysisResult> {
  if (!env.DB) {
    throw new Error('Database not configured');
  }

  // Query records
  const records = await queryRecords(env, options);

  // Analyze quality metrics
  const qualityMetrics = analyzeQualityMetrics(records);

  // Detect outliers
  const outlierAnalysis = detectOutliers(records);

  // Analyze coverage
  const coverageAnalysis = analyzeCoverage(records);

  // Analyze completeness
  const completenessAnalysis = analyzeCompleteness(records);

  // Generate recommendations
  const recommendations = generateRecommendations(
    qualityMetrics,
    outlierAnalysis,
    coverageAnalysis,
    completenessAnalysis
  );

  return {
    studentId: options.studentId,
    totalRecords: records.length,
    qualityMetrics,
    outlierAnalysis,
    coverageAnalysis,
    completenessAnalysis,
    recommendations,
  };
}

// ============================================================================
// Query Functions
// ============================================================================

async function queryRecords(env: Env, options: QualityAnalysisOptions): Promise<any[]> {
  const conditions: string[] = ['student_id = ?'];
  const bindings: any[] = [options.studentId];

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

// ============================================================================
// Analysis Functions
// ============================================================================

function analyzeQualityMetrics(records: any[]): QualityAnalysisResult['qualityMetrics'] {
  const qualityDistribution: Record<string, number> = {};
  let totalQualityScore = 0;
  let qualityCount = 0;
  let highQualityCount = 0;
  let lowQualityCount = 0;

  for (const record of records) {
    const quality = record.quality_label || 'unknown';
    qualityDistribution[quality] = (qualityDistribution[quality] || 0) + 1;

    if (record.quality_score !== null && record.quality_score !== undefined) {
      totalQualityScore += record.quality_score;
      qualityCount++;

      if (record.quality_score >= 0.7) {
        highQualityCount++;
      } else if (record.quality_score < 0.5) {
        lowQualityCount++;
      }
    }
  }

  const averageQualityScore = qualityCount > 0 ? totalQualityScore / qualityCount : 0;

  return {
    averageQualityScore: parseFloat(averageQualityScore.toFixed(3)),
    qualityDistribution,
    highQualityRate: qualityCount > 0 ? parseFloat((highQualityCount / qualityCount).toFixed(3)) : 0,
    lowQualityRate: qualityCount > 0 ? parseFloat((lowQualityCount / qualityCount).toFixed(3)) : 0,
  };
}

function detectOutliers(records: any[]): QualityAnalysisResult['outlierAnalysis'] {
  const outliers: OutlierExample[] = [];

  for (const record of records) {
    if (record.quality_score === null || record.quality_score === undefined) {
      continue;
    }

    const decision = JSON.parse(record.decision_data);
    const confidence = decision.confidence || 0.5;

    // Outlier: high confidence (> 0.7) but low quality (< 0.4)
    if (confidence > 0.7 && record.quality_score < 0.4) {
      outliers.push({
        recordId: record.record_id,
        timestamp: record.timestamp,
        decisionType: record.decision_type,
        confidence,
        qualityScore: record.quality_score,
        action: decision.action || 'N/A',
      });
    }
  }

  // Sort by quality score (lowest first)
  outliers.sort((a, b) => a.qualityScore - b.qualityScore);

  return {
    outlierCount: outliers.length,
    outlierRate: records.length > 0 ? parseFloat((outliers.length / records.length).toFixed(3)) : 0,
    examples: outliers.slice(0, 10), // Top 10 outliers
  };
}

function analyzeCoverage(records: any[]): QualityAnalysisResult['coverageAnalysis'] {
  const byModule: Record<string, number> = {};
  const byDecisionType: Record<string, number> = {};
  const bySource: Record<string, number> = {};

  for (const record of records) {
    byModule[record.module] = (byModule[record.module] || 0) + 1;
    byDecisionType[record.decision_type] = (byDecisionType[record.decision_type] || 0) + 1;
    bySource[record.decision_source] = (bySource[record.decision_source] || 0) + 1;
  }

  // Calculate coverage score (0-1)
  // Ideal coverage: at least 3 modules, 5 decision types, 3 sources
  const moduleCoverage = Math.min(Object.keys(byModule).length / 3, 1);
  const typeCoverage = Math.min(Object.keys(byDecisionType).length / 5, 1);
  const sourceCoverage = Math.min(Object.keys(bySource).length / 3, 1);
  const coverageScore = parseFloat(((moduleCoverage + typeCoverage + sourceCoverage) / 3).toFixed(3));

  // Identify gaps
  const gaps: string[] = [];
  if (Object.keys(byModule).length < 2) {
    gaps.push('Limited module coverage - collect data across more learning modules');
  }
  if (Object.keys(byDecisionType).length < 3) {
    gaps.push('Limited decision type diversity - include more decision types');
  }
  if (!bySource.ai_tutor && !bySource.student) {
    gaps.push('Missing AI tutor or student decision sources');
  }

  return {
    byModule,
    byDecisionType,
    bySource,
    coverageScore,
    gaps,
  };
}

function analyzeCompleteness(records: any[]): QualityAnalysisResult['completenessAnalysis'] {
  let withOutcomes = 0;
  let withoutOutcomes = 0;

  for (const record of records) {
    if (record.outcome_data) {
      withOutcomes++;
    } else {
      withoutOutcomes++;
    }
  }

  const completionRate = records.length > 0
    ? parseFloat((withOutcomes / records.length).toFixed(3))
    : 0;

  return {
    withOutcomes,
    withoutOutcomes,
    completionRate,
  };
}

function generateRecommendations(
  qualityMetrics: QualityAnalysisResult['qualityMetrics'],
  outlierAnalysis: QualityAnalysisResult['outlierAnalysis'],
  coverageAnalysis: QualityAnalysisResult['coverageAnalysis'],
  completenessAnalysis: QualityAnalysisResult['completenessAnalysis']
): string[] {
  const recommendations: string[] = [];

  // Sample size recommendations
  if (completenessAnalysis.withOutcomes < 100) {
    recommendations.push('Collect more training data - aim for at least 100 complete records with outcomes');
  }

  // Quality recommendations
  if (qualityMetrics.averageQualityScore < 0.6) {
    recommendations.push('Overall quality is below target (target: >0.6). Focus on reducing hints and improving accuracy.');
  }

  if (qualityMetrics.lowQualityRate > 0.3) {
    recommendations.push('High rate of low-quality decisions (>30%). Review difficult concepts and provide more guidance.');
  }

  // Outlier recommendations
  if (outlierAnalysis.outlierRate > 0.1) {
    recommendations.push(`High outlier rate detected (${(outlierAnalysis.outlierRate * 100).toFixed(1)}%). Review ${outlierAnalysis.outlierCount} high-confidence, low-quality decisions.`);
    if (outlierAnalysis.examples.length > 0) {
      recommendations.push(`Top outlier example: "${outlierAnalysis.examples[0].action}" (confidence: ${outlierAnalysis.examples[0].confidence.toFixed(2)}, quality: ${outlierAnalysis.examples[0].qualityScore.toFixed(2)})`);
    }
  }

  // Coverage recommendations
  if (coverageAnalysis.coverageScore < 0.5) {
    recommendations.push('Low coverage score. Collect data across more modules, decision types, and sources.');
  }

  if (coverageAnalysis.gaps.length > 0) {
    recommendations.push(...coverageAnalysis.gaps);
  }

  // Completeness recommendations
  if (completenessAnalysis.completionRate < 0.8) {
    recommendations.push(`Low completion rate (${(completenessAnalysis.completionRate * 100).toFixed(1)}%). Ensure outcomes are recorded for all decisions.`);
    recommendations.push(`There are ${completenessAnalysis.withoutOutcomes} decisions missing outcomes.`);
  }

  // Positive feedback
  if (qualityMetrics.averageQualityScore >= 0.8) {
    recommendations.push('Excellent average quality score! Keep up the good work.');
  }

  if (coverageAnalysis.coverageScore >= 0.8) {
    recommendations.push('Great coverage across modules, decision types, and sources!');
  }

  if (completenessAnalysis.completionRate >= 0.95) {
    recommendations.push('Outstanding completion rate - almost all decisions have outcomes recorded.');
  }

  return recommendations;
}

// ============================================================================
// Data Validation
// ============================================================================

/**
 * Validate a training record for data integrity.
 *
 * @param record The record to validate
 * @returns Object with valid flag and validation errors
 */
export function validateRecord(record: any): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  // Required fields
  if (!record.record_id) {
    errors.push('Missing record_id');
  }
  if (!record.student_id) {
    errors.push('Missing student_id');
  }
  if (!record.timestamp) {
    errors.push('Missing timestamp');
  }

  // Context validation
  if (!record.learning_context) {
    errors.push('Missing learning_context');
  } else {
    try {
      const context = JSON.parse(record.learning_context);
      if (!context.learningState) {
        errors.push('Missing learningState in context');
      }
      if (!context.studentState) {
        errors.push('Missing studentState in context');
      }
    } catch {
      errors.push('Invalid learning_context JSON');
    }
  }

  // Decision validation
  if (!record.decision_data) {
    errors.push('Missing decision_data');
  } else {
    try {
      const decision = JSON.parse(record.decision_data);
      if (!decision.decisionType) {
        errors.push('Missing decisionType in decision');
      }
      if (!decision.action) {
        errors.push('Missing action in decision');
      }
    } catch {
      errors.push('Invalid decision_data JSON');
    }
  }

  // Value ranges
  if (record.decision_confidence !== null && record.decision_confidence !== undefined) {
    if (record.decision_confidence < 0 || record.decision_confidence > 1) {
      errors.push('decision_confidence must be between 0 and 1');
    }
  }

  if (record.quality_score !== null && record.quality_score !== undefined) {
    if (record.quality_score < 0 || record.quality_score > 1) {
      errors.push('quality_score must be between 0 and 1');
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Batch validate multiple records.
 *
 * @param records Array of records to validate
 * @returns Validation summary with error counts and examples
 */
export function validateBatch(records: any[]): {
  total: number;
  valid: number;
  invalid: number;
  errors: Record<string, number>;
  examples: string[];
} {
  let valid = 0;
  let invalid = 0;
  const errorCounts: Record<string, number> = {};
  const errorExamples: string[] = [];

  for (const record of records) {
    const validation = validateRecord(record);

    if (validation.valid) {
      valid++;
    } else {
      invalid++;
      for (const error of validation.errors) {
        errorCounts[error] = (errorCounts[error] || 0) + 1;
      }

      // Collect first few error examples
      if (errorExamples.length < 5) {
        errorExamples.push(`Record ${record.record_id}: ${validation.errors.join(', ')}`);
      }
    }
  }

  return {
    total: records.length,
    valid,
    invalid,
    errors: errorCounts,
    examples: errorExamples,
  };
}
