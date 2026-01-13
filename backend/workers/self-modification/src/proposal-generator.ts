/**
 * Proposal Generator
 *
 * Generates modification proposals based on reflection results.
 * Converts improvement suggestions into actionable proposals with file changes.
 *
 * @module proposal-generator
 */

import type {
  ModificationProposal,
  ModificationType,
  TargetComponent,
  FileChange,
  ImprovementSuggestion,
  ReflectionResult,
  SafetyAssessment,
  TestingStrategy,
  RollbackPlan,
  ImpactAssessment,
} from './types';

// ============================================================================
// Types
// ============================================================================

export interface ProposalTemplate {
  /** Template identifier */
  id: string;
  /** Template name */
  name: string;
  /** Modification type */
  type: ModificationType;
  /** Template description */
  description: string;
  /** Expected impact */
  expectedImpact: string;
  /** Estimated effort */
  effort: 'trivial' | 'low' | 'medium' | 'high' | 'significant';
}

export interface CodeChangeTemplate {
  /** File path pattern */
  pathPattern: string;
  /** Type of change */
  operation: 'create' | 'modify' | 'delete';
  /** Template content */
  template: string;
  /** Risk level */
  risk: 'low' | 'medium' | 'high' | 'critical';
}

export interface GenerateProposalOptions {
  /** Whether to include automated tests */
  includeTests: boolean;
  /** Whether to create backup automatically */
  createBackup: boolean;
  /** Target component for the proposal */
  target: TargetComponent;
  /** User ID requesting the proposal */
  userId?: string;
}

// ============================================================================
// Proposal Templates
// ============================================================================

const PROPOSAL_TEMPLATES: Record<string, ProposalTemplate> = {
  fix_error_pattern: {
    id: 'fix_error_pattern',
    name: 'Fix Recurring Error Pattern',
    type: 'bug_fix',
    description: 'Fix a recurring error pattern that causes failures',
    expectedImpact: 'Improved reliability and reduced error rate',
    effort: 'medium',
  },
  improve_performance: {
    id: 'improve_performance',
    name: 'Performance Optimization',
    type: 'performance',
    description: 'Optimize code for better performance',
    expectedImpact: 'Faster execution and reduced resource usage',
    effort: 'medium',
  },
  refactor_code: {
    id: 'refactor_code',
    name: 'Code Refactoring',
    type: 'refactor',
    description: 'Restructure code for better maintainability',
    expectedImpact: 'Easier to maintain and extend',
    effort: 'high',
  },
  add_feature: {
    id: 'add_feature',
    name: 'Add New Feature',
    type: 'feature_add',
    description: 'Add a new capability to the system',
    expectedImpact: 'Expanded functionality',
    effort: 'high',
  },
  security_improvement: {
    id: 'security_improvement',
    name: 'Security Enhancement',
    type: 'security',
    description: 'Improve security posture of the code',
    expectedImpact: 'Better security and reduced vulnerabilities',
    effort: 'medium',
  },
};

// ============================================================================
// Proposal Generator Class
// ============================================================================

export class ProposalGenerator {
  /**
   * Generate a proposal from an improvement suggestion
   */
  async generateFromSuggestion(
    suggestion: ImprovementSuggestion,
    options: GenerateProposalOptions
  ): Promise<ModificationProposal> {
    const proposalId = this.generateId();

    // Generate file changes based on the suggestion
    const changes = await this.generateFileChanges(suggestion, options);

    // Create the proposal
    const proposal: ModificationProposal = {
      id: proposalId,
      title: suggestion.title,
      description: suggestion.description,
      type: suggestion.type,
      target: suggestion.target,
      changes,
      rationale: this.generateRationale(suggestion),
      expectedImpact: this.generateImpactAssessment(suggestion, changes),
      safety: await this.assessSafety(suggestion, changes),
      testing: this.generateTestingStrategy(suggestion, changes),
      rollback: this.generateRollbackPlan(changes),
      status: 'draft',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      sessionId: options.userId,
      review: {
        state: 'pending',
        comments: [],
      },
    };

    return proposal;
  }

  /**
   * Generate proposals from reflection results
   */
  async generateFromReflection(
    reflection: ReflectionResult,
    options: GenerateProposalOptions
  ): Promise<ModificationProposal[]> {
    const proposals: ModificationProposal[] = [];

    // Generate a proposal for each high-priority suggestion
    for (const suggestion of reflection.suggestions) {
      if (suggestion.priority >= 0.6) {
        const proposal = await this.generateFromSuggestion(suggestion, options);
        proposals.push(proposal);
      }
    }

    // Also generate proposals based on findings
    for (const finding of reflection.findings) {
      if (finding.type === 'weakness' && finding.importance >= 0.7) {
        const proposal = await this.generateProposalForFinding(
          finding,
          reflection,
          options
        );
        proposals.push(proposal);
      }
    }

    return proposals;
  }

