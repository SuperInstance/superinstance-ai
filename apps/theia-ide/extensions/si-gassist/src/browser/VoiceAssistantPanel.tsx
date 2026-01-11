/**
 * StudyLoG.AI - G-Assist Voice Assistant Panel
 *
 * Main voice assistant UI component integrating speech recognition,
 * command parsing, visual feedback, and response display.
 */

import * as React from 'react';
import { injectable, postConstruct, inject } from '@theia/core/shared/inversify';
import { ReactWidget } from '@theia/core/lib/browser/widgets/react-widget';
import { MessageService } from '@theia/core';
import { OpenerService } from '@theia/core/lib/browser/opener-service';
import {
  VoiceSettings,
  VoiceCommand,
  ParsedCommand,
  CommandResult,
  SpeechRecognitionState,
  DEFAULT_VOICE_SETTINGS,
  AudioVisualizationData,
  SupportedLanguage,
} from '../common';
import { SpeechRecognitionService, GassistEvent } from './SpeechRecognition';
import { CommandParser } from './CommandParser';
import { VoiceCommandHandlers, CommandHandlerContext, createMockContext } from './VoiceCommands';
import VisualFeedback, { CompactVisualFeedback, StatusBadge } from './VisualFeedback';
import CommandHistory, { CommandDetail } from './CommandHistory';
import LanguageSelector from './LanguageSelector';
import SettingsPanel, { QuickSettings } from './SettingsPanel';
import '../../../browser/style/gassist.css';

// ============================================================================
// Component Props
// ============================================================================

interface VoiceAssistantContentProps {
  state: SpeechRecognitionState;
  transcript: string;
  interimTranscript: string;
  visualizationData: AudioVisualizationData | null;
  settings: VoiceSettings;
  commandHistory: VoiceCommand[];
  selectedCommand: VoiceCommand | null;
  isProcessing: boolean;
  lastResponse: string;
  error: string | null;

  onToggleListening: () => void;
  onSettingsChange: (settings: Partial<VoiceSettings>) => void;
  onReExecuteCommand: (command: VoiceCommand) => void;
  onDeleteCommand: (commandId: string) => void;
  onClearHistory: () => void;
  onSelectCommand: (command: VoiceCommand) => void;
  onDismissError: () => void;
}

// ============================================================================
// Main Voice Assistant Content Component
// ============================================================================

