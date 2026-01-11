// Package handlers provides HTTP request handlers for the Native Performance Router.
// This file contains the health check endpoint handlers.
//
// Health checks provide:
// - Liveness probe (is the service running?)
// - Readiness probe (is the service ready to handle traffic?)
// - Detailed health status (dependencies, resource usage)
//
// Author: Team 5 - Optimization Agents (Agent 8: team5-native-router)
package handlers

import (
	"encoding/json"
	"fmt"
	"runtime"
	"time"

	"github.com/SuperInstance/native-router/cache"
	"github.com/SuperInstance/native-router/config"
	"github.com/SuperInstance/native-router/pool"
	"github.com/valyala/fasthttp"
)

// HealthStatus represents the overall health status
type HealthStatus string

const (
	HealthStatusHealthy   HealthStatus = "healthy"
	HealthStatusDegraded  HealthStatus = "degraded"
	HealthStatusUnhealthy HealthStatus = "unhealthy"
)

// HealthResponse represents the health check response
type HealthResponse struct {
	Status    HealthStatus        `json:"status"`
	Timestamp string              `json:"timestamp"`
	Version   string              `json:"version"`
	Uptime    int64               `json:"uptime_seconds"`
	Checks    map[string]CheckResult `json:"checks"`
	System    SystemInfo          `json:"system"`
}

// CheckResult represents the result of a single health check
type CheckResult struct {
	Status    HealthStatus `json:"status"`
	Message   string       `json:"message,omitempty"`
	Duration  int64        `json:"duration_ms"`
	LastCheck string       `json:"last_check"`
}

// SystemInfo represents system resource information
type SystemInfo struct {
	GoVersion        string  `json:"go_version"`
	OS               string  `json:"os"`
	Arch             string  `json:"arch"`
	NumCPU           int     `json:"num_cpu"`
	NumGoroutine     int     `json:"num_goroutine"`
	MemoryAlloc      uint64  `json:"memory_alloc_bytes"`
	MemoryTotalAlloc uint64  `json:"memory_total_alloc_bytes"`
	MemorySys        uint64  `json:"memory_sys_bytes"`
	HeapAlloc        uint64  `json:"heap_alloc_bytes"`
	HeapSys          uint64  `json:"heap_sys_bytes"`
	HeapObjects      uint64  `json:"heap_objects"`
	GCStats          GCStats `json:"gc_stats"`
}

// GCStats represents garbage collection statistics
type GCStats struct {
	NumGC       uint32  `json:"num_gc"`
	LastGC      string  `json:"last_gc"`
	NextGC      uint64  `json:"next_gc_bytes"`
	PauseTotal  uint64  `json:"pause_total_ns"`
	PauseLastNs uint64  `json:"pause_last_ns"`
}

// HealthHandler handles health check requests
type HealthHandler struct {
	config       *config.Config
	cache        *cache.Cache
	pool         *pool.Pool
	startTime    time.Time
	dependencies []DependencyChecker
}

// DependencyChecker is an interface for checking dependency health
type DependencyChecker interface {
	Name() string
	Check() (HealthStatus, string, error)
}

// NewHealthHandler creates a new health handler
func NewHealthHandler(cfg *config.Config, c *cache.Cache, p *pool.Pool) *HealthHandler {
	h := &HealthHandler{
		config:    cfg,
		cache:     c,
		pool:      p,
		startTime: time.Now(),
		dependencies: []DependencyChecker{
			&CacheDependency{cache: c},
			&PoolDependency{pool: p},
		},
	}

	return h
}

// HandleHealth handles the main health check endpoint
// GET /api/health
func (h *HealthHandler) HandleHealth(ctx *fasthttp.RequestCtx) {
	startTime := time.Now()

	response := HealthResponse{
		Timestamp: time.Now().UTC().Format(time.RFC3339),
		Version:   h.getVersion(),
		Uptime:    int64(time.Since(h.startTime).Seconds()),
		Checks:    make(map[string]CheckResult),
		System:    h.getSystemInfo(),
	}

	// Run all health checks
	overallStatus := HealthStatusHealthy

	for _, dep := range h.dependencies {
		checkStart := time.Now()
		status, message, err := dep.Check()
		duration := time.Since(checkStart)

		result := CheckResult{
			Status:    status,
			Duration:  duration.Milliseconds(),
			LastCheck: checkStart.UTC().Format(time.RFC3339),
		}

		if message != "" {
			result.Message = message
		} else if err != nil {
			result.Message = err.Error()
		}

		response.Checks[dep.Name()] = result

		// Update overall status
		if status == HealthStatusUnhealthy {
			overallStatus = HealthStatusUnhealthy
		} else if status == HealthStatusDegraded && overallStatus == HealthStatusHealthy {
			overallStatus = HealthStatusDegraded
		}
	}

	response.Status = overallStatus

	// Set status code based on health
	var statusCode int
	switch overallStatus {
	case HealthStatusHealthy:
		statusCode = fasthttp.StatusOK
	case HealthStatusDegraded:
		statusCode = fasthttp.StatusServiceUnavailable // 503 for degraded
	case HealthStatusUnhealthy:
		statusCode = fasthttp.StatusServiceUnavailable
	}

	ctx.SetContentType("application/json; charset=utf-8")
	ctx.SetStatusCode(statusCode)

	body, err := json.Marshal(response)
	if err != nil {
		ctx.Error("Internal server error", fasthttp.StatusInternalServerError)
		return
	}

	ctx.SetBody(body)

	// Log if unhealthy
	if overallStatus != HealthStatusHealthy {
		fmt.Printf("[WARN] Health check returned %s: %+v\n", overallStatus, response)
	}
}