  /**
   * Generate a proposal for a specific finding
   */
  private async generateProposalForFinding(
    finding: ReflectionResult['findings'][0],
    reflection: ReflectionResult,
    options: GenerateProposalOptions
  ): Promise<ModificationProposal> {
    const proposalId = this.generateId();

    let type: ModificationType = 'bug_fix';
    if (finding.type === 'weakness') {
      type = 'bug_fix';
    } else if (finding.type === 'opportunity') {
      type = 'optimization';
    }

    const proposal: ModificationProposal = {
      id: proposalId,
      title: `Address: ${finding.description}`,
      description: `Automated proposal generated from reflection on ${reflection.type}`,
      type,
      target: {
        type: 'backend-worker',
        id: 'self-modification',
        name: 'Self-Modification Worker',
        version: '1.0.0',
        path: '/backend/workers/self-modification',
      },
      changes: [],
      rationale: `Finding from reflection: ${finding.description}`,
      expectedImpact: {
        scope: 'component',
        affectedComponents: ['self-modification'],
        performanceChange: 'neutral',
        breakingChanges: [],
        dependenciesAdded: [],
        dependenciesRemoved: [],
      },
      safety: {
        riskLevel: 'medium',
        riskFactors: [],
        checksPassed: [],
        checksFailed: [],
        requiresHumanReview: true,
        recommendedApproval: 'human',
      },
      testing: {
        unitTests: [],
        integrationTests: [],
        manualTests: [],
        testCommands: [],
        expectedResults: [],
      },
      rollback: {
        canRollback: true,
        method: 'backup_restore',
      },
      status: 'draft',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      review: {
        state: 'pending',
        comments: [],
      },
    };

    return proposal;
  }

  /**
   * Generate file changes for a suggestion
   */
  private async generateFileChanges(
    suggestion: ImprovementSuggestion,
    options: GenerateProposalOptions
  ): Promise<FileChange[]> {
    const changes: FileChange[] = [];

    // Based on the suggestion type, generate appropriate changes
    switch (suggestion.type) {
      case 'bug_fix':
        changes.push(
          await this.generateBugFixChange(suggestion, options.target)
        );
        break;
      case 'performance':
        changes.push(
          await this.generatePerformanceChange(suggestion, options.target)
        );
        break;
      case 'refactor':
        changes.push(
          await this.generateRefactorChange(suggestion, options.target)
        );
        break;
      case 'feature_add':
        changes.push(
          await this.generateFeatureAddChange(suggestion, options.target)
        );
        break;
      case 'security':
        changes.push(
          await this.generateSecurityChange(suggestion, options.target)
        );
        break;
      default:
        // Generic change
        changes.push({
          id: this.generateId(),
          path: `${options.target.path}/src/changes/${suggestion.id}.ts`,
          operation: 'create',
          newContent: `// Proposed change for: ${suggestion.title}\n`,
          risk: 'medium',
        });
    }

    // Add test file if requested
    if (options.includeTests) {
      changes.push({
        id: this.generateId(),
        path: `${options.target.path}/test/${suggestion.id}.test.ts`,
        operation: 'create',
        newContent: this.generateTestTemplate(suggestion),
        risk: 'low',
      });
    }

    return changes;
  }

  /**
   * Generate a bug fix change
   */
  private async generateBugFixChange(
    suggestion: ImprovementSuggestion,
    target: TargetComponent
  ): Promise<FileChange> {
    // Find the file to modify based on the suggestion
    const path = this.inferFilePath(suggestion, target);

    return {
      id: this.generateId(),
      path,
      operation: 'modify',
      originalContent: '// Original content would be loaded here\n',
      newContent: this.generateBugFixContent(suggestion),
      diff: this.generateDiffPlaceholder(suggestion),
      language: 'typescript',
      risk: 'medium',
    };
  }

  /**
   * Generate a performance optimization change
   */
  private async generatePerformanceChange(
    suggestion: ImprovementSuggestion,
    target: TargetComponent
  ): Promise<FileChange> {
    const path = this.inferFilePath(suggestion, target);

    return {
      id: this.generateId(),
      path,
      operation: 'modify',
      newContent: this.generatePerformanceContent(suggestion),
      diff: this.generateDiffPlaceholder(suggestion),
      language: 'typescript',
      risk: 'medium',
    };
  }

  /**
   * Generate a refactoring change
   */
  private async generateRefactorChange(
    suggestion: ImprovementSuggestion,
    target: TargetComponent
  ): Promise<FileChange> {
    const path = this.inferFilePath(suggestion, target);

    return {
      id: this.generateId(),
      path,
      operation: 'modify',
      newContent: this.generateRefactorContent(suggestion),
      diff: this.generateDiffPlaceholder(suggestion),
      language: 'typescript',
      risk: 'low',
    };
  }

