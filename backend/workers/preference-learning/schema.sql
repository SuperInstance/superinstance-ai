-- Preference Learning Database Schema
-- Closed-Loop Generative Pipeline for StudyLoG.AI
-- Uses D1 with pgvector extension support

-- ============================================================================
-- CORE TABLES
-- ============================================================================

-- Preference Events
-- Individual player interactions with assets
CREATE TABLE IF NOT EXISTS preference_events (
  id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL,
  session_id TEXT NOT NULL,
  asset_id TEXT NOT NULL,
  interaction_type TEXT NOT NULL,
  weight REAL NOT NULL,
  asset_metadata TEXT NOT NULL, -- JSON
  dwell_time_ms INTEGER,
  timestamp INTEGER NOT NULL,
  included_in_analysis INTEGER NOT NULL DEFAULT 1,
  context TEXT, -- JSON
  created_at INTEGER NOT NULL,

  -- Indexes for queries
  INDEX idx_player_events (player_id, timestamp DESC),
  INDEX idx_asset_events (asset_id, timestamp),
  INDEX idx_session_events (session_id, timestamp),
  INDEX idx_analysis (included_in_analysis, timestamp)
);

-- Interest Vectors
-- Aggregated preferences per player-asset pair
-- Stores embeddings for similarity search
CREATE TABLE IF NOT EXISTS interest_vectors (
  id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL,
  asset_id TEXT NOT NULL,
  weight REAL NOT NULL,
  embedding TEXT NOT NULL, -- JSON array of floats
  asset_metadata TEXT NOT NULL, -- JSON
  interaction_count INTEGER NOT NULL DEFAULT 1,
  first_interaction INTEGER NOT NULL,
  last_interaction INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,

  -- Unique constraint on player-asset pair
  UNIQUE(player_id, asset_id),

  -- Indexes
  INDEX idx_player_vectors (player_id, ABS(weight) DESC),
  INDEX idx_asset_vectors (asset_id),
  INDEX idx_updated (updated_at)
);

-- Asset Metadata Cache
-- Caches asset metadata to avoid repeated fetches
CREATE TABLE IF NOT EXISTS asset_metadata_cache (
  asset_id TEXT PRIMARY KEY,
  metadata TEXT NOT NULL, -- JSON
  embedding TEXT, -- JSON array (computed embedding)
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,

  INDEX idx_created (created_at)
);

-- ============================================================================
-- PLAYER PROFILES
-- ============================================================================

-- Player Preference Profiles
-- Stores aggregated preference data and analysis results
CREATE TABLE IF NOT EXISTS player_profiles (
  player_id TEXT PRIMARY KEY,

  -- Aggregated weights
  style_weights TEXT, -- JSON: Record<StyleTag, weight>
  category_weights TEXT, -- JSON: Record<AssetCategory, weight>
  color_weights TEXT, -- JSON: Record<colorHex, weight>

  -- Analysis results
  style_summary TEXT,
  primary_styles TEXT, -- JSON array
  secondary_styles TEXT, -- JSON array
  color_palette TEXT, -- JSON
  mood_description TEXT,

  -- Generation parameters
  lora_weights TEXT NOT NULL, -- JSON: LoRAWeightsConfig

  -- Timestamps
  last_updated INTEGER NOT NULL,
  last_analyzed INTEGER,

  -- Confidence and status
  is_ready INTEGER NOT NULL DEFAULT 0,
  confidence REAL NOT NULL DEFAULT 0,

  -- Total counts
  total_interactions INTEGER NOT NULL DEFAULT 0,
  unique_assets INTEGER NOT NULL DEFAULT 0,

  INDEX idx_ready (is_ready, confidence DESC),
  INDEX idx_analyzed (last_analyzed)
);

-- ============================================================================
-- ANALYSIS QUEUE
-- ============================================================================

-- Analysis Queue
-- Players queued for preference analysis
CREATE TABLE IF NOT EXISTS analysis_queue (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  player_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending', -- pending, processing, completed, failed
  queued_at INTEGER NOT NULL,
  started_at INTEGER,
  completed_at INTEGER,
  error TEXT,

  INDEX idx_status (status, queued_at),
  INDEX idx_player (player_id)
);

