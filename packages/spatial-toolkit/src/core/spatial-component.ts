/**
 * SuperInstance.AI - Spatial Component
 *
 * Represents a single 3D component in the spatial computing environment.
 * Can be code blocks, assets, UI elements, or other spatial objects.
 *
 * @module SpatialComponent
 * @description
 * Spatial components are the fundamental building blocks of 3D workspaces:
 * - 3D mesh representation
 * - Transform management (position, rotation, scale)
 * - Component lifecycle and state
 * - Interaction capabilities
 * - Connection system for linking components
 */

import * as THREE from 'three';
import { EventEmitter } from 'events';
import { SpatialEngine } from './spatial-engine';
import { SpatialComponentType } from '../types/spatial-types';

export interface SpatialComponentOptions {
  /** Unique identifier for the component */
  id: string;
  /** Type of the component */
  type: SpatialComponentType;
  /** Display name */
  name: string;
  /** 3D position */
  position?: [number, number, number];
  /** 3D rotation in radians */
  rotation?: [number, number, number, number]; // Quaternion [x, y, z, w]
  /** 3D scale */
  scale?: [number, number, number];
  /** Whether the component is visible */
  visible?: boolean;
  /** Whether the component is interactive */
  interactive?: boolean;
  /** Component color/material */
  color?: string | THREE.Color;
  /** Size/ dimensions */
  size?: [number, number, number];
  /** Mesh geometry type */
  geometryType?: 'box' | 'sphere' | 'cylinder' | 'plane' | 'custom';
  /** Additional metadata */
  metadata?: Record<string, any>;
  /** Component-specific properties */
  properties?: Record<string, any>;
}

/**
 * Spatial component that represents a 3D object in the workspace
 */
export class SpatialComponent extends EventEmitter {
  private id: string;
  private type: SpatialComponentType;
  private name: string;
  private engine: SpatialEngine;
  private mesh: THREE.Object3D;
  private geometry: THREE.BufferGeometry;
  private material: THREE.Material;
  private visible: boolean;
  private interactive: boolean;
  private metadata: Record<string, any>;
  private properties: Record<string, any>;
  private connections: Set<string>;
  private createdAt: number;
  private updatedAt: number;
  private state: 'idle' | 'loading' | 'active' | 'error' | 'selected' | 'hovered';

  // Transform properties
  private position: THREE.Vector3;
  private rotation: THREE.Quaternion;
  private scale: THREE.Vector3;

  // Animation properties
  private animations: Map<string, AnimationState>;
  private animationTime: number;

  // Interaction properties
  private isSelected: boolean;
  private isHovered: boolean;
  private interactionHandlers: Map<string, (event: any) => void>;

  constructor(options: SpatialComponentOptions & { engine: SpatialEngine }) {
    super();
    this.id = options.id;
    this.type = options.type;
    this.name = options.name;
    this.engine = options.engine;
    this.visible = options.visible ?? true;
    this.interactive = options.interactive ?? true;
    this.metadata = options.metadata ?? {};
    this.properties = options.properties ?? {};
    this.connections = new Set();
    this.createdAt = Date.now();
    this.updatedAt = this.createdAt;
    this.state = 'idle';
    this.isSelected = false;
    this.isHovered = false;
    this.interactionHandlers = new Map();
    this.animations = new Map();
    this.animationTime = 0;

    // Initialize transform properties
    this.position = new THREE.Vector3(
      options.position?.[0] || 0,
      options.position?.[1] || 0,
      options.position?.[2] || 0
    );

    this.rotation = new THREE.Quaternion(
      options.rotation?.[0] || 0,
      options.rotation?.[1] || 0,
      options.rotation?.[2] || 0,
      options.rotation?.[3] || 1
    );

    this.scale = new THREE.Vector3(
      options.scale?.[0] || 1,
      options.scale?.[1] || 1,
      options.scale?.[2] || 1
    );

    // Create mesh
    this.createMesh(options);
    this.setupInteractionHandlers();

    // Sync initial transform
    this.syncMesh();
  }

