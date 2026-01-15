/**
 * Context Detector - Analyzes behavior patterns to detect user context
 */

import EventEmitter from 'eventemitter3';
import type {
  UserBehavior,
  BehaviorContext,
  TaskType,
  SkillLevel,
  FlowState,
  FrustrationLevel,
  EnergyLevel,
  CollaborationState
} from '../core/types';

export interface ContextDetectorConfig {
  updateInterval: number;
  historyWindow: number;
}

export class ContextDetector extends EventEmitter {
  private config: ContextDetectorConfig;
  private isRunning: boolean = false;
  private currentContext: BehaviorContext = {};
  private previousContext: BehaviorContext = {};
  private updateTimer?: NodeJS.Timeout;

  // Context detection state
  private contextScores: Map<string, number> = new Map();

  constructor(config: ContextDetectorConfig) {
    super();
    this.config = config;
  }

  async start(): Promise<void> {
    if (this.isRunning) return;

    console.log('[ContextDetector] Starting...');
    this.isRunning = true;

    // Start periodic context updates
    this.updateTimer = setInterval(() => {
      this.emit('update_requested');
    }, this.config.updateInterval);

    this.emit('started');
  }

  async stop(): Promise<void> {
    if (!this.isRunning) return;

    console.log('[ContextDetector] Stopping...');

    if (this.updateTimer) {
      clearInterval(this.updateTimer);
      this.updateTimer = undefined;
    }

    this.isRunning = false;
    this.emit('stopped');
  }

  async detect(behaviors: UserBehavior[]): Promise<BehaviorContext> {
    if (behaviors.length === 0) {
      return this.currentContext;
    }

    const context: BehaviorContext = {
      task: await this.detectTask(behaviors),
      skillLevel: await this.detectSkillLevel(behaviors),
      flowState: await this.detectFlowState(behaviors),
      frustrationLevel: await this.detectFrustrationLevel(behaviors),
      energyLevel: await this.detectEnergyLevel(behaviors),
      collaborationState: await this.detectCollaborationState(behaviors),
      sessionLength: this.getSessionLength()
    };

    // Check if context changed
    const hasChanged = this.hasContextChanged(context);
    if (hasChanged) {
      this.previousContext = { ...this.currentContext };
      this.currentContext = context;
      this.emit('context_changed', context);
    }

    return context;
  }

  getCurrentContext(): BehaviorContext {
    return this.currentContext;
  }

  getPreviousContext(): BehaviorContext {
    return this.previousContext;
  }

  // ========================================================================
  // Task Detection
  // ========================================================================

  private async detectTask(behaviors: UserBehavior[]): Promise<TaskType | undefined> {
    const recentBehaviors = behaviors.slice(-50);
    const scores = new Map<TaskType, number>();

    // Initialize scores
    const taskTypes: TaskType[] = [
      'coding',
      'testing',
      'debugging',
      'playing',
      'learning',
      'refactoring',
      'designing',
      'documenting',
      'deploying',
      'meeting'
    ];

    for (const task of taskTypes) {
      scores.set(task, 0);
    }

    // Analyze behaviors for task indicators
    for (const behavior of recentBehaviors) {
      // Coding indicators
      if (this.isCodingBehavior(behavior)) {
        scores.set('coding', (scores.get('coding') || 0) + 1);
      }

      // Testing indicators
      if (this.isTestingBehavior(behavior)) {
        scores.set('testing', (scores.get('testing') || 0) + 1);
      }

      // Debugging indicators
      if (this.isDebuggingBehavior(behavior)) {
        scores.set('debugging', (scores.get('debugging') || 0) + 1);
      }

      // Playing indicators
      if (this.isPlayingBehavior(behavior)) {
        scores.set('playing', (scores.get('playing') || 0) + 1);
      }

      // Learning indicators
      if (this.isLearningBehavior(behavior)) {
        scores.set('learning', (scores.get('learning') || 0) + 1);
      }
    }

    // Get highest scoring task
    let maxScore = 0;
    let detectedTask: TaskType | undefined;

    for (const [task, score] of scores.entries()) {
      if (score > maxScore) {
        maxScore = score;
        detectedTask = task;
      }
    }

    // Only return if confidence is high enough
    if (maxScore >= 3) {
      return detectedTask;
    }

    return this.currentContext.task; // Return previous if uncertain
  }

