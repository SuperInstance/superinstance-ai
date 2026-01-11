/**
 * Sprite Sheet Generator
 *
 * Utilities for generating sprite sheets from individual frames,
 * creating animation sequences, and exporting for game engines.
 */

import type {
  SpriteSheetConfig,
  SpriteSheetData,
  SpriteFrame,
  AnimationData,
  AnimationType,
  GodotSpriteFrames,
  ImageDimensions,
  PixelResolution,
} from './types.js';

// ============================================================================
// Animation Presets
// ============================================================================

const ANIMATION_PRESETS: Record<AnimationType, {
  frames: number;
  loop: boolean;
  frameDelay: number;
  description: string;
}> = {
  idle: { frames: 4, loop: true, frameDelay: 200, description: 'Idle animation' },
  walk: { frames: 8, loop: true, frameDelay: 100, description: 'Walking animation' },
  run: { frames: 6, loop: true, frameDelay: 80, description: 'Running animation' },
  jump: { frames: 6, loop: false, frameDelay: 100, description: 'Jumping animation' },
  attack: { frames: 6, loop: false, frameDelay: 100, description: 'Attack animation' },
  hurt: { frames: 3, loop: false, frameDelay: 150, description: 'Hurt reaction' },
  death: { frames: 8, loop: false, frameDelay: 150, description: 'Death animation' },
  cast: { frames: 8, loop: false, frameDelay: 100, description: 'Casting spell animation' },
  emote: { frames: 4, loop: true, frameDelay: 200, description: 'Emote animation' },
  custom: { frames: 4, loop: true, frameDelay: 100, description: 'Custom animation' },
};

// Direction mappings for character sprite sheets
const DIRECTIONS = ['down', 'left', 'right', 'up'] as const;
const DIRECTION_ALIASES: Record<string, string> = {
  'south': 'down',
  'north': 'up',
  'west': 'left',
  'east': 'right',
  'front': 'down',
  'back': 'up',
};

// ============================================================================
// Sprite Sheet Generator Class
// ============================================================================

export class SpriteSheetGenerator {
  private canvas?: OffscreenCanvas;
  private ctx?: OffscreenCanvasRenderingContext2D;

  // ========================================================================
  // Main Generation Methods
  // ========================================================================

  /**
   * Create a sprite sheet from individual frames
   */
  async createSpriteSheet(
    frames: ImageBitmap[],
    config: SpriteSheetConfig
  ): Promise<{ image: ImageBitmap; data: SpriteSheetData }> {
    const {
      columns,
      rows,
      frameWidth,
      frameHeight,
      padding = 0,
    } = config;

    const totalFrames = columns * rows;
    const actualFrames = Math.min(frames.length, totalFrames);

    // Calculate sprite sheet dimensions
    const sheetWidth = columns * (frameWidth + padding) + padding;
    const sheetHeight = rows * (frameHeight + padding) + padding;

    // Create sprite sheet canvas
    const canvas = new OffscreenCanvas(sheetWidth, sheetHeight);
    const ctx = canvas.getContext('2d');

    if (!ctx) {
      throw new Error('Failed to get canvas context');
    }

    // Draw each frame
    const spriteFrames: SpriteFrame[] = [];

    for (let i = 0; i < actualFrames; i++) {
      const col = i % columns;
      const row = Math.floor(i / columns);
      const x = padding + col * (frameWidth + padding);
      const y = padding + row * (frameHeight + padding);

      ctx.drawImage(frames[i], x, y, frameWidth, frameHeight);

      spriteFrames.push({
        index: i,
        x,
        y,
        width: frameWidth,
        height: frameHeight,
        duration: config.frameDelay || 100,
        empty: false,
      });
    }

    // Fill remaining frames as empty
    for (let i = actualFrames; i < totalFrames; i++) {
      const col = i % columns;
      const row = Math.floor(i / columns);
      const x = padding + col * (frameWidth + padding);
      const y = padding + row * (frameHeight + padding);

      spriteFrames.push({
        index: i,
        x,
        y,
        width: frameWidth,
        height: frameHeight,
        duration: config.frameDelay || 100,
        empty: true,
      });
    }

    // Build sprite sheet data
    const animations = this.buildAnimations(spriteFrames, config);

    const data: SpriteSheetData = {
      dimensions: {
        width: sheetWidth,
        height: sheetHeight,
      },
      frames: spriteFrames,
      animations,
      frameCount: actualFrames,
      godotFrames: this.buildGodotSpriteFrames(animations, config),
    };

    return {
      image: canvas.transferToImageBitmap(),
      data,
    };
  }

