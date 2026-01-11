/**
 * Playtesting Agents Monitoring
 *
 * Comprehensive monitoring for AI-powered playtesting agents.
 * Tracks agent behavior, bug detection, session metrics, and performance.
 *
 * @module playtesting-agents/monitoring
 */

import type {
  PlaytestingAgentConfig,
  PlayerType,
  SkillLevel,
  ActionType,
  SessionStatus,
  BugClassification,
  BugSeverity,
  PlaytestingSession,
  BugReport,
  AgentDecision,
} from './types.js';

import {
  getMonitoring,
  type MonitoringManager,
  type MonitoringConfig,
  type AlertConfig,
} from '@superinstance/monitoring';

// ============================================================================
// Configuration
// ============================================================================()

const PLAYTESTING_BUDGETS: AlertConfig[] = [
  {
    name: 'playtesting_session_latency',
    budget: {
      maxLatency: 300000, // 5 minutes for a session
      maxErrorRate: 0.1,
      maxMemoryUsage: 85,
      maxCpuTime: 300000,
    },
    cooldown: 60000,
    handler: async (alert) => {
      console.warn(`[Playtesting Alert] ${alert.name}: ${alert.message}`);
    },
  },
  {
    name: 'bug_detection_rate',
    budget: {
      maxLatency: 60000,
      maxErrorRate: 0.05,
      maxMemoryUsage: 80,
      maxCpuTime: 60000,
    },
    cooldown: 30000,
    handler: async (alert) => {
      console.warn(`[Playtesting Alert] ${alert.name}: ${alert.message}`);
    },
  },
];

// ============================================================================
// Monitoring Manager Factory
// ============================================================================()

let monitoringManager: MonitoringManager | null = null;

export function initializeMonitoring(env?: Env): MonitoringManager {
  if (monitoringManager) {
    return monitoringManager;
  }

  const config: MonitoringConfig = {
    serviceName: 'playtesting-agents-worker',
    environment: (env?.ENVIRONMENT || 'development') as 'development' | 'staging' | 'production',
    enabled: true,
    sampleRate: env?.ENVIRONMENT === 'production' ? 0.1 : 1.0,
    maxSamples: 10000,
    budgets: PLAYTESTING_BUDGETS,
  };

  monitoringManager = getMonitoring(config);

  return monitoringManager;
}

export function getMonitoringManager(): MonitoringManager | null {
  return monitoringManager;
}

// ============================================================================
// Session Metrics
// ============================================================================()

/**
 * Track playtesting session start
 */
export function recordSessionStarted(
  manager: MonitoringManager,
  sessionId: string,
  agentConfig: PlaytestingAgentConfig,
  gameBuildId: string
): void {
  manager.getStore().incrementCounter('playtesting_sessions_started_total', 1, {
    player_type: agentConfig.playerType,
    skill_level: agentConfig.skillLevel,
    game_build: gameBuildId,
  });

  manager.getStore().setGauge('playtesting_sessions_active', getActiveSessions(manager) + 1, {
    player_type: agentConfig.playerType,
  });
}

/**
 * Track playtesting session completion
 */
export function recordSessionCompleted(
  manager: MonitoringManager,
  sessionId: string,
  status: SessionStatus,
  duration: number,
  actionsTaken: number,
  bugsFound: number
): void {
  manager.getStore().recordTiming('playtesting_session_duration', duration, {
    status,
  });

  manager.getStore().incrementCounter('playtesting_sessions_completed_total', 1, {
    status,
  });

  manager.getStore().setGauge('playtesting_actions_per_session', actionsTaken, {
    session_id: sessionId,
  });

  manager.getStore().setGauge('playtesting_bugs_per_session', bugsFound, {
    session_id: sessionId,
  });

  manager.getStore().setGauge('playtesting_sessions_active', Math.max(0, getActiveSessions(manager) - 1));
}

// ============================================================================
// Agent Behavior Metrics
// ============================================================================()

/**
 * Track agent decision
 */
