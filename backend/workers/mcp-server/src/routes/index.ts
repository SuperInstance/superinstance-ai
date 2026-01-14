
async function sanitizeRequestData(request: Request): Promise<{
  valid: boolean;
  errors?: string[];
  data?: any;
}> {
  try {
    const rawData = await request.json();

    if (!rawData || typeof rawData !== 'object') {
      return { valid: false, errors: ['Invalid request format'] };
    }

    const sanitized: any = {};

    // Sanitize string fields recursively
    for (const [key, value] of Object.entries(rawData)) {
      if (typeof value === 'string') {
        // Basic XSS and injection protection
        sanitized[key] = SecurityUtils.sanitizeInput(value)
          .substring(0, 10000); // Max length
      } else if (Array.isArray(value)) {
        sanitized[key] = value.map(item =>
          typeof item === 'string' ? SecurityUtils.sanitizeInput(item) : item
        );
      } else {
        sanitized[key] = value;
      }
    }

    return { valid: true, data: sanitized };
  } catch (error) {
    console.error('Data sanitization error:', error);
    return { valid: false, errors: ['Invalid request data'] };
  }
}




// Worker-specific validation schema for mcp-server
const mcp-serverValidationSchema = {
  toolName: { type: 'string', required: true, maxLength: 100 },
  arguments: { type: 'string', required: true, maxLength: 1000 },
  parameters: { type: 'string', required: true, maxLength: 1000 },
  filePath: { type: 'string', required: true, maxLength: 512 },
  command: { type: 'string', required: true, maxLength: 1000 }
};

/**
 * Route Handlers
 *
 * Centralized route handling for MCP server endpoints.
 */


import { validateRequest } from '@superinstance/shared/validator';
import { SecurityUtils, RequestValidator } from '@superinstance/security';

// Maximum request sizes
const MAX_REQUEST_SIZE = {
  DEFAULT: 1024 * 1024, // 1MB
  IMAGE: 10 * 1024 * 1024, // 10MB
  AUDIO: 50 * 1024 * 1024 // 50MB
};

// Maximum string lengths
const MAX_STRING_LENGTH = {
  ID: 64,
  CONTENT: 10000,
  PROMPT: 50000,
  FILE_PATH: 512
};

import type { Env, ApiResponse } from '../types.js';
import { authenticateRequest } from '../auth.js';
import { compressResponse, compressibleJsonResponse } from '../compression.js';

// ============================================================================
// CORS Headers
// ============================================================================

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': process.env.ENVIRONMENT === 'production' ? 'null' : 'https://localhost:3000'*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-ID',
};

// ============================================================================
// Response Helpers
// ============================================================================

export function jsonResponse<T>(data: ApiResponse<T>, status = 200): Response {
  return Response.json(data, {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json',
    },
  });
}

export function errorResponse(
  message: string,
  code = 'INTERNAL_ERROR',
  status = 500
): Response {
  return jsonResponse(
    {
      success: false,
      error: { code, message },
      timestamp: Date.now(),
    },
    status
  );
}

export function successResponse<T>(data?: T): Response {
  return jsonResponse({
    success: true,
    data,
    timestamp: Date.now(),
  });
}

// ============================================================================
// Route Handler
// ============================================================================

export async function handleRoute(
  request: Request,
  env: Env,
  ctx: ExecutionContext
): Promise<Response> {
  // Handle CORS preflight
  if (request.method === 'OPTIONS') {
    return new Response($1, {
        ...$2,
        ...SecurityUtils.createSecurityHeaders(),
      });
  }

  const url = new URL(request.url);
  const path = url.pathname;

  try {
    let response: Response;

    // Health check
    if (path === '/' || path === '/health') {
      response = await handleHealthCheck();
      return compressResponse(response, request);
    }

    // MCP protocol endpoint
    if (path.startsWith('/mcp/')) {
      response = await handleMCPRoute(request, env, url);
      return compressResponse(response, request);
    }

    // IDE integration endpoints
    if (path.startsWith('/ide/')) {
      response = await handleIDERoute(request, env, url);
      return compressResponse(response, request);
    }

    // API endpoints
    if (path.startsWith('/api/')) {
      response = await handleAPIRoute(request, env, url);
      return compressResponse(response, request);
    }

    // 404
    response = errorResponse('Not found', 'NOT_FOUND', 404);
    return compressResponse(response, request);
  } catch (error) {
    console.error('[Route] Error:', error);
    const errorResp = errorResponse(
      error instanceof Error ? error.message : 'Internal server error',
      'INTERNAL_ERROR',
      500
    );
    return compressResponse(errorResp, request);
  }
}

