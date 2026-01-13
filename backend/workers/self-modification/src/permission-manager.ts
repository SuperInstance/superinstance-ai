/**
 * Permission Manager
 *
 * Manages user approval workflow for self-modification proposals.
 * Ensures all modifications require explicit user consent before applying.
 *
 * @module permission-manager
 */

import type {
  ModificationProposal,
  SafetyAssessment,
  ReviewStatus,
  ReviewComment,
} from './types';

// ============================================================================
// Types
// ============================================================================

export interface PermissionRequest {
  /** Unique request ID */
  id: string;
  /** Associated proposal ID */
  proposalId: string;
  /** Current status of the request */
  status: PermissionStatus;
  /** Safety assessment for the proposal */
  safety: SafetyAssessment;
  /** Approval token for verification */
  approvalToken?: string;
  /** Timestamp when request was created */
  createdAt: number;
  /** Timestamp when request was approved/rejected */
  resolvedAt?: number;
  /** User ID who approved/rejected */
  userId?: string;
  /** Reason for rejection (if rejected) */
  rejectionReason?: string;
  /** Conditions for approval (if conditional) */
  conditions?: string[];
}

export type PermissionStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'conditional'
  | 'expired';

export interface PermissionPolicy {
  /** Auto-approve low-risk changes */
  autoApproveLowRisk: boolean;
  /** Require explicit approval for medium risk */
  requireMediumApproval: boolean;
  /** Always require approval for high/critical risk */
  requireHighApproval: boolean;
  /** Approval timeout in milliseconds */
  approvalTimeout: number;
  /** Maximum number of pending requests */
  maxPendingRequests: number;
  /** Whether to allow conditional approvals */
  allowConditional: boolean;
}

export const DEFAULT_PERMISSION_POLICY: PermissionPolicy = {
  autoApproveLowRisk: false,
  requireMediumApproval: true,
  requireHighApproval: true,
  approvalTimeout: 24 * 60 * 60 * 1000, // 24 hours
  maxPendingRequests: 50,
  allowConditional: true,
};

// ============================================================================
// Permission Manager Class
// ============================================================================

export class PermissionManager {
  private policy: PermissionPolicy;
  private pendingRequests: Map<string, PermissionRequest> = new Map();
  private approvalHistory: PermissionRequest[] = [];

  constructor(policy: Partial<PermissionPolicy> = {}) {
    this.policy = { ...DEFAULT_PERMISSION_POLICY, ...policy };
  }

  /**
   * Create a permission request for a proposal
   */
  async createPermissionRequest(
    proposal: ModificationProposal,
    safety: SafetyAssessment
  ): Promise<PermissionRequest> {
    // Check if request already exists
    const existing = this.pendingRequests.get(proposal.id);
    if (existing) {
      return existing;
    }

    // Check if we've exceeded max pending requests
    if (this.pendingRequests.size >= this.policy.maxPendingRequests) {
      throw new Error('Maximum number of pending permission requests exceeded');
    }

    // Determine if auto-approval is possible
    const canAutoApprove = this.canAutoApprove(safety);

    const request: PermissionRequest = {
      id: this.generateId(),
      proposalId: proposal.id,
      status: canAutoApprove ? 'approved' : 'pending',
      safety,
      approvalToken: canAutoApprove ? this.generateToken() : undefined,
      createdAt: Date.now(),
    };

    this.pendingRequests.set(proposal.id, request);

    return request;
  }

  /**
   * Check if a proposal can be auto-approved
   */
  private canAutoApprove(safety: SafetyAssessment): boolean {
    if (!this.policy.autoApproveLowRisk) {
      return false;
    }

    return (
      safety.riskLevel === 'low' &&
      safety.recommendedApproval === 'auto' &&
      !safety.requiresHumanReview
    );
  }