export function recordAgentDecision(
  manager: MonitoringManager,
  sessionId: string,
  decision: AgentDecision,
  processingTime: number
): void {
  manager.getStore().recordTiming('playtesting_agent_decision_duration', processingTime, {
    player_type: decision.playerType,
    action_type: decision.action.type,
  });

  manager.getStore().incrementCounter('playtesting_agent_decisions_total', 1, {
    player_type: decision.playerType,
    action_type: decision.action.type,
  });

  // Track action-specific metrics
  if (decision.action.type === ActionType.MOVEMENT) {
    manager.getStore().incrementCounter('playtesting_movements_total', 1, {
      player_type: decision.playerType,
    });
  } else if (decision.action.type === ActionType.INTERACTION) {
    manager.getStore().incrementCounter('playtesting_interactions_total', 1, {
      player_type: decision.playerType,
    });
  } else if (decision.action.type === ActionType.COMBAT) {
    manager.getStore().incrementCounter('playtesting_combat_actions_total', 1, {
      player_type: decision.playerType,
    });
  }
}

/**
 * Track agent error/deviation from expected behavior
 */
export function recordAgentAnomaly(
  manager: MonitoringManager,
  sessionId: string,
  playerType: PlayerType,
  anomalyType: 'stuck' | 'looping' | 'crash' | 'unexpected_behavior',
  description: string
): void {
  manager.getStore().incrementCounter('playtesting_agent_anomalies_total', 1, {
    player_type: playerType,
    anomaly_type: anomalyType,
  });

  manager.getStore().setGauge('playtesting_anomaly_detected', 1, {
    session_id: sessionId,
    anomaly_type: anomalyType,
  });
}

/**
 * Track skill level performance
 */
export function recordSkillLevelPerformance(
  manager: MonitoringManager,
  skillLevel: SkillLevel,
  taskCompleted: boolean,
  taskDifficulty: number,
  completionTime: number
): void {
  manager.getStore().recordTiming('playtesting_task_completion_duration', completionTime, {
    skill_level: skillLevel,
    success: taskCompleted.toString(),
  });

  manager.getStore().incrementCounter('playtesting_tasks_completed_total', 1, {
    skill_level: skillLevel,
    success: taskCompleted.toString(),
  });

  // Track effectiveness
  if (taskCompleted) {
    const effectiveness = taskDifficulty / completionTime;
    manager.getStore().setGauge('playtesting_agent_effectiveness', effectiveness, {
      skill_level: skillLevel,
    });
  }
}

// ============================================================================
// Bug Detection Metrics
// ============================================================================()

/**
 * Track bug detection
 */
export function recordBugDetected(
  manager: MonitoringManager,
  sessionId: string,
  bug: BugReport
): void {
  manager.getStore().incrementCounter('playtesting_bugs_detected_total', 1, {
    classification: bug.classification,
    severity: bug.severity,
  });

  manager.getStore().setGauge('playtesting_bug_severity', bug.severity === BugSeverity.CRITICAL ? 4 : bug.severity === BugSeverity.HIGH ? 3 : bug.severity === BugSeverity.MEDIUM ? 2 : 1, {
    classification: bug.classification,
  });

  // Track reproduction rate
  if (bug.reproducible) {
    manager.getStore().incrementCounter('playtesting_bugs_reproducible_total', 1, {
      classification: bug.classification,
    });
  }
}

/**
 * Track visual regression detection
 */
export function recordVisualRegression(
  manager: MonitoringManager,
  sessionId: string,
  assetId: string,
  severity: 'low' | 'medium' | 'high',
  confidence: number
): void {
  manager.getStore().incrementCounter('playtesting_visual_regressions_total', 1, {
    severity,
  });

  manager.getStore().setGauge('playtesting_visual_regression_confidence', confidence, {
    asset_id: assetId,
  });
}

/**
 * Track artifact detection
 */
export function recordArtifactDetected(
  manager: MonitoringManager,
  sessionId: string,
  artifactType: string,
  location: string,
  confidence: number
): void {
  manager.getStore().incrementCounter('playtesting_artifacts_detected_total', 1, {
    artifact_type: artifactType,
  });

  manager.getStore().setGauge('playtesting_artifact_confidence', confidence, {
    artifact_type: artifactType,
    location,
  });
}

/**
 * Track bug validation
 */
export function recordBugValidation(
  manager: MonitoringManager,
  bugId: string,
  validated: boolean,
  isFalsePositive: boolean,
  validationTime: number
): void {
  manager.getStore().recordTiming('playtesting_bug_validation_duration', validationTime, {
    validated: validated.toString(),
  });

  manager.getStore().incrementCounter('playtesting_bugs_validated_total', 1, {
    valid: validated.toString(),
    false_positive: isFalsePositive.toString(),
  });

  // Track false positive rate
  if (isFalsePositive) {
    manager.getStore().setGauge('playtesting_false_positive_rate', 1, {
      bug_id: bugId,
    });
  }
}

