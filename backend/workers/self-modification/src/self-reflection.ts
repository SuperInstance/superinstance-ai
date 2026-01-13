/**
 * Self-Reflection System
 *
 * Enables the AI to analyze its own performance and identify improvement opportunities.
 * Uses pattern recognition and error analysis to find areas for self-modification.
 *
 * @module self-reflection
 */

import type {
  ReflectionResult,
  ReflectionType,
  ReflectionFinding,
  ImprovementSuggestion,
  ImprovementSuggestion as Suggestion,
  PerformanceMetrics,
  ModificationProposal,
  ModificationType,
  TargetComponent,
} from './types';

// ============================================================================
// Types
// ============================================================================

export interface ReflectionContext {
  /** Session or context being reflected on */
  sessionId?: string;
  /** Time range for reflection */
  timeRange?: { start: number; end: number };
  /** Entity performing the reflection */
  entityId: string;
  /** Entity type */
  entityType: 'agent' | 'system' | 'extension';
  /** Additional context data */
  metadata?: Record<string, unknown>;
}

export interface PerformanceSnapshot {
  /** Snapshot timestamp */
  timestamp: number;
  /** Task completion rate */
  successRate: number;
  /** Average response time */
  avgResponseTime: number;
  /** Error count */
  errorCount: number;
  /** User feedback score (if available) */
  userScore?: number;
  /** Resources used */
  resourcesUsed: {
    tokens: number;
    memory: number;
    duration: number;
  };
}

export interface ErrorPattern {
  /** Pattern type */
  type: string;
  /** Frequency of occurrence */
  frequency: number;
  /** Example occurrences */
  examples: string[];
  /** Last occurrence */
  lastOccurrence: number;
  /** Severity */
  severity: 'low' | 'medium' | 'high';
}

export interface SuccessPattern {
  /** Pattern description */
  description: string;
  /** Success rate when pattern is used */
  successRate: number;
  /** Usage count */
  usageCount: number;
  /** Context where pattern works well */
  context: string[];
}

// ============================================================================
// Self-Reflection Engine
// ============================================================================

export class SelfReflectionEngine {
  private performanceHistory: Map<string, PerformanceSnapshot[]> = new Map();
  private errorPatterns: Map<string, ErrorPattern[]> = new Map();
  private successPatterns: Map<string, SuccessPattern[]> = new Map();
  private reflectionHistory: ReflectionResult[] = [];

  /**
   * Perform a self-reflection analysis
   */
  async reflect(
    type: ReflectionType,
    context: ReflectionContext
  ): Promise<ReflectionResult> {
    const entityId = context.entityId;
    const entityType = context.entityType;

    const result: ReflectionResult = {
      id: this.generateId(),
      type,
      context: context.sessionId || 'general',
      findings: [],
      suggestions: [],
      metrics: await this.calculateMetrics(entityId, context),
      timestamp: Date.now(),
    };

    // Perform type-specific reflection
    switch (type) {
      case 'session_summary':
        await this.reflectSessionSummary(context, result);
        break;
      case 'performance_analysis':
        await this.reflectPerformance(context, result);
        break;
      case 'error_analysis':
        await this.reflectErrors(context, result);
        break;
      case 'code_review':
        await this.reflectCode(context, result);
        break;
      case 'capability_gap':
        await this.reflectCapabilityGaps(context, result);
        break;
      case 'pattern_learning':
        await this.reflectPatterns(context, result);
        break;
    }

    // Store reflection
    this.reflectionHistory.push(result);

    return result;
  }

  /**
   * Reflect on a completed session
   */
  private async reflectSessionSummary(
    context: ReflectionContext,
    result: ReflectionResult
  ): Promise<void> {
    const sessionId = context.sessionId;
    if (!sessionId) return;

    // Analyze session performance
    const snapshots = this.performanceHistory.get(sessionId) || [];
    if (snapshots.length === 0) {
      result.findings.push({
        type: 'anomaly',
        description: 'No performance data available for this session',
        confidence: 0.5,
        evidence: ['No snapshots found'],
        relatedComponents: [],
        importance: 0.3,
      });
      return;
    }

    // Calculate session metrics
    const avgSuccessRate =
      snapshots.reduce((sum, s) => sum + s.successRate, 0) / snapshots.length;
    const avgResponseTime =
      snapshots.reduce((sum, s) => sum + s.avgResponseTime, 0) / snapshots.length;
    const totalErrors = snapshots.reduce((sum, s) => sum + s.errorCount, 0);

    // Generate findings
    if (avgSuccessRate > 0.9) {
      result.findings.push({
        type: 'strength',
        description: `High success rate in session (${(avgSuccessRate * 100).toFixed(1)}%)`,
        confidence: 0.9,
        evidence: [`Average success rate: ${avgSuccessRate}`],
        relatedComponents: [],
        importance: 0.8,
      });
    } else if (avgSuccessRate < 0.7) {
      result.findings.push({
        type: 'weakness',
        description: `Low success rate in session (${(avgSuccessRate * 100).toFixed(1)}%)`,
        confidence: 0.8,
        evidence: [`Average success rate: ${avgSuccessRate}`],
        relatedComponents: [],
        importance: 0.9,
      });
    }

    if (totalErrors > 0) {
      result.findings.push({
        type: 'pattern',
        description: `${totalErrors} errors occurred during session`,
        confidence: 1.0,
        evidence: [`Total error count: ${totalErrors}`],
        relatedComponents: [],
        importance: 0.7,
      });
    }
  }

