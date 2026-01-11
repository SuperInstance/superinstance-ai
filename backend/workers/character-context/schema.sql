-- ═══════════════════════════════════════════════════════════════════════════════
-- Character Context Library Schema
-- ═══════════════════════════════════════════════════════════════════════════════
--
-- Stage 1: Context Library for LoRA Training Pipeline
-- Character sheet source of truth with version tracking and maturity metrics.
--
-- ═══════════════════════════════════════════════════════════════════════════════

-- ═══════════════════════════════════════════════════════════════════════════════
-- Character Sheets Table
-- ═══════════════════════════════════════════════════════════════════════════════
-- Central storage for character/agent configurations with version tracking.

CREATE TABLE IF NOT EXISTS character_sheets (
  -- Primary identification
  character_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,

  -- Version control
  version INTEGER NOT NULL DEFAULT 1,
  parent_version INTEGER, -- For version history tracking

  -- Base model configuration
  base_model TEXT NOT NULL, -- e.g., "meta-llama/Llama-3.1-8B"
  base_model_provider TEXT NOT NULL, -- e.g., "cloudflare", "openai", "anthropic"

  -- Character definition
  system_prompt TEXT,
  personality_traits TEXT, -- JSON: {traits: [{name, strength}]}
  knowledge_base TEXT, -- JSON: {topics: [{name, confidence}]}
  behavior_patterns TEXT, -- JSON: patterns for different contexts

  -- Interaction tracking
  interaction_count INTEGER DEFAULT 0,
  session_count INTEGER DEFAULT 0,
  total_tokens_generated INTEGER DEFAULT 0,

  -- Maturity settings
  maturity_threshold INTEGER DEFAULT 5000,
  maturity_level INTEGER DEFAULT 0, -- 0-5 based on interaction milestones
  last_training_at INTEGER, -- Timestamp of last LoRA training

  -- Current LoRA adapter
  current_lora_adapter TEXT, -- Reference to active adapter_id

  -- Product association
  product TEXT NOT NULL, -- 'studylog', 'dmlog', 'makerlog', etc.
  character_type TEXT NOT NULL, -- 'tutor', 'npc', 'agent', 'companion'

  -- Metadata
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  created_by TEXT, -- User or system that created the character
  is_active INTEGER DEFAULT 1,
  is_public INTEGER DEFAULT 0, -- For marketplace sharing

  FOREIGN KEY (current_lora_adapter) REFERENCES lora_adapters(adapter_id)
);

-- Indexes for common queries
CREATE INDEX IF NOT EXISTS idx_character_sheets_name ON character_sheets(name);
CREATE INDEX IF NOT EXISTS idx_character_sheets_product ON character_sheets(product);
CREATE INDEX IF NOT EXISTS idx_character_sheets_type ON character_sheets(character_type);
CREATE INDEX IF NOT EXISTS idx_character_sheets_active ON character_sheets(is_active);
CREATE INDEX IF NOT EXISTS idx_character_sheets_public ON character_sheets(is_public);
CREATE INDEX IF NOT EXISTS idx_character_sheets_lora ON character_sheets(current_lora_adapter);

-- Composite index for maturity checking
CREATE INDEX IF NOT EXISTS idx_character_sheets_maturity ON character_sheets(
  is_active, maturity_level, interaction_count
);

-- ═══════════════════════════════════════════════════════════════════════════════
-- Character Version History
-- ═══════════════════════════════════════════════════════════════════════════════
-- Track all versions of a character for rollback and analysis.

CREATE TABLE IF NOT EXISTS character_version_history (
  history_id TEXT PRIMARY KEY,
  character_id TEXT NOT NULL,
  version INTEGER NOT NULL,
  character_snapshot TEXT NOT NULL, -- JSON: full character state at this version
  change_reason TEXT,
  changed_by TEXT,
  created_at INTEGER NOT NULL,

  FOREIGN KEY (character_id) REFERENCES character_sheets(character_id)
);

CREATE INDEX IF NOT EXISTS idx_character_version_history_character ON character_version_history(character_id);
CREATE INDEX IF NOT EXISTS idx_character_version_history_version ON character_version_history(version);

-- ═══════════════════════════════════════════════════════════════════════════════
-- Interaction Logs
-- ═══════════════════════════════════════════════════════════════════════════════
-- Log individual interactions for maturity tracking and training data.

