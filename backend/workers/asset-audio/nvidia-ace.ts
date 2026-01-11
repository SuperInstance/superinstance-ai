/**
 * NVIDIA ACE Integration - Audio2Face and Lip Sync
 *
 * Integrates with NVIDIA ACE (Avatar Cloud Engine) for:
 * - Audio2Face: Generate facial animations from audio
 * - Lip sync data generation for Godot characters
 * - Emotional expression analysis
 * - Real-time facial animation
 *
 * Reference: https://developer.nvidia.com/ace
 */

import {
  ACEAudio2FaceRequest,
  ACEAudio2FaceResponse,
  ACEEmotionFrame,
  ACEMetadata,
  BlendShapeFrame,
  LipSyncRequest,
  LipSyncResponse,
  LipSyncMetadata,
  TTSProvider,
  AudioWorkerError,
  AudioErrorCode,
  AudioWorkerEnv,
} from './types.js';

// ============================================================
// API Configuration
// ============================================================

const DEFAULT_ACE_API_URL = 'https://api.nvcf.nvidia.com/v2/nvcf/pexec/functions';

// ARKit blend shape names (standard for facial animation)
const ARKIT_BLENDSHAPES = [
  'eyeBlinkLeft', 'eyeBlinkRight', 'eyeSquintLeft', 'eyeSquintRight',
  'eyeWideLeft', 'eyeWideRight', 'eyeLookDownLeft', 'eyeLookDownRight',
  'eyeLookUpLeft', 'eyeLookUpRight', 'eyeLookInLeft', 'eyeLookInRight',
  'eyeLookOutLeft', 'eyeLookOutRight',
  'browDownLeft', 'browDownRight', 'browInnerUp', 'browOuterUpLeft',
  'browOuterUpRight',
  'cheekPuff', 'cheekSquintLeft', 'cheekSquintRight',
  'jawOpen', 'jawForward', 'jawLeft', 'jawRight',
  'mouthClose', 'mouthFunnel', 'mouthPucker', 'mouthLeft', 'mouthRight',
  'mouthSmileLeft', 'mouthSmileRight', 'mouthFrownLeft', 'mouthFrownRight',
  'mouthDimpleLeft', 'mouthDimpleRight', 'mouthStretchLeft', 'mouthStretchRight',
  'mouthRollLower', 'mouthRollUpper', 'mouthShrugLower', 'mouthShrugUpper',
  'mouthPressLeft', 'mouthPressRight', 'mouthLowerDownLeft', 'mouthLowerDownRight',
  'mouthUpperUpLeft', 'mouthUpperUpRight',
  'noseSneerLeft', 'noseSneerRight', 'tongueOut',
  'headRoll', 'headPitch', 'headYaw',
] as const;

// Viseme definitions (standard speech animation)
const VISEME_MAPPING: Record<string, string> = {
  'a': 'v_sil', 'b': 'v_pp', 'c': 'v_ff', 'd': 'v_th',
  'e': 'v_aa', 'f': 'v_dd', 'g': 'v_kk', 'h': 'v_ch',
  'i': 'v_ii', 'j': 'v_ss', 'k': 'v_nn', 'l': 'v_rr',
  'm': 'v_ah', 'n': 'v_ee', 'o': 'v_oh', 'p': 'v_ou',
  'q': 'v_sil', 'r': 'v_ss', 's': 'v_tt', 't': 'v_yy',
  'u': 'v_ah', 'v': 'v_oo', 'w': 'v_gg', 'x': 'v_bb',
  'y': 'v_mm', 'z': 'v_pp',
};

// ============================================================
// NVIDIA ACE Client Class
// ============================================================

interface NVIDIAACEConfig {
  apiKey: string;
  apiUrl?: string;
  functionId?: string; // NCF function ID for Audio2Face
  timeout?: number;
  enableGPU?: boolean;
}

export class NVIDIAACEClient {
  private apiKey: string;
  private apiUrl: string;
  private functionId?: string;
  private timeout: number;
  private enableGPU: boolean;

  constructor(config: NVIDIAACEConfig) {
    this.apiKey = config.apiKey;
    this.apiUrl = config.apiUrl ?? DEFAULT_ACE_API_URL;
    this.functionId = config.functionId;
    this.timeout = config.timeout ?? 60000; // Longer timeout for ACE
    this.enableGPU = config.enableGPU ?? false;
  }

  // ============================================================
  // Audio2Face Operations
  // ============================================================

