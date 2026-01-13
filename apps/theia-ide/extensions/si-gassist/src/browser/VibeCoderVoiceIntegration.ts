/**
 * VibeCoder Voice Integration Service
 *
 * Integrates the voice pipeline with VibeCoder for voice-to-code functionality.
 * Enables speaking commands to generate, edit, and refactor code.
 *
 * Pipeline: Voice -> STT -> Command Parser -> VibeCoder -> TTS -> Audio
 *
 * Features:
 * - Voice command routing to VibeCoder
 * - Streaming code generation with voice feedback
 * - Interruption handling during code generation
 * - Hot-reload integration for Godot
 * - Context-aware command processing
 *
 * @module VibeCoderVoiceIntegration
 */

import { EventEmitter } from '@theia/core/lib/common/event';
import { VoicePipelineClient, VoiceCommandData } from './VoicePipelineClient';

// ============================================================================
// Types
// ============================================================================

export interface VibeCoderVoiceConfig {
  // Voice pipeline settings
  voicePipelineUrl: string;
  voicePipelineToken?: string;

  // Input mode
  inputMode: 'push-to-talk' | 'voice-activation' | 'continuous';

  // VibeCoder integration
  vibeCoderEnabled: boolean;
  autoApplyChanges: boolean;
  showDiffPreview: boolean;

  // Hot reload
  enableHotReload: boolean;
  hotReloadDelay: number;

  // TTS
  ttsEnabled: boolean;
  speakCodeChanges: boolean;

  // Interruption
  enableInterruption: boolean;
  interruptPhrasePatterns: string[];
}

export const DEFAULT_VIBECODER_VOICE_CONFIG: VibeCoderVoiceConfig = {
  voicePipelineUrl: 'ws://localhost:8787/ws/voice',
  voicePipelineToken: '',
  inputMode: 'push-to-talk',
  vibeCoderEnabled: true,
  autoApplyChanges: false,
  showDiffPreview: true,
  enableHotReload: true,
  hotReloadDelay: 500,
  ttsEnabled: true,
  speakCodeChanges: true,
  enableInterruption: true,
  interruptPhrasePatterns: ['stop', 'cancel', 'never mind', 'wait', 'hold on'],
};

export interface CodeChangeRequest {
  command: VoiceCommandData;
  filePath?: string;
  position?: { line: number; column: number };
  context?: {
    language?: string;
    surroundingCode?: string;
    projectName?: string;
  };
}

export interface CodeChangeResult {
  success: boolean;
  changes?: {
    filePath: string;
    oldCode: string;
    newCode: string;
    diff: string;
  }[];
  message?: string;
  error?: string;
  hotReloadTriggered?: boolean;
}

export type VibeCoderIntegrationState = 'idle' | 'listening' | 'processing' | 'applying' | 'responding';

// ============================================================================
// VibeCoder Voice Integration Service
// ============================================================================

export class VibeCoderVoiceIntegration extends EventEmitter {
  private config: VibeCoderVoiceConfig;
  private voiceClient: VoicePipelineClient;
  private state: VibeCoderIntegrationState = 'idle';
  private currentTranscript: string = '';
  private pendingChanges: CodeChangeResult[] = [];
  private processingCommand: boolean = false;

  // VibeCoder service (injected)
  private vibeCoderService: any = null;

  constructor(config: Partial<VibeCoderVoiceConfig> = {}) {
    super();
    this.config = { ...DEFAULT_VIBECODER_VOICE_CONFIG, ...config };

    this.voiceClient = new VoicePipelineClient({
      url: this.config.voicePipelineUrl,
      token: this.config.voicePipelineToken,
      inputMode: this.config.inputMode,
      ttsEnabled: this.config.ttsEnabled,
      enableInterruption: this.config.enableInterruption,
    });

    this.setupVoiceClientHandlers();
  }

  /**
   * Set the VibeCoder service instance
   */
  setVibeCoderService(service: any): void {
    this.vibeCoderService = service;
  }

  /**
   * Initialize the voice integration
   */
  async initialize(): Promise<void> {
    await this.voiceClient.connect();
    this.emit('initialized');
  }

  /**
   * Start listening for voice commands
   */
  startListening(): void {
    this.state = 'listening';
    this.emit('state-changed', this.state);
  }

  /**
   * Stop listening
   */
  stopListening(): void {
    if (this.state === 'listening') {
      this.state = 'idle';
      this.emit('state-changed', this.state);
    }
  }

  /**
   * Handle voice command transcription
   */
  private async handleTranscript(data: { text: string; confidence?: number }): Promise<void> {
    this.currentTranscript = data.text;

    // Check for interrupt phrases
    if (this.isInterruptPhrase(data.text)) {
      this.handleInterrupt();
      return;
    }

    this.emit('transcript', data.text);
  }