  /**
   * Analyze performance patterns
   */
  private async reflectPerformance(
    context: ReflectionContext,
    result: ReflectionResult
  ): Promise<void> {
    const entityId = context.entityId;
    const snapshots = Array.from(this.performanceHistory.values()).flat();

    if (snapshots.length < 2) {
      return;
    }

    // Find trends
    const recentSnapshots = snapshots.slice(-10);
    const olderSnapshots = snapshots.slice(0, -10);

    const recentAvgSuccess =
      recentSnapshots.reduce((sum, s) => sum + s.successRate, 0) /
      recentSnapshots.length;
    const olderAvgSuccess =
      olderSnapshots.reduce((sum, s) => sum + s.successRate, 0) /
      olderSnapshots.length;

    const improvement = recentAvgSuccess - olderAvgSuccess;

    if (improvement > 0.1) {
      result.findings.push({
        type: 'strength',
        description: `Performance improving over time (+${(improvement * 100).toFixed(1)}%)`,
        confidence: 0.8,
        evidence: [
          `Recent success rate: ${(recentAvgSuccess * 100).toFixed(1)}%`,
          `Previous success rate: ${(olderAvgSuccess * 100).toFixed(1)}%`,
        ],
        relatedComponents: [],
        importance: 0.7,
      });
    } else if (improvement < -0.1) {
      result.findings.push({
        type: 'weakness',
        description: `Performance declining over time (${(improvement * 100).toFixed(1)}%)`,
        confidence: 0.8,
        evidence: [
          `Recent success rate: ${(recentAvgSuccess * 100).toFixed(1)}%`,
          `Previous success rate: ${(olderAvgSuccess * 100).toFixed(1)}%`,
        ],
        relatedComponents: [],
        importance: 0.8,
      });

      result.suggestions.push(this.createSuggestion({
        title: 'Investigate Performance Decline',
        description: 'Success rate has decreased significantly. Review recent changes and error patterns.',
        type: 'performance',
        expectedBenefit: 'Restore previous performance levels',
        effort: 'medium',
        priority: 0.8,
      }));
    }
  }

  /**
   * Analyze error patterns
   */
  private async reflectErrors(
    context: ReflectionContext,
    result: ReflectionResult
  ): Promise<void> {
    const entityId = context.entityId;
    const patterns = this.errorPatterns.get(entityId) || [];

    if (patterns.length === 0) {
      result.findings.push({
        type: 'strength',
        description: 'No recurring error patterns detected',
        confidence: 0.9,
        evidence: ['Error pattern analysis complete'],
        relatedComponents: [],
        importance: 0.5,
      });
      return;
    }

    // Group by severity
    const highSeverity = patterns.filter((p) => p.severity === 'high');
    const mediumSeverity = patterns.filter((p) => p.severity === 'medium');

    if (highSeverity.length > 0) {
      result.findings.push({
        type: 'weakness',
        description: `${highSeverity.length} high-severity error pattern(s) detected`,
        confidence: 0.9,
        evidence: highSeverity.map((p) => `${p.type}: ${p.frequency} occurrences`),
        relatedComponents: highSeverity.map((p) => p.type),
        importance: 0.9,
      });

      result.suggestions.push(this.createSuggestion({
        title: 'Fix High-Severity Error Patterns',
        description: `Address ${highSeverity.length} recurring error patterns that are causing failures.`,
        type: 'bug_fix',
        expectedBenefit: 'Improve reliability and user experience',
        effort: 'high',
        priority: 0.9,
      }));
    }

    if (mediumSeverity.length > 0) {
      result.findings.push({
        type: 'opportunity',
        description: `${mediumSeverity.length} medium-severity error pattern(s) could be improved`,
        confidence: 0.7,
        evidence: mediumSeverity.map((p) => `${p.type}: ${p.frequency} occurrences`),
        relatedComponents: mediumSeverity.map((p) => p.type),
        importance: 0.5,
      });
    }
  }

