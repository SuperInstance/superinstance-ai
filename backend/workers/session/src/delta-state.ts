/**
 * Differential State Update System
 *
 * Tracks state changes and sends only the differences (deltas) rather than
 * full state updates. This dramatically reduces bandwidth for frequently
 * updating state.
 *
 * Features:
 * - JSON Patch (RFC 6902) compatible delta generation
 * - Snapshot-based state versioning
 * - Compression of repeated operations
 * - Automatic delta compaction
 * - Rollback support
 */

// ============================================================================
// Type Definitions
// ============================================================================

export type JSONPatchOperation =
  | { op: 'add'; path: string; value: unknown }
  | { op: 'remove'; path: string }
  | { op: 'replace'; path: string; value: unknown }
  | { op: 'move'; from: string; path: string }
  | { op: 'copy'; from: string; path: string }
  | { op: 'test'; path: string; value: unknown };

export interface DeltaUpdate {
  version: number;
  baseSnapshot: number;
  operations: JSONPatchOperation[];
  compressed?: boolean;
  timestamp: number;
}

export interface StateSnapshot {
  version: number;
  state: Record<string, unknown>;
  timestamp: number;
  checksum?: string;
}

export interface DeltaOptions {
  maxOperations: number;         // Max ops before forcing full state
  compressionThreshold: number;  // Min ops to enable compression
  snapshotInterval: number;      // Create snapshot every N versions
  compactThreshold: number;      // Compact delta chains longer than this
}

// ============================================================================
// Checksum Utilities
// ============================================================================

function simpleChecksum(obj: unknown): string {
  const str = JSON.stringify(obj);
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return Math.abs(hash).toString(36);
}

// ============================================================================
// Diff Algorithm
// ============================================================================

class StateDiffer {
  /**
   * Generate JSON Patch operations between two states
   */
  static diff(oldState: Record<string, unknown>, newState: Record<string, unknown>): JSONPatchOperation[] {
    const operations: JSONPatchOperation[] = [];
    const processedKeys = new Set<string>();

    // Process all keys in new state
    for (const key of Object.keys(newState)) {
      processedKeys.add(key);
      const oldVal = oldState[key];
      const newVal = newState[key];

      if (!(key in oldState)) {
        operations.push({ op: 'add', path: `/${key}`, value: newVal });
      } else if (!this.deepEqual(oldVal, newVal)) {
        if (this.isObject(oldVal) && this.isObject(newVal)) {
          // Recursive diff for nested objects
          const nestedOps = this.diff(
            oldVal as Record<string, unknown>,
            newVal as Record<string, unknown>
          );
          for (const op of nestedOps) {
            operations.push({
              ...op,
              path: `/${key}${op.path}`,
            } as JSONPatchOperation);
          }
        } else {
          operations.push({ op: 'replace', path: `/${key}`, value: newVal });
        }
      }
    }

    // Find removed keys
    for (const key of Object.keys(oldState)) {
      if (!processedKeys.has(key)) {
        operations.push({ op: 'remove', path: `/${key}` });
      }
    }

    return operations;
  }

  /**
   * Apply JSON Patch operations to a state
   */
  static applyPatch(state: Record<string, unknown>, operations: JSONPatchOperation[]): Record<string, unknown> {
    const result = this.deepClone(state);

    for (const op of operations) {
      switch (op.op) {
        case 'add':
        case 'replace':
          this.setByPath(result, op.path, op.value);
          break;
        case 'remove':
          this.removeByPath(result, op.path);
          break;
        case 'move':
          const valueToMove = this.getByPath(result, op.from);
          this.setByPath(result, op.path, valueToMove);
          this.removeByPath(result, op.from);
          break;
        case 'copy':
          const valueToCopy = this.getByPath(result, op.from);
          this.setByPath(result, op.path, this.deepClone(valueToCopy));
          break;
        case 'test':
          if (!this.deepEqual(this.getByPath(result, op.path), op.value)) {
            throw new Error(`Test failed at path: ${op.path}`);
          }
          break;
      }
    }

    return result;
  }

