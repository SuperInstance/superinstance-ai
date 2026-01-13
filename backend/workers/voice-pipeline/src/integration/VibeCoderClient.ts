/**
 * VibeCoder Integration Client
 *
 * Integrates the voice pipeline with the VibeCoder (si-vibe-coder) extension
 * for in-game voice commands that modify code in real-time.
 *
 * Features:
 * - Send voice commands to VibeCoder for code generation
 * - Receive streaming code updates from AI agents
 * - Handle file operations through voice
 * - Integrate with Godot bridge for scene hot-reload
 *
 * @module integration/VibeCoderClient
 */

import type {
  Env,
  VoiceCommand,
  VoicePipelineError,
} from '../types.js';
import {
  ErrorCodes,
  VoicePipelineError as VoicePipelineErrorClass,
} from '../types.js';

const VoicePipelineError = VoicePipelineErrorClass;

// ============================================================================
// VibeCoder API Types
// ============================================================================

export interface VibeCoderRequest {
  command: VoiceCommand;
  sessionId: string;
  userId?: string;
  context?: VibeCoderContext;
}

export interface VibeCoderContext {
  currentFile?: {
    path: string;
    language: string;
    selection?: {
      start: { line: number; column: number };
      end: { line: number; column: number };
    };
  };
  project?: {
    root: string;
    type: 'godot' | 'web' | 'general';
  };
  godot?: {
    scenePath?: string;
    currentNode?: string;
    isPlaying?: boolean;
  };
}

export interface VibeCoderResponse {
  success: boolean;
  action: VibeCoderAction;
  result?: {
    code?: string;
    filePath?: string;
    diff?: string[];
    message?: string;
  };
  metadata?: {
    processingTime: number;
    modelUsed?: string;
    tokensUsed?: number;
  };
}

export type VibeCoderAction =
  | 'generate_code'
  | 'edit_file'
  | 'create_file'
  | 'delete_file'
  | 'rename_file'
  | 'apply_diff'
  | 'run_code'
  | 'explain_code'
  | 'debug_code'
  | 'refactor_code';

export interface StreamingCodeUpdate {
  type: 'code_chunk' | 'complete' | 'error';
  data: {
    content?: string;
    filePath?: string;
    language?: string;
    error?: string;
  };
  timestamp: number;
}

// ============================================================================
// VibeCoderClient Class
// ============================================================================

export class VibeCoderClient {
  private baseUrl: string;
  private apiKey?: string;
  private timeout: number;

  constructor(env: Env) {
    this.baseUrl = env.VIBECODER_URL || 'http://localhost:3000';
    this.apiKey = env.VIBECODER_API_KEY;
    this.timeout = 30000; // 30 seconds default
  }

