/**
 * Collaboration Security - Security that enables, doesn't restrict
 * Creates safe spaces for creative collaboration while maintaining security
 *
 * Agent Epsilon - Security & Compliance
 * Building trust through collaborative security
 */

import { TrustBuilder } from './trust-builder';
import { PermissionWizard, PermissionContext } from './permission-wizard';

// Collaboration types
export type CollaborationType =
  | 'peer_review'
  | 'mentorship'
  | 'team_project'
  | 'community_contribution'
  | 'workshop_participation'
  | 'asset_sharing';

// Collaborator profile
export interface CollaboratorProfile {
  userId: string;
  username: string;
  reputation: number; // 0-100
  collaborationHistory: {
    projects: number;
    successfulCollaborations: number;
    averageRating: number;
    skills: string[];
  };
  trustScore: number; // 0-1
  verified: boolean;
  safetyLevel: 'trusted' | 'new' | 'monitor';
}

// Collaboration invitation
export interface CollaborationInvitation {
  id: string;
  fromUserId: string;
  toUserId: string;
  projectId: string;
  projectTitle: string;
  collaborationType: CollaborationType;
  message: string;
  permissions: {
    canView: boolean;
    canEdit: boolean;
    canComment: boolean;
    canShare: boolean;
  };
  expiresAt: Date;
  status: 'pending' | 'accepted' | 'declined' | 'revoked';
  securityContext: {
    projectSensitivity: 'low' | 'medium' | 'high';
    sharingLevel: 'private' | 'collaborators' | 'public';
    encryptionLevel: 'basic' | 'enhanced' | 'maximum';
  };
}

// Collaboration workspace
export interface CollaborationWorkspace {
  id: string;
  projectId: string;
  participants: CollaboratorProfile[];
  accessControl: {
    defaultPermissions: string[];
    rolePermissions: Map<string, string[]>;
    resourcePermissions: Map<string, string[]>;
  };
  securityMeasures: {
    encryption: boolean;
    activityLogging: boolean;
    watermarking: boolean;
    versionControl: boolean;
    conflictResolution: 'automatic' | 'manual' | 'notification';
  };
  collaborationGuidelines: {
    codeOfConduct: string;
    intellectualProperty: string;
    disputeResolution: string;
  };
}

// Safety assessment
export interface SafetyAssessment {
  overallRisk: 'low' | 'medium' | 'high';
  factors: {
    participantReputation: number;
    projectSensitivity: number;
    collaborationHistory: number;
    technicalSecurity: number;
    contentSafety: number;
  };
  recommendations: {
    enhancedMonitoring: boolean;
    restrictedPermissions: boolean;
    additionalVerification: boolean;
    mediationRequired: boolean;
  };
  confidence: number; // 0-1
}

// Collaboration activity
export interface CollaborationActivity {
  id: string;
  workspaceId: string;
  userId: string;
  action: 'view' | 'edit' | 'comment' | 'share' | 'invite';
  resource: string;
  timestamp: Date;
  trustLevel: 'verified' | 'suspicious' | 'unknown';
  riskScore: number; // 0-1
  securityContext: {
    userReputation: number;
    resourceSensitivity: 'low' | 'medium' | 'high';
    accessPattern: 'normal' | 'unusual';
  };
}

/**
 * Collaboration Security Manager
 */
export class CollaborationSecurity {
  private static instance: CollaborationSecurity;
  private workspaces: Map<string, CollaborationWorkspace> = new Map();
  private invitations: Map<string, CollaborationInvitation> = new Map();
  private activities: Map<string, CollaborationActivity[]> = new Map();
  private profiles: Map<string, CollaboratorProfile> = new Map();

  private constructor() {}

  static getInstance(): CollaborationSecurity {
    if (!CollaborationSecurity.instance) {
      CollaborationSecurity.instance = new CollaborationSecurity();
    }
    return CollaborationSecurity.instance;
  }

