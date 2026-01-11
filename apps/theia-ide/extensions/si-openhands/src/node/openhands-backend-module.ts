/**
 * OpenHands Backend Module
 *
 * Backend contributions for the OpenHands extension including
 * services that run in the Node.js backend process.
 */

import { ContainerModule } from 'inversify';
import { bindContributionProvider } from '@theia/core/lib/common/contribution-provider';

import { OpenHandsBackendService } from './OpenHandsBackendService';
import { OpenHandsWorkspaceService } from './OpenHandsWorkspaceService';

// ============================================================================
// Backend Module
// ============================================================================

export default new ContainerModule((bind) => {
  // Bind Backend Service
  bind(OpenHandsBackendService).toSelf().inSingletonScope();

  // Bind Workspace Service
  bind(OpenHandsWorkspaceService).toSelf().inSingletonScope();

  // Bind contribution providers
  bindContributionProvider(bind, OpenHandsBackendService);
});
