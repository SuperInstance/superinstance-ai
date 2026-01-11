/**
 * Generative Steering Layer
 *
 * Dynamic LoRA weight mixing for personalized generation.
 *
 * This layer takes a player's learned preferences and converts them into
 * concrete generation parameters. It mixes multiple LoRA adapters to create
 * personalized outputs.
 *
 * Base models supported:
 * - Stable Diffusion 3.5 (local RTX via NIM)
 * - Flux.1-Turbo (local RTX via NIM)
 * - Stable Diffusion XL
 *
 * Adapter library:
 * - Art Styles: Pixel Art, Low Poly, Realistic, Cartoon, Anime, etc.
 * - Themes: Cyberpunk, Fantasy, Sci-Fi, Horror, Industrial, etc.
 * - Color/Mood: Dark, Light, Neon, Pastel, etc.
 * - Personal: Player-trained LoRA from fine-tuning loop
 */

import type {
  Env,
  PlayerId,
  LoRAWeightsConfig,
  LoRAAdapter,
  GenerateWithPreferencesRequest,
  GenerateWithPreferencesResponse,
  StyleAnalysisResult,
  AssetCategory,
} from './types.js';

// ============================================================================
// TYPES
// ============================================================================

/**
 * Generation request for the diffusion model
 */
interface DiffusionGenerationRequest {
  /** Text prompt */
  prompt: string;

  /** Negative prompt */
  negativePrompt: string;

  /** Width in pixels */
  width: number;

  /** Height in pixels */
  height: number;

  /** Number of steps */
  steps: number;

  /** Guidance scale */
  guidanceScale: number;

  /** Seed (for reproducibility) */
  seed?: number;

  /** LoRA adapters to apply */
  loraAdapters: Array<{
    name: string;
    weight: number;
  }>;

  /** Number of variations */
  numVariations: number;
}

/**
 * Generation response from diffusion model
 */
interface DiffusionGenerationResponse {
  /** Generated image URLs or base64 data */
  images: Array<{
    url?: string;
    base64?: string;
    seed: number;
  }>;

  /** Generation metadata */
  metadata: {
    model: string;
    prompt: string;
    steps: number;
    guidanceScale: number;
    loraAdapters: Array<{ name: string; weight: number }>;
    timeMs: number;
  };
}

// ============================================================================
// GENERATIVE STEERING CLASS
// ============================================================================

export class GenerativeSteering {
  private nimEndpoint: string;

  constructor(env: Env) {
    this.nimEndpoint = env.NIM_ENDPOINT || 'http://localhost:8000';
  }

  // ========================================================================
  // MAIN GENERATION ENTRY POINT
  // ========================================================================

  /**
   * Generate assets using learned player preferences
   *
   * This is the main entry point for preference-driven generation.
   * It:
   * 1. Fetches the player's preference profile
   * 2. Gets their learned LoRA weights
   * 3. Applies the weights to the base model
   * 4. Generates personalized outputs
   */
  async generateWithPreferences(
    request: GenerateWithPreferencesRequest,
    env: Env
  ): Promise<GenerateWithPreferencesResponse> {
    const {
      playerId,
      prompt,
      negativePrompt = '',
      overrideLoraWeights,
      variations = 1,
      targetCategory = AssetCategory.SPRITE,
      width = 512,
      height = 512,
    } = request;

    // Get player's preference profile
    const profile = await this.getPlayerProfile(playerId, env);

    if (!profile) {
      // Return default generation if no profile exists
      return await this.generateWithDefaults(
        { prompt, negativePrompt, width, height, variations },
        env
      );
    }

    // Get learned LoRA weights
    let loraWeights = profile.loraWeights || this.getDefaultWeights();

    // Apply any overrides
    if (overrideLoraWeights) {
      loraWeights.adapterWeights = {
        ...loraWeights.adapterWeights,
        ...overrideLoraWeights,
      };
    }

    // Enhance prompt based on preferences
    const enhancedPrompt = this.enhancePrompt(prompt, profile, targetCategory);

    // Enhance negative prompt
    const enhancedNegative = this.enhanceNegativePrompt(
      negativePrompt,
      profile,
      loraWeights
    );

    // Build LoRA adapter list
    const loraAdapters = this.buildLoRAAdapterList(loraWeights, playerId);

    // Generate
    const generationRequest: DiffusionGenerationRequest = {
      prompt: enhancedPrompt,
      negativePrompt: enhancedNegative,
      width,
      height,
      steps: this.calculateSteps(loraWeights),
      guidanceScale: this.calculateGuidanceScale(loraWeights),
      numVariations: variations,
      loraAdapters,
    };

    const response = await this.callDiffusionModel(generationRequest, env);

    // Build asset metadata for each generated image
    const assets = response.images.map(img => ({
      url: img.url,
      data: img.base64,
      metadata: {
        id: `gen_${Date.now()}_${img.seed}`,
        category: targetCategory,
        styleTags: this.extractStyleTags(loraWeights),
        colors: this.extractColorPalette(profile),
        name: `Generated ${prompt.slice(0, 30)}`,
      },
    }));

    return {
      assets,
      usedWeights: loraWeights,
      confidence: profile.confidence || 0.5,
      timestamp: Date.now(),
    };
  }

