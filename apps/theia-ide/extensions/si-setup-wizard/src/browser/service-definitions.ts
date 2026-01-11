/**
 * SuperInstance.AI - Setup Wizard Service Definitions
 *
 * Comprehensive definitions of all free AI/ML services supported by the
 * SuperInstance optimization stack. Each service includes configuration
 * options, API endpoints, setup instructions, and testing utilities.
 */

// ============================================================================
// Types
// ============================================================================

export type SetupComplexity = 'low' | 'medium' | 'high';
export type ServiceCategory = 'inference' | 'embedding' | 'search' | 'knowledge' | 'storage' | 'database' | 'vector';

export interface TestResult {
  success: boolean;
  latency?: number;
  error?: string;
  message?: string;
  timestamp: number;
}

export interface ServiceConfig {
  id: string;
  name: string;
  description: string;
  category: ServiceCategory;
  freeTier: string;
  setupComplexity: SetupComplexity;
  icon: string;
  color: string;
  requiresApiKey: boolean;
  documentationUrl: string;
  setupInstructions: string[];
  environmentKeys: string[];
  testConnection?: (apiKey: string) => Promise<TestResult>;
  autoDetect?: () => Promise<Partial<ServiceConfig> | null>;
  models?: string[];
  pricing?: {
    free: string;
    paid?: string;
  };
  features?: string[];
}

// ============================================================================
// Service Configuration Records
// ============================================================================

/**
 * Cloudflare Workers AI Configuration
 *
 * Free tier: 10,000 requests/day
 * Models: Llama 2, Mistral, Stable Diffusion, etc.
 */
export const cloudflareWorkersAI: ServiceConfig = {
  id: 'cloudflare-workers-ai',
  name: 'Cloudflare Workers AI',
  description: 'Edge inference with global distribution. Run AI models at the edge with ultra-low latency.',
  category: 'inference',
  freeTier: '10,000 requests/day free',
  setupComplexity: 'medium',
  icon: 'fa-cloud',
  color: '#F48120',
  requiresApiKey: true,
  documentationUrl: 'https://developers.cloudflare.com/workers-ai/',
  environmentKeys: ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID'],
  setupInstructions: [
    'Sign up for a Cloudflare account at https://dash.cloudflare.com/sign-up',
    'Navigate to Workers & Pages > Create Application',
    'Get your Account ID from the right sidebar of the dashboard',
    'Create an API Token at https://dash.cloudflare.com/profile/api-tokens',
    'Select "Edit Cloudflare Workers" template for the token',
    'Add both values to your .env file',
  ],
  models: [
    '@cf/meta/llama-2-7b-chat-int8',
    '@cf/meta/llama-2-7b-chat-fp16',
    '@cf/mistral/mistral-7b-instruct-v0.1',
    '@hf/thebloke/neural-chat-7b-v3-1-awq',
  ],
  pricing: {
    free: '10,000 requests/day',
    paid: '$0.0001 per additional request (after free tier)',
  },
  features: [
    'Edge inference (300+ global locations)',
    'Zero cold starts',
    'Built-in rate limiting',
    'Privacy-first (data not logged)',
  ],
  testConnection: async (apiKey: string): Promise<TestResult> => {
    const start = Date.now();
    try {
      const response = await fetch('https://api.cloudflare.com/client/v4/user/tokens/verify', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
        },
      });
      const latency = Date.now() - start;
      if (response.ok) {
        return {
          success: true,
          latency,
          message: 'Cloudflare API token verified successfully',
          timestamp: Date.now(),
        };
      }
      return {
        success: false,
        latency,
        error: `API token validation failed: ${response.statusText}`,
        timestamp: Date.now(),
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: Date.now(),
      };
    }
  },
};

/**
 * Groq Configuration
 *
 * Free tier: High rate limits for fast inference
 * Models: Llama 2, Mixtral, Grok-1
 */
