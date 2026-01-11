/**
 * Whisper Client - Speech-to-Text Provider
 *
 * Integrates with OpenAI Whisper API for speech recognition:
 * - High accuracy transcription
 * - Multi-language support
 * - Timestamp generation
 * - Speaker diarization (via extensions)
 *
 * Also supports local Whisper models via API proxy
 *
 * Reference: https://platform.openai.com/docs/guides/speech-to-text
 */

import {
  STTProvider,
  STTRequest,
  STTResponse,
  STTMetadata,
  TranscriptSegment,
  SpeakerInfo,
  AudioFormat,
  AudioWorkerError,
  AudioErrorCode,
  AudioWorkerEnv,
} from './types.js';

// ============================================================
// API Configuration
// ============================================================

const DEFAULT_OPENAI_API_URL = 'https://api.openai.com/v1';
const DEFAULT_LOCAL_WHISPER_URL = 'http://localhost:9000'; // whisper.cpp server

interface WhisperConfig {
  apiKey?: string;
  apiUrl?: string;
  model?: string;
  timeout?: number;
}

// ============================================================
// Whisper API Types
// ============================================================

interface OpenAITranscriptionResponse {
  text: string;
  task: string;
  language: string;
  duration: number;
  words?: Array<{
    word: string;
    start: number;
    end: number;
  }>;
  segments?: Array<{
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

interface LocalWhisperResponse {
  text: string;
  language: string;
  duration: number;
  segments?: TranscriptSegment[];
}

// ============================================================
// Whisper Client Class
// ============================================================

export class WhisperClient {
  private apiKey?: string;
  private apiUrl: string;
  private localUrl: string;
  private model: string;
  private timeout: number;

  constructor(config: WhisperConfig = {}) {
    this.apiKey = config.apiKey;
    this.apiUrl = config.apiUrl ?? DEFAULT_OPENAI_API_URL;
    this.localUrl = DEFAULT_LOCAL_WHISPER_URL;
    this.model = config.model ?? 'whisper-1';
    this.timeout = config.timeout ?? 60000; // Longer timeout for audio processing
  }

  // ============================================================
  // STT Operations
  // ============================================================

  /**
   * Transcribe audio to text using OpenAI Whisper
   */
  async transcribe(request: STTRequest): Promise<STTResponse> {
    const startTime = Date.now();

    // Determine which provider to use
    const provider = request.provider ?? STTProvider.WHISPER_OPENAI;

    if (provider === STTProvider.WHISPER_LOCAL) {
      return await this.transcribeLocal(request, startTime);
    }

    return await this.transcribeOpenAI(request, startTime);
  }

  /**
   * Transcribe using OpenAI API
   */
  private async transcribeOpenAI(
    request: STTRequest,
    startTime: number
  ): Promise<STTResponse> {
    if (!this.apiKey) {
      throw new AudioWorkerError(
        'OpenAI API key not configured',
        AudioErrorCode.AUTHENTICATION_FAILED,
        STTProvider.WHISPER_OPENAI
      );
    }

    // Validate request
    if (!request.audio) {
      throw new AudioWorkerError(
        'No audio data provided',
        AudioErrorCode.INVALID_REQUEST,
        STTProvider.WHISPER_OPENAI
      );
    }

    // Prepare audio data
    let audioBlob: Blob;

    if (typeof request.audio === 'string') {
      // Base64 encoded
      const base64 = request.audio.split(',')[1] || request.audio;
      const binaryString = atob(base64);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      audioBlob = new Blob([bytes], { type: 'audio/wav' });
    } else if (request.audio instanceof ArrayBuffer) {
      audioBlob = new Blob([request.audio], { type: 'audio/wav' });
    } else {
      throw new AudioWorkerError(
        'Invalid audio format',
        AudioErrorCode.UNSUPPORTED_FORMAT,
        STTProvider.WHISPER_OPENAI
      );
    }

    // Create form data
    const formData = new FormData();
    formData.append('file', audioBlob, 'audio.wav');
    formData.append('model', this.model);

    // Add optional parameters
    if (request.language) {
      formData.append('language', request.language);
    }

    if (request.enable_timestamps) {
      formData.append('timestamp_granularities[]', 'word');
    }

    if (request.prompt_hint) {
      formData.append('prompt', request.prompt_hint);
    }

    // Add vocabulary for better accuracy
    if (request.vocabulary && request.vocabulary.length > 0) {
      // OpenAI doesn't support vocabulary directly, but we can use prompt
      formData.append('prompt', request.vocabulary.join(', '));
    }

    // Make API request
    const url = `${this.apiUrl}/audio/transcriptions`;

    const response = await this.makeRequest(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
      },
      body: formData,
    });

    if (!response.ok) {
      await this.handleErrorResponse(response);
    }

    const data = await response.json() as OpenAITranscriptionResponse;

    // Build response
    return this.buildSTTResponse(data, STTProvider.WHISPER_OPENAI, startTime, request);
  }

