/**
 * Type Definitions
 */

export interface Env {
  // KV Namespaces
  RATE_LIMIT_KV: KVNamespace;
  EDGE_CACHE_KV?: KVNamespace;  // For edge caching

  // Durable Objects
  SESSION_STORE: DurableObjectNamespace;

  // Environment variables
  ENVIRONMENT: string;
  JWT_SECRET: string;
  DEFAULT_RATE_LIMIT: string;
  RATE_LIMIT_WINDOW: string;

  // Cache Configuration
  CACHE_ADMIN_KEY?: string;          // Admin key for cache purge operations
  CACHE_PURGE_URL?: string;          // Internal cache purge endpoint URL
  CACHE_PURGE_KEY?: string;          // Key for internal cache purge requests
  CLOUDFLARE_API_TOKEN?: string;     // Cloudflare API token for cache purging
  CLOUDFLARE_ZONE_ID?: string;       // Cloudflare zone ID for cache purging

  // Worker URLs
  WORKER_SESSION_URL: string;
  WORKER_MEMORY_URL: string;
  WORKER_ESCALATION_URL: string;
  WORKER_TRAINING_URL: string;
  WORKER_GODOT_URL: string;
  WORKER_ASSET_3D_URL: string;
  WORKER_ASSET_AUDIO_URL: string;
  WORKER_ASSET_2D_URL: string;
  WORKER_BAZAAR_URL: string;
  WORKER_GAMIFICATION_URL: string;
  WORKER_GODOT_GEN_URL: string;
  WORKER_MCP_URL: string;
}

export interface ExecutionContext {
  waitUntil: (promise: Promise<any>) => void;
  passThroughOnException: () => void;
}
