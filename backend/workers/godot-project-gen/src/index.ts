import { SecurityUtils } from '@superinstance/security';

/**
 * Godot Project Generator Worker
 *
 * API Endpoints:
 * - POST /api/godot/generate - Generate new project
 * - POST /api/godot/scaffold - Scaffold existing project
 * - GET /api/godot/templates - List templates
 * - POST /api/godot/millfile - Generate Millfile.toml
 * - POST /api/godot/assets/bundle - Bundle project assets
 * - GET /api/godot/download/:projectId - Download project
 */

import { Router, IRequest, Response } from 'itty-router';
import { GodotProjectGenerator } from './generator';
import { MillfileGenerator } from './millfile';
import { listTemplates, getTemplate } from './templates';
import { bundleAssets } from './assets';
import { packageProject, deployToPlayground } from './deployment';
import {
  GenerateProjectRequest,
  ScaffoldRequest,
  Millfile,
  DownloadInfo
} from './types';

// ============================================================================
// Validation Utilities
// ============================================================================

import {
  validateRequest,
  validateUuid,
  sanitizeString,
  validationErrorResponse,
  sanitizeErrorResponse,
  VALIDATION_CORS_HEADERS,
  MAX_REQUEST_SIZE,
  MAX_STRING_LENGTH,
} from '../../../shared/src/validator';

const router = Router();

/**
 * Health check
 */
router.get('/health', () => {
  return Response.json({
    status: 'healthy',
    service: 'godot-project-gen',
    version: '0.1.0',
    timestamp: new Date().toISOString()
  });
});

/**
 * Generate new Godot project
 */
