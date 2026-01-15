/**
 * SuperInstance.AI - Cross-Reality Manager
 *
 * Manages context preservation, state synchronization, and collaborative
 * editing across different reality modes (desktop, VR, AR).
 */

import { EventEmitter } from 'events';
import { SpatialEngine } from '../core/spatial-engine';
import { SpatialSession } from '../core/spatial-session';
import { SpatialComponent } from '../core/spatial-component';
import { SpatialUser } from '../core/spatial-session';
import { WebXRManager, XRMode } from '../webxr/webxr-manager';

export interface RealityContext {
  mode: XRMode;
  timestamp: number;
  spatialData: {
    cameraPosition: { x: number; y: number; z: number };
    cameraTarget: { x: number; y: number; z: number };
    selectedComponents: string[];
    viewport: { width: number; height: number };
  };
  userState: {
    userId: string;
    permissions: string[];
    currentTool: string;
    inputMethod: 'voice' | 'gesture' | 'keyboard' | 'controller';
  };
  collaborativeState: {
    activeUsers: string[];
    sharedComponents: string[];
    sessionData: any;
  };
}

export interface CollaborativeAction {
  userId: string;
  action: string;
  targetId?: string;
  parameters: any;
  timestamp: number;
}

export interface CrossRealityOptions {
  enableCollaboration: boolean;
  enableContextPreservation: boolean;
  enableAutoSync: boolean;
  syncInterval: number;
  maxCollaborators: number;
  allowCrossRealityEdits: boolean;
}

export class CrossRealityManager extends EventEmitter {
  private spatialEngine: SpatialEngine;
  private xrManager: WebXRManager;
  private currentContext: RealityContext | null = null;
  private desktopContext: RealityContext | null = null;
  private vrContext: RealityContext | null = null;
  private arContext: RealityContext | null = null;
  private users: Map<string, SpatialUser> = new Map();
  private collaborativeActions: CollaborativeAction[] = [];
  private contextSyncInterval: NodeJS.Timeout | null = null;

  private options: CrossRealityOptions;
  private currentMode: XRMode = 'desktop';

  constructor(options: Partial<CrossRealityOptions> = {}) {
    super();

    this.spatialEngine = SpatialEngine.getInstance();
    this.xrManager = new WebXRManager();

    this.options = {
      enableCollaboration: true,
      enableContextPreservation: true,
      enableAutoSync: true,
      syncInterval: 1000,
      maxCollaborators: 10,
      allowCrossRealityEdits: true,
      ...options,
    };

    this.initialize();
  }

  /**
   * Initialize cross-reality manager
   */
  private async initialize(): Promise<void> {
    await this.spatialEngine.initialize();
    await this.xrManager.initialize();

    // Setup context preservation
    if (this.options.enableContextPreservation) {
      this.setupContextPreservation();
    }

    // Setup collaboration
    if (this.options.enableCollaboration) {
      this.setupCollaboration();
    }

    // Setup auto-sync
    if (this.options.enableAutoSync) {
      this.startAutoSync();
    }

    this.emit('initialized');
  }

  /**
   * Switch to desktop mode
   */
  public async switchToDesktop(): Promise<RealityContext> {
    if (this.currentMode === 'desktop') {
      return this.currentContext!;
    }

    // Save current context before switching
    await this.saveCurrentContext();

    // End any active XR sessions
    if (this.xrManager.isXRActive()) {
      await this.xrManager.switchToDesktop();
    }

    // Create desktop context
    this.desktopContext = await this.createRealityContext('desktop');
    this.currentContext = this.desktopContext;
    this.currentMode = 'desktop';

    // Restore context if needed
    if (this.desktopContext) {
      await this.restoreContext(this.desktopContext);
    }

    this.emit('mode_changed', { mode: 'desktop', context: this.currentContext });
    return this.currentContext;
  }

  /**
   * Switch to VR mode
   */
  public async switchToVR(options: any = {}): Promise<RealityContext> {
    if (this.currentMode === 'vr') {
      return this.currentContext!;
    }

    // Save current context
    await this.saveCurrentContext();

    // Initialize VR session
    await this.xrManager.switchToVR(options);

    // Create VR context
    this.vrContext = await this.createRealityContext('vr');
    this.currentContext = this.vrContext;
    this.currentMode = 'vr';

    // Merge preserved context if available
    if (this.desktopContext) {
      await this.mergeContext(this.desktopContext, this.vrContext);
    }

    this.emit('mode_changed', { mode: 'vr', context: this.currentContext });
    return this.currentContext;
  }

