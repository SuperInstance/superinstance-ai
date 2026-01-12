/**
 * Confucius-Pattern: Execution Trajectory Tracking
 *
 * Implements Confucius's execution trajectory pattern for SuperInstance.AI.
 * Provides structured history of actions with pattern recognition.
 *
 * Key Features:
 * - Structured action history
 * - Outcome tracking
 * - Pattern recognition for optimization
 * - Success/failure analysis
 * - Trajectory summarization
 *
 * Reference: https://arxiv.org/abs/2512.10398 (Confucius Code Agent)
 */

// ============================================================================
// Types
// ============================================================================

export interface ExecutionTrajectory {
  /** Unique identifier */
  id: string;
  /** Entity (student, agent, character) this trajectory belongs to */
  entityId: string;
  /** Entity type */
  entityType: 'student' | 'agent' | 'character';
  /** Session identifier */
  sessionId: string;
  /** Actions in this trajectory */
  actions: TrajectoryAction[];
  /** Session start time */
  startedAt: number;
  /** Session end time (null if ongoing) */
  endedAt: number | null;
  /** Session status */
  status: TrajectoryStatus;
  /** Overall outcome */
  outcome?: TrajectoryOutcome;
  /** Performance metrics */
  metrics: TrajectoryMetrics;
}

export interface TrajectoryAction {
  /** Action identifier */
  id: string;
  /** Action type */
  type: ActionType;
  /** Action description */
  description: string;
  /** Timestamp */
  timestamp: number;
  /** Action inputs */
  inputs?: Record<string, unknown>;
  /** Action outputs */
  outputs?: Record<string, unknown>;
  /** Duration in ms */
  duration?: number;
  /** Action result */
  result: ActionResult;
  /** Error message if failed */
  error?: string;
  /** Related note IDs */
  relatedNotes: string[];
  /** Related memory IDs */
  relatedMemories: string[];
}

export type ActionType =
  | 'task_start'
  | 'task_complete'
  | 'decision'
  | 'query'
  | 'computation'
  | 'tool_use'
  | 'api_call'
  | 'file_operation'
  | 'memory_operation'
  | 'consolidation'
  | 'reflection'
  | 'custom';

export type ActionResult = 'success' | 'failure' | 'partial' | 'skipped';

export type TrajectoryStatus = 'ongoing' | 'completed' | 'abandoned' | 'failed';

export interface TrajectoryOutcome {
  /** Whether the session achieved its goal */
  success: boolean;
  /** Confidence in outcome (0-1) */
  confidence: number;
  /** Summary of what was accomplished */
  summary: string;
  /** Key learnings from the session */
  learnings: string[];
  /** Suggestions for improvement */
  improvements: string[];
}

export interface TrajectoryMetrics {
  /** Total actions taken */
  totalActions: number;
  /** Successful actions */
  successfulActions: number;
  /** Failed actions */
  failedActions: number;
  /** Total duration in ms */
  totalDuration: number;
  /** Average action duration */
  avgActionDuration: number;
  /** Unique tools used */
  toolsUsed: string[];
  /** Unique memory tiers accessed */
  memoryTiersAccessed: string[];
}

export interface TrajectoryPattern {
  /** Pattern identifier */
  id: string;
  /** Pattern name */
  name: string;
  /** Pattern type */
  type: PatternType;
  /** Description of the pattern */
  description: string;
  /** Frequency of occurrence */
  frequency: number;
  /** Average success rate */
  successRate: number;
  /** Average duration */
  avgDuration: number;
  /** Example actions in this pattern */
  example: TrajectoryAction[];
  /** Suggestions for optimization */
  optimization?: string;
}

export type PatternType =
  | 'sequence'
  | 'loop'
  | 'bottleneck'
  | 'error_prone'
  | 'successful_flow'
  | 'redundant';

export interface TrajectorySummary {
  /** Total sessions */
  totalSessions: number;
  /** Total actions across all sessions */
  totalActions: number;
  /** Overall success rate */
  successRate: number;
  /** Most common action types */
  commonActions: Array<{ type: ActionType; count: number }>;
  /** Identified patterns */
  patterns: TrajectoryPattern[];
  /** Performance trends */
  trends: PerformanceTrend[];
  /** Recommendations */
  recommendations: string[];
}

