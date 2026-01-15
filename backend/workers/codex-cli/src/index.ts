/**
 * Codex CLI Integration Worker
 *
 * Cloudflare Worker for UI/UX code generation using Codex CLI
 * Supports vibe-coding, Godot UI generation, and real-time preview
 *
 * Deploy: wrangler publish
 *
 * @module codex-cli-worker
 */

import { Router } from 'itty-router';
import { SecurityUtils } from '@superinstance/security';
import { createCodexService } from './CodexCLIService.js';
import type {
  CodexRequest,
  CodexResponse,
  GodotUIRequest,
  VoiceToUIRequest,
  Env,
  ApiResponse,
  GenerationStatus,
} from './types.js';

// ============================================================================
// Router Setup
// ============================================================================

const router = Router();

// ============================================================================
// Middleware
// ============================================================================

function corsHeaders(): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    ...SecurityUtils.createSecurityHeaders(),
  };
}

// ============================================================================
// Health Check
// ============================================================================

router.get('/health', () => {
  return Response.json({
    success: true,
    data: {
      status: 'healthy',
      version: '1.0.0',
      timestamp: Date.now(),
    },
  });
});

// ============================================================================
// UI Generation Endpoints
// ============================================================================

/**
 * POST /api/generate/ui
 * Generate UI component from description
 */
