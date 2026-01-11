/**
 * StudyLoG.AI - G-Assist Frontend Service
 *
 * Main service class that coordinates speech recognition, command parsing,
 * and voice assistant functionality.
 */

import { injectable, inject } from '@theia/core/shared/inversify';
import { MessageService } from '@theia/core';
import {
  VoiceSettings,
  ParsedCommand,
  VoiceCommand,
  CommandResult,
  DEFAULT_VOICE_SETTINGS,
  SupportedLanguage,
  GassistEvent,
} from '../common';
import { SpeechRecognitionService } from './SpeechRecognition';
import { CommandParser } from './CommandParser';
import { VoiceCommandHandlers, CommandHandlerContext } from './VoiceCommands';

// ============================================================================
// Service Interface
// ============================================================================

export const GassistFrontendServicePath = '/services/gassist-frontend';

export interface GassistFrontendService {
  // Speech Recognition
  startListening(): Promise<void>;
  stopListening(): Promise<void>;
  toggleListening(): Promise<boolean>;
  isListening(): boolean;
  getState(): string;

  // Command Processing
  processTranscript(transcript: string): Promise<VoiceCommand>;

  // Command History
  getCommandHistory(): VoiceCommand[];
  addToHistory(command: VoiceCommand): void;
  clearHistory(): void;

  // Settings
  getSettings(): VoiceSettings;
  updateSettings(settings: Partial<VoiceSettings>): Promise<void>;

  // Events
  on(event: string, handler: (event: GassistEvent) => void): () => void;
}

// ============================================================================
// Implementation
// ============================================================================

@injectable()
export class GassistFrontendServiceImpl implements GassistFrontendService {
  @inject(MessageService)
  protected readonly messageService!: MessageService;

  // Dependencies
  private speechRecognition: SpeechRecognitionService;
  private commandParser: CommandParser;
  private commandHandlers: VoiceCommandHandlers;
  private commandContext: CommandHandlerContext;

  // State
  private commandHistory: VoiceCommand[] = [];
  private settings: VoiceSettings = DEFAULT_VOICE_SETTINGS;
  private eventHandlers: Map<string, Set<(event: GassistEvent) => void>> = new Map();

  constructor() {
    this.speechRecognition = new SpeechRecognitionService();
    this.commandParser = new CommandParser();
    this.commandContext = this.createCommandContext();
    this.commandHandlers = new VoiceCommandHandlers(this.commandContext);

    this.initializeServices();
  }

  private initializeServices(): void {
    // Set up speech recognition event forwarding
    const events: Array<keyof GassistEvent> = [
      'listening_started',
      'listening_stopped',
      'speech_detected',
      'transcript_update',
      'command_recognized',
      'command_executed',
      'command_failed',
      'error',
    ];

    events.forEach((eventName) => {
      this.speechRecognition.on(eventName, (event) => {
        this.emit(event);
      });
    });

    // Load settings from storage
    this.loadSettings();

    // Load command history
    this.loadHistory();
  }

  // ========================================================================
  // Speech Recognition
  // ========================================================================

  async startListening(): Promise<void> {
    try {
      await this.speechRecognition.start();
    } catch (error) {
      this.messageService.error(`Failed to start listening: ${error}`);
      throw error;
    }
  }

  async stopListening(): Promise<void> {
    try {
      await this.speechRecognition.stop();
    } catch (error) {
      this.messageService.error(`Failed to stop listening: ${error}`);
      throw error;
    }
  }

  async toggleListening(): Promise<boolean> {
    if (this.isListening()) {
      await this.stopListening();
      return false;
    } else {
      await this.startListening();
      return true;
    }
  }

  isListening(): boolean {
    return this.speechRecognition.isListening();
  }

  getState(): string {
    return this.speechRecognition.getState();
  }

  // ========================================================================
  // Command Processing
  // ========================================================================

