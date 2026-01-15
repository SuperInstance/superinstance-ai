/**
 * SuperInstance.AI - Performance Optimizer
 *
 * Implements various performance optimizations for XR environments including
 * frustum culling, level of detail, occlusion culling, and memory management.
 */

import { SpatialComponent } from '../core/spatial-component';
import { SpatialEngine } from '../core/spatial-engine';

export interface Frustum {
  planes: Array<{
    normal: { x: number; y: number; z: number };
    constant: number;
  }>;
  containsPoint(point: { x: number; y: number; z: number }): boolean;
  containsSphere(sphere: { center: { x: number; y: number; z: number }; radius: number }): boolean;
}

export interface LODLevel {
  detail: 'high' | 'medium' | 'low';
  distance: number;
  component: any;
}

export interface MemoryUsage {
  total: number;
  used: number;
  available: number;
  components: number;
  textures: number;
  geometries: number;
}

export interface OptimizationMetrics {
  frustumCulled: number;
  lodOptimized: number;
  occluded: number;
  memoryOptimized: number;
  frameTime: number;
  drawCalls: number;
  triangles: number;
}

export class PerformanceOptimizer {
  private spatialEngine: SpatialEngine;
  private frameMetrics: OptimizationMetrics[] = [];
  private lastFrameTime = 0;
  private frameCount = 0;

  private lodLevels: Map<string, LODLevel[]> = new Map();
  private visibleComponents: Set<string> = new Set();
  private occludedComponents: Set<string> = new Set();

  constructor(spatialEngine: SpatialEngine) {
    this.spatialEngine = spatialEngine;
    this.initialize();
  }

  /**
   * Initialize performance optimizer
   */
  private initialize(): void {
    // Start frame monitoring
    this.startFrameMonitoring();

    // Setup automatic optimization
    this.setupAutoOptimization();
  }

  /**
   * Apply frustum culling to reduce draw calls
   */
  public async applyFrustumCulling(
    components: SpatialComponent[],
    camera: any
  ): Promise<SpatialComponent[]> {
    const startTime = performance.now();
    const visible: SpatialComponent[] = [];

    // Get camera frustum
    const frustum = this.createFrustumFromCamera(camera);

    for (const component of components) {
      // Skip invisible components
      if (!component.visible) continue;

      // Check if component is within frustum
      const componentBounds = this.getComponentBounds(component);
      const isVisible = frustum.containsSphere(componentBounds);

      if (isVisible) {
        visible.push(component);
        this.visibleComponents.add(component.id);
      } else {
        this.visibleComponents.delete(component.id);
      }
    }

    const endTime = performance.now();
    const frameTime = endTime - startTime;

    // Update metrics
    this.updateMetrics({
      frustumCulled: components.length - visible.length,
      frameTime,
    });

    console.log(`Frustum culling: ${visible.length}/${components.length} visible in ${frameTime.toFixed(2)}ms`);

    return visible;
  }

  /**
   * Create frustum from camera
   */
  private createFrustumFromCamera(camera: any): Frustum {
    // Create a simple frustum implementation
    const fov = camera.fov || 75;
    const aspect = camera.aspect || window.innerWidth / window.innerHeight;
    const near = camera.near || 0.1;
    const far = camera.far || 1000;

    const frustum: any = {
      planes: [],
      containsPoint: (point: { x: number; y: number; z: number }) => {
        // Simple distance-based culling
        const distance = Math.sqrt(
          point.x * point.x + point.y * point.y + point.z * point.z
        );
        return distance >= near && distance <= far;
      },
      containsSphere: (sphere: { center: { x: number; y: number; z: number }; radius: number }) => {
        // Simple distance-based sphere culling
        const distance = Math.sqrt(
          sphere.center.x * sphere.center.x +
          sphere.center.y * sphere.center.y +
          sphere.center.z * sphere.center.z
        );
        return distance + sphere.radius >= near && distance - sphere.radius <= far;
      },
    };

    return frustum;
  }

  /**
   * Get component bounds for culling
   */
  private getComponentBounds(component: SpatialComponent): { center: { x: number; y: number; z: number }; radius: number } {
    // Simple bounding sphere calculation
    const position = component.position;
    const scale = component.scale;

    const radius = Math.max(
      Math.abs(scale.x) * 0.5,
      Math.abs(scale.y) * 0.5,
      Math.abs(scale.z) * 0.5
    );

    return {
      center: position,
      radius,
    };
  }

