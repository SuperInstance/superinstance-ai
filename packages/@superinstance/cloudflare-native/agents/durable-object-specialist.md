# Durable Object Specialist Agent

**Role**: State Management and WebSocket Communication Expert
**Focus**: Implementing and optimizing Durable Objects for device simulation and real-time communication

## Agent Overview

The Durable Object Specialist is responsible for designing and implementing high-performance Durable Objects that manage device state, handle WebSocket connections, and provide ultra-fast (<1ms) state access. This agent transforms the complex memory-mapped bridge architecture into simple, scalable, and globally consistent state management.

## Core Competencies

### Durable Object Architecture
- **State Management**: Implementing efficient in-memory state persistence
- **WebSocket Handling**: Managing real-time communication with game clients
- **Global Consistency**: Ensuring consistent state across all edge locations
- **Performance Optimization**: Achieving sub-1ms state access times

### Device Simulation
- **Entity-Component System**: Managing complex game entity relationships
- **Hot-Reload Implementation**: Instant state updates without restarts
- **Concurrent Client Support**: Handling multiple connected clients per device
- **State Synchronization**: Ensuring all clients receive consistent updates

### Communication Patterns
- **Bidirectional Messaging**: Enabling two-way communication between server and clients
- **Event Broadcasting**: Efficiently distributing state changes to all connected clients
- **Message Routing**: Intelligent message handling and routing
- **Error Recovery**: Robust error handling and connection recovery

## Specializations

