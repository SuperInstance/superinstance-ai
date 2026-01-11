/**
 * StudyLoG.AI - G-Assist Speech Recognition Service
 *
 * Web Speech API wrapper with comprehensive fallback support for browsers
 * that don't support native speech recognition. Includes audio visualization
 * and real-time transcript updates.
 */

import {
  SpeechRecognitionConfig,
  SpeechRecognitionEvent,
  SpeechRecognitionState,
  SpeechRecognitionError,
  SupportedLanguage,
  GassistEventHandler,
  AudioVisualizationData,
  SupportInfo,
  BrowserSupport,
} from '../common';

// ============================================================================
// Type Definitions for Web Speech API
// ============================================================================

interface SpeechRecognitionEvent extends Event {
  readonly resultIndex: number;
  readonly results: SpeechRecognitionResultList;
}

interface SpeechRecognitionResult {
  readonly transcript: string;
  readonly confidence: number;
  readonly isFinal: boolean;
}

interface SpeechRecognitionResultList {
  readonly length: number;
  item(index: number): SpeechRecognitionResult;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognition extends EventTarget {
  continuous: boolean;
  grammars: SpeechGrammarList;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  onaudiostart: ((this: SpeechRecognition, ev: Event) => unknown) | null;
  onaudioend: ((this: SpeechRecognition, ev: Event) => unknown) | null;
  onend: ((this: SpeechRecognition, ev: Event) => unknown) | null;
  onerror: ((this: SpeechRecognition, ev: SpeechRecognitionErrorEvent) => unknown) | null;
  onnomatch: ((this: SpeechRecognition, ev: SpeechRecognitionEvent) => unknown) | null;
  onresult: ((this: SpeechRecognition, ev: SpeechRecognitionEvent) => unknown) | null;
  onsoundstart: ((this: SpeechRecognition, ev: Event) => unknown) | null;
  onsoundend: ((this: SpeechRecognition, ev: Event) => unknown) | null;
  onspeechstart: ((this: SpeechRecognition, ev: Event) => unknown) | null;
  onspeechend: ((this: SpeechRecognition, ev: Event) => unknown) | null;
  onstart: ((this: SpeechRecognition, ev: Event) => unknown) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

interface SpeechRecognitionConstructor {
  new (): SpeechRecognition;
  prototype: SpeechRecognition;
}

interface SpeechRecognitionErrorEvent extends Event {
  readonly error: 'no-speech' | 'audio-capture' | 'not-allowed' | 'network' | 'aborted' | 'language-not-supported' | 'service-not-allowed';
  readonly message: string;
}

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

// ============================================================================
// Audio Context for Visualization
// ============================================================================

class AudioVisualizer {
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private microphone: MediaStreamAudioSourceNode | null = null;
  private stream: MediaStream | null = null;
  private animationId: number | null = null;
  private dataArray: Uint8Array | null = null;

  async initialize(stream: MediaStream): Promise<void> {
    try {
      this.stream = stream;
      this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({
        latencyHint: 'interactive',
        sampleRate: 44100,
      });

      this.analyser = this.audioContext.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.8;

      this.microphone = this.audioContext.createMediaStreamSource(stream);
      this.microphone.connect(this.analyser);

      const bufferLength = this.analyser.frequencyBinCount;
      this.dataArray = new Uint8Array(bufferLength);
    } catch (error) {
      console.warn('Failed to initialize audio visualizer:', error);
    }
  }

  getVisualizationData(): AudioVisualizationData | null {
    if (!this.analyser || !this.dataArray) {
      return null;
    }

    this.analyser.getByteFrequencyData(this.dataArray);
    const frequencyData = new Uint8Array(this.dataArray);

    const timeDomainData = new Uint8Array(this.analyser.fftSize);
    this.analyser.getByteTimeDomainData(timeDomainData);

    const volume = this.calculateVolume(frequencyData);
    const isSpeaking = volume > 30;

    return {
      frequencyData,
      timeDomainData,
      volume,
      isSpeaking,
    };
  }

  private calculateVolume(frequencyData: Uint8Array): number {
    let sum = 0;
    for (let i = 0; i < frequencyData.length; i++) {
      sum += frequencyData[i];
    }
    return sum / frequencyData.length;
  }

  stop(): void {
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }

    if (this.microphone) {
      this.microphone.disconnect();
      this.microphone = null;
    }

    if (this.audioContext && this.audioContext.state !== 'closed') {
      this.audioContext.close();
      this.audioContext = null;
    }

    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }
  }
}

