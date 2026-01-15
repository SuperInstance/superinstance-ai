/**
 * SuperInstance.AI - Vibe Coder Backend Module (DI Refactored)
 *
 * Theia backend module that wires up the DI container for the vibe coder extension.
 */

import { ContainerModule, interfaces } from '@theia/core/shared/inversify';
import { VibeCoderServiceDI, SessionManager, FileSystemService, TerminalService } from './VibeCoderServiceDI';
import { IFileSystemService, ITerminalService } from './VibeCoderServiceDI';
import { StructuredLogger } from '@superinstance/di/services';
import { ConfigService } from '@superinstance/di/services';

// ============================================================================
// DI Module for Theia
// ============================================================================

export const VibeCoderDIBackendModule = new ContainerModule((bind: interfaces.Bind) => {
  // Core services
  bind(StructuredLogger)
    .toDynamicValue(() => {
      return new StructuredLogger({
        serviceName: 'vibe-coder',
        minLevel: process.env.VIBE_CODER_LOG_LEVEL as any || 'info',
      });
    })
    .inSingletonScope();

  bind(ConfigService)
    .toDynamicValue(() => new ConfigService())
    .inSingletonScope();

  // Application services
  bind(SessionManager)
    .toSelf()
    .inSingletonScope();

  bind(IFileSystemService)
    .to(FileSystemService)
    .inSingletonScope();

  bind(ITerminalService)
    .to(TerminalService)
    .inSingletonScope();

  bind(VibeCoderServiceDI)
    .toSelf()
    .inSingletonScope();
});

// ============================================================================
// Export for Theia
// ============================================================================

export default VibeCoderDIBackendModule;
