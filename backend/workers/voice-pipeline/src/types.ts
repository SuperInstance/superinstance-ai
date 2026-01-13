/**
 * Voice Pipeline Type Definitions
 *
 * Core types for the voice command pipeline implementing STT -> Agent -> TTS
 * for in-game vibe-coding at SuperInstance.AI.
 */

// ============================================================================
// Audio Types
// ============================================================================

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

export interface AudioChunk {
  data: ArrayBuffer;
  timestamp: number;
  duration: number;
  sequenceId: number;
  isFinal: boolean;
}

export interface AudioMetadata {
  duration: number;
  sampleRate: number;
  channels: number;
  format: string;
  size: number;
  detectedLanguage?: string;
  confidence?: number;
}

// ============================================================================
// STT (Speech-to-Text) Types
// ============================================================================

export interface STTConfig {
  provider: 'whisper' | 'riva' | 'assemblyai';
  model: 'tiny' | 'base' | 'small' | 'medium' | 'large' | 'large-v2' | 'large-v3';
  language: string;
  enableTimestamps: boolean;
  enableDiarization: boolean;
  temperature?: number;
  initialPrompt?: string;
}

export const DEFAULT_STT_CONFIG: STTConfig = {
  provider: 'whisper',
  model: 'base',
  language: 'en',
  enableTimestamps: true,
  enableDiarization: false,
} as const;

export interface STTResult {
  text: string;
  language: string;
  confidence: number;
  duration: number;
  segments: STTSegment[];
  detectedIntent?: string;
  detectedEntities?: Record<string, string>;
}

export interface STTSegment {
  text: string;
  startTime: number;
  endTime: number;
  confidence: number;
  speaker?: number;
}

export interface WhisperApiResponse {
  text: string;
  language: string;
  duration: number;
  segments: Array<{
    id: number;
    seek: number;
    start: number;
    end: number;
    text: string;
    tokens: number[];
    temperature: number;
    avg_logprob: number;
    compression_ratio: number;
    no_speech_prob: number;
  }>;
}

// ============================================================================
// TTS (Text-to-Speech) Types
// ============================================================================

export interface TTSConfig {
  provider: 'elevenlabs' | 'piper' | 'coqui' | 'riva';
  voiceId: string;
  modelId: string;
  stability: number;
  similarityBoost: number;
  style: number;
  useSpeakerBoost: boolean;
}

export const DEFAULT_TTS_CONFIG: TTSConfig = {
  provider: 'elevenlabs',
  voiceId: '21m00Tcm4TlvDq8ikWAM', // Rachel
  modelId: 'eleven_multilingual_v2',
  stability: 0.5,
  similarityBoost: 0.75,
  style: 0.0,
  useSpeakerBoost: false,
} as const;

export interface TTSRequest {
  text: string;
  voiceId?: string;
  modelId?: string;
  outputFormat?: 'mp3' | 'pcm' | 'opus';
  speed?: number;
  pitch?: number;
  emotion?: string;
}

export interface TTSResult {
  audioData: ArrayBuffer;
  format: string;
  duration: number;
  sampleRate: number;
  characters: number;
  voiceId: string;
  modelId: string;
}

export interface ElevenLabsVoiceSettings {
  stability: number;
  similarity_boost: number;
  style: number;
  use_speaker_boost: boolean;
}

export interface ElevenLabsVoice {
  voice_id: string;
  name: string;
  category: string;
  description?: string;
  labels?: Record<string, string>;
  preview_url?: string;
  available_for_tiers: string[];
  settings?: ElevenLabsVoiceSettings;
}

export interface ElevenLabsApiResponse {
  audioData: ArrayBuffer;
  contentType: string;
}

// ============================================================================
// Command Recognition Types
// ============================================================================

export interface VoiceCommand {
  id: string;
  type: CommandType;
  intent: string;
  parameters: Record<string, unknown>;
  confidence: number;
  rawText: string;
  timestamp: number;
  userId?: string;
  sessionId?: string;
}

export type CommandType =
  | 'godot'
  | 'asset'
  | 'code'
  | 'navigation'
  | 'system'
  | 'chat'
  | 'interrupt'
  | 'unknown';

export interface CommandPattern {
  type: CommandType;
  intent: string;
  patterns: RegExp[];
  extractors: Record<string, RegExp>;
  examples: string[];
  priority: number;
}