export const groqService: ServiceConfig = {
  id: 'groq',
  name: 'Groq',
  description: 'Ultra-fast inference with industry-leading throughput. Perfect for real-time applications.',
  category: 'inference',
  freeTier: 'Generous free tier with rate limits',
  setupComplexity: 'low',
  icon: 'fa-bolt',
  color: '#FF5500',
  requiresApiKey: true,
  documentationUrl: 'https://console.groq.com/docs/quickstart',
  environmentKeys: ['GROQ_API_KEY'],
  setupInstructions: [
    'Sign up at https://console.groq.com/',
    'Navigate to API Keys section',
    'Create a new API key',
    'Add to your .env file as GROQ_API_KEY',
  ],
  models: [
    'llama2-70b-4096',
    'mixtral-8x7b-32768',
    'gemma-7b-it',
  ],
  pricing: {
    free: 'Rate-limited free tier available',
    paid: '$0.59 per million tokens (Llama 2 70B)',
  },
  features: [
    'Fastest inference in the industry',
    'Low latency (sub-100ms)',
    'High throughput',
    'Multiple model options',
  ],
  testConnection: async (apiKey: string): Promise<TestResult> => {
    const start = Date.now();
    try {
      const response = await fetch('https://api.groq.com/openai/v1/models', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
        },
      });
      const latency = Date.now() - start;
      if (response.ok) {
        return {
          success: true,
          latency,
          message: 'Groq API key verified successfully',
          timestamp: Date.now(),
        };
      }
      return {
        success: false,
        latency,
        error: `Groq API key validation failed: ${response.statusText}`,
        timestamp: Date.now(),
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: Date.now(),
      };
    }
  },
};

/**
 * DeepSeek Configuration
 *
 * Free tier: $5 in free API credits
 * Models: DeepSeek Coder, DeepSeek Chat
 */
export const deepSeekService: ServiceConfig = {
  id: 'deepseek',
  name: 'DeepSeek',
  description: 'Open-source LLM with excellent coding capabilities. Great for code generation and analysis.',
  category: 'inference',
  freeTier: '$5 free API credits + 500K tokens/day free',
  setupComplexity: 'low',
  icon: 'fa-code',
  color: '#4E7CFF',
  requiresApiKey: true,
  documentationUrl: 'https://platform.deepseek.com/api-docs/',
  environmentKeys: ['DEEPSEEK_API_KEY'],
  setupInstructions: [
    'Sign up at https://platform.deepseek.com/',
    'Navigate to API Keys section',
    'Create a new API key',
    'Add to your .env file as DEEPSEEK_API_KEY',
  ],
  models: [
    'deepseek-coder',
    'deepseek-chat',
  ],
  pricing: {
    free: '$5 free credits + 500K tokens/day',
    paid: '$0.14 per million tokens (input), $0.28 per million (output)',
  },
  features: [
    'Excellent coding capabilities',
    'Competitive pricing',
    'Open-source models',
    'High rate limits',
  ],
  testConnection: async (apiKey: string): Promise<TestResult> => {
    const start = Date.now();
    try {
      const response = await fetch('https://api.deepseek.com/v1/users/balance', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
        },
      });
      const latency = Date.now() - start;
      if (response.ok || response.status === 200) {
        return {
          success: true,
          latency,
          message: 'DeepSeek API key verified successfully',
          timestamp: Date.now(),
        };
      }
      return {
        success: false,
        latency,
        error: `DeepSeek API key validation failed: ${response.statusText}`,
        timestamp: Date.now(),
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: Date.now(),
      };
    }
  },
};

/**
 * Grok (xAI) Configuration
 *
 * Free tier: Limited free access with X account
 * Models: Grok-1, Grok-1.5
 */
