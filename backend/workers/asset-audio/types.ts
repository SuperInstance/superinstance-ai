/**
 * Asset Audio Worker - Type Definitions
 *
 * Audio generation and processing worker for StudyLoG.AI and DMLoG.AI
 * Supports TTS, STT, voice cloning, and lip sync data generation
 */

// ============================================================
// Audio Quality Tiers
// ============================================================

export enum AudioQuality {
  LOW = 'low',        // 8kHz mono, optimized for speech recognition
  MEDIUM = 'medium',  // 16kHz mono, balanced quality and size
  HIGH = 'high',      // 24kHz stereo, premium quality
  ULTRA = 'ultra',    // 48kHz stereo, maximum fidelity
}

export enum AudioFormat {
  MP3 = 'mp3',
  WAV = 'wav',
  OGG = 'ogg',
  FLAC = 'flac',
  AAC = 'aac',
}

export enum AudioCodec {
  PCM = 'pcm',
  MP3 = 'mp3',
  OPUS = 'opus',
  AAC = 'aac',
}

// ============================================================
// TTS Providers
// ============================================================

export enum TTSProvider {
  ELEVENLABS = 'elevenlabs',
  NVIDIA_ACE = 'nvidia_ace',
  NVIDIA_RIVA = 'nvidia_riva',  // Riva TTS via NIM
  COQUI = 'coqui',
  PIPER = 'piper',              // Free, local TTS (MicroVerse tier)
  OPENAI = 'openai',
  AZURE = 'azure',
  GOOGLE = 'google',
  LOCAL = 'local',              // Ollama/local models
}

export enum STTProvider {
  WHISPER_OPENAI = 'whisper_openai',
  WHISPER_LOCAL = 'whisper_local',
  GOOGLE = 'google',
  AZURE = 'azure',
  NVIDIA_RIVA = 'nvidia_riva',
}

// ============================================================
// Voice Configuration
// ============================================================

export interface VoiceSettings {
  stability?: number;        // 0-1, lower = more expressive
  similarity_boost?: number; // 0-1, higher = more similar to original
  style?: number;            // 0-1, style exaggeration
  use_speaker_boost?: boolean;
}

export interface VoiceProfile {
  id: string;
  name: string;
  provider: TTSProvider;
  voice_id: string;          // Provider-specific voice ID
  language: string;
  gender?: 'male' | 'female' | 'neutral' | 'diverse';
  age_range?: string;
  description?: string;
  preview_url?: string;
  is_cloned?: boolean;
  is_bilingual?: boolean;
  settings?: VoiceSettings;
}

export interface VoiceCloneRequest {
  name: string;
  description?: string;
  audio_samples: string[];   // URLs or base64 audio samples
  language?: string;
}

export interface VoiceCloneResult {
  voice_id: string;
  name: string;
  status: 'processing' | 'completed' | 'failed';
  samples_required: number;
  samples_received: number;
}

// ============================================================
// TTS Requests and Responses
// ============================================================

export interface TTSRequest {
  text: string;
  voice_profile: VoiceProfile | string; // Profile object or voice_id
  quality?: AudioQuality;
  format?: AudioFormat;
  speed?: number;            // 0.25 - 4.0, default 1.0
  pitch?: number;            // -20 to +20 semitones
  output_format?: AudioCodec;
  enable_ssml?: boolean;
  enable_timestamps?: boolean;
  return_as_base64?: boolean;
  cache_key?: string;        // Custom cache key
}

export interface TTSResponse {
  audio: ArrayBuffer | string; // ArrayBuffer or base64
  format: AudioFormat;
  duration_seconds: number;
  sample_rate: number;
  channels: number;
  metadata: TTSMetadata;
  cache_hit?: boolean;
}

export interface TTSMetadata {
  provider: TTSProvider;
  voice_id: string;
  model: string;
  text_length: number;
  processing_time_ms: number;
  estimated_cost_usd?: number;
  word_timings?: WordTiming[];
  characters?: string;       // Character count for billing
}

export interface WordTiming {
  word: string;
  start_time: number;        // seconds
  end_time: number;          // seconds
  confidence?: number;
}

