/**
 * Visual Feedback System for In-Game Vibe-Coding
 *
 * Provides real-time visual feedback for voice commands,
 * code changes, and scene modifications.
 *
 * Features:
 * - Visual indicators for command execution
 * - Progress displays for long operations
 * - Highlighting of changed nodes
 * - Floating notifications
 * - Color-coded status feedback
 * - Animation effects
 */

import type { SceneNode, GodotClient } from '../types.js';

// ============================================================================
// Type Definitions
// ============================================================================

export interface VisualFeedbackConfig {
  // Display settings
  show_notifications: boolean;
  show_progress: boolean;
  show_highlights: boolean;
  show_particles: boolean;

  // Animation settings
  animation_duration: number;
  fade_duration: number;
  scale_duration: number;

  // Color scheme
  colors: FeedbackColors;

  // Position settings
  notification_position: 'top_left' | 'top_right' | 'bottom_left' | 'bottom_right' | 'center';
  progress_position: 'top' | 'bottom' | 'left' | 'right';
}

export interface FeedbackColors {
  success: string;
  error: string;
  warning: string;
  info: string;
  progress: string;
  highlight: string;
}

export interface VisualFeedback {
  id: string;
  type: FeedbackType;
  target?: string; // Node path or object ID
  data: FeedbackData;
  timestamp: number;
  duration: number;
  priority: number;
}

export type FeedbackType =
  | 'notification'
  | 'progress'
  | 'highlight'
  | 'particle'
  | 'animation'
  | 'tooltip'
  | 'indicator';

export interface FeedbackData {
  message?: string;
  progress?: number;
  total?: number;
  color?: string;
  icon?: string;
  position?: [number, number, number];
  scale?: number;
  rotation?: [number, number, number];
  metadata?: Record<string, unknown>;
}

export interface FeedbackEffect {
  type: 'fade' | 'scale' | 'rotate' | 'translate' | 'pulse' | 'shake';
  duration: number;
  easing: 'linear' | 'ease_in' | 'ease_out' | 'ease_in_out';
  parameters: Record<string, unknown>;
}

// ============================================================================
// Visual Feedback Manager
// ============================================================================

export class VisualFeedbackManager {
  private config: VisualFeedbackConfig;
  private activeFeedback: Map<string, VisualFeedback> = new Map();
  private feedbackQueue: VisualFeedback[] = [];
  private maxQueueSize = 50;
  private maxActiveFeedback = 10;

  constructor(config: Partial<VisualFeedbackConfig> = {}) {
    this.config = {
      show_notifications: config.show_notifications ?? true,
      show_progress: config.show_progress ?? true,
      show_highlights: config.show_highlights ?? true,
      show_particles: config.show_particles ?? true,
      animation_duration: config.animation_duration ?? 300,
      fade_duration: config.fade_duration ?? 200,
      scale_duration: config.scale_duration ?? 150,
      colors: config.colors || this.getDefaultColors(),
      notification_position: config.notification_position ?? 'top_right',
      progress_position: config.progress_position ?? 'top',
    };
  }

  // ========================================================================
  // Notification Feedback
  // ========================================================================

  /**
   * Show notification
   */
  showNotification(
    message: string,
    type: 'success' | 'error' | 'warning' | 'info' = 'info',
    duration = 3000
  ): string {
    if (!this.config.show_notifications) return '';

    const feedback: VisualFeedback = {
      id: this.generateFeedbackId(),
      type: 'notification',
      data: {
        message,
        color: this.getColorForType(type),
        icon: this.getIconForType(type),
      },
      timestamp: Date.now(),
      duration,
      priority: type === 'error' ? 100 : 50,
    };

    return this.addFeedback(feedback);
  }

  /**
   * Show success notification
   */
  showSuccess(message: string, duration = 2000): string {
    return this.showNotification(message, 'success', duration);
  }

  /**
   * Show error notification
   */
  showError(message: string, duration = 4000): string {
    return this.showNotification(message, 'error', duration);
  }