  private isCodingBehavior(behavior: UserBehavior): boolean {
    return (
      behavior.type === 'key_press' ||
      (behavior.type === 'command' &&
        ['save', 'format', 'autocomplete'].includes(behavior.data.command as string)) ||
      (behavior.type === 'feature_use' &&
        ['editor', 'snippets', 'autocomplete'].includes(behavior.data.feature as string))
    );
  }

  private isTestingBehavior(behavior: UserBehavior): boolean {
    return (
      (behavior.type === 'command' &&
        ['test', 'run_tests', 'coverage'].includes(behavior.data.command as string)) ||
      (behavior.type === 'feature_use' && behavior.data.feature === 'test_runner')
    );
  }

  private isDebuggingBehavior(behavior: UserBehavior): boolean {
    return (
      behavior.type === 'error' ||
      (behavior.type === 'command' &&
        ['debug', 'breakpoint', 'inspect'].includes(behavior.data.command as string)) ||
      (behavior.type === 'feature_use' && behavior.data.feature === 'debugger')
    );
  }

  private isPlayingBehavior(behavior: UserBehavior): boolean {
    return (
      behavior.type === 'feature_use' &&
      ['game_view', 'game_controls', 'play_mode'].includes(behavior.data.feature as string)
    );
  }

  private isLearningBehavior(behavior: UserBehavior): boolean {
    return (
      behavior.type === 'feature_use' &&
      ['documentation', 'tutorial', 'help', 'examples'].includes(behavior.data.feature as string)
    );
  }

  // ========================================================================
  // Skill Level Detection
  // ========================================================================

  private async detectSkillLevel(behaviors: UserBehavior[]): Promise<SkillLevel | undefined> {
    const recentBehaviors = behaviors.slice(-100);
    const indicators = {
      beginner: 0,
      intermediate: 0,
      advanced: 0,
      expert: 0
    };

    // Analyze behavior patterns
    const errorRate = this.calculateErrorRate(recentBehaviors);
    const correctionRate = this.calculateCorrectionRate(recentBehaviors);
    const helpUsage = this.calculateHelpUsage(recentBehaviors);
    const shortcutUsage = this.calculateShortcutUsage(recentBehaviors);
    const advancedFeatureUsage = this.calculateAdvancedFeatureUsage(recentBehaviors);

    // Beginner indicators
    if (errorRate > 0.3 || helpUsage > 0.5) {
      indicators.beginner += 2;
    }

    // Intermediate indicators
    if (errorRate < 0.2 && correctionRate > 0.6) {
      indicators.intermediate += 1;
    }

    // Advanced indicators
    if (shortcutUsage > 0.7 && advancedFeatureUsage > 0.5) {
      indicators.advanced += 2;
    }

    // Expert indicators
    if (shortcutUsage > 0.9 && advancedFeatureUsage > 0.8 && errorRate < 0.1) {
      indicators.expert += 2;
    }

    // Determine skill level
    let maxScore = 0;
    let detectedLevel: SkillLevel = 'intermediate';

    for (const [level, score] of Object.entries(indicators)) {
      if (score > maxScore) {
        maxScore = score;
        detectedLevel = level as SkillLevel;
      }
    }

    // Smooth transitions - only change if significant difference
    if (this.currentContext.skillLevel) {
      const levels: SkillLevel[] = ['beginner', 'intermediate', 'advanced', 'expert'];
      const currentIndex = levels.indexOf(this.currentContext.skillLevel);
      const newIndex = levels.indexOf(detectedLevel);

      if (Math.abs(currentIndex - newIndex) <= 1) {
        return detectedLevel;
      }

      return this.currentContext.skillLevel; // Don't jump levels
    }

    return detectedLevel;
  }

