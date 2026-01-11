/**
 * Preference Analysis Layer
 *
 * LangGraph cyclic graph for periodic preference analysis.
 * Pulls top "Interest Vectors" from pgvector and uses VLM as "Critic"
 * to generate human-readable style summaries.
 *
 * This runs on a schedule (every 6 hours) and processes queued players.
 *
 * Analysis Pipeline:
 * 1. COLLECT: Pull top 50 interest vectors for player
 * 2. ANALYZE: Send asset samples to VLM for style analysis
 * 3. GENERATE: Create style summary and LoRA weight recommendations
 * 4. VALIDATE: Cross-check against player behavior
 * 5. APPLY: Update player profile with new preferences
 */

import type {
  Env,
  PlayerId,
  InterestVector,
  StyleAnalysisResult,
  LangGraphAnalysisState,
  StyleTag,
  LoRAWeightsConfig,
  LoRAAdapter,
  AssetMetadata,
} from './types.js';

// ============================================================================
// TYPES
// ============================================================================

/**
 * VLM analysis request
 */
interface VLMAnalysisRequest {
  /** Sample assets to analyze */
  assetSamples: Array<{
    assetId: string;
    weight: number;
    metadata: AssetMetadata;
    imageUrl?: string;
  }>;

  /** Player's aggregated style preferences */
  stylePreferences: Array<{ style: StyleTag; weight: number }>;

  /** Category preferences */
  categoryPreferences: Array<{ category: string; weight: number }>;

  /** Color preferences */
  colorPreferences: Array<{ color: string; weight: number }>;
}

/**
 * VLM analysis response
 */
interface VLMAnalysisResponse {
  /** Dominant style description */
  styleSummary: string;

  /** Primary styles with confidence */
  primaryStyles: Array<{ style: string; confidence: number }>;

  /** Secondary style influences */
  secondaryStyles: Array<{ style: string; confidence: number }>;

  /** Color palette summary */
  colorPalette: {
    dominant: string[];
    accent: string[];
    avoid: string[];
  };

  /** Mood description */
  moodDescription: string;

  /** Suggested LoRA weights */
  suggestedLoRAWeights: Record<string, number>;
}

// ============================================================================
// LANGGRAPH STATE MACHINE
// ============================================================================

/**
 * LangGraph-inspired cyclic analysis graph
 * Implements the COLLECT -> ANALYZE -> GENERATE -> VALIDATE -> APPLY cycle
 */
export class PreferenceAnalyzer {
  private maxInterestVectors: number;
  private vlmProvider: string;
  private vlmModel: string;

  constructor(env: Env) {
    this.maxInterestVectors = parseInt(env.MAX_INTEREST_VECTORS || '50');
    this.vlmProvider = env.VLM_PROVIDER || 'anthropic';
    this.vlmModel = env.VLM_MODEL || 'claude-3-7-sonnet-20250219';
  }

  // ========================================================================
  // MAIN ANALYSIS ORCHESTRATION
  // ========================================================================

  /**
   * Run complete analysis cycle for a player
   *
   * This implements the LangGraph cyclic pattern:
   * - Collects interest vectors
   * - Analyzes with VLM
   * - Generates style summary
   * - Validates against behavior
   * - Applies to profile
   */
  async analyzePlayerPreferences(
    playerId: PlayerId,
    env: Env
  ): Promise<StyleAnalysisResult | null> {
    // Initialize analysis state
    let state: LangGraphAnalysisState = {
      stage: 'collect',
      playerId,
      interestVectors: [],
      iterations: 0,
      timestamp: Date.now(),
    };

    // Run analysis cycle (max 3 iterations)
    const maxIterations = 3;

    while (state.iterations < maxIterations) {
      state.iterations++;

      try {
        switch (state.stage) {
          case 'collect':
            state = await this.collectStage(state, env);
            break;

          case 'analyze':
            state = await this.analyzeStage(state, env);
            break;

          case 'generate':
            state = await this.generateStage(state, env);
            break;

          case 'validate':
            state = await this.validateStage(state, env);
            break;

          case 'apply':
            state = await this.applyStage(state, env);
            return state.analysis || null; // Done!

          default:
            throw new Error(`Unknown stage: ${state.stage}`);
        }
      } catch (error) {
        state.error = error instanceof Error ? error.message : String(error);
        console.error(`Analysis error at stage ${state.stage}:`, error);

        // Store error and exit
        await this.storeAnalysisError(playerId, state, env);
        return null;
      }
    }

    // If we exited the loop without completing, return what we have
    return state.analysis || null;
  }

