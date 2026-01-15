/**
 * Event Bus Type Definitions
 *
 * Core types for event-driven architecture using Cloudflare Durable Objects.
 * Supports async event processing, pub/sub patterns, and event replay.
 *
 * @package @superinstance/event-bus
 */

// ============================================================================
// Core Event Types
// ============================================================================

/**
 * Base event interface that all events must extend
 */
export interface BaseEvent {
  id: string;
  type: string;
  timestamp: number;
  source: string;
  correlationId?: string;
  causationId?: string;
  metadata?: Record<string, unknown>;
}

/**
 * Event delivery status
 */
export type EventDeliveryStatus =
  | 'pending'
  | 'delivered'
  | 'failed'
  | 'retrying'
  | 'dead_lettered';

/**
 * Event priority for ordering
 */
export type EventPriority = 'low' | 'normal' | 'high' | 'critical';

/**
 * Complete event with delivery tracking
 */
export interface Event extends BaseEvent {
  data: unknown;
  priority: EventPriority;
  ttl?: number; // Time to live in milliseconds
  retryCount?: number;
  maxRetries?: number;
  deliveryStatus: EventDeliveryStatus;
  deliveredAt?: number;
  failedAt?: number;
  error?: string;
}

/**
 * Event envelope for transport
 */
export interface EventEnvelope {
  event: Event;
  signature?: string; // For event validation
  compressed?: boolean;
  encrypted?: boolean;
}

// ============================================================================
// Event Categories
// ============================================================================

/**
 * System events - infrastructure and platform events
 */
export interface SystemEvent extends BaseEvent {
  type: 'system.started' | 'system.stopped' | 'system.error' | 'system.maintenance';
  data: {
    service: string;
    version: string;
    environment: string;
    details?: Record<string, unknown>;
  };
}

/**
 * Session events - user session lifecycle
 */
export interface SessionEvent extends BaseEvent {
  type:
    | 'session.created'
    | 'session.started'
    | 'session.updated'
    | 'session.ended'
    | 'session.expired';
  data: {
    sessionId: string;
    userId?: string;
    projectId?: string;
    startTime?: number;
    endTime?: number;
    metadata?: Record<string, unknown>;
  };
}

/**
 * Agent events - AI agent actions and state changes
 */
export interface AgentEvent extends BaseEvent {
  type:
    | 'agent.started'
    | 'agent.completed'
    | 'agent.failed'
    | 'agent.thinking'
    | 'agent.waiting';
  data: {
    agentId: string;
    agentType: string;
    sessionId: string;
    action: string;
    status: 'running' | 'completed' | 'failed' | 'idle';
    progress?: number;
    result?: unknown;
    error?: string;
  };
}

/**
 * Godot events - game engine integration
 */
export interface GodotEvent extends BaseEvent {
  type:
    | 'godot.scene.changed'
    | 'godot.scene.reloaded'
    | 'godot.node.created'
    | 'godot.node.updated'
    | 'godot.node.deleted'
    | 'godot.script.generated'
    | 'godot.hot_reload';
  data: {
    scenePath?: string;
    nodePath?: string;
    scriptPath?: string;
    changes?: {
      before?: unknown;
      after?: unknown;
      diff?: string;
    };
    reloadResult?: {
      success: boolean;
      duration: number;
      error?: string;
    };
  };
}

/**
 * Tracing events - action tracking and debugging
 */
export interface TracingEvent extends BaseEvent {
  type:
    | 'trace.started'
    | 'trace.completed'
    | 'trace.failed'
    | 'trace.rollback'
    | 'trace.exported';
  data: {
    traceId: string;
    sessionId: string;
    actionType: string;
    agentType: string;
    description: string;
    filePath?: string;
    command?: string;
    duration?: number;
    metadata?: Record<string, unknown>;
  };
}

/**
 * Collaboration events - multi-user real-time collaboration
 */
export interface CollaborationEvent extends BaseEvent {
  type:
    | 'collab.user_joined'
    | 'collab.user_left'
    | 'collab.cursor_moved'
    | 'collab.selection_changed'
    | 'collab.document_edited'
    | 'collab.presence_updated';
  data: {
    sessionId: string;
    userId: string;
    userName: string;
    cursor?: {
      line: number;
      column: number;
      file: string;
    };
    selection?: {
      start: { line: number; column: number };
      end: { line: number; column: number };
      file: string;
    };
    documentChange?: {
      file: string;
      operations: Array<{
        type: 'insert' | 'delete' | 'replace';
        position: number;
        length?: number;
        content?: string;
      }>;
    };
    presence?: {
      status: 'online' | 'away' | 'busy';
      lastSeen: number;
    };
  };
}

/**
 * Asset events - asset generation and management
 */