  /**
   * Transcribe using local Whisper server
   */
  private async transcribeLocal(
    request: STTRequest,
    startTime: number
  ): Promise<STTResponse> {
    // Prepare audio data
    let audioBuffer: ArrayBuffer;

    if (typeof request.audio === 'string') {
      const base64 = request.audio.split(',')[1] || request.audio;
      const binaryString = atob(base64);
      audioBuffer = new ArrayBuffer(binaryString.length);
      const view = new Uint8Array(audioBuffer);
      for (let i = 0; i < binaryString.length; i++) {
        view[i] = binaryString.charCodeAt(i);
      }
    } else if (request.audio instanceof ArrayBuffer) {
      audioBuffer = request.audio;
    } else {
      throw new AudioWorkerError(
        'Invalid audio format',
        AudioErrorCode.UNSUPPORTED_FORMAT,
        STTProvider.WHISPER_LOCAL
      );
    }

    // Create form data
    const formData = new FormData();
    const audioBlob = new Blob([audioBuffer], { type: 'audio/wav' });
    formData.append('audio', audioBlob, 'audio.wav');

    // Add parameters
    const params = new URLSearchParams();
    if (request.language) {
      params.append('language', request.language);
    }
    if (request.enable_timestamps) {
      params.append('timestamps', 'true');
    }
    if (request.model) {
      params.append('model', request.model);
    }

    // Make request to local server
    const url = `${this.localUrl}/inference?${params.toString()}`;

    const response = await this.makeRequest(url, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      await this.handleErrorResponse(response);
    }

    const data = await response.json() as LocalWhisperResponse;

    // Convert to standard format
    const openaiFormat: OpenAITranscriptionResponse = {
      text: data.text,
      task: 'transcribe',
      language: data.language,
      duration: data.duration,
      segments: data.segments?.map(s => ({
        id: 0,
        seek: 0,
        start: s.start ?? 0,
        end: s.end ?? 0,
        text: s.text ?? '',
        tokens: [],
        temperature: 0,
        avg_logprob: 0,
        compression_ratio: 0,
        no_speech_prob: 0,
      })),
    };

    return this.buildSTTResponse(openaiFormat, STTProvider.WHISPER_LOCAL, startTime, request);
  }

