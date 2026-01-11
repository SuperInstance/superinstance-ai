/**
 * Connection Pool with Reconnection Strategy
 *
 * Manages WebSocket connection pools with exponential backoff reconnection,
 * connection health monitoring, and automatic failover.
 *
 * Features:
 * - Connection pooling with max connections per target
 * - Exponential backoff with jitter for reconnections
 * - Connection health monitoring and automatic cleanup
 * - Priority-based connection queue
 * - Graceful degradation under load
 */

// ============================================================================
// Type Definitions
// ============================================================================

export interface ConnectionConfig {
  url: string;
  protocols?: string | string[];
  maxConnections: number;
  maxReconnectAttempts: number;
  baseReconnectDelay: number;     // Initial delay in ms
  maxReconnectDelay: number;       // Max delay in ms
  reconnectBackoffFactor: number;  // Multiplier for exponential backoff
  heartbeatInterval: number;        // Heartbeat ping interval
  heartbeatTimeout: number;         // Time before considering connection dead
  connectionTimeout: number;        // Time to establish connection
}

export interface PooledConnection {
  id: string;
  ws: WebSocket;
  state: ConnectionState;
  createdAt: number;
  lastUsedAt: number;
  reconnectAttempts: number;
  lastHeartbeat: number;
  messageQueue: Array<{ data: string | ArrayBuffer; binary: boolean }>;
}

export type ConnectionState =
  | 'connecting'
  | 'connected'
  | 'disconnecting'
  | 'disconnected'
  | 'reconnecting'
  | 'error';

export interface ReconnectStrategy {
  getCurrentDelay(): number;
  recordSuccess(): void;
  recordFailure(): void;
  reset(): void;
}

// ============================================================================
// Reconnection Strategies
// ============================================================================

/**
 * Exponential backoff with jitter strategy
 */
export class ExponentialBackoff implements ReconnectStrategy {
  private attempts: number = 0;
  private readonly baseDelay: number;
  private readonly maxDelay: number;
  private readonly backoffFactor: number;
  private readonly jitter: boolean;

  constructor(
    baseDelay: number = 1000,
    maxDelay: number = 30000,
    backoffFactor: number = 2,
    jitter: boolean = true
  ) {
    this.baseDelay = baseDelay;
    this.maxDelay = maxDelay;
    this.backoffFactor = backoffFactor;
    this.jitter = jitter;
  }

  getCurrentDelay(): number {
    let delay = Math.min(
      this.baseDelay * Math.pow(this.backoffFactor, this.attempts),
      this.maxDelay
    );

    // Add jitter to prevent thundering herd
    if (this.jitter) {
      delay = delay * (0.5 + Math.random() * 0.5);
    }

    return Math.round(delay);
  }

  recordSuccess(): void {
    this.attempts = 0;
  }

  recordFailure(): void {
    this.attempts++;
  }

  reset(): void {
    this.attempts = 0;
  }

  getAttempts(): number {
    return this.attempts;
  }
}

/**
 * Linear backoff strategy
 */
export class LinearBackoff implements ReconnectStrategy {
  private attempts: number = 0;
  private readonly baseDelay: number;
  private readonly maxDelay: number;
  private readonly increment: number;

  constructor(
    baseDelay: number = 1000,
    maxDelay: number = 10000,
    increment: number = 1000
  ) {
    this.baseDelay = baseDelay;
    this.maxDelay = maxDelay;
    this.increment = increment;
  }

  getCurrentDelay(): number {
    const delay = Math.min(
      this.baseDelay + (this.attempts * this.increment),
      this.maxDelay
    );
    return delay;
  }

  recordSuccess(): void {
    this.attempts = 0;
  }

  recordFailure(): void {
    this.attempts++;
  }

  reset(): void {
    this.attempts = 0;
  }
}

/**
 * Fixed delay strategy
 */
export class FixedBackoff implements ReconnectStrategy {
  private readonly delay: number;

  constructor(delay: number = 2000) {
    this.delay = delay;
  }

  getCurrentDelay(): number {
    return this.delay;
  }

  recordSuccess(): void {
    // No-op for fixed delay
  }

  recordFailure(): void {
    // No-op for fixed delay
  }

  reset(): void {
    // No-op for fixed delay
  }
}

/**
 * Adaptive backoff based on success rate
 */
