/**
 * ElevenLabs Client - Premium TTS Provider
 *
 * ElevenLabs provides high-quality text-to-speech with:
 * - Ultra-realistic voices
 * - Voice cloning
 * - Voice mixing
 * - Emotional control
 * - Multi-language support
 *
 * API Reference: https://elevenlabs.io/docs/api
 */

import {
  TTSProvider,
  TTSRequest,
  TTSResponse,
  TTSMetadata,
  VoiceProfile,
  VoiceCloneRequest,
  VoiceCloneResult,
  VoiceSettings,
  AudioQuality,
  AudioFormat,
  AudioCodec,
  WordTiming,
  AudioWorkerError,
  AudioErrorCode,
  AudioWorkerEnv,
} from './types.js';

// ============================================================
// API Configuration
// ============================================================

const DEFAULT_API_URL = 'https://api.elevenlabs.io/v1';

interface ElevenLabsConfig {
  apiKey: string;
  apiUrl?: string;
  timeout?: number;
}

// ============================================================
// API Response Types
// ============================================================

interface ElevenLabsVoice {
  voice_id: string;
  name: string;
  labels?: Record<string, string>;
  description?: string;
  preview_url?: string;
  category?: string;
  fine_tuning?: {
    fine_tuned_model?: string;
    verification_attempts?: number;
    verification_status?: 'verified' | 'not_verified';
  };
}

interface ElevenLabsVoiceSettings {
  stability: number;
  similarity_boost: number;
  style?: number;
  use_speaker_boost?: boolean;
}

interface ElevenLabsTTSResponse {
  audio: ArrayBuffer;
  alignment?: WordTiming[];
}

interface ElevenLabsStreamResponse {
  chunks: ReadableStream<Uint8Array>;
}

// ============================================================
// ElevenLabs Client Class
// ============================================================

export class ElevenLabsClient {
  private apiKey: string;
  private apiUrl: string;
  private timeout: number;

  constructor(config: ElevenLabsConfig) {
    this.apiKey = config.apiKey;
    this.apiUrl = config.apiUrl ?? DEFAULT_API_URL;
    this.timeout = config.timeout ?? 30000;
  }

  // ============================================================
  // TTS Operations
  // ============================================================

  /**
   * Generate speech from text
   */
  async textToSpeech(request: TTSRequest, voiceId: string): Promise<TTSResponse> {
    const startTime = Date.now();

    // Validate request
    if (!request.text || request.text.trim().length === 0) {
      throw new AudioWorkerError(
        AudioErrorCode.INVALID_REQUEST,
        'Text cannot be empty',
        TTSProvider.ELEVENLABS
      );
    }

    if (request.text.length > 5000) {
      throw new AudioWorkerError(
        AudioErrorCode.AUDIO_TOO_LONG,
        'Text exceeds maximum length of 5000 characters',
        TTSProvider.ELEVENLABS
      );
    }

    // Build request URL
    const url = this.buildTTSUrl(voiceId, request.enable_timestamps);

    // Build request body
    const body = this.buildTTSBody(request);

    // Make API request
    const response = await this.makeRequest(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'xi-api-key': this.apiKey,
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      await this.handleErrorResponse(response);
    }

    // Parse response
    const arrayBuffer = await response.arrayBuffer();

    // Extract word timings from headers if available
    let wordTimings: WordTiming[] | undefined;
    const alignmentHeader = response.headers.get('X-ElevenLabs-Alignment');
    if (alignmentHeader && request.enable_timestamps) {
      try {
        wordTimings = JSON.parse(alignmentHeader);
      } catch {
        // Invalid alignment data
      }
    }

    // Calculate duration
    const duration = this.estimateAudioDuration(arrayBuffer);

    // Build metadata
    const metadata: TTSMetadata = {
      provider: TTSProvider.ELEVENLABS,
      voice_id: voiceId,
      model: 'eleven_multilingual_v2',
      text_length: request.text.length,
      processing_time_ms: Date.now() - startTime,
      estimated_cost_usd: this.calculateCost(request.text.length, arrayBuffer.byteLength),
      word_timings: wordTimings,
      characters: request.text.length.toString(),
    };

    return {
      audio: arrayBuffer,
      format: this.getAudioFormat(request.format),
      duration_seconds: duration,
      sample_rate: this.getSampleRate(request.quality),
      channels: this.getChannelCount(request.quality),
      metadata,
    };
  }

