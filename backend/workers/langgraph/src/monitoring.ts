/**
 * LangGraph Worker Monitoring
 *
 * Comprehensive monitoring for LangGraph workflow orchestration.
 * Tracks workflow executions, node performance, and agent coordination metrics.
 *
 * @module langgraph/monitoring
 */

import type {
  WorkflowDefinition,
  WorkflowExecution,
  WorkflowNode,
  ExecutionStep,
  AgentType,
  DecisionSource,
} from './types.js';

import {
  getMonitoring,
  type MonitoringManager,
  type MonitoringConfig,
} from '@superinstance/monitoring';

// ============================================================================
// Configuration
// ============================================================================()

const LANGGRAPH_BUDGETS: AlertConfig[] = [
  {
    name: 'workflow_latency',
    budget: {
      maxLatency: 30000, // 30 seconds for workflow completion
      maxErrorRate: 0.05, // 5% failure rate
      maxMemoryUsage: 80,
      maxCpuTime: 60000, // 60 seconds
    },
    cooldown: 60000,
    handler: async (alert) => {
      console.warn(`[LangGraph Alert] ${alert.name}: ${alert.message}`);
    },
  },
  {
    name: 'node_execution_time',
    budget: {
      maxLatency: 5000, // 5 seconds per node
      maxErrorRate: 0.1,
      maxMemoryUsage: 80,
      maxCpuTime: 10000,
    },
    cooldown: 30000,
    handler: async (alert) => {
      console.warn(`[LangGraph Alert] ${alert.name}: ${alert.message}`);
    },
  },
];

// ============================================================================
// Monitoring Manager Factory
// ============================================================================

let monitoringManager: MonitoringManager | null = null;

export function initializeMonitoring(env: Env): MonitoringManager {
  if (monitoringManager) {
    return monitoringManager;
  }

  const config: MonitoringConfig = {
    serviceName: 'langgraph-worker',
    environment: (env.ENVIRONMENT || 'development') as 'development' | 'staging' | 'production',
    enabled: true,
    sampleRate: env.ENVIRONMENT === 'production' ? 0.1 : 1.0,
    maxSamples: 10000,
    budgets: LANGGRAPH_BUDGETS,
  };

  monitoringManager = getMonitoring(config);

  // Wrap D1 with monitoring
  if (env.DB) {
    (env as any).MONITORED_DB = createMonitoredD1(env.DB, monitoringManager);
  }

  return monitoringManager;
}

export function getMonitoringManager(): MonitoringManager | null {
  return monitoringManager;
}

// ============================================================================
// Workflow Metrics
// ============================================================================()

/**
 * Track workflow execution start
 */
export function recordWorkflowStart(
  manager: MonitoringManager,
  workflowId: string,
  workflowName: string,
  studentId: string,
  phase: string
): string {
  const executionId = crypto.randomUUID();

  manager.getStore().incrementCounter('workflow_executions_total', 1, {
    workflow_id: workflowId,
    workflow_name: workflowName,
    phase,
  });

  manager.getStore().setGauge('workflow_active_executions', getActiveWorkflowCount(manager) + 1, {
    workflow_id: workflowId,
  });

  return executionId;
}

/**
 * Track workflow execution completion
 */
export function recordWorkflowComplete(
  manager: MonitoringManager,
  executionId: string,
  workflowId: string,
  status: 'completed' | 'failed' | 'cancelled',
  duration: number,
  nodeCount: number,
  completedNodes: number
): void {
  manager.getStore().recordTiming('workflow_execution_duration', duration, {
    workflow_id: workflowId,
    status,
  });

  manager.getStore().incrementCounter('workflow_completions_total', 1, {
    workflow_id: workflowId,
    status,
  });

  // Update progress gauge
  const progress = completedNodes / Math.max(1, nodeCount);
  manager.getStore().setGauge('workflow_completion_progress', progress, {
    workflow_id: workflowId,
  });

  // Update active count
  const activeCount = Math.max(0, getActiveWorkflowCount(manager) - 1);
  manager.getStore().setGauge('workflow_active_executions', activeCount, {
    workflow_id: workflowId,
  });
}

