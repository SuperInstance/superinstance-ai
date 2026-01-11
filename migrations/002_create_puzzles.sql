-- migrations/002_create_puzzles.sql

CREATE TABLE puzzles (
  id TEXT PRIMARY KEY,
  fuse_grade INTEGER NOT NULL CHECK (fuse_grade BETWEEN 1 AND 4),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  stage INTEGER NOT NULL CHECK (stage BETWEEN 1 AND 4),
  components_allowed TEXT NOT NULL, -- JSON array
  solution TEXT NOT NULL, -- JSON
  skills_taught TEXT NOT NULL,
  difficulty TEXT NOT NULL,
  interest_tags TEXT NOT NULL,
  work_ratio TEXT NOT NULL,
  prereqs TEXT NOT NULL, -- JSON array
  standards TEXT NOT NULL,
  alignment_prompt TEXT NOT NULL,
  vector_embedding TEXT, -- For vector search fallback
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_puzzles_fuse_grade ON puzzles(fuse_grade);
CREATE INDEX idx_puzzles_stage ON puzzles(stage);

-- Insert initial puzzle
INSERT INTO puzzles VALUES (
  'puzzle_servo_jitter_capacitor_101',
  1,
  'Stop the Servo Jitter',
  'Your servo is shaking...',
  1,
  '["servo_mg90s","capacitor_470uf"]',
  '{"components":[...],"explanation":"..."}',
  '{"capacitor_bypass":0.9}',
  '{"conceptual_complexity":0.2}',
  '{"robotics":0.8}',
  '{"time_minutes_expected":15,"grain_reward":25}',
  '[]',
  '["NGSS-MS-ETS1-3"]',
  'You are a patient shop teacher...',
  NULL
);