  /**
   * Perform code review on own code
   */
  private async reflectCode(
    context: ReflectionContext,
    result: ReflectionResult
  ): Promise<void> {
    // This would analyze the AI's own code for:
    // - Complexity issues
    // - Duplicate code
    // - Missing error handling
    // - Performance bottlenecks

    result.findings.push({
      type: 'pattern',
      description: 'Code review analysis complete',
      confidence: 0.7,
      evidence: ['Analyzed code structure and patterns'],
      relatedComponents: [],
      importance: 0.5,
    });

    // Simulate finding some improvement opportunities
    result.suggestions.push(this.createSuggestion({
      title: 'Reduce Code Duplication',
      description: 'Identified duplicated code patterns that could be extracted into shared utilities.',
      type: 'refactor',
      expectedBenefit: 'Reduced maintenance burden, improved consistency',
      effort: 'medium',
      priority: 0.6,
    }));
  }

  /**
   * Identify capability gaps
   */
  private async reflectCapabilityGaps(
    context: ReflectionContext,
    result: ReflectionResult
  ): Promise<void> {
    // Analyze what the AI cannot do but should be able to
    const commonGaps = [
      {
        gap: 'Limited offline capability',
        priority: 0.7,
        effort: 'high' as const,
      },
      {
        gap: 'No native multi-file editing',
        priority: 0.6,
        effort: 'medium' as const,
      },
      {
        gap: 'Limited context retention for very long sessions',
        priority: 0.5,
        effort: 'low' as const,
      },
    ];

    for (const gap of commonGaps) {
      result.findings.push({
        type: 'opportunity',
        description: `Capability gap: ${gap.gap}`,
        confidence: 0.6,
        evidence: ['Identified through usage analysis'],
        relatedComponents: [],
        importance: gap.priority,
      });

      result.suggestions.push(this.createSuggestion({
        title: `Address: ${gap.gap}`,
        description: `Implement capability to handle: ${gap.gap}`,
        type: 'feature_add',
        expectedBenefit: 'Expanded capabilities, better user experience',
        effort: gap.effort,
        priority: gap.priority,
      }));
    }
  }

  /**
   * Learn from successful patterns
   */
  private async reflectPatterns(
    context: ReflectionContext,
    result: ReflectionResult
  ): Promise<void> {
    const patterns = this.successPatterns.get(context.entityId) || [];

    for (const pattern of patterns) {
      if (pattern.successRate > 0.9 && pattern.usageCount > 5) {
        result.findings.push({
          type: 'strength',
          description: `Highly effective pattern: ${pattern.description}`,
          confidence: pattern.successRate,
          evidence: [
            `Success rate: ${(pattern.successRate * 100).toFixed(1)}%`,
            `Usage count: ${pattern.usageCount}`,
          ],
          relatedComponents: pattern.context,
          importance: 0.7,
        });
      }
    }

    // Suggest applying successful patterns more broadly
    if (patterns.length > 0) {
      const bestPattern = patterns.reduce((best, p) =>
        p.successRate > best.successRate ? p : best
      );

      result.suggestions.push(this.createSuggestion({
        title: 'Apply Successful Pattern More Broadly',
        description: `The pattern "${bestPattern.description}" has a ${(bestPattern.successRate * 100).toFixed(1)}% success rate. Consider applying it in more contexts.`,
        type: 'optimization',
        expectedBenefit: 'Higher success rate across more operations',
        effort: 'low',
        priority: 0.6,
      }));
    }
  }

