-- ═══════════════════════════════════════════════════════════════════════════
-- Batch Processor Worker Schema
-- ═══════════════════════════════════════════════════════════════════════════
--
-- This schema defines the data structures for the batch processing worker,
-- which intelligently batches AI requests to minimize API calls and costs.
--
-- DESIGN NOTES:
--
-- 1. Batch Queue:
--    - Stores individual tasks waiting to be batched
--    - Tracks strategy, priority, and deadline for each task
--    - Supports retry logic with retry counter
--    - JSON task_data for flexibility across task types
--
-- 2. Batches:
--    - Groups of tasks processed together
--    - Tracks cost savings from batching
--    - Supports multiple processing statuses
--    - Metadata for optimization insights
--
-- 3. Spot Queue:
--    - Batches queued for spot GPU processing
--    - Scheduling based on optimal time windows
--    - Region preference tracking
--    - Fallback support to on-demand
--
-- 4. Statistics:
--    - Per-day aggregated statistics
--    - User-level and global metrics
--    - Strategy performance tracking
--
-- ═══════════════════════════════════════════════════════════════════════════

-- ═══════════════════════════════════════════════════════════════════════════
-- Batch Queue Table
-- ═══════════════════════════════════════════════════════════════════════════
--
-- Stores individual tasks waiting to be batched and processed.

CREATE TABLE IF NOT EXISTS batch_queue (
  -- Primary key: UUID for unique identification
  id TEXT PRIMARY KEY,

  -- User who submitted this task
  user_id TEXT NOT NULL,

  -- Original task ID
  task_id TEXT NOT NULL,

  -- Task type (chat-completion, embedding, etc.)
  task_type TEXT NOT NULL,

  -- Full task data (JSON)
  task_data TEXT NOT NULL,

  -- Batching strategy to use
  strategy TEXT NOT NULL,

  -- Task priority (urgent, high, normal, low)
  priority TEXT NOT NULL CHECK(priority IN ('urgent', 'high', 'normal', 'low')),

  -- Current status in queue
  status TEXT NOT NULL CHECK(status IN ('pending', 'batched', 'processing', 'completed', 'failed', 'expired')),

  -- ID of the batch this task belongs to (if assigned)
  batch_id TEXT,

  -- Timestamp when task was added to queue
  added_at INTEGER NOT NULL,

  -- Latest time this task should be processed
  deadline INTEGER NOT NULL,

  -- Estimated cost if processed individually
  estimated_cost REAL NOT NULL,

  -- Number of retry attempts
  retries INTEGER NOT NULL DEFAULT 0,

  -- Error message if processing failed
  error_message TEXT,

  -- Additional metadata (JSON)
  metadata TEXT
);

-- ═══════════════════════════════════════════════════════════════════════════
-- Batches Table
-- ═══════════════════════════════════════════════════════════════════════════
--
-- Stores batch information for grouped task processing.

CREATE TABLE IF NOT EXISTS batches (
  -- Primary key: UUID for unique identification
  id TEXT PRIMARY KEY,

  -- Batching strategy used
  strategy TEXT NOT NULL,

  -- Current batch status
  status TEXT NOT NULL CHECK(status IN ('pending', 'ready', 'processing', 'completed', 'partial', 'failed', 'cancelled')),

  -- Timestamp when batch was created
  created_at INTEGER NOT NULL,

  -- Timestamp when batch started processing
  started_at INTEGER,

  -- Timestamp when batch completed processing
  completed_at INTEGER,

  -- Expected completion time
  expected_completion INTEGER,

  -- Total estimated cost if processed individually
  individual_cost REAL NOT NULL,

  -- Actual cost of batched processing
  batch_cost REAL,

  -- Calculated savings
  savings REAL,

  -- Number of tasks in this batch
  task_count INTEGER NOT NULL,

  -- Batch metadata (JSON: userIds, taskTypes, models, etc.)
  metadata TEXT
);