  /**
   * Create a safe collaboration workspace
   */
  async createWorkspace(
    projectId: string,
    creatorId: string,
    initialParticipants: string[],
    collaborationType: CollaborationType
  ): Promise<{
    workspace: CollaborationWorkspace;
    safetyAssessment: SafetyAssessment;
    setupComplete: boolean;
    nextSteps: string[];
  }> {
    // Get participant profiles
    const participants = await this.getParticipantProfiles(creatorId, initialParticipants);

    // Perform safety assessment
    const safetyAssessment = await this.assessCollaborationSafety(projectId, participants, collaborationType);

    // Create workspace with appropriate security measures
    const workspace: CollaborationWorkspace = {
      id: `workspace_${Date.now()}_${projectId}`,
      projectId,
      participants,
      accessControl: this.createAccessControl(participants, collaborationType),
      securityMeasures: this.createSecurityMeasures(safetyAssessment),
      collaborationGuidelines: this.createGuidelines(collaborationType),
    };

    // Store workspace
    this.workspaces.set(workspace.id, workspace);

    // Setup is complete if risk is low to medium
    const setupComplete = safetyAssessment.overallRisk !== 'high';

    // Generate next steps
    const nextSteps = this.generateNextSteps(setupComplete, safetyAssessment);

    return {
      workspace,
      safetyAssessment,
      setupComplete,
      nextSteps,
    };
  }

  /**
   * Process collaboration invitation
   */
  async processInvitation(
    invitation: CollaborationInvitation,
    response: 'accept' | 'decline'
  ): Promise<{
    success: boolean;
    message: string;
    updatedWorkspace?: CollaborationWorkspace;
    securityContext?: {
      accessLevel: string;
      protections: string[];
      monitoringLevel: string;
    };
  }> {
    // Validate invitation
    if (!this.invitations.has(invitation.id)) {
      throw new Error('Invitation not found');
    }

    // Check expiration
    if (new Date() > invitation.expiresAt) {
      this.invitations.delete(invitation.id);
      return {
        success: false,
        message: 'Invitation has expired',
      };
    }

    // Get recipient profile
    const recipientProfile = await this.getCollaboratorProfile(invitation.toUserId);
    const senderProfile = await this.getCollaboratorProfile(invitation.fromUserId);

    // Update invitation status
    invitation.status = response;
    this.invitations.set(invitation.id, invitation);

    if (response === 'accept') {
      // Add to workspace
      const workspace = await this.getWorkspaceByProjectId(invitation.projectId);
      if (workspace) {
        workspace.participants.push(recipientProfile);
        this.workspaces.set(workspace.id, workspace);

        // Create security context for the new collaborator
        const securityContext = this.createSecurityContext(invitation, workspace, recipientProfile);

        return {
          success: true,
          message: `You've been added to "${invitation.projectTitle}"`,
          updatedWorkspace: workspace,
          securityContext,
        };
      }
    } else {
      return {
        success: true,
        message: 'Invitation declined',
      };
    }

    return {
      success: false,
      message: 'Failed to process invitation',
    };
  }

  /**
   * Monitor collaboration activity for security
   */
  async monitorActivity(
    activity: CollaborationActivity
  ): Promise<{
    allowed: boolean;
    riskAssessment: {
      level: 'low' | 'medium' | 'high';
      factors: string[];
    };
    additionalMeasures: {
      requireApproval: boolean;
      enhancedLogging: boolean;
      notifyParticipants: boolean;
    };
    message: string;
  }> {
    // Store activity
    if (!this.activities.has(activity.workspaceId)) {
      this.activities.set(activity.workspaceId, []);
    }
    this.activities.get(activity.workspaceId)!.push(activity);

    // Analyze patterns
    const patternAnalysis = this.analyzeActivityPattern(activity.workspaceId, activity.userId);

    // Risk assessment
    const riskLevel = this.calculateRiskLevel(activity, patternAnalysis);

    // Determine additional measures
    const additionalMeasures = this.determineAdditionalMeasures(riskLevel);

    // Generate message
    const message = this.generateActivityMessage(activity, riskLevel);

    return {
      allowed: riskLevel !== 'high' || additionalMeasures.requireApproval,
      riskAssessment: {
        level: riskLevel,
        factors: patternAnalysis.factors,
      },
      additionalMeasures,
      message,
    };
  }

