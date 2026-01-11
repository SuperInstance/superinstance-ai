/**
 * Bazaar Marketplace - Content Moderation
 *
 * Handles content moderation queues, automated flagging,
 * and manual review processes.
 */

import {
  ModerationReport,
  ModerationReason,
  ModerationAction,
  ModerationQueue,
  ModerationPriority,
  MarketplaceResponse,
  AssetListing,
  DEFAULT_MARKETPLACE_CONFIG
} from './types.js';

// ============================================================================
// Moderation Storage
// ============================================================================

interface PendingSubmission {
  listingId: string;
  submittedAt: Date;
  priority: 'low' | 'medium' | 'high';
  submitterId: string;
  type: 'new_listing' | 'price_change' | 'update';
}

interface ModerationSession {
  moderatorId: string;
  startTime: Date;
  processed: number;
  approved: number;
  rejected: number;
  skipped: number;
}

class ModerationStorage {
  private reports: Map<string, ModerationReport> = new Map();
  private pendingSubmissions: Map<string, PendingSubmission> = new Map();
  private activeSessions: Map<string, ModerationSession> = new Map();
  private actionHistory: Array<{
    reportId: string;
    action: ModerationAction;
    moderatorId: string;
    timestamp: Date;
  }> = [];

  // Reports
  async createReport(report: ModerationReport): Promise<void> {
    this.reports.set(report.id, report);
  }

  async getReport(id: string): Promise<ModerationReport | null> {
    return this.reports.get(id) || null;
  }

  async updateReport(
    id: string,
    updates: Partial<ModerationReport>
  ): Promise<boolean> {
    const existing = this.reports.get(id);
    if (!existing) return false;

    this.reports.set(id, { ...existing, ...updates });
    return true;
  }

  async getReportsByStatus(status: ModerationReport['status']): Promise<ModerationReport[]> {
    return Array.from(this.reports.values()).filter(r => r.status === status);
  }

  async getReportsByAsset(assetId: string): Promise<ModerationReport[]> {
    return Array.from(this.reports.values()).filter(r => r.targetAssetId === assetId);
  }

  async getReportsByUser(userId: string): Promise<ModerationReport[]> {
    return Array.from(this.reports.values()).filter(r => r.targetUserId === userId);
  }

  async getAllReports(): Promise<ModerationReport[]> {
    return Array.from(this.reports.values());
  }

  // Pending Submissions
  async addPendingSubmission(submission: PendingSubmission): Promise<void> {
    this.pendingSubmissions.set(submission.listingId, submission);
  }

  async getPendingSubmission(listingId: string): Promise<PendingSubmission | null> {
    return this.pendingSubmissions.get(listingId) || null;
  }

  async removePendingSubmission(listingId: string): Promise<boolean> {
    return this.pendingSubmissions.delete(listingId);
  }

  async getPendingSubmissions(): Promise<PendingSubmission[]> {
    return Array.from(this.pendingSubmissions.values())
      .sort((a, b) => a.submittedAt.getTime() - b.submittedAt.getTime());
  }

  async getPendingSubmissionsByPriority(priority: PendingSubmission['priority']): Promise<PendingSubmission[]> {
    return Array.from(this.pendingSubmissions.values())
      .filter(s => s.priority === priority)
      .sort((a, b) => a.submittedAt.getTime() - b.submittedAt.getTime());
  }

  // Sessions
  async startSession(moderatorId: string): Promise<ModerationSession> {
    const session: ModerationSession = {
      moderatorId,
      startTime: new Date(),
      processed: 0,
      approved: 0,
      rejected: 0,
      skipped: 0
    };
    this.activeSessions.set(moderatorId, session);
    return session;
  }

  async getSession(moderatorId: string): Promise<ModerationSession | null> {
    return this.activeSessions.get(moderatorId) || null;
  }

  async updateSession(
    moderatorId: string,
    updates: Partial<ModerationSession>
  ): Promise<void> {
    const session = this.activeSessions.get(moderatorId);
    if (session) {
      this.activeSessions.set(moderatorId, { ...session, ...updates });
    }
  }

  async endSession(moderatorId: string): Promise<boolean> {
    return this.activeSessions.delete(moderatorId);
  }