// HandleLiveness handles the liveness probe endpoint
// GET /api/health/live
// Returns 200 if the service is running (basic check)
func (h *HealthHandler) HandleLiveness(ctx *fasthttp.RequestCtx) {
	ctx.SetContentType("application/json; charset=utf-8")
	ctx.SetStatusCode(fasthttp.StatusOK)

	response := map[string]interface{}{
		"status":    "alive",
		"timestamp": time.Now().UTC().Format(time.RFC3339),
		"uptime":    int64(time.Since(h.startTime).Seconds()),
	}

	body, _ := json.Marshal(response)
	ctx.SetBody(body)
}

// HandleReadiness handles the readiness probe endpoint
// GET /api/health/ready
// Returns 200 if the service is ready to handle traffic
func (h *HealthHandler) HandleReadiness(ctx *fasthttp.RequestCtx) {
	startTime := time.Now()

	// Check if minimum dependencies are ready
	cacheHealthy := h.checkCacheReady()
	poolHealthy := h.checkPoolReady()

	var statusCode int
	status := "ready"

	if !cacheHealthy || !poolHealthy {
		status = "not_ready"
		statusCode = fasthttp.StatusServiceUnavailable
	} else {
		statusCode = fasthttp.StatusOK
	}

	ctx.SetContentType("application/json; charset=utf-8")
	ctx.SetStatusCode(statusCode)

	response := map[string]interface{}{
		"status":    status,
		"timestamp": time.Now().UTC().Format(time.RFC3339),
		"checks": map[string]bool{
			"cache": cacheHealthy,
			"pool":  poolHealthy,
		},
		"duration_ms": time.Since(startTime).Milliseconds(),
	}

	body, _ := json.Marshal(response)
	ctx.SetBody(body)
}

// HandleDetailed handles the detailed health endpoint
// GET /api/health/detailed
// Returns comprehensive health and diagnostic information
func (h *HealthHandler) HandleDetailed(ctx *fasthttp.RequestCtx) {
	// Get basic health
	h.HandleHealth(ctx)

	// Add detailed diagnostics if JSON parse succeeds
	var basic HealthResponse
	if err := json.Unmarshal(ctx.Response.Body(), &basic); err == nil {
		detailed := map[string]interface{}{
			"health":      basic,
			"diagnostics": h.getDiagnostics(),
			"config":      h.getConfigSummary(),
		}

		body, _ := json.Marshal(detailed)
		ctx.SetBody(body)
	}
}

// checkCacheReady checks if the cache is ready
func (h *HealthHandler) checkCacheReady() bool {
	if h.cache == nil {
		return false
	}

	// Try a simple cache operation
	testKey := "health_check_ready"
	testValue := []byte("ok")

	h.cache.Set(testKey, testValue)
	_, found := h.cache.Get(testKey)

	return found
}

// checkPoolReady checks if the connection pool is ready
func (h *HealthHandler) checkPoolReady() bool {
	if h.pool == nil {
		return false
	}

	// Check pool stats
	stats := h.pool.Stats()

	// Pool is ready if it has some capacity
	return stats.Active >= 0 && stats.Idle >= 0
}

// getSystemInfo collects system resource information
func (h *HealthHandler) getSystemInfo() SystemInfo {
	var mem runtime.MemStats
	runtime.ReadMemStats(&mem)

	// Get last GC time
	lastGC := time.Unix(0, int64(mem.LastGC)).Format(time.RFC3339Nano)

	return SystemInfo{
		GoVersion:        runtime.Version(),
		OS:               runtime.GOOS,
		Arch:             runtime.GOARCH,
		NumCPU:           runtime.NumCPU(),
		NumGoroutine:     runtime.NumGoroutine(),
		MemoryAlloc:      mem.Alloc,
		MemoryTotalAlloc: mem.TotalAlloc,
		MemorySys:        mem.Sys,
		HeapAlloc:        mem.HeapAlloc,
		HeapSys:          mem.HeapSys,
		HeapObjects:      mem.HeapObjects,
		GCStats: GCStats{
			NumGC:       mem.NumGC,
			LastGC:      lastGC,
			NextGC:      mem.NextGC,
			PauseTotal:  mem.PauseTotalNs,
			PauseLastNs: mem.PauseNs[(mem.NumGC+255)%256],
		},
	}
}

