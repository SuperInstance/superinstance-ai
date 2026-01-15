/**
 * si-creator-mode - XR Panel Component
 *
 * Provides immersive spatial computing capabilities for the Creator Mode interface.
 * Integrates with the spatial computing backend worker to deliver 3D visualization,
 * gesture-based programming, and collaborative XR development features.
 */

import * as React from 'react';
import { injectable, postConstruct, inject } from '@theia/core/shared/inversify';
import { WebSocketService } from '@theia/core/lib/browser/websocket';
import { MessageService } from '@theia/core';
import { Disposable } from '@theia/core/lib/common/disposable';
import {
  XRSession,
  XRSystem,
  SpatialEnvironment,
  GestureEvent,
  CollaborationState,
  XRViewMode,
} from '../common';

// Utility interfaces for XR functionality
interface SpatialComponent {
  id: string;
  type: 'code' | 'asset' | 'scene' | 'ui' | 'collaborator';
  position: { x: number; y: number; z: number };
  rotation: { x: number; y: number; z: number };
  scale: { x: number; y: number; z: number };
  visible: boolean;
  metadata: Record<string, any>;
}

interface XRState {
  sessionId: string | null;
  connected: boolean;
  activeView: XRViewMode;
  environment: SpatialEnvironment | null;
  spatialComponents: Map<string, SpatialComponent>;
  collaboration: CollaborationState;
  performance: {
    fps: number;
    memory: number;
    latency: number;
  };
}

// Configuration constants
const XR_CONFIG = {
  WEBSOCKET_URL: 'ws://localhost:8081',
  POLLING_INTERVAL: 1000,
  MAX_COMPONENTS: 1000,
  MIN_FPS: 45,
  TARGET_FPS: 90,
} as const;

@injectable()
export class XRPanel extends React.Component<XRPanel.Props, XRPanel.State> {
  static readonly ID = 'si-creator-mode:xr-panel';

  @inject(WebSocketService)
  protected readonly websocketService!: WebSocketService;

  @inject(MessageService)
  protected readonly messageService!: MessageService;

  private disposables: Disposable[] = [];
  private animationFrameId: number | null = null;
  private lastFrameTime = 0;
  private frameCount = 0;
  private fpsUpdateInterval: number | null = null;

  constructor(props: XRPanel.Props) {
    super(props);
    this.state = this.getInitialState();
    this.handleWebSocketMessage = this.handleWebSocketMessage.bind(this);
    this.handleGesture = this.handleGesture.bind(this);
    this.handleSpatialInteraction = this.handleSpatialInteraction.bind(this);
    this.updatePerformanceMetrics = this.updatePerformanceMetrics.bind(this);
  }

  private getInitialState(): XRPanel.State {
    return {
      sessionId: null,
      connected: false,
      activeView: 'desktop',
      environment: null,
      spatialComponents: new Map(),
      collaboration: {
        activeSessions: [],
        collaborators: new Map(),
        permissions: { read: true, write: true, admin: false },
      },
      performance: {
        fps: 60,
        memory: 0,
        latency: 0,
      },
    };
  }

  @postConstruct()
  protected init(): void {
    this.initializeXR();
    this.setupEventListeners();
    this.startPerformanceMonitoring();
  }

  private async initializeXR(): Promise<void> {
    try {
      // Check WebXR availability
      if (!('xr' in navigator)) {
        this.messageService.warn('WebXR not supported in this browser');
        return;
      }

      const xrSystem = await navigator.xr.isSessionSupported('immersive-vr');
      if (!xrSystem) {
        this.messageService.info('VR not supported, falling back to spatial desktop mode');
      }

      // Initialize WebSocket connection for spatial computing
      this.connectToSpatialBackend();

      // Initialize spatial environment
      this.initializeSpatialEnvironment();

    } catch (error) {
      this.messageService.error(`XR initialization failed: ${error}`);
    }
  }

  private connectToSpatialBackend(): void {
    if (this.websocketService.isConnected()) {
      this.websocketService.onMessage(this.handleWebSocketMessage);
      this.state.connected = true;
      this.requestSpatialSession();
    } else {
      // Fallback to local spatial computing without WebSocket
      this.initializeLocalSpatialMode();
    }
  }