  // Action History
  async recordAction(
    reportId: string,
    action: ModerationAction,
    moderatorId: string
  ): Promise<void> {
    this.actionHistory.push({
      reportId,
      action,
      moderatorId,
      timestamp: new Date()
    });
  }

  async getActionHistory(moderatorId?: string): Promise<typeof this.actionHistory> {
    if (moderatorId) {
      return this.actionHistory.filter(a => a.moderatorId === moderatorId);
    }
    return this.actionHistory;
  }
}

// ============================================================================
// Moderation Manager
// ============================================================================

export class ModerationManager {
  private storage: ModerationStorage;
  private autoModerationEnabled: boolean = true;
  private trustedModerators: Set<string> = new Set();

  // Callbacks
  private onListingApproved?: (listingId: string) => void;
  private onListingRejected?: (listingId: string, reason: string) => void;
  private onUserSuspended?: (userId: string, reason: string) => void;

  constructor() {
    this.storage = new ModerationStorage();
  }

  /**
   * Set callbacks for moderation actions
   */
  onModerationAction(callbacks: {
    onListingApproved?: (listingId: string) => void;
    onListingRejected?: (listingId: string, reason: string) => void;
    onUserSuspended?: (userId: string, reason: string) => void;
  }): void {
    this.onListingApproved = callbacks.onListingApproved;
    this.onListingRejected = callbacks.onListingRejected;
    this.onUserSuspended = callbacks.onUserSuspended;
  }

  /**
   * Add trusted moderator
   */
  addTrustedModerator(moderatorId: string): void {
    this.trustedModerators.add(moderatorId);
  }

  /**
   * Remove trusted moderator
   */
  removeTrustedModerator(moderatorId: string): void {
    this.trustedModerators.delete(moderatorId);
  }

  // ========================================================================
  // Submission Queue
  // ========================================================================

