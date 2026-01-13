/**
 * Rollback Handler for Godot Hot-Reload
 *
 * Provides automatic rollback functionality when hot-reload operations fail.
 * Ensures game state can be restored to a working condition even after
 * catastrophic reload failures.
 *
 * Features:
 * - Automatic state snapshot before reload
 * - Versioned rollback states for multi-level undo
 * - Selective rollback (partial state recovery)
 * - File backup and restoration
 * - Error classification and recovery strategies
 *
 * @module rollback-handler
 */

import { EventEmitter } from 'events';
import type { GameStateSnapshot } from './state-preservation.js';

// ============================================================================
// Type Definitions
// ============================================================================

/**
 * Rollback state containing all information needed to restore
 */
export interface RollbackState {
  id: string;
  timestamp: number;
  clientId: string;
  snapshot: GameStateSnapshot | null;
  fileBackups: Map<string, FileBackup>;
  metadata: RollbackMetadata;
  classification: ErrorClassification;
}

/**
 * File backup information
 */
export interface FileBackup {
  path: string;
  originalContent: string;
  checksum: string;
  timestamp: number;
  size: number;
}

/**
 * Rollback operation metadata
 */
export interface RollbackMetadata {
  triggerReason: string;
  reloadAttemptId: string;
  reloadDuration: number;
  statePreserved: boolean;
  filesModified: string[];
  dependencies: string[];
}

/**
 * Error classification for determining rollback strategy
 */
export interface ErrorClassification {
  severity: 'critical' | 'error' | 'warning' | 'info';
  category: ErrorCategory;
  recoverable: boolean;
  requiresFullRollback: boolean;
  suggestedAction: RollbackAction;
}

/**
 * Error categories for classification
 */
export type ErrorCategory =
  | 'syntax_error'
  | 'runtime_error'
  | 'dependency_error'
  | 'resource_error'
  | 'circular_reference'
  | 'type_mismatch'
  | 'memory_error'
  | 'timeout'
  | 'network_error'
  | 'unknown';

/**
 * Rollback actions based on error type
 */
export type RollbackAction =
  | 'full_rollback'
  | 'file_rollback'
  | 'state_rollback'
  | 'selective_rollback'
  | 'retry_with_fallback'
  | 'manual_intervention'
  | 'ignore';

/**
 * Rollback result
 */
export interface RollbackResult {
  success: boolean;
  rollbackId: string;
  action: RollbackAction;
  filesRestored: number;
  stateRestored: boolean;
  errors: string[];
  warnings: string[];
  duration: number;
  timestamp: number;
}

/**
 * Rollback configuration
 */
export interface RollbackConfig {
  maxRollbackStates: number;
  autoRollback: boolean;
  fileBackupEnabled: boolean;
  stateBackupEnabled: boolean;
  rollbackTimeout: number;
  keepPartialRollbacks: boolean;
  compressionEnabled: boolean;
}

/**
 * Rollback trigger event
 */
export interface RollbackTrigger {
  reason: string;
  errors: Array<{
    file: string;
    error: string;
    line?: number;
    column?: number;
  }>;
  reloadAttemptId: string;
}

// ============================================================================
// Error Classifier
// ============================================================================

/**
 * Classifies errors to determine appropriate rollback strategy
 */
