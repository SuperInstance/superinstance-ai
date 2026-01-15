/**
 * SuperInstance.AI - Spatial Computing Session
 *
 * Manages a single spatial computing session with its own environment,
 * components, users, and collaboration state.
 *
 * @module SpatialSession
 * @description
 * Provides session management for spatial computing operations:
 * - Session lifecycle management
 * - User presence and collaboration
 * - Component scoping and isolation
 * - State persistence and synchronization
 * - Event coordination
 */

import { EventEmitter } from 'events';
import * as THREE from 'three';
import { SpatialEngine } from './spatial-engine';
import { SpatialComponent } from './spatial-component';
import { SpatialEnvironment } from './spatial-environment';
import { SpatialUser } from '../types/spatial-types';

export interface SpatialSessionOptions {
  /** Name of the session */
  name: string;
  /** Session type */
  type: 'development' | 'collaboration' | 'presentation' | 'debug';
  /** Whether to enable persistence */
  persistent?: boolean;
  /** Maximum number of users */
  maxUsers?: number;
  /** Environment configuration */
  environment?: Partial<SpatialEnvironment>;
  /** Session permissions */
  permissions?: {
    canAddComponents: boolean;
    canModifyComponents: boolean;
    canInviteUsers: boolean;
    canChangeEnvironment: boolean;
  };
}

/**
 * Spatial session that manages a collaborative 3D workspace
 */
export class SpatialSession extends EventEmitter {
  private id: string;
  private name: string;
  private type: SpatialSessionOptions['type'];
  private engine: SpatialEngine;
  private environment: SpatialEnvironment;
  private users: Map<string, SpatialUser>;
  private components: Map<string, SpatialComponent>;
  private permissions: SpatialSessionOptions['permissions'];
  private persistent: boolean;
  private maxUsers: number;
  private createdAt: number;
  private updatedAt: number;
  private isActive: boolean;

  // Shared state
  private sharedState: {
    cameraPosition: THREE.Vector3;
    cameraTarget: THREE.Vector3;
    selectedComponents: string[];
    selectedTool: 'select' | 'move' | 'rotate' | 'scale' | 'delete';
    globalSettings: Record<string, any>;
  };

  // Event tracking
  private eventHistory: Array<{
    timestamp: number;
    type: string;
    data: any;
    userId?: string;
  }> = [];

  constructor(
    id: string,
    options: SpatialSessionOptions & { engine: SpatialEngine }
  ) {
    super();
    this.id = id;
    this.name = options.name;
    this.type = options.type;
    this.engine = options.engine;
    this.persistent = options.persistent || false;
    this.maxUsers = options.maxUsers || 10;
    this.permissions = options.permissions || {
      canAddComponents: true,
      canModifyComponents: true,
      canInviteUsers: true,
      canChangeEnvironment: true,
    };

    // Initialize environment
    this.environment = new SpatialEnvironment(options.environment);

    // Initialize collections
    this.users = new Map();
    this.components = new Map();

    // Initialize shared state
    this.sharedState = {
      cameraPosition: new THREE.Vector3(0, 0, 5),
      cameraTarget: new THREE.Vector3(0, 0, 0),
      selectedComponents: [],
      selectedTool: 'select',
      globalSettings: {},
    };

    // Initialize timestamps
    this.createdAt = Date.now();
    this.updatedAt = this.createdAt;
    this.isActive = false;
  }

  /**
   * Get session ID
   */
  public getId(): string {
    return this.id;
  }

  /**
   * Get session name
   */
  public getName(): string {
    return this.name;
  }

  /**
   * Get session type
   */
  public getType(): SpatialSessionOptions['type'] {
    return this.type;
  }

  /**
   * Check if session is active
   */
  public isActiveSession(): boolean {
    return this.isActive;
  }

  /**
   * Initialize the session
   */
  public async initialize(): Promise<void> {
    if (this.isActive) return;

    try {
      console.log(`Initializing spatial session: ${this.id}`);

      // Initialize environment
      await this.environment.initialize();

      // Register with engine
      this.engine.on('componentAdded', this.handleEngineComponentAdded.bind(this));
      this.engine.on('componentRemoved', this.handleEngineComponentRemoved.bind(this));

      // Mark as active
      this.isActive = true;
      this.updatedAt = Date.now();

      this.emit('initialized');
      this.logEvent('session_initialized', { sessionId: this.id });

      console.log(`Spatial session ${this.id} initialized successfully`);
    } catch (error) {
      console.error(`Failed to initialize session ${this.id}:`, error);
      this.emit('error', error);
      throw error;
    }
  }