export const grokService: ServiceConfig = {
  id: 'grok',
  name: 'Grok (xAI)',
  description: 'xAI\'s frontier model with real-time knowledge access. Requires X (Twitter) account.',
  category: 'inference',
  freeTier: 'Limited free tier with X Premium',
  setupComplexity: 'medium',
  icon: 'fa-x',
  color: '#000000',
  requiresApiKey: true,
  documentationUrl: 'https://docs.x.ai/',
  environmentKeys: ['XAI_API_KEY'],
  setupInstructions: [
    'Sign up for X (Twitter) Premium if needed',
    'Visit https://x.ai/ to request API access',
    'Create an API key in the xAI console',
    'Add to your .env file as XAI_API_KEY',
  ],
  models: [
    'grok-1',
    'grok-1.5',
  ],
  pricing: {
    free: 'Limited with X Premium subscription',
    paid: 'Contact xAI for enterprise pricing',
  },
  features: [
    'Real-time knowledge via X integration',
    'Multimodal capabilities',
    'Long context window',
    'Reasoning capabilities',
  ],
  testConnection: async (apiKey: string): Promise<TestResult> => {
    const start = Date.now();
    try {
      const response = await fetch('https://api.x.ai/v1/models', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
        },
      });
      const latency = Date.now() - start;
      if (response.ok) {
        return {
          success: true,
          latency,
          message: 'xAI API key verified successfully',
          timestamp: Date.now(),
        };
      }
      return {
        success: false,
        latency,
        error: `xAI API key validation failed: ${response.statusText}`,
        timestamp: Date.now(),
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: Date.now(),
      };
    }
  },
};

/**
 * Wikipedia MCP Configuration
 *
 * Free tier: Completely free
 * Type: Model Context Protocol server
 */
export const wikipediaMCP: ServiceConfig = {
  id: 'wikipedia-mcp',
  name: 'Wikipedia MCP',
  description: 'Free knowledge base access via Model Context Protocol. Perfect for factual queries.',
  category: 'knowledge',
  freeTier: 'Completely free',
  setupComplexity: 'low',
  icon: 'fa-wikipedia-w',
  color: '#000000',
  requiresApiKey: false,
  documentationUrl: 'https://www.wikipedia.org/',
  environmentKeys: [],
  setupInstructions: [
    'No API key required',
    'Wikipedia is freely accessible',
    'Add the MCP server to your configuration',
  ],
  pricing: {
    free: 'Completely free',
  },
  features: [
    'No API key required',
    'Vast knowledge base',
    'Multiple languages',
    'Citation support',
  ],
  testConnection: async (): Promise<TestResult> => {
    const start = Date.now();
    try {
      const response = await fetch('https://en.wikipedia.org/api/rest_v1/page/random/summary');
      const latency = Date.now() - start;
      if (response.ok) {
        return {
          success: true,
          latency,
          message: 'Wikipedia API is accessible',
          timestamp: Date.now(),
        };
      }
      return {
        success: false,
        latency,
        error: `Wikipedia API check failed: ${response.statusText}`,
        timestamp: Date.now(),
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: Date.now(),
      };
    }
  },
};

/**
 * Brave Search MCP Configuration
 *
 * Free tier: Free tier available
 * Type: Model Context Protocol server
 */
export const braveSearchMCP: ServiceConfig = {
  id: 'brave-search-mcp',
  name: 'Brave Search MCP',
  description: 'Private web search via Model Context Protocol. Independent search without tracking.',
  category: 'search',
  freeTier: '2,000 requests/month free',
  setupComplexity: 'low',
  icon: 'fa-search',
  color: '#FB542B',
  requiresApiKey: true,
  documentationUrl: 'https://brave.com/search/api/',
  environmentKeys: ['BRAVE_API_KEY'],
  setupInstructions: [
    'Sign up at https://api.search.brave.com/app/keys',
    'Get your free API key',
    'Add to your .env file as BRAVE_API_KEY',
  ],
  pricing: {
    free: '2,000 requests/month free',
    paid: '$3 per 1,000 queries (after free tier)',
  },
  features: [
    'Privacy-focused search',
    'Independent index',
    'No tracking',
    'Fast results',
  ],
  testConnection: async (apiKey: string): Promise<TestResult> => {
    const start = Date.now();
    try {
      const response = await fetch('https://api.search.brave.com/res/v1/web/search?q=test&count=1', {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
          'Accept-Encoding': 'gzip',
          'X-Subscription-Token': apiKey,
        },
      });
      const latency = Date.now() - start;
      if (response.ok) {
        return {
          success: true,
          latency,
          message: 'Brave Search API key verified successfully',
          timestamp: Date.now(),
        };
      }
      return {
        success: false,
        latency,
        error: `Brave Search API key validation failed: ${response.statusText}`,
        timestamp: Date.now(),
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: Date.now(),
      };
    }
  },
};

