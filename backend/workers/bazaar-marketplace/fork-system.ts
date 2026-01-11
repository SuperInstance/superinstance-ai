/**
 * Bazaar Marketplace - Fork System
 *
 * Handles forking, remixing, and merge requests for assets.
 * Enables the community to build upon each other's work while
 * maintaining proper attribution and licensing compliance.
 */

import {
  Fork,
  ForkGraph,
  ForkNode,
  LicenseType,
  MarketplaceConfig,
  MarketplaceResponse,
  PaginatedResponse,
  DEFAULT_MARKETPLACE_CONFIG
} from './types.js';

// ============================================================================
// Fork Storage
// ============================================================================

interface MergeRequest {
  id: string;
  parentAssetId: string;
  parentCreatorId: string;
  childAssetId: string;
  childAssetName: string;
  childCreatorId: string;
  requestedBy: string;
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled';
  notes?: string;
  responseNotes?: string;
  createdAt: Date;
  respondedAt?: Date;
}

interface ForkNodeData {
  assetId: string;
  name: string;
  creator: string;
  creatorId: string;
  parentAssetId?: string;
  children: string[];
  createdAt: Date;
}

class ForkStorage {
  private forks: Map<string, Fork> = new Map();
  private mergeRequests: Map<string, MergeRequest> = new Map();
  private forkTree: Map<string, ForkNodeData> = new Map();

  async createFork(fork: Fork): Promise<void> {
    this.forks.set(fork.id, fork);

    // Update fork tree
    const parentNode = this.forkTree.get(fork.parentAssetId);
    if (parentNode) {
      parentNode.children.push(fork.childAssetId);
    }
  }

  async getFork(id: string): Promise<Fork | null> {
    return this.forks.get(id) || null;
  }

  async getForksByParent(parentAssetId: string): Promise<Fork[]> {
    return Array.from(this.forks.values()).filter(f => f.parentAssetId === parentAssetId);
  }

  async getForksByUser(forkerId: string): Promise<Fork[]> {
    return Array.from(this.forks.values()).filter(f => f.forkerId === forkerId);
  }

  async getForkByAssets(parentId: string, childId: string): Promise<Fork | null> {
    return Array.from(this.forks.values()).find(
      f => f.parentAssetId === parentId && f.childAssetId === childId
    ) || null;
  }

  async updateFork(id: string, updates: Partial<Fork>): Promise<boolean> {
    const existing = this.forks.get(id);
    if (!existing) return false;

    this.forks.set(id, { ...existing, ...updates });
    return true;
  }

  async deleteFork(id: string): Promise<boolean> {
    return this.forks.delete(id);
  }

  // Merge requests
  async createMergeRequest(request: MergeRequest): Promise<void> {
    this.mergeRequests.set(request.id, request);
  }

  async getMergeRequest(id: string): Promise<MergeRequest | null> {
    return this.mergeRequests.get(id) || null;
  }

