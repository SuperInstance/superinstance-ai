/**
 * si-creator-mode - Common Type Definitions
 *
 * Type system for the Creator Mode extension.
 * Defines layout modes, panel configurations, and UI states.
 */

// ============================================================================
// Layout Modes (Progressive Disclosure)
// ============================================================================

/**
 * Progressive disclosure modes for Creator Mode
 */
export enum CreatorLayoutMode {
  /** Single column - simplified view for beginners */
  BEGINNER = 'beginner',
  /** Two columns - Chat + Game view for intermediate users */
  INTERMEDIATE = 'intermediate',
  /** Three columns - Full Creator Mode with all panels */
  ADVANCED = 'creator',
}

/**
 * Panel area identifiers
 */
export enum PanelArea {
  /** Left panel - OpenHands (Chat, Terminal, Files) */
  LEFT = 'left',
  /** Center panel - Editor (Markdown, Asset Generator, Node Graph) */
  CENTER = 'center',
  /** Right panel - Godot (Viewport, Scene Tree, Inspector) */
  RIGHT = 'right',
  /** XR panel - Spatial computing and immersive development */
  XR = 'xr',
}

// ============================================================================
// Editor Panel Types (Center Column)
// ============================================================================

/**
 * Switchable editor modes for the center panel
 */
export enum EditorMode {
  /** Markdown editor for character sheets and documentation */
  MARKDOWN = 'markdown',
  /** Asset generator with parameter controls */
  ASSET_GENERATOR = 'asset_generator',
  /** ComfyUI-style node graph for power users */
  NODE_GRAPH = 'node_graph',
}

/**
 * Asset generator configuration
 */
export interface AssetGeneratorConfig {
  /** Asset type */
  type: AssetType;
  /** Generation parameters */
  parameters: Record<string, unknown>;
  /** Template ID if using a template */
  templateId?: string;
}

/**
 * Supported asset types
 */
export enum AssetType {
  /** 3D Model (GLTF, OBJ) */
  MODEL_3D = 'model_3d',
  /** Texture/Material */
  TEXTURE = 'texture',
  /** Audio clip */
  AUDIO = 'audio',
  /** Animation */
  ANIMATION = 'animation',
  /** Particle system */
  PARTICLE = 'particle',
  /** Shader */
  SHADER = 'shader',
  /** Character sheet */
  CHARACTER = 'character',
  /** Item/Equipment */
  ITEM = 'item',
}

/**
 * Node graph node definition
 */
export interface NodeGraphNode {
  /** Unique node identifier */
  id: string;
  /** Node type */
  type: string;
  /** Node position */
  position: { x: number; y: number };
  /** Input connections */
  inputs: NodePort[];
  /** Output connections */
  outputs: NodePort[];
  /** Node parameters */
  parameters: Record<string, unknown>;
}

/**
 * Node graph port
 */
export interface NodePort {
  /** Port identifier */
  id: string;
  /** Port name */
  name: string;
  /** Data type */
  dataType: string;
}

// ============================================================================
// OpenHands Panel Types (Left Column)
// ============================================================================

/**
 * Chat message interface
 */
export interface ChatMessage {
  /** Unique message identifier */
  id: string;
  /** Message role */
  role: 'user' | 'assistant' | 'system';
  /** Message content */
  content: string;
  /** Timestamp */
  timestamp: number;
  /** Optional metadata */
  metadata?: Record<string, unknown>;
}

/**
 * Chat session state
 */
export interface ChatSession {
  /** Session ID */
  id: string;
  /** Session name */
  name: string;
  /** Messages in session */
  messages: ChatMessage[];
  /** Agent being used */
  agentType: string;
  /** Creation timestamp */
  createdAt: number;
  /** Last modified timestamp */
  modifiedAt: number;
}

// ============================================================================
// Godot Panel Types (Right Column)
// ============================================================================

/**
 * Godot viewport state
 */
