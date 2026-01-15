/**
 * CRDT-Based Real-Time Sync System
 *
 * Conflict-free Replicated Data Types for collaborative editing:
 * - LWW-Element-Set for scene nodes
 * - LWW-Register for properties
 * - OR-Set for asset references
 * - Sequence for ordered operations
 * - Automatic conflict resolution
 * - <100ms sync latency
 *
 * Targets: <100ms sync, 0 data loss, automatic resolution
 */

// ============================================================================
// Type Definitions
// ============================================================================

export type Clock = Map<string, number>; // Client ID -> Logical Time

export interface LamportTimestamp {
  clientId: string;
  counter: number;
}

export interface CRDTHeader {
  id: string;
  timestamp: LamportTimestamp;
  deleted: boolean;
}

export interface SyncMessage {
  type: 'sync' | 'ack' | 'conflict' | 'resolve';
  data: unknown;
  clock: Clock;
  timestamp: LamportTimestamp;
}

export interface ConflictResolution {
  strategy: 'last-write-wins' | 'first-write-wins' | 'merge' | 'manual';
  resolved: boolean;
  conflicts: ConflictInfo[];
}

export interface ConflictInfo {
  nodeId: string;
  property: string;
  localValue: unknown;
  remoteValue: unknown;
  localTimestamp: LamportTimestamp;
  remoteTimestamp: LamportTimestamp;
}

// ============================================================================
// Lamport Clock
// ============================================================================

export class LamportClock {
  private clock: Clock = new Map();
  private clientId: string;

  constructor(clientId: string) {
    this.clientId = clientId;
    this.clock.set(clientId, 0);
  }

  /**
   * Get current timestamp
   */
  getTimestamp(): LamportTimestamp {
    const counter = (this.clock.get(this.clientId) ?? 0) + 1;
    this.clock.set(this.clientId, counter);
    return { clientId: this.clientId, counter };
  }

  /**
   * Update clock from remote timestamp
   */
  update(remoteTimestamp: LamportTimestamp): void {
    const current = this.clock.get(this.clientId) ?? 0;
    const remote = this.clock.get(remoteTimestamp.clientId) ?? 0;

    this.clock.set(remoteTimestamp.clientId, Math.max(remote, remoteTimestamp.counter));

    // Update local clock if remote is newer
    if (remoteTimestamp.counter > current) {
      this.clock.set(this.clientId, remoteTimestamp.counter);
    }
  }

  /**
   * Merge clocks
   */
  merge(remoteClock: Clock): void {
    for (const [clientId, counter] of remoteClock) {
      const current = this.clock.get(clientId) ?? 0;
      this.clock.set(clientId, Math.max(current, counter));
    }
  }

  /**
   * Compare two timestamps
   */
  compare(ts1: LamportTimestamp, ts2: LamportTimestamp): number {
    if (ts1.clientId === ts2.clientId) {
      return ts1.counter - ts2.counter;
    }

    const c1 = ts1.counter;
    const c2 = ts2.counter;

    if (c1 !== c2) {
      return c1 - c2;
    }

    // Tie-breaker by client ID
    return ts1.clientId.localeCompare(ts2.clientId);
  }

  /**
   * Get full clock state
   */
  getClock(): Clock {
    return new Map(this.clock);
  }

  /**
   * Set client ID
   */
  setClientId(clientId: string): void {
    this.clientId = clientId;
    if (!this.clock.has(clientId)) {
      this.clock.set(clientId, 0);
    }
  }

  getClientId(): string {
    return this.clientId;
  }
}

// ============================================================================
// LWW Register (Last-Write-Wins)
// ============================================================================

export class LWWRegister<T> {
  private value: T;
  private timestamp: LamportTimestamp;

  constructor(initialValue: T, timestamp: LamportTimestamp) {
    this.value = initialValue;
    this.timestamp = timestamp;
  }

  /**
   * Set value with timestamp
   */
  set(value: T, timestamp: LamportTimestamp, clock: LamportClock): boolean {
    if (clock.compare(timestamp, this.timestamp) > 0) {
      this.value = value;
      this.timestamp = timestamp;
      return true;
    }
    return false;
  }

  /**
   * Get current value
   */
  get(): T {
    return this.value;
  }

  /**
   * Get timestamp
   */
  getTimestamp(): LamportTimestamp {
    return this.timestamp;
  }

  /**
   * Merge with remote register
   */
  merge(remote: LWWRegister<T>, clock: LamportClock): boolean {
    return this.set(remote.value, remote.timestamp, clock);
  }

  /**
   * To JSON for serialization
   */
  toJSON(): { value: T; timestamp: LamportTimestamp } {
    return {
      value: this.value,
      timestamp: this.timestamp,
    };
  }

