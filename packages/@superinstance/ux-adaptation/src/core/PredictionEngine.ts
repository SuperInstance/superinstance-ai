/**
 * Prediction Engine - Predicts user's next actions and needs
 */

import EventEmitter from 'eventemitter3';
import type {
  UserBehavior,
  BehaviorContext,
  Prediction,
  PredictionType
} from '../core/types';

export interface PredictionEngineConfig {
  enabled: boolean;
  minConfidence: number;
  predictionHorizon: number; // ms
}

export interface PredictionModel {
  type: PredictionType;
  predict: (behaviors: UserBehavior[], context: BehaviorContext) => Prediction | null;
}

export class PredictionEngine extends EventEmitter {
  private config: PredictionEngineConfig;
  private isRunning: boolean = false;
  private models: Map<PredictionType, PredictionModel> = new Map();

  // Prediction accuracy tracking
  private accuracyHistory: Map<PredictionType, number[]> = new Map();

  constructor(config: PredictionEngineConfig) {
    super();
    this.config = config;

    this.initializeModels();
  }

  async start(): Promise<void> {
    if (this.isRunning) return;

    console.log('[PredictionEngine] Starting...');
    this.isRunning = true;
    this.emit('started');
  }

  async stop(): Promise<void> {
    if (!this.isRunning) return;

    console.log('[PredictionEngine] Stopping...');
    this.isRunning = false;
    this.emit('stopped');
  }

  async predict(
    behaviors: UserBehavior[],
    context: BehaviorContext
  ): Promise<Prediction[]> {
    if (!this.config.enabled || behaviors.length === 0) {
      return [];
    }

    const predictions: Prediction[] = [];

    // Run all prediction models
    for (const [type, model] of this.models.entries()) {
      try {
        const prediction = model.predict(behaviors, context);
        if (prediction && prediction.confidence >= this.config.minConfidence) {
          predictions.push(prediction);
        }
      } catch (error) {
        console.error(`[PredictionEngine] Error in ${type} model:`, error);
      }
    }

    // Sort by confidence
    predictions.sort((a, b) => b.confidence - a.confidence);

    return predictions;
  }

  recordPredictionResult(prediction: Prediction, confirmed: boolean): void {
    let history = this.accuracyHistory.get(prediction.type);
    if (!history) {
      history = [];
      this.accuracyHistory.set(prediction.type, history);
    }

    history.push(confirmed ? 1 : 0);

    // Keep only last 100 predictions
    if (history.length > 100) {
      history.shift();
    }

    this.emit('prediction_recorded', {
      type: prediction.type,
      confirmed,
      accuracy: this.getAccuracyForType(prediction.type)
    });
  }

  getAccuracy(): number {
    let totalCorrect = 0;
    let totalPredictions = 0;

    for (const history of this.accuracyHistory.values()) {
      totalCorrect += history.filter(v => v === 1).length;
      totalPredictions += history.length;
    }

    return totalPredictions > 0 ? totalCorrect / totalPredictions : 0;
  }

  getAccuracyForType(type: PredictionType): number {
    const history = this.accuracyHistory.get(type);
    if (!history || history.length === 0) return 0;

    const correct = history.filter(v => v === 1).length;
    return correct / history.length;
  }

  // ========================================================================
  // Prediction Models
  // ========================================================================

  private initializeModels(): void {
    // Next action prediction
    this.models.set('next_action', {
      type: 'next_action',
      predict: (behaviors, context) => this.predictNextAction(behaviors, context)
    });

    // Next tool prediction
    this.models.set('next_tool', {
      type: 'next_tool',
      predict: (behaviors, context) => this.predictNextTool(behaviors, context)
    });

    // Next command prediction
    this.models.set('next_command', {
      type: 'next_command',
      predict: (behaviors, context) => this.predictNextCommand(behaviors, context)
    });

    // Task completion prediction
    this.models.set('task_completion', {
      type: 'task_completion',
      predict: (behaviors, context) => this.predictTaskCompletion(behaviors, context)
    });

    // Error probability prediction
    this.models.set('error_probability', {
      type: 'error_probability',
      predict: (behaviors, context) => this.predictErrorProbability(behaviors, context)
    });

    // Help needed prediction
    this.models.set('help_needed', {
      type: 'help_needed',
      predict: (behaviors, context) => this.predictHelpNeeded(behaviors, context)
    });
  }

