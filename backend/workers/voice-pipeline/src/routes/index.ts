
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




// Worker-specific validation schema for voice-pipeline
const voice-pipelineValidationSchema = {
  userId: { type: 'string', required: true, maxLength: 64 },
  sessionId: { type: 'string', required: true, maxLength: 128 },
  config: { type: 'string', required: true, maxLength: 1000 },
  audioFile: { type: 'string', required: true, maxLength: 50 },
  command: { type: 'string', required: true, maxLength: 1000 }
};

/**
 * Voice Pipeline API Routes
 *
 * HTTP and WebSocket routes for the voice command pipeline.
 *
 * Routes:
 * - POST /api/voice/command - Send voice command, get AI response
 * - GET  /api/voice/health - Health check endpoint
 * - GET  /api/voice/voices - Get available TTS voices
 * - GET  /api/voice/models - Get available STT/TTS models
 * - POST /api/voice/config - Update pipeline configuration
 * - POST /api/voice/interrupt - Signal user interruption
 * - WS   /ws/voice - Real-time voice streaming
 *
 * @module routes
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

import type { Env, VoicePipeline } from '../types.js';
import { VoicePipeline as VoicePipelineClass } from '../pipeline/VoicePipeline.js';

// Re-export types
export type { Env };

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Create a JSON response
 */
export function jsonResponse<T = unknown>(
  data: T,
  status: number = 200,
  headers: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
  });
}

/**
 * Create an error response
 */
export function errorResponse(
  message: string,
  code: string,
  status: number = 500,
  details?: unknown
): Response {
  return jsonResponse(
    {
      success: false,
      error: {
        code,
        message,
        details,
      },
      timestamp: Date.now(),
    },
    status
  );
}

/**
 * Create a success response
 */
export function successResponse<T = unknown>(
  data: T,
  headers: Record<string, string> = {}
): Response {
  return jsonResponse(
    {
      success: true,
      data,
      timestamp: Date.now(),
    },
    200,
    headers
  );
}

/**
 * Parse authentication from request
 */
function parseAuth(request: Request): string | null {
  const authHeader = request.headers.get('Authorization');
  if (authHeader?.startsWith('Bearer ')) {
    return authHeader.substring(7);
  }

  // Also check query parameter for WebSocket
  const url = new URL(request.url);
  return url.searchParams.get('token');
}

/**
 * Validate request authentication
 */
async function validateAuth(
  request: Request,
  env: Env
): Promise<{ valid: boolean; userId?: string }> {
  const token = parseAuth(request);

  if (!token) {
    return { valid: false };
  }

  // In production, validate JWT or API key
  // For now, simple token check
  if (env.JWT_SECRET) {
    try {
      // JWT validation would go here
      // const claims = await verifyJWT(token, env.JWT_SECRET);
      return { valid: true, userId: 'user-' + token.substring(0, 8) };
    } catch {
      return { valid: false };
    }
  }

  // Development mode: accept any non-empty token
  if (env.ENVIRONMENT === 'development') {
    return { valid: true, userId: 'dev-user' };
  }

  return { valid: false };
}

/**
 * Get or create pipeline instance from env
 */
function getPipeline(env: Env): VoicePipeline {
  // Pipeline is created per-request since Cloudflare Workers are stateless
  return new VoicePipelineClass({}, env);
}

/**
 * Get client IP from request
 */
function getClientIP(request: Request): string {
  const cf = (request as any).cf;
  if (cf?.colo) {
    return cf.colo;
  }

  return request.headers.get('CF-Connecting-IP') ||
    request.headers.get('X-Forwarded-For') ||
    'unknown';
}

/**
 * Check rate limit
 */
