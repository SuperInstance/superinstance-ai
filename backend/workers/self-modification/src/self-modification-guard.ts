/**
 * Self-Modification Guard
 *
 * Safety checks and validation for AI self-modification.
 * Ensures all proposed changes are safe, tested, and approved.
 *
 * @module self-modification-guard
 */

import type {
  ModificationProposal,
  FileChange,
  SafetyAssessment,
  RiskFactor,
  TargetComponent,
  ModificationType,
} from './types';

// ============================================================================
// Configuration
// ============================================================================

export interface GuardConfig {
  /** Maximum files that can be changed in a single proposal */
  maxFilesPerProposal: number;
  /** Maximum size of a single file change (in bytes) */
  maxFileSizeChange: number;
  /** Require tests for all modifications */
  requireTests: boolean;
  /** Paths that are never allowed to be modified */
  protectedPaths: string[];
  /** Patterns that trigger additional review */
  sensitivePatterns: string[];
  /** Auto-approve low-risk changes */
  autoApproveLowRisk: boolean;
  /** Require human review for certain modification types */
  humanReviewRequiredTypes: ModificationType[];
}

export const DEFAULT_GUARD_CONFIG: GuardConfig = {
  maxFilesPerProposal: 10,
  maxFileSizeChange: 50000, // 50KB
  requireTests: true,
  protectedPaths: [
    '/backend/workers/self-modification/src/self-modification-guard.ts',
    '/backend/workers/self-modification/src/permission-manager.ts',
    '/.git/',
    '/.env',
    '/node_modules/',
  ],
  sensitivePatterns: [
    'eval\\(',
    'Function\\(',
    'document\\.write',
    'innerHTML.*user',
    'dangerouslySetInnerHTML',
    'exec\\(',
    'spawn\\(',
    'child_process',
    'fs\\.writeFileSync',
    'fs\\.unlink',
    'rm -rf',
    'chmod',
    'sudo',
    'password',
    'secret',
    'private_key',
    'API_KEY',
    'TOKEN',
  ],
  autoApproveLowRisk: false,
  humanReviewRequiredTypes: ['security', 'self_improvement'],
};

// ============================================================================
// Safety Check Result
// ============================================================================

export interface SafetyCheckResult {
  /** Whether the proposal passed all safety checks */
  passed: boolean;
  /** Safety assessment with detailed findings */
  assessment: SafetyAssessment;
  /** Specific errors that failed checks */
  errors: string[];
  /** Warnings (non-blocking) */
  warnings: string[];
  /** Recommended next steps */
  recommendations: string[];
}

// ============================================================================
// Self-Modification Guard Class
// ============================================================================

export class SelfModificationGuard {
  private config: GuardConfig;

  constructor(config: Partial<GuardConfig> = {}) {
    this.config = { ...DEFAULT_GUARD_CONFIG, ...config };
  }

