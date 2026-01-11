/**
 * StudyLoG.AI - Outcome Tracker Backend Service
 *
 * Backend service that handles progress data collection,
 * storage, and communication with the API.
 */

import { injectable, inject } from '@theia/core/shared/inversify';
import { EventEmitter } from '@theia/core/lib/common/event';
import { MessageService } from '@theia/core';

// ============================================================================
// Configuration
// ============================================================================

interface OutcomeTrackerBackendConfig {
  apiBaseUrl: string;
  wsUrl: string;
  timeout: number;
}

const DEFAULT_CONFIG: OutcomeTrackerBackendConfig = {
  apiBaseUrl: '/api/v1/outcome-tracker',
  wsUrl: 'ws://localhost:8080/outcome-tracker/ws',
  timeout: 30000,
};

// ============================================================================
// Backend Service
// ============================================================================

@injectable()
export class OutcomeTrackerBackendService {
  @inject(MessageService)
  protected readonly messageService!: MessageService;

  private config: OutcomeTrackerBackendConfig = DEFAULT_CONFIG;
  private wsConnection: WebSocket | null = null;
  private reconnectTimeout: ReturnType<typeof setTimeout> | null = null;

  // In-memory storage for development
  private progressRecords: Map<string, unknown> = new Map();
  private achievementRecords: Map<string, unknown> = new Map();
  private rewardRecords: Map<string, unknown> = new Map();

  // Event emitters
  private readonly onProgressUpdate = new EventEmitter<unknown>();
  private readonly onAchievementUnlock = new EventEmitter<unknown>();
  private readonly onRewardGrant = new EventEmitter<unknown>();

  /**
   * Event fired when progress updates
   */
  readonly onProgress = this.onProgressUpdate.event;

  /**
   * Event fired when achievement is unlocked
   */
  readonly onAchievement = this.onAchievementUnlock.event;

  /**
   * Event fired when reward is granted
   */
  readonly onReward = this.onRewardGrant.event;

  constructor() {
    this.initializeWebSocket();
    this.loadInitialData();
  }

  // ============================================================================
  // Progress Management
  // ============================================================================

  async getProgress(userId: string): Promise<unknown> {
    return this.progressRecords.get(userId) || this.generateMockProgress(userId);
  }

  async updateProgress(userId: string, update: {
    type: 'lesson' | 'quiz' | 'skill' | 'achievement';
    data: unknown;
  }): Promise<void> {
    const current = await this.getProgress(userId);
    // Apply update logic
    this.progressRecords.set(userId, { ...current, ...update });
    this.onProgressUpdate.fire({ userId, update });
  }

  // ============================================================================
  // Achievement Management
  // ============================================================================

  async getAchievements(userId: string): Promise<unknown[]> {
    const userAchievements = this.achievementRecords.get(userId) as Array<{ id: string }>;
    return userAchievements || [];
  }

  async unlockAchievement(userId: string, achievementId: string): Promise<void> {
    let achievements = await this.getAchievements(userId);
    if (!achievements.find((a: unknown) => (a as { id: string }).id === achievementId)) {
      achievements.push({ id: achievementId, unlockedAt: Date.now() });
      this.achievementRecords.set(userId, achievements);
      this.onAchievementUnlock.fire({ userId, achievementId });
    }
  }

  // ============================================================================
  // Reward Management
  // ============================================================================

  async getRewards(userId: string, dateRange?: { start: number; end: number }): Promise<unknown[]> {
    const userRewards = this.rewardRecords.get(userId) as unknown[];
    if (!userRewards) {
      return [];
    }
    if (dateRange) {
      return userRewards.filter((r: unknown) => {
        const reward = r as { grantedAt: number };
        return reward.grantedAt >= dateRange.start && reward.grantedAt <= dateRange.end;
      });
    }
    return userRewards;
  }

