/**
 * OpenAPI/Swagger Specification Generator
 *
 * Generates OpenAPI 3.1 specifications from TypeScript type definitions
 * and JSDoc comments. Supports JSON, YAML, and Markdown output formats.
 *
 * Usage:
 *   pnpm tsx scripts/docs/generate-openapi.ts
 *   pnpm tsx scripts/docs/generate-openapi.ts --format yaml
 *   pnpm tsx scripts/docs/generate-openapi.ts --format markdown
 */

import { existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync } from 'fs';
import { join, dirname, extname } from 'path';
import { fileURLToPath } from 'url';
import { execSync } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT_DIR = join(__dirname, '../..');
const OUTPUT_DIR = join(ROOT_DIR, 'docs/api');

// ============================================================================
// Types
// ============================================================================

interface OpenApiSpec {
  openapi: string;
  info: {
    title: string;
    version: string;
    description: string;
    contact?: {
      name: string;
      url: string;
      email?: string;
    };
    license?: {
      name: string;
      url: string;
    };
  };
  servers: Array<{
    url: string;
    description: string;
  }>;
  tags: Array<{
    name: string;
    description: string;
  }>;
  paths: Record<string, Record<string, OperationObject>>;
  components: {
    securitySchemes: Record<string, SecuritySchemeObject>;
    schemas: Record<string, SchemaObject>;
    responses: Record<string, ResponseObject>;
  };
  security?: Array<Record<string, string[]>>;
}

interface OperationObject {
  tags?: string[];
  summary?: string;
  description?: string;
  operationId?: string;
  parameters?: ParameterObject[];
  requestBody?: RequestBodyObject;
  responses: Record<string, ResponseObject>;
  security?: Array<Record<string, string[]>>;
  deprecated?: boolean;
}

interface ParameterObject {
  name: string;
  in: 'query' | 'header' | 'path' | 'cookie';
  description?: string;
  required: boolean;
  schema: SchemaObject;
}

interface RequestBodyObject {
  description?: string;
  required: boolean;
  content: Record<string, MediaTypeObject>;
}

interface MediaTypeObject {
  schema: SchemaObject;
  example?: unknown;
}

interface ResponseObject {
  description: string;
  content?: Record<string, MediaTypeObject>;
}

interface SecuritySchemeObject {
  type: 'apiKey' | 'http' | 'oauth2' | 'openIdConnect';
  description?: string;
  name?: string;
  in?: 'query' | 'header' | 'cookie';
  scheme?: string;
  bearerFormat?: string;
}

interface SchemaObject {
  type?: string;
  format?: string;
  description?: string;
  properties?: Record<string, SchemaObject>;
  required?: string[];
  items?: SchemaObject;
  enum?: (string | number)[];
  additionalProperties?: boolean | SchemaObject;
  $ref?: string;
  allOf?: SchemaObject[];
  oneOf?: SchemaObject[];
  anyOf?: SchemaObject[];
}

interface WorkerApiSpec {
  name: string;
  path: string;
  routes: RouteDefinition[];
  types: TypeDefinition[];
}

interface RouteDefinition {
  method: string;
  path: string;
  summary?: string;
  description?: string;
  tags?: string[];
  operationId?: string;
  parameters?: ParameterObject[];
  requestBody?: RequestBodyObject;
  responses: Record<string, ResponseObject>;
  security?: Array<Record<string, string[]>>;
}

interface TypeDefinition {
  name: string;
  description?: string;
  properties: Record<string, { type: string; description?: string; required?: boolean }>;
}

// ============================================================================
// Configuration
// ============================================================================

const API_INFO = {
  title: 'SuperInstance.AI API',
  version: '1.0.0',
  description: `# SuperInstance.AI API Reference

REST API for SuperInstance.AI backend services including session management, memory operations, escalation decisions, agent orchestration, and more.

## Authentication

Most endpoints require authentication via JWT bearer token or API key.

\`\`\`
Authorization: Bearer <token>
X-API-Key: <key>
\`\`\`

## Rate Limiting

API requests are rate limited based on your plan. The default limit is 100 requests per minute.

## Response Format

All API responses follow this structure:

\`\`\`json
{
  "success": true|false,
  "data": {},
  "error": {
    "code": "ERROR_CODE",
    "message": "Error description"
  },
  "meta": {
    "requestId": "uuid",
    "timestamp": 1234567890
  }
}
\`\`\``,
  contact: {
    name: 'SuperInstance.AI',
    url: 'https://superinstance.ai',
    email: 'api@superinstance.ai',
  },
  license: {
    name: 'MIT',
    url: 'https://github.com/SuperInstance/cognitivemill/blob/main/LICENSE',
  },
};

