/**
 * si-asset-generator - Backend Service
 *
 * Backend service for handling asset generation requests.
 * Integrates with AI providers and manages the generation pipeline.
 */

import { injectable, inject } from '@theia/core/shared/inversify';
import { MessageService } from '@theia/core/lib/common/message-service';
import { WebSocketConnection, WebSocketChannel } from '@theia/core/lib/browser';
import {
  AssetWorkflow,
  GenerationRequest,
  GenerationResult,
  GeneratedAsset,
  AssetType,
  AssetFormat,
  VibeCodingRequest,
  VibeCodingResponse,
  AIModel,
  ModelProvider,
  ModelCapability,
} from '../common';

/**
 * Supported AI Models for asset generation
 */
const SUPPORTED_MODELS: AIModel[] = [
  {
    id: 'sdxl_base_1.0',
    name: 'SDXL Base 1.0',
    provider: ModelProvider.STABILITY_AI,
    assetTypes: [AssetType.SPRITE_PIXEL, AssetType.SPRITE_ISOMETRIC, AssetType.TEXTURE],
    capabilities: [ModelCapability.TEXT_TO_IMAGE, ModelCapability.IMAGE_TO_IMAGE],
    costPerGeneration: 0.002,
    maxResolution: { width: 1024, height: 1024 },
  },
  {
    id: 'sd_1.5',
    name: 'Stable Diffusion 1.5',
    provider: ModelProvider.STABILITY_AI,
    assetTypes: [AssetType.SPRITE_PIXEL, AssetType.TEXTURE],
    capabilities: [ModelCapability.TEXT_TO_IMAGE, ModelCapability.INPAINTING],
    costPerGeneration: 0.001,
    maxResolution: { width: 512, height: 512 },
  },
  {
    id: 'triposr',
    name: 'TripoSR',
    provider: ModelProvider.REPLICATE,
    assetTypes: [AssetType.MODEL_3D, AssetType.MODEL_LOW_POLY],
    capabilities: [ModelCapability.IMAGE_TO_3D],
    costPerGeneration: 0.01,
  },
  {
    id: 'shap-e',
    name: 'Shap-E',
    provider: ModelProvider.HUGGING_FACE,
    assetTypes: [AssetType.MODEL_3D, AssetType.MODEL_VOXEL],
    capabilities: [ModelCapability.TEXT_TO_3D],
    costPerGeneration: 0.008,
  },
  {
    id: 'audio_ldm',
    name: 'AudioLDM',
    provider: ModelProvider.HUGGING_FACE,
    assetTypes: [AssetType.AUDIO_SFX, AssetType.AUDIO_AMBIENT],
    capabilities: [ModelCapability.TEXT_TO_AUDIO],
    costPerGeneration: 0.001,
  },
  {
    id: 'bark',
    name: 'Bark',
    provider: ModelProvider.HUGGING_FACE,
    assetTypes: [AssetType.AUDIO_SFX, AssetType.AUDIO_MUSIC],
    capabilities: [ModelCapability.TEXT_TO_AUDIO],
    costPerGeneration: 0.002,
  },
];

/**
 * Backend service for asset generation
 */
@injectable()
export class AssetGeneratorBackendService {
  @inject(MessageService)
  protected readonly messageService!: MessageService;

  private activeGenerations = new Map<string, AbortController>();

  /**
   * Get available AI models
   */
  getAvailableModels(): AIModel[] {
    return SUPPORTED_MODELS;
  }

  /**
   * Get models for asset type
   */
  getModelsForAssetType(assetType: AssetType): AIModel[] {
    return SUPPORTED_MODELS.filter(m => m.assetTypes.includes(assetType));
  }

