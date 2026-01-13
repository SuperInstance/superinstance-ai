/**
 * NVIDIA Riva Provider - Audio/TTS Generation
 *
 * Enterprise-grade text-to-speech and audio generation using NVIDIA Riva.
 * Best for: High-quality voice acting, multilingual TTS, professional audio.
 *
 * Pricing: ~$0.002 per 1K characters
 * Speed: ~100ms latency
 * Quality: Enterprise production quality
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

export const RIVA_METADATA: ProviderMetadata = {
  id: 'nvidia_riva',
  name: 'NVIDIA Riva',
  category: AssetType.AUDIO,
  enabled: true,
  priority: 8,
  costInfo: {
    currency: 'USD',
    costPerGeneration: 0.0002, // Per character
    freeTierLimit: 100000, // characters
    freeTierUsed: 0,
  },
  performanceInfo: {
    averageLatency: 100, // 100ms
    reliability: 0.99,
    consecutiveFailures: 0,
  },
  capabilities: {
    supportsStyleTransfer: true,
    supportsBatch: true,
    supportsCustomModels: true,
    supportsEdit: false,
    supportsUpscale: false,
    maxResolution: 'N/A',
    supportedFormats: ['wav', 'mp3', 'opus', 'pcm'],
  },
};

// ============================================================================
// Riva-Specific Types
// ============================================================================

interface RivaVoice {
  voice_id: string;
  name: string;
  language: string;
  gender: 'male' | 'female' | 'neutral';
  age: 'young' | 'middle' | 'old';
  style: 'news' | 'conversational' | 'narration' | 'emotional';
  sample_rate: number;
}

interface RivaTTSRequest {
  text: string;
  voice_id: string;
  language_code: string;
  encoding: 'LINEAR_PCM' | 'MULAW' | 'ALAW' | 'OPUS';
  sample_rate: number;
  speaking_rate: number;
  pitch: number;
  volume: number;
  emotion?: 'neutral' | 'happy' | 'sad' | 'angry' | 'excited';
}

interface RivaTTSResponse {
  audio_url: string;
  duration: number;
  format: string;
  sample_rate: number;
  channels: number;
}

interface RivaSoundGenerationRequest {
  prompt: string;
  duration_seconds: number;
  sound_type: 'sfx' | 'ambient' | 'music';
  mood?: string;
  intensity?: number;
}

interface RivaSoundGenerationResponse {
  id: string;
  status: 'queued' | 'generating' | 'completed' | 'failed';
  audio_url?: string;
  error?: string;
}

// ============================================================================
// Provider Implementation
// ============================================================================

export class RivaProvider {
  private env: Env;
  private apiKey: string;
  private baseUrl: string;

  // Available voices cache
  private voicesCache: RivaVoice[] | null = null;

  constructor(env: Env) {
    this.env = env;
    this.apiKey = env.NVIDIA_API_KEY || '';
    this.baseUrl = 'https://api.nvidia.com/v1';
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
    return RIVA_METADATA;
  }

  /**
   * List available voices
   */
  async listVoices(): Promise<RivaVoice[]> {
    if (!this.isAvailable()) {
      throw new Error('NVIDIA API key not configured');
    }

    if (this.voicesCache) {
      return this.voicesCache;
    }

    const response = await fetch(`${this.baseUrl}/riva/tts/voices`, {
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to list voices: ${response.statusText}`);
    }

    const data = await response.json();
    this.voicesCache = data.voices || [];
    return this.voicesCache;
  }

  /**
   * Get voice by ID
   */
  async getVoice(voiceId: string): Promise<RivaVoice> {
    const voices = await this.listVoices();
    const voice = voices.find(v => v.voice_id === voiceId);

    if (!voice) {
      throw new Error(`Voice not found: ${voiceId}`);
    }

    return voice;
  }

  /**
   * Generate audio from request
   */
  async generate(request: AudioRequest): Promise<AudioAsset> {
    if (!this.isAvailable()) {
      throw new Error('NVIDIA API key not configured');
    }

    if (request.audioType === AudioType.VOICE) {
      return this.generateTTS(request);
    } else {
      return this.generateSound(request);
    }
  }

  /**
   * Generate text-to-speech
   */
  async generateTTS(request: AudioRequest): Promise<AudioAsset> {
    if (!this.isAvailable()) {
      throw new Error('NVIDIA API key not configured');
    }

    const voiceId = request.voiceId || 'riva_english_v1';
    const rivaRequest: RivaTTSRequest = {
      text: request.prompt,
      voice_id: voiceId,
      language_code: 'en-US',
      encoding: 'OPUS',
      sample_rate: request.sampleRate || 24000,
      speaking_rate: this.getMoodSpeakingRate(request.mood),
      pitch: this.getMoodPitch(request.mood),
      volume: 1.0,
      emotion: this.getMoodEmotion(request.mood),
    };

    const response = await fetch(`${this.baseUrl}/riva/tts/synthesize`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(rivaRequest),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: response.statusText }));
      throw new Error(`Riva TTS failed: ${error.message || response.statusText}`);
    }

    const data: RivaTTSResponse = await response.json();

    // Download the audio
    const audioResponse = await fetch(data.audio_url);
    const buffer = await audioResponse.arrayBuffer();

    // Store in R2
    const r2Key = this.generateR2Key(request, 'tts');
    await this.env.ASSETS?.put(r2Key, buffer, {
      httpMetadata: {
        contentType: this.getContentType(request.format || 'opus'),
      },
    });

    const metadata: AssetMetadata = {
      id: this.generateAssetId(),
      type: AssetType.AUDIO,
      provider: RIVA_METADATA.id,
      prompt: request.prompt,
      parameters: {
        audioType: request.audioType,
        voiceId,
        duration: data.duration,
        format: request.format || 'opus',
        mood: request.mood,
        emotion: rivaRequest.emotion,
      },
      createdAt: Date.now(),
      r2Key,
      tags: this.generateTags(request),
    };

    return {
      id: metadata.id,
      url: this.generateUrl(r2Key),
      r2Key,
      format: request.format || 'opus',
      duration: data.duration,
      sizeBytes: buffer.byteLength,
      sampleRate: data.sample_rate,
      channels: data.channels,
      metadata,
    };
  }

  /**
   * Generate sound effect or ambient audio
   */
  async generateSound(request: AudioRequest): Promise<AudioAsset> {
    if (!this.isAvailable()) {
      throw new Error('NVIDIA API key not configured');
    }

    const soundRequest: RivaSoundGenerationRequest = {
      prompt: request.prompt,
      duration_seconds: request.duration,
      sound_type: request.audioType === AudioType.AMBIENT ? 'ambient' : 'sfx',
      mood: request.mood,
      intensity: 0.7,
    };

    const response = await fetch(`${this.baseUrl}/riva/audio/generate`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(soundRequest),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: response.statusText }));
      throw new Error(`Sound generation failed: ${error.message || response.statusText}`);
    }

    const data: RivaSoundGenerationResponse = await response.json();

    if (data.status === 'failed') {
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
        contentType: this.getContentType(request.format || 'opus'),
      },
    });

    const metadata: AssetMetadata = {
      id: this.generateAssetId(),
      type: AssetType.AUDIO,
      provider: RIVA_METADATA.id,
      prompt: request.prompt,
      parameters: {
        audioType: request.audioType,
        duration: request.duration,
        format: request.format || 'opus',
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
      format: request.format || 'opus',
      duration: request.duration,
      sizeBytes: buffer.byteLength,
      sampleRate: request.sampleRate || 48000,
      channels: 2,
      metadata,
    };
  }

  /**
   * Batch generate TTS with different voices
   */
  async batchGenerateTTS(
    text: string,
    voiceIds: string[]
  ): Promise<AudioAsset[]> {
    const assets: AudioAsset[] = [];

    for (const voiceId of voiceIds) {
      const request: AudioRequest = {
        assetType: 'audio' as any,
        prompt: text,
        audioType: AudioType.VOICE,
        duration: 0, // Will be calculated
        voiceId,
        format: 'opus',
      };

      try {
        const asset = await this.generateTTS(request);
        assets.push(asset);
      } catch (error) {
        console.error(`Failed to generate TTS for voice ${voiceId}:`, error);
      }
    }

    return assets;
  }

  /**
   * Generate dialogue with multiple speakers
   */
  async generateDialogue(
    lines: Array<{ speaker: string; text: string; voiceId?: string; emotion?: string }>,
    pauseBetween = 0.3
  ): Promise<AudioAsset[]> {
    const assets: AudioAsset[] = [];

    for (const line of lines) {
      const request: AudioRequest = {
        assetType: 'audio' as any,
        prompt: line.text,
        audioType: AudioType.VOICE,
        duration: 0,
        voiceId: line.voiceId,
        format: 'opus',
      };

      if (line.emotion) {
        request.mood = line.emotion;
      }

      try {
        const asset = await this.generateTTS(request);
        assets.push(asset);
      } catch (error) {
        console.error(`Failed to generate dialogue for ${line.speaker}:`, error);
      }
    }

    return assets;
  }

  // ============================================================================
  // Private Helper Methods
  // ============================================================================

  private getMoodSpeakingRate(mood?: string): number {
    const rateMap: Record<string, number> = {
      excited: 1.15,
      happy: 1.1,
      angry: 1.2,
      sad: 0.85,
      neutral: 1.0,
      calm: 0.9,
    };
    return rateMap[mood || 'neutral'] || 1.0;
  }

  private getMoodPitch(mood?: string): number {
    const pitchMap: Record<string, number> = {
      excited: 1.1,
      happy: 1.05,
      angry: 0.95,
      sad: 0.85,
      neutral: 1.0,
      calm: 0.95,
    };
    return pitchMap[mood || 'neutral'] || 1.0;
  }

  private getMoodEmotion(mood?: string): 'neutral' | 'happy' | 'sad' | 'angry' | 'excited' {
    const emotionMap: Record<string, 'neutral' | 'happy' | 'sad' | 'angry' | 'excited'> = {
      excited: 'excited',
      happy: 'happy',
      angry: 'angry',
      sad: 'sad',
      calm: 'neutral',
      neutral: 'neutral',
    };
    return emotionMap[mood || 'neutral'] || 'neutral';
  }

  private async pollSoundGeneration(taskId: string, maxAttempts = 30): Promise<string> {
    for (let i = 0; i < maxAttempts; i++) {
      const response = await fetch(`${this.baseUrl}/riva/audio/tasks/${taskId}`, {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to poll sound generation: ${response.statusText}`);
      }

      const data: RivaSoundGenerationResponse = await response.json();

      if (data.status === 'completed' && data.audio_url) {
        return data.audio_url;
      }

      if (data.status === 'failed') {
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
    return contentTypes[format] || 'audio/opus';
  }

  private generateR2Key(request: AudioRequest, type: string): string {
    const date = new Date();
    const timestamp = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
    const format = request.format || 'opus';
    return `riva/${timestamp}/${request.audioType}/${type}/${this.generateAssetId()}.${format}`;
  }

  private generateUrl(r2Key: string): string {
    const cdnDomain = this.env.CDN_DOMAIN || '';
    return cdnDomain ? `https://${cdnDomain}/${r2Key}` : `/${r2Key}`;
  }

  private generateAssetId(): string {
    return `riva_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateTags(request: AudioRequest): string[] {
    const tags = ['audio', 'riva', 'nvidia', request.audioType];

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

export function createRivaProvider(env: Env): RivaProvider {
  return new RivaProvider(env);
}