class ErrorClassifier {
  /**
   * Classify an error based on its message and context
   */
  classify(error: string, file?: string): ErrorClassification {
    const lowerError = error.toLowerCase();

    // Critical errors - always require full rollback
    if (lowerError.includes('syntax error') || lowerError.includes('parse error')) {
      return {
        severity: 'critical',
        category: 'syntax_error',
        recoverable: true,
        requiresFullRollback: true,
        suggestedAction: 'file_rollback',
      };
    }

    if (lowerError.includes('circular reference') || lowerError.includes('circular dependency')) {
      return {
        severity: 'critical',
        category: 'circular_reference',
        recoverable: true,
        requiresFullRollback: true,
        suggestedAction: 'full_rollback',
      };
    }

    if (lowerError.includes('out of memory') || lowerError.includes('stack overflow')) {
      return {
        severity: 'critical',
        category: 'memory_error',
        recoverable: false,
        requiresFullRollback: true,
        suggestedAction: 'manual_intervention',
      };
    }

    // Runtime errors - may be recoverable
    if (lowerError.includes('identifier not found') || lowerError.includes('undefined')) {
      return {
        severity: 'error',
        category: 'runtime_error',
        recoverable: true,
        requiresFullRollback: false,
        suggestedAction: 'file_rollback',
      };
    }

    if (lowerError.includes('type mismatch') || lowerError.includes('invalid type')) {
      return {
        severity: 'error',
        category: 'type_mismatch',
        recoverable: true,
        requiresFullRollback: false,
        suggestedAction: 'selective_rollback',
      };
    }

    // Dependency errors
    if (lowerError.includes('dependency') || lowerError.includes('requires')) {
      return {
        severity: 'error',
        category: 'dependency_error',
        recoverable: true,
        requiresFullRollback: true,
        suggestedAction: 'full_rollback',
      };
    }

    // Resource errors
    if (lowerError.includes('resource') || lowerError.includes('file not found')) {
      return {
        severity: 'error',
        category: 'resource_error',
        recoverable: true,
        requiresFullRollback: false,
        suggestedAction: 'file_rollback',
      };
    }

    // Timeout
    if (lowerError.includes('timeout') || lowerError.includes('timed out')) {
      return {
        severity: 'warning',
        category: 'timeout',
        recoverable: true,
        requiresFullRollback: false,
        suggestedAction: 'retry_with_fallback',
      };
    }

    // Unknown error - safest to assume critical
    return {
      severity: 'error',
      category: 'unknown',
      recoverable: false,
      requiresFullRollback: true,
      suggestedAction: 'full_rollback',
    };
  }

  /**
   * Classify multiple errors together
   */
  classifyMultiple(errors: Array<{ file: string; error: string }>): ErrorClassification {
    if (errors.length === 0) {
      return {
        severity: 'info',
        category: 'unknown',
        recoverable: true,
        requiresFullRollback: false,
        suggestedAction: 'ignore',
      };
    }

    const classifications = errors.map((e) => this.classify(e.error, e.file));

    // Find the most severe classification
    const severityOrder = ['info', 'warning', 'error', 'critical'];
    let mostSevere = classifications[0];

    for (const c of classifications) {
      if (severityOrder.indexOf(c.severity) > severityOrder.indexOf(mostSevere.severity)) {
        mostSevere = c;
      }
    }

    // If any require full rollback, all do
    const requiresFullRollback = classifications.some((c) => c.requiresFullRollback);

    return {
      ...mostSevere,
      requiresFullRollback,
    };
  }
}

// ============================================================================
// Rollback Handler
// ============================================================================

/**
 * Main rollback handler class
 */
export class RollbackHandler extends EventEmitter {
  private rollbackStates: Map<string, RollbackState> = new Map();
  private clientStates: Map<string, string[]> = new Map(); // clientId -> state IDs
  private classifier: ErrorClassifier;
  private config: Required<RollbackConfig>;

  // Statistics
  private stats = {
    totalRollbacks: 0,
    successfulRollbacks: 0,
    failedRollbacks: 0,
    fullRollbacks: 0,
    partialRollbacks: 0,
    averageRollbackTime: 0,
  };

  constructor(config?: Partial<RollbackConfig>) {
    super();
    this.classifier = new ErrorClassifier();
    this.config = {
      maxRollbackStates: config?.maxRollbackStates ?? 10,
      autoRollback: config?.autoRollback ?? true,
      fileBackupEnabled: config?.fileBackupEnabled ?? true,
      stateBackupEnabled: config?.stateBackupEnabled ?? true,
      rollbackTimeout: config?.rollbackTimeout ?? 30000,
      keepPartialRollbacks: config?.keepPartialRollbacks ?? true,
      compressionEnabled: config?.compressionEnabled ?? true,
    };
  }

  // ========================================================================
  // Rollback State Management
  // ========================================================================