router.post('/api/godot/generate', async (request: IRequest) => {
  // Validate request size and body
  const validation = await validateRequest(request as unknown as Request, {
    maxSize: MAX_REQUEST_SIZE.DEFAULT,
    schema: {
      millfile: { type: 'object', required: false },
      template: { type: 'string', required: false, maxLength: MAX_STRING_LENGTH.ID },
      customAssets: { type: 'object', required: false },
      includeTutorial: { type: 'boolean', required: false },
    },
    sanitize: false,
  });

  if (!validation.valid) {
    return validationErrorResponse(validation.errors!, 400, VALIDATION_CORS_HEADERS);
  }

  const body = validation.data as GenerateProjectRequest;

  try {
    // Generate project
    const result = await GodotProjectGenerator.generate({
      millfile: body.millfile,
      template: body.template,
      customAssets: body.customAssets,
      includeTutorial: body.includeTutorial
    });

    // Package and upload to R2
    const packaged = await packageProject(
      result.projectId,
      result.files,
      result.millfile,
      'zip'
    );

    return Response.json({
      success: true,
      projectId: result.projectId,
      downloadUrl: packaged.url,
      checksum: packaged.checksum,
      size: packaged.size,
      millfile: result.millfile
    }, {
      headers: {
        ...VALIDATION_CORS_HEADERS,
        'Content-Type': 'application/json'
      }
    });

  } catch (error: any) {
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

/**
 * Scaffold existing project with new features
 */
router.post('/api/godot/scaffold', async (request: IRequest) => {
  // Validate request size and body
  const validation = await validateRequest(request as unknown as Request, {
    maxSize: MAX_REQUEST_SIZE.DEFAULT,
    schema: {
      projectId: { type: 'string', required: true },
      features: { type: 'array', required: false },
    },
    sanitize: true,
  });

  if (!validation.valid) {
    return validationErrorResponse(validation.errors!, 400, VALIDATION_CORS_HEADERS);
  }

  const body = validation.data as ScaffoldRequest;

  // Validate projectId
  if (!validateUuid(body.projectId)) {
    return validationErrorResponse(['Invalid projectId format'], 400, VALIDATION_CORS_HEADERS);
  }

  try {
    // In production, fetch project from R2
    // const project = await fetchProject(body.projectId);

    return Response.json({
      success: true,
      projectId: body.projectId,
      addedFeatures: body.features,
      message: 'Project scaffolded successfully'
    }, {
      headers: VALIDATION_CORS_HEADERS
    });

  } catch (error: any) {
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

/**
 * List available templates
 */
router.get('/api/godot/templates', () => {
  const templates = listTemplates();

  return Response.json({
    success: true,
    templates,
    count: templates.length
  }, {
    headers: {
      'Access-Control-Allow-Origin': process.env.ENVIRONMENT === 'production' ? 'null' : 'https://localhost:3000'*'
    }
  });
});

/**
 * Get specific template details
 */
router.get('/api/godot/templates/:id', async (request: IRequest) => {
  const { id } = request.named || {};
  const templates = listTemplates();
  const template = templates.find(t => t.id === id);

  if (!template) {
    return Response.json({
      success: false,
      error: 'Template not found'
    }, { status: 404 });
  }

  return Response.json({
    success: true,
    template
  });
});

/**
 * Generate or validate Millfile.toml
 */
router.post('/api/godot/millfile', async (request: IRequest) => {
  // Validate request size and body
  const validation = await validateRequest(request as unknown as Request, {
    maxSize: MAX_REQUEST_SIZE.DEFAULT,
    schema: {
      action: { type: 'string', required: true, enum: ['generate', 'parse', 'validate', 'from-natural-language'] },
      millfile: { type: 'object', required: false },
      toml: { type: 'string', required: false, maxLength: MAX_STRING_LENGTH.METADATA },
      description: { type: 'string', required: false, maxLength: MAX_STRING_LENGTH.CONTENT },
    },
    sanitize: true,
  });

  if (!validation.valid) {
    return validationErrorResponse(validation.errors!, 400, VALIDATION_CORS_HEADERS);
  }

  const body = validation.data as { action: string; millfile?: Millfile; toml?: string; description?: string };

  try {
    let result;

    switch (body.action) {
      case 'generate':
        if (!body.millfile) {
          return validationErrorResponse(['millfile is required for generate action'], 400, VALIDATION_CORS_HEADERS);
        }
        // Generate TOML from Millfile object
        result = {
          toml: MillfileGenerator.toTOML(body.millfile),
          millfile: body.millfile
        };
        break;

      case 'parse':
        if (!body.toml) {
          return validationErrorResponse(['toml is required for parse action'], 400, VALIDATION_CORS_HEADERS);
        }
        // Parse Millfile object from TOML
        result = {
          millfile: MillfileGenerator.fromTOML(body.toml),
          toml: body.toml
        };
        break;

      case 'validate':
        if (!body.millfile) {
          return validationErrorResponse(['millfile is required for validate action'], 400, VALIDATION_CORS_HEADERS);
        }
        // Validate Millfile
        const millfileValidation = MillfileGenerator.validate(body.millfile);
        result = {
          valid: millfileValidation.valid,
          errors: millfileValidation.errors
        };
        break;

      case 'from-natural-language':
        if (!body.description) {
          return validationErrorResponse(['description is required for from-natural-language action'], 400, VALIDATION_CORS_HEADERS);
        }
        // Generate Millfile from description
        const generatedMillfile = MillfileGenerator.fromNaturalLanguage(body.description);
        result = {
          millfile: generatedMillfile,
          toml: MillfileGenerator.toTOML(generatedMillfile)
        };
        break;

      default:
        throw new Error(`Unknown action: ${body.action}`);
    }

    return Response.json({
      success: true,
      ...result
    }, {
      headers: VALIDATION_CORS_HEADERS
    });

  } catch (error: any) {
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

/**
 * Bundle project assets
 */
router.post('/api/godot/assets/bundle', async (request: IRequest) => {
  // Validate request size and body
  const validation = await validateRequest(request as unknown as Request, {
    maxSize: MAX_REQUEST_SIZE.DEFAULT,
    schema: {
      millfile: { type: 'object', required: true },
    },
    sanitize: false,
  });

  if (!validation.valid) {
    return validationErrorResponse(validation.errors!, 400, VALIDATION_CORS_HEADERS);
  }

  const body = validation.data as { millfile: Millfile };

  try {
    const assets = await bundleAssets(body.millfile);

    return Response.json({
      success: true,
      assets: Object.keys(assets),
      count: Object.keys(assets).length
    }, {
      headers: VALIDATION_CORS_HEADERS
    });

  } catch (error: any) {
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

/**
 * Download generated project
 */
router.get('/api/godot/download/:projectId', async (request: IRequest) => {
  const { projectId } = request.named || {};
  const format = request.query?.format || 'zip';

  try {
    // In production, fetch from R2 and stream
    // const object = await PROJECTS_BUCKET.get(`${projectId}/project.${format}`);

    return Response.json({
      success: true,
      projectId,
      format,
      downloadUrl: `https://cdn.superinstance.ai/projects/${projectId}/project.${format}`,
      message: 'Use downloadUrl to download the project'
    });

  } catch (error: any) {
    return Response.json({
      success: false,
      error: error.message || 'Failed to download project'
    }, { status: 404 });
  }
});

/**
 * Deploy project to playground
 */
router.post('/api/godot/deploy/playground', async (request: IRequest) => {
  // Validate request size and body
  const validation = await validateRequest(request as unknown as Request, {
    maxSize: MAX_REQUEST_SIZE.DEFAULT,
    schema: {
      projectId: { type: 'string', required: true },
    },
    sanitize: true,
  });

  if (!validation.valid) {
    return validationErrorResponse(validation.errors!, 400, VALIDATION_CORS_HEADERS);
  }

  const body = validation.data as { projectId: string };

  // Validate projectId
  if (!validateUuid(body.projectId)) {
    return validationErrorResponse(['Invalid projectId format'], 400, VALIDATION_CORS_HEADERS);
  }

  try {
    // In production, fetch project files
    // const files = await fetchProjectFiles(projectId);

    // For now, return mock URLs
    const result = {
      playgroundUrl: `https://play.superinstance.ai/${body.projectId}`,
      websocketUrl: `wss://play.superinstance.ai/${body.projectId}/ws`,
      status: 'deployed'
    };

    return Response.json({
      success: true,
      ...result
    }, {
      headers: VALIDATION_CORS_HEADERS
    });

  } catch (error: any) {
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

/**
 * Get project preview
 */
router.get('/api/godot/preview/:projectId', async (request: IRequest) => {
  const { projectId } = request.named || {};

  return Response.json({
    success: true,
    projectId,
    previewUrl: `https://preview.superinstance.ai/${projectId}`,
    thumbnail: `https://preview.superinstance.ai/${projectId}/thumbnail.png`
  });
});

/**
 * OPTIONS handler for CORS
 */
router.options('*', () => {
  return new Response(null, {
    headers: {
      'Access-Control-Allow-Origin': process.env.ENVIRONMENT === 'production' ? 'null' : 'https://localhost:3000'*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    }
  });
});

/**
 * 404 handler
 */
router.all('*', () => {
  return Response.json({
    success: false,
    error: 'Not found',
    availableEndpoints: [
      'GET /health',
      'POST /api/godot/generate',
      'POST /api/godot/scaffold',
      'GET /api/godot/templates',
      'GET /api/godot/templates/:id',
      'POST /api/godot/millfile',
      'POST /api/godot/assets/bundle',
      'GET /api/godot/download/:projectId',
      'POST /api/godot/deploy/playground',
      'GET /api/godot/preview/:projectId'
    ]
  }, { status: 404 });
});

/**
 * Cloudflare Worker fetch handler
 */
export default {
  fetch: (request: Request) => router.handle(request)
};