const SERVERS = [
  {
    url: 'https://api.superinstance.ai',
    description: 'Production server',
  },
  {
    url: 'https://staging-api.superinstance.ai',
    description: 'Staging server',
  },
  {
    url: 'http://localhost:8787',
    description: 'Local development',
  },
];

const TAGS = [
  { name: 'Session', description: 'Session management endpoints' },
  { name: 'Memory', description: 'Memory system endpoints' },
  { name: 'Escalation', description: 'Escalation engine endpoints' },
  { name: 'Training', description: 'Training data collection' },
  { name: 'Agent', description: 'Agent orchestration endpoints' },
  { name: 'Gateway', description: 'API gateway endpoints' },
  { name: 'Godot', description: 'Godot integration endpoints' },
  { name: 'Bazaar', description: 'Marketplace endpoints' },
  { name: 'Gamification', description: 'Gamification endpoints' },
  { name: 'GPU', description: 'GPU orchestration endpoints' },
  { name: 'Health', description: 'Health check endpoints' },
];

// ============================================================================
// Worker API Definitions
// ============================================================================

const WORKER_APIS: WorkerApiSpec[] = [
  {
    name: 'Gateway',
    path: 'gateway',
    routes: [
      {
        method: 'get',
        path: '/health',
        summary: 'Health check',
        description: 'Returns the health status of the API gateway',
        tags: ['Health'],
        operationId: 'getHealth',
        responses: {
          '200': {
            description: 'Gateway is healthy',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    status: { type: 'string', example: 'healthy' },
                    timestamp: { type: 'integer', example: 1234567890 },
                    services: {
                      type: 'object',
                      properties: {
                        gateway: { type: 'string' },
                        session: { type: 'string' },
                        memory: { type: 'string' },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      {
        method: 'get',
        path: '/metrics',
        summary: 'Gateway metrics',
        description: 'Returns request metrics and statistics',
        tags: ['Health'],
        operationId: 'getMetrics',
        responses: {
          '200': {
            description: 'Metrics data',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    totalRequests: { type: 'integer' },
                    successfulRequests: { type: 'integer' },
                    failedRequests: { type: 'integer' },
                    avgResponseTime: { type: 'number' },
                    p50ResponseTime: { type: 'number' },
                    p95ResponseTime: { type: 'number' },
                    p99ResponseTime: { type: 'number' },
                  },
                },
              },
            },
          },
        },
      },
    ],
    types: [],
  },
  {
    name: 'Session',
    path: 'session',
    routes: [
      {
        method: 'post',
        path: '/api/session',
        summary: 'Create session',
        description: 'Creates a new session for a user',
        tags: ['Session'],
        operationId: 'createSession',
        requestBody: {
          description: 'Session creation parameters',
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  userId: { type: 'string', description: 'User ID' },
                  productId: { type: 'string', description: 'Product identifier (studylog, dmlog, etc.)' },
                  metadata: {
                    type: 'object',
                    description: 'Additional session metadata',
                    additionalProperties: true,
                  },
                },
                required: ['userId'],
              },
            },
          },
        },
        responses: {
          '201': {
            description: 'Session created successfully',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/Session',
                },
              },
            },
          },
          '400': { description: 'Invalid request' },
        },
      },
      {
        method: 'get',
        path: '/api/session/{sessionId}',
        summary: 'Get session',
        description: 'Retrieves a session by ID',
        tags: ['Session'],
        operationId: 'getSession',
        parameters: [
          {
            name: 'sessionId',
            in: 'path',
            description: 'Session ID',
            required: true,
            schema: { type: 'string' },
          },
        ],
        responses: {
          '200': {
            description: 'Session data',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/Session',
                },
              },
            },
          },
          '404': { description: 'Session not found' },
        },
      },
      {
        method: 'put',
        path: '/api/session/{sessionId}',
        summary: 'Update session',
        description: 'Updates session data',
        tags: ['Session'],
        operationId: 'updateSession',
        parameters: [
          {
            name: 'sessionId',
            in: 'path',
            description: 'Session ID',
            required: true,
            schema: { type: 'string' },
          },
        ],
        requestBody: {
          description: 'Session update data',
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  phase: { type: 'string', enum: ['cognitive-mill', 'intelligence-ranch', 'sitka-sound', 'digital-twins'] },
                  metadata: {
                    type: 'object',
                    additionalProperties: true,
                  },
                },
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Session updated',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/Session',
                },
              },
            },
          },
          '404': { description: 'Session not found' },
        },
      },
      {
        method: 'delete',
        path: '/api/session/{sessionId}',
        summary: 'Close session',
        description: 'Closes an active session',
        tags: ['Session'],
        operationId: 'closeSession',
        parameters: [
          {
            name: 'sessionId',
            in: 'path',
            description: 'Session ID',
            required: true,
            schema: { type: 'string' },
          },
        ],
        responses: {
          '200': {
            description: 'Session closed',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean' },
                    sessionId: { type: 'string' },
                    closedAt: { type: 'integer' },
                  },
                },
              },
            },
          },
          '404': { description: 'Session not found' },
        },
      },
      {
        method: 'get',
        path: '/api/student/{userId}/sessions',
        summary: 'List student sessions',
        description: 'Lists all sessions for a student',
        tags: ['Session'],
        operationId: 'listStudentSessions',
        parameters: [
          {
            name: 'userId',
            in: 'path',
            description: 'User ID',
            required: true,
            schema: { type: 'string' },
          },
          {
            name: 'limit',
            in: 'query',
            description: 'Maximum number of sessions to return',
            schema: { type: 'integer', default: 10 },
          },
          {
            name: 'offset',
            in: 'query',
            description: 'Number of sessions to skip',
            schema: { type: 'integer', default: 0 },
          },
        ],
        responses: {
          '200': {
            description: 'List of sessions',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    sessions: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/Session' },
                    },
                    total: { type: 'integer' },
                    limit: { type: 'integer' },
                    offset: { type: 'integer' },
                  },
                },
              },
            },
          },
        },
      },
    ],
    types: [
      {
        name: 'Session',
        description: 'A user session',
        properties: {
          sessionId: { type: 'string', description: 'Unique session identifier' },
          userId: { type: 'string', description: 'User ID' },
          productId: { type: 'string', description: 'Product identifier' },
          phase: {
            type: 'string',
            description: 'Current learning phase',
            enum: ['cognitive-mill', 'intelligence-ranch', 'sitka-sound', 'digital-twins'],
          },
          status: {
            type: 'string',
            description: 'Session status',
            enum: ['active', 'paused', 'completed', 'closed'],
          },
          startedAt: { type: 'integer', description: 'Session start timestamp' },
          updatedAt: { type: 'integer', description: 'Last update timestamp' },
          metadata: { type: 'object', description: 'Additional session data' },
        },
      },
    ],
  },
  {
    name: 'Memory',
    path: 'memory',
    routes: [
      {
        method: 'post',
        path: '/api/memory',
        summary: 'Store memory',
        description: 'Stores a memory in the appropriate tier',
        tags: ['Memory'],
        operationId: 'storeMemory',
        requestBody: {
          description: 'Memory data',
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  sessionId: { type: 'string' },
                  tier: {
                    type: 'string',
                    enum: ['working', 'episodic', 'semantic', 'procedural', 'reflection', 'identity'],
                  },
                  content: { type: 'object', description: 'Memory content' },
                  importance: { type: 'number', description: 'Importance score (0-1)' },
                },
                required: ['sessionId', 'tier', 'content'],
              },
            },
          },
        },
        responses: {
          '201': {
            description: 'Memory stored',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/Memory' },
              },
            },
          },
        },
      },
      {
        method: 'get',
        path: '/api/memory/{memoryId}',
        summary: 'Get memory',
        description: 'Retrieves a memory by ID',
        tags: ['Memory'],
        operationId: 'getMemory',
        parameters: [
          {
            name: 'memoryId',
            in: 'path',
            description: 'Memory ID',
            required: true,
            schema: { type: 'string' },
          },
        ],
        responses: {
          '200': {
            description: 'Memory data',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/Memory' },
              },
            },
          },
        },
      },
      {
        method: 'post',
        path: '/api/memory/search',
        summary: 'Search memories',
        description: 'Searches memories by semantic similarity',
        tags: ['Memory'],
        operationId: 'searchMemories',
        requestBody: {
          description: 'Search parameters',
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  query: { type: 'string', description: 'Search query' },
                  tier: { type: 'string', description: 'Filter by tier' },
                  limit: { type: 'integer', default: 10 },
                  sessionId: { type: 'string', description: 'Filter by session' },
                },
                required: ['query'],
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Search results',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    results: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/Memory' },
                    },
                    total: { type: 'integer' },
                  },
                },
              },
            },
          },
        },
      },
      {
        method: 'post',
        path: '/api/memory/consolidate',
        summary: 'Consolidate memories',
        description: 'Runs memory consolidation from episodic to semantic/procedural',
        tags: ['Memory'],
        operationId: 'consolidateMemories',
        requestBody: {
          description: 'Consolidation parameters',
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  sessionId: { type: 'string' },
                  targetTiers: {
                    type: 'array',
                    items: { type: 'string' },
                    description: 'Target tiers for consolidation',
                  },
                },
                required: ['sessionId'],
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Consolidation results',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    consolidated: { type: 'integer', description: 'Number of memories consolidated' },
                    memories: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/Memory' },
                    },
                  },
                },
              },
            },
          },
        },
      },
    ],
    types: [
      {
        name: 'Memory',
        description: 'A stored memory',
        properties: {
          memoryId: { type: 'string' },
          sessionId: { type: 'string' },
          tier: {
            type: 'string',
            enum: ['working', 'episodic', 'semantic', 'procedural', 'reflection', 'identity'],
          },
          content: { type: 'object' },
          importance: { type: 'number' },
          embedding: {
            type: 'array',
            items: { type: 'number' },
            description: 'Vector embedding',
          },
          createdAt: { type: 'integer' },
          accessedAt: { type: 'integer' },
          accessCount: { type: 'integer' },
        },
      },
    ],
  },
  {
    name: 'Escalation',
    path: 'escalation',
    routes: [
      {
        method: 'post',
        path: '/api/escalation/route',
        summary: 'Route decision',
        description: 'Routes a decision to BOT/BRAIN/HUMAN based on context',
        tags: ['Escalation'],
        operationId: 'routeDecision',
        requestBody: {
          description: 'Decision context',
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  studentId: { type: 'string' },
                  situationType: { type: 'string' },
                  situationDescription: { type: 'string' },
                  stakes: { type: 'number', description: '0=trivial, 1=critical' },
                  urgencyMs: { type: 'integer', description: 'Time available for decision' },
                  progressRatio: { type: 'number', description: 'Student skill ratio (0-1)' },
                  availableResources: { type: 'object' },
                  similarDecisionsCount: { type: 'integer' },
                  recentFailures: { type: 'integer' },
                  currentPhase: {
                    type: 'string',
                    enum: ['cognitive-mill', 'intelligence-ranch', 'sitka-sound'],
                  },
                },
                required: ['studentId', 'situationType', 'situationDescription'],
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Routing decision',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    decisionId: { type: 'string' },
                    source: { type: 'string', enum: ['bot', 'brain', 'human'] },
                    reason: { type: 'string' },
                    confidenceRequired: { type: 'number' },
                    timeBudgetMs: { type: 'integer' },
                    allowFallback: { type: 'boolean' },
                    metadata: { type: 'object' },
                  },
                },
              },
            },
          },
        },
      },
      {
        method: 'post',
        path: '/api/escalation/escalate',
        summary: 'Escalate decision',
        description: 'Escalates a decision to the next level',
        tags: ['Escalation'],
        operationId: 'escalateDecision',
        requestBody: {
          description: 'Escalation request',
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  decisionId: { type: 'string' },
                  studentId: { type: 'string' },
                  reason: {
                    type: 'string',
                    enum: [
                      'low_confidence',
                      'high_stakes',
                      'novel_situation',
                      'time_critical',
                      'conflicting_bots',
                      'safety_concern',
                      'character_growth',
                      'player_request',
                      'cost_limit',
                      'student_stuck',
                      'new_concept',
                    ],
                  },
                  currentConfidence: { type: 'number' },
                },
                required: ['decisionId', 'studentId', 'reason'],
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Escalation result',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    escalatedTo: { type: 'string' },
                    escalatedFrom: { type: 'string' },
                    reason: { type: 'string' },
                    confidenceRequired: { type: 'number' },
                    success: { type: 'boolean' },
                  },
                },
              },
            },
          },
        },
      },
      {
        method: 'post',
        path: '/api/escalation/outcome',
        summary: 'Record outcome',
        description: 'Records the outcome of a decision',
        tags: ['Escalation'],
        operationId: 'recordOutcome',
        requestBody: {
          description: 'Outcome data',
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  decisionId: { type: 'string' },
                  studentId: { type: 'string' },
                  success: { type: 'boolean' },
                  details: { type: 'object' },
                },
                required: ['decisionId', 'studentId', 'success'],
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Outcome recorded',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean' },
                    message: { type: 'string' },
                    updatedThresholds: { type: 'object' },
                  },
                },
              },
            },
          },
        },
      },
      {
        method: 'get',
        path: '/api/escalation/stats/{studentId}',
        summary: 'Get student stats',
        description: 'Gets routing statistics for a student',
        tags: ['Escalation'],
        operationId: 'getStudentStats',
        parameters: [
          {
            name: 'studentId',
            in: 'path',
            description: 'Student ID',
            required: true,
            schema: { type: 'string' },
          },
        ],
        responses: {
          '200': {
            description: 'Student statistics',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/RoutingStats' },
              },
            },
          },
        },
      },
    ],
    types: [
      {
        name: 'RoutingStats',
        description: 'Routing statistics',
        properties: {
          studentId: { type: 'string' },
          totalDecisions: { type: 'integer' },
          botDecisions: { type: 'integer' },
          brainDecisions: { type: 'integer' },
          humanDecisions: { type: 'integer' },
          escalations: { type: 'integer' },
          escalationRate: { type: 'number' },
          successes: { type: 'integer' },
          failures: { type: 'integer' },
          successRate: { type: 'number' },
          avgConfidence: { type: 'number' },
          totalCost: { type: 'number' },
          baselineCost: { type: 'number' },
          costSavings: { type: 'number' },
          costReductionRatio: { type: 'number' },
        },
      },
    ],
  },
  {
    name: 'Training',
    path: 'training-collector',
    routes: [
      {
        method: 'post',
        path: '/api/training/record',
        summary: 'Record training data',
        description: 'Records decision and outcome data for training',
        tags: ['Training'],
        operationId: 'recordTrainingData',
        requestBody: {
          description: 'Training data',
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  sessionId: { type: 'string' },
                  studentId: { type: 'string' },
                  decisionType: { type: 'string' },
                  context: { type: 'object' },
                  decision: { type: 'object' },
                  outcome: { type: 'object' },
                  timestamp: { type: 'integer' },
                },
                required: ['sessionId', 'studentId', 'decisionType', 'context', 'decision'],
              },
            },
          },
        },
        responses: {
          '201': {
            description: 'Training data recorded',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean' },
                    recordId: { type: 'string' },
                  },
                },
              },
            },
          },
        },
      },
      {
        method: 'post',
        path: '/api/training/export',
        summary: 'Export training data',
        description: 'Exports training data for offline analysis',
        tags: ['Training'],
        operationId: 'exportTrainingData',
        requestBody: {
          description: 'Export parameters',
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  studentId: { type: 'string' },
                  startDate: { type: 'integer' },
                  endDate: { type: 'integer' },
                  format: { type: 'string', enum: ['json', 'csv', 'parquet'] },
                },
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Exported data file',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    url: { type: 'string', description: 'R2 presigned URL' },
                    expiresAt: { type: 'integer' },
                  },
                },
              },
            },
          },
        },
      },
    ],
    types: [],
  },
  {
    name: 'Agent Director',
    path: 'agent-director',
    routes: [
      {
        method: 'post',
        path: '/api/agent/orchestrate',
        summary: 'Orchestrate agents',
        description: 'Coordinates multiple agents for a task',
        tags: ['Agent'],
        operationId: 'orchestrateAgents',
        requestBody: {
          description: 'Orchestration request',
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  sessionId: { type: 'string' },
                  task: { type: 'string' },
                  agents: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        type: { type: 'string' },
                        role: { type: 'string' },
                        config: { type: 'object' },
                      },
                    },
                  },
                  workflow: { type: 'string', description: 'Workflow template ID' },
                },
                required: ['sessionId', 'task'],
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Orchestration result',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    orchestrationId: { type: 'string' },
                    status: { type: 'string' },
                    agents: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          agentId: { type: 'string' },
                          type: { type: 'string' },
                          status: { type: 'string' },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      {
        method: 'get',
        path: '/api/agent/orchestration/{orchestrationId}',
        summary: 'Get orchestration status',
        description: 'Gets the status of an orchestration',
        tags: ['Agent'],
        operationId: 'getOrchestrationStatus',
        parameters: [
          {
            name: 'orchestrationId',
            in: 'path',
            required: true,
            schema: { type: 'string' },
          },
        ],
        responses: {
          '200': {
            description: 'Orchestration status',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    orchestrationId: { type: 'string' },
                    status: { type: 'string', enum: ['pending', 'running', 'completed', 'failed'] },
                    agents: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          agentId: { type: 'string' },
                          type: { type: 'string' },
                          status: { type: 'string' },
                          result: { type: 'object' },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    ],
    types: [],
  },
  {
    name: 'MCP Server',
    path: 'mcp-server',
    routes: [
      {
        method: 'post',
        path: '/mcp',
        summary: 'MCP endpoint',
        description: 'Model Context Protocol server endpoint',
        tags: ['Agent'],
        operationId: 'mcpEndpoint',
        requestBody: {
          description: 'MCP request',
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  jsonrpc: { type: 'string', const: '2.0' },
                  id: { type: 'string' },
                  method: { type: 'string' },
                  params: { type: 'object' },
                },
                required: ['jsonrpc', 'id', 'method'],
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'MCP response',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    jsonrpc: { type: 'string' },
                    id: { type: 'string' },
                    result: { type: 'object' },
                  },
                },
              },
            },
          },
        },
      },
    ],
    types: [],
  },
];

