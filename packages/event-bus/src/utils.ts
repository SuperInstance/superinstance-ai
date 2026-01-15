/**
 * Event Bus Utilities
 *
 * Utility functions for event creation, validation, and processing.
 *
 * @package @superinstance/event-bus
 */

import type {
  Event,
  BaseEvent,
  EventPriority,
  EventEnvelope,
  EventFilter,
  EventBusConfig,
} from './types.js';
import { DEFAULT_EVENT_BUS_CONFIG } from './types.js';

// ============================================================================
// Event Creation Utilities
// ============================================================================

/**
 * Generate a unique event ID
 */
export function generateEventId(): string {
  return `evt_${Date.now()}_${crypto.randomUUID().slice(0, 16)}`;
}

/**
 * Generate a correlation ID for event chains
 */
export function generateCorrelationId(): string {
  return `corr_${Date.now()}_${crypto.randomUUID().slice(0, 16)}`;
}

/**
 * Create a base event with common fields
 */
export function createBaseEvent(
  type: string,
  source: string,
  data: unknown,
  options?: {
    correlationId?: string;
    causationId?: string;
    priority?: EventPriority;
    ttl?: number;
    metadata?: Record<string, unknown>;
  }
): BaseEvent {
  return {
    id: generateEventId(),
    type,
    timestamp: Date.now(),
    source,
    correlationId: options?.correlationId || generateCorrelationId(),
    causationId: options?.causationId,
    metadata: options?.metadata,
  };
}

/**
 * Create a complete event
 */
export function createEvent<T = unknown>(
  type: string,
  source: string,
  data: T,
  options?: {
    correlationId?: string;
    causationId?: string;
    priority?: EventPriority;
    ttl?: number;
    maxRetries?: number;
    metadata?: Record<string, unknown>;
  }
): Event & { data: T } {
  const baseEvent = createBaseEvent(type, source, data, options);

  return {
    ...baseEvent,
    data,
    priority: options?.priority || 'normal',
    ttl: options?.ttl || DEFAULT_EVENT_BUS_CONFIG.defaultTtl,
    maxRetries: options?.maxRetries || DEFAULT_EVENT_BUS_CONFIG.maxRetries,
    retryCount: 0,
    deliveryStatus: 'pending',
  };
}

/**
 * Create an event envelope for transport
 */
export function createEventEnvelope(
  event: Event,
  options?: {
    sign?: boolean;
    compress?: boolean;
    encrypt?: boolean;
  }
): EventEnvelope {
  const envelope: EventEnvelope = {
    event,
    compressed: options?.compress,
    encrypted: options?.encrypt,
  };

  if (options?.sign) {
    envelope.signature = signEvent(event);
  }

  return envelope;
}

// ============================================================================
// Event Validation
// ============================================================================

/**
 * Validate event structure
 */
export function validateEvent(event: unknown): event is Event {
  if (!event || typeof event !== 'object') {
    return false;
  }

  const e = event as Partial<Event>;

  return (
    typeof e.id === 'string' &&
    typeof e.type === 'string' &&
    typeof e.timestamp === 'number' &&
    typeof e.source === 'string' &&
    e.data !== undefined &&
    typeof e.priority === 'string' &&
    typeof e.deliveryStatus === 'string'
  );
}

/**
 * Validate event size
 */
export function validateEventSize(
  event: Event,
  maxSize: number = DEFAULT_EVENT_BUS_CONFIG.maxEventSize
): boolean {
  const size = new TextEncoder().encode(JSON.stringify(event)).length;
  return size <= maxSize;
}

/**
 * Validate event TTL
 */
export function isEventExpired(event: Event): boolean {
  if (!event.ttl) return false;
  return Date.now() - event.timestamp > event.ttl;
}

// ============================================================================
// Event Filtering
// ============================================================================

/**
 * Test if an event matches a filter
 */
export async function eventMatchesFilter(
  event: Event,
  filter: EventFilter
): Promise<boolean> {
  // Type filter
  if (filter.types && filter.types.length > 0) {
    if (!filter.types.includes(event.type)) {
      return false;
    }
  }

  // Source filter
  if (filter.sources && filter.sources.length > 0) {
    if (!filter.sources.includes(event.source)) {
      return false;
    }
  }

  // Correlation ID filter
  if (filter.correlationIds && filter.correlationIds.length > 0) {
    if (!event.correlationId || !filter.correlationIds.includes(event.correlationId)) {
      return false;
    }
  }

  // Priority filter
  if (filter.priority && filter.priority.length > 0) {
    if (!filter.priority.includes(event.priority)) {
      return false;
    }
  }

  // Minimum priority filter
  if (filter.minPriority) {
    const priorityOrder = { low: 0, normal: 1, high: 2, critical: 3 };
    const eventPriority = priorityOrder[event.priority] || 0;
    const minPriority = priorityOrder[filter.minPriority] || 0;
    if (eventPriority < minPriority) {
      return false;
    }
  }

  // Custom filter
  if (filter.customFilter) {
    return await filter.customFilter(event);
  }

  return true;
}

/**
 * Filter events by multiple criteria
 */
