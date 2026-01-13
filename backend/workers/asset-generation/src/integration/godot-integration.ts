/**
 * Godot Integration Module
 *
 * Provides utilities for importing generated assets directly into Godot projects.
 * Supports hot-reload workflow for in-game vibe-coding.
 *
 * @module integration/godot
 */

import type {
  ImageAsset,
  Model3DAsset,
  AudioAsset,
  AssetMetadata,
  Env,
} from '../types.js';
import { AssetType } from '../types.js';

// ============================================================================
// Godot-Specific Types
// ============================================================================

export interface GodotImportConfig {
  projectPath: string;
  autoImport: boolean;
  createDirectories: boolean;
  generateImportFiles: boolean;
}

export interface GodotSceneImportResult {
  success: boolean;
  scenePath?: string;
  importFiles: string[];
  errors: string[];
}

export interface GodotResourceImportResult {
  success: boolean;
  resourcePath?: string;
  importFile: string;
  errors: string[];
}

// ============================================================================
// Asset Type Mappings to Godot Types
// ============================================================================

const GODOT_ASSET_MAPPINGS = {
  // Image formats
  png: '.png',
  jpg: '.jpg',
  webp: '.webp',

  // 3D model formats
  glb: '.glb',
  gltf: '.gltf',
  obj: '.obj',
  fbx: '.fbx',

  // Audio formats
  mp3: '.mp3',
  wav: '.wav',
  ogg: '.ogg',
} as const;

const GODOT_RESOURCE_TYPES = {
  [AssetType.IMAGE_2D]: 'CompressedTexture2D',
  [AssetType.MODEL_3D]: 'GLTFDocument',
  [AssetType.AUDIO]: 'AudioStreamMP3',
} as const;

// ============================================================================
// Godot .import File Templates
// ============================================================================

const IMAGE_IMPORT_TEMPLATE = `[remap]

importer="texture"
type="CompressedTexture2D"
uid="uid://{generate_uid()}"
path="res://{get_res_path()}"
metadata={
"vram_texture": false
}

[deps]

source_file="res://{get_source_path()}"
dest_files=["res://{get_dest_path()}"]

[params]

compress/mode=0
compress/high_quality=false
compress/lossy_quality=0.7
compress/hdr_compression=1
compress/normal_map=0
compress/channel_pack=0
mipmaps/generate=false
mipmaps/limit=-1
roughness/mode=0
roughness/src_normal=""
process/fix_alpha_border=true
process/premult_alpha=false
process/hdr_as_srgb=false
process/hdr_clamp_exposure=false
process/size_limit=0
detect_3d/compress_to=1
svg/scale=1.0
editor/scale_with_editor_scale=false
editor/convert_colors_with_editor_theme=true
`;

const AUDIO_IMPORT_TEMPLATE = `[remap]

importer="mp3"
type="AudioStreamMP3"
uid="uid://{generate_uid()}"
path="res://{get_res_path()}"

[deps]

source_file="res://{get_source_path()}"
dest_files=["res://{get_dest_path()}"]

[params]

loop=false
loop_offset=0
bpm=0
beat_count=0
bar_beats=4
`;

const GLTF_IMPORT_TEMPLATE = `[remap]

importer="scene"
type="PackedScene"
uid="uid://{generate_uid()}"
path="res://{get_res_path()}"

[deps]

source_file="res://{get_source_path()}"
dest_files=["res://{get_dest_path()}"]

[params]

nodes/root_type=""
nodes/root_name=""
nodes/apply_root_scale=true
nodes/root_scale=1.0
meshes/ensure_tangents=true
meshes/generate_lods=true
meshes/create_shadow_meshes=true
meshes/light_baking=1
meshes/lightmap_texel_size=0.2
skins/use_named_skins=true
import_script=true
automated=true
script/extensive=false
editor/main_component_type=0
`;

// ============================================================================
// Godot Integration Implementation
// ============================================================================

export class GodotIntegration {
  private env: Env;
  private config: GodotImportConfig;

  constructor(env: Env, config: Partial<GodotImportConfig> = {}) {
    this.env = env;
    this.config = {
      projectPath: config.projectPath || 'res://',
      autoImport: config.autoImport ?? true,
      createDirectories: config.createDirectories ?? true,
      generateImportFiles: config.generateImportFiles ?? true,
    };
  }

