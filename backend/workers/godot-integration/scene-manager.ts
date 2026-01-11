/**
 * Scene Manager - Godot Scene Tree Manipulation
 *
 * Manages scene operations including loading, unloading, node manipulation,
 * and scene tree synchronization between Theia and Godot.
 *
 * Features:
 * - Scene load/unload with dependency tracking
 * - Node creation, deletion, and modification
 * - Scene tree diff generation
 * - Property synchronization
 * - Resource management
 * - Scene serialization/deserialization
 * - Multi-scene management
 */

import type {
  SceneNode,
  SceneTree,
  SceneUpdate,
  SceneOperation,
  ResourceInfo,
  ResourceType,
  ResourceLoadRequest,
  HotReloadRequest,
  HotReloadResult,
  HotReloadState,
  Env,
} from './types.js';

// ============================================================================
// Configuration
// ============================================================================

interface SceneManagerConfig {
  max_scenes?: number;
  auto_save?: boolean;
  save_path?: string;
  enable_diffing?: boolean;
  sync_debounce?: number;
}

// ============================================================================
// Scene State
// ============================================================================

interface SceneState {
  path: string;
  root: SceneNode;
  loaded_resources: Set<string>;
  modified: boolean;
  last_modified: number;
  metadata: Record<string, unknown>;
}

interface NodeDelta {
  type: 'added' | 'removed' | 'modified' | 'moved';
  node_id: string;
  old_parent?: string;
  new_parent?: string;
  old_property?: Record<string, unknown>;
  new_property?: Record<string, unknown>;
}

// ============================================================================
// Scene Manager
// ============================================================================

export class SceneManager {
  private scenes: Map<string, SceneState> = new Map();
  private activeScene: string | null = null;
  private nodeIndex: Map<string, SceneNode> = new Map(); // node_path -> node
  private config: Required<SceneManagerConfig>;
  private env?: Env;
  private pendingUpdates: Map<string, SceneUpdate[]> = new Map();
  private updateTimers: Map<string, ReturnType<typeof setTimeout>> = new Map();

  constructor(config: SceneManagerConfig = {}, env?: Env) {
    this.config = {
      max_scenes: config.max_scenes ?? 10,
      auto_save: config.auto_save ?? false,
      save_path: config.save_path ?? 'user://scenes/',
      enable_diffing: config.enable_diffing ?? true,
      sync_debounce: config.sync_debounce ?? 100,
    };
    this.env = env;
  }

  // ========================================================================
  // Scene Loading
  // ========================================================================

  async loadScene(path: string, asChild = false, parentPath?: string): Promise<SceneTree> {
    console.log(`[SceneManager] Loading scene: ${path}`);

    // Check if already loaded
    if (this.scenes.has(path)) {
      console.log(`[SceneManager] Scene already loaded: ${path}`);
      this.activeScene = path;
      return this.getSceneTree(path);
    }

    // Check max scenes limit
    if (this.scenes.size >= this.config.max_scenes) {
      await this.unloadLeastRecentlyUsedScene();
    }

    // In a real implementation, this would:
    // 1. Parse the .tscn file
    // 2. Load all dependencies
    // 3. Build the scene tree
    // 4. Register all nodes

    // For now, create a mock scene state
    const sceneState: SceneState = {
      path,
      root: {
        id: this.generateNodeId(),
        name: this.getSceneName(path),
        type: 'Node',
        properties: {
          'scene_file_path': path,
        },
        children: [],
        metadata: {
          description: 'Root node',
          editable: true,
        },
      },
      loaded_resources: new Set(),
      modified: false,
      last_modified: Date.now(),
      metadata: {},
    };

    this.scenes.set(path, sceneState);
    this.indexNodes(sceneState.root, path);

    // Set as active if not loading as child
    if (!asChild) {
      this.activeScene = path;
    }

    return {
      root: sceneState.root,
      path,
      name: sceneState.root.name,
      loaded_resources: Array.from(sceneState.loaded_resources),
      active_nodes: [],
    };
  }

