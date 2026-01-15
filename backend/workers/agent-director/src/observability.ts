/**
 * Observability Integration for Agent Director Worker
 *
 * Provides distributed tracing, structured logging, and metrics
 * for the agent orchestration service.
 */

import { createObservability } from '@superinstance/observability';
import type { ObservabilityConfig } from '@superinstance/observability';
import type { Env } from './types';

// ============================================================================
// Observability Instance
// ============================================================================

let observability: ReturnType<typeof createObservability> | null = null;

/**
 * Initialize observability for agent director worker
 */
export function initObservability(env: Env) {
  if (observability) {
    return observability;
  }

  const config: ObservabilityConfig = {
    service: {
      name: 'agent-director-worker',
      version: '1.0.0',
      environment: (env as any).ENVIRONMENT || 'development',
      instanceId: (env as any).INSTANCE_ID || 'agent-director-1',
      namespace: 'superinstance',
    },
    tracing: {
      enabled: true,
      sampleRate: 1.0,
      exporter: 'console',
    },
    logging: {
      level: 'info',
      format: 'json',
      includeTraceContext: true,
      includeCorrelationContext: true,
      redactionFields: ['apiKey', 'token', 'secret', 'password'],
    },
    metrics: {
      enabled: true,
      exporter: 'console',
      defaultDimensions: {
        'service.name': 'agent-director-worker',
      },
    },
  };

  observability = createObservability(config.service, config);

  return observability;
}

/**
 * Get observability instance
 */
export function getObservability() {
  if (!observability) {
    throw new Error('Observability not initialized. Call initObservability first.');
  }

  return observability;
}

// ============================================================================
// Agent Orchestration Tracing
// ============================================================================

/**
 * Trace agent orchestration
 */
export async function traceAgentOrchestration<T>(
  orchestrationType: string,
  agents: string[],
  fn: (span: any) => Promise<T>,
  attributes?: {
    sessionId?: string;
    userId?: string;
    projectId?: string;
    workflowId?: string;
  }
): Promise<T> {
  const { tracer, logger, metrics } = getObservability();

  const startTime = Date.now();

  try {
    logger.info(`Starting agent orchestration: ${orchestrationType}`, {
      'orchestration.type': orchestrationType,
      'agents.count': agents.length,
      'agents.list': agents.join(','),
      ...attributes,
    });

    // Record orchestration start metric
    metrics.increment('agent_orchestrations_total', 1, {
      'orchestration.type': orchestrationType,
      'agents.count': String(agents.length),
    });

    const result = await tracer.withSpan(
      `agent.orchestration.${orchestrationType}`,
      async (span) => {
        span.setAttributes({
          'orchestration.type': orchestrationType,
          'agents.count': agents.length,
          'agents.list': agents.join(','),
          ...(attributes?.sessionId && { 'app.session.id': attributes.sessionId }),
          ...(attributes?.userId && { 'app.user.id': attributes.userId }),
          ...(attributes?.projectId && { 'app.project.id': attributes.projectId }),
          ...(attributes?.workflowId && { 'workflow.id': attributes.workflowId }),
        });

        return await fn(span);
      }
    );

    const duration = Date.now() - startTime;

    // Record success metrics
    metrics.recordDuration('agent_orchestration_duration_ms', duration, {
      'orchestration.type': orchestrationType,
      'status': 'success',
    });

    logger.info(`Agent orchestration complete: ${orchestrationType}`, {
      'orchestration.type': orchestrationType,
      'duration_ms': duration,
      ...attributes,
    });

    return result;
  } catch (error) {
    const duration = Date.now() - startTime;

    logger.error(`Agent orchestration failed: ${orchestrationType}`, error, {
      'orchestration.type': orchestrationType,
      'duration_ms': duration,
      ...attributes,
    });

    // Record failure metrics
    metrics.increment('agent_orchestration_errors_total', 1, {
      'orchestration.type': orchestrationType,
      'error.type': error instanceof Error ? error.name : 'unknown',
    });

    metrics.recordDuration('agent_orchestration_duration_ms', duration, {
      'orchestration.type': orchestrationType,
      'status': 'error',
    });

    throw error;
  }
}

