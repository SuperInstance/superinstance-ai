-- ============================================================================
-- Smart Scheduler Worker - D1 Database Schema
-- ============================================================================
--
-- This schema defines the database structure for the Smart Scheduler Worker,
-- which handles intelligent task routing and batch processing for cost optimization.
--
-- Tables:
--   - tasks: Individual task queue and tracking
--   - batches: Batch aggregation and execution tracking
--   - task_queue: Pending tasks awaiting batch formation
--   - device_cache: Cached device capability information
--   - cost_cache: Cached cost estimates
--   - execution_history: Historical execution data for analytics
--
-- @module schema
-- @version 1.0.0
-- ============================================================================

-- ============================================================================
-- Tasks Table
-- ============================================================================
-- Tracks individual tasks through their lifecycle from creation to completion.

CREATE TABLE IF NOT EXISTS tasks (
  -- Primary key
  id TEXT PRIMARY KEY,

  -- Batch association (nullable for unbatched tasks)
  batch_id TEXT,

  -- Student association for cost tracking
  student_id TEXT NOT NULL DEFAULT '',

  -- Task definition
  type TEXT NOT NULL,                    -- Task type (chat, embed, classify, etc.)
  data TEXT NOT NULL,                    -- JSON-encoded task data
  priority TEXT NOT NULL DEFAULT 'batch', -- Priority level (immediate, batch, economy)

  -- Execution metadata
  execution_location TEXT,                -- Where task was executed (local, worker, gpu)
  provider_used TEXT,                     -- AI provider used (openai, anthropic, etc.)
  model_used TEXT,                        -- Model used (gpt-4, claude-opus, etc.)

  -- Status tracking
  status TEXT NOT NULL DEFAULT 'pending', -- Task status (pending, processing, completed, failed, cancelled)

  -- Results
  result TEXT,                           -- JSON-encoded result (if successful)
  error TEXT,                            -- Error message (if failed)

  -- Cost tracking
  estimated_cost REAL NOT NULL DEFAULT 0,
  actual_cost REAL NOT NULL DEFAULT 0,

  -- Token usage
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,

  -- Performance metrics
  latency_ms INTEGER,                    -- Actual execution time

  -- Timestamps
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  started_at TEXT,
  completed_at TEXT,

  -- Retry tracking
  retry_count INTEGER NOT NULL DEFAULT 0,
  max_retries INTEGER NOT NULL DEFAULT 3,

  -- Foreign keys
  FOREIGN KEY (batch_id) REFERENCES batches(id) ON DELETE SET NULL
);

-- Indexes for common queries
CREATE INDEX IF NOT EXISTS idx_tasks_batch_id ON tasks(batch_id);
CREATE INDEX IF NOT EXISTS idx_tasks_student_id ON tasks(student_id);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
CREATE INDEX IF NOT EXISTS idx_tasks_type ON tasks(type);
CREATE INDEX IF NOT EXISTS idx_tasks_priority ON tasks(priority);
CREATE INDEX IF NOT EXISTS idx_tasks_created_at ON tasks(created_at);
CREATE INDEX IF NOT EXISTS idx_tasks_student_status ON tasks(student_id, status);

-- ============================================================================
-- Batches Table
-- ============================================================================
-- Tracks batch creation and execution for cost optimization.

