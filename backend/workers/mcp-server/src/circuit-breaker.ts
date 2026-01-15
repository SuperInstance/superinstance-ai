/**
 * Circuit Breaker Integration for MCP Server
 *
 * Applies circuit breakers to tool executions, IDE integrations,
 * and external API calls to prevent cascading failures.
 *
 * @module mcp-server/circuit-breaker
 */

import {
  CircuitBreakerRegistry,
  createAPIBreaker,
  CircuitState,
  type CircuitMetrics,
} from '@superinstance/resilience';

// ============================================================================
// Circuit Breaker Setup
// ============================================================================

export const registry = CircuitBreakerRegistry.getInstance();

// Tool execution circuit breaker
export const toolExecutionBreaker = createAPIBreaker('mcp-tool-execution');

// IDE integration circuit breakers
export const vscodeBreaker = createAPIBreaker('mcp-vscode-integration');
export const cursorBreaker = createAPIBreaker('mcp-cursor-integration');
export const windsurfBreaker = createAPIBreaker('mcp-windsurf-integration');

// External API circuit breakers for tools
export const studylogAPIBreaker = createAPIBreaker('mcp-studylog-api');
export const godotAPIBreaker = createAPIBreaker('mcp-godot-api');
export const assetAPIBreaker = createAPIBreaker('mcp-asset-api');
export const marketplaceAPIBreaker = createAPIBreaker('mcp-marketplace-api');
export const openhandsAPIBreaker = createAPIBreaker('mcp-openhands-api');

// ============================================================================
// Fallback Functions
// ============================================================================

/**
 * Fallback for tool execution - return error response
 */
async function toolExecutionFallback(
  error: Error,
  context: { operationName: string }
): Promise<{ content: unknown[]; isError: boolean; metadata?: Record<string, unknown> }> {
  console.warn(`[Tool Execution Circuit Breaker] Tool '${context.operationName}' unavailable:`, error.message);

  return {
    content: [{
      type: 'text',
      text: `Tool '${context.operationName}' is temporarily unavailable. Please try again later.`,
    }],
    isError: true,
    metadata: {
      originalError: error.message,
      retryAfter: 30000, // Suggest retry after 30s
    },
  };
}

/**
 * Fallback for IDE integrations - return cached state
 */
async function ideIntegrationFallback(
  error: Error,
  context: { operationName: string }
): Promise<{ connected: boolean; status: string }> {
  console.warn(`[IDE Integration Circuit Breaker] ${context.operationName} unavailable:`, error.message);

  return {
    connected: false,
    status: 'Service temporarily unavailable',
  };
}

/**
 * Fallback for external tool APIs - return cached or default result
 */
async function toolAPIFallback(
  error: Error,
  context: { operationName: string }
): Promise<unknown> {
  console.warn(`[Tool API Circuit Breaker] ${context.operationName} unavailable:`, error.message);

  // Return appropriate fallback based on tool
  if (context.operationName.includes('studylog')) {
    return {
      content: [{ type: 'text', text: 'StudyLoG service temporarily unavailable' }],
      isError: true,
    };
  }

  if (context.operationName.includes('godot')) {
    return {
      content: [{ type: 'text', text: 'Godot integration temporarily unavailable' }],
      isError: true,
    };
  }

  if (context.operationName.includes('asset')) {
    return {
      content: [{ type: 'text', text: 'Asset generation service temporarily unavailable' }],
      isError: true,
    };
  }

  if (context.operationName.includes('marketplace')) {
    return {
      content: [{ type: 'text', text: 'Marketplace service temporarily unavailable' }],
      isError: true,
    };
  }

  if (context.operationName.includes('openhands')) {
    return {
      content: [{ type: 'text', text: 'OpenHands integration temporarily unavailable' }],
      isError: true,
    };
  }

  // Generic fallback
  return {
    content: [{ type: 'text', text: 'Service temporarily unavailable' }],
    isError: true,
  };
}

// ============================================================================
// Circuit Breaker Configuration
// ============================================================================

/**
 * Configure all circuit breakers with appropriate fallbacks
 */
export function configureCircuitBreakers(): void {
  // Configure tool execution breaker
  const toolExec = registry.get('mcp-tool-execution');
  if (toolExec) {
    (toolExec as any).config.fallback = toolExecutionFallback;
  }

  // Configure IDE breakers
  for (const name of ['mcp-vscode-integration', 'mcp-cursor-integration', 'mcp-windsurf-integration']) {
    const breaker = registry.get(name);
    if (breaker) {
      (breaker as any).config.fallback = ideIntegrationFallback;
    }
  }

  // Configure API breakers
  for (const name of ['mcp-studylog-api', 'mcp-godot-api', 'mcp-asset-api', 'mcp-marketplace-api', 'mcp-openhands-api']) {
    const breaker = registry.get(name);
    if (breaker) {
      (breaker as any).config.fallback = toolAPIFallback;
    }
  }
}

