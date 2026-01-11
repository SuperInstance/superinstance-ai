-- ═══════════════════════════════════════════════════════════════════════════════
-- Training Collector Schema
-- ═══════════════════════════════════════════════════════════════════════════════
--
-- D1 database schema for training data collection and RL pipeline.
-- Stores learning events with full context, outcomes, and quality metrics.
--
-- Tables:
-- - training_records: Main table for learning events
-- - training_sessions: Session tracking and metadata
-- - student_settings: Privacy and collection preferences
--
-- ═══════════════════════════════════════════════════════════════════════════════

-- ═══════════════════════════════════════════════════════════════════════════════
-- Training Records Table
-- ═══════════════════════════════════════════════════════════════════════════════
-- Stores individual learning events with full context and outcomes.
-- This is the main table for RL training data.

CREATE TABLE IF NOT EXISTS training_records (
  -- Primary identification
  record_id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL,
  session_id TEXT,
  timestamp INTEGER NOT NULL,

  -- Learning context (JSON)
  -- Contains: learningState, studentState, perceptionData
  learning_context TEXT NOT NULL,

  -- Decision data (JSON)
  -- Contains: decisionType, action, reasoning, confidence, source, stakes
  decision_data TEXT NOT NULL,

  -- Outcome data (JSON, filled in later)
  -- Contains: success, immediate, delayed, rewards, penalties, qualityScore
  outcome_data TEXT,
  outcome_timestamp INTEGER,

  -- Training eligibility
  training_eligible INTEGER DEFAULT 1,

  -- Quality labeling
  quality_label TEXT,
  quality_score REAL,
  reflection_notes TEXT,

  -- Human feedback
  human_rating INTEGER,
  feedback_notes TEXT,
  feedback_helpful INTEGER,

  -- Indexed columns for queries
  decision_type TEXT,
  decision_source TEXT,
  decision_confidence REAL,
  module TEXT,
  success INTEGER,

  -- Foreign keys
  FOREIGN KEY (session_id) REFERENCES training_sessions(session_id)
);

-- Indexes for common queries
CREATE INDEX IF NOT EXISTS idx_training_records_student_id ON training_records(student_id);
CREATE INDEX IF NOT EXISTS idx_training_records_session_id ON training_records(session_id);
CREATE INDEX IF NOT EXISTS idx_training_records_timestamp ON training_records(timestamp);
CREATE INDEX IF NOT EXISTS idx_training_records_decision_source ON training_records(decision_source);
CREATE INDEX IF NOT EXISTS idx_training_records_decision_type ON training_records(decision_type);
CREATE INDEX IF NOT EXISTS idx_training_records_module ON training_records(module);
CREATE INDEX IF NOT EXISTS idx_training_records_quality_label ON training_records(quality_label);
CREATE INDEX IF NOT EXISTS idx_training_records_success ON training_records(success);
CREATE INDEX IF NOT EXISTS idx_training_records_training_eligible ON training_records(training_eligible);
CREATE INDEX IF NOT EXISTS idx_training_records_decision_confidence ON training_records(decision_confidence);

-- Composite index for training data queries
CREATE INDEX IF NOT EXISTS idx_training_records_training_query ON training_records(
  student_id, training_eligible, success, quality_score
);

-- ═══════════════════════════════════════════════════════════════════════════════
-- Training Sessions Table
-- ═══════════════════════════════════════════════════════════════════════════════
-- Tracks learning sessions for grouping and analysis.

CREATE TABLE IF NOT EXISTS training_sessions (
  session_id TEXT PRIMARY KEY,
  start_timestamp INTEGER NOT NULL,
  end_timestamp INTEGER,
  student_ids TEXT NOT NULL,
  total_decisions INTEGER DEFAULT 0,
  notes TEXT,
  module TEXT,
  created_at INTEGER DEFAULT (strftime('%s', 'now') * 1000)
);

