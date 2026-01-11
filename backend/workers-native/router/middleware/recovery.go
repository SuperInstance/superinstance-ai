// Package middleware provides HTTP middleware for the Native Performance Router.
// This file contains panic recovery middleware.
//
// Recovery Features:
// - Panic recovery with stack traces
// - Graceful error responses
// - Custom error handlers
// - Request logging on panic
// - Debug mode support
//
// Author: Team 5 - Optimization Agents (Agent 8: team5-native-router)
package middleware

import (
	"bytes"
	"fmt"
	"log"
	"os"
	"runtime/debug"
	"sync"
	"sync/atomic"
	"time"

	"github.com/SuperInstance/native-router/metrics"
	"github.com/valyala/fasthttp"
)

const (
	// stackTraceBufferSize is the size of the buffer for stack traces
	stackTraceBufferSize = 64 * 1024
)

// RecoveryConfig holds recovery middleware configuration
type RecoveryConfig struct {
	EnableStackTrace bool          `yaml:"enable_stack_trace"`
	EnableLog        bool          `yaml:"enable_log"`
	LogPath          string        `yaml:"log_path"`
	Debug            bool          `yaml:"debug"`
	CustomHandler    PanicHandler  `yaml:"-"`
}

// PanicHandler is a function that handles panics
type PanicHandler func(ctx *fasthttp.RequestCtx, err interface{}, stack []byte)

// RecoveryMiddleware provides panic recovery middleware
type RecoveryMiddleware struct {
	config       RecoveryConfig
	panicCount   uint64
	logger       *log.Logger
	logFile      *os.File
	handler      PanicHandler
	metrics      *metrics.Collector
}

// NewRecoveryMiddleware creates a new recovery middleware
func NewRecoveryMiddleware(cfg RecoveryConfig, m *metrics.Collector) *RecoveryMiddleware {
	r := &RecoveryMiddleware{
		config:  cfg,
		metrics: m,
		logger:  log.New(os.Stdout, "[recovery] ", log.LstdFlags),
	}

	// Set up custom handler if provided
	if cfg.CustomHandler != nil {
		r.handler = cfg.CustomHandler
	} else {
		r.handler = r.defaultPanicHandler
	}

	// Set up log file if specified
	if cfg.LogPath != "" {
		file, err := os.OpenFile(cfg.LogPath, os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0644)
		if err == nil {
			r.logFile = file
			r.logger = log.New(file, "[recovery] ", log.LstdFlags)
		}
	}

	return r
}

// Handler returns the FastHTTP middleware handler
func (r *RecoveryMiddleware) Handler() fasthttp.RequestHandler {
	return func(next fasthttp.RequestHandler) fasthttp.RequestHandler {
		return func(ctx *fasthttp.RequestCtx) {
			defer func() {
				if err := recover(); err != nil {
					atomic.AddUint64(&r.panicCount, 1)

					// Build stack trace
					var stack []byte
					if r.config.EnableStackTrace {
						stack = debug.Stack()
					}

					// Log the panic
					r.logPanic(ctx, err, stack)

					// Record in metrics
					if r.metrics != nil {
						r.metrics.RecordError("panic")
					}

					// Handle the panic
					r.handler(ctx, err, stack)
				}
			}()

			next(ctx)
		}
	}
}

// defaultPanicHandler is the default panic handler
func (r *RecoveryMiddleware) defaultPanicHandler(ctx *fasthttp.RequestCtx, err interface{}, stack []byte) {
	// Clear any partial response
	ctx.Response.Reset()

	// Set headers
	ctx.SetContentType("application/json; charset=utf-8")

	// Set status code
	ctx.SetStatusCode(fasthttp.StatusInternalServerError)

	// Build response
	var response string

	if r.config.Debug && r.config.EnableStackTrace {
		// Detailed error with stack trace in debug mode
		response = fmt.Sprintf(`{
			"error": "internal_server_error",
			"message": "An unexpected error occurred",
			"panic": "%v",
			"stack_trace": %s
		}`, err, jsonString(string(stack)))
	} else {
		// Generic error in production
		response = `{"error":"internal_server_error","message":"An unexpected error occurred"}`
	}

	ctx.SetBodyString(response)
}

