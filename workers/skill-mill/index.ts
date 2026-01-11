import { calculateSkillGap } from './handlers/gap';
import { generatePuzzle } from './handlers/generate';
import { saveProject, loadProject } from './handlers/project';
import { handleChat } from './handlers/chat';
import { Env } from './types';

export { SuperInstanceMill } from './lib/mill-core';

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(req.url);
    const start = Date.now();
    
    // CORS headers for Theia frontend
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, X-Student-ID, X-Capability-Token',
    };

    if (req.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    try {
      let response: Response;

      switch (url.pathname) {
        case '/api/gap':
          response = await calculateSkillGap(req, env);
          break;
        case '/api/puzzle/generate':
          response = await generatePuzzle(req, env);
          break;
        case '/api/project/save':
          response = await saveProject(req, env);
          break;
        case '/api/project/load':
          response = await loadProject(req, env);
          break;
        case '/api/chat':
          response = await handleChat(req, env);
          break;
        case '/api/health':
          response = new Response(JSON.stringify({ status: 'ok', latency: Date.now() - start }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
          break;
        default:
          response = new Response('Not Found', { status: 404, headers: corsHeaders });
      }

      // Add performance header
      response.headers.set('X-SuperInstance-Latency', `${Date.now() - start}ms`);
      
      return response;
    } catch (e) {
      console.error('Worker error:', e);
      return new Response(
        JSON.stringify({ error: 'Internal server error', message: e.message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
  }
};