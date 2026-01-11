import { Page } from '@playwright/test';
import { randomUUID } from 'crypto';

/**
 * API Mocking Utilities
 *
 * Mock API responses using Playwright's request interception
 * This provides similar functionality to MSW but native to Playwright
 */

// ============================================================================
// Type Definitions
// ============================================================================

export interface MockUser {
  id: string;
  email: string;
  name: string;
  role: 'student' | 'instructor' | 'admin';
  avatar?: string;
  createdAt: string;
}

export interface MockSession {
  id: string;
  userId: string;
  token: string;
  expiresAt: string;
}

export interface MockLesson {
  id: string;
  title: string;
  description: string;
  category: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  duration: number;
  sections: MockLessonSection[];
  quiz?: MockQuiz;
}

export interface MockLessonSection {
  id: string;
  title: string;
  content: string;
  type: 'text' | 'video' | 'interactive';
  order: number;
}

export interface MockQuiz {
  id: string;
  lessonId: string;
  title: string;
  questions: MockQuestion[];
}

export interface MockQuestion {
  id: string;
  question: string;
  options: string[];
  correctAnswer: number;
  explanation: string;
}

export interface MockAgent {
  id: string;
  name: string;
  type: 'zooplankton' | 'herring' | 'deckhand' | 'captain' | 'whale' | 'fleet';
  description: string;
  status: 'idle' | 'training' | 'ready' | 'breeding';
  stats: {
    accuracy: number;
    trainingProgress: number;
    generation: number;
  };
  createdAt: string;
}

export interface MockTrainingJob {
  id: string;
  agentId: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  progress: number;
  startedAt: string;
  completedAt?: string;
}

export interface MockAsset {
  id: string;
  name: string;
  description: string;
  category: string;
  type: 'godot-scene' | 'script' | 'shader' | '3d-model' | 'audio' | 'tutorial';
  author: MockUser;
  version: string;
  downloads: number;
  rating: number;
  reviews: MockReview[];
  price: number;
  free: boolean;
  previewUrl?: string;
  downloadUrl: string;
}