  /**
   * Add a user to the session
   */
  public async addUser(user: Omit<SpatialUser, 'cursors'> & { id: string }): Promise<SpatialUser> {
    if (this.users.size >= this.maxUsers) {
      throw new Error('Session has reached maximum user limit');
    }

    const spatialUser: SpatialUser = {
      ...user,
      cursors: [],
      lastActive: Date.now(),
    };

    this.users.set(user.id, spatialUser);

    // Update shared state
    this.updatedAt = Date.now();
    this.emit('userAdded', spatialUser);
    this.logEvent('user_added', { userId: user.id, sessionId: this.id });

    return spatialUser;
  }

  /**
   * Update user position and state
   */
  public async updateUser(userId: string, updates: Partial<Pick<SpatialUser, 'position' | 'rotation' | 'activeComponent' | 'cursors'>>): Promise<void> {
    const user = this.users.get(userId);
    if (!user) {
      throw new Error(`User ${userId} not found in session`);
    }

    Object.assign(user, updates);
    user.lastActive = Date.now();

    this.updatedAt = Date.now();
    this.emit('userUpdated', { userId, updates });
    this.logEvent('user_updated', { userId, updates });
  }

  /**
   * Remove a user from the session
   */
  public async removeUser(userId: string): Promise<void> {
    const user = this.users.get(userId);
    if (user) {
      this.users.delete(userId);
      this.updatedAt = Date.now();
      this.emit('userRemoved', user);
      this.logEvent('user_removed', { userId });
    }
  }

  /**
   * Get user by ID
   */
  public getUser(userId: string): SpatialUser | undefined {
    return this.users.get(userId);
  }

  /**
   * Get all users in the session
   */
  public getUsers(): SpatialUser[] {
    return Array.from(this.users.values());
  }

  /**
   * Add a component to the session
   */
  public async addComponent(component: Omit<SpatialComponent, 'engine'>): Promise<SpatialComponent> {
    if (!this.permissions.canAddComponents) {
      throw new Error('Permission denied: cannot add components to this session');
    }

    const fullComponent = new SpatialComponent({
      ...component,
      engine: this.engine,
    });

    this.components.set(component.id, fullComponent);
    this.engine.addComponent(fullComponent);

    this.updatedAt = Date.now();
    this.emit('componentAdded', fullComponent);
    this.logEvent('component_added', { componentId: component.id });

    return fullComponent;
  }

  /**
   * Update a component
   */
  public async updateComponent(id: string, updates: Partial<SpatialComponent>): Promise<void> {
    if (!this.permissions.canModifyComponents) {
      throw new Error('Permission denied: cannot modify components in this session');
    }

    const component = this.components.get(id);
    if (!component) {
      throw new Error(`Component ${id} not found in session`);
    }

    this.engine.updateComponent(id, updates);
    this.updatedAt = Date.now();
    this.emit('componentUpdated', { id, updates });
    this.logEvent('component_updated', { id, updates });
  }

  /**
   * Remove a component from the session
   */
  public async removeComponent(id: string): Promise<void> {
    if (!this.permissions.canModifyComponents) {
      throw new Error('Permission denied: cannot remove components from this session');
    }

    const component = this.components.get(id);
    if (component) {
      this.engine.removeComponent(id);
      this.components.delete(id);
      this.updatedAt = Date.now();
      this.emit('componentRemoved', id);
      this.logEvent('component_removed', { id });
    }
  }

  /**
   * Get component by ID
   */
  public getComponent(id: string): SpatialComponent | undefined {
    return this.components.get(id);
  }

  /**
   * Get all components in the session
   */
  public getComponents(): SpatialComponent[] {
    return Array.from(this.components.values());
  }

  /**
   * Connect two components
   */
  public async connectComponents(sourceId: string, targetId: string): Promise<void> {
    const source = this.components.get(sourceId);
    const target = this.components.get(targetId);

    if (!source || !target) {
      throw new Error('One or both components not found');
    }

    await source.connectTo(target);
    this.updatedAt = Date.now();
    this.emit('componentsConnected', { sourceId, targetId });
    this.logEvent('components_connected', { sourceId, targetId });
  }

  /**
   * Disconnect two components
   */
  public async disconnectComponents(sourceId: string, targetId: string): Promise<void> {
    const source = this.components.get(sourceId);
    const target = this.components.get(targetId);

    if (!source || !target) {
      throw new Error('One or both components not found');
    }

    await source.disconnectFrom(target);
    this.updatedAt = Date.now();
    this.emit('componentsDisconnected', { sourceId, targetId });
    this.logEvent('components_disconnected', { sourceId, targetId });
  }

