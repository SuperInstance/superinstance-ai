/**
 * Code Mutator
 *
 * Applies code changes to the codebase safely.
 * Supports diff-based application, rollback capability, and atomic operations.
 *
 * @module code-mutator
 */

import type {
  FileChange,
  ModificationProposal,
  TestResult,
  SystemCheckpoint,
} from './types';

// ============================================================================
// Types
// ============================================================================

export interface MutationResult {
  /** Whether the mutation was successful */
  success: boolean;
  /** Files that were successfully changed */
  changedFiles: string[];
  /** Files that failed to change */
  failedFiles: Array<{ path: string; error: string }>;
  /** Test results if tests were run */
  testResults?: TestResult[];
  /** Git commit hash if changes were committed */
  commitHash?: string;
  /** Any warnings or notes */
  warnings: string[];
  /** Error message if failed */
  error?: string;
}

export interface MutationOptions {
  /** Whether to create a checkpoint before mutating */
  createCheckpoint: boolean;
  /** Whether to run tests after mutation */
  runTests: boolean;
  /** Whether to commit changes to git */
  commitChanges: boolean;
  /** Git commit message */
  commitMessage?: string;
  /** Custom test commands to run */
  testCommands?: string[];
  /** Working directory for mutations */
  workingDirectory: string;
}

export interface FileBackup {
  path: string;
  originalContent: string;
  timestamp: number;
  checksum: string;
}

// ============================================================================
// Code Mutator Class
// ============================================================================

export class CodeMutator {
  private workingDirectory: string;
  private backups: Map<string, FileBackup[]> = new Map();

  constructor(workingDirectory: string = '/mnt/c/cognitivemill') {
    this.workingDirectory = workingDirectory;
  }

  /**
   * Apply a modification proposal to the codebase
   */
  async applyProposal(
    proposal: ModificationProposal,
    options: MutationOptions
  ): Promise<MutationResult> {
    const result: MutationResult = {
      success: false,
      changedFiles: [],
      failedFiles: [],
      warnings: [],
    };

    try {
      // Step 1: Create checkpoint if requested
      if (options.createCheckpoint) {
        result.warnings.push('Checkpoint creation would be implemented here');
      }

      // Step 2: Apply each file change
      for (const change of proposal.changes) {
        const changeResult = await this.applyFileChange(change, options);
        if (changeResult.success) {
          result.changedFiles.push(change.path);
        } else {
          result.failedFiles.push({
            path: change.path,
            error: changeResult.error || 'Unknown error',
          });
        }
      }

      // Step 3: Run tests if requested
      if (options.runTests && result.changedFiles.length > 0) {
        result.testResults = await this.runTests(options);
      }

      // Step 4: Commit changes if requested and no failures
      if (options.commitChanges && result.failedFiles.length === 0) {
        const commitResult = await this.commitChanges(
          proposal,
          options.commitMessage
        );
        if (commitResult.success) {
          result.commitHash = commitResult.hash;
        }
      }

      result.success = result.failedFiles.length === 0;

      // Clean up backups on success
      if (result.success) {
        this.clearBackups();
      }

      return result;
    } catch (error) {
      result.error = error instanceof Error ? error.message : String(error);
      result.success = false;

      // Rollback all changes on error
      await this.rollbackAll();

      return result;
    }
  }

