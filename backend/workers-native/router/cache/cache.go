// Package cache provides high-performance response caching for the Native Performance Router.
//
// Cache Features:
// - LRU eviction policy
// - TTL-based expiration
// - Sharded cache for concurrent access
// - Zero-allocation lookups where possible
// - Thread-safe operations
// - Cache statistics
//
// Author: Team 5 - Optimization Agents (Agent 8: team5-native-router)
package cache

import (
	"sync"
	"sync/atomic"
	"time"
)

const (
	// DefaultMaxSize is the default maximum cache size
	DefaultMaxSize = 10000

	// DefaultTTL is the default TTL for cache entries
	DefaultTTL = 5 * time.Minute

	// DefaultShards is the default number of cache shards
	DefaultShards = 256

	// CleanupInterval is how often to clean expired entries
	CleanupInterval = 1 * time.Minute
)

// CacheConfig holds cache configuration
type CacheConfig struct {
	Enabled    bool          `yaml:"enabled"`
	MaxSize    int           `yaml:"max_size"`
	DefaultTTL time.Duration `yaml:"default_ttl"`
	Shards     int           `yaml:"shards"`
}

// DefaultCacheConfig returns default cache configuration
func DefaultCacheConfig() CacheConfig {
	return CacheConfig{
		Enabled:    true,
		MaxSize:    DefaultMaxSize,
		DefaultTTL: DefaultTTL,
		Shards:     DefaultShards,
	}
}

// Cache represents a sharded LRU cache with TTL
type Cache struct {
	config   CacheConfig
	shards   []*cacheShard
	shardMask uint32
	closed   uint32
	cleanup  *time.Ticker
	done     chan struct{}

	// Statistics
	hits     uint64
	misses   uint64
	evictions uint64
	sets     uint64
}

// cacheShard is a single shard of the cache
type cacheShard struct {
	mu    sync.RWMutex
	items map[string]*cacheEntry
	lru   *lruList
	size  int
}

// cacheEntry represents a single cache entry
type cacheEntry struct {
	key       string
	value     []byte
	expiresAt int64
	prev      *cacheEntry
	next      *cacheEntry
}

// lruList is a doubly-linked list for LRU eviction
type lruList struct {
	head *cacheEntry
	tail *cacheEntry
}

// New creates a new cache
func New(cfg CacheConfig) *Cache {
	if cfg.Shards == 0 {
		cfg.Shards = DefaultShards
	}
	// Ensure shards is a power of 2
	if cfg.Shards&(cfg.Shards-1) != 0 {
		cfg.Shards = nextPowerOfTwo(cfg.Shards)
	}

	c := &Cache{
		config:    cfg,
		shards:    make([]*cacheShard, cfg.Shards),
		shardMask: uint32(cfg.Shards - 1),
		done:      make(chan struct{}),
		cleanup:   time.NewTicker(CleanupInterval),
	}

	for i := 0; i < cfg.Shards; i++ {
		c.shards[i] = &cacheShard{
			items: make(map[string]*cacheEntry),
			lru:   &lruList{},
		}
	}

	// Start cleanup goroutine
	go c.expireLoop()

	return c
}

// Get retrieves a value from the cache
func (c *Cache) Get(key string) ([]byte, bool) {
	if atomic.LoadUint32(&c.closed) != 0 {
		return nil, false
	}

	shard := c.getShard(key)

	shard.mu.RLock()
	entry, exists := shard.items[key]
	shard.mu.RUnlock()

	if !exists {
		atomic.AddUint64(&c.misses, 1)
		return nil, false
	}

	// Check expiration
	if time.Now().UnixNano() > entry.expiresAt {
		c.Delete(key)
		atomic.AddUint64(&c.misses, 1)
		return nil, false
	}

	// Move to front of LRU
	shard.mu.Lock()
	shard.lru.moveToFront(entry)
	shard.mu.Unlock()

	atomic.AddUint64(&c.hits, 1)
	return entry.value, true
}

// Set stores a value in the cache with default TTL
func (c *Cache) Set(key string, value []byte) {
	c.SetWithTTL(key, value, c.config.DefaultTTL)
}

