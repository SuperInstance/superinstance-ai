/**
 * SuperInstance.AI - Spatial Computing Engine
 *
 * Core spatial computing engine that orchestrates all spatial operations,
 * manages 3D environments, and coordinates between different XR systems.
 *
 * @module SpatialEngine
 * @description
 * Provides the foundational engine for spatial computing operations including:
 * - 3D scene management and rendering
 * - Spatial coordinate system handling
 * - Component lifecycle management
 * - Performance optimization
 * - Integration with external XR systems
 */

import { EventEmitter } from 'events';
import * as THREE from 'three';
import { SpatialSession } from './spatial-session';
import { SpatialEnvironment } from './spatial-environment';
import { SpatialComponent } from './spatial-component';
import { SpatialConfig } from '../config/spatial-config';

export interface SpatialEngineOptions extends Partial<SpatialConfig> {
  /** Initial environment configuration */
  environment?: Partial<SpatialEnvironment>;
  /** Camera configuration */
  camera?: {
    position?: [number, number, number];
    target?: [number, number, number];
    fov?: number;
  };
}

/**
 * Main spatial computing engine that manages all spatial operations
 */
export class SpatialEngine extends EventEmitter {
  private static instance: SpatialEngine;
  private initialized = false;
  private destroyed = false;

  // Core components
  public scene: THREE.Scene;
  public camera: THREE.PerspectiveCamera;
  public renderer: THREE.WebGLRenderer;
  private environment: SpatialEnvironment;
  private sessions: Map<string, SpatialSession>;
  private components: Map<string, SpatialComponent>;
  private animationFrameId: number | null = null;

  // Performance monitoring
  private performanceMonitor: PerformanceMonitor;
  private lastFrameTime = 0;
  private frameCount = 0;
  private fpsUpdateInterval: number | null = null;

  // Configuration
  private config: SpatialConfig;

  constructor(options: SpatialEngineOptions = {}) {
    super();
    this.config = new SpatialConfig(options);

    this.initializeCoreComponents(options);
    this.setupEventListeners();
  }

  /**
   * Get singleton instance of SpatialEngine
   */
  public static getInstance(options?: SpatialEngineOptions): SpatialEngine {
    if (!SpatialEngine.instance) {
      SpatialEngine.instance = new SpatialEngine(options);
    }
    return SpatialEngine.instance;
  }

  /**
   * Initialize core spatial engine components
   */
  private initializeCoreComponents(options: SpatialEngineOptions): void {
    // Initialize Three.js scene
    this.scene = new THREE.Scene();
    this.scene.name = 'spatial-scene';

    // Initialize camera
    const cameraConfig = options.camera || {};
    this.camera = new THREE.PerspectiveCamera(
      cameraConfig.fov || 75,
      window.innerWidth / window.innerHeight,
      0.1,
      1000
    );
    this.camera.position.set(
      cameraConfig.position?.[0] || 0,
      cameraConfig.position?.[1] || 0,
      cameraConfig.position?.[2] || 5
    );
    this.camera.lookAt(
      cameraConfig.target?.[0] || 0,
      cameraConfig.target?.[1] || 0,
      cameraConfig.target?.[2] || 0
    );

    // Initialize renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;

    // Initialize environment
    this.environment = new SpatialEnvironment(options.environment);

    // Initialize collections
    this.sessions = new Map();
    this.components = new Map();
    this.performanceMonitor = new PerformanceMonitor();

    // Add basic lighting
    this.setupLighting();
  }

  /**
   * Setup basic lighting for the scene
   */
  private setupLighting(): void {
    // Ambient light
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
    ambientLight.name = 'ambient-light';
    this.scene.add(ambientLight);

    // Directional light
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(5, 10, 5);
    directionalLight.castShadow = true;
    directionalLight.shadow.mapSize.width = 2048;
    directionalLight.shadow.mapSize.height = 2048;
    directionalLight.shadow.camera.near = 0.5;
    directionalLight.shadow.camera.far = 500;
    directionalLight.shadow.camera.left = -10;
    directionalLight.shadow.camera.right = 10;
    directionalLight.shadow.camera.top = 10;
    directionalLight.shadow.camera.bottom = -10;
    directionalLight.name = 'directional-light';
    this.scene.add(directionalLight);

    this.environment.lights.push(ambientLight, directionalLight);
  }

