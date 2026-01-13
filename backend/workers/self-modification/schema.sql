-- ═══════════════════════════════════════════════════════════════════════════════
-- Self-Modification Worker - Database Schema
-- ═══════════════════════════════════════════════════════════════════════════════
--
-- D1 Database schema for the self-modification system.
-- Stores proposals, permissions, checkpoints, and version history.
--
-- Setup: wrangler d1 execute self-modification-db --file=schema.sql
--
-- ═══════════════════════════════════════════════════════════════════════════════

-- ============================================================================
-- Modification Proposals
-- ============================================================================

CREATE TABLE IF NOT EXISTS modification_proposals (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    type TEXT NOT NULL, -- bug_fix, performance, refactor, feature_add, etc.
    target_type TEXT NOT NULL, -- theia-extension, backend-worker, package
    target_id TEXT NOT NULL,
    target_name TEXT NOT NULL,
    target_version TEXT NOT NULL,
    target_path TEXT NOT NULL,
    rationale TEXT,
    expected_impact_scope TEXT NOT NULL, -- local, component, system, global
    expected_impact_performance TEXT NOT NULL, -- improve, neutral, degrade
    safety_risk_level TEXT NOT NULL, -- low, medium, high, critical
    safety_requires_human_review INTEGER NOT NULL DEFAULT 1,
    safety_recommended_approval TEXT NOT NULL, -- auto, peer, human
    status TEXT NOT NULL DEFAULT 'draft', -- draft, pending_review, approved, rejected, applying, applied, rolled_back, failed
    session_id TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    reviewed_at INTEGER,
    reviewer_id TEXT,
    reviewer_type TEXT, -- human, agent, auto
    review_conditions TEXT, -- JSON array of conditions
    commit_hash TEXT,
    checkpoint_id TEXT,
    error_message TEXT
);

CREATE INDEX IF NOT EXISTS idx_proposals_status ON modification_proposals(status);
CREATE INDEX IF NOT EXISTS idx_proposals_type ON modification_proposals(type);
CREATE INDEX IF NOT EXISTS idx_proposals_target ON modification_proposals(target_id);
CREATE INDEX IF NOT EXISTS idx_proposals_created ON modification_proposals(created_at DESC);

-- ============================================================================
-- Proposal File Changes
-- ============================================================================

