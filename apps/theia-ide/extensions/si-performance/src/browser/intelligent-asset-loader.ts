/**
 * Intelligent Asset Loading System for SuperInstance.AI
 *
 * Implements smart asset loading with:
 * - Predictive preloading based on user behavior
 * - Priority-based loading queues
 * - Progressive asset enhancement
 * - Memory-aware loading strategies
 * - Network-aware optimization
 *
 * @priority 2: Intelligent Asset Loading
 */

import { injectable, inject } from '@theia/core';
import { PreferenceService } from '@theia/core/lib/browser/preferences/preference-service';
import { Event, Emitter } from '@theia/core';

export interface Asset {
  id: string;
  type: '2d' | '3d' | 'audio' | 'texture' | 'shader' | 'model';
  url: string;
  priority: 'critical' | 'high' | 'normal' | 'low';
  size: number;
  estimatedLoadTime: number;
  dependencies?: string[];
}

export interface LoadProgress {
  assetId: string;
  loaded: number;
  total: number;
  speed: number; // bytes per second
  estimatedTimeRemaining: number;
}

export interface AssetLoadResult {
  assetId: string;
  success: boolean;
  error?: string;
  loadTime: number;
  actualSize: number;
}

@injectable()
export class IntelligentAssetLoader {

  private assets = new Map<string, Asset>();
  private loadingAssets = new Map<string, Promise<AssetLoadResult>>();
  private loadedAssets = new Set<string>();
  private failedAssets = new Set<string>();

  private highPriorityQueue: string[] = [];
  private normalPriorityQueue: string[] = [];
  private lowPriorityQueue: string[] = [];

  private progressEmitter = new Emitter<LoadProgress>();
  private completeEmitter = new Emitter<AssetLoadResult>();

  private networkMonitor = new NetworkMonitor();
  private memoryMonitor = new MemoryMonitor();
  private behaviorPredictor = new AssetBehaviorPredictor();

  private maxConcurrentLoads = 3;
  private currentConcurrentLoads = 0;

  private prefetchStrategy: 'aggressive' | 'conservative' = 'conservative';

  constructor(@inject(PreferenceService) private preferenceService: PreferenceService) {
    this.initializeAssetSystem();
  }

  get onProgress(): Event<LoadProgress> {
    return this.progressEmitter.event;
  }

  get onComplete(): Event<AssetLoadResult> {
    return this.completeEmitter.event;
  }

  private async initializeAssetSystem(): Promise<void> {
    // Initialize asset database
    await this.initializeAssetDatabase();

    // Setup monitoring
    this.networkMonitor.start();
    this.memoryMonitor.start();

    // Determine prefetch strategy based on device capabilities
    this.determinePrefetchStrategy();

    // Start loading queue processor
    this.startQueueProcessor();

    // Setup predictive preloading
    this.setupPredictivePreloading();
  }

  private async initializeAssetDatabase(): Promise<void> {
    // Load common asset definitions
    const commonAssets: Asset[] = [
      // 2D Assets
      {
        id: 'ui-spritesheet',
        type: '2d',
        url: '/assets/ui/spritesheet.png',
        priority: 'critical',
        size: 1024 * 512, // 512KB
        estimatedLoadTime: 200
      },
      {
        id: 'character-sprites',
        type: '2d',
        url: '/assets/characters/sprites.png',
        priority: 'high',
        size: 2048 * 1024, // 2MB
        estimatedLoadTime: 800
      },
      {
        id: 'environment-tiles',
        type: '2d',
        url: '/assets/environment/tileset.png',
        priority: 'normal',
        size: 4096 * 2048, // 8MB
        estimatedLoadTime: 1500
      },

      // 3D Models
      {
        id: 'character-base',
        type: '3d',
        url: '/assets/3d/character-base.glb',
        priority: 'high',
        size: 5 * 1024 * 1024, // 5MB
        estimatedLoadTime: 1000
      },
      {
        id: 'tree-model',
        type: '3d',
        url: '/assets/3d/tree.glb',
        priority: 'normal',
        size: 2 * 1024 * 1024, // 2MB
        estimatedLoadTime: 600
      },

      // Audio
      {
        id: 'ambient-sound',
        type: 'audio',
        url: '/audio/ambient.mp3',
        priority: 'normal',
        size: 512 * 1024, // 512KB
        estimatedLoadTime: 300
      },
      {
        id: 'ui-sounds',
        type: 'audio',
        url: '/audio/ui-sounds.ogg',
        priority: 'high',
        size: 256 * 1024, // 256KB
        estimatedLoadTime: 150
      }
    ];

    // Register assets
    for (const asset of commonAssets) {
      this.registerAsset(asset);
    }
  }