  /**
   * Show warning notification
   */
  showWarning(message: string, duration = 3000): string {
    return this.showNotification(message, 'warning', duration);
  }

  // ========================================================================
  // Progress Feedback
  // ========================================================================

  /**
   * Show progress indicator
   */
  showProgress(message: string, current: number, total: number): string {
    if (!this.config.show_progress) return '';

    const existingId = this.findExistingProgress(message);
    const feedback: VisualFeedback = {
      id: existingId || this.generateFeedbackId(),
      type: 'progress',
      data: {
        message,
        progress: current,
        total,
        color: this.config.colors.progress,
      },
      timestamp: Date.now(),
      duration: 0, // Progress stays until complete
      priority: 75,
    };

    if (existingId) {
      this.activeFeedback.set(existingId, feedback);
    } else {
      this.addFeedback(feedback);
    }

    return feedback.id;
  }

  /**
   * Update progress
   */
  updateProgress(feedbackId: string, current: number, total?: number): void {
    const feedback = this.activeFeedback.get(feedbackId);
    if (feedback && feedback.type === 'progress') {
      feedback.data.progress = current;
      if (total !== undefined) {
        feedback.data.total = total;
      }

      // Complete progress if done
      if (feedback.data.total && current >= feedback.data.total) {
        this.removeFeedback(feedbackId);
      }
    }
  }

  /**
   * Complete progress
   */
  completeProgress(feedbackId: string): void {
    this.removeFeedback(feedbackId);
  }

  // ========================================================================
  // Highlight Feedback
  // ========================================================================

  /**
   * Highlight node
   */
  highlightNode(
    nodePath: string,
    duration = 1000,
    color?: string
  ): string {
    if (!this.config.show_highlights) return '';

    const feedback: VisualFeedback = {
      id: this.generateFeedbackId(),
      type: 'highlight',
      target: nodePath,
      data: {
        color: color || this.config.colors.highlight,
        scale: 1.1,
      },
      timestamp: Date.now(),
      duration,
      priority: 60,
    };

    return this.addFeedback(feedback);
  }

  /**
   * Highlight multiple nodes
   */
  highlightNodes(nodePaths: string[], duration = 1000): string[] {
    return nodePaths.map(path => this.highlightNode(path, duration));
  }

  /**
   * Remove highlight
   */
  removeHighlight(nodePath: string): void {
    const toRemove: string[] = [];

    for (const [id, feedback] of this.activeFeedback) {
      if (feedback.type === 'highlight' && feedback.target === nodePath) {
        toRemove.push(id);
      }
    }

    for (const id of toRemove) {
      this.removeFeedback(id);
    }
  }

  // ========================================================================
  // Particle Effects
  // ========================================================================

  /**
   * Spawn particle effect
   */
  spawnParticles(
    position: [number, number, number],
    type: 'success' | 'error' | 'create' | 'destroy' | 'transform' = 'create',
    count = 20,
    duration = 1000
  ): string {
    if (!this.config.show_particles) return '';

    const feedback: VisualFeedback = {
      id: this.generateFeedbackId(),
      type: 'particle',
      data: {
        position,
        color: this.getParticleColor(type),
        scale: 1.0,
        metadata: {
          type,
          count,
        },
      },
      timestamp: Date.now(),
      duration,
      priority: 40,
    };

    return this.addFeedback(feedback);
  }

  /**
   * Show creation effect
   */
  showCreationEffect(position: [number, number, number]): string {
    return this.spawnParticles(position, 'create', 30, 1500);
  }

  /**
   * Show destruction effect
   */
  showDestructionEffect(position: [number, number, number]): string {
    return this.spawnParticles(position, 'destroy', 40, 2000);
  }

  // ========================================================================
  // Animation Feedback
  // ========================================================================

  /**
   * Animate node
   */
  animateNode(
    nodePath: string,
    effects: FeedbackEffect[],
    duration = 500
  ): string {
    const feedback: VisualFeedback = {
      id: this.generateFeedbackId(),
      type: 'animation',
      target: nodePath,
      data: {
        metadata: {
          effects,
        },
      },
      timestamp: Date.now(),
      duration,
      priority: 55,
    };

    return this.addFeedback(feedback);
  }