  /**
   * Handle voice command recognized
   */
  private async handleCommand(command: VoiceCommandData): Promise<void> {
    if (this.processingCommand) {
      // If already processing, check for interrupt
      if (command.type === 'interrupt') {
        this.handleInterrupt();
      }
      return;
    }

    this.processingCommand = true;
    this.state = 'processing';
    this.emit('state-changed', this.state);

    try {
      // Route command based on type
      switch (command.type) {
        case 'code':
          await this.handleCodeCommand(command);
          break;

        case 'godot':
          await this.handleGodotCommand(command);
          break;

        case 'asset':
          await this.handleAssetCommand(command);
          break;

        case 'navigation':
          await this.handleNavigationCommand(command);
          break;

        case 'system':
          await this.handleSystemCommand(command);
          break;

        default:
          await this.handleChatCommand(command);
      }
    } catch (error) {
      this.emit('error', error);
    } finally {
      this.processingCommand = false;
      if (this.state === 'processing') {
        this.state = 'idle';
        this.emit('state-changed', this.state);
      }
    }
  }

  /**
   * Handle code-related voice commands
   */
  private async handleCodeCommand(command: VoiceCommandData): Promise<void> {
    if (!this.vibeCoderService) {
      this.emit('error', new Error('VibeCoder service not available'));
      return;
    }

    const request: CodeChangeRequest = {
      command,
      context: await this.getCurrentContext(),
    };

    this.emit('code-request', request);

    // Process with VibeCoder
    const result = await this.processCodeWithVibeCoder(request);

    if (result.success && result.changes) {
      this.state = 'applying';
      this.emit('state-changed', this.state);

      if (this.config.showDiffPreview) {
        this.pendingChanges.push(result);
        this.emit('diff-preview', result.changes);
      }

      if (this.config.autoApplyChanges) {
        await this.applyCodeChanges(result.changes);
      }

      // Trigger hot reload if enabled
      if (this.config.enableHotReload) {
        await this.triggerHotReload();
      }

      // Speak response
      if (this.config.speakCodeChanges && result.message) {
        this.emit('speak', result.message);
      }
    } else if (result.error) {
      this.emit('error', new Error(result.error));
    }

    this.state = 'idle';
    this.emit('state-changed', this.state);
  }