  /**
   * Generate a character sprite sheet with directional animations
   */
  async generateCharacterSpriteSheet(
    baseFrames: ImageBitmap[],
    config: {
      frameWidth: number;
      frameHeight: number;
      animations: AnimationType[];
      directions?: typeof DIRECTIONS;
      padding?: number;
      frameDelay?: number;
    }
  ): Promise<{ image: ImageBitmap; data: SpriteSheetData }> {
    const {
      frameWidth,
      frameHeight,
      animations,
      directions = DIRECTIONS,
      padding = 0,
      frameDelay = 100,
    } = config;

    const directionsPerAnimation = directions.length;
    const columns = Math.max(...ANIMATION_PRESETS[animations[0] || 'idle'].frames, directionsPerAnimation);
    const rows = animations.length * directionsPerAnimation;

    const spriteSheetConfig: SpriteSheetConfig = {
      columns,
      rows,
      frameWidth,
      frameHeight,
      animation: animations[0],
      frameDelay,
      loop: true,
      padding,
    };

    return this.createSpriteSheet(baseFrames, spriteSheetConfig);
  }

  /**
   * Create a tileset sprite sheet
   */
  async createTileset(
    tiles: ImageBitmap[],
    config: {
      tileSize: number;
      columns: number;
      padding?: number;
      includeEmpty?: boolean;
    }
  ): Promise<{ image: ImageBitmap; data: SpriteSheetData }> {
    const { tileSize, columns, padding = 0, includeEmpty = false } = config;

    const rows = Math.ceil(tiles.length / columns);
    const totalTiles = includeEmpty ? columns * rows : tiles.length;

    const sheetWidth = columns * (tileSize + padding) + padding;
    const sheetHeight = rows * (tileSize + padding) + padding;

    const canvas = new OffscreenCanvas(sheetWidth, sheetHeight);
    const ctx = canvas.getContext('2d');

    if (!ctx) {
      throw new Error('Failed to get canvas context');
    }

    const frames: SpriteFrame[] = [];

    for (let i = 0; i < totalTiles; i++) {
      const col = i % columns;
      const row = Math.floor(i / columns);
      const x = padding + col * (tileSize + padding);
      const y = padding + row * (tileSize + padding);

      if (i < tiles.length) {
        ctx.drawImage(tiles[i], x, y, tileSize, tileSize);
      }

      frames.push({
        index: i,
        x,
        y,
        width: tileSize,
        height: tileSize,
        duration: 0,
        empty: i >= tiles.length,
      });
    }

    const data: SpriteSheetData = {
      dimensions: { width: sheetWidth, height: sheetHeight },
      frames,
      animations: [],
      frameCount: tiles.length,
    };

    return {
      image: canvas.transferToImageBitmap(),
      data,
    };
  }