export async function filterEvents(
  events: Event[],
  filter: EventFilter
): Promise<Event[]> {
  const filtered: Event[] = [];

  for (const event of events) {
    if (await eventMatchesFilter(event, filter)) {
      filtered.push(event);
    }
  }

  return filtered;
}

// ============================================================================
// Event Signing
// ============================================================================

/**
 * Sign an event with HMAC
 */
export function signEvent(event: Event, secret?: string): string {
  const payload = JSON.stringify({
    id: event.id,
    type: event.type,
    timestamp: event.timestamp,
  });

  // In a real implementation, use proper HMAC signing
  // This is a simplified version for demonstration
  const data = new TextEncoder().encode(payload);
  const hashBuffer = crypto.subtle.digestSync('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Verify event signature
 */
export function verifyEventSignature(event: Event, signature: string): boolean {
  const expectedSignature = signEvent(event);
  return signature === expectedSignature;
}

// ============================================================================
// Event Transformation
// ============================================================================

/**
 * Clone an event with updates
 */
export function cloneEvent(
  event: Event,
  updates?: Partial<Event>
): Event {
  return {
    ...event,
    ...updates,
    id: updates?.id || generateEventId(),
    timestamp: updates?.timestamp || Date.now(),
  };
}

/**
 * Create a derived event (causation)
 */
export function createDerivedEvent<T = unknown>(
  parentEvent: Event,
  type: string,
  source: string,
  data: T,
  options?: {
    priority?: EventPriority;
    ttl?: number;
    metadata?: Record<string, unknown>;
  }
): Event & { data: T } {
  return createEvent(type, source, data, {
    correlationId: parentEvent.correlationId,
    causationId: parentEvent.id,
    priority: options?.priority || parentEvent.priority,
    ttl: options?.ttl || parentEvent.ttl,
    metadata: {
      ...parentEvent.metadata,
      ...options?.metadata,
      parentEventId: parentEvent.id,
      parentEventType: parentEvent.type,
    },
  });
}

// ============================================================================
// Retry Logic
// ============================================================================

/**
 * Calculate retry delay with exponential backoff
 */
export function calculateRetryDelay(
  retryCount: number,
  baseDelay: number = DEFAULT_EVENT_BUS_CONFIG.retryDelay,
  multiplier: number = DEFAULT_EVENT_BUS_CONFIG.retryBackoffMultiplier
): number {
  return baseDelay * Math.pow(multiplier, retryCount);
}

/**
 * Check if event should be retried
 */
export function shouldRetryEvent(event: Event): boolean {
  return (
    event.deliveryStatus === 'failed' &&
    (event.retryCount || 0) < (event.maxRetries || DEFAULT_EVENT_BUS_CONFIG.maxRetries)
  );
}

/**
 * Check if event should be dead lettered
 */
export function shouldDeadLetterEvent(event: Event): boolean {
  return (
    event.deliveryStatus === 'failed' &&
    (event.retryCount || 0) >= (event.maxRetries || DEFAULT_EVENT_BUS_CONFIG.maxRetries)
  );
}

// ============================================================================
// Event Utilities
// ============================================================================

/**
 * Get event age in milliseconds
 */
export function getEventAge(event: Event): number {
  return Date.now() - event.timestamp;
}

/**
 * Format event for logging
 */
export function formatEventForLogging(event: Event): string {
  return JSON.stringify({
    id: event.id,
    type: event.type,
    source: event.source,
    timestamp: new Date(event.timestamp).toISOString(),
    priority: event.priority,
    status: event.deliveryStatus,
    correlationId: event.correlationId,
    causationId: event.causationId,
    hasData: event.data !== undefined,
  });
}

/**
 * Create event batch key
 */
export function createEventBatchKey(partition: string, batchId: number): string {
  return `batch:${partition}:${batchId}`;
}

/**
 * Parse event type into category and action
 */
export function parseEventType(type: string): { category: string; action: string } {
  const parts = type.split('.');
  if (parts.length < 2) {
    return { category: 'unknown', action: type };
  }

  return {
    category: parts[0],
    action: parts.slice(1).join('.'),
  };
}

/**
 * Check if event is a system event
 */
export function isSystemEvent(event: Event): boolean {
  return event.type.startsWith('system.');
}

/**
 * Check if event is a session event
 */
export function isSessionEvent(event: Event): boolean {
  return event.type.startsWith('session.');
}

/**
 * Check if event is an agent event
 */
export function isAgentEvent(event: Event): boolean {
  return event.type.startsWith('agent.');
}

/**
 * Check if event is a Godot event
 */
export function isGodotEvent(event: Event): boolean {
  return event.type.startsWith('godot.');
}

/**
 * Check if event is a tracing event
 */
export function isTracingEvent(event: Event): boolean {
  return event.type.startsWith('trace.');
}

/**
 * Check if event is a collaboration event
 */
export function isCollaborationEvent(event: Event): boolean {
  return event.type.startsWith('collab.');
}

/**
 * Check if event is an asset event
 */
export function isAssetEvent(event: Event): boolean {
  return event.type.startsWith('asset.');
}
