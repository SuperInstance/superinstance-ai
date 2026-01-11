/**
 * si-asset-generator - Workflow Templates
 *
 * Pre-built workflow templates for common asset generation tasks.
 */

import {
  WorkflowTemplate,
  AssetType,
  NodeType,
  AssetWorkflow,
  NodeCategory,
} from './AssetTypes';

// ============================================================================
// Template: Pixel Art Character
// ============================================================================

const pixelArtCharacterTemplate: WorkflowTemplate = {
  id: 'template_pixel_art_character',
  name: 'Pixel Art Character',
  description: 'Generate pixel art character sprites with customizable style',
  assetType: AssetType.SPRITE_PIXEL,
  thumbnail: undefined,
  difficulty: 'beginner',
  tags: ['pixel-art', 'character', '2d', 'beginner'],
  estimatedCost: 0.002,
  examplePrompts: [
    'A brave knight in shining armor',
    'A mischievous goblin with a big grin',
    'A wise wizard with a flowing beard',
  ],
  preview: {
    id: 'preview_pixel_art_character',
    name: 'Pixel Art Character',
    description: 'Generate pixel art character sprites',
    assetType: AssetType.SPRITE_PIXEL,
    nodes: [
      {
        id: 'node_1',
        type: NodeType.PROMPT,
        position: { x: 50, y: 100 },
        values: { text: '', strength: 1.0 },
        status: 'idle',
        inputs: [],
        outputs: [],
      },
      {
        id: 'node_2',
        type: NodeType.NEGATIVE_PROMPT,
        position: { x: 50, y: 250 },
        values: { text: 'blurry, low quality, distorted' },
        status: 'idle',
        inputs: [],
        outputs: [],
      },
      {
        id: 'node_3',
        type: NodeType.LORA,
        position: { x: 400, y: 100 },
        values: { lora: 'pixel_art', weight: 1.0 },
        status: 'idle',
        inputs: [],
        outputs: [],
      },
      {
        id: 'node_4',
        type: NodeType.DIMENSIONS,
        position: { x: 400, y: 250 },
        values: { width: 64, height: 64, aspectRatio: '1:1' },
        status: 'idle',
        inputs: [],
        outputs: [],
      },
      {
        id: 'node_5',
        type: NodeType.STEPS,
        position: { x: 750, y: 100 },
        values: { steps: 20 },
        status: 'idle',
        inputs: [],
        outputs: [],
      },
      {
        id: 'node_6',
        type: NodeType.CFG_SCALE,
        position: { x: 750, y: 220 },
        values: { cfg: 7.5 },
        status: 'idle',
        inputs: [],
        outputs: [],
      },
      {
        id: 'node_7',
        type: NodeType.SEED,
        position: { x: 750, y: 340 },
        values: { seed: -1 },
        status: 'idle',
        inputs: [],
        outputs: [],
      },
      {
        id: 'node_8',
        type: NodeType.OUTPUT_PREVIEW,
        position: { x: 1100, y: 175 },
        values: {},
        status: 'idle',
        inputs: [],
        outputs: [],
      },
    ],
    connections: [],
    metadata: {
      createdAt: Date.now(),
      modifiedAt: Date.now(),
      tags: ['template'],
      template: true,
      version: '1.0.0',
    },
  },
};

// ============================================================================
// Template: Isometric Asset
// ============================================================================