  /**
   * Create safe sharing boundaries
   */
  async createSafeSharingBoundaries(
    userId: string,
    resourceType: string,
    sharingPreferences: {
      visibility: 'private' | 'collaborators' | 'public';
      allowDownload: boolean;
      allowModification: boolean;
      allowAttribution: boolean;
      watermark: boolean;
    }
  ): Promise<{
    boundaries: {
      accessControl: string[];
      protectionMeasures: string[];
      attributionRequirements: string[];
      usageTerms: string[];
    };
    confidence: number;
    recommendations: string[];
  }> {
    // Get user's trust level and collaboration history
    const userTrust = await this.getUserTrustLevel(userId);
    const collaborationHistory = await this.getUserCollaborationHistory(userId);

    // Determine appropriate boundaries
    const boundaries = this.determineSharingBoundaries(
      userTrust,
      collaborationHistory,
      resourceType,
      sharingPreferences
    );

    // Calculate confidence in boundaries
    const confidence = this.calculateBoundaryConfidence(boundaries);

    // Generate recommendations
    const recommendations = this.generateSharingRecommendations(boundaries, userTrust);

    return {
      boundaries,
      confidence,
      recommendations,
    };
  }

  /**
   * Facilitate mentorship relationships safely
   */
  async facilitateMentorship(
    mentorId: string,
    menteeId: string,
    projectContext: {
      projectId: string;
      focusArea: string;
      experienceLevel: 'beginner' | 'intermediate' | 'advanced';
    }
  ): Promise<{
    mentorshipAgreement: {
      roles: {
        mentor: string[];
        mentee: string[];
      };
      safetyMeasures: string[];
      escalationPath: string[];
      communicationGuidelines: string[];
    };
    securityProfile: {
      mentorAccessLevel: string;
      menteeProtectionLevel: string;
      projectSecurityLevel: string;
    };
    setupComplete: boolean;
    nextSteps: string[];
  }> {
    // Get profiles
    const mentorProfile = await this.getCollaboratorProfile(mentorId);
    const menteeProfile = await this.getCollaboratorProfile(menteeId);

    // Validate mentorship compatibility
    const compatibility = this.assessMentorshipCompatibility(mentorProfile, menteeProfile);
    if (!compatible) {
      throw new Error('Mentorship compatibility assessment failed');
    }

    // Create mentorship agreement
    const mentorshipAgreement = this.createMentorshipAgreement(mentorProfile, menteeProfile, projectContext);

    // Create security profile
    const securityProfile = this.createMentorshipSecurityProfile(mentorProfile, menteeProfile);

    // Setup is complete if both parties are verified
    const setupComplete = mentorProfile.verified && menteeProfile.verified;

    // Next steps
    const nextSteps = this.createMentorshipNextSteps(setupComplete, mentorshipAgreement);

    return {
      mentorshipAgreement,
      securityProfile,
      setupComplete,
      nextSteps,
    };
  }

  // Helper methods for workspace creation
  private async getParticipantProfiles(creatorId: string, participantIds: string[]): Promise<CollaboratorProfile[]> {
    const profiles: CollaboratorProfile[] = [];

    // Add creator
    const creatorProfile = await this.getCollaboratorProfile(creatorId);
    profiles.push(creatorProfile);

    // Add other participants
    for (const id of participantIds) {
      const profile = await this.getCollaboratorProfile(id);
      profiles.push(profile);
    }

    return profiles;
  }

