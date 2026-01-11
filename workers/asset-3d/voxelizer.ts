/**
 * Voxelizer
 *
 * Converts 3D models to voxel format for Luanti (formerly Minetest) blocks.
 * Supports StudyLoG.AI and DMLoG.AI voxel asset generation.
 *
 * Features:
 * - Mesh to voxel conversion
 * - Color palette optimization
 * - Luanti block type mapping
 * - VOX and QB format export
 * - Hollow shell generation
 * - Voxel resolution control
 * - Material-aware voxelization
 */

import type {
  Env,
  Voxel,
  VoxelData,
  LuantiBlockType,
  ModelFormat,
  QualityTier,
  StylePreset,
} from './types';

// ============================================================================
// Configuration
// ============================================================================

interface VoxelizationConfig {
  /** Base voxel resolution (power of 2 recommended) */
  resolution: number;
  /** Generate hollow shell or solid fill */
  hollow: boolean;
  /** Wall thickness for hollow models */
  wallThickness: number;
  /** Enable color quantization */
  quantizeColors: boolean;
  /** Color palette size */
  paletteSize: number;
  /** Minimum voxel size to include */
  minVoxelSize: number;
  /** Enable material-aware block mapping */
  materialAware: boolean;
}

const DEFAULT_CONFIG: VoxelizationConfig = {
  resolution: 32,
  hollow: false,
  wallThickness: 1,
  quantizeColors: true,
  paletteSize: 64,
  minVoxelSize: 0.5,
  materialAware: true,
};

const RESOLUTION_BY_TIER: Record<QualityTier, number> = {
  low: 16,
  medium: 32,
  high: 64,
};

// ============================================================================
// Luanti Block Type Definitions
// ============================================================================

const BLOCK_COLORS: Record<string, LuantiBlockType> = {
  // Stone/Gray tones
  '#808080': 'stone',
  '#696969': 'stone',
  '#778899': 'cobble',
  '#a9a9a9': 'stone',

  // Dirt/Brown tones
  '#8b4513': 'dirt',
  '#a0522d': 'dirt',
  '#d2b48c': 'dirt',
  '#deb887': 'dirt',

  // Grass/Green tones
  '#228b22': 'grass',
  '#32cd32': 'grass',
  '#90ee90': 'grass',
  '#006400': 'leaves',

  // Wood tones
  '#deb887': 'wood',
  '#d2691e': 'wood',
  '#8b4513': 'wood',
  '#cd853f': 'planks',

  // Water/Blue tones
  '#0000ff': 'water',
  '#1e90ff': 'water',
  '#87ceeb': 'water',
  '#4169e1': 'water',

  // Sand/Yellow tones
  '#f4a460': 'sand',
  '#ffd700': 'sand',
  '#daa520': 'sand',

  // Glass/Light tones
  '#e0ffff': 'glass',
  '#f0f8ff': 'glass',
  '#ffffff': 'glass',

  // Brick/Red tones
  '#b22222': 'brick',
  '#cd5c5c': 'brick',
  '#8b0000': 'brick',

  // Metal/Silver tones
  '#c0c0c0': 'metal',
  '#d3d3d3': 'metal',
  '#a9a9a9': 'metal',

  // Gold/Yellow tones
  '#ffd700': 'gold',
  '#ffff00': 'gold',

  // Diamond/Cyan tones
  '#00ffff': 'diamond',
  '#40e0d0': 'diamond',
  '#7fffd4': 'diamond',

  // Wool/Colored tones (simplified)
  '#ff0000': 'wool',
  '#00ff00': 'wool',
  '#0000ff': 'wool',
  '#ffff00': 'wool',
  '#ff00ff': 'wool',
  '#00ffff': 'wool',
  '#ffa500': 'wool',
  '#800080': 'wool',
};

// ============================================================================
// Main Voxelizer Class
// ============================================================================

export class Voxelizer {
  private config: VoxelizationConfig;
  private env: Env;