  async unloadScene(path: string, force = false): Promise<boolean> {
    const scene = this.scenes.get(path);

    if (!scene) {
      console.warn(`[SceneManager] Scene not loaded: ${path}`);
      return false;
    }

    // Don't unload if it's the active scene unless forced
    if (this.activeScene === path && !force) {
      console.warn(`[SceneManager] Cannot unload active scene: ${path}`);
      return false;
    }

    // Remove from index
    this.unindexNodes(scene.root);

    // Remove scene state
    this.scenes.delete(path);

    if (this.activeScene === path) {
      this.activeScene = null;
    }

    console.log(`[SceneManager] Unloaded scene: ${path}`);
    return true;
  }

  async reloadScene(path?: string): Promise<boolean> {
    const targetPath = path ?? this.activeScene;

    if (!targetPath) {
      throw new Error('No scene to reload');
    }

    const wasActive = this.activeScene === targetPath;
    const scene = this.scenes.get(targetPath);

    // Preserve state if needed
    let preservedState: HotReloadState | undefined;
    if (scene) {
      preservedState = this.captureSceneState(targetPath);
    }

    // Unload and reload
    await this.unloadScene(targetPath, true);
    await this.loadScene(targetPath);

    // Restore state if available
    if (preservedState && wasActive) {
      await this.restoreSceneState(targetPath, preservedState);
    }

    return true;
  }

  private async unloadLeastRecentlyUsedScene(): Promise<void> {
    let oldestPath: string | null = null;
    let oldestTime = Infinity;

    for (const [path, scene] of this.scenes) {
      if (path !== this.activeScene && scene.last_modified < oldestTime) {
        oldestTime = scene.last_modified;
        oldestPath = path;
      }
    }

    if (oldestPath) {
      await this.unloadScene(oldestPath);
    }
  }

  // ========================================================================
  // Node Operations
// ========================================================================

  async createNode(
    parentPath: string,
    type: string,
    name: string,
    properties?: Record<string, unknown>
  ): Promise<string> {
    const parentNode = this.findNode(parentPath);

    if (!parentNode) {
      throw new Error(`Parent node not found: ${parentPath}`);
    }

    const newNode: SceneNode = {
      id: this.generateNodeId(),
      name,
      type,
      parent_id: parentNode.id,
      properties: properties ?? {},
      children: [],
      metadata: {
        editable: true,
      },
    };

    if (!parentNode.children) {
      parentNode.children = [];
    }
    parentNode.children.push(newNode);

    // Index the new node
    const nodePath = `${parentPath}/${name}`;
    this.nodeIndex.set(nodePath, newNode);

    // Mark scene as modified
    this.markSceneModified(this.getScenePathForNode(parentPath));

    return nodePath;
  }

  async deleteNode(nodePath: string): Promise<boolean> {
    const node = this.findNode(nodePath);

    if (!node) {
      console.warn(`[SceneManager] Node not found: ${nodePath}`);
      return false;
    }

    const parentPath = this.getParentPath(nodePath);
    const parentNode = this.findNode(parentPath);

    if (!parentNode || !parentNode.children) {
      return false;
    }

    // Remove from parent's children
    const index = parentNode.children.findIndex((n) => n.id === node.id);
    if (index >= 0) {
      parentNode.children.splice(index, 1);
    }

    // Unindex node and its children
    this.unindexNodes(node);

    // Mark scene as modified
    this.markSceneModified(this.getScenePathForNode(nodePath));

    return true;
  }

  async duplicateNode(nodePath: string, newName?: string, newParentPath?: string): Promise<string> {
    const node = this.findNode(nodePath);

    if (!node) {
      throw new Error(`Node not found: ${nodePath}`);
    }

    const parentPath = newParentPath ?? this.getParentPath(nodePath);
    const parentNode = this.findNode(parentPath);

    if (!parentNode) {
      throw new Error(`Parent node not found: ${parentPath}`);
    }

    // Deep copy the node
    const copy = this.cloneNode(node);
    copy.name = newName ?? `${node.name}_copy`;
    copy.id = this.generateNodeId();

    if (!parentNode.children) {
      parentNode.children = [];
    }
    parentNode.children.push(copy);

    // Index the new node and its children
    const newPaths = this.indexNodes(copy, `${parentPath}/${copy.name}`);

    // Mark scene as modified
    this.markSceneModified(this.getScenePathForNode(parentPath));

    return newPaths;
  }

