-- ═══════════════════════════════════════════════════════════════════════════════
-- GPU Orchestrator Worker - D1 Database Schema
-- ═══════════════════════════════════════════════════════════════════════════════
--
-- Schema for tracking GPU provider usage, spot instance jobs,
-- execution history, and cost tracking.
--
-- Setup: wrangler d1 execute gpu-orchestrator --file=schema.sql
-- ═══════════════════════════════════════════════════════════════════════════════

-- ═══════════════════════════════════════════════════════════════════════════════
-- Provider Metrics Table
-- ═══════════════════════════════════════════════════════════════════════════════
--
-- Tracks real-time metrics for each GPU provider including
-- availability, response times, and usage statistics.
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS provider_metrics (
  -- Provider identifier
  provider TEXT PRIMARY KEY NOT NULL,

  -- Current status
  status TEXT NOT NULL DEFAULT 'available', -- 'available', 'unavailable', 'degraded', 'rate-limited'

  -- Usage statistics
  total_requests INTEGER NOT NULL DEFAULT 0,
  successful_requests INTEGER NOT NULL DEFAULT 0,
  failed_requests INTEGER NOT NULL DEFAULT 0,

  -- Performance metrics
  avg_response_time REAL NOT NULL DEFAULT 0, -- milliseconds
  p95_response_time REAL NOT NULL DEFAULT 0,
  p99_response_time REAL NOT NULL DEFAULT 0,

  -- Cost tracking
  total_cost REAL NOT NULL DEFAULT 0,

  -- Rate limiting
  rate_limit_usage INTEGER NOT NULL DEFAULT 0,
  rate_limit_reset INTEGER NOT NULL DEFAULT 0,

  -- Timestamps
  last_updated INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000),
  created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000)
);

-- Index for status queries
CREATE INDEX IF NOT EXISTS idx_provider_metrics_status ON provider_metrics(status);

-- ═══════════════════════════════════════════════════════════════════════════════
-- Spot Jobs Table
-- ═══════════════════════════════════════════════════════════════════════════════
--
-- Tracks spot instance jobs from queuing through completion.
-- Manages the queue for low-cost GPU execution.
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS spot_jobs (
  -- Job identifier
  id TEXT PRIMARY KEY NOT NULL,

  -- User identification
  user_id TEXT NOT NULL,

  -- Job tasks (stored as JSON)
  tasks TEXT NOT NULL, -- JSON array of Task objects

  -- Job requirements
  max_wait REAL NOT NULL, -- Maximum wait time in hours
  gpu_requirement TEXT NOT NULL DEFAULT 'any', -- 'A100', 'H100', 'RTX4090', etc.
  max_bid REAL NOT NULL, -- Maximum bid in $/hour

  -- Job status
  status TEXT NOT NULL DEFAULT 'queued', -- 'queued', 'bidding', 'starting', 'running', 'completed', 'failed', 'cancelled', 'timeout'

  -- Timestamps
  created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000),
  estimated_start_at INTEGER, -- Estimated time when job will start
  started_at INTEGER, -- Actual start time
  completed_at INTEGER, -- Completion time

  -- Instance information
  instance_id TEXT, -- Assigned instance ID
  actual_bid REAL, -- Actual bid price accepted

  -- Callback and error handling
  callback_url TEXT,
  error TEXT -- Error message if failed
);

-- Indexes for common queries
CREATE INDEX IF NOT EXISTS idx_spot_jobs_user_id ON spot_jobs(user_id);
CREATE INDEX IF NOT EXISTS idx_spot_jobs_status ON spot_jobs(status);
CREATE INDEX IF NOT EXISTS idx_spot_jobs_created_at ON spot_jobs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_spot_jobs_gpu_requirement ON spot_jobs(gpu_requirement);

-- Composite index for user's active jobs
CREATE INDEX IF NOT EXISTS idx_spot_jobs_user_status ON spot_jobs(user_id, status);

