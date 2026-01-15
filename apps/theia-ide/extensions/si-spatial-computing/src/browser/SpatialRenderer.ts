/**
 * Spatial Renderer - Three.js-based renderer for spatial computing
 *
 * Handles all 3D rendering for components, connections, and visualizations
 * with WebGL acceleration and XR support.
 *
 * @module SpatialRenderer
 *
 * @description
 * This class provides a high-performance WebGL renderer for spatial computing
 * environments. It integrates with Three.js for rendering and supports:
 *
 * - **Component Visualization**: 3D representation of Lambda's components
 * - **Connection Rendering**: Dynamic connection lines between components
 * - **Particle Effects**: Visual feedback for interactions and states
 * - **XR Support**: WebXR integration for VR/AR experiences
 * - **Performance Optimization**: Efficient rendering with frustum culling
 * - **Real-time Updates**: Smooth animations and state transitions
 *
 * @architecture
 * The renderer uses Three.js with custom shaders for:
 * - Component materials with glow effects
 * - Connection lines with animations
 * - Particle systems for visual effects
 * - Post-processing for visual enhancement
 *
 * @events
 * - onComponentRendered(componentId) - Fired when a component is rendered
 * - onFrameRendered() - Fired after each frame render
 * - onViewUpdated() - Fired when view parameters change
 */

import * as THREE from 'three';
import {
    SpatialComponent,
    SpatialVisualizationConfig,
    SpatialViewMode,
    ErrorVisualization,
    Vector3D,
    Quaternion,
    SpatialTransform
} from '../common';

/**
 * Default configuration for spatial visualization
 */
const DEFAULT_CONFIG: SpatialVisualizationConfig = {
    enableParticles: true,
    enableConnections: true,
    enableAnimations: true,
    enableLabels: true,
    cameraControls: {
        autoRotate: true,
        autoRotateSpeed: 0.5,
        enableZoom: true,
        enablePan: true
    },
    lighting: {
        ambientIntensity: 0.4,
        directionalIntensity: 0.6,
        pointLights: [
            {
                position: { x: 10, y: 10, z: 10 },
                color: '#ffffff',
                intensity: 1
            }
        ]
    }
};

/**
 * Component type configurations
 */
const COMPONENT_TYPES = {
    lambda: {
        color: '#4A9EFF',
        emissive: '#2E7DD8',
        size: 2,
        icon: '⚡'
    },
    xi: {
        color: '#9B59B6',
        emissive: '#7D3C98',
        size: 1.8,
        icon: '🧠'
    },
    mu: {
        color: '#E67E22',
        emissive: '#BA6317',
        size: 1.6,
        icon: '✨'
    },
    pi: {
        color: '#1ABC9C',
        emissive: '#16A085',
        size: 1.7,
        icon: '🌐'
    },
    tau: {
        color: '#F39C12',
        emissive: '#D68910',
        size: 1.5,
        icon: '⚡'
    },
    kappa: {
        color: '#E74C3C',
        emissive: '#C0392B',
        size: 1.9,
        icon: '🎯'
    },
    hot_component: {
        color: '#F1C40F',
        emissive: '#D4AC0D',
        size: 2.2,
        icon: '🔄'
    }
};

/**
 * Custom shader for component rendering with glow effect
 */
const COMPONENT_VERTEX_SHADER = `
    varying vec3 vNormal;
    varying vec3 vPosition;

    void main() {
        vNormal = normalize(normalMatrix * normal);
        vPosition = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
`;

const COMPONENT_FRAGMENT_SHADER = `
    uniform vec3 color;
    uniform vec3 emissive;
    uniform float intensity;
    uniform float time;

    varying vec3 vNormal;
    varying vec3 vPosition;

    void main() {
        // Base color
        vec3 baseColor = color;

        // Glow effect
        float fresnel = pow(1.0 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 2.0);
        vec3 glow = emissive * fresnel * intensity;

        // Pulsing animation
        float pulse = sin(time * 2.0) * 0.5 + 0.5;
        glow *= (0.5 + pulse * 0.5);

        // Combine effects
        vec3 finalColor = baseColor + glow;

        gl_FragColor = vec4(finalColor, 1.0);
    }
`;

/**
 * Custom shader for connection lines
 */
const CONNECTION_VERTEX_SHADER = `
    attribute float opacity;
    attribute float size;

    varying float vOpacity;

    void main() {
        vOpacity = opacity;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = size;
        gl_Position = projectionMatrix * mvPosition;
    }
`;

