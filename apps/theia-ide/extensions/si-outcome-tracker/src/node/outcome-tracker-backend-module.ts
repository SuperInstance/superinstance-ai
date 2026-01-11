/**
 * StudyLoG.AI - Outcome Tracker Backend Module
 *
 * Node.js backend service for the Outcome Tracker extension.
 * Provides WebSocket connections and HTTP proxy to the API.
 */

import { ContainerModule } from '@theia/core/shared/inversify';
import { ConnectionHandler, JsonRpcConnectionHandler } from '@theia/core/lib/common/messaging/proxy-factory';
import { OutcomeTrackerBackendService } from './OutcomeTrackerBackendService';

// ============================================================================
// Backend Service Path
// ============================================================================

export const OUTCOME_TRACKER_BACKEND_PATH = '/services/outcome-tracker-backend';

// ============================================================================
// Export Module
// ============================================================================

export default new ContainerModule((bind) => {
  // Bind backend service
  bind(OutcomeTrackerBackendService).toSelf().inSingletonScope();

  // Bind connection handler for JSON-RPC communication
  bind(ConnectionHandler)
    .toDynamicValue((ctx) =>
      new JsonRpcConnectionHandler<OutcomeTrackerBackendService>(
        OUTCOME_TRACKER_BACKEND_PATH,
        () => ctx.container.get(OutcomeTrackerBackendService)
      )
    )
    .inSingletonScope();
});
