-- ============================================================================
-- Community Marketplace Database Schema
-- ============================================================================

-- ============================================================================
-- Users & Authentication
-- ============================================================================

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  avatar_url TEXT,
  bio TEXT,
  website TEXT,
  github TEXT,
  twitter TEXT,

  -- Verification
  verified BOOLEAN DEFAULT FALSE,
  premium BOOLEAN DEFAULT FALSE,
  premium_expires_at INTEGER,

  -- Credits system
  credits_balance INTEGER DEFAULT 0,
  credits_earned INTEGER DEFAULT 0,
  credits_spent INTEGER DEFAULT 0,

  -- Reputation
  reputation_score INTEGER DEFAULT 0,
  reputation_level INTEGER DEFAULT 1,

  -- Stats
  followers_count INTEGER DEFAULT 0,
  following_count INTEGER DEFAULT 0,
  items_published INTEGER DEFAULT 0,
  total_downloads INTEGER DEFAULT 0,
  total_reviews INTEGER DEFAULT 0,

  -- Timestamps
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  last_active_at INTEGER NOT NULL,

  -- Settings
  settings_json TEXT, -- JSON for preferences
  privacy_settings TEXT, -- JSON for privacy controls

  INDEX idx_username (username),
  INDEX idx_email (email),
  INDEX idx_reputation (reputation_score DESC),
  INDEX idx_created (created_at DESC)
);

-- ============================================================================
-- Marketplace Items
-- ============================================================================

CREATE TABLE IF NOT EXISTS marketplace_items (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,

  -- Basic Info
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  long_description TEXT,

  -- Classification
  type TEXT NOT NULL, -- ContentType enum
  category TEXT NOT NULL, -- ContentCategory enum
  tags TEXT, -- JSON array

  -- Creator
  creator_id TEXT NOT NULL REFERENCES users(id),

  -- Media
  thumbnail_url TEXT NOT NULL,
  screenshots TEXT, -- JSON array
  videos TEXT, -- JSON array
  demo_url TEXT,

  -- Metrics
  rating REAL DEFAULT 0,
  review_count INTEGER DEFAULT 0,
  downloads INTEGER DEFAULT 0,
  views INTEGER DEFAULT 0,
  likes INTEGER DEFAULT 0,
  bookmarks INTEGER DEFAULT 0,

  -- Pricing
  price REAL DEFAULT 0,
  currency TEXT DEFAULT 'USD',
  free BOOLEAN DEFAULT TRUE,

  -- Versioning
  version TEXT DEFAULT '1.0.0',
  godot_versions TEXT, -- JSON array
  min_godot_version TEXT,

  -- Files
  file_size INTEGER DEFAULT 0,
  file_count INTEGER DEFAULT 0,
  storage_key TEXT NOT NULL,
  dependencies TEXT, -- JSON array

  -- License
  license TEXT DEFAULT 'MIT',
  commercial_use BOOLEAN DEFAULT TRUE,
  redistribution_allowed BOOLEAN DEFAULT TRUE,

  -- Moderation
  status TEXT DEFAULT 'draft', -- draft, pending, approved, rejected
  featured BOOLEAN DEFAULT FALSE,
  curated BOOLEAN DEFAULT FALSE,
  moderation_note TEXT,
  moderated_at INTEGER,
  moderated_by TEXT REFERENCES users(id),

  -- Timestamps
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  published_at INTEGER,
  last_downloaded_at INTEGER,

  -- Search optimization
  search_vector TEXT, -- For full-text search
  embedding_id TEXT, -- Vectorize index reference

  INDEX idx_type (type),
  INDEX idx_category (category),
  INDEX idx_creator (creator_id),
  INDEX idx_rating (rating DESC),
  INDEX idx_downloads (downloads DESC),
  INDEX idx_created (created_at DESC),
  INDEX idx_status (status),
  INDEX idx_featured (featured),
  INDEX idx_free (free),
  INDEX idx_search (type, category, status, rating DESC)
);

-- ============================================================================
-- Item Versions
-- ============================================================================