export const COMMAND_PATTERNS: CommandPattern[] = [
  {
    type: 'godot',
    intent: 'create_scene',
    patterns: [
      /create\s+(a\s+)?(?:new\s+)?scene/i,
      /make\s+(a\s+)?(?:new\s+)?scene/i,
      /add\s+(a\s+)?scene/i,
    ],
    extractors: {
      sceneType: /(?:2d|3d|ui)\s*scene/i,
      name: /(?:called|named)\s+(\w+)/i,
    },
    examples: [
      'Create a new 3D scene',
      'Make a scene called MainMenu',
      'Add a 2D scene',
    ],
    priority: 10,
  },
  {
    type: 'asset',
    intent: 'generate_asset',
    patterns: [
      /generate\s+(?:a\s+)?(?:3d\s+)?(model|asset|texture|sprite)/i,
      /create\s+(?:a\s+)?(?:3d\s+)?(model|asset|texture|sprite)/i,
      /make\s+(?:a\s+)?(?:3d\s+)?(model|asset|texture|sprite)/i,
    ],
    extractors: {
      assetType: /(model|asset|texture|sprite)/i,
      description: /(?:of|called|named)\s+(.+)/i,
    },
    examples: [
      'Generate a 3D model of a sword',
      'Create a sprite for a character',
      'Make a texture for the ground',
    ],
    priority: 9,
  },
  {
    type: 'code',
    intent: 'write_code',
    patterns: [
      /write\s+(?:a\s+)?(?:function|script|code)/i,
      /create\s+(?:a\s+)?(?:function|script|code)/i,
      /generate\s+(?:a\s+)?(?:function|script|code)/i,
    ],
    extractors: {
      language: /(?:in|using)\s+(\w+)/i,
      description: /(?:that|for|to)\s+(.+)/i,
    },
    examples: [
      'Write a function to move the player',
      'Create a script in GDScript',
      'Generate code for jumping',
    ],
    priority: 8,
  },
  {
    type: 'navigation',
    intent: 'navigate',
    patterns: [
      /go\s+to/i,
      /open/i,
      /navigate\s+to/i,
      /switch\s+to/i,
    ],
    extractors: {
      target: /(?:to|open)\s+(.+)/i,
    },
    examples: [
      'Go to settings',
      'Open the asset browser',
      'Navigate to the scene tree',
    ],
    priority: 7,
  },
  {
    type: 'system',
    intent: 'system_command',
    patterns: [
      /save/i,
      /load/i,
      /export/i,
      /import/i,
      /build/i,
      /run/i,
      /play/i,
      /stop/i,
    ],
    extractors: {
      action: /(save|load|export|import|build|run|play|stop)/i,
      target: /(?:save|load|export|import|build|run|play|stop)\s+(.+)/i,
    },
    examples: [
      'Save the project',
      'Run the game',
      'Build for Windows',
    ],
    priority: 6,
  },
  {
    type: 'interrupt',
    intent: 'stop_speaking',
    patterns: [
      /stop/i,
      /shut\s+up/i,
      /quiet/i,
      /never\s+mind/i,
      /cancel/i,
    ],
    extractors: {},
    examples: [
      'Stop',
      'Shut up',
      'Never mind',
      'Cancel that',
    ],
    priority: 100, // Highest priority
  },
  {
    type: 'chat',
    intent: 'general_query',
    patterns: [
      /^(?:hi|hello|hey)/i,
      /^(?:what|how|why|when|where|who|which)/i,
      /^(?:can|could|would|should|will)/i,
      /^(?:tell|explain|describe|show)/i,
    ],
    extractors: {},
    examples: [
      'Hello',
      'What is this node?',
      'How do I create a script?',
      'Can you help me?',
    ],
    priority: 1,
  },
];

// ============================================================================
// Pipeline Types
// ============================================================================

export interface PipelineConfig {
  stt: STTConfig;
  tts: TTSConfig;
  audio: AudioConfig;
  enableInterruption: boolean;
  silenceThreshold: number;
  minSpeechDuration: number;
  maxRecordingDuration: number;
  commandRecognition: boolean;
  enableNoiseCancellation: boolean;
  noiseReductionLevel: number;
}