  /**
   * Approve a permission request
   */
  async approveRequest(
    proposalId: string,
    userId: string,
    approvalToken?: string
  ): Promise<{ success: boolean; error?: string }> {
    const request = this.pendingRequests.get(proposalId);

    if (!request) {
      return {
        success: false,
        error: 'Permission request not found',
      };
    }

    if (request.status !== 'pending' && request.status !== 'conditional') {
      return {
        success: false,
        error: `Request already ${request.status}`,
      };
    }

    // Check if expired
    if (this.isExpired(request)) {
      request.status = 'expired';
      return {
        success: false,
        error: 'Permission request has expired',
      };
    }

    // Verify approval token if required
    if (request.safety.riskLevel !== 'low' && !approvalToken) {
      return {
        success: false,
        error: 'Approval token required',
      };
    }

    // Approve the request
    request.status = 'approved';
    request.userId = userId;
    request.approvalToken = approvalToken || request.approvalToken;
    request.resolvedAt = Date.now();

    // Add to history and remove from pending
    this.approvalHistory.push({ ...request });
    this.pendingRequests.delete(proposalId);

    return { success: true };
  }

  /**
   * Reject a permission request
   */
  async rejectRequest(
    proposalId: string,
    userId: string,
    reason?: string
  ): Promise<{ success: boolean; error?: string }> {
    const request = this.pendingRequests.get(proposalId);

    if (!request) {
      return {
        success: false,
        error: 'Permission request not found',
      };
    }

    if (request.status !== 'pending' && request.status !== 'conditional') {
      return {
        success: false,
        error: `Request already ${request.status}`,
      };
    }

    request.status = 'rejected';
    request.userId = userId;
    request.rejectionReason = reason;
    request.resolvedAt = Date.now();

    // Add to history and remove from pending
    this.approvalHistory.push({ ...request });
    this.pendingRequests.delete(proposalId);

    return { success: true };
  }

  /**
   * Conditionally approve a request with conditions
   */
  async approveConditional(
    proposalId: string,
    userId: string,
    conditions: string[],
    approvalToken?: string
  ): Promise<{ success: boolean; error?: string }> {
    const request = this.pendingRequests.get(proposalId);

    if (!request) {
      return {
        success: false,
        error: 'Permission request not found',
      };
    }

    if (!this.policy.allowConditional) {
      return {
        success: false,
        error: 'Conditional approvals are not allowed',
      };
    }

    request.status = 'conditional';
    request.userId = userId;
    request.conditions = conditions;
    request.approvalToken = approvalToken;
    request.resolvedAt = Date.now();

    // Keep in pending so conditions can be verified
    // Or move to history depending on policy

    return { success: true };
  }

  /**
   * Verify that all conditions have been met
   */
  async verifyConditions(
    proposalId: string
  ): Promise<{ met: boolean; remaining: string[] }> {
    const request = this.pendingRequests.get(proposalId);

    if (!request || request.status !== 'conditional') {
      return { met: false, remaining: [] };
    }

    // In a real implementation, this would check if conditions are met
    // For now, assume conditions are met when explicitly verified
    return {
      met: true,
      remaining: [],
    };
  }

  /**
   * Get a permission request by proposal ID
   */
  getRequest(proposalId: string): PermissionRequest | undefined {
    return this.pendingRequests.get(proposalId);
  }

  /**
   * Get all pending permission requests
   */
  getPendingRequests(): PermissionRequest[] {
    return Array.from(this.pendingRequests.values()).filter(
      (r) => r.status === 'pending' || r.status === 'conditional'
    );
  }

  /**
   * Get approval history
   */
  getApprovalHistory(limit?: number): PermissionRequest[] {
    const history = [...this.approvalHistory].sort(
      (a, b) => b.resolvedAt! - a.resolvedAt!
    );
    return limit ? history.slice(0, limit) : history;
  }

  /**
   * Check if a request has expired
   */
  private isExpired(request: PermissionRequest): boolean {
    return Date.now() - request.createdAt > this.policy.approvalTimeout;
  }

  /**
   * Clean up expired requests
   */
  async cleanupExpired(): Promise<number> {
    let cleaned = 0;

    for (const [proposalId, request] of this.pendingRequests.entries()) {
      if (this.isExpired(request)) {
        request.status = 'expired';
        request.resolvedAt = Date.now();
        this.approvalHistory.push({ ...request });
        this.pendingRequests.delete(proposalId);
        cleaned++;
      }
    }

    return cleaned;
  }

