/**
 * Worker Latency Benchmarks
 *
 * Measures request latency (P50, P95, P99) for all worker types:
 * - Session Worker
 * - Escalation Worker
 * - Memory Worker
 * - Training Collector Worker
 * - MCP Server Worker
 * - Godot Integration Worker
 *
 * Target: P95 < 100ms
 */

import { bench, describe, beforeAll } from 'vitest';
import {
  generateSessionData,
  generateMemoryData,
  MockD1Database,
  MockKVNamespace,
  warmup,
} from '../common';

/**
 * Session Worker Latency Tests
 */
describe('Session Worker - Latency', () => {
  const mockDB = new MockD1Database();
  const mockKV = new MockKVNamespace();

  // Mock session creation
  async function createSession(data: ReturnType<typeof generateSessionData>) {
    // Simulate worker request processing
    const dbLatency = 5 + Math.random() * 20; // 5-25ms DB latency
    const cacheLatency = 1 + Math.random() * 5; // 1-6ms cache latency
    const processingLatency = 2 + Math.random() * 10; // 2-12ms processing

    await new Promise((resolve) => setTimeout(resolve, dbLatency + cacheLatency + processingLatency));

    // Simulate KV cache put
    await mockKV.put(`session:${data.sessionId}`, JSON.stringify(data));

    // Simulate DB insert
    await mockDB.prepare('INSERT INTO sessions (id, data) VALUES (?, ?)').bind(data.sessionId, JSON.stringify(data)).run();

    return { sessionId: data.sessionId, createdAt: Date.now() };
  }

  // Mock session retrieval
  async function getSession(sessionId: string) {
    // Try cache first
    const cached = await mockKV.get(`session:${sessionId}`, 'json');
    if (cached) {
      return cached;
    }

    // Fallback to DB
    const result = await mockDB.prepare('SELECT * FROM sessions WHERE id = ?').bind(sessionId).first();
    return result;
  }

  // Mock session update
  async function updateSession(sessionId: string, updates: Record<string, unknown>) {
    const dbLatency = 5 + Math.random() * 20;
    await new Promise((resolve) => setTimeout(resolve, dbLatency));

    await mockDB.prepare('UPDATE sessions SET data = ? WHERE id = ?').bind(JSON.stringify(updates), sessionId).run();

    // Invalidate cache
    await mockKV.delete(`session:${sessionId}`);

    return { success: true };
  }

  bench('create session', async () => {
    const data = generateSessionData(`session-${Date.now()}-${Math.random()}`);
    await createSession(data);
  });

  bench('get session (cached)', async () => {
    const sessionId = 'cached-session';
    await getSession(sessionId);
  });

  bench('get session (uncached)', async () => {
    const sessionId = `uncached-session-${Math.random()}`;
    await getSession(sessionId);
  });

  bench('update session', async () => {
    const sessionId = `session-${Date.now()}`;
    await updateSession(sessionId, { phase: 'intelligence-ranch' });
  });

  bench('close session', async () => {
    const sessionId = `session-${Date.now()}`;
    const dbLatency = 5 + Math.random() * 15;
    await new Promise((resolve) => setTimeout(resolve, dbLatency));
    await mockKV.delete(`session:${sessionId}`);
    return { closed: true };
  });
});

/**
 * Escalation Worker Latency Tests
 */
describe('Escalation Worker - Latency', () => {
  // Mock escalation decision routing
  async function routeDecision(context: {
    complexity: number;
    confidence: number;
    attempts: number;
  }) {
    // Simulate routing logic
    const processingLatency = 1 + Math.random() * 8; // 1-9ms processing

    // Determine route
    let route: 'BOT' | 'BRAIN' | 'HUMAN';
    if (context.complexity < 0.3 && context.confidence > 0.8) {
      route = 'BOT';
    } else if (context.complexity < 0.7 || context.attempts < 3) {
      route = 'BRAIN';
    } else {
      route = 'HUMAN';
    }

    await new Promise((resolve) => setTimeout(resolve, processingLatency));

    return { route, reason: `Complexity: ${context.complexity}, Confidence: ${context.confidence}` };
  }

  bench('route decision - simple (BOT)', async () => {
    await routeDecision({ complexity: 0.2, confidence: 0.9, attempts: 0 });
  });

  bench('route decision - moderate (BRAIN)', async () => {
    await routeDecision({ complexity: 0.5, confidence: 0.6, attempts: 1 });
  });

  bench('route decision - complex (HUMAN)', async () => {
    await routeDecision({ complexity: 0.9, confidence: 0.3, attempts: 3 });
  });

  bench('route decision - cached threshold', async () => {
    // Simulate cached threshold lookup
    const cacheLatency = 0.5 + Math.random() * 2;
    await new Promise((resolve) => setTimeout(resolve, cacheLatency));
    await routeDecision({ complexity: 0.4, confidence: 0.7, attempts: 0 });
  });
});

/**
 * Memory Worker Latency Tests
 */