  /**
   * Create the 3D mesh for the component
   */
  private createMesh(options: SpatialComponentOptions): void {
    // Create geometry
    const size = options.size || [1, 1, 1];
    const geometryType = options.geometryType || 'box';

    switch (geometryType) {
      case 'box':
        this.geometry = new THREE.BoxGeometry(size[0], size[1], size[2]);
        break;
      case 'sphere':
        this.geometry = new THREE.SphereGeometry(Math.max(...size) / 2, 32, 32);
        break;
      case 'cylinder':
        this.geometry = new THREE.CylinderGeometry(size[0] / 2, size[1] / 2, size[2], 32);
        break;
      case 'plane':
        this.geometry = new THREE.PlaneGeometry(size[0], size[1]);
        break;
      default:
        this.geometry = new THREE.BoxGeometry(size[0], size[1], size[2]);
    }

    // Create material
    const color = options.color instanceof THREE.Color ?
      options.color : new THREE.Color(options.color || 0x00ff00);

    this.material = new THREE.MeshStandardMaterial({
      color,
      metalness: 0.3,
      roughness: 0.4,
      transparent: true,
      opacity: this.visible ? 1.0 : 0.0,
    });

    // Create mesh
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.name = `component_${this.id}`;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;

    // Add wireframe if interactive
    if (this.interactive) {
      const wireframeGeometry = this.geometry.clone();
      const wireframeMaterial = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        wireframe: true,
        transparent: true,
        opacity: 0.3,
      });
      const wireframeMesh = new THREE.Mesh(wireframeGeometry, wireframeMaterial);
      wireframeMesh.name = `wireframe_${this.id}`;
      this.mesh.add(wireframeMesh);
    }
  }

  /**
   * Setup interaction handlers
   */
  private setupInteractionHandlers(): void {
    // Mouse events
    this.mesh.addEventListener('click', this.handleClick.bind(this));
    this.mesh.addEventListener('mouseenter', this.handleMouseEnter.bind(this));
    this.mesh.addEventListener('mouseleave', this.handleMouseLeave.bind(this));
    this.mesh.addEventListener('mousedown', this.handleMouseDown.bind(this));
    this.mesh.addEventListener('mouseup', this.handleMouseUp.bind(this));

    // Touch events
    this.mesh.addEventListener('touchstart', this.handleTouchStart.bind(this));
    this.mesh.addEventListener('touchend', this.handleTouchEnd.bind(this));
  }

  /**
   * Synchronize mesh transform with component transform
   */
  public syncMesh(): void {
    this.mesh.position.copy(this.position);
    this.mesh.quaternion.copy(this.rotation);
    this.mesh.scale.copy(this.scale);

    // Update material opacity based on visibility
    if (this.material instanceof THREE.MeshStandardMaterial) {
      this.material.opacity = this.visible ? 1.0 : 0.0;
      this.material.transparent = !this.visible;
    }

    // Update wireframe visibility
    const wireframe = this.mesh.children.find(child =>
      child.name === `wireframe_${this.id}`
    ) as THREE.Mesh;

    if (wireframe) {
      wireframe.visible = this.visible && this.interactive;
    }

    this.updatedAt = Date.now();
  }

  /**
   * Update component state
   */
  public update(deltaTime: number): void {
    if (!this.visible) return;

    this.animationTime += deltaTime;

    // Update animations
    this.updateAnimations(deltaTime);

    // Update material based on state
    this.updateMaterial();

    // Check if we need to update physics or other systems
    if (this.state === 'active' || this.state === 'selected') {
      this.updateActiveState(deltaTime);
    }
  }

  /**
   * Update animations
   */
  private updateAnimations(deltaTime: number): void {
    for (const [name, animation] of this.animations) {
      if (!animation.active) continue;

      animation.progress += (deltaTime / animation.duration) * 1000;

      if (animation.progress >= 100) {
        animation.progress = 100;
        animation.active = false;
        this.emit('animationComplete', name);
      }

      // Apply animation values
      this.applyAnimation(name, animation);
    }
  }

  /**
   * Apply animation values
   */
  private applyAnimation(name: string, animation: AnimationState): void {
    const progress = animation.progress / 100;

    switch (animation.type) {
      case 'position':
        this.position.lerpVectors(
          animation.start as THREE.Vector3,
          animation.end as THREE.Vector3,
          animation.easing(progress)
        );
        break;
      case 'rotation':
        this.rotation.slerpQuaternions(
          animation.start as THREE.Quaternion,
          animation.end as THREE.Quaternion,
          animation.easing(progress)
        );
        break;
      case 'scale':
        this.scale.lerpVectors(
          animation.start as THREE.Vector3,
          animation.end as THREE.Vector3,
          animation.easing(progress)
        );
        break;
      case 'color':
        const startColor = animation.start as THREE.Color;
        const endColor = animation.end as THREE.Color;
        const currentColor = startColor.clone().lerp(endColor, progress);
        if (this.material instanceof THREE.MeshStandardMaterial) {
          this.material.color.copy(currentColor);
        }
        break;
    }

    this.syncMesh();
  }

  /**
   * Update material based on component state
   */
  private updateMaterial(): void {
    if (!this.material || !(this.material instanceof THREE.MeshStandardMaterial)) {
      return;
    }

    // Base material properties
    const baseOpacity = this.visible ? 1.0 : 0.0;
    const baseRoughness = 0.4;
    const baseMetalness = 0.3;

    // Adjust properties based on state
    if (this.isSelected) {
      this.material.emissive = new THREE.Color(0x444444);
      this.material.emissiveIntensity = 0.5;
    } else if (this.isHovered) {
      this.material.emissive = new THREE.Color(0x222222);
      this.material.emissiveIntensity = 0.3;
    } else {
      this.material.emissive = new THREE.Color(0x000000);
      this.material.emissiveIntensity = 0.0;
    }

    // Update opacity
    this.material.opacity = baseOpacity;
    this.material.transparent = baseOpacity < 1.0;
  }

  /**
   * Update active state
   */
  private updateActiveState(deltaTime: number): void {
    // Pulsing effect for active components
    const pulse = Math.sin(this.animationTime * 0.003) * 0.1 + 1.0;

    if (this.material instanceof THREE.MeshStandardMaterial) {
      this.material.emissiveIntensity = 0.2 * pulse;
    }
  }

  /**
   * Add a connection to another component
   */
  public async connectTo(target: SpatialComponent): Promise<void> {
    this.connections.add(target.getId());
    target.addIncomingConnection(this.id);

    this.emit('connected', { targetId: target.getId() });
    this.updatedAt = Date.now();
  }

  /**
   * Remove a connection to another component
   */
  public async disconnectFrom(target: SpatialComponent): Promise<void> {
    this.connections.delete(target.getId());
    target.removeIncomingConnection(this.id);

    this.emit('disconnected', { targetId: target.getId() });
    this.updatedAt = Date.now();
  }

  /**
   * Add incoming connection
   */
  private addIncomingConnection(fromId: string): void {
    this.connections.add(fromId);
  }

  /**
   * Remove incoming connection
   */
  private removeIncomingConnection(fromId: string): void {
    this.connections.delete(fromId);
  }

  /**
   * Play an animation
   */
  public playAnimation(name: string, options: AnimationOptions): void {
    const animation: AnimationState = {
      type: options.type,
      start: options.start,
      end: options.end,
      duration: options.duration || 1000,
      easing: options.easing || this.defaultEasing,
      active: true,
      progress: 0,
    };

    this.animations.set(name, animation);
    this.emit('animationStarted', name);
  }

  /**
   * Stop an animation
   */
  public stopAnimation(name: string): void {
    const animation = this.animations.get(name);
    if (animation) {
      animation.active = false;
      this.animations.delete(name);
      this.emit('animationStopped', name);
    }
  }

  /**
   * Get animation state
   */
  public getAnimation(name: string): AnimationState | undefined {
    return this.animations.get(name);
  }

  /**
   * Get all animations
   */
  public getAnimations(): Map<string, AnimationState> {
    return new Map(this.animations);
  }

  /**
   * Set component state
   */
  public setState(state: typeof SpatialComponent.prototype.state): void {
    const previousState = this.state;
    this.state = state;

    this.emit('stateChanged', { previousState, currentState: state });
    this.updatedAt = Date.now();
  }

  /**
   * Get component state
   */
  public getState(): typeof SpatialComponent.prototype.state {
    return this.state;
  }

  /**
   * Set selection state
   */
  public setSelected(selected: boolean): void {
    this.isSelected = selected;
    this.setState(selected ? 'selected' : 'idle');
    this.syncMesh();
  }

  /**
   * Set hover state
   */
  public setHovered(hovered: boolean): void {
    this.isHovered = hovered;
    this.setState(hovered ? 'hovered' : (this.isSelected ? 'selected' : 'idle'));
    this.syncMesh();
  }

  /**
   * Move component to new position
   */
  public moveTo(position: THREE.Vector3 | [number, number, number]): void {
    if (Array.isArray(position)) {
      this.position.set(position[0], position[1], position[2]);
    } else {
      this.position.copy(position);
    }
    this.syncMesh();
    this.emit('moved', { position: this.position });
  }

  /**
   * Rotate component
   */
  public rotateTo(rotation: THREE.Quaternion | [number, number, number, number]): void {
    if (Array.isArray(rotation)) {
      this.rotation.set(rotation[0], rotation[1], rotation[2], rotation[3]);
    } else {
      this.rotation.copy(rotation);
    }
    this.syncMesh();
    this.emit('rotated', { rotation: this.rotation });
  }

  /**
   * Scale component
   */
  public scaleTo(scale: THREE.Vector3 | [number, number, number]): void {
    if (Array.isArray(scale)) {
      this.scale.set(scale[0], scale[1], scale[2]);
    } else {
      this.scale.copy(scale);
    }
    this.syncMesh();
    this.emit('scaled', { scale: this.scale });
  }

  /**
   * Interaction handlers
   */
  private handleClick(event: any): void {
    event.stopPropagation();
    this.emit('clicked', event);
  }

  private handleMouseEnter(event: any): void {
    this.setHovered(true);
    this.emit('mouseenter', event);
  }

  private handleMouseLeave(event: any): void {
    this.setHovered(false);
    this.emit('mouseleave', event);
  }

  private handleMouseDown(event: any): void {
    event.stopPropagation();
    this.emit('mousedown', event);
  }

  private handleMouseUp(event: any): void {
    event.stopPropagation();
    this.emit('mouseup', event);
  }

  private handleTouchStart(event: any): void {
    event.stopPropagation();
    this.emit('touchstart', event);
  }

  private handleTouchEnd(event: any): void {
    event.stopPropagation();
    this.emit('touchend', event);
  }

  /**
   * Easing functions
   */
  private defaultEasing = (t: number): number => {
    return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
  };

  /**
   * Getters
   */
  public getId(): string {
    return this.id;
  }

  public getType(): SpatialComponentType {
    return this.type;
  }

  public getName(): string {
    return this.name;
  }

  public getMesh(): THREE.Object3D {
    return this.mesh;
  }

  public getPosition(): THREE.Vector3 {
    return this.position.clone();
  }

  public getRotation(): THREE.Quaternion {
    return this.rotation.clone();
  }

  public getScale(): THREE.Vector3 {
    return this.scale.clone();
  }

  public isVisible(): boolean {
    return this.visible;
  }

  public setVisible(visible: boolean): void {
    this.visible = visible;
    this.syncMesh();
  }

  public isInteractive(): boolean {
    return this.interactive;
  }

  public setInteractive(interactive: boolean): void {
    this.interactive = interactive;
    this.syncMesh();
  }

  public getConnections(): Set<string> {
    return new Set(this.connections);
  }

  public getMetadata(): Record<string, any> {
    return { ...this.metadata };
  }

  public setMetadata(metadata: Record<string, any>): void {
    this.metadata = { ...this.metadata, ...metadata };
    this.updatedAt = Date.now();
  }

  public getProperties(): Record<string, any> {
    return { ...this.properties };
  }

  public setProperties(properties: Record<string, any>): void {
    this.properties = { ...this.properties, ...properties };
    this.updatedAt = Date.now();
  }

  public getCreatedAt(): number {
    return this.createdAt;
  }

  public getUpdatedAt(): number {
    return this.updatedAt;
  }

  /**
   * Export component state
   */
  public exportState(): {
    id: string;
    type: SpatialComponentType;
    name: string;
    position: [number, number, number];
    rotation: [number, number, number, number];
    scale: [number, number, number];
    visible: boolean;
    interactive: boolean;
    metadata: Record<string, any>;
    properties: Record<string, any>;
    connections: string[];
    state: typeof SpatialComponent.prototype.state;
    createdAt: number;
    updatedAt: number;
  } {
    return {
      id: this.id,
      type: this.type,
      name: this.name,
      position: [this.position.x, this.position.y, this.position.z],
      rotation: [this.rotation.x, this.rotation.y, this.rotation.z, this.rotation.w],
      scale: [this.scale.x, this.scale.y, this.scale.z],
      visible: this.visible,
      interactive: this.interactive,
      metadata: { ...this.metadata },
      properties: { ...this.properties },
      connections: Array.from(this.connections),
      state: this.state,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }

  /**
   * Destroy component
   */
  public destroy(): void {
    // Remove mesh from scene
    if (this.mesh.parent) {
      this.mesh.parent.remove(this.mesh);
    }

    // Dispose of geometry and material
    if (this.geometry) {
      this.geometry.dispose();
    }

    if (this.material) {
      if (Array.isArray(this.material)) {
        this.material.forEach(m => m.dispose());
      } else {
        this.material.dispose();
      }
    }

    // Clear animations
    this.animations.clear();

    // Remove event listeners
    this.removeAllListeners();

    this.emit('destroyed');
  }
}

/**
 * Animation state interface
 */
interface AnimationState {
  type: 'position' | 'rotation' | 'scale' | 'color';
  start: any;
  end: any;
  duration: number;
  easing: (t: number) => number;
  active: boolean;
  progress: number;
}

/**
 * Animation options interface
 */
interface AnimationOptions {
  type: 'position' | 'rotation' | 'scale' | 'color';
  start: any;
  end: any;
  duration?: number;
  easing?: (t: number) => number;
}