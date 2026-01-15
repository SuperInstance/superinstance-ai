/**
 * Test Utilities Library for SuperInstance.AI
 *
 * Provides mock factories, test data generators, and testing utilities
 * for comprehensive test coverage across all workers, packages, and apps.
 *
 * @module test-utils
 */

// ============================================================================
// Type Definitions
// ============================================================================

export interface MockEnv {
  KV: Map<string, string>;
  DB: D1Database;
  VECTORIZE: VectorizeIndex;
  DURABLE: DurableObjectNamespace;
  [key: string]: unknown;
}

export interface MockRequest {
  method: string;
  url: string;
  headers?: Record<string, string>;
  body?: unknown;
}

export interface TestContext {
  env: MockEnv;
  request: Request;
  ctx: ExecutionContext;
}

// ============================================================================
// Mock Environment Factory
// ============================================================================

/**
 * Creates a mock Cloudflare Worker environment
 */
export function createMockEnv(overrides?: Partial<MockEnv>): MockEnv {
  return {
    KV: new Map(),
    DB: createMockD1Database(),
    VECTORIZE: createMockVectorizeIndex(),
    DURABLE: createMockDurableObjectNamespace(),
    ENVIRONMENT: 'test',
    ...overrides,
  } as MockEnv;
}

/**
 * Creates a mock D1 database
 */
export function createMockD1Database(): D1Database {
  const statements: Map<string, unknown[]> = new Map();

  return {
    prepare: (query: string) => ({
      bind: (...values: unknown[]) => ({
        all: async () => {
          const key = query + JSON.stringify(values);
          return { results: statements.get(key) || [] } as D1Result;
        },
        first: async () => {
          const key = query + JSON.stringify(values);
          const results = statements.get(key) || [];
          return { results: results[0] } as D1Result;
        },
        run: async () => ({ success: true, meta: { duration: 0 } } as D1Result),
      }),
    }),
    batch: async (statements: unknown[]) => ({
      results: statements.map(() => ({})),
    }),
    exec: async (query: string) => ({ success: true, meta: { duration: 0 } }),
    dump: async () => ({ blocks: [] }),
  } as unknown as D1Database;
}

/**
 * Creates a mock Vectorize index
 */
export function createMockVectorizeIndex(): VectorizeIndex {
  return {
    query: async (vector: number[], options?: VectorizeQueryOptions) => ({
      matches: [],
      count: 0,
    }),
    insert: async (vectors: VectorizeVector[]) => ({}),
    deleteByIds: async (ids: string[]) => ({}),
    getByIds: async (ids: string[]) => [],
  } as unknown as VectorizeIndex;
}

/**
 * Creates a mock Durable Object namespace
 */
export function createMockDurableObjectNamespace(): DurableObjectNamespace {
  return {
    get: (id: DurableObjectId) => ({
      id,
      fetch: async (req: Request) => new Response('{}'),
    }),
    idFromName: (name: string) => ({ name } as DurableObjectId),
    idFromString: (str: string) => ({ str } as DurableObjectId),
    newUniqueId: () => ({ unique: true } as DurableObjectId),
  } as unknown as DurableObjectNamespace;
}

// ============================================================================
// Mock Request Factory
// ============================================================================

/**
 * Creates a mock HTTP request
 */
export function createMockRequest(config: MockRequest): Request {
  const headers = new Headers(config.headers || {});
  const body = config.body ? JSON.stringify(config.body) : undefined;

  return new Request(config.url, {
    method: config.method,
    headers,
    body,
  }) as Request;
}

/**
 * Creates a mock GET request
 */
export function createMockGetRequest(url: string, headers?: Record<string, string>): Request {
  return createMockRequest({ method: 'GET', url, headers });
}

/**
 * Creates a mock POST request
 */
export function createMockPostRequest(url: string, body: unknown, headers?: Record<string, string>): Request {
  return createMockRequest({ method: 'POST', url, headers, body });
}

/**
 * Creates a mock PATCH request
 */
export function createMockPatchRequest(url: string, body: unknown, headers?: Record<string, string>): Request {
  return createMockRequest({ method: 'PATCH', url, headers, body });
}