// SetWithTTL stores a value in the cache with a specific TTL
func (c *Cache) SetWithTTL(key string, value []byte, ttl time.Duration) {
	if atomic.LoadUint32(&c.closed) != 0 {
		return
	}

	atomic.AddUint64(&c.sets, 1)

	expiresAt := time.Now().Add(ttl).UnixNano()

	shard := c.getShard(key)
	shard.mu.Lock()
	defer shard.mu.Unlock()

	// Check if key already exists
	if existing, exists := shard.items[key]; exists {
		// Update existing entry
		existing.value = value
		existing.expiresAt = expiresAt
		shard.lru.moveToFront(existing)
		return
	}

	// Create new entry
	entry := &cacheEntry{
		key:       key,
		value:     value,
		expiresAt: expiresAt,
	}

	// Add to shard
	shard.items[key] = entry
	shard.lru.pushFront(entry)
	shard.size++

	// Check if we need to evict
	maxPerShard := c.config.MaxSize / c.config.Shards
	if shard.size > maxPerShard {
		c.evict(shard, maxPerShard)
	}
}

// Delete removes a value from the cache
func (c *Cache) Delete(key string) {
	shard := c.getShard(key)
	shard.mu.Lock()
	defer shard.mu.Unlock()

	if entry, exists := shard.items[key]; exists {
		delete(shard.items, key)
		shard.lru.remove(entry)
		shard.size--
	}
}

// Clear removes all entries from the cache
func (c *Cache) Clear() {
	for _, shard := range c.shards {
		shard.mu.Lock()
		shard.items = make(map[string]*cacheEntry)
		shard.lru = &lruList{}
		shard.size = 0
		shard.mu.Unlock()
	}

	atomic.StoreUint64(&c.hits, 0)
	atomic.StoreUint64(&c.misses, 0)
	atomic.StoreUint64(&c.evictions, 0)
	atomic.StoreUint64(&c.sets, 0)
}

// Stats returns cache statistics
func (c *Cache) Stats() CacheStats {
	totalSize := 0
	for _, shard := range c.shards {
		shard.mu.RLock()
		totalSize += shard.size
		shard.mu.RUnlock()
	}

	return CacheStats{
		Size:      totalSize,
		MaxSize:   c.config.MaxSize,
		Hits:      atomic.LoadUint64(&c.hits),
		Misses:    atomic.LoadUint64(&c.misses),
		Evictions: atomic.LoadUint64(&c.evictions),
		Sets:      atomic.LoadUint64(&c.sets),
		AvgTTL:    c.config.DefaultTTL,
	}
}

// HitRate returns the cache hit rate (0-1)
func (s CacheStats) HitRate() float64 {
	total := s.Hits + s.Misses
	if total == 0 {
		return 0
	}
	return float64(s.Hits) / float64(total)
}

// Close closes the cache and stops background goroutines
func (c *Cache) Close() {
	if atomic.CompareAndSwapUint32(&c.closed, 0, 1) {
		c.cleanup.Stop()
		close(c.done)
	}
}

// getShard returns the shard for a given key
func (c *Cache) getShard(key string) *cacheShard {
	// Simple hash function
	hash := uint32(0)
	for i := 0; i < len(key); i++ {
		hash = hash*31 + uint32(key[i])
	}
	return c.shards[hash&c.shardMask]
}

// evict evicts entries from a shard until it's under the limit
func (c *Cache) evict(shard *cacheShard, maxSize int) {
	for shard.size > maxSize && shard.lru.tail != nil {
		entry := shard.lru.tail
		shard.lru.remove(entry)
		delete(shard.items, entry.key)
		shard.size--
		atomic.AddUint64(&c.evictions, 1)
	}
}

// expireLoop periodically removes expired entries
func (c *Cache) expireLoop() {
	for {
		select {
		case <-c.cleanup.C:
			c.expire()
		case <-c.done:
			return
		}
	}
}

// expire removes expired entries from all shards
func (c *Cache) expire() {
	now := time.Now().UnixNano()

	for _, shard := range c.shards {
		shard.mu.Lock()

		// Walk from tail (least recently used)
		for shard.lru.tail != nil {
			entry := shard.lru.tail
			if entry.expiresAt > now {
				break // Remaining entries are not expired
			}

			// Remove expired entry
			shard.lru.remove(entry)
			delete(shard.items, entry.key)
			shard.size--
		}

		shard.mu.Unlock()
	}
}

// LRU list methods

func (l *lruList) pushFront(entry *cacheEntry) {
	entry.prev = nil
	entry.next = l.head

	if l.head != nil {
		l.head.prev = entry
	}

	l.head = entry

	if l.tail == nil {
		l.tail = entry
	}
}

func (l *lruList) moveToFront(entry *cacheEntry) {
	if entry == l.head {
		return
	}

	l.remove(entry)
	l.pushFront(entry)
}

func (l *lruList) remove(entry *cacheEntry) {
	if entry.prev != nil {
		entry.prev.next = entry.next
	} else {
		l.head = entry.next
	}

	if entry.next != nil {
		entry.next.prev = entry.prev
	} else {
		l.tail = entry.prev
	}

	entry.prev = nil
	entry.next = nil
}

