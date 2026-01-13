/**
 * Scene Watcher - File System Watcher for Godot Projects
 *
 * Monitors Godot project directories for file changes and triggers
 * hot-reload events. Handles debouncing, filtering, and dependency tracking.
 *
 * Features:
 * - Recursive directory watching
 * - File type filtering (.tscn, .gd, .tres, .gdshader, etc.)
 * - Debounced change notification
 * - Dependency tracking (scene includes, script extends)
 * - Ignore patterns (.import, .tmp, etc.)
 * - Cross-platform compatibility
 */

import { EventEmitter } from 'events';
import { readFile, stat, readdir } from 'fs/promises';
import { join, relative, extname } from 'path';
import { watch as fsWatch, FSWatcher } from 'fs';
import type { SceneWatcherConfig } from './types.js';

// ============================================================================
// Type Definitions
// ============================================================================

// FileWatchEvent includes 'asset' type for this module
export interface FileWatchEvent {
  path: string;
  type: 'script' | 'scene' | 'resource' | 'shader' | 'asset' | 'other';
  eventType: 'created' | 'updated' | 'deleted';
  timestamp: number;
  size?: number;
  checksum?: string;
}

// ============================================================================
// File Type Detection
// ============================================================================

const GODOT_EXTENSIONS = {
  SCRIPT: ['.gd'],
  SCENE: ['.tscn'],
  RESOURCE: ['.tres', '.res'],
  SHADER: ['.gdshader', '.glsl'],
  ASSET: ['.png', '.jpg', '.jpeg', '.webp', '.svg', '.bmp', '.ico'],
  MODEL: ['.glb', '.gltf', '.obj', '.fbx'],
  AUDIO: ['.ogg', '.mp3', '.wav', '.opus'],
  FONT: ['.ttf', '.otf', '.woff', '.woff2'],
  IMPORT: ['.import'],
};

const DEFAULT_IGNORE_PATTERNS = [
  /\.import$/,
  /\.tmp$/,
  /\.cache$/,
  /\.godot$/,
  /\/\.git\//,
  /\/node_modules\//,
  /\/dist\//,
  /\.tscn\.import$/,
  /-import\./,
];

// ============================================================================
// Scene Watcher
// ============================================================================

export class SceneWatcher extends EventEmitter {
  private watchers: Map<string, FSWatcher> = new Map();
  private pendingChanges: Map<string, FileWatchEvent> = new Map();
  private debounceTimers: Map<string, ReturnType<typeof setTimeout>> = new Map();
  private fileChecksums: Map<string, string> = new Map();
  private dependencies: Map<string, Set<string>> = new Map();
  private reverseDependencies: Map<string, Set<string>> = new Map();
  private watchedDirectories: Set<string> = new Set();
  private isWatching = false;

  // Configuration
  private readonly config: Required<SceneWatcherConfig>;

  // Statistics
  private stats = {
    totalChangesDetected: 0,
    totalReloadsTriggered: 0,
    filesWatched: 0,
    lastScanTime: 0,
  };

  constructor(config: SceneWatcherConfig) {
    super();
    this.config = {
      projectPath: config.projectPath,
      debounceMs: config.debounceMs ?? 300,
      ignorePatterns: config.ignorePatterns ?? DEFAULT_IGNORE_PATTERNS,
      checksumEnabled: config.checksumEnabled ?? true,
      maxFileSize: config.maxFileSize ?? 10 * 1024 * 1024, // 10MB
      watchAssets: config.watchAssets ?? false,
    };
  }

  // ========================================================================
  // Lifecycle
  // ========================================================================

  async start(): Promise<void> {
    if (this.isWatching) {
      return;
    }

    console.log(`[SceneWatcher] Starting watcher for: ${this.config.projectPath}`);
    this.isWatching = true;

    // Scan initial directory structure
    await this.scanDirectory(this.config.projectPath);

    // Set up root watcher
    await this.watchDirectory(this.config.projectPath);

    this.emit('watcher:started', {
      projectPath: this.config.projectPath,
      filesWatched: this.stats.filesWatched,
    });
  }

  async stop(): Promise<void> {
    if (!this.isWatching) {
      return;
    }

    console.log('[SceneWatcher] Stopping watchers...');

    // Clear all debounce timers
    for (const timer of this.debounceTimers.values()) {
      clearTimeout(timer);
    }
    this.debounceTimers.clear();

    // Close all file watchers
    for (const watcher of this.watchers.values()) {
      watcher.close();
    }
    this.watchers.clear();

    this.watchedDirectories.clear();
    this.isWatching = false;

    this.emit('watcher:stopped');
  }

  // ========================================================================
  // Directory Watching
  // ========================================================================