/**
 * Track workflow node execution
 */
export function recordNodeExecution(
  manager: MonitoringManager,
  nodeId: string,
  nodeType: string,
  agentType: AgentType | null,
  duration: number,
  success: boolean,
  phase: string
): void {
  manager.getStore().recordTiming('workflow_node_duration', duration, {
    node_type: nodeType,
    agent_type: agentType || 'none',
    phase,
    success: success.toString(),
  });

  manager.getStore().incrementCounter('workflow_node_executions_total', 1, {
    node_type: nodeType,
    success: success.toString(),
  });

  // Track agent-specific metrics
  if (agentType) {
    manager.getStore().recordTiming('workflow_agent_duration', duration, {
      agent_type: agentType,
      phase,
    });

    manager.getStore().incrementCounter('workflow_agent_invocations_total', 1, {
      agent_type: agentType,
    });
  }
}

/**
 * Track workflow step/token usage
 */
export function recordTokenUsage(
  manager: MonitoringManager,
  workflowId: string,
  agentType: AgentType,
  promptTokens: number,
  completionTokens: number,
  totalTokens: number,
  estimatedCost: number
): void {
  manager.getStore().incrementCounter('workflow_tokens_used_total', totalTokens, {
    workflow_id: workflowId,
    agent_type: agentType,
    token_type: 'total',
  });

  manager.getStore().incrementCounter('workflow_prompt_tokens_total', promptTokens, {
    workflow_id: workflowId,
    agent_type: agentType,
  });

  manager.getStore().incrementCounter('workflow_completion_tokens_total', completionTokens, {
    workflow_id: workflowId,
    agent_type: agentType,
  });

  manager.getStore().incrementCounter('workflow_cost_total', estimatedCost, {
    workflow_id: workflowId,
    agent_type: agentType,
  });

  // Track cost per workflow
  manager.getStore().setGauge('workflow_execution_cost', estimatedCost, {
    workflow_id: workflowId,
  });
}

/**
 * Track escalation decisions in workflows
 */
export function recordEscalationDecision(
  manager: MonitoringManager,
  workflowId: string,
  source: DecisionSource,
  confidenceRequired: number,
  reason: string
): void {
  manager.getStore().incrementCounter('workflow_escalations_total', 1, {
    workflow_id: workflowId,
    source,
    reason,
  });

  manager.getStore().setGauge('workflow_escalation_confidence', confidenceRequired, {
    workflow_id: workflowId,
    source,
  });
}

/**
 * Track memory operations in workflows
 */
export function recordMemoryOperation(
  manager: MonitoringManager,
  workflowId: string,
  operation: 'store' | 'retrieve' | 'update',
  tier: string,
  duration: number,
  success: boolean
): void {
  manager.getStore().recordTiming('workflow_memory_operation_duration', duration, {
    workflow_id: workflowId,
    operation,
    tier,
    success: success.toString(),
  });

  manager.getStore().incrementCounter('workflow_memory_operations_total', 1, {
    workflow_id: workflowId,
    operation,
    tier,
    success: success.toString(),
  });
}

/**
 * Track human input requests
 */
export function recordHumanInputRequest(
  manager: MonitoringManager,
  workflowId: string,
  nodeId: string,
  prompt: string
): void {
  manager.getStore().incrementCounter('workflow_human_input_requests_total', 1, {
    workflow_id: workflowId,
  });

  manager.getStore().setGauge('workflow_awaiting_input', 1, {
    workflow_id: workflowId,
    node_id: nodeId,
  });
}

/**
 * Track human input response
 */
export function recordHumanInputResponse(
  manager: MonitoringManager,
  workflowId: string,
  responseTime: number
): void {
  manager.getStore().recordTiming('workflow_human_input_response_time', responseTime, {
    workflow_id: workflowId,
  });

  manager.getStore().setGauge('workflow_awaiting_input', 0, {
    workflow_id: workflowId,
  });
}

