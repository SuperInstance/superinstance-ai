-- SuperInstance.AI - Tracing System D1 Database Schema
-- Cloudflare D1 (SQLite) database for AI coding traceability

-- ============================================================================
-- Traces Table
-- ============================================================================

-- Main table for storing AI action traces
CREATE TABLE IF NOT EXISTS traces (
  -- Primary identifiers
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  project_id TEXT,
  user_id TEXT,

  -- Action details
  action_type TEXT NOT NULL CHECK(action_type IN (
    'file_read', 'file_write', 'file_edit', 'file_delete',
    'directory_create', 'directory_delete',
    'command_execute', 'search', 'context_load',
    'agent_spawn', 'agent_message', 'tool_call',
    'batch_operation', 'rollback', 'export'
  )),
  agent_type TEXT NOT NULL CHECK(agent_type IN (
    'openhands', 'cursor', 'claude', 'gpt', 'custom_agent', 'user', 'system'
  )),
  status TEXT NOT NULL DEFAULT 'completed' CHECK(status IN (
    'pending', 'in_progress', 'completed', 'failed', 'rolled_back'
  )),
  description TEXT NOT NULL,

  -- File/command details
  file_path TEXT,
  command TEXT,
  working_directory TEXT,

  -- State tracking
  before_state TEXT,
  after_state TEXT,
  diff TEXT,
  state_size INTEGER,

  -- Large state storage references (KV)
  before_state_ref TEXT,
  after_state_ref TEXT,

  -- Metadata
  metadata TEXT, -- JSON: TraceMetadata
  parent_trace_id TEXT,
  related_trace_ids TEXT, -- JSON array
  tags TEXT, -- JSON array

  -- Timing
  started_at INTEGER NOT NULL,
  completed_at INTEGER,
  duration_ms INTEGER,

  -- Error tracking
  error TEXT,
  error_stack TEXT,

  -- Vector search
  embedding_id TEXT,

  -- Rollback support
  can_rollback INTEGER NOT NULL DEFAULT 0, -- BOOLEAN (0/1)
  rollback_trace_id TEXT,

  -- Timestamps
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Indexes for common queries
CREATE INDEX IF NOT EXISTS idx_traces_session_id ON traces(session_id);
CREATE INDEX IF NOT EXISTS idx_traces_project_id ON traces(project_id);
CREATE INDEX IF NOT EXISTS idx_traces_user_id ON traces(user_id);
CREATE INDEX IF NOT EXISTS idx_traces_action_type ON traces(action_type);
CREATE INDEX IF NOT EXISTS idx_traces_agent_type ON traces(agent_type);
CREATE INDEX IF NOT EXISTS idx_traces_status ON traces(status);
CREATE INDEX IF NOT EXISTS idx_traces_file_path ON traces(file_path);
CREATE INDEX IF NOT EXISTS idx_traces_started_at ON traces(started_at DESC);
CREATE INDEX IF NOT EXISTS idx_traces_parent_trace_id ON traces(parent_trace_id);

-- Composite index for session-time queries
CREATE INDEX IF NOT EXISTS idx_traces_session_time ON traces(session_id, started_at DESC);

-- Composite index for file-time queries (rollback history)
CREATE INDEX IF NOT EXISTS idx_traces_file_time ON traces(file_path, started_at DESC);

-- Full-text search on description (if supported)
-- CREATE VIRTUAL TABLE IF NOT EXISTS traces_fts USING fts5(description, content=traces);

-- ============================================================================
-- Sessions Table
-- ============================================================================

-- Sessions group related traces together
CREATE TABLE IF NOT EXISTS sessions (
  -- Primary identifiers
  id TEXT PRIMARY KEY,
  project_id TEXT,
  user_id TEXT,

  -- Session details
  name TEXT,
  description TEXT,
  initial_prompt TEXT,

  -- Session state
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'completed', 'aborted')),
  working_directory TEXT,
  git_branch TEXT,
  git_commit_start TEXT,
  git_commit_end TEXT,

  -- Statistics (aggregated)
  total_traces INTEGER NOT NULL DEFAULT 0,
  duration_ms INTEGER,
  total_tokens INTEGER,
  total_cost REAL,

  -- Timestamps
  started_at INTEGER NOT NULL,
  ended_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Session indexes
