/**
 * @superinstance/optimization - Automatic Performance Optimization
 *
 * A comprehensive optimization system that enables applications to:
 * - Automatically optimize query performance
 * - Dynamically adjust cache strategies
 * - Adapt load balancing in real-time
 * - Optimize resource allocation
 * - Scale services based on demand
 * - Validate and rollback changes safely
 *
 * @example
 * ```typescript
 * import { OptimizationEngine } from '@superinstance/optimization';
 *
 * const engine = new OptimizationEngine({
 *   maxConcurrentOptimizations: 3,
 *   requireValidation: true,
 * });
 *
 * const actions = await engine.processSuggestions(suggestions, systemHealth);
 * for (const action of actions) {
 *   const result = await engine.applyOptimization(action);
 *   console.log('Optimization result:', result);
 * }
 * ```
 */

// Core optimization engine
export { OptimizationEngine } from './optimization-engine';
export type {
  OptimizationConfig,
  OptimizationAction,
  OptimizationResult,
} from './types';

// Optimizers
export {
  CacheOptimizer,
  QueryOptimizer,
  IndexOptimizer,
  LoadBalancerOptimizer,
  ResourceAllocator,
  ConnectionPoolOptimizer,
  BatchProcessorOptimizer,
} from './optimizers';

// Cache optimization
export { CacheStrategyOptimizer, CacheConfig } from './cache-optimizer';

// Query optimization
export { QueryOptimizer as QueryOptimizerAdvanced, QueryPlan } from './query-optimizer';

// Scaling optimization
export { AutoScaler, ScalingDecision, ScalingPolicy } from './auto-scaler';

// Utilities
export { OptimizationUtils, PerformanceMetrics } from './utils';
