/**
 * si-asset-generator - Node Registry
 *
 * Registry of all available generator nodes with their configurations.
 * Similar to ComfyUI's node system but adapted for asset generation.
 */

import {
  NodeType,
  NodeCategory,
  NodeConfig,
  PortDataType,
  ParameterType,
  AssetType,
} from './AssetTypes';

// ============================================================================
// Parameter Builders
// ============================================================================

function param(
  id: string,
  name: string,
  type: ParameterType,
  defaultValue: unknown,
  options?: Partial<ParameterDef>
): ParameterDef {
  return {
    id,
    name,
    type,
    default: defaultValue,
    ...options,
  };
}

function port(
  id: string,
  name: string,
  type: PortDataType,
  required = false
): PortConfig {
  return {
    id,
    name,
    type,
    required,
  };
}

// ============================================================================
// Node Configurations
// ============================================================================

/**
 * Prompt node configuration
 */
export const promptNodeConfig: NodeConfig = {
  type: NodeType.PROMPT,
  ui: {
    title: 'Prompt',
    icon: 'fa fa-comment-alt',
    color: '#3b82f6',
    width: 300,
    sections: [
      {
        id: 'main',
        title: 'Text Prompt',
        parameters: ['text'],
      },
    ],
  },
  inputs: [],
  outputs: [port('prompt', 'Prompt', PortDataType.PROMPT, false)],
  parameters: [
    param('text', 'Prompt', ParameterType.STRING, '', {
      uiHint: 'textarea',
      description: 'Describe what you want to generate',
      required: true,
    }),
    param('strength', 'Strength', ParameterType.NUMBER, 1.0, {
      min: 0,
      max: 2,
      step: 0.05,
      description: 'How strongly the prompt affects generation',
    }),
  ],
  assetTypes: Object.values(AssetType) as AssetType[],
};

/**
 * Negative prompt node configuration
 */
export const negativePromptNodeConfig: NodeConfig = {
  type: NodeType.NEGATIVE_PROMPT,
  ui: {
    title: 'Negative Prompt',
    icon: 'fa fa-comment-slash',
    color: '#ef4444',
    width: 300,
  },
  inputs: [],
  outputs: [port('prompt', 'Negative', PortDataType.PROMPT, false)],
  parameters: [
    param('text', 'Negative Prompt', ParameterType.STRING, '', {
      uiHint: 'textarea',
      description: 'Describe what to avoid in the generation',
    }),
  ],
  assetTypes: Object.values(AssetType) as AssetType[],
};

/**
 * Model selection node configuration
 */
export const modelSelectNodeConfig: NodeConfig = {
  type: NodeType.MODEL_SELECT,
  ui: {
    title: 'Model',
    icon: 'fa fa-cube',
    color: '#8b5cf6',
    width: 280,
  },
  inputs: [],
  outputs: [
    port('model', 'Model', PortDataType.MODEL_NAME, false),
    port('vae', 'VAE', PortDataType.MODEL_NAME, false),
  ],
  parameters: [
    param('model', 'Base Model', ParameterType.ENUM, 'sdxl_base_1.0', {
      options: [
        { value: 'sdxl_base_1.0', label: 'SDXL Base 1.0' },
        { value: 'sd_1.5', label: 'Stable Diffusion 1.5' },
        { value: 'sd_2.1', label: 'Stable Diffusion 2.1' },
        { value: 'sdxl_turbo', label: 'SDXL Turbo' },
        { value: 'sd3', label: 'Stable Diffusion 3' },
        { value: 'triposr', label: 'TripoSR (3D)' },
        { value: 'shap-e', label: 'Shap-E (3D)' },
      ],
      description: 'Base model to use for generation',
    }),
    param('vae', 'VAE', ParameterType.ENUM, 'default', {
      options: [
        { value: 'default', label: 'Default' },
        { value: 'sdxl_vae', label: 'SDXL VAE' },
        { value: 'fp16_vae', label: 'FP16 VAE' },
      ],
    }),
  ],
  assetTypes: Object.values(AssetType) as AssetType[],
};