  private async watchDirectory(dirPath: string): Promise<void> {
    if (this.watchers.has(dirPath)) {
      return; // Already watching
    }

    try {
      const watcher = fsWatch(dirPath, { recursive: false }, (eventType, filename) => {
        if (filename) {
          this.handleFileChange(dirPath, filename, eventType).catch((error) => {
            console.error('[SceneWatcher] Error handling file change:', error);
          });
        }
      });

      this.watchers.set(dirPath, watcher);
      this.watchedDirectories.add(dirPath);
    } catch (error) {
      console.warn(`[SceneWatcher] Could not watch directory: ${dirPath}`, error);
    }
  }

  private async scanDirectory(dirPath: string, maxDepth = 20): Promise<void> {
    if (maxDepth <= 0) return;

    try {
      const entries = await readdir(dirPath, { withFileTypes: true });

      for (const entry of entries) {
        const fullPath = join(dirPath, entry.name);

        // Skip ignored paths
        if (this.shouldIgnore(fullPath)) {
          continue;
        }

        if (entry.isDirectory()) {
          // Recursively scan subdirectories
          await this.scanDirectory(fullPath, maxDepth - 1);
          await this.watchDirectory(fullPath);
        } else if (entry.isFile()) {
          const fileType = this.detectFileType(fullPath);
          if (fileType !== 'other') {
            this.stats.filesWatched++;

            // Calculate initial checksum for relevant files
            if (this.config.checksumEnabled) {
              await this.calculateChecksum(fullPath);
            }

            // Parse dependencies for scenes and scripts
            await this.parseDependencies(fullPath, fileType);
          }
        }
      }
    } catch (error) {
      console.warn(`[SceneWatcher] Error scanning directory: ${dirPath}`, error);
    }
  }

  // ========================================================================
  // File Change Handling
  // ========================================================================

  private async handleFileChange(dirPath: string, filename: string, eventType: 'rename' | 'change'): Promise<void> {
    const fullPath = join(dirPath, filename);

    // Skip ignored files
    if (this.shouldIgnore(fullPath)) {
      return;
    }

    const fileType = this.detectFileType(fullPath);
    if (fileType === 'other' && !this.config.watchAssets) {
      return;
    }

    this.stats.totalChangesDetected++;

    // Check if file exists (to determine if created/deleted)
    let actualEventType: 'created' | 'updated' | 'deleted';
    try {
      await stat(fullPath);
      actualEventType = eventType === 'rename' ? 'created' : 'updated';

      // For new directories, start watching them
      if (actualEventType === 'created') {
        try {
          const stats = await stat(fullPath);
          if (stats.isDirectory()) {
            await this.watchDirectory(fullPath);
            await this.scanDirectory(fullPath);
          }
        } catch {
          // Not a directory or doesn't exist
        }
      }
    } catch {
      actualEventType = 'deleted';
    }

    // Check if file actually changed (by checksum)
    if (actualEventType === 'updated' && this.config.checksumEnabled) {
      const newChecksum = await this.calculateChecksum(fullPath);
      const oldChecksum = this.fileChecksums.get(fullPath);
      if (newChecksum === oldChecksum) {
        return; // No actual change
      }
    }

    const event: FileWatchEvent = {
      path: fullPath,
      type: fileType,
      eventType: actualEventType,
      timestamp: Date.now(),
    };

    // Queue the change
    this.queueChange(event);
  }

  private queueChange(event: FileWatchEvent): void {
    const key = event.path;

    // Store the latest event for this file
    this.pendingChanges.set(key, event);

    // Clear existing timer
    const existingTimer = this.debounceTimers.get(key);
    if (existingTimer) {
      clearTimeout(existingTimer);
    }

    // Set new debounce timer
    const timer = setTimeout(async () => {
      await this.flushChange(key);
    }, this.config.debounceMs);

    this.debounceTimers.set(key, timer);
  }

  private async flushChange(key: string): Promise<void> {
    const event = this.pendingChanges.get(key);
    if (!event) {
      return;
    }

    this.pendingChanges.delete(key);
    this.debounceTimers.delete(key);

    this.stats.totalReloadsTriggered++;

    // Also trigger reload for dependent files
    const dependents = this.getDependents(key);
    const affectedPaths = [key, ...dependents];

    // Filter by file type to create groups
    const scripts: FileWatchEvent[] = [];
    const scenes: FileWatchEvent[] = [];
    const resources: FileWatchEvent[] = [];
    const shaders: FileWatchEvent[] = [];

    for (const path of affectedPaths) {
      const fileType = this.detectFileType(path);
      const changeEvent: FileWatchEvent = {
        ...event,
        path,
        type: fileType,
      };

      switch (fileType) {
        case 'script':
          scripts.push(changeEvent);
          break;
        case 'scene':
          scenes.push(changeEvent);
          break;
        case 'resource':
          resources.push(changeEvent);
          break;
        case 'shader':
          shaders.push(changeEvent);
          break;
      }
    }

    // Emit grouped events
    if (scripts.length > 0) {
      this.emit('scripts:changed', scripts);
    }
    if (scenes.length > 0) {
      this.emit('scenes:changed', scenes);
    }
    if (resources.length > 0) {
      this.emit('resources:changed', resources);
    }
    if (shaders.length > 0) {
      this.emit('shaders:changed', shaders);
    }

    // Emit combined event
    this.emit('files:changed', affectedPaths);
  }

