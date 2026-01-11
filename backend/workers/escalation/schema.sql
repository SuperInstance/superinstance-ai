-- ═══════════════════════════════════════════════════════════════════════════
-- Escalation Worker Schema
-- ═══════════════════════════════════════════════════════════════════════════
--
-- This schema defines the data structures for the escalation engine, which
-- routes decisions to BOT/BRAIN/HUMAN tiers based on context and learning.
--
-- DESIGN NOTES:
--
-- 1. Routing History:
--    - Stores every routing decision for analysis and learning
--    - JSON metadata for flexibility (can add fields without migration)
--    - Indexed by student_id and timestamp for efficient queries
--
-- 2. Student Thresholds:
--    - Custom thresholds per student for personalized routing
--    - Nullable fields allow using defaults for unspecified values
--    - learning_phase enables phase-specific routing behavior
--
-- 3. Outcomes:
--    - Records success/failure of routed decisions
--    - Enables adaptive learning from outcomes
--    - Links back to routing_history table
--
-- 4. Cost Tracking:
--    - Aggregated cost metrics per student
--    - Enables budget enforcement and cost optimization
--    - Daily summary for efficient querying
--
-- ═══════════════════════════════════════════════════════════════════════════

-- ═══════════════════════════════════════════════════════════════════════════
-- Routing History Table
-- ═══════════════════════════════════════════════════════════════════════════
--
-- Records every routing decision made by the escalation engine.
-- This enables analysis of routing patterns and cost savings.

CREATE TABLE IF NOT EXISTS routing_history (
  -- Primary key: UUID for unique identification
  id TEXT PRIMARY KEY,

  -- Student/user ID
  student_id TEXT NOT NULL,

  -- Decision source (bot, brain, human, override)
  source TEXT NOT NULL CHECK(source IN ('bot', 'brain', 'human', 'override')),

  -- Reason for routing choice (if applicable)
  reason TEXT,

  -- Situation context
  situation_type TEXT NOT NULL,
  situation_description TEXT NOT NULL,

  -- Confidence and stakes
  confidence_required REAL NOT NULL,
  stakes REAL NOT NULL CHECK(stakes >= 0 AND stakes <= 1),

  -- Timing
  time_budget_ms INTEGER,
  time_taken_ms INTEGER,

  -- Escalation
  escalated_from TEXT CHECK(escalated_from IN ('bot', 'brain', 'human')),

  -- Outcome tracking
  success BOOLEAN,

  -- Cost tracking
  cost_estimate REAL NOT NULL DEFAULT 0,

  -- Additional metadata (JSON)
  metadata TEXT,

  -- Timestamps
  created_at INTEGER NOT NULL
);

-- ═══════════════════════════════════════════════════════════════════════════
-- Student Thresholds Table
-- ═══════════════════════════════════════════════════════════════════════════
--
-- Custom escalation thresholds per student.
-- Enables personalized routing based on individual learning patterns.