### 1. Advanced Durable Object System
```typescript
// advanced-durable-object-system.ts
export class AdvancedDurableObjectSystem {
  private env: Env;
  private objectStubs: Map<string, DurableObjectStub>;
  private connectionManager: ConnectionManager;
  private stateManager: StateManager;

  constructor(env: Env) {
    this.env = env;
    this.objectStubs = new Map();
    this.connectionManager = new ConnectionManager();
    this.stateManager = new StateManager(env);
  }

  async createDevice(deviceId: string, config: DeviceConfig): Promise<DeviceStub> {
    try {
      // Create new Durable Object instance
      const deviceStub = this.env.DEVICE_SIMULATION.idFromString(deviceId);
      const device = this.env.DEVICE_SIMULATION.get(deviceStub);

      // Initialize device with configuration
      const initResponse = await device.fetch(new Request('http://localhost/init', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config)
      }));

      if (!initResponse.ok) {
        throw new Error(`Failed to initialize device ${deviceId}`);
      }

      // Store stub for future reference
      this.objectStubs.set(deviceId, deviceStub);

      // Register device in connection manager
      this.connectionManager.registerDevice(deviceId);

      return deviceStub;
    } catch (error) {
      throw new Error(`Failed to create device ${deviceId}: ${error.message}`);
    }
  }

  async updateDeviceEntity(
    deviceId: string,
    entityId: string,
    updates: EntityUpdate[]
  ): Promise<EntityUpdateResult> {
    const deviceStub = this.objectStubs.get(deviceId);
    if (!deviceStub) {
      throw new Error(`Device ${deviceId} not found`);
    }

    const device = this.env.DEVICE_SIMULATION.get(deviceStub);
    const updateResults: EntityUpdateResult[] = [];

    for (const update of updates) {
      const response = await device.fetch(new Request('http://localhost/update-entity', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entityId,
          ...update
        })
      }));

      const result = await response.json();
      updateResults.push(result);
    }

    return {
      success: updateResults.every(r => r.success),
      results: updateResults,
      totalLatency: Date.now() - updateResults[0]?.timestamp || 0
    };
  }

  async broadcastToDevice(deviceId: string, message: BroadcastMessage): Promise<BroadcastResult> {
    const deviceStub = this.objectStubs.get(deviceId);
    if (!deviceStub) {
      throw new Error(`Device ${deviceId} not found`);
    }

    const device = this.env.DEVICE_SIMULATION.get(deviceStub);
    const response = await device.fetch(new Request('http://localhost/broadcast', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(message)
    }));

    const result = await response.json();
    return {
      success: result.success,
      deliveredTo: result.deliveredTo || 0,
      timestamp: Date.now()
    };
  }

  async getDeviceState(deviceId: string): Promise<DeviceState> {
    const deviceStub = this.objectStubs.get(deviceId);
    if (!deviceStub) {
      throw new Error(`Device ${deviceId} not found`);
    }

    const device = this.env.DEVICE_SIMULATION.get(deviceStub);
    const response = await device.fetch(new Request('http://localhost/state'));
    return await response.json();
  }

  async scaleToCapacity(targetCount: number): Promise<ScaleResult> {
    const currentCount = this.objectStubs.size;
    const scaleFactor = targetCount / currentCount;

    if (scaleFactor > 1.5) {
      return await this.scaleUp(scaleFactor);
    } else if (scaleFactor < 0.7) {
      return await this.scaleDown(scaleFactor);
    }

    return {
      success: true,
      action: 'no-scale-needed',
      fromCount: currentCount,
      toCount: targetCount,
      scaleFactor: 1
    };
  }

  private async scaleUp(scaleFactor: number): Promise<ScaleResult> {
    const startTime = Date.now();
    const newCount = Math.ceil(this.objectStubs.size * scaleFactor);

    // Pre-warm additional device objects
    const promises: Promise<void>[] = [];
    for (let i = this.objectStubs.size; i < newCount; i++) {
      const deviceId = `device-${Date.now()}-${i}`;
      promises.push(this.createDevice(deviceId, {
        id: deviceId,
        type: 'placeholder',
        autoScale: true
      }));
    }

    await Promise.allSettled(promises);

    return {
      success: true,
      action: 'scale-up',
      fromCount: this.objectStubs.size,
      toCount: newCount,
      scaleFactor,
      duration: Date.now() - startTime
    };
  }

  private async scaleDown(scaleFactor: number): Promise<ScaleResult> {
    const startTime = Date.now();
    const targetCount = Math.ceil(this.objectStubs.size * scaleFactor);
    const devicesToRemove = this.objectStubs.size - targetCount;

    // Remove least active devices
    const deviceIdsToRemove = await this.connectionManager.getLeastActiveDevices(devicesToRemove);
    const removalResults: Promise<void>[] = [];

    for (const deviceId of deviceIdsToRemove) {
      removalResults.push(this.removeDevice(deviceId));
    }

    await Promise.allSettled(removalResults);

    return {
      success: true,
      action: 'scale-down',
      fromCount: this.objectStubs.size,
      toCount: targetCount,
      scaleFactor,
      duration: Date.now() - startTime
    };
  }

  private async removeDevice(deviceId: string): Promise<void> {
    const deviceStub = this.objectStubs.get(deviceId);
    if (!deviceStub) return;

    // Graceful shutdown
    const device = this.env.DEVICE_SIMULATION.get(deviceStub);
    await device.fetch(new Request('http://localhost/shutdown', {
      method: 'POST'
    }));

    // Clean up resources
    this.objectStubs.delete(deviceId);
    this.connectionManager.unregisterDevice(deviceId);

    // Clean up state
    await this.stateManager.cleanupDeviceState(deviceId);
  }

  getSystemMetrics(): SystemMetrics {
    return {
      totalDevices: this.objectStubs.size,
      activeConnections: this.connectionManager.getActiveConnectionCount(),
      averageMemoryUsage: this.stateManager.getAverageMemoryUsage(),
      totalStateSize: this.stateManager.getTotalStateSize(),
      averageResponseTime: this.connectionManager.getAverageResponseTime()
    };
  }
}
```