  private predictNextAction(
    behaviors: UserBehavior[],
    context: BehaviorContext
  ): Prediction | null {
    if (behaviors.length < 5) return null;

    const recentBehaviors = behaviors.slice(-20);

    // Look for action patterns
    const actionSequence = recentBehaviors.map(b => b.type);

    // Simple pattern matching
    const patterns = this.extractPatterns(actionSequence);

    if (patterns.length > 0) {
      const topPattern = patterns[0];
      return {
        type: 'next_action',
        confidence: topPattern.confidence,
        value: topPattern.nextAction,
        timeframe: 5000,
        reasons: [
          `Pattern detected: ${topPattern.sequence.join(' -> ')}`,
          `Occurs ${topPattern.occurrences} times in recent history`
        ]
      };
    }

    // Fallback: predict based on current task
    if (context.task === 'coding') {
      return {
        type: 'next_action',
        confidence: 0.6,
        value: 'key_press',
        timeframe: 2000,
        reasons: ['User is in coding task', 'High typing activity expected']
      };
    }

    return null;
  }

  private predictNextTool(
    behaviors: UserBehavior[],
    context: BehaviorContext
  ): Prediction | null {
    const toolUses = behaviors.filter(b => b.type === 'feature_use' && b.data.feature);

    if (toolUses.length < 3) return null;

    // Find tool transitions
    const transitions = new Map<string, Map<string, number>>();

    for (let i = 1; i < toolUses.length; i++) {
      const from = toolUses[i - 1].data.feature as string;
      const to = toolUses[i].data.feature as string;

      if (!transitions.has(from)) {
        transitions.set(from, new Map());
      }

      const toMap = transitions.get(from)!;
      toMap.set(to, (toMap.get(to) || 0) + 1);
    }

    // Predict based on last used tool
    const lastTool = toolUses[toolUses.length - 1].data.feature as string;
    const lastToolTransitions = transitions.get(lastTool);

    if (lastToolTransitions && lastToolTransitions.size > 0) {
      let maxCount = 0;
      let predictedTool = '';

      for (const [tool, count] of lastToolTransitions.entries()) {
        if (count > maxCount) {
          maxCount = count;
          predictedTool = tool;
        }
      }

      const confidence = Math.min(0.9, maxCount / toolUses.length);

      return {
        type: 'next_tool',
        confidence,
        value: predictedTool,
        timeframe: 10000,
        reasons: [
          `After using ${lastTool}, user often uses ${predictedTool}`,
          `Transition occurred ${maxCount} times`
        ]
      };
    }

    return null;
  }

  private predictNextCommand(
    behaviors: UserBehavior[],
    context: BehaviorContext
  ): Prediction | null {
    const commands = behaviors.filter(b => b.type === 'command' && b.data.command);

    if (commands.length < 5) return null;

    // Find command patterns
    const commandFreq = new Map<string, number>();

    for (const command of commands) {
      const cmd = command.data.command as string;
      commandFreq.set(cmd, (commandFreq.get(cmd) || 0) + 1);
    }

    // Get most frequent commands
    const sortedCommands = Array.from(commandFreq.entries()).sort((a, b) => b[1] - a[1]);

    if (sortedCommands.length > 0) {
      const [command, count] = sortedCommands[0];
      const confidence = Math.min(0.8, count / commands.length);

      return {
        type: 'next_command',
        confidence,
        value: command,
        timeframe: 30000,
        reasons: [
          `Command "${command}" used frequently`,
          `Used ${count} times in recent session`
        ]
      };
    }

    return null;
  }

  private predictTaskCompletion(
    behaviors: UserBehavior[],
    context: BehaviorContext
  ): Prediction | null {
    if (!context.task || behaviors.length < 10) return null;

    const recentBehaviors = behaviors.slice(-50);

    // Analyze task completion indicators
    const saves = recentBehaviors.filter(b => b.data.command === 'save').length;
    const tests = recentBehaviors.filter(
      b => b.data.command === 'test' || b.data.feature === 'test_runner'
    ).length;
    const errors = recentBehaviors.filter(b => b.type === 'error').length;

    // Simple heuristic
    let completionProbability = 0.5;

    if (saves > 0) completionProbability += 0.2;
    if (tests > 0) completionProbability += 0.2;
    if (errors === 0) completionProbability += 0.1;

    return {
      type: 'task_completion',
      confidence: 0.7,
      value: completionProbability,
      timeframe: 60000,
      reasons: [
        `Task: ${context.task}`,
        `Save count: ${saves}`,
        `Test count: ${tests}`,
        `Error count: ${errors}`
      ]
    };
  }