const isometricAssetTemplate: WorkflowTemplate = {
  id: 'template_isometric_asset',
  name: 'Isometric Game Asset',
  description: 'Generate isometric view game assets for top-down games',
  assetType: AssetType.SPRITE_ISOMETRIC,
  thumbnail: undefined,
  difficulty: 'intermediate',
  tags: ['isometric', 'top-down', 'game-asset', '2.5d'],
  estimatedCost: 0.003,
  examplePrompts: [
    'A wooden treasure chest with gold trim',
    'A magical crystal ball on a pedestal',
    'A campfire with realistic flames',
  ],
  preview: {
    id: 'preview_isometric_asset',
    name: 'Isometric Game Asset',
    description: 'Generate isometric game assets',
    assetType: AssetType.SPRITE_ISOMETRIC,
    nodes: [
      {
        id: 'node_1',
        type: NodeType.PROMPT,
        position: { x: 50, y: 100 },
        values: { text: '', strength: 1.0 },
        status: 'idle',
        inputs: [],
        outputs: [],
      },
      {
        id: 'node_2',
        type: NodeType.NEGATIVE_PROMPT,
        position: { x: 50, y: 250 },
        values: { text: 'perspective distortion, wrong angle' },
        status: 'idle',
        inputs: [],
        outputs: [],
      },
      {
        id: 'node_3',
        type: NodeType.LORA,
        position: { x: 400, y: 100 },
        values: { lora: 'isometric', weight: 0.9 },
        status: 'idle',
        inputs: [],
        outputs: [],
      },
      {
        id: 'node_4',
        type: NodeType.DIMENSIONS,
        position: { x: 400, y: 250 },
        values: { width: 512, height: 512, aspectRatio: '1:1' },
        status: 'idle',
        inputs: [],
        outputs: [],
      },
      {
        id: 'node_5',
        type: NodeType.STEPS,
        position: { x: 750, y: 100 },
        values: { steps: 25 },
        status: 'idle',
        inputs: [],
        outputs: [],
      },
      {
        id: 'node_6',
        type: NodeType.OUTPUT_PREVIEW,
        position: { x: 1100, y: 175 },
        values: {},
        status: 'idle',
        inputs: [],
        outputs: [],
      },
    ],
    connections: [],
    metadata: {
      createdAt: Date.now(),
      modifiedAt: Date.now(),
      tags: ['template'],
      template: true,
      version: '1.0.0',
    },
  },
};

// ============================================================================
// Template: Low Poly 3D Model
// ============================================================================

const lowPolyModelTemplate: WorkflowTemplate = {
  id: 'template_low_poly_model',
  name: 'Low Poly 3D Model',
  description: 'Generate low-poly 3D models perfect for stylized games',
  assetType: AssetType.MODEL_LOW_POLY,
  thumbnail: undefined,
  difficulty: 'intermediate',
  tags: ['3d', 'low-poly', 'model', 'stylized'],
  estimatedCost: 0.01,
  examplePrompts: [
    'A cute low-poly fox sitting',
    'A fantasy sword with gemstone',
    'A magical treehouse',
  ],
  preview: {
    id: 'preview_low_poly_model',
    name: 'Low Poly 3D Model',
    description: 'Generate low-poly 3D models',
    assetType: AssetType.MODEL_LOW_POLY,
    nodes: [
      {
        id: 'node_1',
        type: NodeType.PROMPT,
        position: { x: 50, y: 100 },
        values: { text: '', strength: 1.0 },
        status: 'idle',
        inputs: [],
        outputs: [],
      },
      {
        id: 'node_2',
        type: NodeType.MODEL_SELECT,
        position: { x: 400, y: 100 },
        values: { model: 'shap-e', vae: 'default' },
        status: 'idle',
        inputs: [],
        outputs: [],
      },
      {
        id: 'node_3',
        type: NodeType.LORA,
        position: { x: 400, y: 250 },
        values: { lora: 'low_poly', weight: 1.0 },
        status: 'idle',
        inputs: [],
        outputs: [],
      },
      {
        id: 'node_4',
        type: NodeType.STEPS,
        position: { x: 750, y: 100 },
        values: { steps: 30 },
        status: 'idle',
        inputs: [],
        outputs: [],
      },
      {
        id: 'node_5',
        type: NodeType.SEED,
        position: { x: 750, y: 220 },
        values: { seed: -1 },
        status: 'idle',
        inputs: [],
        outputs: [],
      },
      {
        id: 'node_6',
        type: NodeType.OUTPUT_PREVIEW,
        position: { x: 1100, y: 160 },
        values: {},
        status: 'idle',
        inputs: [],
        outputs: [],
      },
    ],
    connections: [],
    metadata: {
      createdAt: Date.now(),
      modifiedAt: Date.now(),
      tags: ['template'],
      template: true,
      version: '1.0.0',
    },
  },
};

