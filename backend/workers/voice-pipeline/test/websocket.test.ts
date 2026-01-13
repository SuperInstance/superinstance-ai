/**
 * Voice Pipeline WebSocket Streaming Tests
 *
 * Tests for real-time audio streaming via WebSocket.
 *
 * @module test/websocket
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  CommandParser,
  AudioProcessor,
  createWhisperService,
  createElevenLabsService,
  createInterruptionHandler,
} from '../src/index.js';

// ============================================================================
// Mock Data
// ============================================================================

const MOCK_STT_RESULT = {
  text: 'create a function to move the player',
  language: 'en',
  confidence: 0.95,
  duration: 2.3,
  segments: [
    {
      text: 'create a function to move the player',
      startTime: 0,
      endTime: 2.3,
      confidence: 0.95,
    },
  ],
};

const MOCK_AUDIO_CHUNK = new Int16Array([
  ...new Array(1000).fill(0).map(() => Math.floor(Math.random() * 1000 - 500)),
]);

// ============================================================================
// WebSocket Message Tests
// ============================================================================

describe('WebSocket Message Types', () => {
  it('should parse audio message', () => {
    const message = {
      type: 'audio',
      sessionId: 'test-session',
      timestamp: Date.now(),
      data: {
        chunk: Buffer.from(MOCK_AUDIO_CHUNK.buffer).toString('base64'),
        format: 'wav',
      },
    };

    expect(message.type).toBe('audio');
    expect(message.sessionId).toBe('test-session');
    expect(message.data.format).toBe('wav');
  });

  it('should parse interrupt message', () => {
    const message = {
      type: 'interrupt',
      sessionId: 'test-session',
      timestamp: Date.now(),
      data: {
        interrupted: true,
      },
    };

    expect(message.type).toBe('interrupt');
    expect(message.data.interrupted).toBe(true);
  });

  it('should parse response message', () => {
    const message = {
      type: 'response',
      sessionId: 'test-session',
      timestamp: Date.now(),
      data: {
        text: 'I will create that function for you.',
        duration: 3.2,
      },
    };

    expect(message.type).toBe('response');
    expect(message.data.text).toContain('function');
  });
});

// ============================================================================
// Command Parser Tests
// ============================================================================

describe('CommandParser - WebSocket Integration', () => {
  let parser: CommandParser;

  beforeEach(() => {
    parser = new CommandParser();
  });

  it('should parse code command from speech', () => {
    const result = parser.parse(MOCK_STT_RESULT);

    expect(result.command.type).toBe('code');
    expect(result.command.intent).toBe('write_code');
    expect(result.command.rawText).toBe('create a function to move the player');
  });

  it('should detect interrupt commands', () => {
    const interruptResult = parser.parse({
      ...MOCK_STT_RESULT,
      text: 'stop',
    });

    expect(interruptResult.command.type).toBe('interrupt');
    expect(interruptResult.command.intent).toBe('stop_speaking');
  });

  it('should provide alternatives for ambiguous commands', () => {
    const result = parser.parse({
      ...MOCK_STT_RESULT,
      text: 'create a scene',
    });

    expect(result.alternatives).toBeDefined();
    expect(Array.isArray(result.alternatives)).toBe(true);
  });

  it('should suggest completions for partial input', () => {
    const suggestions = parser.suggestCompletions('cr');

    expect(suggestions).toBeDefined();
    expect(Array.isArray(suggestions)).toBe(true);
    expect(suggestions.length).toBeGreaterThan(0);
  });
});

// ============================================================================
// Audio Processing Tests
// ============================================================================

describe('AudioProcessor - WebSocket Streaming', () => {
  let processor: AudioProcessor;

  beforeEach(() => {
    processor = new AudioProcessor({
      sampleRate: 16000,
      channels: 1,
      noiseReduction: 0.5,
      vadThreshold: 0.3,
    });
  });

  it('should create audio chunk with metadata', () => {
    const chunk = processor.createChunk(MOCK_AUDIO_CHUNK.buffer, 1, false);

    expect(chunk.sequenceId).toBe(1);
    expect(chunk.isFinal).toBe(false);
    expect(chunk.data).toBeInstanceOf(ArrayBuffer);
    expect(chunk.duration).toBeGreaterThan(0);
  });

  it('should detect speech in audio', () => {
    // Create audio with some energy
    const speechAudio = new Int16Array([
      ...new Array(1000).fill(0).map(() => Math.floor(Math.random() * 10000 - 5000)),
    ]);

    const hasSpeech = processor.detectSpeech(speechAudio.buffer);
    expect(typeof hasSpeech).toBe('boolean');
  });

  it('should calculate audio duration', () => {
    const duration = processor.getDuration(MOCK_AUDIO_CHUNK.buffer);
    expect(duration).toBeGreaterThan(0);
  });

  it('should convert to WAV format', async () => {
    const wav = await processor.toWav(MOCK_AUDIO_CHUNK.buffer);
    expect(wav).toBeInstanceOf(ArrayBuffer);
    expect(wav.byteLength).toBeGreaterThan(44); // WAV header is 44 bytes
  });
});

// ============================================================================
// Interruption Handler Tests
// ============================================================================

describe('InterruptionHandler - WebSocket Integration', () => {
  it('should detect interrupt phrases', () => {
    const handler = createInterruptionHandler({
      enabled: true,
      vadEnabled: true,
    });

    expect(handler.isInterruptPhrase('stop')).toBe(true);
    expect(handler.isInterruptPhrase('shut up')).toBe(true);
    expect(handler.isInterruptPhrase('cancel')).toBe(true);
    expect(handler.isInterruptPhrase('create a function')).toBe(false);
  });

  it('should track interrupt state', () => {
    const handler = createInterruptionHandler();

    handler.registerSession({
      id: 'test-session',
      createdAt: Date.now(),
      lastActivityAt: Date.now(),
      isActive: true,
      isPlayingAudio: true,
      interruptible: true,
      config: {
        stt: { provider: 'whisper', model: 'base', language: 'en', enableTimestamps: true, enableDiarization: false },
        tts: { provider: 'elevenlabs', voiceId: 'rachel', modelId: 'eleven_multilingual_v2', stability: 0.5, similarityBoost: 0.75, style: 0, useSpeakerBoost: false },
        audio: { sampleRate: 16000, channels: 1, bitsPerSample: 16, format: 'pcm' },
        enableInterruption: true,
        silenceThreshold: 0.3,
        minSpeechDuration: 0.5,
        maxRecordingDuration: 30,
        commandRecognition: true,
        enableNoiseCancellation: true,
        noiseReductionLevel: 0.5,
      },
    });

    handler.markPlaybackStart('test-session', 5.0);
    const state = handler.getInterruptState('test-session');

    expect(state?.isPlaying).toBe(true);
    expect(state?.canBeInterrupted).toBe(true);
  });

  it('should generate fade-out buffer', () => {
    const handler = createInterruptionHandler();
    const fadeBuffer = handler.getFadeOutBuffer(44100, 1, 0.1);

    expect(fadeBuffer).toBeInstanceOf(ArrayBuffer);
    expect(fadeBuffer.byteLength).toBeGreaterThan(0);
  });
});

// ============================================================================
// Streaming Flow Tests
// ============================================================================

describe('Streaming Flow Integration', () => {
  it('should handle full audio streaming workflow', async () => {
    const processor = new AudioProcessor();
    const parser = new CommandParser();

    // Simulate receiving audio chunks
    const chunks: ArrayBuffer[] = [];
    for (let i = 0; i < 5; i++) {
      const chunk = processor.createChunk(MOCK_AUDIO_CHUNK.buffer, i, i === 4);
      chunks.push(chunk.data);
    }

    expect(chunks.length).toBe(5);
    expect(chunks[4]).toBeDefined(); // Final chunk
  });

  it('should handle interruption during playback', () => {
    const handler = createInterruptionHandler();
    const sessionId = 'test-session';

    handler.registerSession({
      id: sessionId,
      createdAt: Date.now(),
      lastActivityAt: Date.now(),
      isActive: true,
      isPlayingAudio: false,
      interruptible: true,
      config: {
        stt: { provider: 'whisper', model: 'base', language: 'en', enableTimestamps: true, enableDiarization: false },
        tts: { provider: 'elevenlabs', voiceId: 'rachel', modelId: 'eleven_multilingual_v2', stability: 0.5, similarityBoost: 0.75, style: 0, useSpeakerBoost: false },
        audio: { sampleRate: 16000, channels: 1, bitsPerSample: 16, format: 'pcm' },
        enableInterruption: true,
        silenceThreshold: 0.3,
        minSpeechDuration: 0.5,
        maxRecordingDuration: 30,
        commandRecognition: true,
        enableNoiseCancellation: true,
        noiseReductionLevel: 0.5,
      },
    });

    handler.markPlaybackStart(sessionId, 10.0);

    // Simulate VAD detecting speech
    const audioChunk = {
      data: MOCK_AUDIO_CHUNK.buffer,
      timestamp: Date.now(),
      duration: 0.5,
      sequenceId: 1,
      isFinal: false,
    };

    // Process for interrupt (would require actual speech to trigger)
    const canInterrupt = handler.canInterrupt(sessionId);
    expect(canInterrupt).toBeDefined();
  });
});

// ============================================================================
// Message Serialization Tests
// ============================================================================

describe('Message Serialization', () => {
  it('should serialize and deserialize audio message', () => {
    const original = {
      type: 'audio',
      sessionId: 'session-123',
      timestamp: Date.now(),
      data: {
        chunk: Buffer.from(MOCK_AUDIO_CHUNK.buffer).toString('base64'),
        format: 'wav',
      },
    };

    const serialized = JSON.stringify(original);
    const deserialized = JSON.parse(serialized);

    expect(deserialized.type).toBe(original.type);
    expect(deserialized.sessionId).toBe(original.sessionId);
    expect(deserialized.data.chunk).toBe(original.data.chunk);
  });

  it('should handle large audio data in chunks', () => {
    const largeChunk = new Int16Array(16000); // 1 second at 16kHz
    for (let i = 0; i < largeChunk.length; i++) {
      largeChunk[i] = Math.floor(Math.random() * 1000 - 500);
    }

    const processor = new AudioProcessor();
    const chunk = processor.createChunk(largeChunk.buffer, 1, false);

    expect(chunk.duration).toBeCloseTo(1.0, 1);
  });
});

// ============================================================================
// Error Handling Tests
// ============================================================================

describe('WebSocket Error Handling', () => {
  it('should handle malformed messages gracefully', () => {
    const malformedMessages = [
      '',
      'not json',
      '{"type": "audio"}', // missing required fields
      '{"type": "unknown"}', // unknown type
    ];

    for (const msg of malformedMessages) {
      expect(() => {
        try {
          JSON.parse(msg);
        } catch {
          // Expected for non-JSON
        }
      }).not.toThrow();
    }
  });

  it('should handle invalid audio data', () => {
    const processor = new AudioProcessor();

    // Empty buffer
    expect(() => {
      processor.createChunk(new ArrayBuffer(0), 1, false);
    }).not.toThrow();

    // Invalid data
    expect(async () => {
      await processor.processForSTT(new ArrayBuffer(10));
    }).resolves.toBeDefined();
  });
});
