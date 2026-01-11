/**
 * StudyLoG.AI - G-Assist Backend Module
 *
 * Node.js backend service module for the G-Assist Voice Assistant extension.
 * Provides WebSocket connections and HTTP proxy for server-side processing.
 */

import { ContainerModule } from '@theia/core/shared/inversify';
import { ConnectionHandler, JsonRpcConnectionHandler } from '@theia/core/lib/common/messaging/proxy-factory';
import { GassistBackendServiceImpl, GassistBackendService, GassistBackendServicePath } from './GassistBackendService';

// ============================================================================
// Export Module
// ============================================================================

export default new ContainerModule((bind) => {
  // Bind backend service
  bind(GassistBackendService).to(GassistBackendServiceImpl).inSingletonScope();

  // Bind connection handler for JSON-RPC communication
  bind(ConnectionHandler)
    .toDynamicValue((ctx) =>
      new JsonRpcConnectionHandler<GassistBackendService>(
        GassistBackendServicePath,
        () => ctx.container.get<GassistBackendService>(GassistBackendService)
      )
    )
    .inSingletonScope();
});
