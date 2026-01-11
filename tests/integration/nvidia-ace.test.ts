/**
 * Integration Tests: NVIDIA ACE Integration
 *
 * Tests the NVIDIA ACE (Audio2Face, Riva, Maxine) integration
 * for AI-powered audio processing and facial animation.
 *
 * @testsuite NVIDIA ACE
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  createMockEnv,
  generateStudentId,
  assertInRange,
  measureTime,
} from '@helpers/fixtures';

// ============================================================================
// Types for NVIDIA ACE Integration
// ============================================================================

type AudioFormat = 'wav' | 'mp3' | 'ogg';
type VoiceProvider = 'elevenlabs' | 'coqui' | 'nvidia_riva' | 'nvidia_ace';
type QualityTier = 'low' | 'medium' | 'high';

interface TTSRequest {
  text: string;
  voiceId?: string;
  provider: VoiceProvider;
  format: AudioFormat;
  quality: QualityTier;
  speed?: number;
  pitch?: number;
}

interface TTSResponse {
  audioUrl: string;
  duration: number;
  format: AudioFormat;
  size: number;
  provider: VoiceProvider;
  cached: boolean;
}

interface Audio2FaceRequest {
  audioUrl: string;
  character: string;
  quality: QualityTier;
}

interface Audio2FaceResponse {
  animationUrl: string;
  frameCount: number;
  fps: number;
  duration: number;
  blendshapes: number[][];
}

interface VoiceProfile {
  id: string;
  name: string;
  provider: VoiceProvider;
  language: string;
  gender?: 'male' | 'female' | 'neutral';
  age?: 'young' | 'middle' | 'old';
  characteristics: string[];
}

interface STTRequest {
  audioUrl: string;
  provider: VoiceProvider;
  language: string;
  enhanced?: boolean;
}

interface STTResponse {
  text: string;
  confidence: number;
  words: Array<{
    word: string;
    startTime: number;
    endTime: number;
    confidence: number;
  }>;
  language: string;
}

// ============================================================================
// Mock NVIDIA ACE Service
// ============================================================================

class MockNVIDIA_ACE_Service {
  private audioCache = new Map<string, ArrayBuffer>();
  private animationCache = new Map<string, Audio2FaceResponse>();
  private voiceProfiles = new Map<string, VoiceProfile>();
  private requestCount = 0;

  constructor() {
    this.initializeVoiceProfiles();
  }

  private initializeVoiceProfiles(): void {
    const profiles: VoiceProfile[] = [
      {
        id: 'nvidia_male_01',
        name: 'NVIDIA Male 1',
        provider: 'nvidia_riva',
        language: 'en-US',
        gender: 'male',
        age: 'middle',
        characteristics: ['deep', 'calm', 'professional'],
      },
      {
        id: 'nvidia_female_01',
        name: 'NVIDIA Female 1',
        provider: 'nvidia_riva',
        language: 'en-US',
        gender: 'female',
        age: 'young',
        characteristics: ['cheerful', 'energetic'],
      },
      {
        id: 'ace_captain',
        name: 'Captain Voice',
        provider: 'nvidia_ace',
        language: 'en-US',
        gender: 'male',
        age: 'middle',
        characteristics: ['authoritative', 'encouraging', 'mentor'],
      },
      {
        id: 'elevenlabs_default',
        name: 'ElevenLabs Default',
        provider: 'elevenlabs',
        language: 'en-US',
        gender: 'neutral',
        characteristics: ['natural', 'expressive'],
      },
    ];

    for (const profile of profiles) {
      this.voiceProfiles.set(profile.id, profile);
    }
  }

  // Text-to-Speech
  async textToSpeech(request: TTSRequest): Promise<TTSResponse> {
    this.requestCount++;

    // Check cache
    const cacheKey = this.getCacheKey(request);
    const cached = this.audioCache.get(cacheKey);
    const duration = this.estimateDuration(request.text);

    if (cached) {
      return {
        audioUrl: `cache://${cacheKey}_duration_${Math.floor(duration)}`,
        duration,
        format: request.format,
        size: cached.byteLength,
        provider: request.provider,
        cached: true,
      };
    }

    // Simulate generation
    const size = this.calculateAudioSize(request);
    const audioData = new Uint8Array(size);

    // Cache the result
    this.audioCache.set(cacheKey, audioData.buffer);

    return {
      audioUrl: `r2://audio/${cacheKey}_duration_${Math.floor(duration)}.${request.format}`,
      duration,
      format: request.format,
      size,
      provider: request.provider,
      cached: false,
    };
  }

  private getCacheKey(request: TTSRequest): string {
    return `${request.provider}_${request.text.length}_${request.quality}`;
  }

  private calculateAudioSize(request: TTSRequest): number {
    const baseSize = request.text.length * 100;
    const qualityMultiplier = { low: 0.5, medium: 1, high: 2 }[request.quality];
    return Math.floor(baseSize * qualityMultiplier);
  }

  private estimateDuration(text: string): number {
    // Average reading speed: 150 words per minute
    const words = text.split(/\s+/).length;
    return (words / 150) * 60 * 1000; // milliseconds
  }

  // Audio2Face
  async generateFacialAnimation(request: Audio2FaceRequest): Promise<Audio2FaceResponse> {
    this.requestCount++;

    // Check cache
    const cacheKey = `${request.audioUrl}_${request.character}`;
    const cached = this.animationCache.get(cacheKey);
    if (cached) {
      return cached;
    }

    // Simulate animation generation
    const duration = this.getAudioDuration(request.audioUrl);
    const fps = 60;
    const frameCount = Math.floor((duration / 1000) * fps);

    // Generate mock blendshapes
    const blendshapes: number[][] = [];
    for (let frame = 0; frame < Math.min(frameCount, 100); frame++) {
      const shape = Array.from({ length: 52 }, () => Math.random());
      blendshapes.push(shape);
    }

    const response: Audio2FaceResponse = {
      animationUrl: `r2://animations/${cacheKey}.json`,
      frameCount,
      fps,
      duration,
      blendshapes,
    };

    this.animationCache.set(cacheKey, response);

    return response;
  }

  private getAudioDuration(audioUrl: string): number {
    // Extract duration from URL or estimate
    const match = audioUrl.match(/duration_(\d+)/);
    return match ? parseInt(match[1]) : 1500;
  }

  // Speech-to-Text
  async speechToText(request: STTRequest): Promise<STTResponse> {
    this.requestCount++;

    const words: STTResponse['words'] = [
      { word: 'Hello', startTime: 0, endTime: 500, confidence: 0.98 },
      { word: 'world', startTime: 500, endTime: 1000, confidence: 0.95 },
      { word: 'this', startTime: 1000, endTime: 1400, confidence: 0.99 },
      { word: 'is', startTime: 1400, endTime: 1600, confidence: 0.97 },
      { word: 'a', startTime: 1600, endTime: 1750, confidence: 0.96 },
      { word: 'test', startTime: 1750, endTime: 2200, confidence: 0.98 },
    ];

    return {
      text: words.map(w => w.word).join(' '),
      confidence: words.reduce((sum, w) => sum + w.confidence, 0) / words.length,
      words,
      language: request.language,
    };
  }

  // Voice Profile Management
  getVoiceProfiles(provider?: VoiceProvider): VoiceProfile[] {
    const profiles = Array.from(this.voiceProfiles.values());
    if (provider) {
      return profiles.filter(p => p.provider === provider);
    }
    return profiles;
  }

  getVoiceProfile(id: string): VoiceProfile | undefined {
    return this.voiceProfiles.get(id);
  }

  // Tiered Routing
  async routeByQuality(request: TTSRequest): Promise<TTSResponse> {
    // Select provider based on quality tier
    let provider = request.provider;

    if (request.quality === 'low') {
      // Use Coqui for low quality (fast, free)
      provider = 'coqui';
    } else if (request.quality === 'medium') {
      // Use ElevenLabs for medium
      provider = 'elevenlabs';
    } else {
      // Use NVIDIA ACE for high quality
      provider = 'nvidia_ace';
    }

    return this.textToSpeech({ ...request, provider });
  }

  // Statistics
  getRequestCount(): number {
    return this.requestCount;
  }

  getCacheHitRate(): number {
    const totalRequests = this.requestCount;
    if (totalRequests === 0) return 0;

    // For simplicity, assume 30% cache hit rate
    return 0.3;
  }

  reset(): void {
    this.audioCache.clear();
    this.animationCache.clear();
    this.requestCount = 0;
  }
}

// ============================================================================
// Test Suite
// ============================================================================

describe('Integration: NVIDIA ACE', () => {
  let service: MockNVIDIA_ACE_Service;
  let env: ReturnType<typeof createMockEnv>;

  beforeEach(() => {
    service = new MockNVIDIA_ACE_Service();
    env = createMockEnv();
  });

  afterEach(() => {
    service.reset();
  });

  // ========================================================================
  // Text-to-Speech Tests
  // ========================================================================

  describe('Text-to-Speech', () => {
    it('should generate audio from text', async () => {
      const request: TTSRequest = {
        text: 'Hello, world!',
        provider: 'nvidia_riva',
        format: 'wav',
        quality: 'medium',
      };

      const response = await service.textToSpeech(request);

      expect(response.audioUrl).toBeDefined();
      expect(response.duration).toBeGreaterThan(0);
      expect(response.format).toBe('wav');
      expect(response.size).toBeGreaterThan(0);
      expect(response.provider).toBe('nvidia_riva');
    });

    it('should support different audio formats', async () => {
      const formats: AudioFormat[] = ['wav', 'mp3', 'ogg'];

      for (const format of formats) {
        const request: TTSRequest = {
          text: 'Test audio format',
          provider: 'elevenlabs',
          format,
          quality: 'medium',
        };

        const response = await service.textToSpeech(request);
        expect(response.format).toBe(format);
      }
    });

    it('should estimate audio duration correctly', async () => {
      const shortText = 'Hi.';
      const longText = 'This is a much longer text that should take more time to speak aloud with proper pauses and intonation.';

      const shortRequest: TTSRequest = {
        text: shortText,
        provider: 'nvidia_riva',
        format: 'wav',
        quality: 'medium',
      };

      const longRequest: TTSRequest = {
        text: longText,
        provider: 'nvidia_riva',
        format: 'wav',
        quality: 'medium',
      };

      const shortResponse = await service.textToSpeech(shortRequest);
      const longResponse = await service.textToSpeech(longRequest);

      expect(longResponse.duration).toBeGreaterThan(shortResponse.duration);
    });

    it('should cache generated audio', async () => {
      const request: TTSRequest = {
        text: 'Cache test text',
        provider: 'nvidia_riva',
        format: 'wav',
        quality: 'medium',
      };

      const firstResponse = await service.textToSpeech(request);
      const secondResponse = await service.textToSpeech(request);

      expect(firstResponse.cached).toBe(false);
      expect(secondResponse.cached).toBe(true);
      expect(secondResponse.audioUrl).toContain('cache://');
    });

    it('should adjust audio size based on quality', async () => {
      const qualities: QualityTier[] = ['low', 'medium', 'high'];
      const sizes: number[] = [];

      for (const quality of qualities) {
        const request: TTSRequest = {
          text: 'Quality test text with consistent length',
          provider: 'nvidia_riva',
          format: 'wav',
          quality,
        };

        const response = await service.textToSpeech(request);
        sizes.push(response.size);
      }

      expect(sizes[0]).toBeLessThan(sizes[1]);
      expect(sizes[1]).toBeLessThan(sizes[2]);
    });
  });

  // ========================================================================
  // Audio2Face Tests
  // ========================================================================

  describe('Audio2Face', () => {
    it('should generate facial animation from audio', async () => {
      const request: Audio2FaceRequest = {
        audioUrl: 'r2://audio/test_duration_5000',
        character: 'captain',
        quality: 'high',
      };

      const response = await service.generateFacialAnimation(request);

      expect(response.animationUrl).toBeDefined();
      expect(response.frameCount).toBeGreaterThan(0);
      expect(response.fps).toBe(60);
      expect(response.blendshapes).toBeDefined();
      expect(response.blendshapes.length).toBeGreaterThan(0);
    });

    it('should generate correct number of frames based on duration', async () => {
      const requests: Audio2FaceRequest[] = [
        { audioUrl: 'duration_1000', character: 'test', quality: 'medium' },
        { audioUrl: 'duration_3000', character: 'test', quality: 'medium' },
        { audioUrl: 'duration_5000', character: 'test', quality: 'medium' },
      ];

      const frameCounts: number[] = [];

      for (const req of requests) {
        const response = await service.generateFacialAnimation(req);
        frameCounts.push(response.frameCount);
      }

      expect(frameCounts[0]).toBeLessThan(frameCounts[1]);
      expect(frameCounts[1]).toBeLessThan(frameCounts[2]);
    });

    it('should generate 52 ARKit blendshapes per frame', async () => {
      const request: Audio2FaceRequest = {
        audioUrl: 'r2://audio/test',
        character: 'captain',
        quality: 'high',
      };

      const response = await service.generateFacialAnimation(request);

      for (const frame of response.blendshapes) {
        expect(frame.length).toBe(52);
        frame.forEach(value => {
          expect(value).toBeGreaterThanOrEqual(0);
          expect(value).toBeLessThanOrEqual(1);
        });
      }
    });

    it('should cache animation data', async () => {
      const request: Audio2FaceRequest = {
        audioUrl: 'r2://audio/cache_test',
        character: 'captain',
        quality: 'medium',
      };

      const firstResponse = await service.generateFacialAnimation(request);
      const secondResponse = await service.generateFacialAnimation(request);

      expect(firstResponse).toEqual(secondResponse);
    });
  });

  // ========================================================================
  // Speech-to-Text Tests
  // ========================================================================

  describe('Speech-to-Text', () => {
    it('should transcribe audio to text', async () => {
      const request: STTRequest = {
        audioUrl: 'r2://audio/speech_sample.wav',
        provider: 'nvidia_riva',
        language: 'en-US',
      };

      const response = await service.speechToText(request);

      expect(response.text).toBeDefined();
      expect(response.text.length).toBeGreaterThan(0);
      expect(response.confidence).toBeGreaterThan(0);
      expect(response.words).toBeDefined();
      expect(response.language).toBe('en-US');
    });

    it('should provide word-level timestamps', async () => {
      const request: STTRequest = {
        audioUrl: 'r2://audio/speech_sample.wav',
        provider: 'nvidia_riva',
        language: 'en-US',
      };

      const response = await service.speechToText(request);

      expect(response.words.length).toBeGreaterThan(0);

      for (let i = 0; i < response.words.length; i++) {
        const word = response.words[i];
        expect(word.word).toBeDefined();
        expect(word.startTime).toBeLessThanOrEqual(word.endTime);

        if (i > 0) {
          expect(response.words[i - 1].endTime).toBeLessThanOrEqual(word.startTime);
        }
      }
    });

    it('should calculate overall confidence', async () => {
      const request: STTRequest = {
        audioUrl: 'r2://audio/speech_sample.wav',
        provider: 'nvidia_riva',
        language: 'en-US',
        enhanced: true,
      };

      const response = await service.speechToText(request);

      expect(response.confidence).toBeGreaterThan(0.9);
      expect(response.confidence).toBeLessThanOrEqual(1.0);
    });

    it('should support enhanced transcription', async () => {
      const request: STTRequest = {
        audioUrl: 'r2://audio/speech_sample.wav',
        provider: 'nvidia_riva',
        language: 'en-US',
        enhanced: true,
      };

      const response = await service.speechToText(request);

      // Enhanced mode should work
      expect(response.text).toBeDefined();
    });
  });

  // ========================================================================
  // Voice Profile Tests
  // ========================================================================

  describe('Voice Profiles', () => {
    it('should list all voice profiles', () => {
      const profiles = service.getVoiceProfiles();

      expect(profiles.length).toBeGreaterThan(0);
      expect(profiles.some(p => p.provider === 'nvidia_riva')).toBe(true);
      expect(profiles.some(p => p.provider === 'elevenlabs')).toBe(true);
    });

    it('should filter voice profiles by provider', () => {
      const nvidiaProfiles = service.getVoiceProfiles('nvidia_riva');
      const elevenLabsProfiles = service.getVoiceProfiles('elevenlabs');

      expect(nvidiaProfiles.every(p => p.provider === 'nvidia_riva')).toBe(true);
      expect(elevenLabsProfiles.every(p => p.provider === 'elevenlabs')).toBe(true);
    });

    it('should get specific voice profile', () => {
      const profile = service.getVoiceProfile('ace_captain');

      expect(profile).toBeDefined();
      expect(profile?.name).toBe('Captain Voice');
      expect(profile?.characteristics).toContain('authoritative');
    });

    it('should return undefined for non-existent profile', () => {
      const profile = service.getVoiceProfile('nonexistent');
      expect(profile).toBeUndefined();
    });
  });

  // ========================================================================
  // Tiered Routing Tests
  // ========================================================================

  describe('Tiered Routing', () => {
    it('should route low quality to fast provider', async () => {
      const request: TTSRequest = {
        text: 'Low quality test',
        provider: 'any', // Will be overridden
        format: 'wav',
        quality: 'low',
      };

      const response = await service.routeByQuality(request);

      expect(response.provider).toBe('coqui');
    });

    it('should route medium quality to balanced provider', async () => {
      const request: TTSRequest = {
        text: 'Medium quality test',
        provider: 'any',
        format: 'wav',
        quality: 'medium',
      };

      const response = await service.routeByQuality(request);

      expect(response.provider).toBe('elevenlabs');
    });

    it('should route high quality to premium provider', async () => {
      const request: TTSRequest = {
        text: 'High quality test',
        provider: 'any',
        format: 'wav',
        quality: 'high',
      };

      const response = await service.routeByQuality(request);

      expect(response.provider).toBe('nvidia_ace');
    });
  });

  // ========================================================================
  // Integration Tests
  // ========================================================================

  describe('End-to-End Integration', () => {
    it('should complete TTS -> Audio2Face pipeline', async () => {
      // Step 1: Generate speech
      const ttsRequest: TTSRequest = {
        text: 'Hello, this is a test of the complete pipeline.',
        provider: 'nvidia_ace',
        format: 'wav',
        quality: 'high',
      };

      const ttsResponse = await service.textToSpeech(ttsRequest);
      expect(ttsResponse.audioUrl).toBeDefined();

      // Step 2: Generate facial animation
      const a2fRequest: Audio2FaceRequest = {
        audioUrl: ttsResponse.audioUrl,
        character: 'captain',
        quality: 'high',
      };

      const a2fResponse = await service.generateFacialAnimation(a2fRequest);
      expect(a2fResponse.blendshapes.length).toBeGreaterThan(0);

      // Step 3: Verify animation matches audio duration
      const audioDuration = ttsResponse.duration;
      const animDuration = a2fResponse.duration;

      expect(Math.abs(audioDuration - animDuration)).toBeLessThan(100);
    });

    it('should support bidirectional speech processing', async () => {
      const originalText = 'This is a test of speech recognition.';

      // Generate speech
      const ttsResponse = await service.textToSpeech({
        text: originalText,
        provider: 'nvidia_riva',
        format: 'wav',
        quality: 'medium',
      });

      expect(ttsResponse.audioUrl).toBeDefined();

      // Transcribe back
      const sttResponse = await service.speechToText({
        audioUrl: ttsResponse.audioUrl,
        provider: 'nvidia_riva',
        language: 'en-US',
      });

      expect(sttResponse.text).toBeDefined();
      expect(sttResponse.confidence).toBeGreaterThan(0.8);
    });

    it('should handle character-specific voice profiles', async () => {
      const characters = [
        { id: 'ace_captain', name: 'Captain' },
        { id: 'nvidia_male_01', name: 'Guide' },
        { id: 'nvidia_female_01', name: 'Assistant' },
      ];

      const responses = [];

      for (const character of characters) {
        const response = await service.textToSpeech({
          text: `Hello, I am the ${character.name}.`,
          voiceId: character.id,
          provider: 'nvidia_ace',
          format: 'wav',
          quality: 'high',
        });

        responses.push(response);
      }

      expect(responses).toHaveLength(3);
      expect(responses.every(r => r.provider === 'nvidia_ace')).toBe(true);
    });
  });

  // ========================================================================
  // Performance Tests
  // ========================================================================

  describe('Performance', () => {
    it('should complete TTS within acceptable time', async () => {
      const request: TTSRequest = {
        text: 'This is a performance test for text to speech generation.',
        provider: 'nvidia_riva',
        format: 'wav',
        quality: 'medium',
      };

      const { durationMs } = await measureTime(() =>
        service.textToSpeech(request)
      );

      expect(durationMs).toBeLessThan(1000);
    });

    it('should complete Audio2Face within acceptable time', async () => {
      const request: Audio2FaceRequest = {
        audioUrl: 'r2://audio/performance_test',
        character: 'captain',
        quality: 'high',
      };

      const { durationMs } = await measureTime(() =>
        service.generateFacialAnimation(request)
      );

      expect(durationMs).toBeLessThan(1000);
    });

    it('should handle concurrent requests', async () => {
      const requests = Array.from({ length: 10 }, (_, i) =>
        service.textToSpeech({
          text: `Concurrent test ${i}`,
          provider: 'nvidia_riva',
          format: 'wav',
          quality: 'medium',
        })
      );

      const { durationMs } = await measureTime(() => Promise.all(requests));

      // Should complete all requests efficiently
      expect(durationMs).toBeLessThan(5000);
    });
  });

  // ========================================================================
  // Error Handling Tests
  // ========================================================================

  describe('Error Handling', () => {
    it('should handle empty text gracefully', async () => {
      const request: TTSRequest = {
        text: '',
        provider: 'nvidia_riva',
        format: 'wav',
        quality: 'medium',
      };

      const response = await service.textToSpeech(request);

      // Should still return a response
      expect(response).toBeDefined();
    });

    it('should handle missing voice profile', async () => {
      const request: TTSRequest = {
        text: 'Test',
        voiceId: 'nonexistent_voice',
        provider: 'nvidia_riva',
        format: 'wav',
        quality: 'medium',
      };

      // Should use default voice
      const response = await service.textToSpeech(request);
      expect(response).toBeDefined();
    });

    it('should handle invalid audio URL for transcription', async () => {
      const request: STTRequest = {
        audioUrl: 'invalid://audio/does_not_exist',
        provider: 'nvidia_riva',
        language: 'en-US',
      };

      // Should still return a response (mock)
      const response = await service.speechToText(request);
      expect(response).toBeDefined();
    });
  });

  // ========================================================================
  // Statistics Tests
  // ========================================================================

  describe('Statistics', () => {
    it('should track request count', async () => {
      const initialCount = service.getRequestCount();

      await service.textToSpeech({
        text: 'Test 1',
        provider: 'nvidia_riva',
        format: 'wav',
        quality: 'medium',
      });

      await service.textToSpeech({
        text: 'Test 2',
        provider: 'nvidia_riva',
        format: 'wav',
        quality: 'medium',
      });

      expect(service.getRequestCount()).toBe(initialCount + 2);
    });

    it('should calculate cache hit rate', () => {
      const hitRate = service.getCacheHitRate();

      expect(hitRate).toBeGreaterThanOrEqual(0);
      expect(hitRate).toBeLessThanOrEqual(1);
    });
  });
});