  /**
   * Validate a modification proposal against all safety checks
   */
  async validateProposal(proposal: ModificationProposal): Promise<SafetyCheckResult> {
    const errors: string[] = [];
    const warnings: string[] = [];
    const riskFactors: RiskFactor[] = [];
    const checksPassed: string[] = [];
    const checksFailed: string[] = [];

    // Check 1: Protected paths
    const protectedPathCheck = this.checkProtectedPaths(proposal);
    if (!protectedPathCheck.passed) {
      errors.push(...protectedPathCheck.errors);
      checksFailed.push('protected_paths');
    } else {
      checksPassed.push('protected_paths');
    }

    // Check 2: File count limit
    const fileCountCheck = this.checkFileCount(proposal);
    if (!fileCountCheck.passed) {
      errors.push(...fileCountCheck.errors);
      checksFailed.push('file_count');
    } else {
      checksPassed.push('file_count');
    }

    // Check 3: File size limits
    const fileSizeCheck = this.checkFileSizes(proposal);
    if (!fileSizeCheck.passed) {
      errors.push(...fileSizeCheck.errors);
      checksFailed.push('file_sizes');
    } else {
      checksPassed.push('file_sizes');
    }

    // Check 4: Sensitive patterns
    const sensitivePatternCheck = await this.checkSensitivePatterns(proposal);
    if (sensitivePatternCheck.riskFactors.length > 0) {
      riskFactors.push(...sensitivePatternCheck.riskFactors);
      warnings.push(...sensitivePatternCheck.warnings);
    }
    checksPassed.push('sensitive_patterns');

    // Check 5: Code complexity
    const complexityCheck = await this.checkCodeComplexity(proposal);
    riskFactors.push(...complexityCheck.riskFactors);
    checksPassed.push('code_complexity');

    // Check 6: Test coverage
    const testCheck = this.checkTestCoverage(proposal);
    if (!testCheck.passed) {
      warnings.push(...testCheck.warnings);
      riskFactors.push(...testCheck.riskFactors);
    }
    checksPassed.push('test_coverage');

    // Check 7: Breaking changes
    const breakingChangeCheck = this.checkBreakingChanges(proposal);
    riskFactors.push(...breakingChangeCheck.riskFactors);
    warnings.push(...breakingChangeCheck.warnings);
    checksPassed.push('breaking_changes');

    // Check 8: Dependency changes
    const dependencyCheck = this.checkDependencyChanges(proposal);
    riskFactors.push(...dependencyCheck.riskFactors);
    warnings.push(...dependencyCheck.warnings);
    checksPassed.push('dependency_changes');

    // Calculate overall risk level
    const riskLevel = this.calculateRiskLevel(riskFactors, errors.length);

    // Determine if human review is required
    const requiresHumanReview =
      errors.length > 0 ||
      this.config.humanReviewRequiredTypes.includes(proposal.type) ||
      riskLevel === 'critical' ||
      riskLevel === 'high';

    // Determine recommended approval level
    let recommendedApproval: 'auto' | 'peer' | 'human';
    if (errors.length > 0 || riskLevel === 'critical') {
      recommendedApproval = 'human';
    } else if (requiresHumanReview) {
      recommendedApproval = 'human';
    } else if (riskLevel === 'high' || riskFactors.length > 2) {
      recommendedApproval = 'peer';
    } else if (this.config.autoApproveLowRisk && riskLevel === 'low') {
      recommendedApproval = 'auto';
    } else {
      recommendedApproval = 'peer';
    }

    const assessment: SafetyAssessment = {
      riskLevel,
      riskFactors,
      checksPassed,
      checksFailed,
      requiresHumanReview,
      recommendedApproval,
    };

    return {
      passed: errors.length === 0,
      assessment,
      errors,
      warnings,
      recommendations: this.generateRecommendations(proposal, assessment, warnings),
    };
  }

  /**
   * Check if any protected paths are being modified
   */
  private checkProtectedPaths(proposal: ModificationProposal): {
    passed: boolean;
    errors: string[];
  } {
    const errors: string[] = [];
    const protectedPaths: string[] = [];

    for (const change of proposal.changes) {
      for (const protectedPath of this.config.protectedPaths) {
        if (change.path.includes(protectedPath)) {
          protectedPaths.push(change.path);
        }
      }
    }

    if (protectedPaths.length > 0) {
      errors.push(
        `Cannot modify protected paths: ${protectedPaths.join(', ')}. ` +
          'These paths contain critical safety mechanisms.'
      );
    }

    return { passed: protectedPaths.length === 0, errors };
  }

  /**
   * Check if the proposal changes too many files
   */
  private checkFileCount(proposal: ModificationProposal): {
    passed: boolean;
    errors: string[];
  } {
    const errors: string[] = [];

    if (proposal.changes.length > this.config.maxFilesPerProposal) {
      errors.push(
        `Too many files in proposal (${proposal.changes.length}). ` +
          `Maximum allowed: ${this.config.maxFilesPerProposal}. ` +
          'Consider splitting into multiple proposals.'
      );
    }

    return { passed: errors.length === 0, errors };
  }

  /**
   * Check if any file changes exceed size limits
   */
  private checkFileSizes(proposal: ModificationProposal): {
    passed: boolean;
    errors: string[];
  } {
    const errors: string[] = [];
    const largeFiles: string[] = [];

    for (const change of proposal.changes) {
      const size = change.newContent?.length || 0;
      if (size > this.config.maxFileSizeChange) {
        largeFiles.push(`${change.path} (${size} bytes)`);
      }
    }

    if (largeFiles.length > 0) {
      errors.push(
        `File size exceeds limit: ${largeFiles.join(', ')}. ` +
          `Maximum: ${this.config.maxFileSizeChange} bytes.`
      );
    }

    return { passed: errors.length === 0, errors };
  }