export interface MockReview {
  id: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface MockMemory {
  id: string;
  userId: string;
  type: 'working' | 'episodic' | 'semantic' | 'procedural' | 'reflection' | 'identity';
  content: string;
  product: 'studylog' | 'dmlog' | 'makerlog';
  timestamp: string;
}

// ============================================================================
// Mock Data Generators
// ============================================================================

const generateId = () => randomUUID();

const mockUsers: MockUser[] = [
  {
    id: generateId(),
    email: 'test-user@example.com',
    name: 'Test Student',
    role: 'student',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=TestStudent',
    createdAt: new Date().toISOString(),
  },
  {
    id: generateId(),
    email: 'instructor@example.com',
    name: 'Test Instructor',
    role: 'instructor',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=TestInstructor',
    createdAt: new Date().toISOString(),
  },
  {
    id: generateId(),
    email: 'admin@example.com',
    name: 'Test Admin',
    role: 'admin',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=TestAdmin',
    createdAt: new Date().toISOString(),
  },
];

const mockLessons: MockLesson[] = [
  {
    id: generateId(),
    title: 'Introduction to Neural Networks',
    description: 'Learn the fundamentals of neural networks and how they power AI',
    category: 'neural-networks',
    difficulty: 'beginner',
    duration: 1800,
    sections: [
      {
        id: generateId(),
        title: 'What is a Neural Network?',
        content: 'A neural network is a computational model inspired by biological neurons...',
        type: 'text',
        order: 0,
      },
      {
        id: generateId(),
        title: 'Layers and Connections',
        content: 'Neural networks are organized in layers...',
        type: 'interactive',
        order: 1,
      },
      {
        id: generateId(),
        title: 'Activation Functions',
        content: 'Activation functions introduce non-linearity...',
        type: 'text',
        order: 2,
      },
      {
        id: generateId(),
        title: 'Training Neural Networks',
        content: 'Neural networks learn through backpropagation...',
        type: 'video',
        order: 3,
      },
      {
        id: generateId(),
        title: 'Practice Exercise',
        content: 'Build your first neural network!',
        type: 'interactive',
        order: 4,
      },
    ],
    quiz: {
      id: generateId(),
      lessonId: '',
      title: 'Neural Networks Quiz',
      questions: [
        {
          id: generateId(),
          question: 'What is the purpose of an activation function?',
          options: [
            'To introduce non-linearity',
            'To normalize inputs',
            'To reduce computational cost',
            'To initialize weights',
          ],
          correctAnswer: 0,
          explanation: 'Activation functions introduce non-linearity, allowing neural networks to learn complex patterns.',
        },
        {
          id: generateId(),
          question: 'Which layer is responsible for the final output?',
          options: ['Hidden layer', 'Output layer', 'Input layer', 'Convolutional layer'],
          correctAnswer: 1,
          explanation: 'The output layer produces the final predictions of the neural network.',
        },
        {
          id: generateId(),
          question: 'What is backpropagation?',
          options: [
            'A type of activation function',
            'An algorithm for training neural networks',
            'A network architecture',
            'A regularization technique',
          ],
          correctAnswer: 1,
          explanation: 'Backpropagation is an algorithm used to train neural networks by calculating gradients.',
        },
        {
          id: generateId(),
          question: 'What does a neuron compute?',
          options: [
            'Sum of inputs only',
            'Weighted sum plus bias',
            'Product of inputs',
            'Average of inputs',
          ],
          correctAnswer: 1,
          explanation: 'A neuron computes a weighted sum of its inputs plus a bias term.',
        },
        {
          id: generateId(),
          question: 'Which activation function is most commonly used in hidden layers?',
          options: ['Step function', 'Sigmoid', 'ReLU', 'Tanh'],
          correctAnswer: 2,
          explanation: 'ReLU is most commonly used because it helps with the vanishing gradient problem.',
        },
      ],
    },
  },
  {
    id: generateId(),
    title: 'Understanding Attention Mechanisms',
    description: 'Deep dive into how attention mechanisms work in transformers',
    category: 'attention',
    difficulty: 'intermediate',
    duration: 2400,
    sections: [
      {
        id: generateId(),
        title: 'Introduction to Attention',
        content: 'Attention allows models to focus on relevant parts of input...',
        type: 'text',
        order: 0,
      },
      {
        id: generateId(),
        title: 'Self-Attention Explained',
        content: 'Self-attention computes relationships between all positions...',
        type: 'interactive',
        order: 1,
      },
    ],
  },
];

const mockAgents: MockAgent[] = [
  {
    id: generateId(),
    name: 'TokenProcessor-v1',
    type: 'zooplankton',
    description: 'Basic token processing agent',
    status: 'idle',
    stats: {
      accuracy: 0.85,
      trainingProgress: 100,
      generation: 1,
    },
    createdAt: new Date().toISOString(),
  },
  {
    id: generateId(),
    name: 'VectorSwarm-v2',
    type: 'herring',
    description: 'Vector swarm for parallel processing',
    status: 'ready',
    stats: {
      accuracy: 0.92,
      trainingProgress: 100,
      generation: 2,
    },
    createdAt: new Date().toISOString(),
  },
  {
    id: generateId(),
    name: 'QuickCheck-Lite',
    type: 'deckhand',
    description: 'Fast inference with LoRA adapter',
    status: 'idle',
    stats: {
      accuracy: 0.78,
      trainingProgress: 75,
      generation: 1,
    },
    createdAt: new Date().toISOString(),
  },
];

const mockAssets: MockAsset[] = [
  {
    id: generateId(),
    name: 'Neural Network Visualizer',
    description: 'Interactive 3D visualization of neural network architectures',
    category: 'visualization',
    type: 'godot-scene',
    author: mockUsers[0],
    version: '1.0.0',
    downloads: 1250,
    rating: 4.8,
    reviews: [
      {
        id: generateId(),
        userId: mockUsers[1].id,
        userName: mockUsers[1].name,
        rating: 5,
        comment: 'Excellent visualization tool!',
        createdAt: new Date().toISOString(),
      },
    ],
    price: 0,
    free: true,
    previewUrl: 'https://example.com/preview/nn-viz',
    downloadUrl: 'https://example.com/download/nn-viz.tscn',
  },
  {
    id: generateId(),
    name: 'Token Flow Shader Pack',
    description: 'Shaders for visualizing token flow in transformers',
    category: 'shaders',
    type: 'shader',
    author: mockUsers[1],
    version: '2.1.0',
    downloads: 890,
    rating: 4.5,
    reviews: [],
    price: 0,
    free: true,
    previewUrl: 'https://example.com/preview/token-shader',
    downloadUrl: 'https://example.com/download/token-shaders.zip',
  },
  {
    id: generateId(),
    name: 'Boid Flocking Simulation',
    description: 'Complete boids implementation for agent swarms',
    category: 'simulation',
    type: 'script',
    author: mockUsers[0],
    version: '1.5.0',
    downloads: 2100,
    rating: 4.9,
    reviews: [],
    price: 4.99,
    free: false,
    previewUrl: 'https://example.com/preview/boids',
    downloadUrl: 'https://example.com/download/boids.gd',
  },
  {
    id: generateId(),
    name: 'Attention Heatmap Component',
    description: 'Reusable component for displaying attention heatmaps',
    category: 'components',
    type: 'script',
    author: mockUsers[1],
    version: '1.0.0',
    downloads: 560,
    rating: 4.2,
    reviews: [],
    price: 0,
    free: true,
    downloadUrl: 'https://example.com/download/heatmap.tscn',
  },
];

const mockMemories: MockMemory[] = [
  {
    id: generateId(),
    userId: mockUsers[0].id,
    type: 'episodic',
    content: 'Completed Neural Networks lesson with 100% score',
    product: 'studylog',
    timestamp: new Date().toISOString(),
  },
  {
    id: generateId(),
    userId: mockUsers[0].id,
    type: 'semantic',
    content: 'Understands backpropagation and gradient descent',
    product: 'studylog',
    timestamp: new Date().toISOString(),
  },
];

// ============================================================================
// Mock API Setup
// ============================================================================

export class ApiMocks {
  private page: Page;
  private session: MockSession | null = null;

