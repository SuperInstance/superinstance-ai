/**
 * StudyLoG.AI - Cost Analytics Backend Module
 *
 * Node.js backend service for the Cost Analytics extension.
 * Provides WebSocket connections and HTTP proxy to the Cloudflare Worker API.
 */

import { ContainerModule } from '@theia/core/shared/inversify';
import { ConnectionHandler, JsonRpcConnectionHandler } from '@theia/core/lib/common/messaging/proxy-factory';
import { CostAnalyticsBackendService } from './cost-analytics-backend-service';

// ============================================================================
// Backend Service Path
// ============================================================================

export const COST_ANALYTICS_BACKEND_PATH = '/services/cost-analytics-backend';

// ============================================================================
// Export Module
// ============================================================================

export default new ContainerModule((bind) => {
  // Bind backend service
  bind(CostAnalyticsBackendService).toSelf().inSingletonScope();

  // Bind connection handler for JSON-RPC communication
  bind(ConnectionHandler)
    .toDynamicValue((ctx) =>
      new JsonRpcConnectionHandler<CostAnalyticsBackendService>(
        COST_ANALYTICS_BACKEND_PATH,
        () => ctx.container.get(CostAnalyticsBackendService)
      )
    )
    .inSingletonScope();
});