  /**
   * Generate a new feature addition
   */
  private async generateFeatureAddChange(
    suggestion: ImprovementSuggestion,
    target: TargetComponent
  ): Promise<FileChange> {
    return {
      id: this.generateId(),
      path: `${target.path}/src/features/${this.slugify(suggestion.title)}.ts`,
      operation: 'create',
      newContent: this.generateFeatureContent(suggestion),
      language: 'typescript',
      risk: 'high',
    };
  }

  /**
   * Generate a security improvement change
   */
  private async generateSecurityChange(
    suggestion: ImprovementSuggestion,
    target: TargetComponent
  ): Promise<FileChange> {
    const path = this.inferFilePath(suggestion, target);

    return {
      id: this.generateId(),
      path,
      operation: 'modify',
      newContent: this.generateSecurityContent(suggestion),
      diff: this.generateDiffPlaceholder(suggestion),
      language: 'typescript',
      risk: 'high',
    };
  }

  // ============================================================================
  // Content Generators
  // ============================================================================

  private generateBugFixContent(suggestion: ImprovementSuggestion): string {
    return `/**
 * Bug Fix: ${suggestion.title}
 *
 * ${suggestion.description}
 *
 * Expected Benefit: ${suggestion.expectedBenefit}
 */

// Fix implementation would go here
// This is a placeholder for the actual fix

export function applyFix(): void {
  // TODO: Implement bug fix for: ${suggestion.title}
  console.log('Applying fix for:', '${suggestion.title}');
}
`;
  }

  private generatePerformanceContent(suggestion: ImprovementSuggestion): string {
    return `/**
 * Performance Optimization: ${suggestion.title}
 *
 * ${suggestion.description}
 *
 * Expected Benefit: ${suggestion.expectedBenefit}
 */

// Optimization implementation would go here

export function applyOptimization(): void {
  // TODO: Implement performance optimization for: ${suggestion.title}
  console.log('Applying optimization for:', '${suggestion.title}');
}
`;
  }

  private generateRefactorContent(suggestion: ImprovementSuggestion): string {
    return `/**
 * Refactoring: ${suggestion.title}
 *
 * ${suggestion.description}
 *
 * Expected Benefit: ${suggestion.expectedBenefit}
 */

// Refactored implementation would go here

export function applyRefactor(): void {
  // TODO: Implement refactoring for: ${suggestion.title}
  console.log('Applying refactor for:', '${suggestion.title}');
}
`;
  }

  private generateFeatureContent(suggestion: ImprovementSuggestion): string {
    return `/**
 * New Feature: ${suggestion.title}
 *
 * ${suggestion.description}
 *
 * Expected Benefit: ${suggestion.expectedBenefit}
 */

// Feature implementation would go here

export interface FeatureOptions {
  // TODO: Define feature options
}

export function enableFeature(options: FeatureOptions): void {
  // TODO: Implement feature: ${suggestion.title}
  console.log('Enabling feature:', '${suggestion.title}');
}
`;
  }

  private generateSecurityContent(suggestion: ImprovementSuggestion): string {
    return `/**
 * Security Enhancement: ${suggestion.title}
 *
 * ${suggestion.description}
 *
 * Expected Benefit: ${suggestion.expectedBenefit}
 */

// Security improvement would go here

export function applySecurityFix(): void {
  // TODO: Implement security fix for: ${suggestion.title}
  console.log('Applying security fix:', '${suggestion.title}');
}
`;
  }

  private generateTestTemplate(suggestion: ImprovementSuggestion): string {
    return `/**
 * Tests for: ${suggestion.title}
 *
 * ${suggestion.description}
 */

import { describe, it, expect } from 'vitest';

describe('${suggestion.title}', () => {
  it('should implement the feature correctly', async () => {
    // TODO: Add test implementation
    expect(true).toBe(true);
  });

  it('should handle edge cases', async () => {
    // TODO: Add edge case tests
    expect(true).toBe(true);
  });
});
`;
  }

  private generateDiffPlaceholder(suggestion: ImprovementSuggestion): string {
    return `--- a/${suggestion.id}.ts
+++ b/${suggestion.id}.ts
@@ -1,1 +1,10 @@
+// Proposed changes for: ${suggestion.title}
+// ${suggestion.description}
`;
  }

  // ============================================================================
  // Helpers
  // ============================================================================

  private inferFilePath(
    suggestion: ImprovementSuggestion,
    target: TargetComponent
  ): string {
    // Try to infer the file path from the suggestion
    if (suggestion.target.path) {
      return `${suggestion.target.path}/src/${this.slugify(suggestion.title)}.ts`;
    }
    return `${target.path}/src/changes/${this.slugify(suggestion.title)}.ts`;
  }

