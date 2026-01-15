/**
 * Awakening Extension - Backend Module
 *
 * Backend services for Creative Awakening System
 */

import { ContainerModule, interfaces } from 'inversify';
import { WebSocketConnectionProvider } from '@theia/core/lib/browser/messaging/ws-connection-provider';
import { AwakeningBackendService, AwakeningServiceProxy, AwakeningServiceFactory } from './awakening-service';

export default new ContainerModule((bind: interfaces.Bind, unbind: interfaces.Unbind) => {
  // Bind Awakening Backend Service
  bind(AwakeningBackendService).toSelf().inSingletonScope();

  // Bind WebSocket connection
  bind(AwakeningServiceFactory).toDynamicValue(context => {
    const connectionProvider = context.container.get<WebSocketConnectionProvider>(WebSocketConnectionProvider);
    return (path: string) => {
      return connectionProvider.createProxy<AwakeningServiceProxy>(path, {
        timeout: 60000,
      });
    };
  }).inSingletonScope();
});
