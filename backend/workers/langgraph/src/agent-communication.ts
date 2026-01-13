/**
 * Agent Communication System
 *
 * Provides messaging infrastructure for inter-agent communication
 * within multi-agent teams. Supports various communication patterns
 * including broadcast, pub-sub, request-response, and peer-to-peer.
 *
 * @module langgraph/agent-communication
 */

import type {
  AgentType,
  DecisionSource,
} from './types.js';
import type {
  AgentMessage,
  CommunicationChannel,
  AgentRole,
  TeamConfig,
} from './agent-team-patterns.js';
import { createMessage, createBroadcast, createReply } from './agent-team-patterns.js';

// ============================================================================
// Communication Types
// ============================================================================

/**
 * Message priority levels
 */
export type MessagePriority = 'low' | 'normal' | 'high' | 'urgent';

/**
 * Message delivery status
 */
export type DeliveryStatus = 'pending' | 'delivered' | 'read' | 'processed' | 'failed';

/**
 * Extended message with delivery tracking
 */
export interface TrackedMessage extends AgentMessage {
  /** Message priority */
  priority: MessagePriority;
  /** Delivery status */
  status: DeliveryStatus;
  /** Number of delivery attempts */
  attempts: number;
  /** Maximum retry attempts */
  maxRetries: number;
  /** Timestamp when message was delivered */
  deliveredAt?: number;
  /** Timestamp when message was processed */
  processedAt?: number;
  /** Error if delivery failed */
  deliveryError?: string;
}

/**
 * Message envelope with metadata
 */
export interface MessageEnvelope {
  /** The message */
  message: TrackedMessage;
  /** Sender context */
  sender: AgentContext;
  /** Recipient context(s) */
  recipients: AgentContext[];
  /** Channel metadata */
  channel?: ChannelMetadata;
}

/**
 * Context about an agent
 */
export interface AgentContext {
  /** Agent role ID */
  roleId: string;
  /** Agent type */
  agentType: AgentType;
  /** Decision source */
  decisionSource: DecisionSource;
  /** Current status */
  status: string;
  /** Agent metadata */
  metadata: Record<string, unknown>;
}

/**
 * Channel metadata
 */
export interface ChannelMetadata {
  /** Channel ID */
  channelId: string;
  /** Channel type */
  channelType: CommunicationChannel['type'];
  /** Number of subscribers */
  subscriberCount: number;
  /** Message queue size */
  queueSize: number;
}

/**
 * Message handler function
 */
export type MessageHandler = (
  message: TrackedMessage,
  from: AgentContext
) => Promise<TrackedMessage | null>;

/**
 * Message filter function
 */
export type MessageFilter = (message: TrackedMessage) => boolean;

// ============================================================================
// Communication Bus
// ============================================================================

/**
 * Communication bus for agent messaging
 */
export class CommunicationBus {
  private channels = new Map<string, LocalChannel>();
  private agents = new Map<string, RegisteredAgent>();
  private messageHistory: TrackedMessage[] = [];
  private maxHistorySize = 1000;
  private messageQueue = new Map<string, TrackedMessage[]>();

  /**
   * Register an agent with the communication bus
   */
  registerAgent(agent: RegisteredAgent): void {
    this.agents.set(agent.roleId, agent);
    this.messageQueue.set(agent.roleId, []);

    // Subscribe to agent's channels
    for (const channelId of agent.channels) {
      let channel = this.channels.get(channelId);
      if (!channel) {
        const teamChannel = agent.teamConfig?.channels.find(c => c.id === channelId);
        channel = new LocalChannel(
          channelId,
          teamChannel?.name || channelId,
          teamChannel?.type || 'broadcast'
        );
        this.channels.set(channelId, channel);
      }
      channel.subscribe(agent.roleId);
    }
  }

  /**
   * Unregister an agent
   */
  unregisterAgent(roleId: string): void {
    const agent = this.agents.get(roleId);
    if (!agent) return;

    // Unsubscribe from all channels
    for (const channelId of agent.channels) {
      const channel = this.channels.get(channelId);
      if (channel) {
        channel.unsubscribe(roleId);
        if (channel.subscriberCount === 0) {
          this.channels.delete(channelId);
        }
      }
    }

    this.agents.delete(roleId);
    this.messageQueue.delete(roleId);
  }

