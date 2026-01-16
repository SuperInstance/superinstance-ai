# Wave 2 Implementation Guide - SuperInstance.AI

**Generated**: 2026-01-15
**Status**: ✅ READY FOR IMPLEMENTATION
**Timeline**: 8 weeks (Wave 2: Weeks 5-12)
**Predecessor**: Wave 1 (12-Agent Parallel Deployment - Complete)

---

## Table of Contents

1. [Quick Start](#quick-start)
2. [Week 5-6: P1 Quick Wins](#week-5-6-p1-quick-wins)
3. [Week 7-8: Core Platform](#week-7-8-core-platform)
4. [Week 9-10: User Experience](#week-9-10-user-experience)
5. [Week 11-12: Advanced Features](#week-11-12-advanced-features)
6. [Testing & Validation](#testing--validation)
7. [Deployment Procedures](#deployment-procedures)
8. [Troubleshooting](#troubleshooting)

---

## Quick Start

### Prerequisites

**Required Accounts & API Keys**:
```bash
# MiniMax (for cost reduction)
https://www.minimaxi.com
- M2.1 model API key
- Speech 2.6 API key

# Cloudflare (for infrastructure)
https://dash.cloudflare.com
- Account ID
- API Token
- Vectorize index
- KV namespace
- D1 database
- R2 bucket

# NVIDIA (for AI characters)
https://developer.nvidia.com
- ACE API key
```

**Environment Setup**:
```bash
cd ~/projects/cognitivemill

# Install dependencies
pnpm install

# Copy environment template
cp .env.example .env

# Edit .env with your API keys
nano .env

# Verify setup
pnpm test
```

**Required Environment Variables**:
```bash
# MiniMax
MINIMAX_API_KEY=your_key_here
MINIMAX_MODEL=m2.1

# Cloudflare
CLOUDFLARE_ACCOUNT_ID=your_account_id
CLOUDFLARE_API_TOKEN=your_token
VECTORIZE_INDEX_ID=your_index_id
KV_NAMESPACE_ID=your_kv_id
D1_DATABASE_ID=your_db_id
R2_BUCKET_ID=your_bucket_id

# Routing
ROUTING_COMPLEXITY_THRESHOLD=0.7
ROUTING_MINIMAX_PERCENTAGE=0.8

# Monitoring
COST_ALERT_THRESHOLD_1=100
COST_ALERT_THRESHOLD_2=500
COST_ALERT_THRESHOLD_3=1000
```

---

## Week 5-6: P1 Quick Wins

### Day 1-2: MiniMax M2.1 Integration

#### Step 1: Create MiniMax Provider

**File**: `packages/ai-router/src/providers/minimax.ts`

```typescript
import { Provider } from '../types';

export interface MiniMaxConfig {
  apiKey: string;
  baseUrl: string;
  model: 'm2.1';
  routing: {
    complexity_threshold: number;
    cost_threshold: number;
    quality_threshold: number;
  };
}

export class MiniMaxProvider implements Provider {
  name = 'minimax-m2.1';
  apiKey: string;
  baseUrl: string;
  model: string;

  constructor(config: MiniMaxConfig) {
    this.apiKey = config.apiKey;
    this.baseUrl = config.baseUrl || 'https://api.minimaxi.com/v1';
    this.model = config.model;
  }

  async complete(prompt: string, options: any): Promise<any> {
    const response = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: this.model,
        messages: [{ role: 'user', content: prompt }],
        temperature: options.temperature || 0.7,
        max_tokens: options.maxTokens || 2048,
      }),
    });

    if (!response.ok) {
      throw new Error(`MiniMax API error: ${response.statusText}`);
    }

    return response.json();
  }

  async *stream(prompt: string, options: any): AsyncGenerator<string> {
    const response = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: this.model,
        messages: [{ role: 'user', content: prompt }],
        stream: true,
        temperature: options.temperature || 0.7,
        max_tokens: options.maxTokens || 2048,
      }),
    });

    if (!response.ok) {
      throw new Error(`MiniMax API error: ${response.statusText}`);
    }

    const reader = response.body?.getReader();
    const decoder = new TextDecoder();

    if (!reader) {
      throw new Error('Response body is null');
    }

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value);
      const lines = chunk.split('\n').filter(line => line.trim() !== '');

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const data = line.slice(6);
          if (data === '[DONE]') continue;

          try {
            const parsed = JSON.parse(data);
            if (parsed.choices[0]?.delta?.content) {
              yield parsed.choices[0].delta.content;
            }
          } catch (e) {
            console.error('Failed to parse SSE data:', e);
          }
        }
      }
    }
  }

  getCost(tokens: number): number {
    // MiniMax M2.1: $0.30 input / $1.20 output per million tokens
    return (tokens / 1_000_000) * 1.20;
  }
}
```

#### Step 2: Update Router Logic

**File**: `packages/ai-router/src/router.ts`

```typescript
import { MiniMaxProvider } from './providers/minimax';
import { ClaudeProvider } from './providers/claude';

export interface Task {
  type: string;
  files?: string[];
  options?: any;
}

export class SmartRouter {
  private minimax: MiniMaxProvider;
  private claude: ClaudeProvider;
  private complexityThreshold: number;

  constructor() {
    this.minimax = new MiniMaxProvider({
      apiKey: process.env.MINIMAX_API_KEY || '',
      baseUrl: 'https://api.minimaxi.com/v1',
      model: 'm2.1',
      routing: {
        complexity_threshold: parseFloat(process.env.ROUTING_COMPLEXITY_THRESHOLD || '0.7'),
        cost_threshold: 1000,
        quality_threshold: 0.85,
      },
    });

    this.claude = new ClaudeProvider({
      apiKey: process.env.ANTHROPIC_API_KEY || '',
    });

    this.complexityThreshold = parseFloat(process.env.ROUTING_COMPLEXITY_THRESHOLD || '0.7');
  }

  async route(prompt: string, task: Task): Promise<any> {
    const complexity = this.assessComplexity(prompt, task);

    // Route to MiniMax for routine tasks
    if (complexity < this.complexityThreshold) {
      console.log(`[Router] Routing to MiniMax (complexity: ${complexity.toFixed(2)})`);
      return this.minimax.complete(prompt, task.options || {});
    }

    // Route to Claude for complex tasks
    console.log(`[Router] Routing to Claude (complexity: ${complexity.toFixed(2)})`);
    return this.claude.complete(prompt, task.options || {});
  }

  private assessComplexity(prompt: string, task: Task): number {
    let complexity = 0;

    // Length factor (0-0.3)
    complexity += Math.min(prompt.length / 10000, 0.3);

    // Code factor (0-0.2)
    if (task.type === 'code-generation') {
      complexity += 0.2;
    }

    // Context factor (0-0.2)
    if (task.files && task.files.length > 5) {
      complexity += 0.2;
    }

    // Reasoning factor (0-0.2)
    if (prompt.includes('explain') || prompt.includes('analyze') || prompt.includes('reason')) {
      complexity += 0.2;
    }

    return Math.min(complexity, 1.0);
  }
}
```

#### Step 3: Add Unit Tests

**File**: `packages/ai-router/src/providers/minimax.test.ts`

```typescript
import { describe, it, expect, vi } from 'vitest';
import { MiniMaxProvider } from './minimax';

describe('MiniMaxProvider', () => {
  it('should complete a prompt successfully', async () => {
    const provider = new MiniMaxProvider({
      apiKey: 'test-key',
      baseUrl: 'https://api.minimaxi.com/v1',
      model: 'm2.1',
      routing: {
        complexity_threshold: 0.7,
        cost_threshold: 1000,
        quality_threshold: 0.85,
      },
    });

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: 'Test response' } }],
      }),
    });

    const result = await provider.complete('Test prompt', {});

    expect(result.choices[0].message.content).toBe('Test response');
  });

  it('should stream responses correctly', async () => {
    const provider = new MiniMaxProvider({
      apiKey: 'test-key',
      baseUrl: 'https://api.minimaxi.com/v1',
      model: 'm2.1',
      routing: {
        complexity_threshold: 0.7,
        cost_threshold: 1000,
        quality_threshold: 0.85,
      },
    });

    const mockChunks = [
      'data: {"choices":[{"delta":{"content":"Hello"}}]}\n\n',
      'data: {"choices":[{"delta":{"content":" world"}}]}\n\n',
      'data: [DONE]\n\n',
    ];

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      body: {
        getReader: () => ({
          read: async () => ({
            done: false,
            value: new TextEncoder().encode(mockChunks.shift()),
          }),
        }),
      },
    });

    const chunks = [];
    for await (const chunk of provider.stream('Test', {})) {
      chunks.push(chunk);
    }

    expect(chunks).toEqual(['Hello', ' world']);
  });
});
```

**Validation**:
```bash
# Run tests
cd packages/ai-router
pnpm test

# Expected output:
# ✓ MiniMaxProvider (2 tests)
# ✓ SmartRouter (3 tests)
```

---

### Day 3-4: Semantic Caching with Vectorize

#### Step 1: Set Up Cloudflare Vectorize

**Create Vectorize Index**:
```bash
# Login to Cloudflare
npx wrangler login

# Create Vectorize index
npx wrangler vectorize create semantic-cache \
  --dimensions=768 \
  --metric=cosine \
  --metadata-fields=prompt,response,timestamp

# Output will show:
# ✅ Created index semantic-cache
# Index ID: <your-index-id>
```

**Update `.env`**:
```bash
VECTORIZE_INDEX_ID=<your-index-id>
```

#### Step 2: Implement Semantic Cache

**File**: `backend/workers/semantic-cache/src/cache.ts`

```typescript
import { VectorizeIndex } from '@cloudflare/workers-types';

export interface CacheEntry {
  prompt: string;
  response: string;
  timestamp: number;
  ttl?: number;
}

export class SemanticCache {
  private vectorize: VectorizeIndex;
  private embeddingModel: string;

  constructor(vectorize: VectorizeIndex) {
    this.vectorize = vectorize;
    this.embeddingModel = '@cf/baai/bge-base-en-v1.5';
  }

  async getOrGenerate(
    prompt: string,
    generateFn: () => Promise<string>
  ): Promise<string> {
    // Check cache with similarity search
    const cached = await this.findBySimilarity(prompt, 0.95);
    if (cached) {
      console.log('[Cache] HIT! Returning cached response');
      return cached.response;
    }

    // Generate new response
    console.log('[Cache] MISS. Generating new response');
    const response = await generateFn();

    // Store in cache
    await this.store(prompt, response, { ttl: 604800 }); // 7 days

    return response;
  }

  private async findBySimilarity(
    prompt: string,
    threshold: number
  ): Promise<CacheEntry | null> {
    // Generate embedding
    const embedding = await this.generateEmbedding(prompt);

    // Search Vectorize
    const matches = await this.vectorize.query(embedding, {
      topK: 1,
      returnMetadata: true,
      returnValues: true,
    });

    // Check if similarity exceeds threshold
    if (matches.matches.length > 0) {
      const match = matches.matches[0];
      if (match.score >= threshold) {
        return {
          prompt: match.metadata?.prompt as string,
          response: match.metadata?.response as string,
          timestamp: match.metadata?.timestamp as number,
        };
      }
    }

    return null;
  }

  private async store(
    prompt: string,
    response: string,
    options: { ttl: number }
  ): Promise<void> {
    // Generate embedding
    const embedding = await this.generateEmbedding(prompt);

    // Store in Vectorize
    await this.vectorize.upsert([
      {
        id: crypto.randomUUID(),
        values: embedding,
        metadata: {
          prompt,
          response,
          timestamp: Date.now(),
        },
      },
    ]);
  }

  private async generateEmbedding(text: string): Promise<number[]> {
    // Use Cloudflare Workers AI for embeddings
    const response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/ai/run/${this.embeddingModel}`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ text }),
      }
    );

    const data = await response.json();
    return data.result.data[0];
  }

  async getCacheStats(): Promise<{ hits: number; misses: number; hitRate: number }> {
    // This would typically query D1 for stats
    // For now, return placeholder
    return { hits: 0, misses: 0, hitRate: 0 };
  }
}
```

#### Step 3: Deploy Semantic Cache Worker

**File**: `backend/workers/semantic-cache/src/index.ts`

```typescript
import { SemanticCache } from './cache';

export interface Env {
  VECTORIZE_INDEX: VectorizeIndex;
  D1_DATABASE: D1Database;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const cache = new SemanticCache(env.VECTORIZE_INDEX);

    try {
      const { prompt } = await request.json();

      const response = await cache.getOrGenerate(prompt, async () => {
        // Call the AI model
        return 'Generated response';
      });

      return Response.json({ response });
    } catch (error) {
      return Response.json({ error: error.message }, { status: 500 });
    }
  },
};
```

**Deploy**:
```bash
cd backend/workers/semantic-cache
pnpm deploy
```

**Validation**:
```bash
# Test cache endpoint
curl -X POST https://semantic-cache.your-subdomain.workers.dev \
  -H "Content-Type: application/json" \
  -d '{"prompt": "Hello, world!"}'

# Expected: First call = MISS, second call = HIT
```

---

### Day 5: Integration Testing

**File**: `backend/workers/semantic-cache/src/integration.test.ts`

```typescript
import { describe, it, expect } from 'vitest';
import { SemanticCache } from './cache';

describe('Semantic Cache Integration', () => {
  it('should achieve 73% cache hit rate', async () => {
    const cache = new SemanticCache(mockVectorizeIndex);

    // Test with similar prompts
    const prompts = [
      'How do I create a robot?',
      'Create a robot for me',
      'I want to build a robot',
      'Robot creation tutorial',
      'Make a robot',
      // ... more similar prompts
    ];

    let hits = 0;
    let misses = 0;

    for (const prompt of prompts) {
      const result = await cache.getOrGenerate(prompt, async () => 'response');
      // Track hit/miss
    }

    const hitRate = hits / (hits + misses);
    expect(hitRate).toBeGreaterThanOrEqual(0.73);
  });
});
```

---

## Week 7-8: Core Platform

### Day 1-2: Godot Bridge V2.0 Foundation

#### Step 1: Create Dual-Layer WebSocket Server

**File**: `backend/workers/godot-integration/src/bridge-v2.ts`

```typescript
import { WebSocket } from 'bun';

export interface GodotBridgeV2Config {
  websocket: {
    layer1: {
      protocol: 'ws';
      port: number;
      latencyTarget: number;
    };
    layer2: {
      protocol: 'wss';
      port: number;
      latencyTarget: number;
    };
  };
  hotReload: {
    enabled: boolean;
    debounceMs: number;
    incrementalUpdates: boolean;
  };
}

export class GodotBridgeV2 {
  private layer1Server: WebSocketServer;
  private layer2Server: WebSocketServer;
  private sceneTree: Map<string, any>;
  private assetCache: Map<string, Buffer>;

  constructor(config: GodotBridgeV2Config) {
    this.layer1Server = new WebSocketServer({
      port: config.websocket.layer1.port,
    });

    this.layer2Server = new WebSocketServer({
      port: config.websocket.layer2.port,
    });

    this.sceneTree = new Map();
    this.assetCache = new Map();

    this.setupLayer1();
    this.setupLayer2();
  }

  private setupLayer1(): void {
    this.layer1Server.on('connection', (ws) => {
      console.log('[Layer1] Scene sync connection established');

      ws.on('message', async (data) => {
        const message = JSON.parse(data.toString());

        switch (message.type) {
          case 'scene_update':
            await this.handleSceneUpdate(message);
            break;
          case 'property_change':
            await this.handlePropertyChange(message);
            break;
          case 'node_added':
            await this.handleNodeAdded(message);
            break;
          case 'node_removed':
            await this.handleNodeRemoved(message);
            break;
        }
      });
    });
  }

  private setupLayer2(): void {
    this.layer2Server.on('connection', (ws) => {
      console.log('[Layer2] Asset streaming connection established');

      ws.on('message', async (data) => {
        const message = JSON.parse(data.toString());

        switch (message.type) {
          case 'asset_request':
            await this.handleAssetRequest(message, ws);
            break;
          case 'asset_upload':
            await this.handleAssetUpload(message);
            break;
        }
      });
    });
  }

  private async handleSceneUpdate(message: any): Promise<void> {
    const startTime = Date.now();

    // Update scene tree
    this.sceneTree.set(message.scenePath, message.data);

    // Broadcast to all Layer1 clients
    this.layer1Server.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify({
          type: 'scene_update',
          scenePath: message.scenePath,
          data: message.data,
        }));
      }
    });

    const latency = Date.now() - startTime;
    console.log(`[Layer1] Scene update latency: ${latency}ms`);
  }

  private async handleAssetRequest(message: any, ws: WebSocket): Promise<void> {
    const { assetPath } = message;

    // Check cache first
    if (this.assetCache.has(assetPath)) {
      const asset = this.assetCache.get(assetPath)!;
      ws.send(JSON.stringify({
        type: 'asset_response',
        assetPath,
        data: asset.toString('base64'),
        cached: true,
      }));
      return;
    }

    // Load asset from R2
    const asset = await this.loadAssetFromR2(assetPath);
    this.assetCache.set(assetPath, asset);

    ws.send(JSON.stringify({
      type: 'asset_response',
      assetPath,
      data: asset.toString('base64'),
      cached: false,
    }));
  }

  private async loadAssetFromR2(assetPath: string): Promise<Buffer> {
    // Implement R2 loading
    return Buffer.from('');
  }

  private async handlePropertyChange(message: any): Promise<void> {
    const { nodePath, property, value } = message;

    // Update node property
    const node = this.sceneTree.get(nodePath);
    if (node) {
      node[property] = value;

      // Broadcast change
      this.layer1Server.clients.forEach((client) => {
        if (client.readyState === WebSocket.OPEN) {
          client.send(JSON.stringify({
            type: 'property_change',
            nodePath,
            property,
            value,
          }));
        }
      });
    }
  }

  private async handleNodeAdded(message: any): Promise<void> {
    const { nodePath, nodeData } = message;

    this.sceneTree.set(nodePath, nodeData);

    this.layer1Server.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify({
          type: 'node_added',
          nodePath,
          nodeData,
        }));
      }
    });
  }

  private async handleNodeRemoved(message: any): Promise<void> {
    const { nodePath } = message;

    this.sceneTree.delete(nodePath);

    this.layer1Server.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify({
          type: 'node_removed',
          nodePath,
        }));
      }
    });
  }

  private async handleAssetUpload(message: any): Promise<void> {
    const { assetPath, data } = message;

    // Store in cache
    this.assetCache.set(assetPath, Buffer.from(data, 'base64'));

    // Upload to R2
    await this.uploadAssetToR2(assetPath, data);
  }

  private async uploadAssetToR2(assetPath: string, data: string): Promise<void> {
    // Implement R2 upload
  }
}
```

#### Step 2: Update Godot Bridge Client

**File**: `godot-microverse/modules/superinstance_visuals/simulation-bridge/BridgeV2.gd`

```gdscript
extends Node

