/**
 * SuperInstance.AI Godot Backend Module
 *
 * Optimized backend service for Theia-Godot communication
 * with performance enhancements for in-game vibe-coding.
 */

import { Container, ContainerModule } from '@theia/core/shared/inversify';
import { WebSocketServer } from 'ws';
import { EventEmitter } from 'eventemitter3';
import { Fastify, fastify } from 'fastify';
import { createClient } from 'ioredis';

import { SceneOperation, SceneNode, Asset, VibeCommand, HotReloadRequest, BridgeConfig } from '../common/protocol';
import { BRIDGE_CONFIG, SceneOptimizer, PerformanceMonitor } from '../common/index';

export interface GodotBackendContribution {
  readonly onConnected: EventEmitter;
  readonly onDisconnected: EventEmitter;
  readonly onSceneUpdate: EventEmitter;
  readonly onVibeCommand: EventEmitter;

  connect(): Promise<void>;
  disconnect(): Promise<void>;
  sendOperation(operation: SceneOperation): Promise<void>;
  sendHotReload(request: HotReloadRequest): Promise<void>;
  processVibeCommand(command: VibeCommand): Promise<string>;
  getScene(): Promise<SceneNode[]>;
  preloadAssets(assets: Asset[]): Promise<void>;
}

export class GodotBackendService extends EventEmitter implements GodotBackendContribution {
  private server?: WebSocketServer;
  private client?: Fastify;
  private redis?: ReturnType<typeof createClient>;
  private sceneNodes: Map<string, SceneNode> = new Map();
  private operationQueue: SceneOperation[] = [];
  private isProcessing = false;
  private connectionState: 'disconnected' | 'connecting' | 'connected' = 'disconnected';
  private performanceMonitor = new PerformanceMonitor();

  readonly onConnected = new EventEmitter();
  readonly onDisconnected = new EventEmitter();
  readonly onSceneUpdate = new EventEmitter();
  readonly onVibeCommand = new EventEmitter();