/**
 * LoRA node configuration
 */
export const loraNodeConfig: NodeConfig = {
  type: NodeType.LORA,
  ui: {
    title: 'LoRA',
    icon: 'fa fa-layer-group',
    color: '#06b6d4',
    width: 260,
    sections: [
      { id: 'main', title: 'LoRA Settings', parameters: ['lora', 'weight'] },
    ],
  },
  inputs: [port('model_in', 'Model', PortDataType.MODEL_NAME, false)],
  outputs: [port('model_out', 'Model', PortDataType.MODEL_NAME, false)],
  parameters: [
    param('lora', 'LoRA Model', ParameterType.ENUM, '', {
      options: [
        { value: 'detail_tweaker', label: 'Detail Tweaker' },
        { value: 'pixel_art', label: 'Pixel Art Style' },
        { value: 'isometric', label: 'Isometric View' },
        { value: 'low_poly', label: 'Low Poly 3D' },
        { value: 'voxel', label: 'Voxel Style' },
        { value: 'anime', label: 'Anime Style' },
        { value: 'realistic', label: 'Realistic' },
        { value: 'fantasy', label: 'Fantasy' },
        { value: 'sci_fi', label: 'Sci-Fi' },
      ],
      required: true,
    }),
    param('weight', 'Weight', ParameterType.NUMBER, 1.0, {
      min: -2,
      max: 2,
      step: 0.05,
      description: 'LoRA strength',
    }),
  ],
  assetTypes: [
    AssetType.SPRITE_PIXEL,
    AssetType.SPRITE_ISOMETRIC,
    AssetType.MODEL_3D,
    AssetType.MODEL_VOXEL,
    AssetType.MODEL_LOW_POLY,
  ],
};

/**
 * Steps node configuration
 */
export const stepsNodeConfig: NodeConfig = {
  type: NodeType.STEPS,
  ui: {
    title: 'Steps',
    icon: 'fa fa-shoe-prints',
    color: '#f59e0b',
    width: 200,
  },
  inputs: [],
  outputs: [port('steps', 'Steps', PortDataType.STEPS, false)],
  parameters: [
    param('steps', 'Sampling Steps', ParameterType.NUMBER, 20, {
      min: 1,
      max: 150,
      step: 1,
      uiHint: 'slider',
      description: 'More steps = higher quality but slower',
    }),
  ],
  assetTypes: Object.values(AssetType) as AssetType[],
};

/**
 * CFG Scale node configuration
 */
export const cfgScaleNodeConfig: NodeConfig = {
  type: NodeType.CFG_SCALE,
  ui: {
    title: 'CFG Scale',
    icon: 'fa fa-sliders-h',
    color: '#10b981',
    width: 200,
  },
  inputs: [],
  outputs: [port('cfg', 'CFG', PortDataType.CFG, false)],
  parameters: [
    param('cfg', 'CFG Scale', ParameterType.NUMBER, 7.5, {
      min: 1,
      max: 30,
      step: 0.5,
      uiHint: 'slider',
      description: 'How strongly to follow the prompt',
    }),
  ],
  assetTypes: Object.values(AssetType) as AssetType[],
};

/**
 * Seed node configuration
 */
export const seedNodeConfig: NodeConfig = {
  type: NodeType.SEED,
  ui: {
    title: 'Seed',
    icon: 'fa fa-seedling',
    color: '#22c55e',
    width: 220,
  },
  inputs: [],
  outputs: [port('seed', 'Seed', PortDataType.SEED, false)],
  parameters: [
    param('seed', 'Seed', ParameterType.NUMBER, -1, {
      min: -1,
      max: 4294967295,
      step: 1,
      uiHint: 'seed',
      description: '-1 for random, or a specific number for reproducibility',
    }),
  ],
  assetTypes: Object.values(AssetType) as AssetType[],
};