  // ========================================================================
  // Dependency Tracking
  // ========================================================================

  private async parseDependencies(filePath: string, fileType: string): Promise<void> {
    try {
      const content = await readFile(filePath, 'utf-8');
      const dependencies = new Set<string>();

      switch (fileType) {
        case 'script':
          this.parseScriptDependencies(content, dependencies, filePath);
          break;
        case 'scene':
          this.parseSceneDependencies(content, dependencies, filePath);
          break;
        case 'resource':
          this.parseResourceDependencies(content, dependencies, filePath);
          break;
        case 'shader':
          this.parseShaderDependencies(content, dependencies, filePath);
          break;
      }

      // Store dependencies
      if (dependencies.size > 0) {
        this.dependencies.set(filePath, dependencies);

        // Update reverse dependencies
        for (const dep of dependencies) {
          if (!this.reverseDependencies.has(dep)) {
            this.reverseDependencies.set(dep, new Set());
          }
          this.reverseDependencies.get(dep)!.add(filePath);
        }
      }
    } catch (error) {
      // File might not be readable (binary, etc.)
      console.debug(`[SceneWatcher] Could not parse dependencies for: ${filePath}`);
    }
  }

  private parseScriptDependencies(content: string, dependencies: Set<string>, scriptPath: string): void {
    // Match: extends "ClassName"
    // Match: extends "res://path/to/file.gd"
    // Match: preload("res://path/to/resource.tres")
    // Match: load("res://path/to/resource.tres")

    const extendsMatch = content.match(/extends\s+"([^"]+)"/);
    if (extendsMatch && extendsMatch[1]) {
      const dep = extendsMatch[1];
      if (dep.startsWith('res://') || dep.includes('.gd')) {
        dependencies.add(this.resolvePath(dep, scriptPath));
      }
    }

    // Match preload and load calls
    const loadPattern = /(?:preload|load)\s*\(\s*["']([^"']+)["']\s*\)/g;
    let match;
    while ((match = loadPattern.exec(content)) !== null) {
      if (match[1]) {
        dependencies.add(this.resolvePath(match[1], scriptPath));
      }
    }

    // Match @icon, @texture annotations
    const annotationPattern = /@(?:icon|texture|shader)\s*=\s*["']([^"']+)["']/g;
    while ((match = annotationPattern.exec(content)) !== null) {
      if (match[1]) {
        dependencies.add(this.resolvePath(match[1], scriptPath));
      }
    }

