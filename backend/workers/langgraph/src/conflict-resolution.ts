/**
 * Conflict Resolution System
 *
 * Handles disagreements and conflicts between agents in multi-agent teams.
 * Provides various resolution strategies including voting, negotiation,
 * escalation, and automatic merging.
 *
 * @module langgraph/conflict-resolution
 */

import type {
  AgentType,
  DecisionSource,
} from './types.js';
import type {
  ConflictResolution as ConflictResolutionStrategy,
} from './agent-team-patterns.js';

// ============================================================================
// Conflict Types
// ============================================================================

/**
 * Types of conflicts that can occur between agents
 */
export type ConflictType =
  | 'proposal'        // Agents propose different solutions
  | 'value'           // Agents disagree on values/parameters
  | 'priority'        // Agents disagree on task priorities
  | 'approach'        // Agents agree on goal but not approach
  | 'resource'        // Agents competing for resources
  | 'semantic'        // Interpretation/understanding differences
  | 'data';           // Conflicting data interpretations

/**
 * Severity level of a conflict
 */
export type ConflictSeverity = 'low' | 'medium' | 'high' | 'critical';

/**
 * A conflict between agents
 */
export interface Conflict {
  /** Unique conflict ID */
  id: string;
  /** Conflict type */
  type: ConflictType;
  /** Severity level */
  severity: ConflictSeverity;
  /** Conflicting proposals */
  proposals: ConflictProposal[];
  /** Description of the conflict */
  description: string;
  /** Timestamp when conflict was detected */
  detectedAt: number;
  /** Timestamp when conflict was resolved */
  resolvedAt?: number;
  /** Resolution strategy used */
  resolution?: ConflictResolution;
  /** Whether conflict was resolved successfully */
  resolved?: boolean;
  /** Associated task or decision */
  context?: string;
  /** Metadata */
  metadata: Record<string, unknown>;
}

/**
 * A proposal in a conflict
 */
export interface ConflictProposal {
  /** Agent role ID */
  agentId: string;
  /** Agent type */
  agentType: AgentType;
  /** The proposed solution/value */
  proposal: unknown;
  /** Confidence in this proposal */
  confidence: number;
  /** Reasoning for the proposal */
  reasoning?: string;
  /** Supporting evidence */
  evidence?: unknown[];
  /** Agent's rank/seniority (for prefer-senior) */
  rank?: number;
}

/**
 * Result of conflict resolution
 */
export interface ConflictResolution {
  /** Resolution strategy used */
  strategy: ConflictResolutionStrategy;
  /** Final resolved value */
  resolution: unknown;
  /** Explanation of the resolution */
  explanation: string;
  /** Agents involved in the resolution */
  involvedAgents: string[];
  /** Timestamp of resolution */
  resolvedAt: number;
  /** Additional metadata */
  metadata: Record<string, unknown>;
}

/**
 * Resolution options for a conflict
 */
export interface ResolutionOptions {
  /** Maximum time to spend resolving (ms) */
  timeoutMs?: number;
  /** Maximum number of negotiation rounds */
  maxRounds?: number;
  /** Required agreement threshold (0-1) */
  agreementThreshold?: number;
  /** Whether to escalate to human if unresolved */
  escalateOnFailure?: boolean;
  /** Custom weights for weighted strategies */
  agentWeights?: Map<string, number>;
}

// ============================================================================
// Conflict Resolver
// ============================================================================

/**
 * Main conflict resolver
 */
export class ConflictResolver {
  private resolutionHistory: ConflictResolution[] = [];