  private async requestSpatialSession(): Promise<void> {
    const sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    try {
      await this.websocketService.sendJSON({
        type: 'create_session',
        sessionId,
        userId: this.props.userId,
        capabilities: ['code_visualization', 'gesture_control', 'collaboration'],
      });

      this.setState({ sessionId, connected: true });
      this.messageService.info('Spatial computing session established');
    } catch (error) {
      this.messageService.error(`Failed to create spatial session: ${error}`);
      this.initializeLocalSpatialMode();
    }
  }

  private initializeLocalSpatialMode(): void {
    // Initialize local spatial mode without backend connection
    this.setState({
      connected: true,
      activeView: 'desktop',
      environment: {
        id: 'local_environment',
        type: 'desktop',
        gravity: { x: 0, y: -9.81, z: 0 },
        lighting: {
          ambient: 0.4,
          directional: 0.8,
          position: { x: 0, y: 10, z: 0 },
        },
        bounds: { min: { x: -10, y: -10, z: -10 }, max: { x: 10, y: 10, z: 10 } },
      },
    });

    this.messageService.info('Local spatial mode initialized');
  }

  private initializeSpatialEnvironment(): void {
    const environment: SpatialEnvironment = {
      id: 'environment_' + Date.now(),
      type: this.state.activeView,
      gravity: { x: 0, y: -9.81, z: 0 },
      lighting: {
        ambient: 0.6,
        directional: 0.8,
        position: { x: 5, y: 10, z: 5 },
      },
      bounds: {
        min: { x: -20, y: -20, z: -20 },
        max: { x: 20, y: 20, z: 20 },
      },
      fog: {
        near: 10,
        far: 100,
        density: 0.02,
      },
    };

    this.setState({ environment });
    this.addSpatialComponent({
      id: 'environment_grid',
      type: 'scene',
      position: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0 },
      scale: { x: 1, y: 1, z: 1 },
      visible: true,
      metadata: { grid: true, gridSize: 20 },
    });
  }

  private setupEventListeners(): void {
    // WebXR session events
    window.addEventListener('xrsession', this.handleXRSession.bind(this));

    // Gesture and spatial interaction events
    window.addEventListener('gesture', this.handleGesture);
    window.addEventListener('spatial-interaction', this.handleSpatialInteraction);

    // Performance monitoring
    window.addEventListener('resize', this.updatePerformanceMetrics);
  }

  private handleWebSocketMessage(event: MessageEvent): void {
    try {
      const message = JSON.parse(event.data);

      switch (message.type) {
        case 'session_created':
          this.handleSessionCreated(message);
          break;
        case 'spatial_update':
          this.handleSpatialUpdate(message);
          break;
        case 'collaboration_event':
          this.handleCollaborationEvent(message);
          break;
        case 'performance_metrics':
          this.handlePerformanceMetrics(message);
          break;
        default:
          console.debug('Unhandled XR message:', message);
      }
    } catch (error) {
      console.error('Error parsing XR WebSocket message:', error);
    }
  }

  private handleSessionCreated(message: any): void {
    this.setState({
      sessionId: message.sessionId,
      connected: true,
    });

    // Initialize collaborative environment
    this.initializeCollaborativeSpace(message.sessionId);
  }

  private handleSpatialUpdate(message: any): void {
    const { components, environment } = message.data;

    if (environment) {
      this.setState({ environment });
    }

    if (components) {
      const spatialComponents = new Map(this.state.spatialComponents);
      components.forEach((component: SpatialComponent) => {
        spatialComponents.set(component.id, component);
      });
      this.setState({ spatialComponents });
    }
  }

  private handleCollaborationEvent(message: any): void {
    const { collaboration } = this.state;
    const { type, data } = message;

    switch (type) {
      case 'user_joined':
        collaboration.collaborators.set(data.userId, data.user);
        break;
      case 'user_left':
        collaboration.collaborators.delete(data.userId);
        break;
      case 'permission_change':
        collaboration.permissions = { ...collaboration.permissions, ...data };
        break;
    }

    this.setState({ collaboration: { ...collaboration } });
  }

  private handlePerformanceMetrics(message: any): void {
    this.setState({
      performance: {
        ...this.state.performance,
        ...message.data,
      },
    });
  }

  private handleGesture(event: CustomEvent<GestureEvent>): void {
    const gesture = event.detail;

    // Process gesture for spatial interaction
    switch (gesture.type) {
      case 'point':
        this.handlePointGesture(gesture);
        break;
      case 'grab':
        this.handleGrabGesture(gesture);
        break;
      case 'pinch':
        this.handlePinchGesture(gesture);
        break;
      case 'swipe':
        this.handleSwipeGesture(gesture);
        break;
    }
  }

  private handlePointGesture(gesture: GestureEvent): void {
    // Ray casting for spatial selection
    const componentId = this.castRayFromPoint(gesture.position);
    if (componentId) {
      this.selectSpatialComponent(componentId);
    }
  }

  private handleGrabGesture(gesture: GestureEvent): void {
    const component = this.getSpatialComponentAtPoint(gesture.position);
    if (component) {
      this.startDraggingComponent(component.id);
    }
  }

  private handlePinchGesture(gesture: GestureEvent): void {
    // Scale or rotate component based on pinch gesture
    const component = this.getSpatialComponentAtPoint(gesture.position);
    if (component) {
      const scaleDelta = gesture.distanceDelta * 0.01;
      const newScale = {
        x: component.scale.x * (1 + scaleDelta),
        y: component.scale.y * (1 + scaleDelta),
        z: component.scale.z * (1 + scaleDelta),
      };

      this.updateSpatialComponent(component.id, { scale: newScale });
    }
  }

  private handleSwipeGesture(gesture: GestureEvent): void {
    // Navigate or change view based on swipe direction
    const direction = gesture.direction;

    if (Math.abs(direction.x) > Math.abs(direction.y)) {
      // Horizontal swipe - change view mode
      const newView = direction.x > 0 ? 'vr' : 'ar';
      this.changeActiveView(newView);
    } else {
      // Vertical swipe - zoom in/out
      this.adjustCameraZoom(direction.y);
    }
  }

  private handleSpatialInteraction(event: CustomEvent): void {
    const interaction = event.detail;

    switch (interaction.type) {
      case 'component_selected':
        this.onComponentSelected(interaction.componentId);
        break;
      case 'component_modified':
        this.onComponentModified(interaction.componentId, interaction.changes);
        break;
      case 'scene_manipulated':
        this.onSceneManipulated(interaction.manipulation);
        break;
      case 'collaboration_action':
        this.onCollaborationAction(interaction.action);
        break;
    }
  }

  private handleXRSession(event: XRSessionEvent): void {
    const session = event.session;

    session.addEventListener('end', () => {
      this.endXRSession();
    });

    session.addEventListener('inputsourceschange', (event) => {
      this.handleInputSourcesChange(event);
    });

    session.addEventListener('visibilitystatechange', (event) => {
      this.handleVisibilityStateChange(event);
    });
  }

  private startPerformanceMonitoring(): void {
    this.fpsUpdateInterval = window.setInterval(() => {
      this.updatePerformanceMetrics();
    }, XR_CONFIG.POLLING_INTERVAL);

    this.animationFrameId = requestAnimationFrame(this.renderFrame);
  }

  private updatePerformanceMetrics(): void {
    if (!this.lastFrameTime) {
      this.lastFrameTime = performance.now();
      return;
    }

    const currentTime = performance.now();
    const deltaTime = currentTime - this.lastFrameTime;
    const fps = Math.round(1000 / deltaTime);

    this.setState({
      performance: {
        ...this.state.performance,
        fps,
        memory: (performance as any).memory?.usedJSHeapSize || 0,
        latency: Math.round(deltaTime),
      },
    });

    this.lastFrameTime = currentTime;

    // Check performance thresholds
    if (fps < XR_CONFIG.MIN_FPS) {
      this.messageService.warn(`XR performance degraded: ${fps} FPS`);
    }
  }

  private renderFrame(): void {
    this.frameCount++;

    if (this.state.connected) {
      this.renderSpatialScene();
    }

    this.animationFrameId = requestAnimationFrame(this.renderFrame);
  }

  private renderSpatialScene(): void {
    // Render 3D scene with spatial components
    // This would integrate with Three.js or WebXR API
    const components = Array.from(this.state.spatialComponents.values());

    // Sort components by distance for proper rendering order
    components.sort((a, b) => {
      const distA = Math.sqrt(a.position.x ** 2 + a.position.y ** 2 + a.position.z ** 2);
      const distB = Math.sqrt(b.position.x ** 2 + b.position.y ** 2 + b.position.z ** 2);
      return distA - distB;
    });

    // Render each component based on its type
    components.forEach((component) => {
      if (component.visible) {
        this.renderSpatialComponent(component);
      }
    });
  }

  private renderSpatialComponent(component: SpatialComponent): void {
    switch (component.type) {
      case 'code':
        this.renderCodeComponent(component);
        break;
      case 'asset':
        this.renderAssetComponent(component);
        break;
      case 'scene':
        this.renderSceneComponent(component);
        break;
      case 'ui':
        this.renderUIComponent(component);
        break;
      case 'collaborator':
        this.renderCollaboratorAvatar(component);
        break;
    }
  }

  private renderCodeComponent(component: SpatialComponent): void {
    // Render 3D code blocks in space
    const { position, rotation, scale, metadata } = component;

    // Create floating code visualization
    const codeElement = document.createElement('div');
    codeElement.className = 'spatial-code-block';
    codeElement.style.position = 'absolute';
    codeElement.style.left = `${position.x + window.innerWidth / 2}px`;
    codeElement.style.top = `${position.y + window.innerHeight / 2}px`;
    codeElement.style.transform = `
      translate(-50%, -50%)
      rotateX(${rotation.x}deg)
      rotateY(${rotation.y}deg)
      scale(${scale.x}, ${scale.y})
    `;
    codeElement.style.zIndex = '1000';
    codeElement.innerHTML = `
      <div class="code-header">${metadata.filename || 'Code'}</div>
      <pre class="code-content">${metadata.content || '// Code visualization'}</pre>
    `;

    document.body.appendChild(codeElement);
  }

  private renderAssetComponent(component: SpatialComponent): void {
    // Render 3D assets in the spatial environment
    const { position, rotation, scale, metadata } = component;

    const assetElement = document.createElement('div');
    assetElement.className = 'spatial-asset';
    assetElement.style.position = 'absolute';
    assetElement.style.left = `${position.x + window.innerWidth / 2}px`;
    assetElement.style.top = `${position.y + window.innerHeight / 2}px`;
    assetElement.style.transform = `
      translate(-50%, -50%)
      rotateX(${rotation.x}deg)
      rotateY(${rotation.y}deg)
      scale(${scale.x}, ${scale.y})
    `;
    assetElement.style.zIndex = '999';

    if (metadata.type === 'image') {
      assetElement.innerHTML = `
        <img src="${metadata.src}" style="width: ${scale.x * 100}px; height: ${scale.y * 100}px;" />
      `;
    } else if (metadata.type === 'model') {
      assetElement.innerHTML = `
        <div class="model-placeholder">3D Model</div>
      `;
    }

    document.body.appendChild(assetElement);
  }

  private renderSceneComponent(component: SpatialComponent): void {
    // Render scene elements like grid, lighting, etc.
    const { position, metadata } = component;

    if (metadata.grid) {
      const gridElement = document.createElement('div');
      gridElement.className = 'spatial-grid';
      gridElement.style.position = 'absolute';
      gridElement.style.left = '50%';
      gridElement.style.top = '50%';
      gridElement.style.transform = 'translate(-50%, -50%)';
      gridElement.style.width = `${metadata.gridSize * 20}px`;
      gridElement.style.height = `${metadata.gridSize * 20}px`;
      gridElement.style.backgroundImage = `
        linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px),
        linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)
      `;
      gridElement.style.backgroundSize = '20px 20px';

      document.body.appendChild(gridElement);
    }
  }

  private renderUIComponent(component: SpatialComponent): void {
    // Render UI elements in 3D space
    const { position, rotation, scale, metadata } = component;

    const uiElement = document.createElement('div');
    uiElement.className = 'spatial-ui';
    uiElement.style.position = 'absolute';
    uiElement.style.left = `${position.x + window.innerWidth / 2}px`;
    uiElement.style.top = `${position.y + window.innerHeight / 2}px`;
    uiElement.style.transform = `
      translate(-50%, -50%)
      rotateX(${rotation.x}deg)
      rotateY(${rotation.y}deg)
      scale(${scale.x}, ${scale.y})
    `;
    uiElement.style.zIndex = '1001';

    uiElement.innerHTML = `
      <div class="ui-panel">${metadata.content || 'UI Panel'}</div>
    `;

    document.body.appendChild(uiElement);
  }

  private renderCollaboratorAvatar(component: SpatialComponent): void {
    // Render collaborator avatars in the space
    const { position, rotation, scale, metadata } = component;

    const avatarElement = document.createElement('div');
    avatarElement.className = 'collaborator-avatar';
    avatarElement.style.position = 'absolute';
    avatarElement.style.left = `${position.x + window.innerWidth / 2}px`;
    avatarElement.style.top = `${position.y + window.innerHeight / 2}px`;
    avatarElement.style.transform = `
      translate(-50%, -50%)
      rotateX(${rotation.x}deg)
      rotateY(${rotation.y}deg)
      scale(${scale.x}, ${scale.y})
    `;
    avatarElement.style.zIndex = '1002';

    avatarElement.innerHTML = `
      <div class="avatar-circle" style="background-color: ${metadata.color || '#4F46E5'}">
        <span>${metadata.initial || 'U'}</span>
      </div>
      <div class="avatar-name">${metadata.name || 'User'}</div>
    `;

    document.body.appendChild(avatarElement);
  }

  // Helper methods for spatial interaction
  private castRayFromPoint(point: { x: number; y: number }): string | null {
    // Cast ray from 2D point to find spatial components
    const components = Array.from(this.state.spatialComponents.values());

    for (const component of components) {
      const distance = Math.sqrt(
        (component.position.x - point.x) ** 2 +
        (component.position.y - point.y) ** 2
      );

      if (distance < component.scale.x * 50) { // 50px threshold
        return component.id;
      }
    }

    return null;
  }

  private getSpatialComponentAtPoint(point: { x: number; y: number }): SpatialComponent | null {
    const componentId = this.castRayFromPoint(point);
    return componentId ? this.state.spatialComponents.get(componentId) || null : null;
  }

  private selectSpatialComponent(componentId: string): void {
    const component = this.state.spatialComponents.get(componentId);
    if (component) {
      this.onComponentSelected(componentId);
      this.highlightComponent(componentId);
    }
  }

  private highlightComponent(componentId: string): void {
    // Visual feedback for selected component
    const component = this.state.spatialComponents.get(componentId);
    if (!component) return;

    // Create highlight effect
    const highlightElement = document.createElement('div');
    highlightElement.className = 'spatial-highlight';
    highlightElement.style.position = 'absolute';
    highlightElement.style.left = `${component.position.x + window.innerWidth / 2}px`;
    highlightElement.style.top = `${component.position.y + window.innerHeight / 2}px`;
    highlightElement.style.width = `${component.scale.x * 100 + 20}px`;
    highlightElement.style.height = `${component.scale.y * 100 + 20}px`;
    highlightElement.style.border = '2px solid #4F46E5';
    highlightElement.style.borderRadius = '4px';
    highlightElement.style.pointerEvents = 'none';
    highlightElement.style.zIndex = '1003';

    document.body.appendChild(highlightElement);

    // Remove highlight after 2 seconds
    setTimeout(() => {
      document.body.removeChild(highlightElement);
    }, 2000);
  }

  private startDraggingComponent(componentId: string): void {
    // Start dragging spatial component
    this.setState({ draggingComponent: componentId });
  }

  private updateSpatialComponent(componentId: string, updates: Partial<SpatialComponent>): void {
    const spatialComponents = new Map(this.state.spatialComponents);
    const component = spatialComponents.get(componentId);

    if (component) {
      spatialComponents.set(componentId, { ...component, ...updates });
      this.setState({ spatialComponents });
    }
  }

  private changeActiveView(viewMode: XRViewMode): void {
    this.setState({ activeView: viewMode });
    this.messageService.info(`Switched to ${viewMode} view`);
  }

  private adjustCameraZoom(delta: number): void {
    // Adjust camera based on vertical swipe
    const zoom = Math.max(0.5, Math.min(2.0, 1.0 + delta * 0.01));
    this.updateCameraZoom(zoom);
  }

  private updateCameraZoom(zoom: number): void {
    // Update camera zoom level
    const cameraElement = document.querySelector('.xr-camera');
    if (cameraElement) {
      cameraElement.setAttribute('zoom', zoom.toString());
    }
  }

  private initializeCollaborativeSpace(sessionId: string): void {
    // Set up collaborative environment
    this.messageService.info('Initializing collaborative space...');

    // Add collaborator avatars for existing users
    this.addCollaboratorAvatars();
  }

  private addCollaboratorAvatars(): void {
    // Add placeholder collaborator avatars
    const collaborators = [
      { id: 'user1', name: 'Alice', color: '#EF4444', position: { x: -5, y: 0, z: 0 } },
      { id: 'user2', name: 'Bob', color: '#10B981', position: { x: 5, y: 0, z: 0 } },
    ];

    collaborators.forEach((collaborator) => {
      this.addSpatialComponent({
        id: `collaborator_${collaborator.id}`,
        type: 'collaborator',
        position: collaborator.position,
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
        visible: true,
        metadata: collaborator,
      });
    });
  }

  private addSpatialComponent(component: SpatialComponent): void {
    const spatialComponents = new Map(this.state.spatialComponents);
    spatialComponents.set(component.id, component);

    this.setState({ spatialComponents });

    // Send to backend if connected
    if (this.state.connected && this.state.sessionId) {
      this.websocketService.sendJSON({
        type: 'add_component',
        sessionId: this.state.sessionId,
        component,
      });
    }
  }

  // Event handlers for interactions
  private onComponentSelected(componentId: string): void {
    this.props.onComponentSelected?.(componentId);
  }

  private onComponentModified(componentId: string, changes: Partial<SpatialComponent>): void {
    this.updateSpatialComponent(componentId, changes);
    this.props.onComponentModified?.(componentId, changes);
  }

  private onSceneManipulated(manipulation: any): void {
    this.props.onSceneManipulated?.(manipulation);
  }

  private onCollaborationAction(action: any): void {
    this.props.onCollaborationAction?.(action);
  }

  private endXRSession(): void {
    this.setState({
      sessionId: null,
      connected: false,
      activeView: 'desktop',
    });

    this.messageService.info('XR session ended');
  }

  private handleInputSourcesChange(event: XRInputSourcesChangeEvent): void {
    // Handle input sources (controllers, hands) changes
    const { added, removed } = event;

    // Update spatial interaction based on available inputs
    if (added.length > 0) {
      this.messageService.info(`New input source connected: ${added[0].handedness}`);
    }

    if (removed.length > 0) {
      this.messageService.info(`Input source disconnected: ${removed[0].handedness}`);
    }
  }

  private handleVisibilityStateChange(event: Event): void {
    const session = event.target as XRSession;
    const state = session.visibilityState;

    // Pause/resume rendering based on visibility
    if (state === 'visible') {
      this.startPerformanceMonitoring();
    } else {
      this.pausePerformanceMonitoring();
    }
  }

  private pausePerformanceMonitoring(): void {
    if (this.fpsUpdateInterval) {
      clearInterval(this.fpsUpdateInterval);
      this.fpsUpdateInterval = null;
    }

    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
  }

  render(): React.ReactNode {
    const { visible } = this.props;
    const { connected, activeView, performance, collaboration } = this.state;

    if (!visible) {
      return null;
    }

    return (
      <div className={`si-panel si-panel-xr ${connected ? 'connected' : 'disconnected'}`}>
        {/* XR Status Bar */}
        <div className="xr-status-bar">
          <div className={`connection-status ${connected ? 'connected' : 'disconnected'}`}>
            <i className={`fa ${connected ? 'fa-check-circle' : 'fa-exclamation-circle'}`} />
            {connected ? 'Connected' : 'Disconnected'}
          </div>

          <div className="view-mode">
            <i className="fa fa-eye" />
            {activeView.toUpperCase()}
          </div>

          <div className="performance-metrics">
            <span className="fps">{performance.fps} FPS</span>
            <span className="memory">{Math.round(performance.memory / 1024 / 1024)} MB</span>
          </div>
        </div>

        {/* XR Toolbar */}
        <div className="xr-toolbar">
          <button
            className={`view-mode-btn ${activeView === 'desktop' ? 'active' : ''}`}
            onClick={() => this.changeActiveView('desktop')}
            title="Desktop View"
          >
            <i className="fa fa-desktop" />
          </button>

          <button
            className={`view-mode-btn ${activeView === 'vr' ? 'active' : ''}`}
            onClick={() => this.changeActiveView('vr')}
            title="VR View"
          >
            <i className="fa fa-vr-cardboard" />
          </button>

          <button
            className={`view-mode-btn ${activeView === 'ar' ? 'active' : ''}`}
            onClick={() => this.changeActiveView('ar')}
            title="AR View"
          >
            <i className="fa fa-cube" />
          </button>

          <button
            className="add-component-btn"
            onClick={() => this.showAddComponentMenu()}
            title="Add Component"
          >
            <i className="fa fa-plus" />
          </button>

          <button
            className="collaboration-btn"
            onClick={() => this.toggleCollaboration()}
            title="Collaboration"
          >
            <i className="fa fa-users" />
            <span className="collaborator-count">{collaboration.collaborators.size}</span>
          </button>
        </div>

        {/* Spatial Canvas */}
        <div className="spatial-canvas" id="spatial-canvas">
          {/* Spatial components will be rendered here */}
        </div>

        {/* XR Controls */}
        <div className="xr-controls">
          <div className="gesture-indicator">
            <i className="fa fa-hand-paper" />
            <span>Use gestures to interact</span>
          </div>

          <div className="zoom-controls">
            <button onClick={() => this.adjustCameraZoom(-1)}>
              <i className="fa fa-search-minus" />
            </button>
            <button onClick={() => this.adjustCameraZoom(1)}>
              <i className="fa fa-search-plus" />
            </button>
          </div>
        </div>

        {/* Collaboration Panel (collapsed by default) */}
        <div className="collaboration-panel">
          <div className="panel-header">
            <h3>Collaborators</h3>
            <button onClick={() => this.toggleCollaboration()}>
              <i className="fa fa-chevron-right" />
            </button>
          </div>

          <div className="collaborators-list">
            {Array.from(collaboration.collaborators.values()).map((collaborator) => (
              <div key={collaborator.id} className="collaborator-item">
                <div className="collaborator-avatar-small">
                  <span style={{ backgroundColor: collaborator.color }}>
                    {collaborator.name.charAt(0).toUpperCase()}
                  </span>
                </div>
                <div className="collaborator-info">
                  <div className="collaborator-name">{collaborator.name}</div>
                  <div className="collaborator-status">{collaborator.status || 'Active'}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  private showAddComponentMenu(): void {
    // Show menu to add new spatial components
    this.messageService.info('Show add component menu');
    // Implementation would show a dropdown or modal
  }

  private toggleCollaboration(): void {
    // Toggle collaboration panel visibility
    this.setState({ showCollaboration: !this.state.showCollaboration });
  }
}

// Export types for external use
export namespace XRPanel {
  export interface Props {
    visible: boolean;
    userId: string;
    onComponentSelected?: (componentId: string) => void;
    onComponentModified?: (componentId: string, changes: Partial<SpatialComponent>) => void;
    onSceneManipulated?: (manipulation: any) => void;
    onCollaborationAction?: (action: any) => void;
  }

  export interface State extends XRState {
    draggingComponent?: string;
    showCollaboration?: boolean;
  }

  export interface XRSystem {
    initialize(): Promise<void>;
    createSession(options: any): Promise<string>;
    destroySession(sessionId: string): Promise<void>;
    sendMessage(sessionId: string, message: any): Promise<void>;
  }
}