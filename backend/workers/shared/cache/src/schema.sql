-- SuperInstance.AI Cache Database Schema
-- Optimized for fast lookups and time-based queries

-- Main cache table
CREATE TABLE IF NOT EXISTS cache (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    timestamp INTEGER NOT NULL,  -- Unix timestamp in milliseconds
    ttl INTEGER NOT NULL,         -- Time to live in seconds
    access_count INTEGER DEFAULT 0,
    size INTEGER DEFAULT 0,       -- Size in bytes
    compressed BOOLEAN DEFAULT 0,
    hit_rate REAL DEFAULT 0.0,
    last_accessed INTEGER,
    created_at INTEGER DEFAULT (strftime('%s', 'now') * 1000)
);

-- Index for fast expiration checks
CREATE INDEX IF NOT EXISTS idx_cache_timestamp ON cache(timestamp);

-- Index for TTL-based queries
CREATE INDEX IF NOT EXISTS idx_cache_ttl ON cache(ttl);

-- Index for access patterns analysis
CREATE INDEX IF NOT EXISTS idx_cache_access_count ON cache(access_count DESC);
CREATE INDEX IF NOT EXISTS idx_cache_last_accessed ON cache(last_accessed DESC);

-- Index for size-based eviction
CREATE INDEX IF NOT EXISTS idx_cache_size ON cache(size DESC);

-- Index for compressed items
CREATE INDEX IF NOT EXISTS idx_cache_compressed ON cache(compressed);

-- Cache statistics table
CREATE TABLE IF NOT EXISTS cache_stats (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    metric_date TEXT NOT NULL,          -- Date in YYYY-MM-DD format
    total_keys INTEGER DEFAULT 0,
    total_size INTEGER DEFAULT 0,
    hits INTEGER DEFAULT 0,
    misses INTEGER DEFAULT 0,
    hit_rate REAL DEFAULT 0.0,
    avg_response_time REAL DEFAULT 0.0,
    memory_usage INTEGER DEFAULT 0,
    disk_usage INTEGER DEFAULT 0,
    created_at INTEGER DEFAULT (strftime('%s', 'now') * 1000),
    UNIQUE(metric_date)
);

-- Index for statistics queries
CREATE INDEX IF NOT EXISTS idx_cache_stats_date ON cache_stats(metric_date);

-- Cache access log table for analytics
CREATE TABLE IF NOT EXISTS cache_access_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    key TEXT NOT NULL,
    access_type TEXT CHECK(access_type IN ('hit', 'miss', 'error')) NOT NULL,
    cache_level TEXT CHECK(cache_level IN ('L1', 'L2', 'L3')) NOT NULL,
    response_time INTEGER NOT NULL,    -- in milliseconds
    timestamp INTEGER NOT NULL,        -- Unix timestamp in milliseconds
    user_agent TEXT,
    ip_address TEXT,
    session_id TEXT,
    created_at INTEGER DEFAULT (strftime('%s', 'now') * 1000)
);

-- Index for access log queries
CREATE INDEX IF NOT EXISTS idx_cache_access_log_key ON cache_access_log(key);
CREATE INDEX IF NOT EXISTS idx_cache_access_log_type ON cache_access_log(access_type);
CREATE INDEX IF NOT EXISTS idx_cache_access_log_level ON cache_access_log(cache_level);
CREATE INDEX IF NOT EXISTS idx_cache_access_log_timestamp ON cache_access_log(timestamp);

-- Cache metrics table for detailed tracking
CREATE TABLE IF NOT EXISTS cache_metrics (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    key TEXT NOT NULL,
    hits INTEGER DEFAULT 0,
    misses INTEGER DEFAULT 0,
    evictions INTEGER DEFAULT 0,
    compression_ratio REAL DEFAULT 0.0,
    avg_response_time REAL DEFAULT 0.0,
    memory_usage INTEGER DEFAULT 0,
    last_updated INTEGER NOT NULL,
    created_at INTEGER DEFAULT (strftime('%s', 'now') * 1000),
    UNIQUE(key)
);

-- Index for metrics queries
CREATE INDEX IF NOT EXISTS idx_cache_metrics_key ON cache_metrics(key);
CREATE INDEX IF NOT EXISTS idx_cache_metrics_updated ON cache_metrics(last_updated);

-- Cache configuration table
CREATE TABLE IF NOT EXISTS cache_config (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    config_key TEXT UNIQUE NOT NULL,
    config_value TEXT NOT NULL,
    description TEXT,
    created_at INTEGER DEFAULT (strftime('%s', 'now') * 1000),
    updated_at INTEGER DEFAULT (strftime('%s', 'now') * 1000)
);