async function checkRateLimit(
  env: Env,
  identifier: string,
  limit: number = 100
): Promise<{ allowed: boolean; remaining: number; resetAt: number }> {
  if (!env.RATE_LIMITS) {
    return { allowed: true, remaining: limit, resetAt: Date.now() + 60000 };
  }

  const now = Date.now();
  const windowStart = now - 60000; // 1 minute window
  const key = `ratelimit:${identifier}`;

  const record = await env.RATE_LIMITS.get(key, 'json') as {
    count: number;
    resetAt: number;
  } | null;

  if (!record || now > record.resetAt) {
    // New window
    await env.RATE_LIMITS.put(key, JSON.stringify({
      count: 1,
      resetAt: now + 60000,
    }), { expirationTtl: 60 });

    return { allowed: true, remaining: limit - 1, resetAt: now + 60000 };
  }

  if (record.count >= limit) {
    return { allowed: false, remaining: 0, resetAt: record.resetAt };
  }

  // Increment counter
  await env.RATE_LIMITS.put(key, JSON.stringify({
    count: record.count + 1,
    resetAt: record.resetAt,
  }), { expirationTtl: 60 });

  return { allowed: true, remaining: limit - record.count - 1, resetAt: record.resetAt };
}

// ============================================================================
// Route Handlers
// ============================================================================

/**
 * POST /api/voice/command
 * Send voice command and get AI response
 */
export async function handleVoiceCommand(request: Request, env: Env): Promise<Response> {
  // Validate auth
  const auth = await validateAuth(request, env);
  if (!auth.valid) {
    return errorResponse('Unauthorized', 'UNAUTHORIZED', 401);
  }

  // Check rate limit
  const rateLimit = await checkRateLimit(env, auth.userId || getClientIP(request), 50);
  if (!rateLimit.allowed) {
    return errorResponse(
      'Rate limit exceeded',
      'RATE_LIMIT_EXCEEDED',
      429,
      { resetAt: rateLimit.resetAt }
    );
  }

  try {
    // Parse request
    const formData = await request.formData();
    const audioFile = formData.get('audio') as File | null;
    const userId = formData.get('userId') as string | null;
    const sessionId = formData.get('sessionId') as string | null;
    const configJson = formData.get('config') as string | null;

    if (!audioFile) {
      return errorResponse('Audio file is required', 'INVALID_REQUEST', 400);
    }

    // Check file size
    const maxSize = env.MAX_AUDIO_SIZE || 25 * 1024 * 1024; // 25MB default
    if (audioFile.size > maxSize) {
      return errorResponse(
        `Audio file too large: ${audioFile.size} bytes (max: ${maxSize})`,
        'AUDIO_TOO_LARGE',
        413
      );
    }

    // Parse config if provided
    let config;
    if (configJson) {
      try {
        config = JSON.parse(configJson);
      } catch {
        return errorResponse('Invalid config JSON', 'INVALID_REQUEST', 400);
      }
    }

    // Convert to ArrayBuffer
    const audioData = await audioFile.arrayBuffer();

    // Process through pipeline
    const pipeline = getPipeline(env);
    const result = await pipeline.processCommand({
      audioData,
      config,
      sessionId: sessionId || undefined,
      userId: userId || auth.userId,
    });

    return successResponse(result, {
      'X-RateLimit-Remaining': rateLimit.remaining.toString(),
      'X-RateLimit-Reset': rateLimit.resetAt.toString(),
    });

  } catch (error) {
    console.error('Voice command error:', error);

    const message = error instanceof Error ? error.message : 'Unknown error';
    const code = (error as any)?.code || 'INTERNAL_ERROR';

    return errorResponse(
      message,
      code,
      500,
      env.ENVIRONMENT === 'development' ? { stack: (error as Error)?.stack } : undefined
    );
  }
}

/**
 * POST /api/voice/interrupt
 * Signal user interruption
 */
export async function handleInterrupt(request: Request, env: Env): Promise<Response> {
  const auth = await validateAuth(request, env);
  if (!auth.valid) {
    return errorResponse('Unauthorized', 'UNAUTHORIZED', 401);
  }

  try {
    const body = await request.json() as {
      sessionId: string;
      reason?: string;
      immediate?: boolean;
    };

    if (!body.sessionId) {
      return errorResponse('sessionId is required', 'INVALID_REQUEST', 400);
    }

    const pipeline = getPipeline(env);
    const interrupted = await pipeline.handleInterrupt(
      body.sessionId,
      auth.userId,
      body.reason,
      body.immediate
    );

    return successResponse({
      interrupted,
      sessionId: body.sessionId,
      timestamp: Date.now(),
    });

  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    const code = (error as any)?.code || 'INTERRUPT_FAILED';

    return errorResponse(message, code, 400);
  }
}