/**
 * Trace individual agent execution
 */
export async function traceAgentExecution<T>(
  agentType: string,
  agentId: string,
  task: string,
  fn: (span: any) => Promise<T>,
  attributes?: Record<string, unknown>
): Promise<T> {
  const { tracer, logger, metrics } = getObservability();

  const startTime = Date.now();

  try {
    logger.debug(`Executing agent: ${agentType}`, {
      'agent.type': agentType,
      'agent.id': agentId,
      'agent.task': task,
      ...attributes,
    });

    metrics.increment('agent_executions_total', 1, {
      'agent.type': agentType,
      'agent.task': task,
    });

    const result = await tracer.traceAgentAction(
      agentType,
      task,
      async (span) => {
        span.setAttributes({
          'agent.id': agentId,
          'agent.task': task,
          ...attributes,
        });

        return await fn(span);
      },
      attributes
    );

    const duration = Date.now() - startTime;

    metrics.recordDuration('agent_execution_duration_ms', duration, {
      'agent.type': agentType,
      'status': 'success',
    });

    logger.debug(`Agent execution complete: ${agentType}`, {
      'agent.type': agentType,
      'agent.id': agentId,
      'duration_ms': duration,
    });

    return result;
  } catch (error) {
    const duration = Date.now() - startTime;

    logger.error(`Agent execution failed: ${agentType}`, error, {
      'agent.type': agentType,
      'agent.id': agentId,
      'agent.task': task,
    });

    metrics.increment('agent_execution_errors_total', 1, {
      'agent.type': agentType,
      'error.type': error instanceof Error ? error.name : 'unknown',
    });

    metrics.recordDuration('agent_execution_duration_ms', duration, {
      'agent.type': agentType,
      'status': 'error',
    });

    throw error;
  }
}

/**
 * Trace agent communication
 */
export async function traceAgentCommunication<T>(
  fromAgent: string,
  toAgent: string,
  messageType: string,
  fn: (span: any) => Promise<T>,
  attributes?: Record<string, unknown>
): Promise<T> {
  const { tracer, logger, metrics } = getObservability();

  logger.trace(`Agent communication: ${fromAgent} -> ${toAgent}`, {
    'communication.from': fromAgent,
    'communication.to': toAgent,
    'communication.type': messageType,
    ...attributes,
  });

  metrics.increment('agent_communications_total', 1, {
    'communication.from': fromAgent,
    'communication.to': toAgent,
    'communication.type': messageType,
  });

  return tracer.trace(
    `agent.communication.${messageType}`,
    async (span) => {
      span.setAttributes({
        'communication.from': fromAgent,
        'communication.to': toAgent,
        'communication.type': messageType,
        ...attributes,
      });

      return await fn(span);
    }
  );
}

// ============================================================================
// Workflow Tracing
// ============================================================================

/**
 * Trace workflow execution
 */
export async function traceWorkflowExecution<T>(
  workflowId: string,
  workflowName: string,
  steps: number,
  fn: (span: any) => Promise<T>,
  attributes?: Record<string, unknown>
): Promise<T> {
  const { tracer, logger, metrics } = getObservability();

  const startTime = Date.now();

  try {
    logger.info(`Starting workflow: ${workflowName}`, {
      'workflow.id': workflowId,
      'workflow.name': workflowName,
      'workflow.steps': steps,
      ...attributes,
    });

    metrics.increment('workflow_executions_total', 1, {
      'workflow.name': workflowName,
      'workflow.steps': String(steps),
    });

    const result = await tracer.withSpan(
      `workflow.${workflowName}`,
      async (span) => {
        span.setAttributes({
          'workflow.id': workflowId,
          'workflow.name': workflowName,
          'workflow.steps': steps,
          ...attributes,
        });

        return await fn(span);
      }
    );

    const duration = Date.now() - startTime;

    metrics.recordDuration('workflow_execution_duration_ms', duration, {
      'workflow.name': workflowName,
      'status': 'success',
    });

    logger.info(`Workflow complete: ${workflowName}`, {
      'workflow.id': workflowId,
      'workflow.name': workflowName,
      'duration_ms': duration,
    });

    return result;
  } catch (error) {
    const duration = Date.now() - startTime;

    logger.error(`Workflow failed: ${workflowName}`, error, {
      'workflow.id': workflowId,
      'workflow.name': workflowName,
    });

    metrics.increment('workflow_errors_total', 1, {
      'workflow.name': workflowName,
      'error.type': error instanceof Error ? error.name : 'unknown',
    });

    throw error;
  }
}

