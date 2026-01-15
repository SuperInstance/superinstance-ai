/**
 * SuperInstance.AI Web Demo Cloudflare Worker
 *
 * Interactive WebGL demo showcasing the magic of in-game vibe-coding
 * without requiring signup, optimized for Cloudflare deployment.
 */

import {
  WebSocketPair,
  WebSocket
} from 'cloudflare:workers';

interface Env {
  AI: any;
  CACHE: KVNamespace;
  DATABASE: DurableObjectNamespace;
}

interface DemoState {
  currentScene: 'forest' | 'castle' | 'space' | 'underwater';
  voiceCommand: string;
  isProcessing: boolean;
  commandHistory: Array<{
    command: string;
    timestamp: number;
    result: 'success' | 'partial' | 'error';
  }>;
  assetsLoaded: number;
  totalAssets: number;
  userProgress: {
    voiceCommands: number;
    creations: number;
    discoveries: number;
  };
}

interface DemoConfiguration {
  firstInteraction: number; // Target: <3s
  voiceResponse: number;   // Target: <500ms
  assetGeneration: number; // Target: <2s
  maxConcurrentAssets: number;
  supportedScenes: string[];
}

export class WebDemoWorker {
  private demoStates = new Map<string, DemoState>();
  private websockets = new Map<string, WebSocket>();
  private assets = new Map<string, { data: string; type: string }>();
  private performanceMetrics = new Map<string, number[]>();

  constructor(private env: Env) {
    this.initializeDemoAssets();
  }

  async acceptWebSocket(pair: WebSocketPair, sessionId: string): Promise<void> {
    const [client, server] = Object.values(pair);

    // Accept WebSocket connection
    server.accept();

    // Initialize demo state
    if (!this.demoStates.has(sessionId)) {
      const initialState: DemoState = {
        currentScene: 'forest',
        voiceCommand: '',
        isProcessing: false,
        commandHistory: [],
        assetsLoaded: 0,
        totalAssets: 100,
        userProgress: {
          voiceCommands: 0,
          creations: 0,
          discoveries: 0,
        },
      };

      this.demoStates.set(sessionId, initialState);
    }

    // Store WebSocket
    this.websockets.set(sessionId, server);

    // Set up event handlers
    server.addEventListener('message', (event) => {
      this.handleMessage(sessionId, event.data);
    });

    server.addEventListener('close', () => {
      this.cleanupSession(sessionId);
    });

    // Send welcome message
    server.send(JSON.stringify({
      type: 'welcome',
      message: 'Welcome to SuperInstance.AI! ✨ Speak your vision and watch it come to life.',
      examples: [
        'Add some trees to the forest',
        'Build a castle',
        'Add some animals',
        'Clear the scene'
      ],
      timestamp: Date.now(),
    }));

    // Start demo
    this.startDemo(sessionId);
  }

  private async handleMessage(sessionId: string, data: string): Promise<void> {
    const state = this.demoStates.get(sessionId);
    if (!state) return;

    try {
      const message = JSON.parse(data);

      switch (message.type) {
        case 'voice-command':
          await this.handleVoiceCommand(sessionId, message.command);
          break;

        case 'switch-scene':
          await this.handleSceneSwitch(sessionId, message.scene);
          break;

        case 'get-stats':
          this.handleGetStats(sessionId);
          break;

        case 'interaction':
          this.handleInteraction(sessionId);
          break;

        default:
          console.warn('Unknown message type:', message.type);
      }
    } catch (error) {
      console.error('Error handling message:', error);
      this.sendToSession(sessionId, {
        type: 'error',
        message: 'Something went wrong. Please try again!',
      });
    }
  }

  private async handleVoiceCommand(sessionId: string, command: string): Promise<void> {
    const state = this.demoStates.get(sessionId);
    if (!state) return;

    const startTime = performance.now();
    state.isProcessing = true;
    state.voiceCommand = command;

    // Add to history
    state.commandHistory.unshift({
      command,
      timestamp: Date.now(),
      result: 'partial',
    });

    // Keep only last 10 commands
    if (state.commandHistory.length > 10) {
      state.commandHistory.pop();
    }

    // Send processing feedback
    this.sendToSession(sessionId, {
      type: 'processing',
      message: 'Creating your vision...',
    });

    try {
      // Process command
      await this.executeCommand(sessionId, command);

      // Record success
      const result = state.commandHistory[0];
      result.result = 'success';

      // Update progress
      state.userProgress.voiceCommands++;

      // Calculate response time
      const responseTime = performance.now() - startTime;
      this.recordPerformance(sessionId, responseTime);

      // Send success response
      this.sendToSession(sessionId, {
        type: 'command-success',
        message: 'Created something amazing! ✨',
        command,
        responseTime,
      });

      // Check achievements
      this.checkAchievements(sessionId);

    } catch (error) {
      const result = state.commandHistory[0];
      result.result = 'error';

      this.sendToSession(sessionId, {
        type: 'command-error',
        message: 'Something went wrong. Please try again! 🔄',
      });
    } finally {
      state.isProcessing = false;
    }
  }