// logPanic logs a panic with context
func (r *RecoveryMiddleware) logPanic(ctx *fasthttp.RequestCtx, err interface{}, stack []byte) {
	if !r.config.EnableLog {
		return
	}

	buf := bytes.NewBuffer(make([]byte, 0, stackTraceBufferSize))

	// Write panic info
	fmt.Fprintf(buf, "PANIC recovered: %v\n", err)

	// Write request context
	fmt.Fprintf(buf, "Request: %s %s\n", ctx.Method(), ctx.Path())
	fmt.Fprintf(buf, "RemoteAddr: %s\n", ctx.RemoteAddr())
	fmt.Fprintf(buf, "UserAgent: %s\n", ctx.UserAgent())
	fmt.Fprintf(buf, "Time: %s\n", time.Now().Format(time.RFC3339))

	// Write headers
	buf.WriteString("Headers:\n")
	ctx.Request.Header.VisitAll(func(key, value []byte) {
		fmt.Fprintf(buf, "  %s: %s\n", key, value)
	})

	// Write stack trace
	if len(stack) > 0 {
		buf.WriteString("\nStack Trace:\n")
		buf.Write(stack)
	}

	r.logger.Print(buf.String())
}

// Stats returns recovery statistics
func (r *RecoveryMiddleware) Stats() map[string]interface{} {
	return map[string]interface{}{
		"panic_count": atomic.LoadUint64(&r.panicCount),
	}
}

// Close closes the recovery middleware
func (r *RecoveryMiddleware) Close() {
	if r.logFile != nil {
		r.logFile.Close()
	}
}

// Recovery creates a recovery middleware with default settings
func Recovery(m *metrics.Collector) fasthttp.RequestHandler {
	cfg := RecoveryConfig{
		EnableStackTrace: true,
		EnableLog:        true,
		Debug:            false,
	}

	r := NewRecoveryMiddleware(cfg, m)
	return r.Handler()
}

// DebugRecovery creates a recovery middleware with debug enabled
func DebugRecovery(m *metrics.Collector) fasthttp.RequestHandler {
	cfg := RecoveryConfig{
		EnableStackTrace: true,
		EnableLog:        true,
		Debug:            true,
	}

	r := NewRecoveryMiddleware(cfg, m)
	return r.Handler()
}

// CustomRecovery creates a recovery middleware with custom handler
func CustomRecovery(handler PanicHandler, m *metrics.Collector) fasthttp.RequestHandler {
	cfg := RecoveryConfig{
		EnableStackTrace: true,
		EnableLog:        true,
		Debug:            false,
		CustomHandler:    handler,
	}

	r := NewRecoveryMiddleware(cfg, m)
	return r.Handler()
}

// JSONPanicHandler returns a panic handler that responds with JSON
func JSONPanicHandler(debug bool) PanicHandler {
	return func(ctx *fasthttp.RequestCtx, err interface{}, stack []byte) {
		ctx.SetContentType("application/json; charset=utf-8")
		ctx.SetStatusCode(fasthttp.StatusInternalServerError)

		if debug {
			response := fmt.Sprintf(`{
				"error": "panic",
				"message": "%v",
				"stack": %s
			}`, err, jsonString(string(stack)))
			ctx.SetBodyString(response)
		} else {
			ctx.SetBodyString(`{"error":"internal_server_error"}`)
		}
	}
}

// HTMLPanicHandler returns a panic handler that responds with HTML
func HTMLPanicHandler(debug bool) PanicHandler {
	return func(ctx *fasthttp.RequestCtx, err interface{}, stack []byte) {
		ctx.SetContentType("text/html; charset=utf-8")
		ctx.SetStatusCode(fasthttp.StatusInternalServerError)

		if debug {
			response := fmt.Sprintf(`<!DOCTYPE html>
<html>
<head><title>Internal Server Error</title></head>
<body>
	<h1>Internal Server Error</h1>
	<p><strong>Error:</strong> %v</p>
	<pre>%s</pre>
</body>
</html>`, err, string(stack))
			ctx.SetBodyString(response)
		} else {
			ctx.SetBodyString("<!DOCTYPE html><html><head><title>Internal Server Error</title></head><body><h1>Internal Server Error</h1></body></html>")
		}
	}
}

// TextPanicHandler returns a panic handler that responds with plain text
func TextPanicHandler(debug bool) PanicHandler {
	return func(ctx *fasthttp.RequestCtx, err interface{}, stack []byte) {
		ctx.SetContentType("text/plain; charset=utf-8")
		ctx.SetStatusCode(fasthttp.StatusInternalServerError)

		if debug {
			response := fmt.Sprintf("Internal Server Error\n\nError: %v\n\nStack Trace:\n%s", err, stack)
			ctx.SetBodyString(response)
		} else {
			ctx.SetBodyString("Internal Server Error")
		}
	}
}

