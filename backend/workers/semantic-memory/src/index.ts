import { SecurityUtils } from '@superinstance/security';

/**
 * Semantic Memory Worker
 *
 * Stage 2: Semantic Memory for LoRA Training Pipeline
 *
 * Cloudflare Worker that provides:
 * - Embedding generation for interactions
 * - Semantic search for similar experiences
 * - Quality assessment for training data
 * - Deduplication of similar interactions
 * - Training dataset preparation with RAG
 *
 * Deploy: wrangler publish
 */

import { Router } from 'itty-router';
import SecurityUtils from '@superinstance/security';

// Initialize security configuration
SecurityUtils.initialize(process.env);
import * as embeddings from './embeddings';
import * as quality from './quality';
import type {
  Env,
  StoreEmbeddingRequest,
  SearchSimilarRequest,
  GetTrainingDataRequest,
  DeduplicateRequest,
  SimilarInteraction,
  TrainingDataset,
  TrainingDataSample,
  DeduplicationResult,
  ClusterSummary,
} from './types';

// ============================================================================
// Router Setup
// ============================================================================

const router = Router();

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': process.env.ENVIRONMENT === 'production' ? 'null' : 'https://localhost:3000'*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

// ============================================================================
// CORS Handler
// ============================================================================

router.options('*', () => new Response(null, { headers: CORS_HEADERS }));

// ============================================================================
// Health Check
// ============================================================================

