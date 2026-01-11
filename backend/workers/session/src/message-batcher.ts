/**
 * Message Batching System
 *
 * Aggregates multiple messages into batches for efficient transmission.
 * Reduces overhead by combining messages that occur within the same frame/time window.
 *
 * Features:
 * - Time-based batching (collect messages within a window)
 * - Size-based batching (flush when batch reaches size threshold)
 * - Priority-based batching (urgent messages bypass batching)
 * - Frame-based synchronization (flush at animation frame boundaries)
 */

import type { BinaryMessage } from './binary-protocol';

// ============================================================================
// Type Definitions
// ============================================================================

export interface BatchableMessage {
  type: number;
  data?: unknown;
  priority?: MessagePriority;
  targetClientId?: string;
}

export type MessagePriority = 'low' | 'normal' | 'high' | 'urgent';

export interface BatchConfig {
  maxBatchSize: number;        // Max messages per batch
  maxBatchBytes: number;       // Max bytes per batch
  batchTimeout: number;        // Max wait time before flush (ms)
  flushOnFrame: boolean;       // Flush on animation frame
  priorities: Record<MessagePriority, number>; // Priority weights
}

export interface BatchResult {
  messages: BatchableMessage[];
  size: number;
  bytes: number;
  flushed: boolean;
  reason: 'size' | 'timeout' | 'frame' | 'manual' | 'priority';
}

// ============================================================================
// Priority Queue for Message Ordering
// ============================================================================

class PriorityQueue {
  private items: Array<{ message: BatchableMessage; priority: number }> = [];
  private priorities: Record<MessagePriority, number>;

  constructor(priorities: Record<MessagePriority, number>) {
    this.priorities = priorities;
  }

  enqueue(message: BatchableMessage): void {
    const priority = this.priorities[message.priority ?? 'normal'];
    let inserted = false;

    // Insert in priority order (higher priority first)
    for (let i = 0; i < this.items.length; i++) {
      if (priority > this.items[i].priority) {
        this.items.splice(i, 0, { message, priority });
        inserted = true;
        break;
      }
    }

    if (!inserted) {
      this.items.push({ message, priority });
    }
  }

  dequeue(): BatchableMessage | undefined {
    return this.items.shift()?.message;
  }

  peek(): BatchableMessage | undefined {
    return this.items[0]?.message;
  }

  get size(): number {
    return this.items.length;
  }

  clear(): void {
    this.items = [];
  }

  toArray(): BatchableMessage[] {
    return this.items.map(item => item.message);
  }
}

// ============================================================================
// Message Batch
// ============================================================================

export class MessageBatch {
  private messages: BatchableMessage[] = [];
  private estimatedBytes: number = 0;
  private readonly maxMessages: number;
  private readonly maxBytes: number;

  constructor(maxMessages: number, maxBytes: number) {
    this.maxMessages = maxMessages;
    this.maxBytes = maxBytes;
  }

  add(message: BatchableMessage): boolean {
    // Urgent messages should not be batched
    if (message.priority === 'urgent') {
      return false;
    }

    // Check if adding would exceed limits
    if (this.messages.length >= this.maxMessages) {
      return false;
    }

    const messageBytes = this.estimateSize(message);
    if (this.estimatedBytes + messageBytes > this.maxBytes) {
      return false;
    }

    this.messages.push(message);
    this.estimatedBytes += messageBytes;
    return true;
  }

  canAdd(message: BatchableMessage): boolean {
    if (message.priority === 'urgent') {
      return false;
    }

    if (this.messages.length >= this.maxMessages) {
      return false;
    }

    const messageBytes = this.estimateSize(message);
    return (this.estimatedBytes + messageBytes) <= this.maxBytes;
  }

  flush(): BatchableMessage[] {
    const flushed = [...this.messages];
    this.messages = [];
    this.estimatedBytes = 0;
    return flushed;
  }

  get size(): number {
    return this.messages.length;
  }

  get bytes(): number {
    return this.estimatedBytes;
  }

  get isFull(): boolean {
    return this.messages.length >= this.maxMessages;
  }

  get isEmpty(): boolean {
    return this.messages.length === 0;
  }

  private estimateSize(message: BatchableMessage): number {
    // Rough estimate: base header (16 bytes) + JSON size of data
    const dataStr = JSON.stringify(message.data ?? {});
    return 16 + dataStr.length * 2; // Account for UTF-16
  }
}

// ============================================================================
// Batcher - Main Class
// ============================================================================