-- Analysis Errors
-- Logs analysis failures for debugging
CREATE TABLE IF NOT EXISTS analysis_errors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  player_id TEXT NOT NULL,
  stage TEXT NOT NULL,
  error TEXT NOT NULL,
  iterations INTEGER NOT NULL,
  timestamp INTEGER NOT NULL,

  INDEX idx_timestamp (timestamp DESC),
  INDEX idx_player (player_id)
);

-- ============================================================================
-- LORA TRAINING
-- ============================================================================

-- LoRA Training Jobs
-- Tracks personalized LoRA training for players
CREATE TABLE IF NOT EXISTS lora_training_jobs (
  job_id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending', -- pending, running, completed, failed
  progress INTEGER NOT NULL DEFAULT 0,

  -- Training data
  dataset TEXT NOT NULL, -- JSON: PersonalLoRATrainingDataset
  config TEXT NOT NULL, -- JSON: LoRATrainingConfig

  -- Result (when complete)
  result TEXT, -- JSON: { version, loraUrl, metrics, trainedAt }

  -- Error if failed
  error TEXT,

  -- Timestamps
  created_at INTEGER NOT NULL,
  completed_at INTEGER,

  INDEX idx_player_jobs (player_id, created_at DESC),
  INDEX idx_status (status, created_at),
  INDEX idx_running (status, progress)
);

-- Generated Assets
-- Tracks assets generated using preferences
CREATE TABLE IF NOT EXISTS generated_assets (
  id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL,
  generation_request TEXT NOT NULL, -- JSON
  asset_url TEXT,
  asset_data TEXT, -- Base64 for storage
  metadata TEXT NOT NULL, -- JSON: AssetMetadata
  lora_weights_used TEXT NOT NULL, -- JSON
  confidence REAL NOT NULL,
  created_at INTEGER NOT NULL,

  -- Whether player accepted/rejected
  accepted INTEGER,
  feedback TEXT,

  INDEX idx_player_generated (player_id, created_at DESC),
  INDEX idx_accepted (accepted, created_at)
);

-- ============================================================================
-- PRIVACY & SETTINGS
-- ============================================================================

