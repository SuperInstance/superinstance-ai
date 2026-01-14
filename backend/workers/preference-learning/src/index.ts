import { SecurityUtils } from '@superinstance/security';

/**
 * Preference Learning Worker - Main Entry Point
 *
 * Closed-Loop Generative Pipeline for StudyLoG.AI
 *
 * This worker implements a complete preference learning system that:
 * 1. Tracks player interactions with assets (PreferenceCapture)
 * 2. Analyzes preferences using LangGraph + VLM (PreferenceAnalyzer)
 * 3. Generates personalized content with LoRA mixing (GenerativeSteering)
 * 4. Trains player-specific LoRA adapters (LoRAFineTuning)
 *
 * Architecture:
 * - Capture Layer: Records dwell time, equip/favorite/delete actions
 * - Analysis Layer: LangGraph cyclic analysis with VLM "Critic"
 * - Steering Layer: Dynamic LoRA weight mixing for generation
 * - Fine-Tuning Loop: Personal LoRA training with NeMo PEFT
 *
 * Deployed as Cloudflare Worker with D1 + Vectorize storage.
 */

import { PreferenceAnalyzer } from './preference-analysis.js';
import { LoRAFineTuning } from './lora-finetuning.js';
import type { Env } from './types.js';

// Import route handlers
import {
  handleTrackInteraction,
  handleGetProfile,
  handleGetStyle,
  handleGenerate,
  handleStartTraining,
  handleGetTrainingStatus,
  handleListTrainingJobs,
  handleDataDeletion,
  handleUpdatePrivacy,
  handleGetPrivacy,
  handleHealthCheck,
} from './preference-routes.js';

// ============================================================================
// CORS HEADERS
// ============================================================================