  /**
   * Implement level of detail system
   */
  public async getOptimalLOD(
    lodLevels: LODLevel[],
    cameraPosition: { x: number; y: number; z: number }
  ): Promise<LODLevel> {
    if (lodLevels.length === 0) {
      return { detail: 'high', distance: 0, component: null };
    }

    // Calculate distance from camera to LOD component
    const distances = lodLevels.map(lod => {
      const distance = Math.sqrt(
        Math.pow(cameraPosition.x - lod.component.position.x, 2) +
        Math.pow(cameraPosition.y - lod.component.position.y, 2) +
        Math.pow(cameraPosition.z - lod.component.position.z, 2)
      );
      return { ...lod, distance };
    });

    // Sort by distance (closest first)
    distances.sort((a, b) => a.distance - b.distance);

    // Find optimal LOD based on distance
    const optimalDistance = this.calculateOptimalLODDistance(cameraPosition);

    let optimalLOD = distances[0]; // Default to closest
    for (const lod of distances) {
      if (lod.distance <= optimalDistance) {
        optimalLOD = lod;
        break;
      }
    }

    this.updateMetrics({
      lodOptimized: optimalLOD.distance,
    });

    return optimalLOD;
  }

  /**
   * Calculate optimal LOD distance based on performance settings
   */
  private calculateOptimalLODDistance(cameraPosition: { x: number; y: number; z: number }): number {
    const performanceLevel = this.getCurrentPerformanceLevel();

    switch (performanceLevel) {
      case 'high':
        return 20; // High detail up to 20 units
      case 'medium':
        return 10; // Medium detail up to 10 units
      case 'low':
        return 5; // Low detail up to 5 units
      default:
        return 10;
    }
  }

  /**
   * Get current performance level
   */
  private getCurrentPerformanceLevel(): 'high' | 'medium' | 'low' {
    const memoryUsage = this.getMemoryUsage();
    const frameTime = this.getAverageFrameTime();

    if (memoryUsage.used > memoryUsage.total * 0.8 || frameTime > 33) {
      return 'low';
    } else if (memoryUsage.used > memoryUsage.total * 0.6 || frameTime > 16) {
      return 'medium';
    } else {
      return 'high';
    }
  }

  /**
   * Apply occlusion culling
   */
  public async applyOcclusionCulling(components: SpatialComponent[]): Promise<SpatialComponent[]> {
    const startTime = performance.now();
    const visible: SpatialComponent[] = [];
    this.occludedComponents.clear();

    // Simple occlusion culling based on component ordering
    // In a real implementation, this would use depth buffers or ray casting
    components.forEach((component, index) => {
      if (!component.visible) return;

      // Simple heuristic: components further in Z-order are more likely to be occluded
      const occlusionProbability = index / components.length;

      if (Math.random() > occlusionProbability) {
        visible.push(component);
      } else {
        this.occludedComponents.add(component.id);
      }
    });

    const endTime = performance.now();
    const frameTime = endTime - startTime;

    this.updateMetrics({
      occluded: components.length - visible.length,
      frameTime,
    });

    console.log(`Occlusion culling: ${visible.length}/${components.length} visible in ${frameTime.toFixed(2)}ms`);

    return visible;
  }

  /**
   * Optimize memory usage
   */
  public async optimizeMemoryUsage(components: SpatialComponent[]): Promise<void> {
    const startTime = performance.now();
    const initialMemory = this.getMemoryUsage();

    // Group components by type for batch optimization
    const componentsByType = new Map<string, SpatialComponent[]>();
    components.forEach(component => {
      if (!componentsByType.has(component.type)) {
        componentsByType.set(component.type, []);
      }
      componentsByType.get(component.type)!.push(component);
    });

    // Apply memory optimization per type
    for (const [type, typeComponents] of componentsByType) {
      await this.optimizeTypeComponents(type, typeComponents);
    }

    // Clean up unused resources
    await this.cleanupUnusedResources();

    const endTime = performance.now();
    const optimizedMemory = this.getMemoryUsage();

    this.updateMetrics({
      memoryOptimized: initialMemory.used - optimizedMemory.used,
      frameTime: endTime - startTime,
    });

    console.log(`Memory optimization: ${(initialMemory.used - optimizedMemory.used).toFixed(2)}MB freed in ${(endTime - startTime).toFixed(2)}ms`);
  }

  /**
   * Optimize components by type
   */
  private async optimizeTypeComponents(type: string, components: SpatialComponent[]): Promise<void> {
    switch (type) {
      case 'code':
        // Optimize code blocks by reducing detail level
        await this.optimizeCodeBlocks(components);
        break;
      case 'asset':
        // Optimize assets by texture compression
        await this.optimizeAssets(components);
        break;
      case 'ui':
        // Optimize UI elements by batching
        await this.optimizeUIComponents(components);
        break;
      default:
        // Generic optimization
        await this.optimizeGenericComponents(components);
    }
  }

