-- ═══════════════════════════════════════════════════════════════════════════════
-- Memory System D1 Schema
-- ═══════════════════════════════════════════════════════════════════════════════
--
-- Schema for the 6-tier hierarchical memory system.
-- Supports episodic, semantic, and procedural memories with consolidation.
--
-- Create via:
--   wrangler d1 execute memory-system --file=schema.sql
--
-- ═══════════════════════════════════════════════════════════════════════════════

-- ═══════════════════════════════════════════════════════════════════════════════
-- Episodic Memories Table
-- ═══════════════════════════════════════════════════════════════════════════════
--
-- Stores all episodic memories across all tiers (working, short-term, long-term).
-- Each memory can be promoted between tiers through consolidation.
--
-- Memory Tiers:
-- - working: Current active context (0-1 hour)
-- - short_term: Recent session buffer (1-6 hours)
-- - long_term: Consolidated knowledge (1+ week)
--
-- Memory Types:
-- - episodic: Specific events ("What/When/Where")
-- - semantic: Abstracted patterns
-- - procedural: Skills and know-how
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS memories (
  -- Primary key
  id TEXT PRIMARY KEY,

  -- Student identification
  student_id TEXT NOT NULL,

  -- Memory content
  content TEXT NOT NULL,

  -- Memory classification
  memory_type TEXT NOT NULL, -- 'episodic', 'semantic', 'procedural'
  tier TEXT NOT NULL, -- 'working', 'short_term', 'long_term'

  -- Importance and emotion
  importance REAL NOT NULL DEFAULT 3, -- 0-10 scale
  emotional_valence REAL NOT NULL DEFAULT 0, -- -1 (negative) to 1 (positive)

  -- Timestamps
  timestamp INTEGER NOT NULL, -- Creation time
  expires_at INTEGER, -- Optional expiration (for working/short-term)
  access_count INTEGER NOT NULL DEFAULT 0, -- Number of times accessed
  last_accessed INTEGER NOT NULL, -- Last access time
  consolidation_count INTEGER NOT NULL DEFAULT 0, -- Number of consolidations

  -- Context
  topic TEXT, -- Learning topic/concept
  location TEXT, -- Module or learning context
  participants TEXT, -- JSON array of other students involved
  related_concepts TEXT, -- JSON array of related concepts

  -- Temporal landmarks
  is_temporal_landmark INTEGER NOT NULL DEFAULT 0, -- 0 or 1
  landmark_type TEXT, -- 'first_time', 'breakthrough', 'milestone', etc.
  landmark_reason TEXT, -- Why this is a landmark

  -- Metadata
  source TEXT, -- Source of the memory
  tags TEXT, -- JSON array of tags
  metadata TEXT -- JSON object for additional data
);

-- Indexes for common queries
CREATE INDEX IF NOT EXISTS idx_memories_student_id ON memories(student_id);
CREATE INDEX IF NOT EXISTS idx_memories_tier ON memories(tier);
CREATE INDEX IF NOT EXISTS idx_memories_type ON memories(memory_type);
CREATE INDEX IF NOT EXISTS idx_memories_timestamp ON memories(timestamp);
CREATE INDEX IF NOT EXISTS idx_memories_topic ON memories(topic);
CREATE INDEX IF NOT EXISTS idx_memories_landmarks ON memories(is_temporal_landmark, student_id);
CREATE INDEX IF NOT EXISTS idx_memories_expires ON memories(expires_at);

-- PERFORMANCE: Composite index for student memory queries with tier filtering
-- Covers getStudentMemories with tier filter, the most common access pattern
CREATE INDEX IF NOT EXISTS idx_memories_student_tier_time ON memories(student_id, tier, timestamp DESC);

-- PERFORMANCE: Composite index for semantic memory lookups by topic and confidence
-- Covers semantic memory retrieval for consolidation operations
CREATE INDEX IF NOT EXISTS idx_semantic_student_topic ON semantic_memories(student_id, topic);

