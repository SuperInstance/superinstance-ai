/**
 * SuperInstance.AI - Agent Director Worker (DI Refactored)
 *
 * Cloudflare Worker for multi-agent orchestration with dependency injection.
 * This refactored version uses the DI container for loose coupling.
 */

import type {
  ISecurityService,
  ILoggingService,
  IConfigService,
  IValidationService,
} from '@superinstance/di';
import {
  Injectable,
  inject,
  Scope,
} from '@superinstance/di';
import type { Router } from 'itty-router';
import type {
  AgentType,
  AgentState,
  AgentTask,
  TaskResult,
  DirectorCommand,
  CommunicationLogEntry,
  PerformanceMetrics,
  DEFAULT_AGENTS,
} from '../../../studylog-github/apps/theia-ide/extensions/si-agent-director/src/common';

// ============================================================================
// Worker Environment
// ============================================================================

export interface Env {
  AGENTS: KVNamespace;
  TASKS: KVNamespace;
  LOG: KVNamespace;
  METRICS: KVNamespace;
  WEBHOOK_URL?: string;
}

interface AgentStateData extends AgentState {
  lastSync: number;
}

interface TaskQueue {
  pending: AgentTask[];
  active: Map<string, AgentTask>;
  completed: TaskResult[];
}

// ============================================================================
// Agent Service (Business Logic)
// ============================================================================

/**
 * Agent management service - contains the business logic
 * separated from HTTP handling for better testability
 */
@Injectable()
export class AgentService {
  constructor(
    @inject('ILoggingService') private readonly logger: ILoggingService,
    @inject('IConfigService') private readonly config: IConfigService
  ) {}

  async getAllAgents(env: Env): Promise<AgentState[]> {
    this.logger.debug('Getting all agents');

    const agents: AgentState[] = [];

    // Use injected config or default for agent types
    const agentTypes: AgentType[] = ['director', 'captain', 'teacher', 'builder', 'tester'];

    for (const agentType of agentTypes) {
      const state = await this.getAgentState(env, agentType);
      agents.push(state);
    }

    return agents;
  }

  async getAgent(env: Env, agentType: AgentType): Promise<AgentState> {
    this.logger.debug('Getting agent', { agentType });
    return this.getAgentState(env, agentType);
  }

  async updateAgent(
    env: Env,
    agentType: AgentType,
    updates: Partial<AgentState>
  ): Promise<AgentState> {
    this.logger.info('Updating agent', { agentType, updates });

    const current = await this.getAgentState(env, agentType);
    const updated: AgentState = {
      ...current,
      ...updates,
      lastActivity: Date.now(),
    };

    await this.saveAgentState(env, updated);
    return updated;
  }

  async executeTask(env: Env, task: AgentTask): Promise<TaskResult> {
    this.logger.info('Executing agent task', { taskId: task.id, target: task.target });

    const startTime = Date.now();

    // Update agent status
    const agent = await this.getAgentState(env, task.target);
    agent.status = 'thinking';
    agent.currentTask = task.id;
    await this.saveAgentState(env, agent);

    try {
      // Execute the task (in production, this would call actual AI agent)
      const result = await this.performAgentTask(env, task);

      // Update agent status back to idle
      agent.status = 'idle';
      agent.lastActivity = Date.now();
      await this.saveAgentState(env, agent);

      // Update metrics
      await this.updateMetrics(env, task.target, {
        success: result.success,
        duration: Date.now() - startTime,
      });

      this.logger.info('Task completed', { taskId: task.id, success: result.success });
      return result;
    } catch (error) {
      this.logger.error('Task execution failed', error as Error, { taskId: task.id });

      agent.status = 'error';
      await this.saveAgentState(env, agent);

      throw error;
    }
  }

  // ========================================================================
  // Private Methods
  // ========================================================================

  private async getAgentState(env: Env, agentType: AgentType): Promise<AgentState> {
    const key = `agent:${agentType}`;
    const data = await env.AGENTS.get(key);

    if (data) {
      return JSON.parse(data) as AgentState;
    }

    // Initialize default state
    const state: AgentState = {
      id: `agent_${agentType}`,
      type: agentType,
      status: 'idle',
      context: {
        module: 'cognitive-mill',
        stage: 1,
        conversationHistory: [],
      },
      lastActivity: Date.now(),
    };

    await this.saveAgentState(env, state);
    return state;
  }

  private async saveAgentState(env: Env, state: AgentState): Promise<void> {
    const key = `agent:${state.type}`;
    const data: AgentStateData = {
      ...state,
      lastSync: Date.now(),
    };
    await env.AGENTS.put(key, JSON.stringify(data));
  }

