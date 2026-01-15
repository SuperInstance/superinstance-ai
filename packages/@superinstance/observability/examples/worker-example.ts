/**
 * Complete Worker Example with Observability
 *
 * This example shows how to integrate observability into a Cloudflare Worker
 * with distributed tracing, structured logging, and metrics collection.
 */

import { initObservability, setRequestContext, setResponseHeaders } from '../src/observability';
import { traceAgentExecution } from '../src/observability';
import type { Env } from './types';

// ============================================================================
// Worker Initialization
// ============================================================================

let observability: ReturnType<typeof initObservability>;

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    // Initialize observability on first request
    if (!observability) {
      observability = initObservability(env);
    }

    const { tracer, logger, metrics } = observability;

    // Set correlation context
    const { correlationId } = setRequestContext(request, env);

    // Create root span for request
    const url = new URL(request.url);
    const startTime = Date.now();

    const span = tracer.startSpan(`HTTP ${request.method} ${url.pathname}`, {
      'http.method': request.method,
      'http.url': request.url,
      'http.route': url.pathname,
      'http.scheme': url.protocol.replace(':', ''),
      'http.host': url.host,
      'http.user_agent': request.headers.get('user-agent') || undefined,
      'http.remote_addr': request.headers.get('cf-connecting-ip') ||
                        request.headers.get('x-forwarded-for') || undefined,
    });

    try {
      // Log request start
      logger.info('Request received', {
        'http.method': request.method,
        'http.url': request.url,
        'correlation.id': correlationId,
      });

      // Route request
      const response = await routeRequest(request, env, ctx, span);

      // Calculate duration
      const duration = Date.now() - startTime;

      // Update span
      span.setAttributes({
        'http.status_code': response.status,
        'http.duration_ms': duration,
      });

      // Set span status
      if (response.status >= 400) {
        span.setStatus({
          code: 2, // ERROR
          description: `HTTP ${response.status}`,
        });
      } else {
        span.setStatus({ code: 1 }); // OK
      }

      // Log response
      logger.logResponse(request.method, url.pathname, response.status, duration);

      // Record metrics
      metrics.recordHttpRequest(request.method, url.pathname, response.status);
      metrics.recordHttpDuration(request.method, url.pathname, duration);

      // Add headers
      response.headers.set('X-Server-Timing', `total;dur=${duration}`);
      response.headers.set('X-Trace-Id', span.spanContext().traceId);
      response.headers.set('X-Span-Id', span.spanContext().spanId);
      response.headers.set('X-Correlation-Id', correlationId);

      return response;

    } catch (error) {
      const duration = Date.now() - startTime;

      // Record exception
      span.recordException(error as Error);
      span.setStatus({
        code: 2,
        description: (error as Error).message,
      });

      // Log error
      logger.error('Request failed', error, {
        'http.method': request.method,
        'http.url': request.url,
        'duration_ms': duration,
      });

      // Record error metrics
      metrics.increment('http_errors_total', 1, {
        'http.method': request.method,
        'http.route': url.pathname,
        'error.type': error instanceof Error ? error.name : 'unknown',
      });

      metrics.recordHttpDuration(request.method, url.pathname, duration);

      // Return error response
      return new Response('Internal Server Error', {
        status: 500,
        headers: {
          'Content-Type': 'text/plain',
          'X-Trace-Id': span.spanContext().traceId,
          'X-Correlation-Id': correlationId,
        },
      });

    } finally {
      span.end();
    }
  },
};

// ============================================================================
// Request Routing
// ============================================================================

async function routeRequest(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
  span: any
): Promise<Response> {
  const { tracer, logger } = observability!;
  const url = new URL(request.url);
  const path = url.pathname;

  // Route based on path
  if (path === '/api/health') {
    return handleHealthCheck(request, env);
  }

  if (path.startsWith('/api/agents')) {
    return handleAgentsRequest(request, env, span);
  }

  if (path.startsWith('/api/workflows')) {
    return handleWorkflowsRequest(request, env, span);
  }

  // Return 404 for unknown routes
  return new Response('Not Found', { status: 404 });
}

// ============================================================================
// Health Check Handler
// ============================================================================