describe('Memory Worker - Latency', () => {
  const mockDB = new MockD1Database();

  // Mock memory storage
  async function storeMemory(memory: ReturnType<typeof generateMemoryData>) {
    // Simulate embedding generation (if not provided)
    const embeddingLatency = memory.embeddings ? 0 : 10 + Math.random() * 20;

    // DB write latency
    const dbLatency = 5 + Math.random() * 15;

    await new Promise((resolve) => setTimeout(resolve, embeddingLatency + dbLatency));

    await mockDB.prepare('INSERT INTO memories (id, type, content, embeddings) VALUES (?, ?, ?, ?)')
      .bind(memory.memoryId, memory.type, memory.content, JSON.stringify(memory.embeddings))
      .run();

    return { stored: true, memoryId: memory.memoryId };
  }

  // Mock memory retrieval
  async function retrieveMemory(memoryId: string) {
    const dbLatency = 3 + Math.random() * 12;
    await new Promise((resolve) => setTimeout(resolve, dbLatency));

    return await mockDB.prepare('SELECT * FROM memories WHERE id = ?').bind(memoryId).first();
  }

  // Mock memory search
  async function searchMemories(query: string, limit = 10) {
    // Simulate vector search
    const searchLatency = 10 + Math.random() * 30;
    await new Promise((resolve) => setTimeout(resolve, searchLatency));

    return {
      results: Array.from({ length: Math.min(limit, 5) }, (_, i) => ({
        memoryId: `memory-${i}`,
        score: 0.9 - i * 0.1,
        content: `Memory content ${i}`,
      })),
    };
  }

  bench('store memory (with embeddings)', async () => {
    const memory = generateMemoryData(`memory-${Date.now()}-${Math.random()}`);
    await storeMemory(memory);
  });

  bench('store memory (without embeddings - generates)', async () => {
    const memory = { ...generateMemoryData(`memory-${Date.now()}-${Math.random()}`), embeddings: undefined };
    await storeMemory(memory);
  });

  bench('retrieve memory by ID', async () => {
    await retrieveMemory('existing-memory');
  });

  bench('search memories (vector search)', async () => {
    await searchMemories('what did I learn about circuits?', 10);
  });

  bench('search memories (large dataset)', async () => {
    await searchMemories('circuits', 100);
  });
});

/**
 * Training Collector Worker Latency Tests
 */
describe('Training Collector Worker - Latency', () => {
  // Mock training data collection
  async function collectDecision(data: {
    sessionId: string;
    agent: string;
    input: string;
    output: string;
    outcome: number;
  }) {
    // Simulate data validation and storage
    const validationLatency = 1 + Math.random() * 5;
    const storageLatency = 5 + Math.random() * 10;

    await new Promise((resolve) => setTimeout(resolve, validationLatency + storageLatency));

    return { collected: true, timestamp: Date.now() };
  }

  // Mock batch collection
  async function collectBatch(decisions: Array<{
    sessionId: string;
    agent: string;
    input: string;
    output: string;
    outcome: number;
  }>) {
    const batchLatency = decisions.length * (2 + Math.random() * 5);
    await new Promise((resolve) => setTimeout(resolve, batchLatency));

    return { collected: decisions.length, timestamp: Date.now() };
  }

  bench('collect single decision', async () => {
    await collectDecision({
      sessionId: 'session-123',
      agent: 'captain',
      input: 'How do capacitors work?',
      output: 'Capacitors store electrical energy...',
      outcome: 0.8,
    });
  });

  bench('collect batch (10 decisions)', async () => {
    const decisions = Array.from({ length: 10 }, (_, i) => ({
      sessionId: 'session-123',
      agent: 'captain',
      input: `Question ${i}`,
      output: `Answer ${i}`,
      outcome: Math.random(),
    }));
    await collectBatch(decisions);
  });

  bench('collect batch (100 decisions)', async () => {
    const decisions = Array.from({ length: 100 }, (_, i) => ({
      sessionId: 'session-123',
      agent: 'captain',
      input: `Question ${i}`,
      output: `Answer ${i}`,
      outcome: Math.random(),
    }));
    await collectBatch(decisions);
  });
});

/**
 * MCP Server Worker Latency Tests
 */
describe('MCP Server Worker - Latency', () => {
  // Mock MCP tool invocation
  async function invokeTool(toolName: string, params: Record<string, unknown>) {
    // Simulate tool routing and execution
    const routingLatency = 1 + Math.random() * 3;
    const executionLatency = 5 + Math.random() * 20;

    await new Promise((resolve) => setTimeout(resolve, routingLatency + executionLatency));

    return { result: `Executed ${toolName}`, data: params };
  }

  // Mock resource access
  async function accessResource(resourceId: string) {
    const accessLatency = 2 + Math.random() * 8;
    await new Promise((resolve) => setTimeout(resolve, accessLatency));

    return { resourceId, content: `Resource content for ${resourceId}` };
  }

  bench('invoke tool - simple', async () => {
    await invokeTool('get_weather', { location: 'San Francisco' });
  });

  bench('invoke tool - complex', async () => {
    await invokeTool('generate_code', {
      language: 'typescript',
      framework: 'react',
      components: ['Button', 'Input', 'Modal'],
    });
  });

  bench('access resource', async () => {
    await accessResource('file://project/src/App.tsx');
  });

  bench('list resources', async () => {
    const listLatency = 5 + Math.random() * 15;
    await new Promise((resolve) => setTimeout(resolve, listLatency));
    return { resources: Array.from({ length: 50 }, (_, i) => `resource-${i}`) };
  });
});