// ============================================================================
// Template: Voxel Character
// ============================================================================

const voxelCharacterTemplate: WorkflowTemplate = {
  id: 'template_voxel_character',
  name: 'Voxel Character',
  description: 'Create voxel-style characters like Crossy Road',
  assetType: AssetType.MODEL_VOXEL,
  thumbnail: undefined,
  difficulty: 'beginner',
  tags: ['voxel', '3d', 'character', 'blocky'],
  estimatedCost: 0.008,
  examplePrompts: [
    'A voxel chicken',
    'A voxel wizard with pointed hat',
    'A voxel robot with glowing eyes',
  ],
  preview: {
    id: 'preview_voxel_character',
    name: 'Voxel Character',
    description: 'Create voxel-style characters',
    assetType: AssetType.MODEL_VOXEL,
    nodes: [
      {
        id: 'node_1',
        type: NodeType.PROMPT,
        position: { x: 50, y: 100 },
        values: { text: '', strength: 1.0 },
        status: 'idle',
        inputs: [],
        outputs: [],
      },
      {
        id: 'node_2',
        type: NodeType.MODEL_SELECT,
        position: { x: 400, y: 100 },
        values: { model: 'shap-e', vae: 'default' },
        status: 'idle',
        inputs: [],
        outputs: [],
      },
      {
        id: 'node_3',
        type: NodeType.LORA,
        position: { x: 400, y: 250 },
        values: { lora: 'voxel', weight: 1.2 },
        status: 'idle',
        inputs: [],
        outputs: [],
      },
      {
        id: 'node_4',
        type: NodeType.OUTPUT_PREVIEW,
        position: { x: 750, y: 175 },
        values: {},
        status: 'idle',
        inputs: [],
        outputs: [],
      },
    ],
    connections: [],
    metadata: {
      createdAt: Date.now(),
      modifiedAt: Date.now(),
      tags: ['template'],
      template: true,
      version: '1.0.0',
    },
  },
};

// ============================================================================
// Template: Sound Effect
// ============================================================================

const soundEffectTemplate: WorkflowTemplate = {
  id: 'template_sound_effect',
  name: 'Sound Effect',
  description: 'Generate game sound effects like footsteps, coins, impacts',
  assetType: AssetType.AUDIO_SFX,
  thumbnail: undefined,
  difficulty: 'beginner',
  tags: ['audio', 'sfx', 'sound', 'game'],
  estimatedCost: 0.001,
  examplePrompts: [
    'A coin pickup sound with sparkle',
    'A heavy sword impact',
    'A magical spell cast sound',
  ],
  preview: {
    id: 'preview_sound_effect',
    name: 'Sound Effect',
    description: 'Generate game sound effects',
    assetType: AssetType.AUDIO_SFX,
    nodes: [
      {
        id: 'node_1',
        type: NodeType.PROMPT,
        position: { x: 50, y: 100 },
        values: { text: '', strength: 1.0 },
        status: 'idle',
        inputs: [],
        outputs: [],
      },
      {
        id: 'node_2',
        type: NodeType.AUDIO_SYNTH,
        position: { x: 400, y: 100 },
        values: {
          duration: 1.0,
          envelope: 'decay',
          waveform: 'sine',
        },
        status: 'idle',
        inputs: [],
        outputs: [],
      },
      {
        id: 'node_3',
        type: NodeType.OUTPUT_PREVIEW,
        position: { x: 750, y: 175 },
        values: {},
        status: 'idle',
        inputs: [],
        outputs: [],
      },
    ],
    connections: [],
    metadata: {
      createdAt: Date.now(),
      modifiedAt: Date.now(),
      tags: ['template'],
      template: true,
      version: '1.0.0',
    },
  },
};