  private calculateErrorRate(behaviors: UserBehavior[]): number {
    const errors = behaviors.filter(b => b.type === 'error').length;
    const total = behaviors.length;
    return total > 0 ? errors / total : 0;
  }

  private calculateCorrectionRate(behaviors: UserBehavior[]): number {
    const corrections = behaviors.filter(b => b.type === 'correction').length;
    const errors = behaviors.filter(b => b.type === 'error').length;
    return errors > 0 ? corrections / errors : 0;
  }

  private calculateHelpUsage(behaviors: UserBehavior[]): number {
    const helpUsage = behaviors.filter(
      b =>
        b.type === 'feature_use' &&
        ['help', 'documentation', 'tutorial'].includes(b.data.feature as string)
    ).length;
    return behaviors.length > 0 ? helpUsage / behaviors.length : 0;
  }

  private calculateShortcutUsage(behaviors: UserBehavior[]): number {
    const shortcutUsage = behaviors.filter(
      b => b.type === 'key_press' && b.data.combination
    ).length;
    const keyPresses = behaviors.filter(b => b.type === 'key_press').length;
    return keyPresses > 0 ? shortcutUsage / keyPresses : 0;
  }

  private calculateAdvancedFeatureUsage(behaviors: UserBehavior[]): number {
    const advancedFeatures = [
      'macros',
      'refactoring',
      'git_advanced',
      'debugger_advanced',
      'terminal'
    ];

    const advancedUsage = behaviors.filter(
      b =>
        b.type === 'feature_use' && advancedFeatures.includes(b.data.feature as string)
    ).length;

    const featureUsage = behaviors.filter(b => b.type === 'feature_use').length;
    return featureUsage > 0 ? advancedUsage / featureUsage : 0;
  }

  // ========================================================================
  // Flow State Detection
  // ========================================================================

  private async detectFlowState(behaviors: UserBehavior[]): Promise<FlowState | undefined> {
    if (behaviors.length < 10) {
      return this.currentContext.flowState;
    }

    const recentBehaviors = behaviors.slice(-50);

    // Calculate metrics
    const actionFrequency = this.calculateActionFrequency(recentBehaviors);
    const consistency = this.calculateConsistency(recentBehaviors);
    const errorRate = this.calculateErrorRate(recentBehaviors);
    const idleTime = this.calculateMaxIdleTime(recentBehaviors);

    // Flow state indicators
    let flowScore = 0;

    // High action frequency (but not frantic)
    if (actionFrequency > 2 && actionFrequency < 10) {
      flowScore += 2;
    }

    // Consistent behavior patterns
    if (consistency > 0.7) {
      flowScore += 2;
    }

    // Low error rate
    if (errorRate < 0.1) {
      flowScore += 2;
    }

    // Minimal idle time
    if (idleTime < 10000) {
      flowScore += 1;
    }

    // Determine flow state
    if (flowScore >= 6) {
      return 'deep_focus';
    } else if (flowScore >= 4) {
      return 'focused';
    } else if (flowScore >= 2) {
      return 'engaged';
    } else if (idleTime > 60000) {
      return 'breaking_down';
    } else {
      return 'distracted';
    }
  }

  private calculateActionFrequency(behaviors: UserBehavior[]): number {
    if (behaviors.length < 2) return 0;

    const duration = behaviors[behaviors.length - 1].timestamp - behaviors[0].timestamp;
    return duration > 0 ? (behaviors.length / duration) * 1000 : 0; // actions per second
  }

  private calculateConsistency(behaviors: UserBehavior[]): number {
    // Calculate how consistent the action intervals are
    if (behaviors.length < 3) return 0;

    const intervals: number[] = [];
    for (let i = 1; i < behaviors.length; i++) {
      intervals.push(behaviors[i].timestamp - behaviors[i - 1].timestamp);
    }

    const mean = intervals.reduce((sum, val) => sum + val, 0) / intervals.length;
    const variance = intervals.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / intervals.length;
    const stdDev = Math.sqrt(variance);

    // Consistency is inverse of coefficient of variation
    return mean > 0 ? 1 - (stdDev / mean) : 0;
  }