  /**
   * Pulse animation
   */
  pulseNode(nodePath: string, scale = 1.2, duration = 300): string {
    return this.animateNode(nodePath, [{
      type: 'pulse',
      duration,
      easing: 'ease_in_out',
      parameters: { scale },
    }], duration);
  }

  /**
   * Shake animation
   */
  shakeNode(nodePath: string, intensity = 5, duration = 200): string {
    return this.animateNode(nodePath, [{
      type: 'shake',
      duration,
      easing: 'ease_out',
      parameters: { intensity },
    }], duration);
  }

  // ========================================================================
  // Tooltip Feedback
  // ========================================================================

  /**
   * Show tooltip
   */
  showTooltip(
    targetPath: string,
    message: string,
    duration = 2000
  ): string {
    const feedback: VisualFeedback = {
      id: this.generateFeedbackId(),
      type: 'tooltip',
      target: targetPath,
      data: {
        message,
        color: this.config.colors.info,
      },
      timestamp: Date.now(),
      duration,
      priority: 45,
    };

    return this.addFeedback(feedback);
  }

  // ========================================================================
  // Indicator Feedback
  // ========================================================================

  /**
   * Show status indicator
   */
  showIndicator(
    position: [number, number, number],
    status: 'success' | 'error' | 'warning' | 'loading',
    duration = 2000
  ): string {
    const feedback: VisualFeedback = {
      id: this.generateFeedbackId(),
      type: 'indicator',
      data: {
        position,
        color: this.getColorForType(status === 'loading' ? 'info' : status),
        icon: this.getIconForType(status),
        scale: 1.0,
      },
      timestamp: Date.now(),
      duration,
      priority: 50,
    };

    return this.addFeedback(feedback);
  }

  // ========================================================================
  // Batch Operations
  // ========================================================================

  /**
   * Show batch operation feedback
   */
  showBatchFeedback(
    operation: string,
    completed: number,
    total: number,
    errors: number = 0
  ): { progressId: string; notificationId?: string } {
    const progressId = this.showProgress(operation, completed, total);

    if (errors > 0) {
      const notificationId = this.showWarning(
        `${operation}: ${errors} error${errors > 1 ? 's' : ''} occurred`
      );
      return { progressId, notificationId };
    }

    if (completed === total) {
      const notificationId = this.showSuccess(`${operation} completed`);
      return { progressId, notificationId };
    }

    return { progressId };
  }

  // ========================================================================
  // Feedback Management
  // ========================================================================

  /**
   * Add feedback to active list
   */
  private addFeedback(feedback: VisualFeedback): string {
    // Check if we should queue it
    if (this.activeFeedback.size >= this.maxActiveFeedback) {
      if (feedback.priority > 80) {
        // High priority, remove lowest priority
        const lowestPriority = this.findLowestPriorityFeedback();
        if (lowestPriority) {
          this.activeFeedback.delete(lowestPriority);
        }
      } else {
        // Queue it
        if (this.feedbackQueue.length < this.maxQueueSize) {
          this.feedbackQueue.push(feedback);
        }
        return feedback.id;
      }
    }

    this.activeFeedback.set(feedback.id, feedback);

    // Auto-remove after duration
    if (feedback.duration > 0) {
      setTimeout(() => this.removeFeedback(feedback.id), feedback.duration);
    }

    return feedback.id;
  }

  /**
   * Remove feedback
   */
  removeFeedback(feedbackId: string): void {
    const removed = this.activeFeedback.delete(feedbackId);

    // Process queue
    if (removed && this.feedbackQueue.length > 0) {
      const next = this.feedbackQueue.shift();
      if (next) {
        this.activeFeedback.set(next.id, next);
      }
    }
  }

  /**
   * Clear all feedback
   */
  clearAll(): void {
    this.activeFeedback.clear();
    this.feedbackQueue = [];
  }

