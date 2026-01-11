/**
 * Semantic Memory Worker - Embedding Generation
 *
 * Handles text embedding generation using various providers.
 */

import type { Env } from './types';

// ============================================================================
// Embedding Configuration
// ============================================================================

export interface EmbeddingConfig {
  model: string;
  dimension: number;
  provider: 'openai' | 'anthropic' | 'cloudflare';
}

const EMBEDDING_MODELS: Record<string, EmbeddingConfig> = {
  'text-embedding-3-small': {
    model: 'text-embedding-3-small',
    dimension: 1536,
    provider: 'openai',
  },
  'text-embedding-3-large': {
    model: 'text-embedding-3-large',
    dimension: 3072,
    provider: 'openai',
  },
  'text-embedding-ada-002': {
    model: 'text-embedding-ada-002',
    dimension: 1536,
    provider: 'openai',
  },
  'claude-v3-embedding': {
    model: 'claude-v3-embedding',
    dimension: 1024,
    provider: 'anthropic',
  },
};

// ============================================================================
// Embedding Generation
// ============================================================================

/**
 * Generate embedding for text using configured provider
 */
export async function generateEmbedding(
  env: Env,
  text: string,
  modelName = 'text-embedding-3-small'
): Promise<number[]> {
  const config = EMBEDDING_MODELS[modelName];

  if (!config) {
    throw new Error(`Unknown embedding model: ${modelName}`);
  }

  switch (config.provider) {
    case 'openai':
      return await generateOpenAIEmbedding(env, text, config.model);
    case 'anthropic':
      return await generateAnthropicEmbedding(env, text, config.model);
    case 'cloudflare':
      return await generateCloudflareEmbedding(env, text);
    default:
      throw new Error(`Unsupported provider: ${config.provider}`);
  }
}

/**
 * Generate embeddings using OpenAI
 */
async function generateOpenAIEmbedding(
  env: Env,
  text: string,
  model: string
): Promise<number[]> {
  if (!env.OPENAI_API_KEY) {
    console.warn('[Embeddings] OpenAI API key not configured, using fallback');
    return generateFallbackEmbedding(text, 1536);
  }

  try {
    const response = await fetch('https://api.openai.com/v1/embeddings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model,
        input: text,
        encoding_format: 'float',
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      console.error('[Embeddings] OpenAI error:', error);
      return generateFallbackEmbedding(text, 1536);
    }

    const data = await response.json();
    return data.data[0].embedding;
  } catch (error) {
    console.error('[Embeddings] OpenAI request failed:', error);
    return generateFallbackEmbedding(text, 1536);
  }
}

/**
 * Generate embeddings using Anthropic Claude
 * Note: Anthropic doesn't have a native embedding API, this would use
 * a workaround or third-party service
 */
async function generateAnthropicEmbedding(
  env: Env,
  text: string,
  model: string
): Promise<number[]> {
  // Anthropic doesn't have native embeddings, use OpenAI as fallback
  if (env.OPENAI_API_KEY) {
    return generateOpenAIEmbedding(env, text, 'text-embedding-3-small');
  }

  return generateFallbackEmbedding(text, 1024);
}

/**
 * Generate embeddings using Cloudflare Workers AI
 */
async function generateCloudflareEmbedding(
  env: Env,
  text: string
): Promise<number[]> {
  try {
    // @ts-ignore - Cloudflare AI binding
    if (env.AI) {
      // @ts-ignore
      const response = await env.AI.run('@cf/baai/bge-base-en-v1.5', {
        text: [text],
      });
      return response.data[0];
    }
  } catch (error) {
    console.error('[Embeddings] Cloudflare AI error:', error);
  }

  return generateFallbackEmbedding(text, 768);
}

/**
 * Generate a fallback embedding using hash-based approach
 * This is not production-quality but ensures the service doesn't fail
 */
export function generateFallbackEmbedding(
  text: string,
  dimension = 1536
): number[] {
  const embedding = new Float32Array(dimension);

  // Generate a more sophisticated hash-based embedding
  const normalizedText = text.toLowerCase().replace(/[^\w\s]/g, '');
  const words = normalizedText.split(/\s+/);

  for (const word of words) {
    let hash = 0;
    for (let i = 0; i < word.length; i++) {
      hash = ((hash << 5) - hash + word.charCodeAt(i)) | 0;
    }

    // Distribute hash across embedding dimensions
    for (let dim = 0; dim < Math.min(16, dimension); dim++) {
      const index = Math.abs((hash + dim * 31) % dimension);
      const value = ((hash >> (dim % 4)) & 0xff) / 255.0;
      embedding[index] += value * 0.1;
    }
  }

  // Add position-based encoding
  for (let i = 0; i < text.length; i++) {
    const charCode = text.charCodeAt(i);
    const index = i % dimension;
    embedding[index] += (charCode / 65536.0) * 0.05;
  }

  // Normalize to unit length
  let sumSquares = 0;
  for (let i = 0; i < dimension; i++) {
    sumSquares += embedding[i] * embedding[i];
  }
  const magnitude = Math.sqrt(sumSquares);
  for (let i = 0; i < dimension; i++) {
    embedding[i] /= magnitude || 1;
  }

  return Array.from(embedding);
}

/**
 * Batch generate embeddings for multiple texts
 */
export async function generateEmbeddingsBatch(
  env: Env,
  texts: string[],
  modelName = 'text-embedding-3-small'
): Promise<number[][]> {
  const batchSize = 100; // OpenAI limit
  const results: number[][] = [];

  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    const embeddings = await Promise.all(
      batch.map((text) => generateEmbedding(env, text, modelName))
    );
    results.push(...embeddings);
  }

  return results;
}

/**
 * Calculate cosine similarity between two embeddings
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) {
    throw new Error('Embedding dimensions must match');
  }

  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB) || 1);
}

/**
 * Find the average embedding of a set of embeddings
 */
export function averageEmbedding(embeddings: number[][]): number[] {
  if (embeddings.length === 0) {
    throw new Error('Cannot average empty embeddings');
  }

  const dimension = embeddings[0].length;
  const result = new Float32Array(dimension);

  for (const embedding of embeddings) {
    for (let i = 0; i < dimension; i++) {
      result[i] += embedding[i];
    }
  }

  for (let i = 0; i < dimension; i++) {
    result[i] /= embeddings.length;
  }

  return Array.from(result);
}