  private async executeCommand(sessionId: string, command: string): Promise<void> {
    const state = this.demoStates.get(sessionId)!;
    const normalizedCommand = command.toLowerCase();

    console.log(`🎤 Executing command: "${command}"`);

    // Command parsing and execution
    if (normalizedCommand.includes('tree') || normalizedCommand.includes('forest')) {
      await this.addTrees(sessionId);
    } else if (normalizedCommand.includes('castle') || normalizedCommand.includes('build')) {
      await this.buildCastle(sessionId);
    } else if (normalizedCommand.includes('animal') || normalizedCommand.includes('creature')) {
      await this.addAnimals(sessionId);
    } else if (normalizedCommand.includes('clear') || normalizedCommand.includes('reset')) {
      await this.clearScene(sessionId);
    } else {
      // Default response - add something magical
      await this.addMagicalElement(sessionId);
    }

    // Update progress
    state.userProgress.creations++;

    // Trigger celebration
    this.celebrateSuccess(sessionId);
  }

  private async addTrees(sessionId: string): Promise<void> {
    const treeCount = Math.floor(Math.random() * 5) + 3; // 3-7 trees

    // Generate tree data
    const trees = Array.from({ length: treeCount }, (_, i) => ({
      id: `tree-${Date.now()}-${i}`,
      type: 'tree',
      position: {
        x: (Math.random() - 0.5) * 20,
        y: 0,
        z: (Math.random() - 0.5) * 20,
      },
      rotation: {
        x: 0,
        y: Math.random() * Math.PI * 2,
        z: 0,
      },
      scale: {
        x: 1 + Math.random() * 0.5,
        y: 1 + Math.random() * 0.5,
        z: 1 + Math.random() * 0.5,
      },
    }));

    // Send to client
    this.sendToSession(sessionId, {
      type: 'scene-update',
      updates: trees,
      message: `Added ${treeCount} trees to the scene 🌳`,
    });

    // Increment loaded assets
    const state = this.demoStates.get(sessionId)!;
    state.assetsLoaded += treeCount;

    console.log(`🌳 Added ${treeCount} trees to the scene`);
  }

  private async buildCastle(sessionId: string): Promise<void> {
    const castleParts = [
      { id: 'castle-walls', type: 'walls', position: { x: 0, y: 0, z: 0 } },
      { id: 'castle-towers', type: 'towers', position: { x: 5, y: 0, z: 5 } },
      { id: 'castle-gate', type: 'gate', position: { x: 0, y: 0, z: 10 } },
    ];

    const updates = castleParts.map(part => ({
      id: part.id,
      type: 'castle-' + part.type,
      position: part.position,
      properties: {
        color: '#8B4513',
        material: 'stone',
      },
    }));

    this.sendToSession(sessionId, {
      type: 'scene-update',
      updates,
      message: 'Built a magnificent castle 🏰',
    });

    const state = this.demoStates.get(sessionId)!;
    state.assetsLoaded += castleParts.length;

    console.log(`🏰 Built a magnificent castle`);
  }

  private async addAnimals(sessionId: string): Promise<void> {
    const animalCount = Math.floor(Math.random() * 3) + 2; // 2-4 animals

    const animals = Array.from({ length: animalCount }, (_, i) => ({
      id: `animal-${Date.now()}-${i}`,
      type: 'animal',
      position: {
        x: (Math.random() - 0.5) * 20,
        y: 0,
        z: (Math.random() - 0.5) * 20,
      },
      properties: {
        species: ['rabbit', 'deer', 'fox'][Math.floor(Math.random() * 3)],
        color: ['#8B4513', '#FFA500', '#FF69B4'][Math.floor(Math.random() * 3)],
      },
    }));

    this.sendToSession(sessionId, {
      type: 'scene-update',
      updates: animals,
      message: `Added ${animalCount} animals to the forest 🐾`,
    });

    const state = this.demoStates.get(sessionId)!;
    state.assetsLoaded += animalCount;

    console.log(`🐾 Added ${animalCount} animals to the forest`);
  }