  constructor(env: Env, config?: Partial<VoxelizationConfig>) {
    this.env = env;
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  // ========================================================================
  // Public Voxelization Methods
  // ========================================================================

  /**
   * Voxelize a 3D model from ArrayBuffer data
   */
  async voxelizeModel(
    modelData: ArrayBuffer,
    format: ModelFormat,
    tier: QualityTier,
    onProgress?: (progress: number) => void
  ): Promise<VoxelData> {
    const resolution = this.config.resolution || RESOLUTION_BY_TIER[tier];

    onProgress?.(10);

    // Parse model to extract vertices
    const vertices = await this.extractVertices(modelData, format);
    onProgress?.(30);

    // Calculate bounding box
    const bbox = this.calculateBoundingBox(vertices);
    onProgress?.(40);

    // Voxelize the mesh
    const voxels = await this.voxelizeMesh(vertices, bbox, resolution);
    onProgress?.(60);

    // Apply hollow if enabled
    const processedVoxels = this.config.hollow
      ? this.applyHollowing(voxels, bbox)
      : voxels;
    onProgress?.(70);

    // Quantize colors if enabled
    const finalVoxels = this.config.quantizeColors
      ? this.quantizeColors(processedVoxels)
      : processedVoxels;
    onProgress?.(80);

    // Map to Luanti blocks
    const blockMapping = this.mapToBlocks(finalVoxels);
    onProgress?.(90);

    // Generate palette
    const palette = this.generatePalette(finalVoxels);
    onProgress?.(100);

    return {
      dimensions: [resolution, resolution, resolution],
      voxelCount: finalVoxels.length,
      voxels: finalVoxels,
      palette,
      blockMapping,
      format: 'vox',
    };
  }

  /**
   * Convert voxel data to VOX format (MagicaVoxel)
   */
  async toVOX(voxelData: VoxelData): Promise<ArrayBuffer> {
    const voxels = voxelData.voxels;

    // VOX file format (simplified - Magicavoxel .vox)
    // Format: https://github.com/ephtracy/voxel-formats

    const bufferSize = 1024 + voxels.length * 4; // Header + voxel data
    const buffer = new Uint8Array(bufferSize);
    let offset = 0;

    // Write VOX header
    const magic = new TextEncoder().encode('VOX ');
    buffer.set(magic, offset);
    offset += 4;

    // Version
    buffer.set(new Uint32Array([150]), 4);
    offset += 4;

    // MAIN chunk
    const mainId = new TextEncoder().encode('MAIN');
    buffer.set(mainId, offset);
    offset += 4;

    // Chunk size
    buffer.set(new Uint32Array([0]), offset);
    offset += 4;

    // Children size
    buffer.set(new Uint32Array[voxels.length * 4 + 64], offset);
    offset += 4;

    // SIZE chunk
    const sizeId = new TextEncoder().encode('SIZE');
    buffer.set(sizeId, offset);
    offset += 4;

    // SIZE chunk data
    buffer.set(new Uint32Array([voxelData.dimensions[0]]), offset);
    offset += 4;
    buffer.set(new Uint32Array([voxelData.dimensions[1]]), offset);
    offset += 4;
    buffer.set(new Uint32Array([voxelData.dimensions[2]]), offset);
    offset += 4;

    // XYZI chunk (voxel data)
    const xyziId = new TextEncoder().encode('XYZI');
    buffer.set(xyziId, offset);
    offset += 4;

    // Number of voxels
    buffer.set(new Uint32Array([voxels.length]), offset);
    offset += 4;

    // Write each voxel
    for (const voxel of voxels) {
      buffer[offset++] = voxel.x & 0xff;
      buffer[offset++] = voxel.z & 0xff; // VOX uses Z as up
      buffer[offset++] = voxel.y & 0xff;

      // Color index (convert hex to palette index)
      const colorIndex = this.getPaletteIndex(voxel.color, voxelData.palette);
      buffer[offset++] = colorIndex;
    }

    // RGBA chunk (palette)
    const rgbaId = new TextEncoder().encode('RGBA');
    buffer.set(rgbaId, offset);
    offset += 4;

    // Palette size
    buffer.set(new Uint32Array([voxelData.palette.length]), offset);
    offset += 4;

    // Write palette colors
    for (const color of voxelData.palette) {
      const rgb = this.hexToRgb(color);
      buffer[offset++] = rgb.r;
      buffer[offset++] = rgb.g;
      buffer[offset++] = rgb.b;
      buffer[offset++] = 255; // Alpha
    }

    return buffer.buffer.slice(0, offset);
  }

  /**
   * Convert voxel data to Qubicle (.qb) format
   */
  async toQubicle(voxelData: VoxelData): Promise<ArrayBuffer> {
    // Qubicle format (simplified)
    // In production, implement full QB format

    const header = new TextEncoder().encode('QB_FORMAT_VERSION\x01');
    const jsonHeader = JSON.stringify({
      version: 1,
      format: 'qubicle',
      dimensions: voxelData.dimensions,
      voxelCount: voxelData.voxelCount,
    });

    const jsonBytes = new TextEncoder().encode(jsonHeader);
    const combined = new Uint8Array(header.length + jsonBytes.length);

    combined.set(header, 0);
    combined.set(jsonBytes, header.length);

    return combined.buffer;
  }

  /**
   * Convert voxel data to JSON format
   */
  async toJSON(voxelData: VoxelData): Promise<ArrayBuffer> {
    const json = JSON.stringify(voxelData, null, 2);
    return new TextEncoder().encode(json).buffer;
  }

  /**
   * Export voxel data as Luanti mod files
   */
  async exportToLuanti(
    voxelData: VoxelData,
    modName: string,
    nodeName: string
  ): Promise<Record<string, string>> {
    const files: Record<string, string> = {};

    // Generate mod.conf
    files['mod.conf'] = `
name = ${modName}
description = Auto-generated 3D asset nodes
depends = default
`;

    // Generate init.lua with node registrations
    files['init.lua'] = this.generateLuantiModCode(voxelData, nodeName);

    // Generate textures (as placeholders)
    for (const color of voxelData.palette) {
      const rgb = this.hexToRgb(color);
      files[`textures/${nodeName}_${color.slice(1)}.png`] = this.generateTexturePlaceholder(rgb);
    }

    return files;
  }

  // ========================================================================
  // Private Voxelization Methods
  // ========================================================================

  private async extractVertices(
    modelData: ArrayBuffer,
    format: ModelFormat
  ): Promise<Float32Array> {
    // In production, use gltf-parser or similar
    // For now, return a simple cube as placeholder

    const vertices = new Float32Array([
      // Front face
      -0.5, -0.5, 0.5,
      0.5, -0.5, 0.5,
      0.5, 0.5, 0.5,
      -0.5, 0.5, 0.5,
      // Back face
      -0.5, -0.5, -0.5,
      0.5, -0.5, -0.5,
      0.5, 0.5, -0.5,
      -0.5, 0.5, -0.5,
    ]);

    return vertices;
  }

  private calculateBoundingBox(vertices: Float32Array): {
    min: [number, number, number];
    max: [number, number, number];
    size: [number, number, number];
  } {
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

    for (let i = 0; i < vertices.length; i += 3) {
      minX = Math.min(minX, vertices[i]);
      minY = Math.min(minY, vertices[i + 1]);
      minZ = Math.min(minZ, vertices[i + 2]);

      maxX = Math.max(maxX, vertices[i]);
      maxY = Math.max(maxY, vertices[i + 1]);
      maxZ = Math.max(maxZ, vertices[i + 2]);
    }

    return {
      min: [minX, minY, minZ],
      max: [maxX, maxY, maxZ],
      size: [maxX - minX, maxY - minY, maxZ - minZ],
    };
  }

  private async voxelizeMesh(
    vertices: Float32Array,
    bbox: { min: [number, number, number]; max: [number, number, number]; size: [number, number, number] },
    resolution: number
  ): Promise<Voxel[]> {
    const voxels: Voxel[] = [];
    const [sizeX, sizeY, sizeZ] = bbox.size;
    const maxDim = Math.max(sizeX, sizeY, sizeZ);
    const scale = resolution / maxDim;

    // Create voxel grid
    const grid = new Set<string>();

    // For each triangle, mark occupied voxels
    for (let i = 0; i < vertices.length; i += 9) {
      const v1 = [vertices[i], vertices[i + 1], vertices[i + 2]];
      const v2 = [vertices[i + 3], vertices[i + 4], vertices[i + 5]];
      const v3 = [vertices[i + 6], vertices[i + 7], vertices[i + 8]];

      // Voxelize triangle
      const triangleVoxels = this.voxelizeTriangle(v1, v2, v3, bbox, scale);
      for (const v of triangleVoxels) {
        grid.add(`${v.x},${v.y},${v.z}`);
      }
    }

    // Convert grid to voxel array
    for (const key of grid) {
      const [x, y, z] = key.split(',').map(Number);

      // Calculate color based on position (gradient)
      const r = Math.floor(((x / resolution) * 255));
      const g = Math.floor(((y / resolution) * 255));
      const b = Math.floor(((z / resolution) * 255));

      voxels.push({
        x,
        y,
        z,
        color: `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`,
      });
    }

    return voxels;
  }

  private voxelizeTriangle(
    v1: [number, number, number],
    v2: [number, number, number],
    v3: [number, number, number],
    bbox: { min: [number, number, number]; size: [number, number, number] },
    scale: number
  ): Voxel[] {
    const voxels: Voxel[] = [];

    // Simple voxelization: mark all voxels the triangle passes through
    // In production, use proper voxelization algorithms

    const bboxMin = [v1[0], v1[1], v1[2]];
    const bboxMax = [v1[0], v1[1], v1[2]];

    for (const v of [v1, v2, v3]) {
      bboxMin[0] = Math.min(bboxMin[0], v[0]);
      bboxMin[1] = Math.min(bboxMin[1], v[1]);
      bboxMin[2] = Math.min(bboxMin[2], v[2]);

      bboxMax[0] = Math.max(bboxMax[0], v[0]);
      bboxMax[1] = Math.max(bboxMax[1], v[1]);
      bboxMax[2] = Math.max(bboxMax[2], v[2]);
    }

    // Convert to grid coordinates
    const minGrid = [
      Math.floor((bboxMin[0] - bbox.min[0]) * scale),
      Math.floor((bboxMin[1] - bbox.min[1]) * scale),
      Math.floor((bboxMin[2] - bbox.min[2]) * scale),
    ];

    const maxGrid = [
      Math.ceil((bboxMax[0] - bbox.min[0]) * scale),
      Math.ceil((bboxMax[1] - bbox.min[1]) * scale),
      Math.ceil((bboxMax[2] - bbox.min[2]) * scale),
    ];

    // Mark voxels in the bounding box
    for (let x = minGrid[0]; x <= maxGrid[0]; x++) {
      for (let y = minGrid[1]; y <= maxGrid[1]; y++) {
        for (let z = minGrid[2]; z <= maxGrid[2]; z++) {
          voxels.push({ x, y, z, color: '#888888' });
        }
      }
    }

    return voxels;
  }

  private applyHollowing(
    voxels: Voxel[],
    bbox: { min: [number, number, number]; max: [number, number, number] }
  ): Voxel[] {
    // Create a set for quick lookup
    const voxelSet = new Set(voxels.map(v => `${v.x},${v.y},${v.z}`));
    const result: Voxel[] = [];

    for (const voxel of voxels) {
      // Check if voxel is on the surface
      const neighbors = [
        `${voxel.x + 1},${voxel.y},${voxel.z}`,
        `${voxel.x - 1},${voxel.y},${voxel.z}`,
        `${voxel.x},${voxel.y + 1},${voxel.z}`,
        `${voxel.x},${voxel.y - 1},${voxel.z}`,
        `${voxel.x},${voxel.y},${voxel.z + 1}`,
        `${voxel.x},${voxel.y},${voxel.z - 1}`,
      ];

      const isSurface = neighbors.some(n => !voxelSet.has(n));

      if (isSurface) {
        result.push(voxel);
      }
    }

    return result;
  }

  private quantizeColors(voxels: Voxel[]): Voxel[] {
    // Group similar colors
    const colorGroups: Record<string, Voxel[]> = {};

    for (const voxel of voxels) {
      const quantizedColor = this.quantizeColor(voxel.color);
      if (!colorGroups[quantizedColor]) {
        colorGroups[quantizedColor] = [];
      }
      colorGroups[quantizedColor].push({ ...voxel, color: quantizedColor });
    }

    return Object.values(colorGroups).flat();
  }

  private quantizeColor(hex: string): string {
    const rgb = this.hexToRgb(hex);

    // Quantize to nearest 32 levels
    const q = 32;
    const r = Math.round(rgb.r / q) * q;
    const g = Math.round(rgb.g / q) * q;
    const b = Math.round(rgb.b / q) * q;

    return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
  }

  private mapToBlocks(voxels: Voxel[]): Record<string, LuantiBlockType> {
    const mapping: Record<string, LuantiBlockType> = {};

    for (const voxel of voxels) {
      if (!mapping[voxel.color]) {
        mapping[voxel.color] = this.mapColorToBlock(voxel.color);
      }
      voxel.blockType = mapping[voxel.color];
    }

    return mapping;
  }

  private mapColorToBlock(hex: string): LuantiBlockType {
    // Find exact match
    if (BLOCK_COLORS[hex.toLowerCase()]) {
      return BLOCK_COLORS[hex.toLowerCase()];
    }

    // Find closest match
    const rgb = this.hexToRgb(hex);
    let minDistance = Infinity;
    let closestBlock: LuantiBlockType = 'stone';

    for (const [color, block] of Object.entries(BLOCK_COLORS)) {
      const blockRgb = this.hexToRgb(color);
      const distance = Math.sqrt(
        Math.pow(rgb.r - blockRgb.r, 2) +
        Math.pow(rgb.g - blockRgb.g, 2) +
        Math.pow(rgb.b - blockRgb.b, 2)
      );

      if (distance < minDistance) {
        minDistance = distance;
        closestBlock = block;
      }
    }

    return closestBlock;
  }

  private generatePalette(voxels: Voxel[]): string[] {
    const uniqueColors = new Set(voxels.map(v => v.color));
    return Array.from(uniqueColors).sort();
  }

  private getPaletteIndex(color: string, palette: string[]): number {
    return palette.indexOf(color) + 1; // 1-indexed in VOX format
  }

  private hexToRgb(hex: string): { r: number; g: number; b: number } {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
      r: parseInt(result[1], 16),
      g: parseInt(result[2], 16),
      b: parseInt(result[3], 16),
    } : { r: 128, g: 128, b: 128 };
  }