// ============================================================================
// Utilities
// ============================================================================

function ensureDir(dir: string): void {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
}

function toOpenApiSchema(typeDef: TypeDefinition): SchemaObject {
  const properties: Record<string, SchemaObject> = {};
  const required: string[] = [];

  for (const [key, prop] of Object.entries(typeDef.properties)) {
    properties[key] = {
      type: prop.type,
      description: prop.description,
    };
    if (prop.required) {
      required.push(key);
    }
  }

  return {
    type: 'object',
    description: typeDef.description,
    properties,
    required: required.length > 0 ? required : undefined,
  };
}

// ============================================================================
// OpenAPI Spec Generation
// ============================================================================

function generateOpenApiSpec(): OpenApiSpec {
  const spec: OpenApiSpec = {
    openapi: '3.1.0',
    info: API_INFO,
    servers: SERVERS,
    tags: TAGS,
    paths: {},
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'JWT authentication token',
        },
        apiKey: {
          type: 'apiKey',
          in: 'header',
          name: 'X-API-Key',
          description: 'API key for service-to-service authentication',
        },
      },
      schemas: {},
      responses: {
        NotFound: {
          description: 'Resource not found',
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  error: { type: 'string' },
                  message: { type: 'string' },
                },
              },
            },
          },
        },
        BadRequest: {
          description: 'Invalid request',
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  error: { type: 'string' },
                  message: { type: 'string' },
                  details: { type: 'object' },
                },
              },
            },
          },
        },
        Unauthorized: {
          description: 'Authentication required',
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  error: { type: 'string' },
                  message: { type: 'string' },
                },
              },
            },
          },
        },
        RateLimitExceeded: {
          description: 'Rate limit exceeded',
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  error: { type: 'string' },
                  message: { type: 'string' },
                  retryAfter: { type: 'integer' },
                },
              },
            },
          },
        },
      },
    },
    security: [{ bearerAuth: [] }],
  };

  // Add worker routes and types
  for (const worker of WORKER_APIS) {
    for (const route of worker.routes) {
      if (!spec.paths[route.path]) {
        spec.paths[route.path] = {};
      }

      const operation: OperationObject = {
        tags: route.tags,
        summary: route.summary,
        description: route.description,
        operationId: route.operationId,
        parameters: route.parameters,
        requestBody: route.requestBody,
        responses: route.responses,
        security: route.security,
      };

      spec.paths[route.path][route.method.toLowerCase()] = operation;
    }

    // Add type definitions as schemas
    for (const typeDef of worker.types) {
      spec.components.schemas[typeDef.name] = toOpenApiSchema(typeDef);
    }
  }

  return spec;
}