// jsonString escapes a string for JSON
func jsonString(s string) string {
	b := bytes.NewBuffer(make([]byte, 0, len(s)+2))
	b.WriteByte('"')

	for i := 0; i < len(s); i++ {
		switch c := s[i]; c {
		case '"':
			b.WriteString(`\"`)
		case '\\':
			b.WriteString(`\\`)
		case '\b':
			b.WriteString(`\b`)
		case '\f':
			b.WriteString(`\f`)
		case '\n':
			b.WriteString(`\n`)
		case '\r':
			b.WriteString(`\r`)
		case '\t':
			b.WriteString(`\t`)
		default:
			if c < 0x20 {
				b.WriteString(fmt.Sprintf(`\u%04x`, c))
			} else {
				b.WriteByte(c)
			}
		}
	}

	b.WriteByte('"')
	return b.String()
}

// SecurityHeaders adds security headers to responses
func SecurityHeaders() fasthttp.RequestHandler {
	return func(next fasthttp.RequestHandler) fasthttp.RequestHandler {
		return func(ctx *fasthttp.RequestCtx) {
			// Prevent clickjacking
			ctx.Response.Header.Set("X-Frame-Options", "DENY")

			// Prevent MIME type sniffing
			ctx.Response.Header.Set("X-Content-Type-Options", "nosniff")

			// Enable XSS filter
			ctx.Response.Header.Set("X-XSS-Protection", "1; mode=block")

			// Referrer policy
			ctx.Response.Header.Set("Referrer-Policy", "strict-origin-when-cross-origin")

			// Content Security Policy (basic)
			ctx.Response.Header.Set("Content-Security-Policy",
				"default-src 'self'")

			// HSTS (only on HTTPS)
			if ctx.IsTLS() {
				ctx.Response.Header.Set("Strict-Transport-Security",
					"max-age=31536000; includeSubDomains")
			}

			// Permissions policy
			ctx.Response.Header.Set("Permissions-Policy",
				"geolocation=(), microphone=(), camera=()")

			next(ctx)
		}
	}
}

// CORS provides CORS middleware
type CORSConfig struct {
	Enabled          bool     `yaml:"enabled"`
	AllowedOrigins   []string `yaml:"allowed_origins"`
	AllowedMethods   []string `yaml:"allowed_methods"`
	AllowedHeaders   []string `yaml:"allowed_headers"`
	ExposedHeaders   []string `yaml:"exposed_headers"`
	AllowCredentials bool     `yaml:"allow_credentials"`
	MaxAge           int      `yaml:"max_age"`
}

// CORS middleware adds CORS headers
func CORS(cfg CORSConfig) fasthttp.RequestHandler {
	return func(next fasthttp.RequestHandler) fasthttp.RequestHandler {
		return func(ctx *fasthttp.RequestCtx) {
			if !cfg.Enabled {
				next(ctx)
				return
			}

			origin := string(ctx.Request.Header.Peek("Origin"))

			// Check if origin is allowed
			allowedOrigin := ""
			if len(cfg.AllowedOrigins) == 0 {
				// Allow all origins if not specified
				allowedOrigin = "*"
			} else {
				for _, ao := range cfg.AllowedOrigins {
					if ao == "*" || ao == origin {
						allowedOrigin = ao
						break
					}
				}
			}

			if allowedOrigin != "" {
				ctx.Response.Header.Set("Access-Control-Allow-Origin", allowedOrigin)
			}

			// Handle preflight requests
			if string(ctx.Method()) == "OPTIONS" {
				// Set allowed methods
				if len(cfg.AllowedMethods) > 0 {
					ctx.Response.Header.Set("Access-Control-Allow-Methods",
						joinStrings(cfg.AllowedMethods, ", "))
				} else {
					ctx.Response.Header.Set("Access-Control-Allow-Methods",
						"GET, POST, PUT, DELETE, PATCH, OPTIONS, HEAD")
				}

				// Set allowed headers
				if len(cfg.AllowedHeaders) > 0 {
					ctx.Response.Header.Set("Access-Control-Allow-Headers",
						joinStrings(cfg.AllowedHeaders, ", "))
				} else {
					ctx.Response.Header.Set("Access-Control-Allow-Headers",
						"Content-Type, Authorization, X-Requested-With")
				}

				// Set max age
				if cfg.MaxAge > 0 {
					ctx.Response.Header.Set("Access-Control-Max-Age",
						fmt.Sprintf("%d", cfg.MaxAge))
				}

				// Allow credentials
				if cfg.AllowCredentials && allowedOrigin != "*" {
					ctx.Response.Header.Set("Access-Control-Allow-Credentials", "true")
				}

				// Set exposed headers
				if len(cfg.ExposedHeaders) > 0 {
					ctx.Response.Header.Set("Access-Control-Expose-Headers",
						joinStrings(cfg.ExposedHeaders, ", "))
				}

				ctx.SetStatusCode(fasthttp.StatusNoContent)
				return
			}

			// Regular requests
			if cfg.AllowCredentials && allowedOrigin != "*" {
				ctx.Response.Header.Set("Access-Control-Allow-Credentials", "true")
			}

			if len(cfg.ExposedHeaders) > 0 {
				ctx.Response.Header.Set("Access-Control-Expose-Headers",
					joinStrings(cfg.ExposedHeaders, ", "))
			}

			next(ctx)
		}
	}
}

