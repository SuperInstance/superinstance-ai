/**
 * Preference Capture Layer
 *
 * Tracks player interactions with assets and converts them into
 * preference signals. This is the foundation of the closed-loop pipeline.
 *
 * Instead of asking players what they like, we observe:
 * - Dwell time (how long they view an asset)
 * - Asset usage (equip, favorite, delete actions)
 * - Creation patterns (what they create themselves)
 *
 * Each interaction is assigned a weight:
 * - +5 for favorite, +3 for share, +1.5 for use
 * - Negative weights for delete/hide/report
 */

import type {
  Env,
  PlayerId,
  AssetId,
  SessionId,
  PreferenceEvent,
  PreferenceEventId,
  TrackInteractionRequest,
  TrackInteractionResponse,
  InteractionType,
  InteractionWeights,
  AssetMetadata,
  StyleTag,
  AssetCategory,
} from './types.js';

// ============================================================================
// CONFIGURATION
// ============================================================================

/**
 * Default interaction weights
 */
const DEFAULT_WEIGHTS: InteractionWeights = {
  view: 0.1,
  dwellPerSecond: 0.05,
  hover: 0.05,
  equip: 1.0,
  use: 1.5,
  favorite: 5.0,
  share: 3.0,
  remix: 4.0,
  createSimilar: 3.0,
  download: 2.0,
  delete: -5.0,
  hide: -2.0,
  report: -10.0,
};

/**
 * Maximum dwell time to consider (in milliseconds)
 * Prevents infinite dwell time from skewing weights
 */
const MAX_DWELL_TIME_MS = 60000; // 60 seconds

/**
 * Minimum time between duplicate events (milliseconds)
 */
const DEBOUNCE_INTERVAL_MS = 1000;

// ============================================================================
// PREFERENCE CAPTURE CLASS
// ============================================================================

export class PreferenceCapture {
  private interactionWeights: InteractionWeights;

  constructor(weights?: Partial<InteractionWeights>) {
    this.interactionWeights = { ...DEFAULT_WEIGHTS, ...weights };
  }

  // ========================================================================
  // EVENT TRACKING
  // ========================================================================

  /**
   * Track a player interaction with an asset
   *
   * This is the main entry point for the preference capture system.
   * Called by the API layer when players interact with assets.
   */
  async trackInteraction(
    request: TrackInteractionRequest,
    env: Env
  ): Promise<TrackInteractionResponse> {
    const {
      playerId,
      sessionId = this.generateSessionId(),
      assetId,
      interactionType,
      dwellTimeMs = 0,
      assetMetadata,
      context,
    } = request;

    // Validate input
    if (!playerId || !assetId || !interactionType) {
      throw new Error('Missing required fields: playerId, assetId, interactionType');
    }

    // Calculate preference weight for this interaction
    const weight = this.calculateWeight(interactionType, dwellTimeMs);

    // Get or fetch asset metadata
    const metadata = assetMetadata || await this.getAssetMetadata(assetId, env);

    // Check for debouncing (prevent duplicate rapid events)
    const shouldDebounce = await this.shouldDebounceEvent(
      playerId,
      assetId,
      interactionType,
      env
    );

    if (shouldDebounce) {
      // Still return success but don't create event
      const summary = await this.getPlayerSummary(playerId, env);
      return {
        eventId: this.generateEventId(),
        weight: 0,
        profileSummary: summary,
        readyForAnalysis: summary.totalInteractions >=
          parseInt(env.MIN_DATA_POINTS_FOR_ANALYSIS || '10'),
      };
    }

    // Create preference event
    const eventId = this.generateEventId();
    const event: PreferenceEvent = {
      id: eventId,
      playerId: this.anonymizePlayerId(playerId, env),
      sessionId: this.anonymizeSessionId(sessionId, env),
      assetId,
      interactionType,
      weight,
      assetMetadata: metadata,
      dwellTimeMs: dwellTimeMs > 0 ? dwellTimeMs : undefined,
      timestamp: Date.now(),
      includedInAnalysis: weight !== 0, // Exclude zero-weight events
      context,
    };

    // Store event in database
    await this.storeEvent(event, env);

    // Update interest vector for this asset
    await this.updateInterestVector(event, env);

    // Check if we have enough data for analysis
    const summary = await this.getPlayerSummary(playerId, env);
    const readyForAnalysis = summary.totalInteractions >=
      parseInt(env.MIN_DATA_POINTS_FOR_ANALYSIS || '10');

    // Trigger analysis if ready and it's been long enough
    if (readyForAnalysis) {
      await this.maybeTriggerAnalysis(playerId, env);
    }

    return {
      eventId,
      weight,
      profileSummary: summary,
      readyForAnalysis,
    };
  }

