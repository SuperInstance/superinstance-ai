import { vi } from 'vitest';

// Global test setup for SuperInstance.AI testing framework
global.beforeEach(() => {
  // Reset all mocks before each test
  vi.clearAllMocks();
  
  // Set default timeout for tests
  jest.setTimeout(30000);
});

// Mock external APIs and services for testing
vi.mock('fetch', () => ({
  default: vi.fn(() =>
    Promise.resolve({
      ok: true,
      json: () => Promise.resolve({}),
      text: () => Promise.resolve(''),
    })
  ),
}));

// Mock Cloudflare KV for testing
vi.mock('@cloudflare/kv-asset-handler', () => ({
  getKVEventHandler: vi.fn(() => vi.fn()),
}));

// Mock Vectorize for testing
vi.mock('@cloudflare/workers-ai', () => ({
  VectorizeIndex: vi.fn(() => ({
    query: vi.fn(() => Promise.resolve([])),
    upsert: vi.fn(() => Promise.resolve({ success: true })),
    delete: vi.fn(() => Promise.resolve({ success: true })),
    deleteAll: vi.fn(() => Promise.resolve({ success: true })),
    namespace: vi.fn(() => ({
      query: vi.fn(() => Promise.resolve([])),
      upsert: vi.fn(() => Promise.resolve({ success: true })),
      delete: vi.fn(() => Promise.resolve({ success: true })),
    })),
  })),
}));

// Mock Riva client for testing
vi.mock('@nvidia-ai-cloud/riva', () => ({
  RivaClient: vi.fn(() => ({
    speechRecognition: vi.fn(() => Promise.resolve({ results: [] })),
    textToSpeech: vi.fn(() => Promise.resolve({ audioContent: '' })),
    getASREvents: vi.fn(() => Promise.resolve({})),
    close: vi.fn(() => Promise.resolve()),
  })),
}));

// Mock ElevenLabs for testing
vi.mock('@elevenlabs/sdk', () => ({
  ElevenLabsClient: vi.fn(() => ({
    textToSpeech: vi.fn(() => Promise.resolve({ audio: new ArrayBuffer(0) })),
    voices: vi.fn(() => Promise.resolve({ voices: [] })),
  })),
}));

// Mock Leonardo API for testing
vi.mock('@leonardo-ai/sdk', () => ({
  LeonardoAIClient: vi.fn(() => ({
    generateImage: vi.fn(() => Promise.resolve({ generations: [] })),
    getGeneration: vi.fn(() => Promise.resolve({})),
  })),
}));

// Mock Meshy AI for testing
vi.mock('@meshy-ai/sdk', () => ({
  MeshyClient: vi.fn(() => ({
    generate3DModel: vi.fn(() => Promise.resolve({ id: 'test-id' })),
    getGenerationStatus: vi.fn(() => Promise.resolve({ status: 'SUCCESS' })),
    downloadModel: vi.fn(() => Promise.resolve(new ArrayBuffer(0))),
  })),
}));

// Mock LangGraph for testing
vi.mock('langgraph', () => ({
  Graph: vi.fn(() => ({
    addNode: vi.fn(),
    addEdge: vi.fn(),
    setEntryPoint: vi.fn(),
    setFinishPoint: vi.fn(),
    compile: vi.fn(() => ({
      invoke: vi.fn(() => Promise.resolve({})),
      stream: vi.fn(() => Promise.resolve({})),
    })),
  })),
}));

// Mock Spreader API for testing
vi.mock('spreader-js', () => ({
  SpreaderClient: vi.fn(() => ({
    insertDocument: vi.fn(() => Promise.resolve({ success: true })),
    updateDocument: vi.fn(() => Promise.resolve({ success: true })),
    query: vi.fn(() => Promise.resolve({ data: [] })),
  })),
}));

// Mock OpenHands for testing
vi.mock('openhands-ai', () => ({
  OpenHandsAgent: vi.fn(() => ({
    handleTask: vi.fn(() => Promise.resolve({})),
    close: vi.fn(() => Promise.resolve()),
  })),
}));

// Mock Flecs ECS for testing
vi.mock('flecs', () => ({
  World: vi.fn(() => ({
    entity: vi.fn(() => ({
      get: vi.fn(),
      set: vi.fn(),
      has: vi.fn(),
      add: vi.fn(),
      remove: vi.fn(),
      parent: vi.fn(() => null),
      children: vi.fn(() => []),
    })),
    query: vi.fn(() => ({
      each: vi.fn(() => {}),
    })),
    setTargetFPS: vi.fn(),
    progress: vi.fn(() => 1),
    count: vi.fn(() => 0),
    clear: vi.fn(),
  })),
}));

// Add global test utilities
global.testUtils = {
  // Create mock worker
  createMockWorker: (name: string, handlers: Record<string, Function>) => {
    return {
      name,
      handleRequest: vi.fn((request) => {
        const handler = handlers[request.type];
        return handler ? handler(request) : Promise.resolve({ success: false });
      }),
    };
  },

  // Create mock user
  createMockUser: (overrides = {}) => ({
    id: 'test-user-id',
    email: 'test@example.com',
    name: 'Test User',
    preferences: {},
    createdAt: new Date().toISOString(),
    ...overrides,
  }),

  // Create mock agent
  createMockAgent: (overrides = {}) => ({
    id: 'test-agent-id',
    name: 'Test Agent',
    type: 'coding',
    status: 'idle',
    capabilities: [],
    createdAt: new Date().toISOString(),
    ...overrides,
  }),

  // Create mock asset
  createMockAsset: (overrides = {}) => ({
    id: 'test-asset-id',
    name: 'Test Asset',
    type: '2d-image',
    url: 'https://example.com/test.png',
    metadata: {},
    createdAt: new Date().toISOString(),
    ...overrides,
  }),

  // Wait for async operation with timeout
  waitFor: async (condition: () => boolean, timeout = 5000): Promise<boolean> => {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      if (condition()) return true;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    return false;
  },

  // Generate test UUID
  generateUUID: () => 'test-uuid-' + Math.random().toString(36).substr(2, 9),
};

console.log('SuperInstance.AI Test Framework initialized successfully');