CREATE TABLE IF NOT EXISTS item_versions (
  id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL REFERENCES marketplace_items(id) ON DELETE CASCADE,

  version TEXT NOT NULL,
  changelog TEXT,
  file_size INTEGER NOT NULL,
  storage_key TEXT NOT NULL,
  godot_versions TEXT, -- JSON array
  breaking_changes BOOLEAN DEFAULT FALSE,

  download_count INTEGER DEFAULT 0,
  created_at INTEGER NOT NULL,

  UNIQUE(item_id, version),
  INDEX idx_item_id (item_id),
  INDEX idx_created (created_at DESC)
);

-- ============================================================================
-- Reviews and Ratings
-- ============================================================================

CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL REFERENCES marketplace_items(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id),

  rating INTEGER NOT NULL CHECK(rating >= 1 AND rating <= 5),
  title TEXT NOT NULL,
  content TEXT NOT NULL,

  helpful INTEGER DEFAULT 0,
  not_helpful INTEGER DEFAULT 0,

  verified_purchase BOOLEAN DEFAULT FALSE,

  developer_reply TEXT,
  developer_replied_at INTEGER,

  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,

  UNIQUE(item_id, user_id),
  INDEX idx_item_id (item_id),
  INDEX idx_user_id (user_id),
  INDEX idx_rating (rating),
  INDEX idx_created (created_at DESC),
  INDEX idx_helpful (helpful DESC)
);

-- ============================================================================
-- Review Categories (detailed ratings)
-- ============================================================================

CREATE TABLE IF NOT EXISTS review_categories (
  id TEXT PRIMARY KEY,
  review_id TEXT NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,

  category TEXT NOT NULL, -- quality, usability, documentation, performance, etc.
  rating INTEGER NOT NULL CHECK(rating >= 1 AND rating <= 5),

  INDEX idx_review_id (review_id)
);

-- ============================================================================
-- User Downloads
-- ============================================================================

CREATE TABLE IF NOT EXISTS downloads (
  id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL REFERENCES marketplace_items(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id),
  version TEXT NOT NULL,

  file_size INTEGER NOT NULL,
  download_count INTEGER DEFAULT 1,

  created_at INTEGER NOT NULL,
  last_downloaded_at INTEGER NOT NULL,

  UNIQUE(item_id, user_id),
  INDEX idx_item_id (item_id),
  INDEX idx_user_id (user_id),
  INDEX idx_created (created_at DESC)
);

-- ============================================================================
-- User Bookmarks/Favorites
-- ============================================================================

CREATE TABLE IF NOT EXISTS bookmarks (
  id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL REFERENCES marketplace_items(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id),

  notes TEXT,
  created_at INTEGER NOT NULL,

  UNIQUE(item_id, user_id),
  INDEX idx_user_id (user_id),
  INDEX idx_item_id (item_id),
  INDEX idx_created (created_at DESC)
);

-- ============================================================================
-- Social: Followers
-- ============================================================================

CREATE TABLE IF NOT EXISTS followers (
  follower_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  following_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,

  created_at INTEGER NOT NULL,

  PRIMARY KEY (follower_id, following_id),
  INDEX idx_following (following_id),
  INDEX idx_follower (follower_id)
);

-- ============================================================================
-- Social: Likes
-- ============================================================================

CREATE TABLE IF NOT EXISTS likes (
  id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL REFERENCES marketplace_items(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id),

  created_at INTEGER NOT NULL,

  UNIQUE(item_id, user_id),
  INDEX idx_item_id (item_id),
  INDEX idx_user_id (user_id)
);

-- ============================================================================
-- Collections (User-curated)
-- ============================================================================

CREATE TABLE IF NOT EXISTS collections (
  id TEXT PRIMARY KEY,
  creator_id TEXT NOT NULL REFERENCES users(id),

  title TEXT NOT NULL,
  description TEXT,
  thumbnail_url TEXT,

  private BOOLEAN DEFAULT FALSE,
  featured BOOLEAN DEFAULT FALSE,

  items_count INTEGER DEFAULT 0,
  followers_count INTEGER DEFAULT 0,

  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,

  INDEX idx_creator (creator_id),
  INDEX idx_featured (featured),
  INDEX idx_private (private)
);

-- ============================================================================
-- Collection Items
-- ============================================================================

CREATE TABLE IF NOT EXISTS collection_items (
  collection_id TEXT NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL REFERENCES marketplace_items(id) ON DELETE CASCADE,

  added_at INTEGER NOT NULL,
  order_index INTEGER DEFAULT 0,

  PRIMARY KEY (collection_id, item_id),
  INDEX idx_collection (collection_id, order_index)
);

