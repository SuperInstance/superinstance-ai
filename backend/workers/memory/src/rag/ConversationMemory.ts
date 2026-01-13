/**
 * Conversation Memory
 *
 * Manages conversation history and semantic search over past conversations.
 * Enables the AI to remember context from previous sessions.
 *
 * @module rag/ConversationMemory
 */

import type { Env } from '../index';
import { generateEmbedding } from '../vector-search';
import type {
  ChatMessage,
  ConversationEntry,
  ConversationSummary,
  ContextItem,
} from './types';

// ============================================================================
// Types
// ============================================================================

/**
 * Conversation memory configuration
 */
export interface ConversationMemoryConfig {
  /** Vectorize index for semantic search */
  vectorize?: VectorizeIndex;

  /** D1 database for persistence */
  db?: D1Database;

  /** KV for caching summaries */
  cache?: KVNamespace;

  /** OpenAI API key for embeddings */
  openaiApiKey?: string;

  /** Maximum messages to keep in active memory */
  maxActiveMessages?: number;

  /** Maximum conversations to retrieve in search */
  maxSearchResults?: number;

  /** Session expiry in milliseconds (default: 30 days) */
  sessionExpiry?: number;
}

/**
 * Session retrieval options
 */
export interface SessionRetrievalOptions {
  /** Include message content */
  includeContent?: boolean;

  /** Maximum messages to return */
  maxMessages?: number;

  /** Minimum relevance score */
  minScore?: number;
}

// ============================================================================
// Conversation Memory
// ============================================================================

/**
 * Conversation Memory
 *
 * Manages storage and retrieval of conversation history with semantic search.
 */
export class ConversationMemory {
  private config: Required<Omit<ConversationMemoryConfig, 'vectorize' | 'db' | 'cache' | 'openaiApiKey'>> & {
    vectorize?: VectorizeIndex;
    db?: D1Database;
    cache?: KVNamespace;
    openaiApiKey?: string;
  };

  constructor(config: ConversationMemoryConfig = {}) {
    this.config = {
      vectorize: config.vectorize,
      db: config.db,
      cache: config.cache,
      openaiApiKey: config.openaiApiKey,
      maxActiveMessages: config.maxActiveMessages ?? 100,
      maxSearchResults: config.maxSearchResults ?? 10,
      sessionExpiry: config.sessionExpiry ?? 30 * 24 * 60 * 60 * 1000, // 30 days
    };
  }

  // ========================================================================
  // Storage Methods
  // ========================================================================