  private rgbToHex(r: number, g: number, b: number): string {
    return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
  }

  private generateLuantiModCode(voxelData: VoxelData, nodeName: string): string {
    const lines: string[] = [];

    lines.push('-- Auto-generated Luanti mod');
    lines.push('-- Generated by Asset 3D Worker');
    lines.push('');
    lines.push('local modname = minetest.get_current_modname()');
    lines.push('');
    lines.push('-- Register main node');
    lines.push(`minetest.register_node("${modname}:${nodeName}", {`);
    lines.push('    description = "' + nodeName.replace(/_/g, ' ').toUpperCase() + '",');
    lines.push('    tiles = {');
    lines.push('        "' + nodeName + '_top.png",');
    lines.push('        "' + nodeName + '_bottom.png",');
    lines.push('        "' + nodeName + '_right.png",');
    lines.push('        "' + nodeName + '_left.png",');
    lines.push('        "' + nodeName + '_back.png",');
    lines.push('        "' + nodeName + '_front.png",');
    lines.push('    },');
    lines.push('    groups = { cracky = 3, oddly_breakable_by_hand = 3 },');
    lines.push('    paramtype = "light",');
    lines.push('    sunlight_propagates = true,');
    lines.push('    drawtype = "nodebox",');
    lines.push('    node_box = {');
    lines.push('        type = "fixed",');
    lines.push('        fixed = {');
    lines.push('            -- Node box definition here');
    lines.push('        },');
    lines.push('    },');
    lines.push('})');
    lines.push('');

    // Register block variants for each material type
    const blockTypes = new Set(voxelData.voxels.map(v => v.blockType));
    for (const blockType of blockTypes) {
      if (blockType !== 'custom') {
        lines.push(`-- ${blockType} variant`);
        lines.push(`minetest.register_node("${modname}:${nodeName}_${blockType}", {`);
        lines.push(`    description = "${nodeName} (${blockType})",`);
        lines.push(`    tiles = { "${nodeName}_${blockType}.png" },`);
        lines.push(`    groups = { ${blockType} = 1 },`);
        lines.push('})');
        lines.push('');
      }
    }

    return lines.join('\n');
  }

