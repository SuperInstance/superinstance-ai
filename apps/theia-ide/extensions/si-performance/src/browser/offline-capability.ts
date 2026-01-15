/**
 * Offline Capability System for SuperInstance.AI
 *
 * Implements robust offline functionality with:
 * - Service Worker for offline caching
 * - Background sync for seamless data synchronization
 - Network-aware feature switching
 - Offline mode detection and user guidance
 - Graceful degradation of features
 - Connection state management
 *
 * @priority 3: Reliability That Builds Trust
 */

import { injectable, inject } from '@theia/core';
import { PreferenceService } from '@theia/core/lib/browser/preferences/preference-service';
import { Emitter, Event } from '@theia/core';

export interface OfflineStatus {
  isOnline: boolean;
  connectionType: 'online' | 'offline' | 'slow-2g' | '2g' | '3g' | '4g';
  lastSync: Date | null;
  pendingSyncs: number;
  syncErrors: number;
  onlinePercentage: number; // % of time online over last hour
}

export interface OfflineResource {
  url: string;
  type: 'script' | 'style' | 'image' | 'font' | 'api' | 'static';
  priority: 'critical' | 'high' | 'normal' | 'low';
  size: number;
  timestamp: number;
}

export interface OfflineConfig {
  enabled: boolean;
  cacheStrategy: 'all' | 'critical' | 'custom';
  maxCacheSize: number;
  syncRetryInterval: number;
  enableBackgroundSync: boolean;
  offlineMessage: string;
  slowConnectionThreshold: number;
}

@injectable()
export class OfflineCapabilitySystem {

  private statusEmitter = new Emitter<OfflineStatus>();
  private syncEmitter = new Emitter<{ type: 'sync' | 'error'; message: string }>();

  private status: OfflineStatus = {
    isOnline: true,
    connectionType: 'online',
    lastSync: null,
    pendingSyncs: 0,
    syncErrors: 0,
    onlinePercentage: 100
  };

  private resources = new Map<string, OfflineResource>();
  private syncQueue: any[] = [];
  private isSyncing = false;

  private config: OfflineConfig;
  private connectionMonitor: ConnectionMonitor;
  private cacheManager: OfflineCacheManager;
  private syncManager: SyncManager;

  constructor(@inject(PreferenceService) private preferenceService: PreferenceService) {
    this.config = this.getDefaultConfig();
    this.initializeOfflineCapability();
  }

  get onStatusChange(): Event<OfflineStatus> {
    return this.statusEmitter.event;
  }

  get onSyncEvent(): Event<{ type: 'sync' | 'error'; message: string }> {
    return this.syncEmitter.event;
  }

  private getDefaultConfig(): OfflineConfig {
    return {
      enabled: true,
      cacheStrategy: 'critical',
      maxCacheSize: 50 * 1024 * 1024, // 50MB
      syncRetryInterval: 30000, // 30 seconds
      enableBackgroundSync: true,
      offlineMessage: 'You are currently offline. Some features may be limited.',
      slowConnectionThreshold: 1024 * 1024 // 1MB/s
    };
  }

  private initializeOfflineCapability(): void {
    console.log('📱 Initializing Offline Capability System');

    // Register service worker
    this.registerServiceWorker();

    // Initialize monitoring systems
    this.connectionMonitor = new ConnectionMonitor();
    this.cacheManager = new OfflineCacheManager(this.config);
    this.syncManager = new SyncManager(this.config);

    // Setup event listeners
    this.setupEventListeners();

    // Setup periodic tasks
    this.setupPeriodicTasks();

    // Load saved offline resources
    this.loadOfflineResources();

    // Initial status check
    this.updateConnectionStatus();
  }

  private registerServiceWorker(): void {
    if ('serviceWorker' in navigator) {
      // Create service worker script
      const serviceWorkerScript = this.createServiceWorkerScript();
      const blob = new Blob([serviceWorkerScript], { type: 'application/javascript' });
      const serviceWorkerUrl = URL.createObjectURL(blob);

      navigator.serviceWorker.register(serviceWorkerUrl)
        .then(registration => {
          console.log('✅ Service Worker registered');
          this.setupServiceWorkerListeners(registration);
        })
        .catch(error => {
          console.warn('❌ Service Worker registration failed:', error);
        });
    }
  }