  async moveNode(nodePath: string, newParentPath: string): Promise<boolean> {
    const node = this.findNode(nodePath);
    const newParent = this.findNode(newParentPath);

    if (!node || !newParent) {
      return false;
    }

    const oldParentPath = this.getParentPath(nodePath);
    const oldParent = this.findNode(oldParentPath);

    if (!oldParent || !oldParent.children) {
      return false;
    }

    // Remove from old parent
    const index = oldParent.children.findIndex((n) => n.id === node.id);
    if (index >= 0) {
      oldParent.children.splice(index, 1);
    }

    // Add to new parent
    if (!newParent.children) {
      newParent.children = [];
    }
    newParent.children.push(node);
    node.parent_id = newParent.id;

    // Update index
    this.unindexNodes(node);
    this.indexNodes(node, `${newParentPath}/${node.name}`);

    // Mark both scenes as modified
    this.markSceneModified(this.getScenePathForNode(oldParentPath));
    this.markSceneModified(this.getScenePathForNode(newParentPath));

    return true;
  }

  async renameNode(nodePath: string, newName: string): Promise<boolean> {
    const node = this.findNode(nodePath);

    if (!node) {
      return false;
    }

    const oldName = node.name;
    node.name = newName;

    // Update index
    const parentPath = this.getParentPath(nodePath);
    const oldIndexPath = nodePath;
    const newIndexPath = parentPath ? `${parentPath}/${newName}` : newName;

    this.nodeIndex.delete(oldIndexPath);
    this.nodeIndex.set(newIndexPath, node);

    // Update children paths
    this.updateChildPaths(node, oldIndexPath, newIndexPath);

    // Mark scene as modified
    this.markSceneModified(this.getScenePathForNode(nodePath));

    return true;
  }

  // ========================================================================
  // Property Operations
  // ========================================================================

  async getNodeProperty(nodePath: string, property: string): Promise<unknown> {
    const node = this.findNode(nodePath);

    if (!node) {
      throw new Error(`Node not found: ${nodePath}`);
    }

    return node.properties[property];
  }

  async setNodeProperty(
    nodePath: string,
    property: string,
    value: unknown,
    broadcast = true
  ): Promise<boolean> {
    const node = this.findNode(nodePath);

    if (!node) {
      return false;
    }

    const oldValue = node.properties[property];
    node.properties[property] = value;

    // Queue update for broadcasting
    if (broadcast) {
      this.queueUpdate(nodePath, {
        node_id: node.id,
        property,
        value,
        broadcast: true,
      });
    }

    // Mark scene as modified
    this.markSceneModified(this.getScenePathForNode(nodePath));

    return true;
  }

  private queueUpdate(scenePath: string, update: SceneUpdate): void {
    if (!this.pendingUpdates.has(scenePath)) {
      this.pendingUpdates.set(scenePath, []);
    }
    this.pendingUpdates.get(scenePath)!.push(update);

    // Debounce flush
    const existingTimer = this.updateTimers.get(scenePath);
    if (existingTimer) {
      clearTimeout(existingTimer);
    }

    const timer = setTimeout(() => {
      this.flushUpdates(scenePath);
    }, this.config.sync_debounce);

    this.updateTimers.set(scenePath, timer);
  }

  private flushUpdates(scenePath: string): void {
    const updates = this.pendingUpdates.get(scenePath);
    if (!updates || updates.length === 0) return;

    // In a real implementation, this would broadcast to connected clients
    console.log(`[SceneManager] Flushing ${updates.length} updates for ${scenePath}`);

    this.pendingUpdates.delete(scenePath);
  }

  // ========================================================================
  // Scene Tree Queries
  // ========================================================================

  getSceneTree(path: string): SceneTree {
    const scene = this.scenes.get(path);

    if (!scene) {
      throw new Error(`Scene not loaded: ${path}`);
    }

    return {
      root: scene.root,
      path,
      name: scene.root.name,
      loaded_resources: Array.from(scene.loaded_resources),
      active_nodes: this.getActiveNodes(scene.root),
    };
  }

