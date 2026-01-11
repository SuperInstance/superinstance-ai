/**
 * Bazaar Marketplace - Fork System
 *
 * Handles forking, merging, and attribution for derivative works.
 */

import {
  Fork,
  ForkGraph,
  ForkNode,
  MarketplaceResponse,
  PaginatedResponse
} from './types.js';

// ============================================================================
// Fork Storage
// ============================================================================

interface ForkRequest {
  id: string;
  parentAssetId: string;
  parentCreatorId: string;
  childAssetId: string;
  childCreatorId: string;
  requestedBy: string;
  requestedAt: Date;
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled';
  reviewedAt?: Date;
  notes?: string;
}

class ForkStorage {
  private forks: Map<string, Fork> = new Map();
  private forkRequests: Map<string, ForkRequest> = new Map();
  private assetForks: Map<string, Set<string>> = new Map(); // assetId -> fork IDs
  private userForks: Map<string, Set<string>> = new Map(); // userId -> fork IDs
  private pendingRequests: Map<string, Set<string>> = new Map(); // assetId -> request IDs

  // Forks
  async createFork(fork: Fork): Promise<void> {
    this.forks.set(fork.id, fork);

    const assetForks = this.assetForks.get(fork.parentAssetId) || new Set();
    assetForks.add(fork.id);
    this.assetForks.set(fork.parentAssetId, assetForks);

    const userForks = this.userForks.get(fork.forkerId) || new Set();
    userForks.add(fork.id);
    this.userForks.set(fork.forkerId, userForks);
  }

  async getFork(id: string): Promise<Fork | null> {
    return this.forks.get(id) || null;
  }

  async getForksByAsset(assetId: string): Promise<Fork[]> {
    const forkIds = this.assetForks.get(assetId) || new Set();
    return Array.from(forkIds)
      .map(id => this.forks.get(id))
      .filter((f): f is Fork => f !== undefined);
  }

  async getForksByUser(userId: string): Promise<Fork[]> {
    const forkIds = this.userForks.get(userId) || new Set();
    return Array.from(forkIds)
      .map(id => this.forks.get(id))
      .filter((f): f is Fork => f !== undefined);
  }

  async updateFork(id: string, updates: Partial<Fork>): Promise<boolean> {
    const existing = this.forks.get(id);
    if (!existing) return false;

    this.forks.set(id, { ...existing, ...updates });
    return true;
  }

  // Merge Requests
  async createMergeRequest(request: ForkRequest): Promise<void> {
    this.forkRequests.set(request.id, request);

    const pending = this.pendingRequests.get(request.parentAssetId) || new Set();
    pending.add(request.id);
    this.pendingRequests.set(request.parentAssetId, pending);
  }

  async getMergeRequest(id: string): Promise<ForkRequest | null> {
    return this.forkRequests.get(id) || null;
  }

  async getPendingRequests(assetId: string): Promise<ForkRequest[]> {
    const requestIds = this.pendingRequests.get(assetId) || new Set();
    return Array.from(requestIds)
      .map(id => this.forkRequests.get(id))
      .filter((r): r is ForkRequest => r !== undefined && r.status === 'pending');
  }

  async updateMergeRequest(
    id: string,
    updates: Partial<ForkRequest>
  ): Promise<boolean> {
    const existing = this.forkRequests.get(id);
    if (!existing) return false;

    this.forkRequests.set(id, { ...existing, ...updates });

    // Remove from pending if no longer pending
    if (updates.status && updates.status !== 'pending') {
      const pending = this.pendingRequests.get(existing.parentAssetId);
      if (pending) {
        pending.delete(id);
        this.pendingRequests.set(existing.parentAssetId, pending);
      }
    }

    return true;
  }

  async getAllMergeRequests(): Promise<ForkRequest[]> {
    return Array.from(this.forkRequests.values());
  }
}

// ============================================================================
// Fork Manager
// ============================================================================

export class ForkManager {
  private storage: ForkStorage;

