/**
 * OpenHands Backend Service
 *
 * Backend service for OpenHands operations that require Node.js access.
 * Handles file system operations, command execution, and workspace management.
 */

import { injectable } from 'inversify';
import { EventEmitter } from '@theia/core/lib/common/event-emitter';
import * as fs from 'fs/promises';
import * as path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

import type {
  FileReadOptions,
  FileWriteOptions,
  CommandExecuteOptions,
  CommandResult,
  WorkspaceSearchOptions,
  SearchResult,
  WorkspaceInfo,
  DiffOptions,
  DiffResult,
} from '../common/openhands-types';

/**
 * Backend service for OpenHands operations
 */
@injectable()
export class OpenHandsBackendService {
  protected readonly onDidExecuteCommandEmitter = new EventEmitter<CommandResult>();
  readonly onDidExecuteCommand = this.onDidExecuteCommandEmitter.event;

  protected readonly onDidFileChangeEmitter = new EventEmitter<{ path: string; type: 'created' | 'modified' | 'deleted' }>();
  readonly onDidFileChange = this.onDidFileChangeEmitter.event;

  /**
   * Read a file from the workspace
   */
  async readFile(options: FileReadOptions): Promise<{ content: string; lineCount: number }> {
    try {
      let content = await fs.readFile(options.path, 'utf-8');

      // Handle line range
      if (options.startLine || options.endLine) {
        const lines = content.split('\n');
        const start = (options.startLine || 1) - 1;
        const end = options.endLine || lines.length;
        content = lines.slice(start, end).join('\n');
      }

      return {
        content,
        lineCount: content.split('\n').length,
      };
    } catch (error) {
      throw new Error(`Failed to read file ${options.path}: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Write content to a file
   */
  async writeFile(options: FileWriteOptions): Promise<{ bytesWritten: number }> {
    try {
      const dir = path.dirname(options.path);

      // Create parent directories if needed
      if (options.createDirs !== false) {
        await fs.mkdir(dir, { recursive: true });
      }

      await fs.writeFile(options.path, options.content, 'utf-8');

      this.onDidFileChangeEmitter.fire({ path: options.path, type: 'created' });

      return {
        bytesWritten: Buffer.byteLength(options.content, 'utf-8'),
      };
    } catch (error) {
      throw new Error(`Failed to write file ${options.path}: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Execute a shell command
   */
  async executeCommand(options: CommandExecuteOptions): Promise<CommandResult> {
    const startTime = Date.now();

    try {
      const { stdout, stderr } = await execAsync(options.command, {
        cwd: options.cwd || process.cwd(),
        timeout: (options.timeout || 30) * 1000,
        env: { ...process.env, ...options.envVars },
      });

      const result: CommandResult = {
        exitCode: 0,
        stdout: stdout.trim(),
        stderr: stderr.trim(),
        duration: Date.now() - startTime,
      };

      this.onDidExecuteCommandEmitter.fire(result);
      return result;
    } catch (error: any) {
      const result: CommandResult = {
        exitCode: error.code || 1,
        stdout: error.stdout || '',
        stderr: error.stderr || error.message,
        duration: Date.now() - startTime,
      };

      this.onDidExecuteCommandEmitter.fire(result);
      return result;
    }
  }

  /**
   * Search workspace for files and content
   */
  async searchWorkspace(options: WorkspaceSearchOptions): Promise<SearchResult[]> {
    const results: SearchResult[] = [];

    try {
      // For file pattern search
      if (!options.contentSearch && options.filePattern) {
        const files = await this.globSearch(options.filePattern, options.path || '.');
        return files.map(f => ({ path: f }));
      }

      // For content search, use ripgrep if available
      if (options.contentSearch) {
        return await this.contentSearch(options);
      }

      return results;
    } catch (error) {
      console.error('[OpenHands] Search failed:', error);
      return results;
    }
  }

  /**
   * Get workspace information
   */
  async getWorkspaceInfo(workspacePath: string): Promise<WorkspaceInfo> {
    try {
      const stats = await fs.stat(workspacePath);
      const isGitRepo = await this.checkGitRepo(workspacePath);

      let branch: string | undefined;
      let commit: string | undefined;
      let status: 'clean' | 'modified' | 'conflict' = 'clean';

      if (isGitRepo) {
        try {
          const branchResult = await this.executeCommand({ command: 'git rev-parse --abbrev-ref HEAD', cwd: workspacePath });
          branch = branchResult.stdout.replace(/\n/g, '');

          const commitResult = await this.executeCommand({ command: 'git rev-parse HEAD', cwd: workspacePath });
          commit = commitResult.stdout.replace(/\n/g, '');

          const statusResult = await this.executeCommand({ command: 'git status --porcelain', cwd: workspacePath });
          if (statusResult.stdout.includes('U')) {
            status = 'conflict';
          } else if (statusResult.stdout.trim().length > 0) {
            status = 'modified';
          }
        } catch {
          // Git commands failed, not a git repo or git not available
        }
      }

      const languages = await this.detectLanguages(workspacePath);
      const { fileCount, directoryCount } = await this.countFiles(workspacePath);

      return {
        path: workspacePath,
        isGitRepo,
        branch,
        commit,
        status,
        languages,
        fileCount,
        directoryCount,
      };
    } catch (error) {
      return {
        path: workspacePath,
        isGitRepo: false,
        status: 'clean',
        languages: [],
        fileCount: 0,
        directoryCount: 0,
      };
    }
  }

  /**
   * Get git diff for workspace
   */
  async getDiff(options: DiffOptions, workspacePath: string): Promise<DiffResult> {
    try {
      const stagedFlag = options.staged ? '--staged' : '';
      const pathFlag = options.path ? `-- ${options.path}` : '';

      const command = `git diff ${stagedFlag} ${pathFlag}`;
      const result = await this.executeCommand({ command, cwd: workspacePath });

      // Parse diff output
      const files = this.parseDiffFiles(result.stdout);
      const hunks = this.parseDiffHunks(result.stdout);

      return { files, hunks };
    } catch (error) {
      return { files: [], hunks: [] };
    }
  }

  /**
   * List files in directory
   */
  async listFiles(
    dirPath: string,
    options: { recursive?: boolean; includeHidden?: boolean; pattern?: string } = {}
  ): Promise<Array<{ path: string; isDirectory: boolean; size?: number }>> {
    const entries: Array<{ path: string; isDirectory: boolean; size?: number }> = [];

    try {
      const items = await fs.readdir(dirPath, { withFileTypes: true });

      for (const item of items) {
        // Skip hidden files unless requested
        if (!options.includeHidden && item.name.startsWith('.')) {
          continue;
        }

        const fullPath = path.join(dirPath, item.name);

        // Apply pattern filter
        if (options.pattern && !this.matchPattern(item.name, options.pattern)) {
          continue;
        }

        const entry: { path: string; isDirectory: boolean; size?: number } = {
          path: fullPath,
          isDirectory: item.isDirectory(),
        };

        if (!item.isDirectory()) {
          const stats = await fs.stat(fullPath);
          entry.size = stats.size;
        }

        entries.push(entry);

        // Recurse if requested
        if (options.recursive && item.isDirectory()) {
          const subEntries = await this.listFiles(fullPath, options);
          entries.push(...subEntries);
        }
      }
    } catch (error) {
      console.error('[OpenHands] List files failed:', error);
    }

    return entries;
  }

  // ============================================================================
  // Helper Methods
  // ============================================================================

  protected async globSearch(pattern: string, basePath: string): Promise<string[]> {
    // Simple glob implementation
    const results: string[] = [];
    const parts = pattern.split('/');

    await this.globSearchRecursive(basePath, parts, 0, '', results);
    return results;
  }

  protected async globSearchRecursive(
    dir: string,
    parts: string[],
    partIndex: number,
    currentPath: string,
    results: string[]
  ): Promise<void> {
    if (partIndex >= parts.length) {
      results.push(currentPath);
      return;
    }

    const part = parts[partIndex];

    try {
      const items = await fs.readdir(dir, { withFileTypes: true });

      for (const item of items) {
        const matches = part === '*' || part === '**' || this.matchPattern(item.name, part);

        if (matches) {
          const fullPath = path.join(dir, item.name);
          const newPath = path.join(currentPath, item.name);

          if (item.isDirectory() && (part === '**' || partIndex < parts.length - 1)) {
            await this.globSearchRecursive(fullPath, parts, partIndex + 1, newPath, results);
          } else if (!item.isDirectory() && partIndex === parts.length - 1) {
            results.push(newPath);
          }
        }
      }
    } catch {
      // Directory doesn't exist or isn't accessible
    }
  }

  protected async contentSearch(options: WorkspaceSearchOptions): Promise<SearchResult[]> {
    const results: SearchResult[] = [];

    try {
      // Try using ripgrep if available
      const rgCommand = `rg "${options.pattern.replace(/"/g, '\\"')}" ${options.path || '.'} --json --line-number`;
      const rgResult = await this.executeCommand({ command: rgCommand });

      // Parse ripgrep JSON output
      const lines = rgResult.stdout.split('\n').filter(Boolean);
      for (const line of lines) {
        try {
          const data = JSON.parse(line);
          if (data.type === 'match') {
            results.push({
              path: data.data.path.text,
              line: data.data.line_number,
              content: data.data.lines.text,
            });
          }
        } catch {
          // Skip invalid JSON
        }
      }
    } catch {
      // Ripgrep not available, fallback to simple grep
      const grepCommand = `grep -rn "${options.pattern.replace(/"/g, '\\"')}" ${options.path || '.'} || true`;
      try {
        const grepResult = await this.executeCommand({ command: grepCommand });
        const lines = grepResult.stdout.split('\n').filter(Boolean);

        for (const line of lines) {
          const match = line.match(/^([^:]+):(\d+):(.+)$/);
          if (match) {
            results.push({
              path: match[1],
              line: parseInt(match[2], 10),
              content: match[3],
            });
          }
        }
      } catch {
        // Grep also failed
      }
    }

    // Apply max results limit
    const maxResults = options.maxResults || 100;
    return results.slice(0, maxResults);
  }

  protected matchPattern(name: string, pattern: string): boolean {
    const regexPattern = pattern
      .replace(/\*/g, '.*')
      .replace(/\?/g, '.');
    return new RegExp(`^${regexPattern}$`).test(name);
  }

  protected async checkGitRepo(path: string): Promise<boolean> {
    try {
      await fs.access(path.join(path, '.git'));
      return true;
    } catch {
      return false;
    }
  }

  protected async detectLanguages(workspacePath: string): Promise<string[]> {
    const languageMap: Record<string, string[]> = {
      '.ts': ['typescript'],
      '.tsx': ['typescript', 'react'],
      '.js': ['javascript'],
      '.jsx': ['javascript', 'react'],
      '.py': ['python'],
      '.rs': ['rust'],
      '.go': ['go'],
      '.java': ['java'],
      '.cpp': ['cpp'],
      '.c': ['c'],
      '.cs': ['csharp'],
      '.php': ['php'],
      '.rb': ['ruby'],
      '.kt': ['kotlin'],
      '.swift': ['swift'],
      '.dart': ['dart'],
    };

    const languages = new Set<string>();

    try {
      const files = await this.listFiles(workspacePath, { recursive: true });

      for (const file of files) {
        if (!file.isDirectory) {
          const ext = path.extname(file.path);
          if (languageMap[ext]) {
            languageMap[ext].forEach(lang => languages.add(lang));
          }
        }
      }
    } catch {
      // Ignore errors
    }

    return Array.from(languages);
  }

  protected async countFiles(workspacePath: string): Promise<{ fileCount: number; directoryCount: number }> {
    let fileCount = 0;
    let directoryCount = 0;

    try {
      const items = await fs.readdir(workspacePath, { withFileTypes: true });

      for (const item of items) {
        if (item.isDirectory() && !item.name.startsWith('.')) {
          directoryCount++;
          const subCount = await this.countFiles(path.join(workspacePath, item.name));
          fileCount += subCount.fileCount;
          directoryCount += subCount.directoryCount;
        } else if (item.isFile() && !item.name.startsWith('.')) {
          fileCount++;
        }
      }
    } catch {
      // Ignore errors
    }

    return { fileCount, directoryCount };
  }

  protected parseDiffFiles(diffOutput: string): Array<{
    path: string;
    status: 'modified' | 'added' | 'deleted' | 'renamed';
    additions?: number;
    deletions?: number;
  }> {
    const files: Array<{
      path: string;
      status: 'modified' | 'added' | 'deleted' | 'renamed';
      additions?: number;
      deletions?: number;
    }> = [];

    const lines = diffOutput.split('\n');
    for (const line of lines) {
      const match = line.match(/^(--- a\/|\+\+\+ b\/|\+\+\+ new file|--- \/dev\/null)(.+)$/);
      if (match) {
        const filePath = match[2].trim();
        // Determine status from surrounding context
        files.push({ path: filePath, status: 'modified' });
      }
    }

    return files;
  }

  protected parseDiffHunks(diffOutput: string): Array<{
    path: string;
    header: string;
    lines: string[];
  }> {
    const hunks: Array<{ path: string; header: string; lines: string[] }> = [];
    const lines = diffOutput.split('\n');

    let currentHunk: { path: string; header: string; lines: string[] } | null = null;
    let currentPath = '';

    for (const line of lines) {
      const pathMatch = line.match(/^(--- a\/|\+\+\+ b\/)(.+)$/);
      if (pathMatch) {
        currentPath = pathMatch[2];
      }

      const hunkMatch = line.match(/^@@(.+)@@$/);
      if (hunkMatch) {
        if (currentHunk) {
          hunks.push(currentHunk);
        }
        currentHunk = { path: currentPath, header: line, lines: [] };
      } else if (currentHunk) {
        currentHunk.lines.push(line);
      }
    }

    if (currentHunk) {
      hunks.push(currentHunk);
    }

    return hunks;
  }
}
