// Package handlers provides HTTP request handlers for the Native Performance Router.
// This file contains the routing handler for intelligent AI model routing.
//
// The routing handler implements smart decision-making for selecting the optimal
// AI provider based on cost, latency, and quality requirements.
//
// Author: Team 5 - Optimization Agents (Agent 8: team5-native-router)
package handlers

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net"
	"net/http"
	"runtime"
	"strings"
	"sync"
	"time"

	"github.com/SuperInstance/native-router/cache"
	"github.com/SuperInstance/native-router/config"
	"github.com/SuperInstance/native-router/metrics"
	"github.com/SuperInstance/native-router/pool"
	"github.com/valyala/bytebufferpool"
	"github.com/valyala/fasthttp"
)

const (
	// Default timeout for downstream requests
	defaultTimeout = 30 * time.Second

	// Maximum retries for failed requests
	maxRetries = 2
)

// RouteRequest represents a routing request
type RouteRequest struct {
	Task         string            `json:"task"`
	Prompt       string            `json:"prompt,omitempty"`
	Context      string            `json:"context,omitempty"`
	Urgency      string            `json:"urgency,omitempty"` // immediate, batch, economy
	MaxCost      float64           `json:"max_cost,omitempty"`
	MinQuality   float64           `json:"min_quality,omitempty"` // 0-1
	Temperature  float64           `json:"temperature,omitempty"`
	MaxTokens    int               `json:"max_tokens,omitempty"`
	Provider     string            `json:"provider,omitempty"` // specific provider override
	Params       map[string]interface{} `json:"params,omitempty"`
}

// RouteResponse represents a routing response
type RouteResponse struct {
	Provider     string            `json:"provider"`
	ProviderType string            `json:"provider_type"`
	EstimatedCost float64          `json:"estimated_cost"`
	EstimatedLatency int           `json:"estimated_latency_ms"`
	Quality      float64           `json:"quality"`
	CacheHit     bool              `json:"cache_hit"`
	ExecutedLocally bool           `json:"executed_locally,omitempty"`
	Result       string            `json:"result,omitempty"`
	Error        string            `json:"error,omitempty"`
	Metadata     map[string]interface{} `json:"metadata,omitempty"`
	Timestamp    string            `json:"timestamp"`
}

// Provider represents an AI provider configuration
type Provider struct {
	Name        string            `json:"name"`
	Type        string            `json:"type"` // premium, standard, economy, free, local
	BaseURL     string            `json:"base_url"`
	APIKey      string            `json:"api_key,omitempty"`
	Enabled     bool              `json:"enabled"`
	CostPer1K   float64           `json:"cost_per_1k_tokens"`
	AvgLatency  int               `json:"avg_latency_ms"`
	Quality     float64           `json:"quality"` // 0-1
	SupportsStreaming bool        `json:"supports_streaming"`
	MaxTokens   int               `json:"max_tokens"`
	RateLimit   int               `json:"rate_limit_rpm"`
	Tags        []string          `json:"tags,omitempty"`
}

// RouteHandler handles routing requests
type RouteHandler struct {
	config   *config.Config
	cache    *cache.Cache
	pool     *pool.Pool
	metrics  *metrics.Collector

	providers       map[string]*Provider
	providersMu     sync.RWMutex

	requestCounter  uint64
	requestCounterMu sync.Mutex

	// Local execution support
	localExecution bool
	localGPUDetected bool
}

// NewRouteHandler creates a new route handler
func NewRouteHandler(cfg *config.Config, c *cache.Cache, p *pool.Pool, m *metrics.Collector) *RouteHandler {
	h := &RouteHandler{
		config:          cfg,
		cache:           c,
		pool:            p,
		metrics:         m,
		providers:       make(map[string]*Provider),
		localExecution:  true,
		localGPUDetected: detectGPU(),
	}

	// Initialize default providers
	h.initDefaultProviders()

	return h
}

// detectGPU detects if a local GPU is available
func detectGPU() bool {
	// Check for NVIDIA GPU via nvidia-smi
	// This is a simplified check
	// In production, use proper GPU detection libraries
	return runtime.NumCPU() >= 4 // Simple heuristic for now
}

