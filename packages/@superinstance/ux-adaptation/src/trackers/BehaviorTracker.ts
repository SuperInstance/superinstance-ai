/**
 * Behavior Tracker - Captures and analyzes user behavior patterns
 */

import EventEmitter from 'eventemitter3';
import type { UserBehavior, BehaviorType } from '../core/types';

export interface BehaviorTrackerConfig {
  maxSize: number;
  samplingRate?: number;
  enableAnomalyDetection?: boolean;
}

export interface BehaviorPattern {
  type: string;
  confidence: number;
  description: string;
  data: Record<string, unknown>;
}

export interface BehaviorAnomaly {
  type: string;
  severity: 'low' | 'medium' | 'high';
  description: string;
  data: Record<string, unknown>;
}

export class BehaviorTracker extends EventEmitter {
  private behaviors: UserBehavior[] = [];
  private config: BehaviorTrackerConfig;
  private isRunning: boolean = false;
  private startTime: number = 0;

  // Pattern detection state
  private clickPattern: number[] = [];
  private errorPattern: number[] = [];
  private commandPattern: Map<string, number> = new Map();
  private mouseMovementBuffer: { x: number; y: number; timestamp: number }[] = [];

  // Anomaly detection thresholds
  private readonly ANOMALY_THRESHOLDS = {
    rapidClicks: { count: 5, window: 1000 },
    rapidErrors: { count: 3, window: 5000 },
    idleTime: 30000,
    rapidMovement: { speed: 2000, duration: 500 }
  };

  constructor(config: BehaviorTrackerConfig) {
    super();
    this.config = config;
  }

  async start(): Promise<void> {
    if (this.isRunning) return;

    console.log('[BehaviorTracker] Starting...');
    this.isRunning = true;
    this.startTime = Date.now();
    this.emit('started');
  }

  async stop(): Promise<void> {
    if (!this.isRunning) return;

    console.log('[BehaviorTracker] Stopping...');
    this.isRunning = false;
    this.emit('stopped');
  }

  capture(behavior: Omit<UserBehavior, 'id' | 'timestamp'>): void {
    if (!this.isRunning) return;

    const fullBehavior: UserBehavior = {
      id: this.generateId(),
      timestamp: Date.now(),
      ...behavior
    };

    // Add to history
    this.behaviors.push(fullBehavior);

    // Trim if necessary
    if (this.behaviors.length > this.config.maxSize) {
      this.behaviors = this.behaviors.slice(-this.config.maxSize);
    }

    // Update pattern detection state
    this.updatePatternState(fullBehavior);

    // Check for patterns
    this.detectPatterns();

    // Check for anomalies
    if (this.config.enableAnomalyDetection) {
      this.detectAnomalies(fullBehavior);
    }

    this.emit('captured', fullBehavior);
  }

  getRecentBehaviors(duration?: number): UserBehavior[];
  getRecentBehaviors(count?: number): UserBehavior[];
  getRecentBehaviors(durationOrCount?: number): UserBehavior[] {
    if (!durationOrCount) {
      return this.behaviors;
    }

    // Determine if it's duration (ms) or count
    if (durationOrCount < 1000) {
      // It's a count
      return this.behaviors.slice(-durationOrCount);
    } else {
      // It's a duration
      const cutoff = Date.now() - durationOrCount;
      return this.behaviors.filter(b => b.timestamp >= cutoff);
    }
  }

  getBehaviorsByType(type: BehaviorType, duration?: number): UserBehavior[] {
    let behaviors = this.behaviors.filter(b => b.type === type);

    if (duration) {
      const cutoff = Date.now() - duration;
      behaviors = behaviors.filter(b => b.timestamp >= cutoff);
    }

    return behaviors;
  }

  getBehaviorStats(duration?: number) {
    const behaviors = duration
      ? this.getRecentBehaviors(duration)
      : this.behaviors;

    const stats = {
      total: behaviors.length,
      byType: {} as Record<string, number>,
      averageInterval: 0,
      errorRate: 0,
      commandFrequency: new Map<string, number>(),
      featureUsage: new Map<string, number>()
    };

    if (behaviors.length === 0) return stats;

    // Count by type
    for (const behavior of behaviors) {
      stats.byType[behavior.type] = (stats.byType[behavior.type] || 0) + 1;
    }

    // Calculate average interval
    if (behaviors.length > 1) {
      let totalInterval = 0;
      for (let i = 1; i < behaviors.length; i++) {
        totalInterval += behaviors[i].timestamp - behaviors[i - 1].timestamp;
      }
      stats.averageInterval = totalInterval / (behaviors.length - 1);
    }

    // Calculate error rate
    const errors = behaviors.filter(b => b.type === 'error').length;
    const corrections = behaviors.filter(b => b.type === 'correction').length;
    stats.errorRate = corrections > 0 ? errors / corrections : errors;

    // Command frequency
    for (const behavior of behaviors) {
      if (behavior.type === 'command' && behavior.data.command) {
        const command = behavior.data.command as string;
        stats.commandFrequency.set(
          command,
          (stats.commandFrequency.get(command) || 0) + 1
        );
      }

      if (behavior.type === 'feature_use' && behavior.data.feature) {
        const feature = behavior.data.feature as string;
        stats.featureUsage.set(
          feature,
          (stats.featureUsage.get(feature) || 0) + 1
        );
      }
    }

    return stats;
  }

