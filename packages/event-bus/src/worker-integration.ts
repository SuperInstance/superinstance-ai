/**
 * Worker Integration Examples
 *
 * Examples showing how to integrate the event bus with existing workers.
 * Converts synchronous calls to async event-driven communication.
 *
 * @package @superinstance/event-bus
 */

import { EventEmitter, createEventEmitter, createEvent } from './index.js';
import type { Event, EventHandler } from './types.js';

// ============================================================================
// Session Worker Integration
// ============================================================================

/**
 * Convert session worker to event-driven architecture
 *
 * Before: Direct HTTP calls between workers
 * After: Async event publishing and subscription
 */
export class SessionEventWorker {
  private eventEmitter: EventEmitter;

  constructor(eventBusUrl: string) {
    this.eventEmitter = createEventEmitter({
      eventBusUrl,
      enableTracing: true,
    });
  }

  /**
   * Initialize event subscriptions
   */
  async initialize(): Promise<void> {
    await this.eventEmitter.connect();

    // Subscribe to session-related events
    await this.eventEmitter.subscribeToTypes(
      ['session.created', 'session.started', 'session.ended'],
      this.handleSessionEvent.bind(this)
    );

    // Subscribe to agent events that affect sessions
    await this.eventEmitter.subscribeToTypes(
      ['agent.started', 'agent.completed'],
      this.handleAgentEvent.bind(this)
    );
  }

  /**
   * Handle session events
   */
  private async handleSessionEvent(event: Event): Promise<void> {
    const { type, data } = event;

    switch (type) {
      case 'session.created':
        await this.onSessionCreated(data as any);
        break;
      case 'session.started':
        await this.onSessionStarted(data as any);
        break;
      case 'session.ended':
        await this.onSessionEnded(data as any);
        break;
    }
  }

  /**
   * Handle agent events that affect sessions
   */
  private async handleAgentEvent(event: Event): Promise<void> {
    const { type, data } = event as any;

    // Update session when agent completes
    if (type === 'agent.completed') {
      await this.publishSessionUpdate(data.sessionId, {
        lastActivity: Date.now(),
        agentCompleted: data.action,
      });
    }
  }

  /**
   * Publish session created event (async replacement for direct call)
   */
  async publishSessionCreated(sessionData: {
    sessionId: string;
    userId?: string;
    projectId?: string;
  }): Promise<void> {
    await this.eventEmitter.publish(
      'session.created',
      'session-worker',
      sessionData,
      { priority: 'high' }
    );
  }

  /**
   * Publish session update event
   */
  async publishSessionUpdate(sessionId: string, updates: Record<string, unknown>): Promise<void> {
    await this.eventEmitter.publish(
      'session.updated',
      'session-worker',
      { sessionId, updates },
      { priority: 'normal' }
    );
  }

  /**
   * Session lifecycle handlers
   */
  private async onSessionCreated(data: any): Promise<void> {
    console.log('[SessionWorker] Session created:', data.sessionId);
    // Initialize session storage, caching, etc.
  }

  private async onSessionStarted(data: any): Promise<void> {
    console.log('[SessionWorker] Session started:', data.sessionId);
    // Activate session, start tracking, etc.
  }

  private async onSessionEnded(data: any): Promise<void> {
    console.log('[SessionWorker] Session ended:', data.sessionId);
    // Cleanup, persist final state, etc.
  }
}

// ============================================================================
// Tracing Worker Integration
// ============================================================================

/**
 * Convert tracing worker to event-driven architecture
 *
 * Before: Synchronous trace logging
 * After: Async event publishing with automatic correlation
 */
export class TracingEventWorker {
  private eventEmitter: EventEmitter;
  private activeCorrelations: Map<string, string> = new Map();

  constructor(eventBusUrl: string) {
    this.eventEmitter = createEventEmitter({
      eventBusUrl,
      enableTracing: true,
    });
  }

