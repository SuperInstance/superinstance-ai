#!/usr/bin/env tsx
/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * Cache Warmup Script
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Warms up CDN and application caches after deployment by making
 * requests to critical endpoints and priming data stores.
 *
 * Usage:
 *   tsx scripts/ci/cache-warmup.ts [options]
 *
 * Options:
 *   --environment   Target environment: dev, staging, production (default: staging)
 *   --url           Override base URL
 *   --auth-token    Authentication token
 *   --verbose       Verbose output
 *
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT = join(__dirname, '../..');

// ═══════════════════════════════════════════════════════════════════════════════
// Types
// ═══════════════════════════════════════════════════════════════════════════════

type Environment = 'dev' | 'staging' | 'production';

interface WarmupOptions {
  environment: Environment;
  url?: string;
  authToken?: string;
  verbose: boolean;
  concurrency: number;
}

interface WarmupEndpoint {
  path: string;
  method: 'GET' | 'POST' | 'HEAD';
  headers?: Record<string, string>;
  body?: any;
  critical: boolean;
}

interface WarmupResult {
  endpoint: string;
  success: boolean;
  status: number;
  duration: number;
  cached: boolean;
  error?: string;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Configuration
// ═══════════════════════════════════════════════════════════════════════════════

const DEFAULT_OPTIONS: WarmupOptions = {
  environment: 'staging',
  verbose: false,
  concurrency: 5,
};

const ENVIRONMENT_URLS: Record<Environment, string> = {
  dev: 'http://localhost:3000',
  staging: 'https://staging.studylog.ai',
  production: 'https://studylog.ai',
};

const WARMUP_ENDPOINTS: WarmupEndpoint[] = [
  // Health and status
  { path: '/health', method: 'GET', critical: true },
  { path: '/api/health', method: 'GET', critical: true },
  { path: '/api/status', method: 'GET', critical: true },

  // Gateway
  { path: '/api/v1/', method: 'GET', critical: true },
  { path: '/api/v1/routes', method: 'GET', critical: false },

  // Session
  { path: '/api/v1/session/config', method: 'GET', critical: true },

  // Multi-Model Router
  { path: '/api/v1/models', method: 'GET', critical: true },
  { path: '/api/v1/models/available', method: 'GET', critical: true },

  // Memory
  { path: '/api/v1/memory/stats', method: 'GET', critical: false },

  // Bazaar
  { path: '/api/v1/bazaar/featured', method: 'GET', critical: true },
  { path: '/api/v1/bazaar/categories', method: 'GET', critical: false },

  // Escalation
  { path: '/api/v1/escalation/config', method: 'GET', critical: false },

  // Training Collector
  { path: '/api/v1/training/stats', method: 'GET', critical: false },

  // Static assets
  { path: '/', method: 'GET', critical: true },
  { path: '/index.html', method: 'GET', critical: true },
  { path: '/assets/main.js', method: 'HEAD', critical: false },
];

// ═══════════════════════════════════════════════════════════════════════════════
// Utilities
// ═══════════════════════════════════════════════════════════════════════════════

function log(message: string, level: 'info' | 'warn' | 'error' | 'success' = 'info'): void {
  const timestamp = new Date().toISOString();
  const prefix = {
    info: '\x1b[36m[INFO]\x1b[0m',
    warn: '\x1b[33m[WARN]\x1b[0m',
    error: '\x1b[31m[ERROR]\x1b[0m',
    success: '\x1b[32m[SUCCESS]\x1b[0m',
  }[level];
  console.log(`${timestamp} ${prefix} ${message}`);
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit & { timeout?: number } = {}
): Promise<Response> {
  const { timeout = 30000, ...fetchOptions } = options;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  try {
    const response = await fetch(url, {
      ...fetchOptions,
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    return response;
  } catch (error: any) {
    clearTimeout(timeoutId);
    if (error.name === 'AbortError') {
      throw new Error(`Request timeout after ${timeout}ms`);
    }
    throw error;
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// Cache Warmup Functions
// ═══════════════════════════════════════════════════════════════════════════════

async function warmupEndpoint(
  baseUrl: string,
  endpoint: WarmupEndpoint,
  authToken?: string
): Promise<WarmupResult> {
  const startTime = Date.now();
  const url = `${baseUrl}${endpoint.path}`;

  const headers: Record<string, string> = {
    ...endpoint.headers,
  };

  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  // Add cache-busting for initial request
  const cacheBustUrl = endpoint.method === 'GET'
    ? `${url}${url.includes('?') ? '&' : '?'}_cache_bust=${Date.now()}`
    : url;

  try {
    const response = await fetchWithTimeout(cacheBustUrl, {
      method: endpoint.method,
      headers,
      body: endpoint.body ? JSON.stringify(endpoint.body) : undefined,
      timeout: 30000,
    });

    const duration = Date.now() - startTime;
    const cached = response.headers.get('cf-cache-status') === 'HIT';

    return {
      endpoint: endpoint.path,
      success: response.ok,
      status: response.status,
      duration,
      cached,
    };
  } catch (error: any) {
    return {
      endpoint: endpoint.path,
      success: false,
      status: 0,
      duration: Date.now() - startTime,
      cached: false,
      error: error.message,
    };
  }
}

async function warmupEndpoints(
  baseUrl: string,
  options: WarmupOptions
): Promise<WarmupResult[]> {
  const results: WarmupResult[] = [];
  const queue = [...WARMUP_ENDPOINTS];
  const inProgress = new Set<string>();
  let pending = 0;

  return new Promise((resolve) => {
    const processNext = async (): Promise<void> => {
      if (queue.length === 0 && pending === 0) {
        resolve(results);
        return;
      }

      // Find endpoints that can be warmed (no dependencies)
      const available = queue.splice(0, Math.max(1, options.concurrency - pending));

      if (available.length === 0) {
        return;
      }

      for (const endpoint of available) {
        inProgress.add(endpoint.path);
        pending++;

        warmupEndpoint(baseUrl, endpoint, options.authToken)
          .then((result) => {
            results.push(result);

            if (options.verbose || !result.success || endpoint.critical) {
              if (result.success) {
                log(`✓ ${endpoint.path} (${result.duration}ms)${result.cached ? ' [cached]' : ''}`, 'success');
              } else {
                log(`✗ ${endpoint.path} failed: ${result.error || `HTTP ${result.status}`}`, 'error');
              }
            }
          })
          .catch((error) => {
            results.push({
              endpoint: endpoint.path,
              success: false,
              status: 0,
              duration: Date.now() - Date.now(),
              cached: false,
              error: error.message,
            });
            log(`✗ ${endpoint.path} error: ${error.message}`, 'error');
          })
          .finally(() => {
            inProgress.delete(endpoint.path);
            pending--;
            processNext();
          });
      }

      if (pending < options.concurrency && queue.length > 0) {
        processNext();
      }
    };

    processNext();
  });
}

async function warmupWorkers(baseUrl: string, options: WarmupOptions): Promise<void> {
  const workers = [
    'gateway',
    'session',
    'memory',
    'escalation',
    'multi-model-router',
    'training-collector',
    'mcp-server',
    'godot-integration',
    'gamification',
    'bazaar-marketplace',
  ];

  log('Warming up worker health endpoints...', 'info');

  for (const worker of workers) {
    try {
      const url = `${baseUrl}/api/workers/${worker}/health`;
      await fetchWithTimeout(url, {
        method: 'GET',
        headers: options.authToken ? { Authorization: `Bearer ${options.authToken}` } : {},
        timeout: 10000,
      });

      if (options.verbose) {
        log(`Warmed ${worker} worker`, 'info');
      }
    } catch {
      // Worker might not be accessible directly
      if (options.verbose) {
        log(`Could not reach ${worker} worker (might be behind gateway)`, 'warn');
      }
    }
  }
}

async function warmupKVStores(baseUrl: string, authToken?: string): Promise<void> {
  log('Warming up KV stores...', 'info');

  const endpoints = [
    '/api/v1/session/config',
    '/api/v1/memory/config',
    '/api/v1/escalation/config',
  ];

  for (const path of endpoints) {
    try {
      await fetchWithTimeout(`${baseUrl}${path}`, {
        method: 'GET',
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
        timeout: 5000,
      });
    } catch {
      // Ignore failures
    }
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// Main
// ═══════════════════════════════════════════════════════════════════════════════

async function main(): Promise<void> {
  // Parse arguments
  const args = process.argv.slice(2);
  const options: WarmupOptions = { ...DEFAULT_OPTIONS };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    switch (arg) {
      case '--environment':
      case '-e':
        options.environment = args[++i] as Environment;
        break;
      case '--url':
      case '-u':
        options.url = args[++i];
        break;
      case '--auth-token':
      case '-t':
        options.authToken = args[++i];
        break;
      case '--verbose':
      case '-v':
        options.verbose = true;
        break;
      case '--concurrency':
      case '-c':
        options.concurrency = parseInt(args[++i]);
        break;
      case '--help':
      case '-h':
        console.log(`
Cache Warmup - CDN and Application Cache Warmer

Usage: tsx scripts/ci/cache-warmup.ts [options]

Options:
  --environment, -e  Target environment: dev, staging, production (default: staging)
  --url, -u         Override base URL
  --auth-token, -t  Authentication token for API requests
  --verbose, -v     Verbose output
  --concurrency, -c Number of concurrent requests (default: 5)
  --help, -h        Show this help message
        `);
        process.exit(0);
    }
  }

  const baseUrl = options.url || ENVIRONMENT_URLS[options.environment];
  log(`Starting cache warmup for ${options.environment} (${baseUrl})...`, 'info');

  const startTime = Date.now();

  // Warm up main endpoints
  log('Warming up application endpoints...', 'info');
  const results = await warmupEndpoints(baseUrl, options);

  // Warm up workers
  await warmupWorkers(baseUrl, options);

  // Warm up KV stores
  await warmupKVStores(baseUrl, options.authToken);

  const duration = Date.now() - startTime;

  // Print summary
  log('', 'info');
  log('Cache Warmup Summary', 'info');
  log('════════════════════════', 'info');
  log(`Duration: ${duration}ms`, 'info');
  log(`Total endpoints: ${results.length}`, 'info');
  log(`Successful: ${results.filter(r => r.success).length}`, 'info');
  log(`Failed: ${results.filter(r => !r.success).length}`, 'info');
  log(`Cached: ${results.filter(r => r.cached).length}`, 'info');

  const criticalFailures = results.filter(
    r => !r.success && WARMUP_ENDPOINTS.find(e => e.path === r.endpoint)?.critical
  );

  if (criticalFailures.length > 0) {
    log('', 'error');
    log('Critical endpoints failed:', 'error');
    for (const failure of criticalFailures) {
      log(`  - ${failure.endpoint}`, 'error');
    }
    process.exit(1);
  }

  log('Cache warmup completed!', 'success');
}

main().catch(error => {
  log(`Fatal error: ${error.message}`, 'error');
  console.error(error);
  process.exit(1);
});