/**
 * Creates a mock DELETE request
 */
export function createMockDeleteRequest(url: string, headers?: Record<string, string>): Request {
  return createMockRequest({ method: 'DELETE', url, headers });
}

// ============================================================================
// Test Data Generators
// ============================================================================

/**
 * Generates a random string ID
 */
export function generateId(prefix = 'test'): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Generates a random timestamp
 */
export function generateTimestamp(offsetMs = 0): number {
  return Date.now() + offsetMs;
}

/**
 * Generates mock memory data
 */
export function generateMockMemory(overrides?: Partial<Memory>): Memory {
  return {
    id: generateId('memory'),
    entityId: generateId('entity'),
    type: 'episodic',
    content: 'Test memory content',
    timestamp: generateTimestamp(),
    importance: 0.5,
    accessCount: 0,
    lastAccessed: generateTimestamp(),
    tags: ['test', 'mock'],
    embeddings: new Array(384).fill(0).map(() => Math.random()),
    ...overrides,
  } as Memory;
}

/**
 * Generates mock workflow data
 */
export function generateMockWorkflow(overrides?: Partial<WorkflowDefinition>): WorkflowDefinition {
  return {
    id: generateId('workflow'),
    name: 'Test Workflow',
    description: 'A test workflow',
    phase: 'test',
    nodes: [
      {
        id: generateId('node'),
        type: 'agent',
        config: { agentId: 'test-agent' },
      },
    ],
    startNodeId: generateId('node'),
    endNodeId: generateId('node'),
    metadata: {},
    ...overrides,
  } as WorkflowDefinition;
}

/**
 * Generates mock agent data
 */
export function generateMockAgent(overrides?: Partial<Agent>): Agent {
  return {
    id: generateId('agent'),
    name: 'Test Agent',
    type: 'llm',
    model: 'gpt-4',
    config: {},
    capabilities: ['test'],
    ...overrides,
  } as Agent;
}

/**
 * Generates mock execution data
 */
export function generateMockExecution(overrides?: Partial<WorkflowExecution>): WorkflowExecution {
  return {
    id: generateId('execution'),
    workflowId: generateId('workflow'),
    studentId: generateId('student'),
    status: 'running',
    state: {},
    progress: 0,
    startedAt: generateTimestamp(),
    currentNodeId: generateId('node'),
    history: [],
    ...overrides,
  } as WorkflowExecution;
}

/**
 * Generates mock swarm data
 */
export function generateMockSwarm(overrides?: Partial<SwarmConfig>): SwarmConfig {
  return {
    id: generateId('swarm'),
    name: 'Test Swarm',
    description: 'A test swarm',
    agentIds: [generateId('agent'), generateId('agent')],
    consensus: 'majority',
    optimization: 'astar',
    maxParallelAgents: 3,
    ...overrides,
  } as SwarmConfig;
}

/**
 * Generates mock consolidation data
 */
export function generateMockConsolidationResult(overrides?: Partial<ConsolidationResult>): ConsolidationResult {
  return {
    memoriesProcessed: 10,
    newSemanticMemories: [],
    newProceduralMemories: [],
    updatedPatterns: [],
    consolidationMetrics: {
      totalTime: 100,
      memoriesPerSecond: 100,
      semanticMemoriesCreated: 5,
      proceduralMemoriesCreated: 3,
      patternConfidence: 0.8,
    },
    ...overrides,
  } as ConsolidationResult;
}

// ============================================================================
// Test Context Factory
// ============================================================================

/**
 * Creates a complete test context with mocks
 */
export function createTestContext(requestConfig: MockRequest, envOverrides?: Partial<MockEnv>): TestContext {
  return {
    env: createMockEnv(envOverrides),
    request: createMockRequest(requestConfig),
    ctx: createMockExecutionContext(),
  };
}

/**
 * Creates a mock execution context
 */
export function createMockExecutionContext(): ExecutionContext {
  return {
    waitUntil: (promise: Promise<unknown>) => {
      // Store promise for later assertion if needed
      promise.catch(() => {});
    },
    passThroughOnException: () => {},
  } as unknown as ExecutionContext;
}