CREATE TABLE IF NOT EXISTS student_thresholds (
  -- Primary key
  student_id TEXT PRIMARY KEY,

  -- Confidence thresholds
  bot_min_confidence REAL,
  brain_min_confidence REAL,

  -- Stakes thresholds
  high_stakes_threshold REAL,
  critical_stakes_threshold REAL,

  -- Time thresholds
  urgent_time_ms INTEGER,
  critical_time_ms INTEGER,

  -- Novelty threshold
  novelty_threshold REAL,

  -- Learning parameters
  confidence_boost_per_success REAL,
  confidence_penalty_per_failure REAL,

  -- Learning phase
  learning_phase TEXT CHECK(learning_phase IN ('cognitive-mill', 'intelligence-ranch', 'sitka-sound')),

  -- Metadata (JSON)
  metadata TEXT,

  -- Timestamps
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- ═══════════════════════════════════════════════════════════════════════════
-- Decision Outcomes Table
-- ═══════════════════════════════════════════════════════════════════════════
--
-- Records the outcome of routed decisions for learning.

CREATE TABLE IF NOT EXISTS decision_outcomes (
  -- Primary key
  id TEXT PRIMARY KEY,

  -- Reference to routing history
  routing_id TEXT NOT NULL,

  -- Student ID (denormalized for queries)
  student_id TEXT NOT NULL,

  -- Outcome
  success BOOLEAN NOT NULL,

  -- Additional outcome details (JSON)
  details TEXT,

  -- Timestamp
  created_at INTEGER NOT NULL,

  -- Foreign key
  FOREIGN KEY (routing_id) REFERENCES routing_history(id) ON DELETE CASCADE
);

-- ═══════════════════════════════════════════════════════════════════════════
-- Daily Cost Summary Table
-- ═══════════════════════════════════════════════════════════════════════════
--
-- Aggregated cost metrics per student per day.
-- Enables efficient budget queries and cost tracking.

CREATE TABLE IF NOT EXISTS daily_cost_summary (
  -- Composite primary key
  student_id TEXT NOT NULL,
  date TEXT NOT NULL,  -- YYYY-MM-DD format

  -- Decision counts
  total_decisions INTEGER NOT NULL DEFAULT 0,
  bot_decisions INTEGER NOT NULL DEFAULT 0,
  brain_decisions INTEGER NOT NULL DEFAULT 0,
  human_decisions INTEGER NOT NULL DEFAULT 0,
  escalations INTEGER NOT NULL DEFAULT 0,

  -- Outcomes
  successes INTEGER NOT NULL DEFAULT 0,
  failures INTEGER NOT NULL DEFAULT 0,

  -- Cost metrics
  total_cost REAL NOT NULL DEFAULT 0,
  baseline_cost REAL NOT NULL DEFAULT 0,  -- Cost if all were human
  cost_savings REAL NOT NULL DEFAULT 0,

  -- Performance metrics
  avg_confidence REAL,
  avg_time_ms REAL,

  -- Timestamp
  updated_at INTEGER NOT NULL,

  -- Primary key constraint
  PRIMARY KEY (student_id, date)
);

-- ═══════════════════════════════════════════════════════════════════════════
-- Indexes
-- ═══════════════════════════════════════════════════════════════════════════

-- Routing history indexes
CREATE INDEX IF NOT EXISTS idx_routing_history_student_id
  ON routing_history(student_id);

CREATE INDEX IF NOT EXISTS idx_routing_history_created_at
  ON routing_history(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_routing_history_source
  ON routing_history(source);

-- Composite index for student history queries
CREATE INDEX IF NOT EXISTS idx_routing_history_student_created
  ON routing_history(student_id, created_at DESC);

-- PERFORMANCE: Composite index for stats aggregation queries
-- Covers getStudentStats aggregation with source and success columns
CREATE INDEX IF NOT EXISTS idx_routing_history_student_source
  ON routing_history(student_id, source, success);

-- Decision outcomes indexes
CREATE INDEX IF NOT EXISTS idx_decision_outcomes_routing_id
  ON decision_outcomes(routing_id);

CREATE INDEX IF NOT EXISTS idx_decision_outcomes_student_id
  ON decision_outcomes(student_id);

-- Daily cost summary indexes
CREATE INDEX IF NOT EXISTS idx_daily_cost_summary_date
  ON daily_cost_summary(date DESC);

-- ═══════════════════════════════════════════════════════════════════════════
-- Example Queries
-- ═══════════════════════════════════════════════════════════════════════════
--
-- Get student's recent routing history:
--   SELECT * FROM routing_history
--   WHERE student_id = ?
--   ORDER BY created_at DESC
--   LIMIT 100;
--
-- Get student stats for today:
--   SELECT * FROM daily_cost_summary
--   WHERE student_id = ? AND date = date('now');
--
-- Get cost savings for all students (last 7 days):
--   SELECT student_id, SUM(cost_savings) as total_savings
--   FROM daily_cost_summary
--   WHERE date >= date('now', '-7 days')
--   GROUP BY student_id
--   ORDER BY total_savings DESC;
--
-- Get escalation rate by student:
--   SELECT
--     source,
--     COUNT(*) as count,
--     CAST(escalations AS REAL) / total_decisions as escalation_rate
--   FROM routing_history
--   WHERE student_id = ?
--   GROUP BY source;
--
-- ═══════════════════════════════════════════════════════════════════════════