  /**
   * Setup event listeners
   */
  private setupEventListeners(): void {
    // Window resize handler
    window.addEventListener('resize', this.handleResize.bind(this));

    // Visibility change handler
    document.addEventListener('visibilitychange', this.handleVisibilityChange.bind(this));

    // Performance monitoring
    this.fpsUpdateInterval = window.setInterval(() => {
      this.updatePerformanceMetrics();
    }, this.config.performance.metricsPollingInterval);
  }

  /**
   * Initialize the spatial engine
   */
  public async initialize(): Promise<void> {
    if (this.initialized || this.destroyed) return;

    try {
      console.log('Initializing Spatial Engine...');

      // Initialize environment
      await this.environment.initialize();

      // Setup default spatial session
      await this.createSession('default');

      // Setup performance monitoring
      this.performanceMonitor.start();

      // Start rendering loop
      this.startRenderLoop();

      this.initialized = true;
      this.emit('initialized');

      console.log('Spatial Engine initialized successfully');
    } catch (error) {
      console.error('Failed to initialize Spatial Engine:', error);
      this.emit('error', error);
      throw error;
    }
  }

  /**
   * Create a new spatial session
   */
  public async createSession(id: string, options?: any): Promise<SpatialSession> {
    if (this.sessions.has(id)) {
      throw new Error(`Session with ID '${id}' already exists`);
    }

    const session = new SpatialSession(id, {
      engine: this,
      ...options
    });

    await session.initialize();
    this.sessions.set(id, session);

    this.emit('sessionCreated', session);
    return session;
  }

  /**
   * Get a spatial session by ID
   */
  public getSession(id: string): SpatialSession | undefined {
    return this.sessions.get(id);
  }

  /**
   * Remove a spatial session
   */
  public async removeSession(id: string): Promise<void> {
    const session = this.sessions.get(id);
    if (session) {
      await session.destroy();
      this.sessions.delete(id);
      this.emit('sessionRemoved', id);
    }
  }

  /**
   * Add a spatial component to the engine
   */
  public addComponent(component: SpatialComponent): void {
    this.components.set(component.id, component);
    this.scene.add(component.mesh);
    this.emit('componentAdded', component);
  }

  /**
   * Update a spatial component
   */
  public updateComponent(id: string, updates: Partial<SpatialComponent>): void {
    const component = this.components.get(id);
    if (component) {
      Object.assign(component, updates);
      component.syncMesh();
      this.emit('componentUpdated', component);
    }
  }

  /**
   * Remove a spatial component
   */
  public removeComponent(id: string): void {
    const component = this.components.get(id);
    if (component) {
      this.scene.remove(component.mesh);
      this.components.delete(id);
      component.destroy();
      this.emit('componentRemoved', id);
    }
  }

  /**
   * Get a spatial component by ID
   */
  public getComponent(id: string): SpatialComponent | undefined {
    return this.components.get(id);
  }

  /**
   * Start the render loop
   */
  private startRenderLoop(): void {
    const render = (time: number) => {
      if (!this.initialized || this.destroyed) return;

      const deltaTime = time - this.lastFrameTime;
      this.lastFrameTime = time;

      // Update frame count
      this.frameCount++;

      // Update animations and physics
      this.updateAnimations(deltaTime);

      // Update spatial sessions
      this.updateSessions(deltaTime);

      // Render the scene
      this.render();

      // Continue the loop
      this.animationFrameId = requestAnimationFrame(render);
    };

    this.animationFrameId = requestAnimationFrame(render);
  }

  /**
   * Update animations for all components
   */
  private updateAnimations(deltaTime: number): void {
    for (const component of this.components.values()) {
      component.update(deltaTime);
    }
  }

  /**
   * Update all spatial sessions
   */
  private updateSessions(deltaTime: number): void {
    for (const session of this.sessions.values()) {
      session.update(deltaTime);
    }
  }

  /**
   * Render the scene
   */
  private render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  /**
   * Update performance metrics
   */
  private updatePerformanceMetrics(): void {
    if (!this.lastFrameTime) {
      this.lastFrameTime = performance.now();
      return;
    }

    const currentTime = performance.now();
    const deltaTime = currentTime - this.lastFrameTime;
    const fps = Math.round(1000 / deltaTime);

    // Update performance monitor
    this.performanceMonitor.update({
      fps,
      frameTime: deltaTime,
      componentCount: this.components.size,
      sessionCount: this.sessions.size,
      memoryUsage: (performance as any).memory?.usedJSHeapSize || 0,
    });

    // Check performance thresholds
    if (fps < this.config.performance.minFPS) {
      this.emit('performanceWarning', {
        type: 'lowFPS',
        current: fps,
        threshold: this.config.performance.minFPS,
      });
    }

    this.lastFrameTime = currentTime;
  }

