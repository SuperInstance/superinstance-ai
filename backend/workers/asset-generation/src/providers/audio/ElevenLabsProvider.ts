/**
 * ElevenLabs Audio Provider - Sound Effects and Voice Generation
 *
 * Text-to-Speech and sound effect generation for game audio.
 * Best for: Voice acting, sound effects, ambient sounds.
 *
 * Pricing: ~$0.30 per 1K characters (TTS)
 * Speed: ~500ms latency
 * Quality: Production quality
 *
 * @module providers/audio
 */

import type {
  AudioRequest,
  AudioAsset,
  AssetMetadata,
  Env,
  ProviderMetadata,
} from '../../types.js';
import {
  AssetType,
  AudioType,
  ErrorCode,
} from '../../types.js';

// ============================================================================
// Provider Metadata
// ============================================================================

export const ELEVENLABS_METADATA: ProviderMetadata = {
  id: 'elevenlabs',
  name: 'ElevenLabs',
  category: AssetType.AUDIO,
  enabled: true,
  priority: 5, // High priority for voice
  costInfo: {
    currency: 'USD',
    costPerGeneration: 0.0003, // Per character
    freeTierLimit: 10000, // characters
    freeTierUsed: 0,
  },
  performanceInfo: {
    averageLatency: 500, // 500ms
    reliability: 0.98,
    consecutiveFailures: 0,
  },
  capabilities: {
    supportsStyleTransfer: false,
    supportsBatch: true,
    supportsCustomModels: true,
    supportsEdit: false,
    supportsUpscale: false,
    maxResolution: 'N/A',
    supportedFormats: ['mp3', 'pcm', 'opus'],
  },
};

// ============================================================================
// ElevenLabs-Specific Types
// ============================================================================

interface ElevenLabsVoice {
  voice_id: string;
  name: string;
  category: string;
  description: string;
  labels: Record<string, string>;
  preview_url: string;
  available_for_tiers: string[];
}

interface ElevenLabsTTSRequest {
  text: string;
  model_id: string;
  voice_settings: {
    stability: number;
    similarity_boost: number;
    style: number;
    use_speaker_boost: boolean;
  };
  pronunciation_dictionary_locators?: Array<{
    pronunciation_dictionary_id: string;
    version_id: string;
  }>;
}

interface ElevenLabsSoundGenerationRequest {
  prompt: string;
  duration_seconds: number;
  prompt_influence: number;
  text?: string;
}

interface ElevenLabsSoundGenerationResponse {
  id: string;
  status: 'generating' | 'complete' | 'error';
  audio_url?: string;
  error?: string;
}

// ============================================================================
// Provider Implementation
// ============================================================================

export class ElevenLabsProvider {
  private env: Env;
  private apiKey: string;
  private baseUrl: string;

  constructor(env: Env) {
    this.env = env;
    this.apiKey = env.ELEVENLABS_API_KEY || '';
    this.baseUrl = 'https://api.elevenlabs.io/v1';
  }

  /**
   * Check if provider is configured and available
   */
  isAvailable(): boolean {
    return !!this.apiKey;
  }

  /**
   * Get provider metadata
   */
  getMetadata(): ProviderMetadata {
    return ELEVENLABS_METADATA;
  }

