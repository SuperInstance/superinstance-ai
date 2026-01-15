/**
 * SuperInstance.AI Integration Tests
 *
 * Comprehensive tests for Cloudflare Workers deployment
 * covering Theia IDE, Godot Bridge, and Web Demo integration.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { WebSocket } 'ws';

// Mock environment for testing
const mockEnv = {
  AI: {
    run: async (model: string, messages: any[]) => {
      return {
        response: `Generated code for: ${messages[0].content}`
      };
    }
  },
  CACHE: {
    get: async (key: string) => null,
    put: async (key: string, value: string) => {},
    delete: async (key: string) => {}
  },
  STORAGE: {
    get: async (key: string) => null,
    put: async (key: string, value: string) => {},
    delete: async (key: string) => {}
  },
  DATABASE: {
    idFromName: (name: string) => ({ id: name }),
    get: (id: any) => ({
      fetch: async (req: Request) => new Response('OK'),
      acceptWebSocket: async () => {}
    })
  }
};

describe('SuperInstance.AI Cloudflare Workers', () => {
  let theiaWorker: any;
  let godotWorker: any;
  let demoWorker: any;

  beforeEach(() => {
    // Import workers (this would be mocked in actual tests)
    theiaWorker = {
      env: mockEnv,
      sessions: new Map(),
      websockets: new Map()
    };

    godotWorker = {
      env: mockEnv,
      websockets: new Set(),
      sceneNodes: new Map(),
      operationQueue: []
    };

    demoWorker = {
      env: mockEnv,
      demoStates: new Map(),
      websockets: new Map(),
      assets: new Map()
    };
  });

  describe('Theia IDE Worker', () => {
    it('should initialize WebSocket session', async () => {
      const sessionId = 'test-session-123';
      const mockWebSocket = {
        accept: () => {},
        addEventListener: () => {},
        send: () => {}
      };

      // Test session initialization
      expect(theiaWorker.sessions.size).toBe(0);

      // After acceptWebSocket, session should be created
      // theiaWorker.acceptWebSocket(mockWebSocket, sessionId);

      expect(theiaWorker.sessions.has(sessionId)).toBe(true);
    });

    it('should process vibe commands', async () => {
      const command = 'Add some trees to the forest';
      const sessionId = 'test-session-123';

      // Mock AI response
      mockEnv.AI.run = async (model: string, messages: any[]) => {
        return {
          response: `# Add trees code\nvar trees = [];\nfor i in range(5):\n    trees.append(create_tree())`
        };
      };

      // Process vibe command
      const result = await theiaWorker.handleVibeCommand(sessionId, { command });

      expect(result.type).toBe('vibe-command-response');
      expect(result.command).toBe(command);
      expect(result.code).toContain('# Add trees code');
    });

    it('should handle file operations', async () => {
      const filePath = 'res://scripts/player.gd';
      const content = 'extends Node\n\nfunc _ready():\n    pass';

      // Test file save
      await theiaWorker.handleFileSave('test-session', { filePath, content });

      // Verify file is cached
      const cached = theiaWorker.fileCache.get(filePath);
      expect(cached).toBeDefined();
      expect(cached.content).toBe(content);
    });
  });

  describe('Godot Bridge Worker', () => {
    it('should accept WebSocket connections', async () => {
      const mockWebSocket = {
        accept: () => {},
        addEventListener: () => {},
        send: () => {}
      };

      // Test WebSocket acceptance
      expect(godotWorker.websockets.size).toBe(0);

      // godotWorker.acceptWebSocket(mockWebSocket);

      expect(godotWorker.websockets.size).toBe(1);
    });

    it('should process scene updates', async () => {
      const operations = [
        {
          type: 'add',
          node: {
            id: 'tree-1',
            name: 'Tree',
            type: 'StaticBody3D',
            properties: { position: { x: 0, y: 0, z: 0 } }
          },
          timestamp: Date.now()
        }
      ];

      await godotWorker.handleSceneUpdate({ operations });

      expect(godotWorker.sceneNodes.has('tree-1')).toBe(true);
      expect(godotWorker.operationQueue.length).toBe(1);
    });

    it('should optimize operations', () => {
      const operations = [
        {
          type: 'modify',
          node: { id: 'node-1', name: 'Node' },
          properties: { position: { x: 1, y: 1, z: 1 } },
          timestamp: Date.now()
        },
        {
          type: 'modify',
          node: { id: 'node-1', name: 'Node' },
          properties: { rotation: { x: 0, y: 90, z: 0 } },
          timestamp: Date.now() + 100
        }
      ];

      const optimized = godotWorker.optimizeOperations(operations);

      expect(optimized.length).toBe(1); // Should be merged
      expect(optimized[0].properties).toEqual({
        position: { x: 1, y: 1, z: 1 },
        rotation: { x: 0, y: 90, z: 0 }
      });
    });

    it('should process vibe commands with AI', async () => {
      const command = {
        id: 'cmd-123',
        text: 'Build a castle',
        intent: 'scene-modify' as const,
        confidence: 0.9,
        parameters: {},
        timestamp: Date.now()
      };

      mockEnv.AI.run = async (model: string, messages: any[]) => {
        return {
          response: `# Castle building code\nvar castle = preload(\"res://castle.tscn\")\nadd_child(castle)`
        };
      };

      const result = await godotWorker.processVibeCommandWithAI(command);

      expect(result).toContain('# Castle building code');
      expect(result).toContain('castle.tscn');
    });
  });

  describe('Web Demo Worker', () => {
    it('should initialize demo state', () => {
      const sessionId = 'demo-session-123';

      // Test state initialization
      expect(demoWorker.demoStates.has(sessionId)).toBe(false);

      // After acceptWebSocket, state should be created
      // demoWorker.acceptWebSocket(mockWebSocket, sessionId);

      expect(demoWorker.demoStates.has(sessionId)).toBe(true);

      const state = demoWorker.demoStates.get(sessionId);
      expect(state.currentScene).toBe('forest');
      expect(state.totalAssets).toBe(100);
    });

    it('should execute voice commands', async () => {
      const sessionId = 'demo-session-123';
      const command = 'Add some trees';

      // Initialize demo state
      demoWorker.demoStates.set(sessionId, {
        currentScene: 'forest',
        voiceCommand: '',
        isProcessing: false,
        commandHistory: [],
        assetsLoaded: 0,
        totalAssets: 100,
        userProgress: { voiceCommands: 0, creations: 0, discoveries: 0 }
      });

      await demoWorker.executeCommand(sessionId, command);

      const state = demoWorker.demoStates.get(sessionId);
      expect(state.userProgress.voiceCommands).toBe(1);
      expect(state.userProgress.creations).toBe(1);
      expect(state.commandHistory.length).toBe(1);
    });

    it('should handle scene switching', async () => {
      const sessionId = 'demo-session-123';
      const scene = 'castle';

      // Initialize demo state
      demoWorker.demoStates.set(sessionId, {
        currentScene: 'forest',
        voiceCommand: '',
        isProcessing: false,
        commandHistory: [],
        assetsLoaded: 0,
        totalAssets: 100,
        userProgress: { voiceCommands: 0, creations: 0, discoveries: 0 }
      });

      await demoWorker.handleSceneSwitch(sessionId, scene);

      const state = demoWorker.demoStates.get(sessionId);
      expect(state.currentScene).toBe('castle');
      expect(state.userProgress.discoveries).toBe(1);
    });

    it('should add trees to scene', async () => {
      const sessionId = 'demo-session-123';

      // Initialize demo state
      demoWorker.demoStates.set(sessionId, {
        currentScene: 'forest',
        voiceCommand: '',
        isProcessing: false,
        commandHistory: [],
        assetsLoaded: 0,
        totalAssets: 100,
        userProgress: { voiceCommands: 0, creations: 0, discoveries: 0 }
      });

      await demoWorker.addTrees(sessionId);

      const state = demoWorker.demoStates.get(sessionId);
      expect(state.assetsLoaded).toBeGreaterThan(0); // Should be 3-7 trees

      // Check that tree message was sent
      expect(demoWorker.lastMessage).toBeDefined();
      expect(demoWorker.lastMessage.type).toBe('scene-update');
      expect(demoWorker.lastMessage.message).toContain('trees');
    });

    it('should build castle', async () => {
      const sessionId = 'demo-session-123';

      // Initialize demo state
      demoWorker.demoStates.set(sessionId, {
        currentScene: 'forest',
        voiceCommand: '',
        isProcessing: false,
        commandHistory: [],
        assetsLoaded: 0,
        totalAssets: 100,
        userProgress: { voiceCommands: 0, creations: 0, discoveries: 0 }
      });

      await demoWorker.buildCastle(sessionId);

      const state = demoWorker.demoStates.get(sessionId);
      expect(state.assetsLoaded).toBe(3); // Castle has 3 parts

      // Check that castle message was sent
      expect(demoWorker.lastMessage).toBeDefined();
      expect(demoWorker.lastMessage.type).toBe('scene-update');
      expect(demoWorker.lastMessage.message).toContain('castle');
    });

    it('should check achievements', () => {
      const sessionId = 'demo-session-123';

      // Initialize demo state with progress
      demoWorker.demoStates.set(sessionId, {
        currentScene: 'forest',
        voiceCommand: '',
        isProcessing: false,
        commandHistory: [],
        assetsLoaded: 0,
        totalAssets: 100,
        userProgress: {
          voiceCommands: 5,
          creations: 10,
          discoveries: 4
        }
      });

      const achievements = demoWorker.checkAchievements(sessionId);

      expect(achievements.length).toBeGreaterThan(0);
      expect(achievements.some(a => a.id === 'voice-master')).toBe(true);
      expect(achievements.some(a => a.id === 'creative-genius')).toBe(true);
      expect(achievements.some(a => a.id === 'world-explorer')).toBe(true);
    });
  });

  describe('Performance Optimization', () => {
    it('should record performance metrics', () => {
      const sessionId = 'test-session-123';
      const responseTime = 45;

      theiaWorker.recordPerformance(sessionId, responseTime);

      expect(theiaWorker.performanceMetrics.has(sessionId)).toBe(true);
      const metrics = theiaWorker.performanceMetrics.get(sessionId);
      expect(metrics).toContain(responseTime);
    });

    it('should limit performance metrics to last 100', () => {
      const sessionId = 'test-session-123';

      // Add 150 metrics
      for (let i = 0; i < 150; i++) {
        theiaWorker.recordPerformance(sessionId, i);
      }

      const metrics = theiaWorker.performanceMetrics.get(sessionId);
      expect(metrics.length).toBe(100);
      expect(metrics[0]).toBe(50); // First should be 50 (100-150)
    });

    it('should calculate average response time', () => {
      const sessionId = 'test-session-123';

      // Add some metrics
      theiaWorker.recordPerformance(sessionId, 10);
      theiaWorker.recordPerformance(sessionId, 20);
      theiaWorker.recordPerformance(sessionId, 30);

      const stats = theiaWorker.getStats();
      expect(stats.avgResponseTime).toBe(20); // (10+20+30)/3
    });

    it('should handle cleanup on session close', () => {
      const sessionId = 'test-session-123';

      // Add session data
      theiaWorker.sessions.set(sessionId, {});
      theiaWorker.websockets.set(sessionId, {});
      theiaWorker.performanceMetrics.set(sessionId, []);

      // Cleanup session
      theiaWorker.cleanupSession(sessionId);

      expect(theiaWorker.sessions.has(sessionId)).toBe(false);
      expect(theiaWorker.websockets.has(sessionId)).toBe(false);
      expect(theiaWorker.performanceMetrics.has(sessionId)).toBe(false);
    });
  });

  describe('Error Handling', () => {
    it('should handle invalid commands gracefully', async () => {
      const sessionId = 'test-session-123';
      const invalidCommand = '';

      // Mock empty response from AI
      mockEnv.AI.run = async () => ({ response: null });

      const result = await theiaWorker.handleVibeCommand(sessionId, { command: invalidCommand });

      expect(result.type).toBe('vibe-command-response');
      expect(result.code).toContain('Failed to generate code');
    });

    it('should handle WebSocket close events', () => {
      const sessionId = 'test-session-123';
      const mockWebSocket = {
        addEventListener: (event: string, handler: any) => {
          if (event === 'close') {
            handler(); // Trigger close
          }
        }
      };

      // Add WebSocket to worker
      theiaWorker.websockets.set(sessionId, mockWebSocket);

      // Close event should cleanup
      expect(theiaWorker.websockets.has(sessionId)).toBe(true);
      // After close handler, should be cleaned up
      expect(theiaWorker.websockets.has(sessionId)).toBe(false);
    });

    it('should handle JSON parsing errors', async () => {
      const sessionId = 'test-session-123';
      const invalidJSON = 'invalid json';

      // Mock WebSocket
      const mockWebSocket = {
        send: (message: string) => {
          const parsed = JSON.parse(message);
          expect(parsed.type).toBe('error');
        }
      };

      theiaWorker.websockets.set(sessionId, mockWebSocket);

      // This should handle the error gracefully
      await theiaWorker.handleMessage(sessionId, invalidJSON);
    });
  });
});