CREATE TABLE IF NOT EXISTS batches (
  -- Primary key
  id TEXT PRIMARY KEY,

  -- Batch composition
  task_count INTEGER NOT NULL,           -- Number of tasks in batch
  task_types TEXT,                       -- Comma-separated list of task types

  -- Execution configuration
  priority TEXT NOT NULL,                -- Priority level (realtime, batch, economy)
  worker_type TEXT NOT NULL,             -- Worker type (cpu, gpu, hybrid)

  -- Estimates
  estimated_cost REAL NOT NULL DEFAULT 0,
  estimated_time INTEGER NOT NULL DEFAULT 0, -- Estimated time in ms

  -- Actuals (populated after completion)
  actual_cost REAL NOT NULL DEFAULT 0,
  actual_time INTEGER,                   -- Actual execution time in ms

  -- Cost savings tracking
  individual_cost_sum REAL NOT NULL DEFAULT 0, -- Sum of individual task costs
  cost_savings REAL NOT NULL DEFAULT 0,        -- Actual amount saved
  cost_savings_percentage REAL,                -- Percentage saved

  -- Status tracking
  status TEXT NOT NULL DEFAULT 'pending', -- pending, processing, completed, failed, cancelled

  -- Timestamps
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  started_at TEXT,
  completed_at TEXT,

  -- Execution metadata
  provider_used TEXT,
  strategy_used TEXT                     -- Batching strategy used
);

-- Indexes for batch queries
CREATE INDEX IF NOT EXISTS idx_batches_status ON batches(status);
CREATE INDEX IF NOT EXISTS idx_batches_priority ON batches(priority);
CREATE INDEX IF NOT EXISTS idx_batches_created_at ON batches(created_at);
CREATE INDEX IF NOT EXISTS idx_batches_worker_type ON batches(worker_type);

-- ============================================================================
-- Task Queue Table
-- ============================================================================
-- Holds tasks waiting to be aggregated into batches.

CREATE TABLE IF NOT EXISTS task_queue (
  -- Primary key
  id TEXT PRIMARY KEY,

  -- Task reference
  task_id TEXT NOT NULL UNIQUE,
  task_type TEXT NOT NULL,

  -- Queue metadata
  strategy TEXT NOT NULL,                -- Batching strategy
  priority TEXT NOT NULL DEFAULT 'batch',

  -- Estimates
  estimated_cost REAL NOT NULL DEFAULT 0,

  -- Queue timing
  queued_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT,                       -- When the task expires from queue

  -- Metadata
  student_id TEXT NOT NULL DEFAULT '',
  attempt_count INTEGER NOT NULL DEFAULT 0,

  -- Task data (for reconstruction)
  data TEXT NOT NULL                     -- JSON-encoded task data
);

-- Indexes for queue management
CREATE INDEX IF NOT EXISTS idx_task_queue_strategy ON task_queue(strategy);
CREATE INDEX IF NOT EXISTS idx_task_queue_priority ON task_queue(priority);
CREATE INDEX IF NOT EXISTS idx_task_queue_queued_at ON task_queue(queued_at);
CREATE INDEX IF NOT EXISTS idx_task_queue_expires_at ON task_queue(expires_at);
CREATE INDEX IF NOT EXISTS idx_task_queue_student_id ON task_queue(student_id);

-- ============================================================================
-- Device Cache Table
-- ============================================================================
-- Caches detected device capabilities for faster routing decisions.

CREATE TABLE IF NOT EXISTS device_cache (
  -- Primary key
  id TEXT PRIMARY KEY,

  -- Device identification
  device_fingerprint TEXT NOT NULL UNIQUE, -- Hash of device characteristics
  user_agent TEXT,

  -- Detected capabilities
  device_type TEXT NOT NULL,             -- mobile, tablet, desktop, unknown
  has_gpu INTEGER NOT NULL DEFAULT 0,    -- Boolean stored as integer
  memory_gb REAL NOT NULL DEFAULT 0,
  cpu_cores INTEGER NOT NULL DEFAULT 0,
  browser TEXT NOT NULL,
  platform TEXT NOT NULL,

  -- Computed metrics
  compute_units REAL NOT NULL DEFAULT 0,
  capability_score REAL NOT NULL DEFAULT 0,
  has_spare_capacity INTEGER NOT NULL DEFAULT 0,

  -- Features (stored as JSON)
  features TEXT,                         -- JSON-encoded feature flags

  -- Cache metadata
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_seen_at TEXT NOT NULL DEFAULT (datetime('now')),
  access_count INTEGER NOT NULL DEFAULT 1,
  ttl_seconds INTEGER NOT NULL DEFAULT 3600
);

