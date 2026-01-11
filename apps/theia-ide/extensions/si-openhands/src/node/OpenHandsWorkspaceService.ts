/**
 * OpenHands Workspace Service
 *
 * Manages workspace state for OpenHands integration.
 * Tracks workspace changes, git status, and provides workspace information.
 */

import { injectable } from 'inversify';
import { EventEmitter } from '@theia/core/lib/common/event-emitter';

import type { WorkspaceInfo } from '../common/openhands-types';

/**
 * Workspace service for OpenHands
 */
@injectable()
export class OpenHandsWorkspaceService {
  protected readonly onDidChangeWorkspaceEmitter = new EventEmitter<WorkspaceInfo>();
  readonly onDidChangeWorkspace = this.onDidChangeWorkspaceEmitter.event;

  protected readonly onDidChangeFileEmitter = new EventEmitter<{ path: string; type: 'created' | 'modified' | 'deleted' }>();
  readonly onDidChangeFile = this.onDidChangeFileEmitter.event;

  protected currentWorkspace: string | null = null;
  protected workspaceInfo: Map<string, WorkspaceInfo> = new Map();

  /**
   * Set the current workspace
   */
  async setWorkspace(path: string): Promise<void> {
    this.currentWorkspace = path;

    if (!this.workspaceInfo.has(path)) {
      await this.refreshWorkspaceInfo(path);
    }
  }

  /**
   * Get the current workspace path
   */
  getWorkspace(): string | null {
    return this.currentWorkspace;
  }

  /**
   * Get workspace information
   */
  getWorkspaceInfo(path?: string): WorkspaceInfo | null {
    const workspacePath = path || this.currentWorkspace;
    if (!workspacePath) {
      return null;
    }
    return this.workspaceInfo.get(workspacePath) || null;
  }

  /**
   * Refresh workspace information
   */
  async refreshWorkspaceInfo(path?: string): Promise<WorkspaceInfo | null> {
    const workspacePath = path || this.currentWorkspace;
    if (!workspacePath) {
      return null;
    }

    // This would call the backend service to get actual info
    // For now, return a placeholder
    const info: WorkspaceInfo = {
      path: workspacePath,
      isGitRepo: false,
      status: 'clean',
      languages: [],
      fileCount: 0,
      directoryCount: 0,
    };

    this.workspaceInfo.set(workspacePath, info);
    this.onDidChangeWorkspaceEmitter.fire(info);

    return info;
  }

  /**
   * Clear workspace cache
   */
  clearCache(): void {
    this.workspaceInfo.clear();
  }
}
