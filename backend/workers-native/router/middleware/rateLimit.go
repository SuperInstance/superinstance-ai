// Package middleware provides HTTP middleware for the Native Performance Router.
// This file contains rate limiting middleware.
//
// Rate Limiting Features:
// - Token bucket algorithm
// - Per-IP rate limiting
// - Sliding window support
// - Configurable limits
// - Distributed rate limiting ready
//
// Author: Team 5 - Optimization Agents (Agent 8: team5-native-router)
package middleware

import (
	"encoding/json"
	"fmt"
	"sync"
	"sync/atomic"
	"time"

	"github.com/valyala/fasthttp"
)

const (
	// DefaultRateLimit is the default requests per minute
	DefaultRateLimit = 60

	// DefaultBurst is the default burst size
	DefaultBurst = 10

	// CleanupInterval is how often to clean up expired entries
	CleanupInterval = 5 * time.Minute
)

// RateLimitConfig holds rate limiting configuration
type RateLimitConfig struct {
	Enabled         bool          `yaml:"enabled"`
	RequestsPerMin  int           `yaml:"requests_per_min"`
	Burst           int           `yaml:"burst"`
	CleanupInterval time.Duration `yaml:"cleanup_interval"`
	SkipPaths       []string      `yaml:"skip_paths"`
	Whitelist       []string      `yaml:"whitelist"`
	Blacklist       []string      `yaml:"blacklist"`
	HeadersEnabled  bool          `yaml:"headers_enabled"`
}

// DefaultRateLimitConfig returns default rate limit configuration
func DefaultRateLimitConfig() RateLimitConfig {
	return RateLimitConfig{
		Enabled:         true,
		RequestsPerMin:  DefaultRateLimit,
		Burst:           DefaultBurst,
		CleanupInterval: CleanupInterval,
		SkipPaths:       []string{"/health", "/metrics"},
		HeadersEnabled:  true,
	}
}

// TokenBucket represents a token bucket for rate limiting
type TokenBucket struct {
	tokens       float64
	capacity     float64
	refillRate   float64 // tokens per second
	lastRefill   int64   // unix nanoseconds
	mu           sync.Mutex
}

// NewTokenBucket creates a new token bucket
func NewTokenBucket(capacity, refillRate float64) *TokenBucket {
	now := time.Now().UnixNano()
	return &TokenBucket{
		tokens:     capacity,
		capacity:   capacity,
		refillRate: refillRate,
		lastRefill: now,
	}
}

// Allow checks if a request is allowed
func (tb *TokenBucket) Allow() bool {
	tb.mu.Lock()
	defer tb.mu.Unlock()

	now := time.Now().UnixNano()
	elapsed := float64(now-tb.lastRefill) / 1e9 // Convert to seconds

	// Refill tokens
	tb.tokens += elapsed * tb.refillRate
	if tb.tokens > tb.capacity {
		tb.tokens = tb.capacity
	}
	tb.lastRefill = now

	// Check if we have tokens
	if tb.tokens >= 1 {
		tb.tokens -= 1
		return true
	}

	return false
}

// Reset resets the token bucket
func (tb *TokenBucket) Reset() {
	tb.mu.Lock()
	defer tb.mu.Unlock()

	tb.tokens = tb.capacity
	tb.lastRefill = time.Now().UnixNano()
}

// SlidingWindow represents a sliding window rate limiter
type SlidingWindow struct {
	window    time.Duration
	maxReqs   int
	timestamps []int64
	mu        sync.Mutex
}

// NewSlidingWindow creates a new sliding window rate limiter
func NewSlidingWindow(window time.Duration, maxReqs int) *SlidingWindow {
	return &SlidingWindow{
		window:     window,
		maxReqs:    maxReqs,
		timestamps: make([]int64, 0, maxReqs),
	}
}