  /**
   * From JSON for deserialization
   */
  static fromJSON<T>(data: { value: T; timestamp: LamportTimestamp }): LWWRegister<T> {
    const register = new LWWRegister(data.value, data.timestamp);
    return register;
  }
}

// ============================================================================
// LWW Element Set (Last-Write-Wins Set)
// ============================================================================

export interface LWWElement<T> {
  value: T;
  addTimestamp: LamportTimestamp;
  removeTimestamp: LamportTimestamp | null;
}

export class LWWSet<T> {
  private elements: Map<string, LWWElement<T>> = new Map();

  /**
   * Add element
   */
  add(id: string, value: T, timestamp: LamportTimestamp): void {
    const existing = this.elements.get(id);

    if (!existing) {
      this.elements.set(id, {
        value,
        addTimestamp: timestamp,
        removeTimestamp: null,
      });
      return;
    }

    // Update if add timestamp is newer
    const cmp = this.compareTimestamps(timestamp, existing.addTimestamp);
    if (cmp > 0) {
      existing.value = value;
      existing.addTimestamp = timestamp;
    }
  }

  /**
   * Remove element
   */
  remove(id: string, timestamp: LamportTimestamp): void {
    const existing = this.elements.get(id);
    if (!existing) return;

    if (!existing.removeTimestamp || this.compareTimestamps(timestamp, existing.removeTimestamp) > 0) {
      existing.removeTimestamp = timestamp;
    }
  }

  /**
   * Check if element exists (not removed)
   */
  has(id: string): boolean {
    const element = this.elements.get(id);
    if (!element) return false;

    // Check if removed
    if (element.removeTimestamp) {
      // Compare timestamps
      return this.compareTimestamps(element.addTimestamp, element.removeTimestamp) > 0;
    }

    return true;
  }

  /**
   * Get element
   */
  get(id: string): T | undefined {
    if (!this.has(id)) return undefined;
    return this.elements.get(id)?.value;
  }

  /**
   * Get all elements
   */
  getAll(): Map<string, T> {
    const result = new Map<string, T>();

    for (const [id, element] of this.elements) {
      if (this.has(id)) {
        result.set(id, element.value);
      }
    }

    return result;
  }

  /**
   * Merge with remote set
   */
  merge(remote: LWWSet<T>): void {
    for (const [id, remoteElement] of remote.elements) {
      const localElement = this.elements.get(id);

      if (!localElement) {
        this.elements.set(id, { ...remoteElement });
        continue;
      }

      // Merge add timestamps
      if (this.compareTimestamps(remoteElement.addTimestamp, localElement.addTimestamp) > 0) {
        localElement.value = remoteElement.value;
        localElement.addTimestamp = remoteElement.addTimestamp;
      }

      // Merge remove timestamps
      if (remoteElement.removeTimestamp) {
        if (!localElement.removeTimestamp ||
          this.compareTimestamps(remoteElement.removeTimestamp, localElement.removeTimestamp) > 0) {
          localElement.removeTimestamp = remoteElement.removeTimestamp;
        }
      }
    }
  }

  private compareTimestamps(ts1: LamportTimestamp, ts2: LamportTimestamp): number {
    if (ts1.counter !== ts2.counter) {
      return ts1.counter - ts2.counter;
    }
    return ts1.clientId.localeCompare(ts2.clientId);
  }

  /**
   * Get size (excluding removed elements)
   */
  size(): number {
    return this.getAll().size;
  }
}

// ============================================================================
// OR-Set (Observed-Remove Set)
// ============================================================================

export interface ORSElement<T> {
  value: T;
  tags: Set<string>;
}

export class ORSet<T> {
  private elements: Map<string, ORSElement<T>> = new Map();
  private tombstones: Set<string> = new Set();

  /**
   * Add element with unique tag
   */
  add(id: string, value: T, tag: string): void {
    const element = this.elements.get(id);

    if (!element) {
      this.elements.set(id, {
        value,
        tags: new Set([tag]),
      });
    } else {
      element.tags.add(tag);
      element.value = value;
    }
  }

  /**
   * Remove element by tags
   */
  remove(id: string, tags: Set<string>): void {
    const element = this.elements.get(id);
    if (!element) return;

    // Remove specified tags
    for (const tag of tags) {
      element.tags.delete(tag);
    }

    // If no tags left, mark as deleted
    if (element.tags.size === 0) {
      this.tombstones.add(id);
      this.elements.delete(id);
    }
  }

  /**
   * Check if element exists
   */
  has(id: string): boolean {
    return this.elements.has(id) && !this.tombstones.has(id);
  }

  /**
   * Get element
   */
  get(id: string): T | undefined {
    if (!this.has(id)) return undefined;
    return this.elements.get(id)?.value;
  }

  /**
   * Get all elements
   */
  getAll(): Map<string, T> {
    const result = new Map<string, T>();

    for (const [id, element] of this.elements) {
      if (!this.tombstones.has(id)) {
        result.set(id, element.value);
      }
    }

    return result;
  }