  /**
   * Extract individual frames from a sprite sheet
   */
  async extractFrames(
    spriteSheet: ImageBitmap,
    config: SpriteSheetConfig
  ): Promise<ImageBitmap[]> {
    const { columns, rows, frameWidth, frameHeight, padding = 0 } = config;
    const frames: ImageBitmap[] = [];

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        const x = padding + col * (frameWidth + padding);
        const y = padding + row * (frameHeight + padding);

        // Extract frame
        const frameCanvas = new OffscreenCanvas(frameWidth, frameHeight);
        const frameCtx = frameCanvas.getContext('2d');

        if (frameCtx) {
          frameCtx.drawImage(
            spriteSheet,
            x, y, frameWidth, frameHeight,
            0, 0, frameWidth, frameHeight
          );
          frames.push(frameCanvas.transferToImageBitmap());
        }
      }
    }

    return frames;
  }

  /**
   * Create an animated GIF-like sprite sheet
   */
  async createAnimatedSprite(
    baseImage: ImageBitmap,
    config: {
      frames: number;
      frameWidth: number;
      frameHeight: number;
      animation: AnimationType;
      transformations?: Array<(ctx: CanvasRenderingContext2D, frame: number) => void>;
    }
  ): Promise<{ image: ImageBitmap; data: SpriteSheetData }> {
    const { frames, frameWidth, frameHeight, animation, transformations = [] } = config;

    const spriteSheetConfig: SpriteSheetConfig = {
      columns: frames,
      rows: 1,
      frameWidth,
      frameHeight,
      animation,
      frameDelay: ANIMATION_PRESETS[animation].frameDelay,
      loop: ANIMATION_PRESETS[animation].loop,
    };

    // Generate animated frames
    const animatedFrames: ImageBitmap[] = [];

    for (let i = 0; i < frames; i++) {
      const frameCanvas = new OffscreenCanvas(frameWidth, frameHeight);
      const frameCtx = frameCanvas.getContext('2d');

      if (frameCtx) {
        // Draw base image
        frameCtx.drawImage(baseImage, 0, 0, frameWidth, frameHeight);

        // Apply transformations
        for (const transform of transformations) {
          transform(frameCtx, i);
        }

        animatedFrames.push(frameCanvas.transferToImageBitmap());
      }
    }

    return this.createSpriteSheet(animatedFrames, spriteSheetConfig);
  }

  /**
   * Create sprite sheet for item icons
   */
  async createIconSheet(
    icons: ImageBitmap[],
    config: {
      iconSize: number;
      columns: number;
      padding?: number;
      includeNames?: string[];
    }
  ): Promise<{ image: ImageBitmap; data: SpriteSheetData }> {
    return this.createTileset(icons, {
      tileSize: config.iconSize,
      columns: config.columns,
      padding: config.padding,
    });
  }

  // ========================================================================
  // Animation and Data Methods
  // ========================================================================

  /**
   * Build animation data from frames
   */
  private buildAnimations(
    frames: SpriteFrame[],
    config: SpriteSheetConfig
  ): AnimationData[] {
    const animations: AnimationData[] = [];

    if (config.animation) {
      const preset = ANIMATION_PRESETS[config.animation];
      const nonEmptyFrames = frames.filter(f => !f.empty);

      animations.push({
        name: config.animation,
        frames: nonEmptyFrames.map(f => f.index),
        durations: nonEmptyFrames.map(f => f.duration),
        loop: config.loop ?? preset.loop,
        totalDuration: nonEmptyFrames.reduce((sum, f) => sum + f.duration, 0),
      });
    }

    return animations;
  }

  /**
   * Build Godot SpriteFrames resource data
   */
  private buildGodotSpriteFrames(
    animations: AnimationData[],
    config: SpriteSheetConfig
  ): GodotSpriteFrames | undefined {
    if (animations.length === 0) return undefined;

    return {
      resourcePath: `res://assets/sprites/${config.animation}.tres`,
      animations: animations.map(a => a.name),
      frameCounts: Object.fromEntries(
        animations.map(a => [a.name, a.frames.length])
      ),
      frameRates: Object.fromEntries(
        animations.map(a => [a.name, Math.round(1000 / a.durations[0])])
      ),
      loops: Object.fromEntries(
        animations.map(a => [a.name, a.loop])
      ),
    };
  }

  /**
   * Get animation preset
   */
  getAnimationPreset(type: AnimationType): {
    frames: number;
    loop: boolean;
    frameDelay: number;
    description: string;
  } {
    return ANIMATION_PRESETS[type];
  }

  /**
   * Get all animation types
   */
  getAnimationTypes(): AnimationType[] {
    return Object.keys(ANIMATION_PRESETS) as AnimationType[];
  }

  // ========================================================================
  // Transformation Helpers
  // ========================================================================

  /**
   * Create bounce animation transformation
   */
  static bounceTransform(amplitude: number = 5): (ctx: CanvasRenderingContext2D, frame: number) => void {
    return (ctx, frame) => {
      const offset = Math.sin((frame / 4) * Math.PI * 2) * amplitude;
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.translate(0, offset);
    };
  }

  /**
   * Create rotation animation transformation
   */
  static rotationTransform(anglePerFrame: number = 15): (ctx: CanvasRenderingContext2D, frame: number) => void {
    return (ctx, frame) => {
      const angle = (frame * anglePerFrame * Math.PI) / 180;
      const cx = ctx.canvas.width / 2;
      const cy = ctx.canvas.height / 2;
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.translate(-cx, -cy);
    };
  }

  /**
   * Create pulse animation transformation
   */
  static pulseTransform(scaleAmount: number = 0.1): (ctx: CanvasRenderingContext2D, frame: number) => void {
    return (ctx, frame) => {
      const scale = 1 + Math.sin((frame / 4) * Math.PI * 2) * scaleAmount;
      const cx = ctx.canvas.width / 2;
      const cy = ctx.canvas.height / 2;
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);
      ctx.translate(-cx, -cy);
    };
  }

  /**
   * Create frame-based flip transformation
   */
  static flipTransform(horizontal: boolean = true): (ctx: CanvasRenderingContext2D, frame: number) => void {
    return (ctx, frame) => {
      if (frame % 2 === 1) {
        const cx = ctx.canvas.width / 2;
        const cy = ctx.canvas.height / 2;
        ctx.translate(cx, cy);
        ctx.scale(horizontal ? -1 : 1, horizontal ? 1 : -1);
        ctx.translate(-cx, -cy);
      }
    };
  }
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Calculate optimal sprite sheet dimensions
 */