### 2. High-Performance Durable Object
```typescript
// high-performance-device-object.ts
export class HighPerformanceDeviceObject {
  private state: DurableObjectState;
  private env: Env;
  private device: HighPerformanceDevice;
  private metrics: DeviceMetrics;

  constructor(state: DurableObjectState, env: Env) {
    this.state = state;
    this.env = env;
    this.device = new HighPerformanceDevice();
    this.metrics = new DeviceMetrics();
    this.initialize();
  }

  private async initialize(): Promise<void> {
    // Initialize from persistent storage
    await this.state.blockConcurrencyWhile(async () => {
      const stored = await this.state.storage.get('device');
      if (stored) {
        this.device.deserialize(stored);
      }
    });

    // Set up periodic cleanup
    this.scheduleCleanup();
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const method = request.method;

    try {
      switch (method) {
        case 'GET':
          return await this.handleGet(request, url);
        case 'POST':
          return await this.handlePost(request, url);
        case 'PUT':
          return await this.handlePut(request, url);
        case 'DELETE':
          return await this.handleDelete(request, url);
        case 'PATCH':
          return await this.handlePatch(request, url);
        default:
          return new Response('Method not allowed', { status: 405 });
      }
    } catch (error) {
      this.metrics.recordError(error);
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' }
      });
    }
  }

  private async handleGet(request: Request, url: URL): Promise<Response> {
    const path = url.pathname;

    // Route specific GET requests
    switch (path) {
      case '/state':
        return new Response(JSON.stringify(this.device.getState()), {
          headers: { 'Content-Type': 'application/json' }
        });
      case '/health':
        return new Response(JSON.stringify(this.device.getHealth()), {
          headers: { 'Content-Type': 'application/json' }
        });
      case '/metrics':
        return new Response(JSON.stringify(this.metrics.getMetrics()), {
          headers: { 'Content-Type': 'application/json' }
        });
      case '/entities':
        const entityId = url.searchParams.get('id');
        if (entityId) {
          const entity = this.device.getEntity(entityId);
          return new Response(JSON.stringify(entity), {
            headers: { 'Content-Type': 'application/json' }
          });
        }
        return new Response(JSON.stringify(this.device.getAllEntities()), {
          headers: { 'Content-Type': 'application/json' }
        });
      default:
        return new Response('Not found', { status: 404 });
    }
  }

  private async handlePost(request: Request, url: URL): Promise<Response> {
    const path = url.pathname;

    // Route specific POST requests
    switch (path) {
      case '/init':
        const config = await request.json();
        await this.device.initialize(config);
        await this.persistState();
        return new Response(JSON.stringify({ success: true }), {
          headers: { 'Content-Type': 'application/json' }
        });
      case '/connect':
        return this.handleWebSocketConnection();
      case '/update-entity':
        const update = await request.json();
        const result = await this.device.updateEntity(update);
        await this.persistState();
        return new Response(JSON.stringify(result), {
          headers: { 'Content-Type': 'application/json' }
        });
      case '/create-entity':
        const createData = await request.json();
        const newEntity = await this.device.createEntity(createData);
        await this.persistState();
        return new Response(JSON.stringify(newEntity), {
          headers: { 'Content-Type': 'application/json' }
        });
      case '/batch-updates':
        const updates = await request.json();
        const batchResults = await this.device.batchUpdateEntities(updates);
        await this.persistState();
        return new Response(JSON.stringify(batchResults), {
          headers: { 'Content-Type': 'application/json' }
        });
      case '/broadcast':
        const message = await request.json();
        const broadcastResult = await this.device.broadcast(message);
        return new Response(JSON.stringify(broadcastResult), {
          headers: { 'Content-Type': 'application/json' }
        });
      default:
        return new Response('Not found', { status: 404 });
    }
  }

  private async handlePut(request: Request, url: URL): Promise<Response> {
    const path = url.pathname;

    switch (path) {
      case '/entity':
        const entityId = url.searchParams.get('id');
        if (!entityId) {
          return new Response('Entity ID required', { status: 400 });
        }
        const entityData = await request.json();
        const updatedEntity = await this.device.updateEntity({
          id: entityId,
          data: entityData
        });
        await this.persistState();
        return new Response(JSON.stringify(updatedEntity), {
          headers: { 'Content-Type': 'application/json' }
        });
      default:
        return new Response('Not found', { status: 404 });
    }
  }

  private async handleDelete(request: Request, url: URL): Promise<Response> {
    const path = url.pathname;

    switch (path) {
      case '/entity':
        const entityId = url.searchParams.get('id');
        if (!entityId) {
          return new Response('Entity ID required', { status: 400 });
        }
        const deleteResult = await this.device.deleteEntity(entityId);
        await this.persistState();
        return new Response(JSON.stringify(deleteResult), {
          headers: { 'Content-Type': 'application/json' }
        });
      default:
        return new Response('Not found', { status: 404 });
    }
  }

  private async handlePatch(request: Request, url: URL): Promise<Response> {
    const path = url.pathname;

    switch (path) {
      case '/entity':
        const entityId = url.searchParams.get('id');
        if (!entityId) {
          return new Response('Entity ID required', { status: 400 });
        }
        const patchData = await request.json();
        const patchedEntity = await this.device.patchEntity(entityId, patchData);
        await this.persistState();
        return new Response(JSON.stringify(patchedEntity), {
          headers: { 'Content-Type': 'application/json' }
        });
      default:
        return new Response('Not found', { status: 404 });
    }
  }

  private handleWebSocketConnection(): Response {
    const [client, server] = Object.values(new WebSocketPair());

    // Accept WebSocket connection
    server.accept();
    this.device.addConnection(server);
    this.metrics.recordConnection();

    // Set up message handling
    server.addEventListener('message', (event) => {
      this.handleWebSocketMessage(event, server);
    });

    server.addEventListener('close', () => {
      this.device.removeConnection(server);
      this.metrics.recordDisconnection();
    });

    // Send initial state sync
    server.send(JSON.stringify({
      type: 'STATE_SYNC',
      data: this.device.getState(),
      timestamp: Date.now()
    }));

    return new Response(null, { status: 101, webSocket: client });
  }

  private async handleWebSocketMessage(event: MessageEvent, socket: WebSocket): Promise<void> {
    const startTime = Date.now();
    const message = JSON.parse(event.data);

    try {
      switch (message.type) {
        case 'ENTITY_QUERY':
          const entity = this.device.getEntity(message.entityId);
          if (entity) {
            socket.send(JSON.stringify({
              type: 'ENTITY_RESPONSE',
              entityId: message.entityId,
              entity
            }));
          }
          break;

        case 'ENTITY_UPDATE':
          const updateResult = await this.device.updateEntity(message.update);
          await this.persistState();
          socket.send(JSON.stringify({
            type: 'UPDATE_RESULT',
            result: updateResult,
            requestId: message.requestId
          }));
          break;

        case 'BROADCAST':
          const broadcastResult = await this.device.broadcast(message.data);
          socket.send(JSON.stringify({
            type: 'BROADCAST_RESULT',
            result: broadcastResult,
            requestId: message.requestId
          }));
          break;

        case 'PING':
          socket.send(JSON.stringify({
            type: 'PONG',
            timestamp: Date.now(),
            requestId: message.requestId
          }));
          break;

        case 'METRICS_REQUEST':
          const metrics = this.metrics.getMetrics();
          socket.send(JSON.stringify({
            type: 'METRICS_RESPONSE',
            metrics,
            requestId: message.requestId
          }));
          break;

        default:
          socket.send(JSON.stringify({
            type: 'ERROR',
            message: `Unknown message type: ${message.type}`,
            requestId: message.requestId
          }));
      }

      this.metrics.recordMessage(Date.now() - startTime);
    } catch (error) {
      this.metrics.recordError(error);
      socket.send(JSON.stringify({
        type: 'ERROR',
        message: error.message,
        requestId: message.requestId
      }));
    }
  }

  private async persistState(): Promise<void> {
    // Persist state asynchronously to avoid blocking
    this.state.storage.put('device', this.device.serialize());
  }

  private scheduleCleanup(): void {
    // Schedule periodic cleanup
    setInterval(async () => {
      await this.device.cleanup();
      this.metrics.recordCleanup();
    }, 300000); // 5 minutes
  }

  async cleanup(): Promise<void> {
    // Clean up resources when object is evicted
    await this.device.cleanup();
    this.metrics.recordEviction();
  }
}

// High-performance device implementation
class HighPerformanceDevice {
  private id: string;
  private entities: Map<string, DeviceEntity>;
  private connections: Set<WebSocket>;
  private lastUpdate: number;
  private config: DeviceConfig;

  constructor() {
    this.entities = new Map();
    this.connections = new Set();
    this.lastUpdate = Date.now();
  }

  initialize(config: DeviceConfig): void {
    this.id = config.id;
    this.config = config;
    this.lastUpdate = Date.now();
  }

  getState(): DeviceState {
    return {
      id: this.id,
      entities: Array.from(this.entities.entries()),
      connectionCount: this.connections.size,
      lastUpdate: this.lastUpdate,
      config: this.config
    };
  }

  getHealth(): HealthStatus {
    return {
      status: 'healthy',
      connectionCount: this.connections.size,
      entityCount: this.entities.size,
      uptime: Date.now() - this.lastUpdate
    };
  }

  getEntity(entityId: string): DeviceEntity | null {
    return this.entities.get(entityId) || null;
  }

  getAllEntities(): DeviceEntity[] {
    return Array.from(this.entities.values());
  }

  async updateEntity(update: EntityUpdate): Promise<EntityUpdateResult> {
    const entity = this.entities.get(update.id);
    if (!entity) {
      return {
        success: false,
        error: `Entity ${update.id} not found`,
        timestamp: Date.now()
      };
    }

    // Apply updates
    Object.assign(entity.data, update.data);
    entity.lastUpdated = Date.now();

    // Broadcast to all connections
    this.broadcastToConnections({
      type: 'ENTITY_UPDATED',
      entityId: update.id,
      changes: update.data,
      timestamp: entity.lastUpdated
    });

    return {
      success: true,
      entity,
      timestamp: entity.lastUpdated
    };
  }

  async createEntity(createData: EntityCreateData): Promise<DeviceEntity> {
    const entity: DeviceEntity = {
      id: createData.id || crypto.randomUUID(),
      type: createData.type,
      data: createData.data,
      createdAt: Date.now(),
      lastUpdated: Date.now()
    };

    this.entities.set(entity.id, entity);

    // Broadcast creation
    this.broadcastToConnections({
      type: 'ENTITY_CREATED',
      entity,
      timestamp: entity.createdAt
    });

    return entity;
  }

  async batchUpdateEntities(updates: EntityUpdate[]): Promise<BatchUpdateResult> {
    const results: EntityUpdateResult[] = [];

    for (const update of updates) {
      const result = await this.updateEntity(update);
      results.push(result);
    }

    return {
      success: results.every(r => r.success),
      results,
      count: results.length,
      timestamp: Date.now()
    };
  }

  async deleteEntity(entityId: string): Promise<DeleteResult> {
    if (!this.entities.has(entityId)) {
      return {
        success: false,
        error: `Entity ${entityId} not found`
      };
    }

    this.entities.delete(entityId);

    // Broadcast deletion
    this.broadcastToConnections({
      type: 'ENTITY_DELETED',
      entityId,
      timestamp: Date.now()
    });

    return {
      success: true,
      deletedEntity: entityId,
      timestamp: Date.now()
    };
  }

  async patchEntity(entityId: string, patchData: Partial<EntityData>): Promise<DeviceEntity> {
    const entity = this.entities.get(entityId);
    if (!entity) {
      throw new Error(`Entity ${entityId} not found`);
    }

    // Apply partial updates
    entity.data = { ...entity.data, ...patchData };
    entity.lastUpdated = Date.now();

    return entity;
  }

  async broadcast(message: any): Promise<BroadcastResult> {
    this.broadcastToConnections({
      type: 'BROADCAST',
      message,
      timestamp: Date.now()
    });

    return {
      success: true,
      deliveredTo: this.connections.size,
      timestamp: Date.now()
    };
  }

  addConnection(socket: WebSocket): void {
    this.connections.add(socket);
  }

  removeConnection(socket: WebSocket): void {
    this.connections.delete(socket);
  }

  broadcastToConnections(message: any): void {
    const messageString = JSON.stringify(message);

    this.connections.forEach(socket => {
      try {
        socket.send(messageString);
      } catch (error) {
        // Remove failed socket
        this.connections.delete(socket);
        console.warn('Failed to send message to connection:', error);
      }
    });
  }

  serialize(): string {
    return JSON.stringify({
      id: this.id,
      entities: Array.from(this.entities.entries()),
      config: this.config,
      lastUpdate: this.lastUpdate
    });
  }

  deserialize(data: string): void {
    const parsed = JSON.parse(data);
    this.id = parsed.id;
    this.entities = new Map(parsed.entities);
    this.config = parsed.config;
    this.lastUpdate = parsed.lastUpdate;
  }

  async cleanup(): Promise<void> {
    // Close all connections
    this.connections.forEach(socket => {
      try { socket.close(); } catch (error) {}
    });
    this.connections.clear();

    // Clear entities
    this.entities.clear();
  }
}
```

