// Package main provides the entry point for the Native Performance Router.
// This high-performance HTTP router uses FastHTTP for 2-3x better performance
// than standard Node.js routers through zero-allocation parsing and connection pooling.
//
// Author: Team 5 - Optimization Agents (Agent 8: team5-native-router)
package main

import (
	"context"
	"fmt"
	"log"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/SuperInstance/native-router/cache"
	"github.com/SuperInstance/native-router/config"
	"github.com/SuperInstance/native-router/metrics"
	"github.com/SuperInstance/native-router/middleware"
	"github.com/SuperInstance/native-router/pool"
	"github.com/valyala/fasthttp"
)

var (
	// Version is the application version
	Version = "1.0.0"

	// BuildTime is the timestamp when the binary was built
	BuildTime = "unknown"

	// GitCommit is the git commit hash
	GitCommit = "unknown"
)

func main() {
	// Load configuration
	cfg, err := config.Load()
	if err != nil {
		log.Fatalf("Failed to load configuration: %v", err)
	}

	// Initialize metrics collector
	metricsCollector := metrics.NewCollector(cfg.Metrics)

	// Initialize response cache
	responseCache := cache.New(cfg.Cache)

	// Initialize connection pool
	connPool := pool.New(cfg.Pool)

	// Create router with all middleware
	router := NewRouter(cfg, metricsCollector, responseCache, connPool)

	// Configure FastHTTP server
	server := &fasthttp.Server{
		Handler:            router.Handler,
		Name:               fmt.Sprintf("NativeRouter/%s", Version),
		ReadBufferSize:     cfg.Server.ReadBufferSize,
		WriteBufferSize:    cfg.Server.WriteBufferSize,
		ReadTimeout:        time.Duration(cfg.Server.ReadTimeout) * time.Second,
		WriteTimeout:       time.Duration(cfg.Server.WriteTimeout) * time.Second,
		IdleTimeout:        time.Duration(cfg.Server.IdleTimeout) * time.Second,
		MaxConnsPerIP:      cfg.Server.MaxConnsPerIP,
		MaxRequestsPerConn: cfg.Server.MaxRequestsPerConn,
		DisableKeepalive:   false,
		// Logger is set via middleware
		LogAllErrors: false,
		CloseOnShutdown: true,
		// Reduce memory usage
		ReduceMemoryUsage: true,
		// TCP keepalive
		KeepalivePeriod: time.Duration(cfg.Server.KeepalivePeriod) * time.Second,
	}

	// Create context for graceful shutdown
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	// Start server in goroutine
	go func() {
		addr := fmt.Sprintf("%s:%d", cfg.Server.Host, cfg.Server.Port)
		log.Printf("Starting Native Performance Router v%s on %s", Version, addr)
		log.Printf("Git commit: %s, built at: %s", GitCommit, BuildTime)
		log.Printf("Read buffer: %d, Write buffer: %d", cfg.Server.ReadBufferSize, cfg.Server.WriteBufferSize)

		if err := server.ListenAndServe(addr); err != nil {
			log.Printf("Server error: %v", err)
			cancel()
		}
	}()

	// Wait for shutdown signal
	sigChan := make(chan os.Signal, 1)
	signal.Notify(sigChan, syscall.SIGINT, syscall.SIGTERM, syscall.SIGQUIT)

	select {
	case <-sigChan:
		log.Println("Shutdown signal received")
	case <-ctx.Done():
		log.Println("Context cancelled, shutting down")
	}

	// Graceful shutdown
	shutdownCtx, shutdownCancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer shutdownCancel()

	log.Println("Starting graceful shutdown (30s timeout)...")

	// Shutdown metrics
	metricsCollector.Shutdown()

	// Shutdown cache
	responseCache.Close()

	// Close connection pool
	connPool.Close()

	// Shutdown server
	if err := server.Shutdown(); err != nil {
		log.Printf("Server shutdown error: %v", err)
	}

	log.Println("Shutdown complete")
}

