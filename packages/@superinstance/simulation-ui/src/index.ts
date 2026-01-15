/**
 * @superinstance/simulation-ui
 *
 * UI components for function-first simulation platform
 * Device palette, assembly canvas, properties panel, code panel
 */

export { DevicePalette, DeviceDefinition, DeviceCategory, AVAILABLE_DEVICES } from './components/DevicePalette';
export { AssemblyCanvas, PlacedDevice, WireConnection, CanvasState } from './components/AssemblyCanvas';
export { PropertiesPanel, PropertyValue, PropertyDefinition } from './components/PropertiesPanel';
export { CodePanel, CodeLanguage, CodeTemplate } from './components/CodePanel';

// Re-export types
export type {
  DevicePaletteProps,
} from './components/DevicePalette';

export type {
  AssemblyCanvasProps,
} from './components/AssemblyCanvas';

export type {
  PropertiesPanelProps,
} from './components/PropertiesPanel';

export type {
  CodePanelProps,
} from './components/CodePanel';