  async connect(): Promise<void> {
    if (this.connectionState !== 'disconnected') return;

    this.connectionState = 'connecting';
    const startTime = performance.now();

    try {
      // Initialize WebSocket server
      this.server = new WebSocketServer({
        port: parseInt(BRIDGE_CONFIG.WEBSOCKET.URL.split(':').pop() || '5555'),
        maxPayload: 16 * 1024 * 1024, // 16MB for large assets
        perMessageDeflate: BRIDGE_CONFIG.WEBSOCKET.COMPRESSION,
      });

      // Initialize HTTP server for fallback
      this.client = fastify({
        logger: false,
      });

      // Initialize Redis for caching and pub/sub
      this.redis = createClient({
        host: 'localhost',
        port: 6379,
        retryDelayOnFailover: 100,
      });

      // Setup WebSocket handlers
      this.setupWebSocketHandlers();

      // Setup HTTP handlers
      this.setupHTTPHandlers();

      // Setup Redis pub/sub
      this.setupRedisHandlers();

      // Start services
      await Promise.all([
        this.server.listen(),
        this.client.listen({ port: 5556 }),
        this.redis?.connect(),
      ]);

      this.connectionState = 'connected';
      const connectTime = performance.now() - startTime;

      this.performanceMonitor.recordMetrics({
        responseTime: connectTime,
        memoryUsage: process.memoryUsage().heapUsed,
        frameRate: 60,
        networkLatency: connectTime,
      });

      this.onConnected.emit('connected');

    } catch (error) {
      this.connectionState = 'disconnected';
      console.error('Failed to connect to Godot:', error);
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    if (this.connectionState === 'disconnected') return;

    try {
      this.server?.close();
      this.client?.close();
      this.redis?.disconnect();

      this.connectionState = 'disconnected';
      this.onDisconnected.emit('disconnected');

    } catch (error) {
      console.error('Error during disconnection:', error);
      throw error;
    }
  }

  private setupWebSocketHandlers(): void {
    if (!this.server) return;

    this.server.on('connection', (ws, req) => {
      console.log('Godot client connected');

      ws.on('message', async (data) => {
        try {
          const message = JSON.parse(data.toString());
          await this.handleWebSocketMessage(ws, message);
        } catch (error) {
          console.error('Error processing WebSocket message:', error);
          ws.send(JSON.stringify({ type: 'error', error: error.message }));
        }
      });

      ws.on('close', () => {
        console.log('Godot client disconnected');
      });

      // Send initial connection acknowledgment
      ws.send(JSON.stringify({
        type: 'connected',
        timestamp: Date.now(),
      }));
    });
  }

  private async handleWebSocketMessage(ws: WebSocket, message: any): Promise<void> {
    const startTime = performance.now();

    switch (message.type) {
      case 'scene-update':
        await this.handleSceneUpdate(message.data);
        break;

      case 'vibe-command':
        this.onVibeCommand.emit('command', message.data);
        break;

      case 'performance-metrics':
        this.performanceMonitor.recordMetrics(message.data);
        break;

      case 'hot-reload-complete':
        console.log('Hot reload completed successfully');
        break;

      default:
        console.warn('Unknown message type:', message.type);
    }

    const latency = performance.now() - startTime;
    this.performanceMonitor.recordMetrics({
      responseTime: latency,
      memoryUsage: process.memoryUsage().heapUsed,
      frameRate: 60,
      networkLatency: latency,
    });
  }

  private async handleSceneUpdate(sceneData: any): Promise<void> {
    // Optimize scene updates for performance
    const operations = SceneOptimizer.optimizeOperations(sceneData.operations);

    // Update scene cache
    operations.forEach(op => {
      if (op.type === 'add' || op.type === 'modify') {
        this.sceneNodes.set(op.node.id, op.node);
      } else if (op.type === 'remove') {
        this.sceneNodes.delete(op.node.id);
      }
    });

    this.onSceneUpdate.emit('update', operations);
  }

  private setupHTTPHandlers(): void {
    if (!this.client) return;

    // Scene operations endpoint
    this.client.post('/api/v1/operations', async (req, reply) => {
      try {
        const operation = req.body as SceneOperation;
        await this.sendOperation(operation);
        reply.code(200).send({ success: true });
      } catch (error) {
        reply.code(500).send({ error: error.message });
      }
    });

    // Hot reload endpoint
    this.client.post('/api/v1/hot-reload', async (req, reply) => {
      try {
        const request = req.body as HotReloadRequest;
        await this.sendHotReload(request);
        reply.code(200).send({ success: true });
      } catch (error) {
        reply.code(500).send({ error: error.message });
      }
    });

    // Vibe command endpoint
    this.client.post('/api/v1/vibe-command', async (req, reply) => {
      try {
        const command = req.body as VibeCommand;
        const result = await this.processVibeCommand(command);
        reply.code(200).send({ result });
      } catch (error) {
        reply.code(500).send({ error: error.message });
      }
    });

    // Scene data endpoint
    this.client.get('/api/v1/scene', async (req, reply) => {
      try {
        const scene = await this.getScene();
        reply.code(200).send(scene);
      } catch (error) {
        reply.code(500).send({ error: error.message });
      }
    });

    // Performance metrics endpoint
    this.client.get('/api/v1/performance', async (req, reply) => {
      try {
        const stats = this.performanceMonitor.getStats();
        reply.code(200).send(stats);
      } catch (error) {
        reply.code(500).send({ error: error.message });
      }
    });
  }

  private setupRedisHandlers(): void {
    if (!this.redis) return;

    // Subscribe to scene updates
    this.redis.subscribe('scene-updates', (err) => {
      if (err) {
        console.error('Failed to subscribe to scene-updates:', err);
      }
    });

    this.redis.on('message', (channel, message) => {
      if (channel === 'scene-updates') {
        try {
          const update = JSON.parse(message);
          this.onSceneUpdate.emit('redis-update', update);
        } catch (error) {
          console.error('Error processing Redis message:', error);
        }
      }
    });
  }

  async sendOperation(operation: SceneOperation): Promise<void> {
    if (!this.server || this.connectionState !== 'connected') {
      throw new Error('Not connected to Godot');
    }

    // Queue operation for batch processing
    this.operationQueue.push(operation);

    // Process queue if not already processing
    if (!this.isProcessing) {
      this.processOperationQueue();
    }
  }

  private async processOperationQueue(): Promise<void> {
    this.isProcessing = true;

    while (this.operationQueue.length > 0) {
      const batch = this.operationQueue.splice(0, BRIDGE_CONFIG.PERFORMANCE.MAX_OPERATIONS_PER_SECOND);

      // Send batch to Godot via WebSocket
      if (this.server) {
        const clients = this.server.clients as Set<WebSocket>;

        if (clients.size > 0) {
          const message = JSON.stringify({
            type: 'operations-batch',
            operations: batch,
            timestamp: Date.now(),
          });

          clients.forEach(client => {
            if (client.readyState === WebSocket.OPEN) {
              client.send(message);
            }
          });
        }
      }

      // Yield to event loop for performance
      await new Promise(resolve => setImmediate(resolve));
    }

    this.isProcessing = false;
  }

  async sendHotReload(request: HotReloadRequest): Promise<void> {
    if (!this.server || this.connectionState !== 'connected') {
      throw new Error('Not connected to Godot');
    }

    const message = JSON.stringify({
      type: 'hot-reload',
      sceneId: request.sceneId,
      changes: request.changes,
      forceReload: request.forceReload,
      timestamp: Date.now(),
    });

    const clients = this.server.clients as Set<WebSocket>;

    if (clients.size > 0) {
      clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
          client.send(message);
        }
      });
    }
  }

  async processVibeCommand(command: VibeCommand): Promise<string> {
    const startTime = performance.now();

    // Process vibe command with AI integration
    // This would integrate with the vibe-coder extension
    const result = await this.processVibeCommandInternal(command);

    const latency = performance.now() - startTime;
    this.performanceMonitor.recordMetrics({
      responseTime: latency,
      memoryUsage: process.memoryUsage().heapUsed,
      frameRate: 60,
      networkLatency: latency,
    });

    return result;
  }

  private async processVibeCommandInternal(command: VibeCommand): Promise<string> {
    // Placeholder for AI-powered vibe command processing
    switch (command.intent) {
      case 'scene-modify':
        return `Executing scene modification: ${command.text}`;

      case 'asset-create':
        return `Creating asset: ${command.text}`;

      case 'script-generate':
        return `Generating script: ${command.text}`;

      case 'ai-assist':
        return `AI assistance: ${command.text}`;

      default:
        return `Processing vibe command: ${command.text}`;
    }
  }

  async getScene(): Promise<SceneNode[]> {
    return Array.from(this.sceneNodes.values());
  }

  async preloadAssets(assets: Asset[]): Promise<void> {
    if (!this.server || this.connectionState !== 'connected') {
      throw new Error('Not connected to Godot');
    }

    const message = JSON.stringify({
      type: 'preload-assets',
      assets,
      timestamp: Date.now(),
    });

    const clients = this.server.clients as Set<WebSocket>;

    if (clients.size > 0) {
      clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
          client.send(message);
        }
      });
    }
  }

  getPerformanceStats(): any {
    return this.performanceMonitor.getStats();
  }
}

export const godotBackendModule = new ContainerModule((bind, unbind, isBound, rebind) => {
  bind(GodotBackendContribution).toSelf().inSingletonScope();
});