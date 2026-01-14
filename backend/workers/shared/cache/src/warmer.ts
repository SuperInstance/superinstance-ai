/**
 * Cache Warmer - Proactive Cache Population
 *
 * Automatically warms up frequently accessed data
 * - Predictive caching based on access patterns
 * Scheduled cache refreshes
 * Bulk cache loading
 */

import { CacheManager } from './index';

export interface WarmedCacheItem {
  key: string;
  fetch: () => Promise<any>;
  ttl: number;
  priority: 'high' | 'medium' | 'low';
  lastWarmed?: number;
  accessPattern?: {
    frequency: number;
    timeOfDay: number[];
    dayOfWeek: number[];
  };
}

export interface WarmerConfig {
  enabled: boolean;
  interval: number; // in seconds
  batchSize: number;
  maxConcurrent: number;
  retryAttempts: number;
  retryDelay: number;
  enablePredictive: boolean;
  enableScheduled: boolean;
}

/**
 * Cache Warmer for proactive cache population
 */
export class CacheWarmer {
  private config: Required<WarmerConfig>;
  private cacheManager: CacheManager;
  private warmedItems = new Map<string, WarmedCacheItem>();
  private isRunning = false;
  private scheduleHandle: any;

  constructor(
    cacheManager: CacheManager,
    config: Partial<WarmerConfig> = {}
  ) {
    this.cacheManager = cacheManager;
    this.config = {
      enabled: true,
      interval: 300, // 5 minutes
      batchSize: 50,
      maxConcurrent: 10,
      retryAttempts: 3,
      retryDelay: 1000,
      enablePredictive: true,
      enableScheduled: true,
      ...config
    };
  }

  /**
   * Add item to cache warming list
   */
  addItem(item: WarmedCacheItem): void {
    this.warmedItems.set(item.key, item);
  }

  /**
   * Remove item from cache warming list
   */
  removeItem(key: string): void {
    this.warmedItems.delete(key);
  }

  /**
   * Start cache warming process
   */
  async start(): Promise<void> {
    if (this.isRunning || !this.config.enabled) return;

    this.isRunning = true;

    if (this.config.enableScheduled) {
      this.scheduleHandle = setInterval(
        () => this.warmCache(),
        this.config.interval * 1000
      );
    }

    // Initial warm
    await this.warmCache();

    console.log('Cache warmer started');
  }

  /**
   * Stop cache warming process
   */
  stop(): void {
    if (!this.isRunning) return;

    this.isRunning = false;

    if (this.scheduleHandle) {
      clearInterval(this.scheduleHandle);
      this.scheduleHandle = null;
    }

    console.log('Cache warmer stopped');
  }

  /**
   * Manually trigger cache warming
   */
  async warmCache(): Promise<void> {
    if (!this.config.enabled) return;

    console.log('Starting cache warming...');

    // Sort items by priority and access patterns
    const itemsToWarm = this.getOptimalItems();

    // Process in batches
    for (let i = 0; i < itemsToWarm.length; i += this.config.batchSize) {
      const batch = itemsToWarm.slice(i, i + this.config.batchSize);
      await this.warmBatch(batch);
    }

    console.log(`Cache warming completed. Warmed ${itemsToWarm.length} items`);
  }

  /**
   * Warm a specific batch of cache items
   */
  private async warmBatch(items: WarmedCacheItem[]): Promise<void> {
    const promises = [];
    let running = 0;

    for (const item of items) {
      if (running >= this.config.maxConcurrent) {
        await Promise.race(promises);
        // Remove completed promises
        promises.splice(0, promises.length - running);
        running = 0;
      }

      const promise = this.warmItemWithRetry(item);
      promises.push(promise);
      running++;

      // Fire and forget
      promise.catch(error => {
        console.warn(`Failed to warm cache item ${item.key}:`, error);
      });
    }

    await Promise.all(promises);
  }

  /**
   * Warm a single item with retry logic
   */
  private async warmItemWithRetry(item: WarmedCacheItem): Promise<void> {
    let lastError: any;

    for (let attempt = 1; attempt <= this.config.retryAttempts; attempt++) {
      try {
        await this.warmItem(item);
        item.lastWarmed = Date.now();
        return;
      } catch (error) {
        lastError = error;
        if (attempt < this.config.retryAttempts) {
          await new Promise(resolve => setTimeout(resolve, this.config.retryDelay));
        }
      }
    }

    throw lastError;
  }

  /**
   * Warm a single cache item
   */
  private async warmItem(item: WarmedCacheItem): Promise<void> {
    const { key, fetch, ttl } = item;

    // Check if recently warmed
    if (item.lastWarmed && Date.now() - item.lastWarmed < ttl * 1000 * 0.8) {
      return;
    }

    // Fetch and cache the value
    const value = await fetch();
    await this.cacheManager.set(key, value, ttl);

    console.log(`Warmed cache item: ${key}`);
  }

  /**
   * Get optimal items to warm based on priority and patterns
   */
  private getOptimalItems(): WarmedCacheItem[] {
    const items = Array.from(this.warmedItems.values());

    // Filter items that need warming
    const now = Date.now();
    const eligibleItems = items.filter(item => {
      // Skip if item is too recent
      if (item.lastWarmed && now - item.lastWarmed < (item.ttl * 1000 * 0.5)) {
        return false;
      }

      // Check time-based patterns
      if (item.accessPattern) {
        const currentHour = new Date().getHours();
        const currentDay = new Date().getDay();

        // Check if current time matches access pattern
        if (!item.accessPattern.timeOfDay.includes(currentHour)) {
          return false;
        }

        if (!item.accessPattern.dayOfWeek.includes(currentDay)) {
          return false;
        }
      }

      return true;
    });

    // Sort by priority and access frequency
    return eligibleItems.sort((a, b) => {
      // Priority first (high > medium > low)
      const priorityOrder = { high: 3, medium: 2, low: 1 };
      const aPriority = priorityOrder[a.priority];
      const bPriority = priorityOrder[b.priority];

      if (aPriority !== bPriority) {
        return bPriority - aPriority;
      }

      // Then by access frequency (if available)
      const aFreq = a.accessPattern?.frequency || 0;
      const bFreq = b.accessPattern?.frequency || 0;

      return bFreq - aFreq;
    });
  }