  /**
   * List available voices
   */
  async listVoices(): Promise<ElevenLabsVoice[]> {
    if (!this.isAvailable()) {
      throw new Error('ElevenLabs API key not configured');
    }

    const response = await fetch(`${this.baseUrl}/voices`, {
      headers: {
        'xi-api-key': this.apiKey,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to list voices: ${response.statusText}`);
    }

    const data = await response.json();
    return data.voices || [];
  }

  /**
   * Get voice by ID
   */
  async getVoice(voiceId: string): Promise<ElevenLabsVoice> {
    if (!this.isAvailable()) {
      throw new Error('ElevenLabs API key not configured');
    }

    const response = await fetch(`${this.baseUrl}/voices/${voiceId}`, {
      headers: {
        'xi-api-key': this.apiKey,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to get voice: ${response.statusText}`);
    }

    return await response.json();
  }

  /**
   * Generate audio from request
   */
  async generate(request: AudioRequest): Promise<AudioAsset> {
    if (!this.isAvailable()) {
      throw new Error('ElevenLabs API key not configured');
    }

    if (request.audioType === AudioType.VOICE) {
      return this.generateTTS(request);
    } else {
      return this.generateSoundEffect(request);
    }
  }

  /**
   * Generate text-to-speech
   */
  async generateTTS(request: AudioRequest): Promise<AudioAsset> {
    if (!this.isAvailable()) {
      throw new Error('ElevenLabs API key not configured');
    }

    const voiceId = request.voiceId || 'default';
    const ttsRequest: ElevenLabsTTSRequest = {
      text: request.prompt,
      model_id: 'eleven_multilingual_v2',
      voice_settings: {
        stability: 0.5,
        similarity_boost: 0.75,
        style: 0.0,
        use_speaker_boost: true,
      },
    };

    const response = await fetch(`${this.baseUrl}/text-to-speech/${voiceId}`, {
      method: 'POST',
      headers: {
        'xi-api-key': this.apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(ttsRequest),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: { message: response.statusText } }));
      throw new Error(`TTS generation failed: ${error.detail?.message || response.statusText}`);
    }

    const buffer = await response.arrayBuffer();

    // Calculate duration from byte length
    // MP3 at 128kbps: ~16KB per second
    const duration = buffer.byteLength / 16000;

    // Store in R2
    const r2Key = this.generateR2Key(request, 'tts');
    await this.env.ASSETS?.put(r2Key, buffer, {
      httpMetadata: {
        contentType: this.getContentType(request.format || 'mp3'),
      },
    });

    const metadata: AssetMetadata = {
      id: this.generateAssetId(),
      type: AssetType.AUDIO,
      provider: ELEVENLABS_METADATA.id,
      prompt: request.prompt,
      parameters: {
        audioType: request.audioType,
        voiceId,
        duration,
        format: request.format || 'mp3',
        mood: request.mood,
      },
      createdAt: Date.now(),
      r2Key,
      tags: this.generateTags(request),
    };

    return {
      id: metadata.id,
      url: this.generateUrl(r2Key),
      r2Key,
      format: request.format || 'mp3',
      duration,
      sizeBytes: buffer.byteLength,
      sampleRate: request.sampleRate || 44100,
      channels: 1,
      metadata,
    };
  }

  /**
   * Generate sound effect
   */
  async generateSoundEffect(request: AudioRequest): Promise<AudioAsset> {
    if (!this.isAvailable()) {
      throw new Error('ElevenLabs API key not configured');
    }

    const soundRequest: ElevenLabsSoundGenerationRequest = {
      prompt: request.prompt,
      duration_seconds: request.duration,
      prompt_influence: 0.3,
    };

    const response = await fetch(`${this.baseUrl}/sound-generation`, {
      method: 'POST',
      headers: {
        'xi-api-key': this.apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(soundRequest),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: { message: response.statusText } }));
      throw new Error(`Sound generation failed: ${error.detail?.message || response.statusText}`);
    }

    const data: ElevenLabsSoundGenerationResponse = await response.json();

    if (data.status === 'error') {
      throw new Error(data.error || 'Sound generation failed');
    }

    // Wait for generation if in progress
    let audioUrl = data.audio_url;
    if (data.status === 'generating' && data.id) {
      audioUrl = await this.pollSoundGeneration(data.id);
    }

    // Download the audio
    const audioResponse = await fetch(audioUrl!);
    const buffer = await audioResponse.arrayBuffer();

    // Store in R2
    const r2Key = this.generateR2Key(request, 'sfx');
    await this.env.ASSETS?.put(r2Key, buffer, {
      httpMetadata: {
        contentType: this.getContentType(request.format || 'mp3'),
      },
    });

    const metadata: AssetMetadata = {
      id: this.generateAssetId(),
      type: AssetType.AUDIO,
      provider: ELEVENLABS_METADATA.id,
      prompt: request.prompt,
      parameters: {
        audioType: request.audioType,
        duration: request.duration,
        format: request.format || 'mp3',
        mood: request.mood,
      },
      createdAt: Date.now(),
      r2Key,
      tags: this.generateTags(request),
    };