export function calculateSpriteSheetDimensions(
  frameCount: number,
  frameWidth: number,
  frameHeight: number,
  padding: number = 0,
  maxColumns?: number
): { columns: number; rows: number; width: number; height: number } {
  let columns = maxColumns || Math.ceil(Math.sqrt(frameCount));

  // Ensure we don't have more columns than frames
  if (columns > frameCount) {
    columns = frameCount;
  }

  const rows = Math.ceil(frameCount / columns);

  return {
    columns,
    rows,
    width: columns * (frameWidth + padding) + padding,
    height: rows * (frameHeight + padding) + padding,
  };
}

/**
 * Create sprite sheet config from resolution
 */
export function createSpriteSheetConfig(
  resolution: PixelResolution,
  animation: AnimationType = 'idle',
  options?: {
    columns?: number;
    rows?: number;
    padding?: number;
    frameDelay?: number;
  }
): SpriteSheetConfig {
  const preset = ANIMATION_PRESETS[animation];

  return {
    columns: options?.columns || preset.frames,
    rows: options?.rows || 1,
    frameWidth: resolution,
    frameHeight: resolution,
    animation,
    frameDelay: options?.frameDelay || preset.frameDelay,
    loop: preset.loop,
    padding: options?.padding || 0,
  };
}

/**
 * Validate sprite sheet configuration
 */