// initDefaultProviders initializes the default AI providers
func (h *RouteHandler) initDefaultProviders() {
	h.providersMu.Lock()
	defer h.providersMu.Unlock()

	// OpenAI (Premium)
	h.providers["openai"] = &Provider{
		Name:       "openai",
		Type:       "premium",
		BaseURL:    "https://api.openai.com/v1",
		CostPer1K:  0.002,
		AvgLatency: 1500,
		Quality:    0.95,
		SupportsStreaming: true,
		MaxTokens:  128000,
		RateLimit:  10000,
		Tags:       []string{"gpt-4", "gpt-3.5", "chat"},
	}

	// Anthropic (Premium)
	h.providers["anthropic"] = &Provider{
		Name:       "anthropic",
		Type:       "premium",
		BaseURL:    "https://api.anthropic.com/v1",
		CostPer1K:  0.003,
		AvgLatency: 2000,
		Quality:    0.94,
		SupportsStreaming: true,
		MaxTokens:  200000,
		RateLimit:  5000,
		Tags:       []string{"claude", "chat", "analysis"},
	}

	// Zhipu (Standard)
	h.providers["zhipu"] = &Provider{
		Name:       "zhipu",
		Type:       "standard",
		BaseURL:    "https://open.bigmodel.cn/api/paas/v4",
		CostPer1K:  0.0001,
		AvgLatency: 2000,
		Quality:    0.85,
		SupportsStreaming: true,
		MaxTokens:  128000,
		RateLimit:  1000,
		Tags:       []string{"glm", "chat", "chinese"},
	}

	// DeepSeek (Economy)
	h.providers["deepseek"] = &Provider{
		Name:       "deepseek",
		Type:       "economy",
		BaseURL:    "https://api.deepseek.com/v1",
		CostPer1K:  0.000014,
		AvgLatency: 2500,
		Quality:    0.82,
		SupportsStreaming: true,
		MaxTokens:  128000,
		RateLimit:  500,
		Tags:       []string{"deepseek", "coding", "chat"},
	}

	// Cloudflare Workers AI (Free tier)
	h.providers["cloudflare"] = &Provider{
		Name:       "cloudflare",
		Type:       "free",
		BaseURL:    "https://api.cloudflare.com/client/v4/accounts/",
		CostPer1K:  0.0,
		AvgLatency: 500,
		Quality:    0.75,
		SupportsStreaming: false,
		MaxTokens:  4096,
		RateLimit:  10000,
		Tags:       []string{"edge", "free", "fast"},
	}

	// Local execution
	h.providers["local"] = &Provider{
		Name:       "local",
		Type:       "local",
		BaseURL:    "http://localhost:11434/v1",
		CostPer1K:  0.0,
		AvgLatency: 100,
		Quality:    0.70,
		SupportsStreaming: true,
		MaxTokens:  8192,
		RateLimit:  1000000,
		Tags:       []string{"ollama", "local", "free"},
	}
}

// HandleRoute handles the main routing endpoint
func (h *RouteHandler) HandleRoute(ctx *fasthttp.RequestCtx) {
	startTime := time.Now()

	// Parse request
	var req RouteRequest
	if err := json.Unmarshal(ctx.PostBody(), &req); err != nil {
		h.errorResponse(ctx, fasthttp.StatusBadRequest, "invalid_request", err.Error())
		return
	}

	// Validate request
	if req.Task == "" {
		h.errorResponse(ctx, fasthttp.StatusBadRequest, "invalid_request", "task is required")
		return
	}

	// Set default urgency
	if req.Urgency == "" {
		req.Urgency = "batch"
	}

	// Check cache for similar requests
	cacheKey := h.buildCacheKey(req)
	if cached, found := h.cache.Get(cacheKey); found {
		h.metrics.RecordCacheHit("route")
		var resp RouteResponse
		if err := json.Unmarshal(cached, &resp); err == nil {
			resp.CacheHit = true
			h.sendJSON(ctx, fasthttp.StatusOK, resp)
			return
		}
	}

	// Select optimal provider
	provider := h.selectProvider(&req)

	// Estimate costs and latency
	estimatedCost := h.estimateCost(&req, provider)
	estimatedLatency := h.estimateLatency(&req, provider)

	// Execute locally or route to provider
	var result string
	var executedLocally bool
	var err error

	if h.shouldExecuteLocally(&req, provider) {
		result, executedLocally, err = h.executeLocally(ctx, &req)
	} else {
		result, executedLocally, err = h.executeDownstream(ctx, &req, provider)
	}

	// Build response
	resp := RouteResponse{
		Provider:         provider.Name,
		ProviderType:     provider.Type,
		EstimatedCost:    estimatedCost,
		EstimatedLatency: estimatedLatency,
		Quality:          provider.Quality,
		CacheHit:         false,
		ExecutedLocally:  executedLocally,
		Result:           result,
		Timestamp:        time.Now().UTC().Format(time.RFC3339),
	}

	if err != nil {
		resp.Error = err.Error()
		h.metrics.RecordError("route_execution")
	}

	// Cache response
	if resp.Error == "" {
		if respBytes, err := json.Marshal(resp); err == nil {
			h.cache.SetWithTTL(cacheKey, respBytes, 5*time.Minute)
		}
	}

	// Record metrics
	duration := time.Since(startTime)
	h.metrics.RecordRequest("route", duration, resp.Error == "")
	h.metrics.RecordProviderUsage(provider.Name, estimatedCost)

	h.sendJSON(ctx, fasthttp.StatusOK, resp)
}