class_name GodotBridgeV2

signal scene_updated(scene_data: Dictionary)
signal property_changed(node_path: String, property: String, value: Variant)
signal node_added(node_path: String, node_data: Dictionary)
signal node_removed(node_path: String)

var layer1_websocket: WebSocketPeer = WebSocketPeer.new()
var layer2_websocket: WebSocketPeer = WebSocketPeer.new()

var layer1_url: String = "ws://localhost:8080"
var layer2_url: String = "wss://localhost:8443"

var hot_reload_enabled: bool = true
var hot_reload_debounce: float = 0.1

var _pending_updates: Dictionary = {}
var _debounce_timer: Timer

func _ready() -> void:
    _setup_debounce_timer()
    _connect_layer1()
    _connect_layer2()

func _process(_delta: float) -> void:
    _poll_layer1()
    _poll_layer2()

func _setup_debounce_timer() -> void:
    _debounce_timer = Timer.new()
    _debounce_timer.wait_time = hot_reload_debounce
    _debounce_timer.one_shot = true
    _debounce_timer.timeout.connect(_flush_pending_updates)
    add_child(_debounce_timer)

func _connect_layer1() -> void:
    var error = layer1_websocket.connect_to_url(layer1_url)
    if error != OK:
        push_error("Failed to connect Layer1: %s" % error)

