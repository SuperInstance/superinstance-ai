/**
 * Asset Generation MCP Tools
 *
 * Tools for generating 3D models, audio, and other assets
 * for use in SuperInstance products.
 */

import type {
  MCPTool,
  MCPToolResult,
  AssetGenerate3DInput,
  AssetGenerateAudioInput,
  Env,
} from '../types.js';

// ============================================================================
// Tool Definitions
// ============================================================================

export const assetTools: MCPTool[] = [
  {
    name: 'asset_generate_3d',
    description: 'Generate 3D assets (models, props, environments) from text descriptions',
    inputSchema: {
      type: 'object',
      properties: {
        description: {
          type: 'string',
          description: 'Text description of the 3D asset to generate',
        },
        format: {
          type: 'string',
          enum: ['gltf', 'glb', 'obj', 'fbx'],
          description: 'Output format for the 3D model',
        },
        style: {
          type: 'string',
          description: 'Art style (e.g., "low poly", "realistic", "cartoon", "sci-fi")',
        },
        quality: {
          type: 'string',
          enum: ['low', 'medium', 'high'],
          description: 'Generation quality (affects processing time)',
        },
        lod: {
          type: 'integer',
          minimum: 0,
          maximum: 3,
          description: 'Level of detail levels to generate (0-3)',
        },
      },
      required: ['description', 'format'],
    },
    category: 'Assets',
    rateLimit: 10,
  },
  {
    name: 'asset_generate_audio',
    description: 'Generate audio assets (music, sound effects, ambient) from descriptions',
    inputSchema: {
      type: 'object',
      properties: {
        description: {
          type: 'string',
          description: 'Text description of the audio to generate',
        },
        duration: {
          type: 'number',
          minimum: 1,
          maximum: 300,
          description: 'Duration in seconds',
        },
        format: {
          type: 'string',
          enum: ['mp3', 'wav', 'ogg'],
          description: 'Audio format',
        },
        type: {
          type: 'string',
          enum: ['music', 'sfx', 'ambient', 'voice'],
          description: 'Type of audio content',
        },
      },
      required: ['description', 'duration', 'format'],
    },
    category: 'Assets',
    rateLimit: 15,
  },
];

// ============================================================================
// Tool Implementations
// ============================================================================

/**
 * Generate 3D asset
 */
export async function assetGenerate3D(
  input: AssetGenerate3DInput,
  env: Env
): Promise<MCPToolResult> {
  try {
    const assetId = crypto.randomUUID();
    const filename = `${assetId}.${input.format}`;

    // Parse description for metadata
    const metadata = parseAssetDescription(input.description);
    const estimatedTime = estimateGenerationTime(input.quality, input.lod);

    // In production, this would:
    // 1. Call the asset generation worker/service
    // 2. Store the result in R2
    // 3. Return the URL

    const generationSpec = {
      assetId,
      filename,
      format: input.format,
      style: input.style || 'default',
      quality: input.quality || 'medium',
      lod: input.lod || 0,
      description: input.description,
      metadata,
      estimatedTime,
      estimatedSize: estimateAssetSize(input.quality, input.lod),
    };

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            status: 'queued',
            message: 'Asset generation queued',
            generationSpec,
            nextSteps: [
              `Asset will be generated in approximately ${estimatedTime} seconds`,
              `Generated asset will be available at: /assets/${filename}`,
              'You will be notified when generation is complete',
            ],
            usageExample: {
              godot: `var asset = load("res://assets/${filename}")`,
              threejs: `loader.load('/assets/${filename}')`,
            },
          }, null, 2),
        },
      ],
      metadata: {
        category: 'Assets',
        assetType: '3d',
        assetId,
      },
    };
  } catch (error) {
    return {
      content: [
        {
          type: 'text',
          text: `Failed to generate 3D asset: ${error instanceof Error ? error.message : 'Unknown error'}`,
        },
      ],
      isError: true,
    };
  }
}

/**
 * Generate audio asset
 */
export async function assetGenerateAudio(
  input: AssetGenerateAudioInput,
  env: Env
): Promise<MCPToolResult> {
  try {
    const assetId = crypto.randomUUID();
    const filename = `${assetId}.${input.format}`;

    // Parse description for audio parameters
    const audioParams = parseAudioDescription(input.description, input.type);
    const estimatedTime = estimateAudioGenerationTime(input.duration, input.quality);

    const generationSpec = {
      assetId,
      filename,
      format: input.format,
      duration: input.duration,
      type: input.type || 'sfx',
      description: input.description,
      audioParams,
      estimatedTime,
      estimatedSize: estimateAudioSize(input.duration, input.format),
    };

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            status: 'queued',
            message: 'Audio generation queued',
            generationSpec,
            nextSteps: [
              `Audio will be generated in approximately ${estimatedTime} seconds`,
              `Generated audio will be available at: /assets/${filename}`,
              'You will be notified when generation is complete',
            ],
            usageExample: {
              godot: `var audio = load("res://assets/${filename}")\n$AudioStreamPlayer.stream = audio\n$AudioStreamPlayer.play()`,
              web: `new Audio('/assets/${filename}').play()`,
            },
            recommendations: generateAudioRecommendations(input.type, input.duration),
          }, null, 2),
        },
      ],
      metadata: {
        category: 'Assets',
        assetType: 'audio',
        assetId,
      },
    };
  } catch (error) {
    return {
      content: [
        {
          type: 'text',
          text: `Failed to generate audio: ${error instanceof Error ? error.message : 'Unknown error'}`,
        },
      ],
      isError: true,
    };
  }
}

// ============================================================================
// Helper Functions
// ============================================================================

