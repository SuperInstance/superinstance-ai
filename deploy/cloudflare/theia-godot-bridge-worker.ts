/**
 * SuperInstance.AI Theia-Godot Bridge Cloudflare Worker
 *
 * Optimized worker for Theia-Godot integration hosted on Cloudflare
 * with real-time communication for in-game vibe-coding.
 */

import {
  WebSocketPair,
  WebSocket
} from 'cloudflare:workers';

// Protocol types
interface SceneOperation {
  type: 'add' | 'remove' | 'modify' | 'move';
  node: SceneNode;
  parentId?: string;
  position?: number;
  properties?: Record<string, any>;
  timestamp: number;
}

interface SceneNode {
  id: string;
  name: string;
  type: string;
  path: string;
  properties: Record<string, any>;
  children: SceneNode[];
  tags: string[];
}

interface VibeCommand {
  id: string;
  text: string;
  intent: 'scene-modify' | 'asset-create' | 'script-generate' | 'ai-assist';
  confidence: number;
  parameters: Record<string, any>;
  timestamp: number;
}

interface PerformanceMetrics {
  responseTime: number;
  memoryUsage: number;
  frameRate: number;
  networkLatency: number;
  timestamp: number;
}

export interface Env {
  AI: any; // Cloudflare AI binding
  DATABASE: DurableObjectNamespace;
  CACHE: KVNamespace;
}

// Performance-optimized configuration
const BRIDGE_CONFIG = {
  WEBSOCKET: {
    MAX_CONNECTIONS: 1000,
    TIMEOUT: 2000,
    COMPRESSION: true,
    MAX_RETRIES: 3,
  },
  PERFORMANCE: {
    HOT_RELOAD_INTERVAL: 100,
    CACHE_SIZE: 1000,
    MAX_OPERATIONS_PER_SECOND: 60,
    OPTIMIZE_FOR_REALTIME: true,
  },
  VIBE_CODING: {
    REALTIME_PROCESSING: true,
    COMMAND_TIMEOUT: 1000,
    MAX_COMMAND_HISTORY: 100,
    AI_MODEL: 'cf/meta/llama-3.1-8b-instruct',
  },
} as const;

export class TheiaGodotBridge {
  private websockets = new Set<WebSocket>();
  private sceneNodes = new Map<string, SceneNode>();
  private operationQueue: SceneOperation[] = [];
  private isProcessing = false;
  private commandHistory: VibeCommand[] = [];
  private performanceMetrics: PerformanceMetrics[] = [];

  constructor(private env: Env) {}

  async acceptWebSocket(pair: WebSocketPair): Promise<void> {
    const [client, server] = Object.values(pair);

    // Set up WebSocket handlers
    server.accept();

    // Handle incoming messages
    server.addEventListener('message', async (event) => {
      try {
        const message = JSON.parse(event.data as string);
        await this.handleWebSocketMessage(server, message);
      } catch (error) {
        console.error('Error processing message:', error);
        server.send(JSON.stringify({ type: 'error', error: error.message }));
      }
    });

    // Handle close
    server.addEventListener('close', () => {
      this.websockets.delete(server);
    });

    // Add to set
    this.websockets.add(server);

    // Send connection acknowledgment
    server.send(JSON.stringify({
      type: 'connected',
      timestamp: Date.now(),
      config: BRIDGE_CONFIG,
    }));
  }

  private async handleWebSocketMessage(ws: WebSocket, message: any): Promise<void> {
    const startTime = performance.now();

    switch (message.type) {
      case 'scene-update':
        await this.handleSceneUpdate(message.data);
        break;

      case 'vibe-command':
        await this.handleVibeCommand(ws, message.data);
        break;

      case 'performance-metrics':
        this.recordPerformanceMetrics(message.data);
        break;

      case 'hot-reload':
        await this.handleHotReload(message.data);
        break;

      case 'ping':
        ws.send(JSON.stringify({ type: 'pong', timestamp: Date.now() }));
        break;

      default:
        console.warn('Unknown message type:', message.type);
    }

    // Record response time
    const latency = performance.now() - startTime;
    this.recordPerformanceMetrics({
      responseTime: latency,
      memoryUsage: this.getMemoryUsage(),
      frameRate: 60,
      networkLatency: latency,
    });
  }

