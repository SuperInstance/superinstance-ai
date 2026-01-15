/**
 * SuperInstance.AI Godot Bridge Common Module
 *
 * Shared types and utilities for Theia-Godot integration
 */

export * from './protocol';

// Performance-optimized constants
export const BRIDGE_CONFIG = {
  WEBSOCKET: {
    URL: 'ws://localhost:5555',
    MAX_RETRIES: 3,
    TIMEOUT: 2000, // 2 seconds for vibe-coding responsiveness
    COMPRESSION: true,
    RECONNECT_DELAY: 1000,
  },
  PERFORMANCE: {
    HOT_RELOAD_INTERVAL: 100, // 100ms for instant vibe-coding feedback
    CACHE_SIZE: 1000,
    MAX_OPERATIONS_PER_SECOND: 60,
    OPTIMIZE_FOR_REALTIME: true,
  },
  ASSET_LOADING: {
    PRELOAD_STRATEGY: 'adaptive' as const,
    CONCURRENCY: 10,
    FALLBACK_TIMEOUT: 5000,
  },
  VIBE_CODING: {
    REALTIME_PROCESSING: true,
    COMMAND_TIMEOUT: 1000,
    MAX_COMMAND_HISTORY: 100,
    AI_MODEL: 'claude-3-5-sonnet-20241022',
  },
} as const;

// Utility functions
export class SceneOptimizer {
  /**
   * Optimize scene operations for efficient hot-reloading
   */
  static optimizeOperations(operations: SceneOperation[]): SceneOperation[] {
    const optimized: SceneOperation[] = [];
    const nodeMap = new Map<string, SceneOperation>();

    // Batch similar operations
    for (const op of operations) {
      if (op.type === 'modify' && nodeMap.has(op.node.id)) {
        // Merge consecutive modify operations
        const existing = nodeMap.get(op.node.id)!;
        optimized[optimized.indexOf(existing)] = {
          ...existing,
          properties: { ...existing.properties, ...op.properties },
          timestamp: Math.max(existing.timestamp, op.timestamp),
        };
      } else {
        nodeMap.set(op.node.id, op);
        optimized.push(op);
      }
    }

    return optimized;
  }

  /**
   * Calculate scene complexity for performance optimization
   */
  static calculateComplexity(nodes: SceneNode[]): number {
    let complexity = 0;

    const traverse = (node: SceneNode, depth: number) => {
      complexity += depth * node.children.length;
      node.children.forEach(child => traverse(child, depth + 1));
    };

    nodes.forEach(node => traverse(node, 0));
    return complexity;
  }
}

export class AssetOptimizer {
  /**
   * Preload strategy based on scene complexity
   */
  static determinePreloadStrategy(complexity: number): 'lazy' | 'eager' | 'adaptive' {
    if (complexity < 100) return 'eager';
    if (complexity < 500) return 'adaptive';
    return 'lazy';
  }

  /**
   * Optimize asset loading order
   */
  static optimizeLoadingOrder(assets: Asset[], priorityAssets: string[]): Asset[] {
    const prioritySet = new Set(priorityAssets);

    return [...assets].sort((a, b) => {
      const aPriority = prioritySet.has(a.id) ? -1 : 1;
      const bPriority = prioritySet.has(b.id) ? -1 : 1;

      if (aPriority !== bPriority) return aPriority - bPriority;
      return a.size - b.size; // Smaller assets first
    });
  }
}

export class PerformanceMonitor {
  private metrics: PerformanceMetrics[] = [];
  private maxMetrics = 1000;

  /**
   * Record performance metrics
   */
  recordMetrics(metrics: Omit<PerformanceMetrics, 'timestamp'>): void {
    const fullMetrics: PerformanceMetrics = {
      ...metrics,
      timestamp: Date.now(),
    };

    this.metrics.push(fullMetrics);

    if (this.metrics.length > this.maxMetrics) {
      this.metrics.shift();
    }
  }

  /**
   * Get performance statistics
   */
  getStats(): {
    avgResponseTime: number;
    avgMemoryUsage: number;
    avgFrameRate: number;
    avgNetworkLatency: number;
    trend: 'improving' | 'stable' | 'degrading';
  } {
    if (this.metrics.length === 0) {
      throw new Error('No performance metrics available');
    }

    const recent = this.metrics.slice(-100);
    const older = this.metrics.slice(-200, -100);

    const calculateAvg = (values: number[]) =>
      values.reduce((sum, val) => sum + val, 0) / values.length;

    const recentAvg = {
      responseTime: calculateAvg(recent.map(m => m.responseTime)),
      memoryUsage: calculateAvg(recent.map(m => m.memoryUsage)),
      frameRate: calculateAvg(recent.map(m => m.frameRate)),
      networkLatency: calculateAvg(recent.map(m => m.networkLatency)),
    };

    const olderAvg = older.length > 0 ? {
      responseTime: calculateAvg(older.map(m => m.responseTime)),
      memoryUsage: calculateAvg(older.map(m => m.memoryUsage)),
      frameRate: calculateAvg(older.map(m => m.frameRate)),
      networkLatency: calculateAvg(older.map(m => m.networkLatency)),
    } : recentAvg;

    const getTrend = (recent: number, older: number): 'improving' | 'stable' | 'degrading' => {
      const threshold = 0.1; // 10% change threshold
      const change = (recent - older) / older;

      if (Math.abs(change) < threshold) return 'stable';
      return change < 0 ? 'improving' : 'degrading';
    };

    return {
      avgResponseTime: recentAvg.responseTime,
      avgMemoryUsage: recentAvg.memoryUsage,
      avgFrameRate: recentAvg.frameRate,
      avgNetworkLatency: recentAvg.networkLatency,
      trend: getTrend(recentAvg.responseTime, olderAvg.responseTime),
    };
  }
}