export class MessageBatcher {
  private batch: MessageBatch;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private readonly config: BatchConfig;
  private readonly queue: PriorityQueue;
  private readonly onFlush: (messages: BatchableMessage[], reason: BatchResult['reason']) => void;
  private stats = {
    batchesCreated: 0,
    messagesBatched: 0,
    urgentMessagesBypassed: 0,
    flushesByReason: {
      size: 0,
      timeout: 0,
      frame: 0,
      manual: 0,
      priority: 0,
    },
  };

  constructor(
    config: Partial<BatchConfig> = {},
    onFlush: (messages: BatchableMessage[], reason: BatchResult['reason']) => void
  ) {
    this.config = {
      maxBatchSize: 50,
      maxBatchBytes: 16 * 1024, // 16KB
      batchTimeout: 100, // 100ms
      flushOnFrame: true,
      priorities: {
        urgent: 100,
        high: 75,
        normal: 50,
        low: 25,
      },
      ...config,
    };

    this.batch = new MessageBatch(this.config.maxBatchSize, this.config.maxBatchBytes);
    this.queue = new PriorityQueue(this.config.priorities);
    this.onFlush = onFlush;

    if (this.config.flushOnFrame && typeof requestAnimationFrame !== 'undefined') {
      this.setupFrameFlush();
    }
  }

  /**
   * Add a message to the batch
   */
  add(message: BatchableMessage): void {
    // Urgent messages bypass batching entirely
    if (message.priority === 'urgent') {
      this.stats.urgentMessagesBypassed++;
      this.onFlush([message], 'priority');
      return;
    }

    // Try to add to current batch
    if (this.batch.add(message)) {
      this.stats.messagesBatched++;

      // Check if batch is now full
      if (this.batch.isFull) {
        this.flush('size');
      }
      return;
    }

    // Batch is full, flush and create new one
    this.flush('size');
    this.batch.add(message);
    this.stats.messagesBatched++;
  }

  /**
   * Manually flush the current batch
   */
  flush(reason: BatchResult['reason'] = 'manual'): void {
    if (this.batch.isEmpty) {
      return;
    }

    const messages = this.batch.flush();
    this.stats.batchesCreated++;
    this.stats.flushesByReason[reason]++;

    this.onFlush(messages, reason);

    // Clear any pending timeout
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  /**
   * Schedule a timeout flush
   */
  private scheduleFlush(): void {
    if (this.timer) {
      return;
    }

    this.timer = setTimeout(() => {
      this.flush('timeout');
    }, this.config.batchTimeout);
  }

  /**
   * Set up frame-based flushing
   */
  private setupFrameFlush(): void {
    let frameId: number | null = null;

    const flushOnFrame = () => {
      if (!this.batch.isEmpty) {
        this.flush('frame');
      }
      frameId = requestAnimationFrame(flushOnFrame);
    };

    frameId = requestAnimationFrame(flushOnFrame);

    // Store for cleanup (would need cleanup method in production)
    (this as any).frameId = frameId;
  }

  /**
   * Get current statistics
   */
  getStats() {
    return {
      ...this.stats,
      currentBatchSize: this.batch.size,
      currentBatchBytes: this.batch.bytes,
      queueSize: this.queue.size,
      averageBatchSize: this.stats.batchesCreated > 0
        ? this.stats.messagesBatched / this.stats.batchesCreated
        : 0,
    };
  }

  /**
   * Reset statistics
   */
  resetStats(): void {
    this.stats = {
      batchesCreated: 0,
      messagesBatched: 0,
      urgentMessagesBypassed: 0,
      flushesByReason: {
        size: 0,
        timeout: 0,
        frame: 0,
        manual: 0,
        priority: 0,
      },
    };
  }

  /**
   * Clean up resources
   */
  destroy(): void {
    if (this.timer) {
      clearTimeout(this.timer);
    }
    if ((this as any).frameId) {
      cancelAnimationFrame((this as any).frameId);
    }
    this.flush('manual');
  }
}

// ============================================================================
// Frame-based Message Scheduler
// ============================================================================

export class FrameScheduler {
  private pending: Map<string, BatchableMessage[]> = new Map();
  private readonly onFlush: (clientId: string, messages: BatchableMessage[]) => void;
  private frameId: number | null = null;
  private stats = {
    framesProcessed: 0,
    messagesScheduled: 0,
    messagesFlushed: 0,
  };

  constructor(
    onFlush: (clientId: string, messages: BatchableMessage[]) => void
  ) {
    this.onFlush = onFlush;
    this.start();
  }

