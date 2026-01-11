/**
 * SuperInstance MCP Server - Main Entry Point
 *
 * Model Context Protocol server exposing SuperInstance tools to AI developers.
 * Implements JSON-RPC 2.0 protocol for tool discovery and execution.
 *
 * Deploy: wrangler publish
 *
 * Features:
 * - MCP protocol implementation (JSON-RPC 2.0)
 * - Tool discovery and execution
 * - JWT authentication
 * - Rate limiting
 * - IDE integrations (VS Code, Cursor, Windsurf)
 * - StudyLoG, Godot, Asset, and Marketplace tools
 *
 * @module mcp-server
 */

import { handleRoute } from './routes/index.js';
import type { Env } from './types.js';

// ============================================================================
// Worker Export
// ============================================================================

export default {
  /**
   * Main request handler for Cloudflare Workers
   */
  async fetch(
    request: Request,
    env: Env,
    ctx: ExecutionContext
  ): Promise<Response> {
    return handleRoute(request, env, ctx);
  },
};

// ============================================================================
// Re-exports for testing
// ============================================================================

export * from './types.js';
export * from './auth.js';

export { studyLogTools, studylogGeneratePuzzle } from './tools/studylog-tools.js';
export { godotTools, godotCreateScene } from './tools/godot-tools.js';
export { assetTools, assetGenerate3D } from './tools/asset-tools.js';
export { marketplaceTools, marketplacePublish } from './tools/marketplace-tools.js';
export { openHandsTools, openHandsFileRead, openHandsFileWrite, openHandsCommandExecute } from './tools/openhands-tools.js';

export {
  handleVSCodeConnection,
  handleVSCodeCommand,
  VSCODE_EXTENSION_ID,
} from './vscode.js';

export {
  handleCursorConnection,
  handleCursorToolExecution,
  handleCursorContextRequest,
  CURSOR_EXTENSION_NAME,
} from './cursor.js';

export {
  handleWindsurfConnection,
  handleWindsurfWorkspaceSync,
  WINDSURF_EXTENSION_NAME,
} from './windsurf.js';

export { handleRoute, jsonResponse, errorResponse, successResponse } from './routes/index.js';

// ============================================================================
// Tool List (for reference)
// ============================================================================

/**
 * All available MCP tools organized by category
 */
export const MCP_TOOLS = {
  StudyLoG: [
    'studylog_generate_puzzle',
    'studylog_validate_code',
    'studylog_get_hints',
    'studylog_analyze_progress',
  ],
  Godot: [
    'godot_create_scene',
    'godot_generate_script',
    'godot_hot_reload',
  ],
  Assets: [
    'asset_generate_3d',
    'asset_generate_audio',
  ],
  Marketplace: [
    'marketplace_publish',
    'marketplace_search',
    'marketplace_get_details',
  ],
  OpenHands: [
    'openhands_file_read',
    'openhands_file_write',
    'openhands_command_execute',
    'openhands_workspace_search',
    'openhands_run_test',
    'openhands_list_files',
    'openhands_get_diff',
    'openhands_get_info',
  ],
} as const;

/**
 * Total number of available tools
 */
export const TOOL_COUNT = Object.values(MCP_TOOLS).reduce(
  (sum, tools) => sum + tools.length,
  0
);

// ============================================================================
// Server Information
// ============================================================================

export const SERVER_INFO = {
  name: 'superinstance-mcp-server',
  version: '1.0.0',
  protocol: 'MCP',
  protocolVersion: '2024-11-05',
  description: 'Model Context Protocol server for SuperInstance.AI',
  homepage: 'https://superinstance.ai',
  repository: 'https://github.com/SuperInstance/mcp-server',
  author: 'SuperInstance.AI',
  license: 'MIT',
} as const;
