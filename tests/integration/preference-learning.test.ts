/**
 * Integration Tests: Preference Learning Worker
 *
 * Tests the closed-loop generative pipeline for learning
 * player preferences through behavioral observation.
 *
 * @testsuite Preference Learning
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  createMockEnv,
  generateStudentId,
  assertInRange,
  measureTime,
} from '@helpers/fixtures';

// ============================================================================
// Types for Preference Learning
// ============================================================================

type InteractionType =
  | 'favorite'
  | 'share'
  | 'remix'
  | 'equip'
  | 'view'
  | 'dwell'
  | 'delete'
  | 'hide'
  | 'report';

interface InteractionEvent {
  playerId: string;
  assetId: string;
  interactionType: InteractionType;
  dwellTimeMs?: number;
  timestamp: number;
  assetMetadata: {
    id: string;
    category: string;
    styleTags: string[];
    colors: string[];
  };
}

interface InterestVector {
  playerId: string;
  assetId: string;
  weight: number;
  sampleCount: number;
  lastUpdated: number;
}

interface PreferenceProfile {
  playerId: string;
  styleSummary: string;
  primaryStyles: Array<{ style: string; confidence: number }>;
  colorPalette: {
    dominant: string[];
    accent: string[];
    avoid: string[];
  };
  lastAnalyzed: number;
}

interface StyleAnalysis {
  styleSummary: string;
  primaryStyles: Array<{ style: string; confidence: number }>;
  colorPalette: {
    dominant: string[];
    accent: string[];
    avoid: string[];
  };
}

interface LoRAWeights {
  baseModel: string;
  adapterWeights: Record<string, number>;
  usePersonalizedLoRA: boolean;
  personalizedLoRAVersion?: number;
}

interface TrainingJob {
  jobId: string;
  playerId: string;
  status: 'queued' | 'running' | 'completed' | 'failed';
  startedAt?: number;
  completedAt?: number;
  sampleCount: number;
}

// ============================================================================
// Mock Preference Learning Service
// ============================================================================

class MockPreferenceLearningService {
  private interactions = new Map<string, InteractionEvent>();
  private interestVectors = new Map<string, InterestVector>();
  private profiles = new Map<string, PreferenceProfile>();
  private trainingJobs = new Map<string, TrainingJob>();
  private privacySettings = new Map<string, PrivacySettings>();

  // Interaction weights
  private readonly weights: Record<InteractionType, number> = {
    favorite: 5.0,
    share: 3.0,
    remix: 4.0,
    equip: 1.0,
    view: 0.1,
    dwell: 0.05,
    delete: -5.0,
    hide: -2.0,
    report: -10.0,
  };

  // Minimum samples before analysis
  private readonly MIN_SAMPLES = 10;

  // Track interaction
  trackInteraction(event: InteractionEvent): void {
    this.interactions.set(`${event.playerId}_${event.assetId}_${event.timestamp}`, event);
    this.updateInterestVector(event);
  }

  private updateInterestVector(event: InteractionEvent): void {
    const key = `${event.playerId}_${event.assetId}`;
    const existing = this.interestVectors.get(key);

    // Calculate weight
    let weight = this.weights[event.interactionType];
    if (event.interactionType === 'dwell' && event.dwellTimeMs) {
      weight += (event.dwellTimeMs / 1000) * 0.05;
    }

    if (existing) {
      existing.weight += weight;
      existing.sampleCount++;
      existing.lastUpdated = event.timestamp;
    } else {
      this.interestVectors.set(key, {
        playerId: event.playerId,
        assetId: event.assetId,
        weight,
        sampleCount: 1,
        lastUpdated: event.timestamp,
      });
    }
  }

  // Get interest vectors for player
  getInterestVectors(playerId: string): InterestVector[] {
    return Array.from(this.interestVectors.values())
      .filter(v => v.playerId === playerId)
      .sort((a, b) => b.weight - a.weight);
  }

  // Get player summary
  getPlayerSummary(playerId: string): {
    totalInteractions: number;
    totalAssets: number;
    positiveAssets: number;
    negativeAssets: number;
    averageEngagement: number;
  } {
    const vectors = this.interestVectors.values();
    const playerVectors = Array.from(vectors).filter(v => v.playerId === playerId);

    const positiveAssets = playerVectors.filter(v => v.weight > 0).length;
    const negativeAssets = playerVectors.filter(v => v.weight < 0).length;
    const totalWeight = playerVectors.reduce((sum, v) => sum + Math.abs(v.weight), 0);
    const averageEngagement = playerVectors.length > 0 ? totalWeight / playerVectors.length : 0;

    return {
      totalInteractions: playerVectors.reduce((sum, v) => sum + v.sampleCount, 0),
      totalAssets: playerVectors.length,
      positiveAssets,
      negativeAssets,
      averageEngagement,
    };
  }

  // Analyze preferences
  async analyzePreferences(playerId: string): Promise<PreferenceProfile> {
    const vectors = this.getInterestVectors(playerId);

    if (vectors.length < this.MIN_SAMPLES) {
      throw new Error(`Insufficient data: need ${this.MIN_SAMPLES} samples, got ${vectors.length}`);
    }

    // Collect top assets for style analysis
    const topAssets = vectors.slice(0, Math.min(20, vectors.length));

    // Analyze styles
    const styleCounts = new Map<string, number>();
    const colorCounts = new Map<string, number>();

    for (const vector of topAssets) {
      // Get interaction to retrieve metadata
      const interaction = Array.from(this.interactions.values()).find(
        i => i.playerId === playerId && i.assetId === vector.assetId
      );

      if (interaction) {
        for (const style of interaction.assetMetadata.styleTags) {
          styleCounts.set(style, (styleCounts.get(style) || 0) + vector.weight);
        }

        for (const color of interaction.assetMetadata.colors) {
          colorCounts.set(color, (colorCounts.get(color) || 0) + vector.weight);
        }
      }
    }

    // Extract primary styles
    const totalStyleWeight = Array.from(styleCounts.values()).reduce((a, b) => a + b, 0);
    const primaryStyles = Array.from(styleCounts.entries())
      .map(([style, weight]) => ({ style, confidence: weight / totalStyleWeight }))
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, 5);

    // Extract color palette
    const sortedColors = Array.from(colorCounts.entries()).sort((a, b) => b[1] - a[1]);
    const colorPalette = {
      dominant: sortedColors.slice(0, 3).map(c => c[0]),
      accent: sortedColors.slice(3, 5).map(c => c[0]),
      avoid: [], // Could determine least used colors
    };

    // Generate style summary
    const styleSummary = this.generateStyleSummary(primaryStyles, colorPalette);

    const profile: PreferenceProfile = {
      playerId,
      styleSummary,
      primaryStyles,
      colorPalette,
      lastAnalyzed: Date.now(),
    };

    this.profiles.set(playerId, profile);
    return profile;
  }

  private generateStyleSummary(
    styles: Array<{ style: string; confidence: number }>,
    colors: { dominant: string[] }
  ): string {
    const topStyles = styles.slice(0, 3).map(s => s.style).join(', ');
    return `${topStyles} aesthetic with ${colors.dominant[0] || 'neutral'} tones`;
  }

  // Calculate LoRA weights
  calculateLoRAWeights(playerId: string): LoRAWeights {
    const profile = this.profiles.get(playerId);
    const vectors = this.getInterestVectors(playerId);

    const adapterWeights: Record<string, number> = {};

    // Base weights from style profile
    if (profile) {
      for (const style of profile.primaryStyles) {
        adapterWeights[style.style] = style.confidence;
      }
    } else {
      // Default weights
      adapterWeights['default'] = 0.5;
    }

    return {
      baseModel: 'stable-diffusion-3.5',
      adapterWeights,
      usePersonalizedLoRA: vectors.length >= 100,
      personalizedLoRAVersion: vectors.length >= 100 ? 1 : undefined,
    };
  }

  // Generate with preferences
  async generateWithPreferences(
    playerId: string,
    prompt: string,
    options?: {
      variations?: number;
      targetCategory?: string;
      width?: number;
      height?: number;
    }
  ): Promise<{ assets: Array<{ url: string; prompt: string }>; usedWeights: LoRAWeights }> {
    const weights = this.calculateLoRAWeights(playerId);
    const variations = options?.variations || 4;

    const assets = Array.from({ length: variations }, (_, i) => ({
      url: `r2://generated/${playerId}_${Date.now()}_${i}.png`,
      prompt: `${prompt} (${weights.adapterWeights['default'] ? 'default' : 'styled'})`,
    }));

    return { assets, usedWeights: weights };
  }

  // Training job management
  startTrainingJob(playerId: string): TrainingJob {
    const vectors = this.getInterestVectors(playerId);

    if (vectors.length < 100) {
      throw new Error(`Insufficient data for training: need 100 samples, got ${vectors.length}`);
    }

    const jobId = `training_${Date.now()}`;
    const job: TrainingJob = {
      jobId,
      playerId,
      status: 'queued',
      sampleCount: vectors.length,
    };

    this.trainingJobs.set(jobId, job);
    return job;
  }

  getTrainingJob(jobId: string): TrainingJob | undefined {
    return this.trainingJobs.get(jobId);
  }

  getTrainingJobs(playerId: string): TrainingJob[] {
    return Array.from(this.trainingJobs.values()).filter(j => j.playerId === playerId);
  }

  // Privacy settings
  setPrivacySettings(playerId: string, settings: PrivacySettings): void {
    this.privacySettings.set(playerId, settings);
  }

  getPrivacySettings(playerId: string): PrivacySettings {
    return this.privacySettings.get(playerId) || {
      allowTracking: true,
      allowPersonalizedTraining: false,
      allowAnonymousSharing: false,
      retentionDays: 365,
      anonymizeEmbeddings: true,
    };
  }

  // Data deletion (GDPR)
  deletePlayerData(playerId: string, options: {
    interactions?: boolean;
    profile?: boolean;
    personalizedModels?: boolean;
    trainingData?: boolean;
  }): { deleted: number } {
    let deleted = 0;

    if (options.interactions !== false) {
      for (const [key, interaction] of this.interactions) {
        if (interaction.playerId === playerId) {
          this.interactions.delete(key);
          deleted++;
        }
      }
    }

    if (options.profile !== false) {
      this.profiles.delete(playerId);
      deleted++;
    }

    if (options.trainingData !== false) {
      for (const [key, vector] of this.interestVectors) {
        if (vector.playerId === playerId) {
          this.interestVectors.delete(key);
          deleted++;
        }
      }
    }

    if (options.personalizedModels !== false) {
      for (const [key, job] of this.trainingJobs) {
        if (job.playerId === playerId) {
          this.trainingJobs.delete(key);
          deleted++;
        }
      }
    }

    return { deleted };
  }

  // Statistics
  getStatistics(): {
    totalInteractions: number;
    totalPlayers: number;
    totalInterestVectors: number;
    avgInteractionsPerPlayer: number;
  } {
    const interactions = Array.from(this.interactions.values());
    const players = new Set(interactions.map(i => i.playerId));

    return {
      totalInteractions: interactions.length,
      totalPlayers: players.size,
      totalInterestVectors: this.interestVectors.size,
      avgInteractionsPerPlayer: players.size > 0 ? interactions.length / players.size : 0,
    };
  }

  reset(): void {
    this.interactions.clear();
    this.interestVectors.clear();
    this.profiles.clear();
    this.trainingJobs.clear();
    this.privacySettings.clear();
  }
}

interface PrivacySettings {
  allowTracking: boolean;
  allowPersonalizedTraining: boolean;
  allowAnonymousSharing: boolean;
  retentionDays: number;
  anonymizeEmbeddings: boolean;
}

// ============================================================================
// Test Suite
// ============================================================================

describe('Integration: Preference Learning', () => {
  let service: MockPreferenceLearningService;
  let env: ReturnType<typeof createMockEnv>;

  beforeEach(() => {
    service = new MockPreferenceLearningService();
    env = createMockEnv();
  });

  afterEach(() => {
    service.reset();
  });

  // ========================================================================
  // Interaction Tracking Tests
  // ========================================================================

  describe('Interaction Tracking', () => {
    it('should track view interaction', () => {
      const playerId = generateStudentId();
      const event: InteractionEvent = {
        playerId,
        assetId: 'asset_001',
        interactionType: 'view',
        timestamp: Date.now(),
        assetMetadata: {
          id: 'asset_001',
          category: 'sprite',
          styleTags: ['cyberpunk', 'neon'],
          colors: ['#00ff9f', '#0a0a0a'],
        },
      };

      service.trackInteraction(event);

      const summary = service.getPlayerSummary(playerId);
      expect(summary.totalInteractions).toBe(1);
      expect(summary.totalAssets).toBe(1);
    });

    it('should track favorite interaction with high weight', () => {
      const playerId = generateStudentId();
      const event: InteractionEvent = {
        playerId,
        assetId: 'asset_002',
        interactionType: 'favorite',
        timestamp: Date.now(),
        assetMetadata: {
          id: 'asset_002',
          category: 'character',
          styleTags: ['fantasy'],
          colors: ['#ffd700', '#8b4513'],
        },
      };

      service.trackInteraction(event);

      const vectors = service.getInterestVectors(playerId);
      expect(vectors[0].weight).toBe(5.0);
    });

    it('should track dwell time correctly', () => {
      const playerId = generateStudentId();
      const event: InteractionEvent = {
        playerId,
        assetId: 'asset_003',
        interactionType: 'dwell',
        dwellTimeMs: 10000, // 10 seconds
        timestamp: Date.now(),
        assetMetadata: {
          id: 'asset_003',
          category: 'prop',
          styleTags: ['scifi'],
          colors: ['#00ffff'],
        },
      };

      service.trackInteraction(event);

      const vectors = service.getInterestVectors(playerId);
      // Base weight (0.05) + dwell time weight (10 * 0.05 = 0.5)
      expect(vectors[0].weight).toBeCloseTo(0.55, 1);
    });

    it('should track negative interactions', () => {
      const playerId = generateStudentId();

      service.trackInteraction({
        playerId,
        assetId: 'asset_004',
        interactionType: 'delete',
        timestamp: Date.now(),
        assetMetadata: {
          id: 'asset_004',
          category: 'sprite',
          styleTags: ['ugly'],
          colors: ['#ff0000'],
        },
      });

      const vectors = service.getInterestVectors(playerId);
      expect(vectors[0].weight).toBe(-5.0);
    });

    it('should accumulate multiple interactions for same asset', () => {
      const playerId = generateStudentId();
      const assetId = 'asset_005';

      service.trackInteraction({
        playerId,
        assetId,
        interactionType: 'view',
        timestamp: Date.now(),
        assetMetadata: {
          id: assetId,
          category: 'sprite',
          styleTags: ['test'],
          colors: ['#ffffff'],
        },
      });

      service.trackInteraction({
        playerId,
        assetId,
        interactionType: 'favorite',
        timestamp: Date.now() + 1000,
        assetMetadata: {
          id: assetId,
          category: 'sprite',
          styleTags: ['test'],
          colors: ['#ffffff'],
        },
      });

      const vectors = service.getInterestVectors(playerId);
      expect(vectors[0].weight).toBeCloseTo(5.1, 1);
      expect(vectors[0].sampleCount).toBe(2);
    });
  });

  // ========================================================================
  // Preference Analysis Tests
  // ========================================================================

  describe('Preference Analysis', () => {
    it('should require minimum samples before analysis', () => {
      const playerId = generateStudentId();

      // Only add a few interactions
      for (let i = 0; i < 5; i++) {
        service.trackInteraction({
          playerId,
          assetId: `asset_${i}`,
          interactionType: 'view',
          timestamp: Date.now(),
          assetMetadata: {
            id: `asset_${i}`,
            category: 'sprite',
            styleTags: ['cyberpunk'],
            colors: ['#00ff9f'],
          },
        });
      }

      expect(service.analyzePreferences(playerId)).rejects.toThrow();
    });

    it('should analyze preferences with sufficient data', async () => {
      const playerId = generateStudentId();

      // Add enough interactions
      for (let i = 0; i < 10; i++) {
        service.trackInteraction({
          playerId,
          assetId: `asset_${i}`,
          interactionType: i % 2 === 0 ? 'favorite' : 'view',
          timestamp: Date.now() + i * 1000,
          assetMetadata: {
            id: `asset_${i}`,
            category: 'sprite',
            styleTags: i % 3 === 0 ? ['cyberpunk'] : i % 3 === 1 ? ['industrial'] : ['neon'],
            colors: ['#00ff9f', '#0a0a0a', '#ff006e'],
          },
        });
      }

      const profile = await service.analyzePreferences(playerId);

      expect(profile.playerId).toBe(playerId);
      expect(profile.styleSummary).toBeDefined();
      expect(profile.primaryStyles.length).toBeGreaterThan(0);
      expect(profile.colorPalette.dominant.length).toBeGreaterThan(0);
    });

    it('should extract style preferences correctly', async () => {
      const playerId = generateStudentId();

      const styles = ['cyberpunk', 'cyberpunk', 'cyberpunk', 'industrial', 'neon'];

      for (let i = 0; i < styles.length; i++) {
        service.trackInteraction({
          playerId,
          assetId: `asset_style_${i}`,
          interactionType: 'favorite',
          timestamp: Date.now() + i * 1000,
          assetMetadata: {
            id: `asset_style_${i}`,
            category: 'sprite',
            styleTags: [styles[i]],
            colors: ['#00ff9f'],
          },
        });
      }

      // Add more to reach minimum
      for (let i = 0; i < 5; i++) {
        service.trackInteraction({
          playerId,
          assetId: `asset_extra_${i}`,
          interactionType: 'view',
          timestamp: Date.now() + 1000,
          assetMetadata: {
            id: `asset_extra_${i}`,
            category: 'sprite',
            styleTags: ['cyberpunk'],
            colors: ['#00ff9f'],
          },
        });
      }

      const profile = await service.analyzePreferences(playerId);

      expect(profile.primaryStyles[0].style).toBe('cyberpunk');
      expect(profile.primaryStyles[0].confidence).toBeGreaterThan(0.5);
    });

    it('should extract color preferences', async () => {
      const playerId = generateStudentId();

      for (let i = 0; i < 15; i++) {
        service.trackInteraction({
          playerId,
          assetId: `asset_color_${i}`,
          interactionType: 'favorite',
          timestamp: Date.now() + i * 1000,
          assetMetadata: {
            id: `asset_color_${i}`,
            category: 'sprite',
            styleTags: ['test'],
            colors: i % 3 === 0 ? ['#00ff9f'] : i % 3 === 1 ? ['#0a0a0a'] : ['#ff6b35'],
          },
        });
      }

      const profile = await service.analyzePreferences(playerId);

      expect(profile.colorPalette.dominant.length).toBe(3);
    });
  });

  // ========================================================================
  // LoRA Weight Calculation Tests
  // ========================================================================

  describe('LoRA Weight Calculation', () => {
    it('should calculate default weights without profile', () => {
      const playerId = generateStudentId();
      const weights = service.calculateLoRAWeights(playerId);

      expect(weights.baseModel).toBe('stable-diffusion-3.5');
      expect(weights.adapterWeights['default']).toBe(0.5);
      expect(weights.usePersonalizedLoRA).toBe(false);
    });

    it('should calculate style-based weights with profile', async () => {
      const playerId = generateStudentId();

      // Create profile
      for (let i = 0; i < 10; i++) {
        service.trackInteraction({
          playerId,
          assetId: `asset_${i}`,
          interactionType: 'favorite',
          timestamp: Date.now() + i * 1000,
          assetMetadata: {
            id: `asset_${i}`,
            category: 'sprite',
            styleTags: ['cyberpunk'],
            colors: ['#00ff9f'],
          },
        });
      }

      await service.analyzePreferences(playerId);
      const weights = service.calculateLoRAWeights(playerId);

      expect(weights.adapterWeights['cyberpunk']).toBeDefined();
      expect(weights.adapterWeights['cyberpunk']).toBeGreaterThan(0);
    });

    it('should enable personalized LoRA with sufficient data', () => {
      const playerId = generateStudentId();

      // Add lots of interactions
      for (let i = 0; i < 100; i++) {
        service.trackInteraction({
          playerId,
          assetId: `asset_${i}`,
          interactionType: 'view',
          timestamp: Date.now() + i * 1000,
          assetMetadata: {
            id: `asset_${i}`,
            category: 'sprite',
            styleTags: ['test'],
            colors: ['#ffffff'],
          },
        });
      }

      const weights = service.calculateLoRAWeights(playerId);

      expect(weights.usePersonalizedLoRA).toBe(true);
      expect(weights.personalizedLoRAVersion).toBe(1);
    });
  });

  // ========================================================================
  // Preference-Based Generation Tests
  // ========================================================================

  describe('Preference-Based Generation', () => {
    it('should generate with learned preferences', async () => {
      const playerId = generateStudentId();

      // Build preference profile
      for (let i = 0; i < 10; i++) {
        service.trackInteraction({
          playerId,
          assetId: `asset_${i}`,
          interactionType: 'favorite',
          timestamp: Date.now() + i * 1000,
          assetMetadata: {
            id: `asset_${i}`,
            category: 'sprite',
            styleTags: ['cyberpunk', 'neon'],
            colors: ['#00ff9f', '#0a0a0a'],
          },
        });
      }

      await service.analyzePreferences(playerId);

      const result = await service.generateWithPreferences(
        playerId,
        'futuristic weapon',
        { variations: 2 }
      );

      expect(result.assets).toHaveLength(2);
      expect(result.usedWeights).toBeDefined();
    });

    it('should use default weights for new players', async () => {
      const playerId = generateStudentId();

      const result = await service.generateWithPreferences(
        playerId,
        'test asset'
      );

      expect(result.usedWeights.adapterWeights['default']).toBe(0.5);
      expect(result.usedWeights.usePersonalizedLoRA).toBe(false);
    });
  });

  // ========================================================================
  // Privacy Tests
  // ========================================================================

  describe('Privacy', () => {
    it('should respect privacy settings', () => {
      const playerId = generateStudentId();

      const settings: PrivacySettings = {
        allowTracking: true,
        allowPersonalizedTraining: false,
        allowAnonymousSharing: false,
        retentionDays: 30,
        anonymizeEmbeddings: true,
      };

      service.setPrivacySettings(playerId, settings);

      const retrieved = service.getPrivacySettings(playerId);

      expect(retrieved.allowTracking).toBe(true);
      expect(retrieved.allowPersonalizedTraining).toBe(false);
      expect(retrieved.retentionDays).toBe(30);
    });

    it('should use default privacy settings when not set', () => {
      const playerId = generateStudentId();

      const settings = service.getPrivacySettings(playerId);

      expect(settings.allowTracking).toBe(true);
      expect(settings.allowPersonalizedTraining).toBe(false);
      expect(settings.anonymizeEmbeddings).toBe(true);
    });

    it('should delete player data on request', () => {
      const playerId = generateStudentId();

      // Add some data
      for (let i = 0; i < 5; i++) {
        service.trackInteraction({
          playerId,
          assetId: `asset_${i}`,
          interactionType: 'view',
          timestamp: Date.now() + i * 1000,
          assetMetadata: {
            id: `asset_${i}`,
            category: 'sprite',
            styleTags: ['test'],
            colors: ['#ffffff'],
          },
        });
      }

      const summaryBefore = service.getPlayerSummary(playerId);
      expect(summaryBefore.totalAssets).toBe(5);

      // Delete all data
      const result = service.deletePlayerData(playerId, {
        interactions: true,
        profile: true,
        trainingData: true,
      });

      expect(result.deleted).toBeGreaterThan(0);

      const summaryAfter = service.getPlayerSummary(playerId);
      expect(summaryAfter.totalAssets).toBe(0);
    });

    it('should support selective data deletion', () => {
      const playerId = generateStudentId();

      // Add interactions
      for (let i = 0; i < 5; i++) {
        service.trackInteraction({
          playerId,
          assetId: `asset_${i}`,
          interactionType: 'view',
          timestamp: Date.now() + i * 1000,
          assetMetadata: {
            id: `asset_${i}`,
            category: 'sprite',
            styleTags: ['test'],
            colors: ['#ffffff'],
          },
        });
      }

      // Delete only interactions, keep vectors (for this test)
      const result = service.deletePlayerData(playerId, {
        interactions: true,
        profile: false,
        trainingData: false,
      });

      expect(result.deleted).toBe(5);
    });
  });

  // ========================================================================
  // Training Job Tests
  // ========================================================================

  describe('Training Jobs', () => {
    it('should create training job with sufficient data', () => {
      const playerId = generateStudentId();

      // Add 100 interactions
      for (let i = 0; i < 100; i++) {
        service.trackInteraction({
          playerId,
          assetId: `asset_${i}`,
          interactionType: i % 3 === 0 ? 'favorite' : 'view',
          timestamp: Date.now() + i * 100,
          assetMetadata: {
            id: `asset_${i}`,
            category: 'sprite',
            styleTags: ['test'],
            colors: ['#ffffff'],
          },
        });
      }

      const job = service.startTrainingJob(playerId);

      expect(job.jobId).toBeDefined();
      expect(job.playerId).toBe(playerId);
      expect(job.sampleCount).toBe(100);
      expect(job.status).toBe('queued');
    });

    it('should reject training job with insufficient data', () => {
      const playerId = generateStudentId();

      // Only add 50 interactions
      for (let i = 0; i < 50; i++) {
        service.trackInteraction({
          playerId,
          assetId: `asset_${i}`,
          interactionType: 'view',
          timestamp: Date.now() + i * 100,
          assetMetadata: {
            id: `asset_${i}`,
            category: 'sprite',
            styleTags: ['test'],
            colors: ['#ffffff'],
          },
        });
      }

      expect(() => service.startTrainingJob(playerId)).toThrow();
    });

    it('should retrieve training jobs for player', () => {
      const playerId = generateStudentId();

      // Add 100 interactions
      for (let i = 0; i < 100; i++) {
        service.trackInteraction({
          playerId,
          assetId: `asset_${i}`,
          interactionType: 'view',
          timestamp: Date.now() + i * 100,
          assetMetadata: {
            id: `asset_${i}`,
            category: 'sprite',
            styleTags: ['test'],
            colors: ['#ffffff'],
          },
        });
      }

      const job = service.startTrainingJob(playerId);
      const jobs = service.getTrainingJobs(playerId);

      expect(jobs).toHaveLength(1);
      expect(jobs[0].jobId).toBe(job.jobId);
    });
  });

  // ========================================================================
  // Statistics Tests
  // ========================================================================

  describe('Statistics', () => {
    it('should calculate global statistics', () => {
      const player1 = generateStudentId();
      const player2 = generateStudentId();

      service.trackInteraction({
        playerId: player1,
        assetId: 'asset_1',
        interactionType: 'favorite',
        timestamp: Date.now(),
        assetMetadata: {
          id: 'asset_1',
          category: 'sprite',
          styleTags: ['test'],
          colors: ['#ffffff'],
        },
      });

      service.trackInteraction({
        playerId: player1,
        assetId: 'asset_2',
        interactionType: 'view',
        timestamp: Date.now(),
        assetMetadata: {
          id: 'asset_2',
          category: 'sprite',
          styleTags: ['test'],
          colors: ['#ffffff'],
        },
      });

      service.trackInteraction({
        playerId: player2,
        assetId: 'asset_3',
        interactionType: 'favorite',
        timestamp: Date.now(),
        assetMetadata: {
          id: 'asset_3',
          category: 'sprite',
          styleTags: ['test'],
          colors: ['#ffffff'],
        },
      });

      const stats = service.getStatistics();

      expect(stats.totalInteractions).toBe(3);
      expect(stats.totalPlayers).toBe(2);
      expect(stats.avgInteractionsPerPlayer).toBe(1.5);
    });
  });

  // ========================================================================
  // End-to-End Tests
  // ========================================================================

  describe('End-to-End', () => {
    it('should complete full preference learning pipeline', async () => {
      const playerId = generateStudentId();

      // 1. Track interactions
      const assets = [
        { style: 'cyberpunk', colors: ['#00ff9f', '#0a0a0a'] },
        { style: 'cyberpunk', colors: ['#00ff9f', '#ff006e'] },
        { style: 'industrial', colors: ['#8b8b8b', '#3d3d3d'] },
        { style: 'neon', colors: ['#00ffff', '#ff00ff'] },
      ];

      for (let i = 0; i < 20; i++) {
        const asset = assets[i % assets.length];
        service.trackInteraction({
          playerId,
          assetId: `asset_e2e_${i}`,
          interactionType: i % 3 === 0 ? 'favorite' : 'view',
          timestamp: Date.now() + i * 1000,
          assetMetadata: {
            id: `asset_e2e_${i}`,
            category: 'sprite',
            styleTags: [asset.style],
            colors: asset.colors,
          },
        });
      }

      // 2. Check summary
      const summary = service.getPlayerSummary(playerId);
      expect(summary.totalAssets).toBe(20);

      // 3. Analyze preferences
      const profile = await service.analyzePreferences(playerId);
      expect(profile.styleSummary).toBeDefined();

      // 4. Calculate weights
      const weights = service.calculateLoRAWeights(playerId);
      expect(weights).toBeDefined();

      // 5. Generate with preferences
      const generation = await service.generateWithPreferences(
        playerId,
        'character sprite',
        { variations: 2 }
      );

      expect(generation.assets).toHaveLength(2);
    });
  });
});
