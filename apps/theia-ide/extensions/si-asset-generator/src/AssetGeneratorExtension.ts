/**
 * si-asset-generator - Main Extension Entry Point
 *
 * Theia IDE extension for the Asset Generator.
 * Provides ComfyUI-style node-based asset generation with vibe-coding support.
 */

import { ContainerModule } from '@theia/core/shared/inversify';

// ============================================================================
// Commands
// ============================================================================

export const AssetGeneratorCommand = {
  id: 'si-asset-generator:open',
  label: 'Open Asset Generator',
  iconClass: 'fa fa-cube',
};

export const AssetGeneratorNewCommand = {
  id: 'si-asset-generator:new',
  label: 'New Workflow',
  iconClass: 'fa fa-file',
};

export const AssetGeneratorSaveCommand = {
  id: 'si-asset-generator:save',
  label: 'Save Workflow',
  iconClass: 'fa fa-save',
};

export const AssetGeneratorGenerateCommand = {
  id: 'si-asset-generator:generate',
  label: 'Generate Assets',
  iconClass: 'fa fa-play',
};

export const AssetGeneratorVibeModeCommand = {
  id: 'si-asset-generator:vibe-mode',
  label: 'Toggle Vibe Coding Mode',
  iconClass: 'fa fa-magic',
};

// ============================================================================
// Export Default Module
// ============================================================================

export default new ContainerModule((bind) => {
  // Module exports handled by frontend and backend modules
});