  findNode(path: string): SceneNode | null {
    // Handle absolute paths (from root)
    if (path.startsWith('/')) {
      const parts = path.split('/').filter(Boolean);
      let current: SceneNode | null = null;

      // Find root node
      for (const scene of this.scenes.values()) {
        if (scene.root.name === parts[0]) {
          current = scene.root;
          break;
        }
      }

      if (!current) return null;

      // Navigate down the tree
      for (let i = 1; i < parts.length && current; i++) {
        const child = current.children?.find((c) => c.name === parts[i]);
        current = child ?? null;
      }

      return current;
    }

    // Handle relative paths
    return this.nodeIndex.get(path) ?? null;
  }

  findNodesByType(type: string): SceneNode[] {
    const results: SceneNode[] = [];

    for (const scene of this.scenes.values()) {
      this.collectNodesByType(scene.root, type, results);
    }

    return results;
  }

  findNodesByName(name: string): SceneNode[] {
    const results: SceneNode[] = [];

    for (const scene of this.scenes.values()) {
      this.collectNodesByName(scene.root, name, results);
    }

    return results;
  }

  private collectNodesByType(node: SceneNode, type: string, results: SceneNode[]): void {
    if (node.type === type) {
      results.push(node);
    }

    for (const child of node.children ?? []) {
      this.collectNodesByType(child, type, results);
    }
  }

  private collectNodesByName(node: SceneNode, name: string, results: SceneNode[]): void {
    if (node.name === name) {
      results.push(node);
    }

    for (const child of node.children ?? []) {
      this.collectNodesByName(child, name, results);
    }
  }

  private getActiveNodes(root: SceneNode): string[] {
    const active: string[] = [];

    const traverse = (node: SceneNode, path: string) => {
      if (node.properties['visible'] !== false && node.properties['process_mode'] !== 4) {
        active.push(path);

        for (const child of node.children ?? []) {
          traverse(child, `${path}/${child.name}`);
        }
      }
    };

    traverse(root, root.name);
    return active;
  }

  // ========================================================================
  // Scene Diffing
  // ========================================================================

  compareScenes(path1: string, path2: string): NodeDelta[] {
    const scene1 = this.scenes.get(path1);
    const scene2 = this.scenes.get(path2);

    if (!scene1 || !scene2) {
      throw new Error('One or both scenes not loaded');
    }

    return this.compareNodes(scene1.root, scene2.root, '');
  }

  private compareNodes(
    node1: SceneNode,
    node2: SceneNode,
    basePath: string
  ): NodeDelta[] {
    const deltas: NodeDelta[] = [];
    const currentPath = basePath ? `${basePath}/${node1.name}` : node1.name;

    // Check for property changes
    const props1 = new Set(Object.keys(node1.properties));
    const props2 = new Set(Object.keys(node2.properties));

    for (const prop of props1) {
      if (props2.has(prop)) {
        if (JSON.stringify(node1.properties[prop]) !== JSON.stringify(node2.properties[prop])) {
          deltas.push({
            type: 'modified',
            node_id: node1.id,
            new_property: { [prop]: node2.properties[prop] },
            old_property: { [prop]: node1.properties[prop] },
          });
        }
      }
    }

    // Check children
    const children1 = new Map(node1.children?.map((c) => [c.name, c]) ?? []);
    const children2 = new Map(node2.children?.map((c) => [c.name, c]) ?? []);

    // Added children
    for (const [name, child] of children2) {
      if (!children1.has(name)) {
        deltas.push({
          type: 'added',
          node_id: child.id,
          new_parent: currentPath,
        });
      }
    }

    // Removed children
    for (const [name, child] of children1) {
      if (!children2.has(name)) {
        deltas.push({
          type: 'removed',
          node_id: child.id,
          old_parent: currentPath,
        });
      }
    }

    // Recursively compare common children
    for (const [name, child1] of children1) {
      const child2 = children2.get(name);
      if (child2) {
        deltas.push(...this.compareNodes(child1, child2, currentPath));
      }
    }

    return deltas;
  }

  // ========================================================================
  // Hot Reload State
  // ========================================================================

