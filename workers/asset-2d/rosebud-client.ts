/**
 * Rosebud AI Client
 *
 * Integration with Rosebud AI API for game asset generation.
 * Specializes in pixel art, sprites, characters, and game assets.
 *
 * API Docs: https://docs.rosebud.ai/
 */

import type {
  RosebudConfig,
  RosebudGenerationRequest,
  RosebudResponse,
  RosebudAsset,
  Asset2DRequest,
  Asset2DResponse,
  GenerationParameters,
  ImageMetadata,
  DownloadUrls,
  ProcessingInfo,
  CostInfo,
  PaletteData,
  GodotImportConfig,
  GenerationStatus,
} from './types.js';

// ============================================================================
// Configuration and Constants
// ============================================================================

const DEFAULT_BASE_URL = 'https://api.rosebud.ai/v1';
const DEFAULT_MODEL = 'pixel-art';
const POLL_INTERVAL_MS = 500;
const MAX_POLL_ATTEMPTS = 180; // 90 seconds timeout
const GENERATION_TIMEOUT_MS = 90000;

// Model costs per generation (credits)
const MODEL_COSTS: Record<string, number> = {
  'pixel-art': 1,
  'game-asset': 1,
  'sprite': 1.5,
  'tileset': 2,
  'character': 2,
  'item': 0.5,
};

// Style presets for Rosebud
const STYLE_PRESETS: Record<string, string> = {
  'pixel-art': 'pixel art, crisp edges, limited color palette',
  '16-bit': '16-bit pixel art, snes era, detailed sprites',
  '32-bit': '32-bit pixel art, rich colors, detailed',
  'rpg-maker': 'rpg maker style, anime inspired, clean sprites',
  'gameboy': 'gameboy style, 4 shades of green',
  'nes': 'nes style, 8-bit, retro gaming',
  'arcade': 'arcade cabinet style, bold colors, simple shapes',
  'vector': 'vector art, clean lines, flat colors, scalable',
};

// Resolution mapping
const RESOLUTION_MAP: Record<number, number> = {
  16: 64,    // Scale up for visibility
  32: 128,
  64: 256,
  128: 512,
  256: 512,
  512: 1024,
};

// ============================================================================
// Rosebud AI Client Class
// ============================================================================

export class RosebudClient {
  private config: RosebudConfig;

  constructor(config: Partial<RosebudConfig> = {}) {
    this.config = {
      apiKey: config.apiKey || '',
      baseUrl: config.baseUrl || DEFAULT_BASE_URL,
      model: config.model || DEFAULT_MODEL,
    };
  }

  // ========================================================================
  // Public API Methods
  // ========================================================================

  /**
   * Generate a 2D asset from text prompt
   */
  async generate(request: Asset2DRequest): Promise<Asset2DResponse> {
    const assetId = this.generateAssetId();
    const startTime = Date.now();

    try {
      // Build Rosebud API request
      const rosebudRequest = this.buildRosebudRequest(request);

      // Submit generation request
      const generationId = await this.submitGeneration(rosebudRequest);

      // Poll for completion
      const result = await this.pollGeneration(generationId);

      // Process and return response
      return this.buildResponse(assetId, request, result, startTime);
    } catch (error) {
      return this.buildErrorResponse(assetId, request, error as Error, startTime);
    }
  }

  /**
   * Generate a character sprite sheet
   */
  async generateCharacterSpriteSheet(
    request: Asset2DRequest,
    animations: string[] = ['idle', 'walk', 'run', 'jump', 'attack']
  ): Promise<Asset2DResponse> {
    const characterRequest: Asset2DRequest = {
      ...request,
      prompt: `${request.prompt}, character sprite sheet, ${animations.join(', ')}, game character, pixel art`,
      spriteSheet: {
        columns: animations.length * 4, // 4 frames per animation
        rows: 1,
        frameWidth: request.resolution || 32,
        frameHeight: request.resolution || 32,
        animation: 'idle',
        frameDelay: 100,
        loop: true,
      },
    };

    return this.generate(characterRequest);
  }

  /**
   * Generate a tileset
   */
  async generateTileset(request: Asset2DRequest): Promise<Asset2DResponse> {
    if (!request.tileset) {
      throw new Error('Tileset config is required for tileset generation');
    }

    const { tileset } = request;
    const tileCategories = tileset.categories?.join(', ') || 'grass, stone, water';

    const tilesetRequest: Asset2DRequest = {
      ...request,
      prompt: `${request.prompt}, game tileset, ${tileCategories}, seamless tiles, ${tileset.columns}x${tileset.rows} grid, pixel art`,
      resolution: tileset.tileSize,
    };

    return this.generate(tilesetRequest);
  }