  /**
   * Import 2D image asset into Godot
   */
  async importImage2D(
    asset: ImageAsset,
    targetPath?: string
  ): Promise<GodotResourceImportResult> {
    const errors: string[] = [];
    const importFiles: string[] = [];

    try {
      // Determine target path
      const relativePath = targetPath || this.getDefaultImagePath(asset);
      const fullImportPath = `${this.config.projectPath}/${relativePath}`;

      // Create .import file if enabled
      if (this.config.generateImportFiles) {
        const importFileContent = this.generateImageImportFile(
          relativePath,
          asset.format
        );
        const importFilePath = `${fullImportPath}.import`;

        // In a real implementation, this would write to the filesystem
        // For now, we return the content that would be written
        importFiles.push(importFilePath);
      }

      return {
        success: errors.length === 0,
        resourcePath: fullImportPath,
        importFile: `${fullImportPath}.import`,
        errors,
      };

    } catch (error) {
      errors.push(error instanceof Error ? error.message : 'Unknown error');
      return {
        success: false,
        importFile: '',
        errors,
      };
    }
  }

  /**
   * Import 3D model asset into Godot
   */
  async importModel3D(
    asset: Model3DAsset,
    targetPath?: string
  ): Promise<GodotSceneImportResult> {
    const errors: string[] = [];
    const importFiles: string[] = [];

    try {
      const relativePath = targetPath || this.getDefaultModelPath(asset);
      const fullImportPath = `${this.config.projectPath}/${relativePath}`;

      if (this.config.generateImportFiles) {
        const importFileContent = this.generateGLTFImportFile(relativePath);
        const importFilePath = `${fullImportPath}.import`;
        importFiles.push(importFilePath);
      }

      // Create scene structure
      const scenePath = fullImportPath.replace(`.${asset.format}`, '.tscn');

      return {
        success: errors.length === 0,
        scenePath,
        importFiles,
        errors,
      };

    } catch (error) {
      errors.push(error instanceof Error ? error.message : 'Unknown error');
      return {
        success: false,
        errors,
        importFiles,
      };
    }
  }

  /**
   * Import audio asset into Godot
   */
  async importAudio(
    asset: AudioAsset,
    targetPath?: string
  ): Promise<GodotResourceImportResult> {
    const errors: string[] = [];
    const importFiles: string[] = [];

    try {
      const relativePath = targetPath || this.getDefaultAudioPath(asset);
      const fullImportPath = `${this.config.projectPath}/${relativePath}`;

      if (this.config.generateImportFiles) {
        const importFileContent = this.generateAudioImportFile(
          relativePath,
          asset.format
        );
        const importFilePath = `${fullImportPath}.import`;
        importFiles.push(importFilePath);
      }

      return {
        success: errors.length === 0,
        resourcePath: fullImportPath,
        importFile: `${fullImportPath}.import`,
        errors,
      };

    } catch (error) {
      errors.push(error instanceof Error ? error.message : 'Unknown error');
      return {
        success: false,
        importFile: '',
        errors,
      };
    }
  }

  /**
   * Batch import multiple assets
   */
  async batchImport(
    assets: Array<ImageAsset | Model3DAsset | AudioAsset>
  ): Promise<{
    successful: number;
    failed: number;
    results: Array<GodotResourceImportResult | GodotSceneImportResult>;
  }> {
    const results = [];
    let successful = 0;
    let failed = 0;

    for (const asset of assets) {
      let result;

      if (asset.metadata.type === AssetType.IMAGE_2D) {
        result = await this.importImage2D(asset as ImageAsset);
      } else if (asset.metadata.type === AssetType.MODEL_3D) {
        result = await this.importModel3D(asset as Model3DAsset);
      } else if (asset.metadata.type === AssetType.AUDIO) {
        result = await this.importAudio(asset as AudioAsset);
      }

      results.push(result!);

      if (result?.success) {
        successful++;
      } else {
        failed++;
      }
    }

    return { successful, failed, results };
  }

  /**
   * Generate a Godot scene file with the imported asset
   */
  async generateSceneFile(
    asset: Model3DAsset,
    sceneName: string
  ): Promise<string> {
    const sceneTemplate = `[gd_scene load_steps=2 format=3 uid="uid://${this.generateUID()}"]

[ext_resource type="PackedScene" uid="uid://${this.generateUID()}" path="${asset.url}"]

[node name="${sceneName}" type="Node3D"]

[node name="${asset.metadata.id}" parent="." instance=ExtResource("1")]
`;

    return sceneTemplate;
  }