  /**
   * Resolve a conflict using the specified strategy
   */
  async resolveConflict(
    conflict: Conflict,
    strategy: ConflictResolutionStrategy,
    options: ResolutionOptions = {}
  ): Promise<ConflictResolution> {
    const startTime = Date.now();

    switch (strategy) {
      case 'prefer-senior':
        return await this.resolveBySeniority(conflict, options);

      case 'prefer-confident':
        return await this.resolveByConfidence(conflict, options);

      case 'merge':
        return await this.resolveByMerging(conflict, options);

      case 'escalate':
        return await this.resolveByEscalation(conflict, options);

      case 'discuss':
        return await this.resolveByDiscussion(conflict, options);

      case 'vote':
        return await this.resolveByVoting(conflict, options);

      default:
        return await this.resolveByMerging(conflict, options);
    }
  }

  /**
   * Detect conflicts from agent proposals
   */
  detectConflicts(proposals: ConflictProposal[]): Conflict[] {
    const conflicts: Conflict[] = [];

    if (proposals.length < 2) {
      return conflicts;
    }

    // Check for proposal conflicts
    const uniqueProposals = new Map<string, ConflictProposal[]>();

    for (const proposal of proposals) {
      const key = JSON.stringify(proposal.proposal);
      if (!uniqueProposals.has(key)) {
        uniqueProposals.set(key, []);
      }
      uniqueProposals.get(key)!.push(proposal);
    }

    // If we have different proposals, there's a conflict
    if (uniqueProposals.size > 1) {
      conflicts.push({
        id: this.generateConflictId(),
        type: 'proposal',
        severity: this.calculateSeverity(proposals),
        proposals,
        description: `Agents disagree on ${proposals.length} different proposals`,
        detectedAt: Date.now(),
        metadata: {},
      });
    }

    return conflicts;
  }

  /**
   * Get resolution history
   */
  getHistory(): ConflictResolution[] {
    return [...this.resolutionHistory];
  }

  // ============================================================================
  // Resolution Strategies
  // ============================================================================

  /**
   * Resolve by preferring the senior (highest-ranked) agent
   */
  private async resolveBySeniority(
    conflict: Conflict,
    options: ResolutionOptions
  ): Promise<ConflictResolution> {
    // Sort by rank (highest first)
    const sorted = [...conflict.proposals].sort((a, b) => (b.rank || 0) - (a.rank || 0));
    const winner = sorted[0];

    const resolution: ConflictResolution = {
      strategy: 'prefer-senior',
      resolution: winner.proposal,
      explanation: `Selected proposal from ${winner.agentId} (rank: ${winner.rank})`,
      involvedAgents: conflict.proposals.map(p => p.agentId),
      resolvedAt: Date.now(),
      metadata: {
        winnerId: winner.agentId,
        winnerRank: winner.rank,
      },
    };

    this.resolutionHistory.push(resolution);
    return resolution;
  }

  /**
   * Resolve by preferring the most confident agent
   */
  private async resolveByConfidence(
    conflict: Conflict,
    options: ResolutionOptions
  ): Promise<ConflictResolution> {
    // Sort by confidence (highest first)
    const sorted = [...conflict.proposals].sort((a, b) => b.confidence - a.confidence);
    const winner = sorted[0];

    const resolution: ConflictResolution = {
      strategy: 'prefer-confident',
      resolution: winner.proposal,
      explanation: `Selected proposal from ${winner.agentId} (confidence: ${winner.confidence.toFixed(2)})`,
      involvedAgents: conflict.proposals.map(p => p.agentId),
      resolvedAt: Date.now(),
      metadata: {
        winnerId: winner.agentId,
        winnerConfidence: winner.confidence,
      },
    };

    this.resolutionHistory.push(resolution);
    return resolution;
  }

  /**
   * Resolve by merging conflicting proposals
   */
  private async resolveByMerging(
    conflict: Conflict,
    options: ResolutionOptions
  ): Promise<ConflictResolution> {
    const merged = this.mergeProposals(conflict.proposals);

    const resolution: ConflictResolution = {
      strategy: 'merge',
      resolution: merged.merged,
      explanation: merged.explanation,
      involvedAgents: conflict.proposals.map(p => p.agentId),
      resolvedAt: Date.now(),
      metadata: {
        mergeStrategy: merged.strategy,
        contributors: merged.contributors,
      },
    };

    this.resolutionHistory.push(resolution);
    return resolution;
  }