  clear(): void {
    this.behaviors = [];
    this.clickPattern = [];
    this.errorPattern = [];
    this.commandPattern.clear();
    this.mouseMovementBuffer = [];
    this.emit('cleared');
  }

  // ========================================================================
  // Pattern Detection
  // ========================================================================

  private updatePatternState(behavior: UserBehavior): void {
    const now = Date.now();

    switch (behavior.type) {
      case 'mouse_click':
        this.clickPattern.push(now);
        // Keep only recent clicks
        this.clickPattern = this.clickPattern.filter(
          t => now - t < this.ANOMALY_THRESHOLDS.rapidClicks.window
        );
        break;

      case 'error':
        this.errorPattern.push(now);
        // Keep only recent errors
        this.errorPattern = this.errorPattern.filter(
          t => now - t < this.ANOMALY_THRESHOLDS.rapidErrors.window
        );
        break;

      case 'command':
        const command = behavior.data.command as string;
        if (command) {
          this.commandPattern.set(command, (this.commandPattern.get(command) || 0) + 1);
        }
        break;

      case 'mouse_move':
        this.mouseMovementBuffer.push({
          x: behavior.data.x || 0,
          y: behavior.data.y || 0,
          timestamp: now
        });
        // Keep only recent movements
        this.mouseMovementBuffer = this.mouseMovementBuffer.filter(
          m => now - m.timestamp < 1000
        );
        break;
    }
  }

  private detectPatterns(): void {
    const patterns: BehaviorPattern[] = [];

    // Detect repetitive clicking (frustration)
    if (this.clickPattern.length >= this.ANOMALY_THRESHOLDS.rapidClicks.count) {
      patterns.push({
        type: 'rapid_clicking',
        confidence: 0.9,
        description: 'User is clicking rapidly - may indicate frustration',
        data: {
          count: this.clickPattern.length,
          window: this.ANOMALY_THRESHOLDS.rapidClicks.window
        }
      });
    }

    // Detect error streak
    if (this.errorPattern.length >= this.ANOMALY_THRESHOLDS.rapidErrors.count) {
      patterns.push({
        type: 'error_streak',
        confidence: 0.85,
        description: 'User is experiencing multiple errors',
        data: {
          count: this.errorPattern.length,
          window: this.ANOMALY_THRESHOLDS.rapidErrors.window
        }
      });
    }

    // Detect frequently used commands
    const sortedCommands = Array.from(this.commandPattern.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    if (sortedCommands.length > 0 && sortedCommands[0][1] >= 5) {
      patterns.push({
        type: 'frequent_command',
        confidence: 0.8,
        description: `User frequently uses command: ${sortedCommands[0][0]}`,
        data: {
          command: sortedCommands[0][0],
          frequency: sortedCommands[0][1]
        }
      });
    }

    // Emit detected patterns
    for (const pattern of patterns) {
      this.emit('pattern_detected', pattern);
    }
  }

  private detectAnomalies(behavior: UserBehavior): void {
    const now = Date.now();
    const anomalies: BehaviorAnomaly[] = [];

    // Check for idle time
    if (this.behaviors.length > 1) {
      const lastBehavior = this.behaviors[this.behaviors.length - 2];
      const idleTime = behavior.timestamp - lastBehavior.timestamp;

      if (idleTime > this.ANOMALY_THRESHOLDS.idleTime) {
        anomalies.push({
          type: 'idle_time',
          severity: 'low',
          description: `User idle for ${Math.round(idleTime / 1000)}s`,
          data: { duration: idleTime }
        });
      }
    }

    // Check for rapid mouse movement (agitation)
    if (behavior.type === 'mouse_move' && this.mouseMovementBuffer.length > 2) {
      const recent = this.mouseMovementBuffer.slice(-10);
      let totalSpeed = 0;

      for (let i = 1; i < recent.length; i++) {
        const dx = recent[i].x - recent[i - 1].x;
        const dy = recent[i].y - recent[i - 1].y;
        const dt = recent[i].timestamp - recent[i - 1].timestamp;
        const speed = Math.sqrt(dx * dx + dy * dy) / dt;
        totalSpeed += speed;
      }

      const avgSpeed = totalSpeed / (recent.length - 1);

      if (avgSpeed > this.ANOMALY_THRESHOLDS.rapidMovement.speed) {
        anomalies.push({
          type: 'rapid_mouse_movement',
          severity: 'medium',
          description: 'User is moving mouse rapidly - may indicate agitation',
          data: { averageSpeed: avgSpeed }
        });
      }
    }

    // Emit detected anomalies
    for (const anomaly of anomalies) {
      this.emit('anomaly_detected', anomaly);
    }
  }

  private generateId(): string {
    return `behavior_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}