export interface PerformanceTrend {
  /** Metric name */
  metric: string;
  /** Direction of trend */
  direction: 'improving' | 'stable' | 'declining';
  /** Change percentage */
  changePercent: number;
  /** Time period */
  period: string;
}

// ============================================================================
// Execution Trajectory Manager
// ============================================================================

export class ExecutionTrajectoryManager {
  private trajectories: Map<string, ExecutionTrajectory> = new Map();
  private currentSessions: Map<string, string> = new Map(); // entity -> trajectoryId

  /**
   * Start a new execution trajectory session
   */
  startSession(
    entityId: string,
    entityType: 'student' | 'agent' | 'character',
    sessionId?: string
  ): string {
    // End any existing session
    const existingTrajectoryId = this.currentSessions.get(`${entityType}:${entityId}`);
    if (existingTrajectoryId) {
      this.endSession(entityId, entityType, 'completed');
    }

    const trajectory: ExecutionTrajectory = {
      id: this.generateId('traj'),
      entityId,
      entityType,
      sessionId: sessionId || this.generateId('session'),
      actions: [],
      startedAt: Date.now(),
      endedAt: null,
      status: 'ongoing',
      metrics: {
        totalActions: 0,
        successfulActions: 0,
        failedActions: 0,
        totalDuration: 0,
        avgActionDuration: 0,
        toolsUsed: [],
        memoryTiersAccessed: [],
      },
    };

    this.trajectories.set(trajectory.id, trajectory);
    this.currentSessions.set(`${entityType}:${entityId}`, trajectory.id);

    // Record session start action
    this.recordAction(entityId, entityType, {
      type: 'task_start',
      description: `Started session ${trajectory.sessionId}`,
      result: 'success',
    });

    return trajectory.id;
  }

  /**
   * End the current session for an entity
   */
  endSession(
    entityId: string,
    entityType: 'student' | 'agent' | 'character',
    status: TrajectoryStatus,
    outcome?: Partial<TrajectoryOutcome>
  ): ExecutionTrajectory | null {
    const trajectoryId = this.currentSessions.get(`${entityType}:${entityId}`);
    if (!trajectoryId) return null;

    const trajectory = this.trajectories.get(trajectoryId);
    if (!trajectory) return null;

    // Record session end action
    this.recordAction(entityId, entityType, {
      type: 'task_complete',
      description: `Ended session with status: ${status}`,
      result: status === 'completed' ? 'success' : 'failure',
    });

    // Update trajectory
    trajectory.endedAt = Date.now();
    trajectory.status = status;
    trajectory.metrics.totalDuration = trajectory.endedAt - trajectory.startedAt;

    if (outcome) {
      trajectory.outcome = {
        success: outcome.success ?? status === 'completed',
        confidence: outcome.confidence ?? 0.5,
        summary: outcome.summary ?? '',
        learnings: outcome.learnings ?? [],
        improvements: outcome.improvements ?? [],
      };
    }

    // Remove from current sessions
    this.currentSessions.delete(`${entityType}:${entityId}`);

    return trajectory;
  }

