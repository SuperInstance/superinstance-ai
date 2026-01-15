/**
 * Adaptation Manager - Applies and manages UX adaptations
 */

import EventEmitter from 'eventemitter3';
import type { Adaptation, AdaptationChange, TransitionConfig } from '../core/types';

export interface AdaptationManagerConfig {
  maxConcurrent: number;
  transitionDuration: number;
}

export class AdaptationManager extends EventEmitter {
  private config: AdaptationManagerConfig;
  private activeAdaptations: Map<string, Adaptation> = new Map();
  private adaptationHistory: Adaptation[] = [];

  // Statistics
  private stats = {
    total: 0,
    successful: 0,
    rejected: 0,
    overridden: 0,
    totalConfidence: 0,
    responseTimes: [] as number[]
  };

  constructor(config: AdaptationManagerConfig) {
    super();
    this.config = config;
  }

  async apply(adaptation: Adaptation): Promise<void> {
    console.log(`[AdaptationManager] Applying adaptation: ${adaptation.type}`);

    const startTime = Date.now();

    try {
      // Apply each change
      for (const change of adaptation.changes) {
        await this.applyChange(change, adaptation);
      }

      // Track as active
      this.activeAdaptations.set(adaptation.id, adaptation);
      this.adaptationHistory.push(adaptation);

      // Update statistics
      this.stats.total++;
      this.stats.successful++;
      this.stats.totalConfidence += adaptation.reason.confidence;
      this.stats.responseTimes.push(Date.now() - startTime);

      this.emit('applied', adaptation);

      console.log(`[AdaptationManager] Adaptation applied successfully: ${adaptation.id}`);
    } catch (error) {
      console.error(`[AdaptationManager] Error applying adaptation:`, error);
      this.stats.total++;
      this.stats.rejected++;
      throw error;
    }
  }

  async revert(adaptation: Adaptation): Promise<void> {
    console.log(`[AdaptationManager] Reverting adaptation: ${adaptation.id}`);

    if (!adaptation.revertible) {
      console.warn(`[AdaptationManager] Adaptation ${adaptation.id} is not revertible`);
      return;
    }

    try {
      // Revert each change (this would require storing original values)
      for (const change of adaptation.changes) {
        await this.revertChange(change, adaptation);
      }

      // Remove from active
      this.activeAdaptations.delete(adaptation.id);

      this.emit('reverted', adaptation);

      console.log(`[AdaptationManager] Adaptation reverted successfully: ${adaptation.id}`);
    } catch (error) {
      console.error(`[AdaptationManager] Error reverting adaptation:`, error);
      throw error;
    }
  }

  getActiveAdaptations(): Adaptation[] {
    return Array.from(this.activeAdaptations.values());
  }

  getAdaptationHistory(): Adaptation[] {
    return this.adaptationHistory;
  }

  // ========================================================================
  // Suggestion Methods (for predictive adaptations)
  // ========================================================================

  suggestTool(tool: string, confidence: number): void {
    this.emit('suggestion', {
      type: 'tool',
      value: tool,
      confidence,
      message: `You might need the ${tool} tool`
    });
  }

  suggestCommand(command: string, confidence: number): void {
    this.emit('suggestion', {
      type: 'command',
      value: command,
      confidence,
      message: `Frequently used command: ${command}`
    });
  }

  showPreventiveGuidance(prediction: any): void {
    this.emit('guidance', {
      type: 'preventive',
      prediction,
      message: 'It looks like you might encounter an error. Here are some tips...'
    });
  }

  offerAssistance(prediction: any): void {
    this.emit('assistance', {
      type: 'proactive',
      prediction,
      message: 'I notice you might need some help. Would you like me to assist?'
    });
  }

  // ========================================================================
  // Statistics
  // ========================================================================

  getTotalAdaptations(): number {
    return this.stats.total;
  }

  getSuccessfulAdaptations(): number {
    return this.stats.successful;
  }

  getRejectedAdaptations(): number {
    return this.stats.rejected;
  }

  getOverriddenAdaptations(): number {
    return this.stats.overridden;
  }

  getAverageConfidence(): number {
    return this.stats.total > 0 ? this.stats.totalConfidence / this.stats.total : 0;
  }

  getAverageResponseTime(): number {
    if (this.stats.responseTimes.length === 0) return 0;

    const sum = this.stats.responseTimes.reduce((a, b) => a + b, 0);
    return sum / this.stats.responseTimes.length;
  }

  // ========================================================================
  // Private Methods
  // ========================================================================

  private async applyChange(change: AdaptationChange, adaptation: Adaptation): Promise<void> {
    const transition = change.transition || {
      duration: this.config.transitionDuration,
      easing: 'ease-out'
    };

    // Emit change event to be handled by UI components
    this.emit('change', {
      target: change.target,
      property: change.property,
      value: change.value,
      transition,
      adaptationId: adaptation.id
    });

    // Simulate transition delay
    await this.delay(transition.duration);
  }

  private async revertChange(change: AdaptationChange, adaptation: Adaptation): Promise<void> {
    const transition = change.transition || {
      duration: this.config.transitionDuration,
      easing: 'ease-out'
    };

    // Emit revert event
    this.emit('revert_change', {
      target: change.target,
      property: change.property,
      adaptationId: adaptation.id
    });

    // Simulate transition delay
    await this.delay(transition.duration);
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