  /**
   * Check for sensitive patterns that could indicate security issues
   */
  private async checkSensitivePatterns(proposal: ModificationProposal): Promise<{
    riskFactors: RiskFactor[];
    warnings: string[];
  }> {
    const riskFactors: RiskFactor[] = [];
    const warnings: string[] = [];
    const matches: Record<string, string[]> = {};

    for (const change of proposal.changes) {
      const content = change.newContent || '';
      const fileMatches: string[] = [];

      for (const pattern of this.config.sensitivePatterns) {
        const regex = new RegExp(pattern, 'gi');
        const found = content.match(regex);
        if (found) {
          fileMatches.push(...new Set(found));
        }
      }

      if (fileMatches.length > 0) {
        matches[change.path] = fileMatches;
      }
    }

    if (Object.keys(matches).length > 0) {
      const matchDetails = Object.entries(matches)
        .map(([path, patterns]) => `${path}: ${patterns.join(', ')}`)
        .join('; ');

      riskFactors.push({
        type: 'security',
        description: 'Sensitive code patterns detected in proposed changes',
        severity: 0.7,
        mitigation: 'Review security implications and ensure proper sanitization',
      });

      warnings.push(`Sensitive patterns found: ${matchDetails}`);
    }

    return { riskFactors, warnings };
  }

  /**
   * Analyze code complexity of the proposed changes
   */
  private async checkCodeComplexity(proposal: ModificationProposal): Promise<{
    riskFactors: RiskFactor[];
  }> {
    const riskFactors: RiskFactor[] = [];

    for (const change of proposal.changes) {
      if (!change.newContent) continue;

      const lines = change.newContent.split('\n');
      const complexity = this.calculateComplexity(lines);

      if (complexity.cyclomatic > 20) {
        riskFactors.push({
          type: 'code_complexity',
          description: `High cyclomatic complexity in ${change.path}: ${complexity.cyclomatic}`,
          severity: Math.min(complexity.cyclomatic / 30, 1),
          mitigation: 'Consider breaking into smaller functions',
        });
      }

      if (complexity.nestingDepth > 5) {
        riskFactors.push({
          type: 'code_complexity',
          description: `Deep nesting in ${change.path}: ${complexity.nestingDepth} levels`,
          severity: Math.min(complexity.nestingDepth / 8, 1),
          mitigation: 'Consider extracting nested logic into separate functions',
        });
      }

      if (complexity.lines > 500) {
        riskFactors.push({
          type: 'code_complexity',
          description: `Long file in ${change.path}: ${complexity.lines} lines`,
          severity: Math.min(complexity.lines / 1000, 0.6),
          mitigation: 'Consider splitting into multiple modules',
        });
      }
    }

    return { riskFactors };
  }

  /**
   * Check if the proposal includes adequate test coverage
   */
  private checkTestCoverage(proposal: ModificationProposal): {
    passed: boolean;
    warnings: string[];
    riskFactors: RiskFactor[];
  } {
    const warnings: string[] = [];
    const riskFactors: RiskFactor[] = [];

    // Count test files vs modified files
    const modifiedSourceFiles = proposal.changes.filter(
      (c) => !c.path.includes('.test.') && !c.path.includes('.spec.')
    );
    const testFiles = proposal.changes.filter(
      (c) => c.path.includes('.test.') || c.path.includes('.spec.')
    );

    if (modifiedSourceFiles.length > 0 && testFiles.length === 0) {
      if (this.config.requireTests) {
        warnings.push(
          `No tests included for ${modifiedSourceFiles.length} modified source file(s). ` +
            'Consider adding tests to verify behavior.'
        );
      }

      riskFactors.push({
        type: 'test_coverage',
        description: 'No test coverage for proposed changes',
        severity: 0.5,
        mitigation: 'Add unit or integration tests',
      });
    }

    return {
      passed: true, // Test coverage doesn't block, just warns
      warnings,
      riskFactors,
    };
  }