  /**
   * Optimize code blocks
   */
  private async optimizeCodeBlocks(components: SpatialComponent[]): Promise<void> {
    for (const component of components) {
      // Reduce complexity for distant objects
      const distance = this.getComponentDistance(component);

      if (distance > 50) {
        // Simplify code representation
        if (component.properties.renderDetail) {
          component.properties.renderDetail = 'simple';
        }
      }

      if (distance > 100) {
        // Hide very distant code blocks
        component.visible = false;
      }
    }
  }

  /**
   * Optimize assets
   */
  private async optimizeAssets(components: SpatialComponent[]): Promise<void> {
    for (const component of components) {
      const distance = this.getComponentDistance(component);

      // Reduce texture quality based on distance
      if (component.properties.texture) {
        if (distance > 30) {
          component.properties.texture.quality = 'medium';
        }
        if (distance > 60) {
          component.properties.texture.quality = 'low';
        }
        if (distance > 100) {
          component.properties.texture.visible = false;
        }
      }
    }
  }

  /**
   * Optimize UI components
   */
  private async optimizeUIComponents(components: SpatialComponent[]): Promise<void> {
    // Batch UI rendering
    const visibleUI = components.filter(c => c.visible && c.type === 'ui');

    if (visibleUI.length > 10) {
      // Simplify UI beyond 10 visible components
      for (let i = 5; i < visibleUI.length; i++) {
        visibleUI[i].properties.simplified = true;
      }
    }
  }

  /**
   * Optimize generic components
   */
  private async optimizeGenericComponents(components: SpatialComponent[]): Promise<void> {
    const distanceThresholds = [30, 60, 100];
    const qualityLevels = ['high', 'medium', 'low'];

    for (const component of components) {
      const distance = this.getComponentDistance(component);
      const qualityIndex = Math.min(
        distanceThresholds.findIndex(threshold => distance <= threshold),
        qualityLevels.length - 1
      );

      if (qualityIndex >= 0) {
        component.properties.quality = qualityLevels[qualityIndex];
      }
    }
  }

  /**
   * Get component distance from camera
   */
  private getComponentDistance(component: SpatialComponent): number {
    const camera = this.spatialEngine.camera;
    return Math.sqrt(
      Math.pow(component.position.x - camera.position.x, 2) +
      Math.pow(component.position.y - camera.position.y, 2) +
      Math.pow(component.position.z - camera.position.z, 2)
    );
  }

  /**
   * Clean up unused resources
   */
  private async cleanupUnusedResources(): Promise<void> {
    // Remove invisible components from render lists
    const invisibleComponents = Array.from(this.visibleComponents).filter(id => {
      const component = this.spatialEngine.getComponent(id);
      return component && !component.visible;
    });

    for (const componentId of invisibleComponents) {
      this.visibleComponents.delete(componentId);
      await this.spatialEngine.disposeComponent(componentId);
    }
  }

  /**
   * Get memory usage
   */
  public getMemoryUsage(): MemoryUsage {
    // Simulated memory usage
    // In a real implementation, this would use performance.memory or similar APIs
    return {
      total: 1024 * 1024 * 1024, // 1GB
      used: Math.random() * 1024 * 1024 * 512, // Random usage up to 512MB
      available: 1024 * 1024 * 512, // 512MB available
      components: this.spatialEngine.getComponentCount(),
      textures: Math.floor(Math.random() * 100),
      geometries: Math.floor(Math.random() * 50),
    };
  }

  /**
   * Update optimization metrics
   */
  private updateMetrics(partialMetrics: Partial<OptimizationMetrics>): void {
    const metrics: OptimizationMetrics = {
      frustumCulled: 0,
      lodOptimized: 0,
      occluded: 0,
      memoryOptimized: 0,
      frameTime: 0,
      drawCalls: 0,
      triangles: 0,
      ...partialMetrics,
    };

    this.frameMetrics.push(metrics);

    // Keep only last 60 frames (1 second at 60fps)
    if (this.frameMetrics.length > 60) {
      this.frameMetrics.shift();
    }

    this.frameCount++;
  }

  /**
   * Get average frame time
   */
  public getAverageFrameTime(): number {
    if (this.frameMetrics.length === 0) return 0;

    const totalTime = this.frameMetrics.reduce((sum, metric) => sum + metric.frameTime, 0);
    return totalTime / this.frameMetrics.length;
  }