    // Match class_name for finding related scripts
    const classNameMatch = content.match(/class_name\s+(\w+)/);
    if (classNameMatch && classNameMatch[1]) {
      const className = classNameMatch[1];
      this.classRegistry.set(className, scriptPath);
    }
  }

  private parseSceneDependencies(content: string, dependencies: Set<string>, scenePath: string): void {
    // Scene files are text-based with ext_resource and sub_resource tags
    // Match: [ext_resource type="Script" path="res://path/to/script.gd" id=...]
    // Match: [sub_resource type="..." id=...]

    const extResourcePattern = /\[ext_resource\s+.*?path=["']([^"']+)["'].*?\]/g;
    let match;
    while ((match = extResourcePattern.exec(content)) !== null) {
      if (match[1]) {
        dependencies.add(this.resolvePath(match[1], scenePath));
      }
    }

    // Also check for embedded scripts (script=ext://...)
    const scriptPattern = /script\s*=\s*ExtResource\s*\(\s*"(\d+)"\s*\)/g;
    const extractedIds = new Set<string>();
    while ((match = scriptPattern.exec(content)) !== null) {
      if (match[1]) {
        extractedIds.add(match[1]);
      }
    }

    // Map extracted IDs to their paths
    for (const id of extractedIds) {
      const idPattern = new RegExp(`\\[ext_resource[^\\]]*id="${id}"[^\\]]*path=["']([^"']+)["']`, 's');
      const idMatch = content.match(idPattern);
      if (idMatch && idMatch[1]) {
        dependencies.add(this.resolvePath(idMatch[1], scenePath));
      }
    }
  }

  private parseResourceDependencies(content: string, dependencies: Set<string>, resourcePath: string): void {
    // Similar to scene files, resources can have external references
    const extResourcePattern = /\[ext_resource\s+.*?path=["']([^"']+)["'].*?\]/g;
    let match;
    while ((match = extResourcePattern.exec(content)) !== null) {
      if (match[1]) {
        dependencies.add(this.resolvePath(match[1], resourcePath));
      }
    }
  }

  private parseShaderDependencies(content: string, dependencies: Set<string>, shaderPath: string): void {
    // Shaders can include other files or reference textures
    const includePattern = /#include\s+"([^"]+)"/g;
    let match;
    while ((match = includePattern.exec(content)) !== null) {
      if (match[1]) {
        dependencies.add(this.resolvePath(match[1], shaderPath));
      }
    }

    // Look for uniform textures
    const texturePattern = /uniform\s+sampler2D\s+\w+\s*;\s*\/\/\s*hint:\w+,\s*["']([^"']+)["']/g;
    while ((match = texturePattern.exec(content)) !== null) {
      if (match[1]) {
        dependencies.add(this.resolvePath(match[1], shaderPath));
      }
    }
  }

  private classRegistry: Map<string, string> = new Map();

  private resolvePath(path: string, relativeTo: string): string {
    if (path.startsWith('res://')) {
      // Convert res:// to project path
      return join(this.config.projectPath, path.slice(6));
    }
    if (path.startsWith('ext://')) {
      // External resource reference - resolve via scene's external resources
      return path;
    }
    if (path.startsWith('user://')) {
      // User data path - keep as is
      return path;
    }
    // Relative path
    return join(relativeTo, '..', path);
  }

  // ========================================================================
  // Utilities
  // ========================================================================

  private detectFileType(path: string): FileWatchEvent['type'] {
    const ext = extname(path).toLowerCase();

    if (GODOT_EXTENSIONS.SCRIPT.includes(ext)) return 'script';
    if (GODOT_EXTENSIONS.SCENE.includes(ext)) return 'scene';
    if (GODOT_EXTENSIONS.RESOURCE.includes(ext)) return 'resource';
    if (GODOT_EXTENSIONS.SHADER.includes(ext)) return 'shader';
    if (GODOT_EXTENSIONS.ASSET.includes(ext)) return 'asset';
    if (GODOT_EXTENSIONS.MODEL.includes(ext)) return 'asset';
    if (GODOT_EXTENSIONS.AUDIO.includes(ext)) return 'asset';
    if (GODOT_EXTENSIONS.FONT.includes(ext)) return 'asset';

    return 'other';
  }

  private shouldIgnore(path: string): boolean {
    const relativePath = relative(this.config.projectPath, path);

    for (const pattern of this.config.ignorePatterns) {
      if (pattern.test(relativePath) || pattern.test(path)) {
        return true;
      }
    }

    return false;
  }

  private async calculateChecksum(filePath: string): Promise<string> {
    try {
      const stats = await stat(filePath);
      if (stats.size > this.config.maxFileSize) {
        return `${stats.size}-${stats.mtimeMs}`; // Use size + mtime for large files
      }

      const content = await readFile(filePath);
      const hash = this.simpleHash(content.toString());
      this.fileChecksums.set(filePath, hash);
      return hash;
    } catch {
      return '';
    }
  }

  private simpleHash(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return hash.toString(16);
  }

  // ========================================================================
  // Public API
  // ========================================================================

  getStatistics() {
    return {
      ...this.stats,
      isWatching: this.isWatching,
      watchedDirectories: Array.from(this.watchedDirectories),
      pendingChanges: this.pendingChanges.size,
      trackedDependencies: this.dependencies.size,
    };
  }

  getDependencies(filePath: string): string[] {
    return Array.from(this.dependencies.get(filePath) ?? []);
  }

  getDependents(filePath: string): string[] {
    return Array.from(this.reverseDependencies.get(filePath) ?? []);
  }

  async rescan(): Promise<void> {
    console.log('[SceneWatcher] Rescanning project...');
    this.stats.lastScanTime = Date.now();
    await this.scanDirectory(this.config.projectPath);
  }

  async forceReload(paths: string[]): Promise<void> {
    for (const path of paths) {
      const fileType = this.detectFileType(path);
      const event: FileWatchEvent = {
        path,
        type: fileType,
        eventType: 'updated',
        timestamp: Date.now(),
      };
      this.queueChange(event);
    }
  }
}

// ============================================================================
// Factory Function
// ============================================================================

export function createSceneWatcher(config: SceneWatcherConfig): SceneWatcher {
  return new SceneWatcher(config);
}