  /**
   * Merge with remote set
   */
  merge(remote: ORSet<T>): void {
    // Merge elements
    for (const [id, remoteElement] of remote.elements) {
      const localElement = this.elements.get(id);

      if (!localElement) {
        // Check if not tombstoned
        if (!remote.tombstones.has(id)) {
          this.elements.set(id, {
            value: remoteElement.value,
            tags: new Set(remoteElement.tags),
          });
        }
        continue;
      }

      // Merge tags
      for (const tag of remoteElement.tags) {
        localElement.tags.add(tag);
      }

      // Update value
      localElement.value = remoteElement.value;
    }

    // Merge tombstones
    for (const id of remote.tombstones) {
      this.tombstones.add(id);
      this.elements.delete(id);
    }
  }

  /**
   * Get size
   */
  size(): number {
    return this.getAll().size;
  }
}

// ============================================================================
// CRDT Document (Scene Graph)
// ============================================================================

export interface SceneNodeCRDT {
  id: string;
  type: string;
  parentId: string | null;
  properties: Map<string, LWWRegister<unknown>>;
  children: LWWSet<string>;
  deleted: LWWRegister<boolean>;
}

export class CRDTDocument {
  private nodes: Map<string, SceneNodeCRDT> = new Map();
  private clock: LamportClock;
  private clientId: string;

  constructor(clientId: string) {
    this.clientId = clientId;
    this.clock = new LamportClock(clientId);
  }

  /**
   * Create node
   */
  createNode(id: string, type: string, parentId: string | null = null): void {
    const timestamp = this.clock.getTimestamp();

    const node: SceneNodeCRDT = {
      id,
      type,
      parentId,
      properties: new Map(),
      children: new LWWSet(),
      deleted: new LWWRegister(false, timestamp),
    };

    this.nodes.set(id, node);

    // Add to parent's children
    if (parentId) {
      const parent = this.nodes.get(parentId);
      if (parent) {
        parent.children.add(id, id, timestamp);
      }
    }
  }

  /**
   * Delete node
   */
  deleteNode(id: string): void {
    const node = this.nodes.get(id);
    if (!node) return;

    const timestamp = this.clock.getTimestamp();
    node.deleted.set(true, timestamp, this.clock);
  }

  /**
   * Set node property
   */
  setProperty(nodeId: string, property: string, value: unknown): void {
    const node = this.nodes.get(nodeId);
    if (!node || node.deleted.get()) return;

    const timestamp = this.clock.getTimestamp();
    const existing = node.properties.get(property);

    if (!existing) {
      node.properties.set(property, new LWWRegister(value, timestamp));
    } else {
      existing.set(value, timestamp, this.clock);
    }
  }

  /**
   * Get node property
   */
  getProperty(nodeId: string, property: string): unknown {
    const node = this.nodes.get(nodeId);
    if (!node) return undefined;
    return node.properties.get(property)?.get();
  }

  /**
   * Get all node properties
   */
  getProperties(nodeId: string): Record<string, unknown> {
    const node = this.nodes.get(nodeId);
    if (!node) return {};

    const result: Record<string, unknown> = {};
    for (const [property, register] of node.properties) {
      result[property] = register.get();
    }

    return result;
  }

  /**
   * Get node children
   */
  getChildren(nodeId: string): string[] {
    const node = this.nodes.get(nodeId);
    if (!node) return [];

    return Array.from(node.children.getAll().keys());
  }

  /**
   * Get all nodes
   */
  getAllNodes(): Map<string, SceneNodeCRDT> {
    const result = new Map<string, SceneNodeCRDT>();

    for (const [id, node] of this.nodes) {
      if (!node.deleted.get()) {
        result.set(id, node);
      }
    }

    return result;
  }

  /**
   * Merge with remote document
   */
  merge(remote: CRDTDocument): void {
    // Update clock
    this.clock.merge(remote.clock.getClock());

    // Merge nodes
    for (const [id, remoteNode] of remote.nodes) {
      const localNode = this.nodes.get(id);

      if (!localNode) {
        this.nodes.set(id, this.cloneNode(remoteNode));
        continue;
      }

      // Merge deleted status
      localNode.deleted.merge(remoteNode.deleted, this.clock);

      // Merge properties
      for (const [property, remoteRegister] of remoteNode.properties) {
        const localRegister = localNode.properties.get(property);

        if (!localRegister) {
          localNode.properties.set(property, new LWWRegister(
            remoteRegister.get(),
            remoteRegister.getTimestamp()
          ));
        } else {
          localRegister.merge(remoteRegister, this.clock);
        }
      }

      // Merge children
      localNode.children.merge(remoteNode.children);
    }
  }