CREATE INDEX IF NOT EXISTS idx_sessions_project_id ON sessions(project_id);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_status ON sessions(status);
CREATE INDEX IF NOT EXISTS idx_sessions_started_at ON sessions(started_at DESC);

-- ============================================================================
-- Rollback Operations Table
-- ============================================================================

-- Track all rollback operations
CREATE TABLE IF NOT EXISTS rollback_operations (
  -- Primary identifier
  id TEXT PRIMARY KEY,

  -- References
  trace_id TEXT NOT NULL,
  session_id TEXT NOT NULL,
  user_id TEXT,

  -- Rollback details
  file_path TEXT NOT NULL,
  restore_state TEXT NOT NULL,
  reason TEXT,

  -- Result
  success INTEGER NOT NULL DEFAULT 0, -- BOOLEAN (0/1)
  error TEXT,
  new_trace_id TEXT,

  -- Timestamps
  created_at INTEGER NOT NULL,
  completed_at INTEGER
);

-- Rollback indexes
CREATE INDEX IF NOT EXISTS idx_rollback_trace_id ON rollback_operations(trace_id);
CREATE INDEX IF NOT EXISTS idx_rollback_session_id ON rollback_operations(session_id);
CREATE INDEX IF NOT EXISTS idx_rollback_created_at ON rollback_operations(created_at DESC);

-- ============================================================================
-- Analytics Snapshots Table
-- ============================================================================

-- Periodic snapshots for analytics aggregation
CREATE TABLE IF NOT EXISTS analytics_snapshots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,

  -- Time bucket
  snapshot_time INTEGER NOT NULL,
  granularity TEXT NOT NULL CHECK(granularity IN ('hour', 'day', 'week', 'month')),

  -- Counts
  total_traces INTEGER NOT NULL DEFAULT 0,
  unique_sessions INTEGER NOT NULL DEFAULT 0,
  unique_files INTEGER NOT NULL DEFAULT 0,

  -- By action type
  file_reads INTEGER NOT NULL DEFAULT 0,
  file_writes INTEGER NOT NULL DEFAULT 0,
  file_edits INTEGER NOT NULL DEFAULT 0,
  file_deletes INTEGER NOT NULL DEFAULT 0,
  command_executes INTEGER NOT NULL DEFAULT 0,
  searches INTEGER NOT NULL DEFAULT 0,
  agent_spawns INTEGER NOT NULL DEFAULT 0,
  tool_calls INTEGER NOT NULL DEFAULT 0,

  -- By status
  completed_traces INTEGER NOT NULL DEFAULT 0,
  failed_traces INTEGER NOT NULL DEFAULT 0,
  rolled_back_traces INTEGER NOT NULL DEFAULT 0,

  -- Timing
  avg_duration_ms REAL,
  total_duration_ms INTEGER NOT NULL DEFAULT 0,

  -- Errors
  error_count INTEGER NOT NULL DEFAULT 0,
  error_rate REAL,

  -- Rollbacks
  rollback_count INTEGER NOT NULL DEFAULT 0,

  -- Resource usage
  total_state_bytes INTEGER NOT NULL DEFAULT 0,
  avg_state_bytes REAL,

  -- Scope
  project_id TEXT,
  session_id TEXT,

  -- Timestamp
  created_at INTEGER NOT NULL
);