  private generateTexturePlaceholder(rgb: { r: number; g: number; b: number }): string {
    // Generate a simple PNG texture (base64 encoded placeholder)
    // In production, generate actual PNG data

    const svg = `
      <svg width="16" height="16" xmlns="http://www.w3.org/2000/svg">
        <rect width="16" height="16" fill="rgb(${rgb.r}, ${rgb.g}, ${rgb.b})"/>
      </svg>
    `;

    return btoa(svg);
  }
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Create a voxelizer instance with quality-based resolution
 */
export function createVoxelizer(env: Env, tier: QualityTier): Voxelizer {
  return new Voxelizer(env, {
    resolution: RESOLUTION_BY_TIER[tier],
  });
}

/**
 * Calculate voxel grid dimensions from model bounds
 */
export function calculateVoxelDimensions(
  modelBounds: { min: [number, number, number]; max: [number, number, number] },
  resolution: number
): [number, number, number] {
  const size = [
    modelBounds.max[0] - modelBounds.min[0],
    modelBounds.max[1] - modelBounds.min[1],
    modelBounds.max[2] - modelBounds.min[2],
  ];

  const maxDim = Math.max(...size);
  const scale = resolution / maxDim;

  return [
    Math.ceil(size[0] * scale),
    Math.ceil(size[1] * scale),
    Math.ceil(size[2] * scale),
  ];
}

/**
 * Estimate voxel count from mesh complexity
 */
export function estimateVoxelCount(
  vertexCount: number,
  resolution: number,
  hollow: boolean
): number {
  const baseCount = Math.floor(vertexCount * 0.5);
  const maxCount = resolution * resolution * resolution;

  if (hollow) {
    return Math.min(baseCount, Math.floor(maxCount * 0.3));
  }

  return Math.min(baseCount, Math.floor(maxCount * 0.5));
}

/**
 * Get voxelization cost estimate
 */
export function getVoxelizationCost(
  voxelCount: number,
  tier: QualityTier
): { credits: number; cost: number; timeSeconds: number } {
  const baseCost = Math.ceil(voxelCount / 1000);
  const tierMultiplier: Record<QualityTier, number> = {
    low: 1,
    medium: 2,
    high: 4,
  };

  const credits = baseCost * tierMultiplier[tier];

  return {
    credits,
    cost: credits / 1000, // $0.001 per credit
    timeSeconds: Math.ceil(voxelCount / 100),
  };
}

/**
 * Validate voxel data for Luanti export
 */
export function validateVoxelData(data: VoxelData): {
  valid: boolean;
  errors: string[];
  warnings: string[];
} {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (data.voxelCount === 0) {
    errors.push('No voxels in data');
  }

  if (data.dimensions[0] > 256 || data.dimensions[1] > 256 || data.dimensions[2] > 256) {
    warnings.push('Voxel dimensions exceed 256 - may cause performance issues in Luanti');
  }

  if (data.palette.length > 256) {
    errors.push('Palette exceeds 256 colors - VOX format limit');
  }

  const hasCustomBlocks = Object.values(data.blockMapping).some(b => b === 'custom');
  if (hasCustomBlocks) {
    warnings.push('Custom block types require manual Luanti mod configuration');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}