-- Indexes for device lookups
CREATE INDEX IF NOT EXISTS idx_device_cache_fingerprint ON device_cache(device_fingerprint);
CREATE INDEX IF NOT EXISTS idx_device_cache_device_type ON device_cache(device_type);
CREATE INDEX IF NOT EXISTS idx_device_cache_capability_score ON device_cache(capability_score);

-- ============================================================================
-- Cost Cache Table
-- ============================================================================
-- Caches cost estimates to avoid repeated calculations.

CREATE TABLE IF NOT EXISTS cost_cache (
  -- Primary key
  id TEXT PRIMARY KEY,

  -- Cache key (hash of task type + data signature)
  cache_key TEXT NOT NULL UNIQUE,

  -- Task signature
  task_type TEXT NOT NULL,
  data_signature TEXT NOT NULL,          -- Hash of task data

  -- Cached estimates
  estimated_cost REAL NOT NULL DEFAULT 0,
  estimated_tokens INTEGER NOT NULL DEFAULT 0,

  -- Provider recommendations
  cheapest_provider TEXT,
  fastest_provider TEXT,
  recommended_provider TEXT,

  -- Escalation level
  escalation_level TEXT NOT NULL,        -- bot, brain, human

  -- Cache metadata
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT NOT NULL,              -- When this cache entry expires
  hit_count INTEGER NOT NULL DEFAULT 0
);

-- Indexes for cost lookups
CREATE INDEX IF NOT EXISTS idx_cost_cache_key ON cost_cache(cache_key);
CREATE INDEX IF NOT EXISTS idx_cost_cache_task_type ON cost_cache(task_type);
CREATE INDEX IF NOT EXISTS idx_cost_cache_expires_at ON cost_cache(expires_at);

-- ============================================================================
-- Execution History Table
-- ============================================================================
-- Stores historical execution data for analytics and cost optimization.