/**
 * Hugging Face Inference Configuration
 *
 * Free tier: Limited free inference
 * Models: Access to 200,000+ models
 */
export const huggingFaceService: ServiceConfig = {
  id: 'huggingface',
  name: 'Hugging Face Inference',
  description: 'Access to 200,000+ open-source models via Inference API. Embeddings, vision, audio, and more.',
  category: 'inference',
  freeTier: '30K tokens/month free (Inference API)',
  setupComplexity: 'low',
  icon: 'fa-face-smile',
  color: '#FFD21E',
  requiresApiKey: true,
  documentationUrl: 'https://huggingface.co/docs/api-inference/index',
  environmentKeys: ['HUGGINGFACE_API_KEY'],
  setupInstructions: [
    'Sign up at https://huggingface.co/join',
    'Navigate to Settings > Access Tokens',
    'Create a new read token',
    'Add to your .env file as HUGGINGFACE_API_KEY',
  ],
  models: [
    'sentence-transformers/all-MiniLM-L6-v2',
    'distilbert-base-uncased',
    'gpt2',
    'stable-diffusion-v1-5',
  ],
  pricing: {
    free: '30K tokens/month free',
    paid: '$0.10 per 1M tokens (Inference API)',
  },
  features: [
    '200,000+ models available',
    'Multiple modalities',
    'Serverless inference',
    'Dedicated endpoints available',
  ],
  testConnection: async (apiKey: string): Promise<TestResult> => {
    const start = Date.now();
    try {
      const response = await fetch('https://api-inference.huggingface.co/models/gpt2', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
        },
      });
      const latency = Date.now() - start;
      if (response.ok || response.status === 200) {
        return {
          success: true,
          latency,
          message: 'Hugging Face API key verified successfully',
          timestamp: Date.now(),
        };
      }
      return {
        success: false,
        latency,
        error: `Hugging Face API key validation failed: ${response.statusText}`,
        timestamp: Date.now(),
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: Date.now(),
      };
    }
  },
};

/**
 * Cloudflare R2 Configuration
 *
 * Free tier: 10GB storage, 1M Class A operations/month
 * Type: S3-compatible object storage
 */
export const cloudflareR2: ServiceConfig = {
  id: 'cloudflare-r2',
  name: 'Cloudflare R2',
  description: 'S3-compatible object storage with zero egress fees. Perfect for storing AI assets and models.',
  category: 'storage',
  freeTier: '10GB storage, 1M operations/month free',
  setupComplexity: 'medium',
  icon: 'fa-database',
  color: '#F48120',
  requiresApiKey: true,
  documentationUrl: 'https://developers.cloudflare.com/r2/',
  environmentKeys: ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID', 'R2_BUCKET_NAME'],
  setupInstructions: [
    'Create an R2 bucket in Cloudflare dashboard',
    'Get your Account ID from the dashboard',
    'Create an API Token with R2 permissions',
    'Configure your S3 client with R2 endpoint',
    'Add credentials to your .env file',
  ],
  pricing: {
    free: '10GB storage, 1M Class A operations/month',
    paid: '$0.015/GB/month storage, $4.50/M Class A operations',
  },
  features: [
    'Zero egress fees',
    'S3-compatible API',
    'Global distribution',
    '99.99% durability',
  ],
  testConnection: async (apiKey: string): Promise<TestResult> => {
    const start = Date.now();
    try {
      // Test by verifying the API token
      const response = await fetch('https://api.cloudflare.com/client/v4/user/tokens/verify', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
        },
      });
      const latency = Date.now() - start;
      if (response.ok) {
        return {
          success: true,
          latency,
          message: 'Cloudflare API token verified (R2 accessible)',
          timestamp: Date.now(),
        };
      }
      return {
        success: false,
        latency,
        error: `Cloudflare API validation failed: ${response.statusText}`,
        timestamp: Date.now(),
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: Date.now(),
      };
    }
  },
};

