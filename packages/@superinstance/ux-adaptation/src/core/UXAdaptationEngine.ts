/**
 * UX Adaptation Engine - Core orchestrator for real-time UX adaptation
 */

import EventEmitter from 'eventemitter3';
import { throttle, debounce } from 'lodash.throttle';
import { BehaviorTracker } from '../trackers/BehaviorTracker';
import { ContextDetector } from '../detectors/ContextDetector';
import { PredictionEngine } from '../core/PredictionEngine';
import { AdaptationManager } from './AdaptationManager';
import { PreferenceManager } from './PreferenceManager';
import type {
  Adaptation,
  AdaptationConfig,
  AdaptationEvent,
  BehaviorContext,
  PredictionEvent,
  AdaptationStats,
  UserBehavior,
  ProtectionPeriod
} from './types';

export class UXAdaptationEngine extends EventEmitter {
  private tracker: BehaviorTracker;
  private contextDetector: ContextDetector;
  private predictionEngine: PredictionEngine;
  private adaptationManager: AdaptationManager;
  private preferenceManager: PreferenceManager;

  private config: AdaptationConfig;
  private isRunning: boolean = false;
  private currentContext: BehaviorContext = {};
  private activeAdaptations: Map<string, Adaptation> = new Map();
  private protectionPeriods: ProtectionPeriod[] = [];

  private readonly DEFAULT_CONFIG: AdaptationConfig = {
    enableLearning: true,
    enablePredictions: true,
    adaptationSensitivity: 0.7,
    minConfidenceThreshold: 0.6,
    adaptationTransitionDuration: 300,
    maxConcurrentAdaptations: 5,
    adaptationHistorySize: 1000,
    behaviorHistorySize: 5000,
    protectionPeriods: []
  };

  constructor(config?: Partial<AdaptationConfig>) {
    super();

    this.config = { ...this.DEFAULT_CONFIG, ...config };

    // Initialize components
    this.tracker = new BehaviorTracker({
      maxSize: this.config.behaviorHistorySize
    });

    this.contextDetector = new ContextDetector({
      updateInterval: 1000,
      historyWindow: 5000
    });

    this.predictionEngine = new PredictionEngine({
      enabled: this.config.enablePredictions,
      minConfidence: this.config.minConfidenceThreshold
    });

    this.adaptationManager = new AdaptationManager({
      maxConcurrent: this.config.maxConcurrentAdaptations,
      transitionDuration: this.config.adaptationTransitionDuration
    });

    this.preferenceManager = new PreferenceManager();

    this.setupEventHandlers();
    this.setupThrottledProcessing();
  }

  // ========================================================================
  // Lifecycle Management
  // ========================================================================

  async start(): Promise<void> {
    if (this.isRunning) {
      console.warn('[UXAdaptationEngine] Already running');
      return;
    }

    console.log('[UXAdaptationEngine] Starting...');

    await this.tracker.start();
    await this.contextDetector.start();
    await this.predictionEngine.start();

    this.isRunning = true;
    this.emit('started');

    console.log('[UXAdaptationEngine] Started successfully');
  }

  async stop(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    console.log('[UXAdaptationEngine] Stopping...');

    await this.tracker.stop();
    await this.contextDetector.stop();
    await this.predictionEngine.stop();

    // Revert all active adaptations
    await this.revertAllAdaptations();

    this.isRunning = false;
    this.emit('stopped');

    console.log('[UXAdaptationEngine] Stopped');
  }

  // ========================================================================
  // Behavior Tracking
  // ========================================================================

  trackBehavior(behavior: Omit<UserBehavior, 'id' | 'timestamp'>): void {
    if (!this.isRunning) return;

    const fullBehavior: UserBehavior = {
      id: this.generateId(),
      timestamp: Date.now(),
      ...behavior
    };

    this.tracker.capture(fullBehavior);

    // Trigger context update and adaptation check
    this.throttledUpdate();
  }

  // ========================================================================
  // Context Detection
  // ========================================================================

  private async detectContext(): Promise<BehaviorContext> {
    const behaviors = this.tracker.getRecentBehaviors(5000);
    const context = await this.contextDetector.detect(behaviors);

    this.currentContext = context;
    this.emit('context_detected', context);

    return context;
  }