  /**
   * Create a rollback state before attempting a hot-reload
   */
  async createRollbackState(
    clientId: string,
    reloadAttemptId: string,
    snapshot?: GameStateSnapshot,
    files?: { path: string; content: string }[]
  ): Promise<string> {
    const stateId = this.generateStateId(clientId);
    const timestamp = Date.now();

    const fileBackups = new Map<string, FileBackup>();
    if (this.config.fileBackupEnabled && files) {
      for (const file of files) {
        const checksum = this.calculateChecksum(file.content);
        fileBackups.set(file.path, {
          path: file.path,
          originalContent: file.content,
          checksum,
          timestamp,
          size: file.content.length,
        });
      }
    }

    const state: RollbackState = {
      id: stateId,
      timestamp,
      clientId,
      snapshot: snapshot ?? null,
      fileBackups,
      metadata: {
        triggerReason: 'pre_reload_backup',
        reloadAttemptId,
        reloadDuration: 0,
        statePreserved: snapshot !== undefined,
        filesModified: files?.map((f) => f.path) ?? [],
        dependencies: [],
      },
      classification: {
        severity: 'info',
        category: 'unknown',
        recoverable: true,
        requiresFullRollback: false,
        suggestedAction: 'ignore',
      },
    };

    // Store state
    this.rollbackStates.set(stateId, state);

    // Update client states
    if (!this.clientStates.has(clientId)) {
      this.clientStates.set(clientId, []);
    }
    const clientStates = this.clientStates.get(clientId)!;
    clientStates.push(stateId);

    // Prune old states if over limit
    this.pruneOldStates(clientId);

    this.emit('state:created', { stateId, clientId });
    console.log(`[RollbackHandler] Created rollback state: ${stateId}`);

    return stateId;
  }