  /**
   * Calculate preference weight for an interaction
   *
   * Higher positive weights = strong preference
   * Negative weights = active dislike
   * Near zero = neutral/no signal
   */
  private calculateWeight(
    interactionType: InteractionType,
    dwellTimeMs: number
  ): number {
    const baseWeight = this.interactionWeights[interactionType] ?? 0;

    // For dwell interactions, add time-based weight
    if (interactionType === InteractionType.DWELL || interactionType === InteractionType.VIEW) {
      const cappedDwellTime = Math.min(dwellTimeMs, MAX_DWELL_TIME_MS);
      const dwellSeconds = cappedDwellTime / 1000;
      const dwellWeight = dwellSeconds * this.interactionWeights.dwellPerSecond;
      return baseWeight + dwellWeight;
    }

    return baseWeight;
  }

  // ========================================================================
  // INTEREST VECTORS
  // ========================================================================

  /**
   * Update the interest vector for a player-asset pair
   *
   * Interest vectors are the core data structure for preference learning.
   * They combine:
   * - The asset's visual embedding
   * - The player's weighted interactions with it
   * - Temporal recency factors
   */
  private async updateInterestVector(
    event: PreferenceEvent,
    env: Env
  ): Promise<void> {
    const vectorId = this.generateVectorId(event.playerId, event.assetId);

    // Check if vector exists
    const existing = await env.DB.prepare(
      'SELECT * FROM interest_vectors WHERE id = ?'
    ).bind(vectorId).first();

    const now = Date.now();

    if (existing) {
      // Update existing vector
      const newWeight = (existing.weight as number) + event.weight;
      const newCount = (existing.interaction_count as number) + 1;

      // Recalculate embedding with new weight
      const updatedEmbedding = this.combineEmbeddings(
        existing.embedding as number[],
        event.assetMetadata.baseEmbedding || await this.generateAssetEmbedding(event.assetMetadata, env),
        existing.weight as number,
        event.weight
      );

      await env.DB.prepare(`
        UPDATE interest_vectors
        SET weight = ?,
            embedding = ?,
            interaction_count = ?,
            last_interaction = ?,
            updated_at = ?
        WHERE id = ?
      `).bind(
        Math.max(-10, Math.min(10, newWeight)), // Clamp to [-10, 10]
        JSON.stringify(updatedEmbedding),
        newCount,
        now,
        now,
        vectorId
      ).run();
    } else {
      // Create new interest vector
      const embedding = event.assetMetadata.baseEmbedding ||
        await this.generateAssetEmbedding(event.assetMetadata, env);

      await env.DB.prepare(`
        INSERT INTO interest_vectors (
          id, player_id, asset_id, weight, embedding,
          asset_metadata, interaction_count,
          first_interaction, last_interaction,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
        vectorId,
        event.playerId,
        event.assetId,
        event.weight,
        JSON.stringify(embedding),
        JSON.stringify(event.assetMetadata),
        1,
        now,
        now,
        now,
        now
      ).run();

      // Also store in Vectorize for similarity search
      await this.indexVector(vectorId, event.playerId, embedding, env);
    }
  }

  /**
   * Combine embeddings based on weights
   * Creates a weighted average of embeddings
   */
  private combineEmbeddings(
    existingEmbedding: number[],
    newEmbedding: number[],
    existingWeight: number,
    newWeight: number
  ): number[] {
    const totalWeight = Math.abs(existingWeight) + Math.abs(newWeight);
    if (totalWeight === 0) return existingEmbedding;

    const existingFactor = Math.abs(existingWeight) / totalWeight;
    const newFactor = Math.abs(newWeight) / totalWeight;

    return existingEmbedding.map((val, i) => {
      const newVal = newEmbedding[i] || 0;
      return val * existingFactor + newVal * newFactor;
    });
  }

  // ========================================================================
  // ASSET METADATA
  // ========================================================================

  /**
   * Get asset metadata from database or fetch from source
   */
  private async getAssetMetadata(
    assetId: AssetId,
    env: Env
  ): Promise<AssetMetadata> {
    // Try to get from cache first
    const cached = await env.DB.prepare(
      'SELECT metadata FROM asset_metadata_cache WHERE asset_id = ?'
    ).bind(assetId).first();

    if (cached) {
      return JSON.parse(cached.metadata as string) as AssetMetadata;
    }

    // Fetch from marketplace or asset service
    // This would call out to the bazaar-marketplace worker
    // For now, return minimal metadata
    const minimal: AssetMetadata = {
      id: assetId,
      category: AssetCategory.SPRITE,
      styleTags: [],
      colors: [],
      name: `Asset_${assetId.slice(0, 8)}`,
    };

    // Cache for future use
    await env.DB.prepare(`
      INSERT INTO asset_metadata_cache (asset_id, metadata, created_at)
      VALUES (?, ?, ?)
    `).bind(assetId, JSON.stringify(minimal), Date.now()).run();

    return minimal;
  }

  /**
   * Generate embedding for an asset
   *
   * In production, this would:
   * 1. Use a VLM (Claude 3.7 / GPT-4o-vision) to analyze the asset
   * 2. Extract visual features (colors, style, composition)
   * 3. Create a semantic embedding
   *
   * For now, we use a simpler hash-based approach
   */
  private async generateAssetEmbedding(
    metadata: AssetMetadata,
    env: Env
  ): Promise<number[]> {
    // Create a simple embedding from metadata
    const embedding: number[] = new Array(512).fill(0);

    // Hash style tags into the embedding
    let hash = this.hashString(metadata.id);
    for (let i = 0; i < 512; i++) {
      embedding[i] = ((hash >> (i % 32)) & 1) * 2 - 1; // -1 or 1
    }

    // Add category information
    const categoryIndex = Object.values(AssetCategory).indexOf(metadata.category);
    if (categoryIndex >= 0) {
      embedding[categoryIndex % 512] += 0.5;
    }

    // Add color information
    for (const color of metadata.colors) {
      const colorHash = this.hashString(color);
      embedding[colorHash % 512] += 0.3;
    }

    // Normalize
    const magnitude = Math.sqrt(embedding.reduce((sum, val) => sum + val * val, 0));
    return embedding.map(val => val / magnitude);
  }

  /**
   * Simple string hash for embedding generation
   */
  private hashString(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash);
  }

  // ========================================================================
  // DATABASE STORAGE
  // ========================================================================

  /**
   * Store a preference event in the database
   */
  private async storeEvent(event: PreferenceEvent, env: Env): Promise<void> {
    await env.DB.prepare(`
      INSERT INTO preference_events (
        id, player_id, session_id, asset_id,
        interaction_type, weight, asset_metadata,
        dwell_time_ms, timestamp, included_in_analysis,
        context, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      event.id,
      event.playerId,
      event.sessionId,
      event.assetId,
      event.interactionType,
      event.weight,
      JSON.stringify(event.assetMetadata),
      event.dwellTimeMs || null,
      event.timestamp,
      event.includedInAnalysis ? 1 : 0,
      JSON.stringify(event.context || {}),
      Date.now()
    ).run();
  }

  /**
   * Index a vector in Vectorize for similarity search
   */
  private async indexVector(
    vectorId: string,
    playerId: string,
    embedding: number[],
    env: Env
  ): Promise<void> {
    try {
      await env.VECTORS.upsert([
        {
          id: vectorId,
          values: embedding,
          metadata: { playerId },
        },
      ]);
    } catch (error) {
      console.error('Failed to index vector:', error);
      // Non-fatal: the data is still in D1
    }
  }

  // ========================================================================
  // PLAYER SUMMARY
  // ========================================================================

  /**
   * Get a lightweight summary of player preferences
   */
  async getPlayerSummary(
    playerId: string,
    env: Env
  ): Promise<{
    totalInteractions: number;
    topStyles: Array<{ style: StyleTag; weight: number }>;
    topCategories: Array<{ category: AssetCategory; weight: number }>;
    favoriteColors: Array<{ color: string; weight: number }>;
    confidence: number;
    styleSummary?: string;
  }> {
    const anonPlayerId = this.anonymizePlayerId(playerId, env);

    // Get total interactions
    const totalResult = await env.DB.prepare(
      'SELECT COUNT(*) as count FROM preference_events WHERE player_id = ?'
    ).bind(anonPlayerId).first();

    const totalInteractions = (totalResult?.count as number) || 0;

    // Get top interest vectors
    const vectorsResult = await env.DB.prepare(`
      SELECT asset_metadata, weight
      FROM interest_vectors
      WHERE player_id = ?
      ORDER BY ABS(weight) DESC
      LIMIT 50
    `).bind(anonPlayerId).all();

    // Aggregate styles and categories
    const styleWeights = new Map<StyleTag, number>();
    const categoryWeights = new Map<AssetCategory, number>();
    const colorWeights = new Map<string, number>();

    for (const row of vectorsResult.results || []) {
      const metadata = JSON.parse(row.asset_metadata as string) as AssetMetadata;
      const weight = row.weight as number;

      for (const style of metadata.styleTags) {
        styleWeights.set(style, (styleWeights.get(style) || 0) + weight);
      }

      categoryWeights.set(metadata.category, (categoryWeights.get(metadata.category) || 0) + weight);

      for (const color of metadata.colors) {
        colorWeights.set(color, (colorWeights.get(color) || 0) + weight);
      }
    }

    // Convert to sorted arrays
    const topStyles = Array.from(styleWeights.entries())
      .map(([style, weight]) => ({ style, weight }))
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 5);

    const topCategories = Array.from(categoryWeights.entries())
      .map(([category, weight]) => ({ category, weight }))
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 3);

    const favoriteColors = Array.from(colorWeights.entries())
      .map(([color, weight]) => ({ color, weight }))
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 5);