  /**
   * Switch to AR mode
   */
  public async switchToAR(options: any = {}): Promise<RealityContext> {
    if (this.currentMode === 'ar') {
      return this.currentContext!;
    }

    // Save current context
    await this.saveCurrentContext();

    // Initialize AR session
    await this.xrManager.switchToAR(options);

    // Create AR context
    this.arContext = await this.createRealityContext('ar');
    this.currentContext = this.arContext;
    this.currentMode = 'ar';

    // Merge preserved context if available
    if (this.desktopContext) {
      await this.mergeContext(this.desktopContext, this.arContext);
    }

    this.emit('mode_changed', { mode: 'ar', context: this.currentContext });
    return this.currentContext;
  }

  /**
   * Get current mode
   */
  public getCurrentMode(): XRMode {
    return this.currentMode;
  }

  /**
   * Get current context
   */
  public async getCurrentContext(): Promise<RealityContext | null> {
    return this.currentContext;
  }

  /**
   * Create reality context
   */
  private async createRealityContext(mode: XRMode): Promise<RealityContext> {
    const camera = this.spatialEngine.camera;
    const viewport = {
      width: window.innerWidth,
      height: window.innerHeight,
    };

    return {
      mode,
      timestamp: Date.now(),
      spatialData: {
        cameraPosition: {
          x: camera.position.x,
          y: camera.position.y,
          z: camera.position.z,
        },
        cameraTarget: {
          x: camera.target?.x || 0,
          y: camera.target?.y || 0,
          z: camera.target?.z || 0,
        },
        selectedComponents: [],
        viewport,
      },
      userState: {
        userId: 'local-user',
        permissions: ['read', 'write', 'execute'],
        currentTool: 'select',
        inputMethod: 'keyboard',
      },
      collaborativeState: {
        activeUsers: ['local-user'],
        sharedComponents: [],
        sessionData: null,
      },
    };
  }

  /**
   * Save current context
   */
  private async saveCurrentContext(): Promise<void> {
    if (!this.currentContext) return;

    switch (this.currentMode) {
      case 'desktop':
        this.desktopContext = this.currentContext;
        break;
      case 'vr':
        this.vrContext = this.currentContext;
        break;
      case 'ar':
        this.arContext = this.currentContext;
        break;
    }
  }

  /**
   * Restore context
   */
  private async restoreContext(context: RealityContext): Promise<void> {
    // Restore camera position
    const camera = this.spatialEngine.camera;
    camera.position.set(
      context.spatialData.cameraPosition.x,
      context.spatialData.cameraPosition.y,
      context.spatialData.cameraPosition.z
    );

    // Restore selected components
    context.spatialData.selectedComponents.forEach(componentId => {
      this.spatialEngine.selectComponent(componentId);
    });

    this.emit('context_restored', context);
  }

  /**
   * Merge contexts between modes
   */
  private async mergeContext(source: RealityContext, target: RealityContext): Promise<void> {
    // Merge spatial data
    target.spatialData.cameraPosition = { ...source.spatialData.cameraPosition };
    target.spatialData.selectedComponents = [...source.spatialData.selectedComponents];

    // Merge collaborative state
    target.collaborativeState.activeUsers = [
      ...new Set([
        ...source.collaborativeState.activeUsers,
        ...target.collaborativeState.activeUsers,
      ]),
    ];
    target.collaborativeState.sharedComponents = [
      ...new Set([
        ...source.collaborativeState.sharedComponents,
        ...target.collaborativeState.sharedComponents,
      ]),
    ];

    this.emit('context_merged', { source, target });
  }