// ============================================================================
// Template: Godot Shader
// ============================================================================

const godotShaderTemplate: WorkflowTemplate = {
  id: 'template_godot_shader',
  name: 'Godot Shader',
  description: 'Generate custom Godot shaders for visual effects',
  assetType: AssetType.SHADER_GODOT,
  thumbnail: undefined,
  difficulty: 'advanced',
  tags: ['shader', 'godot', 'visual-effect', 'code'],
  estimatedCost: 0.005,
  examplePrompts: [
    'A water shader with realistic waves and reflections',
    'A holographic shader with scanlines',
    'A fire shader with animated flames',
  ],
  preview: {
    id: 'preview_godot_shader',
    name: 'Godot Shader',
    description: 'Generate custom Godot shaders',
    assetType: AssetType.SHADER_GODOT,
    nodes: [
      {
        id: 'node_1',
        type: NodeType.PROMPT,
        position: { x: 50, y: 100 },
        values: { text: '', strength: 1.0 },
        status: 'idle',
        inputs: [],
        outputs: [],
      },
      {
        id: 'node_2',
        type: NodeType.AGENT_FILL,
        position: { x: 400, y: 100 },
        values: {
          shaderType: 'spatial',
          includeUniforms: true,
        },
        status: 'idle',
        inputs: [],
        outputs: [],
      },
      {
        id: 'node_3',
        type: NodeType.OUTPUT_PREVIEW,
        position: { x: 750, y: 175 },
        values: {},
        status: 'idle',
        inputs: [],
        outputs: [],
      },
    ],
    connections: [],
    metadata: {
      createdAt: Date.now(),
      modifiedAt: Date.now(),
      tags: ['template'],
      template: true,
      version: '1.0.0',
    },
  },
};

// ============================================================================
// Template: Batch Variations
// ============================================================================

const batchVariationsTemplate: WorkflowTemplate = {
  id: 'template_batch_variations',
  name: 'Batch Variations',
  description: 'Generate multiple variations of an asset at once',
  assetType: AssetType.SPRITE_PIXEL,
  thumbnail: undefined,
  difficulty: 'intermediate',
  tags: ['batch', 'variations', 'productivity'],
  estimatedCost: 0.01,
  examplePrompts: [
    'Generate 4 color variations of this sword design',
    'Create character portraits with different expressions',
  ],
  preview: {
    id: 'preview_batch_variations',
    name: 'Batch Variations',
    description: 'Generate multiple variations',
    assetType: AssetType.SPRITE_PIXEL,
    nodes: [
      {
        id: 'node_1',
        type: NodeType.PROMPT,
        position: { x: 50, y: 100 },
        values: { text: '', strength: 1.0 },
        status: 'idle',
        inputs: [],
        outputs: [],
      },
      {
        id: 'node_2',
        type: NodeType.LORA,
        position: { x: 400, y: 100 },
        values: { lora: 'pixel_art', weight: 1.0 },
        status: 'idle',
        inputs: [],
        outputs: [],
      },
      {
        id: 'node_3',
        type: NodeType.BATCH,
        position: { x: 750, y: 100 },
        values: { count: 4 },
        status: 'idle',
        inputs: [],
        outputs: [],
      },
      {
        id: 'node_4',
        type: NodeType.OUTPUT_SAVE,
        position: { x: 1100, y: 175 },
        values: {
          filename: 'variant_{index}',
          format: 'png',
          location: 'project',
        },
        status: 'idle',
        inputs: [],
        outputs: [],
      },
    ],
    connections: [],
    metadata: {
      createdAt: Date.now(),
      modifiedAt: Date.now(),
      tags: ['template'],
      template: true,
      version: '1.0.0',
    },
  },
};

// ============================================================================
// Template: Vibe Coding (AI-Powered)
// ============================================================================