  private async performAgentTask(env: Env, task: AgentTask): Promise<TaskResult> {
    // Simulate execution
    await new Promise(resolve => setTimeout(resolve, 500 + Math.random() * 1000));

    return {
      taskId: task.id || 'unknown',
      success: true,
      result: { message: `Task completed by ${task.target}` },
      duration: Math.round(500 + Math.random() * 1000),
    };
  }

  private async getMetrics(env: Env, agentType: AgentType): Promise<PerformanceMetrics> {
    const key = `metrics:${agentType}`;
    const data = await env.METRICS.get(key);

    if (data) {
      return JSON.parse(data);
    }

    const metrics: PerformanceMetrics = {
      agentType,
      tasksCompleted: 0,
      avgResponseTime: 0,
      successRate: 100,
      totalErrors: 0,
      lastActivity: Date.now(),
      responseTimeHistory: [],
      taskHistory: [],
    };

    await env.METRICS.put(key, JSON.stringify(metrics));
    return metrics;
  }

  private async updateMetrics(
    env: Env,
    agentType: AgentType,
    update: { success: boolean; duration: number }
  ): Promise<void> {
    const metrics = await this.getMetrics(env, agentType);

    metrics.tasksCompleted++;
    metrics.lastActivity = Date.now();

    metrics.responseTimeHistory.push(update.duration);
    if (metrics.responseTimeHistory.length > 100) {
      metrics.responseTimeHistory.shift();
    }

    metrics.avgResponseTime = Math.round(
      metrics.responseTimeHistory.reduce((a, b) => a + b, 0) / metrics.responseTimeHistory.length
    );

    if (!update.success) {
      metrics.totalErrors++;
    }

    const totalTasks = metrics.tasksCompleted;
    metrics.successRate = Math.round(
      ((totalTasks - metrics.totalErrors) / totalTasks) * 100
    );

    await env.METRICS.put(`metrics:${agentType}`, JSON.stringify(metrics));
  }
}

// ============================================================================
// Task Queue Service
// ============================================================================

/**
 * Task queue management service
 */
@Injectable()
export class TaskQueueService {
  constructor(
    @inject('ILoggingService') private readonly logger: ILoggingService
  ) {}

  async getTaskQueue(env: Env): Promise<TaskQueue> {
    const data = await env.TASKS.get('queue');

    if (data) {
      const parsed = JSON.parse(data);
      return {
        ...parsed,
        active: new Map(parsed.active),
      };
    }

    return { pending: [], active: new Map(), completed: [] };
  }

  async saveTaskQueue(env: Env, queue: TaskQueue): Promise<void> {
    const data = {
      ...queue,
      active: Array.from(queue.active.entries()),
    };
    await env.TASKS.put('queue', JSON.stringify(data));
  }

  async addTask(env: Env, task: AgentTask): Promise<void> {
    this.logger.debug('Adding task to queue', { taskId: task.id });

    const queue = await this.getTaskQueue(env);
    queue.pending.push(task);
    await this.saveTaskQueue(env, queue);
  }

  async cancelTask(env: Env, taskId: string): Promise<boolean> {
    this.logger.info('Canceling task', { taskId });

    const queue = await this.getTaskQueue(env);

    // Remove from pending
    queue.pending = queue.pending.filter(t => t.id !== taskId);

    // Cancel if active
    if (queue.active.has(taskId)) {
      queue.active.delete(taskId);
      await this.saveTaskQueue(env, queue);
      return true;
    }

    await this.saveTaskQueue(env, queue);
    return false;
  }

  async getTasks(env: Env): Promise<AgentTask[]> {
    const queue = await this.getTaskQueue(env);
    return [...queue.pending, ...Array.from(queue.active.values())];
  }
}

// ============================================================================
// Communication Log Service
// ============================================================================

/**
 * Communication logging service
 */
@Injectable()
export class CommunicationService {
  constructor(
    @inject('ILoggingService') private readonly logger: ILoggingService
  ) {}

  async getLog(env: Env): Promise<CommunicationLogEntry[]> {
    const data = await env.LOG.get('log');
    return data ? JSON.parse(data) : [];
  }

  async addLogEntry(env: Env, entry: Omit<CommunicationLogEntry, 'id' | 'timestamp'>): Promise<void> {
    this.logger.debug('Adding communication log entry', { from: entry.from, to: entry.to });

    const log = await this.getLog(env);

    const fullEntry: CommunicationLogEntry = {
      ...entry,
      id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      timestamp: Date.now(),
    };

    log.push(fullEntry);

    // Keep only last 1000 entries
    if (log.length > 1000) {
      log.splice(0, log.length - 1000);
    }

    await env.LOG.put('log', JSON.stringify(log));
  }