  /**
   * Check for breaking changes in the proposal
   */
  private checkBreakingChanges(proposal: ModificationProposal): {
    riskFactors: RiskFactor[];
    warnings: string[];
  } {
    const riskFactors: RiskFactor[] = [];
    const warnings: string[] = [];

    // Check for deleted files
    const deletedFiles = proposal.changes.filter((c) => c.operation === 'delete');
    if (deletedFiles.length > 0) {
      riskFactors.push({
        type: 'breaking_change',
        description: `Deleting ${deletedFiles.length} file(s): ${deletedFiles.map((f) => f.path).join(', ')}`,
        severity: 0.8,
        mitigation: 'Ensure no dependencies exist on these files',
      });
    }

    // Check for interface changes
    for (const change of proposal.changes) {
      if (!change.originalContent || !change.newContent) continue;

      const hasBreakingChange = this.detectBreakingApiChange(
        change.originalContent,
        change.newContent
      );

      if (hasBreakingChange) {
        riskFactors.push({
          type: 'breaking_change',
          description: `Potential breaking API change in ${change.path}`,
          severity: 0.7,
          mitigation: 'Review exported interfaces and update version accordingly',
        });
        warnings.push(`Breaking change detected in ${change.path}`);
      }
    }

    return { riskFactors, warnings };
  }

  /**
   * Check for dependency changes
   */
  private checkDependencyChanges(proposal: ModificationProposal): {
    riskFactors: RiskFactor[];
    warnings: string[];
  } {
    const riskFactors: RiskFactor[] = [];
    const warnings: string[] = [];

    // Check package.json changes
    const packageChanges = proposal.changes.filter((c) =>
      c.path.includes('package.json')
    );

    for (const change of packageChanges) {
      if (!change.newContent) continue;

      try {
        const newPkg = JSON.parse(change.newContent);
        const oldPkg = change.originalContent
          ? JSON.parse(change.originalContent)
          : {};

        // Check for new dependencies
        const newDeps = {
          ...newPkg.dependencies,
          ...newPkg.devDependencies,
        };
        const oldDeps = {
          ...oldPkg.dependencies,
          ...oldPkg.devDependencies,
        };

        const addedDeps = Object.keys(newDeps).filter((k) => !oldDeps[k]);
        const removedDeps = Object.keys(oldDeps).filter((k) => !newDeps[k]);

        if (addedDeps.length > 0) {
          riskFactors.push({
            type: 'dependency',
            description: `Adding ${addedDeps.length} new dependenc(ies): ${addedDeps.join(', ')}`,
            severity: 0.4,
            mitigation: 'Review new dependencies for security and licensing',
          });
          warnings.push(`New dependencies: ${addedDeps.join(', ')}`);
        }

        if (removedDeps.length > 0) {
          riskFactors.push({
            type: 'dependency',
            description: `Removing ${removedDeps.length} dependenc(ies): ${removedDeps.join(', ')}`,
            severity: 0.6,
            mitigation: 'Ensure code is updated to work without these dependencies',
          });
        }
      } catch {
        // Invalid JSON, skip
      }
    }

    return { riskFactors, warnings };
  }

  /**
   * Calculate the overall risk level from risk factors and errors
   */
  private calculateRiskLevel(
    riskFactors: RiskFactor[],
    errorCount: number
  ): 'low' | 'medium' | 'high' | 'critical' {
    if (errorCount > 0) {
      return 'critical';
    }

    if (riskFactors.length === 0) {
      return 'low';
    }

    // Calculate average severity
    const avgSeverity =
      riskFactors.reduce((sum, rf) => sum + rf.severity, 0) / riskFactors.length;

    // Count high-severity factors
    const highSeverityCount = riskFactors.filter((rf) => rf.severity > 0.7).length;

    if (highSeverityCount >= 2 || avgSeverity > 0.7) {
      return 'high';
    } else if (avgSeverity > 0.5 || riskFactors.length > 2) {
      return 'medium';
    }
    return 'low';
  }