CREATE TABLE IF NOT EXISTS proposal_file_changes (
    id TEXT PRIMARY KEY,
    proposal_id TEXT NOT NULL,
    file_path TEXT NOT NULL,
    operation TEXT NOT NULL, -- create, modify, delete, rename
    original_content TEXT,
    new_content TEXT,
    diff TEXT,
    language TEXT,
    risk_level TEXT NOT NULL, -- low, medium, high, critical
    FOREIGN KEY (proposal_id) REFERENCES modification_proposals(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_file_changes_proposal ON proposal_file_changes(proposal_id);

-- ============================================================================
-- Safety Risk Factors
-- ============================================================================

CREATE TABLE IF NOT EXISTS safety_risk_factors (
    id TEXT PRIMARY KEY,
    proposal_id TEXT NOT NULL,
    factor_type TEXT NOT NULL, -- code_complexity, test_coverage, breaking_change, security, dependency, scope
    description TEXT NOT NULL,
    severity REAL NOT NULL, -- 0-1
    mitigation TEXT,
    FOREIGN KEY (proposal_id) REFERENCES modification_proposals(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_risk_factors_proposal ON safety_risk_factors(proposal_id);

-- ============================================================================
-- Permission Requests
-- ============================================================================

CREATE TABLE IF NOT EXISTS permission_requests (
    id TEXT PRIMARY KEY,
    proposal_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending', -- pending, approved, rejected, conditional, expired
    safety_risk_level TEXT NOT NULL,
    approval_token TEXT,
    created_at INTEGER NOT NULL,
    resolved_at INTEGER,
    user_id TEXT,
    rejection_reason TEXT,
    conditions TEXT, -- JSON array of conditions for conditional approval
    FOREIGN KEY (proposal_id) REFERENCES modification_proposals(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_permissions_status ON permission_requests(status);
CREATE INDEX IF NOT EXISTS idx_permissions_proposal ON permission_requests(proposal_id);

-- ============================================================================
-- Review Comments
-- ============================================================================

CREATE TABLE IF NOT EXISTS review_comments (
    id TEXT PRIMARY KEY,
    proposal_id TEXT NOT NULL,
    comment_text TEXT NOT NULL,
    comment_type TEXT NOT NULL, -- concern, suggestion, approval, question
    file_ref TEXT,
    line_ref INTEGER,
    timestamp INTEGER NOT NULL,
    author TEXT NOT NULL,
    FOREIGN KEY (proposal_id) REFERENCES modification_proposals(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_review_comments_proposal ON review_comments(proposal_id);

-- ============================================================================
-- System Checkpoints
-- ============================================================================

CREATE TABLE IF NOT EXISTS system_checkpoints (
    id TEXT PRIMARY KEY,
    checkpoint_type TEXT NOT NULL, -- manual, auto, pre_modification, scheduled
    description TEXT,
    git_hash TEXT,
    created_at INTEGER NOT NULL,
    created_by TEXT NOT NULL,
    storage_location TEXT NOT NULL,
    size INTEGER NOT NULL,
    is_active INTEGER DEFAULT 1
);

CREATE INDEX IF NOT EXISTS idx_checkpoints_type ON system_checkpoints(checkpoint_type);
CREATE INDEX IF NOT EXISTS idx_checkpoints_created ON system_checkpoints(created_at DESC);

-- ============================================================================
-- Component Snapshots
-- ============================================================================

CREATE TABLE IF NOT EXISTS component_snapshots (
    id TEXT PRIMARY KEY,
    checkpoint_id TEXT NOT NULL,
    component_id TEXT NOT NULL,
    component_type TEXT NOT NULL, -- theia-extension, backend-worker, package
    version TEXT NOT NULL,
    git_hash TEXT NOT NULL,
    files TEXT NOT NULL, -- JSON array of file paths
    checksum TEXT NOT NULL,
    FOREIGN KEY (checkpoint_id) REFERENCES system_checkpoints(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_snapshots_checkpoint ON component_snapshots(checkpoint_id);
CREATE INDEX IF NOT EXISTS idx_snapshots_component ON component_snapshots(component_id);

-- ============================================================================
-- Modification Versions
-- ============================================================================

CREATE TABLE IF NOT EXISTS modification_versions (
    id TEXT PRIMARY KEY,
    proposal_id TEXT NOT NULL,
    version_increment TEXT NOT NULL, -- major, minor, patch
    previous_version TEXT NOT NULL,
    new_version TEXT NOT NULL,
    git_hash TEXT NOT NULL,
    applied_at INTEGER NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    FOREIGN KEY (proposal_id) REFERENCES modification_proposals(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_versions_proposal ON modification_versions(proposal_id);
CREATE INDEX IF NOT EXISTS idx_versions_active ON modification_versions(is_active);

-- ============================================================================
-- Rollback Points
-- ============================================================================

CREATE TABLE IF NOT EXISTS rollback_points (
    id TEXT PRIMARY KEY,
    proposal_id TEXT NOT NULL,
    git_hash TEXT,
    checkpoint_id TEXT,
    created_at INTEGER NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 0,
    description TEXT,
    files TEXT NOT NULL -- JSON array of rollback files
);

CREATE INDEX IF NOT EXISTS idx_rollback_proposal ON rollback_points(proposal_id);
CREATE INDEX IF NOT EXISTS idx_rollback_active ON rollback_points(is_active);

-- ============================================================================
-- Rollback Files
-- ============================================================================

CREATE TABLE IF NOT EXISTS rollback_files (
    id TEXT PRIMARY KEY,
    rollback_point_id TEXT NOT NULL,
    file_path TEXT NOT NULL,
    original_content TEXT NOT NULL,
    checksum TEXT NOT NULL,
    size INTEGER NOT NULL,
    FOREIGN KEY (rollback_point_id) REFERENCES rollback_points(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_rollback_files_point ON rollback_files(rollback_point_id);

-- ============================================================================
-- Reflection Results
-- ============================================================================

CREATE TABLE IF NOT EXISTS reflection_results (
    id TEXT PRIMARY KEY,
    reflection_type TEXT NOT NULL, -- session_summary, performance_analysis, error_analysis, code_review, capability_gap, pattern_learning
    context TEXT NOT NULL, -- session ID or context identifier
    entity_id TEXT NOT NULL,
    entity_type TEXT NOT NULL, -- agent, system, extension
    findings TEXT NOT NULL, -- JSON array of findings
    suggestions TEXT NOT NULL, -- JSON array of suggestions
    metrics TEXT, -- JSON of performance metrics
    created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_reflections_entity ON reflection_results(entity_id, entity_type);
CREATE INDEX IF NOT EXISTS idx_reflections_type ON reflection_results(reflection_type);
CREATE INDEX IF NOT EXISTS idx_reflections_created ON reflection_results(created_at DESC);

-- ============================================================================
-- Performance Snapshots
-- ============================================================================

CREATE TABLE IF NOT EXISTS performance_snapshots (
    id TEXT PRIMARY KEY,
    entity_id TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    timestamp INTEGER NOT NULL,
    success_rate REAL NOT NULL,
    avg_response_time INTEGER NOT NULL,
    error_count INTEGER NOT NULL,
    user_score REAL,
    resources_used TEXT NOT NULL, -- JSON of resources used
    FOREIGN KEY (entity_id) REFERENCES reflection_results(context) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_performance_entity ON performance_snapshots(entity_id);
CREATE INDEX IF NOT EXISTS idx_performance_timestamp ON performance_snapshots(timestamp DESC);

-- ============================================================================
-- Error Patterns
-- ============================================================================

CREATE TABLE IF NOT EXISTS error_patterns (
    id TEXT PRIMARY KEY,
    entity_id TEXT NOT NULL,
    pattern_type TEXT NOT NULL,
    frequency INTEGER NOT NULL DEFAULT 1,
    examples TEXT NOT NULL, -- JSON array of examples
    last_occurrence INTEGER NOT NULL,
    severity TEXT NOT NULL, -- low, medium, high
    UNIQUE(entity_id, pattern_type)
);

CREATE INDEX IF NOT EXISTS idx_error_patterns_entity ON error_patterns(entity_id);

-- ============================================================================
-- Success Patterns
-- ============================================================================

CREATE TABLE IF NOT EXISTS success_patterns (
    id TEXT PRIMARY KEY,
    entity_id TEXT NOT NULL,
    description TEXT NOT NULL,
    success_rate REAL NOT NULL,
    usage_count INTEGER NOT NULL DEFAULT 1,
    context TEXT NOT NULL, -- JSON array of contexts where pattern works
    UNIQUE(entity_id, description)
);

CREATE INDEX IF NOT EXISTS idx_success_patterns_entity ON success_patterns(entity_id);

-- ============================================================================
-- Test Results
-- ============================================================================

CREATE TABLE IF NOT EXISTS test_results (
    id TEXT PRIMARY KEY,
    proposal_id TEXT NOT NULL,
    test_name TEXT NOT NULL,
    passed INTEGER NOT NULL,
    duration INTEGER NOT NULL,
    output TEXT,
    created_at INTEGER NOT NULL,
    FOREIGN KEY (proposal_id) REFERENCES modification_proposals(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_test_results_proposal ON test_results(proposal_id);

-- ============================================================================
-- Statistics and Analytics
-- ============================================================================

CREATE TABLE IF NOT EXISTS self_modification_stats (
    id TEXT PRIMARY KEY,
    stat_date TEXT NOT NULL UNIQUE, -- YYYY-MM-DD
    proposals_created INTEGER DEFAULT 0,
    proposals_approved INTEGER DEFAULT 0,
    proposals_rejected INTEGER DEFAULT 0,
    proposals_applied INTEGER DEFAULT 0,
    proposals_rolled_back INTEGER DEFAULT 0,
    checkpoints_created INTEGER DEFAULT 0,
    rollbacks_performed INTEGER DEFAULT 0,
    reflections_performed INTEGER DEFAULT 0,
    avg_approval_time INTEGER, -- milliseconds
    high_risk_changes INTEGER DEFAULT 0,
    auto_approved INTEGER DEFAULT 0
);

-- ============================================================================
-- Seed initial stats
-- ============================================================================

INSERT OR IGNORE INTO self_modification_stats (id, stat_date)
VALUES ('initial', '2024-01-01');

-- ═══════════════════════════════════════════════════════════════════════════════
-- End of Schema
-- ═══════════════════════════════════════════════════════════════════════════════