  // ========================================================================
  // STAGE 1: COLLECT
  // ========================================================================

  /**
   * Collect stage: Pull top interest vectors from database
   */
  private async collectStage(
    state: LangGraphAnalysisState,
    env: Env
  ): Promise<LangGraphAnalysisState> {
    // Get top interest vectors by absolute weight
    const result = await env.DB.prepare(`
      SELECT id, player_id, asset_id, weight, embedding,
             asset_metadata, interaction_count, first_interaction, last_interaction
      FROM interest_vectors
      WHERE player_id = ?
      ORDER BY ABS(weight) DESC, interaction_count DESC
      LIMIT ?
    `).bind(state.playerId, this.maxInterestVectors).all();

    // Convert to InterestVector type
    const interestVectors: InterestVector[] = (result.results || []).map((row: any) => ({
      id: row.id,
      playerId: row.player_id,
      assetId: row.asset_id,
      weight: row.weight,
      embedding: JSON.parse(row.embedding),
      assetMetadata: JSON.parse(row.asset_metadata),
      interactionCount: row.interaction_count,
      lastInteraction: row.last_interaction,
      firstInteraction: row.first_interaction,
    }));

    // Also get aggregated preferences for context
    const stylePrefs = await this.aggregateStylePreferences(state.playerId, env);
    const categoryPrefs = await this.aggregateCategoryPreferences(state.playerId, env);
    const colorPrefs = await this.aggregateColorPreferences(state.playerId, env);

    return {
      ...state,
      stage: 'analyze',
      interestVectors,
      // Store aggregated data for later stages
      analysis: {
        playerId: state.playerId,
        timestamp: Date.now(),
        styleSummary: '',
        primaryStyles: stylePrefs.slice(0, 3).map(s => ({ style: s.style, confidence: Math.min(1, Math.abs(s.weight) / 10) })),
        secondaryStyles: stylePrefs.slice(3, 8).map(s => ({ style: s.style, confidence: Math.min(1, Math.abs(s.weight) / 10) })),
        colorPalette: { dominant: [], accent: [], avoid: [] },
        moodDescription: '',
        generationParams: {
          loraWeights: this.getDefaultLoRAWeights(),
          negativePrompts: [],
          qualityTags: [],
        },
        confidence: this.calculateConfidence(interestVectors),
        influencerAssets: interestVectors.slice(0, 10).map(v => ({
          assetId: v.assetId,
          weight: v.weight,
        })),
      },
    };
  }

  // ========================================================================
  // STAGE 2: ANALYZE
  // ========================================================================

  /**
   * Analyze stage: Use VLM to interpret preferences
   *
   * Sends top-weighted assets to VLM for style analysis.
   * The VLM acts as a "Critic" to understand the aesthetic preferences.
   */
  private async analyzeStage(
    state: LangGraphAnalysisState,
    env: Env
  ): Promise<LangGraphAnalysisState> {
    // Prepare samples for VLM (top positive and negative)
    const topPositive = state.interestVectors
      .filter(v => v.weight > 0)
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 10);

    const topNegative = state.interestVectors
      .filter(v => v.weight < 0)
      .sort((a, b) => a.weight - b.weight)
      .slice(0, 5);

    const assetSamples = [
      ...topPositive.map(v => ({
        assetId: v.assetId,
        weight: v.weight,
        metadata: v.assetMetadata,
      })),
      ...topNegative.map(v => ({
        assetId: v.assetId,
        weight: v.weight,
        metadata: v.assetMetadata,
      })),
    ];