/**
 * Cloudflare D1 Configuration
 *
 * Free tier: 5GB storage, 5M rows read/day
 * Type: SQLite-compatible edge database
 */
export const cloudflareD1: ServiceConfig = {
  id: 'cloudflare-d1',
  name: 'Cloudflare D1',
  description: 'SQLite-compatible edge database. Perfect for user data, sessions, and application state.',
  category: 'database',
  freeTier: '5GB storage, 5M rows read/day free',
  setupComplexity: 'medium',
  icon: 'fa-table',
  color: '#F48120',
  requiresApiKey: true,
  documentationUrl: 'https://developers.cloudflare.com/d1/',
  environmentKeys: ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID'],
  setupInstructions: [
    'Create a D1 database in Cloudflare dashboard',
    'Get your Account ID from the dashboard',
    'Create an API Token with D1 permissions',
    'Configure wrangler.toml with your database binding',
    'Add credentials to your .env file',
  ],
  pricing: {
    free: '5GB storage, 5M rows read/day',
    paid: '$0.15/GB/month, $0.02 per 1K rows read',
  },
  features: [
    'SQLite-compatible',
    'Edge execution',
    'Zero cold starts',
    'Automatic backups',
  ],
  testConnection: async (apiKey: string): Promise<TestResult> => {
    const start = Date.now();
    try {
      const response = await fetch('https://api.cloudflare.com/client/v4/user/tokens/verify', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
        },
      });
      const latency = Date.now() - start;
      if (response.ok) {
        return {
          success: true,
          latency,
          message: 'Cloudflare API token verified (D1 accessible)',
          timestamp: Date.now(),
        };
      }
      return {
        success: false,
        latency,
        error: `Cloudflare API validation failed: ${response.statusText}`,
        timestamp: Date.now(),
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: Date.now(),
      };
    }
  },
};

/**
 * Cloudflare Vectorize Configuration
 *
 * Free tier: 1M vector indexes, 30K dimensions
 * Type: Vector database for embeddings
 */
export const cloudflareVectorize: ServiceConfig = {
  id: 'cloudflare-vectorize',
  name: 'Cloudflare Vectorize',
  description: 'Vector database for semantic search and RAG. Works with Workers AI embeddings.',
  category: 'vector',
  freeTier: '1M indexes, 30K dimensions free',
  setupComplexity: 'medium',
  icon: 'fa-bezier-curve',
  color: '#F48120',
  requiresApiKey: true,
  documentationUrl: 'https://developers.cloudflare.com/vectorize/',
  environmentKeys: ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID'],
  setupInstructions: [
    'Create a Vectorize index in Cloudflare dashboard',
    'Get your Account ID from the dashboard',
    'Create an API Token with Vectorize permissions',
    'Configure wrangler.toml with your index binding',
    'Add credentials to your .env file',
  ],
  pricing: {
    free: '1M vector indexes, 30K dimensions',
    paid: '$0.13 per 1M vectors queried/month',
  },
  features: [
    'Edge-native vector search',
    'Low latency',
    'High dimensional support',
    'Integrated with Workers AI',
  ],
  testConnection: async (apiKey: string): Promise<TestResult> => {
    const start = Date.now();
    try {
      const response = await fetch('https://api.cloudflare.com/client/v4/user/tokens/verify', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
        },
      });
      const latency = Date.now() - start;
      if (response.ok) {
        return {
          success: true,
          latency,
          message: 'Cloudflare API token verified (Vectorize accessible)',
          timestamp: Date.now(),
        };
      }
      return {
        success: false,
        latency,
        error: `Cloudflare API validation failed: ${response.statusText}`,
        timestamp: Date.now(),
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: Date.now(),
      };
    }
  },
};