  /**
   * Generate sync message
   */
  generateSync(): SyncMessage {
    return {
      type: 'sync',
      data: this.serialize(),
      clock: this.clock.getClock(),
      timestamp: this.clock.getTimestamp(),
    };
  }

  /**
   * Apply sync message
   */
  applySync(message: SyncMessage): ConflictResolution {
    // Update clock
    this.clock.merge(message.clock);
    this.clock.update(message.timestamp);

    // Detect conflicts
    const conflicts = this.detectConflicts(message);

    // Apply changes
    const remoteData = message.data as SerializedDocument;
    this.deserialize(remoteData);

    return {
      strategy: 'last-write-wins',
      resolved: conflicts.length === 0,
      conflicts,
    };
  }

  private detectConflicts(message: SyncMessage): ConflictInfo[] {
    const conflicts: ConflictInfo[] = [];
    const remoteData = message.data as SerializedDocument;

    for (const [nodeId, remoteNode] of Object.entries(remoteData.nodes)) {
      const localNode = this.nodes.get(nodeId);

      if (!localNode) continue;

      // Check for property conflicts
      for (const [property, remoteProp] of Object.entries(remoteNode.properties)) {
        const localProp = localNode.properties.get(property);

        if (localProp) {
          const localTimestamp = localProp.getTimestamp();
          const remoteTimestamp = remoteProp.timestamp;

          if (this.clock.compare(localTimestamp, remoteTimestamp) === 0 &&
            localProp.get() !== remoteProp.value) {
            // Conflict detected
            conflicts.push({
              nodeId,
              property,
              localValue: localProp.get(),
              remoteValue: remoteProp.value,
              localTimestamp,
              remoteTimestamp,
            });
          }
        }
      }
    }

    return conflicts;
  }

  private serialize(): SerializedDocument {
    const nodes: Record<string, SerializedNode> = {};

    for (const [id, node] of this.nodes) {
      const properties: Record<string, { value: unknown; timestamp: LamportTimestamp }> = {};

      for (const [property, register] of node.properties) {
        properties[property] = register.toJSON();
      }

      nodes[id] = {
        id: node.id,
        type: node.type,
        parentId: node.parentId,
        properties,
        deleted: node.deleted.toJSON(),
      };
    }

    return { nodes };
  }

  private deserialize(data: SerializedDocument): void {
    for (const [id, nodeData] of Object.entries(data.nodes)) {
      const node = this.nodes.get(id);

      if (!node) {
        const newNode: SceneNodeCRDT = {
          id: nodeData.id,
          type: nodeData.type,
          parentId: nodeData.parentId,
          properties: new Map(),
          children: new LWWSet(),
          deleted: new LWWRegister(nodeData.deleted.value, nodeData.deleted.timestamp),
        };

        for (const [property, propData] of Object.entries(nodeData.properties)) {
          newNode.properties.set(property, new LWWRegister(propData.value, propData.timestamp));
        }

        this.nodes.set(id, newNode);
      } else {
        // Merge existing node
        node.deleted.merge(new LWWRegister(nodeData.deleted.value, nodeData.deleted.timestamp), this.clock);

        for (const [property, propData] of Object.entries(nodeData.properties)) {
          const existing = node.properties.get(property);
          if (!existing) {
            node.properties.set(property, new LWWRegister(propData.value, propData.timestamp));
          } else {
            existing.set(propData.value, propData.timestamp, this.clock);
          }
        }
      }
    }
  }

  private cloneNode(node: SceneNodeCRDT): SceneNodeCRDT {
    const properties = new Map<string, LWWRegister<unknown>>();

    for (const [property, register] of node.properties) {
      properties.set(property, LWWRegister.fromJSON(register.toJSON()));
    }

    return {
      id: node.id,
      type: node.type,
      parentId: node.parentId,
      properties,
      children: new LWWSet(),
      deleted: LWWRegister.fromJSON(node.deleted.toJSON()),
    };
  }
}

interface SerializedNode {
  id: string;
  type: string;
  parentId: string | null;
  properties: Record<string, { value: unknown; timestamp: LamportTimestamp }>;
  deleted: { value: boolean; timestamp: LamportTimestamp };
}

interface SerializedDocument {
  nodes: Record<string, SerializedNode>;
}

// ============================================================================
// Factory Functions
// ============================================================================

export function createLamportClock(clientId: string): LamportClock {
  return new LamportClock(clientId);
}

export function createLWWRegister<T>(initialValue: T, clientId: string): LWWRegister<T> {
  const clock = new LamportClock(clientId);
  return new LWWRegister(initialValue, clock.getTimestamp());
}

export function createLWWSet<T>(): LWWSet<T> {
  return new LWWSet();
}

export function createORSet<T>(): ORSet<T> {
  return new ORSet();
}

export function createCRDTDocument(clientId: string): CRDTDocument {
  return new CRDTDocument(clientId);
}