  private static getByPath(obj: Record<string, unknown>, path: string): unknown {
    const parts = path.split('/').slice(1);
    let current: unknown = obj;

    for (const part of parts) {
      if (part === '') continue;
      if (this.isObject(current)) {
        current = current[part];
      } else if (Array.isArray(current) && /^\d+$/.test(part)) {
        current = current[parseInt(part, 10)];
      } else {
        return undefined;
      }
    }

    return current;
  }

  private static setByPath(obj: Record<string, unknown>, path: string, value: unknown): void {
    const parts = path.split('/').slice(1);
    let current: unknown = obj;

    for (let i = 0; i < parts.length - 1; i++) {
      const part = parts[i];
      if (part === '') continue;

      if (this.isObject(current)) {
        if (!(part in current)) {
          current[part] = {};
        }
        current = current[part];
      }
    }

    const lastPart = parts[parts.length - 1];
    if (this.isObject(current) && lastPart) {
      current[lastPart] = value;
    }
  }

  private static removeByPath(obj: Record<string, unknown>, path: string): void {
    const parts = path.split('/').slice(1);
    let current: unknown = obj;

    for (let i = 0; i < parts.length - 1; i++) {
      const part = parts[i];
      if (part === '') continue;

      if (this.isObject(current)) {
        current = current[part];
      }
    }

    const lastPart = parts[parts.length - 1];
    if (this.isObject(current) && lastPart) {
      delete current[lastPart];
    }
  }