  private start(): void {
    const processFrame = () => {
      this.stats.framesProcessed++;

      // Flush all pending messages
      for (const [clientId, messages] of this.pending) {
        if (messages.length > 0) {
          this.onFlush(clientId, messages);
          this.stats.messagesFlushed += messages.length;
        }
      }

      this.pending.clear();

      // Schedule next frame
      this.frameId = requestAnimationFrame(processFrame);
    };

    this.frameId = requestAnimationFrame(processFrame);
  }

  /**
   * Schedule a message for a client
   */
  schedule(clientId: string, message: BatchableMessage): void {
    if (!this.pending.has(clientId)) {
      this.pending.set(clientId, []);
    }

    this.pending.get(clientId)!.push(message);
    this.stats.messagesScheduled++;
  }

  /**
   * Immediately flush messages for a specific client
   */
  flush(clientId: string): void {
    const messages = this.pending.get(clientId);
    if (messages && messages.length > 0) {
      this.onFlush(clientId, messages);
      this.pending.delete(clientId);
      this.stats.messagesFlushed += messages.length;
    }
  }

  /**
   * Get statistics
   */
  getStats() {
    return { ...this.stats };
  }

  /**
   * Stop the frame scheduler
   */
  stop(): void {
    if (this.frameId !== null) {
      cancelAnimationFrame(this.frameId);
      this.frameId = null;
    }

    // Flush remaining messages
    for (const [clientId, messages] of this.pending) {
      if (messages.length > 0) {
        this.onFlush(clientId, messages);
      }
    }
    this.pending.clear();
  }
}

// ============================================================================
// Per-Client Batcher Manager
// ============================================================================

export class ClientBatcherManager {
  private batchers: Map<string, MessageBatcher> = new Map();
  private readonly config: BatchConfig;
  private readonly sendCallback: (clientId: string, messages: BatchableMessage[]) => void;

  constructor(
    config: Partial<BatchConfig> = {},
    sendCallback: (clientId: string, messages: BatchableMessage[]) => void
  ) {
    this.config = {
      maxBatchSize: 50,
      maxBatchBytes: 16 * 1024,
      batchTimeout: 100,
      flushOnFrame: true,
      priorities: {
        urgent: 100,
        high: 75,
        normal: 50,
        low: 25,
      },
      ...config,
    };
    this.sendCallback = sendCallback;
  }

  /**
   * Add a message for a specific client
   */
  add(clientId: string, message: BatchableMessage): void {
    let batcher = this.batchers.get(clientId);

    if (!batcher) {
      batcher = new MessageBatcher(this.config, (messages, reason) => {
        this.sendCallback(clientId, messages);
      });
      this.batchers.set(clientId, batcher);
    }

    batcher.add(message);
  }

  /**
   * Flush messages for a specific client
   */
  flush(clientId: string): void {
    const batcher = this.batchers.get(clientId);
    if (batcher) {
      batcher.flush('manual');
    }
  }

  /**
   * Flush all clients
   */
  flushAll(): void {
    for (const batcher of this.batchers.values()) {
      batcher.flush('manual');
    }
  }

  /**
   * Remove a client's batcher
   */
  remove(clientId: string): void {
    const batcher = this.batchers.get(clientId);
    if (batcher) {
      batcher.destroy();
      this.batchers.delete(clientId);
    }
  }

  /**
   * Get statistics for all batchers
   */
  getAllStats(): Record<string, ReturnType<MessageBatcher['getStats']>> {
    const stats: Record<string, ReturnType<MessageBatcher['getStats']>> = {};

    for (const [clientId, batcher] of this.batchers) {
      stats[clientId] = batcher.getStats();
    }

    return stats;
  }

  /**
   * Get aggregated statistics
   */
  getAggregatedStats() {
    const allStats = this.getAllStats();
    const aggregated = {
      totalBatchesCreated: 0,
      totalMessagesBatched: 0,
      totalUrgentBypassed: 0,
      averageBatchSize: 0,
      activeClients: this.batchers.size,
    };

    let totalBatches = 0;

    for (const stats of Object.values(allStats)) {
      aggregated.totalBatchesCreated += stats.batchesCreated;
      aggregated.totalMessagesBatched += stats.messagesBatched;
      aggregated.totalUrgentBypassed += stats.urgentMessagesBypassed;
      totalBatches += stats.batchesCreated;
    }

    if (totalBatches > 0) {
      aggregated.averageBatchSize = aggregated.totalMessagesBatched / totalBatches;
    }

    return aggregated;
  }

  /**
   * Clean up all batchers
   */
  destroy(): void {
    for (const batcher of this.batchers.values()) {
      batcher.destroy();
    }
    this.batchers.clear();
  }
}
