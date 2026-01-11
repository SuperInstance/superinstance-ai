/**
 * VS Code Integration Module
 *
 * Handles VS Code extension communication for MCP protocol support.
 */

import type { MCPTool, Env } from './types.js';

// ============================================================================
// Constants
// ============================================================================

const VSCODE_EXTENSION_ID = 'superinstance.mcp-client';
const VSCODE_COMMAND_PREFIX = 'superinstance.mcp.';

const VSCODE_CAPABILITIES = {
  tools: true,
  resources: true,
  prompts: false,
  streaming: true,
  progress: true,
};

// ============================================================================
// VS Code Extension Configuration
// ============================================================================

export interface VSCodeExtensionState {
  enabled: boolean;
  endpoint: string;
  apiKey: string;
  preferences: {
    autoConnect: boolean;
    showNotifications: boolean;
    toolShortcuts: Record<string, string>;
  };
  version: string;
}

// ============================================================================
// VS Code Command Handlers
// ============================================================================

/**
 * Handle VS Code extension connection
 */
export async function handleVSCodeConnection(
  request: Request,
  env: Env
): Promise<Response> {
  try {
    const body = await request.json();
    const { command, version, capabilities } = body;

    // Validate extension version
    if (!isCompatibleVersion(version)) {
      return Response.json({
        error: 'INCOMPATIBLE_VERSION',
        message: 'VS Code extension version is not compatible',
        requiredVersion: '>=1.0.0',
        currentVersion: version,
      }, { status: 400 });
    }

    // Return server capabilities
    return Response.json({
      status: 'connected',
      extensionId: VSCODE_EXTENSION_ID,
      capabilities: VSCODE_CAPABILITIES,
      commands: getAvailableCommands(),
      settings: {
        endpoint: getEndpoint(env),
        timeout: 30000,
        retryAttempts: 3,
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
 * Execute VS Code command
 */
export async function handleVSCodeCommand(
  request: Request,
  env: Env,
  tools: MCPTool[]
): Promise<Response> {
  try {
    const body = await request.json();
    const { command, params } = body;

    // Route command
    switch (command) {
      case 'list_tools':
        return Response.json({
          tools: tools.map((tool) => ({
            name: tool.name,
            description: tool.description,
            category: tool.category,
            inputSchema: tool.inputSchema,
          })),
        });

      case 'get_tool_info':
        return handleGetToolInfo(tools, params.toolName);

      case 'execute_tool':
        return handleExecuteTool(env, params);

      case 'get_preferences':
        return handleGetPreferences(env);

      case 'set_preferences':
        return handleSetPreferences(env, params.preferences);

      default:
        return Response.json({
          error: 'UNKNOWN_COMMAND',
          message: `Unknown command: ${command}`,
          availableCommands: getAvailableCommands(),
        }, { status: 400 });
    }
  } catch (error) {
    return Response.json({
      error: 'COMMAND_FAILED',
      message: error instanceof Error ? error.message : 'Command execution failed',
    }, { status: 500 });
  }
}

// ============================================================================
// Command Handlers
// ============================================================================

async function handleGetToolInfo(tools: MCPTool[], toolName: string): Promise<Response> {
  const tool = tools.find((t) => t.name === toolName);

  if (!tool) {
    return Response.json({
      error: 'TOOL_NOT_FOUND',
      message: `Tool not found: ${toolName}`,
    }, { status: 404 });
  }

  return Response.json({
    name: tool.name,
    description: tool.description,
    category: tool.category,
    rateLimit: tool.rateLimit,
    inputSchema: tool.inputSchema,
    usage: generateToolUsageExample(tool.name),
  });
}

async function handleExecuteTool(env: Env, params: {
  toolName: string;
  arguments: Record<string, unknown>;
}): Promise<Response> {
  // In a real implementation, this would execute the tool
  // For now, return a placeholder response

  return Response.json({
    status: 'executing',
    toolName: params.toolName,
    executionId: crypto.randomUUID(),
    message: 'Tool execution started',
    estimatedTime: '5-10 seconds',
  });
}

async function handleGetPreferences(env: Env): Promise<Response> {
  // In production, fetch from KV/D1
  return Response.json({
    autoConnect: true,
    showNotifications: true,
    toolShortcuts: {
      'studylog_generate_puzzle': 'Ctrl+Alt+P',
      'godot_create_scene': 'Ctrl+Alt+S',
      'asset_generate_3d': 'Ctrl+Alt+A',
    },
  });
}

async function handleSetPreferences(env: Env, preferences: Record<string, unknown>): Promise<Response> {
  // In production, save to KV/D1
  return Response.json({
    status: 'saved',
    preferences,
    timestamp: Date.now(),
  });
}

// ============================================================================
// Helper Functions
// ============================================================================

function isCompatibleVersion(version: string): boolean {
  // Simple version check (in production, use semver)
  const majorVersion = parseInt(version.split('.')[0], 10);
  return majorVersion >= 1;
}

function getEndpoint(env: Env): string {
  // Return the appropriate endpoint based on environment
  if (env.ENVIRONMENT === 'production') {
    return 'https://mcp.superinstance.ai';
  } else if (env.ENVIRONMENT === 'staging') {
    return 'https://mcp-staging.superinstance.ai';
  }
  return 'http://localhost:8787';
}

function getAvailableCommands(): string[] {
  return [
    'list_tools',
    'get_tool_info',
    'execute_tool',
    'get_preferences',
    'set_preferences',
    'get_status',
    'disconnect',
  ];
}

function generateToolUsageExample(toolName: string): string {
  const examples: Record<string, string> = {
    'studylog_generate_puzzle': `{
  "topic": "neural networks",
  "difficulty": "intermediate",
  "focus": "backpropagation"
}`,
    'godot_create_scene': `{
  "sceneType": "3d",
  "name": "MainScene",
  "nodes": [
    {
      "type": "Camera3D",
      "name": "Camera",
      "properties": {
        "position": { "x": 0, "y": 2, "z": 5 }
      }
    }
  ]
}`,
    'asset_generate_3d': `{
  "description": "Low poly fantasy sword",
  "format": "glb",
  "style": "low poly",
  "quality": "medium"
}`,
  };

  return examples[toolName] || '{}';
}

// ============================================================================
// Notification Helpers
// ============================================================================

/**
 * Send notification to VS Code extension
 */
export async function sendVSCodeNotification(
  endpoint: string,
  notification: {
    type: 'info' | 'warning' | 'error' | 'success';
    title: string;
    message: string;
    actions?: Array<{ label: string; command: string }>;
  }
): Promise<void> {
  // In production, this would push to a notification queue
  // or use WebSocket for real-time notifications
  console.log('[VS Code] Notification:', notification);
}

/**
 * Broadcast tool update to all connected VS Code extensions
 */
export async function broadcastToolUpdate(
  env: Env,
  update: {
    toolName: string;
    action: 'created' | 'updated' | 'deleted';
    version: string;
  }
): Promise<void> {
  // In production, broadcast via WebSocket or push notifications
  console.log('[VS Code] Tool update broadcast:', update);
}

// ============================================================================
// Exports
// ============================================================================

export { VSCODE_EXTENSION_ID, VSCODE_COMMAND_PREFIX, VSCODE_CAPABILITIES };
