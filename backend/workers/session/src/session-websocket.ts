/**
 * Session WebSocket - Real-time session updates (Optimized v2.0)
 *
 * Handles WebSocket connections for live session updates with optimizations:
 * - Binary protocol support (MessagePack-like encoding)
 * - Message batching for efficient transmission
 * - Differential state updates (send only changes)
 * - Bandwidth usage tracking
 * - Connection pooling with reconnection strategies
 *
 * Protocol Version: 2.0
 * Backward Compatible: Yes (falls back to JSON v1.0)
 */

import type { Env } from './index';
import { createSessionD1 } from './session-d1';
import {
  ProtocolManager,
  MESSAGE_TYPES,
  BandwidthTracker,
  MESSAGE_TYPE_NAMES,
} from './binary-protocol';
import { ClientBatcherManager } from './message-batcher';
import { DeltaStateManager, MultiClientStateManager } from './delta-state';

// ============================================================================
// Type Definitions
// ============================================================================

interface WebSocketMessage {
  type: 'phase_change' | 'student_join' | 'student_leave' | 'attempt' | 'ping' | 'pong' | 'error' | 'handshake' | 'delta';
  data: any;
  timestamp: number;
  version?: number;
}

interface SessionClient {
  socket: WebSocket;
  sessionId: string;
  lastPing: number;
  protocolVersion: number;
  useBinary: boolean;
  supportsDelta: boolean;
  bandwidth: BandwidthTracker;
  stateManager: DeltaStateManager;
  messageQueue: Array<{ type: number; data?: unknown }>;
}

interface WebSocketOptimizations {
  binaryProtocol: boolean;
  messageBatching: boolean;
  deltaUpdates: boolean;
  compression: boolean;
}

// ============================================================================
// Configuration
// ============================================================================

const DEFAULT_OPTIMIZATIONS: WebSocketOptimizations = {
  binaryProtocol: true,
  messageBatching: true,
  deltaUpdates: true,
  compression: false, // Requires compression library
};

const BATCHER_CONFIG = {
  maxBatchSize: 50,
  maxBatchBytes: 16 * 1024,
  batchTimeout: 100, // ms
  flushOnFrame: true,
  priorities: {
    urgent: 100,
    high: 75,
    normal: 50,
    low: 25,
  },
};

// ============================================================================
// Active Connections (in production, use Durable Objects)
// ============================================================================

const activeConnections = new Map<string, Set<WebSocket>>();
const sessionClients = new Map<WebSocket, SessionClient>();
const batcherManager = new ClientBatcherManager(
  BATCHER_CONFIG,
  (clientId, messages) => {
    // Find the client and send batched messages
    for (const [ws, client] of sessionClients) {
      if (client.sessionId === clientId) {
        sendBatch(client, messages);
        break;
      }
    }
  }
);

// ============================================================================
// Protocol Manager
// ============================================================================

const protocolManager = new ProtocolManager({
  useBinary: true,
  compressionThreshold: 1024,
});

// ============================================================================
// Optimized Message Sending
// ============================================================================

/**
 * Send a message to a WebSocket client with protocol negotiation
 */
function sendMessage(
  client: SessionClient,
  type: number,
  data?: unknown,
  priority: 'urgent' | 'high' | 'normal' | 'low' = 'normal'
): void {
  const message = { type, data };

  // Track bandwidth (estimate before encoding)
  const estimatedSize = protocolManager.estimateSize(data ?? {});

  if (client.useBinary && DEFAULT_OPTIMIZATIONS.binaryProtocol) {
    // Use binary protocol
    if (DEFAULT_OPTIMIZATIONS.messageBatching && priority !== 'urgent') {
      // Add to batch for non-urgent messages
      batcherManager.add(client.sessionId, {
        type,
        data,
        priority,
      });
    } else {
      // Send immediately (urgent or batching disabled)
      const encoded = protocolManager.encode(type, data);
      sendRaw(client.socket, encoded, true);
      client.bandwidth.trackSent(
        encoded instanceof Uint8Array ? encoded.length : encoded.length,
        'binary'
      );
    }
  } else {
    // Fallback to JSON
    const jsonMessage = {
      type: MESSAGE_TYPE_NAMES[type] || `unknown_${type}`,
      data,
      timestamp: Date.now(),
    };
    const jsonStr = JSON.stringify(jsonMessage);
    sendRaw(client.socket, jsonStr, false);
    client.bandwidth.trackSent(jsonStr.length, 'json');
  }
}

