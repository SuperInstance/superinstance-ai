/**
 * si-agent-director - Backend Module
 *
 * Theia backend module for the Agent Director extension.
 * Provides WebSocket connections and HTTP proxy to the agent director API.
 */

import { ContainerModule } from '@theia/core/shared/inversify';
import { ConnectionHandler, JsonRpcConnectionHandler } from '@theia/core/lib/common/messaging/proxy-factory';

// ============================================================================
// Backend Service Path
// ============================================================================

export const AGENT_DIRECTOR_BACKEND_PATH = '/services/si-agent-director-backend';

// ============================================================================
// Export Default Module
// ============================================================================

export default new ContainerModule((bind) => {
  // Note: Backend service would be bound here when implementing
  // full backend connectivity with the Cloudflare Worker API

  // For now, the extension operates in frontend-only mode
  // with localStorage for persistence

  // Example for future implementation:
  // bind(AgentDirectorBackendService).toSelf().inSingletonScope();

  // Bind connection handler for JSON-RPC communication
  bind(ConnectionHandler)
    .toDynamicValue((ctx) => {
      // Return a placeholder connection handler
      // In production, this would connect to the actual backend service
      return new JsonRpcConnectionHandler<object>(
        AGENT_DIRECTOR_BACKEND_PATH,
        () => ({})
      );
    })
    .inSingletonScope();
});