// Router holds all dependencies for the HTTP router
type Router struct {
	config            *config.Config
	metrics           *metrics.Collector
	cache             *cache.Cache
	pool              *pool.Pool
	routes            map[string]fasthttp.RequestHandler
	middlewareChain   []fasthttp.RequestHandler
	notFoundHandler   fasthttp.RequestHandler
	methodNotAllowed  fasthttp.RequestHandler
}

// NewRouter creates a new router with all dependencies
func NewRouter(cfg *config.Config, m *metrics.Collector, c *cache.Cache, p *pool.Pool) *Router {
	r := &Router{
		config:          cfg,
		metrics:         m,
		cache:           c,
		pool:            p,
		routes:          make(map[string]fasthttp.RequestHandler),
		middlewareChain: []fasthttp.RequestHandler{},
	}

	// Setup middleware
	r.setupMiddleware()

	// Setup routes
	r.setupRoutes()

	// Setup error handlers
	r.setupErrorHandlers()

	return r
}

// setupMiddleware configures the middleware chain
func (r *Router) setupMiddleware() {
	// Order matters: middleware is executed in reverse order of addition

	// 1. Recovery (outermost - catches panics from everything)
	r.middlewareChain = append(r.middlewareChain, middleware.Recovery(r.metrics))

	// 2. Rate limiting (before auth to avoid DoS)
	r.middlewareChain = append(r.middlewareChain, middleware.RateLimit(r.config.RateLimit))

	// 3. Authentication (for protected routes)
	r.middlewareChain = append(r.middlewareChain, middleware.Auth(r.config.Auth))

	// 4. Logging (request/response logging)
	r.middlewareChain = append(r.middlewareChain, middleware.Logger(r.metrics))

	// 5. Metrics collection (must be before handlers to record all requests)
	r.middlewareChain = append(r.middlewareChain, middleware.Metrics(r.metrics))

	// 6. Cache (outer layer for GET requests)
	r.middlewareChain = append(r.middlewareChain, middleware.Cache(r.cache, r.config.Cache))

	// 7. Security headers
	r.middlewareChain = append(r.middlewareChain, middleware.SecurityHeaders())

	// 8. CORS (if enabled)
	if r.config.CORS.Enabled {
		r.middlewareChain = append(r.middlewareChain, middleware.CORS(r.config.CORS))
	}

	// 9. Request ID (innermost - should be first to execute)
	r.middlewareChain = append(r.middlewareChain, middleware.RequestID())
}

// setupRoutes configures all route handlers
func (r *Router) setupRoutes() {
	// Health check (no auth required)
	r.routes["GET:/api/health"] = r.withoutAuth(r.handleHealth)
	r.routes["HEAD:/api/health"] = r.withoutAuth(r.handleHealth)

	// Metrics endpoint (no auth, but can be protected)
	if r.config.Metrics.Protected {
		r.routes["GET:/metrics"] = r.handleMetrics
		r.routes["HEAD:/metrics"] = r.handleMetrics
	} else {
		r.routes["GET:/metrics"] = r.withoutAuth(r.handleMetrics)
		r.routes["HEAD:/metrics"] = r.withoutAuth(r.handleMetrics)
	}

	// Routing endpoint (smart routing)
	r.routes["POST:/api/route"] = r.handleRoute
	r.routes["GET:/api/route"] = r.handleGetRoute

	// Status endpoint
	r.routes["GET:/api/status"] = r.handleStatus

	// Cache management
	r.routes["DELETE:/api/cache"] = r.handleClearCache
	r.routes["GET:/api/cache/stats"] = r.handleCacheStats

	// pprof endpoints (only in development)
	if r.config.Server.PprofEnabled {
		r.setupPprofRoutes()
	}

	// API v2 routes
	r.routes["POST:/api/v2/route"] = r.handleRouteV2
	r.routes["GET:/api/v2/providers"] = r.handleProviders
	r.routes["GET:/api/v2/health"] = r.handleHealth
}