-- PERFORMANCE: Composite index for procedural memory by student and skill
-- Covers skill retrieval and proficiency queries
CREATE INDEX IF NOT EXISTS idx_procedural_student_skill ON procedural_memories(student_id, skill);

-- ═══════════════════════════════════════════════════════════════════════════════
-- Semantic Memories Table
-- ═══════════════════════════════════════════════════════════════════════════════
--
-- Stores consolidated semantic knowledge extracted from episodic memories.
-- These are abstracted patterns, rules, and concepts learned over time.
--
-- Semantic memories are created during consolidation when:
-- - 3+ episodic memories exist for a topic
-- - Patterns emerge across similar experiences
-- - Confidence reaches threshold (0.5+)
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS semantic_memories (
  -- Primary key
  id TEXT PRIMARY KEY,

  -- Student identification
  student_id TEXT NOT NULL,

  -- Semantic content
  content TEXT NOT NULL,
  patterns TEXT NOT NULL, -- JSON array of extracted patterns
  rules TEXT NOT NULL, -- JSON array of learned rules

  -- Confidence and sources
  confidence REAL NOT NULL, -- 0-1 scale
  source_memory_ids TEXT NOT NULL, -- JSON array of episodic memory IDs

  -- Timestamps
  timestamp INTEGER NOT NULL,
  last_updated INTEGER NOT NULL,

  -- Topic
  topic TEXT NOT NULL, -- Main topic/subject
  examples TEXT -- JSON array of example memories
);

CREATE INDEX IF NOT EXISTS idx_semantic_student_id ON semantic_memories(student_id);
CREATE INDEX IF NOT EXISTS idx_semantic_topic ON semantic_memories(topic);
CREATE INDEX IF NOT EXISTS idx_semantic_confidence ON semantic_memories(confidence);

-- ═══════════════════════════════════════════════════════════════════════════════
-- Procedural Memories Table
-- ═══════════════════════════════════════════════════════════════════════════════
--
-- Stores consolidated procedural skills and know-how.
-- These are practical abilities learned through repeated practice.
--
-- Procedural memories are created during consolidation when:
-- - A skill is practiced 3+ times
-- - Success rate reaches threshold (50%+)
-- - Forgetting curve strength is tracked
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS procedural_memories (
  -- Primary key
  id TEXT PRIMARY KEY,

  -- Student identification
  student_id TEXT NOT NULL,

  -- Skill information
  skill TEXT NOT NULL, -- Name of the skill
  proficiency_level REAL NOT NULL, -- 0-1 scale
  practice_count INTEGER NOT NULL,
  success_count INTEGER NOT NULL,

  -- Timestamps and strength
  last_practiced INTEGER NOT NULL,
  strength REAL NOT NULL DEFAULT 1, -- Forgetting curve position (0-1)

  -- Sources
  source_memory_ids TEXT NOT NULL, -- JSON array of episodic memory IDs
  metadata TEXT -- JSON object for additional data
);

CREATE INDEX IF NOT EXISTS idx_procedural_student_id ON procedural_memories(student_id);
CREATE INDEX IF NOT EXISTS idx_procedural_skill ON procedural_memories(skill);
CREATE INDEX IF NOT EXISTS idx_procedural_proficiency ON procedural_memories(proficiency_level);
CREATE INDEX IF NOT EXISTS idx_procedural_strength ON procedural_memories(strength);

-- ═══════════════════════════════════════════════════════════════════════════════
-- Learning Profiles Table
-- ═══════════════════════════════════════════════════════════════════════════════
--
-- Stores metadata about each student's learning state.
-- Tracks tier memberships, consolidation status, and topic distribution.
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS learning_profiles (
  student_id TEXT PRIMARY KEY,

  -- Tier membership (memory IDs)
  working_memory TEXT NOT NULL, -- JSON array of memory IDs
  short_term_memory TEXT NOT NULL, -- JSON array of memory IDs
  long_term_memory TEXT NOT NULL, -- JSON array of memory IDs

  -- Consolidation tracking
  total_importance INTEGER NOT NULL DEFAULT 0,
  last_consolidation INTEGER NOT NULL,
  consolidation_count INTEGER NOT NULL DEFAULT 0,

  -- Topic tracking
  memories_by_topic TEXT NOT NULL, -- JSON object: {topic: count}

  -- Metrics
  avg_retention REAL NOT NULL DEFAULT 1.0
);