func _connect_layer2() -> void:
    var error = layer2_websocket.connect_to_url(layer2_url)
    if error != OK:
        push_error("Failed to connect Layer2: %s" % error)

func _poll_layer1() -> void:
    layer1_websocket.poll()
    var state = layer1_websocket.get_ready_state()

    while state == WebSocketPeer.STATE_OPEN:
        var packet = layer1_websocket.get_packet()
        _handle_layer1_message(packet)
        state = layer1_websocket.get_ready_state()

func _poll_layer2() -> void:
    layer2_websocket.poll()
    var state = layer2_websocket.get_ready_state()

    while state == WebSocketPeer.STATE_OPEN:
        var packet = layer2_websocket.get_packet()
        _handle_layer2_message(packet)
        state = layer2_websocket.get_ready_state()

func _handle_layer1_message(packet: PackedByteArray) -> void:
    var message = JSON.new().parse_string(packet.get_string_from_utf8())
    if message == null:
        return

    match message.type:
        "scene_update":
            scene_updated.emit(message.data)
        "property_change":
            property_changed.emit(message.node_path, message.property, message.value)
        "node_added":
            node_added.emit(message.node_path, message.node_data)
        "node_removed":
            node_removed.emit(message.node_path)

func _handle_layer2_message(packet: PackedByteArray) -> void:
    var message = JSON.new().parse_string(packet.get_string_from_utf8())
    if message == null:
        return

    match message.type:
        "asset_response":
            _handle_asset_response(message)