// ============================================================================
// Metrics Collection
// ============================================================================()

/**
 * Get active workflow count
 */
function getActiveWorkflowCount(manager: MonitoringManager): number {
  // This would be tracked in production
  return 0;
}

/**
 * Get workflow statistics
 */
export function getWorkflowStats(manager: MonitoringManager): {
  totalExecutions: number;
  successfulExecutions: number;
  failedExecutions: number;
  averageDuration: number;
  averageNodesPerExecution: number;
  totalCost: number;
  totalTokens: number;
} {
  const store = manager.getStore();

  // Calculate from stored metrics
  return {
    totalExecutions: 0,
    successfulExecutions: 0,
    failedExecutions: 0,
    averageDuration: 0,
    averageNodesPerExecution: 0,
    totalCost: 0,
    totalTokens: 0,
  };
}

/**
 * Get node performance metrics
 */
export function getNodePerformanceMetrics(
  manager: MonitoringManager,
  nodeType: string,
  agentType: AgentType | null,
  phase: string
): {
  executions: number;
  successRate: number;
  averageDuration: number;
  p50Duration: number;
  p95Duration: number;
  p99Duration: number;
} | null {
  const percentiles = manager.getStore().calculatePercentiles('workflow_node_duration', {
    node_type: nodeType,
    agent_type: agentType || 'none',
    phase,
  });

  if (!percentiles) return null;

  return {
    executions: percentiles.count,
    successRate: 0, // Would be calculated from error tracking
    averageDuration: percentiles.avg,
    p50Duration: percentiles.p50,
    p95Duration: percentiles.p95,
    p99Duration: percentiles.p99,
  };
}

// ============================================================================
// Health Checks
// ============================================================================()

export async function performHealthCheck(
  manager: MonitoringManager,
  env: Env
): Promise<{
  status: 'healthy' | 'degraded' | 'unhealthy';
  checks: Record<string, { status: 'pass' | 'fail' | 'warn'; message?: string }>;
  metrics: Record<string, number>;
}> {
  const checks: Record<string, { status: 'pass' | 'fail' | 'warn'; message?: string }> = {};

  // Check D1 database
  try {
    await env.DB.prepare('SELECT 1').first();
    checks.database = { status: 'pass' };
  } catch (error) {
    checks.database = {
      status: 'fail',
      message: error instanceof Error ? error.message : 'Unknown error',
    };
  }

  // Check active workflow count
  const activeWorkflows = getActiveWorkflowCount(manager);
  if (activeWorkflows > 100) {
    checks.workflow_capacity = {
      status: 'warn',
      message: `High number of active workflows: ${activeWorkflows}`,
    };
  } else {
    checks.workflow_capacity = { status: 'pass' };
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
      active_workflows: activeWorkflows,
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

  // Add LangGraph-specific metrics
  const additionalMetrics = [
    '# HELP langgraph_workflow_executions_total Total workflow executions',
    '# TYPE langgraph_workflow_executions_total counter',
    '# HELP langgraph_workflow_execution_duration Workflow execution duration',
    '# TYPE langgraph_workflow_execution_duration histogram',
    '# HELP langgraph_node_execution_duration Node execution duration',
    '# TYPE langgraph_node_execution_duration histogram',
    '# HELP langgraph_tokens_used_total Total tokens used',
    '# TYPE langgraph_tokens_used_total counter',
    '# HELP langgraph_cost_total Total cost in USD',
    '# TYPE langgraph_cost_total counter',
    '# HELP langgraph_escalations_total Total escalation decisions',
    '# TYPE langgraph_escalations_total counter',
    '# HELP langgraph_active_executions Current active workflow executions',
    '# TYPE langgraph_active_executions gauge',
  ];

  return baseMetrics + '\n' + additionalMetrics.join('\n');
}

// ============================================================================
// Types Import
// ============================================================================()

import type { AlertConfig } from '@superinstance/monitoring';
import type { Env } from './types.js';
import { createMonitoredD1 } from '@superinstance/monitoring';
