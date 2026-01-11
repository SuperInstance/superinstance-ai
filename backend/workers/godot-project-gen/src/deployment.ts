/**
 * Project packaging and deployment
 */

import { Millfile, DownloadInfo } from './types';

export interface PackageResult {
  url: string;
  size: number;
  checksum: string;
  format: string;
}

/**
 * Package project for download
 */
export async function packageProject(
  projectId: string,
  files: Map<string, string | Uint8Array>,
  millfile: Millfile,
  format: 'zip' | 'tar.gz' = 'zip'
): Promise<PackageResult> {
  // In production, use a compression library
  const size = calculateTotalSize(files);
  const checksum = await calculateProjectChecksum(files);

  // Store to R2
  const url = await uploadToR2(projectId, files, format);

  return {
    url,
    size,
    checksum,
    format
  };
}

/**
 * Calculate total project size
 */
function calculateTotalSize(files: Map<string, string | Uint8Array>): number {
  let total = 0;
  for (const content of files.values()) {
    if (typeof content === 'string') {
      total += content.length;
    } else {
      total += content.length;
    }
  }
  return total;
}

/**
 * Calculate project checksum
 */
async function calculateProjectChecksum(files: Map<string, string | Uint8Array>): Promise<string> {
  // Simple hash for demo
  let combined = '';
  for (const [path, content] of files.entries()) {
    combined += path;
    if (typeof content === 'string') {
      combined += content;
    }
  }

  let hash = 0;
  for (let i = 0; i < combined.length; i++) {
    hash = ((hash << 5) - hash + combined.charCodeAt(i)) & 0xffffffff;
  }
  return Math.abs(hash).toString(16);
}

/**
 * Upload packaged project to R2
 */
async function uploadToR2(
  projectId: string,
  files: Map<string, string | Uint8Array>,
  format: string
): Promise<string> {
  // In production, use R2 bucket binding
  const key = `projects/${projectId}/project.${format}`;
  return `https://cdn.superinstance.ai/${key}`;
}

/**
 * Create project preview
 */
export async function createPreview(
  projectId: string,
  millfile: Millfile
): Promise<string> {
  // In production, render screenshot or video
  return `https://preview.superinstance.ai/${projectId}`;
}

/**
 * Deploy project to playground
 */
export async function deployToPlayground(
  projectId: string,
  files: Map<string, string | Uint8Array>
): Promise<{
  playgroundUrl: string;
  websocketUrl: string;
}> {
  // In production, deploy to Godot playground
  return {
    playgroundUrl: `https://play.superinstance.ai/${projectId}`,
    websocketUrl: `wss://play.superinstance.ai/${projectId}/ws`
  };
}

/**
 * Export project for Godot Editor
 */
export function exportForEditor(
  files: Map<string, string | Uint8Array>
): Map<string, string | Uint8Array> {
  // Add editor-specific files
  const editorFiles = new Map(files);

  // Add import defaults
  editorFiles.set('import_defaults.cfg', generateImportDefaults());

  // Add export presets
  editorFiles.set('export_presets.cfg', generateExportPresets());

  return editorFiles;
}

/**
 * Generate import defaults
 */
function generateImportDefaults(): string {
  return `[prefab]

[remap]

importer="texture"
type="CompressedTexture2D"
uid="uid://xxx"
path="res://.godot/imported/icon.svg-xxxx.png"

[deps]

source_file="res://icon.svg"

[params]

compress/mode=0
compress/high_quality=false
compress/lossy_quality=0.7
`;
}

/**
 * Generate export presets
 */
function generateExportPresets(): string {
  return `[preset.0]

name="Windows Desktop"
platform="Windows Desktop"
runnable=true
dedicated_server=false
custom_features=""
export_filter="all_resources"
include_filter=""
exclude_filter=""
export_path="../builds/${project}/game.exe"
encryption_include_filters=""
encryption_exclude_filters=""
encrypt_pck=false
encrypt_directory=false

[preset.0.options]

custom_template/debug=""
custom_template/release=""
debug/export_console_script=1
binary_format/embed_pck=true
texture_format/bptc=true
texture_format/s3tc=true
texture_format/etc=false
binary_format/architecture="x86_64"
codesign/enable=false
application/icon=""
application/console_wrapper_icon=""
application/file_version="1.0.0.0"
application/product_version="1.0.0.0"
application/company_name=""
application/product_name=""
application/file_description=""
ssh_remote_deploy/enabled=false
`;
}

/**
 * Validate project structure
 */
export function validateProject(files: Map<string, string | Uint8Array>): {
  valid: boolean;
  errors: string[];
  warnings: string[];
} {
  const errors: string[] = [];
  const warnings: string[] = [];

  // Check required files
  const requiredFiles = ['project.godot', 'Millfile.toml'];
  for (const required of requiredFiles) {
    if (!files.has(required)) {
      errors.push(`Missing required file: ${required}`);
    }
  }

  // Check for scene files
  let hasScene = false;
  for (const path of files.keys()) {
    if (path.endsWith('.tscn')) {
      hasScene = true;
      break;
    }
  }

  if (!hasScene) {
    warnings.push('No scene files found - project may not be runnable');
  }

  // Check for scripts
  let hasScripts = false;
  for (const path of files.keys()) {
    if (path.endsWith('.gd')) {
      hasScripts = true;
      break;
    }
  }

  if (!hasScripts) {
    warnings.push('No script files found - consider adding GDScript files');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}

/**
 * Get project statistics
 */
export function getProjectStats(files: Map<string, string | Uint8Array>): {
  totalFiles: number;
  totalSize: number;
  fileTypes: Record<string, number>;
  linesOfCode: number;
} {
  let totalSize = 0;
  const fileTypes: Record<string, number> = {};
  let linesOfCode = 0;

  for (const [path, content] of files.entries()) {
    const ext = path.split('.').pop() || 'unknown';
    fileTypes[ext] = (fileTypes[ext] || 0) + 1;

    if (typeof content === 'string') {
      totalSize += content.length;
      if (ext === 'gd' || ext === 'ts' || ext === 'js') {
        linesOfCode += content.split('\n').length;
      }
    } else {
      totalSize += content.length;
    }
  }

  return {
    totalFiles: files.size,
    totalSize,
    fileTypes,
    linesOfCode
  };
}
