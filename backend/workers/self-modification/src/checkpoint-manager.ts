/**
 * Checkpoint Manager
 *
 * Manages system checkpoints for version tracking and rollback.
 * Creates snapshots before modifications and tracks system evolution.
 *
 * @module checkpoint-manager
 */

import type {
  SystemCheckpoint,
  ComponentSnapshot,
  ModificationVersion,
  RollbackPoint,
} from './types';

// ============================================================================
// Types
// ============================================================================

export interface CheckpointOptions {
  /** Type of checkpoint to create */
  type: 'manual' | 'auto' | 'pre_modification' | 'scheduled';
  /** Description of the checkpoint */
  description?: string;
  /** Specific components to include (empty = all) */
  components?: string[];
  /** Whether to compress the checkpoint */
  compress?: boolean;
  /** Creator ID */
  createdBy?: string;
}

export interface CheckpointCreateResult {
  /** Whether checkpoint was created successfully */
  success: boolean;
  /** Checkpoint ID if successful */
  checkpointId?: string;
  /** Error message if failed */
  error?: string;
  /** Size of checkpoint in bytes */
  size?: number;
  /** Storage location */
  storageLocation?: string;
}

export interface CheckpointRestoreResult {
  /** Whether restore was successful */
  success: boolean;
  /** Files that were restored */
  restoredFiles: string[];
  /** Files that failed to restore */
  failedFiles: string[];
  /** Error message if failed */
  error?: string;
}

// ============================================================================
// Checkpoint Manager Class
// ============================================================================

export class CheckpointManager {
  private checkpoints: Map<string, SystemCheckpoint> = new Map();
  private versions: Map<string, ModificationVersion[]> = new Map();
  private currentVersion: Map<string, string> = new Map();
  private storagePath: string;

  constructor(storagePath: string = '/checkpoints') {
    this.storagePath = storagePath;
  }

