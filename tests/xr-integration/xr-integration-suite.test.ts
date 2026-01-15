/**
 * SuperInstance.AI - XR Integration Testing Suite
 *
 * Comprehensive test suite for XR functionality across the entire platform.
 * Tests spatial computing, WebXR, voice integration, and cross-reality workflows.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import { vi, beforeEach as setupBeforeEach, afterEach as setupAfterEach } from 'vitest';

// Mock WebXR and WebGL APIs for testing
beforeAll(() => {
  // Mock WebXR API
  if (!(window as any).XR) {
    (window as any).XR = {
      requestSession: vi.fn(),
      isSessionSupported: vi.fn(),
    };
  }

  // Mock WebGL
  if (!(window as any).WebGLRenderingContext) {
    (window as any).WebGLRenderingContext = function() {};
  }

  // Mock Three.js components needed for testing
  global.THREE = {
    Scene: vi.fn().mockImplementation(() => ({
      add: vi.fn(),
      remove: vi.fn(),
      traverse: vi.fn(),
    })),
    PerspectiveCamera: vi.fn().mockImplementation(() => ({
      position: { x: 0, y: 0, z: 5 },
      lookAt: vi.fn(),
    })),
    WebGLRenderer: vi.fn().mockImplementation(() => ({
      setSize: vi.fn(),
      render: vi.fn(),
      setClearColor: vi.fn(),
      dispose: vi.fn(),
    })),
    BoxGeometry: vi.fn().mockImplementation(() => ({})),
    MeshBasicMaterial: vi.fn().mockImplementation(() => ({})),
    Mesh: vi.fn().mockImplementation(() => ({
      position: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
      add: vi.fn(),
      remove: vi.fn(),
      copy: vi.fn(),
    })),
    Vector3: vi.fn().mockImplementation(() => ({
      set: vi.fn(),
      copy: vi.fn(),
      normalize: vi.fn(),
    })),
    Quaternion: vi.fn().mockImplementation(() => ({
      setFromEuler: vi.fn(),
      normalize: vi.fn(),
    })),
    Color: vi.fn().mockImplementation(() => ({})),
    DirectionalLight: vi.fn().mockImplementation(() => ({})),
    AmbientLight: vi.fn().mockImplementation(() => ({})),
  };
});

describe('XR Integration Testing Suite', () => {
  // Test state management
  let testEngine: any;
  let testSession: any;
  let testContext: any;

  beforeEach(() => {
    setupBeforeEach();

    // Create test context
    testContext = {
      mockMessageService: {
        info: vi.fn(),
        warn: vi.fn(),
        error: vi.fn(),
      },
      mockOpenerService: {
        open: vi.fn(),
      },
    };
  });

  afterEach(() => {
    setupAfterEach();
  });

  // ========================================================================
  // Core XR Infrastructure Tests
  // ========================================================================

  describe('Spatial Computing Core', () => {
    it('should initialize spatial engine with default configuration', async () => {
      // Test spatial engine initialization
      const SpatialEngine = (await import('../../packages/spatial-toolkit/src/core/spatial-engine')).SpatialEngine;

      const engine = SpatialEngine.getInstance();
      expect(engine).toBeDefined();

      await expect(engine.initialize()).resolves.not.toThrow();

      // Verify engine properties
      expect(engine.scene).toBeDefined();
      expect(engine.camera).toBeDefined();
      expect(engine.renderer).toBeDefined();
      expect(engine.initialized).toBe(true);
    });

    it('should create and manage spatial sessions', async () => {
      const { SpatialEngine } = await import('../../packages/spatial-toolkit/src/core/spatial-engine');
      const { SpatialSession } = await import('../../packages/spatial-toolkit/src/core/spatial-session');

      const engine = SpatialEngine.getInstance();
      await engine.initialize();

      const session = await engine.createSession('test-session');
      expect(session).toBeDefined();
      expect(session.id).toBe('test-session');
      expect(session.name).toBe('test-session');
      expect(session.users.size).toBe(1); // Creator should be added
    });

    it('should handle component creation and manipulation', async () => {
      const { SpatialEngine } = await import('../../packages/spatial-toolkit/src/core/spatial-engine');

      const engine = SpatialEngine.getInstance();
      await engine.initialize();

      const component = await engine.createComponent({
        id: 'test-component',
        name: 'Test Component',
        type: 'code',
        position: { x: 1, y: 2, z: 3 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
        scale: { x: 1, y: 1, z: 1 },
        visible: true,
        interactive: true,
        properties: { test: true },
      });

      expect(component).toBeDefined();
      expect(component.id).toBe('test-component');
      expect(component.position).toEqual({ x: 1, y: 2, z: 3 });

      // Test component manipulation
      await component.moveTo([5, 5, 5]);
      expect(component.position.x).toBe(5);
      expect(component.position.y).toBe(5);
      expect(component.position.z).toBe(5);
    });

    it('should support different component types', async () => {
      const { SpatialEngine } = await import('../../packages/spatial-toolkit/src/core/spatial-engine');

      const engine = SpatialEngine.getInstance();
      await engine.initialize();

      const componentTypes = ['code', 'asset', 'ui', 'light', 'camera', 'collaborator', 'primitive'];

      for (const type of componentTypes) {
        const component = await engine.createComponent({
          id: `${type}-component`,
          name: `${type} Component`,
          type: type as any,
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0, w: 1 },
          scale: { x: 1, y: 1, z: 1 },
          visible: true,
          interactive: true,
          properties: {},
        });

        expect(component.type).toBe(type);
      }
    });

    it('should handle component connections and relationships', async () => {
      const { SpatialEngine } = await import('../../packages/spatial-toolkit/src/core/spatial-engine');

      const engine = SpatialEngine.getInstance();
      await engine.initialize();

      const component1 = await engine.createComponent({
        id: 'component1',
        name: 'Component 1',
        type: 'code',
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
        scale: { x: 1, y: 1, z: 1 },
        visible: true,
        interactive: true,
        properties: {},
      });

      const component2 = await engine.createComponent({
        id: 'component2',
        name: 'Component 2',
        type: 'code',
        position: { x: 5, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
        scale: { x: 1, y: 1, z: 1 },
        visible: true,
        interactive: true,
        properties: {},
      });

      // Test connection
      await engine.connectComponents('component1', 'component2');
      expect(component1.connections).toContain('component2');
      expect(component2.connections).toContain('component1');
    });
  });

  // ========================================================================
  // Voice Assistant XR Integration Tests
  // ========================================================================

  describe('Voice Assistant XR Integration', () => {
    it('should initialize spatial voice commands', async () => {
      const { SpatialVoiceCommandHandlersImpl } = await import('../../apps/theia-ide/extensions/si-gassist/src/browser/SpatialVoiceCommands');

      const handlers = new SpatialVoiceCommandHandlersImpl(testContext);
      expect(handlers).toBeDefined();

      // Test that spatial methods exist
      expect(handlers.handleCreateSpatialComponent).toBeDefined();
      expect(handlers.handlePositionSpatialObject).toBeDefined();
      expect(handlers.handleRotateSpatialObject).toBeDefined();
      expect(handlers.handleScaleSpatialObject).toBeDefined();
      expect(handlers.handleConnectSpatialComponents).toBeDefined();
    });

    it('should process spatial voice commands', async () => {
      const { SpatialVoiceCommandHandlersImpl } = await import('../../apps/theia-ide/extensions/si-gassist/src/browser/SpatialVoiceCommands');
      const { VoiceSpatialCommand } = await import('../../apps/theia-ide/extensions/si-gassist/src/common/GassistTypes');

      const handlers = new SpatialVoiceCommandHandlersImpl(testContext);

      const command: VoiceSpatialCommand = {
        id: 'test-spatial-command',
        transcript: 'Create a cube at position 1, 2, 3',
        timestamp: Date.now(),
        intent: 'create_spatial_component',
        parameters: { componentType: 'primitive', componentName: 'cube' },
        status: 'pending',
        language: 'en-US',
        confidence: 0.95,
        spatialContext: {
          position: { x: 1, y: 2, z: 3 },
          rotation: { x: 0, y: 0, z: 0, w: 1 },
          scale: { x: 1, y: 1, z: 1 },
        },
        spatialAction: 'create',
        xrMode: 'desktop',
      };

      const result = await handlers.handleCreateSpatialComponent(command, testContext);
      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
    });

    it('should handle XR mode transitions', async () => {
      const { SpatialVoiceCommandHandlersImpl } = await import('../../apps/theia-ide/extensions/si-gassist/src/browser/SpatialVoiceCommands');

      const handlers = new SpatialVoiceCommandHandlersImpl(testContext);

      // Test entering VR mode
      const vrCommand = {
        id: 'vr-command',
        transcript: 'Enter VR mode',
        timestamp: Date.now(),
        intent: 'enter_xr_mode' as const,
        parameters: { mode: 'vr' },
        status: 'pending',
        language: 'en-US',
        confidence: 0.9,
      };

      const vrResult = await handlers.handleEnterXRMode(vrCommand, testContext);
      expect(vrResult.success).toBe(true);

      // Test entering AR mode
      const arCommand = {
        id: 'ar-command',
        transcript: 'Enter AR mode',
        timestamp: Date.now(),
        intent: 'enter_xr_mode' as const,
        parameters: { mode: 'ar' },
        status: 'pending',
        language: 'en-US',
        confidence: 0.9,
      };

      const arResult = await handlers.handleEnterXRMode(arCommand, testContext);
      expect(arResult.success).toBe(true);
    });

    it('should handle spatial environment changes', async () => {
      const { SpatialVoiceCommandHandlersImpl } = await import('../../apps/theia-ide/extensions/si-gassist/src/browser/SpatialVoiceCommands');

      const handlers = new SpatialVoiceCommandHandlersImpl(testContext);

      const environmentCommand = {
        id: 'env-command',
        transcript: 'Change environment to forest',
        timestamp: Date.now(),
        intent: 'change_spatial_environment' as const,
        parameters: { environmentType: 'forest' },
        status: 'pending',
        language: 'en-US',
        confidence: 0.85,
      };

      const result = await handlers.handleChangeSpatialEnvironment(environmentCommand, testContext);
      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
    });
  });

  // ========================================================================
  // WebXR Integration Tests
  // ========================================================================

  describe('WebXR Integration', () => {
    it('should detect WebXR support', () => {
      const { WebXRAvailabilityChecker } = import('../../packages/spatial-toolkit/src/webxr/webxr-availability');

      // Mock WebXR availability
      (navigator as any).xr = {
        isSessionSupported: vi.fn().mockResolvedValue(true),
        requestSession: vi.fn().mockResolvedValue({}),
      };

      const checker = new WebXRAvailabilityChecker();

      checker.isSupported().then((supported) => {
        expect(supported).toBe(true);
      });
    });

    it('should handle VR session initialization', async () => {
      const { WebXRManager } = await import('../../packages/spatial-toolkit/src/webxr/webxr-manager');

      // Mock XR session
      const mockSession = {
        requestAnimationFrame: vi.fn(),
        end: vi.fn(),
      };

      (navigator as any).xr.requestSession = vi.fn().mockResolvedValue(mockSession);

      const manager = new WebXRManager();
      const vrSession = await manager.initializeVRSession();

      expect(vrSession).toBeDefined();
      expect(manager.isVRActive).toBe(true);
    });

    it('should handle AR session initialization', async () => {
      const { WebXRManager } = await import('../../packages/spatial-toolkit/src/webxr/webxr-manager');

      // Mock XR session
      const mockSession = {
        requestAnimationFrame: vi.fn(),
        end: vi.fn(),
      };

      (navigator as any).xr.requestSession = vi.fn().mockResolvedValue(mockSession);

      const manager = new WebXRManager();
      const arSession = await manager.initializeARSession();

      expect(arSession).toBeDefined();
      expect(manager.isARActive).toBe(true);
    });

    it('should manage XR session lifecycle', async () => {
      const { WebXRManager } = await import('../../packages/spatial-toolkit/src/webxr/webxr-manager');

      const manager = new WebXRManager();

      // Test session creation and cleanup
      await manager.initializeVRSession();
      expect(manager.getCurrentSession()).toBeDefined();

      await manager.endCurrentSession();
      expect(manager.getCurrentSession()).toBeNull();
    });
  });

  // ========================================================================
  // Cross-Reality Context Tests
  // ========================================================================

  describe('Cross-Reality Context Preservation', () => {
    it('should preserve context between XR mode transitions', async () => {
      const { CrossRealityManager } = await import('../../packages/spatial-toolkit/src/cross-reality/cross-reality-manager');

      const manager = new CrossRealityManager();

      // Test context preservation between desktop and VR
      await manager.switchToDesktop();
      expect(manager.getCurrentMode()).toBe('desktop');

      const desktopContext = await manager.getCurrentContext();
      expect(desktopContext).toBeDefined();

      await manager.switchToVR();
      expect(manager.getCurrentMode()).toBe('vr');

      // Context should be preserved
      const vrContext = await manager.getCurrentContext();
      expect(vrContext.desktopContext).toBeDefined();
    });

    it('should synchronize state across reality modes', async () => {
      const { CrossRealityManager } = await import('../../packages/spatial-toolkit/src/cross-reality/cross-reality-manager');

      const manager = new CrossRealityManager();

      // Create a component in desktop mode
      await manager.switchToDesktop();
      const component = await manager.addComponent({
        id: 'sync-component',
        name: 'Sync Component',
        type: 'code',
        position: { x: 1, y: 1, z: 1 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
        scale: { x: 1, y: 1, z: 1 },
        visible: true,
        interactive: true,
        properties: {},
      });

      // Switch to VR mode
      await manager.switchToVR();

      // Component should be synchronized
      const syncedComponent = await manager.getComponent('sync-component');
      expect(syncedComponent).toBeDefined();
      expect(syncedComponent.position).toEqual({ x: 1, y: 1, z: 1 });
    });

    it('should handle multi-user collaboration across realities', async () => {
      const { CrossRealityManager } = await import('../../packages/spatial-toolkit/src/cross-reality/cross-reality-manager');

      const manager = new CrossRealityManager();

      // Add multiple users
      await manager.addUser({
        id: 'user1',
        name: 'User 1',
        avatar: 'user1-avatar',
        currentMode: 'desktop',
        permissions: ['read', 'write'],
      });

      await manager.addUser({
        id: 'user2',
        name: 'User 2',
        avatar: 'user2-avatar',
        currentMode: 'vr',
        permissions: ['read', 'write'],
      });

      // Test collaboration on a component
      await manager.updateComponentCollaboration('shared-component', {
        userActions: [
          { userId: 'user1', action: 'move', position: { x: 1, y: 1, z: 1 } },
          { userId: 'user2', action: 'rotate', rotation: { x: 0, y: 0.5, z: 0, w: 1 } },
        ],
      });

      // Verify synchronized state
      const component = await manager.getComponent('shared-component');
      expect(component).toBeDefined();
      expect(component.collaborativeState).toBeDefined();
    });
  });

  // ========================================================================
  // Performance Optimization Tests
  // ========================================================================

  describe('XR Performance Optimization', () => {
    it('should implement frustum culling optimization', async () => {
      const { PerformanceOptimizer } = await import('../../packages/spatial-toolkit/src/performance/performance-optimizer');

      const optimizer = new PerformanceOptimizer();

      // Mock components with different positions
      const components = Array.from({ length: 100 }, (_, i) => ({
        id: `component-${i}`,
        position: { x: i * 10, y: 0, z: 0 },
        visible: true,
      }));

      const camera = {
        position: { x: 0, y: 0, z: 0 },
        frustum: {
          containsPoint: vi.fn().mockReturnValue(i < 10), // Only first 10 are visible
        },
      };

      const visibleComponents = await optimizer.applyFrustumCulling(components, camera);
      expect(visibleComponents.length).toBe(10);
    });

    it('should implement level of detail (LOD) system', async () => {
      const { PerformanceOptimizer } = await import('../../packages/spatial-toolkit/src/performance/performance-optimizer');

      const optimizer = new PerformanceOptimizer();

      // Mock LOD components
      const lodComponents = [
        { id: 'lod1', distance: 10, detail: 'high' },
        { id: 'lod2', distance: 50, detail: 'medium' },
        { id: 'lod3', distance: 100, detail: 'low' },
      ];

      const currentLOD = await optimizer.getOptimalLOD(lodComponents, { x: 0, y: 0, z: 0 });
      expect(currentLOD.detail).toBe('high');
    });

    it('should manage memory efficiently', async () => {
      const { PerformanceOptimizer } = await import('../../packages/spatial-toolkit/src/performance/performance-optimizer');

      const optimizer = new PerformanceOptimizer();

      // Simulate memory usage
      const initialMemory = await optimizer.getMemoryUsage();

      // Create many components to test memory management
      const components = Array.from({ length: 1000 }, (_, i) => ({
        id: `memory-component-${i}`,
        geometry: { data: new Float32Array(1000) }, // Large data
      }));

      await optimizer.optimizeMemoryUsage(components);

      const finalMemory = await optimizer.getMemoryUsage();
      expect(finalMemory).toBeLessThanOrEqual(initialMemory * 1.5); // Allow some growth
    });

    it('should implement occlusion culling', async () => {
      const { PerformanceOptimizer } = await import('../../packages/spatial-toolkit/src/performance/performance-optimizer');

      const optimizer = new PerformanceOptimizer();

      // Mock components with occlusion data
      const components = [
        { id: 'visible', position: { x: 0, y: 0, z: 0 }, occluded: false },
        { id: 'occluded', position: { x: -100, y: -100, z: -100 }, occluded: true },
      ];

      const visible = await optimizer.applyOcclusionCulling(components);
      expect(visible.length).toBe(1);
      expect(visible[0].id).toBe('visible');
    });
  });

  // ========================================================================
  // Error Handling Tests
  // ========================================================================

  describe('Error Handling and Resilience', () => {
    it('should handle WebXR session failures gracefully', async () => {
      const { WebXRManager } = await import('../../packages/spatial-toolkit/src/webxr/webxr-manager');

      // Mock failed session creation
      (navigator as any).xr.requestSession = vi.fn().mockRejectedValue(new Error('XR not supported'));

      const manager = new WebXRManager();

      await expect(manager.initializeVRSession()).rejects.toThrow('XR not supported');
      expect(manager.getCurrentSession()).toBeNull();
    });

    it('should handle spatial engine initialization failures', async () => {
      const { SpatialEngine } = await import('../../packages/spatial-toolkit/src/core/spatial-engine');

      // Mock failed initialization
      vi.spyOn(SpatialEngine.prototype, 'initialize').mockRejectedValue(new Error('WebGL not supported'));

      const engine = SpatialEngine.getInstance();

      await expect(engine.initialize()).rejects.toThrow('WebGL not supported');
      expect(engine.initialized).toBe(false);
    });

    it('should recover from network disconnections', async () => {
      const { CrossRealityManager } = await import('../../packages/spatial-toolkit/src/cross-reality/cross-reality-manager');

      const manager = new CrossRealityManager();

      // Simulate network disconnection
      await manager.simulateNetworkDisconnection();

      // Test recovery
      const recovered = await manager.attemptReconnection();
      expect(recovered).toBe(true);
    });

    it('should validate spatial commands before execution', async () => {
      const { SpatialVoiceCommandHandlersImpl } = await import('../../apps/theia-ide/extensions/si-gassist/src/browser/SpatialVoiceCommands');

      const handlers = new SpatialVoiceCommandHandlersImpl(testContext);

      // Test invalid command
      const invalidCommand = {
        id: 'invalid-command',
        transcript: 'Invalid spatial command',
        timestamp: Date.now(),
        intent: 'unknown' as const,
        parameters: {},
        status: 'pending',
        language: 'en-US',
        confidence: 0.1,
      };

      const result = await handlers.handleCreateSpatialComponent(invalidCommand, testContext);
      expect(result.success).toBe(false);
      expect(result.message).toContain('Invalid intent');
    });

    it('should handle component not found errors', async () => {
      const { SpatialEngine } = await import('../../packages/spatial-toolkit/src/core/spatial-engine');

      const engine = SpatialEngine.getInstance();
      await engine.initialize();

      await expect(engine.updateComponent('non-existent', { position: { x: 1, y: 1, z: 1 } }))
        .rejects.toThrow('Component not found');
    });
  });

  // ========================================================================
  // Integration Tests
  // ========================================================================

  describe('End-to-End Integration Tests', () => {
    it('should complete full voice-to-spatial workflow', async () => {
      // Integration test: Voice command → Spatial processing → 3D visualization

      const { SpatialVoiceCommandHandlersImpl } = await import('../../apps/theia-ide/extensions/si-gassist/src/browser/SpatialVoiceCommands');
      const { SpatialEngine } = await import('../../packages/spatial-toolkit/src/core/spatial-engine');
      const { WebXRManager } = await import('../../packages/spatial-toolkit/src/webxr/webxr-manager');

      // Initialize components
      const handlers = new SpatialVoiceCommandHandlersImpl(testContext);
      const engine = SpatialEngine.getInstance();
      const xrManager = new WebXRManager();

      await engine.initialize();
      await xrManager.initializeVRSession();

      // Execute voice command
      const command = {
        id: 'integration-test-command',
        transcript: 'Create a rotating cube in the center',
        timestamp: Date.now(),
        intent: 'create_spatial_component' as const,
        parameters: { componentType: 'primitive', componentName: 'rotating-cube' },
        status: 'pending',
        language: 'en-US',
        confidence: 0.9,
        spatialContext: {
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0, w: 1 },
          scale: { x: 1, y: 1, z: 1 },
        },
        spatialAction: 'create',
        xrMode: 'vr',
      };

      const result = await handlers.handleCreateSpatialComponent(command, testContext);

      expect(result.success).toBe(true);
      expect(result.data.componentId).toBeDefined();

      // Verify component was created
      const component = await engine.getComponent(result.data.componentId);
      expect(component).toBeDefined();
      expect(component.position).toEqual({ x: 0, y: 0, z: 0 });

      // Test rotation animation
      await component.rotateTo({ x: 0, y: 1, z: 0, w: 1 });
      expect(component.rotation.y).toBe(1);
    });

    it('should handle collaborative spatial editing', async () => {
      // Test multiple users editing the same spatial environment

      const { CrossRealityManager } = await import('../../packages/spatial-toolkit/src/cross-reality/cross-reality-manager');
      const { SpatialEngine } = await import('../../packages/spatial-toolkit/src/core/spatial-engine');

      const manager = new CrossRealityManager();
      const engine = SpatialEngine.getInstance();

      await engine.initialize();
      await manager.addUser({
        id: 'user1',
        name: 'Collaborator 1',
        avatar: 'avatar1',
        currentMode: 'desktop',
        permissions: ['read', 'write'],
      });

      await manager.addUser({
        id: 'user2',
        name: 'Collaborator 2',
        avatar: 'avatar2',
        currentMode: 'vr',
        permissions: ['read', 'write'],
      });

      // Create a component
      const component = await engine.createComponent({
        id: 'shared-component',
        name: 'Shared Component',
        type: 'code',
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
        scale: { x: 1, y: 1, z: 1 },
        visible: true,
        interactive: true,
        properties: { collaborative: true },
      });

      // Simulate collaborative edits
      await manager.updateComponentCollaboration('shared-component', {
        userActions: [
          { userId: 'user1', action: 'move', position: { x: 1, y: 1, z: 1 } },
          { userId: 'user2', action: 'scale', scale: { x: 2, y: 2, z: 2 } },
        ],
      });

      // Verify collaborative state
      const finalComponent = await engine.getComponent('shared-component');
      expect(finalComponent.position).toEqual({ x: 1, y: 1, z: 1 });
      expect(finalComponent.scale).toEqual({ x: 2, y: 2, z: 2 });
    });

    it('should maintain consistency across reality mode switches', async () => {
      // Test that state is preserved when switching between desktop, VR, and AR

      const { CrossRealityManager } = await import('../../packages/spatial-toolkit/src/cross-reality/cross-reality-manager');
      const { SpatialEngine } = await import('../../packages/spatial-toolkit/src/core/spatial-engine');

      const manager = new CrossRealityManager();
      const engine = SpatialEngine.getInstance();

      await engine.initialize();

      // Create components in desktop mode
      await manager.switchToDesktop();
      const desktopComponent = await manager.addComponent({
        id: 'persistent-component',
        name: 'Persistent Component',
        type: 'code',
        position: { x: 1, y: 2, z: 3 },
        rotation: { x: 0.5, y: 0.5, z: 0.5, w: 0.5 },
        scale: { x: 1, y: 1, z: 1 },
        visible: true,
        interactive: true,
        properties: { test: true },
      });

      // Switch to VR
      await manager.switchToVR();
      expect(manager.getCurrentMode()).toBe('vr');

      // Component should be synchronized
      const vrComponent = await manager.getComponent('persistent-component');
      expect(vrComponent).toBeDefined();
      expect(vrComponent.position).toEqual({ x: 1, y: 2, z: 3 });

      // Switch to AR
      await manager.switchToAR();
      expect(manager.getCurrentMode()).toBe('ar');

      // Component should still be synchronized
      const arComponent = await manager.getComponent('persistent-component');
      expect(arComponent).toBeDefined();
      expect(arComponent.position).toEqual({ x: 1, y: 2, z: 3 });

      // Return to desktop
      await manager.switchToDesktop();
      expect(manager.getCurrentMode()).toBe('desktop');

      // Final verification
      const finalComponent = await manager.getComponent('persistent-component');
      expect(finalComponent.position).toEqual({ x: 1, y: 2, z: 3 });
    });
  });

  // ========================================================================
  // Performance Benchmarks
  // ========================================================================

  describe('Performance Benchmarks', () => {
    it('should benchmark spatial component creation', async () => {
      const { SpatialEngine } = await import('../../packages/spatial-toolkit/src/core/spatial-engine');

      const engine = SpatialEngine.getInstance();
      await engine.initialize();

      const startTime = performance.now();

      // Create 100 components
      const components = await Promise.all(
        Array.from({ length: 100 }, (_, i) =>
          engine.createComponent({
            id: `benchmark-component-${i}`,
            name: `Benchmark Component ${i}`,
            type: 'code',
            position: { x: Math.random() * 10, y: Math.random() * 10, z: Math.random() * 10 },
            rotation: { x: 0, y: 0, z: 0, w: 1 },
            scale: { x: 1, y: 1, z: 1 },
            visible: true,
            interactive: true,
            properties: { benchmark: true },
          })
        )
      );

      const endTime = performance.now();
      const averageTime = (endTime - startTime) / 100;

      expect(components.length).toBe(100);
      console.log(`Average component creation time: ${averageTime.toFixed(2)}ms`);
      expect(averageTime).toBeLessThan(10); // Should be under 10ms per component
    });

    it('should benchmark voice command processing', async () => {
      const { SpatialVoiceCommandHandlersImpl } = await import('../../apps/theia-ide/extensions/si-gassist/src/browser/SpatialVoiceCommands');

      const handlers = new SpatialVoiceCommandHandlersImpl(testContext);

      const startTime = performance.now();
      const commandCount = 50;

      // Process 50 voice commands
      const results = await Promise.all(
        Array.from({ length: commandCount }, (_, i) => {
          const command = {
            id: `benchmark-command-${i}`,
            transcript: `Create component number ${i}`,
            timestamp: Date.now(),
            intent: 'create_spatial_component' as const,
            parameters: { componentType: 'code', componentName: `component-${i}` },
            status: 'pending',
            language: 'en-US',
            confidence: 0.9,
          };

          return handlers.handleCreateSpatialComponent(command, testContext);
        })
      );

      const endTime = performance.now();
      const averageTime = (endTime - startTime) / commandCount;

      expect(results.every(r => r.success)).toBe(true);
      console.log(`Average voice command processing time: ${averageTime.toFixed(2)}ms`);
      expect(averageTime).toBeLessThan(100); // Should be under 100ms per command
    });

    it('should benchmark XR mode switching', async () => {
      const { CrossRealityManager } = await import('../../packages/spatial-toolkit/src/cross-reality/cross-reality-manager');

      const manager = new CrossRealityManager();

      const startTime = performance.now();
      const switchCount = 10;

      // Switch between modes multiple times
      for (let i = 0; i < switchCount; i++) {
        if (i % 2 === 0) {
          await manager.switchToDesktop();
        } else {
          await manager.switchToVR();
        }
      }

      const endTime = performance.now();
      const averageTime = (endTime - startTime) / switchCount;

      expect(manager.getCurrentMode()).toBe('desktop');
      console.log(`Average mode switching time: ${averageTime.toFixed(2)}ms`);
      expect(averageTime).toBeLessThan(200); // Should be under 200ms per switch
    });
  });
});