// ============================================================================
// Health Check
// ============================================================================

async function handleHealthCheck(): Promise<Response> {
  return successResponse({
    status: 'healthy',
    service: 'superinstance-mcp-server',
    version: '1.0.0',
    uptime: process.uptime ? process.uptime() * 1000 : 0,
    timestamp: Date.now(),
  });
}

// ============================================================================
// MCP Routes
// ============================================================================

async function handleMCPRoute(
  request: Request,
  env: Env,
  url: URL
): Promise<Response> {
  const path = url.pathname.slice(4); // Remove '/mcp/'

  // MCP protocol endpoints
  switch (path) {
    case 'initialize':
      return handleMCPInitialize(request, env);

    case 'tools/list':
      return handleMCPToolsList(request, env);

    case 'tools/call':
      return handleMCPToolCall(request, env);

    case 'resources/list':
      return handleMCPResourcesList(request, env);

    case 'prompts/list':
      return handleMCPPromptsList(request, env);

    default:
      return errorResponse('Unknown MCP endpoint', 'NOT_FOUND', 404);
  }
}

async function handleMCPInitialize(request: Request, env: Env): Promise<Response> {
  const auth = await authenticateRequest(request, env);

  if (!auth.authenticated) {
    return errorResponse(auth.error || 'Authentication failed', 'AUTH_FAILED', 401);
  }

  try {
    const body = await request.json();

    return successResponse({
      protocolVersion: '2024-11-05',
      capabilities: {
        tools: {
          listChanged: true,
        },
        resources: {
          subscribe: false,
          listChanged: true,
        },
        prompts: {
          listChanged: false,
        },
      },
      serverInfo: {
        name: 'superinstance-mcp-server',
        version: '1.0.0',
      },
    });
  } catch (error) {
    return errorResponse(
      'Invalid initialize request',
      'INVALID_REQUEST',
      400
    );
  }
}

async function handleMCPToolsList(request: Request, env: Env): Promise<Response> {
  const auth = await authenticateRequest(request, env);

  if (!auth.authenticated) {
    return errorResponse(auth.error || 'Authentication failed', 'AUTH_FAILED', 401);
  }

  // Import tools dynamically
  const { studyLogTools } = await import('../tools/studylog-tools.js');
  const { godotTools } = await import('../tools/godot-tools.js');
  const { assetTools } = await import('../tools/asset-tools.js');
  const { marketplaceTools } = await import('../tools/marketplace-tools.js');
  const { openHandsTools } = await import('../tools/openhands-tools.js');

  const allTools = [
    ...studyLogTools,
    ...godotTools,
    ...assetTools,
    ...marketplaceTools,
    ...openHandsTools,
  ];

  return successResponse({
    tools: allTools,
  });
}