-- ═══════════════════════════════════════════════════════════════════════════════
-- Execution History Table
-- ═══════════════════════════════════════════════════════════════════════════════
--
-- Records all GPU task executions for analytics and billing.
-- Tracks cost, performance, and success rates across providers.
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS execution_history (
  -- Execution identifier
  id TEXT PRIMARY KEY NOT NULL,

  -- Task information
  task_id TEXT NOT NULL,
  provider TEXT NOT NULL,
  task_type TEXT NOT NULL, -- 'text-generation', 'embedding', etc.
  model TEXT, -- Model used

  -- User identification
  user_id TEXT NOT NULL DEFAULT 'anonymous',

  -- Execution results
  success INTEGER NOT NULL DEFAULT 0, -- 0 or 1
  cost REAL NOT NULL DEFAULT 0,
  execution_time INTEGER NOT NULL DEFAULT 0, -- milliseconds
  tokens_used INTEGER NOT NULL DEFAULT 0,

  -- Error tracking
  error TEXT,

  -- Additional metadata (JSON)
  metadata TEXT,

  -- Timestamp
  created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000)
);

-- Indexes for analytics queries
CREATE INDEX IF NOT EXISTS idx_execution_history_task_id ON execution_history(task_id);
CREATE INDEX IF NOT EXISTS idx_execution_history_provider ON execution_history(provider);
CREATE INDEX IF NOT EXISTS idx_execution_history_user_id ON execution_history(user_id);
CREATE INDEX IF NOT EXISTS idx_execution_history_task_type ON execution_history(task_type);
CREATE INDEX IF NOT EXISTS idx_execution_history_created_at ON execution_history(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_execution_history_success ON execution_history(success);

-- Composite index for provider performance over time
CREATE INDEX IF NOT EXISTS idx_execution_history_provider_time ON execution_history(provider, created_at DESC);

-- Composite index for user history
CREATE INDEX IF NOT EXISTS idx_execution_history_user_time ON execution_history(user_id, created_at DESC);

-- ═══════════════════════════════════════════════════════════════════════════════
-- Cost Tracking Table
-- ═══════════════════════════════════════════════════════════════════════════════
--
-- Aggregated cost tracking by user, provider, and day.
-- Used for billing and cost optimization analytics.
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS cost_tracking (
  -- Record identifier
  id TEXT PRIMARY KEY NOT NULL,

  -- Dimensions
  user_id TEXT NOT NULL,
  provider TEXT NOT NULL,
  task_type TEXT NOT NULL,
  date TEXT NOT NULL, -- ISO date string (YYYY-MM-DD)

  -- Metrics
  cost REAL NOT NULL DEFAULT 0,
  tokens INTEGER NOT NULL DEFAULT 0,
  requests INTEGER NOT NULL DEFAULT 0,

  -- Timestamp
  created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000)
);

-- Unique constraint to prevent duplicate records
CREATE UNIQUE INDEX IF NOT EXISTS idx_cost_tracking_unique
  ON cost_tracking(user_id, provider, task_type, date);

-- Index for cost queries
CREATE INDEX IF NOT EXISTS idx_cost_tracking_date ON cost_tracking(date DESC);
CREATE INDEX IF NOT EXISTS idx_cost_tracking_user_date ON cost_tracking(user_id, date DESC);

-- ═══════════════════════════════════════════════════════════════════════════════
-- Daily Provider Summary Table
-- ═══════════════════════════════════════════════════════════════════════════════
--
-- Daily aggregated statistics per provider.
-- Updated by scheduled tasks or triggers.
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS daily_provider_summary (
  -- Composite key
  provider TEXT NOT NULL,
  date TEXT NOT NULL,

  -- Request counts
  total_requests INTEGER NOT NULL DEFAULT 0,
  successful_requests INTEGER NOT NULL DEFAULT 0,
  failed_requests INTEGER NOT NULL DEFAULT 0,

  -- Performance metrics
  avg_response_time REAL NOT NULL DEFAULT 0,
  min_response_time REAL NOT NULL DEFAULT 0,
  max_response_time REAL NOT NULL DEFAULT 0,

  -- Cost metrics
  total_cost REAL NOT NULL DEFAULT 0,
  total_tokens INTEGER NOT NULL DEFAULT 0,

  -- Timestamp
  updated_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000),

  PRIMARY KEY (provider, date)
);

-- Index for date range queries
CREATE INDEX IF NOT EXISTS idx_daily_provider_summary_date ON daily_provider_summary(date DESC);

