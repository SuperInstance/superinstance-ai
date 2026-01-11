/**
 * si-asset-generator - Asset Type Definitions
 *
 * Complete type system for the Asset Generator extension.
 * Defines asset types, node configurations, workflow structures,
 * and vibe-coding integration interfaces.
 */

// ============================================================================
// Asset Types
// ============================================================================

/**
 * Asset types supported by the generator
 */
export enum AssetType {
  /** 2D pixel art sprites */
  SPRITE_PIXEL = 'sprite_pixel',
  /** 2D isometric sprites */
  SPRITE_ISOMETRIC = 'sprite_isometric',
  /** 2D hand-drawn style sprites */
  SPRITE_HAND_DRAWN = 'sprite_hand_drawn',
  /** 3D models (GLB/GLTF) */
  MODEL_3D = 'model_3d',
  /** Voxel-based 3D models */
  MODEL_VOXEL = 'model_voxel',
  /** Low-poly 3D models */
  MODEL_LOW_POLY = 'model_low_poly',
  /** Sound effects */
  AUDIO_SFX = 'audio_sfx',
  /** Background music */
  AUDIO_MUSIC = 'audio_music',
  /** Ambient audio */
  AUDIO_AMBIENT = 'audio_ambient',
  /** Godot shader code */
  SHADER_GODOT = 'shader_godot',
  /** GLSL shaders */
  SHADER_GLSL = 'shader_glsl',
  /** Particle systems */
  PARTICLE_SYSTEM = 'particle_system',
  /** Animation clips */
  ANIMATION = 'animation',
  /** Texture maps */
  TEXTURE = 'texture',
  /** Material definitions */
  MATERIAL = 'material',
}

/**
 * Asset category for grouping
 */
export enum AssetCategory {
  IMAGE_2D = 'image_2d',
  MODEL_3D = 'model_3d',
  AUDIO = 'audio',
  SHADER = 'shader',
  EFFECT = 'effect',
  ANIMATION = 'animation',
  TEXTURE = 'texture',
}

/**
 * Output format for generated assets
 */
export enum AssetFormat {
  PNG = 'png',
  JPG = 'jpg',
  WEBP = 'webp',
  GLB = 'glb',
  GLTF = 'gltf',
  OBJ = 'obj',
  FBX = 'fbx',
  WAV = 'wav',
  MP3 = 'mp3',
  OGG = 'ogg',
  GDShader = 'gdshader',
  GLSL = 'glsl',
  TRES = 'tres',
}

/**
 * Get category for asset type
 */
export function getAssetCategory(type: AssetType): AssetCategory {
  switch (type) {
    case AssetType.SPRITE_PIXEL:
    case AssetType.SPRITE_ISOMETRIC:
    case AssetType.SPRITE_HAND_DRAWN:
      return AssetCategory.IMAGE_2D;
    case AssetType.MODEL_3D:
    case AssetType.MODEL_VOXEL:
    case AssetType.MODEL_LOW_POLY:
      return AssetCategory.MODEL_3D;
    case AssetType.AUDIO_SFX:
    case AssetType.AUDIO_MUSIC:
    case AssetType.AUDIO_AMBIENT:
      return AssetCategory.AUDIO;
    case AssetType.SHADER_GODOT:
    case AssetType.SHADER_GLSL:
      return AssetCategory.SHADER;
    case AssetType.PARTICLE_SYSTEM:
      return AssetCategory.EFFECT;
    case AssetType.ANIMATION:
      return AssetCategory.ANIMATION;
    case AssetType.TEXTURE:
    case AssetType.MATERIAL:
      return AssetCategory.TEXTURE;
  }
}

/**
 * Get default format for asset type
 */
export function getDefaultFormat(type: AssetType): AssetFormat {
  switch (type) {
    case AssetType.SPRITE_PIXEL:
    case AssetType.SPRITE_ISOMETRIC:
    case AssetType.SPRITE_HAND_DRAWN:
    case AssetType.TEXTURE:
      return AssetFormat.PNG;
    case AssetType.MODEL_3D:
    case AssetType.MODEL_VOXEL:
    case AssetType.MODEL_LOW_POLY:
      return AssetFormat.GLB;
    case AssetType.AUDIO_SFX:
    case AssetType.AUDIO_AMBIENT:
      return AssetFormat.OGG;
    case AssetType.AUDIO_MUSIC:
      return AssetFormat.MP3;
    case AssetType.SHADER_GODOT:
      return AssetFormat.GDShader;
    case AssetType.SHADER_GLSL:
      return AssetFormat.GLSL;
    case AssetType.PARTICLE_SYSTEM:
    case AssetType.MATERIAL:
      return AssetFormat.TRES;
    case AssetType.ANIMATION:
      return AssetFormat.TRES;
  }
}

