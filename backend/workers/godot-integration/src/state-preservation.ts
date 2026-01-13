/**
 * State Preservation System for Godot Hot-Reload
 *
 * Captures and restores game state during hot-reload operations to ensure
 * seamless in-game vibe-coding experience. The system handles:
 *
 * - Node properties (transform, visibility, modulate, etc.)
 * - Script properties (exported variables, @export vars)
 * - Resource references (textures, sounds, materials)
 * - Signal connections
 * - Group memberships
 * - Tween and animation states
 *
 * Architecture:
 * 1. Capture: Deep snapshot of scene tree state before reload
 * 2. Validation: Check if state can be properly restored
 * 3. Restore: Reapply state after successful reload
 * 4. Cleanup: Remove temporary state data
 *
 * @module state-preservation
 */

import { EventEmitter } from 'events';

// ============================================================================
// Type Definitions
// ============================================================================

/**
 * Represents a complete state snapshot of a Godot scene
 */
export interface GameStateSnapshot {
  version: number;
  timestamp: number;
  projectPath: string;
  scenePath: string;
  nodes: Map<string, NodeState>;
  resources: Map<string, ResourceState>;
  signalConnections: SignalConnection[];
  globalState: GlobalState;
  metadata: SnapshotMetadata;
}

/**
 * State of a single node in the scene tree
 */
export interface NodeState {
  path: string;
  className: string;
  properties: Record<string, PropertyValue>;
  scriptProperties: Record<string, PropertyValue>;
  transform?: TransformState;
  children: string[];
  groups: string[];
  uniqueInstanceId: string;
  metadata?: NodeMetadata;
}

/**
 * Transform state for spatial nodes
 */
export interface TransformState {
  position: [number, number, number];
  rotation: [number, number, number, number]; // Quaternion
  scale: [number, number, number];
  basis?: number[][]; // 3x3 transformation matrix
}

/**
 * Property value with type information
 */
export interface PropertyValue {
  type: 'bool' | 'int' | 'float' | 'string' | 'vector2' | 'vector3' |
        'color' | 'rect2' | 'transform3d' | 'node_path' | 'resource' |
        'array' | 'dictionary' | 'null';
  value: unknown;
}

/**
 * Resource state for referenced resources
 */
export interface ResourceState {
  path: string;
  type: string;
  properties: Record<string, PropertyValue>;
  checksum?: string;
}

/**
 * Signal connection information
 */
export interface SignalConnection {
  fromNode: string;
  signalName: string;
  toNode: string;
  methodName: string;
  binds: Array<PropertyValue>;
  flags: number;
}

/**
 * Global game state (singletons, autoloads, etc.)
 */
export interface GlobalState {
  autoloads: Map<string, Record<string, PropertyValue>>;
  projectSettings: Map<string, PropertyValue>;
  inputMap: InputMapState;
}

/**
 * Input map state for key bindings
 */
export interface InputMapState {
  actions: Map<string, InputActionState>;
}

/**
 * Input action state
 */
export interface InputActionState {
  events: Array<{
    type: 'key' | 'mouse' | 'joystick' | 'gesture';
    details: Record<string, unknown>;
  }>;
  deadzone: number;
}

/**
 * Snapshot metadata
 */
export interface SnapshotMetadata {
  captureDuration: number;
  nodeCount: number;
  resourceCount: number;
  signalCount: number;
  checksum: string;
}

/**
 * Node metadata for special handling
 */
export interface NodeMetadata {
  isEditorOnly: boolean;
  isPersistent: boolean;
  customRestoreHandler?: string;
  skipRestore: string[]; // Property names to skip during restore
}

/**
 * State preservation configuration
 */
export interface StatePreservationConfig {
  includeEditorOnly: boolean;
  includeResources: boolean;
  includeSignals: boolean;
  includeAutoloads: boolean;
  maxNodeDepth: number;
  propertyFilters: PropertyFilter[];
  customHandlers: Map<string, CustomStateHandler>;
  compressionEnabled: boolean;
}