  /**
   * Resolve by escalating to human
   */
  private async resolveByEscalation(
    conflict: Conflict,
    options: ResolutionOptions
  ): Promise<ConflictResolution> {
    const resolution: ConflictResolution = {
      strategy: 'escalate',
      resolution: null,
      explanation: 'Conflict escalated to human for resolution',
      involvedAgents: conflict.proposals.map(p => p.agentId),
      resolvedAt: Date.now(),
      metadata: {
        conflictId: conflict.id,
        severity: conflict.severity,
        escalationReason: 'Automated resolution not available or failed',
      },
    };

    this.resolutionHistory.push(resolution);
    return resolution;
  }

  /**
   * Resolve by agent discussion (simulated negotiation)
   */
  private async resolveByDiscussion(
    conflict: Conflict,
    options: ResolutionOptions
  ): Promise<ConflictResolution> {
    const maxRounds = options.maxRounds || 3;

    // Simulate discussion rounds
    for (let round = 0; round < maxRounds; round++) {
      // In a real implementation, agents would exchange messages
      // and potentially update their proposals

      // Check for convergence
      const converged = this.checkConvergence(conflict);
      if (converged) {
        const winner = conflict.proposals[0];
        const resolution: ConflictResolution = {
          strategy: 'discuss',
          resolution: winner.proposal,
          explanation: `Agents reached agreement through discussion (${round + 1} rounds)`,
          involvedAgents: conflict.proposals.map(p => p.agentId),
          resolvedAt: Date.now(),
          metadata: {
            rounds: round + 1,
            converged: true,
          },
        };

        this.resolutionHistory.push(resolution);
        return resolution;
      }
    }

    // If no convergence after max rounds, fall back to voting
    return await this.resolveByVoting(conflict, options);
  }

  /**
   * Resolve by voting
   */
  private async resolveByVoting(
    conflict: Conflict,
    options: ResolutionOptions
  ): Promise<ConflictResolution> {
    // Group proposals by value
    const groups = new Map<string, ConflictProposal[]>();

    for (const proposal of conflict.proposals) {
      const key = JSON.stringify(proposal.proposal);
      if (!groups.has(key)) {
        groups.set(key, []);
      }
      groups.get(key)!.push(proposal);
    }

    // Find the group with the most votes (weighted by confidence)
    let maxVotes = 0;
    let winningGroup: ConflictProposal[] = [];

    for (const [key, group] of groups) {
      const votes = group.reduce((sum, p) => {
        const weight = options.agentWeights?.get(p.agentId) || 1;
        return sum + (p.confidence * weight);
      }, 0);

      if (votes > maxVotes) {
        maxVotes = votes;
        winningGroup = group;
      }
    }

    const winner = winningGroup[0];
    const voteCount = winningGroup.length;
    const totalAgents = conflict.proposals.length;
    const agreement = voteCount / totalAgents;

    const resolution: ConflictResolution = {
      strategy: 'vote',
      resolution: winner.proposal,
      explanation: `Selected proposal with ${voteCount}/${totalAgents} votes (${(agreement * 100).toFixed(0)}% agreement)`,
      involvedAgents: conflict.proposals.map(p => p.agentId),
      resolvedAt: Date.now(),
      metadata: {
        voteCount,
        totalAgents,
        agreement,
        weightedVotes: maxVotes,
      },
    };

    this.resolutionHistory.push(resolution);
    return resolution;
  }

  // ============================================================================
  // Helper Methods
  // ============================================================================

