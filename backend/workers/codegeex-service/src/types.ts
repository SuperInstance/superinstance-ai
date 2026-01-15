/**
 * CodeGeeX Service Types
 *
 * Type definitions for CodeGeeX integration into SuperInstance.AI
 * Advanced code generation and automation for game building and power users
 */

/**
 * CodeGeeX model variants
 */
export enum CodeGeeXModel {
  CODEGEEX_4_ALL_9B = 'codegeex-4-all-9b',
  CODEGEEX_4 = 'codegeex-4',
  CODEGEEX_2_6B = 'codegeex-2-6b',
}

/**
 * Code generation modes
 */
export enum GenerationMode {
  AUTO_COMPLETE = 'auto_complete',
  FUNCTION = 'function',
  CLASS = 'class',
  MODULE = 'module',
  SYSTEM = 'system',
  REFACTOR = 'refactor',
  OPTIMIZE = 'optimize',
  TRANSLATE = 'translate',
  DOCUMENT = 'document',
  TEST = 'test',
}

/**
 * Code quality levels
 */
export enum CodeQuality {
  PROTOTYPE = 'prototype',
  PRODUCTION = 'production',
  ENTERPRISE = 'enterprise',
}

/**
 * Supported programming languages
 */
export enum CodeLanguage {
  TYPESCRIPT = 'typescript',
  JAVASCRIPT = 'javascript',
  PYTHON = 'python',
  GDSCRIPT = 'gdscript',
  CSHARP = 'csharp',
  CPP = 'cpp',
  RUST = 'rust',
  GO = 'go',
  JAVA = 'java',
  LUA = 'lua',
}

/**
 * Code generation request
 */
export interface CodeGenerationRequest {
  mode: GenerationMode;
  language: CodeLanguage;
  prompt: string;
  context?: string;
  files?: CodeFile[];
  quality?: CodeQuality;
  options?: GenerationOptions;
}

/**
 * Code file representation
 */
export interface CodeFile {
  path: string;
  content: string;
  language: CodeLanguage;
}

/**
 * Generation options
 */
export interface GenerationOptions {
  maxTokens?: number;
  temperature?: number;
  topP?: number;
  includeComments?: boolean;
  includeTests?: boolean;
  includeErrorHandling?: boolean;
  followProjectStyle?: boolean;
  optimizeFor?: 'performance' | 'readability' | 'maintainability';
}

/**
 * Code generation response
 */
export interface CodeGenerationResponse {
  success: boolean;
  code: string;
  language: CodeLanguage;
  metadata: GenerationMetadata;
  suggestions?: CodeSuggestion[];
  tests?: string;
  documentation?: string;
  error?: string;
}

/**
 * Generation metadata
 */
export interface GenerationMetadata {
  model: CodeGeeXModel;
  mode: GenerationMode;
  tokensGenerated: number;
  timeToFirstToken: number;
  totalTime: number;
  confidence: number;
  quality: CodeQuality;
}

/**
 * Code suggestion
 */
export interface CodeSuggestion {
  type: 'improvement' | 'optimization' | 'warning' | 'alternative';
  message: string;
  code?: string;
  priority: 'low' | 'medium' | 'high';
}

/**
 * Batch code generation request
 */
export interface BatchGenerationRequest {
  requests: CodeGenerationRequest[];
  priority?: 'low' | 'normal' | 'high';
  maxConcurrency?: number;
}

/**
 * Batch generation response
 */
export interface BatchGenerationResponse {
  success: boolean;
  results: CodeGenerationResponse[];
  summary: BatchSummary;
  errors?: Array<{ request: CodeGenerationRequest; error: string }>;
}

/**
 * Batch summary
 */
export interface BatchSummary {
  totalRequests: number;
  successful: number;
  failed: number;
  totalTime: number;
  averageTime: number;
  totalTokens: number;
}

/**
 * Code refactoring request
 */
export interface RefactoringRequest {
  code: string;
  language: CodeLanguage;
  refactorType: 'optimize' | 'simplify' | 'modernize' | 'pattern';
  targetPattern?: string;
  preserveBehavior?: boolean;
}

/**
 * Code analysis request
 */
export interface CodeAnalysisRequest {
  code: string;
  language: CodeLanguage;
  analysisTypes: AnalysisType[];
}

/**
 * Analysis types
 */
export type AnalysisType =
  | 'complexity'
  | 'security'
  | 'performance'
  | 'bugs'
  | 'code_smells'
  | 'duplication'
  | 'documentation'
  | 'test_coverage';

/**
 * Code analysis response
 */
export interface CodeAnalysisResponse {
  success: boolean;
  analyses: AnalysisResult[];
  summary: AnalysisSummary;
  error?: string;
}

/**
 * Analysis result
 */
export interface AnalysisResult {
  type: AnalysisType;
  findings: Finding[];
  score: number;
  recommendations: string[];
}

/**
 * Finding
 */
export interface Finding {
  severity: 'info' | 'warning' | 'error' | 'critical';
  line?: number;
  column?: number;
  message: string;
  suggestion?: string;
  code?: string;
}

/**
 * Analysis summary
 */
export interface AnalysisSummary {
  overallScore: number;
  criticalIssues: number;
  warningIssues: number;
  infoIssues: number;
  estimatedFixTime: number;
}

/**
 * Game system generation request
 */
export interface GameSystemRequest {
  systemType: GameSystemType;
  description: string;
  gameEngine: 'godot' | 'unity' | 'unreal' | 'custom';
  language: CodeLanguage;
  quality?: CodeQuality;
  features?: string[];
  constraints?: string[];
}

/**
 * Game system types
 */
export type GameSystemType =
  | 'physics'
  | 'ai_behavior'
  | 'inventory'
  | 'dialogue'
  | 'quest'
  | 'combat'
  | 'save_system'
  | 'multiplayer'
  | 'progression'
  | 'achievement';

/**
 * Game system response
 */
export interface GameSystemResponse {
  success: boolean;
  system: GameSystemCode;
  metadata: GameSystemMetadata;
  documentation?: string;
  tests?: string;
  error?: string;
}

/**
 * Game system code
 */
export interface GameSystemCode {
  files: CodeFile[];
  mainFile: string;
  dependencies: string[];
  integrationInstructions: string;
}

/**
 * Game system metadata
 */
export interface GameSystemMetadata {
  systemType: GameSystemType;
  complexity: 'simple' | 'moderate' | 'complex';
  estimatedLines: number;
  estimatedTime: number;
  requiredFeatures: string[];
  optionalFeatures: string[];
}

/**
 * Service configuration
 */
export interface CodeGeeXConfig {
  apiKey: string;
  apiEndpoint: string;
  defaultModel: CodeGeeXModel;
  maxRetries: number;
  timeout: number;
  cacheEnabled: boolean;
  cacheTTL: number;
  maxConcurrency: number;
}

/**
 * Service metrics
 */
export interface ServiceMetrics {
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  averageResponseTime: number;
  totalTokensGenerated: number;
  cacheHitRate: number;
  uptime: number;
}
