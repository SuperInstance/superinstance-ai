/**
 * si-creator-mode - Backend Module
 *
 * Theia backend module for the Creator Mode extension.
 * Provides backend services for asset generation, Godot communication,
 * and WebSocket connections.
 */

import { ContainerModule } from '@theia/core/shared/inversify';

// ============================================================================
// Export Default Module
// ============================================================================

export default new ContainerModule((bind) => {
  // Backend services can be bound here
  // Examples:
  // - Asset generation backend service
  // - Godot WebSocket bridge service
  // - Project state persistence service
});
