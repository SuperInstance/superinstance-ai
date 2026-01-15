/**
 * Voice Pipeline V2.0 - Type Definitions
 *
 * Complete type system for ultra-low latency voice pipeline
 *
 * @module voice-pipeline-v2/types
 */

// ============================================================================
// Audio Types
// ============================================================================

export interface AudioChunk {
  data: ArrayBuffer;
  timestamp: number;
  duration: number;
  sequenceId: number;
  isFinal: boolean;
}

export interface AudioConfig {
  sampleRate: number;
  channels: number;
  bitsPerSample: number;
  format: 'pcm' | 'opus' | 'mp3' | 'wav';
}

export const DEFAULT_AUDIO_CONFIG: AudioConfig = {
  sampleRate: 16000,
  channels: 1,
  bitsPerSample: 16,
  format: 'pcm',
} as const;

// ============================================================================
// Streaming STT Types
// ============================================================================

export interface StreamingSTTConfig {
  provider: 'whisper-streaming' | 'riva-streaming' | 'assemblyai-streaming';
  chunkSize: number; // ms
  overlap: number; // ms
  partialResults: boolean;
  earlyDispatch: boolean;
  confidenceThreshold: number;
  sampleRate: number;
  channels: number;
}

export interface PartialTranscript {
  text: string;
  confidence: number;
  isFinal: boolean;
  predictedIntent?: string;
  intentConfidence?: number;
  timestamp: number;
  processingTime?: number;
}

export interface FinalTranscript extends PartialTranscript {
  isFinal: true;
  segments: TranscriptSegment[];
  language: string;
  duration: number;
}

export interface TranscriptSegment {
  text: string;
  startTime: number;
  endTime: number;
  confidence: number;
  speaker?: number;
}

// ============================================================================
// Intent Recognition Types
// ============================================================================

export interface IntentPrediction {
  intent: string;
  confidence: number;
  parameters: Record<string, unknown>;
  estimatedCompletionTime: number;
  canEarlyDispatch: boolean;
  processingTime?: number;
}

export interface IntentPattern {
  intent: string;
  patterns: RegExp[];
  extractors: Record<string, RegExp>;
  priority: number;
  context?: GameContextRequirement;
}

export interface GameContextRequirement {
  requiredScenes?: string[];
  requiredNodeTypes?: string[];
  minComplexity?: 'simple' | 'medium' | 'complex';
}

export interface IntentFeedback {
  transcript: string;
  predictedIntent: string;
  actualIntent: string;
  correct: boolean;
  suggestedIntent?: string;
}

// ============================================================================
// Game Context Types
// ============================================================================

export interface GameContext {
  scene: string;
  selectedNodes: string[];
  complexity: 'simple' | 'medium' | 'complex';
  activeCamera?: string;
  loadedResources: string[];
  currentTool?: string;
  userPreferences: UserPreferences;
}

export interface UserPreferences {
  voiceFeedback: boolean;
  hapticFeedback: boolean;
  visualEffects: boolean;
  confirmationLevel: 'low' | 'medium' | 'high';
  learningRate: number;
}

// ============================================================================
// Execution Types
// ============================================================================

export interface ExecutionQueue {
  priority: 'immediate' | 'high' | 'normal' | 'low';
  parallelism: number;
  preemption: boolean;
  timeout: number;
}

export interface TaskExecution {
  id: string;
  intent: string;
  parameters: Record<string, unknown>;
  priority: ExecutionQueue['priority'];
  dependencies: string[];
  estimatedDuration: number;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  startTime?: number;
  endTime?: number;
  result?: unknown;
  error?: Error;
}

export interface TaskResult {
  taskId: string;
  success: boolean;
  result?: unknown;
  error?: Error;
  executionTime: number;
  earlyDispatched: boolean;
}

// ============================================================================
// Agent Types
// ============================================================================

export interface AgentCapability {
  name: string;
  description: string;
  inputTypes: string[];
  outputTypes: string[];
  maxConcurrency: number;
  averageLatency: number;
}

export interface AgentRequest {
  agentId: string;
  task: string;
  parameters: Record<string, unknown>;
  priority: ExecutionQueue['priority'];
  timeout: number;
}

export interface AgentResponse {
  agentId: string;
  taskId: string;
  success: boolean;
  result?: unknown;
  confidence: number;
  executionTime: number;
  reasoning?: string;
}

// ============================================================================
// Multi-Agent Types
// ============================================================================

export interface AgentOpinion {
  agentId: string;
  agentType: string;
  confidence: number;
  result: unknown;
  reasoning: string;
  estimatedTime: number;
}

export enum ConsensusMethod {
  Majority = 'majority',
  Weighted = 'weighted',
  Expert = 'expert',
  Quorum = 'quorum',
}

export interface ConsensusResult {
  consensus: unknown;
  confidence: number;
  method: ConsensusMethod;
  opinions: AgentOpinion[];
  resolutionTime: number;
}

// ============================================================================
// Feedback Types
// ============================================================================

export interface FeedbackEvent {
  type: FeedbackType;
  timestamp: number;
  position?: Vector3;
  intensity: number;
  duration: number;
}

export type FeedbackType =
  | 'success'
  | 'error'
  | 'warning'
  | 'info'
  | 'progress'
  | 'completion';

export interface ParticleEffect {
  type: FeedbackType;
  position: Vector3;
  intensity: number;
  duration: number;
  pattern: ParticlePattern;
  color?: Color;
}

export enum ParticlePattern {
  Burst = 'burst',
  Stream = 'stream',
  Spiral = 'spiral',
  Explosion = 'explosion',
  Implosion = 'implosion',
  Vortex = 'vortex',
}

export interface SpatialAudioFeedback {
  type: FeedbackType;
  position: Vector3;
  volume: number;
  pitch: number;
  duration: number;
  hrtf: boolean;
}