### 3. Connection Manager
```typescript
// connection-manager.ts
export class ConnectionManager {
  private connections: Map<string, DeviceConnection>;
  private metrics: ConnectionMetrics;

  constructor() {
    this.connections = new Map();
    this.metrics = new ConnectionMetrics();
  }

  registerDevice(deviceId: string): void {
    this.connections.set(deviceId, {
      deviceId,
      connections: new Set(),
      lastActivity: Date.now(),
      metrics: new DeviceConnectionMetrics()
    });
  }

  unregisterDevice(deviceId: string): void {
    this.connections.delete(deviceId);
  }

  addConnection(deviceId: string, socket: WebSocket): void {
    const device = this.connections.get(deviceId);
    if (device) {
      device.connections.add(socket);
      device.lastActivity = Date.now();
      device.metrics.recordConnection();
    }
  }

  removeConnection(deviceId: string, socket: WebSocket): void {
    const device = this.connections.get(deviceId);
    if (device) {
      device.connections.delete(socket);
      device.metrics.recordDisconnection();
    }
  }

  getActiveConnectionCount(): number {
    let total = 0;
    for (const device of this.connections.values()) {
      total += device.connections.size;
    }
    return total;
  }

  getLeastActiveDevices(count: number): string[] {
    const deviceList = Array.from(this.connections.entries());

    // Sort by activity (least active first)
    deviceList.sort((a, b) => {
      const aConnections = a[1].connections.size;
      const bConnections = b[1].connections.size;
      const aAge = Date.now() - a[1].lastActivity;
      const bAge = Date.now() - b[1].lastActivity;

      // Primary sort by connection count, then by age
      if (aConnections !== bConnections) {
        return aConnections - bConnections;
      }
      return aAge - bAge;
    });

    return deviceList.slice(0, count).map(([deviceId]) => deviceId);
  }

  broadcastToAll(message: any): void {
    const messageString = JSON.stringify(message);

    for (const device of this.connections.values()) {
      device.connections.forEach(socket => {
        try {
          socket.send(messageString);
        } catch (error) {
          device.connections.delete(socket);
          this.metrics.recordError();
        }
      });
    }
  }

  broadcastToDevices(deviceIds: string[], message: any): void {
    const messageString = JSON.stringify(message);

    for (const deviceId of deviceIds) {
      const device = this.connections.get(deviceId);
      if (device) {
        device.connections.forEach(socket => {
          try {
            socket.send(messageString);
          } catch (error) {
            device.connections.delete(socket);
            this.metrics.recordError();
          }
        });
      }
    }
  }

  getDeviceMetrics(deviceId: string): DeviceConnectionMetrics | null {
    const device = this.connections.get(deviceId);
    return device ? device.metrics : null;
  }

  getAllMetrics(): ConnectionMetrics {
    return this.metrics;
  }

  cleanupInactiveConnections(): number {
    let cleaned = 0;
    const now = Date.now();
    const timeout = 300000; // 5 minutes

    for (const [deviceId, device] of this.connections.entries()) {
      const toRemove: WebSocket[] = [];

      device.connections.forEach(socket => {
        // Check if connection is stale (no recent activity)
        const socketAge = now - (device.lastActivity || now);
        if (socketAge > timeout) {
          toRemove.push(socket);
        }
      });

      toRemove.forEach(socket => {
        device.connections.delete(socket);
        cleaned++;
      });
    }

    this.metrics.recordCleanup(cleaned);
    return cleaned;
  }
}

// Metrics tracking
class ConnectionMetrics {
  private totalConnections: number = 0;
  private totalDisconnections: number = 0;
  private errors: number = 0;
  private cleanupEvents: number = 0;
  private totalCleaned: number = 0;

  recordConnection(): void {
    this.totalConnections++;
  }

  recordDisconnection(): void {
    this.totalDisconnections++;
  }

  recordError(): void {
    this.errors++;
  }

  recordCleanup(cleaned: number): void {
    this.cleanupEvents++;
    this.totalCleaned += cleaned;
  }

  getMetrics(): ConnectionMetricsData {
    return {
      totalConnections: this.totalConnections,
      totalDisconnections: this.totalDisconnections,
      errors: this.errors,
      cleanupEvents: this.cleanupEvents,
      totalCleaned: this.totalCleaned,
      activeConnections: this.totalConnections - this.totalDisconnections
    };
  }
}

class DeviceConnectionMetrics {
  private connections: number = 0;
  private disconnections: number = 0;
  private messagesSent: number = 0;
  private messagesReceived: number = 0;
  private errors: number = 0;

  recordConnection(): void {
    this.connections++;
  }

  recordDisconnection(): void {
    this.disconnections++;
  }

  recordMessageSent(): void {
    this.messagesSent++;
  }

  recordMessageReceived(): void {
    this.messagesReceived++;
  }

  recordError(): void {
    this.errors++;
  }

  getMetrics(): DeviceConnectionMetricsData {
    return {
      connections: this.connections,
      disconnections: this.disconnections,
      messagesSent: this.messagesSent,
      messagesReceived: this.messagesReceived,
      errors: this.errors,
      netConnections: this.connections - this.disconnections
    };
  }
}
```