  /**
   * Generate facial animation from audio
   */
  async audioToFace(request: ACEAudio2FaceRequest): Promise<ACEAudio2FaceResponse> {
    const startTime = Date.now();

    // Prepare audio data
    let audioData: ArrayBuffer;
    if (typeof request.audio_data === 'string') {
      // Base64 encoded
      const base64 = request.audio_data.split(',')[1] || request.audio_data;
      const binaryString = atob(base64);
      audioData = new ArrayBuffer(binaryString.length);
      const view = new Uint8Array(audioData);
      for (let i = 0; i < binaryString.length; i++) {
        view[i] = binaryString.charCodeAt(i);
      }
    } else {
      audioData = request.audio_data;
    }

    try {
      // Try using ACE API if function ID is available
      if (this.functionId) {
        return await this.callACEFunction(audioData, request, startTime);
      }

      // Otherwise, use local lip sync generation
      return await this.generateLocalLipSync(audioData, request, startTime);
    } catch (error) {
      // Fallback to local generation on error
      return await this.generateLocalLipSync(audioData, request, startTime);
    }
  }

  /**
   * Call NVIDIA ACE NCF function
   */
  private async callACEFunction(
    audioData: ArrayBuffer,
    request: ACEAudio2FaceRequest,
    startTime: number
  ): Promise<ACEAudio2FaceResponse> {
    const url = `${this.apiUrl}/${this.functionId}`;

    // Prepare request payload
    const payload = {
      audio_data: this.arrayBufferToBase64(audioData),
      character: request.character || 'default',
      enable_emotions: request.enable_emotions ?? true,
      emotion_override: request.emotion_override,
      output_format: 'arkit', // ARKit blend shapes
      fps: 60,
    };

    // Make API request
    const response = await this.makeRequest(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      await this.handleErrorResponse(response);
    }

    const data = await response.json();

    // Parse blend shapes from response
    const blendshapes = this.parseBlendShapes(data.blendshapes || data.data);

    // Parse emotions if available
    const emotions = data.emotions ? this.parseEmotions(data.emotions) : undefined;

    const metadata: ACEMetadata = {
      model_version: data.model_version || 'ace-1.0',
      character: request.character || 'default',
      fps: data.fps || 60,
      processing_time_ms: Date.now() - startTime,
      gpu_used: this.enableGPU,
    };

    return {
      blendshapes,
      emotions,
      metadata,
    };
  }

  /**
   * Generate lip sync data locally (fallback)
   */
  private async generateLocalLipSync(
    audioData: ArrayBuffer,
    request: ACEAudio2FaceRequest,
    startTime: number
  ): Promise<ACEAudio2FaceResponse> {
    // Use audio analysis to generate basic viseme data
    const visemeFrames = await this.analyzeAudioForVisemes(audioData);

    // Convert visemes to blend shapes
    const blendshapes = this.visemesToBlendShapes(visemeFrames);

    // Generate basic emotion data if requested
    const emotions = request.enable_emotions
      ? this.generateBasicEmotions(audioData, visemeFrames)
      : undefined;

    const metadata: ACEMetadata = {
      model_version: 'local-fallback-1.0',
      character: request.character || 'default',
      fps: 30,
      processing_time_ms: Date.now() - startTime,
      gpu_used: false,
    };

    return {
      blendshapes,
      emotions,
      metadata,
    };
  }

  // ============================================================
  // Lip Sync for Godot
  // ============================================================

  /**
   * Generate lip sync data for Godot character
   */
  async generateLipSync(request: LipSyncRequest): Promise<LipSyncResponse> {
    const startTime = Date.now();
    const fps = request.fps || 30;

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

    // Calculate audio duration
    const duration = this.estimateDuration(audioData);

    // Generate viseme frames
    const visemeFrames = await this.analyzeAudioForVisemes(audioData);

    // Generate blend shape frames if requested
    const blendshapes = request.generate_blendshapes
      ? this.visemesToBlendShapes(visemeFrames)
      : undefined;

    const metadata: LipSyncMetadata = {
      duration_seconds: duration,
      fps,
      blendshape_count: blendshapes?.length ?? 0,
      viseme_count: visemeFrames.length,
      provider: 'nvidia_ace',
      processing_time_ms: Date.now() - startTime,
    };

    return {
      blendshapes,
      visemes: request.generate_visemes !== false ? visemeFrames : undefined,
      metadata,
    };
  }

