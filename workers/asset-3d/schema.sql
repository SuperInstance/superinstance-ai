-- Asset 3D Worker Database Schema
-- For D1 Database (SQLite compatible)

-- Assets table: Track all generated 3D assets
CREATE TABLE IF NOT EXISTS assets (
  asset_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  product TEXT NOT NULL, -- 'studylog' or 'dmlog'
  mode TEXT NOT NULL, -- 'text-to-3d' or 'image-to-3d'
  tier TEXT NOT NULL, -- 'low', 'medium', 'high'
  provider TEXT NOT NULL, -- 'meshy', 'tripo', 'csm'
  status TEXT NOT NULL, -- 'pending', 'processing', 'completed', 'failed'
  prompt TEXT NOT NULL,
  format TEXT NOT NULL, -- 'glb', 'gltf', 'obj', etc.
  vertices INTEGER,
  triangles INTEGER,
  file_size INTEGER,
  cost REAL NOT NULL DEFAULT 0,
  r2_key TEXT,
  created_at INTEGER NOT NULL,
  completed_at INTEGER,
  INDEX idx_user_assets (user_id, created_at),
  INDEX idx_product (product),
  INDEX idx_status (status)
);

-- Asset metadata: Extended metadata for each asset
CREATE TABLE IF NOT EXISTS asset_metadata (
  asset_id TEXT PRIMARY KEY REFERENCES assets(asset_id) ON DELETE CASCADE,
  dimensions_x REAL,
  dimensions_y REAL,
  dimensions_z REAL,
  material_count INTEGER,
  texture_count INTEGER,
  has_animations INTEGER DEFAULT 0,
  bone_count INTEGER,
  bbox_min_x REAL,
  bbox_min_y REAL,
  bbox_min_z REAL,
  bbox_max_x REAL,
  bbox_max_y REAL,
  bbox_max_z REAL,
  tags TEXT, -- JSON array as string
  style TEXT,
  auto_rigged INTEGER DEFAULT 0
);

-- Voxel data: Track voxelized assets
CREATE TABLE IF NOT EXISTS voxel_assets (
  asset_id TEXT PRIMARY KEY REFERENCES assets(asset_id) ON DELETE CASCADE,
  dimensions_x INTEGER NOT NULL,
  dimensions_y INTEGER NOT NULL,
  dimensions_z INTEGER NOT NULL,
  voxel_count INTEGER NOT NULL,
  palette_size INTEGER NOT NULL,
  format TEXT NOT NULL, -- 'vox', 'qb', 'json'
  r2_key TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

-- Voxel block mappings: Store block type mappings per asset
CREATE TABLE IF NOT EXISTS voxel_mappings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  asset_id TEXT NOT NULL REFERENCES assets(asset_id) ON DELETE CASCADE,
  color_hex TEXT NOT NULL,
  block_type TEXT NOT NULL, -- 'stone', 'dirt', 'wood', etc.
  voxel_count INTEGER NOT NULL,
  INDEX idx_asset_mappings (asset_id)
);

-- Analytics events: Track all analytics events
CREATE TABLE IF NOT EXISTS analytics (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL, -- 'generation_started', 'generation_completed', 'generation_failed', 'cache_hit', 'cache_miss'
  asset_id TEXT,
  user_id TEXT,
  product TEXT,
  mode TEXT,
  tier TEXT,
  provider TEXT,
  cost REAL,
  duration INTEGER, -- milliseconds
  status TEXT,
  error_code TEXT,
  timestamp INTEGER NOT NULL,
  INDEX idx_type (type),
  INDEX idx_timestamp (timestamp),
  INDEX idx_user_events (user_id, timestamp),
  INDEX idx_asset_events (asset_id)
);

-- Cost tracking: Aggregate costs per user
CREATE TABLE IF NOT EXISTS costs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  product TEXT,
  asset_id TEXT REFERENCES assets(asset_id) ON DELETE SET NULL,
  operation TEXT NOT NULL, -- 'generation', 'storage', 'processing', 'transfer', 'voxelization'
  provider TEXT,
  amount REAL NOT NULL,
  currency TEXT DEFAULT 'USD',
  timestamp INTEGER NOT NULL,
  INDEX idx_user_costs (user_id, timestamp),
  INDEX idx_provider_costs (provider, timestamp)
);