  /**
   * Get active feedback
   */
  getActiveFeedback(): VisualFeedback[] {
    return Array.from(this.activeFeedback.values());
  }

  // ========================================================================
  // Utilities
  // ========================================================================

  private generateFeedbackId(): string {
    return `feedback_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
  }

  private getColorForType(type: 'success' | 'error' | 'warning' | 'info'): string {
    switch (type) {
      case 'success': return this.config.colors.success;
      case 'error': return this.config.colors.error;
      case 'warning': return this.config.colors.warning;
      case 'info': return this.config.colors.info;
    }
  }

  private getIconForType(type: 'success' | 'error' | 'warning' | 'info' | 'loading'): string {
    switch (type) {
      case 'success': return '✓';
      case 'error': return '✕';
      case 'warning': return '⚠';
      case 'info': return 'ℹ';
      case 'loading': return '⟳';
    }
  }

  private getParticleColor(type: 'success' | 'error' | 'create' | 'destroy' | 'transform'): string {
    switch (type) {
      case 'success': return this.config.colors.success;
      case 'error': return this.config.colors.error;
      case 'create': return '#4CAF50';
      case 'destroy': return '#F44336';
      case 'transform': return '#2196F3';
    }
  }

  private findExistingProgress(message: string): string | undefined {
    for (const [id, feedback] of this.activeFeedback) {
      if (feedback.type === 'progress' && feedback.data.message === message) {
        return id;
      }
    }
    return undefined;
  }

  private findLowestPriorityFeedback(): string | undefined {
    let lowestId: string | undefined = undefined;
    let lowestPriority = Infinity;

    for (const [id, feedback] of this.activeFeedback) {
      if (feedback.priority < lowestPriority) {
        lowestPriority = feedback.priority;
        lowestId = id;
      }
    }

    return lowestId;
  }

  private getDefaultColors(): FeedbackColors {
    return {
      success: '#4CAF50',
      error: '#F44336',
      warning: '#FF9800',
      info: '#2196F3',
      progress: '#9C27B0',
      highlight: '#FFEB3B',
    };
  }

  // ========================================================================
  // Serialization for Godot
  // ========================================================================

  /**
   * Serialize feedback for transmission to Godot
   */
  serializeForGodot(feedback: VisualFeedback): Record<string, unknown> {
    return {
      id: feedback.id,
      type: feedback.type,
      target: feedback.target,
      data: {
        ...feedback.data,
        position: feedback.data.position ?
          [feedback.data.position[0], feedback.data.position[1], feedback.data.position[2]] :
          undefined,
        rotation: feedback.data.rotation ?
          [feedback.data.rotation[0], feedback.data.rotation[1], feedback.data.rotation[2]] :
          undefined,
      },
      config: {
        notification_position: this.config.notification_position,
        progress_position: this.config.progress_position,
        animation_duration: this.config.animation_duration,
        fade_duration: this.config.fade_duration,
        scale_duration: this.config.scale_duration,
        colors: this.config.colors,
      },
    };
  }

  /**
   * Send feedback to Godot client
   */
  async sendToGodot(client: GodotClient, feedbackId: string): Promise<void> {
    const feedback = this.activeFeedback.get(feedbackId);
    if (!feedback || !client.callRPC) return;

    try {
      await client.callRPC('show_visual_feedback', [this.serializeForGodot(feedback)]);
    } catch (error) {
      console.error('[VisualFeedbackManager] Failed to send feedback to Godot:', error);
    }
  }

  /**
   * Send all active feedback to Godot
   */
  async sendAllToGodot(client: GodotClient): Promise<void> {
    const promises = [];

    for (const feedbackId of this.activeFeedback.keys()) {
      promises.push(this.sendToGodot(client, feedbackId));
    }

    await Promise.all(promises);
  }
}

// ============================================================================
// Factory Function
// ============================================================================

export function createVisualFeedbackManager(config?: Partial<VisualFeedbackConfig>): VisualFeedbackManager {
  return new VisualFeedbackManager(config);
}
