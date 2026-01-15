/**
 * Event Bus Durable Object
 *
 * Cloudflare Durable Object implementation for event-driven architecture.
 * Provides stateful event storage, pub/sub, and real-time delivery.
 *
 * @package @superinstance/event-bus
 */

import type {
  Event,
  EventFilter,
  EventEnvelope,
  Subscription,
  EventDelivery,
  EventBusConfig,
  EventQuery,
  EventStoreStats,
  EventHandler,
} from './types.js';
import { DEFAULT_EVENT_BUS_CONFIG } from './types.js';
import {
  validateEvent,
  eventMatchesFilter,
  calculateRetryDelay,
  shouldRetryEvent,
  shouldDeadLetterEvent,
  generateEventId,
} from './utils.js';

// ============================================================================
// Environment Types
// ============================================================================

export interface Env {
  EVENT_BUS: DurableObjectNamespace;
}

// ============================================================================
// Event Bus Durable Object
// ============================================================================

/**
 * Main Event Bus Durable Object
 *
 * Manages event storage, subscriptions, and delivery.
 */
export class EventBusDurableObject extends DurableObject {
  private state: DurableObjectState;
  private env: Env;
  private sessions: Map<WebSocket, { subscriberId: string; subscriptions: Set<string> }>;
  private config: EventBusConfig;

  constructor(state: DurableObjectState, env: Env) {
    super(state);
    this.state = state;
    this.env = env;
    this.sessions = new Map();
    this.config = DEFAULT_EVENT_BUS_CONFIG;

    // Initialize from storage
    this.initialize();
  }

  /**
   * Initialize from durable storage
   */
  private async initialize(): Promise<void> {
    // Load config from storage if exists
    const storedConfig = await this.state.storage.get<EventBusConfig>('config');
    if (storedConfig) {
      this.config = storedConfig;
    } else {
      await this.state.storage.put('config', this.config);
    }
  }

  /**
   * Handle incoming fetch requests
   */
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;