    // Calculate confidence based on interaction count
    const confidence = Math.min(1, totalInteractions / 100);

    return {
      totalInteractions,
      topStyles,
      topCategories,
      favoriteColors,
      confidence,
    };
  }

  // ========================================================================
  // ANALYSIS TRIGGERS
  // ========================================================================

  /**
   * Trigger preference analysis if enough time has passed
   */
  private async maybeTriggerAnalysis(playerId: string, env: Env): Promise<void> {
    const anonPlayerId = this.anonymizePlayerId(playerId, env);

    // Check last analysis time
    const lastAnalysis = await env.DB.prepare(
      'SELECT last_analyzed FROM player_profiles WHERE player_id = ?'
    ).bind(anonPlayerId).first();

    const now = Date.now();
    const intervalMs = parseInt(env.STYLE_SUMMARY_INTERVAL_HOURS || '6') * 60 * 60 * 1000;

    if (lastAnalysis?.last_analyzed) {
      const timeSinceLastAnalysis = now - (lastAnalysis.last_analyzed as number);
      if (timeSinceLastAnalysis < intervalMs) {
        return; // Too soon for another analysis
      }
    }

    // Queue for analysis (in production, this would go to a queue)
    await env.DB.prepare(`
      INSERT INTO analysis_queue (player_id, queued_at, status)
      VALUES (?, ?, ?)
    `).bind(anonPlayerId, now, 'pending').run();
  }

  // ========================================================================
  // DEBOUNCING
  // ========================================================================

  /**
   * Check if an event should be debounced (duplicate prevention)
   */
  private async shouldDebounceEvent(
    playerId: string,
    assetId: string,
    interactionType: InteractionType,
    env: Env
  ): Promise<boolean> {
    const anonPlayerId = this.anonymizePlayerId(playerId, env);
    const cutoff = Date.now() - DEBOUNCE_INTERVAL_MS;

    const recent = await env.DB.prepare(`
      SELECT id FROM preference_events
      WHERE player_id = ? AND asset_id = ? AND interaction_type = ? AND timestamp > ?
      LIMIT 1
    `).bind(anonPlayerId, assetId, interactionType, cutoff).first();

    return !!recent;
  }

  // ========================================================================
  // PRIVACY UTILITIES
  // ========================================================================

  /**
   * Anonymize player ID for storage
   * Uses consistent hashing so the same player always gets the same ID
   */
  private anonymizePlayerId(playerId: string, env: Env): string {
    if (env.ANONYMIZE_EMBEDDINGS !== 'true') {
      return playerId;
    }

    // Use a simple hash - in production, use proper cryptographic hashing
    const hash = this.hashString(`player_${playerId}_${envENVIRONMENT || 'dev'}`);
    return `anon_${hash.toString(36).padStart(12, '0')}`;
  }

  /**
   * Anonymize session ID for storage
   */
  private anonymizeSessionId(sessionId: string, env: Env): string {
    if (env.ANONYMIZE_EMBEDDINGS !== 'true') {
      return sessionId;
    }

    const hash = this.hashString(`session_${sessionId}_${env.ENVIRONMENT || 'dev'}`);
    return `sess_${hash.toString(36).padStart(12, '0')}`;
  }

  // ========================================================================
  // ID GENERATION
  // ========================================================================

  private generateEventId(): PreferenceEventId {
    return `evt_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
  }

  private generateSessionId(): SessionId {
    return `sess_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
  }

  private generateVectorId(playerId: string, assetId: string): string {
    return `vec_${this.hashString(`${playerId}_${assetId}`).toString(36)}`;
  }
}
