/**
 * Cloudflare Worker for SuperInstance.AI MiniMax/z.ai Integration
 */

interface Env {
  MINIMAX_API_KEY?: string;
  ZAI_API_KEY?: string;
  ASI_BUCKET: R2Bucket;
}

interface ChatRequest {
  provider: 'zai' | 'minimax';
  model: string;
  apiKey: string;
  baseUrl: string;
  messages: Array<{ role: string; content: string }>;
}

interface ChatResponse {
  content: string;
  tokens: number;
  cost: number;
  gpt4oCost: number;
}

const PRICING = {
  'z.ai': {
    'glm-4': { input: 0.5, output: 0.5 },
    'glm-4-flash': { input: 0, output: 0 },
    'glm-4-plus': { input: 3.34, output: 3.34 },
  },
  'minimax': {
    'MiniMax-M2.1': { input: 0.3, output: 1.2 },
    'MiniMax-VL-01': { input: 0.3, output: 1.2 },
  },
};

const GPT4O_PRICING = { input: 3.0, output: 15.0 };

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    const url = new URL(request.url);

    // Serve static files from R2
    if (url.pathname === '/' || url.pathname === '/index.html') {
      const object = await env.ASI_BUCKET.get('web/index.html');
      if (!object) return new Response('Not found', { status: 404 });
      
      const html = await object.text();
      return new Response(html, {
        headers: { 'Content-Type': 'text/html', ...corsHeaders },
      });
    }

    // API endpoint
    if (url.pathname === '/api/chat' && request.method === 'POST') {
      try {
        const body: ChatRequest = await request.json();
        const result = await handleChatRequest(body);
        return new Response(JSON.stringify(result), {
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        });
      } catch (error) {
        return new Response(JSON.stringify({ 
          error: error instanceof Error ? error.message : 'Unknown error' 
        }), {
          status: 400,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        });
      }
    }

    return new Response('Not found', { status: 404, headers: corsHeaders });
  },
};

async function handleChatRequest(req: ChatRequest): Promise<ChatResponse> {
  const { provider, model, apiKey, baseUrl, messages } = req;

  const response = await callAIProvider(provider, model, apiKey, baseUrl, messages);
  const { tokens, cost, gpt4oCost } = calculateCosts(provider, model, response);

  return { content: response, tokens, cost, gpt4oCost };
}

async function callAIProvider(
  provider: string,
  model: string,
  apiKey: string,
  baseUrl: string,
  messages: Array<{ role: string; content: string }>
): Promise<string> {
  const url = `${baseUrl}/chat/completions`;

  const aiResponse = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      messages,
      max_tokens: 2000,
    }),
  });

  if (!aiResponse.ok) {
    const errorText = await aiResponse.text();
    throw new Error(`AI error: ${aiResponse.status} ${errorText}`);
  }

  const data = await aiResponse.json();
  return data.choices[0]?.message?.content || 'No response';
}

function calculateCosts(
  provider: string,
  model: string,
  content: string
): { tokens: number; cost: number; gpt4oCost: number } {
  const estimatedTokens = Math.ceil(content.length / 4);
  const inputTokens = Math.ceil(estimatedTokens * 0.3);
  const outputTokens = Math.ceil(estimatedTokens * 0.7);

  const providerPricing = PRICING[provider]?.[model] || { input: 0.5, output: 0.5 };
  
  const cost = (inputTokens / 1_000_000) * providerPricing.input +
               (outputTokens / 1_000_000) * providerPricing.output;

  const gpt4oCost = (inputTokens / 1_000_000) * GPT4O_PRICING.input +
                     (outputTokens / 1_000_000) * GPT4O_PRICING.output;

  return {
    tokens: inputTokens + outputTokens,
    cost: Math.max(cost, 0),
    gpt4oCost: Math.max(gpt4oCost, 0),
  };
}