  captureSceneState(scenePath: string): HotReloadState {
    const scene = this.scenes.get(scenePath);

    if (!scene) {
      throw new Error(`Scene not loaded: ${scenePath}`);
    }

    const state: HotReloadState = {
      nodes: {},
      script_properties: {},
      custom_data: scene.metadata,
    };

    // Capture node states
    const traverse = (node: SceneNode) => {
      state.nodes[node.id] = {
        properties: { ...node.properties },
        transform: node.properties['transform'],
        visible: node.properties['visible'],
      };

      if (node.metadata?.script_path) {
        state.script_properties[node.id] = {};
      }

      for (const child of node.children ?? []) {
        traverse(child);
      }
    };

    traverse(scene.root);

    return state;
  }

  async restoreSceneState(scenePath: string, state: HotReloadState): Promise<void> {
    const scene = this.scenes.get(scenePath);

    if (!scene) {
      throw new Error(`Scene not loaded: ${scenePath}`);
    }

    // Restore node properties
    const traverse = (node: SceneNode) => {
      const savedState = state.nodes[node.id];

      if (savedState) {
        Object.assign(node.properties, savedState.properties);
      }

      for (const child of node.children ?? []) {
        traverse(child);
      }
    };

    traverse(scene.root);
  }

  // ========================================================================
  // Resource Management
  // ========================================================================

  async loadResource(request: ResourceLoadRequest): Promise<ResourceInfo | null> {
    console.log(`[SceneManager] Loading resource: ${request.path}`);

    // In a real implementation, this would load the resource
    // For now, just track it
    for (const scene of this.scenes.values()) {
      scene.loaded_resources.add(request.path);
    }

    return {
      path: request.path,
      type: this.inferResourceType(request.path),
      loaded: true,
      dependencies: [],
    };
  }

  async unloadResource(path: string, force = false): Promise<boolean> {
    for (const scene of this.scenes.values()) {
      if (scene.loaded_resources.has(path)) {
        scene.loaded_resources.delete(path);
        return true;
      }
    }
    return false;
  }

  getLoadedResources(): ResourceInfo[] {
    const allResources = new Set<string>();

    for (const scene of this.scenes.values()) {
      for (const resource of scene.loaded_resources) {
        allResources.add(resource);
      }
    }

    return Array.from(allResources).map((path) => ({
      path,
      type: this.inferResourceType(path),
      loaded: true,
    }));
  }

  private inferResourceType(path: string): ResourceType {
    const ext = path.split('.').pop()?.toLowerCase();

    switch (ext) {
      case 'tscn':
        return 'scene';
      case 'gd':
        return 'script';
      case 'png':
      case 'jpg':
      case 'jpeg':
      case 'webp':
        return 'texture';
      case 'glb':
      case 'gltf':
      case 'obj':
        return 'mesh';
      case 'tres':
        return 'material';
      case 'gdshader':
        return 'shader';
      case 'ogg':
      case 'mp3':
      case 'wav':
        return 'audio';
      case 'otf':
      case 'ttf':
        return 'font';
      default:
        return 'other';
    }
  }

  // ========================================================================
  // Scene Operations Batch
  // ========================================================================

  async executeOperations(operations: SceneOperation[]): Promise<boolean[]> {
    const results: boolean[] = [];

    for (const op of operations) {
      try {
        let result = false;

        switch (op.type) {
          case 'add':
            if (op.parent_id && op.new_name) {
              result = await this.createNode(
                op.parent_id,
                op.new_properties?.['type'] as string ?? 'Node',
                op.new_name,
                op.new_properties
              );
            }
            break;

          case 'remove':
            if (op.node_id) {
              result = await this.deleteNode(op.node_id);
            }
            break;

          case 'move':
            if (op.node_id && op.target_id) {
              result = await this.moveNode(op.node_id, op.target_id);
            }
            break;

          case 'rename':
            if (op.node_id && op.new_name) {
              result = await this.renameNode(op.node_id, op.new_name);
            }
            break;

          case 'duplicate':
            if (op.node_id && op.target_id) {
              result = await this.duplicateNode(op.node_id, undefined, op.target_id);
            }
            break;
        }

        results.push(result);
      } catch (error) {
        console.error(`[SceneManager] Operation error:`, error);
        results.push(false);
      }
    }

    return results;
  }