  /**
   * Build STT response from API data
   */
  private buildSTTResponse(
    data: OpenAITranscriptionResponse,
    provider: STTProvider,
    startTime: number,
    request: STTRequest
  ): STTResponse {
    // Estimate duration
    const duration = data.duration || this.estimateDuration(request.audio);

    // Calculate cost
    const costUsd = provider === STTProvider.WHISPER_OPENAI
      ? (duration / 60) * 0.006 // $0.006 per minute
      : 0; // Local is free

    // Build word timings if available
    const wordTimings = data.words?.map(w => ({
      word: w.word,
      start_time: w.start,
      end_time: w.end,
    }));

    // Build segments if available
    const segments = data.segments?.map(s => ({
      id: s.id,
      seek: s.seek,
      start: s.start,
      end: s.end,
      text: s.text,
      tokens: s.tokens,
      temperature: s.temperature,
      avg_logprob: s.avg_logprob,
      compression_ratio: s.compression_ratio,
      no_speech_prob: s.no_speech_prob,
    }));

    // Estimate confidence (Whisper doesn't provide this directly)
    const confidence = 0.95;

    const metadata: STTMetadata = {
      provider,
      model: this.model,
      processing_time_ms: Date.now() - startTime,
      estimated_cost_usd: costUsd,
      word_timings: wordTimings,
      segments,
    };

    return {
      text: data.text,
      language: data.language,
      confidence,
      duration_seconds: duration,
      metadata,
    };
  }

  // ============================================================
  // Translation (Speech Translation)
  // ============================================================