  constructor(page: Page) {
    this.page = page;
  }

  /**
   * Initialize all API mocks
   */
  async setup(): Promise<void> {
    await this.setupAuthMocks();
    await this.setupLessonMocks();
    await this.setupAgentMocks();
    await this.setupBazaarMocks();
    await this.setupSettingsMocks();
    await this.setupMemoryMocks();
  }

  /**
   * Setup authentication mocks
   */
  async setupAuthMocks(): Promise<void> {
    // Login endpoint
    await this.page.route('**/api/auth/login', async (route) => {
      const request = route.request();
      const body = request.postDataJSON();

      const user = mockUsers.find((u) => u.email === body.email);
      if (user && body.password === 'TestPassword123!') {
        this.session = {
          id: generateId(),
          userId: user.id,
          token: `mock-token-${user.id}`,
          expiresAt: new Date(Date.now() + 3600000).toISOString(),
        };
        await route.fulfill({
          status: 200,
          body: JSON.stringify({
            user,
            session: this.session,
          }),
          headers: { 'Content-Type': 'application/json' },
        });
      } else {
        await route.fulfill({
          status: 401,
          body: JSON.stringify({ error: 'Invalid credentials' }),
          headers: { 'Content-Type': 'application/json' },
        });
      }
    });

    // Logout endpoint
    await this.page.route('**/api/auth/logout', async (route) => {
      this.session = null;
      await route.fulfill({
        status: 200,
        body: JSON.stringify({ success: true }),
        headers: { 'Content-Type': 'application/json' },
      });
    });

    // Current user endpoint
    await this.page.route('**/api/auth/me', async (route) => {
      if (this.session) {
        const user = mockUsers.find((u) => u.id === this.session!.userId);
        await route.fulfill({
          status: 200,
          body: JSON.stringify({ user }),
          headers: { 'Content-Type': 'application/json' },
        });
      } else {
        await route.fulfill({
          status: 401,
          body: JSON.stringify({ error: 'Not authenticated' }),
          headers: { 'Content-Type': 'application/json' },
        });
      }
    });

    // Register endpoint
    await this.page.route('**/api/auth/register', async (route) => {
      const request = route.request();
      const body = request.postDataJSON();

      const newUser: MockUser = {
        id: generateId(),
        email: body.email,
        name: body.name,
        role: 'student',
        avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${body.name}`,
        createdAt: new Date().toISOString(),
      };

      mockUsers.push(newUser);
      this.session = {
        id: generateId(),
        userId: newUser.id,
        token: `mock-token-${newUser.id}`,
        expiresAt: new Date(Date.now() + 3600000).toISOString(),
      };

      await route.fulfill({
        status: 201,
        body: JSON.stringify({
          user: newUser,
          session: this.session,
        }),
        headers: { 'Content-Type': 'application/json' },
      });
    });
  }

  /**
   * Setup lesson mocks
   */
  async setupLessonMocks(): Promise<void> {
    // List lessons
    await this.page.route('**/api/lessons', async (route) => {
      await route.fulfill({
        status: 200,
        body: JSON.stringify({ lessons: mockLessons }),
        headers: { 'Content-Type': 'application/json' },
      });
    });

    // Get lesson by ID
    await this.page.route('**/api/lessons/*', async (route) => {
      const url = route.request().url();
      const lessonId = url.split('/').pop();
      const lesson = mockLessons.find((l) => l.id === lessonId);

      if (lesson) {
        await route.fulfill({
          status: 200,
          body: JSON.stringify({ lesson }),
          headers: { 'Content-Type': 'application/json' },
        });
      } else {
        await route.fulfill({
          status: 404,
          body: JSON.stringify({ error: 'Lesson not found' }),
          headers: { 'Content-Type': 'application/json' },
        });
      }
    });

    // Submit quiz answer
    await this.page.route('**/api/quizzes/*/submit', async (route) => {
      await route.fulfill({
        status: 200,
        body: JSON.stringify({
          score: 100,
          correct: 5,
          total: 5,
          passed: true,
        }),
        headers: { 'Content-Type': 'application/json' },
      });
    });

    // Track lesson progress
    await this.page.route('**/api/progress/**', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          body: JSON.stringify({
            completedLessons: [mockLessons[0].id],
            currentLesson: mockLessons[1].id,
            progressPercentage: 50,
          }),
          headers: { 'Content-Type': 'application/json' },
        });
      } else if (route.request().method() === 'POST') {
        await route.fulfill({
          status: 200,
          body: JSON.stringify({ success: true }),
          headers: { 'Content-Type': 'application/json' },
        });
      }
    });
  }

  /**
   * Setup agent mocks
   */
  async setupAgentMocks(): Promise<void> {
    // List agents
    await this.page.route('**/api/agents', async (route) => {
      await route.fulfill({
        status: 200,
        body: JSON.stringify({ agents: mockAgents }),
        headers: { 'Content-Type': 'application/json' },
      });
    });

    // Create agent
    await this.page.route('**/api/agents', async (route) => {
      if (route.request().method() === 'POST') {
        const body = route.request().postDataJSON();
        const newAgent: MockAgent = {
          id: generateId(),
          name: body.name,
          type: body.type,
          description: body.description,
          status: 'idle',
          stats: {
            accuracy: 0,
            trainingProgress: 0,
            generation: 1,
          },
          createdAt: new Date().toISOString(),
        };
        mockAgents.push(newAgent);

        await route.fulfill({
          status: 201,
          body: JSON.stringify({ agent: newAgent }),
          headers: { 'Content-Type': 'application/json' },
        });
      }
    });

    // Get agent by ID
    await this.page.route('**/api/agents/*', async (route) => {
      const url = route.request().url();
      const agentId = url.split('/').pop();
      const agent = mockAgents.find((a) => a.id === agentId);

      if (agent) {
        await route.fulfill({
          status: 200,
          body: JSON.stringify({ agent }),
          headers: { 'Content-Type': 'application/json' },
        });
      } else {
        await route.fulfill({
          status: 404,
          body: JSON.stringify({ error: 'Agent not found' }),
          headers: { 'Content-Type': 'application/json' },
        });
      }
    });

    // Start training
    await this.page.route('**/api/agents/*/train', async (route) => {
      const url = route.request().url();
      const agentId = url.split('/')[4];
      const agent = mockAgents.find((a) => a.id === agentId);

      if (agent) {
        agent.status = 'training';
        agent.stats.trainingProgress = 0;

        const job: MockTrainingJob = {
          id: generateId(),
          agentId,
          status: 'running',
          progress: 0,
          startedAt: new Date().toISOString(),
        };

        await route.fulfill({
          status: 200,
          body: JSON.stringify({ job }),
          headers: { 'Content-Type': 'application/json' },
        });
      }
    });

    // Training status
    await this.page.route('**/api/training/*', async (route) => {
      await route.fulfill({
        status: 200,
        body: JSON.stringify({
          status: 'completed',
          progress: 100,
          completedAt: new Date().toISOString(),
        }),
        headers: { 'Content-Type': 'application/json' },
      });
    });

    // Breed agents
    await this.page.route('**/api/agents/breed', async (route) => {
      const body = route.request().postDataJSON();
      const parent1 = mockAgents.find((a) => a.id === body.agent1);
      const parent2 = mockAgents.find((a) => a.id === body.agent2);

      if (parent1 && parent2) {
        const newAgent: MockAgent = {
          id: generateId(),
          name: body.name || `Offspring-${mockAgents.length + 1}`,
          type: parent1.type,
          description: `Bred from ${parent1.name} and ${parent2.name}`,
          status: 'idle',
          stats: {
            accuracy: (parent1.stats.accuracy + parent2.stats.accuracy) / 2,
            trainingProgress: 0,
            generation: Math.max(parent1.stats.generation, parent2.stats.generation) + 1,
          },
          createdAt: new Date().toISOString(),
        };

        mockAgents.push(newAgent);

        await route.fulfill({
          status: 201,
          body: JSON.stringify({ agent: newAgent }),
          headers: { 'Content-Type': 'application/json' },
        });
      }
    });
  }

  /**
   * Setup Bazaar mocks
   */
  async setupBazaarMocks(): Promise<void> {
    // List assets
    await this.page.route('**/api/bazaar/assets', async (route) => {
      const url = new URL(route.request().url());
      const category = url.searchParams.get('category');
      const search = url.searchParams.get('search');

      let filteredAssets = [...mockAssets];

      if (category) {
        filteredAssets = filteredAssets.filter((a) => a.category === category);
      }

      if (search) {
        const searchLower = search.toLowerCase();
        filteredAssets = filteredAssets.filter(
          (a) =>
            a.name.toLowerCase().includes(searchLower) ||
            a.description.toLowerCase().includes(searchLower)
        );
      }

      await route.fulfill({
        status: 200,
        body: JSON.stringify({
          assets: filteredAssets,
          total: filteredAssets.length,
        }),
        headers: { 'Content-Type': 'application/json' },
      });
    });

    // Get asset by ID
    await this.page.route('**/api/bazaar/assets/*', async (route) => {
      const url = route.request().url();
      const assetId = url.split('/').pop();
      const asset = mockAssets.find((a) => a.id === assetId);

      if (asset) {
        await route.fulfill({
          status: 200,
          body: JSON.stringify({ asset }),
          headers: { 'Content-Type': 'application/json' },
        });
      } else {
        await route.fulfill({
          status: 404,
          body: JSON.stringify({ error: 'Asset not found' }),
          headers: { 'Content-Type': 'application/json' },
        });
      }
    });

    // Install asset
    await this.page.route('**/api/bazaar/assets/*/install', async (route) => {
      await route.fulfill({
        status: 200,
        body: JSON.stringify({
          success: true,
          installedAt: new Date().toISOString(),
        }),
        headers: { 'Content-Type': 'application/json' },
      });
    });

    // Publish asset
    await this.page.route('**/api/bazaar/publish', async (route) => {
      const body = route.request().postDataJSON();
      const newAsset: MockAsset = {
        id: generateId(),
        name: body.name,
        description: body.description,
        category: body.category,
        type: body.type,
        author: mockUsers[0],
        version: '1.0.0',
        downloads: 0,
        rating: 0,
        reviews: [],
        price: body.price || 0,
        free: body.price === 0,
        downloadUrl: `https://example.com/download/${generateId()}`,
      };

      mockAssets.push(newAsset);

      await route.fulfill({
        status: 201,
        body: JSON.stringify({ asset: newAsset }),
        headers: { 'Content-Type': 'application/json' },
      });
    });

    // Submit review
    await this.page.route('**/api/bazaar/assets/*/reviews', async (route) => {
      const body = route.request().postDataJSON();
      const newReview: MockReview = {
        id: generateId(),
        userId: mockUsers[0].id,
        userName: mockUsers[0].name,
        rating: body.rating,
        comment: body.comment,
        createdAt: new Date().toISOString(),
      };

      await route.fulfill({
        status: 201,
        body: JSON.stringify({ review: newReview }),
        headers: { 'Content-Type': 'application/json' },
      });
    });

    // Get categories
    await this.page.route('**/api/bazaar/categories', async (route) => {
      await route.fulfill({
        status: 200,
        body: JSON.stringify({
          categories: [
            { id: 'visualization', name: 'Visualization', count: 15 },
            { id: 'shaders', name: 'Shaders', count: 23 },
            { id: 'simulation', name: 'Simulation', count: 8 },
            { id: 'components', name: 'Components', count: 31 },
            { id: 'tutorials', name: 'Tutorials', count: 12 },
          ],
        }),
        headers: { 'Content-Type': 'application/json' },
      });
    });
  }

