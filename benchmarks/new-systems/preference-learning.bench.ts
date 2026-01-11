/**
 * Preference Learning Performance Benchmarks
 *
 * Benchmarks for the preference learning system that captures
 * user aesthetic preferences through interest vectors.
 *
 * Performance Goals:
 * - Interest vector update: < 50ms
 * - Weight calculation: < 10ms
 * - Asset ranking: < 100ms for 1000 assets
 * - Similarity search: < 50ms
 * - Profile aggregation: < 200ms
 */

import { bench, describe } from 'vitest';
import type { BenchmarkResult } from '../common.js';

// ============================================================================
// TYPES
// ============================================================================

interface InterestVector {
  playerId: string;
  assetId: string;
  weight: number; // 0-5 scale
  interactionCount: number;
  lastInteraction: number;
  assetMetadata: AssetMetadata;
}

interface AssetMetadata {
  styleTags: string[];
  category: string;
  colors: string[];
  complexity: number;
  mood: string[];
}

interface PlayerProfile {
  playerId: string;
  preferences: Preferences;
  loraWeights: LoRAWeights;
  createdAt: number;
  updatedAt: number;
}

interface Preferences {
  styleWeights: Map<string, number>;
  colorWeights: Map<string, number>;
  categoryWeights: Map<string, number>;
  moodWeights: Map<string, number>;
}

interface LoRAWeights {
  baseAdapters: string[];
  usePersonalizedLoRA: boolean;
  personalizedLoRAVersion: number;
  weights: Record<string, number>;
}

// ============================================================================
// MOCK PREFERENCE LEARNING ENGINE
// ============================================================================

class MockPreferenceLearningEngine {
  private interestVectors = new Map<string, InterestVector>();
  private playerProfiles = new Map<string, PlayerProfile>();
  private assetMetadata = new Map<string, AssetMetadata>();

  constructor() {
    this.initializeMockData();
  }

  private initializeMockData() {
    // Initialize mock asset metadata
    const styleTags = ['pixel-art', 'realistic', 'anime', 'fantasy', 'sci-fi', 'cartoon', 'watercolor', 'oil-painting'];
    const categories = ['character', 'environment', 'item', 'ui-element', 'effect', 'music', 'sound-effect'];
    const colors = ['red', 'blue', 'green', 'yellow', 'purple', 'orange', 'black', 'white', 'gold', 'silver'];
    const moods = ['peaceful', 'exciting', 'mysterious', 'dark', 'bright', 'melancholic', 'epic', 'calm'];

    for (let i = 0; i < 10000; i++) {
      this.assetMetadata.set(`asset_${i}`, {
        styleTags: [styleTags[Math.floor(Math.random() * styleTags.length)]],
        category: categories[Math.floor(Math.random() * categories.length)],
        colors: [
          colors[Math.floor(Math.random() * colors.length)],
          colors[Math.floor(Math.random() * colors.length)],
        ],
        complexity: Math.random(),
        mood: [moods[Math.floor(Math.random() * moods.length)]],
      });
    }

    // Initialize some player data
    for (let i = 1; i <= 50; i++) {
      const playerId = `player_${i}`;
      this.playerProfiles.set(playerId, {
        playerId,
        preferences: {
          styleWeights: new Map(),
          colorWeights: new Map(),
          categoryWeights: new Map(),
          moodWeights: new Map(),
        },
        loraWeights: {
          baseAdapters: ['fantasy-rpg', 'pixel-art'],
          usePersonalizedLoRA: false,
          personalizedLoRAVersion: 0,
          weights: {},
        },
        createdAt: Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000,
        updatedAt: Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000,
      });

      // Add some interest vectors
      const assetCount = 100 + Math.floor(Math.random() * 400);
      for (let j = 0; j < assetCount; j++) {
        const assetId = `asset_${Math.floor(Math.random() * 10000)}`;
        const weight = 1 + Math.random() * 4; // 1-5 scale
        const interactionCount = 1 + Math.floor(Math.random() * 50);

        this.interestVectors.set(`${playerId}_${assetId}`, {
          playerId,
          assetId,
          weight,
          interactionCount,
          lastInteraction: Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000,
          assetMetadata: this.assetMetadata.get(assetId)!,
        });
      }
    }
  }