const CONNECTION_FRAGMENT_SHADER = `
    uniform vec3 color;
    uniform float time;

    varying float vOpacity;

    void main() {
        vec2 center = gl_PointCoord - vec2(0.5);
        float dist = length(center);

        if (dist > 0.5) discard;

        float alpha = (1.0 - dist * 2.0) * vOpacity;

        // Animated dash
        float dash = sin(time * 3.0) * 0.5 + 0.5;
        alpha *= (0.5 + dash * 0.5);

        gl_FragColor = vec4(color, alpha);
    }
`;

/**
 * Main spatial renderer class
 */
export class SpatialRenderer {
    private scene: THREE.Scene;
    private camera: THREE.PerspectiveCamera;
    private renderer: THREE.WebGLRenderer;
    private composer: THREE.EffectComposer;

    // Component management
    private components = new Map<string, THREE.Mesh>();
    private componentMaterials = new Map<string, THREE.ShaderMaterial>();
    private connectionLines = new Map<string, THREE.Line>();

    // Visual effects
    private particleSystem: THREE.Points;
    private errorVisualizations = new Map<string, THREE.Mesh>();

    // Configuration
    private config: SpatialVisualizationConfig;
    private viewMode: SpatialViewMode;

    // State
    private animationId: number | null = null;
    private startTime = Date.now();
    private raycaster = new THREE.Raycaster();
    private mouse = new THREE.Vector2();

    // Event handlers
    private readonly componentRenderedHandlers = new Set<(componentId: string) => void>();
    private readonly frameRenderedHandlers = new Set<() => void>();
    private readonly viewUpdatedHandlers = new Set<() => void>();

    constructor(
        container: HTMLElement,
        config: Partial<SpatialVisualizationConfig> = {}
    ) {
        this.config = { ...DEFAULT_CONFIG, ...config };

        this.initScene();
        this.initCamera();
        this.initRenderer(container);
        this.initLights();
        this.initEffects();
        this.initEventListeners();

        this.start();
    }