// ============================================================================
// Output Generation
// ============================================================================

interface FormatOptions {
  json?: boolean;
  yaml?: boolean;
  markdown?: boolean;
  all?: boolean;
}

function parseArgs(args: string[]): FormatOptions {
  const options: FormatOptions = { all: true };

  for (const arg of args) {
    switch (arg) {
      case '--json':
        options.json = true;
        options.all = false;
        break;
      case '--yaml':
        options.yaml = true;
        options.all = false;
        break;
      case '--markdown':
      case '--md':
        options.markdown = true;
        options.all = false;
        break;
      case '--all':
        options.all = true;
        break;
    }
  }

  return options;
}

function toJson(spec: OpenApiSpec): string {
  return JSON.stringify(spec, null, 2);
}

function toYaml(spec: OpenApiSpec): string {
  let yaml = `openapi: ${spec.openapi}\n`;
  yaml += `info:\n`;
  yaml += `  title: ${spec.info.title}\n`;
  yaml += `  version: ${spec.info.version}\n`;
  yaml += `  description: |\n`;
  for (const line of spec.info.description.split('\n')) {
    yaml += `    ${line}\n`;
  }
  yaml += `  contact:\n`;
  yaml += `    name: ${spec.info.contact.name}\n`;
  yaml += `    url: ${spec.info.contact.url}\n`;
  if (spec.info.contact.email) {
    yaml += `    email: ${spec.info.contact.email}\n`;
  }
  yaml += `  license:\n`;
  yaml += `    name: ${spec.info.license.name}\n`;
  yaml += `    url: ${spec.info.license.url}\n`;

  yaml += `\nservers:\n`;
  for (const server of spec.servers) {
    yaml += `  - url: ${server.url}\n`;
    yaml += `    description: ${server.description}\n`;
  }

  yaml += `\ntags:\n`;
  for (const tag of spec.tags) {
    yaml += `  - name: ${tag.name}\n`;
    yaml += `    description: ${tag.description}\n`;
  }

  yaml += `\npaths:\n`;
  for (const [path, methods] of Object.entries(spec.paths)) {
    yaml += `  ${path}:\n`;
    for (const [method, operation] of Object.entries(methods)) {
      const op = operation as OperationObject;
      yaml += `    ${method}:\n`;
      if (op.summary) yaml += `      summary: ${op.summary}\n`;
      if (op.description) yaml += `      description: ${op.description}\n`;
      if (op.tags?.length) {
        yaml += `      tags:\n`;
        for (const tag of op.tags) yaml += `        - ${tag}\n`;
      }
      if (op.operationId) yaml += `      operationId: ${op.operationId}\n`;
      if (op.parameters?.length) {
        yaml += `      parameters:\n`;
        for (const param of op.parameters) {
          yaml += `        - name: ${param.name}\n`;
          yaml += `          in: ${param.in}\n`;
          yaml += `          required: ${param.required}\n`;
          if (param.description) yaml += `          description: ${param.description}\n`;
          yaml += `          schema:\n`;
          if (param.schema.type) yaml += `            type: ${param.schema.type}\n`;
          if (param.schema.format) yaml += `            format: ${param.schema.format}\n`;
        }
      }
      if (op.requestBody) {
        yaml += `      requestBody:\n`;
        if (op.requestBody.description) yaml += `        description: ${op.requestBody.description}\n`;
        yaml += `        required: ${op.requestBody.required}\n`;
        yaml += `        content:\n`;
        for (const [contentType, mediaType] of Object.entries(op.requestBody.content)) {
          yaml += `          ${contentType}:\n`;
          yaml += `            schema:\n`;
          // Simplified schema output
          const schema = mediaType.schema as SchemaObject;
          if (schema.type) yaml += `              type: ${schema.type}\n`;
          if (schema.$ref) yaml += `              $ref: ${schema.$ref}\n`;
        }
      }
      yaml += `      responses:\n`;
      for (const [code, response] of Object.entries(op.responses)) {
        yaml += `        '${code}':\n`;
        yaml += `          description: ${response.description}\n`;
        if (response.content) {
          yaml += `          content:\n`;
          for (const [contentType, mediaType] of Object.entries(response.content)) {
            yaml += `            ${contentType}:\n`;
            yaml += `              schema:\n`;
            const schema = mediaType.schema as SchemaObject;
            if (schema.type) yaml += `                type: ${schema.type}\n`;
            if (schema.$ref) yaml += `                $ref: ${schema.$ref}\n`;
          }
        }
      }
    }
  }

  yaml += `\ncomponents:\n`;
  yaml += `  securitySchemes:\n`;
  for (const [name, scheme] of Object.entries(spec.components.securitySchemes)) {
    yaml += `    ${name}:\n`;
    yaml += `      type: ${scheme.type}\n`;
    if (scheme.scheme) yaml += `      scheme: ${scheme.scheme}\n`;
    if (scheme.bearerFormat) yaml += `      bearerFormat: ${scheme.bearerFormat}\n`;
    if (scheme.name) yaml += `      name: ${scheme.name}\n`;
    if (scheme.in) yaml += `      in: ${scheme.in}\n`;
    if (scheme.description) yaml += `      description: ${scheme.description}\n`;
  }

  yaml += `  schemas:\n`;
  for (const [name, schema] of Object.entries(spec.components.schemas)) {
    yaml += `    ${name}:\n`;
    if (schema.type) yaml += `      type: ${schema.type}\n`;
    if (schema.description) yaml += `      description: ${schema.description}\n`;
    if (schema.properties) {
      yaml += `      properties:\n`;
      for (const [propName, propSchema] of Object.entries(schema.properties)) {
        yaml += `        ${propName}:\n`;
        if (propSchema.type) yaml += `          type: ${propSchema.type}\n`;
        if (propSchema.description) yaml += `          description: ${propSchema.description}\n`;
        if (propSchema.enum) yaml += `          enum: ${JSON.stringify(propSchema.enum)}\n`;
      }
    }
    if (schema.required?.length) {
      yaml += `      required:\n`;
      for (const req of schema.required) yaml += `        - ${req}\n`;
    }
  }

  yaml += `\nsecurity:\n`;
  for (const sec of spec.security || []) {
    yaml += `  - ${Object.keys(sec)[0]}: []\n`;
  }

  return yaml;
}