  private async handleSceneUpdate(sceneData: any): Promise<void> {
    const operations: SceneOperation[] = sceneData.operations;

    // Optimize operations for batch processing
    const optimizedOperations = this.optimizeOperations(operations);

    // Update scene cache
    optimizedOperations.forEach(op => {
      if (op.type === 'add' || op.type === 'modify') {
        this.sceneNodes.set(op.node.id, op.node);
      } else if (op.type === 'remove') {
        this.sceneNodes.delete(op.node.id);
      }
    });

    // Broadcast to all connected clients
    await this.broadcastSceneUpdate(optimizedOperations);
  }

  private optimizeOperations(operations: SceneOperation[]): SceneOperation[] {
    const optimized: SceneOperation[] = [];
    const nodeMap = new Map<string, SceneOperation>();

    // Merge consecutive operations on the same node
    for (const op of operations) {
      if (op.type === 'modify' && nodeMap.has(op.node.id)) {
        const existing = nodeMap.get(op.node.id)!;
        optimized[optimized.indexOf(existing)] = {
          ...existing,
          properties: { ...existing.properties, ...op.properties },
          timestamp: Math.max(existing.timestamp, op.timestamp),
        };
      } else {
        nodeMap.set(op.node.id, op);
        optimized.push(op);
      }
    }

    return optimized;
  }

  private async handleVibeCommand(ws: WebSocket, command: VibeCommand): Promise<void> {
    // Add to history
    this.commandHistory.push({
      ...command,
      timestamp: Date.now(),
    });

    // Process command with AI
    const result = await this.processVibeCommandWithAI(command);

    // Send response
    ws.send(JSON.stringify({
      type: 'vibe-command-response',
      id: command.id,
      result,
      timestamp: Date.now(),
    }));

    // For high-confidence commands, apply immediately
    if (command.confidence > 0.8) {
      await this.applyCommandImmediately(command, result);
    }
  }

  private async processVibeCommandWithAI(command: VibeCommand): Promise<string> {
    try {
      // Use Cloudflare AI for processing
      const response = await this.env.AI.run(
        BRIDGE_CONFIG.VIBE_CODING.AI_MODEL,
        {
          messages: [
            {
              role: 'system',
              content: `You are SuperInstance.AI, an AI that converts natural language commands into Godot game development code. The user wants to: ${command.text}. Generate clean, efficient Godot GDScript code that implements this request. Include comments explaining the magic.`,
            },
          ],
        }
      );

      return response.response || this.generateFallbackCode(command);
    } catch (error) {
      console.error('AI processing failed:', error);
      return this.generateFallbackCode(command);
    }
  }

  private generateFallbackCode(command: VibeCommand): string {
    const patterns: Record<string, string> = {
      'tree': `# Add magical tree
var tree_scene = preload("res://scenes/tree.tscn")
var tree = tree_scene.instance()
tree.translation = Vector3(randf_range(-10, 10), 0, randf_range(-10, 10))
add_child(tree)`,

      'castle': `# Build majestic castle
var castle_scene = preload("res://scenes/castle.tscn")
var castle = castle_scene.instance()
castle.translation = Vector3(0, 0, 0)
add_child(castle)`,

      'enemy': `# Spawn enemy
var enemy_scene = preload("res://scenes/enemy.tscn")
var enemy = enemy_scene.instance()
enemy.translation = player.global_transform.origin + Vector3(randf_range(-20, 20), 0, randf_range(-20, 20))
add_child(enemy)`,

      'treasure': `# Create treasure chest
var chest_scene = preload("res://scenes/treasure_chest.tscn")
var chest = chest_scene.instance()
chest.translation = Vector3(randf_range(-15, 15), 0.5, randf_range(-15, 15))
add_child(chest)`,
    };

    // Match command to pattern
    for (const [key, code] of Object.entries(patterns)) {
      if (command.text.toLowerCase().includes(key)) {
        return code;
      }
    }

    return `# Magical response to: ${command.text}
# The AI couldn't generate specific code, but here's a template
func vibe_coding_response():
    pass`;
  }

  private async applyCommandImmediately(command: VibeCommand, code: string): Promise<void> {
    // Send code to Godot clients
    await this.broadcastToClients({
      type: 'apply-code',
      code,
      timestamp: Date.now(),
    });
  }