  /**
   * Initialize event subscriptions
   */
  async initialize(): Promise<void> {
    await this.eventEmitter.connect();

    // Subscribe to all agent events for tracing
    await this.eventEmitter.subscribeToTypes(
      [
        'agent.started',
        'agent.completed',
        'agent.failed',
        'agent.thinking',
        'agent.waiting',
      ],
      this.handleAgentTrace.bind(this)
    );

    // Subscribe to Godot events for scene changes
    await this.eventEmitter.subscribeToTypes(
      [
        'godot.scene.changed',
        'godot.scene.reloaded',
        'godot.hot_reload',
      ],
      this.handleGodotTrace.bind(this)
    );
  }

  /**
   * Start a trace with correlation tracking
   */
  async startTrace(params: {
    sessionId: string;
    projectId?: string;
    userId?: string;
    actionType: string;
    agentType: string;
    description: string;
  }): Promise<string> {
    const correlationId = `trace_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;

    // Store correlation for this trace
    this.activeCorrelations.set(params.sessionId, correlationId);

    // Publish trace started event
    await this.eventEmitter.publish(
      'trace.started',
      'tracing-worker',
      {
        traceId: correlationId,
        sessionId: params.sessionId,
        projectId: params.projectId,
        userId: params.userId,
        actionType: params.actionType,
        agentType: params.agentType,
        description: params.description,
        startTime: Date.now(),
      },
      { correlationId }
    );

    return correlationId;
  }

  /**
   * Complete a trace
   */
  async completeTrace(traceId: string, result: {
    success: boolean;
    duration: number;
    output?: unknown;
    error?: string;
  }): Promise<void> {
    await this.eventEmitter.publish(
      'trace.completed',
      'tracing-worker',
      {
        traceId,
        ...result,
        completedAt: Date.now(),
      },
      { correlationId: traceId }
    );
  }

  /**
   * Handle agent trace events
   */
  private async handleAgentTrace(event: Event): Promise<void> {
    const { type, correlationId, data } = event as any;

    // Automatically trace all agent events
    if (correlationId) {
      await this.eventEmitter.publish(
        `trace.${type.split('.')[1]}`,
        'tracing-worker',
        {
          traceId: correlationId,
          ...data,
          timestamp: Date.now(),
        },
        { correlationId }
      );
    }
  }

  /**
   * Handle Godot trace events
   */
  private async handleGodotTrace(event: Event): Promise<void> {
    const { type, data } = event as any;

    // Trace Godot events with their own correlation
    await this.eventEmitter.publish(
      `trace.${type.replace('godot.', '')}`,
      'tracing-worker',
      {
        ...data,
        timestamp: Date.now(),
        source: 'godot',
      }
    );
  }
}

// ============================================================================
// Godot Integration Worker
// ============================================================================

/**
 * Convert Godot integration to event-driven architecture
 *
 * Before: Direct WebSocket to Godot with synchronous responses
 * After: Async event publishing with scene change notifications
 */
export class GodotEventWorker {
  private eventEmitter: EventEmitter;
  private sceneSubscriptions: Map<string, Set<string>> = new Map();

  constructor(eventBusUrl: string) {
    this.eventEmitter = createEventEmitter({
      eventBusUrl,
      enableTracing: true,
    });
  }

  /**
   * Initialize event subscriptions
   */
  async initialize(): Promise<void> {
    await this.eventEmitter.connect();

    // Subscribe to agent events that trigger Godot changes
    await this.eventEmitter.subscribeToTypes(
      ['agent.completed', 'asset.generated'],
      this.handleAgentCompletion.bind(this)
    );

    // Subscribe to collaboration events
    await this.eventEmitter.subscribeToTypes(
      [
        'collab.document_edited',
        'collab.user_joined',
        'collab.user_left',
      ],
      this.handleCollaborationEvent.bind(this)
    );
  }

  /**
   * Publish scene change event (async replacement for direct notification)
   */
  async publishSceneChange(change: {
    scenePath: string;
    changes: Array<{
      type: 'node_created' | 'node_updated' | 'node_deleted' | 'script_changed';
      path: string;
      data?: unknown;
    }>;
    correlationId?: string;
  }): Promise<void> {
    await this.eventEmitter.publish(
      'godot.scene.changed',
      'godot-worker',
      {
        scenePath: change.scenePath,
        changes: change.changes,
        timestamp: Date.now(),
      },
      {
        correlationId: change.correlationId,
        priority: 'high',
      }
    );
  }

  /**
   * Publish hot reload event
   */
  async publishHotReload(scenePath: string, result: {
    success: boolean;
    duration: number;
    error?: string;
  }): Promise<void> {
    await this.eventEmitter.publish(
      'godot.hot_reload',
      'godot-worker',
      {
        scenePath,
        ...result,
        timestamp: Date.now(),
      },
      { priority: 'critical' }
    );
  }

  /**
   * Publish script generation event
   */
  async publishScriptGenerated(params: {
    scriptPath: string;
    content: string;
    language: 'gdscript';
    correlationId?: string;
  }): Promise<void> {
    await this.eventEmitter.publish(
      'godot.script.generated',
      'godot-worker',
      {
        scriptPath: params.scriptPath,
        content: params.content,
        language: params.language,
        timestamp: Date.now(),
      },
      {
        correlationId: params.correlationId,
        priority: 'high',
      }
    );
  }

  /**
   * Handle agent completion that may trigger Godot changes
   */
  private async handleAgentCompletion(event: Event): Promise<void> {
    const { type, data } = event as any;

    // If agent generated a scene or script, notify Godot
    if (data.file_path && data.file_path.endsWith('.tscn')) {
      await this.publishSceneChange({
        scenePath: data.file_path,
        changes: [{
          type: 'node_updated',
          path: data.file_path,
          data: data.after_state,
        }],
        correlationId: event.correlationId,
      });
    }

    // If agent generated a script
    if (type === 'agent.completed' && data.action === 'generate_script') {
      await this.publishScriptGenerated({
        scriptPath: data.file_path,
        content: data.after_state,
        language: 'gdscript',
        correlationId: event.correlationId,
      });
    }
  }

  /**
   * Handle collaboration events
   */
  private async handleCollaborationEvent(event: Event): Promise<void> {
    const { type, data } = event as any;

    // Notify connected users of changes
    if (type === 'collab.document_edited') {
      await this.publishSceneChange({
        scenePath: data.documentChange?.file,
        changes: data.documentChange?.operations || [],
      });
    }
  }
}

// ============================================================================
// Agent Director Integration
// ============================================================================

/**
 * Convert agent director to event-driven architecture
 *
 * Before: Direct orchestration with synchronous calls
 * After: Async event publishing with state tracking
 */
export class AgentDirectorEventWorker {
  private eventEmitter: EventEmitter;
  private activeAgents: Map<string, Set<string>> = new Map();

  constructor(eventBusUrl: string) {
    this.eventEmitter = createEventEmitter({
      eventBusUrl,
      enableTracing: true,
    });
  }

  /**
   * Initialize event subscriptions
   */
  async initialize(): Promise<void> {
    await this.eventEmitter.connect();

    // Subscribe to trace events for agent monitoring
    await this.eventEmitter.subscribeToTypes(
      ['trace.started', 'trace.completed', 'trace.failed'],
      this.handleTraceEvent.bind(this)
    );

    // Subscribe to system events
    await this.eventEmitter.subscribeToTypes(
      ['system.started', 'system.error'],
      this.handleSystemEvent.bind(this)
    );
  }

  /**
   * Publish agent started event
   */
  async publishAgentStarted(params: {
    agentId: string;
    agentType: string;
    sessionId: string;
    action: string;
    correlationId?: string;
  }): Promise<void> {
    await this.eventEmitter.publish(
      'agent.started',
      'agent-director',
      {
        agentId: params.agentId,
        agentType: params.agentType,
        sessionId: params.sessionId,
        action: params.action,
        status: 'running',
        startTime: Date.now(),
      },
      {
        correlationId: params.correlationId,
        priority: 'normal',
      }
    );

    // Track active agent
    if (!this.activeAgents.has(params.sessionId)) {
      this.activeAgents.set(params.sessionId, new Set());
    }
    this.activeAgents.get(params.sessionId)!.add(params.agentId);
  }

  /**
   * Publish agent completed event
   */
  async publishAgentCompleted(params: {
    agentId: string;
    sessionId: string;
    result: unknown;
    duration: number;
    correlationId?: string;
  }): Promise<void> {
    await this.eventEmitter.publish(
      'agent.completed',
      'agent-director',
      {
        agentId: params.agentId,
        sessionId: params.sessionId,
        status: 'completed',
        result: params.result,
        duration: params.duration,
        completedAt: Date.now(),
      },
      {
        correlationId: params.correlationId,
        priority: 'normal',
      }
    );

    // Remove from active agents
    const agents = this.activeAgents.get(params.sessionId);
    if (agents) {
      agents.delete(params.agentId);
    }
  }

  /**
   * Publish agent failed event
   */
  async publishAgentFailed(params: {
    agentId: string;
    sessionId: string;
    error: string;
    correlationId?: string;
  }): Promise<void> {
    await this.eventEmitter.publish(
      'agent.failed',
      'agent-director',
      {
        agentId: params.agentId,
        sessionId: params.sessionId,
        status: 'failed',
        error: params.error,
        failedAt: Date.now(),
      },
      {
        correlationId: params.correlationId,
        priority: 'high',
      }
    );

    // Remove from active agents
    const agents = this.activeAgents.get(params.sessionId);
    if (agents) {
      agents.delete(params.agentId);
    }
  }

  /**
   * Handle trace events for monitoring
   */
  private async handleTraceEvent(event: Event): Promise<void> {
    const { type, data } = event as any;

    // Monitor agent performance via traces
    if (type === 'trace.failed') {
      console.error('[AgentDirector] Trace failed:', data.traceId);
      // Could trigger agent restart or escalation
    }
  }

  /**
   * Handle system events
   */
  private async handleSystemEvent(event: Event): Promise<void> {
    const { type, data } = event as any;

    if (type === 'system.error') {
      console.error('[AgentDirector] System error:', data.details);
      // Could trigger system-wide alert or recovery
    }
  }

  /**
   * Get active agents for a session
   */
  getActiveAgents(sessionId: string): string[] {
    return Array.from(this.activeAgents.get(sessionId) || []);
  }
}

// ============================================================================
// Collaboration Worker Integration
// ============================================================================

/**
 * Convert collaboration worker to event-driven architecture
 *
 * Before: Direct WebSocket connections with state management
 * After: Async event publishing with presence tracking
 */
export class CollaborationEventWorker {
  private eventEmitter: EventEmitter;
  userPresence: Map<string, {
    userId: string;
    userName: string;
    status: 'online' | 'away' | 'busy';
    lastSeen: number;
  }> = new Map();

  constructor(eventBusUrl: string) {
    this.eventEmitter = createEventEmitter({
      eventBusUrl,
      enableTracing: true,
    });
  }

  /**
   * Initialize event subscriptions
   */
  async initialize(): Promise<void> {
    await this.eventEmitter.connect();

    // Subscribe to all collaboration events
    await this.eventEmitter.subscribeToTypes(
      [
        'collab.user_joined',
        'collab.user_left',
        'collab.cursor_moved',
        'collab.selection_changed',
        'collab.document_edited',
      ],
      this.handleCollaborationEvent.bind(this)
    );
  }

  /**
   * Publish user joined event
   */
  async publishUserJoined(params: {
    sessionId: string;
    userId: string;
    userName: string;
  }): Promise<void> {
    await this.eventEmitter.publish(
      'collab.user_joined',
      'collaboration-worker',
      {
        sessionId: params.sessionId,
        userId: params.userId,
        userName: params.userName,
        presence: {
          status: 'online',
          lastSeen: Date.now(),
        },
      },
      { priority: 'high' }
    );

    // Track presence
    this.userPresence.set(params.userId, {
      userId: params.userId,
      userName: params.userName,
      status: 'online',
      lastSeen: Date.now(),
    });
  }

  /**
   * Publish user left event
   */
  async publishUserLeft(params: {
    sessionId: string;
    userId: string;
  }): Promise<void> {
    await this.eventEmitter.publish(
      'collab.user_left',
      'collaboration-worker',
      {
        sessionId: params.sessionId,
        userId: params.userId,
      },
      { priority: 'high' }
    );

    // Remove from presence
    this.userPresence.delete(params.userId);
  }

  /**
   * Publish cursor moved event
   */
  async publishCursorMoved(params: {
    sessionId: string;
    userId: string;
    cursor: {
      line: number;
      column: number;
      file: string;
    };
  }): Promise<void> {
    await this.eventEmitter.publish(
      'collab.cursor_moved',
      'collaboration-worker',
      {
        sessionId: params.sessionId,
        userId: params.userId,
        cursor: params.cursor,
      }
    );
  }

  /**
   * Publish document edited event
   */
  async publishDocumentEdited(params: {
    sessionId: string;
    userId: string;
    file: string;
    operations: Array<{
      type: 'insert' | 'delete' | 'replace';
      position: number;
      length?: number;
      content?: string;
    }>;
  }): Promise<void> {
    await this.eventEmitter.publish(
      'collab.document_edited',
      'collaboration-worker',
      {
        sessionId: params.sessionId,
        userId: params.userId,
        documentChange: {
          file: params.file,
          operations: params.operations,
        },
      },
      { priority: 'high' }
    );
  }

  /**
   * Handle collaboration events
   */
  private async handleCollaborationEvent(event: Event): Promise<void> {
    const { type, data } = event as any;

    switch (type) {
      case 'collab.user_joined':
        console.log('[Collaboration] User joined:', data.userName);
        break;
      case 'collab.user_left':
        console.log('[Collaboration] User left:', data.userId);
        break;
      case 'collab.cursor_moved':
        // Update cursor position in UI
        break;
      case 'collab.document_edited':
        // Broadcast to other users
        break;
    }
  }

  /**
   * Get online users
   */
  getOnlineUsers(): Array<{ userId: string; userName: string; status: string }> {
    return Array.from(this.userPresence.values()).map(user => ({
      userId: user.userId,
      userName: user.userName,
      status: user.status,
    }));
  }
}

// ============================================================================
// Migration Helper
// ============================================================================

/**
 * Helper class to migrate from synchronous to async event-driven architecture
 */
export class EventMigrationHelper {
  private eventEmitter: EventEmitter;

  constructor(eventBusUrl: string) {
    this.eventEmitter = createEventEmitter({ eventBusUrl });
  }

  /**
   * Convert a synchronous function call to an async event
   *
   * @example
   * // Before: Synchronous
   * const result = await sessionWorker.createSession(data);
   *
   * // After: Async event-driven
   * await migrationHelper.toEvent(
   *   () => sessionWorker.createSession(data),
   *   'session.created',
   *   'session-worker'
   * );
   */
  async toEvent<T>(
    fn: () => Promise<T>,
    eventType: string,
    source: string,
    options?: {
      priority?: 'low' | 'normal' | 'high' | 'critical';
      correlationId?: string;
    }
  ): Promise<T> {
    try {
      const result = await fn();

      // Publish success event
      await this.eventEmitter.publish(
        eventType,
        source,
        { success: true, data: result },
        options
      );

      return result;
    } catch (error) {
      // Publish failure event
      await this.eventEmitter.publish(
        `${eventType}.failed`,
        source,
        {
          success: false,
          error: error instanceof Error ? error.message : String(error),
        },
        { ...options, priority: 'high' }
      );

      throw error;
    }
  }

  /**
   * Wrap a worker class to emit events for all methods
   */
  wrapWorker<T extends Record<string, unknown>>(
    worker: T,
    source: string,
    eventMappings: Record<string, string>
  ): T {
    const wrapped = {} as T;

    for (const [method, eventType] of Object.entries(eventMappings)) {
      if (typeof worker[method] === 'function') {
        (wrapped as Record<string, unknown>)[method] = async (...args: unknown[]) => {
          const result = await (worker[method] as (...args: unknown[]) => unknown)(...args);

          await this.eventEmitter.publish(
            eventType,
            source,
            { method, args, result }
          );

          return result;
        };
      }
    }

    return wrapped;
  }
}