function toMarkdown(spec: OpenApiSpec): string {
  let md = `# ${spec.info.title} v${spec.info.version}\n\n`;
  md += `${spec.info.description}\n\n`;

  md += `## Table of Contents\n\n`;
  md += `- [Servers](#servers)\n`;
  md += `- [Authentication](#authentication)\n`;
  md += `- [API Endpoints](#api-endpoints)\n`;
  for (const tag of spec.tags) {
    md += `  - [${tag.name}](#${tag.name.toLowerCase().replace(/\s+/g, '-')})\n`;
  }
  md += `- [Models](#models)\n\n`;

  // Servers
  md += `## Servers\n\n`;
  md += `| URL | Description |\n`;
  md += `|-----|-------------|\n`;
  for (const server of spec.servers) {
    md += `| \`${server.url}\` | ${server.description} |\n`;
  }
  md += `\n`;

  // Authentication
  md += `## Authentication\n\n`;
  md += `### Bearer Auth\n\n`;
  md += `**Name:** bearerAuth\n\n`;
  md += `Use JWT bearer token in Authorization header:\n\n`;
  md += `\`\`\`\nAuthorization: Bearer <token>\n\`\`\`\n\n`;

  md += `### API Key\n\n`;
  md += `**Name:** apiKey\n\n`;
  md += `Use API key in X-API-Key header:\n\n`;
  md += `\`\`\`\nX-API-Key: <key>\n\`\`\`\n\n`;

  // Endpoints by tag
  md += `## API Endpoints\n\n`;

  for (const tag of spec.tags) {
    const tagRoutes: Array<{ path: string; method: string; op: OperationObject }> = [];

    for (const [path, methods] of Object.entries(spec.paths)) {
      for (const [method, op] of Object.entries(methods)) {
        if (op.tags?.includes(tag.name)) {
          tagRoutes.push({ path, method, op: op as OperationObject });
        }
      }
    }

    if (tagRoutes.length === 0) continue;

    md += `### ${tag.name}\n\n`;
    md += `${tag.description}\n\n`;

    for (const route of tagRoutes) {
      md += `#### ${route.method.toUpperCase()} ${route.path}\n\n`;
      if (route.op.summary) md += `${route.op.summary}\n\n`;
      if (route.op.description) md += `${route.op.description}\n\n`;

      if (route.op.parameters?.length) {
        md += `**Parameters:**\n\n`;
        md += `| Name | In | Type | Required | Description |\n`;
        md += `|------|-----|------|----------|-------------|\n`;
        for (const param of route.op.parameters) {
          md += `| ${param.name} | ${param.in} | ${param.schema.type || '-' } | ${param.required ? 'Yes' : 'No'} | ${param.description || '-'} |\n`;
        }
        md += `\n`;
      }

      if (route.op.requestBody) {
        md += `**Request Body:**\n\n`;
        const content = route.op.requestBody.content?.['application/json'];
        if (content?.schema) {
          md += `\`\`\`json\n`;
          // Simplified example
          md += JSON.stringify({ example: 'request body' }, null, 2);
          md += `\n\`\`\`\n\n`;
        }
      }

      md += `**Responses:**\n\n`;
      for (const [code, response] of Object.entries(route.op.responses)) {
        md += `- **${code}**: ${response.description}\n`;
      }
      md += `\n`;

      md += `---\n\n`;
    }
  }

  // Models
  md += `## Models\n\n`;
  for (const [name, schema] of Object.entries(spec.components.schemas)) {
    md += `### ${name}\n\n`;
    if (schema.description) md += `${schema.description}\n\n`;

    if (schema.properties) {
      md += `| Property | Type | Required | Description |\n`;
      md += `|----------|------|----------|-------------|\n`;
      for (const [propName, propSchema] of Object.entries(schema.properties)) {
        const required = schema.required?.includes(propName) ? 'Yes' : 'No';
        md += `| ${propName} | ${propSchema.type || '-'} | ${required} | ${propSchema.description || '-'} |\n`;
      }
      md += `\n`;
    }
  }

  md += `\n---\n\n`;
  md += `*Generated by SuperInstance.AI OpenAPI Generator*\n`;

  return md;
}