  /**
   * Send a message
   */
  async send(message: AgentMessage, priority: MessagePriority = 'normal'): Promise<DeliveryStatus[]> {
    const trackedMessage: TrackedMessage = {
      ...message,
      priority,
      status: 'pending',
      attempts: 0,
      maxRetries: 3,
    };

    // Add to history
    this.addToHistory(trackedMessage);

    const statuses: DeliveryStatus[] = [];

    // Determine recipients
    const recipients = this.determineRecipients(trackedMessage);

    for (const recipientId of recipients) {
      const status = await this.deliverToAgent(recipientId, trackedMessage);
      statuses.push(status);
    }

    return statuses;
  }

  /**
   * Send a broadcast message to a channel
   */
  async broadcast(
    from: string,
    channelId: string,
    type: string,
    payload: Record<string, unknown>,
    priority: MessagePriority = 'normal'
  ): Promise<DeliveryStatus[]> {
    const message = createBroadcast(from, channelId, type, payload);
    return this.send(message, priority);
  }

  /**
   * Send a reply to a message
   */
  async reply(
    from: string,
    to: string,
    originalMessage: TrackedMessage,
    payload: Record<string, unknown>,
    priority: MessagePriority = 'normal'
  ): Promise<DeliveryStatus> {
    const message = createReply(from, to, originalMessage, payload);
    const statuses = await this.send(message, priority);

    // Link reply to original
    if (originalMessage.replyTo === undefined) {
      // This is a direct reply
    }

    return statuses[0];
  }

  /**
   * Get messages for an agent
   */
  getMessages(roleId: string, filter?: MessageFilter): TrackedMessage[] {
    const queue = this.messageQueue.get(roleId) || [];
    if (filter) {
      return queue.filter(filter);
    }
    return [...queue];
  }

  /**
   * Get and clear messages for an agent
   */
  consumeMessages(roleId: string, filter?: MessageFilter): TrackedMessage[] {
    const queue = this.messageQueue.get(roleId) || [];
    this.messageQueue.set(roleId, []);

    if (filter) {
      const filtered = queue.filter(filter);
      const remaining = queue.filter(m => !filter(m));
      this.messageQueue.set(roleId, remaining);
      return filtered;
    }

    return queue;
  }

  /**
   * Mark a message as processed
   */
  markProcessed(roleId: string, messageId: string): void {
    const queue = this.messageQueue.get(roleId) || [];
    const message = queue.find(m => m.id === messageId);
    if (message) {
      message.status = 'processed';
      message.processedAt = Date.now();
    }
  }

  /**
   * Get communication statistics
   */
  getStats(): CommunicationStats {
    return {
      totalAgents: this.agents.size,
      totalChannels: this.channels.size,
      totalMessages: this.messageHistory.length,
      messagesByType: this.getMessagesByType(),
      messagesByStatus: this.getMessagesByStatus(),
      channelStats: this.getChannelStats(),
    };
  }

  /**
   * Get message history
   */
  getHistory(limit?: number, filter?: MessageFilter): TrackedMessage[] {
    let history = [...this.messageHistory];
    if (filter) {
      history = history.filter(filter);
    }
    return limit ? history.slice(-limit) : history;
  }

  // ============================================================================
  // Private Methods
  // ============================================================================

  private determineRecipients(message: TrackedMessage): string[] {
    const to = message.to;

    // Channel-based routing
    if (typeof to === 'string' && to.startsWith('channel:')) {
      const channelId = to.replace('channel:', '');
      const channel = this.channels.get(channelId);
      return channel?.subscribers || [];
    }

    // Direct routing
    if (Array.isArray(to)) {
      return to;
    }

    return [to as string];
  }

  private async deliverToAgent(
    roleId: string,
    message: TrackedMessage
  ): Promise<DeliveryStatus> {
    const agent = this.agents.get(roleId);
    if (!agent) {
      message.status = 'failed';
      message.deliveryError = `Agent not found: ${roleId}`;
      return 'failed';
    }

    // Check if agent accepts this message type
    if (agent.accepts && !agent.accepts(message)) {
      message.status = 'failed';
      message.deliveryError = 'Message rejected by agent filter';
      return 'failed';
    }

    // Add to agent's queue
    const queue = this.messageQueue.get(roleId);
    if (queue) {
      queue.push(message);
      message.status = 'delivered';
      message.deliveredAt = Date.now();

      // Trigger handler if available
      if (agent.onMessage) {
        try {
          await agent.onMessage(message, this.getAgentContext(agent.roleId));
          message.status = 'processed';
          message.processedAt = Date.now();
        } catch (error) {
          message.deliveryError = error instanceof Error ? error.message : String(error);
        }
      }

      return message.status;
    }

    return 'failed';
  }

