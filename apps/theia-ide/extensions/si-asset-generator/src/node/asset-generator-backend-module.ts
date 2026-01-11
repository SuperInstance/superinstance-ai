/**
 * si-asset-generator - Backend Module
 *
 * Theia backend module for the Asset Generator extension.
 * Provides backend services for asset generation.
 */

import { ContainerModule } from '@theia/core/shared/inversify';
import { BackendApplicationContribution } from '@theia/core/lib/node';
import { AssetGeneratorBackendService } from './AssetGeneratorBackendService';

export default new ContainerModule((bind) => {
  // Bind the backend service
  bind(AssetGeneratorBackendService).toSelf().inSingletonScope();
  bind(BackendApplicationContribution).toService(AssetGeneratorBackendService);
});