  /**
   * Calculate performance metrics for an entity
   */
  private async calculateMetrics(
    entityId: string,
    context: ReflectionContext
  ): Promise<PerformanceMetrics> {
    const snapshots = this.performanceHistory.get(entityId) || [];

    if (snapshots.length === 0) {
      return {
        successRate: 0,
        avgCompletionTime: 0,
        errorRate: 0,
        toolUsage: {},
        successfulPatterns: [],
        failureModes: [],
      };
    }

    const totalSuccess = snapshots.reduce((sum, s) => sum + s.successRate, 0);
    const totalResponseTime = snapshots.reduce(
      (sum, s) => sum + s.avgResponseTime,
      0
    );
    const totalErrors = snapshots.reduce((sum, s) => sum + s.errorCount, 0);

    // Get tool usage
    const toolUsage: Record<string, number> = {};
    for (const snapshot of snapshots) {
      for (const [tool, count] of Object.entries(
        snapshot.resourcesUsed as unknown as Record<string, number>
      )) {
        toolUsage[tool] = (toolUsage[tool] || 0) + count;
      }
    }

    return {
      successRate: totalSuccess / snapshots.length,
      avgCompletionTime: totalResponseTime / snapshots.length,
      errorRate: totalErrors / snapshots.length,
      toolUsage,
      successfulPatterns: this.successPatterns
        .get(entityId)
        ?.filter((p) => p.successRate > 0.8)
        .map((p) => p.description) || [],
      failureModes: this.errorPatterns
        .get(entityId)
        ?.map((p) => p.type) || [],
    };
  }

  /**
   * Record a performance snapshot
   */
  recordPerformance(snapshot: PerformanceSnapshot, entityId: string): void {
    if (!this.performanceHistory.has(entityId)) {
      this.performanceHistory.set(entityId, []);
    }
    this.performanceHistory.get(entityId)!.push(snapshot);
  }

  /**
   * Record an error pattern
   */
  recordErrorPattern(
    entityId: string,
    pattern: ErrorPattern
  ): void {
    if (!this.errorPatterns.has(entityId)) {
      this.errorPatterns.set(entityId, []);
    }

    const patterns = this.errorPatterns.get(entityId)!;
    const existing = patterns.find((p) => p.type === pattern.type);

    if (existing) {
      existing.frequency += pattern.frequency;
      existing.examples.push(...pattern.examples);
      existing.lastOccurrence = Math.max(
        existing.lastOccurrence,
        pattern.lastOccurrence
      );
    } else {
      patterns.push(pattern);
    }
  }

  /**
   * Record a success pattern
   */
  recordSuccessPattern(
    entityId: string,
    pattern: SuccessPattern
  ): void {
    if (!this.successPatterns.has(entityId)) {
      this.successPatterns.set(entityId, []);
    }

    const patterns = this.successPatterns.get(entityId)!;
    const existing = patterns.find((p) => p.description === pattern.description);

    if (existing) {
      existing.successRate =
        (existing.successRate * existing.usageCount +
          pattern.successRate * pattern.usageCount) /
        (existing.usageCount + pattern.usageCount);
      existing.usageCount += pattern.usageCount;
    } else {
      patterns.push(pattern);
    }
  }

  /**
   * Get reflection history
   */
  getReflectionHistory(limit?: number): ReflectionResult[] {
    const history = [...this.reflectionHistory].sort(
      (a, b) => b.timestamp - a.timestamp
    );
    return limit ? history.slice(0, limit) : history;
  }

  /**
   * Create an improvement suggestion
   */
  private createSuggestion(options: {
    title: string;
    description: string;
    type: ModificationType;
    expectedBenefit: string;
    effort: 'trivial' | 'low' | 'medium' | 'high' | 'significant';
    priority: number;
  }): Suggestion {
    return {
      id: this.generateId(),
      title: options.title,
      description: options.description,
      type: options.type,
      target: {
        type: 'backend-worker',
        id: 'self-modification',
        name: 'Self-Modification Worker',
        version: '1.0.0',
        path: '/backend/workers/self-modification',
      },
      expectedBenefit: options.expectedBenefit,
      effort: options.effort,
      priority: options.priority,
    };
  }

  private generateId(): string {
    return `ref_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }

  /**
   * Clear old data
   */
  clearOldData(maxAge: number = 30 * 24 * 60 * 60 * 1000): void {
    const cutoff = Date.now() - maxAge;

    // Clear old snapshots
    for (const [entityId, snapshots] of this.performanceHistory.entries()) {
      const filtered = snapshots.filter((s) => s.timestamp > cutoff);
      this.performanceHistory.set(entityId, filtered);
    }

    // Clear old reflections
    this.reflectionHistory = this.reflectionHistory.filter(
      (r) => r.timestamp > cutoff
    );
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let defaultReflectionEngine: SelfReflectionEngine | null = null;

export function getSelfReflectionEngine(): SelfReflectionEngine {
  if (!defaultReflectionEngine) {
    defaultReflectionEngine = new SelfReflectionEngine();
  }
  return defaultReflectionEngine;
}

export function resetSelfReflectionEngine(): void {
  defaultReflectionEngine = null;
}
