/**
 * Rollback System
 *
 * Manages rollback capability for applied modifications.
 * Supports git-based and backup-based rollback strategies.
 *
 * @module rollback-system
 */

import type {
  ModificationProposal,
  ModificationVersion,
  SystemCheckpoint,
  FileChange,
} from './types';

// ============================================================================
// Types
// ============================================================================

export interface RollbackOptions {
  /** Method to use for rollback */
  method: 'git_revert' | 'backup_restore' | 'manual';
  /** Whether to create a checkpoint before rolling back */
  createCheckpoint: boolean;
  /** Reason for rollback */
  reason?: string;
}

export interface RollbackResult {
  /** Whether rollback was successful */
  success: boolean;
  /** Method used */
  method: string;
  /** Files that were rolled back */
  rolledBackFiles: string[];
  /** Files that failed to rollback */
  failedFiles: Array<{ path: string; error: string }>;
  /** New checkpoint ID if created */
  checkpointId?: string;
  /** Error message if failed */
  error?: string;
}

export interface RollbackPoint {
  /** Unique identifier for this rollback point */
  id: string;
  /** Proposal ID this rollback point corresponds to */
  proposalId: string;
  /** Git commit hash */
  gitHash?: string;
  /** Checkpoint ID */
  checkpointId?: string;
  /** Files in this rollback point */
  files: RollbackFile[];
  /** Timestamp created */
  createdAt: number;
  /** Whether this rollback point is active */
  isActive: boolean;
  /** Description */
  description?: string;
}

export interface RollbackFile {
  /** File path */
  path: string;
  /** Original content */
  originalContent: string;
  /** Checksum for verification */
  checksum: string;
  /** File size */
  size: number;
}

// ============================================================================
// Rollback System Class
// ============================================================================

export class RollbackSystem {
  private rollbackPoints: Map<string, RollbackPoint> = new Map();
  private activeRollbackPoint: string | null = null;
  private workingDirectory: string;

  constructor(workingDirectory: string = '/mnt/c/cognitivemill') {
    this.workingDirectory = workingDirectory;
  }

  /**
   * Create a rollback point before applying changes
   */
  async createRollbackPoint(
    proposal: ModificationProposal,
    gitHash?: string,
    checkpointId?: string
  ): Promise<RollbackPoint> {
    const files: RollbackFile[] = [];

    // Capture original content for each file change
    for (const change of proposal.changes) {
      if (change.operation === 'modify' || change.operation === 'delete') {
        const content = await this.captureOriginalContent(change.path);
        const checksum = this.calculateChecksum(content);

        files.push({
          path: change.path,
          originalContent: content,
          checksum,
          size: content.length,
        });
      }
    }

    const rollbackPoint: RollbackPoint = {
      id: this.generateId(),
      proposalId: proposal.id,
      gitHash,
      checkpointId,
      files,
      createdAt: Date.now(),
      isActive: false,
      description: `Rollback point for: ${proposal.title}`,
    };

    this.rollbackPoints.set(rollbackPoint.id, rollbackPoint);
    this.activeRollbackPoint = rollbackPoint.id;

    return rollbackPoint;
  }

  /**
   * Rollback to a specific rollback point
   */
  async rollbackTo(
    rollbackPointId: string,
    options: RollbackOptions
  ): Promise<RollbackResult> {
    const rollbackPoint = this.rollbackPoints.get(rollbackPointId);

    if (!rollbackPoint) {
      return {
        success: false,
        method: options.method,
        rolledBackFiles: [],
        failedFiles: [],
        error: `Rollback point not found: ${rollbackPointId}`,
      };
    }

    const result: RollbackResult = {
      success: false,
      method: options.method,
      rolledBackFiles: [],
      failedFiles: [],
    };

    try {
      switch (options.method) {
        case 'git_revert':
          await this.gitRevert(rollbackPoint, result);
          break;
        case 'backup_restore':
          await this.backupRestore(rollbackPoint, result);
          break;
        case 'manual':
          await this.manualRollback(rollbackPoint, result);
          break;
      }

      // Mark rollback point as inactive and set previous as active
      rollbackPoint.isActive = false;
      this.activeRollbackPoint = this.findPreviousActivePoint(rollbackPointId);

      result.success = result.failedFiles.length === 0;
      return result;
    } catch (error) {
      result.error = error instanceof Error ? error.message : String(error);
      result.success = false;
      return result;
    }
  }