// ============================================================
// STT Requests and Responses
// ============================================================

export interface STTRequest {
  audio: ArrayBuffer | string; // ArrayBuffer or base64 or URL
  language?: string;         // auto-detect if not specified
  provider?: STTProvider;
  model?: string;
  enable_timestamps?: boolean;
  enable_word_confidence?: boolean;
  enable_diarization?: boolean; // Speaker identification
  vocabulary?: string[];     // Custom vocabulary for better accuracy
  prompt_hint?: string;      // Context hint for better accuracy
}

export interface STTResponse {
  text: string;
  language: string;
  confidence: number;
  duration_seconds: number;
  metadata: STTMetadata;
}

export interface STTMetadata {
  provider: STTProvider;
  model: string;
  processing_time_ms: number;
  estimated_cost_usd?: number;
  word_timings?: WordTiming[];
  segments?: TranscriptSegment[];
  speakers?: SpeakerInfo[];
}

export interface TranscriptSegment {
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
  speaker?: string;
}

export interface SpeakerInfo {
  id: string;
  label: string;            // SPEAKER_1, SPEAKER_2, etc.
  confidence: number;
  segments: number[];
}

// ============================================================
// Lip Sync Data
// ============================================================

export interface LipSyncRequest {
  audio: ArrayBuffer | string;
  generate_blendshapes?: boolean;
  generate_visemes?: boolean;
  fps?: number;             // Target FPS for animation data
  resolution?: 'low' | 'medium' | 'high';
}

export interface LipSyncResponse {
  blendshapes?: BlendShapeFrame[];
  visemes?: VisemeFrame[];
  metadata: LipSyncMetadata;
}

export interface BlendShapeFrame {
  time: number;             // seconds
  shapes: Record<string, number>; // ARKit blendshape names -> values
}

export interface VisemeFrame {
  time: number;             // seconds
  viseme: string;           // Viseme identifier
  weight: number;           // 0-1
  phoneme?: string;         // IPA phoneme if available
}

export interface LipSyncMetadata {
  duration_seconds: number;
  fps: number;
  blendshape_count: number;
  viseme_count: number;
  provider: 'nvidia_ace' | 'ovr_lip_sync' | 'rhubarb';
  processing_time_ms: number;
}

// ============================================================
// Audio Processing
// ============================================================

export interface AudioProcessingRequest {
  audio: ArrayBuffer | string;
  operations: AudioOperation[];
  output_format?: AudioFormat;
}

export type AudioOperation =
  | { type: 'normalize'; target_level?: number }
  | { type: 'compress'; ratio?: number; threshold?: number }
  | { type: 'equalize'; preset?: 'vocal' | 'music' | 'spoken_word' }
  | { type: 'noise_reduce'; intensity?: number }
  | { type: 'trim'; start?: number; end?: number }
  | { type: 'fade_in'; duration?: number }
  | { type: 'fade_out'; duration?: number }
  | { type: 'resample'; sample_rate: number }
  | { type: 'convert_channels'; channels: 1 | 2 };

export interface AudioProcessingResponse {
  audio: ArrayBuffer;
  format: AudioFormat;
  metadata: AudioProcessingMetadata;
}

export interface AudioProcessingMetadata {
  original_duration: number;
  duration: number;
  sample_rate: number;
  channels: number;
  operations_performed: string[];
  processing_time_ms: number;
}

// ============================================================
// Routing Configuration
// ============================================================

export interface VoiceRoutingConfig {
  preferred_provider?: TTSProvider;
  fallback_providers?: TTSProvider[];
  cost_limit_cents_per_1k_chars?: number;
  max_latency_ms?: number;
  offline_fallback?: boolean;
  quality_preference?: 'speed' | 'quality' | 'balanced';
}

export interface STTRoutingConfig {
  preferred_provider?: STTProvider;
  fallback_providers?: STTProvider[];
  cost_limit_cents_per_minute?: number;
  enable_local_fallback?: boolean;
  language?: string;
}

// ============================================================
// Cache Configuration
// ============================================================

