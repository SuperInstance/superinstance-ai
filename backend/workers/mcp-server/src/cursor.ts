/**
 * Cursor IDE Integration Module
 *
 * Handles Cursor AI IDE integration for MCP protocol support.
 */

import type { MCPTool, Env, CursorConfig } from './types.js';

// ============================================================================
// Constants
// ============================================================================

const CURSOR_EXTENSION_NAME = 'superinstance-mcp';
const CURSOR_API_VERSION = '2024-01-01';

const CURSOR_CAPABILITIES = {
  tools: true,
  resources: true,
  streaming: true,
  parallel: true,
  contextAware: true,
};

// ============================================================================
// Cursor Configuration
// ============================================================================

export interface CursorIntegrationState {
  configured: boolean;
  endpoint: string;
  apiKey: string;
  model?: string;
  timeout?: number;
  lastSync?: number;
}

// ============================================================================
// Cursor Integration Handlers
// ============================================================================

/**
 * Handle Cursor connection request
 */
export async function handleCursorConnection(
  request: Request,
  env: Env
): Promise<Response> {
  try {
    const body = await request.json();
    const { version, capabilities } = body;

    // Validate Cursor API version
    if (!isCursorCompatible(version)) {
      return Response.json({
        error: 'INCOMPATIBLE_VERSION',
        message: 'Cursor version is not compatible',
        supportedVersion: CURSOR_API_VERSION,
        providedVersion: version,
      }, { status: 400 });
    }

    // Return integration configuration
    return Response.json({
      status: 'connected',
      extensionName: CURSOR_EXTENSION_NAME,
      capabilities: CURSOR_CAPABILITIES,
      configuration: {
        endpoint: getEndpoint(env),
        timeout: 60000,
        maxRetries: 3,
        streamingEnabled: true,
      },
      features: {
        // Cursor-specific features
        inlineChat: true,
        commandPalette: true,
        contextMenu: true,
        sidebarPanel: true,
      },
    });
  } catch (error) {
    return Response.json({
      error: 'CONNECTION_FAILED',
      message: error instanceof Error ? error.message : 'Failed to connect',
    }, { status: 500 });
  }
}

/**
 * Handle Cursor tool execution
 */
export async function handleCursorToolExecution(
  request: Request,
  env: Env,
  tools: MCPTool[]
): Promise<Response> {
  try {
    const body = await request.json();
    const { toolName, arguments: args, context, stream } = body;

    // Validate tool exists
    const tool = tools.find((t) => t.name === toolName);
    if (!tool) {
      return Response.json({
        error: 'TOOL_NOT_FOUND',
        message: `Tool not found: ${toolName}`,
        availableTools: tools.map((t) => t.name),
      }, { status: 404 });
    }

    // Execute tool (in production, this would call the actual tool implementation)
    const execution = {
      toolName,
      executionId: crypto.randomUUID(),
      status: 'executing',
      startedAt: Date.now(),
      context: context || {},
      streaming: stream || false,
    };

    return Response.json({
      ...execution,
      message: 'Tool execution started',
      estimatedDuration: estimateToolDuration(toolName),
    });
  } catch (error) {
    return Response.json({
      error: 'EXECUTION_FAILED',
      message: error instanceof Error ? error.message : 'Tool execution failed',
    }, { status: 500 });
  }
}

/**
 * Handle Cursor context-aware request
 */
export async function handleCursorContextRequest(
  request: Request,
  env: Env
): Promise<Response> {
  try {
    const body = await request.json();
    const { filePath, selection, cursorPosition, workspace } = body;

    // Parse context
    const context = {
      filePath,
      selection,
      cursorPosition,
      workspace,
      language: detectLanguage(filePath),
      framework: detectFramework(workspace),
    };

    // Provide contextually relevant tools
    const relevantTools = getRelevantToolsForContext(context);

    return Response.json({
      context,
      relevantTools,
      suggestions: generateCursorSuggestions(context),
    });
  } catch (error) {
    return Response.json({
      error: 'CONTEXT_ANALYSIS_FAILED',
      message: error instanceof Error ? error.message : 'Failed to analyze context',
    }, { status: 500 });
  }
}

/**
 * Handle Cursor streaming response
 */
export async function handleCursorStreaming(
  request: Request,
  env: Env
): Promise<Response> {
  try {
    const body = await request.json();
    const { toolName, executionId } = body;

    // In production, this would set up Server-Sent Events or WebSocket
    // For now, return a streaming endpoint URL

    return Response.json({
      streamingUrl: `/mcp/stream/${executionId}`,
      format: 'sse',
      reconnect: true,
      heartbeatInterval: 30000,
    });
  } catch (error) {
    return Response.json({
      error: 'STREAMING_FAILED',
      message: error instanceof Error ? error.message : 'Failed to set up streaming',
    }, { status: 500 });
  }
}

// ============================================================================
// Helper Functions
// ============================================================================

function isCursorCompatible(version: string): boolean {
  // Check if version is compatible
  // Simple check for now
  return version >= '2024-01-01';
}

