/**
 * Coqui TTS Client - Open Source Fallback
 *
 * Coqui TTS provides an open-source text-to-speech solution:
 * - Self-hosted (no API costs)
 * - Multiple language support
 * - Voice cloning capabilities
 * - Fine-tuning options
 *
 * This client connects to a self-hosted Coqui TTS server
 * or uses a cloud-hosted Coqui instance.
 *
 * Reference: https://github.com/coqui-ai/TTS
 */

import {
  TTSProvider,
  TTSRequest,
  TTSResponse,
  TTSMetadata,
  VoiceProfile,
  AudioQuality,
  AudioFormat,
  AudioWorkerError,
  AudioErrorCode,
  AudioWorkerEnv,
} from './types.js';

// ============================================================
// API Configuration
// ============================================================

const DEFAULT_API_URL = 'http://localhost:5002/api';

interface CoquiConfig {
  apiUrl?: string;
  timeout?: number;
  model?: string;
  language?: string;
}

// ============================================================
// Coqui API Types
// ============================================================

interface CoquiModelInfo {
  model_name: string;
  language: string;
  model_type: string;
  speaker_id_manager?: {
    speakers: string[];
    embedding_dim: number;
  };
}

interface CoquiTTSResponse {
  audio: ArrayBuffer;
  rate: number;
}

interface CoquiSpeakerList {
  speakers: string[];
}

// ============================================================
// Coqui TTS Client Class
// ============================================================

export class CoquiClient {
  private apiUrl: string;
  private timeout: number;
  private defaultModel: string;
  private defaultLanguage: string;

  constructor(config: CoquiConfig = {}) {
    this.apiUrl = config.apiUrl ?? DEFAULT_API_URL;
    this.timeout = config.timeout ?? 30000;
    this.defaultModel = config.model ?? 'tts_models/en/ljspeech/tacotron';
    this.defaultLanguage = config.language ?? 'en';
  }

  // ============================================================
  // TTS Operations
  // ============================================================

  /**
   * Generate speech from text
   */
  async textToSpeech(request: TTSRequest): Promise<TTSResponse> {
    const startTime = Date.now();

    // Validate request
    if (!request.text || request.text.trim().length === 0) {
      throw new AudioWorkerError(
        AudioErrorCode.INVALID_REQUEST,
        'Text cannot be empty',
        TTSProvider.COQUI
      );
    }

    // Build request parameters
    const params = new URLSearchParams({
      text: request.text,
    });

    // Add model selection
    let model = this.defaultModel;
    let speaker_idx = undefined;

    if (typeof request.voice_profile === 'object') {
      const profile = request.voice_profile as VoiceProfile;
      if (profile.voice_id && profile.voice_id !== 'default') {
        // Voice ID might be model name or speaker name
        if (profile.voice_id.includes('/')) {
          model = profile.voice_id;
        } else {
          speaker_idx = profile.voice_id;
        }
      }
      if (profile.language) {
        // Update language based on voice
      }
    }

    params.append('model_name', model);

    if (speaker_idx) {
      params.append('speaker_idx', speaker_idx);
    }

    // Add style/speed parameters
    if (request.speed !== undefined && request.speed !== 1.0) {
      params.append('speed', request.speed.toString());
    }

    // Make API request
    const url = `${this.apiUrl}/tts?${params.toString()}`;

    const response = await this.makeRequest(url, {
      method: 'GET',
    });

    if (!response.ok) {
      await this.handleErrorResponse(response);
    }

    // Parse response - Coqui returns WAV audio
    const arrayBuffer = await response.arrayBuffer();

    // Get sample rate from response or default
    const sampleRate = this.extractSampleRate(response) || this.getSampleRate(request.quality);

    // Calculate duration
    const duration = this.estimateAudioDuration(arrayBuffer, sampleRate);

    // Build metadata
    const metadata: TTSMetadata = {
      provider: TTSProvider.COQUI,
      voice_id: speaker_idx || model,
      model: model,
      text_length: request.text.length,
      processing_time_ms: Date.now() - startTime,
      estimated_cost_usd: 0, // Self-hosted = free
    };

    return {
      audio: arrayBuffer,
      format: AudioFormat.WAV,
      duration_seconds: duration,
      sample_rate: sampleRate,
      channels: 1, // Coqui outputs mono
      metadata,
    };
  }

  // ============================================================
  // Model and Speaker Management
  // ============================================================

  /**
   * Get available models
   */
  async getAvailableModels(): Promise<CoquiModelInfo[]> {
    const url = `${this.apiUrl}/models`;

    const response = await this.makeRequest(url, {
      method: 'GET',
    });

    if (!response.ok) {
      await this.handleErrorResponse(response);
    }

    return await response.json() as CoquiModelInfo[];
  }

