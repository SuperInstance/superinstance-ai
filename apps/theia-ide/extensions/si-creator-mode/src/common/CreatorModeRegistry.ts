/**
 * si-creator-mode - Creator Mode Registry
 *
 * Central registry for Creator Mode configurations, templates,
 * and factory functions.
 */

import {
  CreatorLayoutMode,
  EditorMode,
  AssetType,
  CreatorLayoutState,
  CreatorModePreferences,
  PanelArea,
  AssetGeneratorConfig,
  NodeGraphNode,
} from './CreatorModeTypes';

// ============================================================================
// Default Configurations
// ============================================================================

/**
 * Default layout state for each mode
 */
export const DEFAULT_LAYOUTS: Record<CreatorLayoutMode, Partial<CreatorLayoutState>> = {
  [CreatorLayoutMode.BEGINNER]: {
    mode: CreatorLayoutMode.BEGINNER,
    panelSizes: {
      left: { width: '0%', minWidth: 0 },
      center: { width: '60%', minWidth: 400 },
      right: { width: '40%', minWidth: 300 },
      xr: { width: '0%', minWidth: 0 },
    },
    panelVisibility: {
      left: false,
      center: true,
      right: true,
      xr: false,
    },
    godotPanel: {
      sceneTreeVisible: false,
      inspectorVisible: false,
      viewportExpanded: true,
    },
    openHandsPanel: {
      activeTab: 'chat',
      terminalVisible: false,
    },
  },
  [CreatorLayoutMode.INTERMEDIATE]: {
    mode: CreatorLayoutMode.INTERMEDIATE,
    panelSizes: {
      left: { width: '25%', minWidth: 250 },
      center: { width: '0%', minWidth: 0 },
      right: { width: '75%', minWidth: 400 },
      xr: { width: '0%', minWidth: 0 },
    },
    panelVisibility: {
      left: true,
      center: false,
      right: true,
      xr: false,
    },
    godotPanel: {
      sceneTreeVisible: true,
      inspectorVisible: false,
      viewportExpanded: false,
    },
    openHandsPanel: {
      activeTab: 'chat',
      terminalVisible: false,
    },
  },
  [CreatorLayoutMode.ADVANCED]: {
    mode: CreatorLayoutMode.ADVANCED,
    panelSizes: {
      left: { width: '25%', minWidth: 250 },
      center: { width: '35%', minWidth: 350 },
      right: { width: '30%', minWidth: 300 },
      xr: { width: '10%', minWidth: 200 },
    },
    panelVisibility: {
      left: true,
      center: true,
      right: true,
      xr: true,
    },
    godotPanel: {
      sceneTreeVisible: true,
      inspectorVisible: true,
      viewportExpanded: false,
    },
    openHandsPanel: {
      activeTab: 'chat',
      terminalVisible: true,
    },
  },
};

/**
 * Default user preferences
 */
export const DEFAULT_PREFERENCES: CreatorModePreferences = {
  defaultMode: CreatorLayoutMode.INTERMEDIATE,
  rememberLayout: true,
  panelPresets: {
    beginner: { left: '0%', center: '60%', right: '40%', xr: '0%' },
    intermediate: { left: '25%', center: '0%', right: '75%', xr: '0%' },
    advanced: { left: '25%', center: '35%', right: '30%', xr: '10%' },
  },
  shortcuts: {
    toggleCreatorMode: 'Ctrl+Shift+C',
    cycleEditorMode: 'Ctrl+Shift+E',
    toggleLeftPanel: 'Ctrl+Shift+L',
    toggleRightPanel: 'Ctrl+Shift+R',
    toggleXRPanel: 'Ctrl+Shift+X',
    expandGodotViewport: 'Ctrl+Shift+G',
  },
  ui: {
    showHeaders: true,
    enableAnimations: true,
    resizeHandleSize: 4,
  },
};

// ============================================================================
// Asset Type Definitions
// ============================================================================

/**
 * Asset type configurations
 */
export const ASSET_TYPE_CONFIGS: Record<AssetType, {
  label: string;
  icon: string;
  color: string;
  fileExtensions: string[];
  defaultParameters: Record<string, unknown>;
}> = {
  [AssetType.MODEL_3D]: {
    label: '3D Model',
    icon: 'fa-cube',
    color: '#3b82f6',
    fileExtensions: ['.gltf', '.glb', '.obj', '.fbx'],
    defaultParameters: {
      polygonCount: 'medium',
      lod: true,
      collision: true,
    },
  },
  [AssetType.TEXTURE]: {
    label: 'Texture',
    icon: 'fa-image',
    color: '#8b5cf6',
    fileExtensions: ['.png', '.jpg', '.webp', '.hdr'],
    defaultParameters: {
      resolution: '1024',
      format: 'png',
      generateNormal: false,
      generateRoughness: false,
    },
  },
  [AssetType.AUDIO]: {
    label: 'Audio',
    icon: 'fa-volume-up',
    color: '#10b981',
    fileExtensions: ['.wav', '.mp3', '.ogg'],
    defaultParameters: {
      duration: 5,
      format: 'wav',
      sampleRate: 44100,
    },
  },
  [AssetType.ANIMATION]: {
    label: 'Animation',
    icon: 'fa-film',
    color: '#f59e0b',
    fileExtensions: ['.anim', '.gltf'],
    defaultParameters: {
      duration: 2,
      loop: true,
      rootMotion: false,
    },
  },
  [AssetType.PARTICLE]: {
    label: 'Particle System',
    icon: 'fa-sparkles',
    color: '#ec4899',
    fileExtensions: ['.tscn', '.tres'],
    defaultParameters: {
      count: 100,
      lifetime: 2,
      emissionShape: 'sphere',
    },
  },
  [AssetType.SHADER]: {
    label: 'Shader',
    icon: 'fa-code',
    color: '#6366f1',
    fileExtensions: ['.gdshader', '.glsl'],
    defaultParameters: {
      type: 'spatial',
      blendMode: 'mix',
    },
  },
  [AssetType.CHARACTER]: {
    label: 'Character',
    icon: 'fa-user',
    color: '#ef4444',
    fileExtensions: ['.json', '.yaml'],
    defaultParameters: {
      level: 1,
      classType: 'warrior',
      stats: 'standard',
    },
  },
  [AssetType.ITEM]: {
    label: 'Item',
    icon: 'fa-box',
    color: '#14b8a6',
    fileExtensions: ['.json', '.yaml'],
    defaultParameters: {
      rarity: 'common',
      stackable: true,
      maxStack: 99,
    },
  },
};