    /**
     * Initialize Three.js scene
     */
    private initScene(): void {
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x0a0a0a);
        this.scene.fog = new THREE.Fog(0x0a0a0a, 50, 200);
    }

    /**
     * Initialize camera with orbital controls
     */
    private initCamera(): void {
        const container = this.renderer?.domElement.parentElement;
        const width = container?.clientWidth || 800;
        const height = container?.clientHeight || 600;

        this.camera = new THREE.PerspectiveCamera(75, width / height, 0.1, 1000);
        this.camera.position.set(0, 5, 15);
        this.camera.lookAt(0, 0, 0);
    }

    /**
     * Initialize WebGL renderer
     */
    private initRenderer(container: HTMLElement): void {
        this.renderer = new THREE.WebGLRenderer({
            antialias: true,
            alpha: true,
            powerPreference: 'high-performance'
        });

        const width = container.clientWidth;
        const height = container.clientHeight;

        this.renderer.setSize(width, height);
        this.renderer.setPixelRatio(window.devicePixelRatio);
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

        // Enable XR support
        this.renderer.xr.enabled = true;

        container.appendChild(this.renderer.domElement);
    }

    /**
     * Initialize lighting system
     */
    private initLights(): void {
        // Ambient light
        const ambientLight = new THREE.AmbientLight(
            0xffffff,
            this.config.lighting.ambientIntensity
        );
        this.scene.add(ambientLight);

        // Directional light
        const directionalLight = new THREE.DirectionalLight(
            0xffffff,
            this.config.lighting.directionalIntensity
        );
        directionalLight.position.set(10, 10, 5);
        directionalLight.castShadow = true;
        directionalLight.shadow.mapSize.width = 2048;
        directionalLight.shadow.mapSize.height = 2048;
        this.scene.add(directionalLight);

        // Point lights
        this.config.lighting.pointLights.forEach(lightConfig => {
            const light = new THREE.PointLight(
                lightConfig.color,
                lightConfig.intensity,
                50
            );
            light.position.set(
                lightConfig.position.x,
                lightConfig.position.y,
                lightConfig.position.z
            );
            this.scene.add(light);
        });
    }

    /**
     * Initialize visual effects systems
     */
    private initEffects(): void {
        // Create particle system for ambient effects
        const particleCount = 1000;
        const particles = new Float32Array(particleCount * 3);

        for (let i = 0; i < particleCount * 3; i += 3) {
            particles[i] = (Math.random() - 0.5) * 100;
            particles[i + 1] = (Math.random() - 0.5) * 100;
            particles[i + 2] = (Math.random() - 0.5) * 100;
        }

        const particleGeometry = new THREE.BufferGeometry();
        particleGeometry.setAttribute('position', new THREE.BufferAttribute(particles, 3));

        const particleMaterial = new THREE.PointsMaterial({
            color: 0x4A9EFF,
            size: 0.1,
            transparent: true,
            opacity: 0.6,
            blending: THREE.AdditiveBlending
        });

        this.particleSystem = new THREE.Points(particleGeometry, particleMaterial);
        this.scene.add(this.particleSystem);
    }

    /**
     * Initialize event listeners
     */
    private initEventListeners(): void {
        window.addEventListener('resize', this.onWindowResize.bind(this));
        this.renderer.domElement.addEventListener('mousemove', this.onMouseMove.bind(this));
        this.renderer.domElement.addEventListener('click', this.onClick.bind(this));
    }

    /**
     * Handle window resize
     */
    private onWindowResize(): void {
        const container = this.renderer.domElement.parentElement;
        const width = container?.clientWidth || 800;
        const height = container?.clientHeight || 600;

        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(width, height);
    }

    /**
     * Handle mouse movement for hover effects
     */
    private onMouseMove(event: MouseEvent): void {
        const container = this.renderer.domElement.parentElement;
        const rect = container?.getBoundingClientRect();

        if (!rect) return;

        this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    }

    /**
     * Handle mouse clicks for component selection
     */
    private onClick(event: MouseEvent): void {
        this.raycaster.setFromCamera(this.mouse, this.camera);

        const meshes = Array.from(this.components.values());
        const intersects = this.raycaster.intersectObjects(meshes);

        if (intersects.length > 0) {
            const clickedObject = intersects[0].object;
            const componentId = Array.from(this.components.entries())
                .find(([_, mesh]) => mesh === clickedObject)?.[0];

            if (componentId) {
                this.onComponentClick(componentId);
            }
        }
    }

    /**
     * Handle component click events
     */
    private onComponentClick(componentId: string): void {
        // Emit event for external handling
        for (const handler of this.componentRenderedHandlers) {
            handler(componentId);
        }
    }

    /**
     * Add a spatial component to the scene
     */
    async addComponent(component: SpatialComponent): Promise<void> {
        const typeConfig = COMPONENT_TYPES[component.type as keyof typeof COMPONENT_TYPES]
            || COMPONENT_TYPES.custom;

        // Create geometry based on type
        let geometry: THREE.BufferGeometry;
        switch (component.type) {
            case 'lambda':
                geometry = new THREE.SphereGeometry(typeConfig.size, 32, 32);
                break;
            case 'hot_component':
                geometry = new THREE.OctahedronGeometry(typeConfig.size, 0);
                break;
            default:
                geometry = new THREE.BoxGeometry(typeConfig.size, typeConfig.size, typeConfig.size);
        }

        // Create custom shader material
        const material = new THREE.ShaderMaterial({
            vertexShader: COMPONENT_VERTEX_SHADER,
            fragmentShader: COMPONENT_FRAGMENT_SHADER,
            uniforms: {
                color: { value: new THREE.Color(typeConfig.color) },
                emissive: { value: new THREE.Color(typeConfig.emissive) },
                intensity: { value: 1.0 },
                time: { value: 0 }
            },
            transparent: true
        });

        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(component.position.x, component.position.y, component.position.z);
        mesh.scale.set(component.scale.x, component.scale.y, component.scale.z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        // Store component data
        mesh.userData = { componentId: component.id, componentType: component.type };

        this.scene.add(mesh);
        this.components.set(component.id, mesh);
        this.componentMaterials.set(component.id, material);

        // Create label if enabled
        if (this.config.enableLabels) {
            await this.createComponentLabel(component);
        }
    }

    /**
     * Update component properties
     */
    updateComponent(componentId: string, updates: Partial<SpatialComponent>): void {
        const mesh = this.components.get(componentId);
        if (!mesh) return;

        if (updates.position) {
            mesh.position.set(
                updates.position.x,
                updates.position.y,
                updates.position.z
            );
        }

        if (updates.scale) {
            mesh.scale.set(
                updates.scale.x,
                updates.scale.y,
                updates.scale.z
            );
        }

        if (updates.visible !== undefined) {
            mesh.visible = updates.visible;
        }

        // Update material if type changed
        if (updates.type && this.componentMaterials.has(componentId)) {
            const typeConfig = COMPONENT_TYPES[updates.type as keyof typeof COMPONENT_TYPES];
            if (typeConfig) {
                const material = this.componentMaterials.get(componentId)!;
                material.uniforms.color.value = new THREE.Color(typeConfig.color);
                material.uniforms.emissive.value = new THREE.Color(typeConfig.emissive);
            }
        }
    }

    /**
     * Remove component from scene
     */
    removeComponent(componentId: string): void {
        const mesh = this.components.get(componentId);
        if (!mesh) return;

        this.scene.remove(mesh);
        mesh.geometry.dispose();

        const material = this.componentMaterials.get(componentId);
        if (material) {
            material.dispose();
            this.componentMaterials.delete(componentId);
        }

        this.components.delete(componentId);

        // Remove related connections
        for (const [connectionId, line] of this.connectionLines) {
            if (connectionId.includes(componentId)) {
                this.scene.remove(line);
                line.geometry.dispose();
                line.material.dispose();
                this.connectionLines.delete(connectionId);
            }
        }
    }

    /**
     * Create connection between components
     */
    createConnection(
        sourceId: string,
        targetId: string,
        options: { color?: string; animated?: boolean } = {}
    ): void {
        const source = this.components.get(sourceId);
        const target = this.components.get(targetId);

        if (!source || !target) return;

        const points = [
            source.position,
            target.position
        ];

        const geometry = new THREE.BufferGeometry().setFromPoints(points);
        const material = new THREE.LineBasicMaterial({
            color: options.color || '#4A9EFF',
            transparent: true,
            opacity: 0.6
        });

        const line = new THREE.Line(geometry, material);
        this.scene.add(line);

        const connectionId = `${sourceId}-${targetId}`;
        this.connectionLines.set(connectionId, line);
    }

    /**
     * Remove connection
     */
    removeConnection(sourceId: string, targetId: string): void {
        const connectionId = `${sourceId}-${targetId}`;
        const line = this.connectionLines.get(connectionId);

        if (line) {
            this.scene.remove(line);
            line.geometry.dispose();
            line.material.dispose();
            this.connectionLines.delete(connectionId);
        }
    }

    /**
     * Create component label
     */
    private async createComponentLabel(component: SpatialComponent): Promise<void> {
        // This would create a CSS3D label or sprite for the component
        // Implementation would use Three.js CSS3DRenderer or sprite system
        // For now, we'll skip the implementation but keep the structure
    }

    /**
     * Add error visualization
     */
    addErrorVisualization(error: ErrorVisualization): void {
        const geometry = new THREE.SphereGeometry(error.radius, 16, 16);
        const material = new THREE.MeshBasicMaterial({
            color: error.color,
            transparent: true,
            opacity: 0.8
        });

        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(error.position.x, error.position.y, error.position.z);

        // Add pulsing animation
        const scaleAnimation = {
            scale: 1,
            direction: 1,
            animate: () => {
                mesh.scale.setScalar(mesh.userData.scale);
                mesh.userData.scale += 0.01 * mesh.userData.direction;

                if (mesh.userData.scale > 1.5 || mesh.userData.scale < 0.8) {
                    mesh.userData.direction *= -1;
                }
            }
        };
        mesh.userData = { scaleAnimation };

        this.scene.add(mesh);
        this.errorVisualizations.set(error.id, mesh);
    }

    /**
     * Remove error visualization
     */
    removeErrorVisualization(errorId: string): void {
        const mesh = this.errorVisualizations.get(errorId);
        if (mesh) {
            this.scene.remove(mesh);
            mesh.geometry.dispose();
            mesh.material.dispose();
            this.errorVisualizations.delete(errorId);
        }
    }

    /**
     * Update visualization configuration
     */
    updateConfig(config: Partial<SpatialVisualizationConfig>): void {
        this.config = { ...this.config, ...config };

        // Update lighting
        this.scene.children.forEach(child => {
            if (child instanceof THREE.AmbientLight) {
                child.intensity = this.config.lighting.ambientIntensity;
            }
        });
    }

    /**
     * Set camera view mode
     */
    setViewMode(mode: SpatialViewMode): void {
        this.viewMode = mode;
        this.camera.position.set(
            mode.cameraPreset.position.x,
            mode.cameraPreset.position.y,
            mode.cameraPreset.position.z
        );
        this.camera.lookAt(
            mode.cameraPreset.target.x,
            mode.cameraPreset.target.y,
            mode.cameraPreset.target.z
        );

        // Emit view update event
        for (const handler of this.viewUpdatedHandlers) {
            handler();
        }
    }

    /**
     * Main render loop
     */
    private render = (): void => {
        const time = (Date.now() - this.startTime) * 0.001;

        // Update animations
        this.updateAnimations(time);

        // Update hover effects
        this.updateHoverEffects();

        // Render frame
        this.renderer.render(this.scene, this.camera);

        // Emit frame rendered event
        for (const handler of this.frameRenderedHandlers) {
            handler();
        }

        // Continue animation
        this.animationId = requestAnimationFrame(this.render);
    };

    /**
     * Update animation systems
     */
    private updateAnimations(time: number): void {
        // Update particle system
        if (this.particleSystem && this.config.enableParticles) {
            this.particleSystem.rotation.y = time * 0.1;
        }

        // Update component materials
        for (const [componentId, material] of this.componentMaterials) {
            material.uniforms.time.value = time;

            // Update intensity based on component state
            const mesh = this.components.get(componentId);
            if (mesh) {
                // Add pulsing effect for active components
                const pulseIntensity = 0.5 + Math.sin(time * 3) * 0.3;
                material.uniforms.intensity.value = pulseIntensity;
            }
        }

        // Update error visualizations
        for (const mesh of this.errorVisualizations.values()) {
            if (mesh.userData.scaleAnimation) {
                mesh.userData.scaleAnimation.animate();
            }
        }
    }

    /**
     * Update hover effects
     */
    private updateHoverEffects(): void {
        this.raycaster.setFromCamera(this.mouse, this.camera);
        const intersects = this.raycaster.intersectObjects(
            Array.from(this.components.values())
        );

        // Reset all materials
        for (const material of this.componentMaterials.values()) {
            material.uniforms.intensity.value = 1.0;
        }

        // Highlight hovered component
        if (intersects.length > 0) {
            const hoveredMesh = intersects[0].object;
            const material = hoveredMesh.material as THREE.ShaderMaterial;
            if (material && material.uniforms.intensity) {
                material.uniforms.intensity.value = 1.5;
            }

            // Change cursor
            this.renderer.domElement.style.cursor = 'pointer';
        } else {
            this.renderer.domElement.style.cursor = 'default';
        }
    }

    /**
     * Start rendering loop
     */
    start(): void {
        if (this.animationId === null) {
            this.render();
        }
    }

    /**
     * Stop rendering loop
     */
    stop(): void {
        if (this.animationId !== null) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }
    }

    /**
     * Dispose renderer and clean up resources
     */
    dispose(): void {
        this.stop();

        // Dispose geometries
        for (const mesh of this.components.values()) {
            mesh.geometry.dispose();
            if (mesh.material instanceof THREE.Material) {
                mesh.material.dispose();
            }
        }

        // Dispose materials
        for (const material of this.componentMaterials.values()) {
            material.dispose();
        }

        // Dispose lines
        for (const line of this.connectionLines.values()) {
            line.geometry.dispose();
            line.material.dispose();
        }

        // Dispose error visualizations
        for (const mesh of this.errorVisualizations.values()) {
            mesh.geometry.dispose();
            mesh.material.dispose();
        }

        // Clean up maps
        this.components.clear();
        this.componentMaterials.clear();
        this.connectionLines.clear();
        this.errorVisualizations.clear();

        // Remove event listeners
        window.removeEventListener('resize', this.onWindowResize.bind(this));
        this.renderer.domElement.removeEventListener('mousemove', this.onMouseMove.bind(this));
        this.renderer.domElement.removeEventListener('click', this.onClick.bind(this));
    }

    /**
     * Register component rendered handler
     */
    onComponentRendered(handler: (componentId: string) => void): () => void {
        this.componentRenderedHandlers.add(handler);
        return () => this.componentRenderedHandlers.delete(handler);
    }

    /**
     * Register frame rendered handler
     */
    onFrameRendered(handler: () => void): () => void {
        this.frameRenderedHandlers.add(handler);
        return () => this.frameRenderedHandlers.delete(handler);
    }

    /**
     * Register view updated handler
     */
    onViewUpdated(handler: () => void): () => void {
        this.viewUpdatedHandlers.add(handler);
        return () => this.viewUpdatedHandlers.delete(handler);
    }

    /**
     * Get Three.js scene for external manipulation
     */
    getScene(): THREE.Scene {
        return this.scene;
    }

    /**
     * Get camera for external control
     */
    getCamera(): THREE.PerspectiveCamera {
        return this.camera;
    }

    /**
     * Get renderer for external use
     */
    getRenderer(): THREE.WebGLRenderer {
        return this.renderer;
    }

    /**
     * Capture screenshot of current view
     */
    captureScreenshot(): Promise<string> {
        return new Promise((resolve) => {
            this.renderer.render(this.scene, this.camera);
            const dataURL = this.renderer.domElement.toDataURL('image/png');
            resolve(dataURL);
        });
    }
}