CREATE INDEX IF NOT EXISTS idx_training_sessions_student_ids ON training_sessions(student_ids);
CREATE INDEX IF NOT EXISTS idx_training_sessions_start_timestamp ON training_sessions(start_timestamp);
CREATE INDEX IF NOT EXISTS idx_training_sessions_module ON training_sessions(module);

-- PERFORMANCE: Composite index for training-eligible records with outcomes
-- Covers the most common query pattern for training data export
CREATE INDEX IF NOT EXISTS idx_training_records_export_query ON training_records(
  student_id, training_eligible, success, outcome_timestamp DESC
);

-- PERFORMANCE: Index for records awaiting outcomes
-- Speeds up cleanup and result matching queries
CREATE INDEX IF NOT EXISTS idx_training_records_pending_outcomes ON training_records(
  outcome_data
) WHERE outcome_data IS NULL;

-- ═══════════════════════════════════════════════════════════════════════════════
-- Student Settings Table
-- ═══════════════════════════════════════════════════════════════════════════════
-- Privacy and data collection preferences per student.

CREATE TABLE IF NOT EXISTS student_settings (
  student_id TEXT PRIMARY KEY,
  enabled INTEGER DEFAULT 1,
  collect_student_decisions INTEGER DEFAULT 1,
  collect_ai_tutor_decisions INTEGER DEFAULT 1,
  collect_rule_engine_decisions INTEGER DEFAULT 1,
  collect_human_tutor_decisions INTEGER DEFAULT 1,
  retention_days INTEGER DEFAULT 90,
  training_eligible INTEGER DEFAULT 1,
  anonymize_for_training INTEGER DEFAULT 1,
  updated_timestamp INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_student_settings_enabled ON student_settings(enabled);
CREATE INDEX IF NOT EXISTS idx_student_settings_training_eligible ON student_settings(training_eligible);

-- ═══════════════════════════════════════════════════════════════════════════════
-- Sample Data (Optional - for testing)
-- ═══════════════════════════════════════════════════════════════════════════════

-- Insert sample student settings
INSERT OR IGNORE INTO student_settings (
  student_id, enabled, retention_days, training_eligible, updated_timestamp
) VALUES (
  'student_test_001', 1, 90, 1, 1640995200000
);

-- Insert sample session
INSERT OR IGNORE INTO training_sessions (
  session_id, start_timestamp, student_ids, total_decisions, notes, module
) VALUES (
  'sess_test_001',
  1640995200000,
  '["student_test_001"]',
  0,
  'Test session for cognitive mill',
  'cognitive_mill'
);

-- ═══════════════════════════════════════════════════════════════════════════════
-- Useful Queries
-- ═══════════════════════════════════════════════════════════════════════════════

-- Get all training-eligible records with outcomes for a student
-- SELECT * FROM training_records
-- WHERE student_id = ? AND training_eligible = 1 AND outcome_data IS NOT NULL
-- ORDER BY timestamp DESC;

-- Get quality distribution
-- SELECT quality_label, COUNT(*) as count
-- FROM training_records
-- WHERE student_id = ?
-- GROUP BY quality_label;

-- Get success rate by module
-- SELECT module,
--   COUNT(CASE WHEN success = 1 THEN 1 END) as successes,
--   COUNT(CASE WHEN success = 0 THEN 1 END) as failures,
--   CAST(COUNT(CASE WHEN success = 1 THEN 1 END) AS REAL) / COUNT(*) as success_rate
-- FROM training_records
-- WHERE student_id = ? AND outcome_data IS NOT NULL
-- GROUP BY module;

-- Get high-confidence outliers (high confidence but low quality)
-- SELECT record_id, decision_confidence, quality_score, decision_type
-- FROM training_records
-- WHERE decision_confidence > 0.7 AND quality_score < 0.4
-- ORDER BY quality_score ASC;

-- Get records needing outcomes
-- SELECT record_id, timestamp, decision_type, action
-- FROM training_records
-- WHERE outcome_data IS NULL
-- ORDER BY timestamp ASC;

-- ═══════════════════════════════════════════════════════════════════════════════