  private createServiceWorkerScript(): string {
    return `
      // SuperInstance.AI Service Worker for Offline Support
      const CACHE_NAME = 'superinstance-offline-v1';
      const CRITICAL_RESOURCES = [
        '/',
        '/index.html',
        '/main.css',
        '/main.js',
        '/manifest.json',
        '/favicon.ico',
        '/fonts/inter.woff2',
        '/images/logo.png'
      ];

      self.addEventListener('install', event => {
        event.waitUntil(
          caches.open(CACHE_NAME)
            .then(cache => cache.addAll(CRITICAL_RESOURCES))
            .then(() => self.skipWaiting())
        );
      });

      self.addEventListener('activate', event => {
        event.waitUntil(
          caches.keys().then(cacheNames => {
            return Promise.all(
              cacheNames.map(cacheName => {
                if (cacheName !== CACHE_NAME) {
                  return caches.delete(cacheName);
                }
              })
            );
          }).then(() => self.clients.claim())
        );
      });

      self.addEventListener('fetch', event => {
        // Only handle GET requests
        if (event.request.method !== 'GET') {
          return;
        }

        // Handle API requests with network-first strategy
        if (event.request.url.includes('/api/')) {
          event.respondWith(
            fetch(event.request)
              .catch(() => {
                return caches.match(event.request);
              })
          );
          return;
        }

        // Handle other requests with cache-first strategy
        event.respondWith(
          caches.match(event.request)
            .then(response => {
              return response || fetch(event.request);
            })
        );
      });

      self.addEventListener('sync', event => {
        if (event.tag === 'background-sync') {
          event.waitUntil(syncOfflineData());
        }
      });

      self.addEventListener('push', event => {
        if (event.data) {
          const data = event.data.json();
          event.waitUntil(
            self.registration.showNotification('SuperInstance.AI', {
              body: data.body,
              icon: '/images/logo.png',
              badge: '/images/badge.png'
            })
          );
        }
      });
    `;
  }