  /**
   * Get available speakers for a model
   */
  async getSpeakers(model?: string): Promise<string[]> {
    const params = new URLSearchParams();
    if (model) {
      params.append('model_name', model);
    }

    const url = `${this.apiUrl}/speakers?${params.toString()}`;

    const response = await this.makeRequest(url, {
      method: 'GET',
    });

    if (!response.ok) {
      // Some models don't support multiple speakers
      if (response.status === 400 || response.status === 404) {
        return ['default'];
      }
      await this.handleErrorResponse(response);
    }

    const data = await response.json() as CoquiSpeakerList;
    return data.speakers || ['default'];
  }

  /**
   * Get voice profiles (mapped from speakers)
   */
  async getVoiceProfiles(model?: string): Promise<VoiceProfile[]> {
    const speakers = await this.getSpeakers(model);
    const modelName = model || this.defaultModel;

    return speakers.map((speaker, index) => ({
      id: `${modelName}:${speaker}`,
      name: speaker === 'default' ? 'Default Voice' : `Speaker ${index + 1}`,
      provider: TTSProvider.COQUI,
      voice_id: speaker,
      language: this.defaultLanguage,
      description: `Coqui TTS voice from model ${modelName}`,
      is_bilingual: false,
    }));
  }

  // ============================================================
  // Voice Cloning (Coqui XTTS v2)
  // ============================================================

  /**
   * Clone a voice using Coqui XTTS
   * Note: This requires the XTTS model to be installed
   */
  async cloneVoice(
    name: string,
    audioSamples: string[],
    language: string = 'en'
  ): Promise<VoiceProfile> {
    // Coqui supports voice cloning through XTTS v2
    // This is a simplified implementation

    const formData = new FormData();
    formData.append('name', name);
    formData.append('language', language);

    // Add audio samples
    for (let i = 0; i < audioSamples.length; i++) {
      const sampleUrl = audioSamples[i];
      let audioData: ArrayBuffer;

      if (sampleUrl.startsWith('http://') || sampleUrl.startsWith('https://')) {
        const response = await fetch(sampleUrl);
        audioData = await response.arrayBuffer();
      } else if (sampleUrl.startsWith('data:')) {
        const base64 = sampleUrl.split(',')[1] || sampleUrl;
        const binaryString = atob(base64);
        audioData = new ArrayBuffer(binaryString.length);
        const view = new Uint8Array(audioData);
        for (let j = 0; j < binaryString.length; j++) {
          view[j] = binaryString.charCodeAt(j);
        }
      } else {
        throw new AudioWorkerError(
          AudioErrorCode.INVALID_REQUEST,
          'Invalid audio sample format',
          TTSProvider.COQUI
        );
      }

      const blob = new Blob([audioData], { type: 'audio/wav' });
      formData.append('audio', blob, `sample_${i}.wav`);
    }

    const url = `${this.apiUrl}/clone_voice`;

    const response = await this.makeRequest(url, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      await this.handleErrorResponse(response);
    }

    const result = await response.json();

    return {
      id: result.voice_id || name,
      name: name,
      provider: TTSProvider.COQUI,
      voice_id: result.speaker_id || name,
      language: language,
      description: `Cloned voice: ${name}`,
      is_cloned: true,
    };
  }