/**
 * Send a batch of messages
 */
function sendBatch(client: SessionClient, messages: Array<{ type: number; data?: unknown }>): void {
  if (messages.length === 0) return;

  if (client.useBinary) {
    // Create batch message
    const batchData = {
      messages: messages.map(m => ({
        type: m.type,
        data: m.data,
      })),
    };

    const encoded = protocolManager.encode(MESSAGE_TYPES.BATCH, batchData);
    sendRaw(client.socket, encoded, true);
    client.bandwidth.trackSent(
      encoded instanceof Uint8Array ? encoded.length : encoded.length,
      'binary'
    );
  } else {
    // JSON batch
    const batchMessage = {
      type: 'batch',
      data: {
        messages: messages.map(m => ({
          type: MESSAGE_TYPE_NAMES[m.type] || `unknown_${m.type}`,
          data: m.data,
        })),
      },
      timestamp: Date.now(),
    };
    const jsonStr = JSON.stringify(batchMessage);
    sendRaw(client.socket, jsonStr, false);
    client.bandwidth.trackSent(jsonStr.length, 'json');
  }
}

/**
 * Send raw data to WebSocket
 */
function sendRaw(ws: WebSocket, data: Uint8Array | string, binary: boolean): void {
  if (ws.readyState !== WebSocket.OPEN) {
    return;
  }

  try {
    ws.send(data);
  } catch (error) {
    console.error('Error sending WebSocket message:', error);
  }
}

/**
 * Send delta update for state changes
 */
function sendDeltaUpdate(client: SessionClient, state: Record<string, unknown>): void {
  if (!client.supportsDelta || !DEFAULT_OPTIMIZATIONS.deltaUpdates) {
    // Send full state if delta not supported
    sendMessage(client, MESSAGE_TYPES.FULL_STATE, state);
    return;
  }

  const delta = client.stateManager.setState(state);
  if (delta) {
    sendMessage(client, MESSAGE_TYPES.DELTA_UPDATE, delta);
  }
}

// ============================================================================
// WebSocket Connection Handler
// ============================================================================

export function sessionWebSocket(ws: WebSocket, sessionId: string, env: Env): void {
  const d1 = createSessionD1(env.SESSION_DB);

  // Add to active connections
  if (!activeConnections.has(sessionId)) {
    activeConnections.set(sessionId, new Set());
  }
  activeConnections.get(sessionId)!.add(ws);

  // Create session client with optimizations
  const client: SessionClient = {
    socket: ws,
    sessionId,
    lastPing: Date.now(),
    protocolVersion: 1, // Default to v1
    useBinary: false,   // Will be upgraded via handshake
    supportsDelta: false,
    bandwidth: new BandwidthTracker(),
    stateManager: new DeltaStateManager({
      maxOperations: 100,
      compressionThreshold: 10,
      snapshotInterval: 50,
    }),
    messageQueue: [],
  };

  sessionClients.set(ws, client);

  console.log(`WebSocket connected for session: ${sessionId}`);

  // Send handshake to negotiate protocol
  sendHandshake(client);

  // Handle incoming messages
  ws.addEventListener('message', async (event) => {
    try {
      await handleMessage(client, event.data);
    } catch (error) {
      console.error('Error handling WebSocket message:', error);
      sendMessage(client, MESSAGE_TYPES.ERROR, {
        message: 'Failed to process message',
      });
    }
  });

  // Handle connection close
  ws.addEventListener('close', () => {
    handleDisconnect(client);
  });

  // Handle connection errors
  ws.addEventListener('error', (error) => {
    console.error(`WebSocket error for session ${sessionId}:`, error);
    handleDisconnect(client);
  });

  // Set up heartbeat with optimized interval
  setupHeartbeat(client);
}