-- ═══════════════════════════════════════════════════════════════════════════
-- Spot GPU Queue Table
-- ═══════════════════════════════════════════════════════════════════════════
--
-- Stores batches queued for spot GPU instance processing.

CREATE TABLE IF NOT EXISTS spot_queue (
  -- Primary key: UUID for unique identification
  id TEXT PRIMARY KEY,

  -- User who submitted this batch
  user_id TEXT NOT NULL,

  -- Reference to batch being processed
  batch_id TEXT NOT NULL,

  -- Full batch data (JSON) for recovery
  batch_data TEXT NOT NULL,

  -- Timestamp when entry was queued
  queued_at INTEGER NOT NULL,

  -- Desired processing time
  desired_time INTEGER,

  -- Latest acceptable processing time
  deadline INTEGER NOT NULL,

  -- Current status
  status TEXT NOT NULL CHECK(status IN ('queued', 'scheduled', 'running', 'completed', 'failed', 'expired')),

  -- Assigned spot instance ID (if running)
  instance_id TEXT,

  -- Region preference
  region TEXT
);

-- ═══════════════════════════════════════════════════════════════════════════
-- Batch Statistics Table
-- ═══════════════════════════════════════════════════════════════════════════
--
-- Aggregated statistics for monitoring and optimization.

CREATE TABLE IF NOT EXISTS batch_stats (
  -- Primary key: UUID
  id TEXT PRIMARY KEY,

  -- User ID (null for global stats)
  user_id TEXT,

  -- Date for these stats (YYYY-MM-DD)
  stat_date TEXT NOT NULL,

  -- Total batches processed
  total_batches INTEGER NOT NULL DEFAULT 0,

  -- Total tasks processed
  total_tasks INTEGER NOT NULL DEFAULT 0,

  -- Total cost savings achieved
  total_savings REAL NOT NULL DEFAULT 0,

  -- Average savings percentage
  avg_savings_percentage REAL NOT NULL DEFAULT 0,

  -- Average processing time (ms)
  avg_processing_time REAL NOT NULL DEFAULT 0,

  -- Success rate (0-1)
  success_rate REAL NOT NULL DEFAULT 0,

  -- Detailed breakdown (JSON)
  breakdown TEXT,

  -- Timestamp of last update
  updated_at INTEGER NOT NULL,

  -- Unique constraint: one entry per user per day
  UNIQUE(user_id, stat_date)
);

-- ═══════════════════════════════════════════════════════════════════════════
-- Indexes
-- ═══════════════════════════════════════════════════════════════════════════

-- Batch queue indexes
CREATE INDEX IF NOT EXISTS idx_batch_queue_user_id
  ON batch_queue(user_id);

CREATE INDEX IF NOT EXISTS idx_batch_queue_status
  ON batch_queue(status);

CREATE INDEX IF NOT EXISTS idx_batch_queue_strategy
  ON batch_queue(strategy);

CREATE INDEX IF NOT EXISTS idx_batch_queue_priority
  ON batch_queue(priority);

CREATE INDEX IF NOT EXISTS idx_batch_queue_deadline
  ON batch_queue(deadline);

CREATE INDEX IF NOT EXISTS idx_batch_queue_batch_id
  ON batch_queue(batch_id);

CREATE INDEX IF NOT EXISTS idx_batch_queue_status_priority
  ON batch_queue(status, priority DESC, added_at ASC);

-- Batches indexes
CREATE INDEX IF NOT EXISTS idx_batches_strategy
  ON batches(strategy);

CREATE INDEX IF NOT EXISTS idx_batches_status
  ON batches(status);

