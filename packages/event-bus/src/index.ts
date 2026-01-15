/**
 * Event Bus - Event-Driven Architecture for Cloudflare Durable Objects
 *
 * Main export point for the event bus package.
 *
 * @package @superinstance/event-bus
 */

// ============================================================================
// Type Exports
// ============================================================================

export type {
  // Core Event Types
  BaseEvent,
  Event,
  EventEnvelope,
  EventDeliveryStatus,
  EventPriority,

  // Event Categories
  SystemEvent,
  SessionEvent,
  AgentEvent,
  GodotEvent,
  TracingEvent,
  CollaborationEvent,
  AssetEvent,
  SupportedEvent,

  // Subscription Types
  EventFilter,
  Subscription,
  EventDelivery,

  // Configuration
  EventBusConfig,

  // Handler Types
  EventHandler,
  EventHandlerWithMiddleware,
  EventMiddleware,

  // Query Types
  EventQuery,
  EventStoreStats,
} from './types.js';

export { DEFAULT_EVENT_BUS_CONFIG } from './types.js';

// ============================================================================
// Utility Exports
// ============================================================================

export {
  // Event Creation
  generateEventId,
  generateCorrelationId,
  createBaseEvent,
  createEvent,
  createEventEnvelope,
  createDerivedEvent,
  cloneEvent,

  // Event Validation
  validateEvent,
  validateEventSize,
  isEventExpired,

  // Event Filtering
  eventMatchesFilter,
  filterEvents,

  // Event Signing
  signEvent,
  verifyEventSignature,

  // Retry Logic
  calculateRetryDelay,
  shouldRetryEvent,
  shouldDeadLetterEvent,

  // Event Utilities
  getEventAge,
  formatEventForLogging,
  createEventBatchKey,
  parseEventType,

  // Event Type Checks
  isSystemEvent,
  isSessionEvent,
  isAgentEvent,
  isGodotEvent,
  isTracingEvent,
  isCollaborationEvent,
  isAssetEvent,
} from './utils.js';

// ============================================================================
// Durable Object Export
// ============================================================================

export { EventBusDurableObject } from './durable-object.js';
export type { Env } from './durable-object.js';

// ============================================================================
// Event Emitter Export
// ============================================================================

export {
  EventEmitter,
  createEventEmitter,
} from './emitter.js';

export type {
  EventEmitterConfig,
} from './emitter.js';

// ============================================================================
// Version
// ============================================================================

export const VERSION = '1.0.0';