async function handleMCPToolCall(request: Request, env: Env): Promise<Response> {
  const auth = await authenticateRequest(request, env);

  if (!auth.authenticated) {
    return errorResponse(auth.error || 'Authentication failed', 'AUTH_FAILED', 401);
  }

  if (!auth.claims) {
    return errorResponse('Invalid claims', 'AUTH_FAILED', 401);
  }

  try {
    const body = await request.json();
    const { name, arguments: args } = body;

    // Check permissions
    const { validateToolAccess } = await import('../auth.js');
    if (!validateToolAccess(auth.claims.permissions, name)) {
      return errorResponse(
        'Insufficient permissions for this tool',
        'PERMISSION_DENIED',
        403
      );
    }

    // Check rate limit
    const rateLimitOk = await checkRateLimit(env, auth.claims.sub, name);
    if (!rateLimitOk) {
      return errorResponse(
        'Rate limit exceeded',
        'RATE_LIMIT_EXCEEDED',
        429
      );
    }

    // Route to appropriate tool handler
    const result = await executeTool(name, args, env);

    return successResponse({
      content: result.content,
      isError: result.isError,
      metadata: result.metadata,
    });
  } catch (error) {
    return errorResponse(
      `Tool execution failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      'TOOL_EXECUTION_FAILED',
      500
    );
  }
}

async function handleMCPResourcesList(request: Request, env: Env): Promise<Response> {
  const auth = await authenticateRequest(request, env);

  if (!auth.authenticated) {
    return errorResponse(auth.error || 'Authentication failed', 'AUTH_FAILED', 401);
  }

  return successResponse({
    resources: [],
  });
}

async function handleMCPPromptsList(request: Request, env: Env): Promise<Response> {
  const auth = await authenticateRequest(request, env);

  if (!auth.authenticated) {
    return errorResponse(auth.error || 'Authentication failed', 'AUTH_FAILED', 401);
  }

  return successResponse({
    prompts: [],
  });
}

// ============================================================================
// IDE Integration Routes
// ============================================================================

async function handleIDERoute(
  request: Request,
  env: Env,
  url: URL
): Promise<Response> {
  const path = url.pathname.slice(4); // Remove '/ide/'
  const segments = path.split('/').filter(Boolean);
  const ide = segments[0];

  switch (ide) {
    case 'vscode':
      return handleVSCodeRoute(request, env, segments);

    case 'cursor':
      return handleCursorRoute(request, env, segments);

    case 'windsurf':
      return handleWindsurfRoute(request, env, segments);

    default:
      return errorResponse('Unknown IDE', 'NOT_FOUND', 404);
  }
}

async function handleVSCodeRoute(
  request: Request,
  env: Env,
  segments: string[]
): Promise<Response> {
  const { handleVSCodeConnection, handleVSCodeCommand } = await import('../vscode.js');
  const { studyLogTools, godotTools, assetTools, marketplaceTools } = await Promise.all([
    import('../tools/studylog-tools.js'),
    import('../tools/godot-tools.js'),
    import('../tools/asset-tools.js'),
    import('../tools/marketplace-tools.js'),
  ]);

  const allTools = [
    ...studyLogTools.studyLogTools,
    ...godotTools.godotTools,
    ...assetTools.assetTools,
    ...marketplaceTools.marketplaceTools,
  ];

  if (segments[1] === 'connect') {
    return handleVSCodeConnection(request, env);
  }

  if (segments[1] === 'command') {
    return handleVSCodeCommand(request, env, allTools);
  }

  return errorResponse('Unknown VS Code endpoint', 'NOT_FOUND', 404);
}

async function handleCursorRoute(
  request: Request,
  env: Env,
  segments: string[]
): Promise<Response> {
  const {
    handleCursorConnection,
    handleCursorToolExecution,
    handleCursorContextRequest,
  } = await import('../cursor.js');

  const { studyLogTools } = await import('../tools/studylog-tools.js');
  const { godotTools } = await import('../tools/godot-tools.js');
  const { assetTools } = await import('../tools/asset-tools.js');
  const { marketplaceTools } = await import('../tools/marketplace-tools.js');

  const allTools = [
    ...studyLogTools.studyLogTools,
    ...godotTools.godotTools,
    ...assetTools.assetTools,
    ...marketplaceTools.marketplaceTools,
  ];

  if (segments[1] === 'connect') {
    return handleCursorConnection(request, env);
  }

  if (segments[1] === 'execute') {
    return handleCursorToolExecution(request, env, allTools);
  }

  if (segments[1] === 'context') {
    return handleCursorContextRequest(request, env);
  }

  return errorResponse('Unknown Cursor endpoint', 'NOT_FOUND', 404);
}

async function handleWindsurfRoute(
  request: Request,
  env: Env,
  segments: string[]
): Promise<Response> {
  const {
    handleWindsurfConnection,
    handleWindsurfWorkspaceSync,
    handleWindsurfCollaboration,
    handleWindsurfHotReload,
  } = await import('../windsurf.js');

  if (segments[1] === 'connect') {
    return handleWindsurfConnection(request, env);
  }

  if (segments[1] === 'sync') {
    return handleWindsurfWorkspaceSync(request, env);
  }

  if (segments[1] === 'collaborate') {
    return handleWindsurfCollaboration(request, env);
  }

  if (segments[1] === 'reload') {
    return handleWindsurfHotReload(request, env);
  }

  return errorResponse('Unknown Windsurf endpoint', 'NOT_FOUND', 404);
}

// ============================================================================
// API Routes
// ============================================================================

async function handleAPIRoute(
  request: Request,
  env: Env,
  url: URL
): Promise<Response> {
  const path = url.pathname.slice(5); // Remove '/api/'

  switch (path) {
    case 'tools':
      return handleAPIListTools(request, env);

    case 'execute':
      return handleAPIExecuteTool(request, env);

    default:
      return errorResponse('Unknown API endpoint', 'NOT_FOUND', 404);
  }
}

async function handleAPIListTools(request: Request, env: Env): Promise<Response> {
  const { studyLogTools } = await import('../tools/studylog-tools.js');
  const { godotTools } = await import('../tools/godot-tools.js');
  const { assetTools } = await import('../tools/asset-tools.js');
  const { marketplaceTools } = await import('../tools/marketplace-tools.js');

  const allTools = [
    ...studyLogTools.studyLogTools,
    ...godotTools.godotTools,
    ...assetTools.assetTools,
    ...marketplaceTools.marketplaceTools,
  ];

  return successResponse({
    tools: allTools,
    total: allTools.length,
    categories: ['StudyLoG', 'Godot', 'Assets', 'Marketplace'],
  });
}

async function handleAPIExecuteTool(request: Request, env: Env): Promise<Response> {
  const auth = await authenticateRequest(request, env);

  if (!auth.authenticated) {
    return errorResponse(auth.error || 'Authentication failed', 'AUTH_FAILED', 401);
  }

  try {
    const body = await request.json();
    const { tool, arguments: args } = body;

    const result = await executeTool(tool, args, env);

    return successResponse(result);
  } catch (error) {
    return errorResponse(
      `Execution failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      'EXECUTION_FAILED',
      500
    );
  }
}

