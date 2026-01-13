/**
 * Game Context Integration for Voice Commands
 *
 * Provides intelligent voice command processing with awareness of
 * current game state, scene context, and player actions.
 *
 * Features:
 * - Context-aware command recognition
 * - Scene-aware voice commands
 * - Player state tracking
 * - Spatial audio processing
 * - Multiplayer voice chat
 * - Real-time command feedback
 */

import type {
  VoiceCommand,
  CommandType,
  PipelineResult,
  STTResult,
  TTSResult,
  VoiceCommandRequest,
  Env,
} from './types.js';

// ============================================================================
// Type Definitions
// ============================================================================

export interface GameContext {
  // Scene information
  current_scene: string;
  scene_type: '2d' | '3d' | 'ui';
  active_nodes: string[];
  selected_nodes: string[];

  // Player information
  player_position: [number, number, number];
  player_rotation: [number, number, number];
  player_velocity: [number, number, number];
  player_state: PlayerState;

  // Game state
  game_mode: 'edit' | 'play' | 'pause';
  time_scale: number;
  is_multiplayer: boolean;
  player_count: number;

  // Environment
  nearby_objects: NearbyObject[];
  visible_objects: string[];
  interactable_objects: string[];

  // Session
  session_id: string;
  user_id: string;
  timestamp: number;
}

export interface PlayerState {
  health: number;
  max_health: number;
  energy: number;
  max_energy: number;
  inventory: InventoryItem[];
  current_weapon?: string;
  is_grounded: boolean;
  is_sprinting: boolean;
  is_crouching: boolean;
}

export interface InventoryItem {
  id: string;
  name: string;
  type: string;
  quantity: number;
  max_stack: number;
}

export interface NearbyObject {
  id: string;
  name: string;
  type: string;
  distance: number;
  direction: [number, number, number];
  is_interactable: boolean;
  is_visible: boolean;
}

export interface ContextualCommand extends VoiceCommand {
  // Context information
  game_context: GameContext;
  confidence_boost: number;
  context_matches: string[];

  // Execution info
  requires_scene_update: boolean;
  requires_asset_generation: boolean;
  estimated_duration: number;
}

export interface CommandExecutionContext {
  // Original command
  command: VoiceCommand;
  context: GameContext;

  // Processing
  recognized_intents: RecognizedIntent[];
  selected_intent: RecognizedIntent | null;
  extracted_parameters: Record<string, unknown>;

  // Execution
  execution_plan: ExecutionStep[];
  status: 'pending' | 'executing' | 'completed' | 'failed';
  error?: string;
}

export interface RecognizedIntent {
  intent: string;
  confidence: number;
  parameters: Record<string, unknown>;
  required_context: string[];
  context_confidence: number;
}

export interface ExecutionStep {
  type: 'scene_update' | 'code_generation' | 'asset_generation' | 'audio_feedback' | 'visual_feedback';
  description: string;
  parameters: Record<string, unknown>;
  estimated_duration: number;
  dependencies: string[];
}

// ============================================================================
// Game Context Manager
// ============================================================================

export class GameContextManager {
  private currentContext: Map<string, GameContext> = new Map();
  private contextHistory: Map<string, GameContext[]> = new Map();
  private maxHistoryLength = 100;

  constructor(private env?: Env) {}

  /**
   * Update game context for a session
   */
  updateContext(sessionId: string, context: Partial<GameContext>): void {
    const existing = this.currentContext.get(sessionId) || this.createDefaultContext(sessionId);
    const updated = { ...existing, ...context, timestamp: Date.now() };

    // Store in history
    this.addToHistory(sessionId, updated);

    // Update current
    this.currentContext.set(sessionId, updated);
  }

  /**
   * Get current context for session
   */
  getContext(sessionId: string): GameContext | undefined {
    return this.currentContext.get(sessionId);
  }

  /**
   * Get context history for session
   */
  getContextHistory(sessionId: string): GameContext[] {
    return this.contextHistory.get(sessionId) || [];
  }