  /**
   * Record an action in the current session
   */
  recordAction(
    entityId: string,
    entityType: 'student' | 'agent' | 'character',
    action: Omit<TrajectoryAction, 'id' | 'timestamp'>
  ): TrajectoryAction | null {
    const trajectoryId = this.currentSessions.get(`${entityType}:${entityId}`);
    if (!trajectoryId) {
      // Auto-start a session if none exists
      this.startSession(entityId, entityType);
    }

    const activeTrajectoryId = this.currentSessions.get(`${entityType}:${entityId}`);
    if (!activeTrajectoryId) return null;

    const trajectory = this.trajectories.get(activeTrajectoryId);
    if (!trajectory) return null;

    const trajectoryAction: TrajectoryAction = {
      ...action,
      id: this.generateId('action'),
      timestamp: Date.now(),
      relatedNotes: action.relatedNotes ?? [],
      relatedMemories: action.relatedMemories ?? [],
    };

    trajectory.actions.push(trajectoryAction);

    // Update metrics
    trajectory.metrics.totalActions++;
    if (trajectoryAction.result === 'success') {
      trajectory.metrics.successfulActions++;
    } else if (trajectoryAction.result === 'failure') {
      trajectory.metrics.failedActions++;
    }

    if (trajectoryAction.duration) {
      trajectory.metrics.totalDuration += trajectoryAction.duration;
    }

    // Track tools used
    if (trajectoryAction.type === 'tool_use') {
      const toolName = trajectoryAction.description.split(':')[0];
      if (!trajectory.metrics.toolsUsed.includes(toolName)) {
        trajectory.metrics.toolsUsed.push(toolName);
      }
    }

    // Calculate average duration
    const durations = trajectory.actions
      .map((a) => a.duration)
      .filter((d): d is number => d !== undefined);
    trajectory.metrics.avgActionDuration =
      durations.reduce((sum, d) => sum + d, 0) / durations.length || 0;

    return trajectoryAction;
  }

  /**
   * Get the current trajectory for an entity
   */
  getCurrentTrajectory(
    entityId: string,
    entityType: 'student' | 'agent' | 'character'
  ): ExecutionTrajectory | null {
    const trajectoryId = this.currentSessions.get(`${entityType}:${entityId}`);
    if (!trajectoryId) return null;
    return this.trajectories.get(trajectoryId) || null;
  }

  /**
   * Get a trajectory by ID
   */
  getTrajectory(trajectoryId: string): ExecutionTrajectory | null {
    return this.trajectories.get(trajectoryId) || null;
  }

  /**
   * Get all trajectories for an entity
   */
  getEntityTrajectories(
    entityId: string,
    entityType: 'student' | 'agent' | 'character',
    limit?: number
  ): ExecutionTrajectory[] {
    const trajectories = Array.from(this.trajectories.values())
      .filter((t) => t.entityId === entityId && t.entityType === entityType)
      .sort((a, b) => b.startedAt - a.startedAt);

    return limit ? trajectories.slice(0, limit) : trajectories;
  }

  /**
   * Analyze trajectories to identify patterns
   */
  analyzePatterns(
    entityId: string,
    entityType: 'student' | 'agent' | 'character',
    sessionLimit: number = 50
  ): TrajectoryPattern[] {
    const trajectories = this.getEntityTrajectories(entityId, entityType, sessionLimit);
    const patterns: TrajectoryPattern[] = [];

    // Extract all actions
    const allActions = trajectories.flatMap((t) => t.actions);

    // Find sequential patterns
    patterns.push(...this.findSequentialPatterns(allActions));

    // Find loops (repeated actions)
    patterns.push(...this.findLoops(allActions));

    // Find bottlenecks (slow actions)
    patterns.push(...this.findBottlenecks(allActions));

    // Find error-prone actions
    patterns.push(...this.findErrorProneActions(allActions));

    // Find successful flows
    patterns.push(...this.findSuccessfulFlows(trajectories));

    return patterns.sort((a, b) => b.frequency - a.frequency);
  }

