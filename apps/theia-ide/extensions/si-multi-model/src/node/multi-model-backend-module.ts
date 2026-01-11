/**
 * Backend Module - si-multi-model extension
 *
 * This module provides backend services for the multi-model router,
 * including API communication with AI providers.
 */

import { ContainerModule } from 'inversify';
import { ConnectionHandler, JsonRpcConnectionHandler } from '@theia/core/lib/common/messaging';
import { WidgetFactory } from '@theia/core/lib/browser/widget-manager';

import {
  MultiModelRouterService,
  MultiModelRouterServiceClient,
  MultiModelRouterServiceImpl,
} from './multi-model-router-service';

/**
 * Backend module container
 */
export default new ContainerModule((bind, _unbind, isBound, rebind) => {
  // Bind the router service implementation
  bind(MultiModelRouterServiceImpl).toSelf().inSingletonScope();
  bind(MultiModelRouterService).toService(MultiModelRouterServiceImpl);

  // Bind the connection handler for client-server communication
  bind(ConnectionHandler).toDynamicValue(context => {
    const service = context.container.get<MultiModelRouterService>(MultiModelRouterService);
    return new JsonRpcConnectionHandler<MultiModelRouterServiceClient>('/services/multi-model-router', client => {
      service.setClient(client);
      return service;
    });
  }).inSingletonScope();
});

/**
 * Re-export types and service
 */
export * from './multi-model-router-service';