  private async clearScene(sessionId: string): Promise<void> {
    this.sendToSession(sessionId, {
      type: 'scene-clear',
      message: 'Scene cleared. Ready for new creations! 🧹',
    });

    console.log(`🧹 Scene cleared`);
  }

  private async addMagicalElement(sessionId: string): Promise<void> {
    const magicalElements = [
      { type: 'sparkle-particles', message: 'Added magical sparkles ✨' },
      { type: 'floating-islands', message: 'Created floating islands 🏝️' },
      { type: 'rainbow-bridge', message: 'Built a rainbow bridge 🌈' },
      { type: 'magical-portal', message: 'Summoned a magical portal 🌀' },
    ];

    const element = magicalElements[Math.floor(Math.random() * magicalElements.length)];

    const update = {
      id: `magical-${Date.now()}`,
      type: element.type,
      position: {
        x: (Math.random() - 0.5) * 20,
        y: Math.random() * 10,
        z: (Math.random() - 0.5) * 20,
      },
      properties: {
        magical: true,
        effect: 'spinning',
      },
    };

    this.sendToSession(sessionId, {
      type: 'scene-update',
      updates: [update],
      message: element.message,
    });

    const state = this.demoStates.get(sessionId)!;
    state.assetsLoaded++;

    console.log(`✨ Added magical ${element.type} to the scene`);
  }

  private async handleSceneSwitch(sessionId: string, scene: string): Promise<void> {
    const state = this.demoStates.get(sessionId);
    if (!state || !['forest', 'castle', 'space', 'underwater'].includes(scene)) {
      return;
    }

    state.currentScene = scene as DemoState['currentScene'];

    // Send scene switch message
    this.sendToSession(sessionId, {
      type: 'scene-switched',
      scene,
      message: `Welcome to the ${scene}! 🌟`,
    });

    // Track discovery
    state.userProgress.discoveries++;

    console.log(`🎭 Switched to scene: ${scene}`);
  }

  private handleGetStats(sessionId: string): void {
    const state = this.demoStates.get(sessionId);
    if (!state) return;

    this.sendToSession(sessionId, {
      type: 'stats',
      stats: {
        scene: state.currentScene,
        voiceCommands: state.userProgress.voiceCommands,
        creations: state.userProgress.creations,
        discoveries: state.userProgress.discoveries,
        assetsLoaded: state.assetsLoaded,
        totalAssets: state.totalAssets,
      },
    });
  }

  private handleInteraction(sessionId: string): void {
    // Track first interaction time
    const state = this.demoStates.get(sessionId);
    if (!state) return;

    // In a real implementation, this would track the time from session start
    this.sendToSession(sessionId, {
      type: 'interaction-tracked',
      timestamp: Date.now(),
    });
  }

  private celebrateSuccess(sessionId: string): void {
    // Send celebration effect
    this.sendToSession(sessionId, {
      type: 'celebrate',
      effects: ['particles', 'sound', 'flash'],
    });
  }

  private checkAchievements(sessionId: string): void {
    const state = this.demoStates.get(sessionId)!;
    const { voiceCommands, creations, discoveries } = state.userProgress;

    const achievements = [];

    if (voiceCommands === 1) {
      achievements.push({ id: 'first-voice', title: 'First Voice Command! 🎤' });
    }

    if (creations === 1) {
      achievements.push({ id: 'first-creation', title: 'First Creation! 🎉' });
    }

    if (discoveries === 1) {
      achievements.push({ id: 'first-discovery', title: 'World Explorer! 🌍' });
    }

    if (voiceCommands === 5) {
      achievements.push({ id: 'voice-master', title: 'Voice Master! 🎤' });
    }

    if (creations === 10) {
      achievements.push({ id: 'creative-genius', title: 'Creative Genius! 🎨' });
    }

    if (discoveries === 4) {
      achievements.push({ id: 'world-explorer', title: 'World Explorer! 🌍' });
    }

    if (achievements.length > 0) {
      this.sendToSession(sessionId, {
        type: 'achievements',
        achievements,
      });
    }
  }

  private recordPerformance(sessionId: string, responseTime: number): void {
    if (!this.performanceMetrics.has(sessionId)) {
      this.performanceMetrics.set(sessionId, []);
    }

    const metrics = this.performanceMetrics.get(sessionId)!;
    metrics.push(responseTime);

    // Keep only last 100 metrics
    if (metrics.length > 100) {
      metrics.shift();
    }
  }