-- Cache stats: Track cache performance
CREATE TABLE IF NOT EXISTS cache_stats (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cache_key TEXT NOT NULL,
  hit_count INTEGER DEFAULT 0,
  last_accessed INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  size INTEGER,
  INDEX idx_cache_key (cache_key),
  INDEX idx_expiration (expires_at)
);

-- Batch jobs: Track batch generation jobs
CREATE TABLE IF NOT EXISTS batch_jobs (
  batch_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  total_requests INTEGER NOT NULL,
  completed_requests INTEGER DEFAULT 0,
  failed_requests INTEGER DEFAULT 0,
  status TEXT NOT NULL, -- 'processing', 'completed', 'partial', 'failed'
  total_cost REAL DEFAULT 0,
  callback_url TEXT,
  created_at INTEGER NOT NULL,
  completed_at INTEGER,
  INDEX idx_user_batches (user_id, created_at),
  INDEX idx_status (status)
);

-- Batch job items: Individual items in a batch
CREATE TABLE IF NOT EXISTS batch_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  batch_id TEXT NOT NULL REFERENCES batch_jobs(batch_id) ON DELETE CASCADE,
  asset_id TEXT REFERENCES assets(asset_id) ON DELETE SET NULL,
  request_data TEXT NOT NULL, -- JSON
  status TEXT NOT NULL,
  error TEXT,
  INDEX idx_batch_items (batch_id),
  INDEX idx_asset_id (asset_id)
);

-- Webhooks: Store webhook configurations
CREATE TABLE IF NOT EXISTS webhooks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  url TEXT NOT NULL,
  secret TEXT,
  events TEXT NOT NULL, -- JSON array of events to subscribe to
  active INTEGER DEFAULT 1,
  created_at INTEGER NOT NULL,
  last_triggered INTEGER,
  INDEX idx_user_webhooks (user_id)
);

-- Rate limiting: Track API usage
CREATE TABLE IF NOT EXISTS rate_limits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  request_count INTEGER DEFAULT 1,
  window_start INTEGER NOT NULL,
  window_size INTEGER DEFAULT 60, -- seconds
  INDEX idx_user_rate_limit (user_id, window_start)
);

-- Feature flags: Store feature flag values
CREATE TABLE IF NOT EXISTS feature_flags (
  flag_name TEXT PRIMARY KEY,
  enabled INTEGER NOT NULL DEFAULT 1,
  description TEXT,
  updated_at INTEGER NOT NULL
);

-- Insert default feature flags
INSERT OR IGNORE INTO feature_flags (flag_name, enabled, description, updated_at) VALUES
  ('enable_voxelization', 1, 'Enable voxel conversion for Luanti blocks', strftime('%s', 'now')),
  ('enable_auto_rig', 1, 'Enable auto-rigging for animation', strftime('%s', 'now')),
  ('enable_texture_atlas', 1, 'Enable texture atlas generation', strftime('%s', 'now')),
  ('enable_batch_processing', 1, 'Enable batch processing support', strftime('%s', 'now')),
  ('enable_webhooks', 1, 'Enable webhook notifications', strftime('%s', 'now')),
  ('enable_godot_hot_reload', 1, 'Enable Godot hot reload via WebSocket', strftime('%s', 'now')),
  ('enable_fallback_providers', 1, 'Enable fallback to alternative providers', strftime('%s', 'now'));

-- Provider status: Track provider health
CREATE TABLE IF NOT EXISTS provider_health (
  provider TEXT PRIMARY KEY,
  is_healthy INTEGER DEFAULT 1,
  last_check INTEGER NOT NULL,
  error_count INTEGER DEFAULT 0,
  last_error TEXT,
  response_time_ms INTEGER,
  uptime_percentage REAL DEFAULT 100
);

-- User quotas: Track user generation quotas
CREATE TABLE IF NOT EXISTS user_quotas (
  user_id TEXT PRIMARY KEY,
  product TEXT,
  quota_limit INTEGER NOT NULL DEFAULT 100,
  quota_used INTEGER DEFAULT 0,
  quota_reset INTEGER NOT NULL,
  tier TEXT DEFAULT 'free', -- 'free', 'pro', 'enterprise'
  INDEX idx_reset (quota_reset)
);