  /**
   * Submit a listing for moderation
   */
  async submitForModeration(params: {
    listingId: string;
    submitterId: string;
    type: 'new_listing' | 'price_change' | 'update';
    autoModerate: boolean;
  }): Promise<MarketplaceResponse<{
    approved: boolean;
    reason?: string;
  }>> {
    try {
      const { listingId, submitterId, type, autoModerate } = params;

      // Auto-moderation for trusted users
      if (autoModerate && this.trustedModerators.has(submitterId)) {
        return {
          success: true,
          data: {
            approved: true,
            reason: 'Auto-approved for trusted creator'
          }
        };
      }

      // Run automated checks
      const autoResult = await this.runAutomatedChecks(listingId);
      if (autoModerate && autoResult.passed) {
        return {
          success: true,
          data: {
            approved: true,
            reason: autoResult.reason
          }
        };
      }

      // Add to queue
      const priority = this.calculatePriority(params, autoResult);
      await this.storage.addPendingSubmission({
        listingId,
        submittedAt: new Date(),
        priority,
        submitterId,
        type
      });

      return {
        success: true,
        data: {
          approved: false,
          reason: autoResult.passed ? 'Pending manual review' : autoResult.reason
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
   * Get next submission for moderation
   */
  async getNextSubmission(moderatorId: string): Promise<MarketplaceResponse<PendingSubmission | null>> {
    try {
      // Start or update session
      let session = await this.storage.getSession(moderatorId);
      if (!session) {
        session = await this.storage.startSession(moderatorId);
      }

      // Get next high-priority submission
      const highPriority = await this.storage.getPendingSubmissionsByPriority('high');
      if (highPriority.length > 0) {
        return {
          success: true,
          data: highPriority[0]
        };
      }

      const mediumPriority = await this.storage.getPendingSubmissionsByPriority('medium');
      if (mediumPriority.length > 0) {
        return {
          success: true,
          data: mediumPriority[0]
        };
      }

      const lowPriority = await this.storage.getPendingSubmissionsByPriority('low');
      if (lowPriority.length > 0) {
        return {
          success: true,
          data: lowPriority[0]
        };
      }

      return {
        success: true,
        data: null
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
   * Approve a submission
   */
  async approveSubmission(
    listingId: string,
    moderatorId: string
  ): Promise<MarketplaceResponse<void>> {
    try {
      await this.storage.removePendingSubmission(listingId);

      // Update session
      const session = await this.storage.getSession(moderatorId);
      if (session) {
        await this.storage.updateSession(moderatorId, {
          processed: session.processed + 1,
          approved: session.approved + 1
        });
      }

      // Trigger callback
      if (this.onListingApproved) {
        this.onListingApproved(listingId);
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

  /**
   * Reject a submission
   */
  async rejectSubmission(
    listingId: string,
    moderatorId: string,
    reason: string
  ): Promise<MarketplaceResponse<void>> {
    try {
      await this.storage.removePendingSubmission(listingId);

      // Update session
      const session = await this.storage.getSession(moderatorId);
      if (session) {
        await this.storage.updateSession(moderatorId, {
          processed: session.processed + 1,
          rejected: session.rejected + 1
        });
      }

      // Record action
      await this.storage.recordAction(listingId, ModerationAction.CONTENT_REMOVED, moderatorId);

      // Trigger callback
      if (this.onListingRejected) {
        this.onListingRejected(listingId, reason);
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

  /**
   * Skip a submission (review later)
   */
  async skipSubmission(
    listingId: string,
    moderatorId: string
  ): Promise<MarketplaceResponse<void>> {
    try {
      const submission = await this.storage.getPendingSubmission(listingId);
      if (submission) {
        // Move to end of queue
        await this.storage.removePendingSubmission(listingId);
        submission.submittedAt = new Date();
        await this.storage.addPendingSubmission(submission);
      }

      // Update session
      const session = await this.storage.getSession(moderatorId);
      if (session) {
        await this.storage.updateSession(moderatorId, {
          processed: session.processed + 1,
          skipped: session.skipped + 1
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
  // Reports
  // ========================================================================

  /**
   * Report content
   */
  async reportContent(params: {
    reporterId: string;
    reporterName: string;
    targetAssetId?: string;
    targetUserId?: string;
    targetCommentId?: string;
    reason: ModerationReason;
    description: string;
    severity: 'low' | 'medium' | 'high' | 'critical';
  }): Promise<MarketplaceResponse<ModerationReport>> {
    try {
      const {
        reporterId,
        reporterName,
        targetAssetId,
        targetUserId,
        targetCommentId,
        reason,
        description,
        severity
      } = params;

      if (!targetAssetId && !targetUserId && !targetCommentId) {
        return {
          success: false,
          error: {
            code: 'INVALID_TARGET',
            message: 'Must specify target (asset, user, or comment)'
          }
        };
      }

      const report: ModerationReport = {
        id: this.generateId('rpt'),
        reporterId,
        reporterName,
        targetAssetId,
        targetUserId,
        targetCommentId,
        reason,
        description,
        severity,
        status: 'pending',
        createdAt: new Date()
      };

      await this.storage.createReport(report);

      // Critical reports get immediate attention
      if (severity === 'critical') {
        // In production, trigger immediate notification
      }

      return {
        success: true,
        data: report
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
   * Get report queue
   */
  async getReportQueue(): Promise<MarketplaceResponse<ModerationQueue>> {
    try {
      const pending = await this.storage.getReportsByStatus('pending');
      const underReview = await this.storage.getReportsByStatus('under_review');
      const resolved = await this.storage.getReportsByStatus('resolved');

      // Calculate priority
      const pendingSubmissions = await this.storage.getPendingSubmissions();
      const now = Date.now();

      const priority: ModerationPriority[] = [
        {
          type: 'new_submissions',
          count: pendingSubmissions.length,
          avgWaitTime: pendingSubmissions.length > 0
            ? (now - pendingSubmissions[0].submittedAt.getTime()) / (1000 * 60)
            : 0
        },
        {
          type: 'reports',
          count: pending.length,
          avgWaitTime: pending.length > 0
            ? (now - pending[0].createdAt.getTime()) / (1000 * 60)
            : 0
        },
        {
          type: 'appeals',
          count: 0, // Not implemented yet
          avgWaitTime: 0
        }
      ];

      return {
        success: true,
        data: {
          pending: pending.length,
          underReview: underReview.length,
          resolved: resolved.length,
          priority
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
   * Get pending reports
   */
  async getPendingReports(
    limit: number = 50,
    severity?: ModerationReport['severity']
  ): Promise<MarketplaceResponse<ModerationReport[]>> {
    try {
      let reports = await this.storage.getReportsByStatus('pending');

      if (severity) {
        reports = reports.filter(r => r.severity === severity);
      }

      // Sort by severity and date
      const severityOrder = { critical: 0, high: 1, medium: 2, low: 3 };
      reports.sort((a, b) => {
        if (a.severity !== b.severity) {
          return severityOrder[a.severity] - severityOrder[b.severity];
        }
        return a.createdAt.getTime() - b.createdAt.getTime();
      });

      return {
        success: true,
        data: reports.slice(0, limit)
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
   * Review a report
   */
  async reviewReport(params: {
    reportId: string;
    moderatorId: string;
    status: 'under_review' | 'resolved' | 'dismissed';
    action: ModerationAction;
    resolution?: string;
    actionNotes?: string;
  }): Promise<MarketplaceResponse<ModerationReport>> {
    try {
      const report = await this.storage.getReport(params.reportId);

      if (!report) {
        return {
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Report not found'
          }
        };
      }

      const updated: ModerationReport = {
        ...report,
        status: params.status,
        actionTaken: params.action,
        resolution: params.resolution,
        actionNotes: params.actionNotes,
        resolvedBy: params.moderatorId,
        reviewedAt: new Date()
      };

      await this.storage.updateReport(params.reportId, updated);

      // Execute action
      await this.executeModerationAction(params.action, report, params.moderatorId);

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
   * Get reports for an asset
   */
  async getAssetReports(assetId: string): Promise<MarketplaceResponse<ModerationReport[]>> {
    try {
      const reports = await this.storage.getReportsByAsset(assetId);

      return {
        success: true,
        data: reports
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
  // Automated Checks
  // ========================================================================

  private async runAutomatedChecks(listingId: string): Promise<{
    passed: boolean;
    reason?: string;
  }> {
    // In production, this would run various checks:
    // - Malware scanning
    // - Content filtering (offensive language, images)
    // - Copyright detection
    // - Spam detection
    // - Quality thresholds

    // For now, return pass
    return {
      passed: true,
      reason: 'Passed automated checks'
    };
  }

  private calculatePriority(
    params: { type: string; submitterId: string },
    autoResult: { passed: boolean; reason?: string }
  ): PendingSubmission['priority'] {
    // Critical submissions
    if (!autoResult.passed) {
      return 'high';
    }

    // Price changes need attention
    if (params.type === 'price_change') {
      return 'medium';
    }

    // New listings from new users
    if (!this.trustedModerators.has(params.submitterId)) {
      return 'medium';
    }

    return 'low';
  }

  private async executeModerationAction(
    action: ModerationAction,
    report: ModerationReport,
    moderatorId: string
  ): Promise<void> {
    await this.storage.recordAction(report.id, action, moderatorId);

    switch (action) {
      case ModerationAction.ACCOUNT_SUSPENDED:
        if (report.targetUserId && this.onUserSuspended) {
          this.onUserSuspended(report.targetUserId, report.resolution || 'Policy violation');
        }
        break;
      case ModerationAction.CONTENT_REMOVED:
      case ModerationAction.CONTENT_DELISTED:
        if (report.targetAssetId && this.onListingRejected) {
          this.onListingRejected(report.targetAssetId, report.resolution || 'Content removed');
        }
        break;
      case ModerationAction.ACCOUNT_BANNED:
        if (report.targetUserId && this.onUserSuspended) {
          this.onUserSuspended(report.targetUserId, 'Account banned');
        }
        break;
    }
  }

  // ========================================================================
  // Session Management
  // ========================================================================

  /**
   * Get moderator session stats
   */
  async getSessionStats(moderatorId: string): Promise<MarketplaceResponse<ModerationSession | null>> {
    try {
      const session = await this.storage.getSession(moderatorId);

      return {
        success: true,
        data: session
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
   * End moderation session
   */
  async endSession(moderatorId: string): Promise<MarketplaceResponse<ModerationSession | null>> {
    try {
      const session = await this.storage.getSession(moderatorId);
      await this.storage.endSession(moderatorId);

      return {
        success: true,
        data: session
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

export default ModerationManager;