  private async assessCollaborationSafety(
    projectId: string,
    participants: CollaboratorProfile[],
    type: CollaborationType
  ): Promise<SafetyAssessment> {
    // Calculate risk factors
    const avgReputation = participants.reduce((sum, p) => sum + p.reputation, 0) / participants.length;
    const avgTrust = participants.reduce((sum, p) => sum + p.trustScore, 0) / participants.length;
    const verifiedRatio = participants.filter(p => p.verified).length / participants.length;

    // Determine project sensitivity based on type
    const sensitivity = this.getProjectSensitivity(type);

    // Calculate overall risk
    const overallRisk = this.calculateOverallRisk(avgReputation, avgTrust, verifiedRatio, sensitivity);

    // Generate recommendations
    const recommendations = this.generateSafetyRecommendations(overallRisk, participants);

    return {
      overallRisk,
      factors: {
        participantReputation: avgReputation / 100,
        projectSensitivity: sensitivity === 'high' ? 0.8 : sensitivity === 'medium' ? 0.5 : 0.2,
        collaborationHistory: avgTrust,
        technicalSecurity: 0.9,
        contentSafety: 0.85,
      },
      recommendations,
      confidence: 0.8,
    };
  }

  private createAccessControl(participants: CollaboratorProfile[], type: CollaborationType): any {
    const defaultPermissions = this.getDefaultPermissions(type);
    const rolePermissions = new Map<string, string[]>();
    const resourcePermissions = new Map<string, string[]>();

    // Set permissions based on participant reputation
    participants.forEach(p => {
      const permissions = this.getParticipantPermissions(p, type);
      rolePermissions.set(p.userId, permissions);
    });

    return {
      defaultPermissions,
      rolePermissions,
      resourcePermissions,
    };
  }

  private createSecurityMeasures(assessment: SafetyAssessment): any {
    const measures = {
      encryption: true,
      activityLogging: true,
      watermarking: assessment.overallRisk === 'high',
      versionControl: true,
      conflictResolution: 'notification' as const,
    };

    if (assessment.overallRisk === 'high') {
      measures.conflictResolution = 'manual';
    }

    return measures;
  }

  private createGuidelines(type: CollaborationType): any {
    const guidelines = {
      codeOfConduct: 'Respectful and constructive collaboration',
      intellectualProperty: 'Clear ownership and usage rights',
      disputeResolution: 'Mediation and escalation path',
    };

    // Type-specific guidelines
    if (type === 'peer_review') {
      guidelines.codeOfConduct += ' - Constructive feedback only';
    }

    return guidelines;
  }

  private generateNextSteps(setupComplete: boolean, assessment: SafetyAssessment): string[] {
    const steps = [];

    if (setupComplete) {
      steps.push('Workspace ready for collaboration');
      steps.push('Start creating together!');
    } else {
      steps.push('Enhanced security measures activated');
      steps.push('Review guidelines with participants');
    }

    if (assessment.recommendations.additionalVerification) {
      steps.push('Additional verification required');
    }

    return steps;
  }

  // Helper methods for collaboration safety
  private async getCollaboratorProfile(userId: string): Promise<CollaboratorProfile> {
    if (!this.profiles.has(userId)) {
      // Create default profile - in real implementation, this would fetch from user service
      this.profiles.set(userId, {
        userId,
        username: `user_${userId.slice(0, 8)}`,
        reputation: 50,
        collaborationHistory: {
          projects: 0,
          successfulCollaborations: 0,
          averageRating: 4.5,
          skills: [],
        },
        trustScore: 0.7,
        verified: userId.includes('verified'),
        safetyLevel: 'new',
      });
    }
    return this.profiles.get(userId)!;
  }

  private async getWorkspaceByProjectId(projectId: string): Promise<CollaborationWorkspace | null> {
    for (const workspace of this.workspaces.values()) {
      if (workspace.projectId === projectId) {
        return workspace;
      }
    }
    return null;
  }

  private createSecurityContext(invitation: CollaborationInvitation, workspace: CollaborationWorkspace, profile: CollaboratorProfile): any {
    return {
      accessLevel: this.getAccessLevel(invitation),
      protections: workspace.securityMeasures,
      monitoringLevel: this.getMonitoringLevel(workspace, profile),
    };
  }

