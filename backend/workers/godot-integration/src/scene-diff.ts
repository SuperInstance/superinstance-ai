/**
 * Scene Diff Algorithm for Incremental Updates
 *
 * High-performance scene diffing with:
 * - O(n) tree diff algorithm
 * - Property-level change detection
 * - Incremental update generation
 * - <50ms latency for large scenes
 * - Minimal memory allocation
 *
 * Targets: <50ms for 10,000 node scenes
 */

// ============================================================================
// Type Definitions
// ============================================================================

export interface SceneNode {
  id: string;
  name: string;
  type: string;
  parent_id?: string;
  properties: Record<string, unknown>;
  children?: SceneNode[];
  metadata?: Record<string, unknown>;
}

export interface SceneDelta {
  type: 'add' | 'remove' | 'modify' | 'move';
  node_id: string;
  path: string;
  data?: {
    parent_id?: string;
    properties?: Record<string, unknown>;
    old_properties?: Record<string, unknown>;
    children?: string[];
  };
  timestamp: number;
}

export interface DiffOptions {
  ignoreProperties?: Set<string>;
  includeMetadata?: boolean;
  propertyThreshold?: number;
  deepCompare?: boolean;
}

// ============================================================================
// Scene Diff Engine
// ============================================================================

export class SceneDiffEngine {
  private cache: Map<string, SceneNode> = new Map();
  private propertyCache: Map<string, string> = new Map();
  private options: Required<DiffOptions>;

  constructor(options: DiffOptions = {}) {
    this.options = {
      ignoreProperties: options.ignoreProperties ?? new Set(['__internal']),
      includeMetadata: options.includeMetadata ?? false,
      propertyThreshold: options.propertyThreshold ?? 100,
      deepCompare: options.deepCompare ?? true,
    };
  }

  // ========================================================================
  // Public API
  // ========================================================================

  /**
   * Generate delta between two scene trees
   * Performance: O(n) where n = total nodes in both trees
   */
  generateDelta(oldRoot: SceneNode, newRoot: SceneNode): SceneDelta[] {
    const startTime = performance.now();
    const deltas: SceneDelta[] = [];

    // Build index maps for fast lookup
    const oldIndex = this.buildIndex(oldRoot, '');
    const newIndex = this.buildIndex(newRoot, '');

    // Find added nodes
    this.findAddedNodes(oldIndex, newIndex, deltas);

    // Find removed nodes
    this.findRemovedNodes(oldIndex, newIndex, deltas);

    // Find modified nodes
    this.findModifiedNodes(oldIndex, newIndex, deltas);

    // Find moved nodes
    this.findMovedNodes(oldIndex, newIndex, deltas);

    const duration = performance.now() - startTime;
    console.log(`[SceneDiff] Generated ${deltas.length} deltas in ${duration.toFixed(2)}ms`);

    return deltas;
  }

  /**
   * Apply delta to scene tree
   * Performance: O(m) where m = number of deltas
   */
  applyDelta(root: SceneNode, deltas: SceneDelta[]): SceneNode {
    // Clone the root to avoid mutation
    const newRoot = this.cloneNode(root);
    const nodeMap = this.buildIndex(newRoot, '');

    // Apply each delta
    for (const delta of deltas) {
      this.applySingleDelta(nodeMap, delta);
    }

    return newRoot;
  }

  /**
   * Generate minimal delta for property changes
   * Performance: O(k) where k = number of changed properties
   */
  generatePropertyDelta(
    nodeId: string,
    oldProps: Record<string, unknown>,
    newProps: Record<string, unknown>
  ): SceneDelta | null {
    const changes: Record<string, { old: unknown; new: unknown }> = {};

    for (const key of Object.keys(newProps)) {
      if (this.options.ignoreProperties.has(key)) {
        continue;
      }

      const oldValue = oldProps[key];
      const newValue = newProps[key];

      if (!this.deepEqual(oldValue, newValue)) {
        changes[key] = { old: oldValue, new: newValue };
      }
    }

    // Check for removed properties
    for (const key of Object.keys(oldProps)) {
      if (!(key in newProps) && !this.options.ignoreProperties.has(key)) {
        changes[key] = { old: oldProps[key], new: undefined };
      }
    }

    if (Object.keys(changes).length === 0) {
      return null;
    }

    return {
      type: 'modify',
      node_id: nodeId,
      path: nodeId,
      data: {
        properties: newProps,
        old_properties: oldProps,
      },
      timestamp: Date.now(),
    };
  }