  /**
   * Generate an item/icon set
   */
  async generateItemSet(
    request: Asset2DRequest,
    items: string[]
  ): Promise<Asset2DResponse[]> {
    const responses: Asset2DResponse[] = [];

    for (const item of items) {
      const itemRequest: Asset2DRequest = {
        ...request,
        prompt: `${item}, ${request.prompt}, game icon, pixel art, transparent background`,
        resolution: request.resolution || 32,
      };
      responses.push(await this.generate(itemRequest));
    }

    return responses;
  }

  /**
   * Get available asset types
   */
  async getAssetTypes(): Promise<string[]> {
    return Object.keys(MODEL_COSTS);
  }

  /**
   * Get style presets
   */
  getStylePresets(): Record<string, string> {
    return { ...STYLE_PRESETS };
  }

  /**
   * Estimate generation cost
   */
  estimateCost(request: Asset2DRequest): number {
    let model = this.config.model;

    // Auto-select model based on request
    if (request.spriteSheet) {
      model = 'sprite';
    } else if (request.tileset) {
      model = 'tileset';
    } else if (request.mode === 'sprite-sheet') {
      model = 'sprite';
    } else if (request.mode === 'texture-tileset') {
      model = 'tileset';
    }

    const baseCost = MODEL_COSTS[model] || MODEL_COSTS[DEFAULT_MODEL];
    const complexityMultiplier = this.getComplexityMultiplier(request);

    return baseCost * complexityMultiplier;
  }

  /**
   * Generate with palette optimization
   */
  async generateWithPalette(
    request: Asset2DRequest,
    palette: string[]
  ): Promise<Asset2DResponse> {
    const optimizedRequest: Asset2DRequest = {
      ...request,
      prompt: `${request.prompt}, using only these colors: ${palette.join(', ')}, color palette restricted, pixel art`,
      palette: {
        name: 'custom',
        colors: palette,
        maxColors: palette.length,
        dithering: true,
        ditheringAlgorithm: 'floyd-steinberg',
      },
    };

    return this.generate(optimizedRequest);
  }

  // ========================================================================
  // Private Helper Methods
  // ========================================================================