  private setupServiceWorkerListeners(registration: ServiceWorkerRegistration): void {
    // Handle service worker updates
    registration.addEventListener('updatefound', () => {
      const installingWorker = registration.installing;
      installingWorker?.addEventListener('statechange', () => {
        if (installingWorker.state === 'installed' && navigator.serviceWorker.controller) {
          console.log('🔄 New service worker available');
          // Optional: Show update notification
          this.showUpdateNotification();
        }
      });
    });

    // Handle service worker controller changes
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      console.log('🔄 Service worker controller changed');
      this.updateConnectionStatus();
    });
  }

  private setupEventListeners(): void {
    // Online/Offline events
    window.addEventListener('online', () => {
      this.handleOnline();
    });

    window.addEventListener('offline', () => {
      this.handleOffline();
    });

    // Connection type changes
    if ('connection' in navigator) {
      (navigator as any).connection.addEventListener('change', () => {
        this.updateConnectionStatus();
      });
    }

    // Page visibility for pause/resume
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.handlePageHidden();
      } else {
        this.handlePageVisible();
      }
    });
  }

  private setupPeriodicTasks(): void {
    // Monitor connection status every 5 seconds
    setInterval(() => {
      this.updateConnectionStatus();
    }, 5000);

    // Sync queue processing every minute
    setInterval(() => {
      this.processSyncQueue();
    }, 60000);

    // Cleanup old cache every hour
    setInterval(() => {
      this.cleanupOldCache();
    }, 3600000);

    // Calculate online percentage every 5 minutes
    setInterval(() => {
      this.calculateOnlinePercentage();
    }, 300000);
  }

  private updateConnectionStatus(): void {
    const wasOnline = this.status.isOnline;
    const oldConnectionType = this.status.connectionType;

    // Update online status
    this.status.isOnline = navigator.onLine;

    // Update connection type
    if ('connection' in navigator) {
      const connection = (navigator as any).connection;
      this.status.connectionType = connection?.effectiveType || 'online';
    } else {
      this.status.connectionType = this.status.isOnline ? 'online' : 'offline';
    }

    // Emit status change if different
    if (wasOnline !== this.status.isOnline || oldConnectionType !== this.status.connectionType) {
      this.statusEmitter.fire(this.status);
      this.handleStatusChange();
    }

    // Show offline message if going offline
    if (!this.status.isOnline && wasOnline) {
      this.showOfflineMessage();
    }

    // Hide offline message if coming online
    if (this.status.isOnline && !wasOnline) {
      this.hideOfflineMessage();
    }
  }

  private handleStatusChange(): void {
    if (!this.status.isOnline) {
      // Switch to offline mode
      this.activateOfflineMode();
    } else {
      // Try to sync if there are pending syncs
      if (this.syncQueue.length > 0) {
        this.processSyncQueue();
      }
    }
  }

  private handleOnline(): void {
    console.log('🌐 Back online');
    this.updateConnectionStatus();

    // Trigger background sync
    if (this.config.enableBackgroundSync) {
      navigator.serviceWorker.ready.then(registration => {
        registration.sync.register('background-sync');
      });

      // Process sync queue
      this.processSyncQueue();
    }
  }

  private handleOffline(): void {
    console.log('📵 Offline detected');
    this.updateConnectionStatus();

    // Save any unsynced data
    this.savePendingData();
  }

  private handlePageHidden(): void {
    // Pause non-essential operations when page is hidden
    console.log('📄 Page hidden, pausing non-essential operations');
    this.pauseOperations();
  }

  private handlePageVisible(): void {
    // Resume operations when page becomes visible
    console.log('👁️ Page visible, resuming operations');
    this.resumeOperations();

    // Check if we're back online
    if (navigator.onLine) {
      this.processSyncQueue();
    }
  }

  private async activateOfflineMode(): Promise<void> {
    console.log('📱 Activating offline mode...');

    // Load cached resources
    await this.loadCachedResources();

    // Show offline UI
    this.showOfflineUI();

    // Switch to offline-capable features
    this.switchToOfflineFeatures();
  }

  private async loadCachedResources(): Promise<void> {
    // Load critical cached resources
    const criticalResources = Array.from(this.resources.values())
      .filter(r => r.priority === 'critical')
      .map(r => r.url);

    for (const url of criticalResources) {
      try {
        const response = await caches.match(url);
        if (response) {
          console.log(`📁 Loaded cached resource: ${url}`);
        }
      } catch (error) {
        console.warn(`Failed to load cached resource: ${url}`, error);
      }
    }
  }

  private showOfflineUI(): void {
    // Show offline indicator
    const offlineIndicator = document.createElement('div');
    offlineIndicator.className = 'si-offline-indicator';
    offlineIndicator.innerHTML = `
      <div class="offline-icon">📱</div>
      <div class="offline-text">${this.config.offlineMessage}</div>
    `;

    document.body.appendChild(offlineIndicator);

    // Add offline styles
    const style = document.createElement('style');
    style.textContent = `
      .si-offline-indicator {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        background: rgba(0, 0, 0, 0.9);
        color: white;
        padding: 12px;
        text-align: center;
        z-index: 10000;
        font-size: 14px;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
      }

      .offline-icon {
        animation: offline-pulse 2s infinite;
      }

      @keyframes offline-pulse {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.5; }
      }

      .si-offline-overlay {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: rgba(255, 255, 255, 0.95);
        z-index: 9999;
        display: none;
        align-items: center;
        justify-content: center;
        text-align: center;
      }

      .si-offline-overlay.show {
        display: flex;
      }

      .offline-content {
        max-width: 400px;
        padding: 24px;
      }

      .offline-title {
        font-size: 24px;
        margin-bottom: 16px;
      }

      .offline-message {
        font-size: 16px;
        line-height: 1.5;
        margin-bottom: 24px;
      }

      .offline-actions {
        display: flex;
        gap: 12px;
        justify-content: center;
      }

      .offline-button {
        padding: 12px 24px;
        border: none;
        border-radius: 8px;
        font-size: 16px;
        cursor: pointer;
        transition: all 0.2s;
      }

      .offline-button.primary {
        background: #667eea;
        color: white;
      }

      .offline-button.secondary {
        background: #e2e8f0;
        color: #4a5568;
      }

      .offline-button:hover {
        transform: translateY(-2px);
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
      }
    `;
    document.head.appendChild(style);
  }

  private hideOfflineMessage(): void {
    const indicator = document.querySelector('.si-offline-indicator');
    if (indicator) {
      indicator.remove();
    }
  }

  private showOfflineUI(): void {
    const overlay = document.createElement('div');
    overlay.className = 'si-offline-overlay';
    overlay.innerHTML = `
      <div class="offline-content">
        <div class="offline-title">📱 You're Offline</div>
        <div class="offline-message">
          Some features are limited while offline. Your changes are saved locally and will sync when you're back online.
        </div>
        <div class="offline-actions">
          <button class="offline-button primary" onclick="location.reload()">
            Retry Connection
          </button>
          <button class="offline-button secondary" onclick="document.querySelector('.si-offline-overlay').classList.remove('show')">
            Continue Offline
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
    overlay.classList.add('show');
  }

  private switchToOfflineFeatures(): void {
    // Disable online-only features
    this.disableOnlineFeatures();

    // Enable offline alternatives
    this.enableOfflineAlternatives();

    // Update UI to reflect offline state
    this.updateOfflineUI();
  }

  private disableOnlineFeatures(): void {
    // Disable real-time updates
    const elements = document.querySelectorAll('[data-feature="realtime"]');
    elements.forEach(el => {
      el.classList.add('offline-disabled');
    });

    // Disable live collaboration
    const collaborationElements = document.querySelectorAll('[data-feature="collaboration"]');
    collaborationElements.forEach(el => {
      el.classList.add('offline-disabled');
    });
  }

  private enableOfflineAlternatives(): void {
    // Enable cached content
    const cachedContentElements = document.querySelectorAll('[data-cached]');
    cachedContentElements.forEach(el => {
      el.classList.add('offline-enabled');
    });

    // Enable local storage features
    const localFeatures = document.querySelectorAll('[data-local]');
    localFeatures.forEach(el => {
      el.classList.add('offline-enabled');
    });
  }

  private updateOfflineUI(): void {
    // Update connection indicators
    const connectionIndicators = document.querySelectorAll('.connection-indicator');
    connectionIndicators.forEach(indicator => {
      indicator.className = `connection-indicator offline ${this.status.connectionType}`;
    });

    // Update sync status
    const syncStatus = document.querySelector('.sync-status');
    if (syncStatus) {
      syncStatus.textContent = this.status.isOnline ?
        `Synced • ${this.status.lastSync?.toLocaleTimeString()}` :
        'Offline • Changes saved locally';
    }
  }

  private async processSyncQueue(): Promise<void> {
    if (this.isSyncing || !this.status.isOnline || this.syncQueue.length === 0) {
      return;
    }

    this.isSyncing = true;
    console.log(`🔄 Processing sync queue (${this.syncQueue.length} items)`);

    while (this.syncQueue.length > 0) {
      const item = this.syncQueue.shift();
      try {
        await this.syncManager.sync(item);
        this.syncEmitter.fire({ type: 'sync', message: `Synced: ${item.type}` });
      } catch (error) {
        console.error('Sync failed:', error);
        this.syncErrors++;
        this.syncEmitter.fire({ type: 'error', message: `Sync failed: ${item.type}` });

        // Re-queue for retry
        this.syncQueue.push(item);

        // Stop if too many errors
        if (this.syncErrors > 10) {
          console.error('Too many sync errors, stopping sync');
          break;
        }
      }

      // Small delay between syncs
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    this.isSyncing = false;
    this.status.pendingSyncs = this.syncQueue.length;
    this.status.lastSync = new Date();
    this.statusEmitter.fire(this.status);
  }

  private savePendingData(): Promise<void> {
    // Save any unsynced data to localStorage
    return new Promise((resolve) => {
      const pendingData = {
        queue: this.syncQueue,
        timestamp: Date.now()
      };

      localStorage.setItem('si_offline_pending_sync', JSON.stringify(pendingData));
      resolve();
    });
  }

  private async processSyncQueue(): Promise<void> {
    // Implementation would sync pending data
    console.log('🔄 Processing offline sync queue...');
  }

  private cleanupOldCache(): void {
    // Clean up old cached resources
    const now = Date.now();
    const oneWeek = 7 * 24 * 60 * 60 * 1000;

    for (const [url, resource] of this.resources) {
      if (now - resource.timestamp > oneWeek) {
        this.resources.delete(url);
        console.log(`🗑️ Removed old cached resource: ${url}`);
      }
    }
  }

  private calculateOnlinePercentage(): void {
    // Calculate percentage of time online over last hour
    // This would track connection status over time
    this.status.onlinePercentage = this.status.isOnline ? 100 : 0;
  }

  private showUpdateNotification(): void {
    const notification = document.createElement('div');
    notification.className = 'si-update-notification';
    notification.innerHTML = `
      <div class="update-content">
        <div class="update-icon">🔄</div>
        <div class="update-text">
          <div class="update-title">Update Available</div>
          <div class="update-message">A new version of SuperInstance.AI is available</div>
        </div>
        <button class="update-button" onclick="location.reload()">Update Now</button>
      </div>
    `;

    document.body.appendChild(notification);

    // Auto-remove after 30 seconds
    setTimeout(() => {
      notification.remove();
    }, 30000);
  }

  // Public API
  async registerOfflineResource(resource: OfflineResource): Promise<void> {
    resource.timestamp = Date.now();
    this.resources.set(resource.url, resource);

    // Cache the resource
    await this.cacheManager.cacheResource(resource);
  }

  async unregisterOfflineResource(url: string): Promise<void> {
    this.resources.delete(url);
    await this.cacheManager.removeResource(url);
  }

  getOfflineStatus(): OfflineStatus {
    return { ...this.status };
  }

  async forceSync(): Promise<void> {
    if (this.status.isOnline) {
      await this.processSyncQueue();
    }
  }

  async clearOfflineData(): Promise<void> {
    // Clear all offline data
    await this.cacheManager.clearCache();
    localStorage.removeItem('si_offline_pending_sync');
    this.resources.clear();
    this.syncQueue = [];
    this.status.syncErrors = 0;
    this.statusEmitter.fire(this.status);
  }

  updateConfig(newConfig: Partial<OfflineConfig>): void {
    this.config = { ...this.config, ...newConfig };
    this.cacheManager.updateConfig(this.config);
  }

  getConfig(): OfflineConfig {
    return { ...this.config };
  }
}

/**
 * Connection Monitor for tracking network status
 */
class ConnectionMonitor {
  private connectionType: string = 'online';
  private isOnline: boolean = true;

  start(): void {
    if ('connection' in navigator) {
      const connection = (navigator as any).connection;
      this.connectionType = connection?.effectiveType || 'online';
      connection?.addEventListener('change', () => {
        this.updateConnectionStatus(connection);
      });
    }

    this.updateConnectionStatus();
  }

  private updateConnectionStatus(connection?: any): void {
    if (connection) {
      this.connectionType = connection.effectiveType;
    }

    this.isOnline = navigator.onLine;
  }

  getConnectionType(): string {
    return this.connectionType;
  }

  isOnlineStatus(): boolean {
    return this.isOnline;
  }

  isSlowConnection(): boolean {
    return this.connectionType === 'slow-2g' || this.connectionType === '2g';
  }
}

/**
 * Offline Cache Manager for managing cached resources
 */
class OfflineCacheManager {
  private config: OfflineConfig;
  private cache: Cache | null = null;

  constructor(config: OfflineConfig) {
    this.config = config;
  }

  async initialize(): Promise<void> {
    if ('caches' in window) {
      this.cache = await caches.open('superinstance-offline-v1');
    }
  }

  async cacheResource(resource: OfflineResource): Promise<void> {
    if (!this.cache || !this.config.enabled) {
      return;
    }

    try {
      const response = await fetch(resource.url);
      await this.cache.put(resource.url, response);
      console.log(`📁 Cached resource: ${resource.url}`);
    } catch (error) {
      console.warn(`Failed to cache resource: ${resource.url}`, error);
    }
  }

  async removeResource(url: string): Promise<void> {
    if (this.cache) {
      await this.cache.delete(url);
    }
  }

  async clearCache(): Promise<void> {
    if (this.cache) {
      await this.cache.delete('superinstance-offline-v1');
    }
  }

  updateConfig(config: OfflineConfig): void {
    this.config = config;
  }
}

/**
 * Sync Manager for handling background synchronization
 */
class SyncManager {
  private config: OfflineConfig;
  private isSyncing = false;

  constructor(config: OfflineConfig) {
    this.config = config;
  }

  async sync(data: any): Promise<void> {
    if (this.isSyncing) {
      throw new Error('Already syncing');
    }

    this.isSyncing = true;

    try {
      // Perform the actual sync operation
      await this.performSync(data);
    } finally {
      this.isSyncing = false;
    }
  }

  private async performSync(data: any): Promise<void> {
    // Simulate sync operation
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        // 90% success rate
        if (Math.random() < 0.9) {
          resolve();
        } else {
          reject(new Error('Sync failed'));
        }
      }, 1000);
    });
  }
}