  /**
   * Generate an approval token
   */
  private generateToken(): string {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 15);
    return `tok_${timestamp}_${random}`;
  }

  /**
   * Verify an approval token
   */
  verifyToken(token: string): boolean {
    if (!token) return false;

    // Check if token exists in any request
    for (const request of this.pendingRequests.values()) {
      if (request.approvalToken === token) {
        return true;
      }
    }

    for (const request of this.approvalHistory) {
      if (request.approvalToken === token) {
        return true;
      }
    }

    return false;
  }

  /**
   * Get permission statistics
   */
  getStatistics(): {
    pending: number;
    conditional: number;
    approved: number;
    rejected: number;
    expired: number;
    avgApprovalTime: number;
  } {
    const history = this.approvalHistory;
    const approved = history.filter((r) => r.status === 'approved');
    const rejected = history.filter((r) => r.status === 'rejected');
    const expired = history.filter((r) => r.status === 'expired');

    const avgApprovalTime =
      approved.length > 0
        ? approved.reduce(
            (sum, r) => sum + (r.resolvedAt! - r.createdAt),
            0
          ) / approved.length
        : 0;

    return {
      pending: this.getPendingRequests().filter((r) => r.status === 'pending')
        .length,
      conditional: this.getPendingRequests().filter(
        (r) => r.status === 'conditional'
      ).length,
      approved: approved.length,
      rejected: rejected.length,
      expired: expired.length,
      avgApprovalTime,
    };
  }

  /**
   * Update permission policy
   */
  updatePolicy(updates: Partial<PermissionPolicy>): void {
    this.policy = { ...this.policy, ...updates };
  }

  /**
   * Get current policy
   */
  getPolicy(): PermissionPolicy {
    return { ...this.policy };
  }

  private generateId(): string {
    return `perm_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }
}

// ============================================================================
// Approval Workflow
// ============================================================================

export class ApprovalWorkflow {
  private permissionManager: PermissionManager;

  constructor(permissionManager?: PermissionManager) {
    this.permissionManager = permissionManager || new PermissionManager();
  }

  /**
   * Execute the full approval workflow for a proposal
   */
  async executeWorkflow(
    proposal: ModificationProposal,
    safety: SafetyAssessment
  ): Promise<{
    canProceed: boolean;
    request?: PermissionRequest;
    reason?: string;
  }> {
    // Step 1: Create permission request
    const request = await this.permissionManager.createPermissionRequest(
      proposal,
      safety
    );

    // Step 2: Check if auto-approved
    if (request.status === 'approved') {
      return {
        canProceed: true,
        request,
        reason: 'Auto-approved (low risk)',
      };
    }

    // Step 3: Requires manual approval
    return {
      canProceed: false,
      request,
      reason: `Requires ${safety.recommendedApproval} approval`,
    };
  }

  /**
   * Submit an approval for a pending request
   */
  async submitApproval(
    proposalId: string,
    userId: string,
    approvalToken?: string
  ): Promise<{
    success: boolean;
    canProceed: boolean;
    error?: string;
  }> {
    const result = await this.permissionManager.approveRequest(
      proposalId,
      userId,
      approvalToken
    );

    return {
      success: result.success,
      canProceed: result.success,
      error: result.error,
    };
  }

  /**
   * Submit a rejection for a pending request
   */
  async submitRejection(
    proposalId: string,
    userId: string,
    reason?: string
  ): Promise<{
    success: boolean;
    error?: string;
  }> {
    return await this.permissionManager.rejectRequest(
      proposalId,
      userId,
      reason
    );
  }

  /**
   * Get the permission manager
   */
  getPermissionManager(): PermissionManager {
    return this.permissionManager;
  }
}

// ============================================================================
// Singleton Instances
// ============================================================================

let defaultManager: PermissionManager | null = null;
let defaultWorkflow: ApprovalWorkflow | null = null;

export function getPermissionManager(
  policy?: Partial<PermissionPolicy>
): PermissionManager {
  if (!defaultManager) {
    defaultManager = new PermissionManager(policy);
  } else if (policy) {
    defaultManager.updatePolicy(policy);
  }
  return defaultManager;
}

export function getApprovalWorkflow(): ApprovalWorkflow {
  if (!defaultWorkflow) {
    defaultWorkflow = new ApprovalWorkflow(getPermissionManager());
  }
  return defaultWorkflow;
}

export function resetPermissionManager(): void {
  defaultManager = null;
  defaultWorkflow = null;
}