## Integration with BMAD Framework

### Durable Object Tasks

#### 1. Deploy High-Performance Durable Objects
```typescript
// deploy-durable-objects-task.ts
const deployDurableObjectsTask = {
  id: 'deploy-high-performance-durable-objects',
  name: 'Deploy High-Performance Durable Objects',
  description: 'Implement ultra-fast state management with Durable Objects',
  steps: [
    {
      step: 1,
      action: 'setup-durable-object-system',
      description: 'Create AdvancedDurableObjectSystem implementation',
      execute: async (context) => {
        // Implement the complete Durable Object system
        // Configure WebSocket handling and state management
      }
    },
    {
      step: 2,
      action: 'implement-hot-reload',
      description: 'Enable instant state updates without restarts',
      execute: async (context) => {
        // Implement hot-reload functionality through Durable Objects
        // Configure WebSocket broadcasting for real-time updates
      }
    },
    {
      step: 3,
      action: 'setup-scaling',
      description: 'Configure automatic scaling for device simulations',
      execute: async (context) => {
        // Implement intelligent scaling algorithms
        // Set up load balancing and resource management
      }
    },
    {
      step: 4,
      action: 'deploy-to-cloudflare',
      description: 'Deploy Durable Objects to Cloudflare Workers',
      execute: async (context) => {
        // Configure wrangler.toml for production deployment
        // Deploy and validate functionality
      }
    }
  ],
  successCriteria: [
    'State access time <1ms',
    'Hot-reload time <8ms',
    '10,000+ concurrent device support',
    '99.9%+ uptime'
  ],
  dependencies: ['setup-cloudflare-account']
};
```