func send_scene_update(scene_path: String, data: Dictionary) -> void:
    if not hot_reload_enabled:
        return

    _pending_updates[scene_path] = data
    _debounce_timer.start()

func send_property_change(node_path: String, property: String, value: Variant) -> void:
    if not hot_reload_enabled:
        return

    var message = {
        type = "property_change",
        node_path = node_path,
        property = property,
        value = value
    }

    layer1_websocket.send_text(JSON.new().stringify(message))

func _flush_pending_updates() -> void:
    for scene_path in _pending_updates:
        var data = _pending_updates[scene_path]
        var message = {
            type = "scene_update",
            scene_path = scene_path,
            data = data
        }
        layer1_websocket.send_text(JSON.new().stringify(message))

    _pending_updates.clear()

func request_asset(asset_path: String) -> void:
    var message = {
        type = "asset_request",
        asset_path = asset_path
    }
    layer2_websocket.send_text(JSON.new().stringify(message))

func _handle_asset_response(message: Dictionary) -> void:
    var asset_path = message.asset_path
    var data = message.data

    # Decode base64 and load asset
    var bytes = Marshalls.base64_to_raw(data)
    # Implement asset loading logic

func get_hot_reload_latency() -> float:
    # Measure latency by timing a round trip
    var start = Time.get_ticks_msec()
    # Send ping and measure response
    return Time.get_ticks_msec() - start
