-- ============================================================================
-- Kid-Powered Game Studio - Database Schema (Cloudflare D1)
-- ============================================================================

-- Users Table
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  email TEXT UNIQUE,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  leonardo_credits_used INTEGER DEFAULT 0
);

-- Game Projects Table
CREATE TABLE IF NOT EXISTS games (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  genre TEXT DEFAULT 'platformer', -- platformer, shooter, defender, zelda
  hero_config TEXT NOT NULL,  -- JSON: {heroColor, heroType, heroName, weapon, etc}
  template_id TEXT DEFAULT NULL,    -- References which template was used
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Generated Assets Table
CREATE TABLE IF NOT EXISTS assets (
  id TEXT PRIMARY KEY,
  game_id TEXT NOT NULL,
  asset_type TEXT NOT NULL,   -- hero_idle, hero_walk, hero_jump, enemy1, tileset, background
  leonardo_id TEXT,             -- Leonardo generation ID for tracking
  prompt TEXT NOT NULL,
  seed INTEGER NOT NULL,       -- For deterministic regeneration
  status TEXT DEFAULT 'pending', -- pending, generating, completed, failed
  r2_url TEXT,                 -- R2 URL of the final processed asset
  godot_metadata TEXT,        -- Godot .tres or sprite sheet data
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE
);

-- Generation Queue (for rate limiting and batching)
CREATE TABLE IF NOT EXISTS generation_queue (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  asset_id TEXT NOT NULL,
  priority INTEGER DEFAULT 5,    -- 1=high, 5=normal, 10=low
  enqueued_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  processed_at DATETIME,
  FOREIGN KEY (asset_id) REFERENCES assets(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_assets_game_id ON assets(game_id);
CREATE INDEX IF NOT EXISTS idx_assets_status ON assets(status);
CREATE INDEX IF NOT EXISTS idx_queue_user_priority ON generation_queue(user_id, priority, enqueued_at);
CREATE INDEX IF NOT EXISTS idx_games_user_id ON games(user_id);
CREATE INDEX IF NOT EXISTS idx_games_created_at ON games(created_at DESC);

-- Trigger to update games table when assets are generated
CREATE TRIGGER IF NOT EXISTS update_game_timestamp_on_asset_completion
  AFTER UPDATE OF assets ON status
BEGIN
  UPDATE games
  SET updated_at = CURRENT_TIMESTAMP
  WHERE id IN (SELECT game_id FROM assets WHERE id IN (SELECT asset_id FROM new.changed))
  AND id = (SELECT game_id FROM assets WHERE id IN (SELECT asset_id FROM new.changed));