export class AdaptiveBackoff implements ReconnectStrategy {
  private attempts: number = 0;
  private successes: number = 0;
  private failures: number = 0;
  private readonly baseDelay: number = 1000;
  private readonly maxDelay: number = 30000;
  private readonly windowSize: number = 10;
  private history: boolean[] = [];

  getCurrentDelay(): number {
    const successRate = this.getSuccessRate();

    // Adjust delay based on success rate
    let multiplier = 1;
    if (successRate < 0.3) {
      multiplier = 3; // Network is unstable, back off more
    } else if (successRate < 0.6) {
      multiplier = 2;
    } else if (successRate > 0.9) {
      multiplier = 0.5; // Network is stable, recover faster
    }

    let delay = Math.min(
      this.baseDelay * Math.pow(2, this.attempts) * multiplier,
      this.maxDelay
    );

    // Add jitter
    delay = delay * (0.5 + Math.random() * 0.5);

    return Math.round(delay);
  }

  recordSuccess(): void {
    this.attempts = 0;
    this.successes++;
    this.recordHistory(true);
  }

  recordFailure(): void {
    this.attempts++;
    this.failures++;
    this.recordHistory(false);
  }

  reset(): void {
    this.attempts = 0;
    this.history = [];
  }

  private recordHistory(success: boolean): void {
    this.history.push(success);
    if (this.history.length > this.windowSize) {
      this.history.shift();
    }
  }

  private getSuccessRate(): number {
    if (this.history.length === 0) {
      return 0.5; // Default to 50%
    }
    const successes = this.history.filter(s => s).length;
    return successes / this.history.length;
  }
}

// ============================================================================
// Connection Pool
// ============================================================================

export class ConnectionPool {
  private connections: Map<string, PooledConnection[]> = new Map();
  private config: ConnectionConfig;
  private reconnectStrategies: Map<string, ReconnectStrategy> = new Map();
  private heartbeatTimers: Map<string, ReturnType<typeof setInterval>> = new Map();
  private reconnectTimers: Map<string, ReturnType<typeof setTimeout>> = new Map();
  private stats = {
    totalConnections: 0,
    activeConnections: 0,
    failedConnections: 0,
    reconnections: 0,
    messagesSent: 0,
    messagesReceived: 0,
  };

  constructor(config: Partial<ConnectionConfig> = {}) {
    this.config = {
      url: '',
      maxConnections: 5,
      maxReconnectAttempts: 10,
      baseReconnectDelay: 1000,
      maxReconnectDelay: 30000,
      reconnectBackoffFactor: 2,
      heartbeatInterval: 30000,
      heartbeatTimeout: 60000,
      connectionTimeout: 10000,
      ...config,
    };
  }

  /**
   * Acquire a connection from the pool
   */
  async acquire(identifier?: string): Promise<PooledConnection> {
    const key = identifier || this.config.url;

    // Get or create connection pool for this key
    let pool = this.connections.get(key);
    if (!pool) {
      pool = [];
      this.connections.set(key, pool);
    }

    // Try to find an available connected connection
    for (const conn of pool) {
      if (conn.state === 'connected' && this.isHealthy(conn)) {
        conn.lastUsedAt = Date.now();
        return conn;
      }
    }

    // No available connection, create a new one if under limit
    if (pool.length < this.config.maxConnections) {
      return await this.createConnection(key);
    }

    // Pool is full, wait for a connection to become available
    return await this.waitForAvailable(key);
  }

  /**
   * Release a connection back to the pool
   */
  release(connection: PooledConnection): void {
    connection.lastUsedAt = Date.now();

    // If connection is in error state, remove it
    if (connection.state === 'error' || connection.state === 'disconnected') {
      this.removeConnection(connection);
    }
  }

  /**
   * Create a new connection
   */
  private async createConnection(key: string): Promise<PooledConnection> {
    const pool = this.connections.get(key)!;

    const conn: PooledConnection = {
      id: this.generateId(),
      ws: this.createWebSocket(),
      state: 'connecting',
      createdAt: Date.now(),
      lastUsedAt: Date.now(),
      reconnectAttempts: 0,
      lastHeartbeat: Date.now(),
      messageQueue: [],
    };

    pool.push(conn);
    this.stats.totalConnections++;

    // Set up reconnection strategy
    if (!this.reconnectStrategies.has(key)) {
      this.reconnectStrategies.set(key, new ExponentialBackoff(
        this.config.baseReconnectDelay,
        this.config.maxReconnectDelay,
        this.config.reconnectBackoffFactor
      ));
    }

    // Wait for connection to open
    await this.waitForConnection(conn);

    return conn;
  }