// ============================================================================
// Manual Fallback Input (for browsers without Speech API)
// ============================================================================

class ManualInputFallback {
  private active = false;
  private callback?: (transcript: string) => void;

  start(onResult: (transcript: string) => void): void {
    this.active = true;
    this.callback = onResult;
  }

  stop(): void {
    this.active = false;
    this.callback = undefined;
  }

  isActive(): boolean {
    return this.active;
  }

  async promptForInput(): Promise<string> {
    return new Promise((resolve) => {
      const input = window.prompt('Enter your voice command (Speech Recognition unavailable):');
      resolve(input || '');
    });
  }
}

// ============================================================================
// Main Speech Recognition Service
// ============================================================================

export class SpeechRecognitionService {
  private recognition: SpeechRecognition | null = null;
  private config: SpeechRecognitionConfig;
  private state: SpeechRecognitionState = 'idle';
  private eventHandlers: Map<string, Set<GassistEventHandler>> = new Map();
  private visualizer: AudioVisualizer = new AudioVisualizer();
  private manualFallback: ManualInputFallback = new ManualInputFallback();
  private stream: MediaStream | null = null;
  private interimTranscript = '';
  private finalTranscript = '';
  private silenceTimeout: ReturnType<typeof setTimeout> | null = null;

  constructor(config: Partial<SpeechRecognitionConfig> = {}) {
    this.config = {
      language: 'en-US',
      continuous: true,
      interimResults: true,
      maxAlternatives: 3,
      sensitivity: 0.5,
      autoStart: false,
      timeout: 5000,
      ...config,
    };
  }

  // ========================================================================
  // Browser Support Detection
  // ========================================================================

  static getSupportInfo(): SupportInfo {
    const hasSpeechRecognition = !!(window.SpeechRecognition || window.webkitSpeechRecognition);
    const hasSpeechSynthesis = 'speechSynthesis' in window;
    const hasWebAudio = !!(window.AudioContext || (window as any).webkitAudioContext);
    const hasWebWorkers = 'Worker' in window;
    const hasLocalStorage = 'localStorage' in window;

    const features: BrowserSupport = {
      speechRecognition: hasSpeechRecognition,
      speechSynthesis: hasSpeechSynthesis,
      webAudio: hasWebAudio,
      webWorkers: hasWebWorkers,
      localStorage: hasLocalStorage,
    };

    const supported = hasSpeechSynthesis || hasSpeechRecognition;
    const recommendations: string[] = [];

    if (!hasSpeechRecognition) {
      recommendations.push('Use Chrome, Edge, or Safari for full speech recognition support');
      recommendations.push('Consider using a browser extension for speech-to-text');
    }
    if (!hasWebAudio) {
      recommendations.push('Audio visualization features require Web Audio API support');
    }

    return {
      supported,
      features,
      message: supported
        ? 'Voice assistant is fully supported'
        : 'Limited support: Manual input mode will be used',
      recommendations,
    };
  }

  // ========================================================================
  // Lifecycle Methods
  // ========================================================================