  private async handleHotReload(request: any): Promise<void> {
    // Hot reload implementation
    await this.broadcastToClients({
      type: 'hot-reload',
      sceneId: request.sceneId,
      changes: request.changes,
      timestamp: Date.now(),
    });
  }

  private async broadcastSceneUpdate(operations: SceneOperation[]): Promise<void> {
    await this.broadcastToClients({
      type: 'scene-update',
      operations,
      timestamp: Date.now(),
    });
  }

  private async broadcastToClients(message: any): Promise<void> {
    const messageString = JSON.stringify(message);

    for (const ws of this.websockets) {
      if (ws.readyState === WebSocket.OPEN) {
        try {
          ws.send(messageString);
        } catch (error) {
          console.error('Error broadcasting to client:', error);
          this.websockets.delete(ws);
        }
      }
    }
  }

  private recordPerformanceMetrics(metrics: Omit<PerformanceMetrics, 'timestamp'>): void {
    this.performanceMetrics.push({
      ...metrics,
      timestamp: Date.now(),
    });

    // Keep only last 1000 metrics
    if (this.performanceMetrics.length > 1000) {
      this.performanceMetrics.shift();
    }

    // Cache metrics in KV
    this.env.CACHE.put('performance-metrics', JSON.stringify(this.performanceMetrics));
  }

  private getMemoryUsage(): number {
    return this.sceneNodes.size + this.commandHistory.length + this.websockets.size;
  }

  getPerformanceStats(): any {
    if (this.performanceMetrics.length === 0) {
      return null;
    }

    const recent = this.performanceMetrics.slice(-100);
    const avgResponseTime = recent.reduce((sum, m) => sum + m.responseTime, 0) / recent.length;
    const avgMemoryUsage = recent.reduce((sum, m) => sum + m.memoryUsage, 0) / recent.length;

    return {
      avgResponseTime,
      avgMemoryUsage,
      activeConnections: this.websockets.size,
      totalNodes: this.sceneNodes.size,
      totalCommands: this.commandHistory.length,
    };
  }

  // Utility methods
  pruneOldData(): void {
    const oneHourAgo = Date.now() - 3600000;

    // Prune command history
    this.commandHistory = this.commandHistory.filter(cmd => cmd.timestamp > oneHourAgo);

    // Prune performance metrics
    this.performanceMetrics = this.performanceMetrics.filter(m => m.timestamp > oneHourAgo);
  }
}

// Durable Object for state management
export class TheiaGodotBridgeDO {
  private bridge: TheiaGodotBridge;

  constructor(private ctx: DurableObjectState, private env: Env) {
    this.bridge = new TheiaGodotBridge(env);
    this.ctx.blockConcurrencyWhile(async () => {
      // Initialize state
      await this.loadState();
    });
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === 'GET' && url.pathname === '/metrics') {
      // Return performance metrics
      const stats = this.bridge.getPerformanceStats();
      return new Response(JSON.stringify(stats), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (request.method === 'POST' && url.pathname === '/prune') {
      // Prune old data
      this.bridge.pruneOldData();
      return new Response(JSON.stringify({ success: true }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return new Response('Not found', { status: 404 });
  }

  async acceptWebSocket(pair: WebSocketPair): Promise<void> {
    await this.bridge.acceptWebSocket(pair);
  }

  private async loadState(): Promise<void> {
    // Load cached data from KV
    const metrics = await this.env.CACHE.get('performance-metrics');
    if (metrics) {
      // Rehydrate state
    }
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

      // Connect to Durable Object
      const bridgeDO = env.DATABASE.get(env.DATABASE.idFromName('main-bridge'));
      const bridgeStub = await bridgeDO.get();
      await bridgeStub.acceptWebSocket(server);

      return new Response(null, {
        status: 101,
        webSocket: client,
      });
    }

    // Handle HTTP requests
    if (url.pathname === '/health') {
      return new Response(JSON.stringify({
        status: 'ok',
        timestamp: Date.now(),
        config: BRIDGE_CONFIG,
      }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Handle Durable Object proxy
    const bridgeDO = env.DATABASE.get(env.DATABASE.idFromName('main-bridge'));
    const response = await bridgeDO.fetch(request);

    // Add CORS headers
    response.headers.set('Access-Control-Allow-Origin', '*');
    response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    return response;
  },
};