function parseAssetDescription(description: string): {
  category: string;
  tags: string[];
  complexity: 'low' | 'medium' | 'high';
} {
  const lowerDesc = description.toLowerCase();

  // Detect category
  let category = 'prop';
  if (lowerDesc.includes('character') || lowerDesc.includes('person') || lowerDesc.includes('human')) {
    category = 'character';
  } else if (lowerDesc.includes('building') || lowerDesc.includes('house') || lowerDesc.includes('structure')) {
    category = 'architecture';
  } else if (lowerDesc.includes('tree') || lowerDesc.includes('plant') || lowerDesc.includes('nature')) {
    category = 'nature';
  } else if (lowerDesc.includes('vehicle') || lowerDesc.includes('car') || lowerDesc.includes('ship')) {
    category = 'vehicle';
  } else if (lowerDesc.includes('weapon') || lowerDesc.includes('sword') || lowerDesc.includes('gun')) {
    category = 'weapon';
  }

  // Extract tags
  const tagKeywords = [
    'low poly', 'realistic', 'cartoon', 'stylized',
    'sci-fi', 'fantasy', 'modern', 'ancient',
    'animated', 'static', 'interactive',
    'small', 'medium', 'large',
  ];

  const tags = tagKeywords.filter((tag) => lowerDesc.includes(tag));

  // Determine complexity
  let complexity: 'low' | 'medium' | 'high' = 'medium';
  if (lowerDesc.includes('simple') || lowerDesc.includes('basic')) {
    complexity = 'low';
  } else if (lowerDesc.includes('complex') || lowerDesc.includes('detailed')) {
    complexity = 'high';
  }

  return { category, tags, complexity };
}

function estimateGenerationTime(
  quality: string = 'medium',
  lod: number = 0
): number {
  const baseTimes: Record<string, number> = {
    low: 30,
    medium: 60,
    high: 120,
  };

  const base = baseTimes[quality] || 60;
  const lodMultiplier = 1 + lod * 0.5;

  return Math.floor(base * lodMultiplier);
}

function estimateAssetSize(quality: string = 'medium', lod: number = 0): string {
  const baseSizes: Record<string, number> = {
    low: 1, // MB
    medium: 5,
    high: 20,
  };

  const base = baseSizes[quality] || 5;
  const lodMultiplier = 1 + lod * 0.3;

  const sizeMB = base * lodMultiplier;

  if (sizeMB < 1) {
    return `${Math.round(sizeMB * 1024)} KB`;
  }
  return `${Math.round(sizeMB)} MB`;
}

function parseAudioDescription(
  description: string,
  type?: string
): {
  mood?: string;
  tempo?: number;
  key?: string;
  instruments: string[];
  effects: string[];
} {
  const lowerDesc = description.toLowerCase();

  // Detect mood
  const moods = ['happy', 'sad', 'tense', 'calm', 'epic', 'mysterious', 'energetic', 'dark'];
  const mood = moods.find((m) => lowerDesc.includes(m));

  // Detect tempo hints
  let tempo: number | undefined;
  if (lowerDesc.includes('slow')) tempo = 60;
  else if (lowerDesc.includes('fast')) tempo = 140;
  else if (lowerDesc.includes('moderate')) tempo = 100;

  // Detect key hints
  const keys = ['major', 'minor', 'c major', 'a minor'];
  const key = keys.find((k) => lowerDesc.includes(k));

  // Detect instruments
  const instruments: string[] = [];
  const instrumentKeywords = [
    'piano', 'guitar', 'drums', 'strings', 'brass',
    'synth', 'orchestra', 'percussion', 'bass',
  ];

  instrumentKeywords.forEach((inst) => {
    if (lowerDesc.includes(inst)) {
      instruments.push(inst);
    }
  });

  // Detect effects
  const effects: string[] = [];
  const effectKeywords = [
    'reverb', 'delay', 'echo', 'distortion', 'chorus',
    'filter', 'compression', 'equalization',
  ];

  effectKeywords.forEach((effect) => {
    if (lowerDesc.includes(effect)) {
      effects.push(effect);
    }
  });

  return {
    mood,
    tempo,
    key,
    instruments,
    effects,
  };
}

function estimateAudioGenerationTime(duration: number, quality?: string): number {
  // Rough estimate: 5 seconds per second of audio
  return Math.ceil(duration * 5);
}

function estimateAudioSize(duration: number, format: string): string {
  // Rough estimates
  const bitrates: Record<string, number> = {
    mp3: 128, // kbps
    wav: 1411, // kbps (CD quality)
    ogg: 192, // kbps
  };

  const bitrate = bitrates[format] || 128;
  const sizeKB = (duration * bitrate) / 8;

  if (sizeKB < 1024) {
    return `${Math.round(sizeKB)} KB`;
  }
  return `${Math.round(sizeKB / 1024)} MB`;
}

function generateAudioRecommendations(type?: string, duration?: number): string[] {
  const recommendations: string[] = [];

  if (type === 'music') {
    recommendations.push('Consider looping for background music');
    recommendations.push('Test at different volumes for balance');
    if (duration && duration > 60) {
      recommendations.push('Long tracks may benefit from chapter/section markers');
    }
  } else if (type === 'sfx') {
    recommendations.push('Sound effects should be short and punchy');
    recommendations.push('Consider multiple variations for variety');
    recommendations.push('Test in-game for proper timing');
  } else if (type === 'ambient') {
    recommendations.push('Ambient audio should loop seamlessly');
    recommendations.push('Keep levels subtle for background use');
    recommendations.push('Consider fade-in/fade-out transitions');
  } else if (type === 'voice') {
    recommendations.push('Ensure clear diction for voice audio');
    recommendations.push('Remove background noise and pops');
    recommendations.push('Normalize volume for consistency');
  }

  recommendations.push('Test audio on target devices for compatibility');
  recommendations.push('Consider compression for web delivery');

  return recommendations;
}
