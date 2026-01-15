/**
 * SuperInstance.AI Godot Bridge Protocol
 *
 * Optimized protocol for high-performance Theia-Godot communication
 * specifically for in-game vibe-coding use cases.
 */

export interface SceneOperation {
  type: 'add' | 'remove' | 'modify' | 'move';
  node: SceneNode;
  parentId?: string;
  position?: number;
  properties?: Record<string, any>;
  timestamp: number;
}

export interface SceneNode {
  id: string;
  name: string;
  type: string;
  path: string;
  properties: Record<string, any>;
  children: SceneNode[];
  tags: string[];
}

export interface Asset {
  id: string;
  name: string;
  type: 'texture' | 'mesh' | 'audio' | 'script' | 'scene';
  url: string;
  metadata: Record<string, any>;
  size: number;
  lastModified: number;
}

export interface VibeCommand {
  id: string;
  text: string;
  intent: 'scene-modify' | 'asset-create' | 'script-generate' | 'ai-assist';
  confidence: number;
  parameters: Record<string, any>;
  timestamp: number;
}

export interface HotReloadRequest {
  sceneId: string;
  changes: SceneOperation[];
  forceReload?: boolean;
}

export interface PerformanceMetrics {
  responseTime: number;
  memoryUsage: number;
  frameRate: number;
  networkLatency: number;
  timestamp: number;
}

export interface BridgeConfig {
  websocket: {
    url: string;
    maxRetries: number;
    timeout: number;
    compression: boolean;
  };
  performance: {
    hotReloadInterval: number;
    cacheSize: number;
    maxOperationsPerSecond: number;
    optimizeForRealtime: boolean;
  };
  assetLoading: {
    preloadStrategy: 'lazy' | 'eager' | 'adaptive';
    concurrency: number;
    fallbackTimeout: number;
  };
  vibeCoding: {
    realtimeProcessing: boolean;
    commandTimeout: number;
    maxCommandHistory: number;
    aiModel: string;
  };
}