  /**
   * Setup settings mocks
   */
  async setupSettingsMocks(): Promise<void> {
    // Get settings
    await this.page.route('**/api/settings', async (route) => {
      await route.fulfill({
        status: 200,
        body: JSON.stringify({
          apiKeys: {
            openai: { configured: true, lastUsed: new Date().toISOString() },
            anthropic: { configured: true, lastUsed: new Date().toISOString() },
            zhipu: { configured: false },
            deepseek: { configured: false },
          },
          modelRouter: {
            enabled: true,
            fallbackChain: ['openai-gpt4', 'anthropic-claude', 'zhipu-glm4'],
          },
          costAlerts: {
            enabled: true,
            threshold: 100,
            period: 'monthly',
          },
          appearance: {
            theme: 'dark',
            fontSize: 'medium',
          },
        }),
        headers: { 'Content-Type': 'application/json' },
      });
    });

    // Update settings
    await this.page.route('**/api/settings', async (route) => {
      if (route.request().method() === 'PATCH') {
        await route.fulfill({
          status: 200,
          body: JSON.stringify({ success: true }),
          headers: { 'Content-Type': 'application/json' },
        });
      }
    });

    // Configure API key
    await this.page.route('**/api/settings/api-keys/*', async (route) => {
      const provider = route.request().url().split('/').pop();

      if (route.request().method() === 'POST') {
        await route.fulfill({
          status: 200,
          body: JSON.stringify({
            provider,
            configured: true,
            lastUsed: new Date().toISOString(),
          }),
          headers: { 'Content-Type': 'application/json' },
        });
      }
    });

    // Test API key
    await this.page.route('**/api/settings/api-keys/*/test', async (route) => {
      await route.fulfill({
        status: 200,
        body: JSON.stringify({
          valid: true,
          latency: 150,
        }),
        headers: { 'Content-Type': 'application/json' },
      });
    });

    // Export settings
    await this.page.route('**/api/settings/export', async (route) => {
      await route.fulfill({
        status: 200,
        body: JSON.stringify({
          version: '1.0.0',
          exportedAt: new Date().toISOString(),
          settings: {
            theme: 'dark',
            modelRouter: { enabled: true },
          },
        }),
        headers: { 'Content-Type': 'application/json' },
      });
    });

    // Import settings
    await this.page.route('**/api/settings/import', async (route) => {
      await route.fulfill({
        status: 200,
        body: JSON.stringify({ success: true, imported: 5 }),
        headers: { 'Content-Type': 'application/json' },
      });
    });
  }

