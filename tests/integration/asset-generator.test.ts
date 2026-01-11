/**
 * Integration Tests: Asset Generator Extension
 *
 * Tests the AI-powered asset generation system for Theia IDE,
 * including vibe coding, node graphs, and template workflows.
 *
 * @testsuite Asset Generator
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  createMockEnv,
  generateStudentId,
  assertInRange,
  measureTime,
} from '@helpers/fixtures';

// ============================================================================
// Types for Asset Generator
// ============================================================================

type AssetType = 'image' | '3d' | 'audio' | 'shader' | 'script';
type AssetQuality = 'low' | 'medium' | 'high';
type AssetFormat = 'png' | 'jpg' | 'glb' | 'gltf' | 'wav' | 'mp3' | 'gdshader' | 'gdscript';

interface GeneratorNode {
  id: string;
  type: 'generator' | 'processor' | 'combiner' | 'exporter';
  name: string;
  config: Record<string, unknown>;
  inputs: string[];
  outputs: string[];
}

interface AssetTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  nodes: GeneratorNode[];
  startNodeId: string;
  preview?: string;
}

interface GenerationRequest {
  type: AssetType;
  prompt: string;
  format: AssetFormat;
  quality: AssetQuality;
  style?: string;
  dimensions?: { width: number; height: number };
  options?: Record<string, unknown>;
}

interface GenerationResponse {
  assetId: string;
  url: string;
  type: AssetType;
  format: AssetFormat;
  size: number;
  metadata: {
    prompt: string;
    quality: AssetQuality;
    style?: string;
    generatedAt: number;
  };
}

// ============================================================================
// Mock Asset Generator Service
// ============================================================================

class MockAssetGeneratorService {
  private templates = new Map<string, AssetTemplate>();
  private assets = new Map<string, GenerationResponse>();
  private nodeRegistry = new Map<string, GeneratorNode>();
  private generationCount = 0;

  constructor() {
    this.initializeTemplates();
    this.initializeNodeRegistry();
  }

  private initializeTemplates(): void {
    const templates: AssetTemplate[] = [
      {
        id: 'sprite_character',
        name: 'Character Sprite',
        description: 'Generate 2D character sprite',
        category: '2d',
        nodes: [
          {
            id: 'prompt_enhance',
            type: 'processor',
            name: 'Enhance Prompt',
            config: { enhancement: 'detailed' },
            inputs: [],
            outputs: ['generate'],
          },
          {
            id: 'generate',
            type: 'generator',
            name: 'Generate Sprite',
            config: { model: 'sdxl' },
            inputs: ['prompt_enhance'],
            outputs: ['export'],
          },
          {
            id: 'export',
            type: 'exporter',
            name: 'Export PNG',
            config: { format: 'png' },
            inputs: ['generate'],
            outputs: [],
          },
        ],
        startNodeId: 'prompt_enhance',
      },
      {
        id: '3d_prop',
        name: '3D Prop',
        description: 'Generate 3D game prop',
        category: '3d',
        nodes: [
          {
            id: 'generate_3d',
            type: 'generator',
            name: 'Generate 3D Model',
            config: { model: 'triposr' },
            inputs: [],
            outputs: ['optimize'],
          },
          {
            id: 'optimize',
            type: 'processor',
            name: 'Optimize Mesh',
            config: { targetPolyCount: 5000 },
            inputs: ['generate_3d'],
            outputs: ['export'],
          },
          {
            id: 'export',
            type: 'exporter',
            name: 'Export GLB',
            config: { format: 'glb' },
            inputs: ['optimize'],
            outputs: [],
          },
        ],
        startNodeId: 'generate_3d',
      },
      {
        id: 'vibe_coding',
        name: 'Vibe Coding',
        description: 'Generate code from natural language',
        category: 'code',
        nodes: [
          {
            id: 'parse_intent',
            type: 'processor',
            name: 'Parse Intent',
            config: {},
            inputs: [],
            outputs: ['generate_code'],
          },
          {
            id: 'generate_code',
            type: 'generator',
            name: 'Generate Code',
            config: { language: 'gdscript' },
            inputs: ['parse_intent'],
            outputs: ['format'],
          },
          {
            id: 'format',
            type: 'processor',
            name: 'Format Code',
            config: { formatter: 'prettier' },
            inputs: ['generate_code'],
            outputs: ['validate'],
          },
          {
            id: 'validate',
            type: 'processor',
            name: 'Validate Syntax',
            config: {},
            inputs: ['format'],
            outputs: [],
          },
        ],
        startNodeId: 'parse_intent',
      },
    ];

    for (const template of templates) {
      this.templates.set(template.id, template);
    }
  }

  private initializeNodeRegistry(): void {
    const nodes: GeneratorNode[] = [
      {
        id: 'text_to_image',
        type: 'generator',
        name: 'Text to Image',
        config: { model: 'sdxl' },
        inputs: ['prompt'],
        outputs: ['image'],
      },
      {
        id: 'image_upscale',
        type: 'processor',
        name: 'Upscale Image',
        config: { factor: 2 },
        inputs: ['image'],
        outputs: ['image'],
      },
      {
        id: 'image_to_3d',
        type: 'generator',
        name: 'Image to 3D',
        config: { model: 'triposr' },
        inputs: ['image'],
        outputs: ['mesh'],
      },
      {
        id: 'mesh_optimize',
        type: 'processor',
        name: 'Optimize Mesh',
        config: { targetPolyCount: 5000 },
        inputs: ['mesh'],
        outputs: ['mesh'],
      },
      {
        id: 'texture_generate',
        type: 'generator',
        name: 'Generate Texture',
        config: { model: 'sdxl' },
        inputs: ['prompt'],
        outputs: ['texture'],
      },
      {
        id: 'shader_generate',
        type: 'generator',
        name: 'Generate Shader',
        config: { type: 'gdshader' },
        inputs: ['prompt', 'texture'],
        outputs: ['shader'],
      },
      {
        id: 'code_generate',
        type: 'generator',
        name: 'Generate Code',
        config: { language: 'gdscript' },
        inputs: ['prompt'],
        outputs: ['code'],
      },
    ];

    for (const node of nodes) {
      this.nodeRegistry.set(node.id, node);
    }
  }

  // Template Management
  getTemplate(id: string): AssetTemplate | undefined {
    return this.templates.get(id);
  }

  getTemplates(category?: string): AssetTemplate[] {
    const templates = Array.from(this.templates.values());
    if (category) {
      return templates.filter(t => t.category === category);
    }
    return templates;
  }

  // Node Registry
  getNode(id: string): GeneratorNode | undefined {
    return this.nodeRegistry.get(id);
  }

  getNodes(type?: string): GeneratorNode[] {
    const nodes = Array.from(this.nodeRegistry.values());
    if (type) {
      return nodes.filter(n => n.type === type);
    }
    return nodes;
  }

  // Asset Generation
  async generateAsset(request: GenerationRequest): Promise<GenerationResponse> {
    this.generationCount++;

    const assetId = `asset_${Date.now()}_${this.generationCount}`;

    // Simulate generation time based on quality
    const delay = { low: 100, medium: 500, high: 2000 }[request.quality];
    await new Promise(resolve => setTimeout(resolve, delay));

    // Calculate size
    const sizeMultiplier = { low: 0.5, medium: 1, high: 2 }[request.quality];
    const size = Math.floor(1024 * 100 * sizeMultiplier);

    const response: GenerationResponse = {
      assetId,
      url: `r2://assets/${assetId}.${request.format}`,
      type: request.type,
      format: request.format,
      size,
      metadata: {
        prompt: request.prompt,
        quality: request.quality,
        style: request.style,
        generatedAt: Date.now(),
      },
    };

    this.assets.set(assetId, response);
    return response;
  }

  // Workflow Execution
  async executeTemplate(templateId: string, params: Record<string, unknown>): Promise<GenerationResponse[]> {
    const template = this.templates.get(templateId);
    if (!template) {
      throw new Error(`Template not found: ${templateId}`);
    }

    const results: GenerationResponse[] = [];

    // Execute the workflow starting from start node
    let currentNodeId = template.startNodeId;
    const visited = new Set<string>();
    const maxIterations = 100;
    let iterations = 0;

    while (currentNodeId && iterations < maxIterations) {
      if (visited.has(currentNodeId)) {
        break; // Prevent cycles
      }
      visited.add(currentNodeId);

      const node = template.nodes.find(n => n.id === currentNodeId);
      if (!node) break;

      // Execute node based on type
      if (node.type === 'generator') {
        const request: GenerationRequest = {
          type: this.inferAssetType(node),
          prompt: params.prompt as string || 'Default prompt',
          format: this.inferFormat(node, params),
          quality: params.quality as AssetQuality || 'medium',
        };

        const result = await this.executeGeneratorNode(node, request);
        results.push(result);
      }

      // Move to next node
      currentNodeId = node.outputs[0] || '';
      iterations++;
    }

    return results;
  }

  private inferAssetType(node: GeneratorNode): AssetType {
    if (node.name.includes('Sprite') || node.name.includes('Image')) {
      return 'image';
    } else if (node.name.includes('3D') || node.name.includes('Mesh')) {
      return '3d';
    } else if (node.name.includes('Code') || node.name.includes('Script')) {
      return 'script';
    } else if (node.name.includes('Shader')) {
      return 'shader';
    }
    return 'image';
  }

  private inferFormat(node: GeneratorNode, params: Record<string, unknown>): AssetFormat {
    const formatParam = params.format as string;
    if (formatParam) {
      return formatParam as AssetFormat;
    }

    if (node.name.includes('PNG')) return 'png';
    if (node.name.includes('GLB')) return 'glb';
    if (node.name.includes('Shader')) return 'gdshader';
    if (node.name.includes('Code')) return 'gdscript';

    return 'png';
  }

  private async executeGeneratorNode(node: GeneratorNode, request: GenerationRequest): Promise<GenerationResponse> {
    return this.generateAsset(request);
  }

  // Vibe Coding
  async vibeCode(prompt: string, context?: {
    language?: string;
    existingCode?: string;
    filePath?: string;
  }): Promise<{ code: string; explanation: string }> {
    // Simulate vibe coding generation
    await new Promise(resolve => setTimeout(resolve, 500));

    const language = context?.language || 'gdscript';

    return {
      code: this.generateMockCode(prompt, language),
      explanation: `Generated ${language} code for: ${prompt}`,
    };
  }

  private generateMockCode(prompt: string, language: string): string {
    if (language === 'gdscript') {
      return `extends Node3D

# Generated for: ${prompt}

func _ready():
\tprint("Hello from generated code!")

func _process(delta):
\t# Update logic here
\tpass`;
    }

    return `// Generated ${language} code for: ${prompt}\n// TODO: Implement`;
  }

  // Node Library
  createCustomNode(node: Omit<GeneratorNode, 'id'>): GeneratorNode {
    const id = `custom_node_${Date.now()}`;
    const newNode: GeneratorNode = {
      ...node,
      id,
    };

    this.nodeRegistry.set(id, newNode);
    return newNode;
  }

  // Asset Management
  getAsset(assetId: string): GenerationResponse | undefined {
    return this.assets.get(assetId);
  }

  getAssetsByType(type: AssetType): GenerationResponse[] {
    return Array.from(this.assets.values()).filter(a => a.type === type);
  }

  // Statistics
  getStatistics(): {
    totalAssets: number;
    assetsByType: Record<AssetType, number>;
    totalGenerations: number;
  } {
    const assets = Array.from(this.assets.values());

    const assetsByType: Record<AssetType, number> = {
      image: 0,
      '3d': 0,
      audio: 0,
      shader: 0,
      script: 0,
    };

    for (const asset of assets) {
      assetsByType[asset.type]++;
    }

    return {
      totalAssets: assets.length,
      assetsByType,
      totalGenerations: this.generationCount,
    };
  }

  reset(): void {
    this.assets.clear();
    this.generationCount = 0;
  }
}

// ============================================================================
// Test Suite
// ============================================================================

describe('Integration: Asset Generator', () => {
  let service: MockAssetGeneratorService;
  let env: ReturnType<typeof createMockEnv>;

  beforeEach(() => {
    service = new MockAssetGeneratorService();
    env = createMockEnv();
  });

  afterEach(() => {
    service.reset();
  });

  // ========================================================================
  // Template Management Tests
  // ========================================================================

  describe('Template Management', () => {
    it('should retrieve all templates', () => {
      const templates = service.getTemplates();

      expect(templates.length).toBeGreaterThan(0);
      expect(templates.some(t => t.id === 'sprite_character')).toBe(true);
    });

    it('should retrieve specific template', () => {
      const template = service.getTemplate('sprite_character');

      expect(template).toBeDefined();
      expect(template?.name).toBe('Character Sprite');
      expect(template?.category).toBe('2d');
    });

    it('should filter templates by category', () => {
      const templates2d = service.getTemplates('2d');
      const templates3d = service.getTemplates('3d');

      expect(templates2d.every(t => t.category === '2d')).toBe(true);
      expect(templates3d.every(t => t.category === '3d')).toBe(true);
    });

    it('should return undefined for non-existent template', () => {
      const template = service.getTemplate('nonexistent_template');
      expect(template).toBeUndefined();
    });
  });

  // ========================================================================
  // Node Registry Tests
  // ========================================================================

  describe('Node Registry', () => {
    it('should retrieve all nodes', () => {
      const nodes = service.getNodes();

      expect(nodes.length).toBeGreaterThan(0);
    });

    it('should filter nodes by type', () => {
      const generators = service.getNodes('generator');
      const processors = service.getNodes('processor');

      expect(generators.every(n => n.type === 'generator')).toBe(true);
      expect(processors.every(n => n.type === 'processor')).toBe(true);
    });

    it('should retrieve specific node', () => {
      const node = service.getNode('text_to_image');

      expect(node).toBeDefined();
      expect(node?.type).toBe('generator');
    });

    it('should create custom node', () => {
      const customNode = service.createCustomNode({
        type: 'generator',
        name: 'Custom Generator',
        config: { model: 'custom' },
        inputs: [],
        outputs: [],
      });

      expect(customNode.id).toContain('custom_node_');
      expect(service.getNode(customNode.id)).toBeDefined();
    });
  });

  // ========================================================================
  // Asset Generation Tests
  // ========================================================================

  describe('Asset Generation', () => {
    it('should generate image asset', async () => {
      const request: GenerationRequest = {
        type: 'image',
        prompt: 'A fantasy sword',
        format: 'png',
        quality: 'medium',
        dimensions: { width: 512, height: 512 },
      };

      const response = await service.generateAsset(request);

      expect(response.assetId).toBeDefined();
      expect(response.type).toBe('image');
      expect(response.format).toBe('png');
      expect(response.url).toBeDefined();
      expect(response.size).toBeGreaterThan(0);
    });

    it('should generate 3D asset', async () => {
      const request: GenerationRequest = {
        type: '3d',
        prompt: 'A futuristic helmet',
        format: 'glb',
        quality: 'high',
      };

      const response = await service.generateAsset(request);

      expect(response.type).toBe('3d');
      expect(response.format).toBe('glb');
    });

    it('should adjust size based on quality', async () => {
      const qualities: AssetQuality[] = ['low', 'medium', 'high'];
      const sizes: number[] = [];

      for (const quality of qualities) {
        const request: GenerationRequest = {
          type: 'image',
          prompt: 'Quality test',
          format: 'png',
          quality,
        };

        const response = await service.generateAsset(request);
        sizes.push(response.size);
      }

      expect(sizes[0]).toBeLessThan(sizes[1]);
      expect(sizes[1]).toBeLessThan(sizes[2]);
    });

    it('should include metadata in response', async () => {
      const request: GenerationRequest = {
        type: 'image',
        prompt: 'Metadata test',
        format: 'png',
        quality: 'medium',
        style: 'cyberpunk',
      };

      const response = await service.generateAsset(request);

      expect(response.metadata.prompt).toBe('Metadata test');
      expect(response.metadata.quality).toBe('medium');
      expect(response.metadata.style).toBe('cyberpunk');
      expect(response.metadata.generatedAt).toBeDefined();
    });

    it('should store generated asset', async () => {
      const request: GenerationRequest = {
        type: 'image',
        prompt: 'Storage test',
        format: 'png',
        quality: 'medium',
      };

      const response = await service.generateAsset(request);
      const retrieved = service.getAsset(response.assetId);

      expect(retrieved?.assetId).toBe(response.assetId);
    });
  });

  // ========================================================================
  // Workflow Execution Tests
  // ========================================================================

  describe('Workflow Execution', () => {
    it('should execute sprite character template', async () => {
      const results = await service.executeTemplate('sprite_character', {
        prompt: 'A brave knight',
        format: 'png',
        quality: 'medium',
      });

      expect(results.length).toBeGreaterThan(0);
    });

    it('should execute 3D prop template', async () => {
      const results = await service.executeTemplate('3d_prop', {
        prompt: 'A treasure chest',
        quality: 'high',
      });

      expect(results.length).toBeGreaterThan(0);
    });

    it('should execute vibe coding template', async () => {
      const results = await service.executeTemplate('vibe_coding', {
        prompt: 'Create a player controller',
        language: 'gdscript',
      });

      expect(results.length).toBeGreaterThan(0);
    });

    it('should handle non-existent template', async () => {
      await expect(
        service.executeTemplate('nonexistent_template', {})
      ).rejects.toThrow();
    });
  });

  // ========================================================================
  // Vibe Coding Tests
  // ========================================================================

  describe('Vibe Coding', () => {
    it('should generate code from natural language', async () => {
      const result = await service.vibeCode('Create a player movement script');

      expect(result.code).toBeDefined();
      expect(result.explanation).toBeDefined();
      expect(result.code).toContain('extends');
    });

    it('should generate code for specific language', async () => {
      const gdscriptResult = await service.vibeCode('Test', { language: 'gdscript' });

      expect(gdscriptResult.code).toContain('extends');
      expect(gdscriptResult.explanation).toContain('gdscript');
    });

    it('should include context in code generation', async () => {
      const existingCode = 'func existing_function():\n    pass';
      const result = await service.vibeCode('Add a new function', {
        existingCode,
      });

      expect(result.code).toBeDefined();
    });
  });

  // ========================================================================
  // Statistics Tests
  // ========================================================================

  describe('Statistics', () => {
    it('should track total generations', async () => {
      const statsBefore = service.getStatistics();

      await service.generateAsset({
        type: 'image',
        prompt: 'Test 1',
        format: 'png',
        quality: 'medium',
      });

      await service.generateAsset({
        type: '3d',
        prompt: 'Test 2',
        format: 'glb',
        quality: 'high',
      });

      const statsAfter = service.getStatistics();

      expect(statsAfter.totalGenerations).toBe(statsBefore.totalGenerations + 2);
    });

    it('should categorize assets by type', async () => {
      await service.generateAsset({
        type: 'image',
        prompt: 'Image',
        format: 'png',
        quality: 'medium',
      });

      await service.generateAsset({
        type: 'image',
        prompt: 'Another image',
        format: 'png',
        quality: 'medium',
      });

      await service.generateAsset({
        type: '3d',
        prompt: '3D model',
        format: 'glb',
        quality: 'high',
      });

      const stats = service.getStatistics();

      expect(stats.assetsByType.image).toBe(2);
      expect(stats.assetsByType['3d']).toBe(1);
    });
  });

  // ========================================================================
  // Integration Tests
  // ========================================================================

  describe('End-to-End Integration', () => {
    it('should complete full asset generation workflow', async () => {
      // 1. Select template
      const template = service.getTemplate('sprite_character');
      expect(template).toBeDefined();

      // 2. Configure parameters
      const params = {
        prompt: 'A magical staff with glowing gem',
        format: 'png',
        quality: 'high',
      };

      // 3. Execute workflow
      const results = await service.executeTemplate('sprite_character', params);
      expect(results.length).toBeGreaterThan(0);

      // 4. Retrieve generated asset
      const asset = service.getAsset(results[0].assetId);
      expect(asset).toBeDefined();
    });

    it('should support multi-step asset pipeline', async () => {
      // Step 1: Generate image
      const imageAsset = await service.generateAsset({
        type: 'image',
        prompt: 'A fantasy shield design',
        format: 'png',
        quality: 'high',
      });

      // Step 2: Use image as reference for 3D model
      const modelAsset = await service.generateAsset({
        type: '3d',
        prompt: `Based on image ${imageAsset.assetId}, create a 3D shield`,
        format: 'glb',
        quality: 'high',
      });

      expect(imageAsset.assetId).toBeDefined();
      expect(modelAsset.assetId).toBeDefined();
      expect(modelAsset.metadata.prompt).toContain(imageAsset.assetId);
    });

    it('should integrate with vibe coding for procedural assets', async () => {
      // Generate shader code
      const codeResult = await service.vibeCode(
        'Create a water shader with animated waves',
        { language: 'gdshader' }
      );

      expect(codeResult.code).toBeDefined();

      // Generate preview texture
      const textureAsset = await service.generateAsset({
        type: 'image',
        prompt: 'Water texture for shader',
        format: 'png',
        quality: 'medium',
      });

      expect(textureAsset.assetId).toBeDefined();
    });
  });

  // ========================================================================
  // Performance Tests
  // ========================================================================

  describe('Performance', () => {
    it('should complete generation within acceptable time', async () => {
      const request: GenerationRequest = {
        type: 'image',
        prompt: 'Performance test',
        format: 'png',
        quality: 'low',
      };

      const { durationMs } = await measureTime(() =>
        service.generateAsset(request)
      );

      expect(durationMs).toBeLessThan(500);
    });

    it('should handle concurrent generation requests', async () => {
      const requests = Array.from({ length: 5 }, (_, i) =>
        service.generateAsset({
          type: 'image',
          prompt: `Concurrent test ${i}`,
          format: 'png',
          quality: 'low',
        })
      );

      const { durationMs } = await measureTime(() => Promise.all(requests));

      expect(durationMs).toBeLessThan(2000);
    });
  });

  // ========================================================================
  // Error Handling Tests
  // ========================================================================

  describe('Error Handling', () => {
    it('should handle empty prompt gracefully', async () => {
      const request: GenerationRequest = {
        type: 'image',
        prompt: '',
        format: 'png',
        quality: 'medium',
      };

      const response = await service.generateAsset(request);

      expect(response).toBeDefined();
      expect(response.assetId).toBeDefined();
    });

    it('should handle invalid asset type', async () => {
      const request: GenerationRequest = {
        type: 'invalid' as AssetType,
        prompt: 'Test',
        format: 'png',
        quality: 'medium',
      };

      // Should still generate
      const response = await service.generateAsset(request);
      expect(response).toBeDefined();
    });

    it('should return undefined for non-existent asset', () => {
      const asset = service.getAsset('nonexistent_asset');
      expect(asset).toBeUndefined();
    });
  });
});