  /**
   * Analyze context relevance for command
   */
  analyzeContextRelevance(command: VoiceCommand, context: GameContext): number {
    let relevance = 0;

    // Scene relevance
    if (command.type === 'godot') {
      relevance += 0.3;
      if (command.parameters['sceneType'] === context.scene_type + '_scene') {
        relevance += 0.2;
      }
    }

    // Asset relevance
    if (command.type === 'asset') {
      relevance += 0.2;
      const assetType = command.parameters['assetType'];
      if (assetType && this.isAssetRelevantInScene(assetType, context)) {
        relevance += 0.3;
      }
    }

    // Code relevance
    if (command.type === 'code') {
      relevance += 0.2;
    }

    // Navigation relevance
    if (command.type === 'navigation') {
      relevance += 0.3;
      if (context.game_mode === 'edit') {
        relevance += 0.2;
      }
    }

    // System command relevance
    if (command.type === 'system') {
      relevance += 0.4;
    }

    return Math.min(relevance, 1.0);
  }

  /**
   * Enhance command with context
   */
  enhanceCommandWithContext(command: VoiceCommand, sessionId: string): ContextualCommand {
    const context = this.getContext(sessionId) || this.createDefaultContext(sessionId);
    const relevance = this.analyzeContextRelevance(command, context);
    const contextMatches = this.findContextMatches(command, context);

    return {
      ...command,
      game_context: context,
      confidence_boost: relevance * 0.2, // Boost confidence by up to 20%
      context_matches: contextMatches,
      requires_scene_update: this.requiresSceneUpdate(command, context),
      requires_asset_generation: this.requiresAssetGeneration(command, context),
      estimated_duration: this.estimateCommandDuration(command, context),
    };
  }

  /**
   * Find context matches for command
   */
  private findContextMatches(command: VoiceCommand, context: GameContext): string[] {
    const matches: string[] = [];

    // Check scene type
    if (command.parameters['sceneType']) {
      const sceneType = command.parameters['sceneType'] as string;
      if (sceneType.includes(context.scene_type)) {
        matches.push('scene_type');
      }
    }

    // Check selected nodes
    if (context.selected_nodes.length > 0) {
      matches.push('has_selection');
    }

    // Check nearby objects
    if (command.parameters['target']) {
      const target = command.parameters['target'] as string;
      const nearby = context.nearby_objects.find(obj =>
        obj.name.toLowerCase().includes(target.toLowerCase())
      );
      if (nearby) {
        matches.push('nearby_target');
      }
    }

    // Check game mode
    if (command.type === 'code' && context.game_mode === 'edit') {
      matches.push('edit_mode');
    }

    return matches;
  }

  /**
   * Check if command requires scene update
   */
  private requiresSceneUpdate(command: VoiceCommand, context: GameContext): boolean {
    return command.type === 'godot' &&
      (command.intent === 'create_scene' || command.intent === 'modify_scene');
  }

  /**
   * Check if command requires asset generation
   */
  private requiresAssetGeneration(command: VoiceCommand, context: GameContext): boolean {
    return command.type === 'asset' && command.intent === 'generate_asset';
  }

  /**
   * Estimate command execution duration
   */
  private estimateCommandDuration(command: VoiceCommand, context: GameContext): number {
    let duration = 1000; // Base 1 second

    switch (command.type) {
      case 'godot':
        duration += 2000; // Scene operations
        break;
      case 'asset':
        duration += 10000; // Asset generation
        break;
      case 'code':
        duration += 5000; // Code generation
        break;
      case 'system':
        duration += 1000; // System commands
        break;
      default:
        duration += 500;
    }

    // Add complexity based on parameters
    const paramCount = Object.keys(command.parameters).length;
    duration += paramCount * 500;

    return duration;
  }

  /**
   * Check if asset is relevant in current scene
   */
  private isAssetRelevantInScene(assetType: string, context: GameContext): boolean {
    const type = assetType.toLowerCase();

    if (context.scene_type === '2d') {
      return ['sprite', 'texture', '2d'].some(t => type.includes(t));
    } else if (context.scene_type === '3d') {
      return ['model', 'mesh', '3d'].some(t => type.includes(t));
    }

    return true;
  }

