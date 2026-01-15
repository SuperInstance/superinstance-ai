/**
 * UX Adaptation Package - Real-time UX adaptation system
 *
 * Main export file for the @superinstance/ux-adaptation package
 */

// Core exports
export { UXAdaptationEngine } from './core/UXAdaptationEngine';
export { BehaviorTracker } from './trackers/BehaviorTracker';
export { ContextDetector } from './detectors/ContextDetector';
export { PredictionEngine } from './core/PredictionEngine';
export { AdaptationManager } from './core/AdaptationManager';
export { PreferenceManager } from './core/PreferenceManager';

// Type exports
export type {
  UserBehavior,
  BehaviorType,
  BehaviorData,
  BehaviorContext,
  Adaptation,
  AdaptationType,
  AdaptationChange,
  TransitionConfig,
  Prediction,
  PredictionType,
  UserPreferences,
  AdaptationConfig,
  AdaptationStats,
  TaskType,
  SkillLevel,
  FlowState,
  FrustrationLevel,
  EnergyLevel,
  CollaborationState,
  ProjectStage
} from './core/types';

// Component exports
export { AdaptiveContainer } from './components/AdaptiveContainer';
export { AdaptiveLayout } from './components/AdaptiveLayout';

// Hook exports
export {
  useUXAdaptation,
  useBehaviorTracker,
  useContextAwareUI,
  useAdaptiveFeatures,
  setUXAdaptationEngine,
  getUXAdaptationEngine
} from './components/hooks/useUXAdaptation';

// Utility exports
export { createBehaviorTracker, createAdaptationEngine } from './utils/factory';