  private determinePrefetchStrategy(): void {
    const connection = navigator.connection as any;
    const deviceMemory = (navigator as any).deviceMemory || 4;

    // Conservative strategy for poor connections or low memory
    if (connection?.effectiveType === 'slow-2g' ||
        connection?.downlink < 1 ||
        deviceMemory < 4) {
      this.prefetchStrategy = 'conservative';
      this.maxConcurrentLoads = 1;
    } else {
      this.prefetchStrategy = 'aggressive';
      this.maxConcurrentLoads = 3;
    }
  }

  private setupPredictivePreloading(): void {
    // Predict next assets based on current context
    this.behaviorPredictor.onContextChange(async (context) => {
      const predictedAssets = this.behaviorPredictor.predictNextAssets(context);

      for (const assetId of predictedAssets) {
        const asset = this.assets.get(assetId);
        if (asset && !this.isAssetLoaded(assetId) && !this.isAssetLoading(assetId)) {
          await this.prefetchAsset(assetId);
        }
      }
    });
  }

  registerAsset(asset: Asset): void {
    this.assets.set(asset.id, asset);

    // Add to appropriate queue based on priority
    switch (asset.priority) {
      case 'critical':
        this.highPriorityQueue.unshift(asset.id);
        break;
      case 'high':
        this.highPriorityQueue.push(asset.id);
        break;
      case 'normal':
        this.normalPriorityQueue.push(asset.id);
        break;
      case 'low':
        this.lowPriorityQueue.push(asset.id);
        break;
    }
  }

  async loadAsset(assetId: string, options?: {
    priority?: 'critical' | 'high' | 'normal' | 'low';
    immediate?: boolean;
  }): Promise<AssetLoadResult> {
    const asset = this.assets.get(assetId);
    if (!asset) {
      throw new Error(`Asset not found: ${assetId}`);
    }

    // Update priority if specified
    if (options?.priority) {
      asset.priority = options.priority;
      this.reprioritizeAsset(assetId);
    }

    // Check if already loaded
    if (this.isAssetLoaded(assetId)) {
      return {
        assetId,
        success: true,
        loadTime: 0,
        actualSize: asset.size
      };
    }

    // Check if currently loading
    if (this.isAssetLoading(assetId)) {
      return this.loadingAssets.get(assetId)!;
    }

    // Start loading
    const loadPromise = this.performAssetLoad(asset);
    this.loadingAssets.set(assetId, loadPromise);

    try {
      const result = await loadPromise;
      this.loadedAssets.add(assetId);
      return result;
    } catch (error) {
      this.failedAssets.add(assetId);
      throw error;
    } finally {
      this.loadingAssets.delete(assetId);
      this.currentConcurrentLoads--;
    }
  }

  private async performAssetLoad(asset: Asset): Promise<AssetLoadResult> {
    const startTime = performance.now();

    try {
      // Check memory availability
      await this.memoryMonitor.waitForMemoryAvailable(asset.size);

      // Create appropriate loader based on asset type
      const loader = this.createLoader(asset.type);

      // Load with progress tracking
      const loaded = await loader.load(asset.url, (progress) => {
        this.progressEmitter.fire({
          assetId: asset.id,
          loaded: progress.loaded,
          total: progress.total,
          speed: progress.speed,
          estimatedTimeRemaining: progress.estimatedTimeRemaining
        });
      });

      const loadTime = performance.now() - startTime;

      // Cache the loaded asset
      await this.cacheAsset(asset.id, loaded);

      return {
        assetId: asset.id,
        success: true,
        loadTime,
        actualSize: asset.size
      };
    } catch (error) {
      const loadTime = performance.now() - startTime;
      return {
        assetId: asset.id,
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        loadTime,
        actualSize: 0
      };
    }
  }