export interface CacheConfig {
  enabled: boolean;
  ttl_seconds?: number;     // Time-to-live for cache entries
  max_size_mb?: number;     // Maximum cache size in megabytes
  storage_type?: 'memory' | 'r2' | 'kv';
  cache_key_prefix?: string;
}

export interface CacheEntry {
  key: string;
  data: ArrayBuffer | string;
  metadata: CacheMetadata;
  created_at: number;       // Unix timestamp
  accessed_at: number;      // Unix timestamp
  access_count: number;
  size_bytes: number;
}

export interface CacheMetadata {
  provider: TTSProvider | STTProvider;
  content_hash: string;
  duration_seconds?: number;
  quality?: AudioQuality;
  format?: AudioFormat;
}

// ============================================================
// Cost Tracking
// ============================================================

export interface AudioCosts {
  tts: {
    elevenlabs: { cost_per_1k_chars: number; cost_per_mb: number };
    nvidia_ace: { cost_per_1k_chars: number; monthly_free_tier_chars: number };
    coqui: { cost_per_1k_chars: number };  // Self-hosted = 0
    openai: { cost_per_1k_chars: number };
    azure: { cost_per_1k_chars: number };
    google: { cost_per_1k_chars: number };
  };
  stt: {
    whisper_openai: { cost_per_minute: number };
    whisper_local: { cost_per_minute: number };  // Free
    google: { cost_per_minute: number };
    azure: { cost_per_minute: number };
    nvidia_riva: { cost_per_minute: number };
  };
}

// ============================================================
// NVIDIA ACE Specific Types
// ============================================================

export interface ACEAudio2FaceRequest {
  audio_data: ArrayBuffer | string;
  character?: string;       // Character preset name
  enable_emotions?: boolean;
  emotion_override?: string; // Force specific emotion
}

export interface ACEAudio2FaceResponse {
  blendshapes: BlendShapeFrame[];
  emotions?: ACEEmotionFrame[];
  metadata: ACEMetadata;
}

export interface ACEEmotionFrame {
  time: number;
  emotions: Record<string, number>; // emotion_name -> intensity 0-1
}

export interface ACEMetadata {
  model_version: string;
  character: string;
  fps: number;
  processing_time_ms: number;
  gpu_used?: boolean;
}

// ============================================================
// Error Types
// ============================================================

export enum AudioErrorCode {
  INVALID_REQUEST = 'INVALID_REQUEST',
  AUDIO_TOO_LONG = 'AUDIO_TOO_LONG',
  UNSUPPORTED_FORMAT = 'UNSUPPORTED_FORMAT',
  PROVIDER_ERROR = 'PROVIDER_ERROR',
  RATE_LIMIT_EXCEEDED = 'RATE_LIMIT_EXCEEDED',
  QUOTA_EXCEEDED = 'QUOTA_EXCEEDED',
  AUTHENTICATION_FAILED = 'AUTHENTICATION_FAILED',
  NETWORK_ERROR = 'NETWORK_ERROR',
  CACHE_ERROR = 'CACHE_ERROR',
  PROCESSING_ERROR = 'PROCESSING_ERROR',
}

export class AudioWorkerError extends Error {
  constructor(
    public code: AudioErrorCode,
    message: string,
    public provider?: TTSProvider | STTProvider,
    public originalError?: Error
  ) {
    super(message);
    this.name = 'AudioWorkerError';
  }
}

// ============================================================
// Batch Processing
// ============================================================

export interface BatchTTSRequest {
  requests: TTSRequest[];
  priority?: 'low' | 'normal' | 'high';
}

export interface BatchTTSResponse {
  results: (TTSResponse | AudioWorkerError)[];
  total_duration: number;
  total_cost_usd: number;
  processing_time_ms: number;
}

export interface BatchSTTRequest {
  requests: STTRequest[];
  priority?: 'low' | 'normal' | 'high';
}

export interface BatchSTTResponse {
  results: (STTResponse | AudioWorkerError)[];
  total_duration: number;
  total_cost_usd: number;
  processing_time_ms: number;
}

// ============================================================
// Worker Request/Response Envelope
// ============================================================

