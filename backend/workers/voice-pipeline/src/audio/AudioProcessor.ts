/**
 * Audio Processor
 *
 * Provides audio processing utilities for the voice pipeline including
 * noise cancellation, silence detection, and audio format conversion.
 *
 * Features:
 * - Web Audio API-based noise reduction
 * - Voice Activity Detection (VAD)
 * - Automatic gain control
 * - Silence trimming
 * - Audio format conversion for Whisper API
 *
 * @module audio/AudioProcessor
 */

import type {
  AudioConfig,
  AudioChunk,
  VoicePipelineError,
} from '../types.js';
import {
  DEFAULT_AUDIO_CONFIG,
  ErrorCodes,
  VoicePipelineError as VoicePipelineErrorClass,
} from '../types.js';

const VoicePipelineError = VoicePipelineErrorClass;

// ============================================================================
// Audio Processing Constants
// ============================================================================

const DEFAULT_SAMPLE_RATE = 16000; // Whisper expects 16kHz
const DEFAULT_CHANNELS = 1; // Mono
const BITS_PER_SAMPLE = 16; // 16-bit PCM

const VAD_DEFAULT_THRESHOLD = 0.3;
const VAD_MIN_SPEECH_DURATION = 0.1; // 100ms minimum
const VAD_MAX_SILENCE_DURATION = 1.5; // 1.5s max silence in speech

const NOISE_DEFAULT_REDUCTION = 0.5;
const NOISE_FLOOR_SAMPLES = 10; // Number of samples to analyze for noise floor

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Convert Float32Array (Web Audio) to Int16Array (PCM)
 */