// ============================================================================
// Helper Functions
// ============================================================================

async function executeTool(
  toolName: string,
  args: Record<string, unknown>,
  env: Env
): Promise<{ content: unknown[]; isError?: boolean; metadata?: Record<string, unknown> }> {
  // Import tool implementations
  const {
    studylogGeneratePuzzle,
    studylogValidateCode,
    studylogGetHints,
    studylogAnalyzeProgress,
  } = await import('../tools/studylog-tools.js');

  const {
    godotCreateScene,
    godotGenerateScript,
    godotHotReload,
  } = await import('../tools/godot-tools.js');

  const {
    assetGenerate3D,
    assetGenerateAudio,
  } = await import('../tools/asset-tools.js');

  const {
    marketplacePublish,
    marketplaceSearch,
    marketplaceGetDetails,
  } = await import('../tools/marketplace-tools.js');

  const {
    openHandsFileRead,
    openHandsFileWrite,
    openHandsCommandExecute,
    openHandsWorkspaceSearch,
    openHandsRunTest,
    openHandsListFiles,
    openHandsGetDiff,
    openHandsGetInfo,
  } = await import('../tools/openhands-tools.js');

  // Route to appropriate tool
  switch (toolName) {
    case 'studylog_generate_puzzle':
      return studylogGeneratePuzzle(args as any, env);

    case 'studylog_validate_code':
      return studylogValidateCode(args as any, env);

    case 'studylog_get_hints':
      return studylogGetHints(args as any, env);

    case 'studylog_analyze_progress':
      return studylogAnalyzeProgress(args as any, env);

    case 'godot_create_scene':
      return godotCreateScene(args as any, env);

    case 'godot_generate_script':
      return godotGenerateScript(args as any, env);

    case 'godot_hot_reload':
      return godotHotReload(args as any, env);

    case 'asset_generate_3d':
      return assetGenerate3D(args as any, env);

    case 'asset_generate_audio':
      return assetGenerateAudio(args as any, env);

    case 'marketplace_publish':
      return marketplacePublish(args as any, env);

    case 'marketplace_search':
      return marketplaceSearch(args as any, env);

    case 'marketplace_get_details':
      return marketplaceGetDetails(args as any, env);

    // OpenHands tools
    case 'openhands_file_read':
      return openHandsFileRead(args as any, env);

    case 'openhands_file_write':
      return openHandsFileWrite(args as any, env);

    case 'openhands_command_execute':
      return openHandsCommandExecute(args as any, env);

    case 'openhands_workspace_search':
      return openHandsWorkspaceSearch(args as any, env);

    case 'openhands_run_test':
      return openHandsRunTest(args as any, env);

    case 'openhands_list_files':
      return openHandsListFiles(args as any, env);

    case 'openhands_get_diff':
      return openHandsGetDiff(args as any, env);

    case 'openhands_get_info':
      return openHandsGetInfo(args as any, env);

    default:
      return {
        content: [{ type: 'text', text: `Unknown tool: ${toolName}` }],
        isError: true,
      };
  }
}

async function checkRateLimit(
  env: Env,
  subject: string,
  toolName: string
): Promise<boolean> {
  if (!env.RATE_LIMITS) return true;

  const key = `rate_limit:${subject}:${toolName}`;
  const now = Date.now();
  const windowMs = 60000; // 1 minute

  try {
    const entry = await env.RATE_LIMITS.get(key, 'json');

    if (entry) {
      const limit = entry as { count: number; resetAt: number };
      if (now < limit.resetAt && limit.count >= 100) {
        return false;
      }
    }

    // Increment counter
    const newCount = entry ? (entry as any).count + 1 : 1;
    await env.RATE_LIMITS.put(
      key,
      JSON.stringify({
        count: newCount,
        resetAt: now + windowMs,
      }),
      { expirationTtl: 60 }
    );

    return true;
  } catch (error) {
    console.error('[RateLimit] Error:', error);
    return true; // Fail open
  }
}