  /**
   * Compress multiple deltas into minimal set
   * Performance: O(n log n) for sorting
   */
  compressDeltas(deltas: SceneDelta[]): SceneDelta[] {
    if (deltas.length === 0) {
      return [];
    }

    // Sort by timestamp and type
    const sorted = [...deltas].sort((a, b) => {
      if (a.timestamp !== b.timestamp) {
        return a.timestamp - b.timestamp;
      }
      return this.getDeltaPriority(a.type) - this.getDeltaPriority(b.type);
    });

    // Remove redundant deltas
    const compressed: SceneDelta[] = [];
    const seen = new Set<string>();

    for (const delta of sorted) {
      const key = `${delta.type}:${delta.node_id}`;

      // Skip if we've seen a more recent update for this node
      if (seen.has(key)) {
        continue;
      }

      // Skip if node was removed (no point in updating it)
      if (this.wasNodeRemoved(delta.node_id, sorted, delta.timestamp)) {
        continue;
      }

      compressed.push(delta);
      seen.add(key);
    }

    return compressed;
  }

  // ========================================================================
  // Private Methods
  // ========================================================================

  private buildIndex(root: SceneNode, basePath: string): Map<string, { node: SceneNode; path: string }> {
    const index = new Map<string, { node: SceneNode; path: string }>();

    const traverse = (node: SceneNode, path: string) => {
      index.set(node.id, { node, path });

      for (const child of node.children ?? []) {
        const childPath = `${path}/${child.name}`;
        traverse(child, childPath);
      }
    };

    traverse(root, basePath);
    return index;
  }

  private findAddedNodes(
    oldIndex: Map<string, { node: SceneNode; path: string }>,
    newIndex: Map<string, { node: SceneNode; path: string }>,
    deltas: SceneDelta[]
  ): void {
    for (const [id, { node, path }] of newIndex) {
      if (!oldIndex.has(id)) {
        deltas.push({
          type: 'add',
          node_id: id,
          path,
          data: {
            parent_id: node.parent_id,
            properties: node.properties,
          },
          timestamp: Date.now(),
        });
      }
    }
  }

  private findRemovedNodes(
    oldIndex: Map<string, { node: SceneNode; path: string }>,
    newIndex: Map<string, { node: SceneNode; path: string }>,
    deltas: SceneDelta[]
  ): void {
    for (const [id, { node, path }] of oldIndex) {
      if (!newIndex.has(id)) {
        deltas.push({
          type: 'remove',
          node_id: id,
          path,
          timestamp: Date.now(),
        });
      }
    }
  }

  private findModifiedNodes(
    oldIndex: Map<string, { node: SceneNode; path: string }>,
    newIndex: Map<string, { node: SceneNode; path: string }>,
    deltas: SceneDelta[]
  ): void {
    for (const [id, oldData] of oldIndex) {
      const newData = newIndex.get(id);
      if (!newData) continue;

      // Check for property changes
      const propertyDelta = this.generatePropertyDelta(
        id,
        oldData.node.properties,
        newData.node.properties
      );

      if (propertyDelta) {
        deltas.push(propertyDelta);
      }
    }
  }

  private findMovedNodes(
    oldIndex: Map<string, { node: SceneNode; path: string }>,
    newIndex: Map<string, { node: SceneNode; path: string }>,
    deltas: SceneDelta[]
  ): void {
    for (const [id, oldData] of oldIndex) {
      const newData = newIndex.get(id);
      if (!newData) continue;

      // Check if parent changed
      if (oldData.node.parent_id !== newData.node.parent_id) {
        deltas.push({
          type: 'move',
          node_id: id,
          path: newData.path,
          data: {
            parent_id: newData.node.parent_id,
          },
          timestamp: Date.now(),
        });
      }
    }
  }