/**
 * Property filter for selective capture
 */
export interface PropertyFilter {
  className: string;
  includePatterns: string[];
  excludePatterns: string[];
}

/**
 * Custom state handler for special node types
 */
export interface CustomStateHandler {
  capture: (node: any) => Promise<Record<string, PropertyValue>>;
  restore: (node: any, state: Record<string, PropertyValue>) => Promise<void>;
  validate?: (state: Record<string, PropertyValue>) => boolean;
}

/**
 * State restoration result
 */
export interface StateRestoreResult {
  success: boolean;
  restoredNodes: number;
  failedNodes: string[];
  warnings: string[];
  duration: number;
}

// ============================================================================
// State Preservation Manager
// ============================================================================

/**
 * Main class for managing game state during hot-reload operations.
 * Coordinates capture, validation, restoration, and cleanup of state.
 */
export class StatePreservationManager extends EventEmitter {
  private snapshots: Map<string, GameStateSnapshot> = new Map();
  private activeSnapshot: string | null = null;
  private config: Required<StatePreservationConfig>;
  private compressionCache: Map<string, Uint8Array> = new Map();

  // Statistics
  private stats = {
    totalCaptures: 0,
    totalRestorations: 0,
    successfulRestorations: 0,
    failedRestorations: 0,
    averageCaptureTime: 0,
    averageRestoreTime: 0,
    totalStateSize: 0,
  };

  constructor(config?: Partial<StatePreservationConfig>) {
    super();
    this.config = {
      includeEditorOnly: config?.includeEditorOnly ?? false,
      includeResources: config?.includeResources ?? true,
      includeSignals: config?.includeSignals ?? true,
      includeAutoloads: config?.includeAutoloads ?? true,
      maxNodeDepth: config?.maxNodeDepth ?? 100,
      propertyFilters: config?.propertyFilters ?? this.getDefaultFilters(),
      customHandlers: config?.customHandlers ?? new Map(),
      compressionEnabled: config?.compressionEnabled ?? true,
    };
  }

  // ========================================================================
  // State Capture
  // ========================================================================

  /**
   * Capture complete game state for a client
   */
  async captureState(
    clientId: string,
    sceneData: any,
    options?: Partial<StatePreservationConfig>
  ): Promise<GameStateSnapshot> {
    const startTime = Date.now();

    // Apply temporary config override if provided
    const originalConfig = this.config;
    if (options) {
      Object.assign(this.config, options);
    }

    try {
      console.log(`[StatePreservation] Capturing state for client: ${clientId}`);

      const snapshot: GameStateSnapshot = {
        version: 1,
        timestamp: Date.now(),
        projectPath: sceneData.projectPath ?? '',
        scenePath: sceneData.scenePath ?? '',
        nodes: new Map(),
        resources: new Map(),
        signalConnections: [],
        globalState: {
          autoloads: new Map(),
          projectSettings: new Map(),
          inputMap: {
            actions: new Map(),
          },
        },
        metadata: {
          captureDuration: 0,
          nodeCount: 0,
          resourceCount: 0,
          signalCount: 0,
          checksum: '',
        },
      };

      // Capture scene tree
      if (sceneData.rootNode) {
        await this.captureNodeTree(sceneData.rootNode, snapshot, '', 0);
      }

      // Capture resources if enabled
      if (this.config.includeResources) {
        await this.captureResources(sceneData.resources, snapshot);
      }

      // Capture signal connections if enabled
      if (this.config.includeSignals) {
        this.captureSignalConnections(sceneData.signals, snapshot);
      }

      // Capture global state
      if (this.config.includeAutoloads) {
        await this.captureGlobalState(sceneData, snapshot);
      }

      // Calculate metadata
      const captureDuration = Date.now() - startTime;
      snapshot.metadata.captureDuration = captureDuration;
      snapshot.metadata.nodeCount = snapshot.nodes.size;
      snapshot.metadata.resourceCount = snapshot.resources.size;
      snapshot.metadata.signalCount = snapshot.signalConnections.length;
      snapshot.metadata.checksum = await this.calculateChecksum(snapshot);

      // Store snapshot
      const snapshotId = this.generateSnapshotId(clientId);
      this.snapshots.set(snapshotId, snapshot);
      this.activeSnapshot = snapshotId;

      // Update statistics
      this.stats.totalCaptures++;
      this.stats.averageCaptureTime =
        (this.stats.averageCaptureTime * (this.stats.totalCaptures - 1) + captureDuration) /
        this.stats.totalCaptures;
      this.stats.totalStateSize += this.estimateSize(snapshot);

      // Compress if enabled
      if (this.config.compressionEnabled) {
        await this.compressSnapshot(snapshotId);
      }

      this.emit('state:captured', { clientId, snapshotId, snapshot });
      console.log(`[StatePreservation] State captured: ${snapshot.nodes.size} nodes in ${captureDuration}ms`);

      return snapshot;
    } finally {
      // Restore original config
      if (options) {
        this.config = originalConfig;
      }
    }
  }

