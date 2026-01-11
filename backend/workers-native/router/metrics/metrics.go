// Package metrics provides Prometheus-compatible metrics collection for the Native Performance Router.
//
// Metrics Features:
// - Counter for counting events
// - Gauge for point-in-time values
// - Histogram for distribution data
// - Summary for quantile data
// - Labels support
// - Thread-safe operations
//
// Author: Team 5 - Optimization Agents (Agent 8: team5-native-router)
package metrics

import (
	"bytes"
	"fmt"
	"sort"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

const (
	// DefaultHistogramBuckets is the default histogram bucket values in milliseconds
	DefaultHistogramBuckets = []float64{1, 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000}

	// DefaultSummaryObjectives is the default summary objectives (quantiles)
	DefaultSummaryObjectives = map[float64]float64{0.5: 0.05, 0.9: 0.01, 0.95: 0.005, 0.99: 0.001}
)

// Collector manages all metrics
type Collector struct {
	mu       sync.RWMutex
	metrics  map[string]Metric
	counters map[string]*Counter
	gauges   map[string]*Gauge
	histograms map[string]*Histogram
	summaries map[string]*Summary

	errors   map[string]uint64
	errorsMu sync.RWMutex

	// Provider usage tracking
	providerUsage map[string]*providerStats
	providerMu   sync.RWMutex

	// Cache metrics
	cacheHits   uint64
	cacheMisses uint64

	shutdown chan struct{}
}

// providerStats tracks statistics for an AI provider
type providerStats struct {
	requests uint64
	cost     float64
	latency  int64
}

// Metric is the interface for all metric types
type Metric interface {
	Name() string
	Type() string
	Labels() map[string]string
}

// Counter is a monotonically increasing counter
type Counter struct {
	name   string
	value  uint64
	labels map[string]string
	mu     sync.RWMutex
}

// NewCounter creates a new counter
func NewCounter(name string, labels map[string]string) *Counter {
	if labels == nil {
		labels = make(map[string]string)
	}
	return &Counter{
		name:   name,
		labels: labels,
	}
}

// Name returns the counter name
func (c *Counter) Name() string {
	return c.name
}

// Type returns the metric type
func (c *Counter) Type() string {
	return "counter"
}

// Labels returns the counter labels
func (c *Counter) Labels() map[string]string {
	return c.labels
}

// Inc increments the counter
func (c *Counter) Inc() {
	c.IncBy(1)
}

// IncBy increments the counter by a value
func (c *Counter) IncBy(delta uint64) {
	atomic.AddUint64(&c.value, delta)
}

// Value returns the current counter value
func (c *Counter) Value() uint64 {
	return atomic.LoadUint64(&c.value)
}

// Reset resets the counter to zero
func (c *Counter) Reset() {
	atomic.StoreUint64(&c.value, 0)
}

// Gauge is a metric that can go up or down
type Gauge struct {
	name   string
	value  int64
	labels map[string]string
	mu     sync.RWMutex
}

// NewGauge creates a new gauge
func NewGauge(name string, labels map[string]string) *Gauge {
	if labels == nil {
		labels = make(map[string]string)
	}
	return &Gauge{
		name:   name,
		labels: labels,
	}
}

// Name returns the gauge name
func (g *Gauge) Name() string {
	return g.name
}

// Type returns the metric type
func (g *Gauge) Type() string {
	return "gauge"
}

// Labels returns the gauge labels
func (g *Gauge) Labels() map[string]string {
	return g.labels
}

// Set sets the gauge value
func (g *Gauge) Set(value int64) {
	atomic.StoreInt64(&g.value, value)
}

// Inc increments the gauge
func (g *Gauge) Inc() {
	g.Add(1)
}

// Dec decrements the gauge
func (g *Gauge) Dec() {
	g.Add(-1)
}

// Add adds a value to the gauge
func (g *Gauge) Add(delta int64) {
	atomic.AddInt64(&g.value, delta)
}

// Value returns the current gauge value
func (g *Gauge) Value() int64 {
	return atomic.LoadInt64(&g.value)
}

// Histogram tracks distribution of values
type Histogram struct {
	name     string
	sum      int64
	count    uint64
	buckets  []float64
	counters []uint64
	labels   map[string]string
	mu       sync.RWMutex
}

// NewHistogram creates a new histogram
func NewHistogram(name string, buckets []float64, labels map[string]string) *Histogram {
	if labels == nil {
		labels = make(map[string]string)
	}
	if len(buckets) == 0 {
		buckets = DefaultHistogramBuckets
	}

	return &Histogram{
		name:     name,
		buckets:  buckets,
		counters: make([]uint64, len(buckets)),
		labels:   labels,
	}
}

// Name returns the histogram name
func (h *Histogram) Name() string {
	return h.name
}

// Type returns the metric type
func (h *Histogram) Type() string {
	return "histogram"
}

// Labels returns the histogram labels
func (h *Histogram) Labels() map[string]string {
	return h.labels
}

// Observe records a value
func (h *Histogram) Observe(value int64) {
	h.mu.Lock()
	defer h.mu.Unlock()

	h.sum += value
	h.count++

	// Convert value to milliseconds for comparison
	valueMs := float64(value) / float64(time.Millisecond)

	for i, bucket := range h.buckets {
		if valueMs <= bucket {
			h.counters[i]++
		}
	}
}

// Count returns the total observation count
func (h *Histogram) Count() uint64 {
	h.mu.RLock()
	defer h.mu.RUnlock()
	return h.count
}

// Sum returns the sum of all observations
func (h *Histogram) Sum() int64 {
	h.mu.RLock()
	defer h.mu.RUnlock()
	return h.sum
}

// Bucket returns the count for a specific bucket index
func (h *Histogram) Bucket(index int) uint64 {
	h.mu.RLock()
	defer h.mu.RUnlock()
	if index < 0 || index >= len(h.counters) {
		return 0
	}
	return h.counters[index]
}

// Summary tracks quantiles
type Summary struct {
	name       string
	count      uint64
	sum        int64
	values     []int64
	objectives map[float64]float64
	labels     map[string]string
	maxAge     time.Duration
	ageBuckets int
	mu         sync.RWMutex
}

// NewSummary creates a new summary
func NewSummary(name string, objectives map[float64]float64, labels map[string]string) *Summary {
	if labels == nil {
		labels = make(map[string]string)
	}
	if objectives == nil {
		objectives = DefaultSummaryObjectives
	}

	return &Summary{
		name:       name,
		objectives: objectives,
		labels:     labels,
		maxAge:     10 * time.Minute,
		ageBuckets: 5,
	}
}

// Name returns the summary name
func (s *Summary) Name() string {
	return s.name
}

// Type returns the metric type
func (s *Summary) Type() string {
	return "summary"
}

// Labels returns the summary labels
func (s *Summary) Labels() map[string]string {
	return s.labels
}

// Observe records a value
func (s *Summary) Observe(value int64) {
	s.mu.Lock()
	defer s.mu.Unlock()

	s.sum += value
	s.count++
	s.values = append(s.values, value)

	// Keep only last 1000 values for memory efficiency
	if len(s.values) > 1000 {
		s.values = s.values[len(s.values)-1000:]
	}
}

// Count returns the total observation count
func (s *Summary) Count() uint64 {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return s.count
}

// Sum returns the sum of all observations
func (s *Summary) Sum() int64 {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return s.sum
}

// Quantile returns the calculated quantile
func (s *Summary) Quantile(q float64) float64 {
	s.mu.RLock()
	defer s.mu.RUnlock()

	if len(s.values) == 0 {
		return 0
	}

	values := make([]int64, len(s.values))
	copy(values, s.values)

	sort.Slice(values, func(i, j int) bool {
		return values[i] < values[j]
	})

	// Calculate quantile
	n := float64(len(values))
	pos := q * (n - 1)
	index := int(pos)
	frac := pos - float64(index)

	if index+1 < len(values) {
		return float64(values[index]) + frac*float64(values[index+1]-values[index])
	}

	return float64(values[index])
}

// NewCollector creates a new metrics collector
func NewCollector(cfg MetricsConfig) *Collector {
	c := &Collector{
		metrics:       make(map[string]Metric),
		counters:      make(map[string]*Counter),
		gauges:        make(map[string]*Gauge),
		histograms:    make(map[string]*Histogram),
		summaries:     make(map[string]*Summary),
		errors:        make(map[string]uint64),
		providerUsage: make(map[string]*providerStats),
		shutdown:      make(chan struct{}),
	}

	// Initialize default metrics
	c.initDefaultMetrics()

	return c
}

// initDefaultMetrics initializes default metrics
func (c *Collector) initDefaultMetrics() {
	// HTTP request counter
	c.RegisterCounter("http_requests_total", map[string]string{
		"method": "GET",
		"path":   "/api/health",
	})

	// Request duration histogram
	c.RegisterHistogram("http_request_duration_seconds", nil, map[string]string{
		"method": "GET",
		"path":   "/api/health",
	})
}

// RegisterCounter registers a new counter
func (c *Collector) RegisterCounter(name string, labels map[string]string) *Counter {
	key := buildMetricKey(name, labels)

	c.mu.Lock()
	defer c.mu.Unlock()

	if counter, exists := c.counters[key]; exists {
		return counter
	}

	counter := NewCounter(name, labels)
	c.counters[key] = counter
	c.metrics[key] = counter

	return counter
}

// RegisterGauge registers a new gauge
func (c *Collector) RegisterGauge(name string, labels map[string]string) *Gauge {
	key := buildMetricKey(name, labels)

	c.mu.Lock()
	defer c.mu.Unlock()

	if gauge, exists := c.gauges[key]; exists {
		return gauge
	}

	gauge := NewGauge(name, labels)
	c.gauges[key] = gauge
	c.metrics[key] = gauge

	return gauge
}

// RegisterHistogram registers a new histogram
func (c *Collector) RegisterHistogram(name string, buckets []float64, labels map[string]string) *Histogram {
	key := buildMetricKey(name, labels)

	c.mu.Lock()
	defer c.mu.Unlock()

	if histogram, exists := c.histograms[key]; exists {
		return histogram
	}

	histogram := NewHistogram(name, buckets, labels)
	c.histograms[key] = histogram
	c.metrics[key] = histogram

	return histogram
}

// RegisterSummary registers a new summary
func (c *Collector) RegisterSummary(name string, objectives map[float64]float64, labels map[string]string) *Summary {
	key := buildMetricKey(name, labels)

	c.mu.Lock()
	defer c.mu.Unlock()

	if summary, exists := c.summaries[key]; exists {
		return summary
	}

	summary := NewSummary(name, objectives, labels)
	c.summaries[key] = summary
	c.metrics[key] = summary

	return summary
}

// RecordRequest records a request metric
func (c *Collector) RecordRequest(path string, duration time.Duration, success bool) {
	labels := map[string]string{
		"path":   path,
		"status": "success",
	}

	if !success {
		labels["status"] = "error"
	}

	// Record counter
	counter := c.RegisterCounter("http_requests_total", labels)
	counter.Inc()

	// Record duration histogram
	histogram := c.RegisterHistogram("http_request_duration_seconds", nil, labels)
	histogram.Observe(int64(duration))
}

// RecordError records an error metric
func (c *Collector) RecordError(errorType string) {
	c.errorsMu.Lock()
	defer c.errorsMu.Unlock()
	c.errors[errorType]++
}

// RecordCacheHit records a cache hit
func (c *Collector) RecordCacheHit(cacheType string) {
	atomic.AddUint64(&c.cacheHits, 1)

	labels := map[string]string{
		"type":  cacheType,
		"result": "hit",
	}
	c.RegisterCounter("cache_operations_total", labels).Inc()
}

// RecordCacheMiss records a cache miss
func (c *Collector) RecordCacheMiss(cacheType string) {
	atomic.AddUint64(&c.cacheMisses, 1)

	labels := map[string]string{
		"type":  cacheType,
		"result": "miss",
	}
	c.RegisterCounter("cache_operations_total", labels).Inc()
}

// RecordProviderUsage records AI provider usage
func (c *Collector) RecordProviderUsage(provider string, cost float64) {
	c.providerMu.Lock()
	defer c.providerMu.Unlock()

	if _, exists := c.providerUsage[provider]; !exists {
		c.providerUsage[provider] = &providerStats{}
	}

	stats := c.providerUsage[provider]
	atomic.AddUint64(&stats.requests, 1)
	stats.cost += cost

	labels := map[string]string{
		"provider": provider,
	}
	c.RegisterCounter("ai_requests_total", labels).Inc()
	c.RegisterGauge("ai_cost_usd", labels).Set(int64(cost * 100)) // Store as cents
}

// GetAllMetrics returns all metrics
func (c *Collector) GetAllMetrics() map[string]Metric {
	c.mu.RLock()
	defer c.mu.RUnlock()

	result := make(map[string]Metric, len(c.metrics))
	for k, v := range c.metrics {
		result[k] = v
	}

	return result
}

// GetErrorMetrics returns error metrics
func (c *Collector) GetErrorMetrics() map[string]uint64 {
	c.errorsMu.RLock()
	defer c.errorsMu.RUnlock()

	result := make(map[string]uint64, len(c.errors))
	for k, v := range c.errors {
		result[k] = v
	}

	return result
}

// GetPrometheusMetrics returns metrics in Prometheus format
func (c *Collector) GetPrometheusMetrics() []byte {
	var buf bytes.Buffer

	// Write counters
	c.mu.RLock()
	counters := make([]*Counter, 0, len(c.counters))
	for _, counter := range c.counters {
		counters = append(counters, counter)
	}
	c.mu.RUnlock()

	sort.Slice(counters, func(i, j int) bool {
		return counters[i].name < counters[j].name
	})

	for _, counter := range counters {
		writeMeta(&buf, counter.name, "counter")
		writeSample(&buf, counter.name, counter.labels, counter.value)
	}

	// Write gauges
	c.mu.RLock()
	gauges := make([]*Gauge, 0, len(c.gauges))
	for _, gauge := range c.gauges {
		gauges = append(gauges, gauge)
	}
	c.mu.RUnlock()

	sort.Slice(gauges, func(i, j int) bool {
		return gauges[i].name < gauges[j].name
	})

	for _, gauge := range gauges {
		writeMeta(&buf, gauge.name, "gauge")
		writeSample(&buf, gauge.name, gauge.labels, uint64(gauge.Value()))
	}

	// Write histograms
	c.mu.RLock()
	histograms := make([]*Histogram, 0, len(c.histograms))
	for _, histogram := range c.histograms {
		histograms = append(histograms, histogram)
	}
	c.mu.RUnlock()

	sort.Slice(histograms, func(i, j int) bool {
		return histograms[i].name < histograms[j].name
	})

	for _, histogram := range histograms {
		writeHistogramMeta(&buf, histogram.name)

		labelStr := formatLabels(histogram.labels)
		count := histogram.Count()
		sum := histogram.Sum()

		// Write bucket, sum, count for each bucket
		cumulative := uint64(0)
		for i, bucket := range histogram.buckets {
			cumulative += histogram.counters[i]
			bucketLabels := copyLabels(histogram.labels)
			bucketLabels["le"] = strconv.FormatFloat(bucket, 'f', -1, 64)
			writeSampleWithLabels(&buf, histogram.name+"_bucket", bucketLabels, cumulative)
		}

		// +Inf bucket
		infLabels := copyLabels(histogram.labels)
		infLabels["le"] = "+Inf"
		writeSampleWithLabels(&buf, histogram.name+"_bucket", infLabels, count)

		// Sum
		writeSampleWithLabels(&buf, histogram.name+"_sum", histogram.labels, uint64(sum))

		// Count
		writeSampleWithLabels(&buf, histogram.name+"_count", histogram.labels, count)
	}

	// Write errors
	c.errorsMu.RLock()
	errors := make(map[string]uint64, len(c.errors))
	for k, v := range c.errors {
		errors[k] = v
	}
	c.errorsMu.RUnlock()

	for errorType, count := range errors {
		writeMeta(&buf, "http_errors_total", "counter")
		writeSampleWithLabels(&buf, "http_errors_total", map[string]string{"error_type": errorType}, count)
	}

	// Write cache stats
	writeMeta(&buf, "cache_hits_total", "counter")
	writeSample(&buf, "cache_hits_total", nil, atomic.LoadUint64(&c.cacheHits))

	writeMeta(&buf, "cache_misses_total", "counter")
	writeSample(&buf, "cache_misses_total", nil, atomic.LoadUint64(&c.cacheMisses))

	return buf.Bytes()
}

// Shutdown cleans up the collector
func (c *Collector) Shutdown() {
	close(c.shutdown)
}

// buildMetricKey builds a unique key for a metric
func buildMetricKey(name string, labels map[string]string) string {
	if len(labels) == 0 {
		return name
	}

	var buf bytes.Buffer
	buf.WriteString(name)
	buf.WriteByte('{')

	// Sort label keys for consistency
	keys := make([]string, 0, len(labels))
	for k := range labels {
		keys = append(keys, k)
	}
	sort.Strings(keys)

	for i, k := range keys {
		if i > 0 {
			buf.WriteByte(',')
		}
		buf.WriteString(k)
		buf.WriteByte('=')
		buf.WriteString(strconv.Quote(labels[k]))
	}

	buf.WriteByte('}')
	return buf.String()
}

// formatLabels formats labels for Prometheus output
func formatLabels(labels map[string]string) string {
	if len(labels) == 0 {
		return ""
	}

	var buf bytes.Buffer
	buf.WriteByte('{')

	keys := make([]string, 0, len(labels))
	for k := range labels {
		keys = append(keys, k)
	}
	sort.Strings(keys)

	for i, k := range keys {
		if i > 0 {
			buf.WriteByte(',')
		}
		buf.WriteString(k)
		buf.WriteString(`="`)
		buf.WriteString(prometheusEscape(labels[k]))
		buf.WriteByte('"')
	}

	buf.WriteByte('}')
	return buf.String()
}

// copyLabels creates a copy of a labels map
func copyLabels(labels map[string]string) map[string]string {
	result := make(map[string]string, len(labels))
	for k, v := range labels {
		result[k] = v
	}
	return result
}

// writeMeta writes metric metadata
func writeMeta(buf *bytes.Buffer, name, metricType string) {
	buf.WriteString("# HELP ")
	buf.WriteString(name)
	buf.WriteByte(' ')
	buf.WriteString("See documentation for details\n")

	buf.WriteString("# TYPE ")
	buf.WriteString(name)
	buf.WriteByte(' ')
	buf.WriteString(metricType)
	buf.WriteByte('\n')
}

// writeHistogramMeta writes histogram metadata
func writeHistogramMeta(buf *bytes.Buffer, name string) {
	buf.WriteString("# HELP ")
	buf.WriteString(name)
	buf.WriteString(" Request duration in seconds\n")

	buf.WriteString("# TYPE ")
	buf.WriteString(name)
	buf.WriteString(" histogram\n")
}

// writeSample writes a metric sample
func writeSample(buf *bytes.Buffer, name string, labels map[string]string, value uint64) {
	buf.WriteString(name)

	if len(labels) > 0 {
		buf.WriteString(formatLabels(labels))
	}

	buf.WriteByte(' ')
	buf.WriteString(strconv.FormatUint(value, 10))
	buf.WriteByte('\n')
}

// writeSampleWithLabels writes a metric sample with explicit labels
func writeSampleWithLabels(buf *bytes.Buffer, name string, labels map[string]string, value uint64) {
	buf.WriteString(name)

	if len(labels) > 0 {
		buf.WriteString(formatLabels(labels))
	}

	buf.WriteByte(' ')
	buf.WriteString(strconv.FormatUint(value, 10))
	buf.WriteByte('\n')
}

// prometheusEscape escapes a string for Prometheus format
func prometheusEscape(s string) string {
	s = strings.ReplaceAll(s, "\\", "_")
	s = strings.ReplaceAll(s, "\"", "'")
	s = strings.ReplaceAll(s, "\n", " ")
	return s
}

// MetricsConfig holds metrics configuration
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
		Labels:    map[string]string{"env": "production"},
	}
}