  private createLoader(type: Asset['type']) {
    switch (type) {
      case '2d':
      case 'texture':
        return new ImageLoader();
      case '3d':
      case 'model':
        return new ModelLoader();
      case 'audio':
        return new AudioLoader();
      case 'shader':
        return new ShaderLoader();
      default:
        return new GenericLoader();
    }
  }

  private async cacheAsset(assetId: string, data: any): Promise<void> {
    // Use appropriate caching strategy
    if (this.memoryMonitor.hasMemory(data.byteLength || 0)) {
      // Memory cache
      (window as any).siAssetCache = (window as any).siAssetCache || new Map();
      (window as any).siAssetCache.set(assetId, data);
    } else {
      // Storage cache
      try {
        await localStorage.setItem(`asset_${assetId}`, JSON.stringify({
          data,
          timestamp: Date.now()
        }));
      } catch (error) {
        console.warn('Failed to cache asset to localStorage', error);
      }
    }
  }

  async prefetchAsset(assetId: string): Promise<void> {
    const asset = this.assets.get(assetId);
    if (!asset || this.isAssetLoaded(assetId) || this.isAssetLoading(assetId)) {
      return;
    }

    // Check if we have capacity for prefetching
    if (this.currentConcurrentLoads >= this.maxConcurrentLoads) {
      return;
    }

    // Load with low priority
    return this.loadAsset(assetId, {
      priority: 'low',
      immediate: true
    });
  }

  private startQueueProcessor(): void {
    // Process high priority queue first
    setInterval(() => {
      if (this.currentConcurrentLoads >= this.maxConcurrentLoads) {
        return;
      }

      // Check high priority queue
      if (this.highPriorityQueue.length > 0) {
        const assetId = this.highPriorityQueue.shift()!;
        this.processQueueItem(assetId, 'critical');
        return;
      }

      // Check normal priority queue
      if (this.normalPriorityQueue.length > 0) {
        const assetId = this.normalPriorityQueue.shift()!;
        this.processQueueItem(assetId, 'high');
        return;
      }

      // Check low priority queue (prefetching)
      if (this.lowPriorityQueue.length > 0 && this.prefetchStrategy === 'aggressive') {
        const assetId = this.lowPriorityQueue.shift()!;
        this.processQueueItem(assetId, 'low');
      }
    }, 100);
  }

  private async processQueueItem(assetId: string, priority: string): Promise<void> {
    this.currentConcurrentLoads++;

    try {
      await this.loadAsset(assetId, {
        priority: priority as any
      });
    } finally {
      this.currentConcurrentLoads--;
    }
  }

  private reprioritizeAsset(assetId: string): void {
    // Remove from current queue
    this.highPriorityQueue = this.highPriorityQueue.filter(id => id !== assetId);
    this.normalPriorityQueue = this.normalPriorityQueue.filter(id => id !== assetId);
    this.lowPriorityQueue = this.lowPriorityQueue.filter(id => id !== assetId);

    // Add to new queue
    const asset = this.assets.get(assetId);
    if (asset) {
      this.registerAsset(asset);
    }
  }

  isAssetLoaded(assetId: string): boolean {
    return this.loadedAssets.has(assetId);
  }

  isAssetLoading(assetId: string): boolean {
    return this.loadingAssets.has(assetId);
  }

  getAsset(assetId: string): Asset | undefined {
    return this.assets.get(assetId);
  }

  async optimizeForContext(context: {
    currentScene?: string;
    userActions?: string[];
    performanceMetrics?: PerformanceMetrics;
  }): Promise<void> {
    // Load critical assets for current context
    const criticalAssets = this.behaviorPredictor.getCriticalAssets(context);

    for (const assetId of criticalAssets) {
      await this.loadAsset(assetId, {
        priority: 'critical',
        immediate: true
      });
    }

    // Prefetch likely next assets
    const predictedAssets = this.behaviorPredictor.predictNextAssets(context);

    for (const assetId of predictedAssets.slice(0, 3)) { // Limit to top 3 predictions
      await this.prefetchAsset(assetId);
    }
  }
}