  async getMergeRequestsByParent(parentAssetId: string): Promise<MergeRequest[]> {
    return Array.from(this.mergeRequests.values())
      .filter(mr => mr.parentAssetId === parentAssetId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async getMergeRequestsByChild(childAssetId: string): Promise<MergeRequest[]> {
    return Array.from(this.mergeRequests.values())
      .filter(mr => mr.childAssetId === childAssetId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async getMergeRequestsByUser(userId: string): Promise<MergeRequest[]> {
    return Array.from(this.mergeRequests.values())
      .filter(mr => mr.requestedBy === userId || mr.childCreatorId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async updateMergeRequest(id: string, updates: Partial<MergeRequest>): Promise<boolean> {
    const existing = this.mergeRequests.get(id);
    if (!existing) return false;

    this.mergeRequests.set(id, { ...existing, ...updates });
    return true;
  }

  async deleteMergeRequest(id: string): Promise<boolean> {
    return this.mergeRequests.delete(id);
  }

  // Fork tree
  async addForkNode(node: ForkNodeData): Promise<void> {
    this.forkTree.set(node.assetId, node);
  }

  async getForkNode(assetId: string): Promise<ForkNodeData | null> {
    return this.forkTree.get(assetId) || null;
  }

  async buildForkGraph(rootAssetId: string, maxDepth: number = 5): Promise<ForkGraph> {
    const nodes: ForkNode[] = [];
    const visited = new Set<string>();

    const buildNode = (assetId: string, depth: number): ForkNode | null => {
      if (depth > maxDepth || visited.has(assetId)) {
        return null;
      }

      visited.add(assetId);
      const data = this.forkTree.get(assetId);

      if (!data) {
        return null;
      }

      const children: ForkNode[] = [];
      for (const childId of data.children) {
        const childNode = buildNode(childId, depth + 1);
        if (childNode) {
          children.push(childNode);
        }
      }

      return {
        assetId: data.assetId,
        name: data.name,
        creator: data.creator,
        forks: children
      };
    };

    const rootNode = buildNode(rootAssetId, 0);

    return {
      assetId: rootAssetId,
      forks: rootNode ? [rootNode] : [],
      depth: maxDepth
    };
  }

  async getAllForks(): Promise<Fork[]> {
    return Array.from(this.forks.values());
  }

  async getAllMergeRequests(): Promise<MergeRequest[]> {
    return Array.from(this.mergeRequests.values());
  }
}

// ============================================================================
// License Compliance Checker
// ============================================================================

class LicenseComplianceChecker {
  /**
   * Check if forking is allowed based on license
   */
  canFork(licenseType: LicenseType): boolean {
    switch (licenseType) {
      case LicenseType.CC0:
      case LicenseType.CC_BY:
      case LicenseType.CC_BY_SA:
      case LicenseType.CC_BY_NC:
      case LicenseType.CC_BY_NC_SA:
        return true;

      case LicenseType.CC_BY_ND:
      case LicenseType.CC_BY_NC_ND:
        // NoDerivatives licenses don't allow forking
        return false;

      case LicenseType.PROPRIETARY:
      case LicenseType.EDUCATIONAL:
      case LicenseType.REVIEW_ONLY:
        // Check specific terms - default to no
        return false;

      case LicenseType.COMMERCIAL:
        // Commercial use allowed implies forking may be allowed
        // but depends on specific terms
        return true;

      default:
        return false;
    }
  }

  /**
   * Check if commercial use is allowed
   */
  allowsCommercialUse(licenseType: LicenseType): boolean {
    switch (licenseType) {
      case LicenseType.CC0:
      case LicenseType.CC_BY:
      case LicenseType.CC_BY_SA:
      case LicenseType.COMMERCIAL:
        return true;

      case LicenseType.CC_BY_NC:
      case LicenseType.CC_BY_NC_SA:
      case LicenseType.EDUCATIONAL:
        return false;

      default:
        return false;
    }
  }

  /**
   * Check if attribution is required
   */
  requiresAttribution(licenseType: LicenseType): boolean {
    switch (licenseType) {
      case LicenseType.CC0:
      case LicenseType.PROPRIETARY:
        return false;

      case LicenseType.CC_BY:
      case LicenseType.CC_BY_SA:
      case LicenseType.CC_BY_NC:
      case LicenseType.CC_BY_NC_SA:
      case LicenseType.CC_BY_ND:
      case LicenseType.CC_BY_NC_ND:
        return true;

      default:
        return true;
    }
  }

  /**
   * Check if share-alike applies (forks must use same license)
   */
  isShareAlike(licenseType: LicenseType): boolean {
    return licenseType === LicenseType.CC_BY_SA ||
           licenseType === LicenseType.CC_BY_NC_SA;
  }

  /**
   * Get the appropriate license for a fork based on parent license
   */
  getForkLicense(parentLicense: LicenseType, allowsCommercial: boolean): LicenseType {
    // ShareAlice licenses require the same license
    if (this.isShareAlike(parentLicense)) {
      return parentLicense;
    }

    // Non-commercial forks should remain non-commercial
    if (!this.allowsCommercialUse(parentLicense)) {
      return LicenseType.CC_BY_NC;
    }

    // Default to CC-BY for forks
    return LicenseType.CC_BY;
  }

  /**
   * Generate attribution text for a fork
   */
  generateAttribution(params: {
    originalAssetName: string;
    originalCreator: string;
    originalCreatorUrl?: string;
    license: LicenseType;
    modifiedBy?: string;
  }): string {
    const { originalAssetName, originalCreator, originalCreatorUrl, license, modifiedBy } = params;

    if (!this.requiresAttribution(license)) {
      return '';
    }

    let attribution = `Based on "${originalAssetName}" by ${originalCreator}`;

    if (originalCreatorUrl) {
      attribution += ` (${originalCreatorUrl})`;
    }

    if (modifiedBy) {
      attribution += `, modified by ${modifiedBy}`;
    }

    attribution += `. Licensed under ${this.getLicenseName(license)}.`;

    return attribution;
  }

  private getLicenseName(license: LicenseType): string {
    const names: Record<LicenseType, string> = {
      [LicenseType.CC0]: 'CC0 (Public Domain)',
      [LicenseType.CC_BY]: 'CC BY 4.0',
      [LicenseType.CC_BY_SA]: 'CC BY-SA 4.0',
      [LicenseType.CC_BY_NC]: 'CC BY-NC 4.0',
      [LicenseType.CC_BY_NC_SA]: 'CC BY-NC-SA 4.0',
      [LicenseType.CC_BY_ND]: 'CC BY-ND 4.0',
      [LicenseType.CC_BY_NC_ND]: 'CC BY-NC-ND 4.0',
      [LicenseType.PROPRIETARY]: 'All Rights Reserved',
      [LicenseType.COMMERCIAL]: 'Commercial License',
      [LicenseType.EDUCATIONAL]: 'Educational Use License',
      [LicenseType.REVIEW_ONLY]: 'Review Only License'
    };

    return names[license] || license;
  }
}

// ============================================================================
// Fork Manager
// ============================================================================

export class ForkManager {
  private storage: ForkStorage;
  private compliance: LicenseComplianceChecker;
  private config: MarketplaceConfig;

  // Callbacks for integration
  private onForkCallbacks: Array<(fork: Fork) => void> = [];
  private onMergeRequestCallbacks: Array<(request: MergeRequest) => void> = [];

  constructor(config?: Partial<MarketplaceConfig>) {
    this.storage = new ForkStorage();
    this.compliance = new LicenseComplianceChecker();
    this.config = { ...DEFAULT_MARKETPLACE_CONFIG, ...config };
  }

  // ========================================================================
  // Fork Operations
  // ========================================================================

  /**
   * Fork an asset
   */
  async forkAsset(params: {
    parentAssetId: string;
    parentAssetName: string;
    parentCreatorId: string;
    parentLicense: LicenseType;
    childAssetId: string;
    childAssetName: string;
    forkerId: string;
    forkerName: string;
    isPublic: boolean;
    changesSummary: string;
    attributionNotes?: string;
  }): Promise<MarketplaceResponse<{ fork: Fork; attribution: string; suggestedLicense: LicenseType }>> {
    try {
      // Check if forking is allowed
      if (!this.compliance.canFork(params.parentLicense)) {
        return {
          success: false,
          error: {
            code: 'FORK_NOT_ALLOWED',
            message: 'The license of this asset does not permit forking'
          }
        };
      }

      // Check if fork already exists
      const existing = await this.storage.getForkByAssets(
        params.parentAssetId,
        params.childAssetId
      );

      if (existing) {
        return {
          success: false,
          error: {
            code: 'ALREADY_FORKED',
            message: 'This asset has already been forked'
          }
        };
      }

      // Determine appropriate license
      const allowsCommercial = this.compliance.allowsCommercialUse(params.parentLicense);
      const suggestedLicense = this.compliance.getForkLicense(params.parentLicense, allowsCommercial);

      // Generate attribution
      const attribution = this.compliance.generateAttribution({
        originalAssetName: params.parentAssetName,
        originalCreator: params.forkerName, // Would get actual parent creator name in production
        license: params.parentLicense,
        modifiedBy: params.forkerName
      });

      // Create fork
      const fork: Fork = {
        id: this.generateId('fork'),
        parentAssetId: params.parentAssetId,
        childAssetId: params.childAssetId,
        forkerId: params.forkerId,
        forkerName: params.forkerName,
        attributionNotes: params.attributionNotes || attribution,
        changesSummary: params.changesSummary,
        isPublic: params.isPublic,
        isDerivative: true,
        mergeRequestStatus: 'none',
        createdAt: new Date()
      };

      await this.storage.createFork(fork);

      // Add to fork tree
      await this.storage.addForkNode({
        assetId: params.childAssetId,
        name: params.childAssetName,
        creator: params.forkerName,
        creatorId: params.forkerId,
        parentAssetId: params.parentAssetId,
        children: [],
        createdAt: new Date()
      });

      // Trigger callbacks
      for (const callback of this.onForkCallbacks) {
        callback(fork);
      }

      return {
        success: true,
        data: {
          fork,
          attribution,
          suggestedLicense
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
   * Get all forks of an asset
   */
  async getAssetForks(
    assetId: string,
    page: number = 0,
    pageSize: number = 20
  ): Promise<MarketplaceResponse<PaginatedResponse<Fork>>> {
    try {
      const forks = await this.storage.getForksByParent(assetId);

      // Filter by public status
      const publicForks = forks.filter(f => f.isPublic);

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
   * Get fork graph showing all descendants
   */
  async getForkGraph(
    assetId: string,
    maxDepth: number = 3
  ): Promise<MarketplaceResponse<ForkGraph>> {
    try {
      const graph = await this.storage.buildForkGraph(assetId, maxDepth);

      return {
        success: true,
        data: graph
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
   * Get fork chain from original to current asset
   */
  async getForkChain(assetId: string): Promise<MarketplaceResponse<Fork[]>> {
    try {
      const chain: Fork[] = [];
      let currentId = assetId;
      const visited = new Set<string>();

      while (currentId && !visited.has(currentId)) {
        visited.add(currentId);
        const forks = await this.storage.getForksByParent(currentId);

        // Find the fork that has this as a child
        // This is a simplified approach - in production, would have direct parent reference
        const allForks = await this.storage.getAllForks();
        const parentFork = allForks.find(f => f.childAssetId === currentId);

        if (parentFork) {
          chain.unshift(parentFork);
          currentId = parentFork.parentAssetId;
        } else {
          break;
        }
      }

      return {
        success: true,
        data: chain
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
  // Merge Request Operations
  // ========================================================================

  /**
   * Request to merge a fork back into the original
   */
  async requestMerge(params: {
    parentAssetId: string;
    parentCreatorId: string;
    childAssetId: string;
    childAssetName: string;
    childCreatorId: string;
    requestedBy: string;
    notes?: string;
  }): Promise<MarketplaceResponse<MergeRequest>> {
    try {
      // Check if fork exists
      const fork = await this.storage.getForkByAssets(
        params.parentAssetId,
        params.childAssetId
      );

      if (!fork) {
        return {
          success: false,
          error: {
            code: 'FORK_NOT_FOUND',
            message: 'Fork relationship not found'
          }
        };
      }

      // Check if there's already a pending merge request
      const existingRequests = await this.storage.getMergeRequestsByChild(params.childAssetId);
      const pendingRequest = existingRequests.find(mr => mr.status === 'pending');

      if (pendingRequest) {
        return {
          success: false,
          error: {
            code: 'PENDING_REQUEST_EXISTS',
            message: 'A pending merge request already exists for this fork'
          }
        };
      }

      // Create merge request
      const request: MergeRequest = {
        id: this.generateId('mr'),
        parentAssetId: params.parentAssetId,
        parentCreatorId: params.parentCreatorId,
        childAssetId: params.childAssetId,
        childAssetName: params.childAssetName,
        childCreatorId: params.childCreatorId,
        requestedBy: params.requestedBy,
        status: 'pending',
        notes: params.notes,
        createdAt: new Date()
      };

      await this.storage.createMergeRequest(request);

      // Update fork status
      await this.storage.updateFork(fork.id, {
        mergeRequestStatus: 'pending',
        mergeRequestDate: new Date(),
        mergeRequestNotes: params.notes
      });

      // Trigger callbacks
      for (const callback of this.onMergeRequestCallbacks) {
        callback(request);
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
   * Get merge requests for a user
   */
  async getMergeRequests(
    userId: string,
    type: 'incoming' | 'outgoing' | 'all' = 'all'
  ): Promise<MarketplaceResponse<MergeRequest[]>> {
    try {
      let requests: MergeRequest[];

      if (type === 'incoming') {
        // Requests where user is the parent creator
        const allRequests = await this.storage.getAllMergeRequests();
        requests = allRequests.filter(mr => mr.parentCreatorId === userId);
      } else if (type === 'outgoing') {
        // Requests created by user
        requests = await this.storage.getMergeRequestsByUser(userId);
      } else {
        // All requests involving user
        const allRequests = await this.storage.getAllMergeRequests();
        requests = allRequests.filter(
          mr => mr.parentCreatorId === userId ||
                mr.childCreatorId === userId ||
                mr.requestedBy === userId
        );
      }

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
  }): Promise<MarketplaceResponse<MergeRequest>> {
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
            message: `Merge request is ${request.status}, cannot respond`
          }
        };
      }

      const newStatus: 'accepted' | 'rejected' | 'cancelled' =
        params.response === 'accept' ? 'accepted' : 'rejected';

      await this.storage.updateMergeRequest(params.requestId, {
        status: newStatus,
        responseNotes: params.notes,
        respondedAt: new Date()
      });

      // Update fork status
      const fork = await this.storage.getForkByAssets(
        request.parentAssetId,
        request.childAssetId
      );

      if (fork) {
        await this.storage.updateFork(fork.id, {
          mergeRequestStatus: newStatus
        });
      }

      const updated = await this.storage.getMergeRequest(params.requestId);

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

      // Only requester or child creator can cancel
      if (request.requestedBy !== userId && request.childCreatorId !== userId) {
        return {
          success: false,
          error: {
            code: 'FORBIDDEN',
            message: 'You do not have permission to cancel this request'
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

      // Update fork status
      const fork = await this.storage.getForkByAssets(
        request.parentAssetId,
        request.childAssetId
      );

      if (fork) {
        await this.storage.updateFork(fork.id, {
          mergeRequestStatus: 'cancelled'
        });
      }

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

  // ========================================================================
  // Callback Registration
  // ========================================================================

  onForkCreated(callback: (fork: Fork) => void): void {
    this.onForkCallbacks.push(callback);
  }

  onMergeRequestCreated(callback: (request: MergeRequest) => void): void {
    this.onMergeRequestCallbacks.push(callback);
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
    pendingMergeRequests: number;
    acceptedMergeRequests: number;
    rejectedMergeRequests: number;
    totalDepth: number;
  }>> {
    try {
      const forks = await this.storage.getForksByParent(assetId);
      const mergeRequests = await this.storage.getMergeRequestsByParent(assetId);

      const publicForks = forks.filter(f => f.isPublic);

      // Calculate total depth of fork tree
      let maxDepth = 0;
      const calculateDepth = async (parentId: string, depth: number): Promise<void> => {
        if (depth > maxDepth) {
          maxDepth = depth;
        }
        const childForks = await this.storage.getForksByParent(parentId);
        for (const fork of childForks) {
          await calculateDepth(fork.childAssetId, depth + 1);
        }
      };
      await calculateDepth(assetId, 0);

      return {
        success: true,
        data: {
          totalForks: forks.length,
          publicForks: publicForks.length,
          pendingMergeRequests: mergeRequests.filter(mr => mr.status === 'pending').length,
          acceptedMergeRequests: mergeRequests.filter(mr => mr.status === 'accepted').length,
          rejectedMergeRequests: mergeRequests.filter(mr => mr.status === 'rejected').length,
          totalDepth: maxDepth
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
   * Get most forked assets
   */
  async getMostForked(limit: number = 10): Promise<MarketplaceResponse<Array<{
    assetId: string;
    forkCount: number;
  }>>> {
    try {
      const allForks = await this.storage.getAllForks();
      const counts = new Map<string, number>();

      for (const fork of allForks) {
        counts.set(fork.parentAssetId, (counts.get(fork.parentAssetId) || 0) + 1);
      }

      const sorted = Array.from(counts.entries())
        .map(([assetId, forkCount]) => ({ assetId, forkCount }))
        .sort((a, b) => b.forkCount - a.forkCount)
        .slice(0, limit);

      return {
        success: true,
        data: sorted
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