CREATE TABLE IF NOT EXISTS character_interactions (
  interaction_id TEXT PRIMARY KEY,
  character_id TEXT NOT NULL,
  session_id TEXT,
  user_id TEXT,

  -- Interaction content
  user_message TEXT NOT NULL,
  character_response TEXT NOT NULL,

  -- Metadata
  timestamp INTEGER NOT NULL,
  context_type TEXT, -- 'tutorial', 'practice', 'assessment', etc.
  module TEXT,
  tokens_used INTEGER,

  -- Quality indicators
  user_rating INTEGER, -- 1-5
  was_helpful INTEGER,
  feedback TEXT,

  -- Training data link
  training_record_id TEXT, -- Link to training_collector record

  FOREIGN KEY (character_id) REFERENCES character_sheets(character_id)
);

CREATE INDEX IF NOT EXISTS idx_character_interactions_character ON character_interactions(character_id);
CREATE INDEX IF NOT EXISTS idx_character_interactions_timestamp ON character_interactions(timestamp);
CREATE INDEX IF NOT EXISTS idx_character_interactions_session ON character_interactions(session_id);
CREATE INDEX IF NOT EXISTS idx_character_interactions_training ON character_interactions(training_record_id);

-- Composite index for recent interactions query
CREATE INDEX IF NOT EXISTS idx_character_interactions_recent ON character_interactions(
  character_id, timestamp DESC
);

-- ═══════════════════════════════════════════════════════════════════════════════
-- Interaction Embeddings (Stage 2: Semantic Memory)
-- ═══════════════════════════════════════════════════════════════════════════════
-- Store embeddings for RAG-based training data retrieval.

CREATE TABLE IF NOT EXISTS interaction_embeddings (
  embedding_id TEXT PRIMARY KEY,
  interaction_id TEXT NOT NULL,
  character_id TEXT NOT NULL,

  -- Embedding data
  embedding_model TEXT NOT NULL, -- e.g., "text-embedding-3-small"
  embedding_dimension INTEGER NOT NULL,
  -- Note: Actual vectors stored in Vectorize, this is metadata

  -- Quality flags
  quality_score REAL, -- 0-1
  is_training_sample INTEGER DEFAULT 0,
  is_duplicate INTEGER DEFAULT 0,
  duplicate_of TEXT, -- Reference to canonical interaction

  -- Clustering for deduplication
  cluster_id TEXT,
  cluster_similarity REAL,

  created_at INTEGER NOT NULL,

  FOREIGN KEY (interaction_id) REFERENCES character_interactions(interaction_id),
  FOREIGN KEY (character_id) REFERENCES character_sheets(character_id)
);

CREATE INDEX IF NOT EXISTS idx_interaction_embeddings_character ON interaction_embeddings(character_id);
CREATE INDEX IF NOT EXISTS idx_interaction_embeddings_quality ON interaction_embeddings(quality_score);
CREATE INDEX IF NOT EXISTS idx_interaction_embeddings_training ON interaction_embeddings(is_training_sample);
CREATE INDEX IF NOT EXISTS idx_interaction_embeddings_cluster ON interaction_embeddings(cluster_id);

-- ═══════════════════════════════════════════════════════════════════════════════
-- LoRA Adapters (Stage 3: Training Output)
-- ═══════════════════════════════════════════════════════════════════════════════
-- Store metadata for trained LoRA adapters.

CREATE TABLE IF NOT EXISTS lora_adapters (
  adapter_id TEXT PRIMARY KEY,
  character_id TEXT NOT NULL,
  character_version INTEGER NOT NULL,

  -- Model configuration
  base_model TEXT NOT NULL,
  rank INTEGER NOT NULL DEFAULT 16,
  alpha INTEGER NOT NULL DEFAULT 32,
  dropout REAL DEFAULT 0.05,
  target_modules TEXT, -- JSON: array of module names

  -- Storage
  r2_key TEXT NOT NULL, -- Storage location in R2
  file_size_bytes INTEGER,

  -- Training job reference
  training_job_id TEXT NOT NULL,

  -- Validation metrics
  validation_metrics TEXT, -- JSON: {loss, perplexity, accuracy, sample_scores}
  training_metrics TEXT, -- JSON: {epochs, steps, training_time}

  -- Deployment status
  is_active INTEGER DEFAULT 0,
  is_canary INTEGER DEFAULT 0, -- A/B testing
  canary_percentage INTEGER DEFAULT 0,

  -- Timestamps
  created_at INTEGER NOT NULL,
  promoted_at INTEGER,
  deprecated_at INTEGER,

  FOREIGN KEY (character_id) REFERENCES character_sheets(character_id),
  FOREIGN KEY (training_job_id) REFERENCES lora_training_jobs(job_id)
);

