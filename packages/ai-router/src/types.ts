/**
 * AI Router Package Types
 *
 * Core type definitions for the unified AI nervous system
 */

export type ModelProvider = 'openai' | 'anthropic' | 'google' | 'meta' | 'local' | 'cloudflare' | 'codegeex' | 'minimax';

export type ModelCapability = 'text' | 'image' | 'audio' | 'video' | 'multimodal' | 'code';

export type AgentType =
  | 'lambda'     // Self-evolution framework
  | 'xi'         // Multimodal enhancement
  | 'mu'         // Spell-coding
  | 'nu'         // Marketplace
  | 'omicron'    // Predictions
  | 'pi'         // Translation
  | 'rho'        // XR understanding
  | 'tau'        // Performance
  | 'sigma'      // Security
  | 'upsilon'    // Immersive experience;

export interface AIModelConfig {
  provider: ModelProvider;
  model: string;
  capabilities: ModelCapability[];
  maxTokens?: number;
  temperature?: number;
  topP?: number;
  frequencyPenalty?: number;
  presencePenalty?: number;
  costPer1KTokens?: number;
  latency?: number;
  reliability?: number;
}

export interface AgentEnhancementConfig {
  agentType: AgentType;
  enabled: boolean;
  aiCapabilities: ModelCapability[];
  learningRate: number;
  adaptationSpeed: number;
  predictiveAccuracy: number;
  optimizationTarget: 'performance' | 'accuracy' | 'cost' | 'userExperience';
}

export interface MultimodalInput {
  text?: string;
  image?: string | ArrayBuffer;
  audio?: string | ArrayBuffer;
  video?: string | ArrayBuffer;
  context?: Record<string, any>;
}

export interface AIProcessingResult {
  success: boolean;
  data: any;
  confidence: number;
  latency: number;
  cost: number;
  agentEnhancements: AgentEnhancementResult[];
  predictions?: Prediction[];
  adaptiveModels?: AdaptiveModelInfo[];
}

export interface AgentEnhancementResult {
  agentType: AgentType;
  enhancement: string;
  improvement: number;
  enabled: boolean;
  metrics: Record<string, number>;
}

export interface Prediction {
  type: 'system' | 'user' | 'agent' | 'performance';
  target: string;
  confidence: number;
  timeframe: string;
  value: any;
  actionable: boolean;
}

export interface AdaptiveModelInfo {
  modelId: string;
  type: string;
  accuracy: number;
  learningRate: number;
  lastUpdated: Date;
  performanceMetrics: Record<string, number>;
}

export interface EnhancementMetrics {
  aiAccuracy: number;
  learningSpeed: number;
  predictionAccuracy: number;
  errorReduction: number;
  userSatisfaction: number;
  agentPerformance: Record<AgentType, number>;
  systemHealth: number;
  costEfficiency: number;
}

export interface OptimizationTarget {
  metric: keyof EnhancementMetrics;
  target: number;
  priority: number;
  currentValue: number;
  improvementRate: number;
}