  // Callbacks
  private onForkCreated?: (fork: Fork) => void;
  private onMergeRequested?: (request: ForkRequest) => void;
  private onMergeAccepted?: (request: ForkRequest) => void;

  constructor() {
    this.storage = new ForkStorage();
  }

  /**
   * Set callbacks for fork events
   */
  onForkEvents(callbacks: {
    onForkCreated?: (fork: Fork) => void;
    onMergeRequested?: (request: ForkRequest) => void;
    onMergeAccepted?: (request: ForkRequest) => void;
  }): void {
    this.onForkCreated = callbacks.onForkCreated;
    this.onMergeRequested = callbacks.onMergeRequested;
    this.onMergeAccepted = callbacks.onMergeAccepted;
  }

  // ========================================================================
  // Forking
  // ========================================================================

  /**
   * Fork an asset
   */
  async forkAsset(params: {
    parentAssetId: string;
    parentAssetName: string;
    parentCreatorId: string;
    childAssetId: string;
    childAssetName: string;
    forkerId: string;
    forkerName: string;
    isPublic: boolean;
    changesSummary: string;
    attributionNotes?: string;
  }): Promise<MarketplaceResponse<Fork>> {
    try {
      const {
        parentAssetId,
        parentCreatorId,
        childAssetId,
        forkerId,
        forkerName,
        isPublic,
        changesSummary,
        attributionNotes
      } = params;

      // Check if parent exists (in production, verify from asset store)

      // Determine if derivative (significant changes)
      const isDerivative = this.isDerivativeWork(changesSummary);

      const fork: Fork = {
        id: this.generateId('frk'),
        parentAssetId,
        childAssetId,
        forkerId,
        forkerName,
        attributionNotes,
        changesSummary,
        isPublic,
        isDerivative,
        createdAt: new Date()
      };

      await this.storage.createFork(fork);

      // Trigger callback
      if (this.onForkCreated) {
        this.onForkCreated(fork);
      }

      return {
        success: true,
        data: fork
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  /**
   * Get all forks of an asset
   */
  async getAssetForks(
    assetId: string,
    page: number = 0,
    pageSize: number = 20
  ): Promise<MarketplaceResponse<PaginatedResponse<Fork>>> {
    try {
      const forks = await this.storage.getForksByAsset(assetId);

      // Filter for public forks
      const publicForks = forks.filter(f => f.isPublic);

      // Sort by recency
      publicForks.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

      const start = page * pageSize;
      const paginated = publicForks.slice(start, start + pageSize);

      return {
        success: true,
        data: {
          items: paginated,
          total: publicForks.length,
          page,
          pageSize,
          hasMore: start + pageSize < publicForks.length
        }
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  /**
   * Get fork graph for an asset
   */
  async getForkGraph(assetId: string, maxDepth: number = 3): Promise<MarketplaceResponse<ForkGraph>> {
    try {
      const forks = await this.storage.getForksByAsset(assetId);
      const nodes: ForkNode[] = [];

      for (const fork of forks) {
        if (!fork.isPublic) continue;

        const node: ForkNode = {
          assetId: fork.childAssetId,
          name: fork.childAssetId, // In production, fetch actual name
          creator: fork.forkerName,
          forks: []
        };

        // Recursively get nested forks (with depth limit)
        if (maxDepth > 1) {
          const nestedResult = await this.getForkGraph(fork.childAssetId, maxDepth - 1);
          if (nestedResult.success) {
            node.forks = nestedResult.data.forks;
          }
        }

        nodes.push(node);
      }

      return {
        success: true,
        data: {
          assetId,
          forks: nodes,
          depth: maxDepth
        }
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  /**
   * Get user's forks
   */
  async getUserForks(userId: string): Promise<MarketplaceResponse<Fork[]>> {
    try {
      const forks = await this.storage.getForksByUser(userId);

      return {
        success: true,
        data: forks
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  /**
   * Update fork visibility
   */
  async updateForkVisibility(
    forkId: string,
    userId: string,
    isPublic: boolean
  ): Promise<MarketplaceResponse<Fork>> {
    try {
      const fork = await this.storage.getFork(forkId);

      if (!fork) {
        return {
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Fork not found'
          }
        };
      }

      if (fork.forkerId !== userId) {
        return {
          success: false,
          error: {
            code: 'FORBIDDEN',
            message: 'You can only update your own forks'
          }
        };
      }

      await this.storage.updateFork(forkId, { isPublic });

      const updated = await this.storage.getFork(forkId);

      return {
        success: true,
        data: updated!
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  // ========================================================================
  // Merge Requests
  // ========================================================================

  /**
   * Request to merge a fork back to parent
   */
  async requestMerge(params: {
    parentAssetId: string;
    parentCreatorId: string;
    childAssetId: string;
    childAssetName: string;
    childCreatorId: string;
    requestedBy: string;
    notes?: string;
  }): Promise<MarketplaceResponse<ForkRequest>> {
    try {
      const {
        parentAssetId,
        parentCreatorId,
        childAssetId,
        childAssetName,
        childCreatorId,
        requestedBy,
        notes
      } = params;

      // Verify fork exists
      const forks = await this.storage.getForksByAsset(parentAssetId);
      const fork = forks.find(f => f.childAssetId === childAssetId);

      if (!fork) {
        return {
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Fork not found'
          }
        };
      }

      // Check for existing pending request
      const existingRequests = await this.storage.getPendingRequests(parentAssetId);
      const existing = existingRequests.find(r => r.childAssetId === childAssetId);

      if (existing) {
        return {
          success: false,
          error: {
            code: 'ALREADY_PENDING',
            message: 'A merge request is already pending'
          }
        };
      }

      const request: ForkRequest = {
        id: this.generateId('mrg'),
        parentAssetId,
        parentCreatorId,
        childAssetId,
        childCreatorId,
        requestedBy,
        requestedAt: new Date(),
        status: 'pending',
        notes
      };

      await this.storage.createMergeRequest(request);

      // Update fork with merge request
      await this.storage.updateFork(fork.id, {
        mergeRequestStatus: 'pending',
        mergeRequestDate: new Date(),
        mergeRequestNotes: notes
      });

      // Trigger callback
      if (this.onMergeRequested) {
        this.onMergeRequested(request);
      }

      return {
        success: true,
        data: request
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  /**
   * Get pending merge requests for an asset
   */
  async getPendingMergeRequests(assetId: string): Promise<MarketplaceResponse<ForkRequest[]>> {
    try {
      const requests = await this.storage.getPendingRequests(assetId);

      return {
        success: true,
        data: requests
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  /**
   * Respond to a merge request
   */
  async respondToMergeRequest(params: {
    requestId: string;
    userId: string;
    response: 'accept' | 'reject';
    notes?: string;
  }): Promise<MarketplaceResponse<ForkRequest>> {
    try {
      const request = await this.storage.getMergeRequest(params.requestId);

      if (!request) {
        return {
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Merge request not found'
          }
        };
      }

      // Only parent creator can respond
      if (request.parentCreatorId !== params.userId) {
        return {
          success: false,
          error: {
            code: 'FORBIDDEN',
            message: 'Only the original creator can respond to merge requests'
          }
        };
      }

      if (request.status !== 'pending') {
        return {
          success: false,
          error: {
            code: 'INVALID_STATUS',
            message: 'Request has already been resolved'
          }
        };
      }

      const status = params.response === 'accept' ? 'accepted' : 'rejected';
      const updated: ForkRequest = {
        ...request,
        status,
        reviewedAt: new Date(),
        notes: params.notes || request.notes
      };

      await this.storage.updateMergeRequest(params.requestId, updated);

      // Update fork
      const forks = await this.storage.getForksByAsset(request.parentAssetId);
      const fork = forks.find(f => f.childAssetId === request.childAssetId);
      if (fork) {
        await this.storage.updateFork(fork.id, {
          mergeRequestStatus: status
        });
      }

      // Trigger callback for accepted merges
      if (params.response === 'accept' && this.onMergeAccepted) {
        this.onMergeAccepted(updated);
      }

      return {
        success: true,
        data: updated
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  /**
   * Cancel a merge request
   */
  async cancelMergeRequest(
    requestId: string,
    userId: string
  ): Promise<MarketplaceResponse<void>> {
    try {
      const request = await this.storage.getMergeRequest(requestId);

      if (!request) {
        return {
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Merge request not found'
          }
        };
      }

      // Only requester can cancel
      if (request.requestedBy !== userId) {
        return {
          success: false,
          error: {
            code: 'FORBIDDEN',
            message: 'Only the requester can cancel'
          }
        };
      }

      if (request.status !== 'pending') {
        return {
          success: false,
          error: {
            code: 'INVALID_STATUS',
            message: 'Can only cancel pending requests'
          }
        };
      }

      await this.storage.updateMergeRequest(requestId, {
        status: 'cancelled'
      });

      return {
        success: true
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  /**
   * Get merge requests for a user
   */
  async getUserMergeRequests(userId: string): Promise<MarketplaceResponse<{
    incoming: ForkRequest[];
    outgoing: ForkRequest[];
  }>> {
    try {
      const allRequests = await this.storage.getAllMergeRequests();

      const incoming = allRequests.filter(
        r => r.parentCreatorId === userId && r.status === 'pending'
      );
      const outgoing = allRequests.filter(
        r => r.requestedBy === userId
      );

      return {
        success: true,
        data: {
          incoming,
          outgoing
        }
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  // ========================================================================
  // Attribution Helpers
  // ========================================================================

  /**
   * Generate attribution text for a fork
   */
  async generateForkAttribution(forkId: string): Promise<MarketplaceResponse<{
    text: string;
    html: string;
  }>> {
    try {
      const fork = await this.storage.getFork(forkId);

      if (!fork) {
        return {
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Fork not found'
          }
        };
      }

      const text = `This content is based on "${fork.parentAssetId}" by the original creator. ` +
        `Forked by ${fork.forkerName}. ${fork.changesSummary}`;

      const html = `<p class="attribution">
        <em>This content is a derivative work based on "${fork.parentAssetId}".</em><br>
        Forked by <strong>${fork.forkerName}</strong>.<br>
        ${fork.changesSummary}
      </p>`;

      return {
        success: true,
        data: { text, html }
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  /**
   * Check if a change qualifies as a derivative work
   */
  isDerivativeWork(changesSummary: string): boolean {
    // Simple heuristic: significant changes (more than 50 words) or explicitly stated
    const wordCount = changesSummary.split(/\s+/).length;
    const explicitDerivative = /derivative|significant|major|complete|rewrite/i.test(changesSummary);
    return wordCount > 50 || explicitDerivative;
  }

  // ========================================================================
  // Analytics
  // ========================================================================

  /**
   * Get fork statistics for an asset
   */
  async getForkStats(assetId: string): Promise<MarketplaceResponse<{
    totalForks: number;
    publicForks: number;
    activeForks: number;
    mergeRequests: number;
    acceptedMerges: number;
  }>> {
    try {
      const forks = await this.storage.getForksByAsset(assetId);
      const requests = await this.storage.getPendingRequests(assetId);
      const allRequests = await this.storage.getAllMergeRequests();

      const acceptedMerges = allRequests.filter(
        r => r.parentAssetId === assetId && r.status === 'accepted'
      ).length;

      return {
        success: true,
        data: {
          totalForks: forks.length,
          publicForks: forks.filter(f => f.isPublic).length,
          activeForks: forks.filter(f => {
            const daysSinceCreation = (Date.now() - f.createdAt.getTime()) / (1000 * 60 * 60 * 24);
            return daysSinceCreation < 30; // Active if updated within 30 days
          }).length,
          mergeRequests: requests.length,
          acceptedMerges
        }
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  // ========================================================================
  // Helper Methods
  // ========================================================================

  private generateId(prefix: string): string {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
  }
}

export default ForkManager;