CREATE INDEX IF NOT EXISTS idx_lora_adapters_character ON lora_adapters(character_id);
CREATE INDEX IF NOT EXISTS idx_lora_adapters_active ON lora_adapters(is_active);
CREATE INDEX IF NOT EXISTS idx_lora_adapters_canary ON lora_adapters(is_canary);
CREATE INDEX IF NOT EXISTS idx_lora_adapters_training ON lora_adapters(training_job_id);

-- ═══════════════════════════════════════════════════════════════════════════════
-- LoRA Training Jobs (Stage 3: Training Queue)
-- ═══════════════════════════════════════════════════════════════════════════════
-- Queue and track LoRA training jobs.

CREATE TABLE IF NOT EXISTS lora_training_jobs (
  job_id TEXT PRIMARY KEY,
  character_id TEXT NOT NULL,
  character_version INTEGER NOT NULL,

  -- Training configuration
  base_model TEXT NOT NULL,
  training_config TEXT NOT NULL, -- JSON: full training config

  -- Data stats
  training_data_count INTEGER NOT NULL,
  train_test_split REAL,

  -- Job status
  status TEXT NOT NULL, -- 'pending', 'running', 'completed', 'failed', 'validating'
  priority INTEGER DEFAULT 0, -- Higher priority jobs run first

  -- Execution tracking
  submitted_at INTEGER NOT NULL,
  started_at INTEGER,
  completed_at INTEGER,

  -- Location and resources
  training_location TEXT, -- 'local', 'cloudflare', 'aws', 'gcp'
  worker_id TEXT, -- ID of worker processing the job

  -- Results
  output_adapter_id TEXT,
  validation_metrics TEXT, -- JSON: validation results
  error_message TEXT,

  FOREIGN KEY (character_id) REFERENCES character_sheets(character_id)
);

CREATE INDEX IF NOT EXISTS idx_lora_training_jobs_character ON lora_training_jobs(character_id);
CREATE INDEX IF NOT EXISTS idx_lora_training_jobs_status ON lora_training_jobs(status);
CREATE INDEX IF NOT EXISTS idx_lora_training_jobs_priority ON lora_training_jobs(priority, submitted_at);

-- ═══════════════════════════════════════════════════════════════════════════════
-- A/B Tests (Stage 4: Adapter Testing)
-- ═══════════════════════════════════════════════════════════════════════════════
-- Track A/B tests for adapter performance comparison.

CREATE TABLE IF NOT EXISTS lora_ab_tests (
  test_id TEXT PRIMARY KEY,
  character_id TEXT NOT NULL,

  -- Adapters being tested
  adapter_a TEXT NOT NULL,
  adapter_b TEXT NOT NULL,

  -- Test configuration
  split_percentage INTEGER NOT NULL, -- Percentage of traffic to adapter B
  min_sample_size INTEGER DEFAULT 100,
  test_duration_ms INTEGER,

  -- Test tracking
  status TEXT NOT NULL, -- 'running', 'completed', 'cancelled'
  started_at INTEGER NOT NULL,
  ended_at INTEGER,

  -- Results
  winner TEXT,
  confidence_level REAL, -- Statistical confidence in winner
  metrics_a TEXT, -- JSON: latency, error_rate, satisfaction, tokens
  metrics_b TEXT,
  total_requests INTEGER DEFAULT 0,

  FOREIGN KEY (character_id) REFERENCES character_sheets(character_id),
  FOREIGN KEY (adapter_a) REFERENCES lora_adapters(adapter_id),
  FOREIGN KEY (adapter_b) REFERENCES lora_adapters(adapter_id)
);

CREATE INDEX IF NOT EXISTS idx_lora_ab_tests_character ON lora_ab_tests(character_id);
CREATE INDEX IF NOT EXISTS idx_lora_ab_tests_status ON lora_ab_tests(status);

-- ═══════════════════════════════════════════════════════════════════════════════
-- Adapter Performance Metrics
-- ═══════════════════════════════════════════════════════════════════════════════
-- Track per-request metrics for adapters.

CREATE TABLE IF NOT EXISTS adapter_performance_metrics (
  metric_id TEXT PRIMARY KEY,
  adapter_id TEXT NOT NULL,
  character_id TEXT NOT NULL,
  ab_test_id TEXT, -- Optional: link to A/B test

  -- Request info
  request_id TEXT NOT NULL,
  timestamp INTEGER NOT NULL,

  -- Metrics
  latency_ms INTEGER NOT NULL,
  tokens_generated INTEGER,
  error_occurred INTEGER DEFAULT 0,
  error_type TEXT,

  -- User feedback
  user_rating INTEGER,
  was_helpful INTEGER,

  FOREIGN KEY (adapter_id) REFERENCES lora_adapters(adapter_id),
  FOREIGN KEY (character_id) REFERENCES character_sheets(character_id),
  FOREIGN KEY (ab_test_id) REFERENCES lora_ab_tests(test_id)
);