  /**
   * Handle window resize
   */
  private handleResize(): void {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.emit('resized', {
      width: window.innerWidth,
      height: window.innerHeight,
    });
  }

  /**
   * Handle visibility change
   */
  private handleVisibilityChange(): void {
    if (document.visibilityState === 'hidden') {
      this.pause();
    } else {
      this.resume();
    }
  }

  /**
   * Pause the spatial engine
   */
  public pause(): void {
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }

    if (this.fpsUpdateInterval) {
      clearInterval(this.fpsUpdateInterval);
      this.fpsUpdateInterval = null;
    }

    this.emit('paused');
  }

  /**
   * Resume the spatial engine
   */
  public resume(): void {
    if (!this.initialized) return;

    this.startRenderLoop();
    this.fpsUpdateInterval = window.setInterval(() => {
      this.updatePerformanceMetrics();
    }, this.config.performance.metricsPollingInterval);

    this.emit('resumed');
  }

  /**
   * Destroy the spatial engine
   */
  public async destroy(): Promise<void> {
    if (this.destroyed) return;

    console.log('Destroying Spatial Engine...');

    // Pause first
    this.pause();

    // Destroy all sessions
    for (const [id, session] of this.sessions) {
      await session.destroy();
    }
    this.sessions.clear();

    // Remove all components
    for (const [id, component] of this.components) {
      this.scene.remove(component.mesh);
      component.destroy();
    }
    this.components.clear();

    // Dispose of Three.js objects
    this.renderer.dispose();
    this.environment.destroy();

    this.destroyed = true;
    this.initialized = false;
    this.emit('destroyed');

    console.log('Spatial Engine destroyed');
  }

  /**
   * Get the current performance metrics
   */
  public getPerformanceMetrics(): PerformanceMonitor.Metrics {
    return this.performanceMonitor.getMetrics();
  }

  /**
   * Get the current configuration
   */
  public getConfig(): SpatialConfig {
    return this.config;
  }

  /**
   * Update the configuration
   */
  public updateConfig(updates: Partial<SpatialConfig>): void {
    this.config.update(updates);
    this.emit('configUpdated', this.config);
  }

  /**
   * Check if the engine is initialized
   */
  public isInitialized(): boolean {
    return this.initialized;
  }

  /**
   * Check if the engine is destroyed
   */
  public isDestroyed(): boolean {
    return this.destroyed;
  }
}

/**
 * Performance monitoring class
 */
class PerformanceMonitor {
  private metrics: PerformanceMonitor.Metrics;
  private updateCallbacks: ((metrics: PerformanceMonitor.Metrics) => void)[] = [];

  constructor() {
    this.metrics = {
      fps: 60,
      frameTime: 16,
      componentCount: 0,
      sessionCount: 0,
      memoryUsage: 0,
      lastUpdated: Date.now(),
    };
  }

  public start(): void {
    console.log('Performance monitoring started');
  }

  public update(metrics: Partial<PerformanceMonitor.Metrics>): void {
    this.metrics = { ...this.metrics, ...metrics, lastUpdated: Date.now() };

    // Notify callbacks
    this.updateCallbacks.forEach(callback => callback(this.metrics));
  }

  public getMetrics(): PerformanceMonitor.Metrics {
    return { ...this.metrics };
  }

  public onUpdate(callback: (metrics: PerformanceMonitor.Metrics) => void): void {
    this.updateCallbacks.push(callback);
  }

  public removeUpdateCallback(callback: (metrics: PerformanceMonitor.Metrics) => void): void {
    const index = this.updateCallbacks.indexOf(callback);
    if (index > -1) {
      this.updateCallbacks.splice(index, 1);
    }
  }
}

export namespace PerformanceMonitor {
  export interface Metrics {
    fps: number;
    frameTime: number;
    componentCount: number;
    sessionCount: number;
    memoryUsage: number;
    lastUpdated: number;
  }
}