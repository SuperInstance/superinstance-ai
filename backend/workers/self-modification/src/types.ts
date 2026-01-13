/**
 * Self-Modification Service - Type Definitions
 *
 * Types for the self-modification system that enables the AI to improve
 * its own extensions and tools safely.
 *
 * @module self-modification/types
 */

// ============================================================================
// Self-Modification Types
// ============================================================================

/**
 * A proposed modification to the AI's own code
 */
export interface ModificationProposal {
  /** Unique proposal identifier */
  id: string;
  /** Proposal title */
  title: string;
  /** Detailed description of what changes and why */
  description: string;
  /** Type of modification */
  type: ModificationType;
  /** Target component (extension/worker being modified) */
  target: TargetComponent;
  /** Proposed file changes */
  changes: FileChange[];
  /** Rationale for the change */
  rationale: string;
  /** Expected impact */
  expectedImpact: ImpactAssessment;
  /** Safety assessment */
  safety: SafetyAssessment;
  /** Testing strategy */
  testing: TestingStrategy;
  /** Rollback plan */
  rollback: RollbackPlan;
  /** Current status */
  status: ProposalStatus;
  /** Timestamp created */
  createdAt: number;
  /** Timestamp updated */
  updatedAt: number;
  /** Session ID that created this proposal */
  sessionId?: string;
  /** Review status */
  review: ReviewStatus;
}

/**
 * Types of modifications that can be proposed
 */
export type ModificationType =
  | 'bug_fix'           // Fix a bug in own code
  | 'performance'       // Improve performance
  | 'refactor'          // Restructure code without behavior change
  | 'feature_add'       // Add new capability
  | 'feature_remove'    // Remove unused/deprecated code
  | 'optimization'      // Optimize existing code
  | 'security'          // Security improvement
  | 'self_improvement'; // Meta-improvement to self-modification system

/**
 * Target component for modification
 */
export interface TargetComponent {
  /** Component type */
  type: 'theia-extension' | 'backend-worker' | 'package' | 'config';
  /** Component identifier (e.g., 'si-vibe-coder') */
  id: string;
  /** Component name */
  name: string;
  /** Current version */
  version: string;
  /** Path to component source */
  path: string;
}

/**
 * A file change within a modification proposal
 */
export interface FileChange {
  /** Unique change identifier */
  id: string;
  /** File path relative to component root */
  path: string;
  /** Type of change */
  operation: 'create' | 'modify' | 'delete' | 'rename';
  /** Original content (for modify/delete) */
  originalContent?: string;
  /** New content (for create/modify) */
  newContent?: string;
  /** Unified diff */
  diff?: string;
  /** Language for syntax highlighting */
  language?: string;
  /** Risk level of this specific change */
  risk: 'low' | 'medium' | 'high' | 'critical';
}

/**
 * Assessment of the modification's impact
 */
export interface ImpactAssessment {
  /** Scope of impact */
  scope: 'local' | 'component' | 'system' | 'global';
  /** Components affected */
  affectedComponents: string[];
  /** Expected performance change */
  performanceChange: 'improve' | 'neutral' | 'degrade';
  /** Performance change description */
  performanceDetails?: string;
  /** Breaking changes */
  breakingChanges: string[];
  /** Dependencies added */
  dependenciesAdded: DependencyChange[];
  /** Dependencies removed */
  dependenciesRemoved: DependencyChange[];
}

/**
 * Dependency change information
 */
export interface DependencyChange {
  /** Package name */
  name: string;
  /** Version constraint */
  version: string;
  /** Type of dependency */
  type: 'production' | 'development' | 'peer';
}

/**
 * Safety assessment for a modification
 */
export interface SafetyAssessment {
  /** Overall risk level */
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
  /** Risk factors identified */
  riskFactors: RiskFactor[];
  /** Safety checks passed */
  checksPassed: string[];
  /** Safety checks failed */
  checksFailed: string[];
  /** Whether human review is required */
  requiresHumanReview: boolean;
  /** Recommended approval level */
  recommendedApproval: 'auto' | 'peer' | 'human';
}

/**
 * Individual risk factor
 */
export interface RiskFactor {
  /** Factor type */
  type: 'code_complexity' | 'test_coverage' | 'breaking_change' | 'security' | 'dependency' | 'scope';
  /** Factor description */
  description: string;
  /** Severity (0-1) */
  severity: number;
  /** Mitigation suggestion */
  mitigation?: string;
}

/**
 * Testing strategy for the modification
 */