export function validateSpriteSheetConfig(config: SpriteSheetConfig): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (config.columns <= 0) {
    errors.push('Columns must be greater than 0');
  }

  if (config.rows <= 0) {
    errors.push('Rows must be greater than 0');
  }

  if (config.frameWidth <= 0) {
    errors.push('Frame width must be greater than 0');
  }

  if (config.frameHeight <= 0) {
    errors.push('Frame height must be greater than 0');
  }

  if (config.padding < 0) {
    errors.push('Padding cannot be negative');
  }

  if (config.frameDelay !== undefined && config.frameDelay <= 0) {
    errors.push('Frame delay must be greater than 0');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Generate Aseprite-compatible JSON data
 */
export function generateAsepriteJSON(
  data: SpriteSheetData,
  imageName: string
): string {
  const frameData = data.frames.map((frame, index) => ({
    filename: `${imageName}_${index.toString().padStart(3, '0')}.png`,
    frame: {
      x: frame.x,
      y: frame.y,
      w: frame.width,
      h: frame.height,
    },
    rotated: false,
    trimmed: false,
    spriteSourceSize: {
      x: 0,
      y: 0,
      w: frame.width,
      h: frame.height,
    },
    sourceSize: {
      w: frame.width,
      h: frame.height,
    },
    duration: frame.duration,
  }));

  return JSON.stringify({
    frames: frameData,
    meta: {
      app: 'StudyLoG.AI Asset2D',
      version: '1.0',
      image: imageName,
      format: 'RGBA8888',
      size: {
        w: data.dimensions.width,
        h: data.dimensions.height,
      },
      scale: '1',
    },
  }, null, 2);
}

/**
 * Generate texture atlas data for game engines
 */
export function generateTextureAtlas(
  data: SpriteSheetData,
  engine: 'godot' | 'unity' | 'unreal' | 'phaser'
): string {
  switch (engine) {
    case 'godot':
      return generateGodotTextureAtlas(data);

    case 'unity':
      return generateUnityTextureAtlas(data);

    case 'unreal':
      return generateUnrealTextureAtlas(data);

    case 'phaser':
      return generatePhaserTextureAtlas(data);

    default:
      return '{}';
  }
}

/**
 * Generate Godot texture atlas
 */
function generateGodotTextureAtlas(data: SpriteSheetData): string {
  return JSON.stringify({
    resource_type: 'SpriteFrames',
    format_version: '1.3',
    animations: data.animations.map(anim => ({
      name: anim.name,
      speed: anim.durations[0] ? Math.round(1000 / anim.durations[0]) : 10,
      loop: anim.loop,
      frames: anim.frames.map(idx => ({
        duration: data.frames[idx]?.duration || 100,
      })),
    })),
  }, null, 2);
}

/**
 * Generate Unity texture atlas
 */
function generateUnityTextureAtlas(data: SpriteSheetData): string {
  return JSON.stringify({
    sprites: data.frames.filter(f => !f.empty).map(frame => ({
      name: `frame_${frame.index}`,
      x: frame.x,
      y: frame.y,
      width: frame.width,
      height: frame.height,
    })),
    format: 'unity_texture_atlas',
  }, null, 2);
}

/**
 * Generate Unreal texture atlas
 */
function generateUnrealTextureAtlas(data: SpriteSheetData): string {
  return JSON.stringify({
    TextureAtlas: {
      Size: {
        X: data.dimensions.width,
        Y: data.dimensions.height,
      },
      Regions: data.frames.filter(f => !f.empty).map(frame => ({
        Name: `Frame_${frame.index}`,
        X: frame.x,
        Y: frame.y,
        Width: frame.width,
        Height: frame.height,
      })),
    },
  }, null, 2);
}

/**
 * Generate Phaser texture atlas
 */
function generatePhaserTextureAtlas(data: SpriteSheetData): string {
  const frames: Record<string, unknown> = {};

  data.frames.forEach((frame, index) => {
    if (!frame.empty) {
      frames[`frame_${index}`] = {
        frame: {
          x: frame.x,
          y: frame.y,
          w: frame.width,
          h: frame.height,
        },
        rotated: false,
        trimmed: false,
        spriteSourceSize: {
          x: 0,
          y: 0,
          w: frame.width,
          h: frame.height,
        },
        sourceSize: {
          w: frame.width,
          h: frame.height,
        },
      };
    }
  });

  return JSON.stringify({
    frames,
    meta: {
      format: 'RGBA8888',
      size: {
        w: data.dimensions.width,
        h: data.dimensions.height,
      },
      scale: '1',
    },
  }, null, 2);
}