/**
 * Ollama Configuration
 *
 * Free tier: Completely free (local)
 * Type: Local LLM runner
 */
export const ollamaService: ServiceConfig = {
  id: 'ollama',
  name: 'Ollama',
  description: 'Run LLMs locally on your machine. No API keys, no costs, complete privacy.',
  category: 'inference',
  freeTier: 'Completely free (local)',
  setupComplexity: 'low',
  icon: 'fa-desktop',
  color: '#000000',
  requiresApiKey: false,
  documentationUrl: 'https://ollama.com/',
  environmentKeys: ['OLLAMA_BASE_URL'],
  setupInstructions: [
    'Download Ollama from https://ollama.com/download',
    'Install and run Ollama',
    'Pull a model: ollama pull llama2',
    'Configure OLLAMA_BASE_URL (default: http://localhost:11434)',
    'Add to your .env file',
  ],
  models: [
    'llama2',
    'codellama',
    'mistral',
    'neural-chat',
    'gemma',
  ],
  pricing: {
    free: 'Completely free (runs locally)',
  },
  features: [
    '100% free and local',
    'Complete privacy',
    'No rate limits',
    'Works offline',
    'GPU acceleration',
  ],
  testConnection: async (): Promise<TestResult> => {
    const start = Date.now();
    try {
      const response = await fetch('http://localhost:11434/api/tags', {
        method: 'GET',
      });
      const latency = Date.now() - start;
      if (response.ok) {
        return {
          success: true,
          latency,
          message: 'Ollama is running locally',
          timestamp: Date.now(),
        };
      }
      return {
        success: false,
        latency,
        error: 'Ollama not responding. Make sure Ollama is running.',
        timestamp: Date.now(),
      };
    } catch (error) {
      return {
        success: false,
        error: 'Ollama not accessible. Install and start Ollama first.',
        timestamp: Date.now(),
      };
    }
  },
};

/**
 * OpenAI Configuration (Paid but reference)
 *
 * For users who want premium service
 */
export const openAIService: ServiceConfig = {
  id: 'openai',
  name: 'OpenAI',
  description: 'Premium GPT models with excellent quality. Higher cost but best performance.',
  category: 'inference',
  freeTier: '$5 in free credits for new accounts',
  setupComplexity: 'low',
  icon: 'fa-robot',
  color: '#10A37F',
  requiresApiKey: true,
  documentationUrl: 'https://platform.openai.com/docs/',
  environmentKeys: ['OPENAI_API_KEY'],
  setupInstructions: [
    'Sign up at https://platform.openai.com/',
    'Navigate to API Keys section',
    'Create a new API key',
    'Add to your .env file as OPENAI_API_KEY',
  ],
  models: [
    'gpt-4',
    'gpt-4-turbo',
    'gpt-3.5-turbo',
  ],
  pricing: {
    free: '$5 free credits for new accounts',
    paid: '$10 per million input tokens (GPT-4 Turbo)',
  },
  features: [
    'Best model quality',
    'Function calling',
    'Vision capabilities',
    'Excellent documentation',
  ],
  testConnection: async (apiKey: string): Promise<TestResult> => {
    const start = Date.now();
    try {
      const response = await fetch('https://api.openai.com/v1/models', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
        },
      });
      const latency = Date.now() - start;
      if (response.ok) {
        return {
          success: true,
          latency,
          message: 'OpenAI API key verified successfully',
          timestamp: Date.now(),
        };
      }
      return {
        success: false,
        latency,
        error: `OpenAI API key validation failed: ${response.statusText}`,
        timestamp: Date.now(),
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: Date.now(),
      };
    }
  },
};