function floatToInt16(floatArray: Float32Array): Int16Array {
  const int16 = new Int16Array(floatArray.length);
  for (let i = 0; i < floatArray.length; i++) {
    const s = Math.max(-1, Math.min(1, floatArray[i]));
    int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return int16;
}

/**
 * Convert Int16Array (PCM) to Float32Array (Web Audio)
 */
function int16ToFloat(int16Array: Int16Array): Float32Array {
  const floatArray = new Float32Array(int16Array.length);
  for (let i = 0; i < int16Array.length; i++) {
    floatArray[i] = int16Array[i] / (int16Array[i] < 0 ? 0x8000 : 0x7fff);
  }
  return floatArray;
}

/**
 * Calculate RMS (Root Mean Square) energy level
 */
function calculateRMS(samples: Float32Array | Int16Array): number {
  let sumSquares = 0;

  if (samples instanceof Float32Array) {
    for (let i = 0; i < samples.length; i++) {
      sumSquares += samples[i] * samples[i];
    }
  } else {
    for (let i = 0; i < samples.length; i++) {
      const normalized = samples[i] / 32768;
      sumSquares += normalized * normalized;
    }
  }

  return Math.sqrt(sumSquares / samples.length);
}

/**
 * Calculate ZCR (Zero Crossing Rate) for speech detection
 */
function calculateZCR(samples: Float32Array): number {
  let crossings = 0;
  for (let i = 1; i < samples.length; i++) {
    if ((samples[i] >= 0 && samples[i - 1] < 0) ||
        (samples[i] < 0 && samples[i - 1] >= 0)) {
      crossings++;
    }
  }
  return crossings / samples.length;
}

/**
 * Simple high-pass filter to remove low frequency noise
 */
function highPassFilter(samples: Float32Array, sampleRate: number, cutoffFreq: number = 80): Float32Array {
  const rc = 1.0 / (cutoffFreq * 2 * Math.PI);
  const dt = 1.0 / sampleRate;
  const alpha = rc / (rc + dt);

  const filtered = new Float32Array(samples.length);
  filtered[0] = samples[0];

  for (let i = 1; i < samples.length; i++) {
    filtered[i] = alpha * (filtered[i - 1] + samples[i] - samples[i - 1]);
  }

  return filtered;
}

/**
 * Apply exponential moving average for smoothing
 */
function exponentialMovingAverage(data: Float32Array, alpha: number = 0.9): Float32Array {
  const smoothed = new Float32Array(data.length);
  smoothed[0] = data[0];

  for (let i = 1; i < data.length; i++) {
    smoothed[i] = alpha * smoothed[i - 1] + (1 - alpha) * data[i];
  }

  return smoothed;
}

// ============================================================================
// Noise Cancellation
// ============================================================================

/**
 * Simple spectral subtraction for noise reduction
 */
function spectralSubtraction(
  samples: Float32Array,
  noiseProfile: Float32Array,
  reductionFactor: number = 0.5
): Float32Array {
  const fftSize = Math.pow(2, Math.ceil(Math.log2(samples.length)));
  // This is a simplified version - in production, use a proper FFT library
  // For now, apply simple magnitude reduction in frequency bands

  const result = new Float32Array(samples.length);
  const bandSize = Math.floor(samples.length / 8);

  for (let band = 0; band < 8; band++) {
    const startIdx = band * bandSize;
    const endIdx = Math.min(startIdx + bandSize, samples.length);

    // Calculate band energy
    let bandEnergy = 0;
    for (let i = startIdx; i < endIdx; i++) {
      bandEnergy += Math.abs(samples[i]);
    }
    bandEnergy /= (endIdx - startIdx);

    // Get noise floor for this band
    const noiseFloor = Math.abs(noiseProfile[startIdx] || 0.01);

    // Apply reduction
    const reduction = Math.min(reductionFactor, noiseFloor / (bandEnergy + 0.0001));

    for (let i = startIdx; i < endIdx; i++) {
      result[i] = samples[i] * (1 - reduction);
    }
  }

  return result;
}

/**
 * Estimate noise profile from first N samples (assumed silence)
 */
function estimateNoiseProfile(samples: Float32Array, numSamples: number = 10): Float32Array {
  const profileSize = Math.min(numSamples, samples.length);
  const profile = new Float32Array(profileSize);

  for (let i = 0; i < profileSize; i++) {
    profile[i] = Math.abs(samples[i]);
  }

  return profile;
}

// ============================================================================
// Voice Activity Detection
// ============================================================================

interface VADResult {
  hasSpeech: boolean;
  speechSegments: Array<{ start: number; end: number; energy: number }>;
  silenceStart?: number;
  silenceEnd?: number;
}

/**
 * Detect speech activity in audio
 */
function detectVoiceActivity(
  samples: Float32Array,
  sampleRate: number,
  threshold: number = VAD_DEFAULT_THRESHOLD
): VADResult {
  const frameSize = Math.floor(sampleRate * 0.02); // 20ms frames
  const frames: Float32Array[] = [];

  // Split into frames
  for (let i = 0; i < samples.length; i += frameSize) {
    const frame = samples.slice(i, Math.min(i + frameSize, samples.length));
    frames.push(frame);
  }

  const speechSegments: Array<{ start: number; end: number; energy: number }> = [];
  let inSpeech = false;
  let speechStart = 0;
  let hasSpeech = false;

  for (let i = 0; i < frames.length; i++) {
    const frame = frames[i];
    const energy = calculateRMS(frame);
    const zcr = calculateZCR(frame);

    // Speech detection: high energy AND low-mid ZCR
    // (Speech has lower ZCR than noise/high-frequency sounds)
    const isSpeech = energy > threshold && zcr < 0.5;

    if (isSpeech && !inSpeech) {
      speechStart = (i * frameSize) / sampleRate;
      inSpeech = true;
    } else if (!isSpeech && inSpeech) {
      const speechEnd = (i * frameSize) / sampleRate;
      const duration = speechEnd - speechStart;

      if (duration >= VAD_MIN_SPEECH_DURATION) {
        speechSegments.push({ start: speechStart, end: speechEnd, energy });
        hasSpeech = true;
      }
      inSpeech = false;
    }
  }

  // Handle case where audio ends during speech
  if (inSpeech) {
    const speechEnd = samples.length / sampleRate;
    speechSegments.push({ start: speechStart, end: speechEnd, energy: calculateRMS(frames[frames.length - 1]) });
    hasSpeech = true;
  }

  return {
    hasSpeech,
    speechSegments,
  };
}

// ============================================================================
// AudioProcessor Class
// ============================================================================

export interface AudioProcessorOptions {
  sampleRate?: number;
  channels?: number;
  noiseReduction?: number;
  vadThreshold?: number;
  enableAGC?: boolean;
}

export class AudioProcessor {
  private config: AudioConfig;
  private noiseReductionLevel: number;
  private vadThreshold: number;
  private enableAGC: boolean;
  private noiseProfile?: Float32Array;

  constructor(options: AudioProcessorOptions = {}) {
    this.config = {
      sampleRate: options.sampleRate || DEFAULT_SAMPLE_RATE,
      channels: options.channels || DEFAULT_CHANNELS,
      bitsPerSample: BITS_PER_SAMPLE,
      format: 'pcm',
    };
    this.noiseReductionLevel = options.noiseReduction ?? NOISE_DEFAULT_REDUCTION;
    this.vadThreshold = options.vadThreshold ?? VAD_DEFAULT_THRESHOLD;
    this.enableAGC = options.enableAGC ?? true;
  }

  /**
   * Process raw audio for STT - apply noise reduction and format conversion
   */
  async processForSTT(rawAudio: ArrayBuffer | Float32Array): Promise<ArrayBuffer> {
    let samples: Float32Array;

    // Convert to Float32 if needed
    if (rawAudio instanceof Float32Array) {
      samples = rawAudio;
    } else {
      // Assume Int16 PCM
      const int16 = new Int16Array(rawAudio);
      samples = int16ToFloat(int16);
    }

    // Apply high-pass filter for low frequency noise
    samples = highPassFilter(samples, this.config.sampleRate);

    // Apply noise reduction if enabled
    if (this.noiseReductionLevel > 0) {
      // Estimate noise profile from first samples
      if (!this.noiseProfile) {
        this.noiseProfile = estimateNoiseProfile(samples, NOISE_FLOOR_SAMPLES);
      }
      samples = spectralSubtraction(samples, this.noiseProfile, this.noiseReductionLevel);
    }

    // Apply automatic gain control
    if (this.enableAGC) {
      samples = this.applyAGC(samples);
    }

    // Convert back to Int16 for Whisper API
    const int16 = floatToInt16(samples);
    return int16.buffer;
  }

  /**
   * Apply Automatic Gain Control
   */
  private applyAGC(samples: Float32Array, targetLevel: number = 0.7): Float32Array {
    // Calculate current RMS
    const currentRMS = calculateRMS(samples);

    if (currentRMS < 0.001) {
      return samples; // Avoid division by zero
    }

    // Calculate gain factor
    const gain = targetLevel / currentRMS;
    const clampedGain = Math.min(Math.max(gain, 0.5), 3); // Limit gain to prevent distortion

    // Apply gain
    const result = new Float32Array(samples.length);
    for (let i = 0; i < samples.length; i++) {
      result[i] = Math.max(-1, Math.min(1, samples[i] * clampedGain));
    }

    return result;
  }

  /**
   * Detect if audio contains speech
   */
  detectSpeech(audioData: ArrayBuffer | Float32Array): boolean {
    let samples: Float32Array;

    if (audioData instanceof Float32Array) {
      samples = audioData;
    } else {
      const int16 = new Int16Array(audioData);
      samples = int16ToFloat(int16);
    }

    const result = detectVoiceActivity(samples, this.config.sampleRate, this.vadThreshold);
    return result.hasSpeech;
  }

  /**
   * Trim silence from beginning and end of audio
   */
  async trimSilence(audioData: ArrayBuffer): Promise<ArrayBuffer> {
    const int16 = new Int16Array(audioData);
    const samples = int16ToFloat(int16);

    const vad = detectVoiceActivity(samples, this.config.sampleRate, this.vadThreshold);

    if (!vad.hasSpeech || vad.speechSegments.length === 0) {
      return audioData; // No speech detected, return original
    }

    // Find first and last speech segments
    const firstSegment = vad.speechSegments[0];
    const lastSegment = vad.speechSegments[vad.speechSegments.length - 1];

    // Add some padding (100ms before and after)
    const padding = this.config.sampleRate * 0.1;
    const startSample = Math.max(0, Math.floor(firstSegment.start * this.config.sampleRate) - padding);
    const endSample = Math.min(
      samples.length,
      Math.ceil(lastSegment.end * this.config.sampleRate) + padding
    );

    // Extract trimmed audio
    const trimmed = samples.slice(startSample, endSample);
    const trimmedInt16 = floatToInt16(trimmed);

    return trimmedInt16.buffer;
  }

  /**
   * Convert audio to WAV format for Whisper API
   */
  async toWav(audioData: ArrayBuffer): Promise<ArrayBuffer> {
    const samples = new Int16Array(audioData);
    const dataLength = samples.length * 2; // 16-bit = 2 bytes per sample
    const bufferLength = 44 + dataLength; // WAV header is 44 bytes

    const buffer = new ArrayBuffer(bufferLength);
    const view = new DataView(buffer);

    // WAV Header
    const writeString = (offset: number, string: string) => {
      for (let i = 0; i < string.length; i++) {
        view.setUint8(offset + i, string.charCodeAt(i));
      }
    };

    // RIFF chunk
    writeString(0, 'RIFF');
    view.setUint32(4, 36 + dataLength, true); // File size - 8
    writeString(8, 'WAVE');

    // fmt chunk
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true); // Subchunk1Size (16 for PCM)
    view.setUint16(20, 1, true); // AudioFormat (1 = PCM)
    view.setUint16(22, this.config.channels, true); // NumChannels
    view.setUint32(24, this.config.sampleRate, true); // SampleRate
    view.setUint32(28, this.config.sampleRate * this.config.channels * 2, true); // ByteRate
    view.setUint16(32, this.config.channels * 2, true); // BlockAlign
    view.setUint16(34, 16, true); // BitsPerSample

    // data chunk
    writeString(36, 'data');
    view.setUint32(40, dataLength, true); // Subchunk2Size

    // Write audio data
    const dataView = new Int16Array(buffer, 44);
    for (let i = 0; i < samples.length; i++) {
      dataView[i] = samples[i];
    }

    return buffer;
  }

  /**
   * Create an audio chunk with metadata
   */
  createChunk(data: ArrayBuffer, sequenceId: number, isFinal = false): AudioChunk {
    const duration = (data.byteLength / 2) / this.config.sampleRate; // Int16 = 2 bytes

    return {
      data,
      timestamp: Date.now(),
      duration,
      sequenceId,
      isFinal,
    };
  }

  /**
   * Calculate audio duration
   */
  getDuration(audioData: ArrayBuffer): number {
    const bytesPerSample = this.config.bitsPerSample / 8;
    const totalSamples = audioData.byteLength / (bytesPerSample * this.config.channels);
    return totalSamples / this.config.sampleRate;
  }

  /**
   * Resample audio to target sample rate
   */
  async resample(audioData: ArrayBuffer, targetSampleRate: number): Promise<ArrayBuffer> {
    const int16 = new Int16Array(audioData);
    const samples = int16ToFloat(int16);

    const ratio = targetSampleRate / this.config.sampleRate;
    const newLength = Math.floor(samples.length * ratio);
    const resampled = new Float32Array(newLength);

    for (let i = 0; i < newLength; i++) {
      const srcIndex = i / ratio;
      const index = Math.floor(srcIndex);
      const fraction = srcIndex - index;

      if (index + 1 < samples.length) {
        // Linear interpolation
        resampled[i] = samples[index] * (1 - fraction) + samples[index + 1] * fraction;
      } else {
        resampled[i] = samples[index] || 0;
      }
    }

    return floatToInt16(resampled).buffer;
  }

  /**
   * Update configuration
   */
  updateConfig(options: Partial<AudioProcessorOptions>): void {
    if (options.sampleRate) {
      this.config.sampleRate = options.sampleRate;
    }
    if (options.channels) {
      this.config.channels = options.channels;
    }
    if (options.noiseReduction !== undefined) {
      this.noiseReductionLevel = options.noiseReduction;
    }
    if (options.vadThreshold !== undefined) {
      this.vadThreshold = options.vadThreshold;
    }
    if (options.enableAGC !== undefined) {
      this.enableAGC = options.enableAGC;
    }
  }

  /**
   * Get current configuration
   */
  getConfig(): AudioConfig & {
    noiseReductionLevel: number;
    vadThreshold: number;
    enableAGC: boolean;
  } {
    return {
      ...this.config,
      noiseReductionLevel: this.noiseReductionLevel,
      vadThreshold: this.vadThreshold,
      enableAGC: this.enableAGC,
    };
  }

  /**
   * Reset noise profile (recalibrate on next process)
   */
  resetNoiseProfile(): void {
    this.noiseProfile = undefined;
  }
}

// ============================================================================
// Factory Functions
// ============================================================================

/**
 * Create a new AudioProcessor instance
 */
export function createAudioProcessor(options?: AudioProcessorOptions): AudioProcessor {
  return new AudioProcessor(options);
}

// ============================================================================
// Re-exports
// ============================================================================

export { VoicePipelineError, ErrorCodes };
export type { AudioConfig, AudioChunk };
