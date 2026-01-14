import { SecurityUtils } from '@superinstance/security';

/**
 * GPU Orchestrator Worker - Main Entry Point
 *
 * Cloudflare Worker for multi-provider GPU orchestration.
 * Routes AI/ML tasks to the most cost-effective GPU provider.
 *
 * Providers supported:
 * - Cloudflare Workers AI (edge, fast)
 * - Hugging Face Inference API (cloud, medium latency)
 * - Vast.ai spot instances (low cost, high latency)
 * - Manus AI (coding-specialized)
 * - Local GPU (Ollama, RTX)
 *
 * Deploy: wrangler publish (from this directory)
 */

import router from './src/index.js';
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
        console.error('[GPUOrchestrator] Unhandled error:', err);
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
              'Access-Control-Allow-Origin': process.env.ENVIRONMENT === 'production' ? 'null' : 'https://localhost:3000'*',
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
   * crons = ["0 * * * *"]  # Every hour
   */
  scheduled: async (_event: ScheduledEvent, env: Env, _ctx: ExecutionContext) => {
    console.log('[GPUOrchestrator] Running scheduled tasks');

    // Clean up old spot job records
    if (env.DB) {
      const thirtyDaysAgo = Date.now() - (30 * 24 * 60 * 60 * 1000);

      await env.DB.prepare(`
        DELETE FROM spot_jobs
        WHERE status IN ('completed', 'failed', 'cancelled', 'timeout')
        AND completed_at < ?
      `).bind(thirtyDaysAgo).run();

      console.log('[GPUOrchestrator] Cleaned up old spot jobs');
    }

    // Clean up old execution history
    if (env.DB) {
      const ninetyDaysAgo = Date.now() - (90 * 24 * 60 * 60 * 1000);

      await env.DB.prepare(`
        DELETE FROM execution_history
        WHERE created_at < ?
      `).bind(ninetyDaysAgo).run();

      console.log('[GPUOrchestrator] Cleaned up old execution history');
    }

    console.log('[GPUOrchestrator] Scheduled tasks complete');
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
  name: 'gpu-orchestrator-worker',
  version: '1.0.0',
  description: 'Multi-provider GPU orchestration for cost-optimized AI inference',
  repository: 'https://github.com/SuperInstance/cognitivemill',
  author: 'SuperInstance.AI',
  license: 'MIT',
};