// Allow checks if a request is allowed
func (sw *SlidingWindow) Allow() bool {
	sw.mu.Lock()
	defer sw.mu.Unlock()

	now := time.Now().UnixNano()
	windowStart := now - sw.window.Nanoseconds()

	// Remove timestamps outside the window
	validIdx := 0
	for i, ts := range sw.timestamps {
		if ts > windowStart {
			validIdx = i
			break
		}
	}

	if validIdx > 0 {
		sw.timestamps = sw.timestamps[validIdx:]
	}

	// Check if under limit
	if len(sw.timestamps) < sw.maxReqs {
		sw.timestamps = append(sw.timestamps, now)
		return true
	}

	return false
}

// RateLimiter provides rate limiting middleware
type RateLimiter struct {
	config     RateLimitConfig
	buckets    map[string]*TokenBucket
	bucketsMu  sync.RWMutex
	windows    map[string]*SlidingWindow
	windowsMu  sync.RWMutex
	whitelist  map[string]bool
	blacklist  map[string]bool
	skipPaths  map[string]bool

	requestCount  uint64
	allowedCount  uint64
	deniedCount   uint64

	cleanupTicker *time.Ticker
	cleanupDone   chan struct{}
}

// NewRateLimiter creates a new rate limiter
func NewRateLimiter(cfg RateLimitConfig) *RateLimiter {
	rl := &RateLimiter{
		config:    cfg,
		buckets:   make(map[string]*TokenBucket),
		windows:   make(map[string]*SlidingWindow),
		whitelist: make(map[string]bool),
		blacklist: make(map[string]bool),
		skipPaths: make(map[string]bool),
		cleanupDone: make(chan struct{}),
	}

	// Build whitelist/blacklist
	for _, ip := range cfg.Whitelist {
		rl.whitelist[ip] = true
	}
	for _, ip := range cfg.Blacklist {
		rl.blacklist[ip] = true
	}

	// Build skip paths
	for _, path := range cfg.SkipPaths {
		rl.skipPaths[path] = true
	}

	// Start cleanup goroutine
	rl.cleanupTicker = time.NewTicker(cfg.CleanupInterval)
	go rl.cleanup()

	return rl
}

// Handler returns the FastHTTP middleware handler
func (rl *RateLimiter) Handler() fasthttp.RequestHandler {
	return func(next fasthttp.RequestHandler) fasthttp.RequestHandler {
		return func(ctx *fasthttp.RequestCtx) {
			atomic.AddUint64(&rl.requestCount, 1)

			// Check if rate limiting is enabled
			if !rl.config.Enabled {
				next(ctx)
				return
			}

			// Check if path should be skipped
			path := string(ctx.Path())
			if rl.skipPaths[path] {
				next(ctx)
				return
			}

			// Get client identifier
			clientID := rl.getClientID(ctx)

			// Check blacklist
			if rl.blacklist[clientID] {
				atomic.AddUint64(&rl.deniedCount, 1)
				rl.rateLimitExceeded(ctx, "Client blacklisted")
				return
			}

			// Check whitelist
			if rl.whitelist[clientID] {
				next(ctx)
				return
			}

			// Check rate limit
			if !rl.checkLimit(clientID) {
				atomic.AddUint64(&rl.deniedCount, 1)
				rl.rateLimitExceeded(ctx, "Rate limit exceeded")
				return
			}

			atomic.AddUint64(&rl.allowedCount, 1)

			// Add rate limit headers
			if rl.config.HeadersEnabled {
				rl.addRateLimitHeaders(ctx, clientID)
			}

			next(ctx)
		}
	}
}

// getClientID gets the client identifier for rate limiting
func (rl *RateLimiter) getClientID(ctx *fasthttp.RequestCtx) string {
	// Use X-Forwarded-For if available
	xforwarded := ctx.Request.Header.Peek("X-Forwarded-For")
	if len(xforwarded) > 0 {
		// Use first IP
		for i, c := range xforwarded {
			if c == ',' {
				return string(xforwarded[:i])
			}
		}
		return string(xforwarded)
	}

	// Use X-Real-IP if available
	xreal := ctx.Request.Header.Peek("X-Real-IP")
	if len(xreal) > 0 {
		return string(xreal)
	}

	// Use remote address
	return ctx.RemoteAddr()
}