// ============================================================================
// Main
// ============================================================================

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const options = parseArgs(args);

  console.log('\x1b[1m\x1b[36mSuperInstance.AI OpenAPI Generator\x1b[0m\n');

  ensureDir(OUTPUT_DIR);

  const spec = generateOpenApiSpec();

  if (options.json || options.all) {
    const jsonPath = join(OUTPUT_DIR, 'openapi.json');
    writeFileSync(jsonPath, toJson(spec), 'utf-8');
    console.log(`\x1b[32m✓\x1b[0m Generated ${jsonPath}`);
  }

  if (options.yaml || options.all) {
    const yamlPath = join(OUTPUT_DIR, 'openapi.yaml');
    writeFileSync(yamlPath, toYaml(spec), 'utf-8');
    console.log(`\x1b[32m✓\x1b[0m Generated ${yamlPath}`);
  }

  if (options.markdown || options.all) {
    const mdPath = join(OUTPUT_DIR, 'openapi.md');
    writeFileSync(mdPath, toMarkdown(spec), 'utf-8');
    console.log(`\x1b[32m✓\x1b[0m Generated ${mdPath}`);
  }

  console.log('\n\x1b[36mOpenAPI specification generated successfully!\x1b[0m');
}

main().catch((error) => {
  console.error('\x1b[31m✗\x1b[0m Generation failed:', error.message);
  process.exit(1);
});
