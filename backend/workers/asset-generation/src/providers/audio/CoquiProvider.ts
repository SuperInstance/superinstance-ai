/**
 * Coqui TTS Provider - Text-to-Speech and Voice Cloning
 *
 * Open-source text-to-speech with voice cloning capabilities.
 * Best for: Character voices, narrative dialogue, custom voice creation.
 *
 * Pricing: Self-hosted or ~$0.05 per 1K characters (cloud)
 * Speed: ~200ms latency
 * Quality: Very good for character voices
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

export const COQUI_METADATA: ProviderMetadata = {
  id: 'coqui',
  name: 'Coqui TTS',
  category: AssetType.AUDIO,
  enabled: true,
  priority: 10,
  costInfo: {
    currency: 'USD',
    costPerGeneration: 0.0005, // Per character
    freeTierLimit: 50000, // characters
    freeTierUsed: 0,
  },
  performanceInfo: {
    averageLatency: 200, // 200ms
    reliability: 0.92,
    consecutiveFailures: 0,
  },
  capabilities: {
    supportsStyleTransfer: true,
    supportsBatch: true,
    supportsCustomModels: true,
    supportsEdit: false,
    supportsUpscale: false,
    maxResolution: 'N/A',
    supportedFormats: ['wav', 'mp3', 'flac'],
  },
};

// ============================================================================
// Coqui-Specific Types
// ============================================================================

interface CoquiVoice {
  voice_id: string;
  name: string;
  language: string;
  is_public: boolean;
  created_at: number;
}

interface CoquiTTSRequest {
  text: string;
  voice_id: string;
  language?: string;
  speed?: number;
  pitch?: number;
  volume?: number;
  emotion?: string;
}

interface CoquiTTSResponse {
  audio_url: string;
  duration: number;
  format: string;
  sample_rate: number;
}

interface CoquiVoiceCloneRequest {
  name: string;
  description?: string;
  audio_samples: string[]; // URLs to audio samples
  language?: string;
}

interface CoquiVoiceCloneResponse {
  voice_id: string;
  status: 'processing' | 'ready' | 'failed';
  estimated_time?: number;
}

interface CoquiEmotionOptions {
  emotion: 'neutral' | 'happy' | 'sad' | 'angry' | 'fearful' | 'disgusted' | 'surprised';
  strength: number; // 0-1
}

// ============================================================================
// Provider Implementation
// ============================================================================

export class CoquiProvider {
  private env: Env;
  private apiKey: string;
  private baseUrl: string;

  constructor(env: Env) {
    this.env = env;
    this.apiKey = env.COQUI_API_KEY || '';
    this.baseUrl = 'https://api.coqui.ai/v1';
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
    return COQUI_METADATA;
  }

  /**
   * List available voices
   */
  async listVoices(): Promise<CoquiVoice[]> {
    if (!this.isAvailable()) {
      throw new Error('Coqui API key not configured');
    }

    const response = await fetch(`${this.baseUrl}/voices`, {
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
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
  async getVoice(voiceId: string): Promise<CoquiVoice> {
    if (!this.isAvailable()) {
      throw new Error('Coqui API key not configured');
    }

    const response = await fetch(`${this.baseUrl}/voices/${voiceId}`, {
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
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
      throw new Error('Coqui API key not configured');
    }

    if (request.audioType === AudioType.VOICE) {
      return this.generateTTS(request);
    } else {
      throw new Error(`Audio type ${request.audioType} not supported by Coqui`);
    }
  }

  /**
   * Generate text-to-speech
   */
  async generateTTS(request: AudioRequest): Promise<AudioAsset> {
    if (!this.isAvailable()) {
      throw new Error('Coqui API key not configured');
    }

    const voiceId = request.voiceId || 'default';
    const coquiRequest: CoquiTTSRequest = {
      text: request.prompt,
      voice_id: voiceId,
      language: 'en',
      speed: this.getMoodSpeed(request.mood),
      pitch: this.getMoodPitch(request.mood),
      volume: 1.0,
      emotion: request.mood || 'neutral',
    };

    const response = await fetch(`${this.baseUrl}/tts`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(coquiRequest),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: response.statusText }));
      throw new Error(`Coqui TTS failed: ${error.message || response.statusText}`);
    }

    const data: CoquiTTSResponse = await response.json();

    // Download the audio
    const audioResponse = await fetch(data.audio_url);
    const buffer = await audioResponse.arrayBuffer();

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
      provider: COQUI_METADATA.id,
      prompt: request.prompt,
      parameters: {
        audioType: request.audioType,
        voiceId,
        duration: data.duration,
        format: request.format || 'mp3',
        mood: request.mood,
        emotion: coquiRequest.emotion,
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
      duration: data.duration,
      sizeBytes: buffer.byteLength,
      sampleRate: data.sample_rate || request.sampleRate || 44100,
      channels: 1,
      metadata,
    };
  }

  /**
   * Generate with emotion
   */
  async generateWithEmotion(
    request: AudioRequest,
    emotion: CoquiEmotionOptions
  ): Promise<AudioAsset> {
    const emotionRequest = {
      ...request,
      mood: emotion.emotion,
    };

    return this.generateTTS(emotionRequest);
  }

  /**
   * Clone a voice from audio samples
   */
  async cloneVoice(
    voiceName: string,
    audioSamples: string[],
    description?: string,
    language = 'en'
  ): Promise<string> {
    if (!this.isAvailable()) {
      throw new Error('Coqui API key not configured');
    }

    const cloneRequest: CoquiVoiceCloneRequest = {
      name: voiceName,
      description,
      audio_samples: audioSamples,
      language,
    };

    const response = await fetch(`${this.baseUrl}/voices/clone`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(cloneRequest),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: response.statusText }));
      throw new Error(`Voice clone failed: ${error.message || response.statusText}`);
    }

    const data: CoquiVoiceCloneResponse = await response.json();

    // Poll for completion if processing
    if (data.status === 'processing') {
      await this.pollVoiceCloning(data.voice_id);
    }

    return data.voice_id;
  }

  /**
   * Generate dialogue with conversational breaks
   */
  async generateDialogue(
    lines: Array<{ speaker: string; text: string; voiceId?: string }>,
    pauseDuration = 0.5
  ): Promise<AudioAsset[]> {
    const assets: AudioAsset[] = [];

    for (const line of lines) {
      const request: AudioRequest = {
        assetType: 'audio' as any,
        prompt: line.text,
        audioType: AudioType.VOICE,
        duration: 0,
        voiceId: line.voiceId,
        format: 'mp3',
      };

      try {
        const asset = await this.generateTTS(request);
        assets.push(asset);
      } catch (error) {
        console.error(`Failed to generate dialogue for ${line.speaker}:`, error);
      }
    }

    return assets;
  }

  /**
   * Generate character voice pack
   */
  async generateCharacterVoicePack(
    characterName: string,
    voiceId: string,
    phrases: string[]
  ): Promise<{
    voiceId: string;
    assets: AudioAsset[];
  }> {
    const assets: AudioAsset[] = [];

    for (const phrase of phrases) {
      const request: AudioRequest = {
        assetType: 'audio' as any,
        prompt: phrase,
        audioType: AudioType.VOICE,
        duration: 0,
        voiceId,
        format: 'mp3',
      };

      try {
        const asset = await this.generateTTS(request);
        assets.push(asset);
      } catch (error) {
        console.error(`Failed to generate phrase "${phrase}":`, error);
      }
    }

    return {
      voiceId,
      assets,
    };
  }

  /**
   * Generate ambient soundscape
   */
  async generateSoundscape(
    layers: Array<{
      sound: string;
      volume: number;
      loop: boolean;
    }>,
    duration: number
  ): Promise<AudioAsset[]> {
    // Coqui is primarily TTS, so we simulate soundscapes through
    // synthesized ambient sounds if available
    const assets: AudioAsset[] = [];

    for (const layer of layers) {
      const request: AudioRequest = {
        assetType: 'audio' as any,
        prompt: `ambient ${layer.sound} background`,
        audioType: AudioType.AMBIENT,
        duration,
        format: 'mp3',
      };

      try {
        const asset = await this.generate(request);
        assets.push(asset);
      } catch (error) {
        console.error(`Failed to generate soundscape layer:`, error);
      }
    }

    return assets;
  }

  // ============================================================================
  // Private Helper Methods
  // ============================================================================

  private getMoodSpeed(mood?: string): number {
    const speedMap: Record<string, number> = {
      happy: 1.1,
      sad: 0.9,
      angry: 1.2,
      fearful: 1.05,
      neutral: 1.0,
    };
    return speedMap[mood || 'neutral'] || 1.0;
  }

  private getMoodPitch(mood?: string): number {
    const pitchMap: Record<string, number> = {
      happy: 1.1,
      sad: 0.9,
      angry: 0.95,
      fearful: 1.15,
      neutral: 1.0,
    };
    return pitchMap[mood || 'neutral'] || 1.0;
  }

  private async pollVoiceCloning(voiceId: string, maxAttempts = 60): Promise<void> {
    for (let i = 0; i < maxAttempts; i++) {
      const response = await fetch(`${this.baseUrl}/voices/${voiceId}`, {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to poll voice cloning: ${response.statusText}`);
      }

      const voice: CoquiVoice = await response.json();

      // Voice is ready when it can be retrieved successfully
      if (voice.voice_id === voiceId) {
        return;
      }

      // Wait 2 seconds before polling again
      await new Promise(resolve => setTimeout(resolve, 2000));
    }

    throw new Error('Voice cloning timed out');
  }

  private getContentType(format: string): string {
    const contentTypes: Record<string, string> = {
      mp3: 'audio/mpeg',
      wav: 'audio/wav',
      flac: 'audio/flac',
      ogg: 'audio/ogg',
    };
    return contentTypes[format] || 'audio/mpeg';
  }

  private generateR2Key(request: AudioRequest, type: string): string {
    const date = new Date();
    const timestamp = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
    const format = request.format || 'mp3';
    return `coqui/${timestamp}/${request.audioType}/${type}/${this.generateAssetId()}.${format}`;
  }

  private generateUrl(r2Key: string): string {
    const cdnDomain = this.env.CDN_DOMAIN || '';
    return cdnDomain ? `https://${cdnDomain}/${r2Key}` : `/${r2Key}`;
  }

  private generateAssetId(): string {
    return `coqui_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateTags(request: AudioRequest): string[] {
    const tags = ['audio', 'coqui', 'tts', request.audioType];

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

export function createCoquiProvider(env: Env): CoquiProvider {
  return new CoquiProvider(env);
}