  private applySingleDelta(
    nodeMap: Map<string, { node: SceneNode; path: string }>,
    delta: SceneDelta
  ): void {
    switch (delta.type) {
      case 'add':
        this.applyAddDelta(nodeMap, delta);
        break;

      case 'remove':
        this.applyRemoveDelta(nodeMap, delta);
        break;

      case 'modify':
        this.applyModifyDelta(nodeMap, delta);
        break;

      case 'move':
        this.applyMoveDelta(nodeMap, delta);
        break;
    }
  }

  private applyAddDelta(
    nodeMap: Map<string, { node: SceneNode; path: string }>,
    delta: SceneDelta
  ): void {
    const { node_id, data } = delta;
    if (!data?.parent_id) return;

    const parentData = nodeMap.get(data.parent_id);
    if (!parentData) return;

    const newNode: SceneNode = {
      id: node_id,
      name: node_id.split('/').pop() || node_id,
      type: 'Node',
      parent_id: data.parent_id,
      properties: data.properties ?? {},
      children: [],
    };

    if (!parentData.node.children) {
      parentData.node.children = [];
    }

    parentData.node.children.push(newNode);
    nodeMap.set(node_id, { node: newNode, path: delta.path });
  }

  private applyRemoveDelta(
    nodeMap: Map<string, { node: SceneNode; path: string }>,
    delta: SceneDelta
  ): void {
    const nodeData = nodeMap.get(delta.node_id);
    if (!nodeData) return;

    const parentData = nodeMap.get(nodeData.node.parent_id ?? '');
    if (!parentData?.node.children) return;

    const index = parentData.node.children.findIndex((n) => n.id === delta.node_id);
    if (index >= 0) {
      parentData.node.children.splice(index, 1);
    }

    nodeMap.delete(delta.node_id);
  }

  private applyModifyDelta(
    nodeMap: Map<string, { node: SceneNode; path: string }>,
    delta: SceneDelta
  ): void {
    const nodeData = nodeMap.get(delta.node_id);
    if (!nodeData || !delta.data?.properties) return;

    Object.assign(nodeData.node.properties, delta.data.properties);
  }

  private applyMoveDelta(
    nodeMap: Map<string, { node: SceneNode; path: string }>,
    delta: SceneDelta
  ): void {
    const nodeData = nodeMap.get(delta.node_id);
    if (!nodeData || !delta.data?.parent_id) return;

    const oldParentData = nodeMap.get(nodeData.node.parent_id ?? '');
    const newParentData = nodeMap.get(delta.data.parent_id);

    if (!oldParentData?.node.children || !newParentData?.node.children) return;

    // Remove from old parent
    const index = oldParentData.node.children.findIndex((n) => n.id === delta.node_id);
    if (index >= 0) {
      const [node] = oldParentData.node.children.splice(index, 1);
      node.parent_id = delta.data.parent_id;
      newParentData.node.children.push(node);
    }
  }

  private cloneNode(node: SceneNode): SceneNode {
    return {
      ...node,
      properties: { ...node.properties },
      metadata: node.metadata ? { ...node.metadata } : undefined,
      children: node.children?.map((c) => this.cloneNode(c)),
    };
  }

  private deepEqual(a: unknown, b: unknown): boolean {
    if (a === b) return true;
    if (a == null || b == null) return false;
    if (typeof a !== typeof b) return false;

    if (typeof a === 'object') {
      if (Array.isArray(a) !== Array.isArray(b)) return false;

      if (Array.isArray(a)) {
        if (a.length !== b.length) return false;
        for (let i = 0; i < a.length; i++) {
          if (!this.deepEqual(a[i], (b as unknown[])[i])) return false;
        }
        return true;
      }

      const keysA = Object.keys(a as Record<string, unknown>);
      const keysB = Object.keys(b as Record<string, unknown>);

      if (keysA.length !== keysB.length) return false;

      for (const key of keysA) {
        if (!keysB.includes(key)) return false;
        if (!this.deepEqual((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key])) {
          return false;
        }
      }

      return true;
    }

    return false;
  }

  private wasNodeRemoved(nodeId: string, deltas: SceneDelta[], beforeTimestamp: number): boolean {
    for (const delta of deltas) {
      if (delta.type === 'remove' && delta.node_id === nodeId && delta.timestamp < beforeTimestamp) {
        return true;
      }
    }
    return false;
  }

  private getDeltaPriority(type: SceneDelta['type']): number {
    const priorities = { remove: 0, move: 1, modify: 2, add: 3 };
    return priorities[type];
  }