  /**
   * Create default context
   */
  private createDefaultContext(sessionId: string): GameContext {
    return {
      current_scene: '',
      scene_type: '2d',
      active_nodes: [],
      selected_nodes: [],
      player_position: [0, 0, 0],
      player_rotation: [0, 0, 0],
      player_velocity: [0, 0, 0],
      player_state: {
        health: 100,
        max_health: 100,
        energy: 100,
        max_energy: 100,
        inventory: [],
        is_grounded: true,
        is_sprinting: false,
        is_crouching: false,
      },
      game_mode: 'edit',
      time_scale: 1.0,
      is_multiplayer: false,
      player_count: 1,
      nearby_objects: [],
      visible_objects: [],
      interactable_objects: [],
      session_id: sessionId,
      user_id: '',
      timestamp: Date.now(),
    };
  }

  /**
   * Add context to history
   */
  private addToHistory(sessionId: string, context: GameContext): void {
    let history = this.contextHistory.get(sessionId);
    if (!history) {
      history = [];
      this.contextHistory.set(sessionId, history);
    }

    history.push(context);

    // Limit history size
    if (history.length > this.maxHistoryLength) {
      history.shift();
    }
  }

  /**
   * Clear context for session
   */
  clearContext(sessionId: string): void {
    this.currentContext.delete(sessionId);
    this.contextHistory.delete(sessionId);
  }
}

// ============================================================================
// Contextual Command Executor
// ============================================================================

export class ContextualCommandExecutor {
  private contextManager: GameContextManager;
  private executionCallbacks: Map<string, (result: PipelineResult) => void> = new Map();

  constructor(contextManager: GameContextManager) {
    this.contextManager = contextManager;
  }

  /**
   * Execute contextual command
   */
  async executeCommand(command: ContextualCommand): Promise<PipelineResult> {
    const sessionId = command.session_id || command.game_context.session_id;
    const executionContext = this.createExecutionContext(command);

    try {
      executionContext.status = 'executing';

      // Execute planned steps
      const results = [];
      for (const step of executionContext.execution_plan) {
        const result = await this.executeStep(step, command);
        results.push(result);
      }

      executionContext.status = 'completed';

      return {
        success: true,
        command: command,
        response: {
          text: this.generateSuccessResponse(command, results),
          intent: command.intent,
        },
        metadata: {
          startTime: command.timestamp,
          endTime: Date.now(),
          processingTime: Date.now() - command.timestamp,
          interrupted: false,
        },
      };
    } catch (error) {
      executionContext.status = 'failed';
      executionContext.error = error instanceof Error ? error.message : 'Unknown error';

      return {
        success: false,
        error: executionContext.error,
        metadata: {
          startTime: command.timestamp,
          endTime: Date.now(),
          processingTime: Date.now() - command.timestamp,
          interrupted: false,
        },
      };
    }
  }

  /**
   * Create execution context for command
   */
  private createExecutionContext(command: ContextualCommand): CommandExecutionContext {
    const context: CommandExecutionContext = {
      command: command,
      context: command.game_context,
      recognized_intents: [],
      selected_intent: null,
      extracted_parameters: command.parameters,
      execution_plan: this.createExecutionPlan(command),
      status: 'pending',
    };

    return context;
  }