/**
 * Asset Type Specific Loaders
 */
class ImageLoader {
  async load(url: string, onProgress?: (progress: LoadProgress) => void): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';

      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Failed to load image: ${url}`));

      // Simulate progress tracking
      if (onProgress) {
        const startTime = Date.now();
        const checkProgress = () => {
          if (img.complete) {
            onProgress({
              assetId: url,
              loaded: img.width * img.height * 4, // Approximate
              total: img.width * img.height * 4,
              speed: img.width * img.height * 4 / (Date.now() - startTime) * 1000,
              estimatedTimeRemaining: 0
            });
          }
        };

        img.addEventListener('load', checkProgress);
        img.addEventListener('error', checkProgress);
      }

      img.src = url;
    });
  }
}

class ModelLoader {
  async load(url: string, onProgress?: (progress: LoadProgress) => void): Promise<any> {
    // Implementation for 3D model loading (GLTF, etc.)
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to load model: ${url}`);
    }

    const arrayBuffer = await response.arrayBuffer();

    if (onProgress) {
      onProgress({
        assetId: url,
        loaded: arrayBuffer.byteLength,
        total: arrayBuffer.byteLength,
        speed: arrayBuffer.byteLength / 1000, // Mock speed
        estimatedTimeRemaining: 0
      });
    }

    // Return the raw data for now
    return arrayBuffer;
  }
}

class AudioLoader {
  async load(url: string, onProgress?: (progress: LoadProgress) => void): Promise<HTMLAudioElement> {
    return new Promise((resolve, reject) => {
      const audio = new Audio();
      audio.crossOrigin = 'anonymous';

      audio.onloadeddata = () => resolve(audio);
      audio.onerror = () => reject(new Error(`Failed to load audio: ${url}`));

      if (onProgress) {
        const handleProgress = () => {
          if (audio.buffered.length > 0) {
            const buffered = audio.buffered.end(0);
            const total = audio.duration;
            onProgress({
              assetId: url,
              loaded: buffered,
              total,
              speed: buffered / 1000,
              estimatedTimeRemaining: (total - buffered) / (buffered / 1000)
            });
          }
        };

        audio.addEventListener('progress', handleProgress);
      }

      audio.src = url;
    });
  }
}

class ShaderLoader {
  async load(url: string): Promise<string> {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to load shader: ${url}`);
    }
    return response.text();
  }
}

class GenericLoader {
  async load(url: string): Promise<any> {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to load resource: ${url}`);
    }
    return response.json();
  }
}

/**
 * Network Monitor for Adaptive Loading
 */
class NetworkMonitor {
  private connection?: any;
  private lastCheck = 0;
  private currentSpeed = 0;

  start(): void {
    if ('connection' in navigator) {
      this.connection = (navigator as any).connection;
      this.connection.addEventListener('change', () => this.updateNetworkInfo());
    }

    this.updateNetworkInfo();
  }

  private updateNetworkInfo(): void {
    const now = Date.now();
    if (now - this.lastCheck < 5000) return; // Throttle updates

    this.lastCheck = now;

    if (this.connection) {
      const effectiveType = this.connection.effectiveType;
      const downlink = this.connection.downlink;

      // Estimate current speed based on connection type
      switch (effectiveType) {
        case '4g':
          this.currentSpeed = downlink * 1024 * 1024 * 0.8; // 80% of advertised speed
          break;
        case '3g':
          this.currentSpeed = downlink * 1024 * 1024 * 0.6;
          break;
        case '2g':
          this.currentSpeed = downlink * 1024 * 1024 * 0.4;
          break;
        case 'slow-2g':
          this.currentSpeed = downlink * 1024 * 1024 * 0.2;
          break;
        default:
          this.currentSpeed = 1024 * 1024; // 1MB default
      }
    }
  }

  getCurrentSpeed(): number {
    return this.currentSpeed;
  }

  isSlowConnection(): boolean {
    return this.currentSpeed < 512 * 1024; // < 512KB/s
  }
}

/**
 * Memory Monitor for Capacity Management
 */
class MemoryMonitor {
  private memoryPressureThreshold = 0.8; // 80% memory usage
  private checkInterval = 5000;
  private memoryAvailable = true;

