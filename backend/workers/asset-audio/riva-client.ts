/**
 * NVIDIA Riva Speech Services Client
 *
 * Integrates with NVIDIA Riva for:
 * - Text-to-Speech (TTS) with neural voice synthesis
 * - Speech-to-Text (STT) with streaming support
 * - 26+ language support
 * - Enterprise-grade speech recognition
 *
 * Reference: https://developer.nvidia.com/riva
 *
 * OpenRTS Tier: Premium ($4,500/GPU/year via NIM subscription)
 */

import {
  TTSRequest,
  TTSResponse,
  TTSProvider,
  STTRequest,
  STTResponse,
  STTProvider,
  AudioWorkerError,
  AudioErrorCode,
  AudioWorkerEnv,
  TTSMetadata,
  STTMetadata,
  AudioFormat,
  WordTiming,
} from './types.js';

// ============================================================
// Type Definitions
// ============================================================

export interface RivaConfig {
  apiKey: string;
  apiUrl?: string;
  ttsModelId?: string;
  sttModelId?: string;
  timeout?: number;
  enableStreaming?: boolean;
}

export interface RivaTTSRequest {
  text: string;
  language_code: string;
  voice_name?: string;
  encoding?: 'LINEAR_PCM' | 'MULAW' | 'ALAW' | 'MP3' | 'OPUS';
  sample_rate_hertz?: number;
  pitch?: number; // -1.0 to 1.0
  speaking_rate?: number; // 0.25 to 4.0
  volume_gain_db?: number; // -96.0 to 16.0
}

export interface RivaTTSResponse {
  audio: string; // base64 encoded
  sample_rate: number;
  channel_count: number;
}

export interface RivaSTTRequest {
  audio: string; // base64 encoded
  config: {
    encoding: 'LINEAR_PCM' | 'MULAW' | 'ALAW' | 'FLAC';
    sample_rate_hertz: number;
    language_code: string;
    max_alternatives?: number;
    profanity_filter?: boolean;
    enable_automatic_punctuation?: boolean;
    enable_word_time_offsets?: boolean;
    enable speaker_diarization?: boolean;
    speaker_diarization_config?: {
      max_speakers?: number;
    };
    vocabulary?: string[];
    boosted_words?: string[];
  };
}

export interface RivaSTTResponse {
  results: Array<{
    alternatives: Array<{
      transcript: string;
      confidence: number;
      words?: Array<{
        word: string;
        start_time: { seconds: number; nanos: number };
        end_time: { seconds: number; nanos: number };
        confidence?: number;
        speaker?: number;
      }>;
    }>;
    language_code: string;
  }>;
  total_audio_time: number;
}

// ============================================================
// Supported Languages
// ============================================================

const RIVA_SUPPORTED_LANGUAGES = {
  'en-US': 'English (US)',
  'en-GB': 'English (UK)',
  'es-ES': 'Spanish (Spain)',
  'es-US': 'Spanish (US)',
  'fr-FR': 'French',
  'de-DE': 'German',
  'it-IT': 'Italian',
  'pt-BR': 'Portuguese (Brazil)',
  'pt-PT': 'Portuguese (Portugal)',
  'ru-RU': 'Russian',
  'zh-CN': 'Chinese (Mandarin)',
  'ja-JP': 'Japanese',
  'ko-KR': 'Korean',
  'ar-AE': 'Arabic',
  'hi-IN': 'Hindi',
  'nl-NL': 'Dutch',
  'pl-PL': 'Polish',
  'sv-SE': 'Swedish',
  'da-DK': 'Danish',
  'no-NO': 'Norwegian',
  'fi-FI': 'Finnish',
  'el-GR': 'Greek',
  'tr-TR': 'Turkish',
  'cs-CZ': 'Czech',
  'ro-RO': 'Romanian',
  'uk-UA': 'Ukrainian',
  'th-TH': 'Thai',
  'vi-VN': 'Vietnamese',
  'id-ID': 'Indonesian',
  'ms-MY': 'Malay',
  'he-IL': 'Hebrew',
} as const;

