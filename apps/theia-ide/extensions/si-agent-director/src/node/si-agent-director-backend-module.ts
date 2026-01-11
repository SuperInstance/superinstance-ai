/**
 * StudyLoG.AI - Agent Director Backend Module
 *
 * Node.js backend service for the Agent Director extension.
 * Provides WebSocket connections and HTTP proxy to the Cloudflare Worker.
 */

import { ContainerModule } from '@theia/core/shared/inversify';
import { ConnectionHandler, JsonRpcConnectionHandler } from '@theia/core/lib/common/messaging/proxy-factory';
import { WebSocketConnectionProvider } from '@theia/core/lib/browser/messaging/ws-connection-provider';
import { AgentBackendService } from './agent-backend-service';

// ============================================================================
// Backend Service Path
// ============================================================================

export const AGENT_DIRECTOR_BACKEND_PATH = '/services/agent-director-backend';

// ============================================================================
// Export Module
// ============================================================================

export default new ContainerModule((bind) => {
  // Bind backend service
  bind(AgentBackendService).toSelf().inSingletonScope();

  // Bind connection handler for JSON-RPC communication
  bind(ConnectionHandler)
    .toDynamicValue((ctx) =>
      new JsonRpcConnectionHandler<AgentBackendService>(
        AGENT_DIRECTOR_BACKEND_PATH,
        () => ctx.container.get(AgentBackendService)
      )
    )
    .inSingletonScope();
});