const corsHeaders = {
  'Access-Control-Allow-Origin': process.env.ENVIRONMENT === 'production' ? 'null' : 'https://localhost:3000'*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

// ============================================================================
// MAIN WORKER HANDLER
// ============================================================================

export default {
  /**
   * Fetch handler - processes incoming HTTP requests
   */
  async fetch(request: Request, env: Env): Promise<Response> {
    try {
      // Handle CORS preflight
      if (request.method === 'OPTIONS') {
        return new Response(null, { headers: corsHeaders });
      }

      const url = new URL(request.url);
      const path = url.pathname;

      // Route handling
      let response: Response | null = null;

      switch (true) {
        // ==================================================================
        // PREFERENCE TRACKING
        // ==================================================================

        // POST /api/preference/track - Track interaction
        case path === '/api/preference/track' && request.method === 'POST':
          response = await handleTrackInteraction(request, env);
          break;

        // GET /api/preference/profile - Get player profile
        case path === '/api/preference/profile' && request.method === 'GET':
          response = await handleGetProfile(request, env);
          break;

        // GET /api/preference/style - Get style summary
        case path === '/api/preference/style' && request.method === 'GET':
          response = await handleGetStyle(request, env);
          break;

        // ==================================================================
        // GENERATION
        // ==================================================================

        // POST /api/preference/generate - Generate with preferences
        case path === '/api/preference/generate' && request.method === 'POST':
          response = await handleGenerate(request, env);
          break;

        // ==================================================================
        // TRAINING
        // ==================================================================

        // POST /api/preference/train - Start training job
        case path === '/api/preference/train' && request.method === 'POST':
          response = await handleStartTraining(request, env);
          break;

        // GET /api/preference/training/:jobId - Get training status
        case path.startsWith('/api/preference/training/') && request.method === 'GET':
          response = await handleGetTrainingStatus(request, env);
          break;

        // GET /api/preference/training - List training jobs
        case path === '/api/preference/training' && request.method === 'GET':
          response = await handleListTrainingJobs(request, env);
          break;

        // ==================================================================
        // PRIVACY
        // ==================================================================

        // PUT /api/preference/privacy - Update privacy settings
        case path === '/api/preference/privacy' && request.method === 'PUT':
          response = await handleUpdatePrivacy(request, env);
          break;

        // GET /api/preference/privacy - Get privacy settings
        case path === '/api/preference/privacy' && request.method === 'GET':
          response = await handleGetPrivacy(request, env);
          break;

        // DELETE /api/preference/data - Request data deletion
        case path === '/api/preference/data' && request.method === 'DELETE':
          response = await handleDataDeletion(request, env);
          break;

        // ==================================================================
        // SYSTEM
        // ==================================================================

        // GET /health - Health check
        case path === '/health':
          response = await handleHealthCheck(request, env);
          break;

        // GET / - Service info
        case path === '/' && request.method === 'GET':
          response = new Response(JSON.stringify({
            service: 'Preference Learning Worker',
            version: '0.1.0',
            description: 'Closed-Loop Generative Pipeline for StudyLoG.AI',
            endpoints: {
              tracking: {
                'POST /api/preference/track': 'Track player interaction',
                'GET /api/preference/profile': 'Get player preference profile',
                'GET /api/preference/style': 'Get style summary',
              },
              generation: {
                'POST /api/preference/generate': 'Generate with preferences',
              },
              training: {
                'POST /api/preference/train': 'Start personalized LoRA training',
                'GET /api/preference/training': 'List training jobs',
                'GET /api/preference/training/:jobId': 'Get training status',
              },
              privacy: {
                'GET /api/preference/privacy': 'Get privacy settings',
                'PUT /api/preference/privacy': 'Update privacy settings',
                'DELETE /api/preference/data': 'Request data deletion',
              },
              system: {
                'GET /health': 'Health check',
              },
            },
          }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
          break;

        default:
          response = new Response(JSON.stringify({
            error: 'Not found',
            path,
          }), {
            status: 404,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
      }

      return response;
    } catch (error) {
      console.error('Worker error:', error);
      return new Response(JSON.stringify({
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Unknown error',
      }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
  },

  /**
   * Scheduled handler - processes periodic tasks
   *
   * Cron triggers:
   * - 0 * * * * : Run preference analysis every hour
   * - 0 */6 * * * : Generate style summaries every 6 hours
   * - 0 2 * * * : Train personalized LoRAs daily at 2 AM UTC
   * - 0 3 * * 0 : Cleanup old data weekly
   */
  async scheduled(event: ScheduledEvent, env: Env): Promise<void> {
    console.log(`Scheduled event triggered: ${event.cron}`);

    try {
      switch (event.cron) {
        // Every hour: Process analysis queue
        case '0 * * * *': {
          const analyzer = new PreferenceAnalyzer(env);
          const results = await analyzer.processAnalysisQueue(env);
          console.log(`Analysis queue processed:`, results);
          break;
        }

        // Every 6 hours: Generate style summaries
        case '0 */6 * * *': {
          const analyzer = new PreferenceAnalyzer(env);
          const results = await analyzer.processAnalysisQueue(env);
          console.log(`Style summaries generated:`, results);
          break;
        }

        // Daily at 2 AM: Process training queue
        case '0 2 * * *': {
          const fineTuning = new LoRAFineTuning(env);
          const results = await fineTuning.processTrainingQueue(env);
          console.log(`Training queue processed:`, results);
          break;
        }

        // Weekly at 3 AM Sunday: Cleanup old data
        case '0 3 * * 0': {
          const analyzer = new PreferenceAnalyzer(env);
          const fineTuning = new LoRAFineTuning(env);

          // Cleanup old jobs
          const deletedJobs = await fineTuning.cleanupOldJobs(env);
          console.log(`Deleted ${deletedJobs} old training jobs`);

          // Note: D1 doesn't support vacuum, but we could delete old events
          // based on retention policy here
          break;
        }

        default:
          console.log(`Unknown cron pattern: ${event.cron}`);
      }
    } catch (error) {
      console.error('Scheduled event error:', error);
      // In production, would send alert/notification
    }
  },
};

// ============================================================================
// EXPORT TYPES FOR EXTERNAL USE
// ============================================================================

export * from './types.js';
export { PreferenceCapture } from './preference-capture.js';
export { PreferenceAnalyzer } from './preference-analysis.js';
export { GenerativeSteering } from './generative-steering.js';
export { LoRAFineTuning } from './lora-finetuning.js';