-- Analytics indexes
CREATE INDEX IF NOT EXISTS idx_analytics_snapshot_time ON analytics_snapshots(snapshot_time DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_granularity ON analytics_snapshots(granularity);
CREATE INDEX IF NOT EXISTS idx_analytics_project_id ON analytics_snapshots(project_id);

-- Unique constraint to prevent duplicate snapshots
CREATE UNIQUE INDEX IF NOT EXISTS idx_analytics_unique_snapshot
  ON analytics_snapshots(snapshot_time, granularity, project_id, session_id);

-- ============================================================================
-- Triggers
-- ============================================================================

-- Update traces updated_at timestamp
CREATE TRIGGER IF NOT EXISTS update_traces_timestamp
AFTER UPDATE ON traces
BEGIN
  UPDATE traces SET updated_at = strftime('%s', 'submod') * 1000 WHERE id = NEW.id;
END;

-- Update sessions updated_at timestamp
CREATE TRIGGER IF NOT EXISTS update_sessions_timestamp
AFTER UPDATE ON sessions
BEGIN
  UPDATE sessions SET updated_at = strftime('%s', 'submod') * 1000 WHERE id = NEW.id;
END;

-- Increment session trace count when a trace is created
CREATE TRIGGER IF NOT EXISTS increment_session_traces
AFTER INSERT ON traces
BEGIN
  UPDATE sessions
  SET total_traces = total_traces + 1,
      updated_at = strftime('%s', 'submod') * 1000
  WHERE id = NEW.session_id;
END;

-- Decrement session trace count when a trace is deleted
CREATE TRIGGER IF NOT EXISTS decrement_session_traces
AFTER DELETE ON traces
BEGIN
  UPDATE sessions
  SET total_traces = total_traces - 1,
      updated_at = strftime('%s', 'submod') * 1000
  WHERE id = OLD.session_id;
END;

-- ============================================================================
-- Views
-- ============================================================================

-- View for trace summary (without large state fields)
CREATE VIEW IF NOT EXISTS trace_summaries AS
SELECT
  id,
  session_id,
  project_id,
  user_id,
  action_type,
  agent_type,
  status,
  description,
  file_path,
  command,
  working_directory,
  state_size,
  metadata,
  parent_trace_id,
  tags,
  started_at,
  completed_at,
  duration_ms,
  error,
  can_rollback,
  created_at
FROM traces;

-- View for session summary with latest activity
CREATE VIEW IF NOT EXISTS session_summaries AS
SELECT
  s.id,
  s.project_id,
  s.user_id,
  s.name,
  s.description,
  s.status,
  s.working_directory,
  s.total_traces,
  s.started_at,
  s.ended_at,
  s.updated_at,
  -- Latest trace timestamp
  (SELECT MAX(t.started_at) FROM traces t WHERE t.session_id = s.id) as last_activity_at,
  -- Latest action type
  (SELECT t.action_type FROM traces t WHERE t.session_id = s.id ORDER BY t.started_at DESC LIMIT 1) as last_action_type
FROM sessions s;

-- View for file modification history
CREATE VIEW IF NOT EXISTS file_history AS
SELECT
  file_path,
  session_id,
  project_id,
  action_type,
  agent_type,
  status,
  description,
  started_at,
  state_size,
  can_rollback
FROM traces
WHERE file_path IS NOT NULL
ORDER BY file_path, started_at DESC;

-- View for error summary
CREATE VIEW IF NOT EXISTS error_summary AS
SELECT
  session_id,
  project_id,
  action_type,
  agent_type,
  error,
  COUNT(*) as error_count,
  MAX(started_at) as last_error_at
FROM traces
WHERE status = 'failed' AND error IS NOT NULL
GROUP BY session_id, project_id, action_type, agent_type, error
ORDER BY error_count DESC;

-- ============================================================================
-- Sample Data (Optional - for development)
-- ============================================================================

-- Uncomment for development testing
/*
INSERT INTO sessions (id, project_id, user_id, name, status, working_directory, started_at, created_at, updated_at)
VALUES
  ('session_dev_001', 'project_demo', 'user_001', 'Development Session', 'active', '/workspace', 1704067200000, 1704067200000, 1704067200000);

INSERT INTO traces (id, session_id, project_id, user_id, action_type, agent_type, status, description, file_path, started_at, completed_at, duration_ms, can_rollback, created_at, updated_at)
VALUES
  ('trace_dev_001', 'session_dev_001', 'project_demo', 'user_001', 'file_read', 'claude', 'completed', 'Read package.json', '/workspace/package.json', 1704067200000, 1704067200100, 100, 0, 1704067200000, 1704067200000),
  ('trace_dev_002', 'session_dev_001', 'project_demo', 'user_001', 'file_edit', 'claude', 'completed', 'Update dependencies', '/workspace/package.json', 1704067201000, 1704067201500, 500, 1, 1704067201000, 1704067201000);
*/

-- ============================================================================
-- Migration Notes
-- ============================================================================

-- To apply this schema to a D1 database:
-- 1. Create the database: wrangler d1 create tracing-db
-- 2. Apply the schema: wrangler d1 execute tracing-db --file=schema.sql --local
-- 3. For production: wrangler d1 execute tracing-db --file=schema.sql

-- To check the schema was applied:
-- wrangler d1 execute tracing-db --command="SELECT name FROM sqlite_master WHERE type='table';" --local