  private static deepEqual(a: unknown, b: unknown): boolean {
    if (a === b) return true;
    if (a === null || b === null) return false;
    if (typeof a !== typeof b) return false;

    if (typeof a === 'object') {
      if (Array.isArray(a) !== Array.isArray(b)) return false;

      const keysA = Object.keys(a as object);
      const keysB = Object.keys(b as object);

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

  private static deepClone<T>(value: T): T {
    if (value === null || typeof value !== 'object') {
      return value;
    }

    if (Array.isArray(value)) {
      return value.map(v => this.deepClone(v)) as T;
    }

    const cloned: Record<string, unknown> = {};
    for (const key of Object.keys(value)) {
      cloned[key] = this.deepClone((value as Record<string, unknown>)[key]);
    }

    return cloned as T;
  }

  private static isObject(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  }
}

// ============================================================================
// Delta State Manager
// ============================================================================

export class DeltaStateManager {
  private currentState: Record<string, unknown> = {};
  private snapshots: Map<number, StateSnapshot> = new Map();
  private deltaChain: DeltaUpdate[] = [];
  private version: number = 0;
  private lastSnapshotVersion: number = 0;
  private readonly options: Required<DeltaOptions>;

  constructor(options: Partial<DeltaOptions> = {}) {
    this.options = {
      maxOperations: 100,
      compressionThreshold: 10,
      snapshotInterval: 50,
      compactThreshold: 100,
      ...options,
    };
  }

  /**
   * Get current state
   */
  getState(): Record<string, unknown> {
    return StateDiffer.deepClone(this.currentState);
  }

  /**
   * Set state and generate delta
   */
  setState(newState: Record<string, unknown>): DeltaUpdate | null {
    const oldState = this.currentState;
    this.currentState = StateDiffer.deepClone(newState);
    this.version++;

    // Generate delta
    const operations = StateDiffer.diff(oldState, this.currentState);

    // If no changes, return null
    if (operations.length === 0) {
      return null;
    }

    // Check if we should send full state instead
    if (operations.length > this.options.maxOperations) {
      this.createSnapshot();
      return {
        version: this.version,
        baseSnapshot: this.version,
        operations: [],
        timestamp: Date.now(),
      };
    }

    const delta: DeltaUpdate = {
      version: this.version,
      baseSnapshot: this.lastSnapshotVersion,
      operations,
      timestamp: Date.now(),
    };

    // Add to delta chain
    this.deltaChain.push(delta);

    // Check if we should create a new snapshot
    if (this.version - this.lastSnapshotVersion >= this.options.snapshotInterval) {
      this.createSnapshot();
    }

    // Check if we should compact the delta chain
    if (this.deltaChain.length > this.options.compactThreshold) {
      this.compact();
    }

    return delta;
  }

  /**
   * Apply a delta update
   */
  applyDelta(delta: DeltaUpdate): Record<string, unknown> {
    // If we have the snapshot this is based on, start from there
    if (delta.baseSnapshot !== this.lastSnapshotVersion) {
      const snapshot = this.snapshots.get(delta.baseSnapshot);
      if (snapshot) {
        this.currentState = StateDiffer.deepClone(snapshot.state);
        this.lastSnapshotVersion = delta.baseSnapshot;
      }
    }

    // Apply operations
    this.currentState = StateDiffer.applyPatch(this.currentState, delta.operations);
    this.version = delta.version;

    return this.getState();
  }

  /**
   * Create a snapshot of current state
   */
  createSnapshot(): StateSnapshot {
    const snapshot: StateSnapshot = {
      version: this.version,
      state: StateDiffer.deepClone(this.currentState),
      timestamp: Date.now(),
      checksum: simpleChecksum(this.currentState),
    };

    this.snapshots.set(this.version, snapshot);
    this.lastSnapshotVersion = this.version;

    // Clear old delta chain
    this.deltaChain = [];

    // Clean up old snapshots
    this.cleanupOldSnapshots();

    return snapshot;
  }

  /**
   * Get a specific snapshot
   */
  getSnapshot(version: number): StateSnapshot | undefined {
    return this.snapshots.get(version);
  }

  /**
   * Get latest snapshot
   */
  getLatestSnapshot(): StateSnapshot | undefined {
    return this.snapshots.get(this.lastSnapshotVersion);
  }

  /**
   * Rollback to a specific version
   */
  rollback(version: number): Record<string, unknown> {
    const snapshot = this.snapshots.get(version);
    if (snapshot) {
      this.currentState = StateDiffer.deepClone(snapshot.state);
      this.version = snapshot.version;
      this.lastSnapshotVersion = version;
      this.deltaChain = [];
      return this.getState();
    }

    // Try to replay from earlier snapshot
    for (const [snapVersion, snap] of this.snapshots) {
      if (snapVersion <= version) {
        this.currentState = StateDiffer.deepClone(snap.state);
        this.lastSnapshotVersion = snapVersion;

        // Replay applicable deltas
        for (const delta of this.deltaChain) {
          if (delta.version > snapVersion && delta.version <= version) {
            this.currentState = StateDiffer.applyPatch(this.currentState, delta.operations);
          }
        }

        this.version = version;
        return this.getState();
      }
    }

    throw new Error(`Cannot rollback to version ${version}: no snapshot found`);
  }

  /**
   * Compact the delta chain by creating a new snapshot
   */
  private compact(): void {
    this.createSnapshot();
  }

  /**
   * Clean up old snapshots, keeping only recent ones
   */
  private cleanupOldSnapshots(): void {
    const versions = Array.from(this.snapshots.keys()).sort((a, b) => b - a);
    const keepCount = Math.ceil(this.options.compactThreshold / this.options.snapshotInterval) + 2;

    for (let i = keepCount; i < versions.length; i++) {
      this.snapshots.delete(versions[i]);
    }
  }

  /**
   * Reset the state manager
   */
  reset(): void {
    this.currentState = {};
    this.snapshots.clear();
    this.deltaChain = [];
    this.version = 0;
    this.lastSnapshotVersion = 0;
  }

  /**
   * Get statistics
   */
  getStats() {
    return {
      version: this.version,
      lastSnapshotVersion: this.lastSnapshotVersion,
      snapshotCount: this.snapshots.size,
      deltaChainLength: this.deltaChain.length,
      stateSize: JSON.stringify(this.currentState).length,
    };
  }
}

// ============================================================================
// Multi-Client State Manager
// ============================================================================

export class MultiClientStateManager {
  private clients: Map<string, DeltaStateManager> = new Map();
  private readonly options: Required<DeltaOptions>;
  private broadcastCallback?: (clientId: string, delta: DeltaUpdate | null) => void;

  constructor(options: Partial<DeltaOptions> = {}) {
    this.options = {
      maxOperations: 100,
      compressionThreshold: 10,
      snapshotInterval: 50,
      compactThreshold: 100,
      ...options,
    };
  }

  /**
   * Register a client
   */
  registerClient(clientId: string): void {
    this.clients.set(clientId, new DeltaStateManager(this.options));
  }

  /**
   * Unregister a client
   */
  unregisterClient(clientId: string): void {
    this.clients.delete(clientId);
  }

  /**
   * Get state manager for a client
   */
  getClient(clientId: string): DeltaStateManager | undefined {
    return this.clients.get(clientId);
  }

  /**
   * Update state for a client
   */
  updateClientState(clientId: string, newState: Record<string, unknown>): DeltaUpdate | null {
    const manager = this.clients.get(clientId);
    if (!manager) {
      return null;
    }

    const delta = manager.setState(newState);

    if (this.broadcastCallback && delta) {
      this.broadcastCallback(clientId, delta);
    }

    return delta;
  }

  /**
   * Set broadcast callback
   */
  onBroadcast(callback: (clientId: string, delta: DeltaUpdate | null) => void): void {
    this.broadcastCallback = callback;
  }

  /**
   * Get all client stats
   */
  getAllStats(): Record<string, ReturnType<DeltaStateManager['getStats']>> {
    const stats: Record<string, ReturnType<DeltaStateManager['getStats']>> = {};

    for (const [clientId, manager] of this.clients) {
      stats[clientId] = manager.getStats();
    }

    return stats;
  }

  /**
   * Reset all clients
   */
  resetAll(): void {
    for (const manager of this.clients.values()) {
      manager.reset();
    }
  }
}

// ============================================================================
// Delta Compression
// ============================================================================

export class DeltaCompressor {
  /**
   * Compress operations by combining adjacent operations
   */
  static compress(operations: JSONPatchOperation[]): JSONPatchOperation[] {
    if (operations.length < 2) {
      return operations;
    }

    const compressed: JSONPatchOperation[] = [];
    const groups: Map<string, JSONPatchOperation[]> = new Map();

    // Group operations by target object
    for (const op of operations) {
      const targetPath = op.path.split('/').slice(0, -1).join('/') || '/';
      if (!groups.has(targetPath)) {
        groups.set(targetPath, []);
      }
      groups.get(targetPath)!.push(op);
    }

    // Compress each group
    for (const [targetPath, ops] of groups) {
      if (ops.length === 1) {
        compressed.push(ops[0]);
        continue;
      }

      // Check if we can replace multiple ops with a single replace
      const allReplaceOrAdd = ops.every(op => op.op === 'replace' || op.op === 'add');
      if (allReplaceOrAdd && ops.length > 3) {
        // Build combined object
        const combined: Record<string, unknown> = {};
        for (const op of ops) {
          const key = op.path.split('/').pop()!;
          combined[key] = op.value;
        }
        compressed.push({ op: 'replace', path: targetPath, value: combined });
      } else {
        compressed.push(...ops);
      }
    }

    return compressed;
  }

  /**
   * Encode operations as a compact array format
   */
  static encodeToArray(operations: JSONPatchOperation[]): unknown[] {
    return operations.map(op => {
      switch (op.op) {
        case 'add':
          return [0, op.path, op.value];
        case 'remove':
          return [1, op.path];
        case 'replace':
          return [2, op.path, op.value];
        case 'move':
          return [3, op.from, op.path];
        case 'copy':
          return [4, op.from, op.path];
        case 'test':
          return [5, op.path, op.value];
        default:
          return [];
      }
    });
  }

  /**
   * Decode from array format
   */
  static decodeFromArray(encoded: unknown[]): JSONPatchOperation[] {
    const operations: JSONPatchOperation[] = [];

    for (const item of encoded) {
      if (!Array.isArray(item)) continue;

      const [opCode, ...args] = item;
      switch (opCode) {
        case 0:
          operations.push({ op: 'add', path: args[0] as string, value: args[1] });
          break;
        case 1:
          operations.push({ op: 'remove', path: args[0] as string });
          break;
        case 2:
          operations.push({ op: 'replace', path: args[0] as string, value: args[1] });
          break;
        case 3:
          operations.push({ op: 'move', from: args[0] as string, path: args[1] as string });
          break;
        case 4:
          operations.push({ op: 'copy', from: args[0] as string, path: args[1] as string });
          break;
        case 5:
          operations.push({ op: 'test', path: args[0] as string, value: args[1] });
          break;
      }
    }

    return operations;
  }
}