  private predictErrorProbability(
    behaviors: UserBehavior[],
    context: BehaviorContext
  ): Prediction | null {
    if (behaviors.length < 20) return null;

    const recentBehaviors = behaviors.slice(-50);

    // Calculate error indicators
    const recentErrors = recentBehaviors.filter(b => b.type === 'error').length;
    const errorRate = recentErrors / recentBehaviors.length;

    const rapidClicks = recentBehaviors.filter(
      b => b.type === 'mouse_click' && b.data.movementSpeed && b.data.movementSpeed > 1000
    ).length;

    const corrections = recentBehaviors.filter(b => b.type === 'correction').length;

    // Calculate probability
    let errorProbability = 0.0;

    if (errorRate > 0.2) errorProbability += 0.4;
    if (rapidClicks > 3) errorProbability += 0.3;
    if (corrections > 5) errorProbability += 0.3;

    const confidence = Math.min(0.9, 0.5 + errorProbability);

    if (errorProbability > 0.3) {
      return {
        type: 'error_probability',
        confidence,
        value: errorProbability,
        timeframe: 10000,
        reasons: [
          `Recent error rate: ${(errorRate * 100).toFixed(1)}%`,
          `Rapid clicks: ${rapidClicks}`,
          `Corrections: ${corrections}`
        ]
      };
    }

    return null;
  }

  private predictHelpNeeded(
    behaviors: UserBehavior[],
    context: BehaviorContext
  ): Prediction | null {
    if (behaviors.length < 20) return null;

    const recentBehaviors = behaviors.slice(-50);

    // Calculate help indicators
    const helpRequests = recentBehaviors.filter(
      b => b.data.feature === 'help' || b.data.feature === 'documentation'
    ).length;

    const errors = recentBehaviors.filter(b => b.type === 'error').length;
    const corrections = recentBehaviors.filter(b => b.type === 'correction').length;

    const idleTime = this.calculateMaxIdleTime(recentBehaviors);

    // Calculate probability
    let helpProbability = 0.0;

    if (helpRequests > 0) helpProbability += 0.3;
    if (errors > 3) helpProbability += 0.3;
    if (corrections > 5 && errors > 0) helpProbability += 0.2;
    if (idleTime > 30000) helpProbability += 0.2;

    const confidence = Math.min(0.9, 0.5 + helpProbability);

    if (helpProbability > 0.5) {
      return {
        type: 'help_needed',
        confidence,
        value: helpProbability,
        timeframe: 15000,
        reasons: [
          `Help requests: ${helpRequests}`,
          `Errors: ${errors}`,
          `Corrections: ${corrections}`,
          `Idle time: ${Math.round(idleTime / 1000)}s`
        ]
      };
    }

    return null;
  }

  // ========================================================================
  // Helpers
  // ========================================================================

  private extractPatterns(sequence: string[]): Array<{
    sequence: string[];
    nextAction: string;
    occurrences: number;
    confidence: number;
  }> {
    const patterns = new Map<string, { count: number; nextActions: Map<string, number> }>();
    const minLength = 3;
    const maxLength = 5;

    for (let len = minLength; len <= maxLength && len < sequence.length; len++) {
      for (let i = 0; i <= sequence.length - len - 1; i++) {
        const pattern = sequence.slice(i, i + len).join(',');
        const nextAction = sequence[i + len];

        if (!patterns.has(pattern)) {
          patterns.set(pattern, { count: 0, nextActions: new Map() });
        }

        const patternData = patterns.get(pattern)!;
        patternData.count++;
        patternData.nextActions.set(nextAction, (patternData.nextActions.get(nextAction) || 0) + 1);
      }
    }

    // Convert to array and sort by confidence
    return Array.from(patterns.entries())
      .map(([patternStr, data]) => {
        const sequence = patternStr.split(',');
        let maxNextCount = 0;
        let predictedNext = '';

        for (const [next, count] of data.nextActions.entries()) {
          if (count > maxNextCount) {
            maxNextCount = count;
            predictedNext = next;
          }
        }

        return {
          sequence,
          nextAction: predictedNext,
          occurrences: data.count,
          confidence: data.count / sequence.length
        };
      })
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, 5);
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
}