  /**
   * Create a new system checkpoint
   */
  async createCheckpoint(options: CheckpointOptions): Promise<CheckpointCreateResult> {
    try {
      const checkpointId = this.generateCheckpointId();

      // Capture snapshots of all components
      const components = await this.captureComponentSnapshots(
        options.components
      );

      // Get current git hash if available
      const gitHash = await this.getCurrentGitHash();

      // Calculate size
      const size = this.calculateCheckpointSize(components);

      // Determine storage location
      const storageLocation = `${this.storagePath}/${checkpointId}`;

      // Create the checkpoint
      const checkpoint: SystemCheckpoint = {
        id: checkpointId,
        type: options.type,
        components,
        gitHash,
        createdAt: Date.now(),
        createdBy: options.createdBy || 'system',
        description: options.description || this.generateDescription(options),
        storageLocation,
        size,
      };

      // Store checkpoint
      this.checkpoints.set(checkpointId, checkpoint);

      // Persist to storage
      await this.persistCheckpoint(checkpoint, options.compress);

      return {
        success: true,
        checkpointId,
        size,
        storageLocation,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Restore from a checkpoint
   */
  async restoreCheckpoint(
    checkpointId: string
  ): Promise<CheckpointRestoreResult> {
    const checkpoint = this.checkpoints.get(checkpointId);

    if (!checkpoint) {
      return {
        success: false,
        restoredFiles: [],
        failedFiles: [],
        error: `Checkpoint not found: ${checkpointId}`,
      };
    }

    const restoredFiles: string[] = [];
    const failedFiles: string[] = [];

    try {
      // Restore each component snapshot
      for (const component of checkpoint.components) {
        const result = await this.restoreComponent(component);
        if (result.success) {
          restoredFiles.push(...result.files);
        } else {
          failedFiles.push(...result.files);
        }
      }

      // Update current version
      for (const component of checkpoint.components) {
        this.currentVersion.set(component.id, component.gitHash);
      }

      return {
        success: failedFiles.length === 0,
        restoredFiles,
        failedFiles,
      };
    } catch (error) {
      return {
        success: false,
        restoredFiles,
        failedFiles,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Create a version entry for a modification
   */
  async createVersion(
    proposalId: string,
    previousVersion: string,
    versionIncrement: 'major' | 'minor' | 'patch',
    gitHash?: string
  ): Promise<ModificationVersion> {
    const newVersion = this.incrementVersion(
      previousVersion,
      versionIncrement
    );

    const version: ModificationVersion = {
      id: this.generateVersionId(),
      proposalId,
      versionIncrement,
      previousVersion,
      newVersion,
      gitHash: gitHash || await this.getCurrentGitHash(),
      appliedAt: Date.now(),
      isActive: true,
    };

    // Deactivate previous versions for this proposal
    const existing = this.versions.get(proposalId) || [];
    for (const v of existing) {
      v.isActive = false;
    }

    // Add new version
    existing.push(version);
    this.versions.set(proposalId, existing);

    return version;
  }

  /**
   * Get all checkpoints
   */
  getCheckpoints(filter?: {
    type?: SystemCheckpoint['type'];
    limit?: number;
  }): SystemCheckpoint[] {
    let checkpoints = Array.from(this.checkpoints.values()).sort(
      (a, b) => b.createdAt - a.createdAt
    );

    if (filter?.type) {
      checkpoints = checkpoints.filter((c) => c.type === filter.type);
    }

    if (filter?.limit) {
      checkpoints = checkpoints.slice(0, filter.limit);
    }

    return checkpoints;
  }

  /**
   * Get a specific checkpoint
   */
  getCheckpoint(id: string): SystemCheckpoint | undefined {
    return this.checkpoints.get(id);
  }

  /**
   * Get versions for a proposal
   */
  getVersions(proposalId: string): ModificationVersion[] {
    return this.versions.get(proposalId) || [];
  }

  /**
   * Get the current active version
   */
  getCurrentVersion(proposalId: string): ModificationVersion | undefined {
    const versions = this.versions.get(proposalId) || [];
    return versions.find((v) => v.isActive);
  }

  /**
   * Delete a checkpoint
   */
  async deleteCheckpoint(id: string): Promise<boolean> {
    const checkpoint = this.checkpoints.get(id);
    if (!checkpoint) {
      return false;
    }

    // Don't allow deleting checkpoints that are actively referenced
    const activeVersion = Array.from(this.versions.values())
      .flat()
      .find((v) => v.gitHash === checkpoint.gitHash && v.isActive);

    if (activeVersion) {
      return false;
    }

    // Delete from storage
    await this.deleteCheckpointStorage(checkpoint);

    // Remove from memory
    this.checkpoints.delete(id);

    return true;
  }

  /**
   * Clean up old checkpoints
   */
  async cleanupOldCheckpoints(options: {
    maxAge?: number;
    maxCount?: number;
    keepTypes?: Array<SystemCheckpoint['type']>;
  }): Promise<number> {
    const now = Date.now();
    const maxAge = options.maxAge || 30 * 24 * 60 * 60 * 1000; // 30 days default
    let deleted = 0;

    const checkpoints = Array.from(this.checkpoints.values());

    for (const checkpoint of checkpoints) {
      // Skip if type should be kept
      if (options.keepTypes?.includes(checkpoint.type)) {
        continue;
      }

      // Delete if too old
      if (now - checkpoint.createdAt > maxAge) {
        if (await this.deleteCheckpoint(checkpoint.id)) {
          deleted++;
        }
      }
    }

    // Also enforce max count (keeping most recent)
    if (options.maxCount) {
      const sorted = checkpoints
        .filter((c) => !options.keepTypes?.includes(c.type))
        .sort((a, b) => b.createdAt - a.createdAt);

      for (let i = options.maxCount; i < sorted.length; i++) {
        if (await this.deleteCheckpoint(sorted[i].id)) {
          deleted++;
        }
      }
    }

    return deleted;
  }

  /**
   * Compare two checkpoints
   */
  compareCheckpoints(id1: string, id2: string): {
    added: string[];
    modified: string[];
    deleted: string[];
  } | null {
    const c1 = this.checkpoints.get(id1);
    const c2 = this.checkpoints.get(id2);

    if (!c1 || !c2) {
      return null;
    }

    const result = {
      added: [] as string[],
      modified: [] as string[],
      deleted: [] as string[],
    };

    const c1Files = new Map(
      c1.components.flatMap((comp) =>
        comp.files.map((f) => [`${comp.id}:${f}`, comp.checksum] as const)
      )
    );
    const c2Files = new Map(
      c2.components.flatMap((comp) =>
        comp.files.map((f) => [`${comp.id}:${f}`, comp.checksum] as const)
      )
    );

    // Find added and modified
    for (const [file, checksum] of c2Files.entries()) {
      if (!c1Files.has(file)) {
        result.added.push(file);
      } else if (c1Files.get(file) !== checksum) {
        result.modified.push(file);
      }
    }

    // Find deleted
    for (const [file] of c1Files.entries()) {
      if (!c2Files.has(file)) {
        result.deleted.push(file);
      }
    }

    return result;
  }

  // ============================================================================
  // Private Methods
  // ============================================================================

  /**
   * Capture snapshots of components
   */
  private async captureComponentSnapshots(
    componentIds?: string[]
  ): Promise<ComponentSnapshot[]> {
    // If no specific components, capture all known components
    const targets = componentIds || this.getKnownComponents();

    const snapshots: ComponentSnapshot[] = [];

    for (const componentId of targets) {
      const snapshot = await this.captureComponent(componentId);
      if (snapshot) {
        snapshots.push(snapshot);
      }
    }

    return snapshots;
  }

  /**
   * Capture a single component snapshot
   */
  private async captureComponent(
    componentId: string
  ): Promise<ComponentSnapshot | null> {
    // In a real implementation, this would:
    // 1. Scan the component directory
    // 2. Calculate checksums for all files
    // 3. Get the current git hash

    // For simulation, return a mock snapshot
    return {
      id: componentId,
      type: 'backend-worker',
      version: '1.0.0',
      gitHash: await this.getCurrentGitHash(),
      files: await this.getComponentFiles(componentId),
      checksum: this.generateChecksum(),
    };
  }

  /**
   * Get files for a component
   */
  private async getComponentFiles(componentId: string): Promise<string[]> {
    // In a real implementation, scan the directory
    return [
      `${componentId}/src/index.ts`,
      `${componentId}/src/types.ts`,
      `${componentId}/package.json`,
    ];
  }

  /**
   * Restore a component from a snapshot
   */
  private async restoreComponent(
    snapshot: ComponentSnapshot
  ): Promise<{ success: boolean; files: string[] }> {
    const files: string[] = [];

    try {
      // In a real implementation, this would:
      // 1. Checkout the specific git hash
      // 2. Or restore from backup storage
      // 3. Verify checksums

      for (const file of snapshot.files) {
        // Restore file
        files.push(file);
      }

      return { success: true, files };
    } catch {
      return { success: false, files };
    }
  }

  /**
   * Persist checkpoint to storage
   */
  private async persistCheckpoint(
    checkpoint: SystemCheckpoint,
    compress?: boolean
  ): Promise<void> {
    // In a real implementation, this would:
    // 1. Create a tar/zip archive
    // 2. Store in R2 or local filesystem
    // 3. Optionally compress

    console.log(
      `[CheckpointManager] Persisting checkpoint ${checkpoint.id} to ${checkpoint.storageLocation}`
    );
  }

  /**
   * Delete checkpoint storage
   */
  private async deleteCheckpointStorage(
    checkpoint: SystemCheckpoint
  ): Promise<void> {
    // In a real implementation, delete from storage
    console.log(
      `[CheckpointManager] Deleting checkpoint storage: ${checkpoint.storageLocation}`
    );
  }

  /**
   * Get current git hash
   */
  private async getCurrentGitHash(): Promise<string> {
    // In a real implementation, run: git rev-parse HEAD
    return 'git_' + this.generateChecksum();
  }

  /**
   * Calculate checkpoint size
   */
  private calculateCheckpointSize(components: ComponentSnapshot[]): number {
    // Estimate size based on component count
    return components.reduce((sum, c) => sum + c.files.length * 1000, 0);
  }

  /**
   * Generate description for checkpoint
   */
  private generateDescription(options: CheckpointOptions): string {
    const typeDesc: Record<string, string> = {
      manual: 'Manual checkpoint created by user',
      auto: 'Automatic checkpoint',
      pre_modification: 'Pre-modification checkpoint',
      scheduled: 'Scheduled checkpoint',
    };

    return options.description || typeDesc[options.type] || 'Checkpoint';
  }

  /**
   * Increment semantic version
   */
  private incrementVersion(
    version: string,
    increment: 'major' | 'minor' | 'patch'
  ): string {
    const parts = version.split('.').map(Number);

    switch (increment) {
      case 'major':
        return `${parts[0] + 1}.0.0`;
      case 'minor':
        return `${parts[0]}.${parts[1] + 1}.0`;
      case 'patch':
        return `${parts[0]}.${parts[1]}.${parts[2] + 1}`;
    }
  }

  /**
   * Get known components in the system
   */
  private getKnownComponents(): string[] {
    return [
      'self-modification',
      'memory',
      'slm-swarm',
      'agent-director',
      'langgraph',
      // Add other components as needed
    ];
  }

  /**
   * Generate checksum
   */
  private generateChecksum(): string {
    return Math.random().toString(36).substring(2, 18);
  }

  private generateCheckpointId(): string {
    return `ckpt_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }

  private generateVersionId(): string {
    return `ver_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }

  // ============================================================================
  // Statistics
  // ============================================================================

  getStatistics(): {
    totalCheckpoints: number;
    totalSize: number;
    checkpointsByType: Record<string, number>;
    oldestCheckpoint?: number;
    newestCheckpoint?: number;
  } {
    const checkpoints = Array.from(this.checkpoints.values());

    const byType: Record<string, number> = {};
    for (const c of checkpoints) {
      byType[c.type] = (byType[c.type] || 0) + 1;
    }

    return {
      totalCheckpoints: checkpoints.length,
      totalSize: checkpoints.reduce((sum, c) => sum + c.size, 0),
      checkpointsByType: byType,
      oldestCheckpoint: checkpoints.length > 0
        ? Math.min(...checkpoints.map((c) => c.createdAt))
        : undefined,
      newestCheckpoint: checkpoints.length > 0
        ? Math.max(...checkpoints.map((c) => c.createdAt))
        : undefined,
    };
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let defaultManager: CheckpointManager | null = null;

export function getCheckpointManager(storagePath?: string): CheckpointManager {
  if (!defaultManager) {
    defaultManager = new CheckpointManager(storagePath);
  }
  return defaultManager;
}

export function resetCheckpointManager(): void {
  defaultManager = null;
}
