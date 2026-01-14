import { SecurityUtils } from '@superinstance/security';



// Worker-specific validation schema for memory
const memoryValidationSchema = {
  content: { type: 'string', required: true, maxLength: 10000 },
  topic: { type: 'string', required: true, maxLength: 200 },
  location: { type: 'string', required: true, maxLength: 500 },
  studentId: { type: 'string', required: true, maxLength: 64 },
  metadata: { type: 'string', required: true, maxLength: 1000 },
  searchQuery: { type: 'string', required: true, maxLength: 1000 }
};

/**
 * Memory Routes
 *
 * REST API routes for the Memory Worker.
 * Separated for better organization and testing.
 *
 * Routes:
 * - POST /api/memory/store - Store memory
 * - GET /api/memory/:memoryId - Get memory by ID
 * - GET /api/memory/student/:studentId - Get student memories
 * - POST /api/memory/consolidate - Trigger consolidation
 * - GET /api/memory/narrative/:studentId - Get autobiographical narrative
 * - GET /api/memory/insights/:studentId - Get learning insights
 * - POST /api/memory/search - Semantic search
 * - GET /api/memory/landmarks/:studentId - Get temporal landmarks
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

import { Router } from 'itty-router';
import { MemoryType } from '../../../studylog-github/backend/lib/memory-system';
import type { Env } from './index';

export const memoryRouter = Router();

// CORS headers
const corsHeaders = {
  'Access-Control-Allow-Origin': process.env.ENVIRONMENT === 'production' ? 'null' : 'https://localhost:3000'*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

/**
 * Store a new memory
 *
 * POST /api/memory/store
 *
 * Body:
 * {
 *   studentId: string;
 *   content: string;
 *   memoryType?: MemoryType;
 *   importance?: MemoryImportance;
 *   emotionalValence?: number;
 *   topic?: string;
 *   location?: string;
 *   participants?: string[];
 *   relatedConcepts?: string[];
 *   source?: string;
 *   tags?: string[];
 *   metadata?: Record<string, unknown>;
 * }
 */
memoryRouter.post('/api/memory/store', async (req) => {
  const env = req.env as Env;
  const body = await req.json();

  if (!body.studentId || !body.content) {
    return new Response(
      JSON.stringify({ error: 'studentId and content are required' }),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  // Validation
  if (body.emotionalValence !== undefined && (body.emotionalValence < -1 || body.emotionalValence > 1)) {
    return new Response(
      JSON.stringify({ error: 'emotionalValence must be between -1 and 1' }),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  if (body.importance !== undefined && (body.importance < 0 || body.importance > 10)) {
    return new Response(
      JSON.stringify({ error: 'importance must be between 0 and 10' }),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  // This would be handled by the main index.ts
  // This file serves as documentation of the route structure
  return new Response(
    JSON.stringify({ message: 'Use main index.ts handler' }),
    {
      status: 501,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    }
  );
});

/**
 * Get memory by ID
 *
 * GET /api/memory/:memoryId
 */
memoryRouter.get('/api/memory/:memoryId', async (req) => {
  const memoryId = req.param?.memoryId;

  if (!memoryId) {
    return new Response(
      JSON.stringify({ error: 'memoryId is required' }),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  return new Response(
    JSON.stringify({ message: 'Use main index.ts handler' }),
    {
      status: 501,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    }
  );
});

/**
 * Get student memories
 *
 * GET /api/memory/student/:studentId?limit=100&tier=working&type=episodic
 */
memoryRouter.get('/api/memory/student/:studentId', async (req) => {
  const studentId = req.param?.studentId;

  if (!studentId) {
    return new Response(
      JSON.stringify({ error: 'studentId is required' }),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  return new Response(
    JSON.stringify({ message: 'Use main index.ts handler' }),
    {
      status: 501,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    }
  );
});

/**
 * Trigger consolidation
 *
 * POST /api/memory/consolidate
 *
 * Body:
 * {
 *   studentId: string;
 *   force?: boolean;
 * }
 */
memoryRouter.post('/api/memory/consolidate', async (req) => {
  return new Response(
    JSON.stringify({ message: 'Use main index.ts handler' }),
    {
      status: 501,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    }
  );
});

/**
 * Get autobiographical narrative
 *
 * GET /api/memory/narrative/:studentId
 */
memoryRouter.get('/api/memory/narrative/:studentId', async (req) => {
  return new Response(
    JSON.stringify({ message: 'Use main index.ts handler' }),
    {
      status: 501,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    }
  );
});

/**
 * Get learning insights
 *
 * GET /api/memory/insights/:studentId
 */
memoryRouter.get('/api/memory/insights/:studentId', async (req) => {
  return new Response(
    JSON.stringify({ message: 'Use main index.ts handler' }),
    {
      status: 501,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    }
  );
});

/**
 * Semantic search
 *
 * POST /api/memory/search
 *
 * Body:
 * {
 *   studentId: string;
 *   query: string;
 *   limit?: number;
 *   threshold?: number;
 * }
 */
memoryRouter.post('/api/memory/search', async (req) => {
  return new Response(
    JSON.stringify({ message: 'Use main index.ts handler' }),
    {
      status: 501,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    }
  );
});

/**
 * Get temporal landmarks
 *
 * GET /api/memory/landmarks/:studentId
 */
memoryRouter.get('/api/memory/landmarks/:studentId', async (req) => {
  return new Response(
    JSON.stringify({ message: 'Use main index.ts handler' }),
    {
      status: 501,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    }
  );
});

export default memoryRouter;