// ============================================================================
// Node Types
// ============================================================================

/**
 * Generator node types (ComfyUI-style)
 */
export enum NodeType {
  // Input nodes
  PROMPT = 'prompt',
  NEGATIVE_PROMPT = 'negative_prompt',
  MODEL_SELECT = 'model_select',
  LORA = 'lora',
  EMBEDDING = 'embedding',

  // Parameter nodes
  STEPS = 'steps',
  CFG_SCALE = 'cfg_scale',
  SEED = 'seed',
  SAMPLER = 'sampler',
  SCHEDULER = 'scheduler',

  // Image processing
  IMAGE_SCALE = 'image_scale',
  IMAGE_CROP = 'image_crop',
  IMAGE_ROTATE = 'image_rotate',
  IMAGE_FILTER = 'image_filter',

  // 3D specific
  MESH_GENERATE = 'mesh_generate',
  TEXTURE_GENERATE = 'texture_generate',
  MATERIAL_CREATE = 'material_create',

  // Audio specific
  AUDIO_SYNTH = 'audio_synth',
  AUDIO_EFFECT = 'audio_effect',

  // Output nodes
  OUTPUT_PREVIEW = 'output_preview',
  OUTPUT_SAVE = 'output_save',
  OUTPUT_ANIMATE = 'output_animate',

  // Control flow
  CONDITION = 'condition',
  BATCH = 'batch',
  ITERATE = 'iterate',

  // Vibe coding
  VIBE_PROMPT = 'vibe_prompt',
  AGENT_FILL = 'agent_fill',
}

/**
 * Node category for library organization
 */
export enum NodeCategory {
  INPUT = 'input',
  PARAMETER = 'parameter',
  PROCESSING = 'processing',
  GENERATION = 'generation',
  OUTPUT = 'output',
  CONTROL = 'control',
  ADVANCED = 'advanced',
  VIBE_CODING = 'vibe_coding',
}

/**
 * Get category for node type
 */
export function getNodeCategory(type: NodeType): NodeCategory {
  switch (type) {
    case NodeType.PROMPT:
    case NodeType.NEGATIVE_PROMPT:
    case NodeType.MODEL_SELECT:
    case NodeType.LORA:
    case NodeType.EMBEDDING:
      return NodeCategory.INPUT;
    case NodeType.STEPS:
    case NodeType.CFG_SCALE:
    case NodeType.SEED:
    case NodeType.SAMPLER:
    case NodeType.SCHEDULER:
      return NodeCategory.PARAMETER;
    case NodeType.IMAGE_SCALE:
    case NodeType.IMAGE_CROP:
    case NodeType.IMAGE_ROTATE:
    case NodeType.IMAGE_FILTER:
    case NodeType.AUDIO_EFFECT:
      return NodeCategory.PROCESSING;
    case NodeType.MESH_GENERATE:
    case NodeType.TEXTURE_GENERATE:
    case NodeType.MATERIAL_CREATE:
    case NodeType.AUDIO_SYNTH:
      return NodeCategory.GENERATION;
    case NodeType.OUTPUT_PREVIEW:
    case NodeType.OUTPUT_SAVE:
    case NodeType.OUTPUT_ANIMATE:
      return NodeCategory.OUTPUT;
    case NodeType.CONDITION:
    case NodeType.BATCH:
    case NodeType.ITERATE:
      return NodeCategory.CONTROL;
    case NodeType.VIBE_PROMPT:
    case NodeType.AGENT_FILL:
      return NodeCategory.VIBE_CODING;
    default:
      return NodeCategory.ADVANCED;
  }
}

// ============================================================================
// Node Configuration
// ============================================================================

/**
 * Port configuration for node inputs/outputs
 */
export interface PortConfig {
  /** Port identifier */
  id: string;
  /** Display name */
  name: string;
  /** Data type */
  type: PortDataType;
  /** Whether connection is required */
  required: boolean;
  /** Default value */
  defaultValue?: unknown;
  /** Description */
  description?: string;
}

/**
 * Supported data types for ports
 */
export enum PortDataType {
  ANY = 'any',
  STRING = 'string',
  NUMBER = 'number',
  BOOLEAN = 'boolean',
  ARRAY = 'array',
  OBJECT = 'object',

  // Asset-specific types
  IMAGE = 'image',
  MODEL = 'model',
  AUDIO = 'audio',
  SHADER = 'shader',
  TEXTURE = 'texture',

