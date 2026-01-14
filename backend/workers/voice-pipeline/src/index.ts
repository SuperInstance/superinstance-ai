/**
 * SuperInstance Voice Pipeline Worker
 *
 * Main entry point for the voice command pipeline worker.
 * Implements STT -> Agent -> TTS pipeline for in-game vibe-coding.
 *
 * Deploy: wrangler publish
 *
 * Features:
 * - Whisper API integration for speech-to-text
 * - ElevenLabs API integration for text-to-speech
 * - Real-time WebSocket streaming
 * - User interruption handling
 * - Command recognition and routing
 * - Noise cancellation support
 *
 * @module voice-pipeline
 */

import { EnhancedSecurityHeaders } from '@superinstance/security/enhanced-headers';

import { ErrorSanitizer } from '@superinstance/security/error-sanitizer';

import { handleRoute } from './routes/index.js';
import type { Env } from './types.js';

// ============================================================================
// Worker Export
// ============================================================================

export default {
  /**
   * Main request handler for Cloudflare Workers
   */
  async fetch(
    request: Request,
    env: Env,
    ctx: ExecutionContext
  ): Promise<Response> {
    return handleRoute(request, env, ctx);
  },
};

// ============================================================================
// Re-exports for testing
// ============================================================================

export * from './types.js';

export { WhisperService, createWhisperService } from './stt/WhisperService.js';
export { ElevenLabsService, createElevenLabsService, getRecommendedVoice } from './tts/ElevenLabsService.js';
export { InterruptionHandler, createInterruptionHandler } from './interruption/InterruptionHandler.js';
export { VoicePipeline, createVoicePipeline } from './pipeline/VoicePipeline.js';

// Parser module
export { CommandParser, createCommandParser } from './parser/CommandParser.js';
export type {
  ParseOptions,
  ParseResult,
  CodeParameters,
  GodotParameters,
  AssetParameters,
} from './parser/CommandParser.js';

// Audio processing module
export { AudioProcessor, createAudioProcessor } from './audio/AudioProcessor.js';
export type { AudioProcessorOptions } from './audio/AudioProcessor.js';

// Audio streaming module (for client-side use)
export {
  AudioStreamingService,
  createAudioStreamingService,
} from './audio/AudioStreamingService.js';
export type {
  StreamingConfig,
  StreamingState,
  StreamingCallbacks,
} from './audio/AudioStreamingService.js';
export { DEFAULT_STREAMING_CONFIG } from './audio/AudioStreamingService.js';

// VibeCoder integration module
export { VibeCoderClient, createVibeCoderClient } from './integration/VibeCoderClient.js';
export type {
  VibeCoderRequest,
  VibeCoderResponse,
  VibeCoderContext,
  VibeCoderAction,
  StreamingCodeUpdate,
} from './integration/VibeCoderClient.js';

export {
  handleRoute,
  jsonResponse,
  errorResponse,
  successResponse,
  handleVoiceCommand,
  handleInterrupt,
  handleHealth,
  handleGetVoices,
  handleGetModels,
  handleGetConfig,
  handleUpdateConfig,
  handleOptions,
  handleWebSocketUpgrade,
} from './routes/index.js';

// ============================================================================
// Server Information
// ============================================================================

export const SERVER_INFO = {
  name: 'superinstance-voice-pipeline',
  version: '1.0.0',
  description: 'Voice command pipeline for in-game vibe-coding at SuperInstance.AI',
  homepage: 'https://superinstance.ai',
  repository: 'https://github.com/SuperInstance/SuperInstance-ai',
  author: 'SuperInstance.AI',
  license: 'MIT',
  features: [
    'Whisper STT integration',
    'ElevenLabs TTS integration',
    'Real-time WebSocket streaming',
    'User interruption handling with VAD',
    'Command recognition and parsing',
    'Noise cancellation and audio processing',
    'VibeCoder integration for speak-to-code',
    'Godot bridge for hot-reload',
    'Multi-language support (29+ languages)',
  ],
  endpoints: [
    'POST /api/voice/command',
    'POST /api/voice/interrupt',
    'GET  /api/voice/health',
    'GET  /api/voice/voices',
    'GET  /api/voice/models',
    'GET  /api/voice/config',
    'POST /api/voice/config',
    'WS   /ws/voice',
  ],
} as const;

// ============================================================================
// Configuration Constants
// ============================================================================

export const CONFIG = {
  // Audio
  DEFAULT_SAMPLE_RATE: 16000,
  DEFAULT_CHANNELS: 1,
  MAX_AUDIO_SIZE: 25 * 1024 * 1024, // 25MB

  // Pipeline
  MAX_CONCURRENT_SESSIONS: 100,
  SESSION_EXPIRY_MS: 30 * 60 * 1000, // 30 minutes

  // Rate limiting
  DEFAULT_RATE_LIMIT: 100, // requests per minute
  RATE_LIMIT_WINDOW_MS: 60 * 1000, // 1 minute

  // STT (Whisper)
  WHISPR_DEFAULT_MODEL: 'base',
  WHISPR_MAX_DURATION: 30, // seconds

  // TTS (ElevenLabs)
  ELEVENLABS_DEFAULT_VOICE: 'rachel',
  ELEVENLABS_DEFAULT_MODEL: 'eleven_multilingual_v2',
  TTS_MAX_TEXT_LENGTH: 5000, // characters

  // Interruption
  DEFAULT_INTERRUPT_PHRASES: [
    'stop',
    'shut up',
    'quiet',
    'never mind',
    'cancel',
    'wait',
    'hold on',
  ],
  VAD_ENERGY_THRESHOLD: 0.3,
  MIN_INTERRUPT_DURATION: 0.2, // seconds

  // Command recognition
  COMMAND_TYPES: [
    'godot',
    'asset',
    'code',
    'navigation',
    'system',
    'chat',
    'interrupt',
    'unknown',
  ] as const,
} as const;

// ============================================================================
// Type Exports
// ============================================================================

export type {
  // Core types
  Env,

  // Audio types
  AudioConfig,
  AudioChunk,
  AudioMetadata,

  // STT types
  STTConfig,
  STTResult,
  STTSegment,
  WhisperApiResponse,

  // TTS types
  TTSConfig,
  TTSRequest,
  TTSResult,
  ElevenLabsVoice,
  ElevenLabsVoiceSettings,

  // Command types
  VoiceCommand,
  CommandType,
  CommandPattern,

  // Pipeline types
  PipelineConfig,
  PipelineResult,
  PipelineSession,

  // Interruption types
  InterruptionEvent,
  InterruptionConfig,

  // WebSocket types
  WebSocketMessage,
  WebSocketAudioMessage,
  WebSocketTextMessage,
  WebSocketErrorMessage,
  WebSocketStatusMessage,

  // API types
  VoiceCommandRequest,
  VoiceCommandResponse,
  InterruptRequest,
  InterruptResponse,
  ConfigUpdateRequest,
  ConfigUpdateResponse,
  HealthCheckResult,
} from './types.js';
