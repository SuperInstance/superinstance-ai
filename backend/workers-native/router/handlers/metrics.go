// Package handlers provides HTTP request handlers for the Native Performance Router.
// This file contains the Prometheus metrics endpoint handler.
//
// The metrics endpoint exposes Prometheus-compatible metrics in the text format.
// Metrics include:
// - Request counters (total, by method, by path)
// - Request duration histograms
// - Response status counters
// - Error tracking
// - Cache statistics
// - Connection pool statistics
// - System resource metrics
//
// Author: Team 5 - Optimization Agents (Agent 8: team5-native-router)
package handlers

import (
	"fmt"
	"runtime"
	"strings"
	"time"

	"github.com/SuperInstance/native-router/cache"
	"github.com/SuperInstance/native-router/config"
	"github.com/SuperInstance/native-router/metrics"
	"github.com/SuperInstance/native-router/pool"
	"github.com/valyala/bytebufferpool"
	"github.com/valyala/fasthttp"
)

// MetricsHandler handles Prometheus metrics endpoint requests
type MetricsHandler struct {
	collector   *metrics.Collector
	config      *config.Config
	cache       *cache.Cache
	pool        *pool.Pool
	startTime   time.Time
}

// NewMetricsHandler creates a new metrics handler
func NewMetricsHandler(cfg *config.Config, m *metrics.Collector, c *cache.Cache, p *pool.Pool) *MetricsHandler {
	return &MetricsHandler{
		collector: m,
		config:    cfg,
		cache:     c,
		pool:      p,
		startTime: time.Now(),
	}
}

// HandleMetrics handles the Prometheus metrics endpoint
// GET /metrics
func (h *MetricsHandler) HandleMetrics(ctx *fasthttp.RequestCtx) {
	ctx.SetContentType("text/plain; version=0.0.4; charset=utf-8")
	ctx.SetStatusCode(fasthttp.StatusOK)

	buf := bytebufferpool.Get()
	defer bytebufferpool.Put(buf)

	// Write help and type headers
	h.writeMetricMeta(buf)

	// Write request metrics
	h.writeRequestMetrics(buf)

	// Write error metrics
	h.writeErrorMetrics(buf)

	// Write cache metrics
	h.writeCacheMetrics(buf)

	// Write pool metrics
	h.writePoolMetrics(buf)

	// Write system metrics
	h.writeSystemMetrics(buf)

	// Write build info
	h.writeBuildInfo(buf)

	ctx.SetBody(buf.Bytes())
}

// writeMetricMeta writes metric metadata
func (h *MetricsHandler) writeMetricMeta(buf *strings.Builder) {
	fmt.Fprintf(buf, "# HELP http_requests_total Total number of HTTP requests\n")
	fmt.Fprintf(buf, "# TYPE http_requests_total counter\n")

	fmt.Fprintf(buf, "# HELP http_request_duration_seconds Request duration in seconds\n")
	fmt.Fprintf(buf, "# TYPE http_request_duration_seconds histogram\n")

	fmt.Fprintf(buf, "# HELP http_responses_total Total number of HTTP responses\n")
	fmt.Fprintf(buf, "# TYPE http_responses_total counter\n")

	fmt.Fprintf(buf, "# HELP http_errors_total Total number of errors\n")
	fmt.Fprintf(buf, "# TYPE http_errors_total counter\n")

	fmt.Fprintf(buf, "# HELP cache_operations_total Total cache operations\n")
	fmt.Fprintf(buf, "# TYPE cache_operations_total counter\n")

	fmt.Fprintf(buf, "# HELP cache_size Current cache size\n")
	fmt.Fprintf(buf, "# TYPE cache_size gauge\n")

	fmt.Fprintf(buf, "# HELP pool_connections Current connection pool statistics\n")
	fmt.Fprintf(buf, "# TYPE pool_connections gauge\n")

	fmt.Fprintf(buf, "# HELP system_info System information\n")
	fmt.Fprintf(buf, "# TYPE system_info gauge\n")

	fmt.Fprintf(buf, "# HELP go_goroutines Number of goroutines\n")
	fmt.Fprintf(buf, "# TYPE go_goroutines gauge\n")

	fmt.Fprintf(buf, "# HELP go_memstats Memory statistics\n")
	fmt.Fprintf(buf, "# TYPE go_memstats gauge\n")

	fmt.Fprintf(buf, "\n")
}