export interface HapticFeedback {
  type: 'tap' | 'pulse' | 'rumble' | 'pattern';
  intensity: number;
  duration: number;
  frequency: number;
  device: HapticDevice;
}

export enum HapticDevice {
  Controller = 'controller',
  headset = 'headset',
  gloves = 'gloves',
  vest = 'vest',
}

export interface VisualDiff {
  type: 'addition' | 'deletion' | 'modification';
  position: Vector3;
  animation: DiffAnimation;
  highlight: DiffHighlight;
  before?: unknown;
  after?: unknown;
}

export interface DiffAnimation {
  type: 'fade' | 'slide' | 'scale' | 'morph' | 'particle';
  duration: number;
  easing: EasingFunction;
}

export enum EasingFunction {
  Linear = 'linear',
  EaseIn = 'ease-in',
  EaseOut = 'ease-out',
  EaseInOut = 'ease-in-out',
  Bounce = 'bounce',
  Elastic = 'elastic',
}

export interface DiffHighlight {
  enabled: boolean;
  color: Color;
  intensity: number;
  pulse: boolean;
}

// ============================================================================
// Geometry Types
// ============================================================================

export interface Vector3 {
  x: number;
  y: number;
  z: number;
}

export interface Color {
  r: number; // 0-1
  g: number; // 0-1
  b: number; // 0-1
  a: number; // 0-1
}

// ============================================================================
// Performance Metrics
// ============================================================================

export interface PerformanceMetrics {
  latency: {
    audioCapture: number;
    vad: number;
    stt: number;
    intent: number;
    execution: number;
    total: number;
  };
  throughput: {
    commandsPerSecond: number;
    concurrentUsers: number;
    sceneSyncRate: number;
  };
  quality: {
    intentAccuracy: number;
    codeCorrectness: number;
    userSatisfaction: number;
  };
}

export interface LatencyBudget {
  component: string;
  target: number;
  current: number;
  gap: number;
  priority: 'critical' | 'high' | 'medium' | 'low';
}

// ============================================================================
// Pipeline Configuration
// ============================================================================

export interface VoicePipelineV2Config {
  stt: StreamingSTTConfig;
  intent: {
    enabled: boolean;
    earlyDispatch: boolean;
    threshold: number;
    cacheSize: number;
  };
  execution: {
    maxConcurrency: number;
    queueSize: number;
    timeout: number;
    retryAttempts: number;
  };
  feedback: {
    particles: boolean;
    audio: boolean;
    haptic: boolean;
    visualDiffs: boolean;
  };
  performance: {
    targetLatency: number;
    maxLatency: number;
    bufferSize: number;
  };
}

export const DEFAULT_PIPELINE_V2_CONFIG: VoicePipelineV2Config = {
  stt: {
    provider: 'whisper-streaming',
    chunkSize: 256,
    overlap: 50,
    partialResults: true,
    earlyDispatch: true,
    confidenceThreshold: 0.7,
    sampleRate: 16000,
    channels: 1,
  },
  intent: {
    enabled: true,
    earlyDispatch: true,
    threshold: 0.7,
    cacheSize: 1000,
  },
  execution: {
    maxConcurrency: 10,
    queueSize: 100,
    timeout: 30000,
    retryAttempts: 3,
  },
  feedback: {
    particles: true,
    audio: true,
    haptic: true,
    visualDiffs: true,
  },
  performance: {
    targetLatency: 100,
    maxLatency: 200,
    bufferSize: 3,
  },
} as const;

// ============================================================================
// Error Types
// ============================================================================

export class VoicePipelineV2Error extends Error {
  constructor(
    message: string,
    public code: string,
    public statusCode: number = 500,
    public details?: unknown
  ) {
    super(message);
    this.name = 'VoicePipelineV2Error';
  }
}

export const ErrorCodes = {
  // Audio Errors
  AUDIO_CAPTURE_FAILED: 'AUDIO_CAPTURE_FAILED',
  AUDIO_FORMAT_INVALID: 'AUDIO_FORMAT_INVALID',
  AUDIO_BUFFER_OVERFLOW: 'AUDIO_BUFFER_OVERFLOW',

  // STT Errors
  STT_SERVICE_UNAVAILABLE: 'STT_SERVICE_UNAVAILABLE',
  STT_TRANSCRIPTION_FAILED: 'STT_TRANSCRIPTION_FAILED',
  STT_TIMEOUT: 'STT_TIMEOUT',

  // Intent Errors
  INTENT_PREDICTION_FAILED: 'INTENT_PREDICTION_FAILED',
  INTENT_AMBIGUOUS: 'INTENT_AMBIGUOUS',
  INTENT_NOT_RECOGNIZED: 'INTENT_NOT_RECOGNIZED',

  // Execution Errors
  TASK_DISPATCH_FAILED: 'TASK_DISPATCH_FAILED',
  TASK_TIMEOUT: 'TASK_TIMEOUT',
  TASK_FAILED: 'TASK_FAILED',

  // Agent Errors
  AGENT_UNAVAILABLE: 'AGENT_UNAVAILABLE',
  AGENT_TIMEOUT: 'AGENT_TIMEOUT',
  AGENT_ERROR: 'AGENT_ERROR',

  // Consensus Errors
  CONSENSUS_FAILED: 'CONSENSUS_FAILED',
  NO_CONSENSUS: 'NO_CONSENSUS',

  // Feedback Errors
  FEEDBACK_FAILED: 'FEEDBACK_FAILED',

  // General Errors
  INVALID_REQUEST: 'INVALID_REQUEST',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  RATE_LIMIT_EXCEEDED: 'RATE_LIMIT_EXCEEDED',
} as const;