  getCurrentContext(): BehaviorContext {
    return this.currentContext;
  }

  // ========================================================================
  // Prediction
  // ========================================================================

  private async makePredictions(): Promise<void> {
    if (!this.config.enablePredictions) return;

    const behaviors = this.tracker.getRecentBehaviors(10000);
    const predictions = await this.predictionEngine.predict(behaviors, this.currentContext);

    for (const prediction of predictions) {
      this.emit('prediction', prediction);

      // Act on high-confidence predictions
      if (prediction.confidence >= this.config.minConfidenceThreshold) {
        await this.actOnPrediction(prediction);
      }
    }
  }

  private async actOnPrediction(prediction: any): Promise<void> {
    // Implement predictive adaptations
    switch (prediction.type) {
      case 'next_tool':
        // Preload or surface the predicted tool
        this.adaptationManager.suggestTool(prediction.value, prediction.confidence);
        break;

      case 'next_command':
        // Suggest the command or add to quick access
        this.adaptationManager.suggestCommand(prediction.value, prediction.confidence);
        break;

      case 'error_probability':
        if (prediction.value > 0.7) {
          // Show preventive guidance
          this.adaptationManager.showPreventiveGuidance(prediction);
        }
        break;

      case 'help_needed':
        if (prediction.value > 0.8) {
          // Offer proactive assistance
          this.adaptationManager.offerAssistance(prediction);
        }
        break;
    }
  }

  // ========================================================================
  // Adaptation Management
  // ========================================================================

  private async generateAdaptations(): Promise<Adaptation[]> {
    const adaptations: Adaptation[] = [];

    // Get user preferences
    const preferences = this.preferenceManager.getPreferences();

    // Check if in protection period
    if (this.isInProtectionPeriod()) {
      console.log('[UXAdaptationEngine] In protection period, limiting adaptations');
      return this.filterProtectionPeriodAdaptations(adaptations);
    }

    // Task-based adaptations
    if (this.currentContext.task) {
      const taskAdaptations = await this.generateTaskAdaptations(
        this.currentContext.task
      );
      adaptations.push(...taskAdaptations);
    }

    // Skill-level adaptations
    if (this.currentContext.skillLevel) {
      const skillAdaptations = await this.generateSkillAdaptations(
        this.currentContext.skillLevel
      );
      adaptations.push(...skillAdaptations);
    }

    // Flow state adaptations
    if (this.currentContext.flowState) {
      const flowAdaptations = await this.generateFlowStateAdaptations(
        this.currentContext.flowState
      );
      adaptations.push(...flowAdaptations);
    }

    // Frustration adaptations
    if (this.currentContext.frustrationLevel) {
      const frustrationAdaptations = await this.generateFrustrationAdaptations(
        this.currentContext.frustrationLevel
      );
      adaptations.push(...frustrationAdaptations);
    }

    // Energy adaptations
    if (this.currentContext.energyLevel) {
      const energyAdaptations = await this.generateEnergyAdaptations(
        this.currentContext.energyLevel
      );
      adaptations.push(...energyAdaptations);
    }

    // Collaboration adaptations
    if (this.currentContext.collaborationState) {
      const collabAdaptations = await this.generateCollaborationAdaptations(
        this.currentContext.collaborationState
      );
      adaptations.push(...collabAdaptations);
    }

    // Filter by preferences and confidence
    return adaptations
      .filter(adaptation => {
        // Check if user has overridden this adaptation
        if (preferences.overrides[adaptation.type]) {
          return false;
        }

        // Check confidence threshold
        return adaptation.reason.confidence >= this.config.minConfidenceThreshold;
      })
      .sort((a, b) => {
        const priorityOrder = { urgent: 0, high: 1, medium: 2, low: 3 };
        return priorityOrder[a.priority] - priorityOrder[b.priority];
      })
      .slice(0, this.config.maxConcurrentAdaptations);
  }