  /**
   * Stream speech generation (returns ReadableStream)
   */
  async textToSpeechStream(
    request: TTSRequest,
    voiceId: string
  ): Promise<ReadableStream<Uint8Array>> {
    // Validate request
    if (!request.text || request.text.trim().length === 0) {
      throw new AudioWorkerError(
        AudioErrorCode.INVALID_REQUEST,
        'Text cannot be empty',
        TTSProvider.ELEVENLABS
      );
    }

    // Build request URL with streaming enabled
    const url = `${this.apiUrl}/text-to-speech/${voiceId}/stream`;

    // Build request body
    const body = this.buildTTSBody(request);

    // Make API request
    const response = await this.makeRequest(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'xi-api-key': this.apiKey,
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      await this.handleErrorResponse(response);
    }

    if (!response.body) {
      throw new AudioWorkerError(
        AudioErrorCode.PROVIDER_ERROR,
        'No response body received',
        TTSProvider.ELEVENLABS
      );
    }

    return response.body;
  }

  // ============================================================
  // Voice Management
  // ============================================================

  /**
   * Get all available voices
   */
  async getVoices(): Promise<VoiceProfile[]> {
    const url = `${this.apiUrl}/voices`;

    const response = await this.makeRequest(url, {
      method: 'GET',
      headers: {
        'xi-api-key': this.apiKey,
      },
    });

    if (!response.ok) {
      await this.handleErrorResponse(response);
    }

    const data = await response.json() as { voices: ElevenLabsVoice[] };

    return data.voices.map(this.mapVoiceProfile);
  }

  /**
   * Get a specific voice by ID
   */
  async getVoice(voiceId: string): Promise<VoiceProfile> {
    const url = `${this.apiUrl}/voices/${voiceId}`;

    const response = await this.makeRequest(url, {
      method: 'GET',
      headers: {
        'xi-api-key': this.apiKey,
      },
    });

    if (!response.ok) {
      await this.handleErrorResponse(response);
    }

    const data = await response.json() as ElevenLabsVoice;

    return this.mapVoiceProfile(data);
  }

  /**
   * Clone a voice from audio samples
   */
  async cloneVoice(request: VoiceCloneRequest): Promise<VoiceCloneResult> {
    const url = `${this.apiUrl}/voices/add`;

    // Prepare samples
    const samples = await Promise.all(
      request.audio_samples.map(async (sample) => {
        // If URL, fetch the audio
        if (sample.startsWith('http://') || sample.startsWith('https://')) {
          const response = await fetch(sample);
          return await response.arrayBuffer();
        }
        // If base64, decode
        if (sample.startsWith('data:')) {
          const base64 = sample.split(',')[1];
          const binaryString = atob(base64);
          const bytes = new Uint8Array(binaryString.length);
          for (let i = 0; i < binaryString.length; i++) {
            bytes[i] = binaryString.charCodeAt(i);
          }
          return bytes.buffer;
        }
        // Assume ArrayBuffer
        return sample as unknown as ArrayBuffer;
      })
    );

    // Create FormData for multipart upload
    const formData = new FormData();
    formData.append('name', request.name);
    if (request.description) {
      formData.append('description', request.description);
    }

    // Add samples as files
    samples.forEach((sample, index) => {
      const blob = new Blob([sample], { type: 'audio/mpeg' });
      formData.append(`files`, blob, `sample_${index}.mp3`);
    });

    const response = await this.makeRequest(url, {
      method: 'POST',
      headers: {
        'xi-api-key': this.apiKey,
      },
      body: formData,
    });

    if (!response.ok) {
      await this.handleErrorResponse(response);
    }

    const data = await response.json();

    return {
      voice_id: data.voice_id || '',
      name: request.name,
      status: 'processing',
      samples_required: 25,
      samples_received: samples.length,
    };
  }

  /**
   * Delete a cloned voice
   */
  async deleteVoice(voiceId: string): Promise<boolean> {
    const url = `${this.apiUrl}/voices/${voiceId}`;

    const response = await this.makeRequest(url, {
      method: 'DELETE',
      headers: {
        'xi-api-key': this.apiKey,
      },
    });

    return response.ok;
  }

  // ============================================================
  // Helper Methods
  // ============================================================

  /**
   * Build TTS endpoint URL
   */
  private buildTTSUrl(voiceId: string, enableTimestamps?: boolean): string {
    const endpoint = enableTimestamps ? 'with-timestamps' : 'text-to-speech';
    return `${this.apiUrl}/${endpoint}/${voiceId}`;
  }

  /**
   * Build TTS request body
   */
  private buildTTSBody(request: TTSRequest): Record<string, unknown> {
    const body: Record<string, unknown> = {
      text: request.text,
      model_id: 'eleven_multilingual_v2',
    };

    // Add voice settings
    const settings: ElevenLabsVoiceSettings = {
      stability: 0.5,
      similarity_boost: 0.75,
    };

    if (request.voice_profile && typeof request.voice_profile === 'object') {
      const profile = request.voice_profile as VoiceProfile;
      if (profile.settings) {
        settings.stability = profile.settings.stability ?? 0.5;
        settings.similarity_boost = profile.settings.similarity_boost ?? 0.75;
        settings.style = profile.settings.style;
        settings.use_speaker_boost = profile.settings.use_speaker_boost;
      }
    }

    body.voice_settings = settings;

    // Add pronunciation settings if available
    if (request.speed !== undefined) {
      body.speed = request.speed;
    }

    return body;
  }

