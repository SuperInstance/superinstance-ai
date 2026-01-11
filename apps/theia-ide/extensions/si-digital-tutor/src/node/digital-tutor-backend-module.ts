/**
 * StudyLoG.AI - Digital Tutor Backend Module
 *
 * Node.js backend module for the Digital Tutor extension.
 * Provides JSON-RPC connection handler for the tutor service.
 */

import { ContainerModule } from '@theia/core/shared/inversify';
import {
  ConnectionHandler,
  JsonRpcConnectionHandler,
} from '@theia/core/lib/common/messaging/proxy-factory';
import {
  DigitalTutorBackendService,
  DigitalTutorBackendServiceImpl,
  DIGITAL_TUTOR_BACKEND_PATH,
} from './digital-tutor-backend-service';

// ============================================================================
// Export Module
// ============================================================================

export default new ContainerModule((bind) => {
  // Bind backend service implementation
  bind(DigitalTutorBackendServiceImpl).toSelf().inSingletonScope();

  // Bind connection handler for JSON-RPC communication
  bind(ConnectionHandler)
    .toDynamicValue((ctx) =>
      new JsonRpcConnectionHandler<DigitalTutorBackendService>(
        DIGITAL_TUTOR_BACKEND_PATH,
        () => ctx.container.get(DigitalTutorBackendServiceImpl)
      )
    )
    .inSingletonScope();

  // Also bind to the service interface for dependency injection
  bind(DigitalTutorBackendService)
    .toDynamicValue((ctx) => ctx.container.get(DigitalTutorBackendServiceImpl))
    .inSingletonScope();
});

// Export the service path for reference
export { DIGITAL_TUTOR_BACKEND_PATH };