    try {
      switch (true) {
        // Event publishing
        case path === '/publish':
          return this.handlePublish(request);

        // Event subscription
        case path === '/subscribe':
          return this.handleSubscribe(request);

        // Event querying
        case path === '/query':
          return this.handleQuery(request);

        // Event replay
        case path === '/replay':
          return this.handleReplay(request);

        // Statistics
        case path === '/stats':
          return this.handleStats(request);

        // WebSocket upgrade
        case path.startsWith('/ws'):
          return this.handleWebSocketUpgrade(request);

        // Health check
        case path === '/health':
          return this.handleHealth();

        default:
          return new Response('Not Found', { status: 404 });
      }
    } catch (error) {
      return Response.json(
        {
          error: 'Internal Server Error',
          message: error instanceof Error ? error.message : String(error),
        },
        { status: 500 }
      );
    }
  }

  // ============================================================================
  // Event Publishing
  // ============================================================================

  /**
   * Handle event publishing
   */
  private async handlePublish(request: Request): Promise<Response> {
    const envelope = (await request.json()) as EventEnvelope;

    if (!envelope.event || !validateEvent(envelope.event)) {
      return Response.json({ error: 'Invalid event' }, { status: 400 });
    }

    const event = envelope.event;

    // Store event
    await this.state.storage.put(`event:${event.id}`, event);

    // Update statistics
    await this.incrementStat(`events:${event.type}`);
    await this.incrementStat(`events:${event.source}`);

    // Deliver to subscribers
    await this.deliverEvent(event);

    return Response.json({
      success: true,
      eventId: event.id,
      timestamp: event.timestamp,
    });
  }

  /**
   * Publish an event
   */
  async publish(event: Event): Promise<void> {
    // Store event
    await this.state.storage.put(`event:${event.id}`, event);

    // Update statistics
    await this.incrementStat(`events:${event.type}`);
    await this.incrementStat(`events:${event.source}`);

    // Deliver to subscribers
    await this.deliverEvent(event);
  }

  /**
   * Publish multiple events in batch
   */
  async publishBatch(events: Event[]): Promise<void> {
    const transaction = [];
    for (const event of events) {
      transaction.push(['put', `event:${event.id}`, event]);
      transaction.push(['increment', `events:${event.type}`, 1]);
      transaction.push(['increment', `events:${event.source}`, 1]);
    }
    await this.state.storage.transaction(transaction as any);

    // Deliver events
    for (const event of events) {
      await this.deliverEvent(event);
    }
  }

  // ============================================================================
  // Event Subscription
  // ============================================================================

  /**
   * Handle subscription request
   */
  private async handleSubscribe(request: Request): Promise<Response> {
    const body = await request.json();
    const { subscriberId, filter } = body as {
      subscriberId: string;
      filter: EventFilter;
    };

    if (!subscriberId || !filter) {
      return Response.json({ error: 'Missing subscriberId or filter' }, { status: 400 });
    }

    const subscription: Subscription = {
      id: generateEventId(),
      subscriberId,
      filter,
      createdAt: Date.now(),
      eventCount: 0,
      status: 'active',
    };

    await this.state.storage.put(`subscription:${subscription.id}`, subscription);
    await this.state.storage.put(`subscriber:${subscriberId}:${subscription.id}`, subscription.id);

    return Response.json({
      success: true,
      subscription,
    });
  }

  /**
   * Unsubscribe from events
   */
  async unsubscribe(subscriptionId: string): Promise<void> {
    const subscription = await this.state.storage.get<Subscription>(`subscription:${subscriptionId}`);
    if (subscription) {
      subscription.status = 'unsubscribed';
      await this.state.storage.put(`subscription:${subscriptionId}`, subscription);
      await this.state.storage.delete(`subscriber:${subscription.subscriberId}:${subscriptionId}`);
    }
  }

  // ============================================================================
  // Event Delivery
  // ============================================================================

  /**
   * Deliver event to matching subscribers
   */
  private async deliverEvent(event: Event): Promise<void> {
    const subscriptions = await this.getMatchingSubscriptions(event);

    for (const subscription of subscriptions) {
      try {
        await this.deliverToSubscription(event, subscription);
      } catch (error) {
        console.error(`Failed to deliver event ${event.id} to subscription ${subscription.id}:`, error);
        await this.handleDeliveryFailure(event, subscription, error);
      }
    }
  }

  /**
   * Get subscriptions matching an event
   */
  private async getMatchingSubscriptions(event: Event): Promise<Subscription[]> {
    const subscriptions: Subscription[] = [];
    const keys = await this.state.storage.list({ prefix: 'subscription:' });

    for (const key of keys.keys) {
      const subscription = await this.state.storage.get<Subscription>(key.name);
      if (subscription && subscription.status === 'active') {
        const matches = await eventMatchesFilter(event, subscription.filter);
        if (matches) {
          subscriptions.push(subscription);
        }
      }
    }

    return subscriptions;
  }

  /**
   * Deliver event to a specific subscription
   */
  private async deliverToSubscription(event: Event, subscription: Subscription): Promise<void> {
    // Update subscription stats
    subscription.eventCount++;
    subscription.lastEventReceived = Date.now();
    await this.state.storage.put(`subscription:${subscription.id}`, subscription);

    // Create delivery record
    const delivery: EventDelivery = {
      eventId: event.id,
      subscriptionId: subscription.id,
      status: 'delivered',
      attempts: 1,
      deliveredAt: Date.now(),
    };
    await this.state.storage.put(`delivery:${event.id}:${subscription.id}`, delivery);

    // Send to WebSocket subscribers
    for (const [ws, session] of this.sessions) {
      if (session.subscriberId === subscription.subscriberId) {
        ws.send(JSON.stringify({ type: 'event', event }));
      }
    }
  }

  /**
   * Handle delivery failure
   */
  private async handleDeliveryFailure(event: Event, subscription: Subscription, error: unknown): Promise<void> {
    const delivery: EventDelivery = {
      eventId: event.id,
      subscriptionId: subscription.id,
      status: 'failed',
      attempts: (event.retryCount || 0) + 1,
      lastAttemptAt: Date.now(),
      error: error instanceof Error ? error.message : String(error),
    };

    await this.state.storage.put(`delivery:${event.id}:${subscription.id}`, delivery);

    // Check if should retry
    if (shouldRetryEvent(event)) {
      delivery.status = 'retrying';
      const delay = calculateRetryDelay(event.retryCount || 0);
      delivery.nextRetryAt = Date.now() + delay;

      // Schedule retry
      this.state.setAlarm(delay, async () => {
        await this.deliverToSubscription(event, subscription);
      });
    } else if (shouldDeadLetterEvent(event)) {
      delivery.status = 'dead_lettered';
      await this.state.storage.put(`dead_letter:${event.id}`, event);
    }

    await this.state.storage.put(`delivery:${event.id}:${subscription.id}`, delivery);
  }

  // ============================================================================
  // Event Querying
  // ============================================================================

  /**
   * Handle event query request
   */
  private async handleQuery(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const query: EventQuery = {
      types: url.searchParams.get('types')?.split(','),
      sources: url.searchParams.get('sources')?.split(','),
      correlationId: url.searchParams.get('correlationId') || undefined,
      causationId: url.searchParams.get('causationId') || undefined,
      startTime: url.searchParams.get('startTime') ? parseInt(url.searchParams.get('startTime')!) : undefined,
      endTime: url.searchParams.get('endTime') ? parseInt(url.searchParams.get('endTime')!) : undefined,
      limit: url.searchParams.get('limit') ? parseInt(url.searchParams.get('limit')!) : undefined,
      offset: url.searchParams.get('offset') ? parseInt(url.searchParams.get('offset')!) : undefined,
      includeDeadLetter: url.searchParams.get('includeDeadLetter') === 'true',
    };

    const events = await this.queryEvents(query);

    return Response.json({
      success: true,
      events,
      count: events.length,
    });
  }

  /**
   * Query events from storage
   */
  async queryEvents(query: EventQuery): Promise<Event[]> {
    const events: Event[] = [];
    const prefix = query.includeDeadLetter ? undefined : 'event:';
    const limit = query.limit || 100;
    let offset = query.offset || 0;
    let count = 0;

    const keys = await this.state.storage.list({ prefix, limit: limit + offset });

    for (const key of keys.keys) {
      if (offset > 0) {
        offset--;
        continue;
      }

      const event = await this.state.storage.get<Event>(key.name);
      if (!event) continue;

      // Apply filters
      if (query.types && !query.types.includes(event.type)) continue;
      if (query.sources && !query.sources.includes(event.source)) continue;
      if (query.correlationId && event.correlationId !== query.correlationId) continue;
      if (query.causationId && event.causationId !== query.causationId) continue;
      if (query.startTime && event.timestamp < query.startTime) continue;
      if (query.endTime && event.timestamp > query.endTime) continue;

      events.push(event);
      count++;

      if (count >= limit) break;
    }

    return events;
  }

  // ============================================================================
  // Event Replay
  // ============================================================================

  /**
   * Handle event replay request
   */
  private async handleReplay(request: Request): Promise<Response> {
    const body = await request.json();
    const { subscriptionId, startTime, endTime, types } = body as {
      subscriptionId?: string;
      startTime?: number;
      endTime?: number;
      types?: string[];
    };

    const subscription = subscriptionId
      ? await this.state.storage.get<Subscription>(`subscription:${subscriptionId}`)
      : null;

    const query: EventQuery = {
      types,
      startTime,
      endTime,
    };

    const events = await this.queryEvents(query);

    let replayedCount = 0;
    for (const event of events) {
      if (subscription) {
        if (await eventMatchesFilter(event, subscription.filter)) {
          await this.deliverToSubscription(event, subscription);
          replayedCount++;
        }
      }
    }

    return Response.json({
      success: true,
      replayedCount,
      totalEvents: events.length,
    });
  }

  // ============================================================================
  // Statistics
  // ============================================================================

  /**
   * Handle statistics request
   */
  private async handleStats(): Promise<Response> {
    const stats = await this.getStats();
    return Response.json(stats);
  }

  /**
   * Get event store statistics
   */
  async getStats(): Promise<EventStoreStats> {
    const eventKeys = await this.state.storage.list({ prefix: 'event:' });
    const deadLetterKeys = await this.state.storage.list({ prefix: 'dead_letter:' });

    const eventsByType: Record<string, number> = {};
    const eventsBySource: Record<string, number> = {};

    for (const key of eventKeys.keys) {
      const event = await this.state.storage.get<Event>(key.name);
      if (event) {
        eventsByType[event.type] = (eventsByType[event.type] || 0) + 1;
        eventsBySource[event.source] = (eventsBySource[event.source] || 0) + 1;
      }
    }

    return {
      totalEvents: eventKeys.keys.length,
      eventsByType,
      eventsBySource,
      deadLetterCount: deadLetterKeys.keys.length,
    };
  }

  /**
   * Increment a statistic counter
   */
  private async incrementStat(key: string): Promise<void> {
    // Note: This is a simplified implementation
    // In production, you'd want more sophisticated counter handling
    const current = (await this.state.storage.get<number>(key)) || 0;
    await this.state.storage.put(key, current + 1);
  }

  // ============================================================================
  // WebSocket Support
  // ============================================================================

  /**
   * Handle WebSocket upgrade
   */
  private handleWebSocketUpgrade(request: Request): Response {
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);

    server.accept();

    const subscriberId = crypto.randomUUID();
    this.sessions.set(server, { subscriberId, subscriptions: new Set() });

    server.addEventListener('message', async (event) => {
      try {
        const message = JSON.parse(event.data as string);

        switch (message.type) {
          case 'subscribe':
            await this.handleSubscribeFromWebSocket(server, subscriberId, message.filter);
            break;
          case 'unsubscribe':
            await this.handleUnsubscribeFromWebSocket(server, message.subscriptionId);
            break;
          case 'ping':
            server.send(JSON.stringify({ type: 'pong' }));
            break;
        }
      } catch (error) {
        server.send(JSON.stringify({ type: 'error', message: 'Invalid message' }));
      }
    });

    server.addEventListener('close', () => {
      this.sessions.delete(server);
    });

    return new Response(null, { status: 101, webSocket: client });
  }

  /**
   * Handle subscription from WebSocket
   */
  private async handleSubscribeFromWebSocket(
    ws: WebSocket,
    subscriberId: string,
    filter: EventFilter
  ): Promise<void> {
    const subscription: Subscription = {
      id: generateEventId(),
      subscriberId,
      filter,
      createdAt: Date.now(),
      eventCount: 0,
      status: 'active',
    };

    await this.state.storage.put(`subscription:${subscription.id}`, subscription);

    const session = this.sessions.get(ws);
    if (session) {
      session.subscriptions.add(subscription.id);
    }

    ws.send(JSON.stringify({ type: 'subscribed', subscription }));
  }

  /**
   * Handle unsubscribe from WebSocket
   */
  private async handleUnsubscribeFromWebSocket(ws: WebSocket, subscriptionId: string): Promise<void> {
    await this.unsubscribe(subscriptionId);

    const session = this.sessions.get(ws);
    if (session) {
      session.subscriptions.delete(subscriptionId);
    }

    ws.send(JSON.stringify({ type: 'unsubscribed', subscriptionId }));
  }

  // ============================================================================
  // Health Check
  // ============================================================================

  /**
   * Handle health check
   */
  private handleHealth(): Response {
    return Response.json({
      status: 'healthy',
      timestamp: Date.now(),
      sessions: this.sessions.size,
    });
  }

  // ============================================================================
  // Alarm Handler
  // ============================================================================

  /**
   * Handle scheduled alarms (retries, etc.)
   */
  async alarm(): Promise<void> {
    // Check for failed events that need retry
    const deliveryKeys = await this.state.storage.list({ prefix: 'delivery:' });

    for (const key of deliveryKeys.keys) {
      const delivery = await this.state.storage.get<EventDelivery>(key.name);
      if (delivery && delivery.status === 'retrying') {
        if (delivery.nextRetryAt && delivery.nextRetryAt <= Date.now()) {
          const event = await this.state.storage.get<Event>(`event:${delivery.eventId}`);
          const subscription = await this.state.storage.get<Subscription>(
            `subscription:${delivery.subscriptionId}`
          );

          if (event && subscription) {
            await this.deliverToSubscription(event, subscription);
          }
        }
      }
    }
  }
}