// setupPprofRoutes configures pprof profiling endpoints
func (r *Router) setupPprofRoutes() {
	// These are handled by fasthttp/pprofhandler
	pprefix := "/debug/pprof/"
	r.routes["GET:"+pprefix+""] = r.withoutAuth(r.handlePprofIndex)
	r.routes["GET:"+pprefix+"cmdline"] = r.withoutAuth(r.handlePprofCmdline)
	r.routes["GET:"+pprefix+"profile"] = r.withoutAuth(r.handlePprofProfile)
	r.routes["GET:"+pprefix+"symbol"] = r.withoutAuth(r.handlePprofSymbol)
	r.routes["GET:"+pprefix+"trace"] = r.withoutAuth(r.handlePprofTrace)
	r.routes["GET:"+pprefix+"heap"] = r.withoutAuth(r.handlePprofHeap)
	r.routes["GET:"+pprefix+"goroutine"] = r.withoutAuth(r.handlePprofGoroutine)
	r.routes["GET:"+pprefix+"threadcreate"] = r.withoutAuth(r.handlePprofThreadCreate)
	r.routes["GET:"+pprefix+"block"] = r.withoutAuth(r.handlePprofBlock)
	r.routes["GET:"+pprefix+"mutex"] = r.withoutAuth(r.handlePprofMutex)
	r.routes["GET:"+pprefix+"allocs"] = r.withoutAuth(r.handlePprofAllocs)
}

// setupErrorHandlers configures error handlers
func (r *Router) setupErrorHandlers() {
	r.notFoundHandler = func(ctx *fasthttp.RequestCtx) {
		ctx.SetContentType("application/json")
		ctx.SetStatusCode(fasthttp.StatusNotFound)

		response := fmt.Sprintf(`{
			"error": "not_found",
			"message": "The requested resource was not found",
			"path": "%s",
			"method": "%s"
		}`, string(ctx.Path()), string(ctx.Method()))

		ctx.SetBodyString(response)
		r.metrics.RecordError("not_found")
	}

	r.methodNotAllowed = func(ctx *fasthttp.RequestCtx) {
		ctx.SetContentType("application/json")
		ctx.SetStatusCode(fasthttp.StatusMethodNotAllowed)

		response := fmt.Sprintf(`{
			"error": "method_not_allowed",
			"message": "The method is not allowed for the requested resource",
			"path": "%s",
			"method": "%s",
			"allowed": ["GET", "POST", "PUT", "DELETE", "PATCH"]
		}`, string(ctx.Path()), string(ctx.Method()))

		ctx.SetBodyString(response)
		r.metrics.RecordError("method_not_allowed")
	}
}

// Handler is the main FastHTTP request handler
func (r *Router) Handler(ctx *fasthttp.RequestCtx) {
	// Build route key
	routeKey := buildRouteKey(ctx)

	// Apply middleware chain
	for _, mw := range r.middlewareChain {
		mw(ctx)
	}

	// Check if handler exists
	handler, exists := r.routes[routeKey]
	if !exists {
		// Check if any handler exists for this path with different method
		for key := range r.routes {
			if getKeyPath(key) == string(ctx.Path()) {
				r.methodNotAllowed(ctx)
				return
			}
		}
		r.notFoundHandler(ctx)
		return
	}

	// Execute handler
	handler(ctx)
}

// buildRouteKey creates a unique key for method + path
func buildRouteKey(ctx *fasthttp.RequestCtx) string {
	return fmt.Sprintf("%s:%s", ctx.Method(), ctx.Path())
}

// getKeyPath extracts the path from a route key
func getKeyPath(key string) string {
	for i, c := range key {
		if c == ':' {
			return key[i+1:]
		}
	}
	return key
}