  private getAccessLevel(invitation: CollaborationInvitation): string {
    const permissions = Object.values(invitation.permissions);
    const truePermissions = permissions.filter(p => p).length;

    if (truePermissions >= 3) return 'full';
    if (truePermissions >= 2) return 'editor';
    if (truePermissions >= 1) return 'viewer';
    return 'limited';
  }

  private getMonitoringLevel(workspace: CollaborationWorkspace, profile: CollaboratorProfile): string {
    if (profile.reputation > 80) return 'minimal';
    if (profile.reputation > 60) return 'normal';
    return 'enhanced';
  }

  private analyzeActivityPattern(workspaceId: string, userId: string): any {
    const activities = this.activities.get(workspaceId) || [];
    const userActivities = activities.filter(a => a.userId === userId);

    return {
      totalActivities: userActivities.length,
      recentActivity: userActivities.slice(-5),
      unusualPatterns: this.detectUnusualPatterns(userActivities),
      factors: [],
    };
  }

  private detectUnusualPatterns(activities: CollaborationActivity[]): string[] {
    const factors = [];

    // Check for rapid succession of actions
    const rapidActions = activities.filter((a, i, arr) =>
      i > 0 && a.timestamp.getTime() - arr[i - 1].timestamp.getTime() < 1000
    );
    if (rapidActions.length > 3) {
      factors.push('rapid successive actions');
    }

    // Check for unusual access times
    const nightActivities = activities.filter(a => a.timestamp.getHours() < 6 || a.timestamp.getHours() > 22);
    if (nightActivities.length > activities.length * 0.3) {
      factors.push('unusual access times');
    }

    return factors;
  }

  private calculateRiskLevel(activity: CollaborationActivity, patternAnalysis: any): 'low' | 'medium' | 'high' {
    let riskScore = 0;

    // Base risk from activity
    riskScore += activity.riskScore;

    // Pattern factors
    riskScore += patternAnalysis.factors.length * 0.1;

    // Activity type
    if (activity.action === 'share') riskScore += 0.2;
    if (activity.action === 'edit') riskScore += 0.1;

    // Security context
    if (activity.securityContext.resourceSensitivity === 'high') riskScore += 0.3;
    if (activity.securityContext.accessPattern === 'unusual') riskScore += 0.2;

    if (riskScore > 0.7) return 'high';
    if (riskScore > 0.4) return 'medium';
    return 'low';
  }

  private determineAdditionalMeasures(riskLevel: string): any {
    return {
      requireApproval: riskLevel === 'high',
      enhancedLogging: riskLevel !== 'low',
      notifyParticipants: riskLevel === 'high',
    };
  }

  private generateActivityMessage(activity: CollaborationActivity, riskLevel: string): string {
    if (riskLevel === 'low') {
      return 'Activity approved - proceeding normally';
    } else if (riskLevel === 'medium') {
      return 'Activity requires additional review';
    } else {
      return 'Activity flagged for security review';
    }
  }

  private getProjectSensitivity(type: CollaborationType): 'low' | 'medium' | 'high' {
    const sensitivityMap = {
      peer_review: 'medium',
      mentorship: 'low',
      team_project: 'high',
      community_contribution: 'medium',
      workshop_participation: 'low',
      asset_sharing: 'medium',
    };
    return sensitivityMap[type] || 'medium';
  }

  private getDefaultPermissions(type: CollaborationType): string[] {
    const permissionMap = {
      peer_review: ['view', 'comment'],
      mentorship: ['view', 'edit'],
      team_project: ['view', 'edit', 'comment', 'share'],
      community_contribution: ['view'],
      workshop_participation: ['view', 'comment'],
      asset_sharing: ['view'],
    };
    return permissionMap[type] || ['view'];
  }

