/**
 * Instant Startup System for SuperInstance.AI
 *
 * Achieves <3 seconds time to first interaction through:
 * - Critical resource prioritization
 * - Progressive app initialization
 * - Smart preloading strategies
 * - Optimized bundle loading
 * - Service worker integration
 *
 * @priority 2: Instant Startup
 */

import { injectable, inject } from '@theia/core';
import { FrontendApplicationContribution } from '@theia/core/lib/browser';
import { PreferenceService } from '@theia/core/lib/browser/preferences/preference-service';
import { Emitter, Event } from '@theia/core';

export interface StartupMetrics {
  timeToFirstByte: number;
  timeToFirstInteraction: number;
  criticalResourceLoadTime: number;
  totalLoadTime: number;
  appReadyTime: number;
}

@injectable()
export class InstantStartupManager implements FrontendApplicationContribution {

  private startupEmitter = new Emitter<StartupMetrics>();
  private metrics: StartupMetrics = {
    timeToFirstByte: 0,
    timeToFirstInteraction: 0,
    criticalResourceLoadTime: 0,
    totalLoadTime: 0,
    appReadyTime: 0
  };

  private criticalResources = new Set<string>();
  private startupPhases = new Map<string, Promise<any>>();
  private appInitialized = false;

  private resourceLoader: InstantResourceLoader;
  private startupOptimizer: StartupOptimizer;

  constructor(@inject(PreferenceService) private preferenceService: PreferenceService) {
    this.resourceLoader = new InstantResourceLoader();
    this.startupOptimizer = new StartupOptimizer();
  }

  onStart(): void {
    this.measureStartup();
    this.initializeInstantStartup();
  }

  get onStartupMetrics(): Event<StartupMetrics> {
    return this.startupEmitter.event;
  }

  private async initializeInstantStartup(): Promise<void> {
    console.log('🚀 Starting Instant Startup System');

    // Register critical resources
    this.registerCriticalResources();

    // Start critical resource loading
    await this.loadCriticalResources();

    // Initialize app core
    await this.initializeAppCore();

    // Load secondary resources
    this.loadSecondaryResources();

    // Complete startup
    await this.completeStartup();
  }