  /**
   * Generate a trajectory summary for an entity
   */
  generateSummary(
    entityId: string,
    entityType: 'student' | 'agent' | 'character',
    days: number = 30
  ): TrajectorySummary {
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    const trajectories = this.getEntityTrajectories(entityId, entityType).filter(
      (t) => t.startedAt >= cutoff
    );

    const allActions = trajectories.flatMap((t) => t.actions);

    // Calculate metrics
    const totalSessions = trajectories.length;
    const totalActions = allActions.length;
    const successfulActions = allActions.filter((a) => a.result === 'success').length;
    const successRate = totalActions > 0 ? successfulActions / totalActions : 0;

    // Common action types
    const actionCounts = new Map<ActionType, number>();
    for (const action of allActions) {
      actionCounts.set(action.type, (actionCounts.get(action.type) || 0) + 1);
    }
    const commonActions = Array.from(actionCounts.entries())
      .map(([type, count]) => ({ type, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    // Analyze patterns
    const patterns = this.analyzePatterns(entityId, entityType);

    // Calculate trends
    const trends = this.calculateTrends(trajectories);

    // Generate recommendations
    const recommendations = this.generateRecommendations(patterns, trends);

    return {
      totalSessions,
      totalActions,
      successRate,
      commonActions,
      patterns,
      trends,
      recommendations,
    };
  }

  /**
   * Compare performance across time periods
   */
  comparePerformance(
    entityId: string,
    entityType: 'student' | 'agent' | 'character',
    period1: { start: number; end: number },
    period2: { start: number; end: number }
  ): PerformanceComparison {
    const trajectories1 = this.getEntityTrajectories(entityId, entityType).filter(
      (t) => t.startedAt >= period1.start && t.startedAt <= period1.end
    );
    const trajectories2 = this.getEntityTrajectories(entityId, entityType).filter(
      (t) => t.startedAt >= period2.start && t.startedAt <= period2.end
    );

    const actions1 = trajectories1.flatMap((t) => t.actions);
    const actions2 = trajectories2.flatMap((t) => t.actions);

    const successRate1 = this.calculateSuccessRate(actions1);
    const successRate2 = this.calculateSuccessRate(actions2);

    const avgDuration1 = this.calculateAvgDuration(actions1);
    const avgDuration2 = this.calculateAvgDuration(actions2);

    return {
      period1: {
        successRate: successRate1,
        avgDuration: avgDuration1,
        totalActions: actions1.length,
        totalSessions: trajectories1.length,
      },
      period2: {
        successRate: successRate2,
        avgDuration: avgDuration2,
        totalActions: actions2.length,
        totalSessions: trajectories2.length,
      },
      change: {
        successRate: successRate2 - successRate1,
        avgDuration: avgDuration2 - avgDuration1,
      },
    };
  }

  // ========================================================================
  // Pattern Finding Helpers
  // ========================================================================

  private findSequentialPatterns(actions: TrajectoryAction[]): TrajectoryPattern[] {
    const patterns: TrajectoryPattern[] = [];
    const sequences = new Map<string, TrajectoryAction[][]>();

    // Find common 3-action sequences
    for (let i = 0; i < actions.length - 2; i++) {
      const seq = actions.slice(i, i + 3);
      const key = seq.map((a) => a.type).join('->');

      let seqs = sequences.get(key);
      if (!seqs) {
        seqs = [];
        sequences.set(key, seqs);
      }
      seqs.push(seq);
    }

    // Convert to patterns
    for (const [key, seqs] of sequences.entries()) {
      if (seqs.length >= 3) {
        const successCount = seqs.filter((s) =>
          s.every((a) => a.result === 'success')
        ).length;

        patterns.push({
          id: this.generateId('pattern'),
          name: `Sequence: ${key}`,
          type: 'sequence',
          description: `Common sequence of actions: ${key}`,
          frequency: seqs.length,
          successRate: successCount / seqs.length,
          avgDuration: this.calculateAvgDuration(seqs.flat()),
          example: seqs[0],
        });
      }
    }

    return patterns;
  }

  private findLoops(actions: TrajectoryAction[]): TrajectoryPattern[] {
    const patterns: TrajectoryPattern[] = [];
    const actionCounts = new Map<ActionType, number>();

    for (const action of actions) {
      actionCounts.set(action.type, (actionCounts.get(action.type) || 0) + 1);
    }

    for (const [type, count] of actionCounts.entries()) {
      if (count >= 10) {
        const typeActions = actions.filter((a) => a.type === type);
        patterns.push({
          id: this.generateId('pattern'),
          name: `Loop: ${type}`,
          type: 'loop',
          description: `Frequently repeated action: ${type} (${count} times)`,
          frequency: count,
          successRate: this.calculateSuccessRate(typeActions),
          avgDuration: this.calculateAvgDuration(typeActions),
          example: typeActions.slice(0, 3),
          optimization: count > 20 ? 'Consider batching or optimizing this repeated action' : undefined,
        });
      }
    }

    return patterns;
  }

  private findBottlenecks(actions: TrajectoryAction[]): TrajectoryPattern[] {
    const patterns: TrajectoryPattern[] = [];
    const slowActions = actions.filter((a) => a.duration && a.duration > 5000);

    if (slowActions.length < 3) return patterns;

    // Group by action type
    const byType = new Map<ActionType, TrajectoryAction[]>();
    for (const action of slowActions) {
      let typeActions = byType.get(action.type);
      if (!typeActions) {
        typeActions = [];
        byType.set(action.type, typeActions);
      }
      typeActions.push(action);
    }

    for (const [type, typeActions] of byType.entries()) {
      if (typeActions.length >= 3) {
        patterns.push({
          id: this.generateId('pattern'),
          name: `Bottleneck: ${type}`,
          type: 'bottleneck',
          description: `Slow action type: ${type}`,
          frequency: typeActions.length,
          successRate: this.calculateSuccessRate(typeActions),
          avgDuration: this.calculateAvgDuration(typeActions),
          example: typeActions.slice(0, 3),
          optimization: 'Consider optimizing this operation or caching results',
        });
      }
    }

    return patterns;
  }

  private findErrorProneActions(actions: TrajectoryAction[]): TrajectoryPattern[] {
    const patterns: TrajectoryPattern[] = [];

    // Group by action type
    const byType = new Map<ActionType, TrajectoryAction[]>();
    for (const action of actions) {
      let typeActions = byType.get(action.type);
      if (!typeActions) {
        typeActions = [];
        byType.set(action.type, typeActions);
      }
      typeActions.push(action);
    }

    for (const [type, typeActions] of byType.entries()) {
      const failedCount = typeActions.filter((a) => a.result === 'failure').length;
      const failRate = failedCount / typeActions.length;

      if (failRate > 0.2 && typeActions.length >= 5) {
        patterns.push({
          id: this.generateId('pattern'),
          name: `Error-prone: ${type}`,
          type: 'error_prone',
          description: `High failure rate for action type: ${type} (${Math.round(failRate * 100)}% failure)`,
          frequency: typeActions.length,
          successRate: 1 - failRate,
          avgDuration: this.calculateAvgDuration(typeActions),
          example: typeActions.filter((a) => a.result === 'failure').slice(0, 3),
          optimization: 'Review error handling and add retry logic or fallbacks',
        });
      }
    }

    return patterns;
  }

  private findSuccessfulFlows(trajectories: ExecutionTrajectory[]): TrajectoryPattern[] {
    const patterns: TrajectoryPattern[] = [];
    const successful = trajectories.filter((t) => t.status === 'completed');

    if (successful.length < 3) return patterns;

    // Find common action sequences in successful sessions
    const sequences = new Map<string, TrajectoryAction[][]>();

    for (const traj of successful) {
      if (traj.actions.length < 3) continue;

      const key = traj.actions.slice(0, 3).map((a) => a.type).join('->');
      let seqs = sequences.get(key);
      if (!seqs) {
        seqs = [];
        sequences.set(key, seqs);
      }
      seqs.push(traj.actions.slice(0, 3));
    }

    for (const [key, seqs] of sequences.entries()) {
      if (seqs.length >= 3) {
        patterns.push({
          id: this.generateId('pattern'),
          name: `Success pattern: ${key}`,
          type: 'successful_flow',
          description: `Common starting sequence for successful sessions`,
          frequency: seqs.length,
          successRate: 1.0,
          avgDuration: this.calculateAvgDuration(seqs.flat()),
          example: seqs[0],
        });
      }
    }

    return patterns;
  }

  // ========================================================================
  // Helper Methods
  // ========================================================================

  private calculateSuccessRate(actions: TrajectoryAction[]): number {
    if (actions.length === 0) return 0;
    const successful = actions.filter((a) => a.result === 'success').length;
    return successful / actions.length;
  }

  private calculateAvgDuration(actions: TrajectoryAction[]): number {
    const durations = actions
      .map((a) => a.duration)
      .filter((d): d is number => d !== undefined);

    if (durations.length === 0) return 0;
    return durations.reduce((sum, d) => sum + d, 0) / durations.length;
  }

  private calculateTrends(trajectories: ExecutionTrajectory[]): PerformanceTrend[] {
    const trends: PerformanceTrend[] = [];

    if (trajectories.length < 5) return trends;

    // Split into two halves
    const mid = Math.floor(trajectories.length / 2);
    const firstHalf = trajectories.slice(mid);
    const secondHalf = trajectories.slice(0, mid);

    const actions1 = firstHalf.flatMap((t) => t.actions);
    const actions2 = secondHalf.flatMap((t) => t.actions);

    const successRate1 = this.calculateSuccessRate(actions1);
    const successRate2 = this.calculateSuccessRate(actions2);
    const successRateChange = ((successRate2 - successRate1) / successRate1) * 100;

    trends.push({
      metric: 'success_rate',
      direction: successRateChange > 5 ? 'improving' : successRateChange < -5 ? 'declining' : 'stable',
      changePercent: successRateChange,
      period: 'last_half_vs_first_half',
    });

    const avgDuration1 = this.calculateAvgDuration(actions1);
    const avgDuration2 = this.calculateAvgDuration(actions2);
    const durationChange = ((avgDuration2 - avgDuration1) / avgDuration1) * 100;

    trends.push({
      metric: 'action_duration',
      direction: durationChange < -5 ? 'improving' : durationChange > 5 ? 'declining' : 'stable',
      changePercent: durationChange,
      period: 'last_half_vs_first_half',
    });

    return trends;
  }

  private generateRecommendations(
    patterns: TrajectoryPattern[],
    trends: PerformanceTrend[]
  ): string[] {
    const recommendations: string[] = [];

    // Pattern-based recommendations
    for (const pattern of patterns) {
      if (pattern.optimization) {
        recommendations.push(pattern.optimization);
      }

      if (pattern.type === 'error_prone') {
        recommendations.push(`Review and improve error handling for: ${pattern.name}`);
      }

      if (pattern.type === 'bottleneck') {
        recommendations.push(`Consider caching or parallelizing: ${pattern.name}`);
      }

      if (pattern.type === 'loop' && pattern.frequency > 20) {
        recommendations.push(`Consolidate repeated actions: ${pattern.name}`);
      }
    }

    // Trend-based recommendations
    for (const trend of trends) {
      if (trend.direction === 'declining') {
        recommendations.push(`Address declining ${trend.metric}: ${Math.round(trend.changePercent)}% change`);
      }
    }

    return recommendations;
  }

  private generateId(prefix: string): string {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }

  /**
   * Export trajectories for analysis
   */
  exportTrajectories(
    entityId: string,
    entityType: 'student' | 'agent' | 'character'
  ): string {
    const trajectories = this.getEntityTrajectories(entityId, entityType);

    return JSON.stringify(
      {
        entityId,
        entityType,
        trajectories,
        exportedAt: new Date().toISOString(),
      },
      null,
      2
    );
  }

  /**
   * Clear old trajectories
   */
  clearOldTrajectories(olderThanDays: number = 90): number {
    const cutoff = Date.now() - olderThanDays * 24 * 60 * 60 * 1000;
    let count = 0;

    for (const [id, traj] of this.trajectories.entries()) {
      if (traj.startedAt < cutoff && traj.status !== 'ongoing') {
        this.trajectories.delete(id);
        count++;
      }
    }

    return count;
  }
}

// ============================================================================
// Supporting Types
// ============================================================================

export interface PerformanceComparison {
  period1: {
    successRate: number;
    avgDuration: number;
    totalActions: number;
    totalSessions: number;
  };
  period2: {
    successRate: number;
    avgDuration: number;
    totalActions: number;
    totalSessions: number;
  };
  change: {
    successRate: number;
    avgDuration: number;
  };
}

// ============================================================================
// Singleton Instance
// ============================================================================

let defaultManager: ExecutionTrajectoryManager | null = null;

export function getExecutionTrajectoryManager(): ExecutionTrajectoryManager {
  if (!defaultManager) {
    defaultManager = new ExecutionTrajectoryManager();
  }
  return defaultManager;
}