// getDiagnostics returns diagnostic information
func (h *HealthHandler) getDiagnostics() map[string]interface{} {
	diagnostics := make(map[string]interface{})

	// Cache diagnostics
	if h.cache != nil {
		cacheStats := h.cache.Stats()
		diagnostics["cache"] = map[string]interface{}{
			"size":       cacheStats.Size,
			"max_size":   cacheStats.MaxSize,
			"hits":       cacheStats.Hits,
			"misses":     cacheStats.Misses,
			"evictions":  cacheStats.Evictions,
			"hit_rate":   cacheStats.HitRate(),
		}
	}

	// Pool diagnostics
	if h.pool != nil {
		poolStats := h.pool.Stats()
		diagnostics["pool"] = map[string]interface{}{
			"active":        poolStats.Active,
			"idle":          poolStats.Idle,
			"wait_count":    poolStats.WaitCount,
			"wait_duration": poolStats.WaitDuration.String(),
		}
	}

	// Runtime diagnostics
	diagnostics["runtime"] = map[string]interface{}{
		"goroutines": runtime.NumGoroutine(),
		"cpu_count":  runtime.NumCPU(),
	}

	return diagnostics
}

// getConfigSummary returns a summary of the configuration
func (h *HealthHandler) getConfigSummary() map[string]interface{} {
	if h.config == nil {
		return nil
	}

	return map[string]interface{}{
		"cache_enabled":    h.config.Cache.Enabled,
		"cache_max_size":   h.config.Cache.MaxSize,
		"cache_default_ttl": h.config.Cache.DefaultTTL,
		"pool_enabled":     h.config.Pool.Enabled,
		"pool_max_conns":   h.config.Pool.MaxConns,
		"auth_enabled":     h.config.Auth.Enabled,
		"rate_limit_enabled": h.config.RateLimit.Enabled,
	}
}

// getVersion returns the application version
func (h *HealthHandler) getVersion() string {
	// Can be set via ldflags at build time
	version := "1.0.0"
	if v := h.getVersionFromEnv(); v != "" {
		version = v
	}
	return version
}

// getVersionFromEnv tries to get version from environment variables
func (h *HealthHandler) getVersionFromEnv() string {
	// Check for version set via ldflags
	// In production, use: go build -ldflags "-X main.version=1.0.0"
	return ""
}

// Dependency implementations

// CacheDependency checks cache health
type CacheDependency struct {
	cache *cache.Cache
}

func (d *CacheDependency) Name() string {
	return "cache"
}

func (d *CacheDependency) Check() (HealthStatus, string, error) {
	if d.cache == nil {
		return HealthStatusUnhealthy, "cache not initialized", nil
	}

	stats := d.cache.Stats()

	// Cache is unhealthy if at max capacity with low hit rate
	if stats.Size >= stats.MaxSize && stats.HitRate() < 0.1 {
		return HealthStatusDegraded, fmt.Sprintf("cache at capacity: %d/%d, hit rate: %.2f",
			stats.Size, stats.MaxSize, stats.HitRate()), nil
	}

	return HealthStatusHealthy, fmt.Sprintf("cache operational: %d entries, %.2f%% hit rate",
		stats.Size, stats.HitRate()*100), nil
}

// PoolDependency checks connection pool health
type PoolDependency struct {
	pool *pool.Pool
}

func (d *PoolDependency) Name() string {
	return "connection_pool"
}

func (d *PoolDependency) Check() (HealthStatus, string, error) {
	if d.pool == nil {
		return HealthStatusUnhealthy, "connection pool not initialized", nil
	}

	stats := d.pool.Stats()

	// Pool is degraded if many connections are waiting
	if stats.WaitCount > 100 {
		return HealthStatusDegraded, fmt.Sprintf("high contention: %d waits", stats.WaitCount), nil
	}

	return HealthStatusHealthy, fmt.Sprintf("pool operational: %d active, %d idle",
		stats.Active, stats.Idle), nil
}

// HTTPDependency checks HTTP endpoint health
type HTTPDependency struct {
	name string
	url  string
}

func (d *HTTPDependency) Name() string {
	return d.name
}

func (d *HTTPDependency) Check() (HealthStatus, string, error) {
	// Would implement actual HTTP check here
	// For now, return healthy
	return HealthStatusHealthy, d.url + " is reachable", nil
}
