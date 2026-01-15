/**
 * @superinstance/learning - Real-Time Pattern Recognition and Learning
 *
 * A comprehensive learning system that enables applications to:
 * - Detect patterns in user behavior and system performance
 * - Learn from successful and failed operations
 * - Adapt to individual user styles
 * - Predict future needs and issues
 * - Generate actionable optimization suggestions
 *
 * @example
 * ```typescript
 * import { LearningEngine } from '@superinstance/learning';
 *
 * const engine = new LearningEngine({
 *   learningRate: 0.1,
 *   enableRealTimeLearning: true,
 * });
 *
 * await engine.processInteraction(
 *   'user123',
 *   'session456',
 *   'create_asset',
 *   { feature: 'asset_generator' },
 *   'success',
 *   { responseTime: 150, memoryUsage: 50, cpuUsage: 30 }
 * );
 * ```
 */

// Core learning engine
export { LearningEngine } from './learning-engine';
export type {
  LearningConfig,
  Pattern,
  PatternType,
  PatternExample,
  OptimizationSuggestion,
} from './types';

// Pattern recognition
export { PatternMatcher, UserBehaviorMatcher, ApiUsageMatcher } from './pattern-matchers';

// Behavior analysis
export { BehaviorAnalyzer, UserBehavior, BehaviorCluster } from './behavior-analyzer';

// Prediction system
export { PredictionEngine, Prediction, PredictionType, PredictionFactor } from './prediction-engine';

// Utilities
export { LearningUtils, PatternUtils } from './utils';