// ============================================================================
// Coverage Metrics
// ============================================================================()

/**
 * Track test coverage
 */
export function recordCoverageMetrics(
  manager: MonitoringManager,
  sessionId: string,
  coverage: {
    areasVisited: number;
    totalAreas: number;
    interactionsAttempted: number;
    totalInteractions: number;
    dialoguesTriggered: number;
    totalDialogues: number;
    questsCompleted: number;
    totalQuests: number;
  }
): void {
  // Calculate coverage percentages
  const areaCoverage = coverage.totalAreas > 0
    ? coverage.areasVisited / coverage.totalAreas
    : 0;
  const interactionCoverage = coverage.totalInteractions > 0
    ? coverage.interactionsAttempted / coverage.totalInteractions
    : 0;
  const dialogueCoverage = coverage.totalDialogues > 0
    ? coverage.dialoguesTriggered / coverage.totalDialogues
    : 0;
  const questCoverage = coverage.totalQuests > 0
    ? coverage.questsCompleted / coverage.totalQuests
    : 0;

  manager.getStore().setGauge('playtesting_area_coverage', areaCoverage, {
    session_id: sessionId,
  });

  manager.getStore().setGauge('playtesting_interaction_coverage', interactionCoverage, {
    session_id: sessionId,
  });

  manager.getStore().setGauge('playtesting_dialogue_coverage', dialogueCoverage, {
    session_id: sessionId,
  });

  manager.getStore().setGauge('playtesting_quest_coverage', questCoverage, {
    session_id: sessionId,
  });

  // Overall coverage
  const overallCoverage = (areaCoverage + interactionCoverage + dialogueCoverage + questCoverage) / 4;
  manager.getStore().setGauge('playtesting_overall_coverage', overallCoverage, {
    session_id: sessionId,
  });
}

/**
 * Track path exploration
 */
export function recordPathExplored(
  manager: MonitoringManager,
  sessionId: string,
  pathId: string,
  nodesVisited: number,
  duration: number
): void {
  manager.getStore().incrementCounter('playtesting_paths_explored_total', 1, {
    session_id: sessionId,
  });

  manager.getStore().setGauge('playtesting_path_nodes_visited', nodesVisited, {
    path_id: pathId,
  });

  manager.getStore().recordTiming('playtesting_path_exploration_duration', duration, {
    path_id: pathId,
  });
}

// ============================================================================
// Squad Metrics
// ============================================================================()

/**
 * Track squad coordination
 */
export function recordSquadCoordination(
  manager: MonitoringManager,
  squadId: string,
  agentsInSquad: number,
  coordinatedActions: number,
  conflicts: number
): void {
  const coordinationRate = agentsInSquad > 0 ? coordinatedActions / agentsInSquad : 0;

  manager.getStore().setGauge('playtesting_squad_coordination_rate', coordinationRate, {
    squad_id: squadId,
  });

  manager.getStore().setGauge('playtesting_squad_conflicts', conflicts, {
    squad_id: squadId,
  });
}

/**
 * Track multi-agent testing
 */
export function recordMultiAgentSession(
  manager: MonitoringManager,
  sessionId: string,
  agentTypes: PlayerType[],
  duration: number,
  interactionsBetweenAgents: number
): void {
  manager.getStore().recordTiming('playtesting_multi_agent_session_duration', duration, {
    agent_count: agentTypes.length.toString(),
  });

  manager.getStore().setGauge('playtesting_agent_interactions', interactionsBetweenAgents, {
    session_id: sessionId,
  });
}

// ============================================================================
// Performance Metrics
// ============================================================================()

/**
 * Track agent think time
 */
export function recordAgentThinkTime(
  manager: MonitoringManager,
  sessionId: string,
  playerType: PlayerType,
  thinkTime: number
): void {
  manager.getStore().recordTiming('playtesting_agent_think_duration', thinkTime, {
    player_type: playerType,
  });
}

/**
 * Track frame processing time
 */
export function recordFrameProcessingTime(
  manager: MonitoringManager,
  sessionId: string,
  frameNumber: number,
  processingTime: number
): void {
  manager.getStore().recordTiming('playtesting_frame_processing_duration', processingTime, {
    session_id: sessionId,
  });
}

/**
 * Track resource usage
 */