  /**
   * Translate audio to English text
   */
  async translate(request: STTRequest): Promise<STTResponse> {
    if (!this.apiKey) {
      throw new AudioWorkerError(
        'OpenAI API key not configured',
        AudioErrorCode.AUTHENTICATION_FAILED,
        STTProvider.WHISPER_OPENAI
      );
    }

    const startTime = Date.now();

    // Prepare audio
    let audioBlob: Blob;
    if (typeof request.audio === 'string') {
      const base64 = request.audio.split(',')[1] || request.audio;
      const binaryString = atob(base64);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      audioBlob = new Blob([bytes], { type: 'audio/wav' });
    } else if (request.audio instanceof ArrayBuffer) {
      audioBlob = new Blob([request.audio], { type: 'audio/wav' });
    } else {
      throw new AudioWorkerError(
        'Invalid audio format',
        AudioErrorCode.UNSUPPORTED_FORMAT,
        STTProvider.WHISPER_OPENAI
      );
    }

    const formData = new FormData();
    formData.append('file', audioBlob, 'audio.wav');
    formData.append('model', this.model);
    formData.append('task', 'translate');

    const url = `${this.apiUrl}/audio/translations`;

    const response = await this.makeRequest(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
      },
      body: formData,
    });

    if (!response.ok) {
      await this.handleErrorResponse(response);
    }

    const data = await response.json() as OpenAITranscriptionResponse;

    return this.buildSTTResponse(data, STTProvider.WHISPER_OPENAI, startTime, request);
  }

  // ============================================================
  // Helper Methods
  // ============================================================

  /**
   * Estimate audio duration
   */
  private estimateDuration(audio: ArrayBuffer | string): number {
    let byteLength = 0;

    if (typeof audio === 'string') {
      // Base64
      const base64 = audio.split(',')[1] || audio;
      byteLength = Math.floor(base64.length * 0.75);
    } else {
      byteLength = audio.byteLength;
    }

    // Assume 16kHz mono WAV
    return byteLength / 32000;
  }

  /**
   * Handle API error response
   */
  private async handleErrorResponse(response: Response): Promise<never> {
    let errorMessage = `HTTP ${response.status}: ${response.statusText}`;

    try {
      const errorData = await response.json();
      if (errorData.error?.message) {
        errorMessage = errorData.error.message;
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
    } else if (response.status === 413) {
      errorCode = AudioErrorCode.AUDIO_TOO_LONG;
      errorMessage = 'Audio file too large. Maximum 25MB for OpenAI Whisper API.';
    }

    throw new AudioWorkerError(errorMessage, errorCode);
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
          'Request timeout',
          AudioErrorCode.NETWORK_ERROR,
          undefined,
          error
        );
      }

      throw new AudioWorkerError(
        'Network request failed',
        AudioErrorCode.NETWORK_ERROR,
        undefined,
        error as Error
      );
    }
  }

  // ============================================================
  // Validation
  // ============================================================

  /**
   * Check if local Whisper server is available
   */
  async checkLocalServer(): Promise<boolean> {
    try {
      const response = await fetch(`${this.localUrl}/health`, {
        signal: AbortSignal.timeout(2000),
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  /**
   * Get available models (for local server)
   */
  async getAvailableModels(): Promise<string[]> {
    try {
      const response = await fetch(`${this.localUrl}/models`, {
        signal: AbortSignal.timeout(5000),
      });
      if (response.ok) {
        const data = await response.json();
        return data.models || [];
      }
    } catch {
      // Ignore
    }
    return [];
  }
}

// ============================================================
// Factory Function
// ============================================================

/**
 * Create Whisper client from environment
 */
export function createWhisperClient(env: AudioWorkerEnv): WhisperClient {
  return new WhisperClient({
    apiKey: env.OPENAI_API_KEY,
    apiUrl: env.OPENAI_API_URL,
    model: 'whisper-1',
    timeout: 60000,
  });
}

// ============================================================
// Speaker Diarization (Extended Feature)
// ============================================================

/**
 * Add speaker diarization to transcription
 * Note: This requires additional processing (e.g., pyannote.audio)
 */
export async function addSpeakerDiarization(
  transcription: STTResponse,
  numSpeakers?: number
): Promise<STTResponse> {
  // This is a placeholder for diarization functionality
  // In production, this would call a diarization service

  if (!transcription.metadata.segments || transcription.metadata.segments.length === 0) {
    return transcription;
  }

  // Simple alternating speaker assignment as fallback
  const speakers: SpeakerInfo[] = [
    { id: 'SPEAKER_0', label: 'SPEAKER_1', confidence: 0.8, segments: [] },
    { id: 'SPEAKER_1', label: 'SPEAKER_2', confidence: 0.8, segments: [] },
  ];

  transcription.metadata.segments.forEach((segment, index) => {
    const speakerIndex = index % numSpeakers! || 2;
    segment.speaker = speakers[speakerIndex].label;
    speakers[speakerIndex].segments.push(segment.id);
  });

  transcription.metadata.speakers = speakers;

  return transcription;
}

// ============================================================
// Audio Preprocessing
// ============================================================

/**
 * Convert audio to format suitable for Whisper
 * Whisper expects: WAV, MP3, MP4, M4A, OGG, WEBM (16kHz+ recommended)
 */
export async function prepareAudioForWhisper(
  audio: ArrayBuffer | string,
  targetFormat: AudioFormat = AudioFormat.WAV
): Promise<ArrayBuffer> {
  // In production, this would use ffmpeg.wasm or similar
  // For now, return as-is

  if (typeof audio === 'string') {
    const base64 = audio.split(',')[1] || audio;
    const binaryString = atob(base64);
    const buffer = new ArrayBuffer(binaryString.length);
    const view = new Uint8Array(buffer);
    for (let i = 0; i < binaryString.length; i++) {
      view[i] = binaryString.charCodeAt(i);
    }
    return buffer;
  }

  return audio;
}

/**
 * Validate audio file for Whisper processing
 */
export function validateAudioForWhisper(
  audio: ArrayBuffer | string
): { valid: boolean; error?: string } {
  let byteLength = 0;

  if (typeof audio === 'string') {
    if (!audio.startsWith('data:audio/')) {
      return { valid: false, error: 'Invalid audio data URL' };
    }
    const base64 = audio.split(',')[1] || audio;
    byteLength = Math.floor(base64.length * 0.75);
  } else {
    byteLength = audio.byteLength;
  }

  // OpenAI Whisper has a 25MB limit
  const maxSize = 25 * 1024 * 1024;
  if (byteLength > maxSize) {
    return {
      valid: false,
      error: `Audio file too large (${Math.round(byteLength / 1024 / 1024)}MB). Maximum 25MB allowed.`,
    };
  }

  // Minimum size check (at least 0.1 seconds at 16kHz)
  const minSize = 3200;
  if (byteLength < minSize) {
    return {
      valid: false,
      error: 'Audio file too short. Minimum 0.1 seconds required.',
    };
  }

  return { valid: true };
}