const VoiceAssistantContent: React.FC<VoiceAssistantContentProps> = ({
  state,
  transcript,
  interimTranscript,
  visualizationData,
  settings,
  commandHistory,
  selectedCommand,
  isProcessing,
  lastResponse,
  error,
  onToggleListening,
  onSettingsChange,
  onReExecuteCommand,
  onDeleteCommand,
  onClearHistory,
  onSelectCommand,
  onDismissError,
}) => {
  const [activeView, setActiveView] = React.useState<'main' | 'history' | 'settings'>('main');
  const [showSettings, setShowSettings] = React.useState(false);

  const handleQuickAction = (action: string): void => {
    // Quick action handler for toolbar buttons
    console.log('Quick action:', action);
  };

  return (
    <div className={`gassist-voice-assistant state-${state} ${settings.ui.compactMode ? 'compact' : ''}`}>
      {/* Header */}
      <div className="gassist-header">
        <div className="gassist-title">
          <i className="fa fa-microphone-alt" />
          <span>G-Assist</span>
        </div>

        <div className="gassist-header-actions">
          <button
            className="gassist-header-btn"
            onClick={() => setActiveView('history')}
            title="Command History"
          >
            <i className="fa fa-history" />
            <span className="badge">{commandHistory.length}</span>
          </button>

          <QuickSettings
            settings={settings}
            onSettingsChange={onSettingsChange}
          />
        </div>
      </div>

      {/* Main View */}
      {activeView === 'main' && (
        <div className="gassist-main-view">
          {/* Visual Feedback */}
          {settings.ui.showVisualizer && (
            <div className="gassist-visualizer-container">
              <VisualFeedback
                state={state}
                visualizationData={visualizationData}
                size={settings.ui.compactMode ? 80 : 120}
              />
            </div>
          )}

          {/* Status Badge */}
          <StatusBadge
            state={state}
            transcript={interimTranscript || transcript}
          />

          {/* Transcript Display */}
          <div className="gassist-transcript-container">
            <p className={`transcript-text ${interimTranscript ? 'has-interim' : ''}`}>
              {transcript || interimTranscript || (
                <span className="transcript-placeholder">
                  {state === 'listening'
                    ? 'Listening... Speak a command'
                    : 'Press the microphone button to start'}
                </span>
              )}
            </p>
            {interimTranscript && (
              <p className="transcript-interim">{interimTranscript}</p>
            )}
          </div>

          {/* Response Display */}
          {lastResponse && !error && (
            <div className="gassist-response-container">
              <div className="response-header">
                <i className="fa fa-comment-dots" />
                <span>Response</span>
              </div>
              <p className="response-text">{lastResponse}</p>
            </div>
          )}

          {/* Error Display */}
          {error && (
            <div className="gassist-error-container">
              <div className="error-header">
                <i className="fa fa-exclamation-triangle" />
                <span>Error</span>
                <button className="error-dismiss" onClick={onDismissError}>
                  <i className="fa fa-times" />
                </button>
              </div>
              <p className="error-text">{error}</p>
            </div>
          )}

          {/* Controls */}
          <div className="gassist-controls">
            <button
              className={`gassist-mic-button ${state}`}
              onClick={onToggleListening}
              title={state === 'listening' ? 'Stop listening' : 'Start listening'}
            >
              <i
                className={`fa ${
                  state === 'listening' ? 'fa-stop' : 'fa-microphone'
                }`}
              />
            </button>

            <div className="gassist-secondary-controls">
              <button
                className="gassist-control-btn"
                onClick={() => setActiveView('settings')}
                title="Settings"
              >
                <i className="fa fa-cog" />
              </button>

              <button
                className="gassist-control-btn"
                onClick={() => setActiveView('history')}
                title="History"
              >
                <i className="fa fa-history" />
              </button>
            </div>
          </div>

          {/* Language Selector */}
          <div className="gassist-language-container">
            <LanguageSelector
              currentLanguage={settings.speechRecognition.language as SupportedLanguage}
              onLanguageChange={(lang) =>
                onSettingsChange({
                  speechRecognition: { ...settings.speechRecognition, language: lang },
                })
              }
              compact
            />
          </div>
        </div>
      )}

      {/* History View */}
      {activeView === 'history' && (
        <div className="gassist-history-view">
          <div className="gassist-history-header">
            <button
              className="history-back-btn"
              onClick={() => setActiveView('main')}
            >
              <i className="fa fa-arrow-left" />
              Back
            </button>
            <h3>Command History</h3>
          </div>

          <div className="gassist-history-content">
            <CommandHistory
              commands={commandHistory}
              onReExecute={onReExecuteCommand}
              onDelete={onDeleteCommand}
              onClear={onClearHistory}
            />
            <CommandDetail
              command={selectedCommand}
              onReExecute={onReExecuteCommand}
              onClose={() => onSelectCommand(null as any)}
            />
          </div>
        </div>
      )}

      {/* Settings View */}
      {activeView === 'settings' && (
        <div className="gassist-settings-view">
          <div className="gassist-settings-header">
            <button
              className="settings-back-btn"
              onClick={() => setActiveView('main')}
            >
              <i className="fa fa-arrow-left" />
              Back
            </button>
            <h3>Settings</h3>
          </div>

          <SettingsPanel
            settings={settings}
            onSettingsChange={onSettingsChange}
          />
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Main Widget Class
// ============================================================================

@injectable()
export class VoiceAssistantPanel extends ReactWidget {
  static readonly ID = 'si-gassist:voice-assistant';
  static readonly LABEL = 'G-Assist Voice Assistant';

  @inject(MessageService)
  protected readonly messageService!: MessageService;

  @inject(OpenerService)
  protected readonly openerService!: OpenerService;

  // Service instances
  private speechRecognition: SpeechRecognitionService;
  private commandParser: CommandParser;
  private commandHandlers: VoiceCommandHandlers;
  private commandContext: CommandHandlerContext;

  // State
  private state: SpeechRecognitionState = 'idle';
  private transcript = '';
  private interimTranscript = '';
  private visualizationData: AudioVisualizationData | null = null;
  private settings: VoiceSettings = DEFAULT_VOICE_SETTINGS;
  private commandHistory: VoiceCommand[] = [];
  private selectedCommand: VoiceCommand | null = null;
  private isProcessing = false;
  private lastResponse = '';
  private error: string | null = null;
  private currentTranscriptStartTime = 0;

  // Animation frame ID for visualizer updates
  private visualizerInterval: ReturnType<typeof setInterval> | null = null;

  constructor() {
    super();
    this.speechRecognition = new SpeechRecognitionService(this.settings.speechRecognition);
    this.commandParser = new CommandParser();
    this.commandContext = this.createCommandContext();
    this.commandHandlers = new VoiceCommandHandlers(this.commandContext);
  }

  @postConstruct()
  protected async init(): Promise<void> {
    this.id = VoiceAssistantPanel.ID;
    this.title.label = VoiceAssistantPanel.LABEL;
    this.title.caption = 'Voice-controlled AI assistant';
    this.title.closable = true;
    this.title.iconClass = 'fa fa-microphone-alt';
    this.addClass('si-gassist-voice-assistant');
    this.update();

    // Load settings from storage
    await this.loadSettings();

    // Set up speech recognition event handlers
    this.setupSpeechRecognitionHandlers();

    // Start visualizer update loop
    this.startVisualizerLoop();

    // Check browser support
    this.checkBrowserSupport();
  }

  protected render(): React.ReactNode {
    return (
      <VoiceAssistantContent
        state={this.state}
        transcript={this.transcript}
        interimTranscript={this.interimTranscript}
        visualizationData={this.visualizationData}
        settings={this.settings}
        commandHistory={this.commandHistory}
        selectedCommand={this.selectedCommand}
        isProcessing={this.isProcessing}
        lastResponse={this.lastResponse}
        error={this.error}
        onToggleListening={this.handleToggleListening}
        onSettingsChange={this.handleSettingsChange}
        onReExecuteCommand={this.handleReExecuteCommand}
        onDeleteCommand={this.handleDeleteCommand}
        onClearHistory={this.handleClearHistory}
        onSelectCommand={this.handleSelectCommand}
        onDismissError={this.handleDismissError}
      />
    );
  }

  // ========================================================================
  // Speech Recognition Setup
  // ========================================================================

  private setupSpeechRecognitionHandlers(): void {
    this.speechRecognition.on('listening_started', () => {
      this.state = 'listening';
      this.transcript = '';
      this.interimTranscript = '';
      this.currentTranscriptStartTime = Date.now();
      this.update();
    });

    this.speechRecognition.on('listening_stopped', () => {
      if (this.state !== 'processing') {
        this.state = 'idle';
      }
      this.update();
    });

    this.speechRecognition.on('transcript_update', (event: GassistEvent) => {
      const data = event.data as {
        transcript: string;
        interim: string;
        isFinal: boolean;
      };

      if (data.isFinal) {
        this.transcript = data.transcript;
        this.interimTranscript = '';
        this.processTranscript(data.transcript);
      } else {
        this.interimTranscript = data.interim;
      }
      this.update();
    });

    this.speechRecognition.on('command_recognized', (event: GassistEvent) => {
      const data = event.data as {
        transcript: string;
        confidence: number;
      };
      console.log('[G-Assist] Command recognized:', data.transcript, data.confidence);
    });

    this.speechRecognition.on('error', (event: GassistEvent) => {
      const data = event.data as {
        error: string;
        message: string;
      };
      this.error = data.message;
      this.state = 'error';
      this.update();
    });
  }

  // ========================================================================
  // Command Processing
  // ========================================================================

  private async processTranscript(transcript: string): Promise<void> {
    if (!transcript.trim()) return;

    this.state = 'processing';
    this.isProcessing = true;
    this.update();

    try {
      // Parse the command
      const parsedCommand = this.commandParser.parse(transcript);

      // Create voice command record
      const voiceCommand: VoiceCommand = {
        id: `cmd_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        transcript,
        timestamp: this.currentTranscriptStartTime,
        intent: parsedCommand.intent,
        parameters: parsedCommand.parameters,
        status: 'pending',
        language: this.settings.speechRecognition.language,
        confidence: parsedCommand.confidence,
      };

      // Add to history
      this.addToHistory(voiceCommand);

      // Check if auto-execute is enabled
      if (this.settings.commands.autoExecute || this.settings.commands.confirmBeforeExecute) {
        await this.executeCommand(voiceCommand, parsedCommand);
      } else {
        voiceCommand.status = 'completed';
        voiceCommand.result = {
          success: true,
          message: `Command recognized: ${parsedCommand.intent}`,
          executionTime: Date.now() - voiceCommand.timestamp,
        };
        this.updateCommandInHistory(voiceCommand);
      }
    } catch (error) {
      this.error = error instanceof Error ? error.message : 'Unknown error occurred';
      console.error('[G-Assist] Error processing command:', error);
    } finally {
      this.isProcessing = false;
      if (this.state === 'processing') {
        this.state = this.speechRecognition.isListening() ? 'listening' : 'idle';
      }
      this.update();
    }
  }

  private async executeCommand(
    voiceCommand: VoiceCommand,
    parsedCommand: ParsedCommand
  ): Promise<void> {
    voiceCommand.status = 'processing';
    this.updateCommandInHistory(voiceCommand);

    try {
      const result = await this.commandHandlers.execute(parsedCommand);

      voiceCommand.status = result.success ? 'completed' : 'failed';
      voiceCommand.result = result;

      if (result.message) {
        this.lastResponse = result.message;

        // Speak response if enabled
        if (this.settings.voiceOutput.enabled && result.message) {
          this.speak(result.message);
        }
      }

      if (!result.success && result.message) {
        voiceCommand.errorMessage = result.message;
        this.error = result.message;
      }

      this.commandHandlers.setLastCommand(parsedCommand);
    } catch (error) {
      voiceCommand.status = 'failed';
      voiceCommand.errorMessage = error instanceof Error ? error.message : 'Unknown error';
      this.error = voiceCommand.errorMessage;
    }

    this.updateCommandInHistory(voiceCommand);
  }

  // ========================================================================
  // Command History Management
  // ========================================================================

  private addToHistory(command: VoiceCommand): void {
    this.commandHistory.unshift(command);

    // Trim history if needed
    if (this.commandHistory.length > this.settings.commands.historySize) {
      this.commandHistory = this.commandHistory.slice(0, this.settings.commands.historySize);
    }

    this.saveHistory();
  }

  private updateCommandInHistory(command: VoiceCommand): void {
    const index = this.commandHistory.findIndex((c) => c.id === command.id);
    if (index !== -1) {
      this.commandHistory[index] = command;
    }
    this.saveHistory();
  }

  private saveHistory(): void {
    if (this.settings.commands.historyEnabled) {
      try {
        const historyToSave = this.commandHistory.slice(0, 100); // Limit stored history
        localStorage.setItem('gassist_command_history', JSON.stringify(historyToSave));
      } catch (error) {
        console.warn('[G-Assist] Failed to save history:', error);
      }
    }
  }

  private async loadHistory(): Promise<void> {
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

  private async loadSettings(): Promise<void> {
    try {
      const saved = localStorage.getItem('gassist_settings');
      if (saved) {
        this.settings = { ...this.settings, ...JSON.parse(saved) };
      }
    } catch (error) {
      console.warn('[G-Assist] Failed to load settings:', error);
    }

    // Update speech recognition with loaded settings
    this.speechRecognition.updateConfig(this.settings.speechRecognition);

    // Load history
    await this.loadHistory();
  }

  private saveSettings(): void {
    try {
      localStorage.setItem('gassist_settings', JSON.stringify(this.settings));
    } catch (error) {
      console.warn('[G-Assist] Failed to save settings:', error);
    }
  }

  // ========================================================================
  // Text-to-Speech
  // ========================================================================

  private speak(text: string): void {
    if (!('speechSynthesis' in window)) return;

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
  // Visualizer Loop
  // ========================================================================

  private startVisualizerLoop(): void {
    this.visualizerInterval = setInterval(() => {
      if (this.state === 'listening' && this.settings.ui.showVisualizer) {
        this.visualizationData = this.speechRecognition.getVisualizationData();
        this.update();
      }
    }, 50); // 20fps update rate
  }

  // ========================================================================
  // Browser Support Check
  // ========================================================================

  private checkBrowserSupport(): void {
    const supportInfo = SpeechRecognitionService.getSupportInfo();

    if (!supportInfo.supported) {
      this.messageService.warn(
        'Voice assistant has limited support in this browser. Consider using Chrome, Edge, or Safari for full functionality.'
      );

      // Show recommendations
      supportInfo.recommendations.forEach((rec) => {
        console.warn('[G-Assist]', rec);
      });
    }
  }

  // ========================================================================
  // Event Handlers
  // ========================================================================

  private handleToggleListening = async (): Promise<void> => {
    if (this.state === 'listening') {
      await this.speechRecognition.stop();
    } else {
      this.error = null;
      await this.speechRecognition.start();
    }
  };

  private handleSettingsChange = (newSettings: Partial<VoiceSettings>): void => {
    this.settings = { ...this.settings, ...newSettings };

    // Update speech recognition config
    if (newSettings.speechRecognition) {
      this.speechRecognition.updateConfig(newSettings.speechRecognition);
    }

    this.saveSettings();
    this.update();
  };

  private handleReExecuteCommand = async (command: VoiceCommand): Promise<void> => {
    const parsedCommand: ParsedCommand = {
      intent: command.intent,
      confidence: command.confidence,
      parameters: command.parameters,
      matchedPattern: '',
      originalTranscript: command.transcript,
    };

    await this.executeCommand(command, parsedCommand);
  };

  private handleDeleteCommand = (commandId: string): void => {
    this.commandHistory = this.commandHistory.filter((c) => c.id !== commandId);
    if (this.selectedCommand?.id === commandId) {
      this.selectedCommand = null;
    }
    this.saveHistory();
    this.update();
  };

  private handleClearHistory = (): void => {
    this.commandHistory = [];
    this.selectedCommand = null;
    this.saveHistory();
    this.update();
  };

  private handleSelectCommand = (command: VoiceCommand): void => {
    this.selectedCommand = command;
    this.update();
  };

  private handleDismissError = (): void => {
    this.error = null;
    this.update();
  };

  // ========================================================================
  // Command Context Factory
  // ========================================================================

  private createCommandContext(): CommandHandlerContext {
    return {
      // IDE Operations
      async openFile(fileName: string): Promise<void> {
        console.log('[G-Assist] Opening file:', fileName);
        // Implementation would use Theia's opener service
      },

      async saveFile(): Promise<void> {
        console.log('[G-Assist] Saving file');
        // Implementation would use editor service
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
        return '// Selected code would be retrieved here';
      },

      async getCurrentFile(): Promise<string | null> {
        return null;
      },

      // AI Operations
      async generateCode(prompt: string, language?: string): Promise<string> {
        return `// Generated ${language} code for: ${prompt}\n// (AI integration pending)`;
      },

      async explainCode(code: string, detail?: string): Promise<string> {
        return `// Explanation (${detail} detail) for: ${code}`;
      },

      async refactorCode(code: string): Promise<string> {
        return `// Refactored version of: ${code}`;
      },

      async optimizeCode(code: string): Promise<string> {
        return `// Optimized version of: ${code}`;
      },

      async askQuestion(question: string): Promise<string> {
        return `Answer to: ${question} (AI integration pending)`;
      },

      // Godot Operations
      async createGodotScene(sceneType: string, name?: string): Promise<string> {
        return `[node]\nname = "${name || sceneType}"\ntype = "${sceneType}"`;
      },

      async createGodotScript(scriptType: string, extendsClass?: string): Promise<string> {
        return `extends ${extendsClass || 'Node'}\n\n# ${scriptType} script`;
      },

      async addGodotNode(nodeType: string): Promise<void> {
        console.log('[G-Assist] Adding Godot node:', nodeType);
      },

      async createShader(shaderType: string): Promise<string> {
        return `shader_type ${shaderType};\n\nvoid fragment() {\n\t// Shader code`;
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
        console.log('[G-Assist] Message:', type, message);
      },
    };
  }

  // ========================================================================
  // Dispose
  // ========================================================================

  dispose(): void {
    if (this.visualizerInterval) {
      clearInterval(this.visualizerInterval);
    }
    this.speechRecognition.dispose();
    super.dispose();
  }
}

// ============================================================================
// Export
// ============================================================================

export default VoiceAssistantPanel;