  /**
   * Add a message to conversation memory
   *
   * @param sessionId - Session identifier
   * @param userId - User identifier
   * @param message - Message to store
   * @param context - Optional context for the message
   */
  async addMessage(
    sessionId: string,
    userId: string,
    message: ChatMessage,
    context?: { query?: string; resultCount?: number; sources?: string[] }
  ): Promise<ConversationEntry> {
    const entry: ConversationEntry = {
      id: this.generateEntryId(sessionId),
      sessionId,
      userId,
      role: message.role,
      content: message.content,
      timestamp: message.timestamp || Date.now(),
      context,
    };

    // Store in database
    if (this.config.db) {
      await this.config.db
        .prepare(
          `INSERT INTO conversation_entries (
            id, session_id, user_id, role, content, timestamp,
            query_result_count, context_sources, metadata
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          entry.id,
          entry.sessionId,
          entry.userId,
          entry.role,
          entry.content,
          entry.timestamp,
          context?.resultCount || 0,
          JSON.stringify(context?.sources || []),
          JSON.stringify(message.metadata || {})
        )
        .run();
    }

    // Index for semantic search
    if (this.config.vectorize) {
      const embedding = await this.generateEmbedding(this.buildEmbeddingText(entry));
      await this.config.vectorize.upsert([
        {
          id: entry.id,
          values: embedding,
          namespace: `conversation-${userId}`,
          metadata: {
            sessionId: entry.sessionId,
            role: entry.role,
            content: entry.content.substring(0, 500),
            timestamp: entry.timestamp.toString(),
          },
        },
      ]);
    }

    return entry;
  }

  /**
   * Get messages for a session
   *
   * @param sessionId - Session identifier
   * @param options - Retrieval options
   */
  async getSessionMessages(
    sessionId: string,
    options: SessionRetrievalOptions = {}
  ): Promise<ConversationEntry[]> {
    if (!this.config.db) return [];

    const { maxMessages = 100 } = options;

    const result = await this.config.db
      .prepare(
        `SELECT * FROM conversation_entries
         WHERE session_id = ?
         ORDER BY timestamp ASC
         LIMIT ?`
      )
      .bind(sessionId, maxMessages)
      .all();

    return (result.results as any[]).map(row => this.mapRowToEntry(row));
  }

  /**
   * Get or create a conversation summary
   *
   * @param sessionId - Session identifier
   * @param userId - User identifier
   */
  async getSummary(sessionId: string, userId: string): Promise<ConversationSummary | null> {
    // Check cache first
    if (this.config.cache) {
      const cached = await this.config.cache.get(`summary:${sessionId}`, 'json');
      if (cached) return cached as ConversationSummary;
    }

    if (!this.config.db) return null;

    const row = await this.config.db
      .prepare('SELECT * FROM conversation_summaries WHERE session_id = ?')
      .bind(sessionId)
      .first();

    if (!row) {
      // Generate summary on-the-fly
      return await this.generateSummary(sessionId, userId);
    }

    return {
      sessionId: row.session_id as string,
      userId: row.user_id as string,
      summary: row.summary as string,
      topics: JSON.parse(row.topics as string),
      filesReferenced: JSON.parse(row.files_referenced as string),
      messageCount: row.message_count as number,
      startTime: row.start_time as number,
      endTime: row.end_time as number,
      keyPoints: JSON.parse(row.key_points as string),
    };
  }

  /**
   * Generate a summary for a conversation
   *
   * @param sessionId - Session identifier
   * @param userId - User identifier
   */
  async generateSummary(sessionId: string, userId: string): Promise<ConversationSummary> {
    const messages = await this.getSessionMessages(sessionId, { includeContent: true });

    if (messages.length === 0) {
      throw new Error('No messages found for session');
    }

    // Extract topics from user messages
    const topics = this.extractTopics(messages);

    // Extract referenced files
    const filesReferenced = this.extractReferencedFiles(messages);

    // Generate key points from assistant messages
    const keyPoints = this.extractKeyPoints(messages);

    const summary: ConversationSummary = {
      sessionId,
      userId,
      summary: this.generateSummaryText(messages, topics),
      topics,
      filesReferenced,
      messageCount: messages.length,
      startTime: messages[0].timestamp,
      endTime: messages[messages.length - 1].timestamp,
      keyPoints,
    };

    // Store summary
    if (this.config.db) {
      await this.config.db
        .prepare(
          `INSERT OR REPLACE INTO conversation_summaries (
            session_id, user_id, summary, topics, files_referenced,
            message_count, start_time, end_time, key_points
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          summary.sessionId,
          summary.userId,
          summary.summary,
          JSON.stringify(summary.topics),
          JSON.stringify(summary.filesReferenced),
          summary.messageCount,
          summary.startTime,
          summary.endTime,
          JSON.stringify(summary.keyPoints)
        )
        .run();
    }

    // Cache summary
    if (this.config.cache) {
      await this.config.cache.put(
        `summary:${sessionId}`,
        JSON.stringify(summary),
        { expirationTtl: 604800 } // 7 days
      );
    }

    return summary;
  }

  /**
   * Semantically search past conversations
   *
   * @param query - Search query
   * @param userId - User identifier
   * @param options - Search options
   */
  async searchConversations(
    query: string,
    userId: string,
    options: {
      limit?: number;
      threshold?: number;
      includeContent?: boolean;
    } = {}
  ): Promise<ContextItem[]> {
    const { limit = 10, threshold = 0.6, includeContent = false } = options;

    if (!this.config.vectorize) return [];

    const embedding = await this.generateEmbedding(query);
    const matches = await this.config.vectorize.query(embedding, {
      namespace: `conversation-${userId}`,
      topK: limit,
      returnMetadata: true,
    });

    const results: ContextItem[] = [];

    for (const match of matches) {
      if (match.score < threshold) continue;

      const metadata = match.metadata as Record<string, unknown>;
      let content = '';

      if (includeContent && this.config.db) {
        const row = await this.config.db
          .prepare('SELECT content FROM conversation_entries WHERE id = ?')
          .bind(match.id)
          .first();
        content = (row?.content as string) || '';
      }

      results.push({
        id: match.id,
        sourceType: 'conversation',
        score: match.score,
        content: content || (metadata.content as string) || '',
        summary: `[${metadata.role}] ${metadata.content}`,
        sourcePath: `conversation://${metadata.sessionId}`,
        metadata: {
          timestamp: parseInt(metadata.timestamp as string),
        },
      });
    }

    return results;
  }

  /**
   * Get recent sessions for a user
   *
   * @param userId - User identifier
   * @param limit - Maximum sessions to return
   */
  async getRecentSessions(userId: string, limit = 10): Promise<Array<{ sessionId: string; summary: string; timestamp: number }>> {
    if (!this.config.db) return [];

    const result = await this.config.db
      .prepare(
        `SELECT DISTINCT session_id,
           MAX(timestamp) as last_activity,
           COUNT(*) as message_count
         FROM conversation_entries
         WHERE user_id = ?
         GROUP BY session_id
         ORDER BY last_activity DESC
         LIMIT ?`
      )
      .bind(userId, limit)
      .all();

    return (result.results as any[]).map(row => ({
      sessionId: row.session_id,
      summary: `Session with ${row.message_count} messages`,
      timestamp: row.last_activity,
    }));
  }

  /**
   * Clean up old conversations
   *
   * @param userId - User identifier
   * @param olderThan - Remove sessions older than this timestamp
   */
  async cleanupOldConversations(userId: string, olderThan?: number): Promise<number> {
    const cutoff = olderThan || (Date.now() - this.config.sessionExpiry);

    if (!this.config.db) return 0;

    // Get old session IDs
    const sessionsResult = await this.config.db
      .prepare(
        `SELECT DISTINCT session_id FROM conversation_entries
         WHERE user_id = ? AND timestamp < ?`
      )
      .bind(userId, cutoff)
      .all();

    const sessionIds = (sessionsResult.results as any[]).map(r => r.session_id);

    if (sessionIds.length === 0) return 0;

    // Delete entries
    for (const sessionId of sessionIds) {
      await this.config.db!
        .prepare('DELETE FROM conversation_entries WHERE session_id = ?')
        .bind(sessionId)
        .run();

      await this.config.db!
        .prepare('DELETE FROM conversation_summaries WHERE session_id = ?')
        .bind(sessionId)
        .run();

      // Clear cache
      if (this.config.cache) {
        await this.config.cache.delete(`summary:${sessionId}`);
      }
    }

    return sessionIds.length;
  }

  // ========================================================================
  // Private Methods
  // ========================================================================

  /**
   * Generate embedding for text
   */
  private async generateEmbedding(text: string): Promise<number[]> {
    const env: Env = {
      VECTORIZE: this.config.vectorize,
      OPENAI_API_KEY: this.config.openaiApiKey,
    } as Env;

    return generateEmbedding(env, text);
  }

  /**
   * Build text for embedding
   */
  private buildEmbeddingText(entry: ConversationEntry): string {
    const parts: string[] = [];

    parts.push(`[${entry.role}]`);
    parts.push(entry.content);

    if (entry.context?.query) {
      parts.push(`Related to: ${entry.context.query}`);
    }

    if (entry.context?.sources && entry.context.sources.length > 0) {
      parts.push(`Sources: ${entry.context.sources.join(', ')}`);
    }

    return parts.join('\n');
  }

  /**
   * Map database row to conversation entry
   */
  private mapRowToEntry(row: any): ConversationEntry {
    return {
      id: row.id,
      sessionId: row.session_id,
      userId: row.user_id,
      role: row.role,
      content: row.content,
      timestamp: row.timestamp,
      context: row.query_result_count > 0 ? {
        query: row.query || '',
        resultCount: row.query_result_count,
        sources: JSON.parse(row.context_sources || '[]'),
      } : undefined,
      metadata: row.metadata ? JSON.parse(row.metadata) : undefined,
    };
  }

  /**
   * Extract topics from messages
   */
  private extractTopics(messages: ConversationEntry[]): string[] {
    const topics: string[] = [];

    // Simple topic extraction based on keywords
    const topicPatterns = [
      { pattern: /debug|bug|error|fix/i, topic: 'Debugging' },
      { pattern: /implement|create|add|build/i, topic: 'Implementation' },
      { pattern: /refactor|improve|optimize/i, topic: 'Refactoring' },
      { pattern: /test|spec/i, topic: 'Testing' },
      { pattern: /api|endpoint|route/i, topic: 'API Development' },
      { pattern: /component|ui|interface/i, topic: 'UI Development' },
      { pattern: /database|query|schema/i, topic: 'Database' },
      { pattern: /deploy|deploy|ci\/cd/i, topic: 'Deployment' },
    ];

    const userMessages = messages.filter(m => m.role === 'user');

    for (const { pattern, topic } of topicPatterns) {
      if (userMessages.some(m => pattern.test(m.content))) {
        topics.push(topic);
      }
    }

    return topics;
  }

  /**
   * Extract referenced files from messages
   */
  private extractReferencedFiles(messages: ConversationEntry[]): string[] {
    const files = new Set<string>();

    const filePattern = /["']?([a-zA-Z0-9_\-./]+\.(?:ts|tsx|js|jsx|gd|tscn|json|md))["']?/g;

    for (const message of messages) {
      let match;
      while ((match = filePattern.exec(message.content)) !== null) {
        files.add(match[1]);
      }

      // Also check context sources
      if (message.context?.sources) {
        for (const source of message.context.sources) {
          if (/\.(ts|tsx|js|jsx|gd|tscn|json|md)$/.test(source)) {
            files.add(source);
          }
        }
      }
    }

    return Array.from(files);
  }

  /**
   * Extract key points from assistant messages
   */
  private extractKeyPoints(messages: ConversationEntry[]): string[] {
    const points: string[] = [];

    const assistantMessages = messages.filter(m => m.role === 'assistant');

    // Look for key patterns in assistant responses
    const keyPatterns = [
      /important|key|crucial|essential[:\s]+([^.\n]+)/gi,
      /note[:\s]+([^.\n]+)/gi,
      /remember[:\s]+([^.\n]+)/gi,
    ];

    for (const message of assistantMessages) {
      for (const pattern of keyPatterns) {
        let match;
        pattern.lastIndex = 0;
        while ((match = pattern.exec(message.content)) !== null) {
          points.push(match[1].trim());
        }
      }
    }

    // Remove duplicates and limit
    return [...new Set(points)].slice(0, 5);
  }

  /**
   * Generate summary text
   */
  private generateSummaryText(messages: ConversationEntry[], topics: string[]): string {
    const userMessages = messages.filter(m => m.role === 'user');
    const assistantMessages = messages.filter(m => m.role === 'assistant');

    const parts: string[] = [];

    if (topics.length > 0) {
      parts.push(`Discussion about ${topics.slice(0, 3).join(', ')}`);
    }

    parts.push(`${userMessages.length} user messages, ${assistantMessages.length} assistant responses`);

    // Get first user message as the topic
    if (userMessages.length > 0) {
      const firstMessage = userMessages[0].content;
      const truncated = firstMessage.length > 100
        ? firstMessage.substring(0, 100) + '...'
        : firstMessage;
      parts.push(`Started with: "${truncated}"`);
    }

    return parts.join('. ');
  }

  /**
   * Generate entry ID
   */
  private generateEntryId(sessionId: string): string {
    return `${sessionId}-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 8)}`;
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let defaultMemory: ConversationMemory | null = null;

/**
 * Get or create the default conversation memory
 */
export function getConversationMemory(config?: ConversationMemoryConfig): ConversationMemory {
  if (!defaultMemory) {
    defaultMemory = new ConversationMemory(config);
  }
  return defaultMemory;
}

/**
 * Reset the default memory (useful for testing)
 */
export function resetConversationMemory(): void {
  defaultMemory = null;
}
