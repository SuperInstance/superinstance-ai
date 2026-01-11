/**
 * Scenario.gg Client
 *
 * Integration with Scenario.gg API for pixel art and game asset generation.
 * Specializes in isometric, top-down, and character pixel art.
 *
 * API Docs: https://scenario.com/docs
 */

import type {
  ScenarioConfig,
  ScenarioGenerationRequest,
  ScenarioResponse,
  ScenarioImage,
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

const DEFAULT_BASE_URL = 'https://api.scenario.com/v1';
const DEFAULT_MODEL = 'pixel-art-v1';
const POLL_INTERVAL_MS = 800;
const MAX_POLL_ATTEMPTS = 150; // 2 minutes timeout
const GENERATION_TIMEOUT_MS = 120000;

// Model costs per generation (credits)
const MODEL_COSTS: Record<string, number> = {
  'pixel-art-v1': 1,
  'pixel-art-v2': 1.5,
  'game-asset': 1,
  'isometric': 2,
  'character-sheet': 3,
};

// Scenario style presets
const SCENARIO_STYLES: Record<string, string> = {
  'pixel-art': 'pixel-art',
  'isometric': 'isometric',
  'top-down': 'top-down',
  'side-scroller': 'side-scroller',
  'rpg-maker': 'rpg-maker',
  '16-bit': '16-bit',
  '32-bit': '32-bit',
  'gameboy': 'gameboy',
  'nes': 'nes-8-bit',
  'anime': 'anime-pixel',
  'fantasy': 'fantasy-pixel',
  'sci-fi': 'scifi-pixel',
  'medieval': 'medieval-pixel',
};

// Quality tier to resolution mapping
const TIER_RESOLUTIONS = {
  low: 64,
  medium: 128,
  high: 256,
} as const;

// ============================================================================
// Scenario.gg Client Class
// ============================================================================

export class ScenarioClient {
  private config: ScenarioConfig;

  constructor(config: Partial<ScenarioConfig> = {}) {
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
      // Build Scenario API request
      const scenarioRequest = this.buildScenarioRequest(request);

      // Submit generation request
      const generationId = await this.submitGeneration(scenarioRequest);

      // Poll for completion
      const result = await this.pollGeneration(generationId);

      // Process and return response
      return this.buildResponse(assetId, request, result, startTime);
    } catch (error) {
      return this.buildErrorResponse(assetId, request, error as Error, startTime);
    }
  }

  /**
   * Generate an isometric asset
   */
  async generateIsometric(request: Asset2DRequest): Promise<Asset2DResponse> {
    const isoRequest: Asset2DRequest = {
      ...request,
      style: 'isometric',
      prompt: `${request.prompt}, isometric pixel art, 2.5d, game asset`,
    };

    const scenarioRequest: ScenarioGenerationRequest = {
      prompt: isoRequest.prompt,
      style: 'isometric',
      resolution: request.resolution || 64,
      transparent: true,
      scale: 1,
    };

    return this.generate({
      ...isoRequest,
      mode: 'text-to-pixel-art',
    });
  }

  /**
   * Generate a character sheet with multiple poses
   */
  async generateCharacterSheet(
    request: Asset2DRequest,
    poses: string[] = ['front', 'back', 'left', 'right']
  ): Promise<Asset2DResponse> {
    const characterRequest: Asset2DRequest = {
      ...request,
      prompt: `${request.prompt}, character sheet, ${poses.join(', ')}, pixel art, game character sprite`,
      spriteSheet: {
        columns: poses.length,
        rows: 1,
        frameWidth: request.resolution || 32,
        frameHeight: request.resolution || 32,
        animation: 'idle',
        frameDelay: 100,
        loop: true,
        exportFrames: true,
      },
    };

    return this.generate(characterRequest);
  }

  /**
   * Generate a top-down tileset
   */
  async generateTopDownTileset(request: Asset2DRequest): Promise<Asset2DResponse> {
    if (!request.tileset) {
      throw new Error('Tileset config is required for tileset generation');
    }

    const { tileset } = request;
    const tileTypes = tileset.categories?.join(', ') || 'grass, stone, water, dirt';

    const tilesetRequest: Asset2DRequest = {
      ...request,
      style: 'top-down',
      prompt: `${request.prompt}, top-down tileset, ${tileTypes}, seamless, pixel art, ${tileset.columns}x${tileset.rows} grid`,
      resolution: tileset.tileSize,
      mode: 'texture-tileset',
    };

    return this.generate(tilesetRequest);
  }

  /**
   * Generate with specific color palette
   */
  async generateWithPalette(
    request: Asset2DRequest,
    palette: string[]
  ): Promise<Asset2DResponse> {
    const paletteRequest: Asset2DRequest = {
      ...request,
      palette: {
        name: 'custom',
        colors: palette,
        maxColors: palette.length,
        dithering: palette.length < 16,
        ditheringAlgorithm: 'floyd-steinberg',
      },
      prompt: `${request.prompt}, color palette limited to ${palette.length} colors`,
    };

    return this.generate(paletteRequest);
  }

  /**
   * Get available models
   */
  async getModels(): Promise<string[]> {
    return Object.keys(MODEL_COSTS);
  }

  /**
   * Get available styles
   */
  getAvailableStyles(): string[] {
    return Object.keys(SCENARIO_STYLES);
  }

  /**
   * Estimate generation cost
   */
  estimateCost(request: Asset2DRequest): number {
    let model = this.getOptimalModel(request);
    const baseCost = MODEL_COSTS[model] || MODEL_COSTS[DEFAULT_MODEL];
    const complexityMultiplier = this.getComplexityMultiplier(request);

    return baseCost * complexityMultiplier;
  }

  /**
   * Get style from preset name
   */
  getScenarioStyle(style?: string): string {
    if (!style) return 'pixel-art';
    return SCENARIO_STYLES[style] || style;
  }

  // ========================================================================
  // Private Helper Methods
  // ========================================================================

  /**
   * Generate unique asset ID
   */
  private generateAssetId(): string {
    return `scenario_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
  }

  /**
   * Build Scenario API request from Asset2DRequest
   */
  private buildScenarioRequest(request: Asset2DRequest): ScenarioGenerationRequest {
    const resolution = request.resolution || TIER_RESOLUTIONS[request.tier];
    const style = this.getScenarioStyle(request.style);

    const scenarioRequest: ScenarioGenerationRequest = {
      prompt: this.enhancePrompt(request),
      style,
      resolution,
      transparent: true,
      scale: this.getScaleFactor(request),
    };

    // Add palette if specified
    if (request.palette && request.palette.colors.length > 0) {
      scenarioRequest.colorPalette = request.palette.colors.join(',');
    }

    if (request.negativePrompt) {
      scenarioRequest.negative_prompt = request.negativePrompt;
    }

    return scenarioRequest;
  }

  /**
   * Enhance prompt with style-specific modifiers
   */
  private enhancePrompt(request: Asset2DRequest): string {
    let enhanced = request.prompt;

    switch (request.style) {
      case 'isometric':
        enhanced += ', isometric view, 2.5d perspective, clean pixel art';
        break;
      case 'top-down':
        enhanced += ', top-down view, straight above, rpg tileset';
        break;
      case 'side-scroller':
        enhanced += ', side view, platformer sprite, animated';
        break;
      case '16-bit':
        enhanced += ', 16-bit snes era, detailed pixel art';
        break;
      case '32-bit':
        enhanced += ', 32-bit ps1 era, rich colors, detailed';
        break;
      case 'gameboy':
        enhanced += ', gameboy style, 4 colors, green monochrome';
        break;
      case 'nes':
        enhanced += ', nes 8-bit style, retro gaming';
        break;
    }

    // Add quality modifiers
    if (request.tier === 'high') {
      enhanced += ', highly detailed, masterpiece';
    } else if (request.tier === 'low') {
      enhanced += ', simple, minimal detail';
    }

    return enhanced;
  }

  /**
   * Get optimal model for request
   */
  private getOptimalModel(request: Asset2DRequest): string {
    if (request.style === 'isometric') return 'isometric';
    if (request.spriteSheet) return 'character-sheet';
    if (request.tileset) return 'game-asset';
    if (request.mode === 'sprite-sheet') return 'character-sheet';
    if (request.mode === 'texture-tileset') return 'game-asset';

    // Use v2 for high quality, v1 for speed
    return request.tier === 'high' ? 'pixel-art-v2' : 'pixel-art-v1';
  }

  /**
   * Get complexity multiplier for cost
   */
  private getComplexityMultiplier(request: Asset2DRequest): number {
    let multiplier = 1;

    if (request.resolution && request.resolution > 64) {
      multiplier *= 1 + (request.resolution - 64) / 128;
    }

    if (request.spriteSheet) {
      multiplier *= (request.spriteSheet.columns * request.spriteSheet.rows) / 16;
    }

    if (request.tileset) {
      multiplier *= (request.tileset.columns * request.tileset.rows) / 64;
    }

    if (request.variations) {
      multiplier *= request.variations;
    }

    return Math.max(1, multiplier);
  }

  /**
   * Get scale factor for output
   */
  private getScaleFactor(request: Asset2DRequest): number {
    // Scenario uses scale to upscale pixel art
    // For true pixel art, scale 1 is best
    if (request.pixelArt) return 1;
    if (request.resolution && request.resolution <= 32) return 2;
    return 1;
  }

  /**
   * Submit generation request to Scenario API
   */
  private async submitGeneration(
    scenarioRequest: ScenarioGenerationRequest
  ): Promise<string> {
    const response = await this.fetch('/generations', {
      method: 'POST',
      body: JSON.stringify({
        model: this.config.model,
        request: scenarioRequest,
      }),
    });

    const data: ScenarioResponse = await response.json();

    if (!response.ok) {
      throw new Error(
        `Generation failed: ${data.error || 'Unknown error'}`
      );
    }

    return data.id;
  }

  /**
   * Poll for generation completion
   */
  private async pollGeneration(
    generationId: string
  ): Promise<ScenarioResponse> {
    const startTime = Date.now();
    let attempts = 0;

    while (attempts < MAX_POLL_ATTEMPTS) {
      const response = await this.fetch(`/generations/${generationId}`, {
        method: 'GET',
      });

      const data: ScenarioResponse = await response.json();

      if (!response.ok) {
        throw new Error(`Poll failed: ${data.error || 'Unknown error'}`);
      }

      if (data.status === 'completed') {
        return data;
      }

      if (data.status === 'failed') {
        throw new Error(`Generation failed: ${data.error || 'Unknown error'}`);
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
   * Build response from Scenario result
   */
  private buildResponse(
    assetId: string,
    request: Asset2DRequest,
    result: ScenarioResponse,
    startTime: number
  ): Asset2DResponse {
    const duration = Date.now() - startTime;
    const primaryImage = result.images?.[0];

    const downloads: DownloadUrls = {
      image: primaryImage?.url || '',
      thumbnail: primaryImage?.thumbnailUrl,
    };

    const metadata: ImageMetadata = {
      name: this.extractNameFromPrompt(request.prompt),
      format: request.format || 'png',
      dimensions: {
        width: primaryImage?.width || request.resolution || 64,
        height: primaryImage?.height || request.resolution || 64,
        aspectRatio: 1,
      },
      fileSize: 0,
      colorCount: request.palette?.colors.length || 0,
      hasTransparency: true,
      isAnimated: false,
      parameters: this.buildGenerationParameters(request, primaryImage),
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
      actual: this.estimateCost(request),
      currency: 'USD',
      breakdown: {
        generation: this.estimateCost(request),
        postProcessing: 0,
        storage: 0,
        transfer: 0,
      },
      cached: false,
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
          provider: 'scenario',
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
   * Build generation parameters
   */
  private buildGenerationParameters(
    request: Asset2DRequest,
    image?: ScenarioImage
  ): GenerationParameters {
    return {
      mode: request.mode,
      prompt: request.prompt,
      negativePrompt: request.negativePrompt,
      style: request.style,
      tier: request.tier,
      provider: 'scenario',
      model: this.config.model,
      resolution: request.resolution || TIER_RESOLUTIONS[request.tier],
      seed: image?.seed || request.seed,
      guidanceScale: 7,
      inferenceSteps: 25,
    };
  }

  /**
   * Build palette data
   */
  private buildPaletteData(palette: {
    name: string;
    colors: string[];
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
   * Build Godot import config
   */
  private buildGodotConfig(
    request: Asset2DRequest,
    assetId: string
  ): GodotImportConfig {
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
        scale: request.pixelArt ? 1 : undefined,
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
   * Fetch from Scenario API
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
 * Create Scenario client from environment
 */
export function createScenarioClient(env: {
  SCENARIO_API_KEY?: string;
}): ScenarioClient {
  return new ScenarioClient({
    apiKey: env.SCENARIO_API_KEY || '',
  });
}

/**
 * Validate Scenario API key
 */
export async function validateScenarioApiKey(apiKey: string): Promise<boolean> {
  try {
    const client = new ScenarioClient({ apiKey });
    const models = await client.getModels();
    return models.length > 0;
  } catch {
    return false;
  }
}

/**
 * Create predefined palettes for common game styles
 */
export function createGamePalette(gameStyle: string): string[] {
  const palettes: Record<string, string[]> = {
    'gameboy': ['#0f380f', '#306230', '#8bac0f', '#9bbc0f'],
    'gameboy-pocket': ['#000000', '#555555', '#aaaaaa', '#ffffff'],
    'nes': ['#6c71c4', '#000000', '#ffffff', '#7c7c7c', '#ff0000', '#00ff00', '#0000ff', '#ffff00'],
    'snes': ['#000000', '#ffffff', '#ff0000', '#00ff00', '#0000ff', '#ffff00', '#ff00ff', '#00ffff'],
    'pico-8': ['#1d2b53', '#7e2553', '#008751', '#ab5236', '#5f574f', '#c2c3c7', '#fff1e8', '#ff004d', '#ffa300', '#ffec27', '#00e436', '#29adff', '#83769c', '#ff77a8', '#ffccaa'],
    'fantasy': ['#1a1a2e', '#16213e', '#0f3460', '#e94560', '#ffd700', '#c0c0c0', '#8b4513', '#228b22'],
    'scifi': ['#000000', '#1a1a2e', '#00ff9f', '#00b8ff', '#ff0055', '#ffcc00', '#ffffff'],
    'medieval': ['#2d1b0e', '#5c4033', '#8b7355', '#c4a484', '#1a3c34', '#2e5a47', '#4a7c59', '#8fbc8f'],
    'cyberpunk': ['#000000', '#1a1a2e', '#ff0055', '#00ff9f', '#00b8ff', '#ffcc00', '#ffffff'],
  };

  return palettes[gameStyle] || palettes['pico-8'];
}

/**
 * Get recommended settings for specific asset types
 */
export function getRecommendedSettings(assetType: string): {
  style: string;
  resolution: number;
  palette: string[];
  model: string;
} {
  const settings: Record<string, { style: string; resolution: number; palette: string[]; model: string }> = {
    'character': {
      style: 'pixel-art',
      resolution: 32,
      palette: createGamePalette('pico-8'),
      model: 'character-sheet',
    },
    'tileset': {
      style: 'top-down',
      resolution: 16,
      palette: createGamePalette('snes'),
      model: 'game-asset',
    },
    'isometric-building': {
      style: 'isometric',
      resolution: 64,
      palette: createGamePalette('fantasy'),
      model: 'isometric',
    },
    'ui-icon': {
      style: 'pixel-art',
      resolution: 16,
      palette: createGamePalette('nes'),
      model: 'pixel-art-v1',
    },
    'item': {
      style: 'pixel-art',
      resolution: 32,
      palette: createGamePalette('pico-8'),
      model: 'game-asset',
    },
  };

  return settings[assetType] || settings['item'];
}