  /**
   * Update shared state
   */
  public async updateSharedState(updates: Partial<typeof SpatialSession.prototype.sharedState>): Promise<void> {
    Object.assign(this.sharedState, updates);
    this.updatedAt = Date.now();
    this.emit('sharedStateChanged', this.sharedState);
    this.logEvent('shared_state_updated', { updates });
  }

  /**
   * Get shared state
   */
  public getSharedState() {
    return { ...this.sharedState };
  }

  /**
   * Update global settings
   */
  public async updateGlobalSettings(settings: Record<string, any>): Promise<void> {
    this.sharedState.globalSettings = { ...this.sharedState.globalSettings, ...settings };
    this.updatedAt = Date.now();
    this.emit('globalSettingsUpdated', this.sharedState.globalSettings);
    this.logEvent('global_settings_updated', { settings });
  }

  /**
   * Get global settings
   */
  public getGlobalSettings(): Record<string, any> {
    return { ...this.sharedState.globalSettings };
  }

  /**
   * Send an annotation to all users
   */
  public async sendAnnotation(annotation: {
    id: string;
    userId: string;
    position: THREE.Vector3;
    message: string;
    type?: 'point' | 'area' | 'text' | 'drawing';
  }): Promise<void> {
    this.emit('annotationReceived', annotation);
    this.logEvent('annotation_received', annotation);
  }

  /**
   * Create a shared cursor
   */
  public async createCursor(userId: string, position: THREE.Vector3): Promise<void> {
    const user = this.users.get(userId);
    if (!user) {
      throw new Error(`User ${userId} not found in session`);
    }

    const cursor = {
      id: `cursor_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      position,
      component: '',
    };

    user.cursors.push(cursor);
    this.updatedAt = Date.now();
    this.emit('cursorCreated', { userId, cursor });
    this.logEvent('cursor_created', { userId, cursor });
  }

  /**
   * Update cursor position
   */
  public async updateCursor(userId: string, position: THREE.Vector3): Promise<void> {
    const user = this.users.get(userId);
    if (!user || !user.cursors.length) {
      return;
    }

    user.cursors[0].position = position;
    this.updatedAt = Date.now();
    this.emit('cursorUpdated', { userId, position });
    this.logEvent('cursor_updated', { userId, position });
  }

  /**
   * Destroy the session
   */
  public async destroy(): Promise<void> {
    if (!this.isActive) return;

    console.log(`Destroying spatial session: ${this.id}`);

    // Remove all components
    for (const id of this.components.keys()) {
      await this.removeComponent(id);
    }

    // Clear users
    this.users.clear();

    // Unregister from engine
    this.engine.off('componentAdded', this.handleEngineComponentAdded);
    this.engine.off('componentRemoved', this.handleEngineComponentRemoved);

    // Mark as inactive
    this.isActive = false;
    this.updatedAt = Date.now();

    this.emit('destroyed');
    this.logEvent('session_destroyed', { sessionId: this.id });

    console.log(`Spatial session ${this.id} destroyed`);
  }

  /**
   * Get session statistics
   */
  public getStats() {
    return {
      id: this.id,
      name: this.name,
      type: this.type,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      isActive: this.isActive,
      userCount: this.users.size,
      componentCount: this.components.size,
      maxUsers: this.maxUsers,
      persistent: this.persistent,
      eventCount: this.eventHistory.length,
    };
  }

  /**
   * Export session state
   */
  public exportState(): {
    id: string;
    name: string;
    type: string;
    environment: any;
    users: any[];
    components: any[];
    sharedState: any;
    globalSettings: any;
    createdAt: number;
    updatedAt: number;
  } {
    return {
      id: this.id,
      name: this.name,
      type: this.type,
      environment: this.environment.exportState(),
      users: Array.from(this.users.values()),
      components: Array.from(this.components.values()).map(c => c.exportState()),
      sharedState: this.getSharedState(),
      globalSettings: this.getGlobalSettings(),
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }

  /**
   * Log an event
   */
  private logEvent(type: string, data: any, userId?: string): void {
    const event = {
      timestamp: Date.now(),
      type,
      data,
      userId,
    };

    this.eventHistory.push(event);

    // Limit event history size
    if (this.eventHistory.length > 1000) {
      this.eventHistory = this.eventHistory.slice(-500);
    }
  }

  /**
   * Get event history
   */
  public getEventHistory(): typeof this.eventHistory {
    return [...this.eventHistory];
  }

  /**
   * Handle engine component added event
   */
  private handleEngineComponentAdded(component: SpatialComponent): void {
    if (this.components.has(component.id)) {
      this.emit('sessionComponentAdded', component);
    }
  }

  /**
   * Handle engine component removed event
   */
  private handleEngineComponentRemoved(id: string): void {
    if (this.components.has(id)) {
      this.emit('sessionComponentRemoved', id);
    }
  }
}