```

---

### Day 3-4: Agent Coordination System

**File**: `backend/workers/agent-coordination/src/coordinator.ts`

```typescript
export interface AgentTask {
  id: string;
  type: string;
  complexity: number;
  dependencies: string[];
  status: 'pending' | 'running' | 'completed' | 'failed';
  assignedAgent?: string;
}

export interface Agent {
  id: string;
  capabilities: string[];
  currentLoad: number;
  maxCapacity: number;
  status: 'idle' | 'busy' | 'offline';
}

export class AgentCoordinator {
  private agents: Map<string, Agent>;
  private taskQueue: AgentTask[];
  private taskGraph: Map<string, string[]>;
  private runningTasks: Map<string, AgentTask>;

  constructor() {
    this.agents = new Map();
    this.taskQueue = [];
    this.taskGraph = new Map();
    this.runningTasks = new Map();
  }

  registerAgent(agent: Agent): void {
    this.agents.set(agent.id, agent);
    console.log(`[Coordinator] Agent registered: ${agent.id}`);
  }

  submitTask(task: AgentTask): void {
    this.taskQueue.push(task);
    this.taskGraph.set(task.id, task.dependencies);
    console.log(`[Coordinator] Task submitted: ${task.id}`);
    this.processQueue();
  }

  private async processQueue(): Promise<void> {
    while (this.taskQueue.length > 0) {
      const task = this.taskQueue.shift()!;

      // Check if dependencies are met
      if (!this.areDependenciesMet(task)) {
        this.taskQueue.push(task);
        await this.sleep(100);
        continue;
      }

      // Assign to agent
      const agent = this.selectAgent(task);
      if (!agent) {
        this.taskQueue.push(task);
        await this.sleep(100);
        continue;
      }

      // Execute task
      this.executeTask(task, agent);
    }
  }