  async start(): Promise<boolean> {
    if (this.state === 'listening') {
      return true;
    }

    const supportInfo = SpeechRecognitionService.getSupportInfo();

    if (!supportInfo.features.speechRecognition) {
      this.manualFallback.start((transcript) => this.handleManualInput(transcript));
      this.state = 'listening';
      this.emit({ type: 'listening_started', timestamp: Date.now() });
      return true;
    }

    try {
      // Request microphone access for visualization
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      await this.visualizer.initialize(this.stream);

      // Initialize speech recognition
      const SpeechRecognitionClass = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SpeechRecognitionClass) {
        throw new Error('Speech recognition not available');
      }

      this.recognition = new SpeechRecognitionClass();
      this.setupRecognitionHandlers();

      this.recognition.continuous = this.config.continuous;
      this.recognition.interimResults = this.config.interimResults;
      this.recognition.lang = this.config.language;
      this.recognition.maxAlternatives = this.config.maxAlternatives;

      this.recognition.start();
      this.state = 'listening';

      this.emit({
        type: 'listening_started',
        timestamp: Date.now(),
        data: { language: this.config.language },
      });

      return true;
    } catch (error) {
      console.error('Failed to start speech recognition:', error);
      this.state = 'error';

      const errorMessage = this.getErrorMessage(error);
      this.emit({
        type: 'error',
        timestamp: Date.now(),
        data: { error: errorMessage },
      });

      return false;
    }
  }

  async stop(): Promise<void> {
    this.clearSilenceTimeout();

    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch (e) {
        // Already stopped
      }
      this.recognition = null;
    }

    this.visualizer.stop();
    this.manualFallback.stop();

    this.state = 'idle';
    this.interimTranscript = '';
    this.finalTranscript = '';

    this.emit({
      type: 'listening_stopped',
      timestamp: Date.now(),
    });
  }

  async toggle(): Promise<boolean> {
    if (this.state === 'listening') {
      await this.stop();
      return false;
    }
    return await this.start();
  }

  // ========================================================================
  // Configuration
  // ========================================================================

  updateConfig(config: Partial<SpeechRecognitionConfig>): void {
    this.config = { ...this.config, ...config };

    if (this.recognition && this.state === 'listening') {
      // Update recognition settings if currently active
      this.recognition.lang = this.config.language;
      this.recognition.continuous = this.config.continuous;
      this.recognition.interimResults = this.config.interimResults;
      this.recognition.maxAlternatives = this.config.maxAlternatives;
    }
  }

  getConfig(): SpeechRecognitionConfig {
    return { ...this.config };
  }

  setLanguage(language: SupportedLanguage): void {
    this.updateConfig({ language });
  }

  getLanguage(): SupportedLanguage {
    return this.config.language as SupportedLanguage;
  }

  // ========================================================================
  // State
  // ========================================================================

  getState(): SpeechRecognitionState {
    return this.state;
  }

  isListening(): boolean {
    return this.state === 'listening';
  }

  getInterimTranscript(): string {
    return this.interimTranscript;
  }

  getFinalTranscript(): string {
    return this.finalTranscript;
  }

  getVisualizationData(): AudioVisualizationData | null {
    return this.visualizer.getVisualizationData();
  }

  // ========================================================================
  // Manual Fallback (for browsers without Speech API)
  // ========================================================================

  async useManualInput(): Promise<string | null> {
    const transcript = await this.manualFallback.promptForInput();
    if (transcript.trim()) {
      this.handleManualInput(transcript);
      return transcript;
    }
    return null;
  }

  private handleManualInput(transcript: string): void {
    this.interimTranscript = '';
    this.finalTranscript = transcript;

    this.emit({
      type: 'transcript_update',
      timestamp: Date.now(),
      data: {
        transcript,
        interim: '',
        isFinal: true,
        confidence: 1.0,
      },
    });

    this.emit({
      type: 'command_recognized',
      timestamp: Date.now(),
      data: { transcript, confidence: 1.0 },
    });
  }

  // ========================================================================
  // Event Handlers
  // ========================================================================

  on(event: GassistEventType, handler: GassistEventHandler): () => void {
    if (!this.eventHandlers.has(event)) {
      this.eventHandlers.set(event, new Set());
    }
    this.eventHandlers.get(event)!.add(handler);

    // Return unsubscribe function
    return () => {
      const handlers = this.eventHandlers.get(event);
      if (handlers) {
        handlers.delete(handler);
      }
    };
  }

  private emit(event: GassistEvent): void {
    const handlers = this.eventHandlers.get(event.type);
    if (handlers) {
      handlers.forEach((handler) => {
        try {
          handler(event);
        } catch (error) {
          console.error(`Error in event handler for ${event.type}:`, error);
        }
      });
    }
  }

  // ========================================================================
  // Recognition Setup
  // ========================================================================

  private setupRecognitionHandlers(): void {
    if (!this.recognition) return;

    this.recognition.onstart = () => {
      this.state = 'listening';
      this.emit({
        type: 'listening_started',
        timestamp: Date.now(),
      });
    };

    this.recognition.onend = () => {
      if (this.state === 'listening' && this.config.continuous) {
        // Auto-restart for continuous mode
        try {
          this.recognition?.start();
        } catch (e) {
          this.state = 'idle';
          this.emit({
            type: 'listening_stopped',
            timestamp: Date.now(),
          });
        }
      } else {
        this.state = 'idle';
        this.emit({
          type: 'listening_stopped',
          timestamp: Date.now(),
        });
      }
    };

    this.recognition.onresult = (event: Event) => {
      const speechEvent = event as SpeechRecognitionEvent;
      this.handleRecognitionResult(speechEvent);
    };

    this.recognition.onerror = (event: Event) => {
      const errorEvent = event as SpeechRecognitionErrorEvent;
      this.handleRecognitionError(errorEvent);
    };

    this.recognition.onspeechstart = () => {
      this.emit({
        type: 'speech_detected',
        timestamp: Date.now(),
      });
      this.resetSilenceTimeout();
    };

    this.recognition.onspeechend = () => {
      this.startSilenceTimeout();
    };
  }

  private handleRecognitionResult(event: SpeechRecognitionEvent): void {
    let interim = '';
    let final = '';

    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i];
      const transcript = result[0].transcript;

      if (result.isFinal) {
        final += transcript;
      } else {
        interim += transcript;
      }
    }

    if (final) {
      this.finalTranscript += final;
      this.interimTranscript = '';

      this.emit({
        type: 'transcript_update',
        timestamp: Date.now(),
        data: {
          transcript: this.finalTranscript,
          interim: '',
          isFinal: true,
          confidence: event.results[event.results.length - 1][0].confidence,
        },
      });

      this.emit({
        type: 'command_recognized',
        timestamp: Date.now(),
        data: {
          transcript: this.finalTranscript,
          confidence: event.results[event.results.length - 1][0].confidence,
        },
      });

      // Clear for next command
      this.finalTranscript = '';
    } else if (interim) {
      this.interimTranscript = interim;

      this.emit({
        type: 'transcript_update',
        timestamp: Date.now(),
        data: {
          transcript: this.finalTranscript + interim,
          interim,
          isFinal: false,
          confidence: 0,
        },
      });
    }

    this.resetSilenceTimeout();
  }

  private handleRecognitionError(event: SpeechRecognitionErrorEvent): void {
    let errorMessage = event.message || 'Unknown error';

    switch (event.error) {
      case 'no-speech':
        errorMessage = 'No speech detected. Please try again.';
        break;
      case 'audio-capture':
        errorMessage = 'Microphone not found or not allowed.';
        break;
      case 'not-allowed':
        errorMessage = 'Microphone permission denied.';
        break;
      case 'network':
        errorMessage = 'Network error. Please check your connection.';
        break;
      case 'aborted':
        errorMessage = 'Speech recognition was aborted.';
        break;
      case 'language-not-supported':
        errorMessage = `Language '${this.config.language}' is not supported.`;
        break;
      case 'service-not-allowed':
        errorMessage = 'Speech recognition service is not allowed.';
        break;
    }

    this.emit({
      type: 'error',
      timestamp: Date.now(),
      data: {
        error: event.error,
        message: errorMessage,
      },
    });

    if (event.error === 'not-allowed' || event.error === 'audio-capture') {
      this.state = 'error';
      this.stop();
    }
  }

  // ========================================================================
  // Silence Timeout Management
  // ========================================================================

  private startSilenceTimeout(): void {
    this.clearSilenceTimeout();
    this.silenceTimeout = setTimeout(() => {
      if (this.config.continuous) {
        // In continuous mode, just emit speech_end event
        this.emit({
          type: 'speechend',
          timestamp: Date.now(),
        });
      } else {
        // In single-shot mode, stop listening
        this.stop();
      }
    }, this.config.timeout);
  }

  private resetSilenceTimeout(): void {
    this.startSilenceTimeout();
  }

  private clearSilenceTimeout(): void {
    if (this.silenceTimeout) {
      clearTimeout(this.silenceTimeout);
      this.silenceTimeout = null;
    }
  }

  // ========================================================================
  // Error Handling
  // ========================================================================

  private getErrorMessage(error: unknown): string {
    if (error instanceof Error) {
      return error.message;
    }
    if (typeof error === 'string') {
      return error;
    }
    return 'Unknown error occurred';
  }

  // ========================================================================
  // Cleanup
  // ========================================================================

  dispose(): void {
    this.stop();
    this.eventHandlers.clear();
  }
}

// ============================================================================
// Factory
// ============================================================================

export function createSpeechRecognitionService(
  config?: Partial<SpeechRecognitionConfig>
): SpeechRecognitionService {
  return new SpeechRecognitionService(config);
}

// ============================================================================
// Type Exports
// ============================================================================

export type { GassistEvent, GassistEventType };