/**
 * Sampler node configuration
 */
export const samplerNodeConfig: NodeConfig = {
  type: NodeType.SAMPLER,
  ui: {
    title: 'Sampler',
    icon: 'fa fa-random',
    color: '#6366f1',
    width: 240,
  },
  inputs: [],
  outputs: [port('sampler', 'Sampler', PortDataType.SAMPLER, false)],
  parameters: [
    param('sampler', 'Sampler', ParameterType.ENUM, 'euler', {
      options: [
        { value: 'euler', label: 'Euler' },
        { value: 'euler_ancestral', label: 'Euler Ancestral' },
        { value: 'heun', label: 'Heun' },
        { value: 'dpm_2', label: 'DPM 2' },
        { value: 'dpm_2_ancestral', label: 'DPM 2 Ancestral' },
        { value: 'lms', label: 'LMS' },
        { value: 'dpm_solver', label: 'DPM Solver' },
        { value: 'ddim', label: 'DDIM' },
        { value: 'uni_pc', label: 'UniPC' },
      ],
    }),
  ],
  assetTypes: Object.values(AssetType) as AssetType[],
};

/**
 * Scheduler node configuration
 */
export const schedulerNodeConfig: NodeConfig = {
  type: NodeType.SCHEDULER,
  ui: {
    title: 'Scheduler',
    icon: 'fa fa-clock',
    color: '#8b5cf6',
    width: 240,
  },
  inputs: [],
  outputs: [port('scheduler', 'Scheduler', PortDataType.SCHEDULER, false)],
  parameters: [
    param('scheduler', 'Scheduler', ParameterType.ENUM, 'normal', {
      options: [
        { value: 'normal', label: 'Normal' },
        { value: 'karras', label: 'Karras' },
        { value: 'exponential', label: 'Exponential' },
        { value: 'sgm_uniform', label: 'SGM Uniform' },
        { value: 'simple', label: 'Simple' },
        { value: 'ddim_uniform', label: 'DDIM Uniform' },
      ],
    }),
  ],
  assetTypes: Object.values(AssetType) as AssetType[],
};

/**
 * Image dimensions node configuration
 */
export const dimensionsNodeConfig: NodeConfig = {
  type: NodeType.IMAGE_SCALE,
  ui: {
    title: 'Dimensions',
    icon: 'fa fa-expand-arrows-alt',
    color: '#ec4899',
    width: 220,
  },
  inputs: [],
  outputs: [port('dimensions', 'Size', PortDataType.DIMENSIONS, false)],
  parameters: [
    param('width', 'Width', ParameterType.NUMBER, 512, {
      min: 64,
      max: 4096,
      step: 64,
      uiHint: 'slider',
    }),
    param('height', 'Height', ParameterType.NUMBER, 512, {
      min: 64,
      max: 4096,
      step: 64,
      uiHint: 'slider',
    }),
    param('aspectRatio', 'Aspect Ratio', ParameterType.ENUM, 'custom', {
      options: [
        { value: 'custom', label: 'Custom' },
        { value: '1:1', label: '1:1 Square' },
        { value: '4:3', label: '4:3 Standard' },
        { value: '16:9', label: '16:9 Widescreen' },
        { value: '21:9', label: '21:9 Ultrawide' },
        { value: '9:16', label: '9:16 Portrait' },
        { value: '3:4', label: '3:4 Portrait' },
      ],
    }),
  ],
  assetTypes: [
    AssetType.SPRITE_PIXEL,
    AssetType.SPRITE_ISOMETRIC,
    AssetType.SPRITE_HAND_DRAWN,
    AssetType.TEXTURE,
  ],
};

/**
 * Output preview node configuration
 */