export interface AudioWorkerRequest {
  id: string;
  type: 'tts' | 'stt' | 'lip_sync' | 'process' | 'batch_tts' | 'batch_stt';
  data: TTSRequest | STTRequest | LipSyncRequest | AudioProcessingRequest | BatchTTSRequest | BatchSTTRequest;
  timestamp: number;
}

export interface AudioWorkerResponse {
  id: string;
  type: 'success' | 'error';
  data?: TTSResponse | STTResponse | LipSyncResponse | AudioProcessingResponse | BatchTTSResponse | BatchSTTResponse;
  error?: {
    code: AudioErrorCode;
    message: string;
    provider?: TTSProvider | STTProvider;
  };
  timestamp: number;
  processing_time_ms: number;
}

// ============================================================
// Environment and Configuration
// ============================================================

export interface AudioWorkerEnv {
  // ElevenLabs
  ELEVENLABS_API_KEY?: string;
  ELEVENLABS_API_URL?: string;

  // NVIDIA ACE / Audio2Face
  NVIDIA_ACE_API_KEY?: string;
  NVIDIA_ACE_API_URL?: string;
  NVIDIA_ACE_FUNCTION_ID?: string;
  NVIDIA_ACE_ENABLE_GPU?: string;

  // NVIDIA Riva (Speech Services)
  NVIDIA_RIVA_API_KEY?: string;
  NVIDIA_RIVA_API_URL?: string;
  NVIDIA_RIVA_TTS_MODEL?: string;
  NVIDIA_RIVA_STT_MODEL?: string;
  NVIDIA_RIVA_ENABLE_STREAMING?: string;

  // OpenAI
  OPENAI_API_KEY?: string;
  OPENAI_API_URL?: string;

  // Azure
  AZURE_SPEECH_KEY?: string;
  AZURE_SPEECH_REGION?: string;

  // Google
  GOOGLE_CLOUD_KEY?: string;

  // Cache
  CACHE_KV_NAMESPACE?: KVNamespace;
  CACHE_R2_BUCKET?: R2Bucket;
  CACHE_TTL_SECONDS?: string;

  // Feature flags
  ENABLE_TTS?: string;
  ENABLE_STT?: string;
  ENABLE_LIP_SYNC?: string;
  ENABLE_VOICE_CLONING?: string;

  // Routing
  DEFAULT_TTS_PROVIDER?: string;
  DEFAULT_STT_PROVIDER?: string;
  COST_LIMIT_CENTS?: string;
}

// ============================================================
// Analytics and Monitoring
// ============================================================

export interface AudioAnalyticsEvent {
  event_type: 'tts_request' | 'stt_request' | 'lip_sync_request' | 'cache_hit' | 'cache_miss';
  provider: TTSProvider | STTProvider;
  success: boolean;
  duration_ms: number;
  cost_usd?: number;
  error_code?: AudioErrorCode;
  metadata?: Record<string, unknown>;
}

export interface AudioMetrics {
  total_requests: number;
  successful_requests: number;
  failed_requests: number;
  cache_hits: number;
  cache_misses: number;
  total_cost_usd: number;
  avg_latency_ms: number;
  provider_breakdown: Record<string, {
    requests: number;
    cost_usd: number;
    avg_latency_ms: number;
  }>;
}

// ============================================================
// SSML Support
// ============================================================

export interface SSMLNode {
  type: 'speak' | 'p' | 's' | 'break' | 'emphasis' | 'prosody' | 'voice';
  attributes?: Record<string, string>;
  children?: SSMLNode[];
  text?: string;
}

export interface SSMLConfig {
  version: '1.0' | '1.1';
  lang: string;
}

// ============================================================
// Utility Types
// ============================================================

export type ProviderResponse<T> = {
  success: true;
  data: T;
  provider: TTSProvider | STTProvider;
  cost_usd: number;
  processing_time_ms: number;
} | {
  success: false;
  error: AudioWorkerError;
  provider: TTSProvider | STTProvider;
  fallback_available: boolean;
};

export type AudioBuffer = {
  buffer: ArrayBuffer;
  format: AudioFormat;
  sampleRate: number;
  channels: number;
  duration: number;
};