CREATE INDEX IF NOT EXISTS idx_batches_created_at
  ON batches(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_batches_user_id
  ON batches(id); -- For joining with batch_queue

-- Spot queue indexes
CREATE INDEX IF NOT EXISTS idx_spot_queue_user_id
  ON spot_queue(user_id);

CREATE INDEX IF NOT EXISTS idx_spot_queue_status
  ON spot_queue(status);

CREATE INDEX IF NOT EXISTS idx_spot_queue_desired_time
  ON spot_queue(desired_time);

CREATE INDEX IF NOT EXISTS idx_spot_queue_deadline
  ON spot_queue(deadline);

CREATE INDEX IF NOT EXISTS idx_spot_queue_region
  ON spot_queue(region);

-- Batch stats indexes
CREATE INDEX IF NOT EXISTS idx_batch_stats_user_id
  ON batch_stats(user_id);

CREATE INDEX IF NOT EXISTS idx_batch_stats_date
  ON batch_stats(stat_date DESC);

CREATE INDEX IF NOT EXISTS idx_batch_stats_user_date
  ON batch_stats(user_id, stat_date DESC);

-- ═══════════════════════════════════════════════════════════════════════════
-- Views for Common Queries
-- ═══════════════════════════════════════════════════════════════════════════

-- View for active batches with task counts
CREATE VIEW IF NOT EXISTS v_active_batches AS
SELECT
  b.id,
  b.strategy,
  b.status,
  b.created_at,
  b.task_count,
  b.individual_cost,
  b.batch_cost,
  b.savings,
  COUNT(q.id) as queued_tasks
FROM batches b
LEFT JOIN batch_queue q ON b.id = q.batch_id AND q.status = 'pending'
WHERE b.status IN ('pending', 'ready', 'processing')
GROUP BY b.id;

-- View for user batch summary
CREATE VIEW IF NOT EXISTS v_user_batch_summary AS
SELECT
  q.user_id,
  COUNT(DISTINCT q.batch_id) as total_batches,
  SUM(CASE WHEN q.status = 'pending' THEN 1 ELSE 0 END) as pending_tasks,
  SUM(CASE WHEN q.status = 'completed' THEN 1 ELSE 0 END) as completed_tasks,
  SUM(CASE WHEN q.status = 'failed' THEN 1 ELSE 0 END) as failed_tasks,
  SUM(q.estimated_cost) as total_estimated_cost
FROM batch_queue q
GROUP BY q.user_id;

-- View for strategy performance
CREATE VIEW IF NOT EXISTS v_strategy_performance AS
SELECT
  strategy,
  COUNT(*) as total_batches,
  SUM(task_count) as total_tasks,
  AVG(task_count) as avg_batch_size,
  COALESCE(SUM(savings), 0) as total_savings,
  AVG(CASE WHEN individual_cost > 0 THEN savings / individual_cost ELSE 0 END) as avg_savings_pct,
  AVG(CASE WHEN completed_at IS NOT NULL AND started_at IS NOT NULL
      THEN completed_at - started_at ELSE NULL END) as avg_processing_time_ms
FROM batches
WHERE status = 'completed'
GROUP BY strategy;

-- ═══════════════════════════════════════════════════════════════════════════
-- Example Queries
-- ═══════════════════════════════════════════════════════════════════════════
--
-- Get pending tasks for a strategy:
--   SELECT * FROM batch_queue
--   WHERE strategy = 'time-window' AND status = 'pending'
--   ORDER BY priority DESC, added_at ASC
--   LIMIT 100;
--
-- Get user's pending tasks:
--   SELECT * FROM batch_queue
--   WHERE user_id = ? AND status IN ('pending', 'batched')
--   ORDER BY added_at DESC;
--
-- Get batches ready for processing:
--   SELECT * FROM batches
--   WHERE status IN ('pending', 'ready')
--   ORDER BY created_at ASC;
--
-- Get strategy statistics:
--   SELECT * FROM v_strategy_performance
--   ORDER BY total_savings DESC;
--
-- Get cost savings by day:
--   SELECT stat_date, SUM(total_savings) as daily_savings
--   FROM batch_stats
--   WHERE user_id IS NULL
--   GROUP BY stat_date
--   ORDER BY stat_date DESC
--   LIMIT 30;
--
-- ═══════════════════════════════════════════════════════════════════════════