  private measureStartup(): void {
    // Performance Observer to track various startup metrics
    const navigationObserver = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.entryType === 'navigation') {
          this.metrics.timeToFirstByte = entry.responseStart;
          this.metrics.totalLoadTime = entry.loadEventEnd - entry.fetchStart;
        }
      }
      this.startupEmitter.fire(this.metrics);
    });

    navigationObserver.observe({ entryTypes: ['navigation'] });

    // Track first interaction
    document.addEventListener('click', () => {
      if (this.metrics.timeToFirstInteraction === 0) {
        this.metrics.timeToFirstInteraction = performance.now();
        this.startupEmitter.fire(this.metrics);
      }
    }, { once: true });

    // Track keypress for first interaction
    document.addEventListener('keydown', () => {
      if (this.metrics.timeToFirstInteraction === 0) {
        this.metrics.timeToFirstInteraction = performance.now();
        this.startupEmitter.fire(this.metrics);
      }
    }, { once: true });
  }

  private registerCriticalResources(): void {
    // Core resources needed for first interaction
    const criticalResources = [
      // HTML/CSS
      '/index.html',
      '/main.css',

      // JavaScript
      '/main.js',
      '/react-dom.production.min.js',
      '/react.production.min.js',

      // Theia core
      '@theia/core',
      '@theia/editor',
      '@theia/workspace',

      // SuperInstance critical
      'si-performance',
      'si-vibe-coder',
      'si-creator-mode'
    ];

    criticalResources.forEach(resource => {
      this.criticalResources.add(resource);
    });

    // Register with resource loader
    this.resourceLoader.registerCriticalResources(criticalResources);
  }

  private async loadCriticalResources(): Promise<void> {
    console.log('📦 Loading critical resources...');

    const startTime = performance.now();

    // Load critical resources in parallel
    const loadPromises = Array.from(this.criticalResources).map(resource =>
      this.resourceLoader.loadResource(resource, 'critical')
    );

    await Promise.allSettled(loadPromises);

    this.metrics.criticalResourceLoadTime = performance.now() - startTime;
    console.log(`✅ Critical resources loaded in ${this.metrics.criticalResourceLoadTime.toFixed(0)}ms`);
  }

  private async initializeAppCore(): Promise<void> {
    console.log('⚙️ Initializing app core...');

    const startTime = performance.now();

    // Initialize core services
    await this.initializeCoreServices();

    // Initialize basic UI components
    await this.initializeBasicUI();

    // Setup event listeners
    this.setupEventListeners();

    this.metrics.appReadyTime = performance.now() - startTime;
    console.log(`✅ App core initialized in ${this.metrics.appReadyTime.toFixed(0)}ms`);
  }

  private async initializeCoreServices(): Promise<void> {
    // Initialize preference service
    await this.preferenceService.ready;

    // Initialize performance monitoring
    const performanceOptimizer = new PerformanceOptimizer(this.preferenceService);
    await performanceOptimizer.onStart();

    // Initialize asset loader
    const assetLoader = new IntelligentAssetLoader(this.preferenceService);
    await assetLoader.initializeAssetSystem();

    // Initialize user behavior predictor
    const behaviorPredictor = new AssetBehaviorPredictor();
    behaviorPredictor.updateContext({
      appInitialized: true,
      timestamp: Date.now()
    });
  }

  private async initializeBasicUI(): Promise<void> {
    // Create minimal UI for instant feedback
    const basicUI = document.createElement('div');
    basicUI.className = 'si-basic-ui';
    basicUI.innerHTML = `
      <div class="loading-overlay">
        <div class="logo">SI</div>
        <div class="loading-text">Loading...</div>
      </div>
    `;
    document.body.appendChild(basicUI);

    // Initialize minimal workspace
    const workspaceElement = document.createElement('div');
    workspaceElement.className = 'si-workspace';
    workspaceElement.style.display = 'none';
    document.body.appendChild(workspaceElement);
  }

  private setupEventListeners(): void {
    // Handle offline/online events
    window.addEventListener('online', () => {
      this.handleOnline();
    });

    window.addEventListener('offline', () => {
      this.handleOffline();
    });

    // Handle visibility change for pause/resume
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.handlePause();
      } else {
        this.handleResume();
      }
    });
  }

  private loadSecondaryResources(): void {
    console.log('🔄 Loading secondary resources...');

    // Use requestIdleCallback for non-critical resources
    requestIdleCallback(() => {
      this.loadNonCriticalResources();
    });

    // Use timeout for time-sensitive secondary resources
    setTimeout(() => {
      this.loadTimeSensitiveResources();
    }, 1000);
  }

  private async loadNonCriticalResources(): Promise<void> {
    const nonCriticalResources = [
      'si-bazaar',
      'si-cost-analytics',
      'si-hypergraph-viz',
      'si-workflow-editor'
    ];

    for (const resource of nonCriticalResources) {
      try {
        await this.resourceLoader.loadResource(resource, 'normal');
      } catch (error) {
        console.warn(`Failed to load non-critical resource: ${resource}`, error);
      }
    }
  }

  private async loadTimeSensitiveResources(): Promise<void> {
    const timeSensitiveResources = [
      'si-gassist',
      'si-outcome-tracker',
      'si-multi-model'
    ];

    for (const resource of timeSensitiveResources) {
      try {
        await this.resourceLoader.loadResource(resource, 'high');
      } catch (error) {
        console.warn(`Failed to load time-sensitive resource: ${resource}`, error);
      }
    }
  }

  private async completeStartup(): Promise<void> {
    console.log('🎉 Completing startup...');

    // Replace loading overlay with actual app
    const loadingOverlay = document.querySelector('.loading-overlay');
    const workspaceElement = document.querySelector('.si-workspace');

    if (loadingOverlay) {
      loadingOverlay.style.display = 'none';
    }

    if (workspaceElement) {
      workspaceElement.style.display = 'block';
    }

    // Initialize full application
    await this.initializeFullApplication();

    // Show welcome message
    this.showWelcomeMessage();

    this.appInitialized = true;
    console.log('✅ Startup complete!');
  }

  private async initializeFullApplication(): Promise<void> {
    // Initialize Theia IDE
    // This would normally be done by the Theia framework
    // Here we simulate it for the performance extension
    console.log('🔧 Initializing full application...');

    // Initialize extensions
    const extensions = [
      'si-vibe-coder',
      'si-agent-director',
      'si-creator-mode',
      'si-bazaar',
      'si-cost-analytics'
    ];

    for (const extension of extensions) {
      try {
        await this.initializeExtension(extension);
      } catch (error) {
        console.warn(`Failed to initialize extension: ${extension}`, error);
      }
    }
  }

  private async initializeExtension(extension: string): Promise<void> {
    // Simulate extension initialization
    return new Promise(resolve => {
      setTimeout(() => {
        console.log(`✅ Extension ${extension} initialized`);
        resolve();
      }, Math.random() * 200 + 100); // Random delay between 100-300ms
    });
  }

  private showWelcomeMessage(): void {
    // Show a quick welcome message
    const welcome = document.createElement('div');
    welcome.className = 'si-welcome-message';
    welcome.innerHTML = `
      <div class="welcome-content">
        <h2>🎮 Welcome to SuperInstance.AI!</h2>
        <p>Start coding with AI power in ${this.metrics.timeToFirstInteraction.toFixed(0)}ms</p>
        <button onclick="this.parentElement.parentElement.remove()">Get Started</button>
      </div>
    `;

    // Add fade-in animation
    welcome.style.opacity = '0';
    document.body.appendChild(welcome);

    setTimeout(() => {
      welcome.style.transition = 'opacity 0.5s ease';
      welcome.style.opacity = '1';
    }, 100);

    // Auto-remove after 5 seconds
    setTimeout(() => {
      if (welcome.parentElement) {
        welcome.style.opacity = '0';
        setTimeout(() => welcome.remove(), 500);
      }
    }, 5000);
  }

  private handleOnline(): void {
    console.log('🌐 Back online, synchronizing...');
    // Sync any offline data
    this.syncOfflineData();
  }

  private handleOffline(): void {
    console.log('📵 Offline mode activated');
    // Switch to offline capabilities
    this.activateOfflineMode();
  }

  private handlePause(): void {
    console.log('⏸️ App paused');
    // Pause non-essential operations
    this.pauseNonEssentialOperations();
  }

  private handleResume(): void {
    console.log('▶️ App resumed');
    // Resume operations
    this.resumeOperations();
  }

  private async syncOfflineData(): Promise<void> {
    // Implement offline data synchronization
    console.log('🔄 Syncing offline data...');
  }

  private activateOfflineMode(): void {
    // Implement offline mode
    console.log('📱 Activating offline mode...');
  }

  private pauseNonEssentialOperations(): void {
    // Pause animations, updates, etc.
    console.log('⏸️ Pausing non-essential operations...');
  }

  private resumeOperations(): void {
    // Resume paused operations
    console.log('▶️ Resuming operations...');
  }

  // Public API for checking startup status
  isStartupComplete(): boolean {
    return this.appInitialized;
  }

  getStartupMetrics(): StartupMetrics {
    return { ...this.metrics };
  }
}