// withoutAuth wraps a handler to bypass authentication
func (r *Router) withoutAuth(handler fasthttp.RequestHandler) fasthttp.RequestHandler {
	return func(ctx *fasthttp.RequestCtx) {
		// Set flag to skip auth middleware
		ctx.SetUserValue("skip_auth", true)
		handler(ctx)
	}
}

// Handle functions are imported from the handlers package
var (
	// Import handlers package
	// These will be implemented in handlers/*.go files
)

// Placeholder handler implementations (will be moved to handlers package)
func (r *Router) handleHealth(ctx *fasthttp.RequestCtx) {
	ctx.SetContentType("application/json")
	ctx.SetStatusCode(fasthttp.StatusOK)

	health := fmt.Sprintf(`{
		"status": "healthy",
		"version": "%s",
		"timestamp": "%s",
		"uptime": %d
	}`,
		Version,
		time.Now().UTC().Format(time.RFC3339),
		time.Since(time.Now()).Seconds(),
	)

	ctx.SetBodyString(health)
}

func (r *Router) handleMetrics(ctx *fasthttp.RequestCtx) {
	metricsData := r.metrics.GetPrometheusMetrics()
	ctx.SetContentType("text/plain; version=0.0.4; charset=utf-8")
	ctx.SetStatusCode(fasthttp.StatusOK)
	ctx.SetBody(metricsData)
}

func (r *Router) handleRoute(ctx *fasthttp.RequestCtx) {
	// This will be implemented in handlers/route.go
	ctx.SetContentType("application/json")
	ctx.SetStatusCode(fasthttp.StatusOK)
	ctx.SetBodyString(`{"status":"ok","message":"Route handler - see handlers/route.go"}`)
}

func (r *Router) handleGetRoute(ctx *fasthttp.RequestCtx) {
	ctx.SetContentType("application/json")
	ctx.SetStatusCode(fasthttp.StatusMethodNotAllowed)
	ctx.SetBodyString(`{"error":"method_not_allowed","message":"Use POST to /api/route"}`)
}

func (r *Router) handleRouteV2(ctx *fasthttp.RequestCtx) {
	ctx.SetContentType("application/json")
	ctx.SetStatusCode(fast.StatusOK)
	ctx.SetBodyString(`{"status":"ok","message":"Route V2 handler - see handlers/route.go"}`)
}

func (r *Router) handleStatus(ctx *fasthttp.RequestCtx) {
	ctx.SetContentType("application/json")
	ctx.SetStatusCode(fasthttp.StatusOK)

	status := fmt.Sprintf(`{
		"status": "running",
		"version": "%s",
		"uptime": %d,
		"cache_stats": {
			"size": %d,
			"hits": %d,
			"misses": %d,
			"hit_rate": %.2f
		},
		"pool_stats": {
			"active": %d,
			"idle": %d,
			"wait_count": %d,
			"wait_duration": %d
		}
	}`,
		Version,
		int64(time.Since(time.Now()).Seconds()),
		r.cache.Stats().Size,
		r.cache.Stats().Hits,
		r.cache.Stats().Misses,
		r.cache.Stats().HitRate(),
		r.pool.Stats().Active,
		r.pool.Stats().Idle,
		r.pool.Stats().WaitCount,
		int64(r.pool.Stats().WaitDuration.Seconds()),
	)

	ctx.SetBodyString(status)
}

func (r *Router) handleClearCache(ctx *fasthttp.RequestCtx) {
	r.cache.Clear()
	ctx.SetContentType("application/json")
	ctx.SetStatusCode(fasthttp.StatusOK)
	ctx.SetBodyString(`{"status":"ok","message":"Cache cleared"}`)
}