  /**
   * Rollback using git revert
   */
  private async gitRevert(
    rollbackPoint: RollbackPoint,
    result: RollbackResult
  ): Promise<void> {
    if (!rollbackPoint.gitHash) {
      result.failedFiles.push({
        path: 'all',
        error: 'No git hash available for this rollback point',
      });
      return;
    }

    // In a real implementation, this would:
    // 1. Run git revert <commit-hash>
    // 2. Handle any conflicts
    // 3. Return the reverted files

    for (const file of rollbackPoint.files) {
      try {
        await this.restoreFileFromGit(file.path, rollbackPoint.gitHash);
        result.rolledBackFiles.push(file.path);
      } catch (error) {
        result.failedFiles.push({
          path: file.path,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }
  }

  /**
   * Rollback using stored backup
   */
  private async backupRestore(
    rollbackPoint: RollbackPoint,
    result: RollbackResult
  ): Promise<void> {
    for (const file of rollbackPoint.files) {
      try {
        // Verify checksum before restoring
        const currentChecksum = await this.getCurrentFileChecksum(file.path);
        if (currentChecksum === file.checksum) {
          // File already matches, skip
          result.rolledBackFiles.push(file.path);
          continue;
        }

        await this.writeFileContent(file.path, file.originalContent);

        // Verify the restore
        const newChecksum = await this.getCurrentFileChecksum(file.path);
        if (newChecksum !== file.checksum) {
          throw new Error('Checksum mismatch after restore');
        }

        result.rolledBackFiles.push(file.path);
      } catch (error) {
        result.failedFiles.push({
          path: file.path,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }
  }

  /**
   * Manual rollback with step-by-step instructions
   */
  private async manualRollback(
    rollbackPoint: RollbackPoint,
    result: RollbackResult
  ): Promise<void> {
    // Generate manual rollback steps
    const steps = this.generateManualSteps(rollbackPoint);

    // In a real implementation, this would return the steps
    // For now, we'll simulate the rollback
    for (const file of rollbackPoint.files) {
      result.rolledBackFiles.push(file.path);
    }

    // Store steps for reference
    result.rolledBackFiles.push('MANUAL_STEPS: ' + JSON.stringify(steps));
  }

  /**
   * Generate manual rollback steps
   */
  private generateManualSteps(rollbackPoint: RollbackPoint): string[] {
    const steps: string[] = [];

    if (rollbackPoint.gitHash) {
      steps.push(`1. Git revert: git revert ${rollbackPoint.gitHash}`);
      steps.push(`   Or reset: git reset --hard ${rollbackPoint.gitHash}`);
    }

    for (const file of rollbackPoint.files) {
      steps.push(
        `2. Restore ${file.path} from backup (${file.size} bytes, checksum: ${file.checksum})`
      );
    }

    return steps;
  }

  /**
   * Get the current active rollback point
   */
  getActiveRollbackPoint(): RollbackPoint | null {
    if (!this.activeRollbackPoint) {
      return null;
    }
    return this.rollbackPoints.get(this.activeRollbackPoint) || null;
  }

  /**
   * Get a specific rollback point
   */
  getRollbackPoint(id: string): RollbackPoint | undefined {
    return this.rollbackPoints.get(id);
  }

  /**
   * Get all rollback points
   */
  getAllRollbackPoints(): RollbackPoint[] {
    return Array.from(this.rollbackPoints.values()).sort(
      (a, b) => b.createdAt - a.createdAt
    );
  }

  /**
   * Get rollback points for a specific proposal
   */
  getRollbackPointsForProposal(proposalId: string): RollbackPoint[] {
    return this.getAllRollbackPoints().filter(
      (rp) => rp.proposalId === proposalId
    );
  }

  /**
   * Delete a rollback point
   */
  async deleteRollbackPoint(id: string): Promise<boolean> {
    const point = this.rollbackPoints.get(id);
    if (!point) {
      return false;
    }

    // Don't allow deleting the active rollback point
    if (point.isActive) {
      return false;
    }

    this.rollbackPoints.delete(id);
    return true;
  }

  /**
   * Clean up old rollback points
   */
  async cleanupOldRollbackPoints(
    keepCount: number = 10,
    maxAge: number = 30 * 24 * 60 * 60 * 1000 // 30 days
  ): Promise<number> {
    const now = Date.now();
    const points = this.getAllRollbackPoints();
    let deleted = 0;

    for (let i = keepCount; i < points.length; i++) {
      const point = points[i];
      if (!point.isActive && now - point.createdAt > maxAge) {
        this.rollbackPoints.delete(point.id);
        deleted++;
      }
    }

    return deleted;
  }

  /**
   * Find the previous active rollback point
   */
  private findPreviousActivePoint(currentId: string): string | null {
    const points = this.getAllRollbackPoints();
    const currentIndex = points.findIndex((p) => p.id === currentId);

    for (let i = currentIndex + 1; i < points.length; i++) {
      if (!points[i].isActive) {
        return points[i].id;
      }
    }

    return null;
  }

  // ============================================================================
  // File Operations (Simulated)
  // ============================================================================

  private async captureOriginalContent(relativePath: string): Promise<string> {
    const fullPath = this.getFullPath(relativePath);
    // In real implementation, read from filesystem
    return `// Original content of ${relativePath}`;
  }

  private async getCurrentFileChecksum(relativePath: string): Promise<string> {
    const fullPath = this.getFullPath(relativePath);
    // In real implementation, read file and calculate checksum
    return 'current_checksum';
  }

  private async writeFileContent(
    relativePath: string,
    content: string
  ): Promise<void> {
    const fullPath = this.getFullPath(relativePath);
    // In real implementation, write to filesystem
    console.log(`[RollbackSystem] Restoring: ${fullPath}`);
  }

  private async restoreFileFromGit(
    relativePath: string,
    gitHash: string
  ): Promise<void> {
    const fullPath = this.getFullPath(relativePath);
    // In real implementation, run: git checkout <gitHash> -- <path>
    console.log(`[RollbackSystem] Git restoring: ${fullPath} from ${gitHash}`);
  }

  private getFullPath(relativePath: string): string {
    const normalized = relativePath.replace(/^\//, '');
    return `${this.workingDirectory}/${normalized}`;
  }

  private calculateChecksum(content: string): string {
    let hash = 0;
    for (let i = 0; i < content.length; i++) {
      hash = ((hash << 5) - hash) + content.charCodeAt(i);
      hash |= 0;
    }
    return Math.abs(hash).toString(16);
  }

  private generateId(): string {
    return `rb_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }

  // ============================================================================
  // Batch Operations
  // ============================================================================

  /**
   * Create multiple rollback points for a batch of proposals
   */
  async createBatchRollbackPoints(
    proposals: ModificationProposal[]
  ): Promise<RollbackPoint[]> {
    const points: RollbackPoint[] = [];

    for (const proposal of proposals) {
      const point = await this.createRollbackPoint(proposal);
      points.push(point);
    }

    return points;
  }

  /**
   * Rollback multiple proposals in sequence
   */
  async rollbackMultiple(
    rollbackPointIds: string[],
    options: RollbackOptions
  ): Promise<RollbackResult[]> {
    const results: RollbackResult[] = [];

    for (const id of rollbackPointIds) {
      const result = await this.rollbackTo(id, options);
      results.push(result);

      // Stop if a rollback fails
      if (!result.success) {
        break;
      }
    }

    return results;
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let defaultRollbackSystem: RollbackSystem | null = null;

export function getRollbackSystem(workingDirectory?: string): RollbackSystem {
  if (!defaultRollbackSystem) {
    defaultRollbackSystem = new RollbackSystem(workingDirectory);
  }
  return defaultRollbackSystem;
}

export function resetRollbackSystem(): void {
  defaultRollbackSystem = null;
}
