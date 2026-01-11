-- migrations/001_create_students.sql
-- Run with: wrangler d1 execute superinstance-students --file=migrations/001_create_students.sql

CREATE TABLE students (
  id TEXT PRIMARY KEY,
  version INTEGER NOT NULL DEFAULT 1,
  curriculum_track TEXT NOT NULL,
  curriculum_week INTEGER NOT NULL,
  skills TEXT NOT NULL, -- JSON stringified
  meta_skills TEXT NOT NULL,
  interests TEXT NOT NULL,
  velocity TEXT NOT NULL,
  completed_puzzles TEXT NOT NULL, -- JSON array
  next_deadline TEXT,
  last_active TEXT NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_students_track_week ON students(curriculum_track, curriculum_week);
CREATE INDEX idx_students_last_active ON students(last_active);

-- Trigger for updated_at
CREATE TRIGGER update_students_timestamp 
AFTER UPDATE ON students 
BEGIN
  UPDATE students SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
END;