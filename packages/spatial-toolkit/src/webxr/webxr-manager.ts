/**
 * SuperInstance.AI - WebXR Manager
 *
 * Manages WebXR sessions, coordinates between VR/AR modes, and handles
 * immersive rendering and interaction.
 */

import { EventEmitter } from 'events';
import { SpatialEngine } from '../core/spatial-engine';
import { SpatialSession } from '../core/spatial-session';
import { WebXRAvailabilityChecker } from './webxr-availability';

export type XRMode = 'desktop' | 'vr' | 'ar' | 'inline';
export type XRSessionType = 'immersive-vr' | 'immersive-ar' | 'inline';

export interface XRSessionOptions {
  optionalFeatures?: string[];
  requiredFeatures?: string[];
  referenceSpaceType?: 'local' | 'local-floor' | 'bounded-floor' | 'viewer';
  depthData?: boolean;
  handTracking?: boolean;
  eyeTracking?: boolean;
  hitTest?: boolean;
  planeDetection?: boolean;
}

export interface XRRenderState {
  baseLayer: XRWebGLLayer | null;
  depthData: boolean;
  handTracking: boolean;
  eyeTracking: boolean;
}

export interface XRSession {
  id: string;
  type: XRSessionType;
  mode: XRMode;
  session: XRSession | null;
  renderState: XRRenderState;
  isActive: boolean;
  startTime: number;
  frameId: number;
}

export class WebXRManager extends EventEmitter {
  private availabilityChecker: WebXRAvailabilityChecker;
  private spatialEngine: SpatialEngine;
  private currentSession: XRSession | null = null;
  private renderer: THREE.WebGLRenderer | null = null;
  private xrFrameCallback: XRFrameRequestCallback | null = null;

  public isVRActive = false;
  public isARActive = false;
  public isInlineActive = false;

  constructor() {
    super();
    this.availabilityChecker = new WebXRAvailabilityChecker();
    this.spatialEngine = SpatialEngine.getInstance();
  }

  /**
   * Initialize the WebXR manager
   */
  public async initialize(options: {
    renderer?: THREE.WebGLRenderer;
    autoConnect?: boolean;
  } = {}): Promise<void> {
    if (options.renderer) {
      this.renderer = options.renderer;
    }

    // Check WebXR support
    const support = await this.availabilityChecker.isSupported();
    if (!support.supported) {
      throw new Error(`WebXR not supported: ${support.reason}`);
    }

    if (options.autoConnect) {
      await this.attemptAutoConnect();
    }

    this.emit('initialized', { support });
  }

  /**
   * Check WebXR support
   */
  public async checkSupport(): Promise<{
    supported: boolean;
    vr: boolean;
    ar: boolean;
    inline: boolean;
    reason?: string;
  }> {
    return this.availabilityChecker.isSupported();
  }

  /**
   * Initialize VR session
   */
  public async initializeVRSession(options: XRSessionOptions = {}): Promise<XRSession> {
    if (!this.renderer) {
      throw new Error('WebGL renderer required for VR session');
    }

    const sessionType: XRSessionType = 'immersive-vr';
    const xrSession = await this.createXRSession(sessionType, options);

    const session: XRSession = {
      id: `vr-${Date.now()}`,
      type: sessionType,
      mode: 'vr',
      session: xrSession,
      renderState: this.createRenderState(options),
      isActive: true,
      startTime: Date.now(),
      frameId: 0,
    };

    this.currentSession = session;
    this.isVRActive = true;
    this.isARActive = false;
    this.isInlineActive = false;

    await this.setupXRSession(session);
    this.emit('vr_session_started', session);

    return session;
  }

  /**
   * Initialize AR session
   */
  public async initializeARSession(options: XRSessionOptions = {}): Promise<XRSession> {
    if (!this.renderer) {
      throw new Error('WebGL renderer required for AR session');
    }

    const sessionType: XRSessionType = 'immersive-ar';
    const xrSession = await this.createXRSession(sessionType, options);

    const session: XRSession = {
      id: `ar-${Date.now()}`,
      type: sessionType,
      mode: 'ar',
      session: xrSession,
      renderState: this.createRenderState(options),
      isActive: true,
      startTime: Date.now(),
      frameId: 0,
    };

    this.currentSession = session;
    this.isVRActive = false;
    this.isARActive = true;
    this.isInlineActive = false;

    await this.setupXRSession(session);
    this.emit('ar_session_started', session);

    return session;
  }

  /**
   * Initialize inline session for desktop mode
   */
  public async initializeInlineSession(options: XRSessionOptions = {}): Promise<XRSession> {
    const sessionType: XRSessionType = 'inline';
    const xrSession = await this.createXRSession(sessionType, options);

    const session: XRSession = {
      id: `inline-${Date.now()}`,
      type: sessionType,
      mode: 'desktop',
      session: xrSession,
      renderState: this.createRenderState(options),
      isActive: true,
      startTime: Date.now(),
      frameId: 0,
    };

    this.currentSession = session;
    this.isVRActive = false;
    this.isARActive = false;
    this.isInlineActive = true;

    await this.setupXRSession(session);
    this.emit('inline_session_started', session);

    return session;
  }

