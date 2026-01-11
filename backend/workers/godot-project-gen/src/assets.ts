/**
 * Asset bundling and management
 */

import { Millfile, AssetBundle } from './types';

/**
 * Bundle assets for project
 */
export async function bundleAssets(millfile: Millfile): Promise<Record<string, string | Uint8Array>> {
  const assets: Record<string, string | Uint8Array> = {};

  // Add icon
  assets['icon.svg'] = generateDefaultIcon();

  // Add default assets based on engine type
  switch (millfile.engine.type) {
    case 'microverse':
      Object.assign(assets, await bundleMicroverseAssets());
      break;
    case 'luanti':
      Object.assign(assets, await bundleLuantiAssets());
      break;
    case 'openrts':
      Object.assign(assets, await bundleOpenRTSAssets());
      break;
  }

  return assets;
}

/**
 * Generate default SVG icon
 */
function generateDefaultIcon(): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="128" height="128" xmlns="http://www.w3.org/2000/svg">
  <rect width="128" height="128" fill="#2a2a2a"/>
  <circle cx="64" cy="64" r="40" fill="#478cbf"/>
  <path d="M 44 84 L 64 44 L 84 84 Z" fill="#ffffff"/>
  <circle cx="54" cy="68" r="4" fill="#ffffff"/>
  <circle cx="74" cy="68" r="4" fill="#ffffff"/>
</svg>
`;
}

/**
 * Bundle MicroVerse-specific assets
 */
async function bundleMicroverseAssets(): Promise<Record<string, string>> {
  // Define shader strings using regular string concatenation to avoid template literal parsing issues
  const tokenFlowShader = [
    'shader_type canvas_item;',
    'render_mode blend_disabled;',
    '',
    'uniform float flow_speed : hint_range(0.0, 5.0) = 1.0;',
    'uniform vec4 color : source_color = vec4(0.2, 0.6, 1.0, 1.0);',
    '',
    'void fragment() {',
    '\tvec2 uv = UV;',
    '\tfloat flow = sin(uv.x * 10.0 + TIME * flow_speed) * 0.5 + 0.5;',
    '\tCOLOR = vec4(color.rgb, color.a * flow);',
    '}'
  ].join('\n');

  const attentionHeatmapShader = [
    'shader_type canvas_item;',
    'render_mode blend_add;',
    '',
    'uniform float intensity : hint_range(0.0, 1.0) = 0.5;',
    'uniform sampler2D attention_map;',
    '',
    'void fragment() {',
    '\tvec2 uv = UV;',
    '\tfloat attention = texture(attention_map, uv).r;',
    '\tCOLOR = vec4(1.0, 0.5, 0.0, attention * intensity);',
    '}'
  ].join('\n');

  return {
    'assets/shaders/token_flow.gdshader': tokenFlowShader,
    'assets/shaders/attention_heatmap.gdshader': attentionHeatmapShader,
    'assets/textures/neural_bg.png': generatePlaceholderTexturePNG('neural')
  };
}

/**
 * Bundle Luanti-specific assets
 */
async function bundleLuantiAssets(): Promise<Record<string, string>> {
  return {
    'assets/textures/stone.png': generatePlaceholderTexturePNG('stone'),
    'assets/textures/grass.png': generatePlaceholderTexturePNG('grass'),
    'assets/textures/dirt.png': generatePlaceholderTexturePNG('dirt'),
    'assets/materials/voxel_material.tres': generateVoxelMaterial()
  };
}

/**
 * Bundle OpenRTS-specific assets
 */
async function bundleOpenRTSAssets(): Promise<Record<string, string>> {
  return {
    'assets/models/unit.glb': generatePlaceholderModelGLB(),
    'assets/materials/unit_blue.tres': generateUnitMaterial(Color.BLUE),
    'assets/materials/unit_red.tres': generateUnitMaterial(Color.RED),
    'assets/scenes/base_unit.tscn': generateBaseUnitScene()
  };
}

/**
 * Generate placeholder texture (base64)
 */
function generatePlaceholderTexturePNG(type: string): string {
  // Return a minimal 1x1 PNG
  const base64PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

  // In production, generate actual textures
  return `[Placeholder] Base64 PNG for ${type}: ${base64PNG}`;
}

/**
 * Generate voxel material
 */
function generateVoxelMaterial(): string {
  return `[gd_resource type="StandardMaterial3D" load_steps=2 format=3]

[ext_resource type="Texture2D" path="res://assets/textures/stone.png" id="1"]

[resource]
albedo_color = Color(0.4, 0.3, 0.2, 1)
albedo_texture = ExtResource("1")
metallic = 0.0
roughness = 0.9
`;
}

/**
 * Generate placeholder model
 */
function generatePlaceholderModelGLB(): string {
  return `[Placeholder] GLB model file - replace with actual asset`;
}

/**
 * Generate unit material
 */
function generateUnitMaterial(color: typeof Color): string {
  return `[gd_resource type="StandardMaterial3D" format=3]

[resource]
albedo_color = Color(${color.r}, ${color.g}, ${color.b}, 1)
metallic = 0.3
roughness = 0.7
`;
}

/**
 * Generate base unit scene
 */
function generateBaseUnitScene(): string {
  return `[gd_scene load_steps=2 format=3]

[ext_resource type="Material" path="res://assets/materials/unit_blue.tres" id="1"]

[sub_resource type="BoxMesh" id="1"]
size = Vector3(1, 2, 1)

[node name="Unit" type="MeshInstance3D"]
mesh = SubResource("1")
material_override = ExtResource("1")

[node name="Collision" type="CollisionShape3D" parent="."]
shape = SubResource("1")
`;
}

/**
 * List project assets
 */
export function listAssets(projectId: string): AssetBundle[] {
  // In production, query from R2
  return [
    {
      name: 'icon.svg',
      type: 'texture',
      path: '/icon.svg',
      size: 1024,
      checksum: 'abc123'
    }
  ];
}

/**
 * Upload asset to R2
 */
export async function uploadAsset(
  projectId: string,
  assetName: string,
  data: Uint8Array
): Promise<string> {
  // In production, upload to R2 bucket
  const checksum = await calculateChecksum(data);
  return `/projects/${projectId}/assets/${assetName}?checksum=${checksum}`;
}

/**
 * Calculate checksum
 */
async function calculateChecksum(data: Uint8Array): Promise<string> {
  // Simple hash for demo
  let hash = 0;
  for (let i = 0; i < data.length; i++) {
    hash = ((hash << 5) - hash + data[i]) & 0xffffffff;
  }
  return Math.abs(hash).toString(16);
}

/**
 * Download asset from R2
 */
export async function downloadAsset(
  projectId: string,
  assetPath: string
): Promise<Uint8Array> {
  // In production, download from R2 bucket
  return new Uint8Array();
}

/**
 * Delete asset from R2
 */
export async function deleteAsset(
  projectId: string,
  assetPath: string
): Promise<boolean> {
  // In production, delete from R2 bucket
  return true;
}