// selectProvider selects the optimal provider based on request parameters
func (h *RouteHandler) selectProvider(req *RouteRequest) *Provider {
	h.providersMu.RLock()
	defer h.providersMu.RUnlock()

	// If provider specified, use it
	if req.Provider != "" {
		if p, exists := h.providers[req.Provider]; exists && p.Enabled {
			return p
		}
	}

	// Select based on urgency
	switch req.Urgency {
	case "immediate":
		// Prioritize speed (latency)
		return h.findFastestProvider(req)
	case "economy":
		// Prioritize cost
		return h.findCheapestProvider(req)
	case "batch":
		// Balance cost and quality
		return h.findBalancedProvider(req)
	default:
		return h.findBalancedProvider(req)
	}
}

// findFastestProvider finds the provider with lowest latency
func (h *RouteHandler) findFastestProvider(req *RouteRequest) *Provider {
	var best *Provider
	bestLatency := int(^uint(0) >> 1) // Max int

	for _, p := range h.providers {
		if !p.Enabled {
			continue
		}

		// Check max cost constraint
		if req.MaxCost > 0 && h.estimateCost(req, p) > req.MaxCost {
			continue
		}

		// Check quality constraint
		if req.MinQuality > 0 && p.Quality < req.MinQuality {
			continue
		}

		if p.AvgLatency < bestLatency {
			best = p
			bestLatency = p.AvgLatency
		}
	}

	if best == nil {
		// Fallback to first available
		for _, p := range h.providers {
			if p.Enabled {
				return p
			}
		}
	}

	return best
}

// findCheapestProvider finds the provider with lowest cost
func (h *RouteHandler) findCheapestProvider(req *RouteRequest) *Provider {
	var best *Provider
	bestCost := float64(-1)

	for _, p := range h.providers {
		if !p.Enabled {
			continue
		}

		// Check quality constraint
		if req.MinQuality > 0 && p.Quality < req.MinQuality {
			continue
		}

		cost := h.estimateCost(req, p)
		if bestCost < 0 || cost < bestCost {
			best = p
			bestCost = cost
		}
	}

	if best == nil {
		// Fallback to first available
		for _, p := range h.providers {
			if p.Enabled {
				return p
			}
		}
	}

	return best
}

// findBalancedProvider finds a balanced provider (cost/quality ratio)
func (h *RouteHandler) findBalancedProvider(req *RouteRequest) *Provider {
	var best *Provider
	bestScore := float64(-1)

	for _, p := range h.providers {
		if !p.Enabled {
			continue
		}

		// Check constraints
		if req.MaxCost > 0 && h.estimateCost(req, p) > req.MaxCost {
			continue
		}
		if req.MinQuality > 0 && p.Quality < req.MinQuality {
			continue
		}

		// Calculate score: quality / cost (higher is better)
		// Avoid division by zero
		cost := h.estimateCost(req, p)
		var score float64
		if cost > 0 {
			score = p.Quality / cost
		} else {
			score = p.Quality * 1000 // Free providers get bonus
		}

		if score > bestScore {
			best = p
			bestScore = score
		}
	}

	if best == nil {
		// Fallback to first available
		for _, p := range h.providers {
			if p.Enabled {
				return p
			}
		}
	}

	return best
}

// estimateCost estimates the cost of a request
func (h *RouteHandler) estimateCost(req *RouteRequest, provider *Provider) float64 {
	// Estimate token count (rough approximation)
	estimatedTokens := len(req.Prompt) + len(req.Context)
	if req.MaxTokens > 0 {
		estimatedTokens += req.MaxTokens
	} else {
		estimatedTokens += 500 // Default output
	}

	// Calculate cost
	costPerToken := provider.CostPer1K / 1000
	return float64(estimatedTokens) * costPerToken
}