-- ═══════════════════════════════════════════════════════════════════════════════
-- Consolidation History Table
-- ═══════════════════════════════════════════════════════════════════════════════
--
-- Tracks all consolidation events for analytics and debugging.
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS consolidation_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id TEXT NOT NULL,
  timestamp INTEGER NOT NULL,

  -- Consolidation results
  consolidated_memories INTEGER NOT NULL,
  new_semantic_memories INTEGER NOT NULL,
  new_procedural_memories INTEGER NOT NULL,
  forgotten_memories INTEGER NOT NULL,

  -- Performance metrics
  duration_ms INTEGER NOT NULL,
  total_importance_before INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_consolidation_student_id ON consolidation_history(student_id);
CREATE INDEX IF NOT EXISTS idx_consolidation_timestamp ON consolidation_history(timestamp);

-- ═══════════════════════════════════════════════════════════════════════════════
-- Triggers
-- ═══════════════════════════════════════════════════════════════════════════════

-- Update learning profile when memory tier changes
CREATE TRIGGER IF NOT EXISTS update_profile_on_tier_change
AFTER UPDATE OF tier ON memories
BEGIN
  -- This would be handled by application logic
  -- Triggers in SQLite are limited for complex JSON operations
  SELECT 1;
END;

-- ═══════════════════════════════════════════════════════════════════════════════
-- Views
-- ═══════════════════════════════════════════════════════════════════════════════

-- View for temporal landmarks
CREATE VIEW IF NOT EXISTS temporal_landmarks AS
SELECT
  id,
  student_id,
  content,
  timestamp,
  landmark_type,
  landmark_reason,
  importance,
  topic
FROM memories
WHERE is_temporal_landmark = 1
ORDER BY timestamp DESC;

-- View for memory statistics
CREATE VIEW IF NOT EXISTS memory_statistics AS
SELECT
  student_id,
  COUNT(*) as total_memories,
  SUM(CASE WHEN tier = 'working' THEN 1 ELSE 0 END) as working_count,
  SUM(CASE WHEN tier = 'short_term' THEN 1 ELSE 0 END) as short_term_count,
  SUM(CASE WHEN tier = 'long_term' THEN 1 ELSE 0 END) as long_term_count,
  AVG(emotional_valence) as avg_emotional_valence,
  SUM(importance) as total_importance,
  MAX(timestamp) as last_memory_timestamp
FROM memories
GROUP BY student_id;

-- ═══════════════════════════════════════════════════════════════════════════════
-- Sample Data (Optional)
-- ═══════════════════════════════════════════════════════════════════════════════
--
-- Uncomment to insert sample data for testing:
--
-- INSERT INTO memories (id, student_id, content, memory_type, tier, importance, emotional_valence, timestamp, topic, is_temporal_landmark, landmark_type, landmark_reason)
-- VALUES
--   ('mem_1', 'student_123', 'First time learning about recursion', 'episodic', 'working', 8, 0.7, 1640000000000, 'recursion', 1, 'first_time', 'First memory in topic: recursion'),
--   ('mem_2', 'student_123', 'Struggled with recursive base cases', 'episodic', 'short_term', 3, -0.3, 1640003600000, 'recursion', 0, NULL, NULL),
--   ('mem_3', 'student_123', 'Finally understood recursion! It clicked!', 'episodic', 'long_term', 9, 0.9, 1640080000000, 'recursion', 1, 'breakthrough', 'Understanding breakthrough');
-- ═══════════════════════════════════════════════════════════════════════════════