  start(): void {
    setInterval(() => this.checkMemory(), this.checkInterval);
  }

  private async checkMemory(): Promise<void> {
    try {
      if ('memory' in performance) {
        const memory = (performance as any).memory;
        const usageRatio = memory.usedJSHeapSize / memory.jsHeapSizeLimit;

        if (usageRatio > this.memoryPressureThreshold) {
          this.memoryAvailable = false;
          this.emitMemoryWarning(usageRatio);
        } else {
          this.memoryAvailable = true;
        }
      }
    } catch (error) {
      console.warn('Memory check failed:', error);
    }
  }

  async waitForMemoryRequired(requiredBytes: number): Promise<void> {
    return new Promise((resolve) => {
      const check = () => {
        if (this.hasMemory(requiredBytes)) {
          resolve();
        } else {
          setTimeout(check, 1000);
        }
      };
      check();
    });
  }

  hasMemory(requiredBytes: number): boolean {
    if ('memory' in performance) {
      const memory = (performance as any).memory;
      const available = memory.jsHeapSizeLimit - memory.usedJSHeapSize;
      return available >= requiredBytes;
    }
    return true; // Assume memory is available if we can't check
  }

  private emitMemoryWarning(usageRatio: number): void {
    console.warn(`Memory warning: ${Math.round(usageRatio * 100)}% usage`);
    // Could emit event for system to respond (e.g., clear cache)
  }
}

/**
 * Asset Behavior Predictor
 */
class AssetBehaviorPredictor {
  private currentContext: any = {};
  private userBehaviorHistory: any[] = [];

  onContextChange: (context: any) => void;

  updateContext(context: any): void {
    this.currentContext = { ...this.currentContext, ...context };

    // Store behavior history
    this.userBehaviorHistory.push({
      timestamp: Date.now(),
      context: this.currentContext
    });

    // Keep only recent history
    if (this.userBehaviorHistory.length > 100) {
      this.userBehaviorHistory = this.userBehaviorHistory.slice(-100);
    }

    if (this.onContextChange) {
      this.onContextChange(this.currentContext);
    }
  }

  predictNextAssets(context: any): string[] {
    // Simple rule-based prediction
    const predictions: string[] = [];

    // Predict based on current scene
    if (context.currentScene?.includes('forest')) {
      predictions.push('tree-model', 'bush-model', 'leaf-texture');
    }

    // Predict based on user actions
    if (context.userActions?.includes('create-character')) {
      predictions.push('character-base', 'character-sprites');
    }

    if (context.userActions?.includes('place-object')) {
      predictions.push('tree-model', 'rock-model', 'grass-texture');
    }

    // Always predict UI assets
    predictions.push('ui-spritesheet', 'ui-sounds');

    return predictions;
  }

  getCriticalAssets(context: any): string[] {
    // Return absolutely essential assets
    const critical = ['ui-spritesheet'];

    // Add scene-specific critical assets
    if (context.currentScene) {
      if (context.currentScene.includes('character')) {
        critical.push('character-base');
      }
      if (context.currentScene.includes('game')) {
        critical.push('ambient-sound');
      }
    }

    return critical;
  }

  analyzePatterns(): any {
    // Analyze user behavior patterns
    if (this.userBehaviorHistory.length < 10) {
      return { patterns: [], confidence: 0 };
    }

    const patterns = this.findCommonSequences();
    return {
      patterns,
      confidence: patterns.length > 0 ? 0.8 : 0.2
    };
  }

  private findCommonSequences(): any[] {
    // Simple sequence finding algorithm
    const sequences = new Map<string, number>();

    for (let i = 0; i < this.userBehaviorHistory.length - 2; i++) {
      const sequence = [
        this.userBehaviorHistory[i].context.currentScene,
        this.userBehaviorHistory[i + 1].context.userActions?.[0],
        this.userBehaviorHistory[i + 2].context.currentScene
      ].filter(Boolean).join('->');

      sequences.set(sequence, (sequences.get(sequence) || 0) + 1);
    }

    return Array.from(sequences.entries())
      .filter(([, count]) => count > 2)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([pattern]) => pattern);
  }
}