// estimateLatency estimates the latency of a request
func (h *RouteHandler) estimateLatency(req *RouteRequest, provider *Provider) int {
	// Base latency + processing time
	baseLatency := provider.AvgLatency
	processingTime := len(req.Prompt) / 100 // Rough estimate
	return baseLatency + processingTime
}

// shouldExecuteLocally determines if request should be executed locally
func (h *RouteHandler) shouldExecuteLocally(req *RouteRequest, provider *Provider) bool {
	if !h.localExecution {
		return false
	}

	// Local execution for simple tasks
	if req.Task == "health" || req.Task == "status" {
		return true
	}

	// Execute locally if provider is local type
	if provider.Type == "local" {
		return true
	}

	// For economy urgency with small tasks, consider local
	if req.Urgency == "economy" && len(req.Prompt) < 1000 && h.localGPUDetected {
		return true
	}

	return false
}

// executeLocally executes a request locally
func (h *RouteHandler) executeLocally(ctx *fasthttp.RequestCtx, req *RouteRequest) (string, bool, error) {
	// Check if local Ollama is available
	if h.isLocalAvailable() {
		return h.executeOllama(req)
	}

	// Execute built-in handlers
	switch req.Task {
	case "health":
		return `{"status":"healthy","service":"native-router"}`, true, nil
	case "echo":
		return req.Prompt, true, nil
	default:
		return "", false, fmt.Errorf("local execution not available for task: %s", req.Task)
	}
}

// isLocalAvailable checks if local execution is available
func (h *RouteHandler) isLocalAvailable() bool {
	// Try to connect to Ollama
	conn, err := net.DialTimeout("tcp", "localhost:11434", 1*time.Second)
	if err == nil {
		conn.Close()
		return true
	}
	return false
}

// executeOllama executes a request via local Ollama
func (h *RouteHandler) executeOllama(req *RouteRequest) (string, bool, error) {
	ollamaURL := "http://localhost:11434/api/generate"

	payload := map[string]interface{}{
		"model":  "llama2",
		"prompt": req.Prompt,
		"stream": false,
	}

	payloadBytes, err := json.Marshal(payload)
	if err != nil {
		return "", false, err
	}

	// Create HTTP request
	httpReq, err := http.NewRequest("POST", ollamaURL, bytes.NewReader(payloadBytes))
	if err != nil {
		return "", false, err
	}

	httpReq.Header.Set("Content-Type", "application/json")

	client := &http.Client{
		Timeout: 30 * time.Second,
	}

	resp, err := client.Do(httpReq)
	if err != nil {
		return "", false, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return "", false, fmt.Errorf("ollama returned status %d", resp.StatusCode)
	}

	var result map[string]interface{}
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return "", false, err
	}

	if response, ok := result["response"].(string); ok {
		return response, true, nil
	}

	return "", false, fmt.Errorf("invalid ollama response")
}

// executeDownstream executes a request via downstream provider
func (h *RouteHandler) executeDownstream(ctx *fasthttp.RequestCtx, req *RouteRequest, provider *Provider) (string, bool, error) {
	// Build downstream request
	downstreamURL := provider.BaseURL

	// Use connection pool
	conn, err := h.pool.Get(downstreamURL)
	if err != nil {
		return "", false, fmt.Errorf("failed to get connection: %w", err)
	}
	defer h.pool.Put(downstreamURL, conn)

	// Create request body
	payload := map[string]interface{}{
		"model":       h.getModelForProvider(provider),
		"messages":    []map[string]string{{"role": "user", "content": req.Prompt}},
		"temperature": req.Temperature,
	}

	if req.MaxTokens > 0 {
		payload["max_tokens"] = req.MaxTokens
	}

	// Merge custom params
	for k, v := range req.Params {
		payload[k] = v
	}

	payloadBytes, err := json.Marshal(payload)
	if err != nil {
		return "", false, err
	}

	// Create HTTP request
	httpReq, err := http.NewRequest("POST", downstreamURL+"/chat/completions", bytes.NewReader(payloadBytes))
	if err != nil {
		return "", false, err
	}

	// Set headers
	httpReq.Header.Set("Content-Type", "application/json")
	if provider.APIKey != "" {
		httpReq.Header.Set("Authorization", "Bearer "+provider.APIKey)
	}

	// Execute with timeout
	client := &http.Client{
		Timeout: defaultTimeout,
	}

	resp, err := client.Do(httpReq)
	if err != nil {
		return "", false, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return "", false, fmt.Errorf("provider returned status %d", resp.StatusCode)
	}

	var result map[string]interface{}
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return "", false, err
	}

	// Extract response from provider-specific format
	if choices, ok := result["choices"].([]interface{}); ok && len(choices) > 0 {
		if choice, ok := choices[0].(map[string]interface{}); ok {
			if message, ok := choice["message"].(map[string]interface{}); ok {
				if content, ok := message["content"].(string); ok {
					return content, false, nil
				}
			}
		}
	}

	return "", false, fmt.Errorf("invalid provider response format")
}