router.post('/api/generate/ui', async (request) => {
  try {
    const body = await request.json() as CodexRequest;
    const env = request.env as Env;

    const codexService = createCodexService(env);
    const response = await codexService.generateUI(
      body.prompt,
      body.options,
      body.context
    );

    return Response.json({
      success: true,
      data: response,
      timestamp: Date.now(),
    } as ApiResponse<CodexResponse>, {
      headers: corsHeaders(),
    });
  } catch (error) {
    return Response.json({
      success: false,
      error: {
        code: 'GENERATION_FAILED',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      timestamp: Date.now(),
    } as ApiResponse<never>, {
      status: 400,
      headers: corsHeaders(),
    });
  }
});

/**
 * POST /api/generate/godot
 * Generate Godot UI scene
 */
router.post('/api/generate/godot', async (request) => {
  try {
    const body = await request.json();
    const env = request.env as Env;

    const codexService = createCodexService(env);
    const response = await codexService.generateGodotUI(
      body.godotRequest as GodotUIRequest,
      body.prompt
    );

    return Response.json({
      success: true,
      data: response,
      timestamp: Date.now(),
    } as ApiResponse<CodexResponse>, {
      headers: corsHeaders(),
    });
  } catch (error) {
    return Response.json({
      success: false,
      error: {
        code: 'GENERATION_FAILED',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      timestamp: Date.now(),
    } as ApiResponse<never>, {
      status: 400,
      headers: corsHeaders(),
    });
  }
});

/**
 * POST /api/generate/html
 * Generate HTML/CSS interface
 */
router.post('/api/generate/html', async (request) => {
  try {
    const body = await request.json() as CodexRequest;
    const env = request.env as Env;

    const codexService = createCodexService(env);
    const response = await codexService.generateHTMLCSS(
      body.prompt,
      body.options,
      body.context
    );

    return Response.json({
      success: true,
      data: response,
      timestamp: Date.now(),
    } as ApiResponse<CodexResponse>, {
      headers: corsHeaders(),
    });
  } catch (error) {
    return Response.json({
      success: false,
      error: {
        code: 'GENERATION_FAILED',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      timestamp: Date.now(),
    } as ApiResponse<never>, {
      status: 400,
      headers: corsHeaders(),
    });
  }
});

/**
 * POST /api/refine/ui
 * Refine existing UI with feedback
 */
router.post('/api/refine/ui', async (request) => {
  try {
    const body = await request.json();
    const env = request.env as Env;

    const codexService = createCodexService(env);
    const response = await codexService.refineUI(
      body.originalCode,
      body.feedback,
      body.options
    );

    return Response.json({
      success: true,
      data: response,
      timestamp: Date.now(),
    } as ApiResponse<CodexResponse>, {
      headers: corsHeaders(),
    });
  } catch (error) {
    return Response.json({
      success: false,
      error: {
        code: 'REFINE_FAILED',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      timestamp: Date.now(),
    } as ApiResponse<never>, {
      status: 400,
      headers: corsHeaders(),
    });
  }
});

/**
 * POST /api/voice/command
 * Process voice command for UI generation
 */
router.post('/api/voice/command', async (request) => {
  try {
    const body = await request.json() as VoiceToUIRequest;
    const env = request.env as Env;

    const codexService = createCodexService(env);
    const response = await codexService.processVoiceCommand(body);

    return Response.json({
      success: true,
      data: response,
      timestamp: Date.now(),
    } as ApiResponse<CodexResponse>, {
      headers: corsHeaders(),
    });
  } catch (error) {
    return Response.json({
      success: false,
      error: {
        code: 'VOICE_PROCESSING_FAILED',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      timestamp: Date.now(),
    } as ApiResponse<never>, {
      status: 400,
      headers: corsHeaders(),
    });
  }
});

/**
 * GET /api/status/:id
 * Get generation status
 */
router.get('/api/status/:id', async (request) => {
  const { id } = request.named;
  const env = request.env as Env;

  try {
    const cached = await env.KV.get(`codex:${id}`, 'json');
    if (!cached) {
      return Response.json({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'Generation not found',
        },
        timestamp: Date.now(),
      } as ApiResponse<never>, {
        status: 404,
        headers: corsHeaders(),
      });
    }

    return Response.json({
      success: true,
      data: cached,
      timestamp: Date.now(),
    } as ApiResponse<CodexResponse>, {
      headers: corsHeaders(),
    });
  } catch (error) {
    return Response.json({
      success: false,
      error: {
        code: 'FETCH_FAILED',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      timestamp: Date.now(),
    } as ApiResponse<never>, {
      status: 400,
      headers: corsHeaders(),
    });
  }
});

/**
 * GET /api/providers
 * Get available providers and capabilities
 */
router.get('/api/providers', () => {
  return Response.json({
    success: true,
    data: {
      name: 'Codex CLI',
      version: '1.0.0',
      capabilities: [
        'ui_generation',
        'godot_ui',
        'html_css',
        'component_refinement',
        'voice_to_ui',
        'realtime_preview',
      ],
      frameworks: [
        'react',
        'vue',
        'svelte',
        'angular',
        'godot',
        'html',
      ],
      styling: [
        'css',
        'tailwind',
        'styled-components',
        'emotion',
      ],
      languages: [
        'typescript',
        'javascript',
        'gdscript',
        'html',
        'python',
      ],
      features: {
        streaming: true,
        preview: true,
        accessibility: true,
        responsiveness: true,
        themeSupport: true,
      },
    },
    timestamp: Date.now(),
  }, {
    headers: corsHeaders(),
  });
});

/**
 * OPTIONS /api/*
 * Handle CORS preflight
 */
router.options('/*', () => {
  return new Response(null, {
    status: 204,
    headers: corsHeaders(),
  });
});

// ============================================================================
// 404 Handler
// ============================================================================

router.all('*', () => {
  return Response.json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: 'Endpoint not found',
    },
    timestamp: Date.now(),
  } as ApiResponse<never>, {
    status: 404,
    headers: corsHeaders(),
  });
});

// ============================================================================
// Cloudflare Worker Export
// ============================================================================

export default {
  fetch: (request: Request, env: Env, ctx: ExecutionContext) =>
    router.handle(request, env, ctx).catch((error) => {
      console.error('Worker error:', error);
      return Response.json(
        {
          success: false,
          error: {
            code: 'INTERNAL_ERROR',
            message: error.message || 'Internal server error',
          },
          timestamp: Date.now(),
        } as ApiResponse<never>,
        { status: 500, headers: corsHeaders() }
      );
    }),
};

// ============================================================================
// Re-exports
// ============================================================================

export * from './types.js';
export { CodexCLIService, createCodexService } from './CodexCLIService.js';
