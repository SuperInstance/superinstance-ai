/**
 * ElevenLabs Text-to-Speech Service
 *
 * Integrates with ElevenLabs API for high-quality text-to-speech conversion.
 * Supports multiple voices, languages, and real-time streaming.
 *
 * Features:
 * - 90+ AI voices with emotional range
 * - Multi-language support (29 languages)
 * - Voice cloning capabilities
 * - Real-time streaming for low latency
 * - SSML support for fine-grained control
 * - Voice settings (stability, similarity, style)
 *
 * @module tts/ElevenLabsService
 */

import type {
  Env,
  TTSConfig,
  TTSRequest,
  TTSResult,
  ElevenLabsVoice,
  ElevenLabsVoiceSettings,
  VoicePipelineError,
} from '../types.js';
import {
  DEFAULT_TTS_CONFIG,
  ErrorCodes,
  VoicePipelineError as VoicePipelineErrorClass,
} from '../types.js';

// Re-export the error class
const VoicePipelineError = VoicePipelineErrorClass;

// ============================================================================
// Constants
// ============================================================================

const ELEVENLABS_API_BASE = 'https://api.elevenlabs.io/v1';

const ELEVENLABS_ENDPOINTS = {
  textToSpeech: (voiceId: string) => `${ELEVENLABS_API_BASE}/text-to-speech/${voiceId}`,
  textToSpeechStream: (voiceId: string) => `${ELEVENLABS_API_BASE}/text-to-speech/${voiceId}/stream`,
  voices: `${ELEVENLABS_API_BASE}/voices`,
  voiceSettings: (voiceId: string) => `${ELEVENLABS_API_BASE}/voices/${voiceId}/settings`,
  models: `${ELEVENLABS_API_BASE}/models`,
} as const;

const ELEVENLABS_MODELS = {
  'eleven_monolingual_v1': {
    name: 'Eleven Monolingual v1',
    languages: ['en'],
    quality: 'high',
  },
  'eleven_multilingual_v1': {
    name: 'Eleven Multilingual v1',
    languages: ['en', 'es', 'fr', 'de', 'it', 'pt', 'pl', 'tr', 'ru', 'nl', 'cs', 'ar', 'zh', 'ja', 'ko'],
    quality: 'high',
  },
  'eleven_multilingual_v2': {
    name: 'Eleven Multilingual v2',
    languages: ['en', 'es', 'fr', 'de', 'it', 'pt', 'pl', 'tr', 'ru', 'nl', 'cs', 'ar', 'zh', 'ja', 'ko', 'hi', 'sv', 'id', 'fi', 'vi', 'he', 'uk', 'el', 'ro', 'hu', 'da'],
    quality: 'highest',
  },
  'eleven_turbo_v2': {
    name: 'Eleven Turbo v2',
    languages: ['en', 'es', 'fr', 'de', 'it', 'pt', 'pl', 'tr', 'ru', 'nl', 'cs', 'ar', 'zh', 'ja', 'ko', 'hi', 'sv', 'id', 'fi', 'vi', 'he', 'uk', 'el', 'ro', 'hu', 'da'],
    quality: 'standard',
    latency: 'low',
  },
} as const;

// Popular pre-made voices for gaming/coding
const POPULAR_VOICES = {
  // Male voices
  rachel: '21m00Tcm4TlvDq8ikWAM', // Soft, professional
  adam: 'AZnzlk1XvdvUeBnXmlld', // Warm, deep
  antoni: 'ErXwobaYiN0aMb2WhZyY', // Energetic
  josh: 'TxGEqnHWrfWFTfGW9XjX', // Deep, authoritative
  marcus: 'dkV09PR9auGvDmRLu6dX', // Raspy, intense

  // Female voices
  nicole: 'D7znWKV8qUFPfQ8RmYPs', // Soft, clear
  fin: 'YBW77PrMZuxvyMuVRxEa', // British, playful
  mimi: 'XrExE9yKIg1WjnnlBVgx', // High-pitched, energetic

  // Character voices
  narrator: 'ODq5zmih8GrVes37Dizj', // Storyteller style
  daniel: 'onwK4e9ZGuTQyJV0cECJ', // British narration
  charlie: 'IKne3meq5aSn9XLyUdCD', // Casual, friendly

  // Cloned/custom voices (user would add their own)
} as const;

const DEFAULT_VOICE = 'rachel';

// SSML tags supported by ElevenLabs
const SSML_TAGS = [
  'say-as',
  'break',
  'emphasis',
  'prosody',
  'sub',
  'p',
  's',
] as const;

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Estimate audio duration from character count
 * Rough estimate: ~150 words per minute, ~5 chars per word average
 */