// ============================================================================
// Assertion Helpers
// ============================================================================

/**
 * Asserts that a response has the expected status
 */
export function assertResponseStatus(response: Response, expectedStatus: number): void {
  expect(response.status).toBe(expectedStatus);
}

/**
 * Asserts that a response has the expected headers
 */
export function assertResponseHeaders(response: Response, expectedHeaders: Record<string, string>): void {
  Object.entries(expectedHeaders).forEach(([key, value]) => {
    expect(response.headers.get(key)).toBe(value);
  });
}

/**
 * Asserts that a response body matches expected data
 */
export async function assertResponseBody<T>(response: Response, expectedData: T): Promise<void> {
  const body = await response.json() as T;
  expect(body).toEqual(expectedData);
}

/**
 * Asserts that a response has CORS headers
 */
export function assertCorsHeaders(response: Response): void {
  expect(response.headers.get('Access-Control-Allow-Origin')).toBeTruthy();
  expect(response.headers.get('Access-Control-Allow-Methods')).toBeTruthy();
  expect(response.headers.get('Access-Control-Allow-Headers')).toBeTruthy();
}

/**
 * Asserts that a response has security headers
 */
export function assertSecurityHeaders(response: Response): void {
  expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
  expect(response.headers.get('X-Frame-Options')).toBe('DENY');
  expect(response.headers.get('X-XSS-Protection')).toBe('1; mode=block');
}

// ============================================================================
// Performance Testing Utilities
// ============================================================================

/**
 * Measures execution time of a function
 */
export async function measureExecutionTime<T>(fn: () => Promise<T> | T): Promise<{ result: T; durationMs: number }> {
  const start = performance.now();
  const result = await fn();
  const durationMs = performance.now() - start;

  return { result, durationMs };
}

/**
 * Asserts that a function completes within a time limit
 */
export async function assertExecutionTime<T>(
  fn: () => Promise<T> | T,
  maxMs: number
): Promise<{ result: T; durationMs: number }> {
  const { result, durationMs } = await measureExecutionTime(fn);

  expect(durationMs).toBeLessThan(maxMs);
  return { result, durationMs };
}

/**
 * Runs a function multiple times and returns metrics
 */
export async function runBenchmark<T>(
  fn: () => Promise<T> | T,
  iterations = 100
): Promise<{ avgMs: number; minMs: number; maxMs: number; results: T[] }> {
  const durations: number[] = [];
  const results: T[] = [];

  for (let i = 0; i < iterations; i++) {
    const { result, durationMs } = await measureExecutionTime(fn);
    durations.push(durationMs);
    results.push(result);
  }

  return {
    avgMs: durations.reduce((a, b) => a + b, 0) / durations.length,
    minMs: Math.min(...durations),
    maxMs: Math.max(...durations),
    results,
  };
}

// ============================================================================
// WebSocket Testing Utilities
// ============================================================================

/**
 * Creates a mock WebSocket for testing
 */
export function createMockWebSocket(): MockWebSocket {
  const ws = {
    url: 'ws://localhost/test',
    readyState: 0,
    send: vi.fn(),
    close: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  };

  return ws;
}

/**
 * Simulates a WebSocket message event
 */
export function simulateWebSocketMessage(ws: MockWebSocket, data: unknown): void {
  const event = new MessageEvent('message', { data: JSON.stringify(data) });
  const listeners = ws.addEventListener.mock.calls.filter(
    (call: unknown[]) => call[0] === 'message'
  );

  listeners.forEach((call: unknown[]) => {
    const listener = call[1] as EventListener;
    listener(event);
  });
}

/**
 * Simulates a WebSocket close event
 */
export function simulateWebSocketClose(ws: MockWebSocket, code = 1000, reason = 'Normal closure'): void {
  const event = new CloseEvent('close', { code, reason });
  const listeners = ws.addEventListener.mock.calls.filter(
    (call: unknown[]) => call[0] === 'close'
  );

  listeners.forEach((call: unknown[]) => {
    const listener = call[1] as EventListener;
    listener(event);
  });

  ws.readyState = 3; // CLOSED
}