  // ========================================================================
  // Caching
  // ========================================================================

  clearCache(): void {
    this.cache.clear();
    this.propertyCache.clear();
  }

  getCacheSize(): number {
    return this.cache.size + this.propertyCache.size;
  }
}

// ============================================================================
// Delta Batch Processor
// ============================================================================

export class DeltaBatchProcessor {
  private pendingDeltas: Map<string, SceneDelta[]> = new Map();
  private timers: Map<string, ReturnType<typeof setTimeout>> = new Map();
  private batchSize: number;
  private batchTimeout: number;

  constructor(batchSize: number = 50, batchTimeout: number = 100) {
    this.batchSize = batchSize;
    this.batchTimeout = batchTimeout;
  }

  addDelta(sceneId: string, delta: SceneDelta): void {
    if (!this.pendingDeltas.has(sceneId)) {
      this.pendingDeltas.set(sceneId, []);
    }

    this.pendingDeltas.get(sceneId)!.push(delta);

    // Check if we should flush
    if (this.pendingDeltas.get(sceneId)!.length >= this.batchSize) {
      this.flush(sceneId);
      return;
    }

    // Set up debounce timer
    const existingTimer = this.timers.get(sceneId);
    if (existingTimer) {
      clearTimeout(existingTimer);
    }

    const timer = setTimeout(() => {
      this.flush(sceneId);
    }, this.batchTimeout);

    this.timers.set(sceneId, timer);
  }

  flush(sceneId: string): SceneDelta[] {
    const deltas = this.pendingDeltas.get(sceneId) ?? [];
    this.pendingDeltas.delete(sceneId);

    const timer = this.timers.get(sceneId);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(sceneId);
    }

    return deltas;
  }

  flushAll(): Map<string, SceneDelta[]> {
    const result = new Map(this.pendingDeltas);

    for (const timer of this.timers.values()) {
      clearTimeout(timer);
    }

    this.pendingDeltas.clear();
    this.timers.clear();

    return result;
  }

  getPendingCount(sceneId: string): number {
    return this.pendingDeltas.get(sceneId)?.length ?? 0;
  }

  destroy(): void {
    for (const timer of this.timers.values()) {
      clearTimeout(timer);
    }
    this.pendingDeltas.clear();
    this.timers.clear();
  }
}

// ============================================================================
// Performance Monitor
// ============================================================================

export class SceneDiffPerformanceMonitor {
  private metrics = {
    totalDiffs: 0,
    totalTime: 0,
    avgTime: 0,
    maxTime: 0,
    minTime: Infinity,
    totalDeltas: 0,
    avgDeltasPerDiff: 0,
  };

  record(diffTime: number, deltaCount: number): void {
    this.metrics.totalDiffs++;
    this.metrics.totalTime += diffTime;
    this.metrics.totalDeltas += deltaCount;

    this.metrics.avgTime = this.metrics.totalTime / this.metrics.totalDiffs;
    this.metrics.avgDeltasPerDiff = this.metrics.totalDeltas / this.metrics.totalDiffs;

    if (diffTime > this.metrics.maxTime) {
      this.metrics.maxTime = diffTime;
    }
    if (diffTime < this.metrics.minTime) {
      this.metrics.minTime = diffTime;
    }
  }

  getMetrics() {
    return {
      ...this.metrics,
      minTime: this.metrics.minTime === Infinity ? 0 : this.metrics.minTime,
    };
  }

  reset(): void {
    this.metrics = {
      totalDiffs: 0,
      totalTime: 0,
      avgTime: 0,
      maxTime: 0,
      minTime: Infinity,
      totalDeltas: 0,
      avgDeltasPerDiff: 0,
    };
  }
}

// ============================================================================
// Factory Functions
// ============================================================================

export function createSceneDiffEngine(options?: DiffOptions): SceneDiffEngine {
  return new SceneDiffEngine(options);
}

export function createDeltaBatchProcessor(
  batchSize?: number,
  batchTimeout?: number
): DeltaBatchProcessor {
  return new DeltaBatchProcessor(batchSize, batchTimeout);
}

export function createPerformanceMonitor(): SceneDiffPerformanceMonitor {
  return new SceneDiffPerformanceMonitor();
}