  /**
   * Create execution plan for command
   */
  private createExecutionPlan(command: ContextualCommand): ExecutionStep[] {
    const steps: ExecutionStep[] = [];

    switch (command.type) {
      case 'godot':
        steps.push({
          type: 'scene_update',
          description: 'Update scene based on voice command',
          parameters: command.parameters,
          estimated_duration: command.estimated_duration,
          dependencies: [],
        });
        break;

      case 'asset':
        steps.push({
          type: 'asset_generation',
          description: 'Generate asset from voice command',
          parameters: command.parameters,
          estimated_duration: command.estimated_duration,
          dependencies: [],
        });
        steps.push({
          type: 'scene_update',
          description: 'Add generated asset to scene',
          parameters: command.parameters,
          estimated_duration: 2000,
          dependencies: ['asset_generation'],
        });
        break;

      case 'code':
        steps.push({
          type: 'code_generation',
          description: 'Generate code from voice command',
          parameters: command.parameters,
          estimated_duration: command.estimated_duration,
          dependencies: [],
        });
        break;

      case 'navigation':
        steps.push({
          type: 'scene_update',
          description: 'Navigate to target',
          parameters: command.parameters,
          estimated_duration: 500,
          dependencies: [],
        });
        break;

      case 'system':
        steps.push({
          type: 'scene_update',
          description: 'Execute system command',
          parameters: command.parameters,
          estimated_duration: 1000,
          dependencies: [],
        });
        break;
    }

    // Always add audio feedback
    steps.push({
      type: 'audio_feedback',
      description: 'Provide audio confirmation',
      parameters: {},
      estimated_duration: 2000,
      dependencies: steps.map(s => s.type),
    });

    // Add visual feedback if supported
    if (command.game_context.scene_type !== 'ui') {
      steps.push({
        type: 'visual_feedback',
        description: 'Show visual confirmation',
        parameters: {},
        estimated_duration: 1000,
        dependencies: [],
      });
    }

    return steps;
  }

  /**
   * Execute single step
   */
  private async executeStep(step: ExecutionStep, command: ContextualCommand): Promise<unknown> {
    switch (step.type) {
      case 'scene_update':
        return this.executeSceneUpdate(step, command);
      case 'code_generation':
        return this.executeCodeGeneration(step, command);
      case 'asset_generation':
        return this.executeAssetGeneration(step, command);
      case 'audio_feedback':
        return this.executeAudioFeedback(step, command);
      case 'visual_feedback':
        return this.executeVisualFeedback(step, command);
      default:
        throw new Error(`Unknown step type: ${step.type}`);
    }
  }

  /**
   * Execute scene update
   */
  private async executeSceneUpdate(step: ExecutionStep, command: ContextualCommand): Promise<unknown> {
    // In real implementation, would call Godot integration
    console.log('[ContextualCommand] Executing scene update:', step.description);
    return { success: true };
  }

  /**
   * Execute code generation
   */
  private async executeCodeGeneration(step: ExecutionStep, command: ContextualCommand): Promise<unknown> {
    // In real implementation, would call VibeCoder
    console.log('[ContextualCommand] Executing code generation:', step.description);
    return { success: true };
  }

  /**
   * Execute asset generation
   */
  private async executeAssetGeneration(step: ExecutionStep, command: ContextualCommand): Promise<unknown> {
    // In real implementation, would call asset generation worker
    console.log('[ContextualCommand] Executing asset generation:', step.description);
    return { success: true };
  }

  /**
   * Execute audio feedback
   */
  private async executeAudioFeedback(step: ExecutionStep, command: ContextualCommand): Promise<unknown> {
    // In real implementation, would generate TTS response
    console.log('[ContextualCommand] Executing audio feedback:', step.description);
    return { success: true };
  }

  /**
   * Execute visual feedback
   */
  private async executeVisualFeedback(step: ExecutionStep, command: ContextualCommand): Promise<unknown> {
    // In real implementation, would show visual indicator in game
    console.log('[ContextualCommand] Executing visual feedback:', step.description);
    return { success: true };
  }

  /**
   * Generate success response
   */
  private generateSuccessResponse(command: ContextualCommand, results: unknown[]): string {
    const responses: Record<CommandType, string> = {
      godot: `Scene updated successfully. ${command.context_matches.length > 0 ? 'Found ' + command.context_matches.join(', ') + '.' : ''}`,
      asset: `Asset generated and added to scene.`,
      code: `Code generated and applied.`,
      navigation: `Navigated to ${command.parameters['target'] || 'target'}.`,
      system: `System command executed.`,
      chat: `I understood: ${command.rawText}`,
      interrupt: `Command cancelled.`,
      unknown: `I'm not sure what you mean. Could you rephrase that?`,
    };

    return responses[command.type] || 'Command completed.';
  }
}

// ============================================================================
// Factory Functions
// ============================================================================

export function createGameContextManager(env?: Env): GameContextManager {
  return new GameContextManager(env);
}

export function createContextualCommandExecutor(contextManager: GameContextManager): ContextualCommandExecutor {
  return new ContextualCommandExecutor(contextManager);
}