    // Get aggregated preferences
    const stylePreferences = await this.aggregateStylePreferences(state.playerId, env);
    const categoryPreferences = await this.aggregateCategoryPreferences(state.playerId, env);
    const colorPreferences = await this.aggregateColorPreferences(state.playerId, env);

    // Call VLM for analysis
    const vlmResponse = await this.callVLM({
      assetSamples,
      stylePreferences,
      categoryPreferences,
      colorPreferences,
    }, env);

    // Update state with VLM insights
    if (state.analysis) {
      state.analysis.styleSummary = vlmResponse.styleSummary;
      state.analysis.primaryStyles = vlmResponse.primaryStyles.map(s => ({
        style: s.style as StyleTag,
        confidence: s.confidence,
      }));
      state.analysis.secondaryStyles = vlmResponse.secondaryStyles.map(s => ({
        style: s.style as StyleTag,
        confidence: s.confidence,
      }));
      state.analysis.colorPalette = vlmResponse.colorPalette;
      state.analysis.moodDescription = vlmResponse.moodDescription;
    }

    return {
      ...state,
      stage: 'generate',
    };
  }

  // ========================================================================
  // STAGE 3: GENERATE
  // ========================================================================

  /**
   * Generate stage: Create LoRA weight recommendations
   *
   * Converts the VLM analysis into concrete generation parameters.
   * Maps style preferences to LoRA adapter weights.
   */
  private async generateStage(
    state: LangGraphAnalysisState,
    env: Env
  ): Promise<LangGraphAnalysisState> {
    if (!state.analysis) {
      throw new Error('No analysis data from previous stage');
    }

    // Generate LoRA weights from style analysis
    const loraWeights = this.mapStylesToLoRAWeights(state.analysis);

    // Generate negative prompts from disliked styles
    const negativePrompts = this.generateNegativePrompts(state);

    // Generate quality tags based on preferences
    const qualityTags = this.generateQualityTags(state);

    state.analysis.generationParams = {
      loraWeights,
      negativePrompts,
      qualityTags,
    };

    return {
      ...state,
      stage: 'validate',
    };
  }

  // ========================================================================
  // STAGE 4: VALIDATE
  // ========================================================================

  /**
   * Validate stage: Cross-check against actual behavior
   *
   * Validates that the generated preferences match observed behavior.
   * Uses a hold-out set of interactions to test predictions.
   */
  private async validateStage(
    state: LangGraphAnalysisState,
    env: Env
  ): Promise<LangGraphAnalysisState> {
    if (!state.analysis) {
      throw new Error('No analysis data to validate');
    }

    // Get recent interactions not in the training set
    const recentInteractions = await env.DB.prepare(`
      SELECT asset_id, weight
      FROM preference_events
      WHERE player_id = ? AND timestamp > ?
      ORDER BY timestamp DESC
      LIMIT 20
    `).bind(
      state.playerId,
      Date.now() - 24 * 60 * 60 * 1000 // Last 24 hours
    ).all();

    // Calculate validation score
    let correctPredictions = 0;
    let totalPredictions = 0;

    for (const row of recentInteractions.results || []) {
      const assetId = row.asset_id as string;
      const actualWeight = row.weight as number;

      // Get predicted preference for this asset style
      const predictedSign = this.predictPreferenceSign(assetId, state);
      const actualSign = actualWeight >= 0 ? 1 : -1;

      if (predictedSign === actualSign) {
        correctPredictions++;
      }
      totalPredictions++;
    }

    const validationScore = totalPredictions > 0 ? correctPredictions / totalPredictions : 0.5;

    // Update analysis confidence based on validation
    state.analysis.confidence = (state.analysis.confidence + validationScore) / 2;
    state.validationScore = validationScore;

    // If validation is poor, cycle back to analyze
    if (validationScore < 0.6 && state.iterations < 3) {
      return {
        ...state,
        stage: 'analyze',
      };
    }

    return {
      ...state,
      stage: 'apply',
    };
  }

  // ========================================================================
  // STAGE 5: APPLY
  // ========================================================================

  /**
   * Apply stage: Update player profile with new preferences
   */
  private async applyStage(
    state: LangGraphAnalysisState,
    env: Env
  ): Promise<LangGraphAnalysisState> {
    if (!state.analysis) {
      throw new Error('No analysis data to apply');
    }

    // Update player profile
    await env.DB.prepare(`
      INSERT OR REPLACE INTO player_profiles (
        player_id, style_summary, primary_styles, secondary_styles,
        color_palette, mood_description, lora_weights,
        confidence, last_updated, last_analyzed
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      state.playerId,
      state.analysis.styleSummary,
      JSON.stringify(state.analysis.primaryStyles),
      JSON.stringify(state.analysis.secondaryStyles),
      JSON.stringify(state.analysis.colorPalette),
      state.analysis.moodDescription,
      JSON.stringify(state.analysis.generationParams.loraWeights),
      state.analysis.confidence,
      Date.now(),
      Date.now()
    ).run();

    // Remove from analysis queue
    await env.DB.prepare(
      'DELETE FROM analysis_queue WHERE player_id = ?'
    ).bind(state.playerId).run();

    return state;
  }

  // ========================================================================
  // VLM INTEGRATION
  // ========================================================================

  /**
   * Call Vision Language Model for style analysis
   *
   * Supports:
   * - Anthropic Claude 3.7 Sonnet (default)
   * - OpenAI GPT-4o Vision
   * - Local models via NVIDIA NIM
   */
  private async callVLM(
    request: VLMAnalysisRequest,
    env: Env
  ): Promise<VLMAnalysisResponse> {
    // Build the analysis prompt
    const systemPrompt = this.buildVLMPrompt(request);

    try {
      if (this.vlmProvider === 'anthropic') {
        return await this.callAnthropicVLM(systemPrompt, request, env);
      } else if (this.vlmProvider === 'openai') {
        return await this.callOpenAIVLM(systemPrompt, request, env);
      } else if (this.vlmProvider === 'local') {
        return await this.callLocalVLM(systemPrompt, request, env);
      } else {
        throw new Error(`Unknown VLM provider: ${this.vlmProvider}`);
      }
    } catch (error) {
      console.error('VLM call failed, using fallback:', error);
      return this.getFallbackVLMResponse(request);
    }
  }

  /**
   * Build prompt for VLM analysis
   */
  private buildVLMPrompt(request: VLMAnalysisRequest): string {
    const topAssets = request.assetSamples.slice(0, 10);

    return `You are an aesthetic analysis AI. Analyze the following player preference data and generate a style profile.

**Top Liked Assets:**
${topAssets.filter(a => a.weight > 0).map(a => `
- Asset ID: ${a.assetId}
- Weight: ${a.weight}
- Category: ${a.metadata.category}
- Styles: ${a.metadata.styleTags.join(', ')}
- Colors: ${a.metadata.colors.join(', ')}
`).join('')}

**Top Disliked Assets:**
${topAssets.filter(a => a.weight < 0).map(a => `
- Asset ID: ${a.assetId}
- Weight: ${a.weight}
- Category: ${a.metadata.category}
- Styles: ${a.metadata.styleTags.join(', ')}
`).join('')}

**Aggregated Style Preferences:**
${request.stylePreferences.map(s => `- ${s.style}: ${s.weight}`).join('\n')}

**Category Preferences:**
${request.categoryPreferences.map(c => `- ${c.category}: ${c.weight}`).join('\n')}

**Color Preferences:**
${request.colorPreferences.map(c => `- ${c.color}: ${c.weight}`).join('\n')}

---
Respond with a JSON object in this exact format:
\`\`\`json
{
  "styleSummary": "A brief 1-2 sentence description of the player's aesthetic preferences",
  "primaryStyles": [{"style": "style_name", "confidence": 0.0-1.0}],
  "secondaryStyles": [{"style": "style_name", "confidence": 0.0-1.0}],
  "colorPalette": {
    "dominant": ["#hex1", "#hex2"],
    "accent": ["#hex1"],
    "avoid": ["#hex1"]
  },
  "moodDescription": "The overall mood/atmosphere the player prefers",
  "suggestedLoRAWeights": {
    "lora_name": 0.0-1.0
  }
}
\`\`\`

Available LoRA adapters: pixel_art, low_poly, realistic, cartoon, anime, watercolor, oil_painting, vector_art, voxel, cyberpunk, fantasy, scifi, horror, industrial, nature, urban, medieval, steampunk, retro, gothic, minimalism, dark, light, neon, pastel, monochrome, vibrant, muted, high_detail, clean, rough`;
  }

  /**
   * Call Anthropic Claude for vision analysis
   */
  private async callAnthropicVLM(
    prompt: string,
    request: VLMAnalysisRequest,
    env: Env
  ): Promise<VLMAnalysisResponse> {
    const apiKey = env.VLM_API_KEY;
    if (!apiKey) {
      throw new Error('VLM_API_KEY not configured');
    }

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: this.vlmModel,
        max_tokens: 2000,
        system: 'You are an aesthetic analysis AI. Always respond with valid JSON.',
        messages: [{
          role: 'user',
          content: prompt,
        }],
      }),
    });

    if (!response.ok) {
      throw new Error(`Anthropic API error: ${response.status}`);
    }

    const data = await response.json() as { content: Array<{ type: string; text: string }> };
    const text = data.content[0]?.text || '{}';

    // Extract JSON from response
    const jsonMatch = text.match(/```json\n([\s\S]*?)\n```/) || text.match(/\{[\s\S]*\}/);
    const jsonStr = jsonMatch ? jsonMatch[1] || jsonMatch[0] : text;

    return JSON.parse(jsonStr) as VLMAnalysisResponse;
  }

  /**
   * Call OpenAI GPT-4o for vision analysis
   */
  private async callOpenAIVLM(
    prompt: string,
    request: VLMAnalysisRequest,
    env: Env
  ): Promise<VLMAnalysisResponse> {
    const apiKey = env.VLM_API_KEY;
    if (!apiKey) {
      throw new Error('VLM_API_KEY not configured');
    }

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: this.vlmModel,
        messages: [{
          role: 'system',
          content: 'You are an aesthetic analysis AI. Always respond with valid JSON.',
        }, {
          role: 'user',
          content: prompt,
        }],
        response_format: { type: 'json_object' },
      }),
    });

    if (!response.ok) {
      throw new Error(`OpenAI API error: ${response.status}`);
    }

    const data = await response.json();
    return JSON.parse(data.choices[0]?.message?.content || '{}') as VLMAnalysisResponse;
  }

  /**
   * Call local VLM via NVIDIA NIM
   */
  private async callLocalVLM(
    prompt: string,
    request: VLMAnalysisRequest,
    env: Env
  ): Promise<VLMAnalysisResponse> {
    const nimEndpoint = env.NIM_ENDPOINT || 'http://localhost:8000';

    const response = await fetch(`${nimEndpoint}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: this.vlmModel,
        messages: [{
          role: 'system',
          content: 'You are an aesthetic analysis AI. Always respond with valid JSON.',
        }, {
          role: 'user',
          content: prompt,
        }],
        response_format: { type: 'json_object' },
      }),
    });

    if (!response.ok) {
      throw new Error(`NIM error: ${response.status}`);
    }

    const data = await response.json();
    return JSON.parse(data.choices[0]?.message?.content || '{}') as VLMAnalysisResponse;
  }

  /**
   * Fallback VLM response when API calls fail
   */
  private getFallbackVLMResponse(request: VLMAnalysisRequest): VLMAnalysisResponse {
    // Use aggregated preferences to generate a basic response
    const topStyles = request.stylePreferences.slice(0, 3);
    const topColors = request.colorPreferences.slice(0, 5);

    return {
      styleSummary: `Prefers ${topStyles.map(s => s.style).join(', ')} style`,
      primaryStyles: topStyles.map(s => ({ style: s.style, confidence: 0.7 })),
      secondaryStyles: request.stylePreferences.slice(3, 6).map(s => ({ style: s.style, confidence: 0.5 })),
      colorPalette: {
        dominant: topColors.slice(0, 3).map(c => c.color),
        accent: topColors.slice(3, 5).map(c => c.color),
        avoid: [],
      },
      moodDescription: 'Balanced aesthetic preferences',
      suggestedLoRAWeights: this.extractLoRAWeightsFromStyles(topStyles.map(s => s.style)),
    };
  }

  // ========================================================================
  // HELPER FUNCTIONS
  // ========================================================================

  /**
   * Aggregate style preferences from interest vectors
   */
  private async aggregateStylePreferences(
    playerId: string,
    env: Env
  ): Promise<Array<{ style: StyleTag; weight: number }>> {
    const result = await env.DB.prepare(`
      SELECT asset_metadata, weight
      FROM interest_vectors
      WHERE player_id = ?
    `).bind(playerId).all();

    const styleMap = new Map<StyleTag, number>();

    for (const row of result.results || []) {
      const metadata = JSON.parse(row.asset_metadata as string) as AssetMetadata;
      const weight = row.weight as number;

      for (const style of metadata.styleTags) {
        styleMap.set(style, (styleMap.get(style) || 0) + weight);
      }
    }

    return Array.from(styleMap.entries())
      .map(([style, weight]) => ({ style, weight }))
      .sort((a, b) => b.weight - a.weight);
  }

  /**
   * Aggregate category preferences
   */
  private async aggregateCategoryPreferences(
    playerId: string,
    env: Env
  ): Promise<Array<{ category: string; weight: number }>> {
    const result = await env.DB.prepare(`
      SELECT asset_metadata, weight
      FROM interest_vectors
      WHERE player_id = ?
    `).bind(playerId).all();

    const categoryMap = new Map<string, number>();

    for (const row of result.results || []) {
      const metadata = JSON.parse(row.asset_metadata as string) as AssetMetadata;
      const weight = row.weight as number;
      categoryMap.set(metadata.category, (categoryMap.get(metadata.category) || 0) + weight);
    }

    return Array.from(categoryMap.entries())
      .map(([category, weight]) => ({ category, weight }))
      .sort((a, b) => b.weight - a.weight);
  }

  /**
   * Aggregate color preferences
   */
  private async aggregateColorPreferences(
    playerId: string,
    env: Env
  ): Promise<Array<{ color: string; weight: number }>> {
    const result = await env.DB.prepare(`
      SELECT asset_metadata, weight
      FROM interest_vectors
      WHERE player_id = ?
    `).bind(playerId).all();

    const colorMap = new Map<string, number>();

    for (const row of result.results || []) {
      const metadata = JSON.parse(row.asset_metadata as string) as AssetMetadata;
      const weight = row.weight as number;

      for (const color of metadata.colors) {
        colorMap.set(color, (colorMap.get(color) || 0) + weight);
      }
    }

    return Array.from(colorMap.entries())
      .map(([color, weight]) => ({ color, weight }))
      .sort((a, b) => b.weight - a.weight);
  }

  /**
   * Map style tags to LoRA weights
   */
  private mapStylesToLoRAWeights(analysis: StyleAnalysisResult): LoRAWeightsConfig {
    const weights: Partial<Record<LoRAAdapter, number>> = {};

    // Map primary styles to LoRA weights
    for (const style of analysis.primaryStyles) {
      const adapter = this.styleToLoRAAdapter(style.style);
      if (adapter) {
        weights[adapter] = Math.min(1.0, style.confidence * 1.2);
      }
    }

    // Map secondary styles with lower weight
    for (const style of analysis.secondaryStyles) {
      const adapter = this.styleToLoRAAdapter(style.style);
      if (adapter && !weights[adapter]) {
        weights[adapter] = Math.min(0.7, style.confidence * 0.8);
      }
    }

    // Add color/mood adapters
    if (analysis.colorPalette.dominant.some(c => c.startsWith('#0'))) {
      weights[LoRAAdapter.DARK] = 0.6;
    }
    if (analysis.moodDescription.toLowerCase().includes('neon')) {
      weights[LoRAAdapter.NEON] = 0.7;
    }

    return {
      baseModel: 'stable-diffusion-3.5',
      adapterWeights: weights,
      usePersonalizedLoRA: false, // Will be updated if personalized LoRA exists
    };
  }

  /**
   * Convert style tag to LoRA adapter
   */
  private styleToLoRAAdapter(style: StyleTag): LoRAAdapter | null {
    const mapping: Record<StyleTag, LoRAAdapter | null> = {
      [StyleTag.PIXEL_ART]: LoRAAdapter.PIXEL_ART,
      [StyleTag.LOW_POLY]: LoRAAdapter.LOW_POLY,
      [StyleTag.REALISTIC]: LoRAAdapter.REALISTIC,
      [StyleTag.CARTOON]: LoRAAdapter.CARTOON,
      [StyleTag.ANIME]: LoRAAdapter.ANIME,
      [StyleTag.WATERCOLOR]: LoRAAdapter.WATERCOLOR,
      [StyleTag.OIL_PAINTING]: LoRAAdapter.OIL_PAINTING,
      [StyleTag.VECTOR]: LoRAAdapter.VECTOR_ART,
      [StyleTag.VOXEL]: LoRAAdapter.VOXEL,
      [StyleTag.CYBERPUNK]: LoRAAdapter.CYBERPUNK,
      [StyleTag.FANTASY]: LoRAAdapter.FANTASY,
      [StyleTag.SCIFI]: LoRAAdapter.SCIFI,
      [StyleTag.HORROR]: LoRAAdapter.HORROR,
      [StyleTag.INDUSTRIAL]: LoRAAdapter.INDUSTRIAL,
      [StyleTag.NATURE]: LoRAAdapter.NATURE,
      [StyleTag.URBAN]: LoRAAdapter.URBAN,
      [StyleTag.MEDIEVAL]: LoRAAdapter.MEDIEVAL,
      [StyleTag.STEAMPUNK]: LoRAAdapter.STEAMPUNK,
      [StyleTag.RETRO]: LoRAAdapter.RETRO,
      [StyleTag.GOTHIC]: LoRAAdapter.GOTHIC,
      [StyleTag.MINIMALISM]: LoRAAdapter.MINIMALISM,
      [StyleTag.DARK]: LoRAAdapter.DARK,
      [StyleTag.LIGHT]: LoRAAdapter.LIGHT,
      [StyleTag.NEON]: LoRAAdapter.NEON,
      [StyleTag.PASTEL]: LoRAAdapter.PASTEL,
      [StyleTag.MONOCHROME]: LoRAAdapter.MONOCHROME,
      [StyleTag.VIBRANT]: LoRAAdapter.VIBRANT,
      [StyleTag.MUTED]: LoRAAdapter.MUTED,
    };
    return mapping[style] || null;
  }

  /**
   * Extract LoRA weights from style list
   */
  private extractLoRAWeightsFromStyles(styles: StyleTag[]): Record<string, number> {
    const weights: Record<string, number> = {};
    for (const style of styles) {
      const adapter = this.styleToLoRAAdapter(style);
      if (adapter) {
        weights[adapter] = 0.7;
      }
    }
    return weights;
  }

  /**
   * Generate negative prompts from disliked assets
   */
  private generateNegativePrompts(state: LangGraphAnalysisState): string[] {
    const dislikedStyles = state.interestVectors
      .filter(v => v.weight < -2)
      .flatMap(v => v.assetMetadata.styleTags);

    const negativePrompts: string[] = [];

    for (const style of [...new Set(dislikedStyles)]) {
      negativePrompts.push(`not ${style.replace(/_/g, ' ')}`);
      negativePrompts.push(`avoiding ${style.replace(/_/g, ' ')} style`);
    }

    return negativePrompts.slice(0, 10);
  }

  /**
   * Generate quality tags based on preferences
   */
  private generateQualityTags(state: LangGraphAnalysisState): string[] {
    const tags: string[] = ['high quality', 'detailed'];

    if (state.interestVectors.some(v => v.assetMetadata.styleTags.includes(StyleTag.REALISTIC))) {
      tags.push('photorealistic', 'sharp focus');
    } else if (state.interestVectors.some(v => v.assetMetadata.styleTags.includes(StyleTag.PIXEL_ART))) {
      tags.push('pixel art perfect', 'clean pixel art');
    } else if (state.interestVectors.some(v => v.assetMetadata.styleTags.includes(StyleTag.MINIMALISM))) {
      tags.push('clean', 'minimalist', 'simple');
    }

    return tags;
  }

  /**
   * Calculate confidence score from interest vectors
   */
  private calculateConfidence(vectors: InterestVector[]): number {
    if (vectors.length === 0) return 0;

    // More vectors and more interactions = higher confidence
    const totalInteractions = vectors.reduce((sum, v) => sum + v.interactionCount, 0);
    const avgWeight = Math.abs(vectors.reduce((sum, v) => sum + v.weight, 0) / vectors.length);

    return Math.min(1, (vectors.length / 50) * 0.5 + (totalInteractions / 500) * 0.3 + avgWeight * 0.2);
  }

  /**
   * Predict preference sign for an asset
   */
  private predictPreferenceSign(assetId: string, state: LangGraphAnalysisState): number {
    if (!state.analysis) return 0;

    // Simple prediction: check if asset styles match primary styles
    const vector = state.interestVectors.find(v => v.assetId === assetId);
    if (!vector) return 0;

    const assetStyles = new Set(vector.assetMetadata.styleTags);
    const primaryStyles = new Set(state.analysis.primaryStyles.map(s => s.style));

    // Check for style overlap
    const hasPositiveStyle = vector.assetMetadata.styleTags.some(s =>
      state.analysis?.primaryStyles.some(ps => ps.style === s && ps.confidence > 0.7)
    );

    return hasPositiveStyle ? 1 : -1;
  }

  /**
   * Get default LoRA weights
   */
  private getDefaultLoRAWeights(): LoRAWeightsConfig {
    return {
      baseModel: 'stable-diffusion-3.5',
      adapterWeights: {
        [LoRAAdapter.HIGH_DETAIL]: 0.5,
        [LoRAAdapter.CLEAN]: 0.3,
      },
      usePersonalizedLoRA: false,
    };
  }

  /**
   * Store analysis error
   */
  private async storeAnalysisError(
    playerId: string,
    state: LangGraphAnalysisState,
    env: Env
  ): Promise<void> {
    await env.DB.prepare(`
      INSERT INTO analysis_errors (player_id, stage, error, iterations, timestamp)
      VALUES (?, ?, ?, ?, ?)
    `).bind(playerId, state.stage, state.error, state.iterations, Date.now()).run();
  }

  // ========================================================================
  // BATCH PROCESSING
  // ========================================================================

  /**
   * Process all queued analyses
   * Called by scheduled cron job
   */
  async processAnalysisQueue(env: Env): Promise<{
    processed: number;
    succeeded: number;
    failed: number;
  }> {
    // Get pending analyses
    const queue = await env.DB.prepare(`
      SELECT player_id FROM analysis_queue
      WHERE status = 'pending'
      ORDER BY queued_at ASC
      LIMIT 100
    `).all();

    let succeeded = 0;
    let failed = 0;

    for (const row of queue.results || []) {
      const playerId = row.player_id as string;

      // Mark as processing
      await env.DB.prepare(
        'UPDATE analysis_queue SET status = ? WHERE player_id = ?'
      ).bind('processing', playerId).run();

      try {
        const result = await this.analyzePlayerPreferences(playerId, env);
        if (result) {
          succeeded++;
        } else {
          failed++;
        }
      } catch (error) {
        console.error(`Failed to analyze player ${playerId}:`, error);
        failed++;

        // Mark as failed
        await env.DB.prepare(
          'UPDATE analysis_queue SET status = ? WHERE player_id = ?'
        ).bind('failed', playerId).run();
      }
    }

    return {
      processed: queue.results?.length || 0,
      succeeded,
      failed,
    };
  }
}