// Voice presets for Riva TTS
const RIVA_VOICES: Record<string, { name: string; gender: 'male' | 'female'; description: string }> = {
  'en-US-female-1': { name: 'Jessica', gender: 'female', description: 'American English female voice, natural' },
  'en-US-male-1': { name: 'Michael', gender: 'male', description: 'American English male voice, professional' },
  'en-GB-female-1': { name: 'Sophie', gender: 'female', description: 'British English female voice, elegant' },
  'en-GB-male-1': { name: 'Oliver', gender: 'male', description: 'British English male voice, formal' },
  'es-ES-female-1': { name: 'Carmen', gender: 'female', description: 'Spanish female voice, Castilian' },
  'fr-FR-female-1': { name: 'Amelie', gender: 'female', description: 'French female voice, Parisian' },
  'de-DE-female-1': { name: 'Hanna', gender: 'female', description: 'German female voice, standard' },
  'it-IT-female-1': { name: 'Giulia', gender: 'female', description: 'Italian female voice, natural' },
  'ja-JP-female-1': { name: 'Sakura', gender: 'female', description: 'Japanese female voice, polite' },
  'ko-KR-female-1': { name: 'Jisoo', gender: 'female', description: 'Korean female voice, formal' },
  'zh-CN-female-1': { name: 'Mei', gender: 'female', description: 'Chinese female voice, Mandarin' },
};

// ============================================================
// Cost Configuration
// ============================================================

const RIVA_COSTS = {
  // Riva via NIM: included in GPU subscription
  // Per-minute equivalent for cost tracking
  stt_cost_per_minute: 0.02,
  tts_cost_per_1k_chars: 0.10,
  gpu_subscription_annual: 4500, // per GPU per year
};

// ============================================================
// Riva Client Class
// ============================================================

export class RivaClient {
  private apiKey: string;
  private apiUrl: string;
  private ttsModelId?: string;
  private sttModelId?: string;
  private timeout: number;
  private enableStreaming: boolean;

  constructor(config: RivaConfig) {
    this.apiKey = config.apiKey;
    this.apiUrl = config.apiUrl ?? 'https://integrate.api.nvidia.com/v1';
    this.ttsModelId = config.ttsModelId ?? 'tts_riva_en_us';
    this.sttModelId = config.sttModelId ?? 'riva_asr';
    this.timeout = config.timeout ?? 30000;
    this.enableStreaming = config.enableStreaming ?? false;
  }

  // ============================================================
  // TTS Operations
  // ============================================================