  /**
   * Execute generation request
   */
  async generate(request: GenerationRequest): Promise<GenerationResult> {
    const requestId = `gen_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const abortController = new AbortController();
    this.activeGenerations.set(requestId, abortController);

    const startTime = Date.now();
    const assets: GeneratedAsset[] = [];
    const errors: any[] = [];

    try {
      // Validate workflow
      const validation = this.validateWorkflow(request.workflow);
      if (!validation.valid) {
        throw new Error(`Invalid workflow: ${validation.errors.join(', ')}`);
      }

      // Extract prompt from workflow
      const promptNode = request.workflow.nodes.find(n => n.type === 'prompt');
      const prompt = promptNode?.values['text'] as string || '';

      // Extract model selection
      const modelNode = request.workflow.nodes.find(n => n.type === 'model_select');
      const modelId = modelNode?.values['model'] as string || 'sdxl_base_1.0';

      // Get model config
      const model = SUPPORTED_MODELS.find(m => m.id === modelId) || SUPPORTED_MODELS[0];

      // Generate variations
      const variations = request.variations || 1;

      for (let i = 0; i < variations; i++) {
        if (abortController.signal.aborted) {
          throw new Error('Generation cancelled');
        }

        const asset = await this.generateAsset(prompt, request.workflow.assetType, model, i);
        assets.push(asset);
      }

      // Save to project if requested
      if (request.autoSave && request.outputPath) {
        for (const asset of assets) {
          await this.saveAsset(asset, request.outputPath);
        }
      }

      const duration = Date.now() - startTime;
      const cost = assets.length * model.costPerGeneration;

      return {
        id: requestId,
        success: true,
        assets,
        duration,
        cost,
      };

    } catch (error) {
      return {
        id: requestId,
        success: false,
        assets: [],
        duration: Date.now() - startTime,
        cost: 0,
        errors: [{
          nodeId: 'workflow',
          message: error instanceof Error ? error.message : 'Unknown error',
        }],
      };
    } finally {
      this.activeGenerations.delete(requestId);
    }
  }

  /**
   * Cancel active generation
   */
  cancelGeneration(requestId: string): void {
    const controller = this.activeGenerations.get(requestId);
    if (controller) {
      controller.abort();
      this.activeGenerations.delete(requestId);
    }
  }

  /**
   * Process vibe coding request
   */
  async processVibeRequest(request: VibeCodingRequest): Promise<VibeCodingResponse> {
    // This would integrate with OpenHands agent
    // For now, return a mock response

    const { prompt, assetType = AssetType.SPRITE_PIXEL } = request;

    // Simulate AI processing
    await new Promise(resolve => setTimeout(resolve, 1500));

    // Build workflow from prompt
    const workflow = this.buildWorkflowFromPrompt(prompt, assetType);

    return {
      workflow,
      explanation: `I've created a ${assetType} generation workflow based on your description. The workflow includes a prompt node with your description, appropriate model selection, and output preview.`,
      estimatedCost: 0.002,
      alternatives: [],
      warnings: [],
    };
  }

  /**
   * Generate single asset
   */
  private async generateAsset(
    prompt: string,
    assetType: AssetType,
    model: AIModel,
    index: number
  ): Promise<GeneratedAsset> {
    // Simulate generation delay
    const delay = 2000 + Math.random() * 3000;
    await new Promise(resolve => setTimeout(resolve, delay));

    // Create mock preview
    const preview = this.createMockPreview(assetType, index);

    return {
      id: `asset_${Date.now()}_${index}`,
      type: assetType,
      format: this.getFormatForAssetType(assetType),
      url: preview,
      preview,
      metadata: {
        name: `asset_${Date.now()}_${index}`,
        parameters: {
          prompt,
          model: model.id,
        },
        model: model.id,
        createdAt: Date.now(),
        tags: [assetType],
      },
    };
  }

  /**
   * Save asset to file system
   */
  private async saveAsset(asset: GeneratedAsset, outputPath: string): Promise<void> {
    // Implementation would save to the actual file system
    // For now, just log
    console.log(`Saving asset ${asset.id} to ${outputPath}`);
  }

  /**
   * Validate workflow
   */
  private validateWorkflow(workflow: AssetWorkflow): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (workflow.nodes.length === 0) {
      errors.push('Workflow must have at least one node');
    }

    const hasPrompt = workflow.nodes.some(n => n.type === 'prompt');
    if (!hasPrompt) {
      errors.push('Workflow must have a prompt node');
    }

    const hasOutput = workflow.nodes.some(n => n.type === 'output_preview' || n.type === 'output_save');
    if (!hasOutput) {
      errors.push('Workflow must have an output node');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * Build workflow from natural language prompt
   */
  private buildWorkflowFromPrompt(prompt: string, assetType: AssetType): AssetWorkflow {
    // This would use AI to intelligently build the workflow
    // For now, return a basic workflow

    return {
      id: `workflow_${Date.now()}`,
      name: `Vibe: ${prompt.substring(0, 30)}...`,
      description: `Auto-generated from: ${prompt}`,
      assetType,
      nodes: [
        {
          id: 'node_prompt',
          type: 'prompt',
          position: { x: 50, y: 100 },
          values: { text: prompt, strength: 1.0 },
          status: 'idle',
          inputs: [],
          outputs: [],
        },
        {
          id: 'node_model',
          type: 'model_select',
          position: { x: 50, y: 250 },
          values: { model: 'sdxl_base_1.0', vae: 'default' },
          status: 'idle',
          inputs: [],
          outputs: [],
        },
        {
          id: 'node_steps',
          type: 'steps',
          position: { x: 400, y: 100 },
          values: { steps: 20 },
          status: 'idle',
          inputs: [],
          outputs: [],
        },
        {
          id: 'node_output',
          type: 'output_preview',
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
        tags: ['vibe-generated', assetType],
        template: false,
        version: '1.0.0',
      },
    };
  }

  /**
   * Get format for asset type
   */
  private getFormatForAssetType(assetType: AssetType): AssetFormat {
    switch (assetType) {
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
      default:
        return AssetFormat.PNG;
    }
  }

  /**
   * Create mock preview data URL
   */
  private createMockPreview(assetType: AssetType, index: number): string {
    // Create a simple SVG placeholder
    const colors = ['#3b82f6', '#22c55e', '#f59e0b', '#ef4444', '#8b5cf6'];
    const color = colors[index % colors.length];

    const svg = `
      <svg width="256" height="256" xmlns="http://www.w3.org/2000/svg">
        <rect width="100%" height="100%" fill="#1e1e1e"/>
        <rect x="32" y="32" width="192" height="192" fill="${color}" opacity="0.3"/>
        <text x="50%" y="50%" font-family="sans-serif" font-size="14" fill="white" text-anchor="middle" dy=".3em">
          ${assetType}
        </text>
      </svg>
    `;

    return `data:image/svg+xml;base64,${btoa(svg)}`;
  }
}
