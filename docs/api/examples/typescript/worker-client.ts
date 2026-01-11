/**
 * SuperInstance.AI Worker API TypeScript Client Examples
 *
 * These examples demonstrate how to interact with SuperInstance worker APIs
 * using TypeScript/JavaScript with fetch API.
 */

// ============================================================================
// Types
// ============================================================================

interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  details?: string;
  metadata?: Record<string, unknown>;
}

interface TrainingJob {
  jobId: string;
  characterId: string;
  baseModel: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  submittedAt: number;
  startedAt?: number;
  completedAt?: number;
}

interface TTSRequest {
  text: string;
  voice_profile: string | { voice_id: string };
  quality?: 'low' | 'medium' | 'high' | 'ultra';
  format?: 'mp3' | 'wav' | 'pcm';
}

// ============================================================================
// Base Client Class
// ============================================================================

class WorkerClient {
  private baseUrl: string;
  private token: string;

  constructor(baseUrl: string, token: string) {
    this.baseUrl = baseUrl;
    this.token = token;
  }

  protected async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    const url = `${this.baseUrl}${endpoint}`;

    const response = await fetch(url, {
      ...options,
      headers: {
        'Authorization': `Bearer ${this.token}`,
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });

    const data = await response.json();
    return data as ApiResponse<T>;
  }