  // ========================================================================
  // Serialization
  // ========================================================================

  serializeScene(path: string): string {
    const scene = this.scenes.get(path);

    if (!scene) {
      throw new Error(`Scene not loaded: ${path}`);
    }

    return JSON.stringify({
      path,
      root: scene.root,
      metadata: scene.metadata,
      loaded_resources: Array.from(scene.loaded_resources),
    }, null, 2);
  }

  deserializeScene(data: string): string {
    const parsed = JSON.parse(data);

    const sceneState: SceneState = {
      path: parsed.path,
      root: parsed.root,
      loaded_resources: new Set(parsed.loaded_resources ?? []),
      modified: false,
      last_modified: Date.now(),
      metadata: parsed.metadata ?? {},
    };

    this.scenes.set(parsed.path, sceneState);
    this.indexNodes(sceneState.root, parsed.path);

    return parsed.path;
  }

  // ========================================================================
  // Helper Methods
  // ========================================================================

  private indexNodes(node: SceneNode, basePath: string): string {
    const nodePath = basePath;
    this.nodeIndex.set(nodePath, node);

    for (const child of node.children ?? []) {
      const childPath = `${nodePath}/${child.name}`;
      this.indexNodes(child, childPath);
    }

    return nodePath;
  }

  private unindexNodes(node: SceneNode): void {
    // Remove node and all children from index
    const toRemove: string[] = [];

    const collectPaths = (n: SceneNode, currentPath: string) => {
      toRemove.push(currentPath);
      for (const child of n.children ?? []) {
        collectPaths(child, `${currentPath}/${child.name}`);
      }
    };

    // Find this node's path in the index
    for (const [path, indexedNode] of this.nodeIndex) {
      if (indexedNode.id === node.id) {
        collectPaths(node, path);
        break;
      }
    }

    for (const path of toRemove) {
      this.nodeIndex.delete(path);
    }
  }

  private getParentPath(nodePath: string): string {
    const lastSlash = nodePath.lastIndexOf('/');
    return lastSlash >= 0 ? nodePath.slice(0, lastSlash) : '';
  }

  private getScenePathForNode(nodePath: string): string | null {
    for (const [path, scene] of this.scenes) {
      if (nodePath.startsWith(scene.root.name)) {
        return path;
      }
    }
    return this.activeScene;
  }

  private cloneNode(node: SceneNode): SceneNode {
    return {
      ...node,
      id: this.generateNodeId(),
      properties: { ...node.properties },
      metadata: node.metadata ? { ...node.metadata } : undefined,
      children: node.children?.map((c) => this.cloneNode(c)),
    };
  }

  private updateChildPaths(node: SceneNode, oldPath: string, newPath: string): void {
    // Update index for children
    for (const child of node.children ?? []) {
      const oldChildPath = `${oldPath}/${child.name}`;
      const newChildPath = `${newPath}/${child.name}`;

      this.nodeIndex.delete(oldChildPath);
      this.nodeIndex.set(newChildPath, child);

      this.updateChildPaths(child, oldChildPath, newChildPath);
    }
  }

  private markSceneModified(scenePath: string | null): void {
    if (scenePath) {
      const scene = this.scenes.get(scenePath);
      if (scene) {
        scene.modified = true;
        scene.last_modified = Date.now();
      }
    }
  }

  private getSceneName(path: string): string {
    return path.split('/').pop()?.replace('.tscn', '') ?? 'Scene';
  }

  private generateNodeId(): string {
    return `node_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  }

  // ========================================================================
  // Cleanup
  // ========================================================================

  destroy(): void {
    // Clear all timers
    for (const timer of this.updateTimers.values()) {
      clearTimeout(timer);
    }
    this.updateTimers.clear();

    // Clear all state
    this.scenes.clear();
    this.nodeIndex.clear();
    this.pendingUpdates.clear();
  }
}

// ============================================================================
// Factory
// ============================================================================

export function createSceneManager(config?: SceneManagerConfig, env?: Env): SceneManager {
  return new SceneManager(config, env);
}