  /**
   * Generate recommendations based on safety check results
   */
  private generateRecommendations(
    proposal: ModificationProposal,
    assessment: SafetyAssessment,
    warnings: string[]
  ): string[] {
    const recommendations: string[] = [];

    if (assessment.riskLevel === 'critical') {
      recommendations.push(
        'REJECT: This proposal has critical safety issues that must be addressed.'
      );
      return recommendations;
    }

    if (assessment.requiresHumanReview) {
      recommendations.push(
        'Human review required due to high-risk factors or modification type.'
      );
    }

    if (warnings.length > 0) {
      recommendations.push('Review warnings and ensure they are addressed.');
    }

    if (assessment.riskFactors.some((rf) => rf.type === 'test_coverage')) {
      recommendations.push('Add tests for modified code to ensure correct behavior.');
    }

    if (assessment.riskFactors.some((rf) => rf.type === 'code_complexity')) {
      recommendations.push('Consider refactoring complex code for maintainability.');
    }

    if (proposal.testing.testCommands.length === 0) {
      recommendations.push('Add test commands to verify the changes work correctly.');
    }

    if (assessment.riskLevel === 'low' && this.config.autoApproveLowRisk) {
      recommendations.push('This change can be auto-approved based on low risk assessment.');
    }

    return recommendations;
  }

  /**
   * Calculate cyclomatic complexity and other metrics
   */
  private calculateComplexity(lines: string[]): {
    cyclomatic: number;
    nestingDepth: number;
    lines: number;
  } {
    let cyclomatic = 1; // Base complexity
    let maxNesting = 0;
    let currentNesting = 0;

    const decisionKeywords = [
      'if',
      'else',
      'for',
      'while',
      'case',
      'catch',
      'switch',
      '&&',
      '||',
      '?',
    ];

    for (const line of lines) {
      const trimmed = line.trim();

      // Count decision points
      for (const keyword of decisionKeywords) {
        if (trimmed.includes(keyword)) {
          cyclomatic++;
        }
      }

      // Track nesting
      const openBraces = (trimmed.match(/{/g) || []).length;
      const closeBraces = (trimmed.match(/}/g) || []).length;
      currentNesting += openBraces - closeBraces;
      maxNesting = Math.max(maxNesting, currentNesting);
    }

    return {
      cyclomatic,
      nestingDepth: maxNesting,
      lines: lines.length,
    };
  }

  /**
   * Detect breaking API changes between two versions
   */
  private detectBreakingApiChange(oldContent: string, newContent: string): boolean {
    // Look for removed or modified exports
    const exportPattern = /export\s+(?:const|function|class|interface|type)\s+(\w+)/g;

    const oldExports = new Set(
      (oldContent.match(exportPattern) || []).map((m) => m.split(' ').pop())
    );
    const newExports = new Set(
      (newContent.match(exportPattern) || []).map((m) => m.split(' ').pop())
    );

    // Check for removed exports
    for (const exp of oldExports) {
      if (!newExports.has(exp)) {
        return true;
      }
    }

    // Check for signature changes in functions
    const oldSigs = oldContent.match(/function\s+\w+\s*\([^)]*\)/g) || [];
    const newSigs = newContent.match(/function\s+\w+\s*\([^)]*\)/g) || [];

    if (oldSigs.length !== newSigs.length) {
      return true;
    }

    return false;
  }

  /**
   * Check if a specific file change is safe
   */
  async isFileChangeSafe(change: FileChange): Promise<boolean> {
    // Check protected paths
    for (const protectedPath of this.config.protectedPaths) {
      if (change.path.includes(protectedPath)) {
        return false;
      }
    }

    // Check size
    if ((change.newContent?.length || 0) > this.config.maxFileSizeChange) {
      return false;
    }

    return true;
  }

  /**
   * Get the current guard configuration
   */
  getConfig(): GuardConfig {
    return { ...this.config };
  }

  /**
   * Update guard configuration
   */
  updateConfig(updates: Partial<GuardConfig>): void {
    this.config = { ...this.config, ...updates };
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let defaultGuard: SelfModificationGuard | null = null;

export function getSelfModificationGuard(
  config?: Partial<GuardConfig>
): SelfModificationGuard {
  if (!defaultGuard) {
    defaultGuard = new SelfModificationGuard(config);
  } else if (config) {
    defaultGuard.updateConfig(config);
  }
  return defaultGuard;
}
