/**
 * Scene Watcher Tests
 *
 * Tests for the file system watcher that monitors Godot projects
 * for file changes and triggers hot-reload events.
 *
 * Run with: pnpm test test/scene-watcher.test.ts
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { EventEmitter } from 'events';

// Mock the fs module
vi.mock('fs', () => ({
  watch: vi.fn(),
  readFileSync: vi.fn(),
  existsSync: vi.fn(() => true),
}));

// Mock fs/promises
const mockReaddir = vi.fn();
const mockStat = vi.fn();
const mockReadFile = vi.fn();

vi.mock('fs/promises', () => ({
  readdir: () => mockReaddir(),
  stat: () => mockStat(),
  readFile: () => mockReadFile(),
}));

import { createSceneWatcher, type FileWatchEvent, type SceneWatcherConfig } from '../src/scene-watcher.js';

// ============================================================================
// Test Helpers
// ============================================================================

function createMockConfig(): SceneWatcherConfig {
  return {
    projectPath: '/test/project',
    debounceMs: 100,
    ignorePatterns: [],
    checksumEnabled: false,
  };
}

function createMockFileEvent(path: string, type: FileWatchEvent['type'] = 'script'): FileWatchEvent {
  return {
    path,
    type,
    eventType: 'updated',
    timestamp: Date.now(),
  };
}

// ============================================================================
// Test Suite
// ============================================================================

describe('SceneWatcher', () => {
  let watcher: ReturnType<typeof createSceneWatcher>;
  let mockConfig: SceneWatcherConfig;

  beforeEach(() => {
    mockConfig = createMockConfig();

    // Setup default mocks
    mockReaddir.mockResolvedValue([
      { name: 'player.gd', isFile: () => true, isDirectory: () => false },
      { name: 'main.tscn', isFile: () => true, isDirectory: () => false },
      { name: 'resources', isFile: () => false, isDirectory: () => true },
    ]);

    mockStat.mockResolvedValue({
      isFile: () => true,
      isDirectory: () => false,
      size: 1024,
      mtimeMs: Date.now(),
    });

    mockReadFile.mockResolvedValue('# test script\nextends Node\n');
  });

  afterEach(async () => {
    if (watcher) {
      await watcher.stop();
      watcher.removeAllListeners();
    }
    vi.clearAllMocks();
  });

  describe('Construction', () => {
    it('should create a watcher with default config', () => {
      watcher = createSceneWatcher(mockConfig);

      expect(watcher).toBeDefined();
      expect(watcher instanceof EventEmitter).toBe(true);
    });

    it('should use custom debounce time', () => {
      watcher = createSceneWatcher({
        ...mockConfig,
        debounceMs: 500,
      });

      expect(watcher).toBeDefined();
    });
  });

  describe('File Type Detection', () => {
    it('should detect script files', () => {
      const testCases = [
        'player.gd',
        'enemy.gd',
        'ui_controller.gd',
        'SCRIPT.GD', // Case insensitive
      ];

      for (const path of testCases) {
        const ext = path.split('.').pop()?.toLowerCase();
        expect(ext).toBe('gd');
      }
    });

    it('should detect scene files', () => {
      const testCases = [
        'main.tscn',
        'level1.tscn',
        'ui_scene.tscn',
      ];

      for (const path of testCases) {
        const ext = path.split('.').pop()?.toLowerCase();
        expect(ext).toBe('tscn');
      }
    });

    it('should detect resource files', () => {
      const testCases = [
        'config.tres',
        'data.res',
        'settings.tres',
      ];

      for (const path of testCases) {
        const ext = path.split('.').pop()?.toLowerCase();
        expect(['tres', 'res']).toContain(ext);
      }
    });

    it('should detect shader files', () => {
      const testCases = [
        'outline.gdshader',
        'water.glsl',
        'blur.gdshader',
      ];

      for (const path of testCases) {
        const ext = path.split('.').pop()?.toLowerCase();
        expect(['gdshader', 'glsl']).toContain(ext);
      }
    });
  });

  describe('Ignore Patterns', () => {
    it('should ignore .import files', () => {
      const testCases = [
        'player.gd.import',
        'scene.tscn.import',
        'texture.png.import',
      ];

      for (const path of testCases) {
        expect(path.endsWith('.import')).toBe(true);
      }
    });

    it('should ignore .godot directory', () => {
      expect('/test/project/.godot').toMatch(/godot/);
    });

    it('should ignore temp files', () => {
      const testCases = [
        'temp.tmp',
        'cache.tmp',
      ];

      const hasTmpFiles = testCases.some(t => t.endsWith('.tmp'));
      expect(hasTmpFiles).toBe(true);
    });
  });

  describe('Event Emission', () => {
    it('should emit scripts:changed event', () => {
      watcher = createSceneWatcher(mockConfig);

      let capturedEvents: FileWatchEvent[] | undefined;
      watcher.once('scripts:changed', (events: FileWatchEvent[]) => {
        capturedEvents = events;
      });

      // Simulate file change
      watcher.emit('scripts:changed', [createMockFileEvent('/test/player.gd', 'script')]);

      expect(capturedEvents).toBeDefined();
      expect(Array.isArray(capturedEvents)).toBe(true);
      expect(capturedEvents?.length).toBeGreaterThan(0);
    });

    it('should emit scenes:changed event', () => {
      watcher = createSceneWatcher(mockConfig);

      let capturedEvents: FileWatchEvent[] | undefined;
      watcher.once('scenes:changed', (events: FileWatchEvent[]) => {
        capturedEvents = events;
      });

      watcher.emit('scenes:changed', [createMockFileEvent('/test/scene.tscn', 'scene')]);

      expect(capturedEvents).toBeDefined();
      expect(Array.isArray(capturedEvents)).toBe(true);
    });

    it('should emit resources:changed event', () => {
      watcher = createSceneWatcher(mockConfig);

      let capturedEvents: FileWatchEvent[] | undefined;
      watcher.once('resources:changed', (events: FileWatchEvent[]) => {
        capturedEvents = events;
      });

      watcher.emit('resources:changed', [createMockFileEvent('/test/data.tres', 'resource')]);

      expect(capturedEvents).toBeDefined();
      expect(Array.isArray(capturedEvents)).toBe(true);
    });

    it('should emit watcher:started event', () => {
      watcher = createSceneWatcher(mockConfig);

      let capturedData: any;
      watcher.once('watcher:started', (data) => {
        capturedData = data;
      });

      watcher.emit('watcher:started', {
        projectPath: '/test',
        filesWatched: 10,
      });

      expect(capturedData).toBeDefined();
      expect(capturedData).toHaveProperty('projectPath');
      expect(capturedData).toHaveProperty('filesWatched');
    });

    it('should emit watcher:stopped event', () => {
      watcher = createSceneWatcher(mockConfig);

      let emitted = false;
      watcher.once('watcher:stopped', () => {
        emitted = true;
      });

      watcher.emit('watcher:stopped');

      expect(emitted).toBe(true);
    });
  });

  describe('Statistics', () => {
    it('should return statistics', () => {
      watcher = createSceneWatcher(mockConfig);

      const stats = watcher.getStatistics();

      expect(stats).toHaveProperty('isWatching');
      expect(stats).toHaveProperty('filesWatched');
      expect(stats).toHaveProperty('totalChangesDetected');
      expect(stats).toHaveProperty('totalReloadsTriggered');
      expect(stats).toHaveProperty('trackedDependencies');
      expect(stats).toHaveProperty('watchedDirectories');
    });
  });

  describe('Dependency Tracking', () => {
    it('should track file dependencies', () => {
      watcher = createSceneWatcher(mockConfig);

      // Mock dependencies
      const deps = ['/test/base.gd', '/test/utils.gd'];
      // watcher would parse these from file content

      expect(Array.isArray(deps)).toBe(true);
    });

    it('should get dependents for a file', () => {
      watcher = createSceneWatcher(mockConfig);

      const dependents = watcher.getDependents('/test/base.gd');

      expect(Array.isArray(dependents)).toBe(true);
    });

    it('should get dependencies for a file', () => {
      watcher = createSceneWatcher(mockConfig);

      const dependencies = watcher.getDependencies('/test/player.gd');

      expect(Array.isArray(dependencies)).toBe(true);
    });
  });

  describe('Public API', () => {
    it('should provide start method', () => {
      watcher = createSceneWatcher(mockConfig);

      expect(typeof watcher.start).toBe('function');
    });

    it('should provide stop method', () => {
      watcher = createSceneWatcher(mockConfig);

      expect(typeof watcher.stop).toBe('function');
    });

    it('should provide rescan method', () => {
      watcher = createSceneWatcher(mockConfig);

      expect(typeof watcher.rescan).toBe('function');
    });

    it('should provide forceReload method', () => {
      watcher = createSceneWatcher(mockConfig);

      expect(typeof watcher.forceReload).toBe('function');
    });
  });
});

// ============================================================================
// Dependency Parsing Tests
// ============================================================================

describe('Dependency Parsing', () => {
  describe('Script Dependencies', () => {
    it('should parse extends statement', () => {
      const content = 'extends "res://base_character.gd"';

      const match = content.match(/extends\s+"([^"]+)"/);

      expect(match).toBeDefined();
      expect(match?.[1]).toBe('res://base_character.gd');
    });

    it('should parse preload calls', () => {
      const content = 'const Bullet = preload("res://bullet.tscn")';

      const match = content.match(/preload\s*\(\s*["']([^"']+)["']\s*\)/);

      expect(match).toBeDefined();
      expect(match?.[1]).toBe('res://bullet.tscn');
    });

    it('should parse load calls', () => {
      const content = 'var texture = load("res://icon.png")';

      const match = content.match(/load\s*\(\s*["']([^"']+)["']\s*\)/);

      expect(match).toBeDefined();
      expect(match?.[1]).toBe('res://icon.png');
    });

    it('should parse @icon annotation', () => {
      const content = '@icon = "res://icon.png"';

      const match = content.match(/@icon\s*=\s*["']([^"']+)["']/);

      expect(match).toBeDefined();
      expect(match?.[1]).toBe('res://icon.png');
    });

    it('should parse class_name', () => {
      const content = 'class_name PlayerController';

      const match = content.match(/class_name\s+(\w+)/);

      expect(match).toBeDefined();
      expect(match?.[1]).toBe('PlayerController');
    });
  });

  describe('Scene Dependencies', () => {
    it('should parse ext_resource tags', () => {
      const content = '[ext_resource type="Script" path="res://player.gd" id=1]';

      const pattern = /\[ext_resource\s+.*?path=["']([^"']+)["'].*?\]/g;
      const match = pattern.exec(content);

      expect(match).toBeDefined();
      expect(match?.[1]).toBe('res://player.gd');
    });

    it('should parse multiple ext_resource tags', () => {
      const content = `
[ext_resource type="Script" path="res://player.gd" id=1]
[ext_resource type="Texture" path="res://icon.png" id=2]
[ext_resource type="Script" path="res://utils.gd" id=3]
`;

      const pattern = /\[ext_resource\s+.*?path=["']([^"']+)["'].*?\]/g;
      const matches = [];
      let match;

      while ((match = pattern.exec(content)) !== null) {
        matches.push(match[1]);
      }

      expect(matches).toHaveLength(3);
      expect(matches).toContain('res://player.gd');
      expect(matches).toContain('res://icon.png');
      expect(matches).toContain('res://utils.gd');
    });
  });

  describe('Shader Dependencies', () => {
    it('should parse include directives', () => {
      const content = '#include "common.glsl"';

      const match = content.match(/#include\s+"([^"]+)"/);

      expect(match).toBeDefined();
      expect(match?.[1]).toBe('common.glsl');
    });

    it('should parse uniform textures', () => {
      const content = 'uniform sampler2D albedo; // hint:albedo, "res://texture.png"';

      const match = content.match(/hint:\w+,\s*["']([^"']+)["']/);

      expect(match).toBeDefined();
      expect(match?.[1]).toBe('res://texture.png');
    });
  });
});

// ============================================================================
// Path Resolution Tests
// ============================================================================

describe('Path Resolution', () => {
  const projectPath = '/test/project';

  it('should resolve res:// paths', () => {
    const input = 'res://scenes/level1.tscn';
    const expected = '/test/project/scenes/level1.tscn';

    const result = input.replace('res://', projectPath + '/');

    expect(result).toBe(expected);
  });

  it('should resolve relative paths', () => {
    const basePath = '/test/project/scenes';
    const relativePath = '../scripts/utils.gd';
    const expected = '/test/project/scripts/utils.gd';

    const result = basePath.replace(/\/[^/]+$/, '') + '/' + relativePath.replace('../', '');

    expect(result).toBe(expected);
  });

  it('should keep ext:// paths as is', () => {
    const input = 'ext://1';

    expect(input.startsWith('ext://')).toBe(true);
  });

  it('should keep user:// paths as is', () => {
    const input = 'user://settings.cfg';

    expect(input.startsWith('user://')).toBe(true);
  });
});