const vibeCodingTemplate: WorkflowTemplate = {
  id: 'template_vibe_coding',
  name: 'Vibe Coding',
  description: 'Let AI build your workflow from natural language',
  assetType: AssetType.SPRITE_PIXEL,
  thumbnail: undefined,
  difficulty: 'beginner',
  tags: ['ai', 'vibe-coding', 'beginner', 'automated'],
  estimatedCost: 0.005,
  examplePrompts: [
    'Create a pixel art wizard character with a glowing staff',
    'Make an isometric stone castle tower',
    'Generate a low poly fantasy sword',
  ],
  preview: {
    id: 'preview_vibe_coding',
    name: 'Vibe Coding',
    description: 'AI-powered workflow generation',
    assetType: AssetType.SPRITE_PIXEL,
    nodes: [
      {
        id: 'node_1',
        type: NodeType.VIBE_PROMPT,
        position: { x: 50, y: 100 },
        values: {
          prompt: '',
          assetType: 'sprite_pixel',
          style: '',
          constraints: '',
        },
        status: 'idle',
        inputs: [],
        outputs: [],
      },
      {
        id: 'node_2',
        type: NodeType.OUTPUT_PREVIEW,
        position: { x: 450, y: 175 },
        values: {},
        status: 'idle',
        inputs: [],
        outputs: [],
      },
    ],
    connections: [],
    metadata: {
      createdAt: Date.now(),
      modifiedAt: Date.now(),
      tags: ['template'],
      template: true,
      version: '1.0.0',
    },
  },
};

// ============================================================================
// Template Registry
// ============================================================================

/**
 * Get all workflow templates
 */
export function getAllTemplates(): WorkflowTemplate[] {
  return [
    pixelArtCharacterTemplate,
    isometricAssetTemplate,
    lowPolyModelTemplate,
    voxelCharacterTemplate,
    soundEffectTemplate,
    godotShaderTemplate,
    batchVariationsTemplate,
    vibeCodingTemplate,
  ];
}

/**
 * Get templates by asset type
 */
export function getTemplatesByAssetType(assetType: AssetType): WorkflowTemplate[] {
  return getAllTemplates().filter(t => t.assetType === assetType);
}

/**
 * Get templates by difficulty
 */
export function getTemplatesByDifficulty(
  difficulty: 'beginner' | 'intermediate' | 'advanced'
): WorkflowTemplate[] {
  return getAllTemplates().filter(t => t.difficulty === difficulty);
}

/**
 * Get templates by category
 */
export function getTemplatesByCategory(category: NodeCategory): WorkflowTemplate[] {
  const categoryToAssetTypes: Record<NodeCategory, AssetType[]> = {
    [NodeCategory.INPUT]: [AssetType.SPRITE_PIXEL],
    [NodeCategory.PARAMETER]: [AssetType.SPRITE_PIXEL],
    [NodeCategory.PROCESSING]: [AssetType.TEXTURE],
    [NodeCategory.GENERATION]: [AssetType.MODEL_3D, AssetType.AUDIO_SFX],
    [NodeCategory.OUTPUT]: [AssetType.SPRITE_PIXEL],
    [NodeCategory.CONTROL]: [AssetType.SPRITE_PIXEL],
    [NodeCategory.ADVANCED]: [AssetType.SHADER_GODOT],
    [NodeCategory.VIBE_CODING]: [AssetType.SPRITE_PIXEL],
  };

  const assetTypes = categoryToAssetTypes[category] || [];
  return getAllTemplates().filter(t => assetTypes.includes(t.assetType));
}

/**
 * Get template by ID
 */
export function getTemplateById(id: string): WorkflowTemplate | undefined {
  return getAllTemplates().find(t => t.id === id);
}

/**
 * Get featured templates
 */
export function getFeaturedTemplates(): WorkflowTemplate[] {
  return [
    vibeCodingTemplate,
    pixelArtCharacterTemplate,
    lowPolyModelTemplate,
  ];
}