CREATE INDEX IF NOT EXISTS idx_adapter_metrics_adapter ON adapter_performance_metrics(adapter_id);
CREATE INDEX IF NOT EXISTS idx_adapter_metrics_timestamp ON adapter_performance_metrics(timestamp);
CREATE INDEX IF NOT EXISTS idx_adapter_metrics_ab_test ON adapter_performance_metrics(ab_test_id);

-- ═══════════════════════════════════════════════════════════════════════════════
-- Maturity Milestones
-- ═══════════════════════════════════════════════════════════════════════════════
-- Define maturity thresholds for different character types.

CREATE TABLE IF NOT EXISTS maturity_thresholds (
  threshold_id TEXT PRIMARY KEY,
  character_type TEXT NOT NULL,
  product TEXT NOT NULL,

  -- Interaction thresholds
  level_1_threshold INTEGER NOT NULL, -- Basic patterns
  level_2_threshold INTEGER NOT NULL, -- Distinct traits
  level_3_threshold INTEGER NOT NULL, -- Ready for LoRA
  level_4_threshold INTEGER NOT NULL, -- Second-gen LoRA
  level_5_threshold INTEGER NOT NULL, -- Distillation candidate

  UNIQUE(character_type, product)
);

-- Insert default thresholds
INSERT OR IGNORE INTO maturity_thresholds VALUES (
  'default_tutor',
  'tutor',
  'studylog',
  200,    -- Level 1
  1000,   -- Level 2
  2500,   -- Level 3 (LoRA ready)
  5000,   -- Level 4
  15000   -- Level 5
);

INSERT OR IGNORE INTO maturity_thresholds VALUES (
  'default_npc',
  'npc',
  'dmlog',
  500,    -- Level 1
  2500,   -- Level 2
  5000,   -- Level 3 (LoRA ready)
  10000,  -- Level 4
  25000   -- Level 5
);

INSERT OR IGNORE INTO maturity_thresholds VALUES (
  'default_agent',
  'agent',
  'ranch',
  1000,   -- Level 1
  5000,   -- Level 2
  10000,  -- Level 3 (LoRA ready)
  25000,  -- Level 4
  50000   -- Level 5
);

-- ═══════════════════════════════════════════════════════════════════════════════
-- Useful Queries
-- ═══════════════════════════════════════════════════════════════════════════════

-- Get characters ready for training (at maturity threshold)
-- SELECT cs.character_id, cs.name, cs.interaction_count, mt.level_3_threshold
-- FROM character_sheets cs
-- JOIN maturity_thresholds mt ON cs.character_type = mt.character_type AND cs.product = mt.product
-- WHERE cs.is_active = 1
--   AND cs.interaction_count >= mt.level_3_threshold
--   AND (cs.last_training_at IS NULL OR cs.last_training_at < ?);

-- Get character maturity level
-- SELECT
--   cs.character_id,
--   cs.interaction_count,
--   CASE
--     WHEN cs.interaction_count < mt.level_1_threshold THEN 0
--     WHEN cs.interaction_count < mt.level_2_threshold THEN 1
--     WHEN cs.interaction_count < mt.level_3_threshold THEN 2
--     WHEN cs.interaction_count < mt.level_4_threshold THEN 3
--     WHEN cs.interaction_count < mt.level_5_threshold THEN 4
--     ELSE 5
--   END as maturity_level
-- FROM character_sheets cs
-- JOIN maturity_thresholds mt ON cs.character_type = mt.character_type AND cs.product = mt.product
-- WHERE cs.character_id = ?;

-- Get training data for a character (high quality, non-duplicate)
-- SELECT i.interaction_id, i.user_message, i.character_response,
--   e.quality_score, i.context_type, i.module
-- FROM character_interactions i
-- LEFT JOIN interaction_embeddings e ON i.interaction_id = e.interaction_id
-- WHERE i.character_id = ?
--   AND (e.is_duplicate IS NULL OR e.is_duplicate = 0)
--   AND (e.quality_score IS NULL OR e.quality_score >= 0.7)
-- ORDER BY i.timestamp DESC
-- LIMIT ?;