-- ============================================================================
-- Collection Followers
-- ============================================================================

CREATE TABLE IF NOT EXISTS collection_followers (
  collection_id TEXT NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,

  created_at INTEGER NOT NULL,

  PRIMARY KEY (collection_id, user_id),
  INDEX idx_collection (collection_id)
);

-- ============================================================================
-- Notifications
-- ============================================================================

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),

  type TEXT NOT NULL, -- update_available, new_review, follower, sale, featured, etc.
  title TEXT NOT NULL,
  message TEXT NOT NULL,

  data TEXT, -- JSON for additional data
  action_url TEXT,
  action_label TEXT,

  read BOOLEAN DEFAULT FALSE,
  created_at INTEGER NOT NULL,

  INDEX idx_user_id (user_id, read, created_at DESC),
  INDEX idx_created (created_at DESC)
);

-- ============================================================================
-- Reputation Events
-- ============================================================================

CREATE TABLE IF NOT EXISTS reputation_events (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),

  type TEXT NOT NULL, -- review_received, download_milestone, helpful_vote, etc.
  amount INTEGER NOT NULL,
  description TEXT,

  source_type TEXT, -- review, download, etc.
  source_id TEXT,

  created_at INTEGER NOT NULL,

  INDEX idx_user_id (user_id, created_at DESC)
);

-- ============================================================================
-- Moderation Queue
-- ============================================================================

CREATE TABLE IF NOT EXISTS moderation_queue (
  id TEXT PRIMARY KEY,
  item_id TEXT REFERENCES marketplace_items(id),
  review_id TEXT REFERENCES reviews(id),
  user_id TEXT REFERENCES users(id),

  type TEXT NOT NULL, -- new_item, review_report, user_report, etc.
  status TEXT DEFAULT 'pending', -- pending, approved, rejected, in_review

  reporter_id TEXT REFERENCES users(id),
  reason TEXT NOT NULL,
  details TEXT,

  moderated_by TEXT REFERENCES users(id),
  moderated_at INTEGER,
  moderation_note TEXT,

  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,

  INDEX idx_status (status, created_at ASC),
  INDEX idx_type (type, status)
);

-- ============================================================================
-- Reports (Content reporting)
-- ============================================================================

CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  reporter_id TEXT NOT NULL REFERENCES users(id),

  target_type TEXT NOT NULL, -- item, review, user, collection
  target_id TEXT NOT NULL,

  reason TEXT NOT NULL, -- inappropriate, stolen, buggy, spam, etc.
  description TEXT,

  status TEXT DEFAULT 'pending', -- pending, reviewed, resolved, dismissed

  reviewed_by TEXT REFERENCES users(id),
  reviewed_at INTEGER,
  resolution TEXT,
  action_taken TEXT,

  created_at INTEGER NOT NULL,

  INDEX idx_status (status, created_at ASC),
  INDEX idx_target (target_type, target_id)
);

-- ============================================================================
-- Recommendations & Discovery
-- ============================================================================

CREATE TABLE IF NOT EXISTS recommendation_events (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),

  item_id TEXT NOT NULL REFERENCES marketplace_items(id),
  algorithm TEXT NOT NULL, -- collaborative, content_based, trending, similar

  score REAL NOT NULL,
  reason TEXT,

  shown_at INTEGER NOT NULL,
  clicked BOOLEAN DEFAULT FALSE,
  clicked_at INTEGER,
  installed BOOLEAN DEFAULT FALSE,
  installed_at INTEGER,

  INDEX idx_user_id (user_id, shown_at DESC),
  INDEX idx_algorithm (algorithm)
);

-- ============================================================================
-- Search Analytics
-- ============================================================================

CREATE TABLE IF NOT EXISTS search_analytics (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id),

  query TEXT NOT NULL,
  filters TEXT, -- JSON

  results_count INTEGER NOT NULL,
  clicked_item_id TEXT REFERENCES marketplace_items(id),

  created_at INTEGER NOT NULL,

  INDEX idx_query (query),
  INDEX idx_created (created_at DESC)
);

-- ============================================================================
-- Credits Transactions
-- ============================================================================