    return {
      id: metadata.id,
      url: this.generateUrl(r2Key),
      r2Key,
      format: request.format || 'mp3',
      duration: request.duration,
      sizeBytes: buffer.byteLength,
      sampleRate: request.sampleRate || 44100,
      channels: 2,
      metadata,
    };
  }

  /**
   * Generate ambient background audio
   */
  async generateAmbient(request: AudioRequest): Promise<AudioAsset> {
    const ambientRequest = {
      ...request,
      prompt: `${request.prompt}, ambient background, loopable, atmospheric`,
      audioType: AudioType.AMBIENT,
      loop: true,
    };

    return this.generateSoundEffect(ambientRequest);
  }

  /**
   * Generate music
   */
  async generateMusic(request: AudioRequest): Promise<AudioAsset> {
    const musicRequest = {
      ...request,
      prompt: this.enhanceMusicPrompt(request),
      audioType: AudioType.MUSIC,
    };

    return this.generateSoundEffect(musicRequest);
  }

  /**
   * Batch generate multiple TTS clips
   */
  async batchGenerateTTS(requests: Array<{ text: string; voiceId?: string }>): Promise<AudioAsset[]> {
    const assets: AudioAsset[] = [];

    for (const req of requests) {
      const audioRequest: AudioRequest = {
        assetType: 'audio' as any,
        prompt: req.text,
        audioType: AudioType.VOICE,
        duration: 0, // Will be calculated
        voiceId: req.voiceId,
        format: 'mp3',
      };

      try {
        const asset = await this.generateTTS(audioRequest);
        assets.push(asset);
      } catch (error) {
        console.error(`Failed to generate TTS for: ${req.text}`, error);
      }
    }

    return assets;
  }

  // ============================================================================
  // Private Helper Methods
// ============================================================================

  private enhanceMusicPrompt(request: AudioRequest): string {
    const parts = [request.prompt];

    if (request.mood) {
      parts.push(`${request.mood} mood`);
    }

    if (request.tempo) {
      const tempoDesc = request.tempo < 80 ? 'slow' : request.tempo < 120 ? 'moderate' : 'fast';
      parts.push(`${tempoDesc} tempo`);
    }

    if (request.key) {
      parts.push(`in ${request.key}`);
    }

    if (request.loop) {
      parts.push('loopable');
    }

    parts.push('game music');

    return parts.join(', ');
  }

  private async pollSoundGeneration(taskId: string, maxAttempts = 30): Promise<string> {
    for (let i = 0; i < maxAttempts; i++) {
      const response = await fetch(`${this.baseUrl}/sound-generation/${taskId}`, {
        headers: {
          'xi-api-key': this.apiKey,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to poll sound generation: ${response.statusText}`);
      }

      const data: ElevenLabsSoundGenerationResponse = await response.json();

      if (data.status === 'complete' && data.audio_url) {
        return data.audio_url;
      }

      if (data.status === 'error') {
        throw new Error(data.error || 'Sound generation failed');
      }

      // Wait 2 seconds before polling again
      await new Promise(resolve => setTimeout(resolve, 2000));
    }

    throw new Error('Sound generation timed out');
  }

  private getContentType(format: string): string {
    const contentTypes: Record<string, string> = {
      mp3: 'audio/mpeg',
      wav: 'audio/wav',
      ogg: 'audio/ogg',
      opus: 'audio/opus',
      pcm: 'audio/pcm',
    };
    return contentTypes[format] || 'audio/mpeg';
  }

  private generateR2Key(request: AudioRequest, type: string): string {
    const date = new Date();
    const timestamp = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
    const format = request.format || 'mp3';
    return `elevenlabs/${timestamp}/${request.audioType}/${type}/${this.generateAssetId()}.${format}`;
  }

  private generateUrl(r2Key: string): string {
    const cdnDomain = this.env.CDN_DOMAIN || '';
    return cdnDomain ? `https://${cdnDomain}/${r2Key}` : `/${r2Key}`;
  }

  private generateAssetId(): string {
    return `elevenlabs_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateTags(request: AudioRequest): string[] {
    const tags = ['audio', 'elevenlabs', request.audioType];

    if (request.mood) {
      tags.push(request.mood);
    }

    if (request.loop) {
      tags.push('loopable');
    }

    return tags;
  }
}

// ============================================================================
// Factory Function
// ============================================================================

export function createElevenLabsProvider(env: Env): ElevenLabsProvider {
  return new ElevenLabsProvider(env);
}