  /**
   * Record an interaction and update interest vector
   */
  async recordInteraction(
    playerId: string,
    assetId: string,
    interactionType: 'view' | 'like' | 'save' | 'share' | 'create'
  ): Promise<InterestVector> {
    const key = `${playerId}_${assetId}`;
    const existing = this.interestVectors.get(key);

    // Simulate processing latency
    await this.delay(5 + Math.random() * 10);

    if (existing) {
      // Update existing vector
      existing.interactionCount++;
      existing.lastInteraction = Date.now();

      // Recalculate weight based on interaction type
      const typeWeight = { view: 0.1, like: 0.5, save: 1.0, share: 1.5, create: 2.0 };
      existing.weight = Math.min(5, existing.weight + typeWeight[interactionType]);

      this.interestVectors.set(key, existing);
      return existing;
    }

    // Create new interest vector
    const metadata = this.assetMetadata.get(assetId) || {
      styleTags: [],
      category: 'unknown',
      colors: [],
      complexity: 0.5,
      mood: [],
    };

    const typeWeight = { view: 0.1, like: 0.5, save: 1.0, share: 1.5, create: 2.0 };
    const newVector: InterestVector = {
      playerId,
      assetId,
      weight: typeWeight[interactionType],
      interactionCount: 1,
      lastInteraction: Date.now(),
      assetMetadata: metadata,
    };

    this.interestVectors.set(key, newVector);
    return newVector;
  }

  /**
   * Calculate interest weight based on interactions
   */
  calculateWeight(interactions: Array<{ type: string; timestamp: number }>): number {
    let weight = 0;
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;

    for (const interaction of interactions) {
      const typeWeight: Record<string, number> = {
        view: 0.1,
        like: 0.5,
        save: 1.0,
        share: 1.5,
        create: 2.0,
      };

      const recencyDecay = Math.exp(-(now - interaction.timestamp) / (30 * dayMs)); // 30-day half-life
      weight += typeWeight[interaction.type] * recencyDecay;
    }

    return Math.min(5, weight);
  }

  /**
   * Get ranked assets for a player
   */
  async getRankedAssets(playerId: string, limit = 100): Promise<Array<{ assetId: string; score: number }>> {
    // Simulate query latency
    await this.delay(10 + Math.random() * 20);

    const playerVectors: InterestVector[] = [];
    for (const vector of this.interestVectors.values()) {
      if (vector.playerId === playerId) {
        playerVectors.push(vector);
      }
    }

    // Sort by weight
    playerVectors.sort((a, b) => b.weight - a.weight);

    return playerVectors.slice(0, limit).map(v => ({
      assetId: v.assetId,
      score: v.weight,
    }));
  }

  /**
   * Find similar assets based on metadata
   */
  async findSimilarAssets(assetId: string, limit = 10): Promise<Array<{ assetId: string; similarity: number }>> {
    // Simulate processing latency
    await this.delay(5 + Math.random() * 15);

    const target = this.assetMetadata.get(assetId);
    if (!target) return [];

    const similarities: Array<{ assetId: string; similarity: number }> = [];

    for (const [id, metadata] of this.assetMetadata.entries()) {
      if (id === assetId) continue;

      const similarity = this.calculateSimilarity(target, metadata);
      similarities.push({ assetId: id, similarity });
    }

    similarities.sort((a, b) => b.similarity - a.similarity);
    return similarities.slice(0, limit);
  }

  /**
   * Calculate similarity between two asset metadata
   */
  private calculateSimilarity(a: AssetMetadata, b: AssetMetadata): number {
    let score = 0;

    // Style tag match
    const styleMatch = a.styleTags.some(tag => b.styleTags.includes(tag));
    if (styleMatch) score += 0.3;

    // Category match
    if (a.category === b.category) score += 0.3;

    // Color overlap
    const colorOverlap = a.colors.filter(c => b.colors.includes(c)).length;
    score += (colorOverlap / Math.max(a.colors.length, b.colors.length)) * 0.2;

    // Mood match
    const moodMatch = a.mood.some(m => b.mood.includes(m));
    if (moodMatch) score += 0.2;

    // Complexity similarity
    const complexityDiff = Math.abs(a.complexity - b.complexity);
    score += (1 - complexityDiff) * 0.1;

    return Math.min(1, score);
  }