  private getAgentContext(roleId: string): AgentContext {
    const agent = this.agents.get(roleId)!;
    return {
      roleId: agent.roleId,
      agentType: agent.agentType,
      decisionSource: agent.decisionSource,
      status: agent.status,
      metadata: agent.metadata,
    };
  }

  private addToHistory(message: TrackedMessage): void {
    this.messageHistory.push(message);
    if (this.messageHistory.length > this.maxHistorySize) {
      this.messageHistory.shift();
    }
  }

  private getMessagesByType(): Record<string, number> {
    const counts: Record<string, number> = {};
    for (const message of this.messageHistory) {
      counts[message.type] = (counts[message.type] || 0) + 1;
    }
    return counts;
  }

  private getMessagesByStatus(): Record<string, number> {
    const counts: Record<string, number> = {};
    for (const message of this.messageHistory) {
      counts[message.status] = (counts[message.status] || 0) + 1;
    }
    return counts;
  }

  private getChannelStats(): Record<string, { subscribers: number; messages: number }> {
    const stats: Record<string, { subscribers: number; messages: number }> = {};
    for (const [id, channel] of this.channels) {
      stats[id] = {
        subscribers: channel.subscriberCount,
        messages: channel.messageCount,
      };
    }
    return stats;
  }
}

// ============================================================================
// Local Channel Implementation
// ============================================================================

class LocalChannel implements CommunicationChannel {
  id: string;
  name: string;
  type: CommunicationChannel['type'];
  messageSchema: Record<string, unknown>;
  private _subscribers = new Set<string>();
  private _messageCount = 0;

  constructor(
    id: string,
    name: string,
    type: CommunicationChannel['type']
  ) {
    this.id = id;
    this.name = name;
    this.type = type;
    this.messageSchema = {};
  }

  get subscribers(): string[] {
    return Array.from(this._subscribers);
  }

  get subscriberCount(): number {
    return this._subscribers.size;
  }

  get messageCount(): number {
    return this._messageCount;
  }

  subscribe(agentId: string): void {
    this._subscribers.add(agentId);
  }

  unsubscribe(agentId: string): void {
    this._subscribers.delete(agentId);
  }

  publish(): void {
    this._messageCount++;
  }
}

// ============================================================================
// Registered Agent Type
// ============================================================================

/**
 * Registered agent in the communication bus
 */
export interface RegisteredAgent {
  /** Agent role ID */
  roleId: string;
  /** Agent type */
  agentType: AgentType;
  /** Decision source */
  decisionSource: DecisionSource;
  /** Communication channels this agent subscribes to */
  channels: string[];
  /** Current status */
  status: string;
  /** Message handler */
  onMessage?: MessageHandler;
  /** Message filter */
  accepts?: MessageFilter;
  /** Agent metadata */
  metadata: Record<string, unknown>;
  /** Team configuration (optional) */
  teamConfig?: TeamConfig;
}

// ============================================================================
// Communication Statistics
// ============================================================================

/**
 * Statistics about the communication bus
 */
export interface CommunicationStats {
  /** Total number of registered agents */
  totalAgents: number;
  /** Total number of active channels */
  totalChannels: number;
  /** Total number of messages sent */
  totalMessages: number;
  /** Messages grouped by type */
  messagesByType: Record<string, number>;
  /** Messages grouped by status */
  messagesByStatus: Record<string, number>;
  /** Statistics for each channel */
  channelStats: Record<string, { subscribers: number; messages: number }>;
}

// ============================================================================
// Factory Functions
// ============================================================================

/**
 * Create a new communication bus
 */
export function createCommunicationBus(): CommunicationBus {
  return new CommunicationBus();
}

/**
 * Create a registered agent for the communication bus
 */
