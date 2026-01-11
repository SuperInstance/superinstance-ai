/**
 * Escalation Worker - Main Entry Point
 *
 * Cloudflare Worker for intelligent decision routing and escalation.
 * Routes decisions through three tiers:
 * - BOT: Rule-based, deterministic, free (<10ms)
 * - BRAIN: Local LLM (Ollama), low cost (~100-500ms)
 * - HUMAN: Cloud API (Anthropic/OpenAI), higher cost (~500-2000ms)
 *
 * Deploy: wrangler publish (from this directory)
 *
 * @see https://github.com/SuperInstance/escalation-engine
 */

import router from './src/route-routes.js';
import type { Env } from './src/types.js';

// ============================================================================
// Worker Export
// ============================================================================

export default {
  /**
   * Fetch handler - main entry point for Cloudflare Workers
   */
  fetch: (request: Request, env: Env, ctx: ExecutionContext) => {
    return router
      .handle(request, env, ctx)
      .catch((err) => {
        console.error('[Escalation] Unhandled error:', err);
        return new Response(
          JSON.stringify({
            error: 'Internal server error',
            message: err?.message || 'Unknown error',
            timestamp: Date.now(),
          }),
          {
            status: 500,
            headers: {
              'Content-Type': 'application/json',
              'Access-Control-Allow-Origin': '*',
            },
          }
        );
      });
  },

  /**
   * Scheduled handler - for periodic maintenance tasks
   *
   * Can be configured in wrangler.toml with:
   * [triggers]
   * crons = ["0 0 * * *"]  # Daily at midnight
   */
  scheduled: async (_event: ScheduledEvent, env: Env, _ctx: ExecutionContext) => {
    console.log('[Escalation] Running scheduled tasks');

    // Clean up old KV cache entries if needed
    // (KV entries auto-expire based on TTL, but we could force cleanup)

    // Could also aggregate daily summaries, clean old history, etc.

    console.log('[Escalation] Scheduled tasks complete');
  },
};

// ============================================================================
// Types for Cloudflare Workers
// ============================================================================

/**
 * Scheduled event type
 */
interface ScheduledEvent {
  scheduledTime: number;
  cron: string;
}

// ============================================================================
// Module Information
// ============================================================================

export const moduleInfo = {
  name: 'escalation-worker',
  version: '1.0.0',
  description: 'Intelligent decision routing for cost-optimized AI usage',
  repository: 'https://github.com/SuperInstance/escalation-engine',
  author: 'SuperInstance.AI',
  license: 'MIT',
};