  private sendToSession(sessionId: string, message: any): void {
    const ws = this.websockets.get(sessionId);
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
    }
  }

  private startDemo(sessionId: string): void {
    // Pre-load demo assets
    this.preloadAssets(sessionId);
  }

  private async preloadAssets(sessionId: string): Promise<void> {
    const state = this.demoStates.get(sessionId);
    if (!state) return;

    // Simulate asset preloading
    const assetsToLoad = state.totalAssets;
    const loadInterval = setInterval(() => {
      if (state.assetsLoaded < assetsToLoad) {
        state.assetsLoaded += 10;
        this.sendToSession(sessionId, {
          type: 'progress',
          loaded: state.assetsLoaded,
          total: assetsToLoad,
        });
      } else {
        clearInterval(loadInterval);
        this.sendToSession(sessionId, {
          type: 'preload-complete',
          message: `Demo ready! ${state.assetsLoaded}/${state.totalAssets} assets loaded`,
        });
      }
    }, 100);
  }

  private initializeDemoAssets(): void {
    // Pre-load demo assets in cache
    // In a real implementation, this would load actual 3D models, textures, etc.
  }

  private cleanupSession(sessionId: string): void {
    this.demoStates.delete(sessionId);
    this.websockets.delete(sessionId);
    this.performanceMetrics.delete(sessionId);
  }

  getStats(): {
    activeSessions: number;
    totalCreations: number;
    avgResponseTime: number;
  } {
    const activeSessions = this.demoStates.size;
    const totalCreations = Array.from(this.demoStates.values())
      .reduce((sum, state) => sum + state.userProgress.creations, 0);

    let totalResponseTime = 0;
    let totalMeasurements = 0;

    for (const metrics of this.performanceMetrics.values()) {
      for (const time of metrics) {
        totalResponseTime += time;
        totalMeasurements++;
      }
    }

    const avgResponseTime = totalMeasurements > 0 ? totalResponseTime / totalMeasurements : 0;

    return {
      activeSessions,
      totalCreations,
      avgResponseTime,
    };
  }
}

// Main worker
export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    // Handle WebSocket upgrade
    if (request.headers.get('Upgrade') === 'websocket') {
      const pair = new WebSocketPair();
      const client = pair[0];
      const server = pair[1];

      // Generate session ID
      const sessionId = `demo_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      // Create worker and accept WebSocket
      const demoWorker = new WebDemoWorker(env);
      await demoWorker.acceptWebSocket(pair, sessionId);

      return new Response(null, {
        status: 101,
        webSocket: client,
      });
    }

    // Handle HTTP requests
    if (url.pathname === '/') {
      return new Response(`
        <!DOCTYPE html>
        <html>
        <head>
          <title>SuperInstance.AI - In-Game Vibe-Coding Demo</title>
          <style>
            body { font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 20px; }
            .demo-container { border: 2px solid #007acc; border-radius: 8px; padding: 20px; }
            .connect-btn { background: #007acc; color: white; padding: 10px 20px; border: none; border-radius: 4px; cursor: pointer; }
          </style>
        </head>
        <body>
          <div class="demo-container">
            <h1>SuperInstance.AI Demo</h1>
            <p>Experience the magic of in-game vibe-coding!</p>
            <p>Connect to the demo WebSocket:</p>
            <button class="connect-btn" onclick="connectDemo()">Start Demo</button>
            <div id="status">Ready to connect...</div>
          </div>
          <script>
            async function connectDemo() {
              const status = document.getElementById('status');
              status.textContent = 'Connecting...';

              try {
                const ws = new WebSocket('ws://this-domain/demo');

                ws.onopen = () => {
                  status.textContent = 'Connected! Try saying: "Add some trees" or "Build a castle"';
                };

                ws.onmessage = (event) => {
                  const data = JSON.parse(event.data);
                  console.log('Received:', data);
                };

                ws.onerror = (error) => {
                  status.textContent = 'Connection failed: ' + error.message;
                };

              } catch (error) {
                status.textContent = 'Connection failed: ' + error.message;
              }
            }
          </script>
        </body>
        </html>
      `, {
        headers: { 'Content-Type': 'text/html' },
      });
    }

    if (url.pathname === '/health') {
      const demoWorker = new WebDemoWorker(env);
      const stats = demoWorker.getStats();

      return new Response(JSON.stringify({
        status: 'ok',
        service: 'web-demo',
        stats,
        timestamp: Date.now(),
      }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return new Response('Not found', { status: 404 });
  },
};