export function createRegisteredAgent(
  roleId: string,
  agentType: AgentType,
  channels: string[],
  options: Partial<RegisteredAgent> = {}
): RegisteredAgent {
  return {
    roleId,
    agentType,
    decisionSource: options.decisionSource || 'brain',
    channels,
    status: 'idle',
    metadata: options.metadata || {},
    onMessage: options.onMessage,
    accepts: options.accepts,
    teamConfig: options.teamConfig,
  };
}

// ============================================================================
// Message Builders
// ============================================================================

/**
 * Build a message with common fields
 */
export class MessageBuilder {
  private from: string = '';
  private to: string | string[] = [];
  private type: string = '';
  private payload: Record<string, unknown> = {};
  private priority: MessagePriority = 'normal';
  private replyTo?: string;
  private correlationId?: string;

  setFrom(from: string): this {
    this.from = from;
    return this;
  }

  setTo(to: string | string[]): this {
    this.to = to;
    return this;
  }

  setType(type: string): this {
    this.type = type;
    return this;
  }

  setPayload(payload: Record<string, unknown>): this {
    this.payload = payload;
    return this;
  }

  setPriority(priority: MessagePriority): this {
    this.priority = priority;
    return this;
  }

  setReplyTo(messageId: string): this {
    this.replyTo = messageId;
    return this;
  }

  setCorrelationId(correlationId: string): this {
    this.correlationId = correlationId;
    return this;
  }

  build(): AgentMessage {
    return createMessage(this.from, this.to, this.type, this.payload, this.replyTo);
  }

  buildTracked(): TrackedMessage {
    const base = this.build();
    return {
      ...base,
      priority: this.priority,
      status: 'pending',
      attempts: 0,
      maxRetries: 3,
      correlationId: this.correlationId,
    };
  }
}

// ============================================================================
// Common Message Types
// ============================================================================

/**
 * Common message types used in agent communication
 */
export const MessageType = {
  // Lifecycle
  AGENT_STARTED: 'agent_started',
  AGENT_COMPLETED: 'agent_completed',
  AGENT_FAILED: 'agent_failed',
  AGENT_STATUS: 'agent_status',

  // Coordination
  TASK_ASSIGNMENT: 'task_assignment',
  TASK_UPDATE: 'task_update',
  TASK_COMPLETED: 'task_completed',
  TASK_FAILED: 'task_failed',

  // Data
  DATA_REQUEST: 'data_request',
  DATA_RESPONSE: 'data_response',
  DATA_UPDATE: 'data_update',

  // Decision making
  PROPOSAL: 'proposal',
  VOTE: 'vote',
  AGREEMENT: 'agreement',
  DISAGREEMENT: 'disagreement',

  // Conflict
  CONFLICT_DETECTED: 'conflict_detected',
  CONFLICT_RESOLUTION: 'conflict_resolution',

  // Control
  PAUSE: 'pause',
  RESUME: 'resume',
  CANCEL: 'cancel',

  // System
  HEARTBEAT: 'heartbeat',
  PING: 'ping',
  PONG: 'pong',
} as const;

/**
 * Create a proposal message for consensus
 */
export function createProposal(
  from: string,
  proposal: unknown,
  reasoning: string,
  confidence: number
): AgentMessage {
  return createMessage(from, 'channel:discussion', MessageType.PROPOSAL, {
    proposal,
    reasoning,
    confidence,
    timestamp: Date.now(),
  });
}

/**
 * Create a vote message for consensus
 */
export function createVote(
  from: string,
  proposalId: string,
  accept: boolean,
  weight: number = 1
): AgentMessage {
  return createMessage(from, 'channel:voting', MessageType.VOTE, {
    proposalId,
    accept,
    weight,
    timestamp: Date.now(),
  });
}

/**
 * Create a task assignment message
 */
export function createTaskAssignment(
  from: string,
  to: string,
  taskType: string,
  taskData: Record<string, unknown>,
  priority: MessagePriority = 'normal'
): AgentMessage {
  return createMessage(from, to, MessageType.TASK_ASSIGNMENT, {
    taskType,
    taskData,
    priority,
    assignedAt: Date.now(),
  });
}

/**
 * Create a status update message
 */
export function createStatusUpdate(
  from: string,
  status: string,
  progress?: number,
  details?: Record<string, unknown>
): AgentMessage {
  return createMessage(from, 'channel:broadcast', MessageType.AGENT_STATUS, {
    status,
    progress,
    details,
    timestamp: Date.now(),
  });
}