  // ========================================================================
  // PROMPT ENGINEERING
  // ========================================================================

  /**
   * Enhance prompt based on player preferences
   *
   * Adds style-specific keywords and quality tags based on
   * the player's learned preferences.
   */
  private enhancePrompt(
    basePrompt: string,
    profile: any,
    category: AssetCategory
  ): string {
    const enhancements: string[] = [basePrompt];

    // Add category-specific modifiers
    switch (category) {
      case AssetCategory.SPRITE:
      case AssetCategory.TILESET:
        enhancements.push('game asset', 'transparent background');
        break;
      case AssetCategory.MODEL_3D:
        enhancements.push('3D model', 'orthographic view');
        break;
      case AssetCategory.BACKGROUND:
        enhancements.push('background', 'seamless');
        break;
      case AssetCategory.CHARACTER:
        enhancements.push('character design', 'full body');
        break;
    }

    // Add style tags from profile
    if (profile.primaryStyles) {
      const topStyles = profile.primaryStyles
        .slice(0, 3)
        .map((s: any) => s.style.replace(/_/g, ' '));
      enhancements.push(...topStyles);
    }

    // Add quality tags
    if (profile.qualityTags) {
      enhancements.push(...profile.qualityTags);
    }

    // Add color preferences
    if (profile.colorPalette?.dominant) {
      const colors = profile.colorPalette.dominant.slice(0, 3);
      enhancements.push(`colors: ${colors.join(', ')}`);
    }

    return enhancements.join(', ');
  }

  /**
   * Enhance negative prompt with avoided styles
   */
  private enhanceNegativePrompt(
    baseNegative: string,
    profile: any,
    loraWeights: LoRAWeightsConfig
  ): string {
    const negatives: string[] = [baseNegative];

    // Add standard quality negatives
    negatives.push('low quality', 'blurry', 'artifact', 'distorted');

    // Add avoided styles from profile
    if (profile.negativePrompts) {
      negatives.push(...profile.negativePrompts);
    }

    // If certain LoRAs are weighted negatively, add them to negative prompt
    for (const [adapter, weight] of Object.entries(loraWeights.adapterWeights || {})) {
      if (weight < 0) {
        negatives.push(adapter.replace(/_/g, ' '));
      }
    }

    return Array.from(new Set(negatives)).join(', ');
  }

  // ========================================================================
  // LORA WEIGHT MANAGEMENT
  // ========================================================================

  /**
   * Build the list of LoRA adapters for generation
   *
   * Converts the weight config into a format the diffusion model understands.
   * Filters out zero-weight adapters and sorts by weight.
   */
  private buildLoRAAdapterList(
    config: LoRAWeightsConfig,
    playerId: PlayerId
  ): Array<{ name: string; weight: number }> {
    const adapters: Array<{ name: string; weight: number }> = [];

    // Add style/theme adapters
    for (const [adapter, weight] of Object.entries(config.adapterWeights || {})) {
      if (weight > 0) {
        adapters.push({
          name: adapter,
          weight: Math.min(1.5, weight), // Cap at 1.5
        });
      }
    }

    // Add personalized LoRA if available
    if (config.usePersonalizedLoRA) {
      adapters.push({
        name: `personal_${playerId}_v${config.personalizedLoRAVersion || 1}`,
        weight: 0.8, // Personalized LoRA gets high weight
      });
    }

    // Sort by weight (highest first)
    return adapters.sort((a, b) => b.weight - a.weight);
  }

  /**
   * Calculate appropriate number of steps based on complexity
   */
  private calculateSteps(config: LoRAWeightsConfig): number {
    const adapterCount = Object.keys(config.adapterWeights || {}).length;
    const baseSteps = 20;

    // More adapters = more steps needed
    return Math.min(50, baseSteps + adapterCount * 2);
  }

  /**
   * Calculate guidance scale based on style strength
   */
  private calculateGuidanceScale(config: LoRAWeightsConfig): number {
    const weights = Object.values(config.adapterWeights || {});
    const avgWeight = weights.reduce((a, b) => a + b, 0) / Math.max(1, weights.length);

    // Higher average weight = higher guidance
    return 6 + avgWeight * 3;
  }

  // ========================================================================
  // DIFFUSION MODEL INTEGRATION
  // ========================================================================