  async clearLog(env: Env): Promise<void> {
    this.logger.info('Clearing communication log');
    await env.LOG.delete('log');
  }

  async getRecentLog(env: Env, limit = 100): Promise<CommunicationLogEntry[]> {
    const log = await this.getLog(env);
    return log.slice(-limit);
  }
}

// ============================================================================
// HTTP Handler (Request/Response)
// ============================================================================

/**
 * HTTP request handler - wires together services and handles HTTP concerns
 */
export class AgentDirectorHandler {
  private router: Router;

  constructor(
    private readonly agentService: AgentService,
    private readonly taskQueueService: TaskQueueService,
    private readonly communicationService: CommunicationService,
    @inject('ISecurityService') private readonly security: ISecurityService,
    @inject('ILoggingService') private readonly logger: ILoggingService
  ) {
    this.router = this.setupRouter();
  }

  private setupRouter(): Router {
    // Dynamically import Router to avoid issues
    const { Router } = require('itty-router');
    const router = Router();

    // Health check
    router.get('/health', async () => {
      return Response.json({
        service: 'agent-director',
        status: 'healthy',
        timestamp: Date.now(),
      });
    });

    // Agent endpoints
    router.get('/agents', async (req: Request, env: Env) => {
      const agents = await this.agentService.getAllAgents(env);
      return Response.json(agents);
    });

    router.get('/agents/:type', async (req: any, env: Env) => {
      const { type } = req.named;
      const agent = await this.agentService.getAgent(env, type as AgentType);
      return Response.json(agent);
    });

    router.patch('/agents/:type', async (req: any, env: Env) => {
      const { type } = req.named;
      const body = await req.json();
      const agent = await this.agentService.updateAgent(env, type as AgentType, body);
      return Response.json(agent);
    });

    // Task endpoints
    router.get('/tasks', async (req: Request, env: Env) => {
      const tasks = await this.taskQueueService.getTasks(env);
      return Response.json(tasks);
    });

    router.post('/tasks', async (req: Request, env: Env) => {
      const body = await req.json() as AgentTask;
      await this.taskQueueService.addTask(env, body);
      return Response.json({ success: true, taskId: body.id });
    });

    router.post('/tasks/execute', async (req: Request, env: Env) => {
      const body = await req.json() as AgentTask;
      const result = await this.agentService.executeTask(env, body);
      return Response.json(result);
    });

    router.delete('/tasks/:id', async (req: any, env: Env) => {
      const { id } = req.named;
      const canceled = await this.taskQueueService.cancelTask(env, id);
      return Response.json({ success: canceled });
    });

    // Communication endpoints
    router.get('/communication/log', async (req: Request, env: Env) => {
      const log = await this.communicationService.getRecentLog(env);
      return Response.json(log);
    });

    router.post('/communication/log', async (req: Request, env: Env) => {
      const body = await req.json();
      await this.communicationService.addLogEntry(env, body);
      return Response.json({ success: true });
    });

    router.delete('/communication/log', async (req: Request, env: Env) => {
      await this.communicationService.clearLog(env);
      return Response.json({ success: true });
    });

    // CORS
    router.options('*', () => {
      return new Response(null, {
        status: 200,
        headers: this.security.createCorsHeaders('*', true),
      });
    });

    return router as Router;
  }

  /**
   * Handle incoming requests
   */
  async handle(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    try {
      const response = await this.router.handle(request, env, ctx);

      // Add security headers
      const headers = this.security.createSecurityHeaders();
      Object.entries(headers).forEach(([key, value]) => {
        response.headers.set(key, value);
      });

      return response;
    } catch (error) {
      this.logger.error('Request handling failed', error as Error);

      return this.security.createSecureResponse(
        'Internal Server Error',
        500,
        { error: error instanceof Error ? error.message : 'Unknown error' }
      );
    }
  }
}

// ============================================================================
// Worker Factory
// ============================================================================

/**
 * Factory function to create the worker with DI
 */
export function createWorker(services: {
  security: ISecurityService;
  logger: ILoggingService;
  config: IConfigService;
}): {
  fetch: (request: Request, env: Env, ctx: ExecutionContext) => Promise<Response>;
} {
  // Create services
  const agentService = new AgentService(services.logger, services.config);
  const taskQueueService = new TaskQueueService(services.logger);
  const communicationService = new CommunicationService(services.logger);

  // Create handler
  const handler = new AgentDirectorHandler(
    agentService,
    taskQueueService,
    communicationService,
    services.security,
    services.logger
  );

  return {
    fetch: (request: Request, env: Env, ctx: ExecutionContext) =>
      handler.handle(request, env, ctx),
  };
}