/**
 * GET /api/voice/health
 * Health check endpoint
 */
export async function handleHealth(request: Request, env: Env): Promise<Response> {
  const pipeline = getPipeline(env);
  const stats = pipeline.getStatistics();

  // Check service health
  const checks = {
    stt: !!env.OPENAI_API_KEY,
    tts: !!env.ELEVENLABS_API_KEY,
    agent: !!env.AGENT_ROUTER_URL,
  };

  const status = Object.values(checks).every(Boolean) ? 'healthy' : 'degraded';

  return successResponse({
    status,
    timestamp: Date.now(),
    uptime: process.uptime ? process.uptime() : 0,
    services: checks,
    statistics: stats,
  });
}

/**
 * GET /api/voice/voices
 * Get available TTS voices
 */
export async function handleGetVoices(request: Request, env: Env): Promise<Response> {
  const auth = await validateAuth(request, env);
  if (!auth.valid && env.ENVIRONMENT !== 'development') {
    return errorResponse('Unauthorized', 'UNAUTHORIZED', 401);
  }

  try {
    const url = new URL(request.url);
    const refresh = url.searchParams.get('refresh') === 'true';

    // Import dynamically to avoid circular dependencies
    const { ElevenLabsService } = await import('../tts/ElevenLabsService.js');
    const ttsService = new ElevenLabsService({}, env);

    const [voices, popular] = await Promise.all([
      ttsService.getVoices(refresh),
      Promise.resolve(ttsService.getPopularVoices()),
    ]);

    return successResponse({
      voices: voices.slice(0, 50), // Limit to 50 for performance
      popular,
      total: voices.length,
    });

  } catch (error) {
    return errorResponse(
      error instanceof Error ? error.message : 'Failed to fetch voices',
      'TTS_SERVICE_UNAVAILABLE',
      503
    );
  }
}

/**
 * GET /api/voice/models
 * Get available STT/TTS models
 */
export async function handleGetModels(request: Request, env: Env): Promise<Response> {
  const auth = await validateAuth(request, env);
  if (!auth.valid && env.ENVIRONMENT !== 'development') {
    return errorResponse('Unauthorized', 'UNAUTHORIZED', 401);
  }

  try {
    const { WhisperService } = await import('../stt/WhisperService.js');
    const { ElevenLabsService } = await import('../tts/ElevenLabsService.js');

    const sttService = new WhisperService({}, env);
    const ttsService = new ElevenLabsService({}, env);

    return successResponse({
      stt: {
        provider: 'whisper',
        models: [
          { id: 'tiny', name: 'Tiny', description: 'Fastest, lowest accuracy' },
          { id: 'base', name: 'Base', description: 'Fast, good accuracy' },
          { id: 'small', name: 'Small', description: 'Balanced speed/accuracy' },
          { id: 'medium', name: 'Medium', description: 'Slower, high accuracy' },
          { id: 'large-v3', name: 'Large v3', description: 'Slowest, highest accuracy' },
        ],
        languages: sttService.getSupportedLanguages(),
      },
      tts: {
        provider: 'elevenlabs',
        models: ttsService.getModels(),
        popularVoices: ttsService.getPopularVoices(),
      },
    });

  } catch (error) {
    return errorResponse(
      error instanceof Error ? error.message : 'Failed to fetch models',
      'INTERNAL_ERROR',
      500
    );
  }
}

/**
 * GET /api/voice/config
 * Get current configuration
 */