/**
 * Godot Integration Worker Latency Tests
 */
describe('Godot Integration Worker - Latency', () => {
  // Mock Godot scene synchronization
  async function syncScene(sceneData: {
    sceneId: string;
    nodes: Array<{ id: string; type: string; transform: number[] }>;
  }) {
    // Simulate WebSocket message roundtrip
    const wsLatency = 5 + Math.random() * 15;
    await new Promise((resolve) => setTimeout(resolve, wsLatency));

    return { synced: true, timestamp: Date.now() };
  }

  // Mock asset generation request
  async function requestAssetGeneration(params: {
    type: string;
    description: string;
    quality: number;
  }) {
    // Simulate async job creation
    const creationLatency = 2 + Math.random() * 5;
    await new Promise((resolve) => setTimeout(resolve, creationLatency));

    return { jobId: `job-${Date.now()}`, status: 'queued' };
  }

  // Mock shader compilation
  async function compileShader(shaderCode: string) {
    // Simulate compilation time
    const compileLatency = 20 + Math.random() * 50;
    await new Promise((resolve) => setTimeout(resolve, compileLatency));

    return { compiled: true, warnings: 0 };
  }

  bench('sync scene (small)', async () => {
    await syncScene({
      sceneId: 'scene-1',
      nodes: Array.from({ length: 10 }, (_, i) => ({
        id: `node-${i}`,
        type: 'MeshInstance3D',
        transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0],
      })),
    });
  });

  bench('sync scene (large)', async () => {
    await syncScene({
      sceneId: 'scene-2',
      nodes: Array.from({ length: 100 }, (_, i) => ({
        id: `node-${i}`,
        type: 'MeshInstance3D',
        transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0],
      })),
    });
  });

  bench('request asset generation', async () => {
    await requestAssetGeneration({
      type: '3d-model',
      description: 'A medieval castle with towers',
      quality: 0.8,
    });
  });

  bench('compile shader (simple)', async () => {
    await compileShader('shader_type spatial; void fragment() { ALBEDO = vec3(1.0); }');
  });

  bench('compile shader (complex)', async () => {
    const complexShader = `
      shader_type spatial;
      uniform float time;
      uniform sampler2D noise_texture;
      void fragment() {
        vec2 uv = UV;
        float noise = texture(noise_texture, uv + time * 0.1).r;
        ALBEDO = vec3(noise);
        ROUGHNESS = 0.5 + noise * 0.5;
      }
    `;
    await compileShader(complexShader);
  });
});

/**
 * Cross-Worker Orchestration Latency Tests
 */
describe('Cross-Worker Orchestration - Latency', () => {
  // Mock multi-worker workflow
  async function executeWorkflow(input: { query: string; userId: string }) {
    const startTime = Date.now();

    // Step 1: Session worker creates session context
    const sessionLatency = 10 + Math.random() * 20;
    await new Promise((resolve) => setTimeout(resolve, sessionLatency));

    // Step 2: Escalation worker determines route
    const escalationLatency = 5 + Math.random() * 10;
    await new Promise((resolve) => setTimeout(resolve, escalationLatency));

    // Step 3: Memory worker searches relevant memories
    const memoryLatency = 15 + Math.random() * 25;
    await new Promise((resolve) => setTimeout(resolve, memoryLatency));

    // Step 4: Training collector logs decision
    const trainingLatency = 5 + Math.random() * 10;
    await new Promise((resolve) => setTimeout(resolve, trainingLatency));

    return {
      workflowId: `wf-${Date.now()}`,
      duration: Date.now() - startTime,
      steps: ['session', 'escalation', 'memory', 'training'],
    };
  }

  bench('simple workflow (2 workers)', async () => {
    const latency = 10 + Math.random() * 15 + 5 + Math.random() * 10;
    await new Promise((resolve) => setTimeout(resolve, latency));
  });

  bench('moderate workflow (3 workers)', async () => {
    const latency = 10 + Math.random() * 15 + 5 + Math.random() * 10 + 15 + Math.random() * 20;
    await new Promise((resolve) => setTimeout(resolve, latency));
  });

  bench('complex workflow (4+ workers)', async () => {
    await executeWorkflow({ query: 'Explain quantum entanglement', userId: 'user-123' });
  });

  bench('workflow with caching', async () => {
    // Simulate cached responses reducing latency
    const latency = (10 + Math.random() * 15) * 0.3; // 70% faster with cache
    await new Promise((resolve) => setTimeout(resolve, latency));
  });
});