async function handleHealthCheck(request: Request, env: Env): Promise<Response> {
  const { logger } = observability!;

  logger.debug('Health check requested');

  return new Response(JSON.stringify({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'my-worker',
  }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

// ============================================================================
// Agents Handler
// ============================================================================

async function handleAgentsRequest(
  request: Request,
  env: Env,
  parentSpan: any
): Promise<Response> {
  const { tracer, logger, metrics } = observability!;

  const url = new URL(request.url);
  const agentId = url.pathname.split('/')[3];

  if (request.method === 'GET' && agentId) {
    // Trace agent execution
    const result = await traceAgentExecution(
      'code-agent',
      agentId,
      'execute-task',
      async (span) => {
        // Add custom attributes
        span.setAttribute('agent.task.type', 'code-generation');
        span.setAttribute('agent.task.complexity', 'high');

        logger.info('Executing agent task', {
          'agent.id': agentId,
          'agent.task': 'execute-task',
        });

        // Simulate agent work
        await new Promise(resolve => setTimeout(resolve, 100));

        // Record task metrics
        metrics.increment('agent_tasks_completed', 1, {
          'agent.type': 'code-agent',
          'task.type': 'code-generation',
        });

        return {
          agentId,
          status: 'completed',
          result: 'Task completed successfully',
        };
      },
      {
        sessionId: request.headers.get('x-session-id') || undefined,
        userId: request.headers.get('x-user-id') || undefined,
      }
    );

    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (request.method === 'POST') {
    const body = await request.json();

    // Create child span for agent creation
    const childSpan = tracer.startChildSpan('agent.create', parentSpan, {
      'agent.type': body.type,
      'agent.name': body.name,
    });

    try {
      logger.info('Creating agent', {
        'agent.type': body.type,
        'agent.name': body.name,
      });

      // Simulate agent creation
      await new Promise(resolve => setTimeout(resolve, 50));

      metrics.increment('agents_created_total', 1, {
        'agent.type': body.type,
      });

      const result = {
        agentId: `agent-${Date.now()}`,
        ...body,
        createdAt: new Date().toISOString(),
      };

      childSpan.setStatus({ code: 1 });

      return new Response(JSON.stringify(result), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });

    } catch (error) {
      childSpan.recordException(error as Error);
      childSpan.setStatus({
        code: 2,
        description: (error as Error).message,
      });
      throw error;
    } finally {
      childSpan.end();
    }
  }

  return new Response('Method Not Allowed', { status: 405 });
}

// ============================================================================
// Workflows Handler
// ============================================================================

async function handleWorkflowsRequest(
  request: Request,
  env: Env,
  parentSpan: any
): Promise<Response> {
  const { tracer, logger } = observability!;

  if (request.method === 'POST') {
    const body = await request.json();

    // Create span for workflow execution
    const workflowSpan = tracer.startChildSpan('workflow.execute', parentSpan, {
      'workflow.name': body.name,
      'workflow.steps': body.steps?.length || 0,
    });

    try {
      logger.info('Starting workflow execution', {
        'workflow.name': body.name,
        'workflow.steps': body.steps?.length,
      });

      const results = [];

      // Execute workflow steps
      for (let i = 0; i < (body.steps?.length || 0); i++) {
        const step = body.steps[i];

        // Create child span for each step
        const stepSpan = tracer.startChildSpan(
          `workflow.step.${step.name}`,
          workflowSpan,
          {
            'workflow.step.name': step.name,
            'workflow.step.number': i + 1,
          }
        );

        try {
          logger.debug('Executing workflow step', {
            'workflow.name': body.name,
            'step.name': step.name,
            'step.number': i + 1,
          });

          // Simulate step execution
          await new Promise(resolve => setTimeout(resolve, 50));

          results.push({
            step: step.name,
            status: 'completed',
            result: `Step ${i + 1} completed`,
          });

          stepSpan.setStatus({ code: 1 });

        } catch (error) {
          stepSpan.recordException(error as Error);
          stepSpan.setStatus({ code: 2 });
          results.push({
            step: step.name,
            status: 'failed',
            error: (error as Error).message,
          });
        } finally {
          stepSpan.end();
        }
      }

      workflowSpan.setStatus({ code: 1 });

      const result = {
        workflowId: `workflow-${Date.now()}`,
        name: body.name,
        status: 'completed',
        results,
        completedAt: new Date().toISOString(),
      };

      logger.info('Workflow execution complete', {
        'workflow.name': body.name,
        'workflow.id': result.workflowId,
      });

      return new Response(JSON.stringify(result), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });

    } catch (error) {
      workflowSpan.recordException(error as Error);
      workflowSpan.setStatus({ code: 2 });
      throw error;
    } finally {
      workflowSpan.end();
    }
  }

  return new Response('Method Not Allowed', { status: 405 });
}