// writeRequestMetrics writes request-related metrics
func (h *MetricsHandler) writeRequestMetrics(buf *strings.Builder) {
	reqMetrics := h.collector.GetAllMetrics()

	for name, metric := range reqMetrics {
		switch m := metric.(type) {
		case *metrics.Counter:
			if strings.HasPrefix(name, "http_requests") {
				fmt.Fprintf(buf, "http_requests_total%s %d\n",
					h.formatLabels(m.Labels), m.Value())
			}
		case *metrics.Histogram:
			if strings.HasPrefix(name, "http_request_duration") {
				fmt.Fprintf(buf, "http_request_duration_seconds%s_count %d\n",
					h.formatLabels(m.Labels), m.Count())
				fmt.Fprintf(buf, "http_request_duration_seconds%s_sum %.6f\n",
					h.formatLabels(m.Labels), float64(m.Sum())/1e9) // Convert ns to s
				fmt.Fprintf(buf, "http_request_duration_seconds%s_bucket{le=\"0.001\"} %d\n",
					h.formatLabels(m.Labels), m.Bucket(1_000_000))
				fmt.Fprintf(buf, "http_request_duration_seconds%s_bucket{le=\"0.005\"} %d\n",
					h.formatLabels(m.Labels), m.Bucket(5_000_000))
				fmt.Fprintf(buf, "http_request_duration_seconds%s_bucket{le=\"0.01\"} %d\n",
					h.formatLabels(m.Labels), m.Bucket(10_000_000))
				fmt.Fprintf(buf, "http_request_duration_seconds%s_bucket{le=\"0.025\"} %d\n",
					h.formatLabels(m.Labels), m.Bucket(25_000_000))
				fmt.Fprintf(buf, "http_request_duration_seconds%s_bucket{le=\"0.05\"} %d\n",
					h.formatLabels(m.Labels), m.Bucket(50_000_000))
				fmt.Fprintf(buf, "http_request_duration_seconds%s_bucket{le=\"0.1\"} %d\n",
					h.formatLabels(m.Labels), m.Bucket(100_000_000))
				fmt.Fprintf(buf, "http_request_duration_seconds%s_bucket{le=\"0.25\"} %d\n",
					h.formatLabels(m.Labels), m.Bucket(250_000_000))
				fmt.Fprintf(buf, "http_request_duration_seconds%s_bucket{le=\"0.5\"} %d\n",
					h.formatLabels(m.Labels), m.Bucket(500_000_000))
				fmt.Fprintf(buf, "http_request_duration_seconds%s_bucket{le=\"1\"} %d\n",
					h.formatLabels(m.Labels), m.Bucket(1_000_000_000))
				fmt.Fprintf(buf, "http_request_duration_seconds%s_bucket{le=\"2.5\"} %d\n",
					h.formatLabels(m.Labels), m.Bucket(2_500_000_000))
				fmt.Fprintf(buf, "http_request_duration_seconds%s_bucket{le=\"5\"} %d\n",
					h.formatLabels(m.Labels), m.Bucket(5_000_000_000))
				fmt.Fprintf(buf, "http_request_duration_seconds%s_bucket{le=\"+Inf\"} %d\n",
					h.formatLabels(m.Labels), m.Count())
			}
		case *metrics.Gauge:
			if strings.HasPrefix(name, "http_responses") {
				fmt.Fprintf(buf, "http_responses_total%s %d\n",
					h.formatLabels(m.Labels), m.Value())
			}
		}
	}

	fmt.Fprintf(buf, "\n")
}