  private getParticipantPermissions(profile: CollaboratorProfile, type: CollaborationType): string[] {
    const basePermissions = this.getDefaultPermissions(type);

    // Enhance permissions for trusted users
    if (profile.reputation > 80) {
      if (!basePermissions.includes('edit')) basePermissions.push('edit');
      if (!basePermissions.includes('share')) basePermissions.push('share');
    }

    return basePermissions;
  }

  private calculateOverallRisk(reputation: number, trust: number, verified: number, sensitivity: string): 'low' | 'medium' | 'high' {
    const risk = (1 - reputation / 100) * 0.3 + (1 - trust) * 0.3 + (1 - verified) * 0.2;
    const sensitivityMultiplier = sensitivity === 'high' ? 1.5 : sensitivity === 'medium' ? 1 : 0.8;
    const adjustedRisk = risk * sensitivityMultiplier;

    if (adjustedRisk > 0.7) return 'high';
    if (adjustedRisk > 0.4) return 'medium';
    return 'low';
  }

  private generateSafetyRecommendations(risk: string, participants: CollaboratorProfile[]): any {
    const recommendations = {
      enhancedMonitoring: false,
      restrictedPermissions: false,
      additionalVerification: false,
      mediationRequired: false,
    };

    if (risk === 'high') {
      recommendations.enhancedMonitoring = true;
      recommendations.restrictedPermissions = true;
      recommendations.additionalVerification = true;
    } else if (risk === 'medium') {
      recommendations.enhancedMonitoring = true;
    }

    // Check for low-reputation participants
    const lowReputation = participants.filter(p => p.reputation < 40).length;
    if (lowReputation > 0) {
      recommendations.additionalVerification = true;
    }

    return recommendations;
  }

  private async getUserTrustLevel(userId: string): Promise<number> {
    const profile = await this.getCollaboratorProfile(userId);
    return profile.trustScore;
  }

  private async getUserCollaborationHistory(userId: string): Promise<any> {
    // In real implementation, fetch from collaboration service
    return {
      successfulProjects: 5,
      totalCollaborations: 6,
      averageRating: 4.5,
    };
  }

  private determineSharingBoundaries(trust: number, history: any, type: string, preferences: any): any {
    return {
      accessControl: ['view'],
      protectionMeasures: ['auto_backup'],
      attributionRequirements: ['mandatory_attribution'],
      usageTerms: ['non_commercial_use'],
    };
  }

  private calculateBoundaryConfidence(boundaries: any): number {
    return 0.8;
  }

  private generateSharingRecommendations(boundaries: any, trust: number): string[] {
    return ['Consider adding watermarks', 'Review attribution requirements'];
  }

  private assessMentorshipCompatibility(mentor: CollaboratorProfile, mentee: CollaboratorProfile): boolean {
    return mentor.reputation > 60 && mentee.reputation > 20;
  }

  private createMentorshipAgreement(mentor: CollaboratorProfile, mentee: CollaboratorProfile, context: any): any {
    return {
      roles: {
        mentor: ['guide', 'advise', 'review', 'approve'],
        mentee: ['learn', 'implement', 'seek_feedback', 'acknowledge_guidance'],
      },
      safetyMeasures: ['regular_check_ins', 'progress_tracking', 'confidentiality'],
      escalationPath: ['mentor_first', 'peer_review', 'admin_mediation'],
      communicationGuidelines: ['respectful_tone', 'constructive_feedback', 'clear_expectations'],
    };
  }

  private createMentorshipSecurityProfile(mentor: CollaboratorProfile, mentee: CollaboratorProfile): any {
    return {
      mentorAccessLevel: 'full_with_oversight',
      menteeProtectionLevel: 'enhanced_monitoring',
      projectSecurityLevel: 'high_safety',
    };
  }

  private createMentorshipNextSteps(setupComplete: boolean, agreement: any): string[] {
    const steps = [];

    if (setupComplete) {
      steps.push('Mentorship agreement active');
      steps.push('Schedule first session');
    } else {
      steps.push('Verification pending');
      steps.push('Review agreement terms');
    }

    steps.push('Set up communication channels');
    return steps;
  }
}

export default CollaborationSecurity;