function getEndpoint(env: Env): string {
  if (env.ENVIRONMENT === 'production') {
    return 'https://mcp.superinstance.ai';
  } else if (env.ENVIRONMENT === 'staging') {
    return 'https://mcp-staging.superinstance.ai';
  }
  return 'http://localhost:8787';
}

function detectLanguage(filePath: string): string {
  const ext = filePath.split('.').pop()?.toLowerCase();

  const languageMap: Record<string, string> = {
    'js': 'javascript',
    'ts': 'typescript',
    'py': 'python',
    'gd': 'gdscript',
    'cs': 'csharp',
    'cpp': 'cpp',
    'rs': 'rust',
    'go': 'go',
    'java': 'java',
  };

  return languageMap[ext || ''] || 'unknown';
}

function detectFramework(workspace: { files?: string[] }): string {
  if (!workspace.files) return 'unknown';

  const files = workspace.files.join(' ').toLowerCase();

  if (files.includes('package.json')) {
    if (files.includes('react')) return 'react';
    if (files.includes('vue')) return 'vue';
    if (files.includes('svelte')) return 'svelte';
    return 'node';
  }

  if (files.includes('project.godot')) return 'godot';
  if (files.includes('cargo.toml')) return 'rust';
  if (files.includes('go.mod')) return 'go';

  return 'unknown';
}

function getRelevantToolsForContext(context: {
  language: string;
  framework: string;
  filePath: string;
}): string[] {
  const tools: string[] = [];

  // Language-specific tools
  if (context.language === 'gdscript' || context.framework === 'godot') {
    tools.push('godot_create_scene', 'godot_generate_script', 'godot_hot_reload');
  }

  // Framework-specific tools
  if (context.framework === 'godot') {
    tools.push('asset_generate_3d', 'asset_generate_audio');
  }

  // File-specific tools
  if (context.filePath.includes('tutorial') || context.filePath.includes('docs')) {
    tools.push('studylog_generate_puzzle', 'studylog_get_hints');
  }

  return tools;
}

function generateCursorSuggestions(context: {
  language: string;
  framework: string;
}): string[] {
  const suggestions: string[] = [];

  if (context.framework === 'godot') {
    suggestions.push('Use Cmd+Shift+P to open Godot scene generator');
    suggestions.push('Right-click in .gd files to generate scripts');
  }

  if (context.language === 'gdscript') {
    suggestions.push('Highlight a behavior description and press Cmd+Enter to generate script');
  }

  suggestions.push('Open SuperInstance panel in sidebar for tool shortcuts');
  suggestions.push('Use inline chat with @superinstance to invoke tools');

  return suggestions;
}

function estimateToolDuration(toolName: string): number {
  // Estimate duration in seconds
  const durations: Record<string, number> = {
    'studylog_generate_puzzle': 5,
    'studylog_validate_code': 3,
    'godot_create_scene': 2,
    'godot_generate_script': 4,
    'godot_hot_reload': 1,
    'asset_generate_3d': 60,
    'asset_generate_audio': 30,
    'marketplace_publish': 2,
  };

  return durations[toolName] || 5;
}

// ============================================================================
// Cursor-Specific Features
// ============================================================================

/**
 * Generate Cursor command palette commands
 */
export function generateCursorCommands(): Array<{
  id: string;
  title: string;
  description: string;
  keybinding?: string;
}> {
  return [
    {
      id: 'superinstance.generate_puzzle',
      title: 'SuperInstance: Generate Puzzle',
      description: 'Generate an AI-powered educational puzzle',
      keybinding: 'Cmd+Shift+P',
    },
    {
      id: 'superinstance.create_godot_scene',
      title: 'SuperInstance: Create Godot Scene',
      description: 'Create a new Godot scene structure',
      keybinding: 'Cmd+Shift+S',
    },
    {
      id: 'superinstance.generate_script',
      title: 'SuperInstance: Generate Script',
      description: 'Generate GDScript from behavior description',
      keybinding: 'Cmd+Shift+G',
    },
    {
      id: 'superinstance.generate_asset',
      title: 'SuperInstance: Generate Asset',
      description: 'Generate 3D or audio assets',
      keybinding: 'Cmd+Shift+A',
    },
    {
      id: 'superinstance.publish_marketplace',
      title: 'SuperInstance: Publish to Marketplace',
      description: 'Publish content to the Bazaar',
      keybinding: 'Cmd+Shift+M',
    },
  ];
}

/**
 * Generate Cursor inline chat suggestions
 */
export function generateCursorInlineSuggestions(context: {
  language: string;
  selection?: string;
}): Array<{ label: string; template: string }> {
  const suggestions: Array<{ label: string; template: string }> = [];

  if (context.language === 'gdscript') {
    suggestions.push({
      label: 'Generate movement script',
      template: 'Generate a GDScript for ${node} that ${behavior}',
    });
    suggestions.push({
      label: 'Add collision detection',
      template: 'Add collision detection for ${object}',
    });
  }

  if (context.selection) {
    suggestions.push({
      label: 'Explain selected code',
      template: 'Explain this code:\n${selection}',
    });
  }

  return suggestions;
}

// ============================================================================
// Exports
// ============================================================================

export { CURSOR_EXTENSION_NAME, CURSOR_API_VERSION, CURSOR_CAPABILITIES };