  /**
   * Process code with VibeCoder service
   */
  private async processCodeWithVibeCoder(request: CodeChangeRequest): Promise<CodeChangeResult> {
    try {
      // Build prompt from command
      const prompt = this.buildPromptFromCommand(request.command);

      // Call VibeCoder to generate code
      const response = await this.vibeCoderService.generateCode({
        prompt,
        context: request.context,
        streaming: false,
      });

      if (response.success) {
        return {
          success: true,
          changes: response.changes || [],
          message: this.buildSuccessMessage(response.changes?.length || 0),
        };
      } else {
        return {
          success: false,
          error: response.error || 'Failed to generate code',
        };
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Apply code changes
   */
  private async applyCodeChanges(changes: CodeChangeResult['changes']): Promise<void> {
    if (!changes || changes.length === 0) {
      return;
    }

    for (const change of changes) {
      await this.vibeCoderService?.applyChange({
        filePath: change.filePath,
        newCode: change.newCode,
      });
    }

    this.emit('changes-applied', changes);
  }

  /**
   * Handle Godot-related voice commands
   */
  private async handleGodotCommand(command: VoiceCommandData): Promise<void> {
    const action = command.parameters.action as string || command.intent;

    switch (action) {
      case 'create_scene':
        const sceneType = command.parameters.sceneType || '2D';
        const sceneName = command.parameters.name || 'NewScene';
        this.emit('godot-create-scene', { sceneType, sceneName });
        this.emit('speak', `Creating ${sceneType} scene ${sceneName}`);
        break;

      case 'add_node':
        const nodeType = command.parameters.nodeType || 'Node';
        this.emit('godot-add-node', { nodeType });
        this.emit('speak', `Adding ${nodeType} node`);
        break;

      case 'reload':
        await this.triggerHotReload();
        this.emit('speak', 'Reloading scene');
        break;

      default:
        this.emit('speak', `Executing Godot command: ${action}`);
    }
  }

  /**
   * Handle asset generation commands
   */
  private async handleAssetCommand(command: VoiceCommandData): Promise<void> {
    const assetType = command.parameters.assetType || 'sprite';
    const description = command.parameters.description || '';

    this.emit('asset-generate', { assetType, description });
    this.emit('speak', `Generating ${assetType}${description ? ': ' + description : ''}`);
  }

  /**
   * Handle navigation commands
   */
  private async handleNavigationCommand(command: VoiceCommandData): Promise<void> {
    const target = command.parameters.target as string;

    if (target) {
      this.emit('navigate', { target });
    }
  }

  /**
   * Handle system commands
   */
  private async handleSystemCommand(command: VoiceCommandData): Promise<void> {
    const action = command.parameters.action as string;

    switch (action) {
      case 'save':
        this.emit('system-save');
        this.emit('speak', 'Saving project');
        break;

      case 'run':
      case 'play':
        this.emit('system-run');
        this.emit('speak', 'Running project');
        break;

      case 'stop':
        this.emit('system-stop');
        break;

      default:
        this.emit('system-command', command);
    }
  }

  /**
   * Handle chat/conversational commands
   */
  private async handleChatCommand(command: VoiceCommandData): Promise<void> {
    // Pass through to VibeCoder for chat response
    if (this.vibeCoderService) {
      const response = await this.vibeCoderService.chat(command.rawText);
      this.emit('chat-response', response);

      if (this.config.ttsEnabled && response) {
        this.emit('speak', response);
      }
    }
  }

  /**
   * Handle interruption
   */
  private handleInterrupt(): void {
    // Cancel any pending operations
    this.processingCommand = false;
    this.pendingChanges = [];

    // Stop audio
    this.voiceClient.stopAudio();

    // Notify
    this.state = 'idle';
    this.emit('state-changed', this.state);
    this.emit('interrupted');
  }

  /**
   * Trigger hot reload in Godot
   */
  private async triggerHotReload(): Promise<void> {
    this.emit('hot-reload-triggered');

    // Delay to allow changes to be applied
    setTimeout(() => {
      this.emit('hot-reload-complete');
    }, this.config.hotReloadDelay);
  }

  /**
   * Check if text is an interrupt phrase
   */
  private isInterruptPhrase(text: string): boolean {
    const lowerText = text.toLowerCase().trim();
    return this.config.interruptPhrasePatterns.some(pattern =>
      lowerText.includes(pattern.toLowerCase())
    );
  }

  /**
   * Build prompt from voice command
   */
  private buildPromptFromCommand(command: VoiceCommandData): string {
    const intent = command.intent.replace(/_/g, ' ');
    const rawText = command.rawText;

    // Combine intent and raw text for better context
    return `${intent}: ${rawText}`;
  }

  /**
   * Build success message for TTS
   */
  private buildSuccessMessage(changeCount: number): string {
    if (changeCount === 0) {
      return 'I understood your request, but no changes were needed.';
    } else if (changeCount === 1) {
      return 'I\'ve made the change to your code. You can review it in the diff panel.';
    } else {
      return `I've made ${changeCount} changes to your code. You can review them in the diff panel.`;
    }
  }

  /**
   * Get current code context
   */
  private async getCurrentContext(): Promise<CodeChangeRequest['context']> {
    // This would be populated by the editor service
    return {
      language: 'typescript',
    };
  }

  /**
   * Setup voice client event handlers
   */
  private setupVoiceClientHandlers(): void {
    this.voiceClient.on('state-changed', (state: string) => {
      this.emit('voice-state-changed', state);
    });

    this.voiceClient.on('transcript', (data: { text: string }) => {
      this.handleTranscript(data);
    });

    this.voiceClient.on('command', (command: VoiceCommandData) => {
      this.handleCommand(command);
    });

    this.voiceClient.on('response', (data: { text: string }) => {
      this.emit('response', data);
    });

    this.voiceClient.on('interrupted', () => {
      this.handleInterrupt();
    });

    this.voiceClient.on('error', (error: Error) => {
      this.emit('error', error);
    });
  }

  /**
   * Apply pending changes
   */
  async applyPendingChanges(): Promise<void> {
    for (const result of this.pendingChanges) {
      if (result.changes) {
        await this.applyCodeChanges(result.changes);
      }
    }
    this.pendingChanges = [];
  }

  /**
   * Reject pending changes
   */
  rejectPendingChanges(): void {
    this.pendingChanges = [];
    this.emit('changes-rejected');
  }

  /**
   * Get current state
   */
  getState(): VibeCoderIntegrationState {
    return this.state;
  }

  /**
   * Get current transcript
   */
  getCurrentTranscript(): string {
    return this.currentTranscript;
  }

  /**
   * Get pending changes
   */
  getPendingChanges(): CodeChangeResult[] {
    return [...this.pendingChanges];
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<VibeCoderVoiceConfig>): void {
    this.config = { ...this.config, ...config };
    this.voiceClient.updateConfig({
      inputMode: this.config.inputMode,
      ttsEnabled: this.config.ttsEnabled,
      enableInterruption: this.config.enableInterruption,
    });
  }

  /**
   * Get configuration
   */
  getConfig(): VibeCoderVoiceConfig {
    return { ...this.config };
  }

  /**
   * Dispose of resources
   */
  dispose(): void {
    this.voiceClient.dispose();
    this.removeAllListeners();
  }
}

// ============================================================================
// Factory Functions
// ============================================================================

export function createVibeCoderVoiceIntegration(
  config?: Partial<VibeCoderVoiceConfig>
): VibeCoderVoiceIntegration {
  return new VibeCoderVoiceIntegration(config);
}

// ============================================================================
// Re-exports
// ============================================================================

export type {
  VibeCoderVoiceConfig,
  CodeChangeRequest,
  CodeChangeResult,
  VibeCoderIntegrationState,
};
export { DEFAULT_VIBECODER_VOICE_CONFIG };