// writeErrorMetrics writes error-related metrics
func (h *MetricsHandler) writeErrorMetrics(buf *strings.Builder) {
	errorMetrics := h.collector.GetErrorMetrics()

	for errorType, count := range errorMetrics {
		fmt.Fprintf(buf, "http_errors_total{error_type=\"%s\"} %d\n",
			sanitizeLabelValue(errorType), count)
	}

	fmt.Fprintf(buf, "\n")
}

// writeCacheMetrics writes cache-related metrics
func (h *MetricsHandler) writeCacheMetrics(buf *strings.Builder) {
	if h.cache == nil {
		return
	}

	stats := h.cache.Stats()

	// Cache size
	fmt.Fprintf(buf, "cache_size %d\n", stats.Size)

	// Cache operations
	fmt.Fprintf(buf, "cache_operations_total{operation=\"hit\"} %d\n", stats.Hits)
	fmt.Fprintf(buf, "cache_operations_total{operation=\"miss\"} %d\n", stats.Misses)
	fmt.Fprintf(buf, "cache_operations_total{operation=\"eviction\"} %d\n", stats.Evictions)
	fmt.Fprintf(buf, "cache_operations_total{operation=\"set\"} %d\n", stats.Sets)

	// Cache hit rate
	hitRate := stats.HitRate()
	fmt.Fprintf(buf, "cache_hit_rate %.4f\n", hitRate)

	// Cache TTL stats
	fmt.Fprintf(buf, "cache_avg_ttl_seconds %.6f\n",
		float64(stats.AvgTTL.Nanoseconds())/1e9)

	fmt.Fprintf(buf, "\n")
}

// writePoolMetrics writes connection pool metrics
func (h *MetricsHandler) writePoolMetrics(buf *strings.Builder) {
	if h.pool == nil {
		return
	}

	stats := h.pool.Stats()

	fmt.Fprintf(buf, "pool_connections{state=\"active\"} %d\n", stats.Active)
	fmt.Fprintf(buf, "pool_connections{state=\"idle\"} %d\n", stats.Idle)
	fmt.Fprintf(buf, "pool_connections{state=\"wait_count\"} %d\n", stats.WaitCount)
	fmt.Fprintf(buf, "pool_wait_duration_seconds %.6f\n",
		float64(stats.WaitDuration.Nanoseconds())/1e9)

	fmt.Fprintf(buf, "\n")
}

// writeSystemMetrics writes system-related metrics
func (h *MetricsHandler) writeSystemMetrics(buf *strings.Builder) {
	var mem runtime.MemStats
	runtime.ReadMemStats(&mem)

	// Goroutines
	fmt.Fprintf(buf, "go_goroutines %d\n", runtime.NumGoroutine())

	// Memory stats
	fmt.Fprintf(buf, "go_memstats_alloc_bytes %d\n", mem.Alloc)
	fmt.Fprintf(buf, "go_memstats_total_alloc_bytes %d\n", mem.TotalAlloc)
	fmt.Fprintf(buf, "go_memstats_sys_bytes %d\n", mem.Sys)
	fmt.Fprintf(buf, "go_memstats_heap_alloc_bytes %d\n", mem.HeapAlloc)
	fmt.Fprintf(buf, "go_memstats_heap_sys_bytes %d\n", mem.HeapSys)
	fmt.Fprintf(buf, "go_memstats_heap_objects %d\n", mem.HeapObjects)
	fmt.Fprintf(buf, "go_memstats_stack_inuse_bytes %d\n", mem.StackInuse)
	fmt.Fprintf(buf, "go_memstats_stack_sys_bytes %d\n", mem.StackSys)
	fmt.Fprintf(buf, "go_memstats_mspan_inuse_bytes %d\n", mem.MSpanInuse)
	fmt.Fprintf(buf, "go_memstats_mspan_sys_bytes %d\n", mem.MSpanSys)
	fmt.Fprintf(buf, "go_memstats_mcache_inuse_bytes %d\n", mem.MCacheInuse)
	fmt.Fprintf(buf, "go_memstats_mcache_sys_bytes %d\n", mem.MCacheSys)
	fmt.Fprintf(buf, "go_memstats_buck_hash_sys_bytes %d\n", mem.BuckHashSys)
	fmt.Fprintf(buf, "go_memstats_gc_sys_bytes %d\n", mem.GCSys)
	fmt.Fprintf(buf, "go_memstats_other_sys_bytes %d\n", mem.OtherSys)

	// GC stats
	fmt.Fprintf(buf, "go_gc_duration_seconds_count %d\n", mem.NumGC)
	fmt.Fprintf(buf, "go_gc_duration_seconds_sum %.6f\n",
		float64(mem.PauseTotalNs)/1e9)

	// Next GC
	fmt.Fprintf(buf, "go_memstats_next_gc_bytes %d\n", mem.NextGC)

	// CPU
	fmt.Fprintf(buf, "process_cpu_seconds_total %.6f\n",
		float64(time.Since(h.startTime).Seconds()))

	fmt.Fprintf(buf, "\n")
}