function estimateDuration(text: string, speed: number = 1.0): number {
  const wordCount = text.split(/\s+/).length;
  const wordsPerMinute = 150 * speed;
  return (wordCount / wordsPerMinute) * 60; // seconds
}

/**
 * Sanitize SSML input
 */
function sanitizeSSML(text: string): string {
  // Escape XML special characters outside of SSML tags
  let sanitized = text;

  // Don't escape if already contains SSML tags
  const hasSSML = /<[^>]+>/.test(text);
  if (!hasSSML) {
    sanitized = text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  return sanitized;
}

/**
 * Detect language from text
 */
function detectLanguage(text: string): string {
  // Simple heuristic for common languages
  const patterns: Record<string, RegExp> = {
    es: /[\u00E1\u00E9\u00ED\u00F3\u00FA\u00F1]/, // Spanish accents
    fr: /[\u00E0\u00E2\u00E7\u00E8\u00E9\u00EA\u00EE]/, // French accents
    de: /[äöüßÄÖÜ]/, // German umlauts
    ru: /[\u0400-\u04FF]/, // Cyrillic
    zh: /[\u4E00-\u9FFF]/, // Chinese
    ja: /[\u3040-\u309F\u30A0-\u30FF]/, // Hiragana/Katakana
    ko: /[\uAC00-\uD7AF]/, // Korean
    ar: /[\u0600-\u06FF]/, // Arabic
  };

  for (const [lang, pattern] of Object.entries(patterns)) {
    if (pattern.test(text)) {
      return lang;
    }
  }

  return 'en'; // Default to English
}

/**
 * Format text with SSML for better prosody
 */
function formatWithSSML(text: string, options: {
  emotion?: string;
  speed?: number;
  pitch?: number;
} = {}): string {
  const { emotion = 'neutral', speed = 1.0, pitch = 1.0 } = options;

  let ssml = '<speak>';

  // Add prosody for speed and pitch
  if (speed !== 1.0 || pitch !== 1.0) {
    ssml += `<prosody rate="${speed > 1 ? '+' : ''}${Math.round((speed - 1) * 100)}%" pitch="${pitch > 1 ? '+' : ''}${Math.round((pitch - 1) * 100)}%">`;
  }

  // Add emphasis based on emotion
  const emphasisLevel: Record<string, string> = {
    neutral: 'none',
    happy: 'moderate',
    sad: 'reduced',
    excited: 'strong',
    calm: 'reduced',
    urgent: 'strong',
  };

  const emphasis = emphasisLevel[emotion] || 'none';
  if (emphasis !== 'none') {
    ssml += `<emphasis level="${emphasis}">${sanitizeSSML(text)}</emphasis>`;
  } else {
    ssml += sanitizeSSML(text);
  }

  if (speed !== 1.0 || pitch !== 1.0) {
    ssml += '</prosody>';
  }

  ssml += '</speak>';
  return ssml;
}

// ============================================================================
// ElevenLabsService Class
// ============================================================================

export class ElevenLabsService {
  private config: TTSConfig;
  private apiKey: string;
  private cache?: KVNamespace;
  private voiceCache?: Map<string, ElevenLabsVoice[]>;

  constructor(config: Partial<TTSConfig> = {}, env?: Env) {
    this.config = { ...DEFAULT_TTS_CONFIG, ...config };
    this.apiKey = env?.ELEVENLABS_API_KEY || '';
    this.cache = env?.VOICE_CACHE;
    this.voiceCache = new Map();

    if (!this.apiKey) {
      throw new VoicePipelineError(
        'ElevenLabs API key is required for TTS service',
        ErrorCodes.TTS_SERVICE_UNAVAILABLE,
        500
      );
    }
  }

  /**
   * Synthesize text to speech
   */
  async synthesize(request: TTSRequest): Promise<TTSResult> {
    const startTime = Date.now();

    // Validate input
    if (!request.text || request.text.trim().length === 0) {
      throw new VoicePipelineError(
        'Text is required for synthesis',
        ErrorCodes.TTS_INVALID_TEXT,
        400
      );
    }

    if (request.text.length > 5000) {
      throw new VoicePipelineError(
        `Text too long: ${request.text.length} characters (max: 5000)`,
        ErrorCodes.TTS_INVALID_TEXT,
        400
      );
    }

    const voiceId = request.voiceId || this.config.voiceId;
    const modelId = request.modelId || this.config.modelId;

    // Check cache
    const cacheKey = `tts:${voiceId}:${modelId}:${request.text}`;
    if (this.cache) {
      const cached = await this.cache.get<string>(cacheKey);
      if (cached) {
        const audioData = this.base64ToArrayBuffer(cached);
        return {
          audioData,
          format: request.outputFormat || 'mp3',
          duration: estimateDuration(request.text, request.speed),
          sampleRate: 44100,
          characters: request.text.length,
          voiceId,
          modelId,
        };
      }
    }

    try {
      const audioData = await this.callElevenLabsAPI({
        text: request.text,
        voiceId,
        modelId,
        outputFormat: request.outputFormat || 'mp3',
        speed: request.speed,
        pitch: request.pitch,
        emotion: request.emotion,
      });

      const result: TTSResult = {
        audioData,
        format: request.outputFormat || 'mp3',
        duration: estimateDuration(request.text, request.speed),
        sampleRate: 44100,
        characters: request.text.length,
        voiceId,
        modelId,
      };

      // Cache result (cache base64 encoded audio)
      if (this.cache && audioData.byteLength < 500_000) { // Only cache smaller responses
        await this.cache.put(cacheKey, this.arrayBufferToBase64(audioData), {
          expirationTtl: 86400, // 24 hours
        });
      }

      return result;
    } catch (error) {
      if (error instanceof VoicePipelineError) {
        throw error;
      }
      throw new VoicePipelineError(
        `ElevenLabs API error: ${error instanceof Error ? error.message : String(error)}`,
        ErrorCodes.TTS_SERVICE_UNAVAILABLE,
        503
      );
    }
  }

  /**
   * Synthesize with streaming support
   */
  async *synthesizeStream(
    request: TTSRequest
  ): AsyncGenerator<ArrayBuffer, void, unknown> {
    const voiceId = request.voiceId || this.config.voiceId;
    const modelId = request.modelId || this.config.modelId;

    // Use streaming endpoint
    const url = ELEVENLABS_ENDPOINTS.textToSpeechStream(voiceId);

    const response = await fetch(`${url}?model_id=${modelId}`, {
      method: 'POST',
      headers: {
        'xi-api-key': this.apiKey,
        'Content-Type': 'application/json',
        'Accept': 'audio/mpeg',
      },
      body: JSON.stringify({
        text: request.text,
        model_id: modelId,
        voice_settings: this.getVoiceSettings(),
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ detail: { message: 'Unknown error' } }));
      throw new VoicePipelineError(
        errorData.detail?.message || `ElevenLabs API error: ${response.status}`,
        response.status === 429 ? ErrorCodes.TTS_RATE_LIMITED : ErrorCodes.TTS_SERVICE_UNAVAILABLE,
        response.status
      );
    }

    // Stream the response
    const reader = response.body?.getReader();
    if (!reader) {
      throw new VoicePipelineError(
        'No response body',
        ErrorCodes.TTS_SERVICE_UNAVAILABLE,
        500
      );
    }

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      yield value.buffer;
    }
  }

  /**
   * Call ElevenLabs API
   */
  private async callElevenLabsAPI(options: {
    text: string;
    voiceId: string;
    modelId: string;
    outputFormat: string;
    speed?: number;
    pitch?: number;
    emotion?: string;
  }): Promise<ArrayBuffer> {
    const { text, voiceId, modelId } = options;

    const requestBody: Record<string, unknown> = {
      text,
      model_id: modelId,
      voice_settings: this.getVoiceSettings(),
    };

    const url = new URL(ELEVENLABS_ENDPOINTS.textToSpeech(voiceId));

    const response = await fetch(url.toString(), {
      method: 'POST',
      headers: {
        'xi-api-key': this.apiKey,
        'Content-Type': 'application/json',
        'Accept': 'audio/mpeg',
      },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ detail: { message: 'Unknown error' } }));
      throw new VoicePipelineError(
        errorData.detail?.message || `ElevenLabs API error: ${response.status}`,
        response.status === 429 ? ErrorCodes.TTS_RATE_LIMITED : ErrorCodes.TTS_SERVICE_UNAVAILABLE,
        response.status
      );
    }

    return await response.arrayBuffer();
  }

  /**
   * Get voice settings from config
   */
  private getVoiceSettings(): ElevenLabsVoiceSettings {
    return {
      stability: this.config.stability,
      similarity_boost: this.config.similarityBoost,
      style: this.config.style,
      use_speaker_boost: this.config.useSpeakerBoost,
    };
  }

  /**
   * Get all available voices
   */
  async getVoices(refresh = false): Promise<ElevenLabsVoice[]> {
    if (!refresh && this.voiceCache.has('all')) {
      return this.voiceCache.get('all')!;
    }

    const response = await fetch(ELEVENLABS_ENDPOINTS.voices, {
      headers: {
        'xi-api-key': this.apiKey,
      },
    });

    if (!response.ok) {
      throw new VoicePipelineError(
        'Failed to fetch voices',
        ErrorCodes.TTS_SERVICE_UNAVAILABLE,
        response.status
      );
    }

    const data = await response.json();
    const voices: ElevenLabsVoice[] = data.voices || [];

    this.voiceCache.set('all', voices);
    return voices;
  }

  /**
   * Get voice by name
   */
  async getVoiceByName(name: string): Promise<ElevenLabsVoice | undefined> {
    const voices = await this.getVoices();
    return voices.find(v => v.name.toLowerCase() === name.toLowerCase());
  }

  /**
   * Get popular voices
   */
  getPopularVoices(): Record<string, string> {
    return POPULAR_VOICES;
  }

  /**
   * Get voice by key
   */
  getVoiceByKey(key: string): string {
    return POPULAR_VOICES[key as keyof typeof POPULAR_VOICES] || POPULAR_VOICES[DEFAULT_VOICE];
  }

  /**
   * Get available models
   */
  getModels(): typeof ELEVENLABS_MODELS {
    return ELEVENLABS_MODELS;
  }

  /**
   * Validate voice ID
   */
  async validateVoiceId(voiceId: string): Promise<boolean> {
    try {
      const voices = await this.getVoices();
      return voices.some(v => v.voice_id === voiceId);
    } catch {
      return false;
    }
  }

  /**
   * Convert ArrayBuffer to Base64
   */
  private arrayBufferToBase64(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (const byte of bytes) {
      binary += String.fromCharCode(byte);
    }
    return btoa(binary);
  }

  /**
   * Convert Base64 to ArrayBuffer
   */
  private base64ToArrayBuffer(base64: string): ArrayBuffer {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
  }

  /**
   * Synthesize with SSML formatting
   */
  async synthesizeWithSSML(request: TTSRequest & {
    emotion?: string;
    speed?: number;
    pitch?: number;
  }): Promise<TTSResult> {
    const { emotion, speed, pitch, ...baseRequest } = request;

    // Format text with SSML if emotion/speed/pitch specified
    if (emotion || speed !== undefined || pitch !== undefined) {
      const ssmlText = formatWithSSML(request.text, { emotion, speed, pitch });
      return this.synthesize({ ...baseRequest, text: ssmlText });
    }

    return this.synthesize(baseRequest);
  }

  /**
   * Clone voice (requires voice samples)
   */
  async cloneVoice(
    name: string,
    samples: ArrayBuffer[]
  ): Promise<string> {
    const formData = new FormData();
    formData.append('name', name);
    formData.append('description', `Cloned voice: ${name}`);

    for (let i = 0; i < samples.length; i++) {
      formData.append(`files`, new Blob([samples[i]], { type: 'audio/mpeg' }), `sample${i}.mp3`);
    }

    const response = await fetch(`${ELEVENLABS_API_BASE}/voices/add`, {
      method: 'POST',
      headers: {
        'xi-api-key': this.apiKey,
      },
      body: formData,
    });

    if (!response.ok) {
      throw new VoicePipelineError(
        'Failed to clone voice',
        ErrorCodes.TTS_SERVICE_UNAVAILABLE,
        response.status
      );
    }

    const data = await response.json();
    return data.voice_id;
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<TTSConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get current configuration
   */
  getConfig(): TTSConfig {
    return { ...this.config };
  }

  /**
   * Get pricing estimate
   */
  getPricingEstimate(characterCount: number): number {
    // ElevenLabs pricing: ~$0.30 per 1K characters
    return (characterCount / 1000) * 0.30;
  }

  /**
   * Clear voice cache
   */
  clearVoiceCache(): void {
    this.voiceCache.clear();
  }
}

// ============================================================================
// Factory Functions
// ============================================================================

/**
 * Create a new ElevenLabsService instance
 */
export function createElevenLabsService(
  config: Partial<TTSConfig> = {},
  env?: Env
): ElevenLabsService {
  return new ElevenLabsService(config, env);
}

/**
 * Get recommended voice for specific use cases
 */
export function getRecommendedVoice(useCase: 'gaming' | 'coding' | 'tutorial' | 'narration' | 'assistant'): string {
  const recommendations: Record<string, string> = {
    gaming: 'charlie', // Casual, friendly
    coding: 'rachel', // Professional, clear
    tutorial: 'daniel', // British narration
    narration: 'narrator', // Storyteller
    assistant: 'nicole', // Soft, clear
  };

  return POPULAR_VOICES[recommendations[useCase] as keyof typeof POPULAR_VOICES] || POPULAR_VOICES[DEFAULT_VOICE];
}

// ============================================================================
// Re-exports
// ============================================================================

export { VoicePipelineError, ErrorCodes };
export type { TTSConfig, TTSRequest, TTSResult, ElevenLabsVoice };