  /**
   * Send a voice command to VibeCoder for code generation
   */
  async sendCommand(request: VibeCoderRequest): Promise<VibeCoderResponse> {
    const startTime = Date.now();

    try {
      const response = await fetch(`${this.baseUrl}/api/voice/command`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(this.apiKey && { 'Authorization': `Bearer ${this.apiKey}` }),
        },
        signal: AbortSignal.timeout(this.timeout),
        body: JSON.stringify({
          command: request.command,
          sessionId: request.sessionId,
          userId: request.userId,
          context: request.context,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
        throw new VoicePipelineError(
          errorData.error || `VibeCoder error: ${response.status}`,
          ErrorCodes.AGENT_SERVICE_UNAVAILABLE,
          response.status
        );
      }

      const data = await response.json();

      return {
        success: true,
        action: data.action || 'generate_code',
        result: data.result,
        metadata: {
          processingTime: Date.now() - startTime,
          modelUsed: data.model,
          tokensUsed: data.tokens,
        },
      };
    } catch (error) {
      if (error instanceof VoicePipelineError) {
        throw error;
      }

      if (error instanceof DOMException && error.name === 'TimeoutError') {
        throw new VoicePipelineError(
          'VibeCoder request timed out',
          ErrorCodes.AGENT_TIMEOUT,
          408
        );
      }

      throw new VoicePipelineError(
        `VibeCoder client error: ${error instanceof Error ? error.message : String(error)}`,
        ErrorCodes.AGENT_SERVICE_UNAVAILABLE,
        503
      );
    }
  }

  /**
   * Stream code generation from VibeCoder
   */
  async *streamCodeGeneration(
    request: VibeCoderRequest
  ): AsyncGenerator<StreamingCodeUpdate, void, unknown> {
    try {
      const response = await fetch(`${this.baseUrl}/api/voice/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(this.apiKey && { 'Authorization': `Bearer ${this.apiKey}` }),
        },
        body: JSON.stringify(request),
      });

      if (!response.ok) {
        throw new VoicePipelineError(
          `VibeCoder stream error: ${response.status}`,
          ErrorCodes.AGENT_SERVICE_UNAVAILABLE,
          response.status
        );
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new VoicePipelineError(
          'No response body for streaming',
          ErrorCodes.AGENT_SERVICE_UNAVAILABLE,
          500
        );
      }

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6);
            try {
              const update = JSON.parse(data) as StreamingCodeUpdate;
              yield update;
            } catch {
              // Skip invalid JSON
            }
          }
        }
      }
    } catch (error) {
      if (error instanceof VoicePipelineError) {
        throw error;
      }

      yield {
        type: 'error',
        data: {
          error: error instanceof Error ? error.message : 'Unknown streaming error',
        },
        timestamp: Date.now(),
      };
    }
  }

  /**
   * Get file content for context
   */
  async getFile(filePath: string, sessionId?: string): Promise<string> {
    const response = await fetch(`${this.baseUrl}/api/file`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(this.apiKey && { 'Authorization': `Bearer ${this.apiKey}` }),
      },
      body: JSON.stringify({ filePath, sessionId }),
    });

    if (!response.ok) {
      throw new VoicePipelineError(
        `Failed to get file: ${response.status}`,
        ErrorCodes.AGENT_SERVICE_UNAVAILABLE,
        response.status
      );
    }

    const data = await response.json();
    return data.content;
  }

  /**
   * Apply code changes to a file
   */
  async applyCodeChange(params: {
    filePath: string;
    content: string;
    language?: string;
    sessionId?: string;
  }): Promise<void> {
    const response = await fetch(`${this.baseUrl}/api/file/apply`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(this.apiKey && { 'Authorization': `Bearer ${this.apiKey}` }),
      },
      body: JSON.stringify(params),
    });

    if (!response.ok) {
      throw new VoicePipelineError(
        `Failed to apply code change: ${response.status}`,
        ErrorCodes.AGENT_SERVICE_UNAVAILABLE,
        response.status
      );
    }
  }

  /**
   * Trigger Godot hot-reload after voice command
   */
  async triggerGodotReload(scenePath?: string): Promise<void> {
    const response = await fetch(`${this.baseUrl}/api/godot/reload`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(this.apiKey && { 'Authorization': `Bearer ${this.apiKey}` }),
      },
      body: JSON.stringify({ scenePath }),
    });

    if (!response.ok) {
      throw new VoicePipelineError(
        `Failed to trigger Godot reload: ${response.status}`,
        ErrorCodes.AGENT_SERVICE_UNAVAILABLE,
        response.status
      );
    }
  }

  /**
   * Get available commands for a context
   */
  async getAvailableCommands(context?: VibeCoderContext): Promise<string[]> {
    const response = await fetch(`${this.baseUrl}/api/voice/commands`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(this.apiKey && { 'Authorization': `Bearer ${this.apiKey}` }),
      },
      body: JSON.stringify({ context }),
    });

    if (!response.ok) {
      return [];
    }

    const data = await response.json();
    return data.commands || [];
  }

  /**
   * Check if VibeCoder service is available
   */
  async checkHealth(): Promise<{ healthy: boolean; version?: string }> {
    try {
      const response = await fetch(`${this.baseUrl}/api/health`, {
        method: 'GET',
        signal: AbortSignal.timeout(5000),
      });

      if (response.ok) {
        const data = await response.json();
        return { healthy: true, version: data.version };
      }

      return { healthy: false };
    } catch {
      return { healthy: false };
    }
  }

  /**
   * Set request timeout
   */
  setTimeout(timeout: number): void {
    this.timeout = timeout;
  }

  /**
   * Get current timeout
   */
  getTimeout(): number {
    return this.timeout;
  }
}

// ============================================================================
// Factory Functions
// ============================================================================

/**
 * Create a new VibeCoderClient instance
 */
export function createVibeCoderClient(env: Env): VibeCoderClient {
  return new VibeCoderClient(env);
}

// ============================================================================
// Re-exports
// ============================================================================

export { VoicePipelineError, ErrorCodes };
export type {
  VibeCoderRequest,
  VibeCoderResponse,
  VibeCoderContext,
  VibeCoderAction,
  StreamingCodeUpdate,
};