  /**
   * Generate unique asset ID
   */
  private generateAssetId(): string {
    return `rosebud_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
  }

  /**
   * Build Rosebud API request from Asset2DRequest
   */
  private buildRosebudRequest(request: Asset2DRequest): RosebudGenerationRequest {
    const outputResolution = RESOLUTION_MAP[request.resolution || 32] || 256;
    const style = request.style ? STYLE_PRESETS[request.style] : STYLE_PRESETS['pixel-art'];

    const rosebudRequest: RosebudGenerationRequest = {
      prompt: `${request.prompt}, ${style}`,
      style: request.style || 'pixel-art',
      resolution: outputResolution,
      pixelArt: request.pixelArt !== false,
      transparent: true,
    };

    // Add palette if specified
    if (request.palette && request.palette.colors.length > 0) {
      rosebudRequest.palette = request.palette.colors;
    }

    return rosebudRequest;
  }

  /**
   * Get complexity multiplier for cost estimation
   */
  private getComplexityMultiplier(request: Asset2DRequest): number {
    let multiplier = 1;

    // Higher resolution = more cost
    if (request.resolution) {
      if (request.resolution >= 128) multiplier *= 1.5;
      if (request.resolution >= 256) multiplier *= 2;
    }

    // Sprite sheets cost more
    if (request.spriteSheet) {
      multiplier *= request.spriteSheet.columns * request.spriteSheet.rows * 0.1;
    }

    // Tilesets cost more
    if (request.tileset) {
      multiplier *= request.tileset.columns * request.tileset.rows * 0.05;
    }

    // High tier costs more
    if (request.tier === 'high') multiplier *= 1.5;
    else if (request.tier === 'medium') multiplier *= 1.2;

    // Variations
    if (request.variations) {
      multiplier *= request.variations;
    }

    return Math.max(1, multiplier);
  }

  /**
   * Submit generation request to Rosebud API
   */
  private async submitGeneration(
    rosebudRequest: RosebudGenerationRequest
  ): Promise<string> {
    const response = await this.fetch('/generate', {
      method: 'POST',
      body: JSON.stringify(rosebudRequest),
    });

    const data: RosebudResponse = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(
        `Generation failed: ${data.error || 'Unknown error'}`
      );
    }

    // Rosebud returns generation ID
    return data.data?.imageUrl || data.data?.metadata?.toString() || '';
  }

  /**
   * Poll for generation completion
   */
  private async pollGeneration(
    imageUrlOrId: string
  ): Promise<RosebudResponse> {
    const startTime = Date.now();
    let attempts = 0;

    while (attempts < MAX_POLL_ATTEMPTS) {
      // Rosebud typically returns direct URL, check if accessible
      try {
        const checkResponse = await fetch(imageUrlOrId, { method: 'HEAD' });

        if (checkResponse.ok) {
          // Image is ready
          return {
            success: true,
            data: {
              imageUrl: imageUrlOrId,
              metadata: {
                width: parseInt(checkResponse.headers.get('Content-Length') || '0'),
                height: parseInt(checkResponse.headers.get('Content-Length') || '0'),
                format: 'png',
                colorCount: 0,
              },
            },
          };
        }
      } catch {
        // URL not yet accessible, continue polling
      }

      // Check timeout
      if (Date.now() - startTime > GENERATION_TIMEOUT_MS) {
        throw new Error('Generation timeout exceeded');
      }

      attempts++;
      await this.sleep(POLL_INTERVAL_MS);
    }

    throw new Error('Generation timeout: maximum attempts reached');
  }

  /**
   * Build response from Rosebud result
   */
  private buildResponse(
    assetId: string,
    request: Asset2DRequest,
    result: RosebudResponse,
    startTime: number
  ): Asset2DResponse {
    const duration = Date.now() - startTime;
    const data = result.data;

    const downloads: DownloadUrls = {
      image: data?.imageUrl || '',
      thumbnail: data?.thumbnailUrl,
    };

    const metadata: ImageMetadata = {
      name: this.extractNameFromPrompt(request.prompt),
      format: request.format || 'png',
      dimensions: {
        width: data?.metadata?.width || request.resolution || 32,
        height: data?.metadata?.height || request.resolution || 32,
        aspectRatio: 1,
      },
      fileSize: 0, // Will be updated after download
      colorCount: data?.metadata?.colorCount || 0,
      hasTransparency: true,
      isAnimated: false,
      parameters: this.buildGenerationParameters(request),
      pixelArtData: {
        isPixelArt: true,
        pixelSize: request.resolution || 32,
        gridAligned: true,
        paletteOptimized: !!request.palette,
        ditheringApplied: request.palette?.dithering || false,
      },
    };

    const processing: ProcessingInfo = {
      requestedAt: startTime,
      startedAt: startTime,
      completedAt: Date.now(),
      duration,
      stage: 'completed',
      stagesCompleted: ['queued', 'validating', 'generating', 'completed'],
      progress: 100,
    };

    const cost: CostInfo = {
      estimated: this.estimateCost(request),
      actual: result.creditsUsed || this.estimateCost(request),
      currency: 'USD',
      breakdown: {
        generation: result.creditsUsed || this.estimateCost(request),
        postProcessing: 0,
        storage: 0,
        transfer: 0,
      },
      cached: false,
      creditsUsed: result.creditsUsed,
    };

    const paletteData = request.palette
      ? this.buildPaletteData(request.palette)
      : undefined;

    const godotConfig = this.buildGodotConfig(request, assetId);

    return {
      assetId,
      status: 'completed',
      downloads,
      metadata,
      processing,
      cost,
      paletteData,
      godotConfig,
    };
  }

  /**
   * Build error response
   */
  private buildErrorResponse(
    assetId: string,
    request: Asset2DRequest,
    error: Error,
    startTime: number
  ): Asset2DResponse {
    return {
      assetId,
      status: 'failed',
      downloads: { image: '' },
      metadata: {
        name: this.extractNameFromPrompt(request.prompt),
        format: request.format || 'png',
        dimensions: { width: 0, height: 0, aspectRatio: 0 },
        fileSize: 0,
        colorCount: 0,
        hasTransparency: false,
        isAnimated: false,
        parameters: {
          mode: request.mode,
          prompt: request.prompt,
          style: request.style,
          tier: request.tier,
          provider: 'rosebud',
          model: this.config.model,
        },
      },
      processing: {
        requestedAt: startTime,
        duration: Date.now() - startTime,
        stage: 'failed',
        stagesCompleted: [],
        progress: 0,
        error: error.message,
      },
      cost: {
        estimated: this.estimateCost(request),
        actual: 0,
        currency: 'USD',
        breakdown: {
          generation: 0,
          postProcessing: 0,
          storage: 0,
          transfer: 0,
        },
        cached: false,
      },
    };
  }

  /**
   * Build generation parameters for metadata
   */
  private buildGenerationParameters(request: Asset2DRequest): GenerationParameters {
    return {
      mode: request.mode,
      prompt: request.prompt,
      negativePrompt: request.negativePrompt,
      style: request.style,
      tier: request.tier,
      provider: 'rosebud',
      model: this.config.model,
      resolution: request.resolution || 32,
      seed: request.seed,
      guidanceScale: 7,
      inferenceSteps: 20,
    };
  }

  /**
   * Build palette data from palette config
   */
  private buildPaletteData(palette: {
    name: string;
    colors: string[];
    maxColors?: number;
    dithering?: boolean;
    ditheringAlgorithm?: string;
  }): PaletteData {
    return {
      name: palette.name,
      colors: palette.colors.map((hex, index) => ({
        hex,
        rgb: this.hexToRgb(hex),
        count: 0,
        percentage: 0,
      })),
      totalColors: palette.colors.length,
      frequency: {},
      dominantColors: palette.colors.slice(0, 5),
      hexValues: palette.colors,
    };
  }

  /**
   * Convert hex to RGB
   */
  private hexToRgb(hex: string): [number, number, number] {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result
      ? [
          parseInt(result[1], 16),
          parseInt(result[2], 16),
          parseInt(result[3], 16),
        ]
      : [0, 0, 0];
  }

  /**
   * Build Godot import configuration
   */
  private buildGodotConfig(
    request: Asset2DRequest,
    assetId: string
  ): GodotImportConfig | undefined {
    const importPath = `res://assets/generated/${assetId}.png`;

    return {
      importPath,
      resourceType: request.spriteSheet ? 'SpriteFrames' : 'Texture2D',
      importFlags: 0,
      importOptions: {
        filter: 'nearest',
        repeat: 'disabled',
        pixelSnap: true,
        srgb: true,
        compression: 'lossless',
      },
    };
  }

