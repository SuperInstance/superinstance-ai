/**
 * Preference Manager - Manages user preferences and learning
 */

import EventEmitter from 'eventemitter3';
import type {
  UserPreferences,
  Adaptation,
  AdaptationType,
  PreferenceValue
} from '../core/types';

export class PreferenceManager extends EventEmitter {
  private preferences: UserPreferences = {
    id: 'default',
    adaptations: {},
    overrides: {},
    confirmations: {},
    corrections: {},
    lastUpdated: Date.now()
  };

  private satisfactionHistory: number[] = [];

  constructor() {
    super();
    this.loadPreferences();
  }

  // ========================================================================
  // Preference Management
  // ========================================================================

  getPreferences(): UserPreferences {
    return { ...this.preferences };
  }

  setPreference(key: string, value: PreferenceValue): void {
    this.preferences.adaptations[key] = value;
    this.preferences.lastUpdated = Date.now();
    this.savePreferences();
    this.emit('preference_changed', { key, value });
  }

  getPreference(key: string): PreferenceValue | undefined {
    return this.preferences.adaptations[key];
  }

  setOverride(adaptationType: AdaptationType, override: boolean): void {
    this.preferences.overrides[adaptationType] = override;
    this.preferences.lastUpdated = Date.now();
    this.savePreferences();
    this.emit('override_changed', { adaptationType, override });
  }

  getOverride(adaptationType: AdaptationType): boolean {
    return this.preferences.overrides[adaptationType] || false;
  }

  clearOverride(adaptationType: AdaptationType): void {
    delete this.preferences.overrides[adaptationType];
    this.preferences.lastUpdated = Date.now();
    this.savePreferences();
    this.emit('override_cleared', { adaptationType });
  }

  // ========================================================================
  // Learning from User Feedback
  // ========================================================================

  async recordAdaptationSuccess(adaptation: Adaptation): Promise<void> {
    const key = `${adaptation.type}_${adaptation.reason.category}`;
    this.preferences.confirmations[key] = (this.preferences.confirmations[key] || 0) + 1;
    this.preferences.lastUpdated = Date.now();

    // Update satisfaction score
    this.satisfactionHistory.push(1);
    this.trimSatisfactionHistory();

    this.savePreferences();
    this.emit('adaptation_success', { adaptation, key });
  }

  async recordAdaptationAcceptance(adaptation: Adaptation): Promise<void> {
    const key = `${adaptation.type}_${adaptation.reason.category}`;
    this.preferences.confirmations[key] = (this.preferences.confirmations[key] || 0) + 1;
    this.preferences.lastUpdated = Date.now();

    // Update satisfaction score
    this.satisfactionHistory.push(1);
    this.trimSatisfactionHistory();

    this.savePreferences();
    this.emit('adaptation_accepted', { adaptation, key });
  }

  async recordAdaptationRejection(adaptation: Adaptation): Promise<void> {
    const key = `${adaptation.type}_${adaptation.reason.category}`;
    this.preferences.corrections[key] = (this.preferences.corrections[key] || 0) + 1;
    this.preferences.lastUpdated = Date.now();

    // Update satisfaction score
    this.satisfactionHistory.push(0);
    this.trimSatisfactionHistory();

    // Check if we should auto-override
    const rejections = this.preferences.corrections[key] || 0;
    const confirmations = this.preferences.confirmations[key] || 0;
    const total = rejections + confirmations;

    if (total >= 5 && rejections / total > 0.7) {
      // Auto-override if rejected > 70% of the time
      this.setOverride(adaptation.type, true);
      console.log(`[PreferenceManager] Auto-overriding ${adaptation.type} due to high rejection rate`);
    }

    this.savePreferences();
    this.emit('adaptation_rejected', { adaptation, key });
  }

  // ========================================================================
  // Satisfaction Tracking
  // ========================================================================

  getSatisfactionScore(): number {
    if (this.satisfactionHistory.length === 0) return 0.5;

    const sum = this.satisfactionHistory.reduce((a, b) => a + b, 0);
    return sum / this.satisfactionHistory.length;
  }

  recordSatisfaction(score: number): void {
    this.satisfactionHistory.push(Math.max(0, Math.min(1, score)));
    this.trimSatisfactionHistory();
    this.emit('satisfaction_recorded', score);
  }

  private trimSatisfactionHistory(): void {
    // Keep only last 100 records
    if (this.satisfactionHistory.length > 100) {
      this.satisfactionHistory = this.satisfactionHistory.slice(-100);
    }
  }

  // ========================================================================
  // Preference Learning
  // ========================================================================

  getAdaptationPreference(adaptation: Adaptation): {
    shouldApply: boolean;
    confidence: number;
    reason: string;
  } {
    const key = `${adaptation.type}_${adaptation.reason.category}`;

    // Check override
    if (this.preferences.overrides[adaptation.type]) {
      return {
        shouldApply: false,
        confidence: 1.0,
        reason: 'User has overridden this adaptation type'
      };
    }

    const confirmations = this.preferences.confirmations[key] || 0;
    const corrections = this.preferences.corrections[key] || 0;
    const total = confirmations + corrections;

    if (total === 0) {
      // No history - use default confidence
      return {
        shouldApply: true,
        confidence: adaptation.reason.confidence,
        reason: 'No user history - using default confidence'
      };
    }

    const acceptanceRate = confirmations / total;

    if (acceptanceRate > 0.7) {
      return {
        shouldApply: true,
        confidence: Math.min(1.0, adaptation.reason.confidence + 0.1),
        reason: `High acceptance rate (${(acceptanceRate * 100).toFixed(0)}%)`
      };
    } else if (acceptanceRate < 0.3) {
      return {
        shouldApply: false,
        confidence: Math.max(0.0, adaptation.reason.confidence - 0.2),
        reason: `Low acceptance rate (${(acceptanceRate * 100).toFixed(0)}%)`
      };
    } else {
      return {
        shouldApply: true,
        confidence: adaptation.reason.confidence,
        reason: `Moderate acceptance rate (${(acceptanceRate * 100).toFixed(0)}%)`
      };
    }
  }

  // ========================================================================
  // Persistence
  // ========================================================================

  private savePreferences(): void {
    try {
      const data = JSON.stringify(this.preferences);
      localStorage.setItem('ux_adaptation_preferences', data);
    } catch (error) {
      console.error('[PreferenceManager] Error saving preferences:', error);
    }
  }

  private loadPreferences(): void {
    try {
      const data = localStorage.getItem('ux_adaptation_preferences');
      if (data) {
        this.preferences = JSON.parse(data);
      }
    } catch (error) {
      console.error('[PreferenceManager] Error loading preferences:', error);
    }
  }

  exportPreferences(): string {
    return JSON.stringify(this.preferences, null, 2);
  }

  importPreferences(data: string): void {
    try {
      this.preferences = JSON.parse(data);
      this.preferences.lastUpdated = Date.now();
      this.savePreferences();
      this.emit('preferences_imported', this.preferences);
    } catch (error) {
      console.error('[PreferenceManager] Error importing preferences:', error);
      throw new Error('Invalid preferences data');
    }
  }

  resetPreferences(): void {
    this.preferences = {
      id: 'default',
      adaptations: {},
      overrides: {},
      confirmations: {},
      corrections: {},
      lastUpdated: Date.now()
    };
    this.satisfactionHistory = [];
    this.savePreferences();
    this.emit('preferences_reset');
  }
}