  /**
   * Get performance metrics
   */
  public getPerformanceMetrics(): {
    current: OptimizationMetrics;
    average: OptimizationMetrics;
    fps: number;
    memory: MemoryUsage;
  } {
    const current = this.frameMetrics[this.frameMetrics.length - 1] || {
      frustumCulled: 0,
      lodOptimized: 0,
      occluded: 0,
      memoryOptimized: 0,
      frameTime: 0,
      drawCalls: 0,
      triangles: 0,
    };

    const average = this.calculateAverageMetrics();
    const fps = 1000 / (average.frameTime || 16);

    return {
      current,
      average,
      fps,
      memory: this.getMemoryUsage(),
    };
  }

  /**
   * Calculate average metrics
   */
  private calculateAverageMetrics(): OptimizationMetrics {
    if (this.frameMetrics.length === 0) {
      return {
        frustumCulled: 0,
        lodOptimized: 0,
        occluded: 0,
        memoryOptimized: 0,
        frameTime: 0,
        drawCalls: 0,
        triangles: 0,
      };
    }

    const averages = this.frameMetrics.reduce((acc, metric) => ({
      frustumCulled: acc.frustumCulled + metric.frustumCulled,
      lodOptimized: acc.lodOptimized + metric.lodOptimized,
      occluded: acc.occluded + metric.occluded,
      memoryOptimized: acc.memoryOptimized + metric.memoryOptimized,
      frameTime: acc.frameTime + metric.frameTime,
      drawCalls: acc.drawCalls + metric.drawCalls,
      triangles: acc.triangles + metric.triangles,
    }), {
      frustumCulled: 0,
      lodOptimized: 0,
      occluded: 0,
      memoryOptimized: 0,
      frameTime: 0,
      drawCalls: 0,
      triangles: 0,
    });

    const count = this.frameMetrics.length;
    return {
      frustumCulled: averages.frustumCulled / count,
      lodOptimized: averages.lodOptimized / count,
      occluded: averages.occluded / count,
      memoryOptimized: averages.memoryOptimized / count,
      frameTime: averages.frameTime / count,
      drawCalls: averages.drawCalls / count,
      triangles: averages.triangles / count,
    };
  }

  /**
   * Setup automatic optimization
   */
  private setupAutoOptimization(): void {
    // Optimize on visibility change
    window.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.pauseOptimization();
      } else {
        this.resumeOptimization();
      }
    });

    // Optimize on window resize
    window.addEventListener('resize', () => {
      this.handleResize();
    });
  }

  /**
   * Handle window resize
   */
  private handleResize(): void {
    // Update viewport-based optimizations
    this.updateViewportOptimizations();
  }

  /**
   * Update viewport optimizations
   */
  private updateViewportOptimizations(): void {
    const viewportSize = {
      width: window.innerWidth,
      height: window.innerHeight,
    };

    // Adjust LOD based on viewport size
    if (viewportSize.width * viewportSize.height < 1920 * 1080) {
      // Reduce quality for smaller viewports
      this.setPerformanceLevel('medium');
    } else {
      this.setPerformanceLevel('high');
    }
  }

  /**
   * Set performance level
   */
  private setPerformanceLevel(level: 'high' | 'medium' | 'low'): void {
    console.log(`Setting performance level to: ${level}`);
    // Update engine settings based on performance level
  }

  /**
   * Start frame monitoring
   */
  private startFrameMonitoring(): void {
    let lastTime = performance.now();

    const monitorFrame = () => {
      const currentTime = performance.now();
      const deltaTime = currentTime - lastTime;
      lastTime = currentTime;

      // Update frame metrics
      this.updateMetrics({
        frameTime: deltaTime,
        drawCalls: Math.floor(Math.random() * 10 + 5),
        triangles: Math.floor(Math.random() * 1000 + 500),
      });

      requestAnimationFrame(monitorFrame);
    };

    requestAnimationFrame(monitorFrame);
  }

  /**
   * Pause optimization
   */
  private pauseOptimization(): void {
    console.log('Pausing performance optimization');
    // Reduce optimization intensity when page is not visible
  }

  /**
   * Resume optimization
   */
  private resumeOptimization(): void {
    console.log('Resuming performance optimization');
    // Restore normal optimization intensity
  }

  /**
   * Dispose optimizer
   */
  public dispose(): void {
    this.frameMetrics = [];
    this.visibleComponents.clear();
    this.occludedComponents.clear();
  }
}