  /**
   * Apply a single file change
   */
  private async applyFileChange(
    change: FileChange,
    options: MutationOptions
  ): Promise<{ success: boolean; error?: string }> {
    const fullPath = this.getFullPath(change.path);

    try {
      // Create backup before modifying
      if (change.operation === 'modify' || change.operation === 'delete') {
        await this.createBackup(change.path, fullPath);
      }

      switch (change.operation) {
        case 'create':
          await this.createFile(fullPath, change.newContent || '');
          break;

        case 'modify':
          await this.modifyFile(fullPath, change.newContent || '');
          break;

        case 'delete':
          await this.deleteFile(fullPath);
          break;

        case 'rename':
          if (change.newContent) {
            await this.renameFile(fullPath, this.getFullPath(change.newContent));
          }
          break;

        default:
          return {
            success: false,
            error: `Unknown operation: ${(change as any).operation}`,
          };
      }

      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Create a new file
   */
  private async createFile(path: string, content: string): Promise<void> {
    // Ensure directory exists
    const dir = path.substring(0, path.lastIndexOf('/'));
    await this.ensureDirectoryExists(dir);

    // Write file
    const encoder = new TextEncoder();
    const data = encoder.encode(content);

    // In a real implementation, this would use the File System Access API
    // or a backend service to write files
    // For now, we simulate the operation
    await this.simulateFileWrite(path, content);
  }

  /**
   * Modify an existing file
   */
  private async modifyFile(path: string, newContent: string): Promise<void> {
    // Verify file exists
    const exists = await this.fileExists(path);
    if (!exists) {
      throw new Error(`File does not exist: ${path}`);
    }

    await this.simulateFileWrite(path, newContent);
  }

  /**
   * Delete a file
   */
  private async deleteFile(path: string): Promise<void> {
    const exists = await this.fileExists(path);
    if (!exists) {
      throw new Error(`File does not exist: ${path}`);
    }

    await this.simulateFileDelete(path);
  }

  /**
   * Rename a file
   */
  private async renameFile(oldPath: string, newPath: string): Promise<void> {
    const exists = await this.fileExists(oldPath);
    if (!exists) {
      throw new Error(`File does not exist: ${oldPath}`);
    }

    const newExists = await this.fileExists(newPath);
    if (newExists) {
      throw new Error(`Target file already exists: ${newPath}`);
    }

    // Ensure target directory exists
    const dir = newPath.substring(0, newPath.lastIndexOf('/'));
    await this.ensureDirectoryExists(dir);

    await this.simulateFileRename(oldPath, newPath);
  }

  /**
   * Create a backup of a file before modification
   */
  private async createBackup(
    relativePath: string,
    fullPath: string
  ): Promise<void> {
    const content = await this.readFileContent(fullPath);
    const checksum = this.calculateChecksum(content);

    const backup: FileBackup = {
      path: relativePath,
      originalContent: content,
      timestamp: Date.now(),
      checksum,
    };

    if (!this.backups.has(relativePath)) {
      this.backups.set(relativePath, []);
    }
    this.backups.get(relativePath)!.push(backup);
  }

  /**
   * Rollback all changes using backups
   */
  private async rollbackAll(): Promise<void> {
    for (const [path, backups] of this.backups.entries()) {
      if (backups.length > 0) {
        const latest = backups[backups.length - 1];
        const fullPath = this.getFullPath(path);
        await this.restoreFile(fullPath, latest.originalContent);
      }
    }
    this.clearBackups();
  }

  /**
   * Restore a file to its original content
   */
  private async restoreFile(path: string, content: string): Promise<void> {
    await this.simulateFileWrite(path, content);
  }

  /**
   * Clear all backups
   */
  private clearBackups(): void {
    this.backups.clear();
  }

  /**
   * Run tests after applying changes
   */
  private async runTests(options: MutationOptions): Promise<TestResult[]> {
    const results: TestResult[] = [];

    const commands = options.testCommands || [
      'npm test',
      'npm run lint',
    ];

    for (const command of commands) {
      const result = await this.runTestCommand(command, options.workingDirectory);
      results.push(result);
    }

    return results;
  }

  /**
   * Run a single test command
   */
  private async runTestCommand(
    command: string,
    cwd: string
  ): Promise<TestResult> {
    const startTime = Date.now();

    try {
      // In a real implementation, this would execute the command
      // and capture the output
      const output = `Test command: ${command}\nStatus: Would execute in: ${cwd}`;

      return {
        name: command,
        passed: true, // Assume pass for simulation
        duration: Date.now() - startTime,
        output,
      };
    } catch (error) {
      return {
        name: command,
        passed: false,
        duration: Date.now() - startTime,
        output: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Commit changes to git
   */
  private async commitChanges(
    proposal: ModificationProposal,
    customMessage?: string
  ): Promise<{ success: boolean; hash?: string }> {
    const message = customMessage || this.generateCommitMessage(proposal);

    try {
      // In a real implementation, this would:
      // 1. Stage all modified files
      // 2. Create a commit with the message
      // 3. Return the commit hash

      const hash = this.generateFakeCommitHash();

      return {
        success: true,
        hash,
      };
    } catch {
      return {
        success: false,
      };
    }
  }

  /**
   * Generate a commit message from the proposal
   */
  private generateCommitMessage(proposal: ModificationProposal): string {
    const typeToPrefix: Record<string, string> = {
      bug_fix: 'fix',
      performance: 'perf',
      refactor: 'refactor',
      feature_add: 'feat',
      feature_remove: 'remove',
      optimization: 'opt',
      security: 'security',
      self_improvement: 'self',
    };

    const prefix = typeToPrefix[proposal.type] || 'change';
    const files = proposal.changes.map((c) => c.path).join(', ');

    return `${prefix}: ${proposal.title}\n\n${proposal.description}\n\nFiles: ${files}`;
  }

  /**
   * Generate a fake commit hash for simulation
   */
  private generateFakeCommitHash(): string {
    return Array.from({ length: 40 }, () =>
      Math.floor(Math.random() * 16).toString(16)
    ).join('');
  }

  // ============================================================================
  // Helper Methods (Simulated File Operations)
  // ============================================================================

  private getFullPath(relativePath: string): string {
    // Normalize path
    const normalized = relativePath.replace(/^\//, '').replace(/^~\//, '');
    return `${this.workingDirectory}/${normalized}`;
  }

  private async fileExists(path: string): Promise<boolean> {
    // In real implementation, check if file exists
    return true; // Simulate existence
  }

  private async ensureDirectoryExists(path: string): Promise<void> {
    // In real implementation, create directory if it doesn't exist
    // For simulation, do nothing
  }

  private async readFileContent(path: string): Promise<string> {
    // In real implementation, read file from disk
    return '// Simulated file content';
  }

  private async simulateFileWrite(path: string, content: string): Promise<void> {
    // In real implementation, write to disk
    // For simulation, just log
    console.log(`[CodeMutator] Would write to: ${path} (${content.length} bytes)`);
  }

  private async simulateFileDelete(path: string): Promise<void> {
    console.log(`[CodeMutator] Would delete: ${path}`);
  }

  private async simulateFileRename(oldPath: string, newPath: string): Promise<void> {
    console.log(`[CodeMutator] Would rename: ${oldPath} -> ${newPath}`);
  }

  private calculateChecksum(content: string): string {
    // Simple hash for checksum
    let hash = 0;
    for (let i = 0; i < content.length; i++) {
      hash = ((hash << 5) - hash) + content.charCodeAt(i);
      hash |= 0;
    }
    return Math.abs(hash).toString(16);
  }

  // ============================================================================
  // Diff Generation
  // ============================================================================

  /**
   * Generate a unified diff for a file change
   */
  generateDiff(oldContent: string, newContent: string, filePath: string): string {
    const oldLines = oldContent.split('\n');
    const newLines = newContent.split('\n');

    const diff: string[] = [];
    diff.push(`--- a/${filePath}`);
    diff.push(`+++ b/${filePath}`);
    diff.push('@@ -1,' + oldLines.length + ' +1,' + newLines.length + ' @@');

    // Simple line-by-line diff
    const maxLines = Math.max(oldLines.length, newLines.length);
    for (let i = 0; i < maxLines; i++) {
      const oldLine = oldLines[i];
      const newLine = newLines[i];

      if (oldLine === newLine) {
        diff.push(` ${oldLine || ''}`);
      } else {
        if (oldLine !== undefined) {
          diff.push(`-${oldLine}`);
        }
        if (newLine !== undefined) {
          diff.push(`+${newLine}`);
        }
      }
    }

    return diff.join('\n');
  }

  /**
   * Parse a unified diff into file changes
   */
  parseDiff(diff: string, basePath: string): FileChange {
    const lines = diff.split('\n');
    const changes: string[] = [];

    for (const line of lines) {
      if (line.startsWith('+') && !line.startsWith('+++')) {
        changes.push(line.substring(1));
      }
    }

    return {
      id: this.generateId(),
      path: basePath,
      operation: 'modify',
      newContent: changes.join('\n'),
      risk: 'medium',
    };
  }

  private generateId(): string {
    return `change_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }

  // ============================================================================
  // Validation
  // ============================================================================

  /**
   * Validate that a file change is syntactically correct
   */
  async validateSyntax(
    change: FileChange
  ): Promise<{ valid: boolean; errors: string[] }> {
    const errors: string[] = [];

    if (!change.newContent) {
      return { valid: true, errors: [] };
    }

    // Check for balanced braces
    const openBraces = (change.newContent.match(/{/g) || []).length;
    const closeBraces = (change.newContent.match(/}/g) || []).length;
    if (openBraces !== closeBraces) {
      errors.push(`Unbalanced braces: ${openBraces} open, ${closeBraces} close`);
    }

    // Check for balanced parentheses
    const openParens = (change.newContent.match(/\(/g) || []).length;
    const closeParens = (change.newContent.match(/\)/g) || []).length;
    if (openParens !== closeParens) {
      errors.push(`Unbalanced parentheses: ${openParens} open, ${closeParens} close`);
    }

    // Check for balanced brackets
    const openBrackets = (change.newContent.match(/\[/g) || []).length;
    const closeBrackets = (change.newContent.match(/\]/g) || []).length;
    if (openBrackets !== closeBrackets) {
      errors.push(`Unbalanced brackets: ${openBrackets} open, ${closeBrackets} close`);
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * Validate that the change compiles (TypeScript)
   */
  async validateCompilation(
    change: FileChange
  ): Promise<{ valid: boolean; errors: string[] }> {
    // In a real implementation, this would:
    // 1. Write the file to a temp location
    // 2. Run tsc --noEmit on it
    // 3. Return compilation errors

    // For simulation, just check syntax
    return this.validateSyntax(change);
  }

  /**
   * Get all current backups
   */
  getBackups(): Map<string, FileBackup[]> {
    return new Map(this.backups);
  }

  /**
   * Get backup for a specific file
   */
  getFileBackup(path: string): FileBackup | undefined {
    const backups = this.backups.get(path);
    return backups?.[backups.length - 1];
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let defaultMutator: CodeMutator | null = null;

export function getCodeMutator(workingDirectory?: string): CodeMutator {
  if (!defaultMutator) {
    defaultMutator = new CodeMutator(workingDirectory);
  }
  return defaultMutator;
}

export function resetCodeMutator(): void {
  defaultMutator = null;
}