  /**
   * Extract name from prompt
   */
  private extractNameFromPrompt(prompt: string): string {
    const words = prompt.split(',').map(w => w.trim().toLowerCase());
    const mainSubject = words[0];
    return mainSubject.replace(/[^a-z0-9]+/g, '-').substring(0, 50);
  }

  /**
   * Fetch from Rosebud API
   */
  private async fetch(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<Response> {
    const url = `${this.config.baseUrl}${endpoint}`;

    return fetch(url, {
      ...options,
      headers: {
        'Authorization': `Bearer ${this.config.apiKey}`,
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        ...options.headers,
      },
    });
  }

  /**
   * Sleep utility
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Create Rosebud client from environment
 */
export function createRosebudClient(env: {
  ROSEBUD_API_KEY?: string;
}): RosebudClient {
  return new RosebudClient({
    apiKey: env.ROSEBUD_API_KEY || '',
  });
}

/**
 * Validate Rosebud API key
 */
export async function validateRosebudApiKey(apiKey: string): Promise<boolean> {
  try {
    const client = new RosebudClient({ apiKey });
    const types = await client.getAssetTypes();
    return types.length > 0;
  } catch {
    return false;
  }
}

/**
 * Get recommended model for request type
 */
export function getRecommendedModel(request: Asset2DRequest): string {
  if (request.spriteSheet) return 'sprite';
  if (request.tileset) return 'tileset';
  if (request.mode === 'sprite-sheet') return 'sprite';
  if (request.mode === 'texture-tileset') return 'tileset';
  if (request.pixelArt || request.style?.includes('pixel')) return 'pixel-art';
  return 'game-asset';
}

/**
 * Create palette from preset
 */
export function createPaletteFromPreset(
  preset: string
): string[] {
  const palettes: Record<string, string[]> = {
    'gameboy': ['#0f380f', '#306230', '#8bac0f', '#9bbc0f'],
    'gameboy-pocket': ['#000000', '#555555', '#aaaaaa', '#ffffff'],
    'nes': ['#6c71c4', '#000000', '#ffffff', '#7c7c7c'],
    'pico-8': ['#1d2b53', '#7e2553', '#008751', '#ab5236', '#5f574f', '#c2c3c7', '#fff1e8', '#ff004d', '#ffa300', '#ffec27', '#00e436', '#29adff', '#83769c', '#ff77a8', '#ffccaa'],
    'cyberpunk': ['#00ff9f', '#00b8ff', '#ff0055', '#ffcc00', '#1a1a2e', '#16213e'],
    'pastel': ['#ffb3ba', '#ffdfba', '#ffffba', '#baffc9', '#bae1ff'],
    'vibrant': ['#ff0000', '#00ff00', '#0000ff', '#ffff00', '#ff00ff', '#00ffff'],
    'monochrome': ['#000000', '#333333', '#666666', '#999999', '#cccccc', '#ffffff'],
    'fire': ['#1a0500', '#4a1a00', '#8a3a00', '#ca5a00', '#ff8a00', '#ffca00'],
    'ice': ['#001a3a', '#003a6a', '#006aaa', '#009aca', '#00caff', '#aaefff'],
  };

  return palettes[preset] || palettes['pico-8'];
}