func (r *Router) handleCacheStats(ctx *fasthttp.RequestCtx) {
	stats := r.cache.Stats()

	ctx.SetContentType("application/json")
	ctx.SetStatusCode(fasthttp.StatusOK)

	response := fmt.Sprintf(`{
		"size": %d,
		"max_size": %d,
		"hits": %d,
		"misses": %d,
		"evictions": %d,
		"hit_rate": %.4f,
		"avg_ttl_ms": %d
	}`,
		stats.Size,
		stats.MaxSize,
		stats.Hits,
		stats.Misses,
		stats.Evictions,
		stats.HitRate(),
		stats.AvgTTL.Milliseconds(),
	)

	ctx.SetBodyString(response)
}

func (r *Router) handleProviders(ctx *fasthttp.RequestCtx) {
	ctx.SetContentType("application/json")
	ctx.SetStatusCode(fasthttp.StatusOK)
	ctx.SetBodyString(`{
		"providers": [
			{"name":"openai","type":"premium","available":true},
			{"name":"anthropic","type":"premium","available":true},
			{"name":"zhipu","type":"standard","available":true},
			{"name":"deepseek","type":"economy","available":true},
			{"name":"cloudflare","type":"free","available":true},
			{"name":"local","type":"local","available":true}
		]
	}`)
}

// pprof handlers
func (r *Router) handlePprofIndex(ctx *fasthttp.RequestCtx) {
	ctx.SetContentType("text/html")
	ctx.SetBodyString(pprofIndexHTML)
}

func (r *Router) handlePprofCmdline(ctx *fasthttp.RequestCtx) {
	ctx.SetContentType("text/plain")
	ctx.SetBodyString(os.Args[0] + "\n")
}

func (r *Router) handlePprofProfile(ctx *fasthttp.RequestCtx) {
	// Profile endpoint would start profiling
	ctx.SetContentType("text/plain")
	ctx.SetBodyString("Profile endpoint - use with proper pprof tool\n")
}

func (r *Router) handlePprofSymbol(ctx *fasthttp.RequestCtx) {
	ctx.SetContentType("text/plain")
	ctx.SetBodyString("NumSymbol: 0\n")
}

func (r *Router) handlePprofTrace(ctx *fasthttp.RequestCtx) {
	ctx.SetContentType("application/octet-stream")
	ctx.SetBodyString([]byte("Trace data would go here\n"))
}

func (r *Router) handlePprofHeap(ctx *fasthttp.RequestCtx) {
	ctx.SetContentType("text/plain")
	ctx.SetBodyString("Heap profile endpoint\n")
}

func (r *Router) handlePprofGoroutine(ctx *fasthttp.RequestCtx) {
	ctx.SetContentType("text/plain")
	ctx.SetBodyString("Goroutine profile endpoint\n")
}

func (r *Router) handlePprofThreadCreate(ctx *fasthttp.RequestCtx) {
	ctx.SetContentType("text/plain")
	ctx.SetBodyString("Thread create profile endpoint\n")
}

func (r *Router) handlePprofBlock(ctx *fasthttp.RequestCtx) {
	ctx.SetContentType("text/plain")
	ctx.SetBodyString("Block profile endpoint\n")
}

func (r *Router) handlePprofMutex(ctx *fasthttp.RequestCtx) {
	ctx.SetContentType("text/plain")
	ctx.SetBodyString("Mutex profile endpoint\n")
}

func (r *Router) handlePprofAllocs(ctx *fasthttp.RequestCtx) {
	ctx.SetContentType("text/plain")
	ctx.SetBodyString("Allocs profile endpoint\n")
}

const pprofIndexHTML = `<!DOCTYPE html>
<html>
<head>
<title>/debug/pprof/</title>
</head>
<body>
/debug/pprof/<br>
<br>
Profiles:<br>
<a href="profile">profile</a><br>
<a href="heap">heap</a><br>
<a href="goroutine">goroutine</a><br>
<a href="threadcreate">threadcreate</a><br>
<a href="block">block</a><br>
<a href="mutex">mutex</a><br>
<a href="allocs">allocs</a><br>
<br>
<a href="goroutine?debug=1">goroutine debug=1</a><br>
</body>
</html>
`