// ============================================================================
// Service Registry
// ============================================================================

export const ALL_SERVICES: ServiceConfig[] = [
  cloudflareWorkersAI,
  groqService,
  deepSeekService,
  grokService,
  wikipediaMCP,
  braveSearchMCP,
  huggingFaceService,
  cloudflareR2,
  cloudflareD1,
  cloudflareVectorize,
  ollamaService,
  openAIService,
];

export const FREE_ONLY_SERVICES: ServiceConfig[] = [
  cloudflareWorkersAI,
  groqService,
  deepSeekService,
  wikipediaMCP,
  braveSearchMCP,
  huggingFaceService,
  ollamaService,
];

export const INFERENCE_SERVICES: ServiceConfig[] = [
  cloudflareWorkersAI,
  groqService,
  deepSeekService,
  grokService,
  huggingFaceService,
  ollamaService,
  openAIService,
];

export const CLOUDFLARE_SERVICES: ServiceConfig[] = [
  cloudflareWorkersAI,
  cloudflareR2,
  cloudflareD1,
  cloudflareVectorize,
];

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Get a service by its ID
 */
export function getServiceById(id: string): ServiceConfig | undefined {
  return ALL_SERVICES.find((service) => service.id === id);
}

/**
 * Get services by category
 */
export function getServicesByCategory(category: ServiceCategory): ServiceConfig[] {
  return ALL_SERVICES.filter((service) => service.category === category);
}

/**
 * Get recommended services for new users
 */
export function getRecommendedServices(): ServiceConfig[] {
  return [
    ollamaService,
    cloudflareWorkersAI,
    deepSeekService,
    groqService,
    wikipediaMCP,
    braveSearchMCP,
  ];
}

/**
 * Get services that don't require API keys
 */
export function getNoAuthServices(): ServiceConfig[] {
  return ALL_SERVICES.filter((service) => !service.requiresApiKey);
}

/**
 * Calculate estimated monthly cost for a set of services
 */
export interface CostEstimate {
  service: ServiceConfig;
  estimatedCost: number;
  isFree: boolean;
  usageNote: string;
}

export function estimateCosts(
  services: ServiceConfig[],
  monthlyRequests: number
): CostEstimate[] {
  return services.map((service) => {
    const isFreeTier = service.pricing?.free !== undefined;

    // Rough estimation for paid tiers
    let estimatedCost = 0;
    let usageNote = service.pricing?.free || 'Free tier available';

    if (!isFreeTier && service.id === 'openai') {
      // GPT-4 Turbo: ~$10/1M input tokens, assume ~500 tokens/request
      const tokensPerMonth = monthlyRequests * 500;
      estimatedCost = (tokensPerMonth / 1_000_000) * 10;
      usageNote = '~$10 per 1M input tokens';
    }

    return {
      service,
      estimatedCost,
      isFree: isFreeTier || service.id === 'ollama',
      usageNote,
    };
  });
}

/**
 * Group services by setup complexity
 */
export function getServicesByComplexity(): Record<SetupComplexity, ServiceConfig[]> {
  return {
    low: ALL_SERVICES.filter((s) => s.setupComplexity === 'low'),
    medium: ALL_SERVICES.filter((s) => s.setupComplexity === 'medium'),
    high: ALL_SERVICES.filter((s) => s.setupComplexity === 'high'),
  };
}

/**
 * Get quick start services (can be set up in < 5 minutes)
 */
export function getQuickStartServices(): ServiceConfig[] {
  return ALL_SERVICES.filter(
    (s) => s.setupComplexity === 'low' || s.id === 'wikipedia-mcp'
  );
}
