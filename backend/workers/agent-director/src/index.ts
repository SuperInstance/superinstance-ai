import { SecurityUtils } from '@superinstance/security';

/**
 * StudyLoG.AI - Agent Director Backend Worker
 *
 * Cloudflare Worker that handles multi-agent orchestration,
 * task management, and real-time communication.
 */

import { Router } from 'itty-router';
import {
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
// Validation Utilities
// ============================================================================

import {
  validateRequest,
  validateSchema,
  validateStudentId,
  validateTaskId,
  sanitizeString,
  validationErrorResponse,
  sanitizeErrorResponse,
  VALIDATION_CORS_HEADERS,
  MAX_REQUEST_SIZE,
  MAX_STRING_LENGTH,
} from '../../../shared/src/validator';

// ============================================================================
// Types
// ============================================================================

interface Env {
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
// Router Setup
// ============================================================================

const router = Router();

// ============================================================================
// Agent Management Endpoints
// ============================================================================

/**
 * GET /agents
 * Get all agent states
 */
router.get('/agents', async (req, env: Env) => {
  const agents: AgentState[] = [];

  for (const agentDef of DEFAULT_AGENTS) {
    const state = await getAgentState(env, agentDef.type);
    agents.push(state);
  }

  return Response.json(agents);
});

/**
 * GET /agents/:type
 * Get specific agent state
 */
router.get('/agents/:type', async (req, env: Env) => {
  const { type } = req.named;
  const agentType = type as AgentType;

  if (!isValidAgentType(agentType)) {
    return Response.json({ error: 'Invalid agent type' }, { status: 400 });
  }

  const state = await getAgentState(env, agentType);
  return Response.json(state);
});

/**
 * PATCH /agents/:type
 * Update agent state
 */
router.patch('/agents/:type', async (req, env: Env) => {
  const { type } = req.named;
  const agentType = type as AgentType;

  if (!isValidAgentType(agentType)) {
    return validationErrorResponse(['Invalid agent type'], 400, VALIDATION_CORS_HEADERS);
  }

  // Validate request size and body
  const validation = await validateRequest(req as unknown as Request, {
    maxSize: MAX_REQUEST_SIZE.DEFAULT,
    schema: {
      status: { type: 'string', enum: ['idle', 'thinking', 'working', 'error'], required: false },
      context: { type: 'object', required: false },
      currentTask: { type: 'string', required: false },
    },
    sanitize: true,
  });

  if (!validation.valid) {
    return validationErrorResponse(validation.errors!, 400, VALIDATION_CORS_HEADERS);
  }

  try {
    const updates = validation.data as Partial<AgentState>;
    const current = await getAgentState(env, agentType);

    const updated: AgentState = {
      ...current,
      ...updates,
      lastActivity: Date.now(),
    };

    await saveAgentState(env, updated);

    return Response.json(updated, { headers: VALIDATION_CORS_HEADERS });
  } catch (error) {
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

// ============================================================================
// Task Management Endpoints
// ============================================================================

/**
 * GET /tasks
 * Get task queue
 */
router.get('/tasks', async (req, env: Env) => {
  const queue = await getTaskQueue(env);
  return Response.json([...queue.pending, ...Array.from(queue.active.values())]);
});

/**
 * POST /tasks
 * Add new task to queue
 */
router.post('/tasks', async (req, env: Env) => {
  // Validate request size and body
  const validation = await validateRequest(req as unknown as Request, {
    maxSize: MAX_REQUEST_SIZE.DEFAULT,
    schema: {
      id: { type: 'string', required: false },
      type: { type: 'string', required: true },
      source: { type: 'string', required: true },
      target: { type: 'string', required: true },
      priority: { type: 'string', enum: ['low', 'normal', 'high', 'urgent'], required: false },
      data: { type: 'object', required: false },
      timeout: { type: 'number', required: false },
    },
    sanitize: true,
  });

  if (!validation.valid) {
    return validationErrorResponse(validation.errors!, 400, VALIDATION_CORS_HEADERS);
  }

  const task = validation.data as AgentTask;

  // Validate task
  if (!isValidAgentType(task.target)) {
    return validationErrorResponse(['Invalid target agent type'], 400, VALIDATION_CORS_HEADERS);
  }

  // Sanitize task ID if provided
  if (task.id) {
    task.id = sanitizeString(task.id, MAX_STRING_LENGTH.ID);
  }

  try {
    await addTask(env, task);

    // Add communication log entry
    await addLogEntry(env, {
      from: task.source,
      to: task.target,
      type: 'delegation',
      message: `Task assigned: ${task.type}`,
      metadata: { taskId: task.id, priority: task.priority },
    });

    return Response.json({ success: true, taskId: task.id }, { headers: VALIDATION_CORS_HEADERS });
  } catch (error) {
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

/**
 * POST /tasks/execute
 * Execute a task immediately
 */
router.post('/tasks/execute', async (req, env: Env) => {
  // Validate request size and body
  const validation = await validateRequest(req as unknown as Request, {
    maxSize: MAX_REQUEST_SIZE.DEFAULT,
    schema: {
      id: { type: 'string', required: false },
      type: { type: 'string', required: true },
      source: { type: 'string', required: true },
      target: { type: 'string', required: true },
      priority: { type: 'string', enum: ['low', 'normal', 'high', 'urgent'], required: false },
      data: { type: 'object', required: false },
      timeout: { type: 'number', min: 100, max: 300000, required: false },
    },
    sanitize: true,
  });

  if (!validation.valid) {
    return validationErrorResponse(validation.errors!, 400, VALIDATION_CORS_HEADERS);
  }

  const task = validation.data as AgentTask;
  const startTime = Date.now();

  if (!isValidAgentType(task.target)) {
    return validationErrorResponse(['Invalid target agent type'], 400, VALIDATION_CORS_HEADERS);
  }

  try {
    // Update agent status to thinking
    const agent = await getAgentState(env, task.target);
    agent.status = 'thinking';
    agent.currentTask = task.id;
    await saveAgentState(env, agent);

    // Execute the task
    const result = await executeAgentTask(env, task);

    // Update agent status
    agent.status = 'idle';
    agent.lastActivity = Date.now();
    await saveAgentState(env, agent);

    // Update metrics
    await updateMetrics(env, task.target, {
      success: result.success,
      duration: Date.now() - startTime,
    });

    return Response.json(result, { headers: VALIDATION_CORS_HEADERS });
  } catch (error) {
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

/**
 * DELETE /tasks/:id
 * Cancel a task
 */
router.delete('/tasks/:id', async (req, env: Env) => {
  const { id } = req.named;
  const queue = await getTaskQueue(env);

  // Remove from pending
  queue.pending = queue.pending.filter(t => t.id !== id);

  // Cancel if active
  if (queue.active.has(id)) {
    queue.active.delete(id);
  }

  await saveTaskQueue(env, queue);

  return Response.json({ success: true });
});

// ============================================================================
// Communication Log Endpoints
// ============================================================================

/**
 * GET /communication/log
 * Get communication log
 */
router.get('/communication/log', async (req, env: Env) => {
  const log = await getCommunicationLog(env);
  return Response.json(log.slice(-100)); // Last 100 entries
});

/**
 * POST /communication/log
 * Add communication log entry
 */
router.post('/communication/log', async (req, env: Env) => {
  // Validate request size and body
  const validation = await validateRequest(req as unknown as Request, {
    maxSize: MAX_REQUEST_SIZE.DEFAULT,
    schema: {
      from: { type: 'string', required: true },
      to: { type: 'string', required: true },
      type: { type: 'string', required: true },
      message: { type: 'string', maxLength: MAX_STRING_LENGTH.CONTENT, required: false },
      metadata: { type: 'object', required: false },
    },
    sanitize: true,
  });

  if (!validation.valid) {
    return validationErrorResponse(validation.errors!, 400, VALIDATION_CORS_HEADERS);
  }

  try {
    const entry = validation.data as Omit<CommunicationLogEntry, 'id' | 'timestamp'>;
    await addLogEntry(env, entry);

    return Response.json({ success: true }, { headers: VALIDATION_CORS_HEADERS });
  } catch (error) {
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

/**
 * DELETE /communication/log
 * Clear communication log
 */
router.delete('/communication/log', async (req, env: Env) => {
  await env.LOG.delete('log');
  return Response.json({ success: true });
});

// ============================================================================
// Metrics Endpoints
// ============================================================================

/**
 * GET /metrics/:agentType
 * Get metrics for specific agent
 */
router.get('/metrics/:agentType', async (req, env: Env) => {
  const { agentType } = req.named;

  if (!isValidAgentType(agentType as AgentType)) {
    return Response.json({ error: 'Invalid agent type' }, { status: 400 });
  }

  const metrics = await getMetrics(env, agentType as AgentType);
  return Response.json(metrics);
});

/**
 * GET /metrics
 * Get all metrics
 */
router.get('/metrics', async (req, env: Env) => {
  const allMetrics: Record<string, PerformanceMetrics> = {};

  for (const agent of DEFAULT_AGENTS) {
    allMetrics[agent.type] = await getMetrics(env, agent.type);
  }

  return Response.json(allMetrics);
});

// ============================================================================
// Director Commands Endpoints
// ============================================================================

/**
 * POST /commands
 * Execute director command
 */
router.post('/commands', async (req, env: Env) => {
  // Validate request size and body
  const validation = await validateRequest(req as unknown as Request, {
    maxSize: MAX_REQUEST_SIZE.DEFAULT,
    schema: {
      type: { type: 'string', enum: ['start_module', 'advance_stage', 'provide_hint', 'delegate'], required: true },
      module: { type: 'string', required: false },
      level: { type: 'number', min: 1, max: 5, required: false },
      task: { type: 'object', required: false },
    },
    sanitize: true,
  });

  if (!validation.valid) {
    return validationErrorResponse(validation.errors!, 400, VALIDATION_CORS_HEADERS);
  }

  const command = validation.data as DirectorCommand;
  const taskId = `cmd_${Date.now()}`;
  const startTime = Date.now();

  try {
    const result = await executeDirectorCommand(env, command);

    return Response.json({
      taskId,
      success: true,
      result,
      duration: Date.now() - startTime,
    }, { headers: VALIDATION_CORS_HEADERS });
  } catch (error) {
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

// ============================================================================
// WebSocket Upgrade
// ============================================================================

/**
 * WebSocket endpoint for real-time updates
 */
router.get('/ws', async (req, env: Env, ctx: ExecutionContext) => {
  // Check if this is a WebSocket upgrade request
  const upgradeHeader = req.headers.get('Upgrade');
  if (!upgradeHeader || upgradeHeader !== 'websocket') {
    return new Response('Expected WebSocket', {
        status: 426,
        headers: {
          ...SecurityUtils.createSecurityHeaders(),
        }
      }));
  }

  // In a real implementation, we'd handle the WebSocket here
  // For Cloudflare Workers, we'd use the WebSocket APIs
  return new Response('WebSocket endpoint - implementation pending', {
        status: 501,
        headers: {
          ...SecurityUtils.createSecurityHeaders(),
        }
      }));
});

// ============================================================================
// Helper Functions
// ============================================================================

async function getAgentState(env: Env, agentType: AgentType): Promise<AgentState> {
  const key = `agent:${agentType}`;
  const data = await env.AGENTS.get(key);

  if (data) {
    return JSON.parse(data) as AgentState;
  }

  // Initialize default state
  const agentDef = DEFAULT_AGENTS.find(a => a.type === agentType)!;
  const state: AgentState = {
    id: agentDef.id,
    type: agentDef.type,
    status: 'idle',
    context: {
      module: 'cognitive-mill',
      stage: 1,
      conversationHistory: [],
    },
    lastActivity: Date.now(),
  };

  await saveAgentState(env, state);
  return state;
}

async function saveAgentState(env: Env, state: AgentState): Promise<void> {
  const key = `agent:${state.type}`;
  const data: AgentStateData = {
    ...state,
    lastSync: Date.now(),
  };
  await env.AGENTS.put(key, JSON.stringify(data));
}

async function getTaskQueue(env: Env): Promise<TaskQueue> {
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

async function saveTaskQueue(env: Env, queue: TaskQueue): Promise<void> {
  const data = {
    ...queue,
    active: Array.from(queue.active.entries()),
  };
  await env.TASKS.put('queue', JSON.stringify(data));
}

async function addTask(env: Env, task: AgentTask): Promise<void> {
  const queue = await getTaskQueue(env);
  queue.pending.push(task);
  await saveTaskQueue(env, queue);
}

async function getCommunicationLog(env: Env): Promise<CommunicationLogEntry[]> {
  const data = await env.LOG.get('log');
  return data ? JSON.parse(data) : [];
}

async function addLogEntry(env: Env, entry: Omit<CommunicationLogEntry, 'id' | 'timestamp'>): Promise<void> {
  const log = await getCommunicationLog(env);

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

async function getMetrics(env: Env, agentType: AgentType): Promise<PerformanceMetrics> {
  const key = `metrics:${agentType}`;
  const data = await env.METRICS.get(key);

  if (data) {
    return JSON.parse(data);
  }

  // Initialize default metrics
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

async function updateMetrics(env: Env, agentType: AgentType, update: {
  success: boolean;
  duration: number;
}): Promise<void> {
  const metrics = await getMetrics(env, agentType);

  metrics.tasksCompleted++;
  metrics.lastActivity = Date.now();

  // Update response time
  metrics.responseTimeHistory.push(update.duration);
  if (metrics.responseTimeHistory.length > 100) {
    metrics.responseTimeHistory.shift();
  }

  metrics.avgResponseTime = Math.round(
    metrics.responseTimeHistory.reduce((a, b) => a + b, 0) / metrics.responseTimeHistory.length
  );

  // Update success rate
  if (!update.success) {
    metrics.totalErrors++;
  }

  const totalTasks = metrics.tasksCompleted;
  metrics.successRate = Math.round(
    ((totalTasks - metrics.totalErrors) / totalTasks) * 100
  );

  await env.METRICS.put(`metrics:${agentType}`, JSON.stringify(metrics));
}

async function executeAgentTask(env: Env, task: AgentTask): Promise<TaskResult> {
  // In a real implementation, this would call the actual AI agent
  // For now, simulate execution

  await new Promise(resolve => setTimeout(resolve, 500 + Math.random() * 1000));

  // Simulate different behaviors based on agent type
  const responses: Record<AgentType, () => unknown> = {
    director: () => ({ message: 'Director has orchestrated your request' }),
    captain: () => ({ message: 'Welcome to the Cognitive Mill!' }),
    teacher: () => ({ message: 'Let me explain this concept...' }),
    builder: () => ({ code: 'function example() { return "Hello"; }' }),
    tester: () => ({ tests: ['Test 1 passed', 'Test 2 passed'] }),
  };

  const result = responses[task.target]?.() || { message: 'Task completed' };

  return {
    taskId: task.id,
    success: true,
    result,
    duration: Math.round(500 + Math.random() * 1000),
  };
}

async function executeDirectorCommand(env: Env, command: DirectorCommand): Promise<unknown> {
  switch (command.type) {
    case 'start_module':
      await env.AGENTS.put('currentModule', command.module);
      return { module: command.module, stage: 1 };

    case 'advance_stage':
      const currentStage = await env.AGENTS.get('currentStage');
      const newStage = currentStage ? parseInt(currentStage) + 1 : 2;
      await env.AGENTS.put('currentStage', newStage.toString());
      return { stage: newStage };

    case 'provide_hint': {
      const hints = [
        'Think about what the input and output should be.',
        'Have you considered the edge cases?',
        'Try breaking the problem into smaller steps.',
      ];
      const hintLevel = Math.min(command.level - 1, hints.length - 1);
      return { hint: hints[hintLevel] };
    }

    case 'delegate': {
      const result = await executeAgentTask(env, command.task);
      return result.result;
    }

    default:
      throw new Error('Unknown command');
  }
}

function isValidAgentType(type: string): type is AgentType {
  return ['director', 'captain', 'teacher', 'builder', 'tester'].includes(type);
}

// ============================================================================
// Main Handler
// ============================================================================

export default {
  fetch: (request: Request, env: Env, ctx: ExecutionContext) =>
    router.handle(request, env, ctx).catch((error) => {
      console.error('Worker error:', error);
      return Response.json(
        { error: error.message || 'Internal server error' },
        { status: 500 }
      );
    }),
};