-- ═══════════════════════════════════════════════════════════════════════════════
-- User Preferences Table
-- ═══════════════════════════════════════════════════════════════════════════════
--
-- Stores user preferences for GPU orchestration.
-- Includes preferred providers, cost limits, etc.
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS user_preferences (
  -- User identifier
  user_id TEXT PRIMARY KEY NOT NULL,

  -- Provider preferences
  preferred_provider TEXT, -- 'cloudflare-workers', 'huggingface', etc.
  excluded_providers TEXT, -- JSON array of provider names to exclude

  -- Cost preferences
  max_cost_per_request REAL,
  max_cost_per_hour REAL,
  budget_alert_threshold REAL,

  -- Urgency preferences
  default_urgency TEXT NOT NULL DEFAULT 'batch', -- 'immediate', 'batch', 'economy'

  -- GPU preferences
  preferred_gpu TEXT, -- For spot instances
  max_spot_wait_hours REAL NOT NULL DEFAULT 24,
  auto_spot_enabled INTEGER NOT NULL DEFAULT 1,

  -- Local GPU settings
  local_gpu_url TEXT,
  local_gpu_enabled INTEGER NOT NULL DEFAULT 0,

  -- Metadata
  metadata TEXT, -- JSON for additional preferences

  -- Timestamps
  created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000),
  updated_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000)
);

-- ═══════════════════════════════════════════════════════════════════════════════
-- Triggers for Automatic Aggregation
-- ═══════════════════════════════════════════════════════════════════════════════

-- Update cost tracking after execution
CREATE TRIGGER IF NOT EXISTS update_cost_tracking_after_execution
AFTER INSERT ON execution_history
BEGIN
  INSERT INTO cost_tracking (
    id, user_id, provider, task_type, date, cost, tokens, requests
  )
  VALUES (
    lower(hex(randomblob(16))),
    NEW.user_id,
    NEW.provider,
    NEW.task_type,
    date(NEW.created_at / 1000, 'unixepoch'),
    NEW.cost,
    NEW.tokens_used,
    1
  )
  ON CONFLICT(user_id, provider, task_type, date) DO UPDATE SET
    cost = cost + NEW.cost,
    tokens = tokens + NEW.tokens_used,
    requests = requests + 1;
END;

-- ═══════════════════════════════════════════════════════════════════════════════
-- Views for Common Queries
-- ═══════════════════════════════════════════════════════════════════════════════

-- Provider performance summary
CREATE VIEW IF NOT EXISTS v_provider_performance AS
SELECT
  provider,
  COUNT(*) as total_executions,
  SUM(CASE WHEN success = 1 THEN 1 ELSE 0 END) as successful,
  SUM(CASE WHEN success = 0 THEN 1 ELSE 0 END) as failed,
  CAST(SUM(CASE WHEN success = 1 THEN 1 ELSE 0 END) AS REAL) / COUNT(*) as success_rate,
  AVG(execution_time) as avg_execution_time,
  SUM(cost) as total_cost,
  SUM(tokens_used) as total_tokens
FROM execution_history
GROUP BY provider;

-- Daily cost breakdown by provider
CREATE VIEW IF NOT EXISTS v_daily_costs AS
SELECT
  date(created_at / 1000, 'unixepoch') as date,
  provider,
  COUNT(*) as requests,
  SUM(cost) as total_cost
FROM execution_history
WHERE success = 1
GROUP BY date(created_at / 1000, 'unixepoch'), provider
ORDER BY date DESC, provider;

-- User cost summary
CREATE VIEW IF NOT EXISTS v_user_costs AS
SELECT
  user_id,
  provider,
  SUM(cost) as total_cost,
  SUM(tokens_used) as total_tokens,
  COUNT(*) as total_requests,
  MIN(created_at) as first_request,
  MAX(created_at) as last_request
FROM execution_history
WHERE success = 1
GROUP BY user_id, provider;

-- ═══════════════════════════════════════════════════════════════════════════════
-- Sample Data (for development)
-- ═══════════════════════════════════════════════════════════════════════════════

-- Insert default provider metrics
INSERT OR IGNORE INTO provider_metrics (provider, status) VALUES
  ('cloudflare-workers', 'available'),
  ('huggingface', 'available'),
  ('vastai', 'available'),
  ('manus', 'available'),
  ('local', 'unavailable');

-- ═══════════════════════════════════════════════════════════════════════════════
-- End of Schema
-- ═══════════════════════════════════════════════════════════════════════════════