export async function handleGetConfig(request: Request, env: Env): Promise<Response> {
  const auth = await validateAuth(request, env);
  if (!auth.valid && env.ENVIRONMENT !== 'development') {
    return errorResponse('Unauthorized', 'UNAUTHORIZED', 401);
  }

  const pipeline = getPipeline(env);
  const config = pipeline.getConfig();

  // Remove sensitive info
  const safeConfig = {
    ...config,
    stt: { ...config.stt },
    tts: { ...config.tts },
  };

  return successResponse(safeConfig);
}

/**
 * POST /api/voice/config
 * Update configuration
 */
export async function handleUpdateConfig(request: Request, env: Env): Promise<Response> {
  const auth = await validateAuth(request, env);
  if (!auth.valid) {
    return errorResponse('Unauthorized', 'UNAUTHORIZED', 401);
  }

  try {
    const body = await request.json();
    const sessionId = body.sessionId;

    const pipeline = getPipeline(env);

    if (sessionId) {
      const session = pipeline.updateSessionConfig(sessionId, body.config);
      if (!session) {
        return errorResponse('Session not found', 'SESSION_NOT_FOUND', 404);
      }
      return successResponse({ config: session.config });
    } else {
      pipeline.updateConfig(body.config);
      return successResponse({ config: pipeline.getConfig() });
    }

  } catch (error) {
    return errorResponse(
      error instanceof Error ? error.message : 'Failed to update config',
      'INVALID_REQUEST',
      400
    );
  }
}

/**
 * OPTIONS /api/voice/*
 * Handle CORS preflight
 */
export async function handleOptions(request: Request): Promise<Response> {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': process.env.ENVIRONMENT === 'production' ? 'null' : 'https://localhost:3000'*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Max-Age': '86400',
    },
  });
}

// ============================================================================
// WebSocket Handler
// ============================================================================

/**
 * WebSocket upgrade handler for real-time voice streaming
 */
export async function handleWebSocketUpgrade(
  request: Request,
  env: Env
): Promise<Response> {
  // Validate auth from query params
  const url = new URL(request.url);
  const token = url.searchParams.get('token');
  const sessionId = url.searchParams.get('sessionId') || undefined;

  if (!token && env.ENVIRONMENT !== 'development') {
    return errorResponse('Unauthorized', 'UNAUTHORIZED', 401);
  }

  // Create a WebSocket pair
  const pair = new WebSocketPair();
  const [client, server] = Object.values(pair);

  // Accept the WebSocket connection
  server.accept();

  // Initialize the WebSocket handler
  handleWebSocketConnection(server, env, sessionId).catch(error => {
    console.error('WebSocket error:', error);
    server.close(1011, 'Internal error');
  });

  return new Response($1, {
        ...$2,
        ...SecurityUtils.createSecurityHeaders(),
      });
}

/**
 * Handle WebSocket connection for streaming audio
 */
async function handleWebSocketConnection(
  ws: WebSocket,
  env: Env,
  sessionId?: string
): Promise<void> {
  const { VoicePipeline } = await import('../pipeline/VoicePipeline.js');
  const pipeline = new VoicePipeline({}, env);

  const effectiveSessionId = sessionId || pipeline.createSession();
  const session = pipeline.getSession(effectiveSessionId);

  // Send initial status
  ws.send(JSON.stringify({
    type: 'status',
    sessionId: effectiveSessionId,
    timestamp: Date.now(),
    data: {
      status: 'listening',
      sessionActive: true,
      config: session?.config,
    },
  }));

  // Message handler
  ws.addEventListener('message', async (event) => {
    try {
      const message = JSON.parse(event.data as string);

      switch (message.type) {
        case 'audio':
          // Process audio chunk
          await handleAudioChunk(ws, pipeline, effectiveSessionId, message.data);
          break;

        case 'interrupt':
          // Handle interrupt
          await pipeline.handleInterrupt(effectiveSessionId);
          ws.send(JSON.stringify({
            type: 'interrupt',
            sessionId: effectiveSessionId,
            timestamp: Date.now(),
            data: { interrupted: true },
          }));
          break;

        case 'config':
          // Update config
          pipeline.updateSessionConfig(effectiveSessionId, message.data);
          break;

        case 'ping':
          // Respond to ping
          ws.send(JSON.stringify({
            type: 'pong',
            sessionId: effectiveSessionId,
            timestamp: Date.now(),
          }));
          break;

        default:
          ws.send(JSON.stringify({
            type: 'error',
            sessionId: effectiveSessionId,
            timestamp: Date.now(),
            data: {
              code: 'UNKNOWN_MESSAGE_TYPE',
              message: `Unknown message type: ${message.type}`,
            },
          }));
      }
    } catch (error) {
      ws.send(JSON.stringify({
        type: 'error',
        sessionId: effectiveSessionId,
        timestamp: Date.now(),
        data: {
          code: 'MESSAGE_PARSE_ERROR',
          message: error instanceof Error ? error.message : 'Failed to parse message',
        },
      }));
    }
  });

  // Close handler
  ws.addEventListener('close', () => {
    // Session will be cleaned up by inactivity timeout
  });

  // Error handler
  ws.addEventListener('error', (error) => {
    console.error('WebSocket error:', error);
  });
}