/**
 * Handle incoming message from client
 */
async function handleMessage(client: SessionClient, data: string | ArrayBuffer): Promise<void> {
  client.bandwidth.trackReceived(
    data instanceof ArrayBuffer ? data.byteLength : data.length
  );

  let message: WebSocketMessage;

  // Try binary protocol first
  if (data instanceof ArrayBuffer) {
    try {
      const decoded = protocolManager.decode(new Uint8Array(data));
      message = {
        type: MESSAGE_TYPE_NAMES[decoded.type] || 'unknown',
        data: decoded.data,
        timestamp: decoded.timestamp,
        version: decoded.messageId,
      };
    } catch {
      // Fall back to JSON
      message = JSON.parse(new TextDecoder().decode(data));
    }
  } else {
    message = JSON.parse(data as string);
  }

  switch (message.type) {
    case 'handshake':
      handleHandshakeResponse(client, message.data);
      break;

    case 'ping':
      sendMessage(client, MESSAGE_TYPES.PONG, {
        timestamp: message.timestamp,
        serverTime: Date.now(),
      });
      break;

    case 'pong':
      client.lastPing = Date.now();
      break;

    case 'delta':
      // Client is sending a delta update
      if (message.data && client.stateManager) {
        client.stateManager.applyDelta(message.data);
      }
      break;

    case 'subscribe':
      // Subscribe to specific events (future enhancement)
      break;

    default:
      // Unknown message type - send error but don't disconnect
      sendMessage(client, MESSAGE_TYPES.ERROR, {
        message: `Unknown message type: ${message.type}`,
      });
  }
}

/**
 * Send initial handshake
 */
function sendHandshake(client: SessionClient): void {
  // Send JSON handshake first for compatibility
  const handshake = {
    type: 'handshake',
    data: {
      version: 2,
      minVersion: 1,
      capabilities: {
        binary: true,
        delta: true,
        compression: false,
        batchSize: BATCHER_CONFIG.maxBatchSize,
      },
      timestamp: Date.now(),
    },
  };

  try {
    client.socket.send(JSON.stringify(handshake));
  } catch (error) {
    console.error('Error sending handshake:', error);
  }
}

/**
 * Handle handshake response from client
 */
function handleHandshakeResponse(client: SessionClient, data: any): void {
  if (data && data.version) {
    client.protocolVersion = Math.min(data.version, 2);
    client.useBinary = data.capabilities?.binary === true;
    client.supportsDelta = data.capabilities?.delta === true;

    console.log(
      `Client upgraded to protocol v${client.protocolVersion}, ` +
      `binary: ${client.useBinary}, delta: ${client.supportsDelta}`
    );

    // Send confirmation
    sendMessage(client, MESSAGE_TYPES.HANDSHAKE, {
      version: client.protocolVersion,
      confirmed: true,
    });
  }
}

/**
 * Handle client disconnect
 */
function handleDisconnect(client: SessionClient): void {
  const { socket, sessionId } = client;

  // Remove from active connections
  const connections = activeConnections.get(sessionId);
  if (connections) {
    connections.delete(socket);
    if (connections.size === 0) {
      activeConnections.delete(sessionId);
    }
  }

  // Remove client
  sessionClients.delete(socket);

  // Log stats
  const stats = client.bandwidth.getStats();
  console.log(
    `WebSocket disconnected for session: ${sessionId}. ` +
    `Sent: ${stats.total.sent} bytes, Received: ${stats.total.received} bytes, ` +
    `Savings: ${stats.performance.savingsPercent.toFixed(1)}%`
  );

  // Flush any pending batched messages
  batcherManager.flush(sessionId);
}

/**
 * Set up optimized heartbeat
 */