  /**
   * Aggregate player profile from interest vectors
   */
  async aggregatePlayerProfile(playerId: string): Promise<PlayerProfile> {
    // Simulate aggregation latency
    await this.delay(15 + Math.random() * 25);

    const profile = this.playerProfiles.get(playerId);
    if (!profile) {
      throw new Error(`Player ${playerId} not found`);
    }

    const styleWeights = new Map<string, number>();
    const colorWeights = new Map<string, number>();
    const categoryWeights = new Map<string, number>();
    const moodWeights = new Map<string, number>();

    // Aggregate from interest vectors
    for (const vector of this.interestVectors.values()) {
      if (vector.playerId !== playerId) continue;

      const metadata = vector.assetMetadata;
      const weight = vector.weight;

      // Style weights
      for (const tag of metadata.styleTags) {
        styleWeights.set(tag, (styleWeights.get(tag) || 0) + weight);
      }

      // Color weights
      for (const color of metadata.colors) {
        colorWeights.set(color, (colorWeights.get(color) || 0) + weight);
      }

      // Category weights
      categoryWeights.set(metadata.category, (categoryWeights.get(metadata.category) || 0) + weight);

      // Mood weights
      for (const mood of metadata.mood) {
        moodWeights.set(mood, (moodWeights.get(mood) || 0) + weight);
      }
    }

    profile.preferences = { styleWeights, colorWeights, categoryWeights, moodWeights };
    profile.updatedAt = Date.now();

    return profile;
  }

