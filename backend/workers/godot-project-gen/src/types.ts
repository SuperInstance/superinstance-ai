/**
 * Type definitions for Godot Project Generator
 */

export interface Millfile {
  mill: MillMetadata;
  engine: EngineConfig;
  learning?: LearningConfig;
  ai?: AIConfig;
  permissions?: PermissionsConfig;
}

export interface MillMetadata {
  format: number;
  name: string;
  description: string;
  author: string;
  tier: number; // 1=experimental, 2=working, 3=verified, 4=excellent
  tags?: string[];
  created_at?: string;
  updated_at?: string;
}

export interface EngineConfig {
  type: 'microverse' | 'luanti' | 'openrts';
  version: string;
  render_mode?: '2d' | '3d' | 'hybrid';
  physics?: 'godot' | 'bullet' | 'custom';
}

export interface LearningConfig {
  phase: 'cognitive-mill' | 'intelligence-ranch' | 'sitka-sound' | 'digital-twins';
  concepts: string[];
  difficulty: number; // 1-10
  estimated_time?: string; // "2h", "45m"
  prerequisites?: string[];
}

export interface AIConfig {
  model: string;
  work_ratio: number; // 0.0-1.0
  verified: boolean;
  agent_system?: boolean;
  memory_enabled?: boolean;
}

export interface PermissionsConfig {
  fork_enabled: boolean;
  merge_enabled: boolean;
  commercial_use: boolean;
  attribution_required: boolean;
}

export interface GenerateProjectRequest {
  millfile: Millfile;
  template?: string;
  customAssets?: boolean;
  includeTutorial?: boolean;
}

export interface GenerateProjectResponse {
  projectId: string;
  downloadUrl: string;
  previewUrl?: string;
  checksums: Record<string, string>;
}

export interface ProjectTemplate {
  id: string;
  name: string;
  description: string;
  engine: EngineConfig['type'];
  tags: string[];
  difficulty: number;
  thumbnail?: string;
  exampleMillfile: Millfile;
}

export interface AssetBundle {
  name: string;
  type: 'texture' | 'model' | 'audio' | 'scene' | 'script';
  path: string;
  size: number;
  checksum: string;
}

export interface ScaffoldRequest {
  projectId: string;
  features: string[];
  removeDefaults?: boolean;
}

export interface DownloadInfo {
  projectId: string;
  format: 'zip' | 'tar.gz';
  includeAssets: boolean;
  includeSource: boolean;
}