// joinStrings joins a slice of strings with a separator
func joinStrings(items []string, sep string) string {
	if len(items) == 0 {
		return ""
	}

	if len(items) == 1 {
		return items[0]
	}

	var buf bytes.Buffer
	buf.WriteString(items[0])
	for _, item := range items[1:] {
		buf.WriteString(sep)
		buf.WriteString(item)
	}
	return buf.String()
}

// RequestID adds a unique request ID to each request
func RequestID() fasthttp.RequestHandler {
	return func(next fasthttp.RequestHandler) fasthttp.RequestHandler {
		return func(ctx *fasthttp.RequestCtx) {
			// Get existing request ID
			reqID := ctx.Request.Header.Peek("X-Request-ID")

			if len(reqID) == 0 {
				reqID = []byte(generateRequestID())
			}

			// Store in context
			ctx.SetUserValue("request_id", string(reqID))

			// Add to response
			ctx.Response.Header.Set("X-Request-ID", string(reqID))

			next(ctx)
		}
	}
}

// Metrics adds request metrics collection
func Metrics(m *metrics.Collector) fasthttp.RequestHandler {
	return func(next fasthttp.RequestHandler) fasthttp.RequestHandler {
		return func(ctx *fasthttp.RequestCtx) {
			start := time.Now()
			path := string(ctx.Path())

			next(ctx)

			duration := time.Since(start)
			statusCode := ctx.Response.StatusCode()
			success := statusCode >= 200 && statusCode < 500

			m.RecordRequest(path, duration, success)

			if !success && statusCode != 404 {
				m.RecordError(fmt.Sprintf("http_%d", statusCode))
			}
		}
	}
}

// Cache adds response caching
func Cache(c *CacheInterface, cfg CacheConfig) fasthttp.RequestHandler {
	return func(next fasthttp.RequestHandler) fasthttp.RequestHandler {
		return func(ctx *fasthttp.RequestCtx) {
			// Only cache GET requests
			if string(ctx.Method()) != "GET" {
				next(ctx)
				return
			}

			// Build cache key
			cacheKey := buildCacheKey(ctx)

			// Try cache
			if cached, found := c.Get(cacheKey); found {
				ctx.SetBody(cached)
				ctx.SetStatusCode(fasthttp.StatusOK)
				return
			}

			next(ctx)

			// Cache successful responses
			if ctx.Response.StatusCode() == fasthttp.StatusOK {
				ttl := cfg.DefaultTTL
				c.SetWithTTL(cacheKey, ctx.Response.Body(), ttl)
			}
		}
	}
}

// CacheInterface is an interface for cache implementations
type CacheInterface interface {
	Get(key string) ([]byte, bool)
	Set(key string, value []byte)
	SetWithTTL(key string, value []byte, ttl time.Duration)
	Delete(key string)
	Clear()
	Stats() CacheStats
}

// CacheStats holds cache statistics
type CacheStats struct {
	Size    int
	Hits    uint64
	Misses  uint64
	Evictions uint64
}

// CacheConfig holds cache configuration
type CacheConfig struct {
	Enabled   bool          `yaml:"enabled"`
	DefaultTTL time.Duration `yaml:"default_ttl"`
}

// buildCacheKey builds a cache key from the request
func buildCacheKey(ctx *fasthttp.RequestCtx) string {
	return string(ctx.Method()) + ":" + string(ctx.Path()) + ":" + string(ctx.QueryArgs().QueryString())
}