  // ============================================================
  // Audio Analysis
  // ============================================================

  /**
   * Analyze audio to extract viseme data
   */
  private async analyzeAudioForVisemes(audioData: ArrayBuffer): Promise<Array<{ time: number; viseme: string; weight: number }>> {
    const duration = this.estimateDuration(audioData);
    const frameCount = Math.floor(duration * 30); // 30 FPS
    const frames: Array<{ time: number; viseme: string; weight: number }> = [];

    // Simple phoneme estimation based on audio features
    // In production, this would use proper speech recognition
    const audioView = new Int16Array(audioData);

    for (let i = 0; i < frameCount; i++) {
      const time = (i / frameCount) * duration;
      const sampleIndex = Math.floor((i / frameCount) * audioView.length);

      // Calculate energy in this frame
      let energy = 0;
      const windowSize = 1000;
      for (let j = 0; j < windowSize && sampleIndex + j < audioView.length; j++) {
        energy += Math.abs(audioView[sampleIndex + j]);
      }
      energy /= windowSize;

      // Map energy to mouth openness
      let viseme = 'v_sil';
      let weight = 0;

      if (energy > 5000) {
        // Active speech
        const visemes = ['v_aa', 'v_oh', 'v_ii', 'v_ee', 'v_oo', 'v_ff'];
        viseme = visemes[i % visemes.length];
        weight = Math.min(1, energy / 20000);
      }

      frames.push({ time, viseme, weight });
    }

    return frames;
  }

  /**
   * Convert visemes to ARKit blend shapes
   */
  private visemesToBlendShapes(
    visemes: Array<{ time: number; viseme: string; weight: number }>
  ): BlendShapeFrame[] {
    const frames: BlendShapeFrame[] = [];

    for (const v of visemes) {
      const shapes: Record<string, number> = {};

      // Initialize all blend shapes to 0
      for (const bs of ARKIT_BLENDSHAPES) {
        shapes[bs] = 0;
      }

      // Set jaw opening based on viseme weight
      shapes.jawOpen = v.weight * 0.5;

      // Set mouth shapes based on viseme
      switch (v.viseme) {
        case 'v_aa':
        case 'v_ah':
          shapes.mouthStretchLeft = v.weight * 0.8;
          shapes.mouthStretchRight = v.weight * 0.8;
          break;
        case 'v_oh':
        case 'v_ou':
          shapes.mouthFunnel = v.weight * 0.7;
          shapes.mouthPucker = v.weight * 0.6;
          break;
        case 'v_ii':
        case 'v_ee':
          shapes.mouthLeft = v.weight * 0.3;
          shapes.mouthRight = v.weight * 0.3;
          break;
        case 'v_ff':
          shapes.mouthUpperUpLeft = v.weight * 0.2;
          shapes.mouthUpperUpRight = v.weight * 0.2;
          shapes.mouthLowerDownLeft = v.weight * 0.1;
          shapes.mouthLowerDownRight = v.weight * 0.1;
          break;
        case 'v_pp':
        case 'v_bb':
        case 'v_mm':
          shapes.mouthClose = v.weight * 0.9;
          break;
      }

      // Add eye blinking for realism
      if (Math.random() < 0.02) {
        shapes.eyeBlinkLeft = 0.5 + Math.random() * 0.5;
        shapes.eyeBlinkRight = 0.5 + Math.random() * 0.5;
      }

      frames.push({
        time: v.time,
        shapes,
      });
    }

    return frames;
  }

  /**
   * Generate basic emotion data
   */
  private generateBasicEmotions(
    audioData: ArrayBuffer,
    visemes: Array<{ time: number; viseme: string; weight: number }>
  ): ACEEmotionFrame[] {
    const frames: ACEEmotionFrame[] = [];

    // Analyze audio for energy/pitch changes to infer emotions
    const audioView = new Int16Array(audioData);

    for (const v of visemes) {
      const emotions: Record<string, number> = {
        neutral: 0.5,
        happy: 0,
        sad: 0,
        angry: 0,
        surprised: 0,
        fearful: 0,
        disgusted: 0,
      };

      // Simple emotion inference based on speech patterns
      if (v.weight > 0.7) {
        // High energy - excitement or anger
        emotions.happy = 0.4 + Math.random() * 0.2;
        emotions.surprised = Math.random() * 0.3;
        emotions.neutral = 0.2;
      } else if (v.weight < 0.3) {
        // Low energy - calm or sad
        emotions.neutral = 0.6;
        emotions.sad = Math.random() * 0.2;
      }

      frames.push({
        time: v.time,
        emotions,
      });
    }

    return frames;
  }