export function recordResourceUsage(
  manager: MonitoringManager,
  sessionId: string,
  cpuPercent: number,
  memoryMB: number,
  gpuPercent?: number
): void {
  manager.getStore().setGauge('playtesting_cpu_usage', cpuPercent, {
    session_id: sessionId,
  });

  manager.getStore().setGauge('playtesting_memory_usage_mb', memoryMB, {
    session_id: sessionId,
  });

  if (gpuPercent !== undefined) {
    manager.getStore().setGauge('playtesting_gpu_usage', gpuPercent, {
      session_id: sessionId,
    });
  }
}

// ============================================================================
// Metrics Helpers
// ============================================================================()

function getActiveSessions(manager: MonitoringManager): number {
  // Would be tracked from actual session state
  return 0;
}

// ============================================================================
// Health Checks
// ============================================================================()

export async function performHealthCheck(
  manager: MonitoringManager
): Promise<{
  status: 'healthy' | 'degraded' | 'unhealthy';
  checks: Record<string, { status: 'pass' | 'fail' | 'warn'; message?: string }>;
  metrics: Record<string, number>;
}> {
  const checks: Record<string, { status: 'pass' | 'fail' | 'warn'; message?: string }> = {};

  // Check active sessions
  const activeSessions = getActiveSessions(manager);
  if (activeSessions > 100) {
    checks.session_capacity = {
      status: 'warn',
      message: `High number of active sessions: ${activeSessions}`,
    };
  } else {
    checks.session_capacity = { status: 'pass' };
  }

  // Check error rate
  const errorRate = manager.getOverallErrorRate();
  if (errorRate > 0.1) {
    checks.error_rate = { status: 'fail', message: `High error rate: ${errorRate}` };
  } else if (errorRate > 0.05) {
    checks.error_rate = { status: 'warn', message: `Elevated error rate: ${errorRate}` };
  } else {
    checks.error_rate = { status: 'pass' };
  }

  // Determine overall status
  const hasFailures = Object.values(checks).some(c => c.status === 'fail');
  const hasWarnings = Object.values(checks).some(c => c.status === 'warn');

  const status = hasFailures ? 'unhealthy' : hasWarnings ? 'degraded' : 'healthy';

  return {
    status,
    checks,
    metrics: {
      active_sessions: activeSessions,
      error_rate: errorRate,
      avg_latency: manager.getAverageLatency(),
    },
  };
}

// ============================================================================
// Prometheus Metrics Export
// ============================================================================()

export function getPrometheusMetrics(manager: MonitoringManager): string {
  const baseMetrics = manager.getPrometheusMetrics();

  // Add playtesting specific metrics
  const additionalMetrics = [
    '# HELP playtesting_sessions_started_total Total playtesting sessions started',
    '# TYPE playtesting_sessions_started_total counter',
    '# HELP playtesting_sessions_active Current active playtesting sessions',
    '# TYPE playtesting_sessions_active gauge',
    '# HELP playtesting_session_duration Session duration in milliseconds',
    '# TYPE playtesting_session_duration histogram',
    '# HELP playtesting_agent_decisions_total Total agent decisions made',
    '# TYPE playtesting_agent_decisions_total counter',
    '# HELP playtesting_bugs_detected_total Total bugs detected',
    '# TYPE playtesting_bugs_detected_total counter',
    '# HELP playtesting_bug_severity Bug severity (1=low, 4=critical)',
    '# TYPE playtesting_bug_severity gauge',
    '# HELP playtesting_visual_regressions_total Total visual regressions detected',
    '# TYPE playtesting_visual_regressions_total counter',
    '# HELP playtesting_artifacts_detected_total Total artifacts detected',
    '# TYPE playtesting_artifacts_detected_total counter',
    '# HELP playtesting_area_coverage Area coverage ratio (0-1)',
    '# TYPE playtesting_area_coverage gauge',
    '# HELP playtesting_overall_coverage Overall test coverage (0-1)',
    '# TYPE playtesting_overall_coverage gauge',
    '# HELP playtesting_agent_think_duration Agent think time in milliseconds',
    '# TYPE playtesting_agent_think_duration histogram',
    '# HELP playtesting_cpu_usage CPU usage percentage',
    '# TYPE playtesting_cpu_usage gauge',
    '# HELP playtesting_memory_usage_mb Memory usage in MB',
    '# TYPE playtesting_memory_usage_mb gauge',
  ];

  return baseMetrics + '\n' + additionalMetrics.join('\n');
}

// ============================================================================
// Types Import
// ============================================================================()

import type { Env } from './types.js';