  private async generateTaskAdaptations(task: string): Promise<Adaptation[]> {
    // Task-specific adaptation logic
    const adaptations: Adaptation[] = [];

    switch (task) {
      case 'coding':
        adaptations.push({
          id: this.generateId(),
          type: 'layout',
          priority: 'high',
          reason: {
            category: 'task_optimization',
            description: 'Optimizing layout for coding task',
            confidence: 0.8,
            triggers: ['task=coding']
          },
          changes: [
            {
              target: 'editor',
              property: 'focusMode',
              value: true,
              transition: { duration: 300, easing: 'ease-out' }
            },
            {
              target: 'tools',
              property: 'visible',
              value: ['autocomplete', 'snippets', 'documentation']
            }
          ],
          timestamp: Date.now(),
          revertible: true
        });
        break;

      case 'debugging':
        adaptations.push({
          id: this.generateId(),
          type: 'tools',
          priority: 'high',
          reason: {
            category: 'task_optimization',
            description: 'Surfacing debugging tools',
            confidence: 0.9,
            triggers: ['task=debugging', 'error_detected']
          },
          changes: [
            {
              target: 'tools',
              property: 'visible',
              value: ['debugger', 'console', 'inspector', 'breakpoints']
            },
            {
              target: 'layout',
              property: 'split',
              value: ['editor', 'debugger']
            }
          ],
          timestamp: Date.now(),
          revertible: true
        });
        break;

      case 'playing':
        adaptations.push({
          id: this.generateId(),
          type: 'layout',
          priority: 'medium',
          reason: {
            category: 'task_optimization',
            description: 'Optimizing for gameplay',
            confidence: 0.85,
            triggers: ['task=playing']
          },
          changes: [
            {
              target: 'game_view',
              property: 'fullscreen',
              value: true
            },
            {
              target: 'editor',
              property: 'minimize',
              value: true
            }
          ],
          timestamp: Date.now(),
          revertible: true
        });
        break;
    }

    return adaptations;
  }

  private async generateSkillAdaptations(skillLevel: string): Promise<Adaptation[]> {
    const adaptations: Adaptation[] = [];

    switch (skillLevel) {
      case 'beginner':
        adaptations.push({
          id: this.generateId(),
          type: 'assistance',
          priority: 'medium',
          reason: {
            category: 'skill_level',
            description: 'Providing enhanced guidance for beginner',
            confidence: 0.75,
            triggers: ['skill_level=beginner']
          },
          changes: [
            {
              target: 'hints',
              property: 'enabled',
              value: true
            },
            {
              target: 'explanations',
              property: 'detail',
              value: 'verbose'
            },
            {
              target: 'shortcuts',
              property: 'show',
              value: true
            }
          ],
          timestamp: Date.now(),
          revertible: true
        });
        break;

      case 'expert':
        adaptations.push({
          id: this.generateId(),
          type: 'complexity',
          priority: 'low',
          reason: {
            category: 'skill_level',
            description: 'Enabling advanced features for expert',
            confidence: 0.8,
            triggers: ['skill_level=expert']
          },
          changes: [
            {
              target: 'advanced_features',
              property: 'enabled',
              value: true
            },
            {
              target: 'hints',
              property: 'enabled',
              value: false
            }
          ],
          timestamp: Date.now(),
          revertible: true
        });
        break;
    }

    return adaptations;
  }

  private async generateFlowStateAdaptations(flowState: string): Promise<Adaptation[]> {
    const adaptations: Adaptation[] = [];

    switch (flowState) {
      case 'deep_focus':
        adaptations.push({
          id: this.generateId(),
          type: 'layout',
          priority: 'high',
          reason: {
            category: 'flow_state_protection',
            description: 'Protecting deep focus state',
            confidence: 0.9,
            triggers: ['flow_state=deep_focus']
          },
          changes: [
            {
              target: 'notifications',
              property: 'mode',
              value: 'minimal'
            },
            {
              target: 'ui',
              property: 'distractionFree',
              value: true
            }
          ],
          timestamp: Date.now(),
          revertible: true
        });
        break;
    }

    return adaptations;
  }

  private async generateFrustrationAdaptations(frustrationLevel: string): Promise<Adaptation[]> {
    const adaptations: Adaptation[] = [];

    if (frustrationLevel === 'high' || frustrationLevel === 'critical') {
      adaptations.push({
        id: this.generateId(),
        type: 'assistance',
        priority: 'urgent',
        reason: {
          category: 'frustration_relief',
          description: `Detected ${frustrationLevel} frustration, offering help`,
          confidence: 0.85,
          triggers: [`frustration=${frustrationLevel}`]
        },
        changes: [
          {
            target: 'help',
            property: 'visible',
            value: true
          },
          {
            target: 'ui',
            property: 'complexity',
            value: 'reduced'
          }
        ],
        timestamp: Date.now(),
        revertible: true
      });
    }

    return adaptations;
  }