export interface GodotViewportState {
  /** Viewport width */
  width: number;
  /** Viewport height */
  height: number;
  /** Camera position */
  cameraPosition: { x: number; y: number; z: number };
  /** Camera rotation */
  cameraRotation: { x: number; y: number; z: number };
  /** Zoom level */
  zoom: number;
  /** Rendering mode */
  renderMode: 'wireframe' | 'solid' | 'material' | 'lit';
}

/**
 * Scene tree node
 */
export interface SceneTreeNode {
  /** Node path */
  path: string;
  /** Node name */
  name: string;
  /** Node type */
  type: string;
  /** Child nodes */
  children: SceneTreeNode[];
  /** Whether node is expanded */
  expanded: boolean;
  /** Whether node is selected */
  selected: boolean;
}

/**
 * Inspector property
 */
export interface InspectorProperty {
  /** Property name */
  name: string;
  /** Property type */
  type: string;
  /** Current value */
  value: unknown;
  /** Whether property is editable */
  editable: boolean;
  /** Property category/group */
  category?: string;
}

// ============================================================================
// Layout State
// ============================================================================

/**
 * Panel size configuration
 */
export interface PanelSize {
  /** Width in pixels or percentage */
  width: string;
  /** Minimum width */
  minWidth: number;
  /** Maximum width */
  maxWidth?: number;
}

/**
 * Complete Creator Mode layout state
 */
export interface CreatorLayoutState {
  /** Current layout mode */
  mode: CreatorLayoutMode;
  /** Panel sizes */
  panelSizes: {
    left: PanelSize;
    center: PanelSize;
    right: PanelSize;
    xr: PanelSize;
  };
  /** Current editor mode */
  editorMode: EditorMode;
  /** Panel visibility */
  panelVisibility: {
    left: boolean;
    center: boolean;
    right: boolean;
    xr: boolean;
  };
  /** Godot panel state */
  godotPanel: {
    /** Whether scene tree is visible */
    sceneTreeVisible: boolean;
    /** Whether inspector is visible */
    inspectorVisible: boolean;
    /** Expanded viewport mode */
    viewportExpanded: boolean;
  };
  /** OpenHands panel state */
  openHandsPanel: {
    /** Active tab */
    activeTab: 'chat' | 'terminal' | 'files';
    /** Terminal visibility */
    terminalVisible: boolean;
  };
}

// ============================================================================
// Configuration
// ============================================================================

/**
 * Creator Mode user preferences
 */
export interface CreatorModePreferences {
  /** Default layout mode */
  defaultMode: CreatorLayoutMode;
  /** Remember last layout */
  rememberLayout: boolean;
  /** Panel size presets */
  panelPresets: {
    beginner: { left: string; center: string; right: string };
    intermediate: { left: string; center: string; right: string };
    advanced: { left: string; center: string; right: string };
  };
  /** Keyboard shortcuts */
  shortcuts: {
    toggleCreatorMode: string;
    cycleEditorMode: string;
    toggleLeftPanel: string;
    toggleRightPanel: string;
    expandGodotViewport: string;
  };
  /** UI preferences */
  ui: {
    /** Show panel headers */
    showHeaders: boolean;
    /** Enable panel animations */
    enableAnimations: boolean;
    /** Panel resize handle size */
    resizeHandleSize: number;
  };
}

// ============================================================================
// Events
// ============================================================================

/**
 * Layout change event
 */
export interface LayoutChangeEvent {
  /** Previous mode */
  previousMode: CreatorLayoutMode;
  /** New mode */
  newMode: CreatorLayoutMode;
  /** Timestamp */
  timestamp: number;
}

/**
 * Panel resize event
 */
export interface PanelResizeEvent {
  /** Panel being resized */
  panel: PanelArea;
  /** Old size */
  oldSize: string;
  /** New size */
  newSize: string;
  /** Timestamp */
  timestamp: number;
}

/**
 * Editor mode change event
 */
export interface EditorModeChangeEvent {
  /** Previous mode */
  previousMode: EditorMode;
  /** New mode */
  newMode: EditorMode;
  /** Timestamp */
  timestamp: number;
}

// ============================================================================
// Export common types
// ============================================================================

export * from './CreatorModeRegistry';