  /**
   * Convert text to speech using Riva TTS
   */
  async textToSpeech(request: TTSRequest, language: string = 'en-US'): Promise<TTSResponse> {
    const startTime = Date.now();
    const voiceId = typeof request.voice_profile === 'string'
      ? request.voice_profile
      : request.voice_profile?.voice_id || 'en-US-female-1';

    // Get voice preset
    const voicePreset = RIVA_VOICES[voiceId] || RIVA_VOICES['en-US-female-1'];

    // Prepare request payload
    const rivaRequest: RivaTTSRequest = {
      text: request.text,
      language_code: language,
      voice_name: voicePreset.name,
      encoding: 'MP3',
      sample_rate_hertz: 24000,
      speaking_rate: request.speed ?? 1.0,
      pitch: request.pitch ? (request.pitch / 20) : 0, // Convert from semitones
    };

    try {
      // Call Riva TTS via NIM
      const response = await this.makeRequest(`${this.apiUrl}/audio/speech`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: this.ttsModelId,
          input: rivaRequest.text,
          voice: voicePreset.name,
          ...rivaRequest,
        }),
      });

      if (!response.ok) {
        await this.handleErrorResponse(response);
      }

      const audioData = await response.arrayBuffer();
      const duration = this.estimateAudioDuration(audioData);

      const metadata: TTSMetadata = {
        provider: TTSProvider.NVIDIA_RIVA,
        voice_id: voiceId,
        model: this.ttsModelId ?? 'riva_tts',
        text_length: request.text.length,
        processing_time_ms: Date.now() - startTime,
        estimated_cost_usd: (request.text.length / 1000) * RIVA_COSTS.tts_cost_per_1k_chars,
      };

      return {
        audio: audioData,
        format: AudioFormat.MP3,
        duration_seconds: duration,
        sample_rate: 24000,
        channels: 1,
        metadata,
      };
    } catch (error) {
      if (error instanceof AudioWorkerError) {
        throw error;
      }
      throw new AudioWorkerError(
        'Riva TTS request failed',
        AudioErrorCode.PROVIDER_ERROR,
        TTSProvider.NVIDIA_RIVA,
        error as Error
      );
    }
  }

  /**
   * Streaming TTS for real-time applications
   */
  async *streamTextToSpeech(
    request: TTSRequest,
    language: string = 'en-US'
  ): AsyncGenerator<Uint8Array, void, unknown> {
    const voiceId = typeof request.voice_profile === 'string'
      ? request.voice_profile
      : request.voice_profile?.voice_id || 'en-US-female-1';

    const voicePreset = RIVA_VOICES[voiceId] || RIVA_VOICES['en-US-female-1'];

    try {
      const response = await this.makeRequest(`${this.apiUrl}/audio/speech`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: this.ttsModelId,
          input: request.text,
          voice: voicePreset.name,
          stream: true,
        }),
      });

      if (!response.ok) {
        await this.handleErrorResponse(response);
      }

      // Handle streaming response
      const reader = response.body?.getReader();
      if (!reader) {
        throw new AudioWorkerError('No response body', AudioErrorCode.PROVIDER_ERROR);
      }

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        yield value;
      }
    } catch (error) {
      if (error instanceof AudioWorkerError) {
        throw error;
      }
      throw new AudioWorkerError(
        'Riva streaming TTS failed',
        AudioErrorCode.PROVIDER_ERROR,
        TTSProvider.NVIDIA_RIVA,
        error as Error
      );
    }
  }

  // ============================================================
  // STT Operations
  // ============================================================

  /**
   * Convert speech to text using Riva ASR
   */
  async speechToText(request: STTRequest): Promise<STTResponse> {
    const startTime = Date.now();
    const language = request.language || 'en-US';

    // Prepare audio data
    let audioData: ArrayBuffer;
    if (typeof request.audio === 'string') {
      const base64 = request.audio.split(',')[1] || request.audio;
      const binaryString = atob(base64);
      audioData = new ArrayBuffer(binaryString.length);
      const view = new Uint8Array(audioData);
      for (let i = 0; i < binaryString.length; i++) {
        view[i] = binaryString.charCodeAt(i);
      }
    } else {
      audioData = request.audio;
    }

    // Estimate duration
    const duration = this.estimateDuration(audioData);

    // Prepare request payload
    const rivaRequest: Partial<RivaSTTRequest> = {
      audio: this.arrayBufferToBase64(audioData),
      config: {
        encoding: 'LINEAR_PCM',
        sample_rate_hertz: 16000,
        language_code: language,
        max_alternatives: 1,
        profanity_filter: true,
        enable_automatic_punctuation: true,
        enable_word_time_offsets: request.enable_timestamps ?? false,
        enable speaker_diarization: request.enable_diarization ?? false,
        vocabulary: request.vocabulary,
      },
    };

    try {
      const response = await this.makeRequest(`${this.apiUrl}/audio/transcriptions`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: this.sttModelId,
          audio: rivaRequest.audio,
          language: language,
          ...rivaRequest.config,
        }),
      });

      if (!response.ok) {
        await this.handleErrorResponse(response);
      }

      const data = await response.json();

      // Parse response
      const transcript = data.text || data.transcript || '';
      const wordTimings: WordTiming[] = [];

      if (data.words && Array.isArray(data.words)) {
        for (const word of data.words) {
          wordTimings.push({
            word: word.word || word.text,
            start_time: word.start || word.start_time,
            end_time: word.end || word.end_time,
            confidence: word.confidence,
          });
        }
      }

      const metadata: STTMetadata = {
        provider: STTProvider.NVIDIA_RIVA,
        model: this.sttModelId ?? 'riva_asr',
        processing_time_ms: Date.now() - startTime,
        estimated_cost_usd: duration * RIVA_COSTS.stt_cost_per_minute,
        word_timings: wordTimings.length > 0 ? wordTimings : undefined,
      };

      return {
        text: transcript,
        language,
        confidence: data.confidence ?? 0.95,
        duration_seconds: duration,
        metadata,
      };
    } catch (error) {
      if (error instanceof AudioWorkerError) {
        throw error;
      }
      throw new AudioWorkerError(
        'Riva ASR request failed',
        AudioErrorCode.PROVIDER_ERROR,
        STTProvider.NVIDIA_RIVA,
        error as Error
      );
    }
  }

  /**
   * Streaming STT for real-time transcription
   */
  async *streamSpeechToText(
    audioStream: AsyncIterable<Uint8Array>,
    language: string = 'en-US'
  ): AsyncGenerator<string, void, unknown> {
    // For streaming STT, we would use WebSocket or gRPC streaming
    // This is a placeholder implementation
    yield "Streaming STT not yet implemented for Cloudflare Workers";
  }

  // ============================================================
  // Helper Methods
  // ============================================================

  /**
   * Make HTTP request with timeout
   */
  private async makeRequest(url: string, options: RequestInit): Promise<Response> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout);

    try {
      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      return response;
    } catch (error) {
      clearTimeout(timeoutId);

      if (error instanceof Error && error.name === 'AbortError') {
        throw new AudioWorkerError(
          'Request timeout',
          AudioErrorCode.NETWORK_ERROR,
          TTSProvider.NVIDIA_RIVA,
          error
        );
      }

      throw new AudioWorkerError(
        'Network request failed',
        AudioErrorCode.NETWORK_ERROR,
        TTSProvider.NVIDIA_RIVA,
        error as Error
      );
    }
  }

  /**
   * Handle API error response
   */
  private async handleErrorResponse(response: Response): Promise<never> {
    let errorMessage = `HTTP ${response.status}: ${response.statusText}`;

    try {
      const errorData = await response.json();
      if (errorData.error) {
        errorMessage = errorData.error;
      } else if (errorData.message) {
        errorMessage = errorData.message;
      }
    } catch {
      // Failed to parse error body
    }

    let errorCode = AudioErrorCode.PROVIDER_ERROR;

    if (response.status === 401) {
      errorCode = AudioErrorCode.AUTHENTICATION_FAILED;
    } else if (response.status === 429) {
      errorCode = AudioErrorCode.RATE_LIMIT_EXCEEDED;
    } else if (response.status === 400) {
      errorCode = AudioErrorCode.INVALID_REQUEST;
    }

    throw new AudioWorkerError(errorMessage, errorCode, TTSProvider.NVIDIA_RIVA);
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
   * Estimate audio duration from buffer size
   */
  private estimateDuration(buffer: ArrayBuffer): number {
    // Assume 16kHz mono PCM as default
    const bytesPerSecond = 32000; // 16kHz * 2 bytes per sample
    return buffer.byteLength / bytesPerSecond;
  }

  /**
   * Estimate audio duration for MP3
   */
  private estimateAudioDuration(buffer: ArrayBuffer): number {
    // Rough estimate for MP3 at 128kbps
    const bitrate = 128000; // bits per second
    const fileSizeBits = buffer.byteLength * 8;
    return fileSizeBits / bitrate;
  }

  // ============================================================
  // Validation and Information
  // ============================================================

  /**
   * Validate API key and connection
   */
  async validateConnection(): Promise<boolean> {
    try {
      const response = await this.makeRequest(`${this.apiUrl}/models`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
        },
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  /**
   * Get supported languages
   */
  getSupportedLanguages(): Record<string, string> {
    return { ...RIVA_SUPPORTED_LANGUAGES };
  }

  /**
   * Get available voices
   */
  getAvailableVoices(): Record<string, { name: string; gender: 'male' | 'female'; description: string }> {
    return { ...RIVA_VOICES };
  }

  /**
   * Get cost information
   */
  getCostInfo() {
    return { ...RIVA_COSTS };
  }
}

// ============================================================
// Factory Function
// ============================================================

/**
 * Create Riva client from environment
 */
export function createRivaClient(env: AudioWorkerEnv): RivaClient | null {
  const apiKey = env.NVIDIA_RIVA_API_KEY || env.NVIDIA_ACE_API_KEY;

  if (!apiKey) {
    return null;
  }

  return new RivaClient({
    apiKey,
    apiUrl: env.NVIDIA_RIVA_API_URL || env.NVIDIA_ACE_API_URL,
    ttsModelId: env.NVIDIA_RIVA_TTS_MODEL,
    sttModelId: env.NVIDIA_RIVA_STT_MODEL,
    enableStreaming: env.NVIDIA_RIVA_ENABLE_STREAMING === 'true',
  });
}

// ============================================================
// Update TTSProvider enum to include NVIDIA_RIVA
// ============================================================

// Add this to types.ts TTSProvider enum:
// NVIDIA_RIVA = 'nvidia_riva',