CREATE TABLE IF NOT EXISTS credits_transactions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),

  amount INTEGER NOT NULL,
  type TEXT NOT NULL, -- purchase, sale, reward, refund, bonus, etc.
  description TEXT,

  source_type TEXT, -- item, review, achievement, etc.
  source_id TEXT,

  balance_after INTEGER NOT NULL,

  created_at INTEGER NOT NULL,

  INDEX idx_user_id (user_id, created_at DESC),
  INDEX idx_type (type)
);

-- ============================================================================
-- Featured Items (Curated content)
-- ============================================================================

CREATE TABLE IF NOT EXISTS featured_items (
  id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL REFERENCES marketplace_items(id),
  section TEXT NOT NULL, -- hero, trending, new_arrivals, staff_picks, etc.
  priority INTEGER DEFAULT 0,

  title_override TEXT,
  description_override TEXT,

  starts_at INTEGER NOT NULL,
  ends_at INTEGER,

  created_by TEXT REFERENCES users(id),
  created_at INTEGER NOT NULL,

  INDEX idx_section (section, priority DESC, starts_at),
  INDEX idx_active (starts_at, ends_at)
);

-- ============================================================================
-- Categories & Tags (Organizational)
-- ============================================================================

CREATE TABLE IF NOT EXISTS category_stats (
  category TEXT PRIMARY KEY,
  item_count INTEGER DEFAULT 0,
  download_count INTEGER DEFAULT 0,
  avg_rating REAL DEFAULT 0,

  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS tag_stats (
  tag TEXT PRIMARY KEY,
  item_count INTEGER DEFAULT 0,
  download_count INTEGER DEFAULT 0,

  updated_at INTEGER NOT NULL
);

-- ============================================================================
-- Collaboration (Real-time)
-- ============================================================================

CREATE TABLE IF NOT EXISTS collaboration_sessions (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL, -- Item or workspace ID

  host_id TEXT NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  description TEXT,

  max_participants INTEGER DEFAULT 4,
  current_participants INTEGER DEFAULT 0,

  status TEXT DEFAULT 'active', -- active, paused, ended

  voice_enabled BOOLEAN DEFAULT FALSE,
  video_enabled BOOLEAN DEFAULT FALSE,

  created_at INTEGER NOT NULL,
  ended_at INTEGER,

  INDEX idx_project (project_id, status),
  INDEX idx_host (host_id),
  INDEX idx_status (status, created_at DESC)
);

CREATE TABLE IF NOT EXISTS collaboration_participants (
  session_id TEXT NOT NULL REFERENCES collaboration_sessions(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id),

  role TEXT DEFAULT 'participant', -- host, editor, viewer
  joined_at INTEGER NOT NULL,
  last_active INTEGER NOT NULL,

  cursor_position TEXT, -- JSON
  selection TEXT, -- JSON

  PRIMARY KEY (session_id, user_id),
  INDEX idx_session (session_id)
);

-- ============================================================================
-- Educational Features
-- ============================================================================

CREATE TABLE IF NOT EXISTS classrooms (
  id TEXT PRIMARY KEY,
  teacher_id TEXT NOT NULL REFERENCES users(id),

  name TEXT NOT NULL,
  description TEXT,
  code TEXT UNIQUE NOT NULL, -- 6-character join code

  max_students INTEGER DEFAULT 30,
  current_students INTEGER DEFAULT 0,

  settings TEXT, -- JSON for classroom settings

  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  active_until INTEGER,

  INDEX idx_teacher (teacher_id),
  INDEX idx_code (code)
);

CREATE TABLE IF NOT EXISTS classroom_students (
  classroom_id TEXT NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id),

  joined_at INTEGER NOT NULL,
  progress REAL DEFAULT 0, -- 0-100
  points INTEGER DEFAULT 0,
  badges TEXT, -- JSON array

  PRIMARY KEY (classroom_id, user_id),
  INDEX idx_classroom (classroom_id),
  INDEX idx_user (user_id)
);

CREATE TABLE IF NOT EXISTS assignments (
  id TEXT PRIMARY KEY,
  classroom_id TEXT NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,

  title TEXT NOT NULL,
  description TEXT,
  instructions TEXT,

  item_id TEXT REFERENCES marketplace_items(id), -- Associated item/template
  max_score INTEGER DEFAULT 100,

  due_date INTEGER,
  created_at INTEGER NOT NULL,

  INDEX idx_classroom (classroom_id),
  INDEX idx_due (due_date)
);