  async grantReward(userId: string, reward: {
    type: string;
    amount: number;
    source: string;
    description: string;
  }): Promise<void> {
    const rewards = await this.getRewards(userId);
    const newReward = {
      ...reward,
      id: `reward_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      grantedAt: Date.now(),
    };
    rewards.push(newReward);
    this.rewardRecords.set(userId, rewards);
    this.onRewardGrant.fire({ userId, reward: newReward });
  }

  // ============================================================================
  // Analytics
  // ============================================================================

  async getAnalytics(userId: string, query: {
    dateRange: { start: number; end: number };
    type: 'progress' | 'skills' | 'achievements' | 'rewards';
  }): Promise<unknown> {
    // Mock analytics response
    return {
      userId,
      query,
      summary: {
        totalXP: 1250,
        xpGain: 750,
        lessonsCompleted: 12,
        achievementsUnlocked: 3,
      },
      timeSeriesData: [],
      generatedAt: Date.now(),
    };
  }

  // ============================================================================
  // Predictions
  // ============================================================================

  async getPredictions(userId: string): Promise<unknown> {
    // Mock prediction response
    return {
      userId,
      predictions: [
        {
          stageId: 'cognitive-mill',
          predictedCompletionDate: Date.now() + 14 * 24 * 60 * 60 * 1000,
          estimatedDaysRemaining: 14,
          probability: 0.85,
        },
      ],
      overallPrediction: {
        allStagesCompletion: Date.now() + 180 * 24 * 60 * 60 * 1000,
        totalXPAtCompletion: 15000,
        projectedLevel: 8,
      },
      confidence: 0.82,
      generatedAt: Date.now(),
      modelVersion: '1.0.0',
    };
  }

  // ============================================================================
  // Export
  // ============================================================================

  async exportReport(userId: string, options: {
    format: 'pdf' | 'json' | 'csv';
    sections: string[];
    dateRange?: { start: number; end: number };
  }): Promise<Blob> {
    const progress = await this.getProgress(userId);

    switch (options.format) {
      case 'json':
        return new Blob([JSON.stringify(progress, null, 2)], { type: 'application/json' });

      case 'csv':
        const csv = this.convertToCSV(progress);
        return new Blob([csv], { type: 'text/csv' });

      case 'pdf':
        const text = this.convertToText(progress);
        return new Blob([text], { type: 'text/plain' });

      default:
        throw new Error(`Unsupported format: ${options.format}`);
    }
  }

  // ============================================================================
  // Helper Methods
  // ============================================================================

  private generateMockProgress(userId: string): unknown {
    return {
      userId,
      displayName: 'Student User',
      currentStage: 'cognitive-mill',
      overallProgress: 35,
      totalXP: 1250,
      level: 3,
      streakDays: 3,
      lastActiveAt: Date.now(),
      createdAt: Date.now() - 30 * 24 * 60 * 60 * 1000,
    };
  }

  private convertToCSV(data: unknown): string {
    const flat = this.flattenObject(data);
    const headers = Object.keys(flat);
    const values = Object.values(flat);
    return [headers.join(','), values.join(',')].join('\n');
  }

  private convertToText(data: unknown): string {
    return JSON.stringify(data, null, 2);
  }

  private flattenObject(obj: unknown, prefix = ''): Record<string, string> {
    const flattened: Record<string, string> = {};

    if (typeof obj !== 'object' || obj === null) {
      return flattened;
    }

    for (const [key, value] of Object.entries(obj)) {
      const newKey = prefix ? `${prefix}.${key}` : key;
      if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
        Object.assign(flattened, this.flattenObject(value, newKey));
      } else {
        flattened[newKey] = String(value);
      }
    }

    return flattened;
  }

  private loadInitialData(): void {
    // Initialize with mock data
    this.progressRecords.set('student-001', this.generateMockProgress('student-001'));
    this.achievementRecords.set('student-001', [
      { id: 'first-steps', unlockedAt: Date.now() - 7 * 24 * 60 * 60 * 1000 },
      { id: 'token-voyager', unlockedAt: Date.now() - 5 * 24 * 60 * 60 * 1000 },
      { id: 'streak-3', unlockedAt: Date.now() - 3 * 24 * 60 * 60 * 1000 },
    ]);
    this.rewardRecords.set('student-001', []);
  }

  // ============================================================================
  // WebSocket Connection
  // ============================================================================

  private initializeWebSocket(): void {
    if (this.wsConnection?.readyState === WebSocket.OPEN) {
      return;
    }

    try {
      this.wsConnection = new WebSocket(this.config.wsUrl);

      this.wsConnection.onopen = () => {
        console.log('[Outcome Tracker Backend] WebSocket connected');
        if (this.reconnectTimeout) {
          clearTimeout(this.reconnectTimeout);
          this.reconnectTimeout = null;
        }
      };

      this.wsConnection.onerror = (error) => {
        console.error('[Outcome Tracker Backend] WebSocket error:', error);
      };

      this.wsConnection.onclose = () => {
        console.log('[Outcome Tracker Backend] WebSocket closed, reconnecting...');
        this.scheduleReconnect();
      };
    } catch (error) {
      console.error('[Outcome Tracker Backend] Failed to create WebSocket:', error);
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimeout) {
      return;
    }

    this.reconnectTimeout = setTimeout(() => {
      this.reconnectTimeout = null;
      this.initializeWebSocket();
    }, 5000);
  }

  // ============================================================================
  // Cleanup
  // ============================================================================

  dispose(): void {
    if (this.wsConnection) {
      this.wsConnection.close();
      this.wsConnection = null;
    }
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
    }
  }
}