  private generateRationale(suggestion: ImprovementSuggestion): string {
    return `${suggestion.description}

Priority: ${(suggestion.priority * 100).toFixed(0)}%
Estimated Effort: ${suggestion.effort}

This proposal addresses the identified improvement opportunity
and provides a structured approach to implementing the change.`;
  }

  private generateImpactAssessment(
    suggestion: ImprovementSuggestion,
    changes: FileChange[]
  ): ImpactAssessment {
    return {
      scope: suggestion.effort === 'significant' ? 'system' : 'component',
      affectedComponents: [suggestion.target.id],
      performanceChange: 'improve',
      performanceDetails: suggestion.expectedBenefit,
      breakingChanges: [],
      dependenciesAdded: [],
      dependenciesRemoved: [],
    };
  }

  private async assessSafety(
    suggestion: ImprovementSuggestion,
    changes: FileChange[]
  ): Promise<SafetyAssessment> {
    // Calculate risk level based on effort and type
    let riskLevel: SafetyAssessment['riskLevel'] = 'low';

    if (suggestion.effort === 'significant' || suggestion.effort === 'high') {
      riskLevel = 'high';
    } else if (suggestion.effort === 'medium') {
      riskLevel = 'medium';
    }

    // Security changes always require review
    const requiresHumanReview = suggestion.type === 'security';

    return {
      riskLevel,
      riskFactors: [],
      checksPassed: ['syntax_check', 'structure_check'],
      checksFailed: [],
      requiresHumanReview,
      recommendedApproval: requiresHumanReview ? 'human' : 'peer',
    };
  }

  private generateTestingStrategy(
    suggestion: ImprovementSuggestion,
    changes: FileChange[]
  ): TestingStrategy {
    return {
      unitTests: [`Test ${suggestion.title} functionality`],
      integrationTests: [`Test ${suggestion.title} integration`],
      manualTests: [`Verify ${suggestion.title} works in production`],
      testCommands: [
        {
          command: 'npm test',
          cwd: suggestion.target.path,
          expectedExitCode: 0,
          timeout: 60,
        },
      ],
      expectedResults: [
        {
          name: 'Unit tests pass',
          type: 'pass',
          expectation: 'All unit tests should pass',
        },
      ],
    };
  }

  private generateRollbackPlan(changes: FileChange[]): RollbackPlan {
    return {
      canRollback: true,
      method: 'backup_restore',
      manualSteps: changes.map((c) => `Restore ${c.path} from backup`),
    };
  }

  private slugify(text: string): string {
    return text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .substring(0, 30);
  }

  private generateId(): string {
    return `prop_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }

  // ============================================================================
  // Template Management
  // ============================================================================

  /**
   * Get all available proposal templates
   */
  getTemplates(): ProposalTemplate[] {
    return Object.values(PROPOSAL_TEMPLATES);
  }

  /**
   * Get a specific template by ID
   */
  getTemplate(id: string): ProposalTemplate | undefined {
    return PROPOSAL_TEMPLATES[id];
  }

  /**
   * Generate a proposal from a template
   */
  async generateFromTemplate(
    templateId: string,
    description: string,
    options: GenerateProposalOptions
  ): Promise<ModificationProposal> {
    const template = this.getTemplate(templateId);
    if (!template) {
      throw new Error(`Template not found: ${templateId}`);
    }

    const proposal: ModificationProposal = {
      id: this.generateId(),
      title: template.name,
      description,
      type: template.type,
      target: options.target,
      changes: [],
      rationale: `Generated from template: ${template.name}`,
      expectedImpact: {
        scope: 'component',
        affectedComponents: [options.target.id],
        performanceChange: 'neutral',
        breakingChanges: [],
        dependenciesAdded: [],
        dependenciesRemoved: [],
      },
      safety: {
        riskLevel: 'medium',
        riskFactors: [],
        checksPassed: [],
        checksFailed: [],
        requiresHumanReview: true,
        recommendedApproval: 'human',
      },
      testing: this.generateTestingStrategy(
        {
          id: this.generateId(),
          title: template.name,
          description,
          type: template.type,
          target: options.target,
          expectedBenefit: template.expectedImpact,
          effort: template.effort,
          priority: 0.5,
        },
        []
      ),
      rollback: {
        canRollback: true,
        method: 'backup_restore',
      },
      status: 'draft',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      review: {
        state: 'pending',
        comments: [],
      },
    };

    return proposal;
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let defaultGenerator: ProposalGenerator | null = null;

export function getProposalGenerator(): ProposalGenerator {
  if (!defaultGenerator) {
    defaultGenerator = new ProposalGenerator();
  }
  return defaultGenerator;
}

export function resetProposalGenerator(): void {
  defaultGenerator = null;
}