/**
 * Trace workflow step
 */
export async function traceWorkflowStep<T>(
  workflowId: string,
  stepName: string,
  stepNumber: number,
  fn: (span: any) => Promise<T>,
  attributes?: Record<string, unknown>
): Promise<T> {
  const { tracer, logger } = getObservability();

  logger.debug(`Workflow step: ${stepName}`, {
    'workflow.id': workflowId,
    'step.name': stepName,
    'step.number': stepNumber,
    ...attributes,
  });

  return tracer.trace(
    `workflow.step.${stepName}`,
    async (span) => {
      span.setAttributes({
        'workflow.id': workflowId,
        'step.name': stepName,
        'step.number': stepNumber,
        ...attributes,
      });

      return await fn(span);
    }
  );
}

// ============================================================================
// Agent Coordination Metrics
// ============================================================================

/**
 * Record agent coordination metrics
 */
export function recordAgentCoordinationMetrics(
  coordinationType: 'parallel' | 'sequential' | 'hierarchical',
  agentCount: number,
  successCount: number,
  failureCount: number,
  duration: number
) {
  const { metrics } = getObservability();

  metrics.setGauge('active_agents', agentCount, {
    'coordination.type': coordinationType,
  });

  metrics.increment('agent_tasks_total', successCount + failureCount, {
    'coordination.type': coordinationType,
    'task.status': 'completed',
  });

  metrics.increment('agent_tasks_total', failureCount, {
    'coordination.type': coordinationType,
    'task.status': 'failed',
  });

  metrics.recordDuration('agent_coordination_duration_ms', duration, {
    'coordination.type': coordinationType,
  });
}

/**
 * Record agent pool metrics
 */
export function recordAgentPoolMetrics(
  poolSize: number,
  activeAgents: number,
  idleAgents: number,
  queueLength: number
) {
  const { metrics } = getObservability();

  metrics.setGauge('agent_pool_size', poolSize);
  metrics.setGauge('agent_pool_active', activeAgents);
  metrics.setGauge('agent_pool_idle', idleAgents);
  metrics.setGauge('agent_pool_queue_length', queueLength);
}

// ============================================================================
// Request Context
// ============================================================================

/**
 * Extract and set correlation context from request
 */
export function setRequestContext(request: Request, env: Env) {
  const { logger } = getObservability();

  const correlationId = request.headers.get('x-correlation-id') ||
                       request.headers.get('x-request-id') ||
                       `corr_${Date.now()}`;
  const sessionId = request.headers.get('x-session-id') || undefined;
  const userId = request.headers.get('x-user-id') || undefined;
  const projectId = request.headers.get('x-project-id') || undefined;
  const workflowId = request.headers.get('x-workflow-id') || undefined;

  logger.setCorrelationContext({
    correlationId,
    sessionId,
    userId,
    projectId,
    requestId: request.headers.get('x-request-id') || undefined,
  });

  return { correlationId, sessionId, userId, projectId, workflowId };
}

/**
 * Add observability headers to response
 */
export function setResponseHeaders(response: Response, request: Request): Response {
  const { tracer } = getObservability();
  const traceContext = tracer.getTraceContext();

  response.headers.set('X-Trace-Id', traceContext.traceId);
  response.headers.set('X-Span-Id', traceContext.spanId);
  response.headers.set('X-Correlation-Id',
    request.headers.get('x-correlation-id') || traceContext.traceId);

  return response;
}