  private async generateEnergyAdaptations(energyLevel: string): Promise<Adaptation[]> {
    const adaptations: Adaptation[] = [];

    switch (energyLevel) {
      case 'high':
        adaptations.push({
          id: this.generateId(),
          type: 'animation',
          priority: 'low',
          reason: {
            category: 'energy_matching',
            description: 'Matching high energy with dynamic interface',
            confidence: 0.7,
            triggers: ['energy=high']
          },
          changes: [
            {
              target: 'animations',
              property: 'intensity',
              value: 'high'
            },
            {
              target: 'feedback',
              property: 'frequency',
              value: 'high'
            }
          ],
          timestamp: Date.now(),
          revertible: true
        });
        break;

      case 'low':
      case 'exhausted':
        adaptations.push({
          id: this.generateId(),
          type: 'animation',
          priority: 'low',
          reason: {
            category: 'energy_matching',
            description: 'Reducing interface energy for tired user',
            confidence: 0.75,
            triggers: [`energy=${energyLevel}`]
          },
          changes: [
            {
              target: 'animations',
              property: 'intensity',
              value: 'minimal'
            },
            {
              target: 'feedback',
              property: 'frequency',
              value: 'low'
            }
          ],
          timestamp: Date.now(),
          revertible: true
        });
        break;
    }

    return adaptations;
  }

  private async generateCollaborationAdaptations(collabState: string): Promise<Adaptation[]> {
    const adaptations: Adaptation[] = [];

    switch (collabState) {
      case 'pair_programming':
        adaptations.push({
          id: this.generateId(),
          type: 'layout',
          priority: 'medium',
          reason: {
            category: 'collaboration_enablement',
            description: 'Enabling pair programming features',
            confidence: 0.9,
            triggers: ['collaboration=pair_programming']
          },
          changes: [
            {
              target: 'collaboration',
              property: 'cursorSharing',
              value: true
            },
            {
              target: 'chat',
              property: 'visible',
              value: true
            },
            {
              target: 'editor',
              property: 'mode',
              value: 'shared'
            }
          ],
          timestamp: Date.now(),
          revertible: true
        });
        break;
    }

    return adaptations;
  }

  // ========================================================================
  // Protection Periods
  // ========================================================================

  private isInProtectionPeriod(): boolean {
    const now = Date.now();
    return this.protectionPeriods.some(
      period => now >= period.start && (!period.end || now <= period.end)
    );
  }

  private filterProtectionPeriodAdaptations(adaptations: Adaptation[]): Adaptation[] {
    const currentPeriod = this.protectionPeriods.find(period => {
      const now = Date.now();
      return now >= period.start && (!period.end || now <= period.end);
    });

    if (!currentPeriod || !currentPeriod.allowedAdaptations) {
      return [];
    }

    return adaptations.filter(adaptation =>
      currentPeriod.allowedAdaptations!.includes(adaptation.type)
    );
  }

  enableProtectionPeriod(type: 'flow_state' | 'critical_task' | 'user_defined', duration?: number): void {
    const period: ProtectionPeriod = {
      type,
      start: Date.now(),
      end: duration ? Date.now() + duration : undefined,
      minAdaptations: type === 'flow_state' || type === 'critical_task',
      allowedAdaptations: type === 'critical_task' ? ['assistance'] : undefined
    };

    this.protectionPeriods.push(period);
    console.log(`[UXAdaptationEngine] Protection period enabled: ${type}`);
  }

  // ========================================================================
  // Adaptation Application
  // ========================================================================

  private async applyAdaptations(adaptations: Adaptation[]): Promise<void> {
    for (const adaptation of adaptations) {
      // Check user preferences
      const preferences = this.preferenceManager.getPreferences();
      if (preferences.overrides[adaptation.type]) {
        console.log(`[UXAdaptationEngine] Adaptation ${adaptation.type} overridden by user`);
        continue;
      }

      // Apply the adaptation
      await this.adaptationManager.apply(adaptation);
      this.activeAdaptations.set(adaptation.id, adaptation);

      // Emit event
      const event: AdaptationEvent = {
        type: 'adaptation_applied',
        adaptation,
        timestamp: Date.now()
      };
      this.emit('adaptation', event);

      // Learn from successful application
      if (this.config.enableLearning) {
        await this.preferenceManager.recordAdaptationSuccess(adaptation);
      }
    }
  }