  async processTranscript(transcript: string): Promise<VoiceCommand> {
    const timestamp = Date.now();

    // Parse the command
    const parsedCommand = this.commandParser.parse(transcript);

    // Create voice command record
    const voiceCommand: VoiceCommand = {
      id: `cmd_${timestamp}_${Math.random().toString(36).substr(2, 9)}`,
      transcript,
      timestamp,
      intent: parsedCommand.intent,
      parameters: parsedCommand.parameters,
      status: 'pending',
      language: this.settings.speechRecognition.language,
      confidence: parsedCommand.confidence,
    };

    // Add to history
    this.addToHistory(voiceCommand);

    // Emit command recognized event
    this.emit({
      type: 'command_recognized',
      timestamp,
      data: {
        command: voiceCommand,
        parsed: parsedCommand,
      },
    });

    // Execute if auto-execute is enabled
    if (this.settings.commands.autoExecute) {
      await this.executeCommand(voiceCommand, parsedCommand);
    }

    return voiceCommand;
  }

  private async executeCommand(
    voiceCommand: VoiceCommand,
    parsedCommand: ParsedCommand
  ): Promise<void> {
    voiceCommand.status = 'processing';
    this.updateHistory();

    try {
      const result = await this.commandHandlers.execute(parsedCommand);

      voiceCommand.status = result.success ? 'completed' : 'failed';
      voiceCommand.result = result;

      if (result.message && this.settings.voiceOutput.enabled) {
        this.speak(result.message);
      }

      this.emit({
        type: result.success ? 'command_executed' : 'command_failed',
        timestamp: Date.now(),
        data: { command: voiceCommand, result },
      });
    } catch (error) {
      voiceCommand.status = 'failed';
      voiceCommand.errorMessage = error instanceof Error ? error.message : 'Unknown error';

      this.emit({
        type: 'command_failed',
        timestamp: Date.now(),
        data: { command: voiceCommand, error: voiceCommand.errorMessage },
      });
    }

    this.updateHistory();
  }

  // ========================================================================
  // Command History
  // ========================================================================

  getCommandHistory(): VoiceCommand[] {
    return [...this.commandHistory];
  }

  addToHistory(command: VoiceCommand): void {
    this.commandHistory.unshift(command);

    // Trim history if needed
    if (this.commandHistory.length > this.settings.commands.historySize) {
      this.commandHistory = this.commandHistory.slice(0, this.settings.commands.historySize);
    }

    this.saveHistory();
  }

  clearHistory(): void {
    this.commandHistory = [];
    this.saveHistory();
  }

  private updateHistory(): void {
    this.saveHistory();
  }

  private saveHistory(): void {
    if (!this.settings.commands.historyEnabled) {
      return;
    }

    try {
      const historyToSave = this.commandHistory.slice(0, 100);
      localStorage.setItem('gassist_command_history', JSON.stringify(historyToSave));
    } catch (error) {
      console.warn('[G-Assist] Failed to save history:', error);
    }
  }

  private loadHistory(): void {
    try {
      const saved = localStorage.getItem('gassist_command_history');
      if (saved) {
        this.commandHistory = JSON.parse(saved);
      }
    } catch (error) {
      console.warn('[G-Assist] Failed to load history:', error);
    }
  }

  // ========================================================================
  // Settings Management
  // ========================================================================

  getSettings(): VoiceSettings {
    return { ...this.settings };
  }

  async updateSettings(newSettings: Partial<VoiceSettings>): Promise<void> {
    this.settings = { ...this.settings, ...newSettings };

    // Update speech recognition config
    if (newSettings.speechRecognition) {
      this.speechRecognition.updateConfig(newSettings.speechRecognition);
    }

    this.saveSettings();
  }

  private saveSettings(): void {
    try {
      localStorage.setItem('gassist_settings', JSON.stringify(this.settings));
    } catch (error) {
      console.warn('[G-Assist] Failed to save settings:', error);
    }
  }

  private loadSettings(): void {
    try {
      const saved = localStorage.getItem('gassist_settings');
      if (saved) {
        this.settings = { ...this.settings, ...JSON.parse(saved) };
      }
    } catch (error) {
      console.warn('[G-Assist] Failed to load settings:', error);
    }
  }

  // ========================================================================
  // Text-to-Speech
  // ========================================================================