  /**
   * Create a WebSocket
   */
  private createWebSocket(): WebSocket {
    const ws = new WebSocket(this.config.url, this.config.protocols);
    ws.binaryType = 'arraybuffer';
    return ws;
  }

  /**
   * Wait for WebSocket to connect
   */
  private waitForConnection(conn: PooledConnection): Promise<void> {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        conn.state = 'error';
        this.stats.failedConnections++;
        reject(new Error('Connection timeout'));
      }, this.config.connectionTimeout);

      conn.ws.addEventListener('open', () => {
        clearTimeout(timeout);
        conn.state = 'connected';
        this.stats.activeConnections++;
        this.startHeartbeat(conn);
        this.flushQueue(conn);
        resolve();
      });

      conn.ws.addEventListener('error', (error) => {
        clearTimeout(timeout);
        conn.state = 'error';
        this.stats.failedConnections++;
        this.scheduleReconnect(conn);
        reject(error);
      });

      conn.ws.addEventListener('close', () => {
        conn.state = 'disconnected';
        this.stats.activeConnections--;
        this.stopHeartbeat(conn);
        this.scheduleReconnect(conn);
      });
    });
  }

  /**
   * Check if a connection is healthy
   */
  private isHealthy(conn: PooledConnection): boolean {
    return (
      conn.state === 'connected' &&
      Date.now() - conn.lastHeartbeat < this.config.heartbeatTimeout
    );
  }

  /**
   * Start heartbeat for a connection
   */
  private startHeartbeat(conn: PooledConnection): void {
    const timer = setInterval(() => {
      if (conn.ws.readyState === WebSocket.OPEN) {
        try {
          // Send ping
          conn.ws.send(JSON.stringify({ type: 'ping', timestamp: Date.now() }));
          conn.lastHeartbeat = Date.now();
        } catch {
          // Connection might be dead
          this.handleConnectionFailure(conn);
        }
      } else {
        this.handleConnectionFailure(conn);
      }
    }, this.config.heartbeatInterval);

    this.heartbeatTimers.set(conn.id, timer);
  }

  /**
   * Stop heartbeat for a connection
   */
  private stopHeartbeat(conn: PooledConnection): void {
    const timer = this.heartbeatTimers.get(conn.id);
    if (timer) {
      clearInterval(timer);
      this.heartbeatTimers.delete(conn.id);
    }
  }

  /**
   * Handle connection failure
   */
  private handleConnectionFailure(conn: PooledConnection): void {
    conn.state = 'error';
    this.stopHeartbeat(conn);
    this.scheduleReconnect(conn);
  }

  /**
   * Schedule reconnection attempt
   */
  private scheduleReconnect(conn: PooledConnection): void {
    const key = this.getConnectionKey(conn);
    const strategy = this.reconnectStrategies.get(key);

    if (!strategy) return;

    // Check if we've exceeded max attempts
    if (conn.reconnectAttempts >= this.config.maxReconnectAttempts) {
      console.error(`Max reconnection attempts reached for ${key}`);
      this.removeConnection(conn);
      return;
    }

    conn.reconnectAttempts++;
    conn.state = 'reconnecting';
    strategy.recordFailure();

    const delay = strategy.getCurrentDelay();

    const timer = setTimeout(async () => {
      try {
        // Close old socket
        if (conn.ws.readyState === WebSocket.OPEN) {
          conn.ws.close();
        }

        // Create new socket
        conn.ws = this.createWebSocket();
        await this.waitForConnection(conn);

        // Success!
        strategy.recordSuccess();
        conn.reconnectAttempts = 0;
        this.stats.reconnections++;
      } catch (error) {
        // Retry again
        this.scheduleReconnect(conn);
      }
    }, delay);

    this.reconnectTimers.set(conn.id, timer);
  }

  /**
   * Remove a connection from the pool
   */
  private removeConnection(conn: PooledConnection): void {
    this.stopHeartbeat(conn);

    const timer = this.reconnectTimers.get(conn.id);
    if (timer) {
      clearTimeout(timer);
      this.reconnectTimers.delete(conn.id);
    }

    const key = this.getConnectionKey(conn);
    const pool = this.connections.get(key);
    if (pool) {
      const index = pool.indexOf(conn);
      if (index !== -1) {
        pool.splice(index, 1);
      }
    }

    if (conn.ws.readyState === WebSocket.OPEN) {
      conn.ws.close();
    }
  }

  /**
   * Wait for an available connection
   */
  private async waitForAvailable(key: string): Promise<PooledConnection> {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Connection wait timeout'));
      }, this.config.connectionTimeout);

      const checkInterval = setInterval(() => {
        const pool = this.connections.get(key);
        if (pool) {
          for (const conn of pool) {
            if (conn.state === 'connected' && this.isHealthy(conn)) {
              clearInterval(checkInterval);
              clearTimeout(timeout);
              conn.lastUsedAt = Date.now();
              resolve(conn);
              return;
            }
          }
        }
      }, 100);
    });
  }

  /**
   * Flush queued messages
   */
  private flushQueue(conn: PooledConnection): void {
    if (conn.messageQueue.length === 0) return;

    for (const msg of conn.messageQueue) {
      if (conn.ws.readyState === WebSocket.OPEN) {
        try {
          conn.ws.send(msg.data);
          this.stats.messagesSent++;
        } catch (error) {
          console.error('Failed to send queued message:', error);
        }
      }
    }

    conn.messageQueue = [];
  }

  /**
   * Send a message through a connection
   */
  send(conn: PooledConnection, data: string | ArrayBuffer, binary = false): boolean {
    if (conn.ws.readyState !== WebSocket.OPEN) {
      // Queue for later
      conn.messageQueue.push({ data, binary });
      return false;
    }

    try {
      conn.ws.send(data);
      this.stats.messagesSent++;
      return true;
    } catch (error) {
      console.error('Send error:', error);
      conn.messageQueue.push({ data, binary });
      return false;
    }
  }

  /**
   * Get connection key
   */
  private getConnectionKey(conn: PooledConnection): string {
    for (const [key, pool] of this.connections) {
      if (pool.includes(conn)) {
        return key;
      }
    }
    return '';
  }

  /**
   * Generate a unique ID
   */
  private generateId(): string {
    return `conn_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
  }

  /**
   * Get statistics
   */
  getStats() {
    return {
      ...this.stats,
      poolCount: this.connections.size,
      avgConnectionsPerPool: this.connections.size > 0
        ? Array.from(this.connections.values()).reduce((sum, pool) => sum + pool.length, 0) / this.connections.size
        : 0,
    };
  }

  /**
   * Close all connections
   */
  closeAll(): void {
    for (const pool of this.connections.values()) {
      for (const conn of pool) {
        this.removeConnection(conn);
      }
    }
    this.connections.clear();
  }

  /**
   * Get a connection by ID
   */
  getConnectionById(id: string): PooledConnection | undefined {
    for (const pool of this.connections.values()) {
      for (const conn of pool) {
        if (conn.id === id) {
          return conn;
        }
      }
    }
    return undefined;
  }
}

// ============================================================================
// Connection Pool Manager (Singleton)
// ============================================================================

class ConnectionPoolManager {
  private pools: Map<string, ConnectionPool> = new Map();

  getPool(key: string, config?: Partial<ConnectionConfig>): ConnectionPool {
    let pool = this.pools.get(key);
    if (!pool) {
      pool = new ConnectionPool(config);
      this.pools.set(key, pool);
    }
    return pool;
  }

  removePool(key: string): void {
    const pool = this.pools.get(key);
    if (pool) {
      pool.closeAll();
      this.pools.delete(key);
    }
  }

  getAllStats(): Record<string, ReturnType<ConnectionPool['getStats']>> {
    const stats: Record<string, ReturnType<ConnectionPool['getStats']>> = {};

    for (const [key, pool] of this.pools) {
      stats[key] = pool.getStats();
    }

    return stats;
  }

  closeAll(): void {
    for (const pool of this.pools.values()) {
      pool.closeAll();
    }
    this.pools.clear();
  }
}

export const connectionPoolManager = new ConnectionPoolManager();