  // Model types
  MODEL_NAME = 'model_name',
  LORA_NAME = 'lora_name',
  EMBEDDING_NAME = 'embedding_name',

  // Generation parameters
  PROMPT = 'prompt',
  SEED = 'seed',
  STEPS = 'steps',
  CFG = 'cfg',
  SAMPLER = 'sampler',
  SCHEDULER = 'scheduler',
  DIMENSIONS = 'dimensions',
}

/**
 * Parameter definition for node configuration
 */
export interface ParameterDef {
  /** Parameter identifier */
  id: string;
  /** Display name */
  name: string;
  /** Parameter type */
  type: ParameterType;
  /** Default value */
  default: unknown;
  /** Minimum value (for numbers) */
  min?: number;
  /** Maximum value (for numbers) */
  max?: number;
  /** Step size (for sliders) */
  step?: number;
  /** Options (for selects) */
  options?: ParameterOption[];
  /** Whether parameter is required */
  required?: boolean;
  /** Description */
  description?: string;
  /** UI hint */
  uiHint?: 'text' | 'textarea' | 'number' | 'slider' | 'select' | 'multiselect' | 'toggle' | 'color' | 'seed';
}

/**
 * Parameter types
 */
export enum ParameterType {
  STRING = 'string',
  NUMBER = 'number',
  BOOLEAN = 'boolean',
  ARRAY = 'array',
  OBJECT = 'object',
  ENUM = 'enum',
}

/**
 * Option for enum parameters
 */
export interface ParameterOption {
  /** Option value */
  value: string | number;
  /** Display label */
  label: string;
  /** Optional icon */
  icon?: string;
}

/**
 * UI configuration for node display
 */
export interface NodeUIConfig {
  /** Display title */
  title: string;
  /** Icon class (Font Awesome) */
  icon: string;
  /** Primary color */
  color: string;
  /** Background color */
  backgroundColor?: string;
  /** Node width */
  width?: number;
  /** Custom CSS classes */
  classes?: string[];
  /** Collapsible sections */
  sections?: NodeSection[];
}

/**
 * Collapsible section for node UI
 */
export interface NodeSection {
  /** Section ID */
  id: string;
  /** Section title */
  title: string;
  /** Whether section is collapsed by default */
  collapsed?: boolean;
  /** Parameter IDs in this section */
  parameters: string[];
}

/**
 * Complete node configuration
 */
export interface NodeConfig {
  /** Node type */
  type: NodeType;
  /** UI configuration */
  ui: NodeUIConfig;
  /** Input ports */
  inputs: PortConfig[];
  /** Output ports */
  outputs: PortConfig[];
  /** Parameters */
  parameters: ParameterDef[];
  /** Supported asset types */
  assetTypes: AssetType[];
}

// ============================================================================
// Workflow Types
// ============================================================================

/**
 * Position on canvas
 */
export interface Position {
  x: number;
  y: number;
}

/**
 * Viewport state
 */
export interface ViewportState {
  x: number;
  y: number;
  zoom: number;
}

/**
 * Generator node in workflow
 */
export interface GeneratorNode {
  /** Unique node ID */
  id: string;
  /** Node type */
  type: NodeType;
  /** Position on canvas */
  position: Position;
  /** Node label override */
  label?: string;
  /** Current parameter values */
  values: Record<string, unknown>;
  /** Whether node is selected */
  selected?: boolean;
  /** Node status */
  status: NodeStatus;
  /** Execution result */
  result?: NodeResult;
  /** Input connections */
  inputs: NodeConnection[];
  /** Output connections */
  outputs: NodeConnection[];
}

/**
 * Node status
 */
export type NodeStatus = 'idle' | 'running' | 'completed' | 'error' | 'bypassed';

/**
 * Result from node execution
 */
export interface NodeResult {
  /** Success flag */
  success: boolean;
  /** Output data */
  data?: unknown;
  /** Error message if failed */
  error?: string;
  /** Execution duration */
  duration: number;
  /** Timestamp */
  timestamp: number;
  /** Preview data (image URL, etc.) */
  preview?: string;
}

/**
 * Connection between nodes
 */
export interface NodeConnection {
  /** Connection ID */
  id: string;
  /** Source node ID */
  sourceId: string;
  /** Source port ID */
  sourcePort: string;
  /** Target node ID */
  targetId: string;
  /** Target port ID */
  targetPort: string;
  /** Connection data type */
  dataType: PortDataType;
  /** Connection state */
  state: ConnectionState;
}

/**
 * Connection state
 */
export type ConnectionState = 'idle' | 'active' | 'error';

/**
 * Complete workflow definition
 */