  /**
   * Merge multiple proposals into one
   */
  private mergeProposals(proposals: ConflictProposal[]): {
    merged: unknown;
    explanation: string;
    strategy: string;
    contributors: string[];
  } {
    const allObjects = proposals.every(p => typeof p.proposal === 'object' && p.proposal !== null);

    if (allObjects) {
      // Try to merge objects
      const merged: Record<string, unknown> = {};
      const contributors = new Set<string>();

      for (const proposal of proposals) {
        if (typeof proposal.proposal === 'object') {
          Object.assign(merged, proposal.proposal);
          contributors.add(proposal.agentId);
        }
      }

      // Add contributors list
      (merged as Record<string, unknown>)._contributors = Array.from(contributors);
      (merged as Record<string, unknown>)._merged = true;

      return {
        merged,
        explanation: `Merged proposals from ${contributors.size} agents`,
        strategy: 'object_merge',
        contributors: Array.from(contributors),
      };
    }

    // If not objects, return the highest-confidence proposal
    const sorted = [...proposals].sort((a, b) => b.confidence - a.confidence);
    return {
      merged: sorted[0].proposal,
      explanation: `Selected highest-confidence proposal (fallback merge)`,
      strategy: 'highest_confidence_fallback',
      contributors: [sorted[0].agentId],
    };
  }

  /**
   * Check if proposals have converged
   */
  private checkConvergence(conflict: Conflict): boolean {
    if (conflict.proposals.length < 2) return true;

    const threshold = 0.8; // 80% similarity threshold

    // Simple convergence check: do all agents have similar confidence
    // in similar proposals?

    const firstProposal = conflict.proposals[0];
    let similarCount = 1;

    for (let i = 1; i < conflict.proposals.length; i++) {
      const proposal = conflict.proposals[i];
      const valueSimilar = JSON.stringify(proposal.proposal) === JSON.stringify(firstProposal.proposal);
      const confidenceSimilar = Math.abs(proposal.confidence - firstProposal.confidence) < 0.2;

      if (valueSimilar || confidenceSimilar) {
        similarCount++;
      }
    }

    return similarCount / conflict.proposals.length >= threshold;
  }

  /**
   * Calculate conflict severity
   */
  private calculateSeverity(proposals: ConflictProposal[]): ConflictSeverity {
    if (proposals.length <= 1) return 'low';

    // Calculate variance in proposals
    const confidences = proposals.map(p => p.confidence);
    const avgConfidence = confidences.reduce((a, b) => a + b, 0) / confidences.length;
    const variance = confidences.reduce((sum, c) => sum + Math.pow(c - avgConfidence, 2), 0) / confidences.length;

    if (variance > 0.3) return 'critical';
    if (variance > 0.2) return 'high';
    if (variance > 0.1) return 'medium';
    return 'low';
  }