  private speak(text: string): void {
    if (!('speechSynthesis' in window)) {
      console.warn('[G-Assist] Speech synthesis not supported');
      return;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = this.settings.voiceOutput.language;
    utterance.rate = this.settings.voiceOutput.rate;
    utterance.pitch = this.settings.voiceOutput.pitch;
    utterance.volume = this.settings.voiceOutput.volume;

    if (this.settings.voiceOutput.voiceName) {
      const voices = window.speechSynthesis.getVoices();
      const voice = voices.find((v) => v.name === this.settings.voiceOutput.voiceName);
      if (voice) {
        utterance.voice = voice;
      }
    }

    window.speechSynthesis.speak(utterance);
  }

  // ========================================================================
  // Event Handling
  // ========================================================================

  on(event: string, handler: (event: GassistEvent) => void): () => void {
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
          console.error(`[G-Assist] Error in event handler for ${event.type}:`, error);
        }
      });
    }
  }

  // ========================================================================
  // Command Context Factory
  // ========================================================================

  private createCommandContext(): CommandHandlerContext {
    return {
      // IDE Operations
      async openFile(fileName: string): Promise<void> {
        console.log('[G-Assist] Opening file:', fileName);
      },
      async saveFile(): Promise<void> {
        console.log('[G-Assist] Saving file');
      },
      async searchCode(query: string): Promise<unknown> {
        console.log('[G-Assist] Searching for:', query);
        return { query, results: [] };
      },
      async findReferences(target: string): Promise<unknown> {
        console.log('[G-Assist] Finding references to:', target);
        return { target, references: [] };
      },
      async go_to_definition(target: string): Promise<void> {
        console.log('[G-Assist] Going to definition of:', target);
      },
      async insertCode(code: string): Promise<void> {
        console.log('[G-Assist] Inserting code:', code);
      },
      async getSelectedCode(): Promise<string> {
        return '';
      },
      async getCurrentFile(): Promise<string | null> {
        return null;
      },

      // AI Operations
      async generateCode(prompt: string, language?: string): Promise<string> {
        return `// Generated ${language} code for: ${prompt}`;
      },
      async explainCode(code: string): Promise<string> {
        return `// Explanation for: ${code}`;
      },
      async refactorCode(code: string): Promise<string> {
        return `// Refactored: ${code}`;
      },
      async optimizeCode(code: string): Promise<string> {
        return `// Optimized: ${code}`;
      },
      async askQuestion(question: string): Promise<string> {
        return `Answer: ${question}`;
      },

      // Godot Operations
      async createGodotScene(sceneType: string, name?: string): Promise<string> {
        return `[node]\nname = "${name || sceneType}"`;
      },
      async createGodotScript(scriptType: string, extendsClass?: string): Promise<string> {
        return `extends ${extendsClass || 'Node'}`;
      },
      async addGodotNode(nodeType: string): Promise<void> {
        console.log('[G-Assist] Adding node:', nodeType);
      },
      async createShader(shaderType: string): Promise<string> {
        return `shader_type ${shaderType};`;
      },

      // Testing Operations
      async runTests(scope?: string): Promise<void> {
        console.log('[G-Assist] Running tests:', scope);
      },
      async runSpecificTest(testName: string): Promise<void> {
        console.log('[G-Assist] Running test:', testName);
      },
      async debugTest(testName?: string): Promise<string> {
        return `Debug info for ${testName || 'tests'}`;
      },

      // Extension Operations
      async openView(viewId: string): Promise<void> {
        console.log('[G-Assist] Opening view:', viewId);
      },
      async searchBazaar(query: string): Promise<void> {
        console.log('[G-Assist] Searching bazaar:', query);
      },
      async publishToBazaar(): Promise<void> {
        console.log('[G-Assist] Opening publish dialog');
      },

      // Notification
      showMessage(message: string, type?: string): void {
        console.log('[G-Assist]', type, message);
      },
    };
  }

  // ========================================================================
  // Dispose
  // ========================================================================

  dispose(): void {
    this.speechRecognition.dispose();
    this.eventHandlers.clear();
  }
}

// ============================================================================
// Export
// ============================================================================

export { GassistFrontendServiceImpl };