  /**
   * Setup memory system mocks
   */
  async setupMemoryMocks(): Promise<void> {
    // Get memories
    await this.page.route('**/api/memories', async (route) => {
      await route.fulfill({
        status: 200,
        body: JSON.stringify({
          memories: mockMemories,
          total: mockMemories.length,
        }),
        headers: { 'Content-Type': 'application/json' },
      });
    });

    // Create memory
    await this.page.route('**/api/memories', async (route) => {
      if (route.request().method() === 'POST') {
        const body = route.request().postDataJSON();
        const newMemory: MockMemory = {
          id: generateId(),
          userId: mockUsers[0].id,
          type: body.type,
          content: body.content,
          product: body.product || 'studylog',
          timestamp: new Date().toISOString(),
        };

        mockMemories.push(newMemory);

        await route.fulfill({
          status: 201,
          body: JSON.stringify({ memory: newMemory }),
          headers: { 'Content-Type': 'application/json' },
        });
      }
    });

    // Transfer memory between products
    await this.page.route('**/api/memories/transfer', async (route) => {
      await route.fulfill({
        status: 200,
        body: JSON.stringify({
          success: true,
          transferred: 3,
        }),
        headers: { 'Content-Type': 'application/json' },
      });
    });
  }

  /**
   * Setup mock authentication session
   */
  async authenticateAs(user: MockUser): Promise<void> {
    this.session = {
      id: generateId(),
      userId: user.id,
      token: `mock-token-${user.id}`,
      expiresAt: new Date(Date.now() + 3600000).toISOString(),
    };

    // Set auth token in localStorage
    await this.page.evaluate((token) => {
      localStorage.setItem('auth-token', token);
      localStorage.setItem('auth-user-id', token.split('-').pop() || '');
    }, this.session.token);
  }

  /**
   * Clear mock session
   */
  async clearSession(): Promise<void> {
    this.session = null;
    await this.page.evaluate(() => {
      localStorage.removeItem('auth-token');
      localStorage.removeItem('auth-user-id');
    });
  }
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Setup API mocks for a test page
 */
export async function setupApiMocks(page: Page): Promise<ApiMocks> {
  const mocks = new ApiMocks(page);
  await mocks.setup();
  return mocks;
}

/**
 * Get mock users
 */
export function getMockUsers(): MockUser[] {
  return mockUsers;
}

/**
 * Get mock lessons
 */
export function getMockLessons(): MockLesson[] {
  return mockLessons;
}

/**
 * Get mock agents
 */
export function getMockAgents(): MockAgent[] {
  return mockAgents;
}

/**
 * Get mock assets
 */
export function getMockAssets(): MockAsset[] {
  return mockAssets;
}

/**
 * Get mock memories
 */
export function getMockMemories(): MockMemory[] {
  return mockMemories;
}