-- Insert default configurations
INSERT OR IGNORE INTO cache_config (config_key, config_value, description) VALUES
('l1_ttl', '60', 'L1 cache TTL in seconds'),
('l2_ttl', '3600', 'L2 cache TTL in seconds'),
('l3_ttl', '86400', 'L3 cache TTL in seconds'),
('l1_max_size', '104857600', 'L1 cache max size in bytes (100MB)'),
('l2_max_size', '1073741824', 'L2 cache max size in bytes (1GB)'),
('l3_max_size', '10737418240', 'L3 cache max size in bytes (10GB)'),
('enable_compression', 'true', 'Enable compression for cache values'),
('enable_metrics', 'true', 'Enable cache metrics collection'),
('enable_cache_warmer', 'true', 'Enable proactive cache warming'),
('cache_warmer_interval', '300', 'Cache warmer interval in seconds'),
('cache_warmer_batch_size', '50', 'Cache warmer batch size'),
('max_concurrent_requests', '10', 'Max concurrent cache requests'),
('eviction_threshold', '0.8', 'Cache eviction threshold (percentage)'),
('cleanup_interval', '3600', 'Cleanup interval in seconds'),
('analytics_retention_days', '30', 'Analytics data retention in days');

-- Cache performance indexes for faster queries
CREATE INDEX IF NOT EXISTS idx_cache_performance_timestamp
    ON cache(timestamp DESC, ttl DESC)
    WHERE timestamp > (strftime('%s', 'now') * 1000 - 86400000);  -- Last 24 hours

-- Cache hot keys index (frequently accessed items)
CREATE INDEX IF NOT EXISTS idx_cache_hot_keys
    ON cache(access_count DESC, last_accessed DESC)
    WHERE access_count > 10 AND last_accessed > (strftime('%s', 'now') * 1000 - 3600000);  -- Last hour

-- Cache large items index for size-based management
CREATE INDEX IF NOT EXISTS idx_cache_large_items
    ON cache(size DESC)
    WHERE size > 1024;  // Items larger than 1KB

-- Vacuum and analyze tables periodically for performance
-- These should be run as part of regular maintenance
CREATE TRIGGER IF NOT EXISTS vacuum_cache_stats
    AFTER INSERT ON cache_stats
    BEGIN
        DELETE FROM cache_stats
        WHERE metric_date < date('now', '-30 days');
    END;

CREATE TRIGGER IF NOT EXISTS vacuum_cache_access_log
    AFTER INSERT ON cache_access_log
    BEGIN
        DELETE FROM cache_access_log
        WHERE timestamp < (strftime('%s', 'now') * 1000 - 2592000000);  -- 30 days ago
    END;

-- Create views for common queries
CREATE VIEW IF NOT EXISTS cache_summary AS
SELECT
    COUNT(*) as total_keys,
    SUM(size) as total_size,
    AVG(access_count) as avg_access_count,
    MAX(access_count) as max_access_count,
    MIN(timestamp) as oldest_item,
    MAX(timestamp) as newest_item,
    SUM(CASE WHEN compressed = 1 THEN 1 ELSE 0 END) as compressed_count
FROM cache;

CREATE VIEW IF NOT EXISTS cache_performance AS
SELECT
    AVG(response_time) as avg_response_time,
    MIN(response_time) as min_response_time,
    MAX(response_time) as max_response_time,
    COUNT(*) as total_requests,
    SUM(CASE WHEN access_type = 'hit' THEN 1 ELSE 0 END) as hits,
    SUM(CASE WHEN access_type = 'miss' THEN 1 ELSE 0 END) as misses,
    SUM(CASE WHEN access_type = 'error' THEN 1 ELSE 0 END) as errors
FROM cache_access_log
WHERE timestamp > (strftime('%s', 'now') * 1000 - 3600000);  -- Last hour

-- Create table for cache warming schedule
CREATE TABLE IF NOT EXISTS cache_warm_schedule (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    key TEXT NOT NULL,
    cron_expression TEXT NOT NULL,
    priority TEXT DEFAULT 'medium',
    last_warmed INTEGER,
    next_warmed INTEGER,
    enabled BOOLEAN DEFAULT 1,
    created_at INTEGER DEFAULT (strftime('%s', 'now') * 1000),
    updated_at INTEGER DEFAULT (strftime('%s', 'now') * 1000)
);

-- Index for warming schedule
CREATE INDEX IF NOT EXISTS idx_cache_warm_schedule_enabled ON cache_warm_schedule(enabled);
CREATE INDEX IF NOT EXISTS idx_cache_warm_schedule_next ON cache_warm_schedule(next_warmed);