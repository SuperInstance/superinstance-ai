-- ═══════════════════════════════════════════════════════════════════════════
-- LangGraph Worker Schema
-- ═══════════════════════════════════════════════════════════════════════════
--
-- This schema defines the data structures for the LangGraph workflow engine,
-- which handles complex stateful multi-agent workflows.
--
-- DESIGN NOTES:
--
-- 1. Workflow Definitions:
--    - Stores workflow graphs with nodes and edges
--    - JSON for flexible node/edge definitions
--    - Version tracking for workflow evolution
--
-- 2. Workflow Executions:
--    - Tracks each workflow execution instance
--    - Stores current state and history
--    - Progress tracking and error handling
--
-- 3. Execution Steps:
--    - Detailed history of each step
--    - Performance metrics per node
--
-- 4. Workflow Templates:
--    - Pre-built workflow templates
--    - Category-based organization
--
-- ═══════════════════════════════════════════════════════════════════════════

-- ═══════════════════════════════════════════════════════════════════════════
-- Workflow Definitions Table
-- ═══════════════════════════════════════════════════════════════════════════
--
-- Stores workflow graph definitions.

CREATE TABLE IF NOT EXISTS workflow_definitions (
  -- Primary key: UUID
  id TEXT PRIMARY KEY,

  -- Basic info
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  version TEXT NOT NULL DEFAULT '1.0.0',

  -- Learning phase
  phase TEXT NOT NULL CHECK(phase IN ('cognitive-mill', 'intelligence-ranch', 'sitka-sound', 'digital-twins')),

  -- Graph structure (JSON)
  nodes TEXT NOT NULL,          -- JSON array of WorkflowNode
  start_node_id TEXT NOT NULL,
  end_node_id TEXT,

  -- Metadata (JSON)
  metadata TEXT,                -- WorkflowMetadata

  -- Timestamps
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- ═══════════════════════════════════════════════════════════════════════════
-- Workflow Executions Table
-- ═══════════════════════════════════════════════════════════════════════════
--
-- Tracks individual workflow execution instances.

CREATE TABLE IF NOT EXISTS workflow_executions (
  -- Primary key: UUID
  id TEXT PRIMARY KEY,

  -- References
  workflow_id TEXT NOT NULL,
  student_id TEXT NOT NULL,

  -- Execution status
  status TEXT NOT NULL CHECK(status IN ('pending', 'running', 'paused', 'completed', 'failed', 'cancelled')),

  -- Current position
  current_node_id TEXT,

  -- Progress tracking
  completed_nodes TEXT NOT NULL DEFAULT '[]',  -- JSON array of node IDs
  progress REAL NOT NULL DEFAULT 0,

  -- State (JSON)
  state TEXT NOT NULL,          -- WorkflowState

  -- History (JSON)
  history TEXT NOT NULL DEFAULT '[]',  -- JSON array of ExecutionStep

  -- Error info (JSON)
  error TEXT,                   -- ExecutionError

  -- Timing
  started_at INTEGER NOT NULL,
  completed_at INTEGER,
  estimated_completion_at INTEGER,

  -- Foreign key
  FOREIGN KEY (workflow_id) REFERENCES workflow_definitions(id) ON DELETE CASCADE
);

-- ═══════════════════════════════════════════════════════════════════════════
-- Execution Steps Table
-- ═══════════════════════════════════════════════════════════════════════════
--
-- Detailed step-by-step execution history.

CREATE TABLE IF NOT EXISTS execution_steps (
  -- Primary key
  id TEXT PRIMARY KEY,

  -- References
  execution_id TEXT NOT NULL,
  node_id TEXT NOT NULL,

  -- Step info
  step_number INTEGER NOT NULL,
  node_type TEXT NOT NULL,

  -- Timing
  timestamp INTEGER NOT NULL,
  duration_ms INTEGER NOT NULL,

  -- State snapshots (JSON)
  input_state TEXT,
  output_state TEXT,

  -- Result
  success BOOLEAN NOT NULL,
  error TEXT,

  -- Performance metrics (JSON)
  metrics TEXT,                 -- {tokenUsage, costEstimate, etc}

  -- Foreign key
  FOREIGN KEY (execution_id) REFERENCES workflow_executions(id) ON DELETE CASCADE
);

-- ═══════════════════════════════════════════════════════════════════════════
-- Workflow Templates Table
-- ═══════════════════════════════════════════════════════════════════════════
--
-- Pre-built workflow templates for common patterns.

CREATE TABLE IF NOT EXISTS workflow_templates (
  -- Primary key
  id TEXT PRIMARY KEY,

  -- Template info
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,

  -- Learning phase
  phase TEXT NOT NULL,

  -- Template structure (references workflow_definitions)
  workflow_id TEXT NOT NULL,

  -- Template parameters (JSON schema)
  parameters TEXT,              -- JSON schema for template parameters

  -- Usage stats
  usage_count INTEGER NOT NULL DEFAULT 0,

  -- Metadata
  is_builtin BOOLEAN NOT NULL DEFAULT 0,
  tags TEXT,                     -- JSON array of tags

  -- Timestamps
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,

  -- Foreign key
  FOREIGN KEY (workflow_id) REFERENCES workflow_definitions(id) ON DELETE CASCADE
);

-- ═══════════════════════════════════════════════════════════════════════════
-- Node Performance Metrics Table
-- ═══════════════════════════════════════════════════════════════════════════
--
-- Aggregated performance metrics per node type.

CREATE TABLE IF NOT EXISTS node_performance_metrics (
  -- Composite key
  node_type TEXT NOT NULL,
  agent_type TEXT,
  phase TEXT NOT NULL,

  -- Execution stats
  total_executions INTEGER NOT NULL DEFAULT 0,
  successful_executions INTEGER NOT NULL DEFAULT 0,
  failed_executions INTEGER NOT NULL DEFAULT 0,

  -- Performance
  avg_duration_ms REAL,
  min_duration_ms INTEGER,
  max_duration_ms INTEGER,

  -- Cost
  total_cost REAL NOT NULL DEFAULT 0,
  avg_cost REAL,

  -- Token usage
  total_tokens INTEGER NOT NULL DEFAULT 0,
  avg_tokens REAL,

  -- Last updated
  updated_at INTEGER NOT NULL,

  -- Primary key
  PRIMARY KEY (node_type, agent_type, phase)
);

-- ═══════════════════════════════════════════════════════════════════════════
-- Indexes
-- ═══════════════════════════════════════════════════════════════════════════

-- Workflow definitions indexes
CREATE INDEX IF NOT EXISTS idx_workflow_definitions_phase
  ON workflow_definitions(phase);

CREATE INDEX IF NOT EXISTS idx_workflow_definitions_name
  ON workflow_definitions(name);

-- Workflow executions indexes
CREATE INDEX IF NOT EXISTS idx_workflow_executions_workflow_id
  ON workflow_executions(workflow_id);

CREATE INDEX IF NOT EXISTS idx_workflow_executions_student_id
  ON workflow_executions(student_id);

CREATE INDEX IF NOT EXISTS idx_workflow_executions_status
  ON workflow_executions(status);

CREATE INDEX IF NOT EXISTS idx_workflow_executions_started_at
  ON workflow_executions(started_at DESC);

-- Composite index for student's active executions
CREATE INDEX IF NOT EXISTS idx_workflow_executions_student_status
  ON workflow_executions(student_id, status);

-- Execution steps indexes
CREATE INDEX IF NOT EXISTS idx_execution_steps_execution_id
  ON execution_steps(execution_id);

CREATE INDEX IF NOT EXISTS idx_execution_steps_step_number
  ON execution_steps(execution_id, step_number);

-- Workflow templates indexes
CREATE INDEX IF NOT EXISTS idx_workflow_templates_category
  ON workflow_templates(category);

CREATE INDEX IF NOT EXISTS idx_workflow_templates_phase
  ON workflow_templates(phase);

CREATE INDEX IF NOT EXISTS idx_workflow_templates_usage_count
  ON workflow_templates(usage_count DESC);

-- Node performance indexes
CREATE INDEX IF NOT EXISTS idx_node_performance_metrics_node_type
  ON node_performance_metrics(node_type);

CREATE INDEX IF NOT EXISTS idx_node_performance_metrics_phase
  ON node_performance_metrics(phase);

-- ═══════════════════════════════════════════════════════════════════════════
-- Example Queries
-- ═══════════════════════════════════════════════════════════════════════════
--
-- Get student's active executions:
--   SELECT * FROM workflow_executions
--   WHERE student_id = ? AND status IN ('running', 'paused')
--   ORDER BY started_at DESC;
--
-- Get workflow execution history:
--   SELECT * FROM execution_steps
--   WHERE execution_id = ?
--   ORDER BY step_number;
--
-- Get average node performance:
--   SELECT node_type, agent_type,
--     avg_duration_ms, avg_cost, successful_executions, total_executions
--   FROM node_performance_metrics
--   WHERE phase = ?
--   ORDER BY total_executions DESC;
--
-- Get popular templates:
--   SELECT * FROM workflow_templates
--   WHERE phase = ?
--   ORDER BY usage_count DESC
--   LIMIT 10;
--
-- ═══════════════════════════════════════════════════════════════════════════