  /**
   * Generate a unique conflict ID
   */
  private generateConflictId(): string {
    return `conflict_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }
}

// ============================================================================
// Negotiation Facilitator
// ============================================================================

/**
 * Facilitates negotiation between agents
 */
export class NegotiationFacilitator {
  private resolver: ConflictResolver;
  private negotiationHistory: NegotiationRound[] = [];

  constructor(resolver?: ConflictResolver) {
    this.resolver = resolver || new ConflictResolver();
  }

  /**
   * Facilitate a negotiation session
   */
  async facilitateNegotiation(
    conflict: Conflict,
    options: ResolutionOptions = {}
  ): Promise<{
    resolution: ConflictResolution | null;
    rounds: number;
    converged: boolean;
  }> {
    const maxRounds = options.maxRounds || 5;
    let converged = false;
    let currentConflict = conflict;

    for (let round = 0; round < maxRounds; round++) {
      // Record negotiation round
      this.negotiationHistory.push({
        roundNumber: round + 1,
        conflictId: conflict.id,
        proposals: [...currentConflict.proposals],
        timestamp: Date.now(),
      });

      // Check for convergence
      if (this.checkConvergence(currentConflict)) {
        converged = true;
        const winner = currentConflict.proposals[0];
        return {
          resolution: {
            strategy: 'discuss',
            resolution: winner.proposal,
            explanation: `Negotiation converged after ${round + 1} rounds`,
            involvedAgents: currentConflict.proposals.map(p => p.agentId),
            resolvedAt: Date.now(),
            metadata: {
              rounds: round + 1,
              converged: true,
            },
          },
          rounds: round + 1,
          converged: true,
        };
      }

      // Simulate proposal updates based on peer pressure
      currentConflict = this.simulateProposalUpdate(currentConflict);
    }

    // No convergence - use resolver
    const resolution = await this.resolver.resolveConflict(
      currentConflict,
      'vote',
      options
    );

    return {
      resolution,
      rounds: maxRounds,
      converged: false,
    };
  }

  /**
   * Get negotiation history
   */
  getHistory(): NegotiationRound[] {
    return [...this.negotiationHistory];
  }

  /**
   * Check if proposals have converged
   */
  private checkConvergence(conflict: Conflict): boolean {
    if (conflict.proposals.length < 2) return true;

    const uniqueProposals = new Set(
      conflict.proposals.map(p => JSON.stringify(p.proposal))
    );

    return uniqueProposals.size === 1;
  }

  /**
   * Simulate agents updating their proposals based on peers
   */
  private simulateProposalUpdate(conflict: Conflict): Conflict {
    // In a real implementation, this would:
    // 1. Allow agents to see each other's proposals
    // 2. Agents with lower confidence might adopt higher-confidence proposals
    // 3. Agents might compromise by averaging values

    // For simulation, if one proposal has much higher confidence,
    // others might adopt it
    const sorted = [...conflict.proposals].sort((a, b) => b.confidence - a.confidence);
    const top = sorted[0];
    const second = sorted[1];

    if (top.confidence > second.confidence + 0.3) {
      // Top proposal is significantly more confident
      // Others might adopt it
      const updatedProposals = conflict.proposals.map(p => {
        if (p.agentId !== top.agentId && p.confidence < 0.6) {
          return {
            ...p,
            proposal: top.proposal,
            confidence: p.confidence + 0.1,
          };
        }
        return p;
      });

      return {
        ...conflict,
        proposals: updatedProposals,
      };
    }

    return conflict;
  }
}

/**
 * A single round of negotiation
 */
export interface NegotiationRound {
  /** Round number */
  roundNumber: number;
  /** Associated conflict ID */
  conflictId: string;
  /** Proposals in this round */
  proposals: ConflictProposal[];
  /** Timestamp */
  timestamp: number;
}

// ============================================================================
// Factory Functions
// ============================================================================

/**
 * Create a new conflict resolver
 */
export function createConflictResolver(): ConflictResolver {
  return new ConflictResolver();
}

/**
 * Create a new negotiation facilitator
 */
export function createNegotiationFacilitator(resolver?: ConflictResolver): NegotiationFacilitator {
  return new NegotiationFacilitator(resolver);
}

/**
 * Create a conflict from proposals
 */
export function createConflict(
  proposals: ConflictProposal[],
  type: ConflictType = 'proposal',
  description?: string
): Conflict {
  const resolver = new ConflictResolver();
  const conflicts = resolver.detectConflicts(proposals);

  if (conflicts.length > 0) {
    return conflicts[0];
  }

  return {
    id: `conflict_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
    type,
    severity: 'medium',
    proposals,
    description: description || 'Conflict detected between agent proposals',
    detectedAt: Date.now(),
    metadata: {},
  };
}

/**
 * Create a proposal for conflict resolution
 */
export function createProposal(
  agentId: string,
  agentType: AgentType,
  proposal: unknown,
  confidence: number,
  options: Partial<ConflictProposal> = {}
): ConflictProposal {
  return {
    agentId,
    agentType,
    proposal,
    confidence,
    reasoning: options.reasoning,
    evidence: options.evidence,
    rank: options.rank,
  };
}