  /**
   * Add user
   */
  public async addUser(user: Omit<SpatialUser, 'id' | 'lastActivity'>): Promise<SpatialUser> {
    const spatialUser: SpatialUser = {
      ...user,
      id: `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      lastActivity: Date.now(),
    };

    this.users.set(spatialUser.id, spatialUser);

    // Update collaborative state
    if (this.currentContext) {
      this.currentContext.collaborativeState.activeUsers.push(spatialUser.id);
      this.broadcastCollaborativeState();
    }

    this.emit('user_added', spatialUser);
    return spatialUser;
  }

  /**
   * Remove user
   */
  public removeUser(userId: string): void {
    this.users.delete(userId);

    // Update collaborative state
    if (this.currentContext) {
      this.currentContext.collaborativeState.activeUsers =
        this.currentContext.collaborativeState.activeUsers.filter(id => id !== userId);
      this.broadcastCollaborativeState();
    }

    this.emit('user_removed', { userId });
  }

  /**
   * Update component collaboration
   */
  public async updateComponentCollaboration(
    componentId: string,
    updates: {
      userActions?: CollaborativeAction[];
      sharedState?: any;
      permissions?: string[];
    }
  ): Promise<void> {
    const component = await this.spatialEngine.getComponent(componentId);
    if (!component) return;

    // Update collaborative state
    if (this.currentContext) {
      if (updates.userActions) {
        this.collaborativeActions.push(...updates.userActions);
        this.collaborativeActions = this.collaborativeActions.slice(-1000); // Keep last 1000 actions
      }

      if (updates.sharedState) {
        component.collaborativeState = updates.sharedState;
      }

      if (updates.permissions) {
        component.permissions = updates.permissions;
      }
    }

    this.emit('component_collaboration_updated', { componentId, updates });
  }

  /**
   * Get component
   */
  public async getComponent(componentId: string): Promise<SpatialComponent | null> {
    return this.spatialEngine.getComponent(componentId);
  }

  /**
   * Add component
   */
  public async addComponent(componentData: any): Promise<SpatialComponent> {
    return this.spatialEngine.addComponent(componentData);
  }

  /**
   * Broadcast collaborative state
   */
  private broadcastCollaborativeState(): void {
    if (!this.currentContext) return;

    const state = {
      context: this.currentContext,
      users: Array.from(this.users.entries()),
      actions: this.collaborativeActions.slice(-10), // Last 10 actions
    };

    this.emit('collaborative_state', state);
  }

  /**
   * Setup context preservation
   */
  private setupContextPreservation(): void {
    // Listen for mode changes
    this.xrManager.on('mode_changed', (event) => {
      this.saveCurrentContext();
    });

    // Listen for before unload
    window.addEventListener('beforeunload', () => {
      this.saveCurrentContext();
    });
  }

  /**
   * Setup collaboration
   */
  private setupCollaboration(): void {
    // Setup collaborative component handling
    this.spatialEngine.on('component_created', (component) => {
      if (this.currentContext) {
        this.currentContext.collaborativeState.sharedComponents.push(component.id);
        this.broadcastCollaborativeState();
      }
    });

    this.spatialEngine.on('component_updated', (component) => {
      // Broadcast collaborative updates
      this.broadcastCollaborativeState();
    });
  }

  /**
   * Start auto-sync
   */
  private startAutoSync(): void {
    if (this.contextSyncInterval) {
      clearInterval(this.contextSyncInterval);
    }

    this.contextSyncInterval = setInterval(() => {
      if (this.currentContext && this.options.enableAutoSync) {
        this.syncContext();
      }
    }, this.options.syncInterval);

    this.emit('auto_sync_started', { interval: this.options.syncInterval });
  }

  /**
   * Sync context
   */
  private async syncContext(): Promise<void> {
    if (!this.currentContext) return;

    // Update context with current state
    const camera = this.spatialEngine.camera;
    this.currentContext.spatialData.cameraPosition = {
      x: camera.position.x,
      y: camera.position.y,
      z: camera.position.z,
    };

    this.currentContext.timestamp = Date.now();

    this.emit('context_synced', this.currentContext);
  }

  /**
   * Attempt reconnection
   */
  public async attemptReconnection(): Promise<boolean> {
    try {
      // Check support
      const support = await this.xrManager.checkSupport();
      if (!support.supported) {
        return false;
      }

      // Try to restore to desktop mode
      await this.switchToDesktop();
      return true;
    } catch (error) {
      console.error('Reconnection failed:', error);
      return false;
    }
  }

  /**
   * Simulate network disconnection for testing
   */
  public async simulateNetworkDisconnection(): Promise<void> {
    this.emit('network_disconnected');
    this.removeAllListeners('collaborative_state');
  }

  /**
   * Get recommendations
   */
  public getRecommendations(): string[] {
    return [
      'Ensure consistent network connectivity for cross-reality experiences',
      'Use headset with positional tracking for optimal VR/AR experience',
      'Enable cross-reality collaboration for multi-user sessions',
      'Save contexts regularly to preserve work across sessions',
      'Monitor component sync state for collaborative editing',
    ];
  }

  /**
   * Dispose manager
   */
  public async dispose(): Promise<void> {
    if (this.contextSyncInterval) {
      clearInterval(this.contextSyncInterval);
    }

    await this.xrManager.dispose();
    this.removeAllListeners();
    this.users.clear();
    this.collaborativeActions = [];
  }
}