  // ============================================================
  // Helper Methods
  // ============================================================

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
        return 22050;
      case AudioQuality.ULTRA:
        return 44100;
      default:
        return 22050;
    }
  }

  /**
   * Extract sample rate from response headers
   */
  private extractSampleRate(response: Response): number | null {
    // Coqui may include sample rate in headers
    const rateHeader = response.headers.get('X-Sample-Rate');
    if (rateHeader) {
      return parseInt(rateHeader, 10);
    }

    // Try to parse from WAV header if available
    return null;
  }

  /**
   * Estimate audio duration from buffer size
   */
  private estimateAudioDuration(buffer: ArrayBuffer, sampleRate: number): number {
    // WAV format: 16-bit PCM = 2 bytes per sample
    const bytesPerSecond = sampleRate * 2;
    return buffer.byteLength / bytesPerSecond;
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

    if (response.status === 404) {
      errorCode = AudioErrorCode.INVALID_REQUEST;
      errorMessage = 'Model or speaker not found. Ensure Coqui TTS server is running with the correct model.';
    } else if (response.status === 500) {
      errorCode = AudioErrorCode.PROCESSING_ERROR;
      errorMessage = 'Coqui TTS processing error. The server may be overloaded or the model may be incompatible.';
    }

    throw new AudioWorkerError(
      errorMessage,
      errorCode,
      TTSProvider.COQUI
    );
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
          'Request timeout - Coqui TTS server may be slow or unresponsive',
          AudioErrorCode.NETWORK_ERROR,
          TTSProvider.COQUI,
          error
        );
      }

      throw new AudioWorkerError(
        'Failed to connect to Coqui TTS server. Ensure the server is running at ' + this.apiUrl,
        AudioErrorCode.NETWORK_ERROR,
        TTSProvider.COQUI,
        error as Error
      );
    }
  }

  // ============================================================
  // Health Check
  // ============================================================

  /**
   * Check if Coqui TTS server is available
   */
  async healthCheck(): Promise<boolean> {
    try {
      const url = `${this.apiUrl}/health`;
      const response = await fetch(url, {
        method: 'GET',
        signal: AbortSignal.timeout(5000),
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  /**
   * Get server status and loaded models
   */
  async getServerStatus(): Promise<{
    status: string;
    models_loaded: string[];
    ready: boolean;
  }> {
    try {
      const url = `${this.apiUrl}/status`;
      const response = await this.makeRequest(url, {
        method: 'GET',
      });

      if (!response.ok) {
        return {
          status: 'error',
          models_loaded: [],
          ready: false,
        };
      }

      return await response.json();
    } catch {
      return {
        status: 'unreachable',
        models_loaded: [],
        ready: false,
      };
    }
  }
}

// ============================================================
// Factory Function
// ============================================================

/**
 * Create Coqui TTS client from environment
 */
export function createCoquiClient(env: AudioWorkerEnv): CoquiClient | null {
  const coquiUrl = env.COQUI_TTS_URL;
  const coquiEnabled = env.ENABLE_COQUI_TTS !== 'false';

  if (!coquiEnabled) {
    return null;
  }

  return new CoquiClient({
    apiUrl: coquiUrl,
    timeout: 30000,
  });
}

// ============================================================
// Standalone Mode (Browser/Web Worker)
// ============================================================

/**
 * Create a client for browser-based TTS using Web Speech API
 * as a fallback when no server is available
 */
export class WebSpeechClient {
  private synth: SpeechSynthesis | null = null;
  private voices: SpeechSynthesisVoice[] = [];

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.synth = window.speechSynthesis;
      this.loadVoices();
    }
  }

  private loadVoices(): void {
    if (!this.synth) return;

    // Load voices
    this.voices = this.synth.getVoices();

    // Handle async voice loading (Chrome)
    if (speechSynthesis.onvoiceschanged !== undefined) {
      speechSynthesis.onvoiceschanged = () => {
        this.voices = this.synth?.getVoices() || [];
      };
    }
  }

  async getVoices(): Promise<VoiceProfile[]> {
    if (!this.synth) {
      return [];
    }

    // Wait for voices to load if needed
    if (this.voices.length === 0) {
      await new Promise(resolve => setTimeout(resolve, 100));
      this.voices = this.synth.getVoices();
    }

    return this.voices.map((voice, index) => ({
      id: `webspeech_${index}`,
      name: voice.name,
      provider: TTSProvider.LOCAL,
      voice_id: voice.name,
      language: voice.lang,
      description: `Local voice: ${voice.name}`,
      is_bilingual: false,
    }));
  }

  async speak(request: TTSRequest): Promise<TTSResponse> {
    if (!this.synth) {
      throw new AudioWorkerError(
        'Web Speech API not available',
        AudioErrorCode.PROVIDER_ERROR,
        TTSProvider.LOCAL
      );
    }

    return new Promise((resolve, reject) => {
      const utterance = new SpeechSynthesisUtterance(request.text);

      // Select voice
      if (typeof request.voice_profile === 'object') {
        const profile = request.voice_profile as VoiceProfile;
        const voice = this.voices.find(v => v.name === profile.voice_id);
        if (voice) {
          utterance.voice = voice;
        }
      }

      // Set properties
      utterance.rate = request.speed || 1.0;
      utterance.pitch = 1.0; // Web Speech API pitch is 0-2
      utterance.volume = 1.0;

      // Handle completion
      utterance.onend = () => {
        const duration = utterance.pitch; // Approximate duration tracking

        resolve({
          audio: new ArrayBuffer(0), // Web Speech doesn't return audio data
          format: AudioFormat.MP3,
          duration_seconds: duration,
          sample_rate: 22050,
          channels: 1,
          metadata: {
            provider: TTSProvider.LOCAL,
            voice_id: utterance.voice?.name || 'default',
            model: 'web_speech_api',
            text_length: request.text.length,
            processing_time_ms: 0,
            estimated_cost_usd: 0,
          },
        });
      };

      utterance.onerror = (event) => {
        reject(new AudioWorkerError(
          `Web Speech error: ${event.error}`,
          AudioErrorCode.PROCESSING_ERROR,
          TTSProvider.LOCAL
        ));
      };

      this.synth!.speak(utterance);
    });
  }

  cancel(): void {
    this.synth?.cancel();
  }
}

/**
 * Create Web Speech client for browser environments
 */
export function createWebSpeechClient(): WebSpeechClient | null {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    return new WebSpeechClient();
  }
  return null;
}