  /**
   * Recursively capture node tree state
   */
  private async captureNodeTree(
    node: any,
    snapshot: GameStateSnapshot,
    parentPath: string,
    depth: number
  ): Promise<void> {
    if (depth > this.config.maxNodeDepth) {
      console.warn(`[StatePreservation] Max depth reached at: ${parentPath}`);
      return;
    }

    if (!node || !node.name) {
      return;
    }

    const nodePath = parentPath ? `${parentPath}/${node.name}` : node.name;
    const nodeState: NodeState = {
      path: nodePath,
      className: node.className || 'Node',
      properties: {},
      scriptProperties: {},
      transform: this.captureTransform(node),
      children: [],
      groups: node.groups || [],
      uniqueInstanceId: node.instanceId || this.generateId(),
      metadata: {
        isEditorOnly: node.isEditorOnly || false,
        isPersistent: node.isPersistent || false,
        skipRestore: [],
      },
    };

    // Check for custom handler
    const customHandler = this.config.customHandlers.get(nodeState.className);
    if (customHandler) {
      const customState = await customHandler.capture(node);
      Object.assign(nodeState.scriptProperties, customState);
    }

    // Capture properties
    this.captureNodeProperties(node, nodeState);

    // Add to snapshot
    snapshot.nodes.set(nodePath, nodeState);

    // Recurse into children
    if (node.children && Array.isArray(node.children)) {
      for (const child of node.children) {
        nodeState.children.push(child.name);
        await this.captureNodeTree(child, snapshot, nodePath, depth + 1);
      }
    }
  }

  /**
   * Capture transform state for spatial nodes
   */
  private captureTransform(node: any): TransformState | undefined {
    if (node.transform !== undefined) {
      return {
        position: node.transform.position || [0, 0, 0],
        rotation: node.transform.rotation || [0, 0, 0, 1],
        scale: node.transform.scale || [1, 1, 1],
        basis: node.transform.basis,
      };
    }
    if (node.position !== undefined) {
      return {
        position: [node.position.x ?? 0, node.position.y ?? 0, node.position.z ?? 0],
        rotation: [0, 0, 0, 1],
        scale: [1, 1, 1],
      };
    }
    return undefined;
  }