  /**
   * Generate a sprite scene for 2D assets
   */
  async generateSpriteScene(
    asset: ImageAsset,
    sceneName: string
  ): Promise<string> {
    const sceneTemplate = `[gd_scene load_steps=2 format=3 uid="uid://${this.generateUID()}"]

[ext_resource type="CompressedTexture2D" uid="uid://${this.generateUID()}" path="${asset.url}"]

[node name="${sceneName}" type="Sprite2D"]
texture = ExtResource("1")
`;

    return sceneTemplate;
  }

  /**
   * Create an AudioBus for the audio asset
   */
  async createAudioBus(
    asset: AudioAsset,
    busName: string
  ): Promise<string> {
    const busTemplate = `
[AudioBusEffect-${this.generateUID().slice(0, 8)}]
effect = SubResource("AudioEffectVolume_${this.generateUID().slice(0, 8)}")
`;

    return busTemplate;
  }

  // ============================================================================
  // Private Helper Methods
  // ============================================================================

  private getDefaultImagePath(asset: ImageAsset): string {
    const style = asset.metadata.parameters?.style as string || 'generic';
    return `assets/textures/${style}/${asset.metadata.id}.png`;
  }

  private getDefaultModelPath(asset: Model3DAsset): string {
    const modelType = asset.metadata.parameters?.modelType as string || 'generic';
    return `assets/models/${modelType}/${asset.metadata.id}.${asset.format}`;
  }

  private getDefaultAudioPath(asset: AudioAsset): string {
    const audioType = asset.metadata.parameters?.audioType as string || 'generic';
    return `assets/audio/${audioType}/${asset.metadata.id}.${asset.format}`;
  }

  private generateImageImportFile(relativePath: string, format: string): string {
    return IMAGE_IMPORT_TEMPLATE
      .replace(/{get_res_path\(\)}/g, relativePath)
      .replace(/{get_source_path\(\)}/g, relativePath)
      .replace(/{get_dest_path\(\)}/g, `.godot/imported/${relativePath}.${this.generateUID().slice(0, 8)}.${format}`)
      .replace(/{generate_uid\(\)}/g, this.generateUID());
  }

  private generateGLTFImportFile(relativePath: string): string {
    return GLTF_IMPORT_TEMPLATE
      .replace(/{get_res_path\(\)}/g, relativePath.replace('.glb', '.scn'))
      .replace(/{get_source_path\(\)}/g, relativePath)
      .replace(/{get_dest_path\(\)}/g, `.godot/imported/${relativePath}.${this.generateUID().slice(0, 8)}.scn`)
      .replace(/{generate_uid\(\)}/g, this.generateUID());
  }

  private generateAudioImportFile(relativePath: string, format: string): string {
    return AUDIO_IMPORT_TEMPLATE
      .replace(/{get_res_path\(\)}/g, relativePath.replace(`.${format}`, '.import'))
      .replace(/{get_source_path\(\)}/g, relativePath)
      .replace(/{get_dest_path\(\)}/g, `.godot/imported/${relativePath}.${this.generateUID().slice(0, 8)}.${format}`)
      .replace(/{generate_uid\(\)}/g, this.generateUID());
  }

  private generateUID(): string {
    // Simple UID generation for Godot
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes)
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
  }

  /**
   * Get import configuration for WebSocket hot-reload
   */
  getHotReloadConfig(): {
    enabled: boolean;
    port: number;
    endpoint: string;
  } {
    return {
      enabled: true,
      port: 9876,
      endpoint: '/godot/hot-reload',
    };
  }
}

// ============================================================================
// WebSocket Message Types for Godot Integration
// ============================================================================

export interface GodotHotReloadMessage {
  type: 'asset_generated' | 'asset_updated' | 'scene_ready';
  assetType: AssetType;
  assetId: string;
  r2Key: string;
  url: string;
  scenePath?: string;
  importPath?: string;
}

export interface GodotImportRequest {
  type: 'import_request';
  assetId: string;
  assetType: AssetType;
  targetPath?: string;
  autoCreateScene?: boolean;
}

/**
 * Create a hot-reload message for Godot
 */
export function createHotReloadMessage(
  asset: ImageAsset | Model3DAsset | AudioAsset,
  scenePath?: string
): GodotHotReloadMessage {
  return {
    type: 'asset_generated',
    assetType: asset.metadata.type,
    assetId: asset.metadata.id,
    r2Key: asset.r2Key,
    url: asset.url,
    scenePath,
    importPath: asset.r2Key,
  };
}

// ============================================================================
// Factory Function
// ============================================================================

export function createGodotIntegration(
  env: Env,
  config?: Partial<GodotImportConfig>
): GodotIntegration {
  return new GodotIntegration(env, config);
}