export const outputPreviewNodeConfig: NodeConfig = {
  type: NodeType.OUTPUT_PREVIEW,
  ui: {
    title: 'Preview',
    icon: 'fa fa-eye',
    color: '#0ea5e9',
    width: 320,
  },
  inputs: [
    port('image', 'Image', PortDataType.IMAGE, true),
  ],
  outputs: [],
  parameters: [],
  assetTypes: [
    AssetType.SPRITE_PIXEL,
    AssetType.SPRITE_ISOMETRIC,
    AssetType.SPRITE_HAND_DRAWN,
    AssetType.MODEL_3D,
    AssetType.MODEL_VOXEL,
    AssetType.MODEL_LOW_POLY,
    AssetType.TEXTURE,
  ],
};

/**
 * Output save node configuration
 */
export const outputSaveNodeConfig: NodeConfig = {
  type: NodeType.OUTPUT_SAVE,
  ui: {
    title: 'Save',
    icon: 'fa fa-save',
    color: '#22c55e',
    width: 280,
    sections: [
      { id: 'main', title: 'Save Settings', parameters: ['filename', 'format'] },
      { id: 'location', title: 'Location', parameters: ['location'] },
    ],
  },
  inputs: [
    port('image', 'Image', PortDataType.IMAGE, true),
    port('model', '3D Model', PortDataType.MODEL, false),
    port('audio', 'Audio', PortDataType.AUDIO, false),
    port('shader', 'Shader', PortDataType.SHADER, false),
  ],
  outputs: [],
  parameters: [
    param('filename', 'Filename', ParameterType.STRING, 'asset_{timestamp}', {
      description: 'Use {timestamp}, {seed}, {index} for variables',
    }),
    param('format', 'Format', ParameterType.ENUM, 'png', {
      options: [
        { value: 'png', label: 'PNG' },
        { value: 'jpg', label: 'JPG' },
        { value: 'webp', label: 'WebP' },
        { value: 'glb', label: 'GLB (3D)' },
        { value: 'gltf', label: 'GLTF (3D)' },
        { value: 'wav', label: 'WAV (Audio)' },
        { value: 'ogg', label: 'OGG (Audio)' },
        { value: 'gdshader', label: 'GDShader' },
      ],
    }),
    param('location', 'Save Location', ParameterType.ENUM, 'project', {
      options: [
        { value: 'project', label: 'Project Assets' },
        { value: 'godot', label: 'Godot Import' },
        { value: 'download', label: 'Download' },
      ],
    }),
    param('subfolder', 'Subfolder', ParameterType.STRING, '', {
      description: 'Optional subfolder path (e.g., sprites/characters)',
    }),
  ],
  assetTypes: Object.values(AssetType) as AssetType[],
};

/**
 * Batch node configuration
 */
export const batchNodeConfig: NodeConfig = {
  type: NodeType.BATCH,
  ui: {
    title: 'Batch',
    icon: 'fa fa-layer-group',
    color: '#f59e0b',
    width: 240,
  },
  inputs: [
    port('input', 'Input', PortDataType.ANY, true),
  ],
  outputs: [port('output', 'Output', PortDataType.ARRAY, false)],
  parameters: [
    param('count', 'Batch Size', ParameterType.NUMBER, 4, {
      min: 1,
      max: 50,
      step: 1,
      uiHint: 'slider',
      description: 'Number of variations to generate',
    }),
  ],
  assetTypes: Object.values(AssetType) as AssetType[],
};

/**
 * Vibe Prompt node configuration
 */
