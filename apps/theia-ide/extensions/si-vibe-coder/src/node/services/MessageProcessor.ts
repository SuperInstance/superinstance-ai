/**
 * Message Processor - High-Performance Message Handling
 *
 * Optimized message processing with streaming support and efficient memory management.
 *
 * Features:
 * - Batch message processing
 * - Streaming with backpressure handling
 * - Memory-efficient message storage
 * - Async processing with priority queue
 */

import { injectable } from 'inversify';
import type { VibeMessage, StreamChunk, StreamOptions } from '../../common/types';

interface QueuedMessage {
  id: string;
  message: VibeMessage;
  priority: number;
  timestamp: number;
}

@injectable()
export class MessageProcessor {
  private messageQueue: QueuedMessage[] = [];
  private processing = false;
  private maxQueueSize = 1000;
  private batchSize = 50;
  private activeStreams = new Map<string, {
    chunks: StreamChunk[];
    resolver: (value: StreamChunk[]) => void;
    rejecter: (reason: any) => void;
  }>();

  /**
   * Process message with streaming support
   */
  async processMessage(
    message: VibeMessage,
    options?: StreamOptions
  ): Promise<StreamChunk[]> {
    const messageId = this.generateId('msg');
    const chunks: StreamChunk[] = [];

    // Create promise for streaming response
    return new Promise((resolve, reject) => {
      this.activeStreams.set(messageId, {
        chunks,
        resolve,
        reject,
      });

      // Process with backpressure
      this.enqueueMessage({
        id: messageId,
        message,
        priority: options?.priority || 0,
        timestamp: Date.now(),
      });

      // If auto-complete requested, send chunks in batches
      if (options?.autoComplete) {
        this.processQueue();
      }
    });
  }

  /**
   * Stream chunk data efficiently
   */
  async streamChunk(streamId: string, chunk: StreamChunk): Promise<void> {
    const stream = this.activeStreams.get(streamId);
    if (!stream) return;

    // Apply backpressure if stream is full
    if (stream.chunks.length > 100) {
      await new Promise(resolve => setTimeout(resolve, 10));
    }

    stream.chunks.push(chunk);

    // Resolve if final chunk
    if (chunk.type === 'complete') {
      this.activeStreams.delete(streamId);
      stream.resolve(stream.chunks);
    }
  }

  /**
   * Get current queue size for monitoring
   */
  getQueueSize(): number {
    return this.messageQueue.length;
  }

  /**
   * Get active streams count
   */
  getActiveStreamsCount(): number {
    return this.activeStreams.size;
  }

  /**
   * Cancel pending message processing
   */
  cancelMessage(messageId: string): boolean {
    const index = this.messageQueue.findIndex(m => m.id === messageId);
    if (index > -1) {
      this.messageQueue.splice(index, 1);
      return true;
    }
    return false;
  }

  /**
   * Clear completed streams
   */
  cleanupStreams(): number {
    const now = Date.now();
    const cleaned = 0;

    for (const [streamId, stream] of this.activeStreams) {
      // Clean up old streams (older than 5 minutes)
      if (now - stream.chunks[stream.chunks.length - 1]?.timestamp > 300000) {
        this.activeStreams.delete(streamId);
        stream.reject(new Error('Stream timeout'));
        cleaned++;
      }
    }

    return cleaned;
  }

  /**
   * Process message queue with batch optimization
   */
  private async processQueue(): Promise<void> {
    if (this.processing || this.messageQueue.length === 0) return;

    this.processing = true;

    try {
      // Process batch of messages
      const batch = this.messageQueue.splice(0, this.batchSize);

      // Process in parallel for better performance
      await Promise.all(
        batch.map(async (queuedMsg) => {
          try {
            await this.processSingleMessage(queuedMsg);
          } catch (error) {
            // Handle individual message errors without stopping batch
            this.handleError(queuedMsg, error);
          }
        })
      );

      // Continue processing if more messages
      if (this.messageQueue.length > 0) {
        setImmediate(() => this.processQueue());
      }
    } finally {
      this.processing = false;
    }
  }

  /**
   * Process individual message efficiently
   */
  private async processSingleMessage(queuedMsg: QueuedMessage): Promise<void> {
    const { message, id: messageId } = queuedMsg;

    // Create initial chunk
    const initChunk: StreamChunk = {
      type: 'start',
      messageId,
      content: '',
      timestamp: Date.now(),
    };

    await this.streamChunk(messageId, initChunk);

    // Process message content in chunks
    const content = message.content;
    const chunkSize = 1000; // 1KB chunks
    const chunks = Math.ceil(content.length / chunkSize);

    for (let i = 0; i < chunks; i++) {
      const start = i * chunkSize;
      const end = start + chunkSize;
      const chunkContent = content.substring(start, end);

      const chunk: StreamChunk = {
        type: i === chunks - 1 ? 'complete' : 'content',
        messageId,
        content: chunkContent,
        timestamp: Date.now(),
      };

      await this.streamChunk(messageId, chunk);

      // Yield to event loop for large messages
      if (chunks > 10) {
        await new Promise(resolve => setImmediate(resolve));
      }
    }
  }

  /**
   * Handle errors gracefully
   */
  private handleError(queuedMsg: QueuedMessage, error: any): void {
    const errorChunk: StreamChunk = {
      type: 'error',
      messageId: queuedMsg.id,
      content: error.message || 'Processing error',
      timestamp: Date.now(),
    };

    const stream = this.activeStreams.get(queuedMsg.id);
    if (stream) {
      stream.reject(error);
      this.activeStreams.delete(queuedMsg.id);
    }
  }

  /**
   * Enqueue message with priority and size limits
   */
  private enqueueMessage(message: QueuedMessage): void {
    // Check queue size limit
    if (this.messageQueue.length >= this.maxQueueSize) {
      // Remove oldest lowest priority messages
      this.messageQueue.sort((a, b) => a.priority - b.priority);
      this.messageQueue.splice(0, Math.floor(this.maxQueueSize * 0.2));
    }

    // Insert in priority order
    let inserted = false;
    for (let i = 0; i < this.messageQueue.length; i++) {
      if (message.priority > this.messageQueue[i].priority) {
        this.messageQueue.splice(i, 0, message);
        inserted = true;
        break;
      }
    }

    if (!inserted) {
      this.messageQueue.push(message);
    }

    // Start processing if not already running
    if (!this.processing) {
      this.processQueue();
    }
  }

  private generateId(prefix: string): string {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}