  // ============================================================
  // Helper Methods
// ============================================================

  /**
   * Parse blend shapes from API response
   */
  private parseBlendShapes(data: unknown): BlendShapeFrame[] {
    const frames: BlendShapeFrame[] = [];

    if (!Array.isArray(data)) return frames;

    for (const frame of data) {
      if (typeof frame === 'object' && frame !== null) {
        const f = frame as Record<string, unknown>;
        frames.push({
          time: (f.time as number) ?? 0,
          shapes: (f.shapes as Record<string, number>) ?? {},
        });
      }
    }

    return frames;
  }

  /**
   * Parse emotions from API response
   */
  private parseEmotions(data: unknown): ACEEmotionFrame[] {
    const frames: ACEEmotionFrame[] = [];

    if (!Array.isArray(data)) return frames;

    for (const frame of data) {
      if (typeof frame === 'object' && frame !== null) {
        const f = frame as Record<string, unknown>;
        frames.push({
          time: (f.time as number) ?? 0,
          emotions: (f.emotions as Record<string, number>) ?? {},
        });
      }
    }

    return frames;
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
    }

    throw new AudioWorkerError(errorMessage, errorCode, TTSProvider.NVIDIA_ACE);
  }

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
          TTSProvider.NVIDIA_ACE,
          error
        );
      }

      throw new AudioWorkerError(
        'Network request failed',
        AudioErrorCode.NETWORK_ERROR,
        TTSProvider.NVIDIA_ACE,
        error as Error
      );
    }
  }

  // ============================================================
  // Validation
  // ============================================================

  /**
   * Validate API key and connection
   */
  async validateConnection(): Promise<boolean> {
    try {
      // Try to get model info
      const url = `${this.apiUrl}/models`;
      const response = await this.makeRequest(url, {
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
   * Get available character presets
   */
  async getCharacterPresets(): Promise<string[]> {
    // In production, this would query ACE for available characters
    return [
      'default',
      'human_male',
      'human_female',
      'human_child',
      'fantasy_elf',
      'fantasy_dwarf',
      'scifi_robot',
      'cartoon',
    ];
  }
}

// ============================================================
// Factory Function
// ============================================================

/**
 * Create NVIDIA ACE client from environment
 */
export function createNVIDIAACEClient(env: AudioWorkerEnv): NVIDIAACEClient | null {
  const apiKey = env.NVIDIA_ACE_API_KEY;

  if (!apiKey) {
    return null;
  }

  return new NVIDIAACEClient({
    apiKey,
    apiUrl: env.NVIDIA_ACE_API_URL,
    functionId: env.NVIDIA_ACE_FUNCTION_ID,
    enableGPU: env.NVIDIA_ACE_ENABLE_GPU === 'true',
  });
}

// ============================================================
// Utilities for Godot Integration
// ============================================================

/**
 * Convert blend shape data to Godot-compatible JSON format
 */
export function blendShapesToGodot(frames: BlendShapeFrame[]): string {
  return JSON.stringify({
    version: '1.0',
    format: 'arkit',
    frames: frames.map(f => ({
      t: Math.round(f.time * 1000), // milliseconds
      s: Object.entries(f.shapes)
        .filter(([_, v]) => v > 0.01) // Only include significant values
        .map(([name, value]) => ({ n: name, v: Math.round(value * 1000) / 1000 })),
    })),
  });
}

/**
 * Convert viseme data to Godot animation resource
 */
export function visemesToGodotAnimation(
  visemes: Array<{ time: number; viseme: string; weight: number }>,
  fps: number = 30
): string {
  const tracks: Record<string, Array<{ time: number; value: number }>> = {};

  for (const v of visemes) {
    const key = `visemes/${v.viseme}`;
    if (!tracks[key]) {
      tracks[key] = [];
    }
    tracks[key].push({
      time: v.time,
      value: v.weight,
    });
  }

  return JSON.stringify({
    resource_type: 'Animation',
    meta: {
      fps,
      length: visemes[visemes.length - 1]?.time ?? 0,
    },
    tracks: Object.entries(tracks).map(([path, keys]) => ({
      path,
      type: 'value',
      keys,
    })),
  });
}