-- Privacy Settings
-- Per-player privacy controls
CREATE TABLE IF NOT EXISTS privacy_settings (
  player_id TEXT PRIMARY KEY,

  -- Tracking permissions
  allow_tracking INTEGER NOT NULL DEFAULT 1,
  allow_personalized_training INTEGER NOT NULL DEFAULT 1,
  allow_anonymous_sharing INTEGER NOT NULL DEFAULT 0,

  -- Data retention
  retention_days INTEGER NOT NULL DEFAULT 365,
  min_data_points INTEGER NOT NULL DEFAULT 10,

  -- Anonymization
  anonymize_embeddings INTEGER NOT NULL DEFAULT 1,

  -- Timestamps
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Data Deletion Requests
-- Tracks GDPR/deletion requests
CREATE TABLE IF NOT EXISTS data_deletion_requests (
  id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL,
  timestamp INTEGER NOT NULL,
  verification_token TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending', -- pending, processing, completed

  -- What to delete
  delete_interactions INTEGER NOT NULL DEFAULT 0,
  delete_profile INTEGER NOT NULL DEFAULT 0,
  delete_personalized_models INTEGER NOT NULL DEFAULT 0,
  delete_training_data INTEGER NOT NULL DEFAULT 0,

  -- Processing
  processed_at INTEGER,
  error TEXT,

  INDEX idx_status (status, timestamp),
  INDEX idx_player (player_id)
);

-- ============================================================================
-- PGVECTOR EXTENSION (if supported)
-- ============================================================================

-- Note: D1 doesn't natively support pgvector, but when this schema
-- is used with Postgres + pgvector, the following tables should be added:

/*
-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- Vector table for similarity search
CREATE TABLE IF NOT EXISTS preference_embeddings (
  id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL,
  asset_id TEXT NOT NULL,
  weight REAL NOT NULL,
  embedding vector(512), -- 512-dimensional embedding
  metadata TEXT, -- JSON

  -- Vector similarity index
  INDEX idx_embedding USING ivfflat (embedding vector_cosine_ops)
);

-- Function to update vector from interest_vectors
CREATE OR REPLACE FUNCTION sync_preference_vector()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO preference_embeddings (id, player_id, asset_id, weight, embedding, metadata)
  VALUES (
    NEW.id,
    NEW.player_id,
    NEW.asset_id,
    NEW.weight,
    '[' || NEW.embedding || ']'::vector,
    NEW.asset_metadata
  )
  ON CONFLICT (id) DO UPDATE SET
    weight = EXCLUDED.weight,
    embedding = EXCLUDED.embedding,
    metadata = EXCLUDED.metadata;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER sync_vector_trigger
AFTER INSERT OR UPDATE ON interest_vectors
FOR EACH ROW
EXECUTE FUNCTION sync_preference_vector();
*/

-- ============================================================================
-- VIEWS FOR COMMON QUERIES
-- ============================================================================

-- Player summary view
CREATE VIEW IF NOT EXISTS player_summary AS
SELECT
  pe.player_id,
  COUNT(*) as total_events,
  COUNT(DISTINCT pe.asset_id) as unique_assets,
  SUM(CASE WHEN pe.weight > 0 THEN 1 ELSE 0 END) as positive_events,
  SUM(CASE WHEN pe.weight < 0 THEN 1 ELSE 0 END) as negative_events,
  AVG(pe.weight) as avg_weight,
  MAX(pe.timestamp) as last_interaction
FROM preference_events pe
GROUP BY pe.player_id;

-- High-interest assets view
CREATE VIEW IF NOT EXISTS high_interest_assets AS
SELECT
  player_id,
  asset_id,
  weight,
  interaction_count,
  last_interaction,
  json_extract(asset_metadata, '$.category') as category,
  json_extract(asset_metadata, '$.styleTags') as style_tags
FROM interest_vectors
WHERE ABS(weight) >= 3.0
ORDER BY player_id, ABS(weight) DESC;

-- Training readiness view
CREATE VIEW IF NOT EXISTS training_ready_players AS
SELECT
  player_id,
  COUNT(*) as high_weight_assets,
  SUM(interaction_count) as total_interactions,
  (last_interaction - first_interaction) as time_span_days
FROM interest_vectors
WHERE weight >= 3.0
GROUP BY player_id
HAVING COUNT(*) >= 100; -- Minimum assets for training

-- ============================================================================
-- INDEXES FOR PERFORMANCE
-- ============================================================================

-- Composite index for common analysis query
CREATE INDEX IF NOT EXISTS idx_player_weight_time
ON preference_events(player_id, weight, timestamp DESC);

-- Index for finding top assets per player
CREATE INDEX IF NOT EXISTS idx_player_top_assets
ON interest_vectors(player_id, ABS(weight) DESC, interaction_count DESC);

-- Index for recent activity
CREATE INDEX IF NOT EXISTS idx_recent_events
ON preference_events(timestamp DESC, included_in_analysis);

-- Index for queue processing
CREATE INDEX IF NOT EXISTS idx_queue_processing
ON analysis_queue(status, queued_at)
WHERE status IN ('pending', 'processing');

-- ============================================================================
-- TRIGGERS FOR MAINTENANCE
-- ============================================================================

-- Update player profile stats when events are added
CREATE TRIGGER IF NOT EXISTS update_profile_on_event
AFTER INSERT ON preference_events
BEGIN
  UPDATE player_profiles
  SET total_interactions = total_interactions + 1,
      last_updated = (SELECT MAX(timestamp) FROM preference_events WHERE player_id = NEW.player_id)
  WHERE player_id = NEW.player_id;
END;

-- Update interest vector timestamp
CREATE TRIGGER IF NOT EXISTS update_vector_timestamp
AFTER UPDATE ON interest_vectors
WHEN NEW.weight != OLD.weight OR NEW.interaction_count != OLD.interaction_count
BEGIN
  UPDATE interest_vectors
  SET updated_at = strftime('%s', 'now')
  WHERE id = NEW.id;
END;