export interface AssetEvent extends BaseEvent {
  type:
    | 'asset.generated'
    | 'asset.uploaded'
    | 'asset.deleted'
    | 'asset.transformed';
  data: {
    assetId: string;
    assetType: '2d' | '3d' | 'audio' | 'texture' | 'model';
    format: string;
    size: number;
    url: string;
    metadata?: Record<string, unknown>;
    generationParams?: Record<string, unknown>;
  };
}

/**
 * Union type of all supported events
 */
export type SupportedEvent =
  | SystemEvent
  | SessionEvent
  | AgentEvent
  | GodotEvent
  | TracingEvent
  | CollaborationEvent
  | AssetEvent;

// ============================================================================
// Subscription Types
// ============================================================================

/**
 * Event subscription filter
 */
export interface EventFilter {
  types?: string[];
  sources?: string[];
  correlationIds?: string[];
  priority?: EventPriority[];
  minPriority?: EventPriority;
  customFilter?: (event: Event) => boolean | Promise<boolean>;
}

/**
 * Event subscription configuration
 */
export interface Subscription {
  id: string;
  subscriberId: string;
  filter: EventFilter;
  createdAt: number;
  lastEventReceived?: number;
  eventCount: number;
  status: 'active' | 'paused' | 'unsubscribed';
}

/**
 * Event delivery confirmation
 */
export interface EventDelivery {
  eventId: string;
  subscriptionId: string;
  status: EventDeliveryStatus;
  attempts: number;
  lastAttemptAt?: number;
  deliveredAt?: number;
  nextRetryAt?: number;
  error?: string;
}

// ============================================================================
// Event Bus Configuration
// ============================================================================

/**
 * Event bus configuration
 */
export interface EventBusConfig {
  // Event retention
  defaultTtl: number;
  maxEventSize: number;
  maxRetries: number;
  retryDelay: number;
  retryBackoffMultiplier: number;

  // Dead letter queue
  deadLetterEnabled: boolean;
  deadLetterRetention: number;

  // Event replay
  replayEnabled: boolean;
  replayRetentionDays: number;

  // Performance
  maxConcurrentHandlers: number;
  batchSize: number;
  batchTimeout: number;

  // Monitoring
  metricsEnabled: boolean;
  tracingEnabled: boolean;
}

/**
 * Default event bus configuration
 */
export const DEFAULT_EVENT_BUS_CONFIG: EventBusConfig = {
  defaultTtl: 24 * 60 * 60 * 1000, // 24 hours
  maxEventSize: 1024 * 1024, // 1MB
  maxRetries: 3,
  retryDelay: 1000, // 1 second
  retryBackoffMultiplier: 2,

  deadLetterEnabled: true,
  deadLetterRetention: 7 * 24 * 60 * 60 * 1000, // 7 days

  replayEnabled: true,
  replayRetentionDays: 30,

  maxConcurrentHandlers: 100,
  batchSize: 100,
  batchTimeout: 100, // 100ms

  metricsEnabled: true,
  tracingEnabled: true,
};

// ============================================================================
// Event Handler Types
// ============================================================================

/**
 * Event handler function
 */
export type EventHandler<T = unknown> = (
  event: Event & { data: T }
) => Promise<void> | void;

/**
 * Event handler with error handling
 */
export interface EventHandlerWithMiddleware<T = unknown> {
  handler: EventHandler<T>;
  middleware?: EventMiddleware[];
  onError?: (error: Error, event: Event) => Promise<void> | void;
}

/**
 * Event middleware function
 */
export type EventMiddleware = (
  event: Event,
  next: () => Promise<void>
) => Promise<void>;

// ============================================================================
// Event Store Types
// ============================================================================

/**
 * Event query parameters
 */
export interface EventQuery {
  types?: string[];
  sources?: string[];
  correlationId?: string;
  causationId?: string;
  startTime?: number;
  endTime?: number;
  limit?: number;
  offset?: number;
  includeDeadLetter?: boolean;
}

/**
 * Event store statistics
 */
export interface EventStoreStats {
  totalEvents: number;
  eventsByType: Record<string, number>;
  eventsBySource: Record<string, number>;
  deadLetterCount: number;
  oldestEvent?: number;
  newestEvent?: number;
}

// ============================================================================
// Aggregated Types
// ============================================================================

/**
 * All event-related exports
 */
export type {
  BaseEvent,
  Event,
  EventEnvelope,
  EventDeliveryStatus,
  EventPriority,
  EventFilter,
  Subscription,
  EventDelivery,
  EventBusConfig,
  EventHandler,
  EventHandlerWithMiddleware,
  EventMiddleware,
  EventQuery,
  EventStoreStats,
  SupportedEvent,
  SystemEvent,
  SessionEvent,
  AgentEvent,
  GodotEvent,
  TracingEvent,
  CollaborationEvent,
  AssetEvent,
};