export const DEFAULT_PIPELINE_CONFIG: PipelineConfig = {
  stt: DEFAULT_STT_CONFIG,
  tts: DEFAULT_TTS_CONFIG,
  audio: DEFAULT_AUDIO_CONFIG,
  enableInterruption: true,
  silenceThreshold: 0.3,
  minSpeechDuration: 0.5,
  maxRecordingDuration: 30,
  commandRecognition: true,
  enableNoiseCancellation: true,
  noiseReductionLevel: 0.5,
} as const;

export interface PipelineResult {
  success: boolean;
  transcription?: STTResult;
  command?: VoiceCommand;
  response?: {
    text: string;
    audio?: TTSResult;
    intent: string;
  };
  error?: string;
  metadata: {
    startTime: number;
    endTime: number;
    processingTime: number;
    interrupted: boolean;
  };
}

export interface PipelineSession {
  id: string;
  userId?: string;
  sessionId?: string;
  config: PipelineConfig;
  createdAt: number;
  lastActivityAt: number;
  isActive: boolean;
  isPlayingAudio: boolean;
  interruptible: boolean;
}

// ============================================================================
// Interruption Types
// ============================================================================

export interface InterruptionEvent {
  sessionId: string;
  userId?: string;
  timestamp: number;
  type: 'user_interrupt' | 'timeout' | 'error';
  reason?: string;
  playbackState?: {
    isPlaying: boolean;
    currentTime: number;
    totalDuration: number;
  };
}

export interface InterruptionConfig {
  enabled: boolean;
  interruptPhrasePatterns: RegExp[];
  vadEnabled: boolean;
  vadThreshold: number;
  minInterruptDuration: number;
  maxInterruptDelay: number;
}

export const DEFAULT_INTERRUPTION_CONFIG: InterruptionConfig = {
  enabled: true,
  interruptPhrasePatterns: [
    /stop/i,
    /shut\s+up/i,
    /quiet/i,
    /never\s+mind/i,
    /cancel/i,
    /wait/i,
    /hold\s+on/i,
  ],
  vadEnabled: true,
  vadThreshold: 0.5,
  minInterruptDuration: 0.2,
  maxInterruptDelay: 0.5,
} as const;

// ============================================================================
// WebSocket Types
// ============================================================================

export interface WebSocketMessage {
  type: 'audio' | 'text' | 'command' | 'response' | 'error' | 'interrupt' | 'config' | 'status';
  sessionId: string;
  timestamp: number;
  data: unknown;
}

export interface WebSocketAudioMessage extends WebSocketMessage {
  type: 'audio';
  data: {
    chunk?: AudioChunk;
    isStreaming?: boolean;
    format?: string;
  };
}

export interface WebSocketTextMessage extends WebSocketMessage {
  type: 'text' | 'command' | 'response';
  data: {
    text: string;
    confidence?: number;
    command?: VoiceCommand;
  };
}

export interface WebSocketErrorMessage extends WebSocketMessage {
  type: 'error';
  data: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface WebSocketStatusMessage extends WebSocketMessage {
  type: 'status';
  data: {
    status: 'listening' | 'processing' | 'responding' | 'idle' | 'error';
    sessionActive: boolean;
    config?: Partial<PipelineConfig>;
  };
}

// ============================================================================
// API Request/Response Types
// ============================================================================

export interface VoiceCommandRequest {
  audioData: ArrayBuffer;
  config?: Partial<PipelineConfig>;
  sessionId?: string;
  userId?: string;
}

export interface VoiceCommandResponse {
  success: boolean;
  transcription?: STTResult;
  command?: VoiceCommand;
  response?: {
    text: string;
    audioData?: string; // Base64 encoded
    duration?: number;
  };
  error?: {
    code: string;
    message: string;
  };
  metadata: {
    sessionId: string;
    processingTime: number;
    interrupted: boolean;
  };
}

export interface InterruptRequest {
  sessionId: string;
  userId?: string;
  reason?: string;
  immediate?: boolean;
}

export interface InterruptResponse {
  success: boolean;
  interrupted: boolean;
  sessionId: string;
  timestamp: number;
}

export interface ConfigUpdateRequest {
  config: Partial<PipelineConfig>;
  sessionId?: string;
}

export interface ConfigUpdateResponse {
  success: boolean;
  config: PipelineConfig;
  updated: string[];
}

// ============================================================================
// Health Check Types
// ============================================================================

export interface HealthCheckResult {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: number;
  uptime: number;
  services: {
    stt: { status: string; latency?: number; error?: string };
    tts: { status: string; latency?: number; error?: string };
    agent: { status: string; latency?: number; error?: string };
  };
  metrics: {
    totalSessions: number;
    activeSessions: number;
    totalCommands: number;
    successfulCommands: number;
    interruptedCommands: number;
  };
}

// ============================================================================
// Environment Types
// ============================================================================

export interface Env extends globalThis.Env {
  // KV Namespaces
  VOICE_CACHE?: KVNamespace;
  VOICE_SESSIONS?: KVNamespace;
  RATE_LIMITS?: KVNamespace;