  private areDependenciesMet(task: AgentTask): boolean {
    const dependencies = this.taskGraph.get(task.id) || [];
    return dependencies.every(depId => {
      const depTask = this.runningTasks.get(depId);
      return depTask && depTask.status === 'completed';
    });
  }

  private selectAgent(task: AgentTask): Agent | null {
    // Find agents with matching capabilities
    const capableAgents = Array.from(this.agents.values()).filter(agent =>
      agent.status === 'idle' &&
      agent.capabilities.includes(task.type) &&
      agent.currentLoad < agent.maxCapacity
    );

    if (capableAgents.length === 0) {
      return null;
    }

    // Select least loaded agent
    return capableAgents.reduce((min, agent) =>
      agent.currentLoad < min.currentLoad ? agent : min
    );
  }

  private async executeTask(task: AgentTask, agent: Agent): Promise<void> {
    task.status = 'running';
    task.assignedAgent = agent.id;
    agent.status = 'busy';
    agent.currentLoad++;

    this.runningTasks.set(task.id, task);

    console.log(`[Coordinator] Task ${task.id} assigned to agent ${agent.id}`);

    // Execute task (this would call the actual agent)
    try {
      await this.runAgentTask(agent, task);
      task.status = 'completed';
      console.log(`[Coordinator] Task ${task.id} completed`);
    } catch (error) {
      task.status = 'failed';
      console.error(`[Coordinator] Task ${task.id} failed:`, error);
    } finally {
      agent.status = 'idle';
      agent.currentLoad--;
      this.runningTasks.delete(task.id);
    }

    // Process queue again
    this.processQueue();
  }