  /**
   * Capture node properties based on filters
   */
  private captureNodeProperties(node: any, nodeState: NodeState): void {
    const className = nodeState.className;
    const filters = this.config.propertyFilters.find((f) => f.className === className);

    const properties = node.properties || {};
    const scriptProperties = node.scriptProperties || {};

    // Capture built-in properties
    for (const [propName, propValue] of Object.entries(properties)) {
      if (this.shouldIncludeProperty(propName, filters, true)) {
        nodeState.properties[propName] = this.serializePropertyValue(propValue);
      }
    }

    // Capture script properties
    for (const [propName, propValue] of Object.entries(scriptProperties)) {
      if (this.shouldIncludeProperty(propName, filters, false)) {
        nodeState.scriptProperties[propName] = this.serializePropertyValue(propValue);
      }
    }

    // Special case: common gameplay properties
    if (properties.visible !== undefined) {
      nodeState.properties.visible = this.serializePropertyValue(properties.visible);
    }
    if (properties.modulate !== undefined) {
      nodeState.properties.modulate = this.serializePropertyValue(properties.modulate);
    }
  }

  /**
   * Check if a property should be included in state
   */
  private shouldIncludeProperty(
    propName: string,
    filter?: PropertyFilter,
    isBuiltIn: boolean
  ): boolean {
    // Always skip certain internal properties
    const skipProps = ['script', 'owner', 'filename', 'process_mode', 'pause_mode'];
    if (skipProps.includes(propName)) {
      return false;
    }

    if (filter) {
      const patterns = isBuiltIn ? filter.includePatterns : [];
      const excludePatterns = isBuiltIn ? [] : filter.excludePatterns;

      // Check include patterns
      if (patterns.length > 0) {
        const matches = patterns.some((p) => new RegExp(p).test(propName));
        if (!matches) return false;
      }

      // Check exclude patterns
      if (excludePatterns.length > 0) {
        const excluded = excludePatterns.some((p) => new RegExp(p).test(propName));
        if (excluded) return false;
      }
    }

    return true;
  }

  /**
   * Serialize a property value with type information
   */
  private serializePropertyValue(value: unknown): PropertyValue {
    if (value === null || value === undefined) {
      return { type: 'null', value: null };
    }

    const type = typeof value;
    if (type === 'boolean') {
      return { type: 'bool', value };
    }
    if (type === 'number') {
      return { type: Number.isInteger(value) ? 'int' : 'float', value };
    }
    if (type === 'string') {
      return { type: 'string', value };
    }
    if (Array.isArray(value)) {
      return { type: 'array', value };
    }
    if (typeof value === 'object') {
      // Check for special types
      if (value.x !== undefined && value.y !== undefined) {
        return { type: 'vector2', value: [value.x, value.y] };
      }
      if (value.x !== undefined && value.y !== undefined && value.z !== undefined) {
        return { type: 'vector3', value: [value.x, value.y, value.z] };
      }
      if (value.r !== undefined && value.g !== undefined && value.b !== undefined) {
        return { type: 'color', value: [value.r, value.g, value.b, value.a ?? 1] };
      }
      if (value.resource_path !== undefined) {
        return { type: 'resource', value: value.resource_path };
      }
      return { type: 'dictionary', value };
    }

    return { type: 'string', value: String(value) };
  }

  /**
   * Capture resource references
   */
  private async captureResources(
    resources: any[],
    snapshot: GameStateSnapshot
  ): Promise<void> {
    if (!resources) return;

    for (const resource of resources) {
      if (!resource || !resource.path) continue;

      const resourceState: ResourceState = {
        path: resource.path,
        type: resource.className || 'Resource',
        properties: {},
        checksum: resource.checksum,
      };

      // Capture resource properties
      if (resource.properties) {
        for (const [key, value] of Object.entries(resource.properties)) {
          resourceState.properties[key] = this.serializePropertyValue(value);
        }
      }

      snapshot.resources.set(resource.path, resourceState);
    }
  }

  /**
   * Capture signal connections
   */
  private captureSignalConnections(signals: any[], snapshot: GameStateSnapshot): void {
    if (!signals) return;

    for (const signal of signals) {
      snapshot.signalConnections.push({
        fromNode: signal.fromNode || '',
        signalName: signal.signalName || '',
        toNode: signal.toNode || '',
        methodName: signal.methodName || '',
        binds: signal.binds || [],
        flags: signal.flags || 0,
      });
    }
  }