  /**
   * Map ElevenLabs voice to VoiceProfile
   */
  private mapVoiceProfile(voice: ElevenLabsVoice): VoiceProfile {
    return {
      id: voice.voice_id,
      name: voice.name,
      provider: TTSProvider.ELEVENLABS,
      voice_id: voice.voice_id,
      language: 'en', // ElevenLabs voices are multilingual
      description: voice.description,
      preview_url: voice.preview_url,
      is_cloned: voice.fine_tuning?.verification_status === 'verified',
      is_bilingual: true,
    };
  }

  /**
   * Get audio format from request
   */
  private getAudioFormat(format?: AudioFormat): AudioFormat {
    return format ?? AudioFormat.MP3;
  }

  /**
   * Get sample rate for quality level
   */
  private getSampleRate(quality?: AudioQuality): number {
    switch (quality) {
      case AudioQuality.LOW:
        return 8000;
      case AudioQuality.MEDIUM:
        return 16000;
      case AudioQuality.HIGH:
        return 24000;
      case AudioQuality.ULTRA:
        return 48000;
      default:
        return 24000;
    }
  }

  /**
   * Get channel count for quality level
   */
  private getChannelCount(quality?: AudioQuality): number {
    return quality === AudioQuality.ULTRA ? 2 : 1;
  }

  /**
   * Estimate audio duration from buffer size
   */
  private estimateAudioDuration(buffer: ArrayBuffer): number {
    // MP3 at ~128kbps average: ~16KB per second
    const bytesPerSecond = 16000;
    return buffer.byteLength / bytesPerSecond;
  }

  /**
   * Calculate cost for TTS request
   */
  private calculateCost(charCount: number, byteLength: number): number {
    // ElevenLabs pricing as of 2024:
    // $0.30 per 1,000 characters
    // $1.00 per 1MB of generated audio
    const charsCost = (charCount / 1000) * 0.30;
    const mbCost = (byteLength / (1024 * 1024)) * 1.00;
    return charsCost + mbCost;
  }

  /**
   * Handle API error response
   */
  private async handleErrorResponse(response: Response): Promise<never> {
    let errorMessage = `HTTP ${response.status}: ${response.statusText}`;

    try {
      const errorData = await response.json();
      if (errorData.detail?.message) {
        errorMessage = errorData.detail.message;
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

    throw new AudioWorkerError(errorCode, errorMessage, TTSProvider.ELEVENLABS);
  }

  /**
   * Make HTTP request with timeout
   */
  private async makeRequest(
    url: string,
    options: RequestInit
  ): Promise<Response> {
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
          AudioErrorCode.NETWORK_ERROR,
          'Request timeout',
          TTSProvider.ELEVENLABS,
          error
        );
      }

      throw new AudioWorkerError(
        AudioErrorCode.NETWORK_ERROR,
        'Network request failed',
        TTSProvider.ELEVENLABS,
        error as Error
      );
    }
  }

  // ============================================================
  // Validation
  // ============================================================

  /**
   * Validate API key
   */
  async validateApiKey(): Promise<boolean> {
    try {
      await this.getVoices();
      return true;
    } catch (error) {
      if (error instanceof AudioWorkerError) {
        return error.code !== AudioErrorCode.AUTHENTICATION_FAILED;
      }
      return false;
    }
  }

  /**
   * Get user info and quota
   */
  async getUserInfo(): Promise<{
    tier: string;
    character_count: number;
    character_limit: number;
    can_extend_character_limit: boolean;
    allowed_to_extend_character_limit: boolean;
  }> {
    const url = `${this.apiUrl}/user/subscription`;

    const response = await this.makeRequest(url, {
      method: 'GET',
      headers: {
        'xi-api-key': this.apiKey,
      },
    });

    if (!response.ok) {
      await this.handleErrorResponse(response);
    }

    return await response.json();
  }
}

// ============================================================
// Factory Function
// ============================================================

/**
 * Create ElevenLabs client from environment
 */
export function createElevenLabsClient(env: AudioWorkerEnv): ElevenLabsClient | null {
  const apiKey = env.ELEVENLABS_API_KEY;

  if (!apiKey) {
    return null;
  }

  return new ElevenLabsClient({
    apiKey,
    apiUrl: env.ELEVENLABS_API_URL,
    timeout: 30000,
  });
}

export { ElevenLabsConfig };