  private calculateMaxIdleTime(behaviors: UserBehavior[]): number {
    let maxIdle = 0;

    for (let i = 1; i < behaviors.length; i++) {
      const idle = behaviors[i].timestamp - behaviors[i - 1].timestamp;
      if (idle > maxIdle) {
        maxIdle = idle;
      }
    }

    return maxIdle;
  }

  // ========================================================================
  // Frustration Level Detection
  // ========================================================================

  private async detectFrustrationLevel(behaviors: UserBehavior[]): Promise<FrustrationLevel | undefined> {
    const recentBehaviors = behaviors.slice(-100);

    // Calculate frustration indicators
    const errorRate = this.calculateErrorRate(recentBehaviors);
    const rapidClicks = this.countRapidClicks(recentBehaviors);
    const rapidMovement = this.detectRapidMovement(recentBehaviors);
    const corrections = this.countCorrections(recentBehaviors);
    const helpSeeking = this.countHelpSeeking(recentBehaviors);

    let frustrationScore = 0;

    // Error rate
    if (errorRate > 0.4) frustrationScore += 3;
    else if (errorRate > 0.2) frustrationScore += 2;
    else if (errorRate > 0.1) frustrationScore += 1;

    // Rapid clicking
    if (rapidClicks > 10) frustrationScore += 3;
    else if (rapidClicks > 5) frustrationScore += 2;
    else if (rapidClicks > 2) frustrationScore += 1;

    // Rapid movement
    if (rapidMovement) frustrationScore += 2;

    // Corrections without success
    if (corrections > 5) frustrationScore += 2;
    else if (corrections > 2) frustrationScore += 1;

    // Help seeking
    if (helpSeeking > 3) frustrationScore += 2;
    else if (helpSeeking > 1) frustrationScore += 1;

    // Determine frustration level
    if (frustrationScore >= 10) return 'critical';
    if (frustrationScore >= 7) return 'high';
    if (frustrationScore >= 4) return 'medium';
    if (frustrationScore >= 2) return 'low';
    return 'none';
  }

  private countRapidClicks(behaviors: UserBehavior[]): number {
    const clicks = behaviors.filter(b => b.type === 'mouse_click');
    let rapidCount = 0;
    const window = 1000; // 1 second

    for (let i = 0; i < clicks.length; i++) {
      let countInWindow = 1;
      for (let j = i + 1; j < clicks.length; j++) {
        if (clicks[j].timestamp - clicks[i].timestamp <= window) {
          countInWindow++;
        } else {
          break;
        }
      }
      if (countInWindow >= 3) {
        rapidCount++;
      }
    }

    return rapidCount;
  }

  private detectRapidMovement(behaviors: UserBehavior[]): boolean {
    const movements = behaviors.filter(b => b.type === 'mouse_move');

    for (let i = 2; i < movements.length; i++) {
      const speed = this.calculateMouseSpeed(
        movements[i - 2],
        movements[i - 1],
        movements[i]
      );
      if (speed > 2000) {
        return true;
      }
    }

    return false;
  }

  private calculateMouseSpeed(m1: UserBehavior, m2: UserBehavior, m3: UserBehavior): number {
    const dx1 = (m2.data.x || 0) - (m1.data.x || 0);
    const dy1 = (m2.data.y || 0) - (m1.data.y || 0);
    const dt1 = m2.timestamp - m1.timestamp;

    const dx2 = (m3.data.x || 0) - (m2.data.x || 0);
    const dy2 = (m3.data.y || 0) - (m2.data.y || 0);
    const dt2 = m3.timestamp - m2.timestamp;

    if (dt1 === 0 || dt2 === 0) return 0;

    const speed1 = Math.sqrt(dx1 * dx1 + dy1 * dy1) / dt1;
    const speed2 = Math.sqrt(dx2 * dx2 + dy2 * dy2) / dt2;

    return (speed1 + speed2) / 2;
  }

