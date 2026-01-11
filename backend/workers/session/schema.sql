-- Session Worker D1 Database Schema
-- Cloudflare D1 (SQLite) database for session management

-- Sessions table: stores session metadata and aggregates
CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT UNIQUE NOT NULL,
  phase TEXT NOT NULL DEFAULT 'setup',
  start_time INTEGER NOT NULL,
  end_time INTEGER,
  topic TEXT NOT NULL,
  difficulty INTEGER NOT NULL CHECK(difficulty >= 1 AND difficulty <= 10),
  notes TEXT,
  tags TEXT, -- JSON array

  -- Aggregate metrics (updated on each attempt)
  total_attempts INTEGER DEFAULT 0,
  total_successes INTEGER DEFAULT 0,
  total_failures INTEGER DEFAULT 0,
  total_reward REAL DEFAULT 0,
  teaching_moments INTEGER DEFAULT 0,

  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Index for session lookups
CREATE INDEX IF NOT EXISTS idx_sessions_session_id ON sessions(session_id);
CREATE INDEX IF NOT EXISTS idx_sessions_start_time ON sessions(start_time DESC);
CREATE INDEX IF NOT EXISTS idx_sessions_phase ON sessions(phase);

-- PERFORMANCE: Composite index for session-student lookups
-- Covers the JOIN in getStudentSessions queries
CREATE INDEX IF NOT EXISTS idx_session_students_lookup ON session_students(session_id, student_id);
CREATE INDEX IF NOT EXISTS idx_session_students_student_time ON session_students(student_id, joined_at DESC);

-- PERFORMANCE: Composite index for session attempts queries
-- Covers filtering by session_id with ordering by created_at
CREATE INDEX IF NOT EXISTS idx_session_attempts_session_time ON session_attempts(session_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_session_attempts_student_session ON session_attempts(student_id, session_id);

-- Session students table: tracks students in each session
CREATE TABLE IF NOT EXISTS session_students (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  joined_at INTEGER NOT NULL,

  -- Student aggregates
  attempts_made INTEGER DEFAULT 0,
  success_count INTEGER DEFAULT 0,
  failure_count INTEGER DEFAULT 0,
  total_reward REAL DEFAULT 0,
  growth_score REAL DEFAULT 0,

  UNIQUE(session_id, student_id)
);

-- Index for student session lookups
CREATE INDEX IF NOT EXISTS idx_session_students_session_id ON session_students(session_id);
CREATE INDEX IF NOT EXISTS idx_session_students_student_id ON session_students(student_id);

-- Session attempts table: stores individual attempt records
CREATE TABLE IF NOT EXISTS session_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  attempt_type TEXT NOT NULL,
  source TEXT NOT NULL CHECK(source IN ('automated', 'ai_assisted', 'human_tutored')),
  time_taken_ms INTEGER NOT NULL,
  confidence REAL NOT NULL CHECK(confidence >= 0 AND confidence <= 1),
  success INTEGER NOT NULL CHECK(success IN (0, 1)),
  quality_score REAL NOT NULL CHECK(quality_score >= -1 AND quality_score <= 1),
  domain_rewards TEXT, -- JSON object: { syntax: 0.5, logic: 0.3, ... }
  concepts_learned TEXT, -- JSON array
  struggling_concepts TEXT, -- JSON array
  created_at INTEGER NOT NULL
);

-- Index for attempt lookups
CREATE INDEX IF NOT EXISTS idx_session_attempts_session_id ON session_attempts(session_id);
CREATE INDEX IF NOT EXISTS idx_session_attempts_student_id ON session_attempts(student_id);
CREATE INDEX IF NOT EXISTS idx_session_attempts_created_at ON session_attempts(created_at DESC);

-- Session metrics table: periodic snapshots for analytics
CREATE TABLE IF NOT EXISTS session_metrics (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT NOT NULL,
  snapshot_time INTEGER NOT NULL,

  -- Metrics at snapshot time
  phase TEXT NOT NULL,
  total_attempts INTEGER NOT NULL,
  total_successes INTEGER NOT NULL,
  total_failures INTEGER NOT NULL,
  total_reward REAL NOT NULL,
  avg_quality REAL NOT NULL,
  active_students INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_session_metrics_session_id ON session_metrics(session_id);
CREATE INDEX IF NOT EXISTS idx_session_metrics_snapshot_time ON session_metrics(snapshot_time DESC);

-- Trigger to update updated_at timestamp
CREATE TRIGGER IF NOT EXISTS update_sessions_timestamp
AFTER UPDATE ON sessions
BEGIN
  UPDATE sessions SET updated_at = strftime('%s', 'submod') * 1000 WHERE id = NEW.id;
END;