CREATE TABLE IF NOT EXISTS execution_history (
  -- Primary key
  id TEXT PRIMARY KEY,

  -- Task reference
  task_id TEXT NOT NULL,
  batch_id TEXT,

  -- Execution details
  task_type TEXT NOT NULL,
  provider_used TEXT NOT NULL,
  model_used TEXT,

  -- Routing decision
  execution_location TEXT NOT NULL,
  escalation_level TEXT NOT NULL,
  was_batched INTEGER NOT NULL DEFAULT 0,

  -- Cost data
  estimated_cost REAL NOT NULL DEFAULT 0,
  actual_cost REAL NOT NULL DEFAULT 0,
  cost_variance REAL,                    -- Difference from estimate

  -- Performance data
  estimated_latency INTEGER NOT NULL DEFAULT 0,
  actual_latency INTEGER NOT NULL DEFAULT 0,
  latency_variance INTEGER,              -- Difference from estimate

  -- Token usage
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,

  -- Success tracking
  was_successful INTEGER NOT NULL DEFAULT 1,
  error_category TEXT,                   -- For failed tasks

  -- Device info
  device_type TEXT,
  student_id TEXT NOT NULL DEFAULT '',

  -- Timestamps
  executed_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Indexes for analytics queries
CREATE INDEX IF NOT EXISTS idx_execution_history_task_type ON execution_history(task_type);
CREATE INDEX IF NOT EXISTS idx_execution_history_provider ON execution_history(provider_used);
CREATE INDEX IF NOT EXISTS idx_execution_history_location ON execution_history(execution_location);
CREATE INDEX IF NOT EXISTS idx_execution_history_executed_at ON execution_history(executed_at);
CREATE INDEX IF NOT EXISTS idx_execution_history_student_id ON execution_history(student_id);
CREATE INDEX IF NOT EXISTS idx_execution_history_batch_id ON execution_history(batch_id);

-- ============================================================================
-- Analytics Summary Views
-- ============================================================================

-- Daily cost summary per student
CREATE VIEW IF NOT EXISTS daily_student_costs AS
SELECT
  student_id,
  date(executed_at) as cost_date,
  COUNT(*) as task_count,
  SUM(actual_cost) as total_cost,
  SUM(input_tokens + output_tokens) as total_tokens,
  AVG(actual_latency) as avg_latency_ms,
  SUM(CASE WHEN was_batched THEN 1 ELSE 0 END) as batched_tasks
FROM execution_history
WHERE was_successful = 1
GROUP BY student_id, date(executed_at)
ORDER BY cost_date DESC;

-- Provider performance summary
CREATE VIEW IF NOT EXISTS provider_performance AS
SELECT
  provider_used,
  task_type,
  COUNT(*) as execution_count,
  AVG(actual_cost) as avg_cost,
  AVG(actual_latency) as avg_latency_ms,
  SUM(CASE WHEN was_successful THEN 1 ELSE 0 END) * 100.0 / COUNT(*) as success_rate,
  SUM(actual_cost) as total_spend
FROM execution_history
GROUP BY provider_used, task_type
ORDER BY total_spend DESC;

-- Batch efficiency summary
CREATE VIEW IF NOT EXISTS batch_efficiency AS
SELECT
  DATE(created_at) as batch_date,
  COUNT(*) as batch_count,
  SUM(task_count) as total_tasks,
  AVG(cost_savings_percentage) as avg_savings_pct,
  SUM(cost_savings) as total_savings,
  AVG(actual_time) as avg_execution_time_ms
FROM batches
WHERE status = 'completed'
GROUP BY DATE(created_at)
ORDER BY batch_date DESC;

-- Execution location distribution
CREATE VIEW IF NOT EXISTS location_distribution AS
SELECT
  execution_location,
  task_type,
  COUNT(*) as execution_count,
  SUM(actual_cost) as total_cost,
  AVG(actual_cost) as avg_cost_per_task
FROM execution_history
WHERE was_successful = 1
GROUP BY execution_location, task_type
ORDER BY execution_location, total_cost DESC;

-- ============================================================================
-- Utility Queries (for reference, not executed)
-- ============================================================================

-- Clean up expired queue entries
-- DELETE FROM task_queue WHERE expires_at < datetime('now');

-- Clean up old cache entries
-- DELETE FROM device_cache WHERE datetime(last_seen_at, '+' || ttl_seconds || ' seconds') < datetime('now');
-- DELETE FROM cost_cache WHERE expires_at < datetime('now');

-- Get pending task count per student
-- SELECT student_id, COUNT(*) as pending_count FROM tasks WHERE status = 'pending' GROUP BY student_id;

-- Get batchable tasks (same type, same priority, not expired)
-- SELECT type, priority, COUNT(*) as count, GROUP_CONCAT(id) as task_ids
-- FROM tasks
-- WHERE status = 'pending'
-- GROUP BY type, priority
-- HAVING count >= 2;

-- Calculate cost savings for a time period
-- SELECT
--   SUM(individual_cost_sum - actual_cost) as total_savings,
--   AVG(cost_savings_percentage) as avg_savings_pct
-- FROM batches
-- WHERE status = 'completed'
-- AND created_at >= datetime('now', '-7 days');

-- ============================================================================
-- Triggers (for automatic maintenance)
-- ============================================================================

-- Update batch cost savings when batch completes
CREATE TRIGGER IF NOT EXISTS update_batch_savings
AFTER UPDATE OF status, actual_cost ON batches
WHEN NEW.status = 'completed' AND OLD.status != 'completed'
BEGIN
  UPDATE batches
  SET cost_savings = individual_cost_sum - NEW.actual_cost,
      cost_savings_percentage = CASE
        WHEN individual_cost_sum > 0 THEN
          ((individual_cost_sum - NEW.actual_cost) / individual_cost_sum) * 100
        ELSE 0
      END
  WHERE id = NEW.id;
END;

-- Update student's task count and cost in cache (if we had a student_stats table)
-- This would be implemented based on specific caching requirements

-- ============================================================================
-- End of Schema
-- ============================================================================