export interface AssetWorkflow {
  /** Unique workflow ID */
  id: string;
  /** Workflow name */
  name: string;
  /** Workflow description */
  description: string;
  /** Primary asset type */
  assetType: AssetType;
  /** All nodes in workflow */
  nodes: GeneratorNode[];
  /** All connections */
  connections: NodeConnection[];
  /** Workflow metadata */
  metadata: WorkflowMetadata;
  /** Canvas viewport state */
  viewport?: ViewportState;
}

/**
 * Workflow metadata
 */
export interface WorkflowMetadata {
  /** Creation timestamp */
  createdAt: number;
  /** Last modified timestamp */
  modifiedAt: number;
  /** Creator/author */
  author?: string;
  /** Workflow tags */
  tags: string[];
  /** Whether this is a template */
  template: boolean;
  /** Version */
  version: string;
}

// ============================================================================
// Vibe Coding Types
// ============================================================================

/**
 * Vibe coding request
 */
export interface VibeCodingRequest {
  /** User's natural language prompt */
  prompt: string;
  /** Target asset type */
  assetType?: AssetType;
  /** Context from current project */
  context?: ProjectContext;
  /** Constraints */
  constraints?: VibeConstraints;
}

/**
 * Project context for vibe coding
 */
export interface ProjectContext {
  /** Project name */
  projectName: string;
  /** Project type (game type, etc.) */
  projectType?: string;
  /** Existing assets */
  existingAssets?: ExistingAsset[];
  /** Godot project path */
  godotPath?: string;
}

/**
 * Existing asset reference
 */
export interface ExistingAsset {
  /** Asset ID */
  id: string;
  /** Asset name */
  name: string;
  /** Asset type */
  type: AssetType;
  /** Asset path */
  path: string;
  /** Preview URL */
  preview?: string;
}

/**
 * Constraints for vibe coding
 */
export interface VibeConstraints {
  /** Maximum generations */
  maxGenerations?: number;
  /** Style constraints */
  style?: string[];
  /** Color palette */
  colors?: string[];
  /** Size constraints */
  maxSize?: { width: number; height: number };
  /** Budget constraints */
  maxCost?: number;
}

/**
 * Vibe coding response from agent
 */
export interface VibeCodingResponse {
  /** Generated workflow */
  workflow: AssetWorkflow;
  /** Explanation of choices */
  explanation: string;
  /** Estimated cost */
  estimatedCost: number;
  /** Alternative suggestions */
  alternatives?: VibeAlternative[];
  /** Warnings/concerns */
  warnings?: string[];
}

/**
 * Alternative workflow suggestion
 */
export interface VibeAlternative {
  /** Alternative name */
  name: string;
  /** Description */
  description: keyof string;
  /** Why this is an alternative */
  reason: string;
  /** Trade-offs */
  tradeoffs: string[];
}

// ============================================================================
// Generation Types
// ============================================================================

/**
 * Generation request
 */
export interface GenerationRequest {
  /** Workflow to execute */
  workflow: AssetWorkflow;
  /** Number of variations to generate */
  variations?: number;
  /** Whether to save automatically */
  autoSave?: boolean;
  /** Output path */
  outputPath?: string;
}

/**
 * Generation result
 */
export interface GenerationResult {
  /** Request ID */
  id: string;
  /** Success flag */
  success: boolean;
  /** Generated assets */
  assets: GeneratedAsset[];
  /** Total duration */
  duration: number;
  /** Cost incurred */
  cost: number;
  /** Errors if any */
  errors?: GenerationError[];
}

/**
 * Generated asset
 */
export interface GeneratedAsset {
  /** Asset ID */
  id: string;
  /** Asset type */
  type: AssetType;
  /** Asset format */
  format: AssetFormat;
  /** Asset data URL or path */
  url: string;
  /** Preview URL */
  preview: string;
  /** Metadata */
  metadata: AssetMetadata;
  /** File path if saved */
  filePath?: string;
}

/**
 * Asset metadata
 */
export interface AssetMetadata {
  /** Asset name */
  name: string;
  /** Generation parameters used */
  parameters: Record<string, unknown>;
  /** Model used */
  model?: string;
  /** Generation timestamp */
  createdAt: number;
  /** Asset size */
  size?: number;
  /** Dimensions (for images) */
  dimensions?: { width: number; height: number };
  /** Duration (for audio) */
  duration?: number;
  /** Tags */
  tags: string[];
}

/**
 * Generation error
 */
export interface GenerationError {
  /** Node ID where error occurred */
  nodeId: string;
  /** Error message */
  message: string;
  /** Error code */
  code?: string;
}