// ============================================================================
// Editor Mode Configurations
// ============================================================================

/**
 * Editor mode configurations
 */
export const EDITOR_MODE_CONFIGS: Record<EditorMode, {
  label: string;
  icon: string;
  description: string;
  keyboardShortcut: string;
}> = {
  [EditorMode.MARKDOWN]: {
    label: 'Markdown',
    icon: 'fa-file-alt',
    description: 'Edit character sheets and documentation in Markdown',
    keyboardShortcut: 'Ctrl+Alt+M',
  },
  [EditorMode.ASSET_GENERATOR]: {
    label: 'Asset Generator',
    icon: 'fa-cog',
    description: 'Generate game assets with AI assistance',
    keyboardShortcut: 'Ctrl+Alt+A',
  },
  [EditorMode.NODE_GRAPH]: {
    label: 'Node Graph',
    icon: 'fa-project-diagram',
    description: 'Visual node graph for complex asset creation',
    keyboardShortcut: 'Ctrl+Alt+N',
  },
};

// ============================================================================
// Factory Functions
// ============================================================================

/**
 * Create default layout state
 */
export function createDefaultLayoutState(mode: CreatorLayoutMode = CreatorLayoutMode.INTERMEDIATE): CreatorLayoutState {
  const baseState = DEFAULT_LAYOUTS[mode];
  return {
    mode,
    panelSizes: baseState.panelSizes!,
    editorMode: EditorMode.MARKDOWN,
    panelVisibility: baseState.panelVisibility!,
    godotPanel: baseState.godotPanel!,
    openHandsPanel: baseState.openHandsPanel!,
  };
}

/**
 * Create asset generator config
 */
export function createAssetConfig(type: AssetType): AssetGeneratorConfig {
  const typeConfig = ASSET_TYPE_CONFIGS[type];
  return {
    type,
    parameters: { ...typeConfig.defaultParameters },
  };
}

/**
 * Create node graph node
 */
export function createNodeGraphNode(type: string, position: { x: number; y: number }): NodeGraphNode {
  return {
    id: `node_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    type,
    position,
    inputs: [],
    outputs: [],
    parameters: {},
  };
}

/**
 * Get layout mode display name
 */
export function getLayoutModeName(mode: CreatorLayoutMode): string {
  switch (mode) {
    case CreatorLayoutMode.BEGINNER:
      return 'Beginner Mode';
    case CreatorLayoutMode.INTERMEDIATE:
      return 'Intermediate Mode';
    case CreatorLayoutMode.ADVANCED:
      return 'Creator Mode';
    default:
      return 'Unknown Mode';
  }
}

/**
 * Get layout mode description
 */
export function getLayoutModeDescription(mode: CreatorLayoutMode): string {
  switch (mode) {
    case CreatorLayoutMode.BEGINNER:
      return 'Simplified single-column view focused on the game viewport';
    case CreatorLayoutMode.INTERMEDIATE:
      return 'Two-column layout with AI chat assistant and game viewport';
    case CreatorLayoutMode.ADVANCED:
      return 'Full three-column Creator Mode with agentic coding, asset creation, and visualization';
    default:
      return '';
  }
}

/**
 * Validate panel size
 */
export function validatePanelSize(size: string): boolean {
  if (size.endsWith('%')) {
    const value = parseFloat(size);
    return !isNaN(value) && value > 0 && value <= 100;
  }
  if (size.endsWith('px')) {
    const value = parseFloat(size);
    return !isNaN(value) && value > 0;
  }
  return false;
}

/**
 * Convert panel size to pixels
 */
export function panelSizeToPixels(size: string, containerSize: number): number {
  if (size.endsWith('%')) {
    const percentage = parseFloat(size);
    return (percentage / 100) * containerSize;
  }
  if (size.endsWith('px')) {
    return parseFloat(size);
  }
  return 0;
}

/**
 * Convert pixels to panel size string
 */
export function pixelsToPanelSize(pixels: number, containerSize: number, usePercentage = true): string {
  if (usePercentage) {
    const percentage = (pixels / containerSize) * 100;
    return `${percentage.toFixed(1)}%`;
  }
  return `${Math.round(pixels)}px`;
}