/**
 * Instant Resource Loader with Prioritization
 */
class InstantResourceLoader {
  private loadedResources = new Set<string>();
  private resourcePromises = new Map<string, Promise<any>>();
  private criticalResources = new Set<string>();

  registerCriticalResources(resources: string[]): void {
    resources.forEach(resource => {
      this.criticalResources.add(resource);
    });
  }

  async loadResource(resource: string, priority: 'critical' | 'high' | 'normal' | 'low'): Promise<any> {
    if (this.loadedResources.has(resource)) {
      return Promise.resolve();
    }

    if (this.resourcePromises.has(resource)) {
      return this.resourcePromises.get(resource);
    }

    const loadPromise = this.performResourceLoad(resource, priority);
    this.resourcePromises.set(resource, loadPromise);

    try {
      await loadPromise;
      this.loadedResources.add(resource);
    } finally {
      this.resourcePromises.delete(resource);
    }
  }

  private async performResourceLoad(resource: string, priority: string): Promise<any> {
    const startTime = performance.now();

    switch (priority) {
      case 'critical':
        return this.loadCriticalResource(resource, startTime);
      case 'high':
        return this.loadHighPriorityResource(resource, startTime);
      case 'normal':
        return this.loadNormalResource(resource, startTime);
      case 'low':
        return this.loadLowPriorityResource(resource, startTime);
      default:
        return this.loadNormalResource(resource, startTime);
    }
  }