  /**
   * Get high-weight assets for training
   */
  async getHighWeightAssets(playerId: string, threshold = 3.0): Promise<InterestVector[]> {
    // Simulate query latency
    await this.delay(8 + Math.random() * 15);

    const results: InterestVector[] = [];
    for (const vector of this.interestVectors.values()) {
      if (vector.playerId === playerId && vector.weight >= threshold) {
        results.push(vector);
      }
    }

    results.sort((a, b) => b.weight - a.weight);
    return results;
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// ============================================================================
// BENCHMARKS
// ============================================================================

const preferenceEngine = new MockPreferenceLearningEngine();

export const PREFERENCE_TARGETS = {
  interestVectorUpdate: 50, // ms
  weightCalculation: 10, // ms
  assetRanking: 100, // ms for 1000 assets
  similaritySearch: 50, // ms
  profileAggregation: 200, // ms
  highWeightQuery: 30, // ms
} as const;

describe('Preference Learning - Interest Vector Updates', () => {
  bench('Record new interaction (view)', async () => {
    await preferenceEngine.recordInteraction('player_1', `asset_${Math.floor(Math.random() * 10000)}`, 'view');
  });

  bench('Record new interaction (like)', async () => {
    await preferenceEngine.recordInteraction('player_1', `asset_${Math.floor(Math.random() * 10000)}`, 'like');
  });

  bench('Record new interaction (save)', async () => {
    await preferenceEngine.recordInteraction('player_1', `asset_${Math.floor(Math.random() * 10000)}`, 'save');
  });

  bench('Update existing interaction', async () => {
    await preferenceEngine.recordInteraction('player_1', 'asset_0', 'like');
  });

  bench('Batch interactions (100)', async () => {
    for (let i = 0; i < 100; i++) {
      await preferenceEngine.recordInteraction(`player_${i % 50}`, `asset_${i}`, 'view');
    }
  });
});

describe('Preference Learning - Weight Calculation', () => {
  bench('Calculate weight from interactions (10)', () => {
    const interactions = Array.from({ length: 10 }, (_, i) => ({
      type: ['view', 'like', 'save'][Math.floor(Math.random() * 3)],
      timestamp: Date.now() - i * 1000 * 60 * 60,
    }));
    preferenceEngine.calculateWeight(interactions);
  });

  bench('Calculate weight from interactions (100)', () => {
    const interactions = Array.from({ length: 100 }, (_, i) => ({
      type: ['view', 'like', 'save', 'share', 'create'][Math.floor(Math.random() * 5)],
      timestamp: Date.now() - i * 1000 * 60 * 60,
    }));
    preferenceEngine.calculateWeight(interactions);
  });
});

describe('Preference Learning - Asset Ranking', () => {
  bench('Get ranked assets (top 100)', async () => {
    await preferenceEngine.getRankedAssets('player_1', 100);
  });

  bench('Get ranked assets (top 1000)', async () => {
    await preferenceEngine.getRankedAssets('player_1', 1000);
  });
});

describe('Preference Learning - Similarity Search', () => {
  bench('Find similar assets (top 10)', async () => {
    await preferenceEngine.findSimilarAssets('asset_0', 10);
  });

  bench('Find similar assets (top 100)', async () => {
    await preferenceEngine.findSimilarAssets('asset_0', 100);
  });
});

describe('Preference Learning - Profile Aggregation', () => {
  bench('Aggregate player profile (100 interactions)', async () => {
    await preferenceEngine.aggregatePlayerProfile('player_1');
  });

  bench('Aggregate player profile (500 interactions)', async () => {
    await preferenceEngine.aggregatePlayerProfile('player_2');
  });
});

describe('Preference Learning - High Weight Queries', () => {
  bench('Get high-weight assets (threshold 3.0)', async () => {
    await preferenceEngine.getHighWeightAssets('player_1', 3.0);
  });

  bench('Get high-weight assets (threshold 4.0)', async () => {
    await preferenceEngine.getHighWeightAssets('player_1', 4.0);
  });
});

describe('Preference Learning - Metadata Similarity', () => {
  bench('Calculate similarity (exact match)', () => {
    const engine = new MockPreferenceLearningEngine();
    const metadata1: AssetMetadata = {
      styleTags: ['fantasy', 'pixel-art'],
      category: 'character',
      colors: ['red', 'blue'],
      complexity: 0.5,
      mood: ['epic'],
    };
    const metadata2: AssetMetadata = {
      styleTags: ['fantasy', 'pixel-art'],
      category: 'character',
      colors: ['red', 'blue'],
      complexity: 0.5,
      mood: ['epic'],
    };
    engine['calculateSimilarity'](metadata1, metadata2);
  });

  bench('Calculate similarity (partial match)', () => {
    const engine = new MockPreferenceLearningEngine();
    const metadata1: AssetMetadata = {
      styleTags: ['fantasy', 'pixel-art'],
      category: 'character',
      colors: ['red', 'blue'],
      complexity: 0.5,
      mood: ['epic'],
    };
    const metadata2: AssetMetadata = {
      styleTags: ['sci-fi', 'realistic'],
      category: 'character',
      colors: ['blue', 'green'],
      complexity: 0.7,
      mood: ['mysterious'],
    };
    engine['calculateSimilarity'](metadata1, metadata2);
  });
});

describe('Preference Learning - Batch Operations', () => {
  bench('Batch record interactions (1000)', async () => {
    for (let i = 0; i < 1000; i++) {
      await preferenceEngine.recordInteraction(`player_${i % 50}`, `asset_${i}`, 'view');
    }
  });
});

// ============================================================================
// ANALYSIS FUNCTIONS
// ============================================================================

export function getPreferenceTargets() {
  return PREFERENCE_TARGETS;
}

export function analyzePreferenceResults(results: BenchmarkResult[]): {
  passed: string[];
  failed: string[];
  recommendations: string[];
} {
  const passed: string[] = [];
  const failed: string[] = [];
  const recommendations: string[] = [];

  for (const result of results) {
    let target = Infinity;

    if (result.name.includes('Record') || result.name.includes('Update existing')) {
      target = PREFERENCE_TARGETS.interestVectorUpdate;
    } else if (result.name.includes('Calculate weight')) {
      target = PREFERENCE_TARGETS.weightCalculation;
    } else if (result.name.includes('Get ranked assets')) {
      target = PREFERENCE_TARGETS.assetRanking;
    } else if (result.name.includes('Find similar')) {
      target = PREFERENCE_TARGETS.similaritySearch;
    } else if (result.name.includes('Aggregate player')) {
      target = PREFERENCE_TARGETS.profileAggregation;
    } else if (result.name.includes('Get high-weight')) {
      target = PREFERENCE_TARGETS.highWeightQuery;
    }

    if (target !== Infinity) {
      if (result.mean <= target) {
        passed.push(result.name);
      } else {
        failed.push(result.name);
        const ratio = (result.mean / target).toFixed(1);
        recommendations.push(`${result.name} is ${ratio}x slower than target (${result.mean.toFixed(1)}ms vs ${target}ms)`);
      }
    }
  }

  if (failed.some(f => f.includes('Aggregate'))) {
    recommendations.push('Consider caching aggregated profiles and updating incrementally');
  }

  if (failed.some(f => f.includes('similar'))) {
    recommendations.push('Implement vector indexing for faster similarity search');
  }

  return { passed, failed, recommendations };
}