  // D1 Database
  DB?: D1Database;

  // R2 Storage for audio files
  AUDIO_STORAGE?: R2Bucket;

  // API Keys
  OPENAI_API_KEY?: string;
  ELEVENLABS_API_KEY?: string;
  NVIDIA_API_KEY?: string;
  ASSEMBLYAI_API_KEY?: string;

  // Service URLs
  AGENT_ROUTER_URL?: string;
  GODOT_INTEGRATION_URL?: string;
  VIBECODER_URL?: string;
  VIBECODER_API_KEY?: string;

  // JWT Secret
  JWT_SECRET?: string;

  // Configuration
  ENVIRONMENT?: 'development' | 'staging' | 'production';
  MAX_SESSION_DURATION?: number;
  MAX_AUDIO_SIZE?: number;
  ENABLE_ANALYTICS?: string;
}

// ============================================================================
// Error Types
// ============================================================================

export class VoicePipelineError extends Error {
  constructor(
    message: string,
    public code: string,
    public statusCode: number = 500,
    public details?: unknown
  ) {
    super(message);
    this.name = 'VoicePipelineError';
  }
}

export const ErrorCodes = {
  // STT Errors
  STT_SERVICE_UNAVAILABLE: 'STT_SERVICE_UNAVAILABLE',
  STT_INVALID_AUDIO: 'STT_INVALID_AUDIO',
  STT_TIMEOUT: 'STT_TIMEOUT',
  STT_RATE_LIMITED: 'STT_RATE_LIMITED',

  // TTS Errors
  TTS_SERVICE_UNAVAILABLE: 'TTS_SERVICE_UNAVAILABLE',
  TTS_INVALID_TEXT: 'TTS_INVALID_TEXT',
  TTS_TIMEOUT: 'TTS_TIMEOUT',
  TTS_RATE_LIMITED: 'TTS_RATE_LIMITED',
  TTS_VOICE_NOT_FOUND: 'TTS_VOICE_NOT_FOUND',

  // Pipeline Errors
  PIPELINE_INVALID_REQUEST: 'PIPELINE_INVALID_REQUEST',
  PIPELINE_SESSION_NOT_FOUND: 'PIPELINE_SESSION_NOT_FOUND',
  PIPELINE_SESSION_EXPIRED: 'PIPELINE_SESSION_EXPIRED',
  PIPELINE_PROCESSING_ERROR: 'PIPELINE_PROCESSING_ERROR',

  // Interruption Errors
  INTERRUPT_FAILED: 'INTERRUPT_FAILED',
  INTERRUPT_NOT_ALLOWED: 'INTERRUPT_NOT_ALLOWED',

  // Agent Errors
  AGENT_SERVICE_UNAVAILABLE: 'AGENT_SERVICE_UNAVAILABLE',
  AGENT_TIMEOUT: 'AGENT_TIMEOUT',
  AGENT_INVALID_RESPONSE: 'AGENT_INVALID_RESPONSE',

  // Audio Errors
  AUDIO_TOO_LARGE: 'AUDIO_TOO_LARGE',
  AUDIO_FORMAT_UNSUPPORTED: 'AUDIO_FORMAT_UNSUPPORTED',
  AUDIO_QUALITY_POOR: 'AUDIO_QUALITY_POOR',

  // General Errors
  UNAUTHORIZED: 'UNAUTHORIZED',
  RATE_LIMIT_EXCEEDED: 'RATE_LIMIT_EXCEEDED',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;