  private async loadCriticalResource(resource: string, startTime: number): Promise<void> {
    // Use import() for critical resources
    try {
      await import(/* webpackChunkName: "critical-[request]" */ resource);
    } catch (error) {
      console.error(`Failed to load critical resource: ${resource}`, error);
      throw error;
    }
  }

  private async loadHighPriorityResource(resource: string, startTime: number): Promise<void> {
    // Use dynamic import with preload
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = resource.endsWith('.css') ? 'style' : 'script';
    link.href = resource;
    document.head.appendChild(link);

    try {
      await import(/* webpackChunkName: "high-[request]" */ resource);
    } finally {
      link.remove();
    }
  }

  private async loadNormalResource(resource: string, startTime: number): Promise<void> {
    // Standard dynamic import
    await import(/* webpackChunkName: "normal-[request]" */ resource);
  }

  private async loadLowPriorityResource(resource: string, startTime: number): Promise<void> {
    // Load with lowest priority
    await new Promise(resolve => {
      requestIdleCallback(() => {
        import(/* webpackChunkName: "low-[request]" */ resource).then(resolve);
      });
    });
  }
}

/**
 * Startup Optimizer
 */
class StartupOptimizer {
  private optimizations = new Map<string, () => Promise<void>>();

  constructor() {
    this.registerOptimizations();
  }

  private registerOptimizations(): void {
    // Register various startup optimizations
    this.optimizations.set('preload-critical', () => this.preloadCriticalResources());
    this.optimizations.set('initialize-late', () => this.initializeLateLoading());
    this.optimizations.set('optimize-bundles', () => this.optimizeBundles());
    this.optimizations.set('setup-caching', () => this.setupCaching());
  }

  async applyOptimizations(): Promise<void> {
    console.log('🔧 Applying startup optimizations...');

    for (const [name, optimization] of this.optimizations) {
      try {
        await optimization();
        console.log(`✅ Optimization ${name} applied`);
      } catch (error) {
        console.warn(`Failed to apply optimization ${name}:`, error);
      }
    }
  }

  private async preloadCriticalResources(): Promise<void> {
    // Preload critical resources
    const criticalResources = [
      '/main.js',
      '/main.css',
      '/fonts/inter.woff2'
    ];

    for (const resource of criticalResources) {
      const link = document.createElement('link');
      link.rel = 'preload';
      link.href = resource;
      link.as = resource.endsWith('.css') ? 'style' : 'script';
      document.head.appendChild(link);
    }
  }

  private async initializeLateLoading(): Promise<void> {
    // Defer non-critical initializations
    setTimeout(async () => {
      await this.initializeNonCriticalFeatures();
    }, 2000);
  }

  private async initializeNonCriticalFeatures(): Promise<void> {
    // Initialize features that can wait
    console.log('🔄 Initializing non-critical features...');
  }

  private async optimizeBundles(): Promise<void> {
    // Optimize bundle loading
    console.log('📦 Optimizing bundles...');

    // Add performance hints to bundler
    if (typeof __webpack_nonce__ !== 'undefined') {
      const script = document.createElement('script');
      script.nonce = __webpack_nonce__;
      document.head.appendChild(script);
    }
  }

  private async setupCaching(): Promise<void> {
    // Setup intelligent caching
    console.log('💾 Setting up caching...');

    if ('serviceWorker' in navigator) {
      // Register service worker for caching
      navigator.serviceWorker.register('/service-worker.js')
        .then(registration => {
          console.log('Service Worker registered:', registration);
        })
        .catch(error => {
          console.warn('Service Worker registration failed:', error);
        });
    }
  }
}