  protected async requestBinary(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<Response> {
    const url = `${this.baseUrl}${endpoint}`;

    return fetch(url, {
      ...options,
      headers: {
        'Authorization': `Bearer ${this.token}`,
        ...options.headers,
      },
    });
  }
}

// ============================================================================
// LoRA Training Worker Client
// ============================================================================

class LoRATrainingClient extends WorkerClient {
  /**
   * Submit a new training job
   */
  async submitJob(params: {
    characterId: string;
    baseModel: string;
    trainingConfig?: Record<string, unknown>;
    trainingLocation?: 'cloudflare' | 'local' | 'gpu-orchestrator';
    priority?: number;
  }) {
    return this.request('/api/training/jobs', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  }

  /**
   * List training jobs with optional filters
   */
  async listJobs(filters?: {
    characterId?: string;
    status?: string;
    limit?: number;
  }) {
    const params = new URLSearchParams(
      filters as Record<string, string>
    ).toString();
    return this.request<{ jobs: TrainingJob[]; count: number }>(
      `/api/training/jobs${params ? `?${params}` : ''}`
    );
  }

  /**
   * Get job details
   */
  async getJob(jobId: string) {
    return this.request(`/api/training/jobs/${jobId}`);
  }

  /**
   * Cancel a training job
   */
  async cancelJob(jobId: string) {
    return this.request(`/api/training/jobs/${jobId}`, {
      method: 'DELETE',
    });
  }

  /**
   * Get training progress
   */
  async getProgress(jobId: string) {
    return this.request(`/api/training/jobs/${jobId}/progress`);
  }

  /**
   * Validate an adapter
   */
  async validateAdapter(adapterId: string) {
    return this.request('/api/adapters/validate', {
      method: 'POST',
      body: JSON.stringify({ adapterId }),
    });
  }

  /**
   * Promote an adapter to active or canary
   */
  async promoteAdapter(params: {
    adapterId: string;
    canary?: boolean;
    canaryPercentage?: number;
  }) {
    return this.request('/api/adapters/promote', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  }

  /**
   * Rollback to previous adapter
   */
  async rollbackAdapter(characterId: string) {
    return this.request('/api/adapters/rollback', {
      method: 'POST',
      body: JSON.stringify({ characterId }),
    });
  }

  /**
   * Generate training script
   */
  async generateScript(params: {
    jobId: string;
    datasetUrl?: string;
    outputR2Bucket?: string;
  }) {
    return this.request('/api/scripts/generate', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  }
}

// ============================================================================
// Asset Audio Worker Client
// ============================================================================

class AssetAudioClient extends WorkerClient {
  /**
   * Generate text-to-speech audio
   */
  async textToSpeech(params: TTSRequest): Promise<Blob> {
    const response = await this.requestBinary('/api/v1/tts', {
      method: 'POST',
      body: JSON.stringify(params),
    });

    return response.blob();
  }

  /**
   * Transcribe audio to text
   */
  async speechToText(params: {
    audio: string | ArrayBuffer;
    language?: string;
    provider?: string;
  }) {
    return this.request('/api/v1/stt', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  }

  /**
   * Generate lip sync data
   */
  async generateLipSync(params: {
    audio: string | ArrayBuffer;
    generateBlendshapes?: boolean;
    generateVisemes?: boolean;
    fps?: number;
  }) {
    return this.request('/api/v1/lip-sync', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  }

  /**
   * Get Godot blend shapes
   */
  async getGodotBlendShapes(params: {
    audio: string | ArrayBuffer;
    fps?: number;
  }) {
    return this.requestBinary('/api/v1/godot/blendshapes', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  }

  /**
   * List available voices
   */
  async listVoices() {
    return this.request('/api/v1/voices');
  }

  /**
   * Get cache statistics
   */
  async getCacheStats() {
    return this.request('/api/v1/cache/stats');
  }

  /**
   * Clear cache
   */
  async clearCache() {
    return this.request('/api/v1/cache/clear', {
      method: 'DELETE',
    });
  }
}

// ============================================================================
// MCP Server Client
// ============================================================================

class MCPServerClient extends WorkerClient {
  private requestId = 0;

  /**
   * Execute an MCP tool
   */
  async callTool(name: string, arguments_: Record<string, unknown>) {
    const payload = {
      jsonrpc: '2.0',
      id: ++this.requestId,
      method: 'tools/call',
      params: {
        name,
        arguments: arguments_,
      },
    };

    return this.request('/mcp/tools/call', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  /**
   * List available tools
   */
  async listTools() {
    const payload = {
      jsonrpc: '2.0',
      id: ++this.requestId,
      method: 'tools/list',
      params: {},
    };

    return this.request('/mcp/tools/list', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  /**
   * Generate a StudyLoG puzzle
   */
  async generatePuzzle(params: {
    topic: string;
    difficulty: 'beginner' | 'intermediate' | 'advanced' | 'expert';
    focus?: string;
  }) {
    return this.callTool('studylog_generate_puzzle', params);
  }

  /**
   * Create a Godot scene
   */
  async createGodotScene(params: {
    sceneType: '2d' | '3d' | 'ui';
    name: string;
    nodes?: Array<unknown>;
  }) {
    return this.callTool('godot_create_scene', params);
  }

  /**
   * Generate 3D asset
   */
  async generate3DAsset(params: {
    description: string;
    format: 'gltf' | 'glb' | 'obj' | 'fbx';
    style?: string;
    quality?: 'low' | 'medium' | 'high';
  }) {
    return this.callTool('asset_generate_3d', params);
  }
}

// ============================================================================
// Usage Examples
// ============================================================================

async function main() {
  const API_URL = 'https://api.superinstance.ai';
  const API_TOKEN = 'your_jwt_token_here';

  // LoRA Training
  const loraClient = new LoRATrainingClient(API_URL, API_TOKEN);

  // Submit a training job
  const job = await loraClient.submitJob({
    characterId: 'char_123',
    baseModel: 'meta-llama/Llama-3.1-8B',
    trainingConfig: {
      rank: 16,
      alpha: 32,
      dropout: 0.05,
      epochs: 3,
      batchSize: 16,
      learningRate: 2e-4,
    },
    trainingLocation: 'cloudflare',
  });

  console.log('Job submitted:', job.data);

  // Asset Audio
  const audioClient = new AssetAudioClient(API_URL, API_TOKEN);

  // Generate TTS
  const audioBlob = await audioClient.textToSpeech({
    text: 'Welcome to SuperInstance.AI!',
    voice_profile: '21m00Tcm4TlvDq8ikWAM',
    quality: 'high',
    format: 'mp3',
  });

  // Create audio URL and play
  const audioUrl = URL.createObjectURL(audioBlob);
  const audio = new Audio(audioUrl);
  audio.play();

  // MCP Server
  const mcpClient = new MCPServerClient(API_URL, API_TOKEN);

  // Generate a puzzle
  const puzzle = await mcpClient.generatePuzzle({
    topic: 'neural networks',
    difficulty: 'intermediate',
    focus: 'backpropagation',
  });

  console.log('Puzzle generated:', puzzle.data);
}

// Export for use in other modules
export {
  WorkerClient,
  LoRATrainingClient,
  AssetAudioClient,
  MCPServerClient,
};