export interface TestingStrategy {
  /** Unit tests to run */
  unitTests: string[];
  /** Integration tests to run */
  integrationTests: string[];
  /** Manual testing checklist */
  manualTests: string[];
  /** Test commands to execute */
  testCommands: TestCommand[];
  /** Expected test results */
  expectedResults: TestExpectation[];
}

/**
 * A test command to execute
 */
export interface TestCommand {
  /** Command to run */
  command: string;
  /** Working directory */
  cwd?: string;
  /** Expected exit code */
  expectedExitCode: number;
  /** Timeout in seconds */
  timeout?: number;
}

/**
 * Expected test result
 */
export interface TestExpectation {
  /** Test name/description */
  name: string;
  /** Type of expectation */
  type: 'pass' | 'fail' | 'coverage' | 'performance';
  /** Expected value */
  expectation: string;
}

/**
 * Rollback plan for the modification
 */
export interface RollbackPlan {
  /** Whether rollback is possible */
  canRollback: boolean;
  /** Rollback method */
  method: 'git_revert' | 'backup_restore' | 'manual';
  /** Git commit hash to revert to (if applicable) */
  revertHash?: string;
  /** Backup location (if applicable) */
  backupLocation?: string;
  /** Manual rollback steps */
  manualSteps?: string[];
}

/**
 * Proposal status
 */
export type ProposalStatus =
  | 'draft'           // Still being developed
  | 'pending_review'  // Awaiting review
  | 'approved'        // Approved for application
  | 'rejected'        // Rejected
  | 'applying'        // Currently being applied
  | 'applied'         // Successfully applied
  | 'rolled_back'     // Applied but rolled back
  | 'failed';         // Failed to apply

/**
 * Review status for a proposal
 */
export interface ReviewStatus {
  /** Current review state */
  state: 'pending' | 'in_review' | 'approved' | 'rejected' | 'conditional';
  /** Reviewer ID (human or agent) */
  reviewerId?: string;
  /** Reviewer type */
  reviewerType?: 'human' | 'agent' | 'auto';
  /** Review comments */
  comments: ReviewComment[];
  /** Timestamp reviewed */
  reviewedAt?: number;
  /** Conditions for approval (if conditional) */
  conditions?: string[];
}

/**
 * A review comment
 */
export interface ReviewComment {
  /** Comment ID */
  id: string;
  /** Comment text */
  text: string;
  /** Comment type */
  type: 'concern' | 'suggestion' | 'approval' | 'question';
  /** File reference (if applicable) */
  fileRef?: string;
  /** Line reference (if applicable) */
  lineRef?: number;
  /** Timestamp */
  timestamp: number;
  /** Author */
  author: string;
}

// ============================================================================
// Reflection Types
// ============================================================================

/**
 * Self-reflection result from analyzing own performance
 */
export interface ReflectionResult {
  /** Reflection ID */
  id: string;
  /** Type of reflection */
  type: ReflectionType;
  /** Session/context being reflected on */
  context: string;
  /** Findings from reflection */
  findings: ReflectionFinding[];
  /** Improvement suggestions */
  suggestions: ImprovementSuggestion[];
  /** Performance metrics */
  metrics: PerformanceMetrics;
  /** Timestamp */
  timestamp: number;
}

/**
 * Types of reflection
 */
export type ReflectionType =
  | 'session_summary'    // Reflect on a completed session
  | 'performance_analysis' // Analyze performance patterns
  | 'error_analysis'     // Analyze error patterns
  | 'code_review'        // Review own code
  | 'capability_gap'     // Identify capability gaps
  | 'pattern_learning';  // Learn from successful patterns

/**
 * A finding from reflection
 */
export interface ReflectionFinding {
  /** Finding type */
  type: 'strength' | 'weakness' | 'pattern' | 'anomaly' | 'opportunity';
  /** Finding description */
  description: string;
  /** Confidence in this finding (0-1) */
  confidence: number;
  /** Supporting evidence */
  evidence: string[];
  /** Related components */
  relatedComponents: string[];
  /** Severity/importance (0-1) */
  importance: number;
}

/**
 * An improvement suggestion from reflection
 */
export interface ImprovementSuggestion {
  /** Suggestion ID */
  id: string;
  /** Suggestion title */
  title: string;
  /** Detailed description */
  description: string;
  /** Type of improvement */
  type: ModificationType;
  /** Target component */
  target: TargetComponent;
  /** Expected benefit */
  expectedBenefit: string;
  /** Estimated effort */
  effort: 'trivial' | 'low' | 'medium' | 'high' | 'significant';
  /** Priority score (0-1) */
  priority: number;
}