// getModelForProvider returns the default model for a provider
func (h *RouteHandler) getModelForProvider(provider *Provider) string {
	switch provider.Name {
	case "openai":
		return "gpt-3.5-turbo"
	case "anthropic":
		return "claude-3-haiku-20240307"
	case "zhipu":
		return "glm-4"
	case "deepseek":
		return "deepseek-chat"
	case "cloudflare":
		return "@cf/meta/llama-2-7b-chat-int8"
	case "local":
		return "llama2"
	default:
		return "default"
	}
}

// buildCacheKey builds a cache key for a request
func (h *RouteHandler) buildCacheKey(req RouteRequest) string {
	buf := bytebufferpool.Get()
	defer bytebufferpool.Put(buf)

	buf.WriteString("route:")
	buf.WriteString(req.Task)
	buf.WriteString(":")
	buf.WriteString(req.Urgency)

	if req.Provider != "" {
		buf.WriteString(":")
		buf.WriteString(req.Provider)
	}

	// Hash prompt for cache key (simplified)
	promptHash := simpleHash(req.Prompt + req.Context)
	buf.WriteString(":")
	buf.WriteString(promptHash)

	return buf.String()
}

// simpleHash creates a simple hash of a string
func simpleHash(s string) string {
	hash := uint32(2166136261)
	const prime32 = uint32(16777619)

	for i := 0; i < len(s); i++ {
		hash *= prime32
		hash ^= uint32(s[i])
	}

	return fmt.Sprintf("%x", hash)
}

// sendJSON sends a JSON response
func (h *RouteHandler) sendJSON(ctx *fasthttp.RequestCtx, statusCode int, data interface{}) {
	ctx.SetContentType("application/json; charset=utf-8")
	ctx.SetStatusCode(statusCode)

	body, err := json.Marshal(data)
	if err != nil {
		ctx.Error("Internal server error", fasthttp.StatusInternalServerError)
		return
	}

	ctx.SetBody(body)
}

// errorResponse sends an error response
func (h *RouteHandler) errorResponse(ctx *fasthttp.RequestCtx, statusCode int, errorCode, message string) {
	ctx.SetContentType("application/json; charset=utf-8")
	ctx.SetStatusCode(statusCode)

	resp := map[string]interface{}{
		"error":   errorCode,
		"message": message,
	}

	body, _ := json.Marshal(resp)
	ctx.SetBody(body)

	h.metrics.RecordError(errorCode)
}

// HandleGetRoute handles GET requests to the route endpoint
func (h *RouteHandler) HandleGetRoute(ctx *fasthttp.RequestCtx) {
	ctx.SetContentType("application/json")
	ctx.SetStatusCode(fasthttp.StatusMethodNotAllowed)

	resp := map[string]string{
		"error": "method_not_allowed",
		"message": "Use POST to /api/route",
	}

	body, _ := json.Marshal(resp)
	ctx.SetBody(body)
}

// HandleProviders returns the list of available providers
func (h *RouteHandler) HandleProviders(ctx *fasthttp.RequestCtx) {
	h.providersMu.RLock()
	defer h.providersMu.RUnlock()

	providers := make([]map[string]interface{}, 0, len(h.providers))

	for _, p := range h.providers {
		if !p.Enabled {
			continue
		}

		provider := map[string]interface{}{
			"name":         p.Name,
			"type":         p.Type,
			"cost_per_1k":  p.CostPer1K,
			"avg_latency":  p.AvgLatency,
			"quality":      p.Quality,
			"max_tokens":   p.MaxTokens,
			"tags":         p.Tags,
		}

		providers = append(providers, provider)
	}

	ctx.SetContentType("application/json")
	ctx.SetStatusCode(fasthttp.StatusOK)

	resp := map[string]interface{}{
		"providers": providers,
		"count":     len(providers),
	}

	body, _ := json.Marshal(resp)
	ctx.SetBody(body)
}