// ============================================================================
// Template Types
// ============================================================================

/**
 * Workflow template
 */
export interface WorkflowTemplate {
  /** Template ID */
  id: string;
  /** Template name */
  name: string;
  /** Template description */
  description: string;
  /** Asset type */
  assetType: AssetType;
  /** Thumbnail URL */
  thumbnail?: string;
  /** Difficulty level */
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  /** Template tags */
  tags: string[];
  /** Estimated generation cost */
  estimatedCost: number;
  /** Preview workflow (simplified) */
  preview: Omit<AssetWorkflow, 'nodes' | 'connections'> & {
    nodes: Omit<GeneratorNode, 'inputs' | 'outputs' | 'result'>[];
    connections: NodeConnection[];
  };
  /** Example prompts */
  examplePrompts: string[];
}

// ============================================================================
// UI State Types
// ============================================================================

/**
 * Main UI state for asset generator
 */
export interface AssetGeneratorUIState {
  /** Current workflow */
  workflow?: AssetWorkflow;
  /** Selected node IDs */
  selectedNodes: string[];
  /** Selected connection IDs */
  selectedConnections: string[];
  /** Whether library panel is open */
  libraryOpen: boolean;
  /** Whether preview panel is open */
  previewOpen: boolean;
  /** Whether vibe coding mode is active */
  vibeCodingMode: boolean;
  /** Current vibe coding prompt */
  vibePrompt?: string;
  /** Vibe coding response */
  vibeResponse?: VibeCodingResponse;
  /** Active tab */
  activeTab: 'nodes' | 'templates' | 'history' | 'vibe';
  /** Canvas viewport */
  viewport: ViewportState;
  /** Generation status */
  generation: GenerationStatus;
  /** Undo/redo history */
  history: HistoryState;
}

/**
 * Generation status
 */
export interface GenerationStatus {
  /** Whether currently generating */
  generating: boolean;
  /** Current progress (0-100) */
  progress: number;
  /** Current status message */
  message: string;
  /** Request ID */
  requestId?: string;
  /** Results from current generation */
  results?: GeneratedAsset[];
}

/**
 * History state for undo/redo
 */
export interface HistoryState {
  /** Current position */
  current: number;
  /** Maximum size */
  maxSize: number;
  /** Past states */
  past: AssetWorkflow[];
  /** Future states */
  future: AssetWorkflow[];
}

// ============================================================================
// Model Types
// ============================================================================

/**
 * AI model configuration
 */
export interface AIModel {
  /** Model identifier */
  id: string;
  /** Model name */
  name: string;
  /** Model provider */
  provider: ModelProvider;
  /** Supported asset types */
  assetTypes: AssetType[];
  /** Model capabilities */
  capabilities: ModelCapability[];
  /** Cost per generation */
  costPerGeneration: number;
  /** Maximum resolution */
  maxResolution?: { width: number; height: number };
  /** Whether model is local */
  local?: boolean;
}

/**
 * Model providers
 */
export enum ModelProvider {
  STABILITY_AI = 'stability_ai',
  REPLICATE = 'replicate',
  OPENAI = 'openai',
  ANTHROPIC = 'anthropic',
  COHERE = 'cohere',
  HUGGING_FACE = 'hugging_face',
  LOCAL = 'local',
}

/**
 * Model capabilities
 */
export enum ModelCapability {
  TEXT_TO_IMAGE = 'text_to_image',
  IMAGE_TO_IMAGE = 'image_to_image',
  INPAINTING = 'inpainting',
  OUTPAINTING = 'outpainting',
  TEXT_TO_3D = 'text_to_3d',
  IMAGE_TO_3D = 'image_to_3d',
  TEXT_TO_AUDIO = 'text_to_audio',
  AUDIO_TO_AUDIO = 'audio_to_audio',
  TEXT_TO_SHADER = 'text_to_shader',
  UPSCALE = 'upscale',
}

/**
 * LoRA model configuration
 */
export interface LoRAModel {
  /** LoRA identifier */
  id: string;
  /** LoRA name */
  name: string;
  /** Trigger words */
  triggerWords: string[];
  /** Strength range */
  strengthRange: { min: number; max: number };
  /** Compatible base models */
  compatibleModels: string[];
  /** Style/category */
  style?: string;
}

/**
 * Textual Inversion embedding
 */
export interface EmbeddingModel {
  /** Embedding identifier */
  id: string;
  /** Embedding name */
  name: string;
  /** Trigger token */
  token: string;
  /** Compatible base models */
  compatibleModels: string[];
  /** Vector dimensions */
  dimensions?: number;
}