  /**
   * Schedule specific cache warming
   */
  scheduleWarmup(key: string, cronExpression: string): void {
    // This would integrate with a cron library
    console.log(`Scheduled cache warmup for ${key} with cron: ${cronExpression}`);
    // TODO: Implement cron scheduling
  }

  /**
   * Analyze access patterns for predictive caching
   */
  analyzeAccessPatterns(key: string, accessTimestamps: number[]): void {
    const item = this.warmedItems.get(key);
    if (!item) return;

    const accesses = accessTimestamps.map(ts => new Date(ts));
    const hours = accesses.map(a => a.getHours());
    const days = accesses.map(a => a.getDay());

    // Calculate frequency
    const timeRange = Math.max(...accesses) - Math.min(...accesses);
    const frequency = timeRange > 0 ? accesses.length / (timeRange / 1000 / 60 / 60) : 0;

    // Find most common hours
    const hourCounts = new Array(24).fill(0);
    hours.forEach(h => hourCounts[h]++);
    const topHours = hourCounts
      .map((count, hour) => ({ hour, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 3)
      .map(h => h.hour);

    // Find most common days
    const dayCounts = new Array(7).fill(0);
    days.forEach(d => dayCounts[d]++);
    const topDays = dayCounts
      .map((count, day) => ({ day, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5)
      .map(d => d.day);

    item.accessPattern = {
      frequency,
      timeOfDay: topHours,
      dayOfWeek: topDays
    };

    console.log(`Updated access pattern for ${key}:`, item.accessPattern);
  }

  /**
   * Get cache warming statistics
   */
  getStats(): {
    totalItems: number;
    lastWarmTime?: number;
    itemsByPriority: Record<string, number>;
    averageResponseTime?: number;
  } {
    const itemsByPriority = { high: 0, medium: 0, low: 0 };

    for (const item of this.warmedItems.values()) {
      itemsByPriority[item.priority]++;
    }

    return {
      totalItems: this.warmedItems.size,
      lastWarmTime: this.scheduleHandle ? Date.now() : undefined,
      itemsByPriority
    };
  }
}

/**
 * Predictive cache warmer using machine learning
 */
export class PredictiveCacheWarmer extends CacheWarmer {
  private accessHistory = new Map<string, number[]>();
  private predictionModel: any;

  constructor(
    cacheManager: CacheManager,
    config: Partial<WarmerConfig> = {}
  ) {
    super(cacheManager, config);
    this.initializePredictionModel();
  }

  /**
   * Record access event for prediction
   */
  recordAccess(key: string): void {
    if (!this.accessHistory.has(key)) {
      this.accessHistory.set(key, []);
    }

    this.accessHistory.get(key)!.push(Date.now());
  }

  /**
   * Predict which items to warm
   */
  predictItemsToWarm(): WarmedCacheItem[] {
    const predictions: Array<{ key: string; score: number }> = [];

    for (const [key, timestamps] of this.accessHistory) {
      const item = this.warmedItems.get(key);
      if (!item) continue;

      const prediction = this.predictNextAccess(timestamps);
      const score = this.calculatePredictionScore(prediction, item);

      predictions.push({ key, score });
    }

    // Sort by prediction score and return top items
    return predictions
      .sort((a, b) => b.score - a.score)
      .slice(0, this.config.batchSize)
      .map(p => this.warmedItems.get(p.key)!);
  }

  private initializePredictionModel(): void {
    // Simple exponential moving average model
    this.predictionModel = {
      alpha: 0.3, // Smoothing factor
      predict: (timestamps: number[]) => {
        if (timestamps.length < 2) return null;

        // Calculate intervals
        const intervals = [];
        for (let i = 1; i < timestamps.length; i++) {
          intervals.push(timestamps[i] - timestamps[i - 1]);
        }

        // Apply exponential smoothing
        let smoothed = intervals[intervals.length - 1];
        for (let i = intervals.length - 2; i >= 0; i--) {
          smoothed = this.predictionModel.alpha * intervals[i] +
                     (1 - this.predictionModel.alpha) * smoothed;
        }

        return Date.now() + smoothed;
      }
    };
  }

  private predictNextAccess(timestamps: number[]): number | null {
    return this.predictionModel.predict(timestamps);
  }

  private calculatePredictionScore(
    prediction: number | null,
    item: WarmedCacheItem
  ): number {
    if (!prediction) return 0;

    const now = Date.now();
    const timeToNextAccess = prediction - now;

    // Higher score for items that will be accessed soon
    const timeScore = Math.max(0, 1 - timeToNextAccess / (3600 * 1000)); // Within 1 hour

    // Higher score for high priority items
    const priorityScore = item.priority === 'high' ? 1 :
                         item.priority === 'medium' ? 0.5 : 0.1;

    // Higher score for items with good access history
    const historyScore = Math.min(1, item.accessPattern?.frequency || 0);

    return timeScore * priorityScore * historyScore;
  }

  override async warmCache(): Promise<void> {
    if (this.config.enablePredictive) {
      // Use predictive selection
      const itemsToWarm = this.predictItemsToWarm();
      await this.warmBatch(itemsToWarm);
    } else {
      // Use default selection
      await super.warmCache();
    }
  }
}