  private countCorrections(behaviors: UserBehavior[]): number {
    return behaviors.filter(b => b.type === 'correction').length;
  }

  private countHelpSeeking(behaviors: UserBehavior[]): number {
    return behaviors.filter(
      b =>
        b.type === 'feature_use' &&
        ['help', 'documentation', 'tutorial', 'examples'].includes(b.data.feature as string)
    ).length;
  }

  // ========================================================================
  // Energy Level Detection
  // ========================================================================

  private async detectEnergyLevel(behaviors: UserBehavior[]): Promise<EnergyLevel | undefined> {
    if (behaviors.length < 10) {
      return this.currentContext.energyLevel;
    }

    const recentBehaviors = behaviors.slice(-50);

    const actionFrequency = this.calculateActionFrequency(recentBehaviors);
    const keystrokeDynamics = this.analyzeKeystrokeDynamics(recentBehaviors);
    const sessionLength = this.getSessionLength();

    // Energy indicators
    let energyScore = 0;

    // Action frequency
    if (actionFrequency > 8) energyScore += 3;
    else if (actionFrequency > 5) energyScore += 2;
    else if (actionFrequency > 2) energyScore += 1;

    // Keystroke dynamics
    if (keystrokeDynamics > 0.8) energyScore += 2;
    else if (keystrokeDynamics > 0.6) energyScore += 1;

    // Session length (energy drops over time)
    if (sessionLength < 1800000) {
      // Less than 30 minutes
      energyScore += 1;
    } else if (sessionLength > 7200000) {
      // More than 2 hours
      energyScore -= 2;
    }

    // Determine energy level
    if (energyScore >= 5) return 'high';
    if (energyScore >= 3) return 'medium';
    if (energyScore >= 1) return 'low';
    return 'exhausted';
  }

  private analyzeKeystrokeDynamics(behaviors: UserBehavior[]): number {
    const keyPresses = behaviors.filter(b => b.type === 'key_press');

    if (keyPresses.length < 5) return 0.5;

    // Calculate consistency of typing rhythm
    const intervals: number[] = [];
    for (let i = 1; i < keyPresses.length; i++) {
      intervals.push(keyPresses[i].timestamp - keyPresses[i - 1].timestamp);
    }

    const mean = intervals.reduce((sum, val) => sum + val, 0) / intervals.length;
    const variance = intervals.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / intervals.length;

    // Lower variance = more consistent = higher energy
    return Math.max(0, 1 - (variance / (mean * mean)));
  }

  // ========================================================================
  // Collaboration State Detection
  // ========================================================================

  private async detectCollaborationState(behaviors: UserBehavior[]): Promise<CollaborationState | undefined> {
    // This would typically be detected through application-level events
    // For now, we'll use behavior patterns

    const collabFeatures = behaviors.filter(
      b =>
        b.type === 'feature_use' &&
        ['chat', 'share', 'collaborate', 'pair_programming', 'video_call'].includes(
          b.data.feature as string
        )
    ).length;

    if (collabFeatures > 5) {
      return 'pair_programming';
    } else if (collabFeatures > 0) {
      return 'team_session';
    } else if (behaviors.some(b => b.type === 'feature_use' && b.data.feature === 'presenting')) {
      return 'presenting';
    } else if (behaviors.some(b => b.type === 'feature_use' && b.data.feature === 'observing')) {
      return 'observing';
    } else {
      return 'solo';
    }
  }

  // ========================================================================
  // Helpers
  // ========================================================================

  private hasContextChanged(newContext: BehaviorContext): boolean {
    const significantFields: (keyof BehaviorContext)[] = [
      'task',
      'skillLevel',
      'flowState',
      'frustrationLevel',
      'energyLevel',
      'collaborationState'
    ];

    for (const field of significantFields) {
      if (newContext[field] !== this.currentContext[field]) {
        return true;
      }
    }

    return false;
  }

  private getSessionLength(): number {
    // This would typically come from the application
    // For now, return a placeholder
    return Date.now() - this.currentContext.sessionLength || 0;
  }
}