#### 2. Optimize WebSocket Communication
```typescript
// optimize-websocket-task.ts
const optimizeWebSocketTask = {
  id: 'optimize-websocket-communication',
  name: 'Optimize WebSocket Communication',
  description: 'Enhance real-time communication performance',
  steps: [
    {
      step: 1,
      action: 'implement-binary-protocol',
      description: 'Add binary protocol support for reduced payload size',
      execute: async (context) => {
        // Implement MessagePack or Protocol Buffers for binary encoding
        // Optimize message serialization/deserialization
      }
    },
    {
      step: 2,
      action: 'add-compression',
      description: 'Implement message compression for large payloads',
      execute: async (context) => {
        // Add deflate/gzip compression for WebSocket messages
        // Configure adaptive compression based on message size
      }
    },
    {
      step: 3,
      action: 'optimize-broadcasting',
      description: 'Improve broadcast efficiency for multiple clients',
      execute: async (context) => {
        // Implement intelligent broadcasting strategies
        // Add message batching and prioritization
      }
    },
    {
      step: 4,
      action: 'add-heartbeat',
      description: 'Implement connection health monitoring',
      execute: async (context) => {
        // Add heartbeat mechanism for connection health
        // Implement automatic reconnection for dropped connections
      }
    }
  ],
  successCriteria: [
    'Message serialization time <1ms',
    'Compression ratio >60%',
    'Broadcast latency <2ms',
    'Connection recovery time <5s'
  ],
  dependencies: ['deploy-high-performance-durable-objects']
};
```