// Initialize configuration
configureCircuitBreakers();

// ============================================================================
// Tool-Specific Circuit Breaker Selection
// ============================================================================

/**
 * Get the appropriate circuit breaker for a tool
 */
export function getToolBreaker(toolName: string): typeof toolExecutionBreaker {
  // Map tool names to their circuit breakers
  const toolBreakerMap: Record<string, typeof toolExecutionBreaker> = {
    // StudyLoG tools
    'studylog_generate_puzzle': studylogAPIBreaker,
    'studylog_validate_code': studylogAPIBreaker,
    'studylog_get_hints': studylogAPIBreaker,
    'studylog_analyze_progress': studylogAPIBreaker,

    // Godot tools
    'godot_create_scene': godotAPIBreaker,
    'godot_generate_script': godotAPIBreaker,
    'godot_hot_reload': godotAPIBreaker,

    // Asset tools
    'asset_generate_3d': assetAPIBreaker,
    'asset_generate_audio': assetAPIBreaker,

    // Marketplace tools
    'marketplace_publish': marketplaceAPIBreaker,
    'marketplace_search': marketplaceAPIBreaker,
    'marketplace_get_details': marketplaceAPIBreaker,

    // OpenHands tools
    'openhands_file_read': openhandsAPIBreaker,
    'openhands_file_write': openhandsAPIBreaker,
    'openhands_command_execute': openhandsAPIBreaker,
    'openhands_workspace_search': openhandsAPIBreaker,
    'openhands_run_test': openhandsAPIBreaker,
    'openhands_list_files': openhandsAPIBreaker,
    'openhands_get_diff': openhandsAPIBreaker,
    'openhands_get_info': openhandsAPIBreaker,
  };

  return toolBreakerMap[toolName] || toolExecutionBreaker;
}

// ============================================================================
// Health Check
// ============================================================================

export interface MCPServerHealth {
  toolExecution: {
    available: boolean;
    state: CircuitState;
  };
  ideIntegrations: {
    vscode: { available: boolean; state: CircuitState };
    cursor: { available: boolean; state: CircuitState };
    windsurf: { available: boolean; state: CircuitState };
  };
  toolAPIs: {
    studylog: { available: boolean; state: CircuitState };
    godot: { available: boolean; state: CircuitState };
    asset: { available: boolean; state: CircuitState };
    marketplace: { available: boolean; state: CircuitState };
    openhands: { available: boolean; state: CircuitState };
  };
}

export function getMCPServerHealth(): MCPServerHealth {
  const toolExec = registry.get('mcp-tool-execution');
  const vscode = registry.get('mcp-vscode-integration');
  const cursor = registry.get('mcp-cursor-integration');
  const windsurf = registry.get('mcp-windsurf-integration');
  const studylog = registry.get('mcp-studylog-api');
  const godot = registry.get('mcp-godot-api');
  const asset = registry.get('mcp-asset-api');
  const marketplace = registry.get('mcp-marketplace-api');
  const openhands = registry.get('mcp-openhands-api');

  const getState = (breaker: typeof toolExec) => breaker?.getState() || CircuitState.CLOSED;
  const isAvailable = (state: CircuitState) => state === CircuitState.CLOSED;

  return {
    toolExecution: {
      available: isAvailable(getState(toolExec)),
      state: getState(toolExec),
    },
    ideIntegrations: {
      vscode: { available: isAvailable(getState(vscode)), state: getState(vscode) },
      cursor: { available: isAvailable(getState(cursor)), state: getState(cursor) },
      windsurf: { available: isAvailable(getState(windsurf)), state: getState(windsurf) },
    },
    toolAPIs: {
      studylog: { available: isAvailable(getState(studylog)), state: getState(studylog) },
      godot: { available: isAvailable(getState(godot)), state: getState(godot) },
      asset: { available: isAvailable(getState(asset)), state: getState(asset) },
      marketplace: { available: isAvailable(getState(marketplace)), state: getState(marketplace) },
      openhands: { available: isAvailable(getState(openhands)), state: getState(openhands) },
    },
  };
}

// ============================================================================
// Export Registry
// ============================================================================

export { registry };