// ============================================================================
// Property Testing Utilities
// ============================================================================

/**
 * Generates random arrays of data
 */
export function generateRandomArray<T>(generator: () => T, minLength = 0, maxLength = 10): T[] {
  const length = Math.floor(Math.random() * (maxLength - minLength + 1)) + minLength;
  return Array.from({ length }, generator);
}

/**
 * Generates random objects
 */
export function generateRandomObject(keys: string[], valueGenerator: () => unknown): Record<string, unknown> {
  const obj: Record<string, unknown> = {};
  keys.forEach(key => {
    obj[key] = valueGenerator();
  });
  return obj;
}

/**
 * Generates random strings
 */
export function generateRandomString(length = 10, charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'): string {
  let result = '';
  for (let i = 0; i < length; i++) {
    result += charset.charAt(Math.floor(Math.random() * charset.length));
  }
  return result;
}

/**
 * Generates random numbers
 */
export function generateRandomNumber(min = 0, max = 100): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Generates random booleans
 */
export function generateRandomBoolean(): boolean {
  return Math.random() < 0.5;
}

// ============================================================================
// Database Test Utilities
// ============================================================================

/**
 * Creates a test database with pre-populated data
 */
export async function createTestDatabaseWithData(data: {
  memories?: Memory[];
  workflows?: WorkflowDefinition[];
  executions?: WorkflowExecution[];
}): Promise<MockEnv> {
  const env = createMockEnv();

  // Populate KV with test data
  if (data.memories) {
    for (const memory of data.memories) {
      await env.KV.set(`memory:${memory.id}`, JSON.stringify(memory));
    }
  }

  if (data.workflows) {
    for (const workflow of data.workflows) {
      await env.KV.set(`workflow:${workflow.id}`, JSON.stringify(workflow));
    }
  }

  if (data.executions) {
    for (const execution of data.executions) {
      await env.KV.set(`execution:${execution.id}`, JSON.stringify(execution));
    }
  }

  return env;
}

/**
 * Clears all test data from the mock environment
 */
export async function clearTestData(env: MockEnv): Promise<void> {
  env.KV.clear();
}

// ============================================================================
// Export Types
// ============================================================================

export interface Memory {
  id: string;
  entityId: string;
  type: string;
  content: string;
  timestamp: number;
  importance: number;
  accessCount: number;
  lastAccessed: number;
  tags: string[];
  embeddings: number[];
}

export interface WorkflowDefinition {
  id: string;
  name: string;
  description: string;
  phase: string;
  nodes: unknown[];
  startNodeId: string;
  endNodeId: string;
  metadata: Record<string, unknown>;
}

export interface WorkflowExecution {
  id: string;
  workflowId: string;
  studentId: string;
  status: string;
  state: Record<string, unknown>;
  progress: number;
  startedAt: number;
  currentNodeId?: string;
  history: unknown[];
  completedAt?: number;
}

export interface Agent {
  id: string;
  name: string;
  type: string;
  model: string;
  config: Record<string, unknown>;
  capabilities: string[];
}

export interface SwarmConfig {
  id: string;
  name: string;
  description: string;
  agentIds: string[];
  consensus: string;
  optimization: string;
  maxParallelAgents: number;
}

export interface ConsolidationResult {
  memoriesProcessed: number;
  newSemanticMemories: unknown[];
  newProceduralMemories: unknown[];
  updatedPatterns: unknown[];
  consolidationMetrics: {
    totalTime: number;
    memoriesPerSecond: number;
    semanticMemoriesCreated: number;
    proceduralMemoriesCreated: number;
    patternConfidence: number;
  };
}

export interface MockWebSocket {
  url: string;
  readyState: number;
  send: ReturnType<typeof vi.fn>;
  close: ReturnType<typeof vi.fn>;
  addEventListener: ReturnType<typeof vi.fn>;
  removeEventListener: ReturnType<typeof vi.fn>;
  dispatchEvent: ReturnType<typeof vi.fn>;
}
