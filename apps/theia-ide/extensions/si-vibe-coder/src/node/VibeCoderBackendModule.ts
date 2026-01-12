/**
 * Vibe Coder Backend Module
 *
 * Backend contributions for the Vibe Coder extension including
 * services that run in the Node.js backend process.
 */

import { ContainerModule } from 'inversify';
import { bindContributionProvider } from '@theia/core/lib/common/contribution-provider';

import { VibeCoderService } from './VibeCoderService';

// ============================================================================
// Backend Module
// ============================================================================

export default new ContainerModule((bind) => {
  // Bind Vibe Coder Service
  bind(VibeCoderService).toSelf().inSingletonScope();

  // Bind contribution providers
  bindContributionProvider(bind, VibeCoderService);
});