// writeBuildInfo writes build information metrics
func (h *MetricsHandler) writeBuildInfo(buf *strings.Builder) {
	fmt.Fprintf(buf, "# HELP build_info Build information\n")
	fmt.Fprintf(buf, "# TYPE build_info gauge\n")
	fmt.Fprintf(buf, "build_info{version=\"1.0.0\",go_version=\"%s\"} 1\n",
		runtime.Version())
	fmt.Fprintf(buf, "\n")
}

// formatLabels formats metric labels for Prometheus
func (h *MetricsHandler) formatLabels(labels map[string]string) string {
	if len(labels) == 0 {
		return ""
	}

	var parts []string
	for k, v := range labels {
		parts = append(parts, fmt.Sprintf("%s=\"%s\"", k, sanitizeLabelValue(v)))
	}

	return "{" + strings.Join(parts, ",") + "}"
}

// sanitizeLabelValue sanitizes a label value for Prometheus
func sanitizeLabelValue(v string) string {
	// Replace characters that are not allowed in label values
	v = strings.ReplaceAll(v, "\\", "_")
	v = strings.ReplaceAll(v, "\"", "'")
	v = strings.ReplaceAll(v, "\n", " ")
	return v
}

// MetricsConfig represents metrics configuration
type MetricsConfig struct {
	Enabled   bool          `yaml:"enabled"`
	Path      string        `yaml:"path"`
	Protected bool          `yaml:"protected"`
	Namespace string        `yaml:"namespace"`
	Subsystem string        `yaml:"subsystem"`
	Labels    map[string]string `yaml:"labels"`
}

// DefaultMetricsConfig returns default metrics configuration
func DefaultMetricsConfig() MetricsConfig {
	return MetricsConfig{
		Enabled:   true,
		Path:      "/metrics",
		Protected: false,
		Namespace: "native_router",
		Subsystem: "http",
		Labels: map[string]string{
			"env": "production",
		},
	}
}

// Middleware for metrics collection
// This wraps request handlers to collect metrics

// MetricsCollector is an interface for collecting metrics
type MetricsCollector interface {
	RecordRequest(path string, duration time.Duration, success bool)
	RecordError(errorType string)
	RecordCacheHit(cacheType string)
	RecordCacheMiss(cacheType string)
	RecordProviderUsage(provider string, cost float64)
}

// MetricsMiddleware creates middleware that collects metrics
func MetricsMiddleware(collector MetricsCollector) func(fasthttp.RequestHandler) fasthttp.RequestHandler {
	return func(next fasthttp.RequestHandler) fasthttp.RequestHandler {
		return func(ctx *fasthttp.RequestCtx) {
			start := time.Now()

			next(ctx)

			duration := time.Since(start)
			path := string(ctx.Path())
			statusCode := ctx.Response.StatusCode()

			success := statusCode >= 200 && statusCode < 500
			collector.RecordRequest(path, duration, success)

			if !success && statusCode != 404 {
				collector.RecordError(fmt.Sprintf("http_%d", statusCode))
			}
		}
	}
}