// nextPowerOfTwo returns the next power of two >= n
func nextPowerOfTwo(n int) int {
	p := 1
	for p < n {
		p <<= 1
	}
	return p
}

// CacheStats holds cache statistics
type CacheStats struct {
	Size      int
	MaxSize   int
	Hits      uint64
	Misses    uint64
	Evictions uint64
	Sets      uint64
	AvgTTL    time.Duration
}

// SimpleCache is a simple non-sharded cache for smaller use cases
type SimpleCache struct {
	mu       sync.RWMutex
	items    map[string]*cacheEntry
	lru      *lruList
	maxSize  int
	defaultTTL time.Duration

	hits     uint64
	misses   uint64
}

// NewSimpleCache creates a new simple cache
func NewSimpleCache(maxSize int, defaultTTL time.Duration) *SimpleCache {
	return &SimpleCache{
		items:      make(map[string]*cacheEntry),
		lru:        &lruList{},
		maxSize:    maxSize,
		defaultTTL: defaultTTL,
	}
}

// Get retrieves a value from the simple cache
func (c *SimpleCache) Get(key string) ([]byte, bool) {
	c.mu.RLock()
	entry, exists := c.items[key]
	c.mu.RUnlock()

	if !exists {
		atomic.AddUint64(&c.misses, 1)
		return nil, false
	}

	if time.Now().UnixNano() > entry.expiresAt {
		c.Delete(key)
		atomic.AddUint64(&c.misses, 1)
		return nil, false
	}

	c.mu.Lock()
	c.lru.moveToFront(entry)
	c.mu.Unlock()

	atomic.AddUint64(&c.hits, 1)
	return entry.value, true
}

// Set stores a value in the simple cache
func (c *SimpleCache) Set(key string, value []byte) {
	c.SetWithTTL(key, value, c.defaultTTL)
}

// SetWithTTL stores a value with a specific TTL
func (c *SimpleCache) SetWithTTL(key string, value []byte, ttl time.Duration) {
	expiresAt := time.Now().Add(ttl).UnixNano()

	c.mu.Lock()
	defer c.mu.Unlock()

	if existing, exists := c.items[key]; exists {
		existing.value = value
		existing.expiresAt = expiresAt
		c.lru.moveToFront(existing)
		return
	}

	entry := &cacheEntry{
		key:       key,
		value:     value,
		expiresAt: expiresAt,
	}

	c.items[key] = entry
	c.lru.pushFront(entry)

	if len(c.items) > c.maxSize {
		if c.lru.tail != nil {
			tail := c.lru.tail
			c.lru.remove(tail)
			delete(c.items, tail.key)
		}
	}
}

// Delete removes a value from the simple cache
func (c *SimpleCache) Delete(key string) {
	c.mu.Lock()
	defer c.mu.Unlock()

	if entry, exists := c.items[key]; exists {
		c.lru.remove(entry)
		delete(c.items, key)
	}
}

// Clear removes all entries from the simple cache
func (c *SimpleCache) Clear() {
	c.mu.Lock()
	defer c.mu.Unlock()

	c.items = make(map[string]*cacheEntry)
	c.lru = &lruList{}
}

// Stats returns cache statistics
func (c *SimpleCache) Stats() CacheStats {
	c.mu.RLock()
	size := len(c.items)
	c.mu.RUnlock()

	return CacheStats{
		Size:   size,
		MaxSize: c.maxSize,
		Hits:   atomic.LoadUint64(&c.hits),
		Misses: atomic.LoadUint64(&c.misses),
		AvgTTL: c.defaultTTL,
	}
}

// CacheItem represents an item for batch operations
type CacheItem struct {
	Key   string
	Value []byte
	TTL   time.Duration
}

// SetBatch sets multiple items in the cache
func (c *Cache) SetBatch(items []CacheItem) {
	for _, item := range items {
		if item.TTL > 0 {
			c.SetWithTTL(item.Key, item.Value, item.TTL)
		} else {
			c.Set(item.Key, item.Value)
		}
	}
}

// GetBatch retrieves multiple items from the cache
func (c *Cache) GetBatch(keys []string) map[string][]byte {
	results := make(map[string][]byte, len(keys))

	for _, key := range keys {
		if value, found := c.Get(key); found {
			results[key] = value
		}
	}

	return results
}

// DeleteBatch removes multiple items from the cache
func (c *Cache) DeleteBatch(keys []string) {
	for _, key := range keys {
		c.Delete(key)
	}
}