CREATE TABLE IF NOT EXISTS submissions (
  id TEXT PRIMARY KEY,
  assignment_id TEXT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES users(id),

  item_id TEXT NOT NULL REFERENCES marketplace_items(id),
  project_url TEXT,

  score INTEGER,
  feedback TEXT,
  graded_by TEXT REFERENCES users(id),
  graded_at INTEGER,

  submitted_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,

  UNIQUE(assignment_id, student_id),
  INDEX idx_assignment (assignment_id),
  INDEX idx_student (student_id)
);

-- ============================================================================
-- Achievements & Gamification
-- ============================================================================

CREATE TABLE IF NOT EXISTS achievements (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  icon_url TEXT,

  type TEXT NOT NULL, -- downloads, reviews, creations, collaboration, etc.
  requirement_value INTEGER NOT NULL,
  points INTEGER DEFAULT 0,

  tier TEXT, -- bronze, silver, gold, platinum

  created_at INTEGER NOT NULL,

  INDEX idx_type (type)
);

CREATE TABLE IF NOT EXISTS user_achievements (
  achievement_id TEXT NOT NULL REFERENCES achievements(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id),

  progress INTEGER DEFAULT 0,
  completed BOOLEAN DEFAULT FALSE,
  completed_at INTEGER,

  PRIMARY KEY (achievement_id, user_id),
  INDEX idx_user (user_id, completed, completed_at DESC)
);

-- ============================================================================
-- Analytics & Metrics
-- ============================================================================

CREATE TABLE IF NOT EXISTS daily_stats (
  date TEXT NOT NULL, -- YYYY-MM-DD

  -- Item stats
  new_items INTEGER DEFAULT 0,
  active_items INTEGER DEFAULT 0,
  total_downloads INTEGER DEFAULT 0,

  -- User stats
  new_users INTEGER DEFAULT 0,
  active_users INTEGER DEFAULT 0,

  -- Revenue
  total_revenue REAL DEFAULT 0,
  items_purchased INTEGER DEFAULT 0,
  credits_earned INTEGER DEFAULT 0,
  credits_spent INTEGER DEFAULT 0,

  -- Engagement
  reviews_written INTEGER DEFAULT 0,
  items_bookmarked INTEGER DEFAULT 0,
  searches INTEGER DEFAULT 0,

  PRIMARY KEY (date)
);

-- ============================================================================
-- Content Moderation (AI-assisted)
-- ============================================================================

CREATE TABLE IF NOT EXISTS moderation_ai_results (
  id TEXT PRIMARY KEY,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,

  model_version TEXT NOT NULL,

  -- Scores
  appropriateness_score REAL, -- 0-1
  quality_score REAL, -- 0-1
  originality_score REAL, -- 0-1

  flags TEXT, -- JSON array of detected issues

  processed_at INTEGER NOT NULL,

  INDEX idx_target (target_type, target_id),
  INDEX idx_scores (appropriateness_score, quality_score)
);

-- ============================================================================
-- Initialize default data
-- ============================================================================

-- Insert default achievements
INSERT INTO achievements (id, name, description, type, requirement_value, points, tier, created_at) VALUES
  ('first_publish', 'First Creation', 'Publish your first item to the marketplace', 'creations', 1, 10, 'bronze', 1640000000),
  ('popular_creator', 'Rising Star', 'Get 100 total downloads across your items', 'downloads', 100, 25, 'bronze', 1640000000),
  ('top_reviewer', 'Helpful Critic', 'Write 10 reviews with at least 5 helpful votes each', 'reviews', 10, 30, 'silver', 1640000000),
  ('collaborator', 'Team Player', 'Participate in 5 collaboration sessions', 'collaboration', 5, 20, 'bronze', 1640000000),
  ('master_teacher', 'Master Teacher', 'Have 50 students complete your classroom', 'education', 50, 100, 'gold', 1640000000);

-- Insert default featured sections
INSERT INTO featured_items (id, item_id, section, priority, starts_at, created_by, created_at) VALUES
  ('hero_1', 'placeholder', 'hero', 100, 1640000000, 'system', 1640000000),
  ('trending_1', 'placeholder', 'trending', 100, 1640000000, 'system', 1640000000),
  ('new_1', 'placeholder', 'new_arrivals', 100, 1640000000, 'system', 1640000000);