/**
 * Performance metrics from reflection
 */
export interface PerformanceMetrics {
  /** Session success rate */
  successRate: number;
  /** Average task completion time */
  avgCompletionTime: number;
  /** Error rate */
  errorRate: number;
  /** User satisfaction (if available) */
  userSatisfaction?: number;
  /** Tool usage statistics */
  toolUsage: Record<string, number>;
  /** Most successful patterns */
  successfulPatterns: string[];
  /** Common failure modes */
  failureModes: string[];
}

// ============================================================================
// Checkpoint/Version Types
// ============================================================================

/**
 * A checkpoint/snapshot of the system state
 */
export interface SystemCheckpoint {
  /** Checkpoint ID */
  id: string;
  /** Checkpoint type */
  type: 'manual' | 'auto' | 'pre_modification' | 'scheduled';
  /** Components included */
  components: ComponentSnapshot[];
  /** Git commit hash (if available) */
  gitHash?: string;
  /** Timestamp */
  createdAt: number;
  /** Creator */
  createdBy: string;
  /** Description */
  description?: string;
  /** Storage location */
  storageLocation: string;
  /** Size in bytes */
  size: number;
}

/**
 * Snapshot of a single component
 */
export interface ComponentSnapshot {
  /** Component ID */
  id: string;
  /** Component type */
  type: 'theia-extension' | 'backend-worker' | 'package';
  /** Version at snapshot time */
  version: string;
  /** Git commit hash */
  gitHash: string;
  /** Files included */
  files: string[];
  /** Checksum for verification */
  checksum: string;
}

/**
 * Version control entry for a modification
 */
export interface ModificationVersion {
  /** Version ID */
  id: string;
  /** Proposal this version implements */
  proposalId: string;
  /** Semantic version increment */
  versionIncrement: 'major' | 'minor' | 'patch';
  /** Previous version */
  previousVersion: string;
  /** New version */
  newVersion: string;
  /** Git commit hash */
  gitHash: string;
  /** Timestamp */
  appliedAt: number;
  /** Whether this version is currently active */
  isActive: boolean;
}

// ============================================================================
// Environment Types (Cloudflare Workers)
// ============================================================================

export interface Env extends globalThis.Env {
  // KV Namespaces
  SELF_MOD_CACHE?: KVNamespace;
  CHECKPOINT_STORE?: KVNamespace;

  // D1 Database
  DB?: D1Database;

  // R2 Storage
  BACKUP_STORE?: R2Bucket;

  // Secrets
  JWT_SECRET?: string;
  ENCRYPTION_KEY?: string;

  // External services
  GITHUB_TOKEN?: string;
  REPO_OWNER?: string;
  REPO_NAME?: string;
}

// ============================================================================
// API Request/Response Types
// ============================================================================

export interface CreateProposalRequest {
  title: string;
  description: string;
  type: ModificationType;
  target: Omit<TargetComponent, 'version' | 'path'>;
  changes: Omit<FileChange, 'id'>[];
  rationale: string;
  testing?: Partial<TestingStrategy>;
}

export interface CreateProposalResponse {
  proposalId: string;
  status: ProposalStatus;
  safety: SafetyAssessment;
  estimatedImpact: ImpactAssessment;
}

export interface ApplyProposalRequest {
  proposalId: string;
  createCheckpoint: boolean;
  runTests: boolean;
  approvalToken?: string;
}

export interface ApplyProposalResponse {
  success: boolean;
  versionId?: string;
  checkpointId?: string;
  testResults?: TestResult[];
  error?: string;
}

export interface TestResult {
  name: string;
  passed: boolean;
  duration: number;
  output?: string;
}

export interface ReflectionRequest {
  type: ReflectionType;
  context?: string;
  timeRange?: { start: number; end: number };
  sessionId?: string;
}

export interface ReflectionResponse {
  reflection: ReflectionResult;
  suggestedProposals: string[];
}

export interface CheckpointRequest {
  type: 'manual' | 'pre_modification';
  description?: string;
  components?: string[];
}

export interface CheckpointResponse {
  checkpointId: string;
  createdAt: number;
  components: string[];
  size: number;
}

export interface ListProposalsResponse {
  proposals: ModificationProposal[];
  total: number;
  filters: ProposalFilters;
}

export interface ProposalFilters {
  status?: ProposalStatus[];
  type?: ModificationType[];
  target?: string[];
  riskLevel?: Array<'low' | 'medium' | 'high' | 'critical'>;
}