  /**
   * Call the diffusion model via NVIDIA NIM
   *
   * Supports local RTX generation via NIM or cloud APIs.
   */
  private async callDiffusionModel(
    request: DiffusionGenerationRequest,
    env: Env
  ): Promise<DiffusionGenerationResponse> {
    const startTime = Date.now();

    try {
      // Build the model-specific request
      const modelRequest = this.buildModelRequest(request, env);

      // Call NIM endpoint
      const response = await fetch(`${this.nimEndpoint}/v1/images/generations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(modelRequest),
      });

      if (!response.ok) {
        throw new Error(`Diffusion model error: ${response.status}`);
      }

      const data = await response.json();

      return {
        images: (data.images || []).map((img: any, i: number) => ({
          url: img.url,
          base64: img.b64_json,
          seed: request.seed || Date.now() + i,
        })),
        metadata: {
          model: request.loraAdapters[0]?.name || 'stable-diffusion-3.5',
          prompt: request.prompt,
          steps: request.steps,
          guidanceScale: request.guidanceScale,
          loraAdapters: request.loraAdapters,
          timeMs: Date.now() - startTime,
        },
      };
    } catch (error) {
      console.error('Diffusion generation failed:', error);

      // Return placeholder response for demo
      return this.getPlaceholderResponse(request, Date.now() - startTime);
    }
  }

  /**
   * Build model-specific request payload
   */
  private buildModelRequest(
    request: DiffusionGenerationRequest,
    env: Env
  ): Record<string, unknown> {
    // Build LoRA prompt
    let enhancedPrompt = request.prompt;
    const loraPrompt = request.loraAdapters
      .map(a => `<lora:${a.name}:${a.weight.toFixed(2)}>`)
      .join(' ');

    if (loraPrompt) {
      enhancedPrompt = `${loraPrompt} ${enhancedPrompt}`;
    }

    return {
      model: 'stable-diffusion-3.5', // Will be configurable
      prompt: enhancedPrompt,
      negative_prompt: request.negativePrompt,
      width: request.width,
      height: request.height,
      num_inference_steps: request.steps,
      guidance_scale: request.guidanceScale,
      num_images: request.numVariations,
      seed: request.seed,
    };
  }

  /**
   * Get placeholder response when generation fails
   */
  private getPlaceholderResponse(
    request: DiffusionGenerationRequest,
    timeMs: number
  ): DiffusionGenerationResponse {
    return {
      images: [{
        base64: '', // Empty placeholder
        seed: request.seed || Date.now(),
      }],
      metadata: {
        model: 'placeholder',
        prompt: request.prompt,
        steps: request.steps,
        guidanceScale: request.guidanceScale,
        loraAdapters: request.loraAdapters,
        timeMs,
      },
    };
  }

  // ========================================================================
  // PROFILE MANAGEMENT
  // ========================================================================

  /**
   * Get player's preference profile
   */
  private async getPlayerProfile(
    playerId: string,
    env: Env
  ): Promise<StyleAnalysisResult | null> {
    const result = await env.DB.prepare(
      'SELECT * FROM player_profiles WHERE player_id = ?'
    ).bind(playerId).first();

    if (!result) return null;

    return {
      playerId: result.player_id as string,
      timestamp: result.last_analyzed as number,
      styleSummary: result.style_summary as string,
      primaryStyles: JSON.parse(result.primary_styles as string || '[]'),
      secondaryStyles: JSON.parse(result.secondary_styles as string || '[]'),
      colorPalette: JSON.parse(result.color_palette as string || '{}'),
      moodDescription: result.mood_description as string,
      generationParams: {
        loraWeights: JSON.parse(result.lora_weights as string || '{}'),
        negativePrompts: [],
        qualityTags: [],
      },
      confidence: result.confidence as number,
      influencerAssets: [],
    };
  }

  /**
   * Get default LoRA weights for new players
   */
  private getDefaultWeights(): LoRAWeightsConfig {
    return {
      baseModel: 'stable-diffusion-3.5',
      adapterWeights: {
        [LoRAAdapter.HIGH_DETAIL]: 0.5,
        [LoRAAdapter.CLEAN]: 0.3,
      },
      usePersonalizedLoRA: false,
    };
  }

  // ========================================================================
  // FALLBACK GENERATION
  // ========================================================================

  /**
   * Generate with default settings when no profile exists
   */
  private async generateWithDefaults(
    params: {
      prompt: string;
      negativePrompt: string;
      width: number;
      height: number;
      variations: number;
    },
    env: Env
  ): Promise<GenerateWithPreferencesResponse> {
    const request: DiffusionGenerationRequest = {
      prompt: `${params.prompt}, high quality, game asset`,
      negativePrompt: `${params.negativePrompt}, low quality, blurry`,
      width: params.width,
      height: params.height,
      steps: 25,
      guidanceScale: 7.5,
      numVariations: params.variations,
      loraAdapters: [{
        name: 'high_detail',
        weight: 0.5,
      }],
    };

    const response = await this.callDiffusionModel(request, env);

    return {
      assets: response.images.map(img => ({
        url: img.url,
        data: img.base64,
        metadata: {
          id: `gen_${Date.now()}_${img.seed}`,
          category: AssetCategory.SPRITE,
          styleTags: [],
          colors: [],
          name: `Generated ${params.prompt.slice(0, 30)}`,
        },
      })),
      usedWeights: this.getDefaultWeights(),
      confidence: 0,
      timestamp: Date.now(),
    };
  }

  // ========================================================================
  // UTILITY FUNCTIONS
  // ========================================================================

  /**
   * Extract style tags from LoRA weights
   */
  private extractStyleTags(config: LoRAWeightsConfig): string[] {
    const tags: string[] = [];

    for (const [adapter, weight] of Object.entries(config.adapterWeights || {})) {
      if (weight > 0.5) {
        tags.push(adapter.replace(/_/g, ' ') as string);
      }
    }

    return tags.slice(0, 5);
  }

  /**
   * Extract color palette from profile
   */
  private extractColorPalette(profile: any): string[] {
    return profile.colorPalette?.dominant || [];
  }

  // ========================================================================
  // REAL-TIME ADJUSTMENT
  // ========================================================================

  /**
   * Adjust LoRA weights in real-time based on feedback
   *
   * Called when a player rejects/regenerates an output.
   * Slightly adjusts weights to avoid similar outputs.
   */
  async adjustWeightsFromFeedback(
    playerId: string,
    rejectedAssetId: string,
    env: Env
  ): Promise<LoRAWeightsConfig | null> {
    const profile = await this.getPlayerProfile(playerId, env);
    if (!profile) return null;

    // Get the asset's style tags
    const asset = await env.DB.prepare(
      'SELECT metadata FROM generated_assets WHERE id = ?'
    ).bind(rejectedAssetId).first();

    if (!asset) return null;

    const metadata = JSON.parse(asset.metadata as string);
    const rejectedStyles = new Set(metadata.styleTags || []);

    // Reduce weights for rejected styles
    const currentWeights = profile.generationParams.loraWeights;
    for (const style of rejectedStyles) {
      const adapter = this.styleToAdapterName(style);
      if (adapter && currentWeights.adapterWeights?.[adapter]) {
        currentWeights.adapterWeights[adapter] *= 0.8; // Reduce by 20%
      }
    }

    // Update profile
    await env.DB.prepare(
      'UPDATE player_profiles SET lora_weights = ? WHERE player_id = ?'
    ).bind(JSON.stringify(currentWeights), playerId).run();

    return currentWeights;
  }

  /**
   * Convert style tag to adapter name
   */
  private styleToAdapterName(style: string): string | null {
    // Simple mapping - in production, would use a lookup table
    const normalized = style.toLowerCase().replace(/ /g, '_').replace(/-/g, '_');
    const validAdapters = new Set([
      'pixel_art', 'low_poly', 'realistic', 'cartoon', 'anime',
      'watercolor', 'oil_painting', 'vector_art', 'voxel',
      'cyberpunk', 'fantasy', 'scifi', 'horror', 'industrial',
      'nature', 'urban', 'medieval', 'steampunk', 'retro',
      'gothic', 'minimalism', 'dark', 'light', 'neon',
      'pastel', 'monochrome', 'vibrant', 'muted',
    ]);

    return validAdapters.has(normalized) ? normalized : null;
  }

  // ========================================================================
  // BATCH GENERATION
  // ========================================================================

  /**
   * Generate multiple assets for a player
   * Used for pre-generating content based on preferences
   */
  async generateBatch(
    playerId: string,
    prompts: string[],
    env: Env
  ): Promise<GenerateWithPreferencesResponse[]> {
    const results: GenerateWithPreferencesResponse[] = [];

    for (const prompt of prompts) {
      const response = await this.generateWithPreferences(
        { playerId, prompt },
        env
      );
      results.push(response);
    }

    return results;
  }

  /**
   * Generate style preview for a player
   * Shows what their preferences look like
   */
  async generateStylePreview(
    playerId: string,
    env: Env
  ): Promise<GenerateWithPreferencesResponse> {
    const profile = await this.getPlayerProfile(playerId, env);

    if (!profile) {
      return this.generateWithDefaults(
        { prompt: 'game asset preview', negativePrompt: '', width: 512, height: 512, variations: 1 },
        env
      );
    }

    // Generate a preview based on their style summary
    const previewPrompt = `${profile.styleSummary}, game asset preview, showcase`;

    return this.generateWithPreferences(
      { playerId, prompt: previewPrompt, variations: 1 },
      env
    );
  }
}