function setupHeartbeat(client: SessionClient): void {
  // Dynamic heartbeat interval based on connection quality
  const interval = client.protocolVersion >= 2 ? 45000 : 30000; // 45s for v2, 30s for v1

  const timer = setInterval(() => {
    if (client.socket.readyState !== WebSocket.OPEN) {
      clearInterval(timer);
      return;
    }

    const now = Date.now();
    const timeSinceLastPing = now - client.lastPing;

    // Check for timeout (2x interval)
    if (timeSinceLastPing > interval * 2) {
      console.warn(`Client timeout for session ${client.sessionId}`);
      client.socket.close(1000, 'Ping timeout');
      clearInterval(timer);
      return;
    }

    // Send ping
    sendMessage(client, MESSAGE_TYPES.HEARTBEAT, {
      timestamp: now,
    });
  }, interval);
}

// ============================================================================
// Broadcast Functions
// ============================================================================

/**
 * Broadcast message to all clients in a session
 */
export function broadcastToSession(
  sessionId: string,
  messageType: keyof typeof MESSAGE_TYPES,
  data?: unknown,
  priority?: 'urgent' | 'high' | 'normal' | 'low'
): void {
  const connections = activeConnections.get(sessionId);
  if (!connections) return;

  const messageTypeNum = MESSAGE_TYPES[messageType];

  for (const ws of connections) {
    const client = sessionClients.get(ws);
    if (client && ws.readyState === WebSocket.OPEN) {
      sendMessage(client, messageTypeNum, data, priority);
    }
  }
}

/**
 * Notify phase change
 */
export function notifyPhaseChange(sessionId: string, phase: string): void {
  broadcastToSession(sessionId, 'PHASE_CHANGE', { phase }, 'high');
}

/**
 * Notify student joined
 */
export function notifyStudentJoined(sessionId: string, studentId: string): void {
  broadcastToSession(sessionId, 'STUDENT_JOIN', { studentId });
}

/**
 * Notify student left
 */
export function notifyStudentLeft(sessionId: string, studentId: string): void {
  broadcastToSession(sessionId, 'STUDENT_LEAVE', { studentId });
}

/**
 * Notify attempt result
 */
export function notifyAttempt(
  sessionId: string,
  studentId: string,
  success: boolean,
  qualityScore: number
): void {
  broadcastToSession(sessionId, 'ATTEMPT', {
    studentId,
    success,
    qualityScore,
  });
}

/**
 * Broadcast state update (with delta support)
 */
export function broadcastStateUpdate(sessionId: string, state: Record<string, unknown>): void {
  const connections = activeConnections.get(sessionId);
  if (!connections) return;

  for (const ws of connections) {
    const client = sessionClients.get(ws);
    if (client && ws.readyState === WebSocket.OPEN) {
      sendDeltaUpdate(client, state);
    }
  }
}

// ============================================================================
// Statistics and Monitoring
// ============================================================================

/**
 * Get bandwidth statistics for a session
 */
export function getSessionBandwidthStats(sessionId: string) {
  const connections = activeConnections.get(sessionId);
  if (!connections) return null;

  const stats = {
    total: {
      sent: 0,
      received: 0,
      messagesSent: 0,
      messagesReceived: 0,
    },
    clients: 0,
    averageSavings: 0,
  };

  let totalSavings = 0;

  for (const ws of connections) {
    const client = sessionClients.get(ws);
    if (client) {
      const clientStats = client.bandwidth.getStats();
      stats.total.sent += clientStats.total.sent;
      stats.total.received += clientStats.total.received;
      stats.total.messagesSent += clientStats.total.messagesSent;
      stats.total.messagesReceived += clientStats.total.messagesReceived;
      totalSavings += clientStats.performance.savingsPercent;
      stats.clients++;
    }
  }

  if (stats.clients > 0) {
    stats.averageSavings = totalSavings / stats.clients;
  }

  return stats;
}

/**
 * Get all session statistics
 */
export function getAllSessionStats(): Record<string, unknown> {
  const stats: Record<string, unknown> = {};

  for (const [sessionId, connections] of activeConnections) {
    stats[sessionId] = {
      clientCount: connections.size,
      bandwidth: getSessionBandwidthStats(sessionId),
      batching: batcherManager.getAllStats()[sessionId],
    };
  }

  return stats;
}

/**
 * Get batcher statistics
 */
export function getBatcherStats(): ReturnType<typeof batcherManager.getAggregatedStats> {
  return batcherManager.getAggregatedStats();
}