// checkLimit checks if the request is within rate limits
func (rl *RateLimiter) checkLimit(clientID string) bool {
	// Try to get existing bucket
	rl.bucketsMu.RLock()
	bucket, exists := rl.buckets[clientID]
	rl.bucketsMu.RUnlock()

	if !exists {
		// Create new bucket
		rl.bucketsMu.Lock()
		bucket, exists = rl.buckets[clientID]
		if !exists {
			// Calculate refill rate: requests per minute -> tokens per second
			refillRate := float64(rl.config.RequestsPerMin) / 60.0
			capacity := float64(rl.config.Burst)
			bucket = NewTokenBucket(capacity, refillRate)
			rl.buckets[clientID] = bucket
		}
		rl.bucketsMu.Unlock()
	}

	return bucket.Allow()
}

// rateLimitExceeded sends a rate limit exceeded response
func (rl *RateLimiter) rateLimitExceeded(ctx *fasthttp.RequestCtx, message string) {
	ctx.SetContentType("application/json")
	ctx.SetStatusCode(fasthttp.StatusTooManyRequests)

	// Set Retry-After header (1 minute)
	ctx.Response.Header.Set("Retry-After", "60")

	response := map[string]interface{}{
		"error":   "rate_limit_exceeded",
		"message": message,
	}

	body, _ := json.Marshal(response)
	ctx.SetBody(body)
}

// addRateLimitHeaders adds rate limit headers to the response
func (rl *RateLimiter) addRateLimitHeaders(ctx *fasthttp.RequestCtx, clientID string) {
	rl.bucketsMu.RLock()
	bucket, exists := rl.buckets[clientID]
	rl.bucketsMu.RUnlock()

	if exists {
		bucket.mu.Lock()
		tokens := bucket.tokens
		bucket.mu.Unlock()

		ctx.Response.Header.Set("X-RateLimit-Limit", fmt.Sprintf("%.0f", bucket.capacity))
		ctx.Response.Header.Set("X-RateLimit-Remaining", fmt.Sprintf("%.0f", tokens))
		ctx.Response.Header.Set("X-RateLimit-Reset", fmt.Sprintf("%d",
			time.Now().Add(time.Duration(float64(1-tokens)/bucket.refillRate)*time.Second).Unix()))
	}
}

// cleanup periodically removes unused buckets
func (rl *RateLimiter) cleanup() {
	for {
		select {
		case <-rl.cleanupTicker.C:
			rl.bucketsMu.Lock()
			rl.windowsMu.Lock()

			// Remove old token buckets
			for key, bucket := range rl.buckets {
				bucket.mu.Lock()
				idle := time.Since(time.Unix(0, bucket.lastRefill))
				bucket.mu.Unlock()

				if idle > rl.config.CleanupInterval {
					delete(rl.buckets, key)
				}
			}

			// Remove old sliding windows
			for key, window := range rl.windows {
				if len(window.timestamps) == 0 {
					delete(rl.windows, key)
				}
			}

			rl.bucketsMu.Unlock()
			rl.windowsMu.Unlock()

		case <-rl.cleanupDone:
			return
		}
	}
}

// Close stops the rate limiter cleanup
func (rl *RateLimiter) Close() {
	rl.cleanupTicker.Stop()
	close(rl.cleanupDone)
}