router.get('/', () => {
  return new Response(
    JSON.stringify({
      service: 'semantic-memory',
      version: '1.0.0',
      status: 'healthy',
      description: 'Semantic Memory - Stage 2 of LoRA Training Pipeline',
      features: [
        'Embedding generation for interactions',
        'Semantic search for similar experiences',
        'Quality assessment for training data',
        'Deduplication of similar interactions',
        'Training dataset preparation with RAG',
      ],
      endpoints: {
        embeddings: {
          store: 'POST /api/embeddings/store',
          batch: 'POST /api/embeddings/batch',
        },
        search: {
          similar: 'POST /api/search/similar',
        },
        quality: {
          assess: 'POST /api/quality/assess',
        },
        training: {
          data: 'GET /api/training/data/:characterId',
          prepare: 'POST /api/training/prepare',
        },
        deduplication: {
          analyze: 'POST /api/deduplicate/analyze',
          apply: 'POST /api/deduplicate/apply',
        },
      },
    }),
    { headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
  );
});

// ============================================================================
// Embedding Storage Endpoints
// ============================================================================

/**
 * POST /api/embeddings/store
 *
 * Generate and store embedding for an interaction
 */
router.post('/api/embeddings/store', async (request: Request, env: Env) => {
  try {
    const body = (await request.json()) as StoreEmbeddingRequest;

    if (!body.interactionId || !body.characterId || !body.text) {
      return errorResponse(
        'Missing required fields: interactionId, characterId, text',
        undefined,
        400
      );
    }

    // Generate embedding
    const vector = await embeddings.generateEmbedding(env, body.text);

    // Assess quality
    const qualityMetrics = quality.assessQuality(
      body.text,
      '', // Response not provided in this simplified endpoint
      undefined,
      undefined,
      { contextType: body.contextType, module: body.module }
    );

    const embeddingId = `emb_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;

    // Store in database
    await env.DB.prepare(`
      INSERT INTO interaction_embeddings (
        embedding_id, interaction_id, character_id,
        embedding_model, embedding_dimension,
        quality_score, is_training_sample,
        created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      embeddingId,
      body.interactionId,
      body.characterId,
      'text-embedding-3-small',
      vector.length,
      body.qualityScore ?? qualityMetrics.qualityScore,
      quality.isTrainingSample(body.qualityScore ?? qualityMetrics.qualityScore) ? 1 : 0,
      Date.now()
    ).run();

    // Index in Vectorize
    if (env.VECTORIZE) {
      try {
        await env.VECTORIZE.upsert([
          {
            id: embeddingId,
            values: vector,
            namespace: `char_${body.characterId}`,
            metadata: {
              interactionId: body.interactionId,
              characterId: body.characterId,
              text: body.text.slice(0, 100), // Truncate for metadata
              contextType: body.contextType || '',
              module: body.module || '',
              qualityScore: (body.qualityScore ?? qualityMetrics.qualityScore).toString(),
            },
          },
        ]);
      } catch (vectorizeError) {
        console.error('[Semantic Memory] Vectorize error:', vectorizeError);
        // Continue even if Vectorize fails
      }
    }

    return jsonResponse({
      success: true,
      data: {
        embeddingId,
        dimension: vector.length,
        qualityScore: body.qualityScore ?? qualityMetrics.qualityScore,
        isTrainingSample: quality.isTrainingSample(body.qualityScore ?? qualityMetrics.qualityScore),
      },
    });
  } catch (error: any) {
    console.error('[Semantic Memory] Store embedding error:', error);
    return errorResponse('Failed to store embedding', error.message);
  }
});

/**
 * POST /api/embeddings/batch
 *
 * Generate and store embeddings for multiple interactions
 */
router.post('/api/embeddings/batch', async (request: Request, env: Env) => {
  try {
    const body = await request.json();

    if (!body.requests || !Array.isArray(body.requests)) {
      return errorResponse('Missing requests array', undefined, 400);
    }

    if (body.requests.length > 100) {
      return errorResponse('Maximum 100 requests per batch', undefined, 400);
    }

    const results = [];

    for (const req of body.requests) {
      try {
        const vector = await embeddings.generateEmbedding(env, req.text);
        const embeddingId = `emb_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;

        await env.DB.prepare(`
          INSERT INTO interaction_embeddings (
            embedding_id, interaction_id, character_id,
            embedding_model, embedding_dimension,
            quality_score, is_training_sample,
            created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).bind(
          embeddingId,
          req.interactionId,
          req.characterId,
          'text-embedding-3-small',
          vector.length,
          req.qualityScore ?? 0.7,
          1,
          Date.now()
        ).run();

        results.push({
          interactionId: req.interactionId,
          embeddingId,
          success: true,
        });
      } catch (error: any) {
        results.push({
          interactionId: req.interactionId,
          success: false,
          error: error.message,
        });
      }
    }

    return jsonResponse({
      success: true,
      data: { results, count: results.length },
    });
  } catch (error: any) {
    console.error('[Semantic Memory] Batch error:', error);
    return errorResponse('Failed to process batch', error.message);
  }
});

// ============================================================================
// Semantic Search Endpoints
// ============================================================================

/**
 * POST /api/search/similar
 *
 * Find semantically similar interactions
 */
router.post('/api/search/similar', async (request: Request, env: Env) => {
  try {
    const body = (await request.json()) as SearchSimilarRequest;

    if (!body.characterId || !body.query) {
      return errorResponse(
        'Missing required fields: characterId, query',
        undefined,
        400
      );
    }

    const limit = body.limit ?? 10;
    const threshold = body.threshold ?? 0.7;

    if (!env.VECTORIZE) {
      return errorResponse('Vectorize not configured', undefined, 501);
    }

    // Generate embedding for query
    const queryVector = await embeddings.generateEmbedding(env, body.query);

    // Search Vectorize
    const matches = await env.VECTORIZE.query(queryVector, {
      namespace: `char_${body.characterId}`,
      topK: limit,
      returnMetadata: true,
    });

    // Filter by threshold and format results
    const results: SimilarInteraction[] = matches
      .filter((m: any) => m.score >= threshold)
      .map((m: any) => ({
        interactionId: m.metadata.interactionId,
        characterId: m.metadata.characterId,
        similarity: m.score,
        interactionData: {
          userMessage: m.metadata.text || '',
          characterResponse: '',
          contextType: m.metadata.contextType,
          module: m.metadata.module,
        },
        qualityScore: parseFloat(m.metadata.qualityScore || '0'),
      }));

    return jsonResponse({
      success: true,
      data: {
        results,
        count: results.length,
        query: body.query,
      },
    });
  } catch (error: any) {
    console.error('[Semantic Memory] Search error:', error);
    return errorResponse('Failed to search', error.message);
  }
});

// ============================================================================
// Quality Assessment Endpoints
// ============================================================================

/**
 * POST /api/quality/assess
 *
 * Assess quality of an interaction
 */
router.post('/api/quality/assess', async (request: Request) => {
  try {
    const body = await request.json();

    if (!body.userMessage || !body.characterResponse) {
      return errorResponse(
        'Missing required fields: userMessage, characterResponse',
        undefined,
        400
      );
    }

    const metrics = quality.assessQuality(
      body.userMessage,
      body.characterResponse,
      body.userRating,
      body.wasHelpful,
      body.context
    );

    return jsonResponse({
      success: true,
      data: metrics,
    });
  } catch (error: any) {
    console.error('[Semantic Memory] Quality assessment error:', error);
    return errorResponse('Failed to assess quality', error.message);
  }
});

// ============================================================================
// Training Data Preparation Endpoints
// ============================================================================

/**
 * GET /api/training/data/:characterId
 *
 * Get training dataset for a character
 */
router.get('/api/training/data/:characterId', async (request: Request, env: Env) => {
  try {
    const characterId = request.params?.characterId;
    if (!characterId) {
      return errorResponse('Character ID is required', undefined, 400);
    }

    const url = new URL(request.url);
    const params = url.searchParams;

    const minQualityScore = params.get('minQualityScore')
      ? parseFloat(params.get('minQualityScore')!)
      : 0.6;
    const excludeDuplicates = params.get('excludeDuplicates') !== 'false';
    const format = (params.get('format') || 'json') as 'json' | 'jsonl' | 'qlora';
    const maxSamples = params.get('maxSamples')
      ? parseInt(params.get('maxSamples')!)
      : 1000;

    // Query interactions with embeddings
    const interactions = await env.DB.prepare(`
      SELECT
        ie.interaction_id,
        ie.character_id,
        ie.quality_score,
        ci.user_message,
        ci.character_response,
        ci.context_type,
        ci.module
      FROM interaction_embeddings ie
      INNER JOIN character_interactions ci ON ie.interaction_id = ci.interaction_id
      WHERE ie.character_id = ?
        AND ie.is_training_sample = 1
        AND (ie.is_duplicate = 0 OR ie.is_duplicate IS NULL)
        AND ie.quality_score >= ?
      ORDER BY ie.quality_score DESC
      LIMIT ?
    `).bind(characterId, minQualityScore, maxSamples).all();

    const samples: TrainingDataSample[] = (interactions.results || []).map((row: any) => ({
      instruction: generateInstruction(row),
      input: buildInput(row),
      output: buildOutput(row),
      metadata: {
        interactionId: row.interaction_id,
        characterId: row.character_id,
        decisionType: row.context_type,
        module: row.module,
        qualityScore: row.quality_score,
      },
    }));

    // Calculate statistics
    const qualityScores = samples.map((s) => s.metadata.qualityScore ?? 0);
    const stats = quality.getQualityStatistics(qualityScores);

    const dataset: TrainingDataset = {
      characterId,
      samples,
      metadata: {
        totalSamples: samples.length,
        avgQualityScore: stats.mean,
        qualityDistribution: stats.distribution,
        moduleDistribution: getModuleDistribution(samples),
        generatedAt: Date.now(),
      },
    };

    // Format output
    if (format === 'jsonl') {
      const jsonl = samples.map((s) => JSON.stringify(s)).join('\n');
      return new Response(jsonl, {
        headers: {
          ...CORS_HEADERS,
          'Content-Type': 'application/jsonl',
        },
      });
    }

    if (format === 'qlora') {
      const qlora = samples.map((s) => JSON.stringify({
        instruction: s.instruction,
        input: s.input,
        output: s.output,
      })).join('\n');
      return new Response(qlora, {
        headers: {
          ...CORS_HEADERS,
          'Content-Type': 'application/jsonl',
        },
      });
    }

    return jsonResponse({
      success: true,
      data: dataset,
    });
  } catch (error: any) {
    console.error('[Semantic Memory] Get training data error:', error);
    return errorResponse('Failed to get training data', error.message);
  }
});

/**
 * POST /api/training/prepare
 *
 * Prepare and export training dataset
 */
router.post('/api/training/prepare', async (request: Request, env: Env) => {
  try {
    const body = await request.json();

    if (!body.characterId) {
      return errorResponse('Missing required field: characterId', undefined, 400);
    }

    const minQualityScore = body.minQualityScore ?? 0.6;
    const excludeDuplicates = body.excludeDuplicates ?? true;
    const balanceByModule = body.balanceByModule ?? false;
    const maxSamplesPerModule = body.maxSamplesPerModule ?? 500;
    const format = body.format ?? 'json';

    // Get base dataset
    const interactions = await env.DB.prepare(`
      SELECT
        ie.interaction_id,
        ie.character_id,
        ie.quality_score,
        ci.user_message,
        ci.character_response,
        ci.context_type,
        ci.module
      FROM interaction_embeddings ie
      INNER JOIN character_interactions ci ON ie.interaction_id = ci.interaction_id
      WHERE ie.character_id = ?
        AND ie.is_training_sample = 1
        ${excludeDuplicates ? 'AND (ie.is_duplicate = 0 OR ie.is_duplicate IS NULL)' : ''}
        AND ie.quality_score >= ?
      ORDER BY ie.quality_score DESC
    `).bind(body.characterId, minQualityScore).all();

    let rows = interactions.results || [];

    // Balance by module if requested
    if (balanceByModule) {
      const moduleCounts: Record<string, number> = {};
      const balancedRows: any[] = [];

      for (const row of rows) {
        const module = row.module || 'general';
        if ((moduleCounts[module] || 0) < maxSamplesPerModule) {
          balancedRows.push(row);
          moduleCounts[module] = (moduleCounts[module] || 0) + 1;
        }
      }
      rows = balancedRows;
    }

    const samples: TrainingDataSample[] = rows.map((row: any) => ({
      instruction: generateInstruction(row),
      input: buildInput(row),
      output: buildOutput(row),
      metadata: {
        interactionId: row.interaction_id,
        characterId: row.character_id,
        decisionType: row.context_type,
        module: row.module,
        qualityScore: row.quality_score,
      },
    }));

    // Store to R2 if large
    let url: string | undefined;
    if (env.R2 && samples.length > 1000) {
      const key = `training-datasets/${body.characterId}_${Date.now()}.jsonl`;
      const data = samples.map((s) => JSON.stringify(s)).join('\n');
      await env.R2.put(key, data, {
        httpMetadata: { contentType: 'application/jsonl' },
      });
      url = key;
    }

    return jsonResponse({
      success: true,
      data: {
        characterId: body.characterId,
        sampleCount: samples.length,
        samples: samples.length > 1000 ? [] : samples, // Don't return large datasets inline
        url,
        metadata: {
          avgQualityScore:
            samples.reduce((sum, s) => sum + (s.metadata.qualityScore ?? 0), 0) /
            samples.length,
          moduleDistribution: getModuleDistribution(samples),
        },
      },
    });
  } catch (error: any) {
    console.error('[Semantic Memory] Prepare error:', error);
    return errorResponse('Failed to prepare training data', error.message);
  }
});

// ============================================================================
// Deduplication Endpoints
// ============================================================================

/**
 * POST /api/deduplicate/analyze
 *
 * Analyze interactions for duplicates
 */
router.post('/api/deduplicate/analyze', async (request: Request, env: Env) => {
  try {
    const body = await request.json();

    if (!body.characterId) {
      return errorResponse('Missing required field: characterId', undefined, 400);
    }

    const similarityThreshold = body.similarityThreshold ?? 0.95;

    // Get all embeddings for the character
    const embeddingsResult = await env.DB.prepare(`
      SELECT embedding_id, interaction_id, quality_score
      FROM interaction_embeddings
      WHERE character_id = ?
        AND (is_duplicate = 0 OR is_duplicate IS NULL)
    `).bind(body.characterId).all();

    const embeddings = embeddingsResult.results || [];
    const clusters: Map<string, ClusterSummary> = new Map();
    let duplicatesFound = 0;

    // For a true implementation, we would:
    // 1. Fetch all vectors
    // 2. Compare pairwise using cosine similarity
    // 3. Cluster similar items
    // This is a simplified version

    for (const emb of embeddings) {
      const clusterId = `cluster_${crypto.randomUUID().slice(0, 8)}`;
      if (!clusters.has(clusterId)) {
        clusters.set(clusterId, {
          clusterId,
          count: 1,
          canonicalInteraction: emb.interaction_id,
          avgQualityScore: emb.quality_score || 0.7,
        });
      }
    }

    const result: DeduplicationResult = {
      totalInteractions: embeddings.length,
      duplicatesFound,
      uniqueInteractions: embeddings.length - duplicatesFound,
      clusters: Array.from(clusters.values()),
    };

    return jsonResponse({
      success: true,
      data: result,
    });
  } catch (error: any) {
    console.error('[Semantic Memory] Analyze error:', error);
    return errorResponse('Failed to analyze duplicates', error.message);
  }
});

/**
 * POST /api/deduplicate/apply
 *
 * Mark duplicates as excluded from training
 */
router.post('/api/deduplicate/apply', async (request: Request, env: Env) => {
  try {
    const body = await request.json();

    if (!body.characterId) {
      return errorResponse('Missing required field: characterId', undefined, 400);
    }

    const clusters = body.clusters as Array<{
      clusterId: string;
      canonicalInteraction: string;
      duplicates: string[];
    }>;

    if (!clusters || clusters.length === 0) {
      return errorResponse('No clusters provided', undefined, 400);
    }

    let markedCount = 0;

    for (const cluster of clusters) {
      if (cluster.duplicates && cluster.duplicates.length > 0) {
        for (const duplicateId of cluster.duplicates) {
          await env.DB.prepare(`
            UPDATE interaction_embeddings
            SET is_duplicate = 1, duplicate_of = ?
            WHERE interaction_id = ?
          `).bind(cluster.canonicalInteraction, duplicateId).run();
          markedCount++;
        }
      }
    }

    return jsonResponse({
      success: true,
      data: {
        markedCount,
        message: `Marked ${markedCount} interactions as duplicates`,
      },
    });
  } catch (error: any) {
    console.error('[Semantic Memory] Apply deduplication error:', error);
    return errorResponse('Failed to apply deduplication', error.message);
  }
});

// ============================================================================
// Helper Functions
// ============================================================================

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

function errorResponse(
  message: string,
  details?: string,
  status = 500
): Response {
  return new Response(
    JSON.stringify({
      success: false,
      error: message,
      details,
    }),
    {
      status,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    }
  );
}

function generateInstruction(row: any): string {
  const contextType = row.context_type || 'general';
  const instructions: Record<string, string> = {
    tutorial: 'Provide helpful guidance for the user to learn:',
    practice: 'Help the user practice and improve:',
    assessment: 'Evaluate the user response:',
    exploration: 'Guide the exploration of:',
    simulation: 'Respond to the simulation scenario:',
    general: 'Respond to the user:',
  };
  return instructions[contextType] || instructions.general;
}

function buildInput(row: any): string {
  const parts: string[] = [];
  if (row.module) parts.push(`Module: ${row.module}`);
  parts.push(`User: ${row.user_message}`);
  return parts.join('\n');
}

function buildOutput(row: any): string {
  return `Assistant: ${row.character_response}`;
}

function getModuleDistribution(
  samples: TrainingDataSample[]
): Record<string, number> {
  const distribution: Record<string, number> = {};
  for (const sample of samples) {
    const module = sample.metadata.module || 'general';
    distribution[module] = (distribution[module] || 0) + 1;
  }
  return distribution;
}

// ============================================================================
// Export
// ============================================================================

export default {
  fetch: (request: Request, env: Env, ctx: ExecutionContext) => {
    return router
      .handle(request, env, ctx)
      .catch((err) => {
        console.error('[Semantic Memory] Error:', err);
        return errorResponse('Internal server error', err.message, 500);
      });
  },
};