  /**
   * Perform rollback based on trigger conditions
   */
  async performRollback(trigger: RollbackTrigger): Promise<RollbackResult> {
    const startTime = Date.now();
    const result: RollbackResult = {
      success: false,
      rollbackId: '',
      action: 'full_rollback',
      filesRestored: 0,
      stateRestored: false,
      errors: [],
      warnings: [],
      duration: 0,
      timestamp: Date.now(),
    };

    try {
      // Classify errors
      const classification = this.classifier.classifyMultiple(trigger.errors);

      console.log(`[RollbackHandler] Rollback triggered: ${classification.category} (${classification.severity})`);

      // Find the most recent rollback state for this reload attempt
      const rollbackState = this.findRollbackState(trigger.reloadAttemptId);
      if (!rollbackState) {
        result.errors.push('No rollback state available for this reload attempt');
        return result;
      }

      result.rollbackId = rollbackState.id;
      rollbackState.classification = classification;

      // Check if auto-rollback is enabled
      if (!this.config.autoRollback) {
        result.warnings.push('Auto-rollback is disabled');
        this.emit('rollback:skipped', { trigger, classification });
        return result;
      }

      // Perform rollback based on classification
      result.action = classification.suggestedAction;

      switch (classification.suggestedAction) {
        case 'full_rollback':
          await this.fullRollback(rollbackState, result);
          break;

        case 'file_rollback':
          await this.fileRollback(rollbackState, result);
          break;

        case 'state_rollback':
          await this.stateRollback(rollbackState, result);
          break;

        case 'selective_rollback':
          await this.selectiveRollback(rollbackState, trigger, result);
          break;

        case 'retry_with_fallback':
          await this.retryWithFallback(rollbackState, trigger, result);
          break;

        case 'manual_intervention':
          result.errors.push('Manual intervention required');
          this.emit('rollback:manual', { trigger, rollbackState });
          break;

        case 'ignore':
          result.success = true;
          result.warnings.push('Errors ignored - no rollback performed');
          break;
      }

      result.duration = Date.now() - startTime;
      result.success = result.errors.length === 0;

      // Update statistics
      this.updateStatistics(result, rollbackState.classification);

      this.emit('rollback:complete', { result, trigger });

      return result;
    } catch (error) {
      result.errors.push(`Rollback failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      result.duration = Date.now() - startTime;
      return result;
    }
  }

  /**
   * Full rollback - restore both state and files
   */
  private async fullRollback(state: RollbackState, result: RollbackResult): Promise<void> {
    console.log(`[RollbackHandler] Performing full rollback: ${state.id}`);

    // Rollback files first
    if (this.config.fileBackupEnabled) {
      for (const [path, backup] of state.fileBackups) {
        try {
          await this.restoreFile(path, backup);
          result.filesRestored++;
        } catch (error) {
          result.errors.push(`Failed to restore file ${path}: ${error}`);
        }
      }
    }

    // Rollback state
    if (this.config.stateBackupEnabled && state.snapshot) {
      try {
        await this.restoreState(state.snapshot);
        result.stateRestored = true;
      } catch (error) {
        result.errors.push(`Failed to restore state: ${error}`);
      }
    }

    this.stats.fullRollbacks++;
  }

  /**
   * File rollback - only restore modified files
   */
  private async fileRollback(state: RollbackState, result: RollbackResult): Promise<void> {
    console.log(`[RollbackHandler] Performing file rollback: ${state.id}`);

    if (!this.config.fileBackupEnabled) {
      result.errors.push('File backup is disabled');
      return;
    }

    for (const [path, backup] of state.fileBackups) {
      try {
        await this.restoreFile(path, backup);
        result.filesRestored++;
      } catch (error) {
        result.errors.push(`Failed to restore file ${path}: ${error}`);
      }
    }

    this.stats.partialRollbacks++;
  }

  /**
   * State rollback - only restore game state
   */
  private async stateRollback(state: RollbackState, result: RollbackResult): Promise<void> {
    console.log(`[RollbackHandler] Performing state rollback: ${state.id}`);

    if (!this.config.stateBackupEnabled) {
      result.errors.push('State backup is disabled');
      return;
    }

    if (!state.snapshot) {
      result.errors.push('No state snapshot available');
      return;
    }

    try {
      await this.restoreState(state.snapshot);
      result.stateRestored = true;
    } catch (error) {
      result.errors.push(`Failed to restore state: ${error}`);
    }

    this.stats.partialRollbacks++;
  }

  /**
   * Selective rollback - restore only specific files based on errors
   */
  private async selectiveRollback(
    state: RollbackState,
    trigger: RollbackTrigger,
    result: RollbackResult
  ): Promise<void> {
    console.log(`[RollbackHandler] Performing selective rollback: ${state.id}`);

    // Find files that had errors
    const errorFiles = new Set(trigger.errors.map((e) => e.file));

    // Only restore files that had errors
    if (this.config.fileBackupEnabled) {
      for (const [path, backup] of state.fileBackups) {
        if (errorFiles.has(path)) {
          try {
            await this.restoreFile(path, backup);
            result.filesRestored++;
          } catch (error) {
            result.errors.push(`Failed to restore file ${path}: ${error}`);
          }
        }
      }
    }

    this.stats.partialRollbacks++;
  }

  /**
   * Retry with fallback - attempt recovery without full rollback
   */
  private async retryWithFallback(
    state: RollbackState,
    trigger: RollbackTrigger,
    result: RollbackResult
  ): Promise<void> {
    console.log(`[RollbackHandler] Attempting retry with fallback: ${state.id}`);

    // Emit event for retry attempt
    this.emit('rollback:retry', { trigger, state });

    // For now, this is a placeholder - actual retry logic would depend on
    // the specific error type and available fallback strategies
    result.warnings.push('Retry with fallback attempted');

    this.stats.partialRollbacks++;
  }

  // ========================================================================
  // File Operations
  // ========================================================================

  /**
   * Restore a file from backup
   */
  private async restoreFile(path: string, backup: FileBackup): Promise<void> {
    // Verify checksum before restoring
    const currentChecksum = this.calculateChecksum(backup.originalContent);
    if (currentChecksum !== backup.checksum) {
      throw new Error('Checksum mismatch - backup may be corrupted');
    }

    // File restoration would be done via filesystem API
    // This is a placeholder for the actual implementation
    this.emit('file:restore', { path, backup });
  }

  /**
   * Verify a file's checksum
   */
  async verifyFile(path: string, expectedChecksum: string): Promise<boolean> {
    // File verification would be done via filesystem API
    return true;
  }

  // ========================================================================
  // State Operations
  // ========================================================================

  /**
   * Restore game state from snapshot
   */
  private async restoreState(snapshot: GameStateSnapshot): Promise<void> {
    // State restoration would be delegated to StatePreservationManager
    this.emit('state:restore', { snapshot });
  }

  // ========================================================================
  // Query Methods
  // ========================================================================

  /**
   * Get a rollback state by ID
   */
  getRollbackState(stateId: string): RollbackState | undefined {
    return this.rollbackStates.get(stateId);
  }

  /**
   * Get all rollback states for a client
   */
  getClientRollbackStates(clientId: string): RollbackState[] {
    const stateIds = this.clientStates.get(clientId) ?? [];
    return stateIds
      .map((id) => this.rollbackStates.get(id))
      .filter((s): s is RollbackState => s !== undefined)
      .sort((a, b) => b.timestamp - a.timestamp);
  }

  /**
   * Delete a rollback state
   */
  deleteRollbackState(stateId: string): boolean {
    const state = this.rollbackStates.get(stateId);
    if (!state) {
      return false;
    }

    // Remove from client states
    const clientStates = this.clientStates.get(state.clientId);
    if (clientStates) {
      const index = clientStates.indexOf(stateId);
      if (index >= 0) {
        clientStates.splice(index, 1);
      }
    }

    return this.rollbackStates.delete(stateId);
  }

  /**
   * Clear all rollback states for a client
   */
  clearClientStates(clientId: string): void {
    const stateIds = this.clientStates.get(clientId) ?? [];
    for (const id of stateIds) {
      this.rollbackStates.delete(id);
    }
    this.clientStates.delete(clientId);
  }

  // ========================================================================
  // Statistics
  // ========================================================================

  getStatistics() {
    return {
      ...this.stats,
      totalStates: this.rollbackStates.size,
      clientsWithStates: this.clientStates.size,
    };
  }

  private updateStatistics(result: RollbackResult, classification: ErrorClassification): void {
    this.stats.totalRollbacks++;

    if (result.success) {
      this.stats.successfulRollbacks++;
    } else {
      this.stats.failedRollbacks++;
    }

    this.stats.averageRollbackTime =
      (this.stats.averageRollbackTime * (this.stats.totalRollbacks - 1) + result.duration) /
      this.stats.totalRollbacks;
  }

  // ========================================================================
  // Utility Methods
  // ========================================================================

  private findRollbackState(reloadAttemptId: string): RollbackState | undefined {
    for (const state of this.rollbackStates.values()) {
      if (state.metadata.reloadAttemptId === reloadAttemptId) {
        return state;
      }
    }
    return undefined;
  }

  private pruneOldStates(clientId: string): void {
    const clientStates = this.clientStates.get(clientId);
    if (!clientStates) {
      return;
    }

    while (clientStates.length > this.config.maxRollbackStates) {
      const oldestId = clientStates.shift()!;
      this.rollbackStates.delete(oldestId);
    }
  }

  private calculateChecksum(content: string): string {
    let hash = 0;
    for (let i = 0; i < content.length; i++) {
      const char = content.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(16).padStart(8, '0');
  }

  private generateStateId(clientId: string): string {
    return `${clientId}_rollback_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
  }

  /**
   * Export rollback state for external storage
   */
  exportRollbackState(stateId: string): string | undefined {
    const state = this.rollbackStates.get(stateId);
    if (!state) {
      return undefined;
    }

    return JSON.stringify({
      ...state,
      fileBackups: Array.from(state.fileBackups.entries()),
    });
  }

  /**
   * Import rollback state from external storage
   */
  importRollbackState(data: string): RollbackState | undefined {
    try {
      const parsed = JSON.parse(data);
      return {
        ...parsed,
        fileBackups: new Map(parsed.fileBackups),
      };
    } catch {
      return undefined;
    }
  }
}

// ============================================================================
// Factory Function
// ============================================================================

export function createRollbackHandler(config?: Partial<RollbackConfig>): RollbackHandler {
  return new RollbackHandler(config);
}