// Stats returns rate limiter statistics
func (rl *RateLimiter) Stats() map[string]interface{} {
	rl.bucketsMu.RLock()
	activeBuckets := len(rl.buckets)
	rl.bucketsMu.RUnlock()

	return map[string]interface{}{
		"request_count":   atomic.LoadUint64(&rl.requestCount),
		"allowed_count":   atomic.LoadUint64(&rl.allowedCount),
		"denied_count":    atomic.LoadUint64(&rl.deniedCount),
		"active_buckets":  activeBuckets,
		"allowance_rate":  float64(atomic.LoadUint64(&rl.allowedCount)) /
			float64(atomic.LoadUint64(&rl.requestCount)) * 100,
	}
}

// Reset clears all rate limit state
func (rl *RateLimiter) Reset() {
	rl.bucketsMu.Lock()
	defer rl.bucketsMu.Unlock()

	rl.buckets = make(map[string]*TokenBucket)
	atomic.StoreUint64(&rl.requestCount, 0)
	atomic.StoreUint64(&rl.allowedCount, 0)
	atomic.StoreUint64(&rl.deniedCount, 0)
}

// IPWhitelist adds an IP to the whitelist
func (rl *RateLimiter) IPWhitelist(ip string) {
	rl.whitelist[ip] = true
}

// IPBlacklist adds an IP to the blacklist
func (rl *RateLimiter) IPBlacklist(ip string) {
	rl.blacklist[ip] = true
}

// RemoveFromWhitelist removes an IP from the whitelist
func (rl *RateLimiter) RemoveFromWhitelist(ip string) {
	delete(rl.whitelist, ip)
}

// RemoveFromBlacklist removes an IP from the blacklist
func (rl *RateLimiter) RemoveFromBlacklist(ip string) {
	delete(rl.blacklist, ip)
}

// RateLimit creates a rate limiting middleware with default settings
func RateLimit(cfg RateLimitConfig) fasthttp.RequestHandler {
	limiter := NewRateLimiter(cfg)
	return limiter.Handler()
}

// AdaptiveRateLimiter adjusts limits based on system load
type AdaptiveRateLimiter struct {
	baseLimit     int
	currentLimit  int32
	minLimit      int
	maxLimit      int
	checkInterval time.Duration
	mu            sync.RWMutex
	ticker        *time.Ticker
	done          chan struct{}
}

// NewAdaptiveRateLimiter creates a new adaptive rate limiter
func NewAdaptiveRateLimiter(baseLimit, minLimit, maxLimit int, checkInterval time.Duration) *AdaptiveRateLimiter {
	arl := &AdaptiveRateLimiter{
		baseLimit:     baseLimit,
		currentLimit:  int32(baseLimit),
		minLimit:      minLimit,
		maxLimit:      maxLimit,
		checkInterval: checkInterval,
		done:          make(chan struct{}),
	}

	arl.ticker = time.NewTicker(checkInterval)
	go arl.adjustLimits()

	return arl
}

// adjustLimits periodically adjusts rate limits based on system load
func (arl *AdaptiveRateLimiter) adjustLimits() {
	for {
		select {
		case <-arl.ticker.C:
			load := arl.getSystemLoad()

			newLimit := arl.baseLimit

			// Adjust based on load
			if load > 0.8 {
				// High load - reduce limit
				newLimit = arl.minLimit
			} else if load < 0.5 {
				// Low load - increase limit
				newLimit = arl.maxLimit
			}

			atomic.StoreInt32(&arl.currentLimit, int32(newLimit))

		case <-arl.done:
			return
		}
	}
}

// getSystemLoad gets the current system load (0-1)
func (arl *AdaptiveRateLimiter) getSystemLoad() float64 {
	// This would check actual system metrics
	// For now, return a mock value
	return 0.5
}

// GetCurrentLimit returns the current rate limit
func (arl *AdaptiveRateLimiter) GetCurrentLimit() int {
	return int(atomic.LoadInt32(&arl.currentLimit))
}

// Close stops the adaptive rate limiter
func (arl *AdaptiveRateLimiter) Close() {
	arl.ticker.Stop()
	close(arl.done)
}