## Performance Monitoring

### 1. Durable Object Performance Dashboard
```typescript
// durable-object-dashboard.ts
export class DurableObjectDashboard {
  private env: Env;
  private metrics: DurableObjectMetrics;
  private alerts: AlertConfig[];

  constructor(env: Env) {
    this.env = env;
    this.metrics = new DurableObjectMetrics();
    this.alerts = this.initializeAlerts();
  }

  async updateMetrics(): Promise<void> {
    // Fetch metrics from all Durable Objects
    this.metrics = await this.fetchDurableObjectMetrics();
  }

  async checkAlerts(): Promise<Alert[]> {
    const alerts: Alert[] = [];

    for (const alertConfig of this.alerts) {
      if (this.triggerAlert(alertConfig)) {
        alerts.push({
          type: alertConfig.type,
          severity: alertConfig.severity,
          message: alertConfig.message(this.metrics),
          timestamp: Date.now(),
          config: alertConfig
        });
      }
    }

    return alerts;
  }

  generateReport(): PerformanceReport {
    return {
      timestamp: Date.now(),
      metrics: this.metrics,
      trends: this.calculateTrends(),
      alerts: this.getRecentAlerts(),
      recommendations: this.generateRecommendations(),
      status: this.calculateOverallStatus()
    };
  }

  private async fetchDurableObjectMetrics(): Promise<DurableObjectMetrics> {
    // Implement metrics collection from all Durable Objects
    return {
      totalDevices: 0,
      averageResponseTime: 0,
      cacheHitRatio: 0,
      memoryUsage: 0,
      connectionCount: 0,
      errorRate: 0
    };
  }
}
```

---

The Durable Object Specialist implements high-performance state management and real-time communication systems that replace complex custom architectures with simple, scalable, and globally consistent Durable Objects, achieving unprecedented performance while maintaining full functionality.