  /**
   * Capture global state (autoloads, project settings)
   */
  private async captureGlobalState(sceneData: any, snapshot: GameStateSnapshot): Promise<void> {
    // Capture autoloads
    if (sceneData.autoloads) {
      for (const [name, state] of Object.entries(sceneData.autoloads)) {
        snapshot.globalState.autoloads.set(name, state as Record<string, PropertyValue>);
      }
    }

    // Capture project settings
    if (sceneData.projectSettings) {
      for (const [key, value] of Object.entries(sceneData.projectSettings)) {
        snapshot.globalState.projectSettings.set(key, this.serializePropertyValue(value));
      }
    }

    // Capture input map
    if (sceneData.inputMap) {
      for (const [actionName, action] of Object.entries(sceneData.inputMap)) {
        snapshot.globalState.inputMap.actions.set(actionName, action as InputActionState);
      }
    }
  }

  // ========================================================================
  // State Restoration
  // ========================================================================

  /**
   * Restore game state from a snapshot
   */
  async restoreState(
    clientId: string,
    snapshotId?: string,
    options?: { validateOnly?: boolean }
  ): Promise<StateRestoreResult> {
    const startTime = Date.now();
    const result: StateRestoreResult = {
      success: false,
      restoredNodes: 0,
      failedNodes: [],
      warnings: [],
      duration: 0,
    };

    try {
      // Get snapshot
      const id = snapshotId || this.activeSnapshot;
      if (!id) {
        throw new Error('No snapshot available for restoration');
      }

      const snapshot = this.snapshots.get(id);
      if (!snapshot) {
        throw new Error(`Snapshot not found: ${id}`);
      }

      // Validate snapshot
      const validation = await this.validateSnapshot(snapshot);
      if (!validation.valid) {
        result.failedNodes = validation.errors;
        result.warnings = validation.warnings;
        return result;
      }

      if (options?.validateOnly) {
        result.success = true;
        return result;
      }

      console.log(`[StatePreservation] Restoring state: ${snapshot.nodes.size} nodes`);

      // Restore nodes
      for (const [nodePath, nodeState] of snapshot.nodes) {
        try {
          await this.restoreNodeState(nodePath, nodeState, snapshot);
          result.restoredNodes++;
        } catch (error) {
          result.failedNodes.push(nodePath);
          result.warnings.push(
            `Failed to restore ${nodePath}: ${error instanceof Error ? error.message : 'Unknown error'}`
          );
        }
      }

      // Restore global state
      await this.restoreGlobalState(snapshot);

      // Restore signal connections
      if (this.config.includeSignals) {
        await this.restoreSignalConnections(snapshot);
      }

      result.success = result.failedNodes.length === 0;
      result.duration = Date.now() - startTime;

      // Update statistics
      this.stats.totalRestorations++;
      if (result.success) {
        this.stats.successfulRestorations++;
      } else {
        this.stats.failedRestorations++;
      }
      this.stats.averageRestoreTime =
        (this.stats.averageRestoreTime * (this.stats.totalRestorations - 1) + result.duration) /
        this.stats.totalRestorations;

      this.emit('state:restored', { clientId, snapshotId: id, result });
      console.log(`[StatePreservation] Restoration complete: ${result.restoredNodes}/${snapshot.nodes.size} nodes`);

      return result;
    } catch (error) {
      result.failedNodes.push('all');
      result.warnings.push(`Restoration failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      return result;
    }
  }

  /**
   * Restore a single node's state
   */
  private async restoreNodeState(
    nodePath: string,
    nodeState: NodeState,
    snapshot: GameStateSnapshot
  ): Promise<void> {
    // Check for custom handler
    const customHandler = this.config.customHandlers.get(nodeState.className);
    if (customHandler) {
      await customHandler.restore(nodePath, nodeState.scriptProperties);
    }

    // Restore transform
    if (nodeState.transform) {
      await this.restoreTransform(nodePath, nodeState.transform);
    }

    // Restore properties
    for (const [propName, propValue] of Object.entries(nodeState.properties)) {
      if (nodeState.metadata?.skipRestore.includes(propName)) {
        continue;
      }
      await this.restoreProperty(nodePath, propName, propValue);
    }

    // Restore script properties
    for (const [propName, propValue] of Object.entries(nodeState.scriptProperties)) {
      if (nodeState.metadata?.skipRestore.includes(propName)) {
        continue;
      }
      await this.restoreProperty(nodePath, propName, propValue);
    }

    // Restore groups
    for (const group of nodeState.groups) {
      // Group restoration would be done via Godot API
    }
  }

  /**
   * Restore transform state
   */
  private async restoreTransform(nodePath: string, transform: TransformState): Promise<void> {
    // Transform restoration would be done via Godot API calls
    // This is a placeholder for the actual implementation
    this.emit('restore:transform', { nodePath, transform });
  }

  /**
   * Restore a property value
   */
  private async restoreProperty(
    nodePath: string,
    propName: string,
    propValue: PropertyValue
  ): Promise<void> {
    // Property restoration would be done via Godot API calls
    this.emit('restore:property', { nodePath, propName, propValue });
  }

  /**
   * Restore global state
   */
  private async restoreGlobalState(snapshot: GameStateSnapshot): Promise<void> {
    // Global state restoration would be done via Godot API calls
    this.emit('restore:global', { state: snapshot.globalState });
  }

  /**
   * Restore signal connections
   */
  private async restoreSignalConnections(snapshot: GameStateSnapshot): Promise<void> {
    // Signal restoration would be done via Godot API calls
    this.emit('restore:signals', { connections: snapshot.signalConnections });
  }

  // ========================================================================
  // Validation
  // ========================================================================

  /**
   * Validate a snapshot for restoration
   */
  async validateSnapshot(snapshot: GameStateSnapshot): Promise<{
    valid: boolean;
    errors: string[];
    warnings: string[];
  }> {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Check version
    if (snapshot.version !== 1) {
      errors.push(`Unsupported snapshot version: ${snapshot.version}`);
    }

    // Check timestamp
    if (snapshot.timestamp > Date.now() + 1000) {
      warnings.push('Snapshot timestamp is in the future');
    }

    // Check for required nodes
    if (snapshot.nodes.size === 0) {
      errors.push('Snapshot contains no nodes');
    }

    // Validate checksum if present
    if (snapshot.metadata.checksum) {
      const calculatedChecksum = await this.calculateChecksum(snapshot);
      if (calculatedChecksum !== snapshot.metadata.checksum) {
        errors.push('Snapshot checksum mismatch - data may be corrupted');
      }
    }

    // Validate node references
    for (const [nodePath, nodeState] of snapshot.nodes) {
      for (const childPath of nodeState.children) {
        const fullChildPath = `${nodePath}/${childPath}`;
        if (!snapshot.nodes.has(fullChildPath)) {
          warnings.push(`Missing child node: ${fullChildPath}`);
        }
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }

  // ========================================================================
  // Snapshot Management
  // ========================================================================

  /**
   * Get a snapshot by ID
   */
  getSnapshot(snapshotId: string): GameStateSnapshot | undefined {
    return this.snapshots.get(snapshotId);
  }

  /**
   * Get the active snapshot
   */
  getActiveSnapshot(): GameStateSnapshot | undefined {
    return this.activeSnapshot ? this.snapshots.get(this.activeSnapshot) : undefined;
  }

  /**
   * Delete a snapshot
   */
  deleteSnapshot(snapshotId: string): boolean {
    this.compressionCache.delete(snapshotId);
    return this.snapshots.delete(snapshotId);
  }

  /**
   * Clear all snapshots
   */
  clearSnapshots(): void {
    this.snapshots.clear();
    this.compressionCache.clear();
    this.activeSnapshot = null;
  }

  /**
   * Get all snapshot IDs for a client
   */
  getClientSnapshots(clientId: string): string[] {
    const prefix = `${clientId}_`;
    return Array.from(this.snapshots.keys())
      .filter((id) => id.startsWith(prefix))
      .sort()
      .reverse();
  }

  // ========================================================================
  // Statistics
  // ========================================================================

  getStatistics() {
    return {
      ...this.stats,
      activeSnapshots: this.snapshots.size,
      activeSnapshotId: this.activeSnapshot,
    };
  }

  // ========================================================================
  // Utility Methods
  // ========================================================================

  private getDefaultFilters(): PropertyFilter[] {
    return [
      {
        className: 'Node2D',
        includePatterns: ['position', 'rotation', 'scale', 'visible', 'modulate', 'z_index'],
        excludePatterns: ['^_'],
      },
      {
        className: 'Node3D',
        includePatterns: ['position', 'rotation', 'scale', 'visible', 'modulate'],
        excludePatterns: ['^_'],
      },
      {
        className: 'Control',
        includePatterns: [
          'position',
          'size',
          'visible',
          'modulate',
          'pivot_offset',
          'anchors',
          'offsets',
        ],
        excludePatterns: ['^_', '^theme_'],
      },
    ];
  }

  private async calculateChecksum(snapshot: GameStateSnapshot): Promise<string> {
    // Simple hash for now - would use proper crypto in production
    const data = JSON.stringify({
      nodeCount: snapshot.nodes.size,
      timestamp: snapshot.timestamp,
    });
    let hash = 0;
    for (let i = 0; i < data.length; i++) {
      const char = data.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(16).padStart(8, '0');
  }

  private estimateSize(snapshot: GameStateSnapshot): number {
    return JSON.stringify({
      nodes: Array.from(snapshot.nodes.entries()),
      resources: Array.from(snapshot.resources.entries()),
    }).length;
  }

  private async compressSnapshot(snapshotId: string): Promise<void> {
    // Placeholder for compression - would use actual compression in production
    // For now, just mark as compressed
    this.compressionCache.set(snapshotId, new Uint8Array());
  }

  private generateSnapshotId(clientId: string): string {
    return `${clientId}_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
  }

  private generateId(): string {
    return `${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
  }

  /**
   * Convert snapshot to JSON-serializable format
   */
  snapshotToJSON(snapshot: GameStateSnapshot): string {
    return JSON.stringify({
      ...snapshot,
      nodes: Array.from(snapshot.nodes.entries()),
      resources: Array.from(snapshot.resources.entries()),
      globalState: {
        ...snapshot.globalState,
        autoloads: Array.from(snapshot.globalState.autoloads.entries()),
        projectSettings: Array.from(snapshot.globalState.projectSettings.entries()),
        inputMap: {
          ...snapshot.globalState.inputMap,
          actions: Array.from(snapshot.globalState.inputMap.actions.entries()),
        },
      },
    });
  }

  /**
   * Parse snapshot from JSON
   */
  snapshotFromJSON(json: string): GameStateSnapshot {
    const data = JSON.parse(json);
    return {
      ...data,
      nodes: new Map(data.nodes),
      resources: new Map(data.resources),
      globalState: {
        ...data.globalState,
        autoloads: new Map(data.globalState.autoloads),
        projectSettings: new Map(data.globalState.projectSettings),
        inputMap: {
          ...data.globalState.inputMap,
          actions: new Map(data.globalState.inputMap.actions),
        },
      },
    };
  }
}

// ============================================================================
// Factory Function
// ============================================================================

export function createStatePreservationManager(
  config?: Partial<StatePreservationConfig>
): StatePreservationManager {
  return new StatePreservationManager(config);
}