  /**
   * End current session
   */
  public async endCurrentSession(): Promise<void> {
    if (!this.currentSession) {
      return;
    }

    try {
      await this.currentSession.session?.end();
    } catch (error) {
      console.warn('Error ending session:', error);
    }

    const previousSession = this.currentSession;
    this.currentSession = null;
    this.isVRActive = false;
    this.isARActive = false;
    this.isInlineActive = false;

    this.emit('session_ended', previousSession);
  }

  /**
   * Get current session
   */
  public getCurrentSession(): XRSession | null {
    return this.currentSession;
  }

  /**
   * Get current mode
   */
  public getCurrentMode(): XRMode {
    if (this.isVRActive) return 'vr';
    if (this.isARActive) return 'ar';
    if (this.isInlineActive) return 'desktop';
    return 'desktop';
  }

  /**
   * Check if XR is active
   */
  public isXRActive(): boolean {
    return this.isVRActive || this.isARActive || this.isInlineActive;
  }

  /**
   * Create XR session
   */
  private async createXRSession(type: XRSessionType, options: XRSessionOptions): Promise<XRSession> {
    const xr = navigator.xr as any;

    const session = await xr.requestSession(type, {
      requiredFeatures: options.requiredFeatures || [],
      optionalFeatures: options.optionalFeatures || [],
    });

    return session;
  }

  /**
   * Create render state
   */
  private createRenderState(options: XRSessionOptions): XRRenderState {
    return {
      baseLayer: null,
      depthData: options.depthData || false,
      handTracking: options.handTracking || false,
      eyeTracking: options.eyeTracking || false,
    };
  }

  /**
   * Setup XR session
   */
  private async setupXRSession(session: XRSession): Promise<void> {
    if (!this.renderer) {
      throw new Error('Renderer required for XR session');
    }

    // Create WebGL layer
    const glLayer = new XRWebGLLayer(this.renderer, session.session!);
    session.renderState.baseLayer = glLayer;

    // Set render state
    session.session?.updateRenderState({
      baseLayer: glLayer,
      depthData: session.renderState.depthData,
    });

    // Setup frame callback
    this.xrFrameCallback = (time: number, frame: XRFrame) => {
      this.onXRFrame(time, frame, session);
    };

    session.session?.requestAnimationFrame(this.xrFrameCallback);

    // Setup event listeners
    session.session?.addEventListener('end', () => this.onSessionEnd(session));
    session.session?.addEventListener('visibilitychange', (event) => this.onVisibilityChange(event, session));

    // Initialize spatial engine with XR context
    await this.spatialEngine.initializeXRSession(session);
  }

  /**
   * Handle XR frame
   */
  private onXRFrame(time: number, frame: XRFrame, session: XRSession): void {
    try {
      session.frameId++;

      // Get reference space
      const pose = frame.getViewerPose(session.session!.getReferenceSpace('local'));

      if (pose) {
        // Update spatial engine with new pose
        this.spatialEngine.updateXRPose(pose, frame);

        // Render frame
        if (this.renderer && session.renderState.baseLayer) {
          this.renderer.render(
            this.spatialEngine.scene,
            this.spatialEngine.camera,
            session.renderState.baseLayer,
            frame
          );
        }
      }

      // Request next frame
      session.session?.requestAnimationFrame(this.xrFrameCallback!);
    } catch (error) {
      console.error('XR frame error:', error);
      this.emit('frame_error', { error, session });
    }
  }

  /**
   * Handle session end
   */
  private onSessionEnd(session: XRSession): void {
    this.endCurrentSession();
  }

  /**
   * Handle visibility change
   */
  private onVisibilityChange(event: Event, session: XRSession): void {
    const visibilityState = (event as any).session.visibilityState;
    this.emit('visibility_change', { visibilityState, session });
  }

  /**
   * Attempt auto connection
   */
  private async attemptAutoConnect(): Promise<void> {
    try {
      // Try inline first for desktop
      await this.initializeInlineSession();
    } catch (error) {
      console.warn('Inline session failed, trying immersive:', error);
    }
  }

  /**
   * Switch to VR mode
   */
  public async switchToVR(options: XRSessionOptions = {}): Promise<XRSession> {
    if (this.isVRActive) {
      return this.currentSession!;
    }

    await this.endCurrentSession();
    return this.initializeVRSession(options);
  }

  /**
   * Switch to AR mode
   */
  public async switchToAR(options: XRSessionOptions = {}): Promise<XRSession> {
    if (this.isARActive) {
      return this.currentSession!;
    }

    await this.endCurrentSession();
    return this.initializeARSession(options);
  }

  /**
   * Switch to desktop mode
   */
  public async switchToDesktop(options: XRSessionOptions = {}): Promise<XRSession> {
    if (this.isInlineActive) {
      return this.currentSession!;
    }

    await this.endCurrentSession();
    return this.initializeInlineSession(options);
  }

  /**
   * Get device capabilities
   */
  public async getDeviceCapabilities() {
    return this.availabilityChecker.getDeviceCapabilities();
  }

  /**
   * Get recommendations
   */
  public getRecommendations(): string[] {
    return this.availabilityChecker.getRecommendations();
  }

  /**
   * Dispose manager
   */
  public async dispose(): Promise<void> {
    await this.endCurrentSession();
    this.removeAllListeners();
    this.spatialEngine.disposeXRSession();
  }
}