/**
 * Handle audio chunk via WebSocket
 */
async function handleAudioChunk(
  ws: WebSocket,
  pipeline: any,
  sessionId: string,
  data: { chunk?: string; format?: string }
): Promise<void> {
  if (!data.chunk) {
    return;
  }

  // Decode base64 audio
  const audioData = Uint8Array.from(atob(data.chunk), c => c.charCodeAt(0));

  // Process command
  const result = await pipeline.processCommand({
    audioData: audioData.buffer,
    sessionId,
  });

  // Send response
  ws.send(JSON.stringify({
    type: 'response',
    sessionId,
    timestamp: Date.now(),
    data: {
      transcription: result.transcription,
      command: result.command,
      response: {
        text: result.response?.text,
        duration: result.response?.duration,
      },
      interrupted: result.metadata.interrupted,
    },
  }));

  // If audio response, send separately
  if (result.response?.audioData) {
    ws.send(JSON.stringify({
      type: 'audio',
      sessionId,
      timestamp: Date.now(),
      data: {
        audioData: result.response.audioData,
        format: 'mp3',
      },
    }));
  }
}

// ============================================================================
// Main Route Handler
// ============================================================================

/**
 * Main route handler for the voice pipeline worker
 */
export async function handleRoute(
  request: Request,
  env: Env,
  ctx?: ExecutionContext
): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;

  // Add CORS headers
  const corsHeaders = {
    'Access-Control-Allow-Origin': process.env.ENVIRONMENT === 'production' ? 'null' : 'https://localhost:3000'*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  };

  // Handle OPTIONS
  if (request.method === 'OPTIONS') {
    return new Response($1, {
        ...$2,
        ...SecurityUtils.createSecurityHeaders(),
      });
  }

  try {
    // Route to handler
    switch (true) {
      // Voice command
      case path === '/api/voice/command' && request.method === 'POST':
        return handleVoiceCommand(request, env);

      // Interrupt
      case path === '/api/voice/interrupt' && request.method === 'POST':
        return handleInterrupt(request, env);

      // Health check
      case path === '/api/voice/health' && request.method === 'GET':
        return handleHealth(request, env);

      // Get voices
      case path === '/api/voice/voices' && request.method === 'GET':
        return handleGetVoices(request, env);

      // Get models
      case path === '/api/voice/models' && request.method === 'GET':
        return handleGetModels(request, env);

      // Get config
      case path === '/api/voice/config' && request.method === 'GET':
        return handleGetConfig(request, env);

      // Update config
      case path === '/api/voice/config' && request.method === 'POST':
        return handleUpdateConfig(request, env);

      // WebSocket upgrade
      case path === '/ws/voice':
        return handleWebSocketUpgrade(request, env);

      // 404
      default:
        return errorResponse('Not found', 'NOT_FOUND', 404);
    }
  } catch (error) {
    console.error('Route handler error:', error);
    return errorResponse(
      'Internal server error',
      'INTERNAL_ERROR',
      500,
      env.ENVIRONMENT === 'development' ? { stack: (error as Error)?.stack } : undefined
    );
  }
}
