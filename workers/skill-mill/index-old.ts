// workers/skill-mill/index.ts
import { calculateSkillGap } from './handlers/gap';
import { generatePuzzle } from './handlers/generate';

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    
    try {
      switch (url.pathname) {
        case '/api/gap':
          return calculateSkillGap(req, env);
        case '/api/puzzle/generate':
          return generatePuzzle(req, env);
        default:
          return new Response('Not Found', { status: 404 });
      }
    } catch (e) {
      return new Response(JSON.stringify({ error: e.message }), { 
        status: 500,
        headers: { 'Content-Type': 'application/json' }
      });
    }
  }
};