export const vibePromptNodeConfig: NodeConfig = {
  type: NodeType.VIBE_PROMPT,
  ui: {
    title: 'Vibe Prompt',
    icon: 'fa fa-magic',
    color: '#a855f7',
    width: 340,
    sections: [
      { id: 'main', title: 'Describe Your Vision', parameters: ['prompt'] },
      { id: 'context', title: 'Context', parameters: ['assetType', 'style', 'constraints'] },
    ],
  },
  inputs: [],
  outputs: [
    port('workflow', 'Workflow', PortDataType.OBJECT, false),
  ],
  parameters: [
    param('prompt', 'Your Vision', ParameterType.STRING, '', {
      uiHint: 'textarea',
      required: true,
      description: 'Describe what you want to create in natural language',
    }),
    param('assetType', 'Asset Type', ParameterType.ENUM, 'sprite_pixel', {
      options: [
        { value: 'sprite_pixel', label: 'Pixel Art Sprite' },
        { value: 'sprite_isometric', label: 'Isometric Sprite' },
        { value: 'model_3d', label: '3D Model' },
        { value: 'model_voxel', label: 'Voxel Model' },
        { value: 'model_low_poly', label: 'Low Poly 3D' },
        { value: 'audio_sfx', label: 'Sound Effect' },
        { value: 'shader_godot', label: 'Godot Shader' },
      ],
    }),
    param('style', 'Style Reference', ParameterType.STRING, '', {
      description: 'Optional: Link to style reference or describe the style',
    }),
    param('constraints', 'Constraints', ParameterType.STRING, '', {
      uiHint: 'textarea',
      description: 'Optional: Any constraints or requirements',
    }),
  ],
  assetTypes: Object.values(AssetType) as AssetType[],
};

// ============================================================================
// Node Registry
// ============================================================================

/**
 * Get all node configurations
 */
export function getAllNodeConfigs(): NodeConfig[] {
  return [
    promptNodeConfig,
    negativePromptNodeConfig,
    modelSelectNodeConfig,
    loraNodeConfig,
    stepsNodeConfig,
    cfgScaleNodeConfig,
    seedNodeConfig,
    samplerNodeConfig,
    schedulerNodeConfig,
    dimensionsNodeConfig,
    outputPreviewNodeConfig,
    outputSaveNodeConfig,
    batchNodeConfig,
    vibePromptNodeConfig,
  ];
}

/**
 * Get node configuration by type
 */
export function getNodeConfig(type: NodeType): NodeConfig | undefined {
  return getAllNodeConfigs().find(c => c.type === type);
}

/**
 * Get node configurations by category
 */
export function getNodeConfigsByCategory(category: NodeCategory): NodeConfig[] {
  return getAllNodeConfigs().filter(c => {
    const nodeCategory = getCategoryForNode(c.type);
    return nodeCategory === category;
  });
}

/**
 * Get node configurations by asset type
 */
export function getNodeConfigsForAssetType(assetType: AssetType): NodeConfig[] {
  return getAllNodeConfigs().filter(c => c.assetTypes.includes(assetType));
}

/**
 * Get category for a node type
 */
function getCategoryForNode(type: NodeType): NodeCategory {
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
    case NodeType.IMAGE_SCALE:
      return NodeCategory.PARAMETER;
    case NodeType.OUTPUT_PREVIEW:
    case NodeType.OUTPUT_SAVE:
      return NodeCategory.OUTPUT;
    case NodeType.BATCH:
    case NodeType.CONDITION:
    case NodeType.ITERATE:
      return NodeCategory.CONTROL;
    case NodeType.VIBE_PROMPT:
    case NodeType.AGENT_FILL:
      return NodeCategory.VIBE_CODING;
    default:
      return NodeCategory.ADVANCED;
  }
}

/**
 * Create a new node instance
 */
export function createNode(
  type: NodeType,
  position: { x: number; y: number }
): import('./AssetTypes').GeneratorNode {
  const config = getNodeConfig(type);
  if (!config) {
    throw new Error(`Unknown node type: ${type}`);
  }

  const values: Record<string, unknown> = {};
  for (const param of config.parameters) {
    values[param.id] = param.default;
  }

  return {
    id: `node_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    type,
    position,
    values,
    status: 'idle',
    inputs: [],
    outputs: [],
  };
}