  async revertAdaptation(adaptationId: string): Promise<void> {
    const adaptation = this.activeAdaptations.get(adaptationId);
    if (!adaptation) return;

    await this.adaptationManager.revert(adaptation);
    this.activeAdaptations.delete(adaptationId);

    const event: AdaptationEvent = {
      type: 'adaptation_reverted',
      adaptation,
      timestamp: Date.now()
    };
    this.emit('adaptation', event);

    // Learn from reversion
    if (this.config.enableLearning) {
      await this.preferenceManager.recordAdaptationRejection(adaptation);
    }
  }

  async revertAllAdaptations(): Promise<void> {
    const promises = Array.from(this.activeAdaptations.keys()).map(id =>
      this.revertAdaptation(id)
    );
    await Promise.all(promises);
  }

  // ========================================================================
  // User Feedback
  // ========================================================================

  async acceptAdaptation(adaptationId: string): Promise<void> {
    const adaptation = this.activeAdaptations.get(adaptationId);
    if (!adaptation) return;

    await this.preferenceManager.recordAdaptationAcceptance(adaptation);
    console.log(`[UXAdaptationEngine] Adaptation ${adaptationId} accepted by user`);
  }

  async rejectAdaptation(adaptationId: string): Promise<void> {
    const adaptation = this.activeAdaptations.get(adaptationId);
    if (!adaptation) return;

    await this.revertAdaptation(adaptationId);
    await this.preferenceManager.recordAdaptationRejection(adaptation);
    console.log(`[UXAdaptationEngine] Adaptation ${adaptationId} rejected by user`);
  }

  overrideAdaptationType(adaptationType: string, override: boolean): void {
    this.preferenceManager.setOverride(adaptationType, override);
    console.log(`[UXAdaptationEngine] Adaptation type ${adaptationType} override: ${override}`);
  }

  // ========================================================================
  // Statistics and Reporting
  // ========================================================================

  getStats(): AdaptationStats {
    return {
      totalAdaptations: this.adaptationManager.getTotalAdaptations(),
      successfulAdaptations: this.adaptationManager.getSuccessfulAdaptations(),
      rejectedAdaptations: this.adaptationManager.getRejectedAdaptations(),
      overriddenAdaptations: this.adaptationManager.getOverriddenAdaptations(),
      averageConfidence: this.adaptationManager.getAverageConfidence(),
      averageResponseTime: this.adaptationManager.getAverageResponseTime(),
      predictionAccuracy: this.predictionEngine.getAccuracy(),
      userSatisfaction: this.preferenceManager.getSatisfactionScore()
    };
  }

  getActiveAdaptations(): Adaptation[] {
    return Array.from(this.activeAdaptations.values());
  }

  // ========================================================================
  // Internal Helpers
  // ========================================================================

  private setupEventHandlers(): void {
    this.tracker.on('pattern_detected', (pattern) => {
      this.emit('pattern_detected', pattern);
    });

    this.tracker.on('anomaly_detected', (anomaly) => {
      this.emit('anomaly_detected', anomaly);
    });

    this.contextDetector.on('context_changed', (context) => {
      this.emit('context_changed', context);
    });
  }

  private setupThrottledProcessing(): void {
    // Throttled context update and adaptation generation
    this.throttledUpdate = throttle(async () => {
      await this.processUpdate();
    }, 500);

    // Debounced prediction generation
    this.debouncedPrediction = debounce(async () => {
      await this.makePredictions();
    }, 2000);
  }

  private throttledUpdate: () => Promise<void>;
  private debouncedPrediction: () => Promise<void>;

  private async processUpdate(): Promise<void> {
    // Update context
    await this.detectContext();

    // Generate adaptations
    const adaptations = await this.generateAdaptations();

    // Apply adaptations
    if (adaptations.length > 0) {
      await this.applyAdaptations(adaptations);
    }

    // Schedule predictions
    this.debouncedPrediction();
  }

  private generateId(): string {
    return `adapt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}