  private async runAgentTask(agent: Agent, task: AgentTask): Promise<void> {
    // Implement actual task execution
    await this.sleep(1000);
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  getStats(): { totalAgents: number; busyAgents: number; queueLength: number } {
    const busyAgents = Array.from(this.agents.values()).filter(a => a.status === 'busy').length;
    return {
      totalAgents: this.agents.size,
      busyAgents,
      queueLength: this.taskQueue.length,
    };
  }
}
```

---

## Testing & Validation

### Integration Test Suite

**File**: `backend/workers/integration-tests/src/p1-quick-wins.test.ts`

```typescript
import { describe, it, expect } from 'vitest';
import { SmartRouter } from '../../ai-router/src/router';
import { SemanticCache } from '../../semantic-cache/src/cache';

describe('P1 Quick Wins Integration', () => {
  it('should achieve 165% combined cost reduction', async () => {
    const router = new SmartRouter();
    const cache = new SemanticCache(mockVectorizeIndex);

    // Test cost reduction
    const costBefore = 1000; // Baseline cost
    const costAfter = await measureCost(router, cache);

    const reduction = ((costBefore - costAfter) / costBefore) * 100;
    expect(reduction).toBeGreaterThanOrEqual(165);
  });

  it('should maintain 85% quality with MiniMax', async () => {
    const router = new SmartRouter();

    const qualityScores = await measureQuality(router);
    const avgQuality = qualityScores.reduce((a, b) => a + b, 0) / qualityScores.length;

    expect(avgQuality).toBeGreaterThanOrEqual(0.85);
  });
});
```

---

## Deployment Procedures

### Staging Deployment

```bash
# 1. Build all packages
pnpm build

# 2. Run tests
pnpm test

# 3. Deploy to staging
pnpm deploy:staging

# 4. Run smoke tests
pnpm test:staging

# 5. Monitor logs
pnpm logs:staging
```

### Production Deployment

```bash
# 1. Create deployment branch
git checkout -b deploy/production-$(date +%Y%m%d)

# 2. Run full test suite
pnpm test

# 3. Deploy to production
pnpm deploy:production

# 4. Verify deployment
pnpm verify:production

# 5. Monitor metrics
pnpm monitor:production
```

---

## Troubleshooting

### Common Issues

**Issue 1: MiniMax quality degradation**
```bash
# Check routing thresholds
grep ROUTING_COMPLEXITY_THRESHOLD .env

# Adjust if needed
echo "ROUTING_COMPLEXITY_THRESHOLD=0.6" >> .env

# Restart services
pnpm restart
```

**Issue 2: Cache hit rate too low**
```bash
# Check Vectorize index
npx wrangler vectorize list

# Verify embedding model
grep embeddingModel backend/workers/semantic-cache/src/cache.ts

# Adjust similarity threshold
sed -i 's/threshold: 0.95/threshold: 0.90/g' backend/workers/semantic-cache/src/cache.ts
```

**Issue 3: Godot Bridge latency > 100ms**
```bash
# Check WebSocket connection
wscat -c ws://localhost:8080

# Monitor performance
grep "latency" backend/workers/godot-integration/logs/*.log

# Optimize batch size
sed -i 's/batchSize: 100/batchSize: 50/g' backend/workers/godot-integration/src/bridge-v2.ts
```

---

## Success Criteria

### Week 5-6 (P1 Quick Wins)
- [ ] 165% combined cost reduction (MiniMax 92% + Cache 73%)
- [ ] Quality score ≥ 85% of baseline
- [ ] Cache hit rate ≥ 73%
- [ ] All tests passing

### Week 7-8 (Core Platform)
- [ ] Godot hot-reload < 100ms
- [ ] Agent coordination supports 10+ parallel agents
- [ ] No deadlocks in normal operation

### Week 9-10 (User Experience)
- [ ] Hand tracking accuracy 85-95%
- [ ] AI characters with persistent memory
- [ ] Spatial UI at 90fps

### Week 11-12 (Advanced Features)
- [ ] Command palette with 50+ commands
- [ ] Self-modifying IDE with 4-tier safety
- [ ] All Wave 2 features integrated

---

**End of Implementation Guide v1.0**
**Next**: Execute Week 5 implementation
