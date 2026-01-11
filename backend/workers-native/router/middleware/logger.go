// Package middleware provides HTTP middleware for the Native Performance Router.
// This file contains request logging middleware.
//
// Logging Features:
// - Request/response logging with timing
// - Configurable log levels
// - Request ID tracking
// - Response status logging
// - Structured logging support
//
// Author: Team 5 - Optimization Agents (Agent 8: team5-native-router)
package middleware

import (
	"fmt"
	"os"
	"strings"
	"sync"
	"time"

	"github.com/valyala/fasthttp"
)

const (
	// LogLevelDebug is the debug log level
	LogLevelDebug = "debug"
	// LogLevelInfo is the info log level
	LogLevelInfo = "info"
	// LogLevelWarn is the warning log level
	LogLevelWarn = "warn"
	// LogLevelError is the error log level
	LogLevelError = "error"
)

// LogLevel represents a log level
type LogLevel int

const (
	LogDebug LogLevel = iota
	LogInfo
	LogWarn
	LogError
)

// String returns the string representation of the log level
func (l LogLevel) String() string {
	switch l {
	case LogDebug:
		return LogLevelDebug
	case LogInfo:
		return LogLevelInfo
	case LogWarn:
		return LogLevelWarn
	case LogError:
		return LogLevelError
	default:
		return LogLevelInfo
	}
}

// ParseLogLevel parses a log level string
func ParseLogLevel(level string) LogLevel {
	switch strings.ToLower(level) {
	case LogLevelDebug:
		return LogDebug
	case LogLevelInfo:
		return LogInfo
	case LogLevelWarn:
		return LogWarn
	case LogLevelError:
		return LogError
	default:
		return LogInfo
	}
}

// Logger is the interface for logging
type Logger interface {
	Debug(msg string, fields ...Field)
	Info(msg string, fields ...Field)
	Warn(msg string, fields ...Field)
	Error(msg string, fields ...Field)
	With(fields ...Field) Logger
}

// Field represents a key-value pair for structured logging
type Field struct {
	Key   string
	Value interface{}
}

// F creates a new Field
func F(key string, value interface{}) Field {
	return Field{Key: key, Value: value}
}

// StandardLogger implements the Logger interface
type StandardLogger struct {
	mu       sync.Mutex
	level    LogLevel
	output   *os.File
	prefix   string
}

// NewStandardLogger creates a new standard logger
func NewStandardLogger(level LogLevel, output *os.File) *StandardLogger {
	if output == nil {
		output = os.Stdout
	}

	return &StandardLogger{
		level:  level,
		output: output,
		prefix: "[router] ",
	}
}

// Debug logs a debug message
func (l *StandardLogger) Debug(msg string, fields ...Field) {
	if l.level <= LogDebug {
		l.log(LogDebug, msg, fields...)
	}
}

// Info logs an info message
func (l *StandardLogger) Info(msg string, fields ...Field) {
	if l.level <= LogInfo {
		l.log(LogInfo, msg, fields...)
	}
}

// Warn logs a warning message
func (l *StandardLogger) Warn(msg string, fields ...Field) {
	if l.level <= LogWarn {
		l.log(LogWarn, msg, fields...)
	}
}

// Error logs an error message
func (l *StandardLogger) Error(msg string, fields ...Field) {
	if l.level <= LogError {
		l.log(LogError, msg, fields...)
	}
}

// With returns a new logger with additional fields
func (l *StandardLogger) With(fields ...Field) Logger {
	return &StandardLoggerWithFields{
		logger:  l,
		fields:  fields,
	}
}

// log writes a log entry
func (l *StandardLogger) log(level LogLevel, msg string, fields ...Field) {
	l.mu.Lock()
	defer l.mu.Unlock()

	now := time.Now().Format("2006-01-02 15:04:05.000")

	// Build log line
	var sb strings.Builder
	sb.WriteString(now)
	sb.WriteString(" ")
	sb.WriteString(l.prefix)
	sb.WriteString("[")
	sb.WriteString(level.String())
	sb.WriteString("] ")
	sb.WriteString(msg)

	// Add fields
	for _, f := range fields {
		sb.WriteString(" ")
		sb.WriteString(f.Key)
		sb.WriteString("=")
		sb.WriteString(fmt.Sprintf("%v", f.Value))
	}

	sb.WriteString("\n")

	l.output.WriteString(sb.String())
}

// StandardLoggerWithFields adds predefined fields to a logger
type StandardLoggerWithFields struct {
	logger *StandardLogger
	fields []Field
}

// Debug logs a debug message with predefined fields
func (l *StandardLoggerWithFields) Debug(msg string, fields ...Field) {
	allFields := append(l.fields, fields...)
	l.logger.Debug(msg, allFields...)
}

// Info logs an info message with predefined fields
func (l *StandardLoggerWithFields) Info(msg string, fields ...Field) {
	allFields := append(l.fields, fields...)
	l.logger.Info(msg, allFields...)
}

// Warn logs a warning message with predefined fields
func (l *StandardLoggerWithFields) Warn(msg string, fields ...Field) {
	allFields := append(l.fields, fields...)
	l.logger.Warn(msg, allFields...)
}

// Error logs an error message with predefined fields
func (l *StandardLoggerWithFields) Error(msg string, fields ...Field) {
	allFields := append(l.fields, fields...)
	l.logger.Error(msg, allFields...)
}

// With returns a new logger with additional fields
func (l *StandardLoggerWithFields) With(fields ...Field) Logger {
	return &StandardLoggerWithFields{
		logger:  l.logger,
		fields:  append(l.fields, fields...),
	}
}

// LoggerConfig holds logger configuration
type LoggerConfig struct {
	Level          LogLevel `yaml:"level"`
	EnableColors   bool     `yaml:"enable_colors"`
	EnableRequest  bool     `yaml:"enable_request"`
	EnableResponse bool     `yaml:"enable_response"`
	EnableHeaders  bool     `yaml:"enable_headers"`
	EnableBody     bool     `yaml:"enable_body"`
	MaxBodySize    int      `yaml:"max_body_size"`
	SkipPaths      []string `yaml:"skip_paths"`
}

// DefaultLoggerConfig returns default logger configuration
func DefaultLoggerConfig() LoggerConfig {
	return LoggerConfig{
		Level:          LogInfo,
		EnableColors:   true,
		EnableRequest:  true,
		EnableResponse: true,
		EnableHeaders:  false,
		EnableBody:     false,
		MaxBodySize:    1024,
		SkipPaths:      []string{"/health", "/metrics"},
	}
}

// LoggingMiddleware provides request logging middleware
type LoggingMiddleware struct {
	config    LoggerConfig
	logger    Logger
	skipPaths map[string]bool
}

// NewLoggingMiddleware creates a new logging middleware
func NewLoggingMiddleware(cfg LoggerConfig, logger Logger) *LoggingMiddleware {
	m := &LoggingMiddleware{
		config:    cfg,
		logger:    logger,
		skipPaths: make(map[string]bool),
	}

	for _, path := range cfg.SkipPaths {
		m.skipPaths[path] = true
	}

	return m
}

// Handler returns the FastHTTP middleware handler
func (m *LoggingMiddleware) Handler() fasthttp.RequestHandler {
	return func(next fasthttp.RequestHandler) fasthttp.RequestHandler {
		return func(ctx *fasthttp.RequestCtx) {
			start := time.Now()
			path := string(ctx.Path())
			method := string(ctx.Method())

			// Get or generate request ID
			requestID := m.getRequestID(ctx)

			// Create request logger
			reqLogger := m.logger.With(
				F("request_id", requestID),
				F("method", method),
				F("path", path),
			)

			// Log request
			if m.config.EnableRequest && !m.shouldSkip(path) {
				fields := []Field{
					F("client_ip", m.getClientIP(ctx)),
					F("user_agent", string(ctx.UserAgent())),
				}

				if m.config.EnableHeaders {
					fields = append(fields, m.getHeaderFields(ctx.Request)...)
				}

				if m.config.EnableBody && len(ctx.PostBody()) > 0 {
					body := ctx.PostBody()
					if len(body) > m.config.MaxBodySize {
						body = body[:m.config.MaxBodySize]
						fields = append(fields, F("body", string(body)+"..."))
					} else {
						fields = append(fields, F("body", string(body)))
					}
				}

				reqLogger.Info("request started", fields...)
			}

			// Call next handler
			next(ctx)

			// Log response
			if m.config.EnableResponse && !m.shouldSkip(path) {
				duration := time.Since(start)
				statusCode := ctx.Response.StatusCode()

				fields := []Field{
					F("status", statusCode),
					F("duration_ms", duration.Milliseconds()),
				}

				if m.config.EnableHeaders {
					fields = append(fields, m.getHeaderFields(ctx.Response)...)
				}

				// Determine log level based on status
				if statusCode >= 500 {
					reqLogger.Error("request completed", fields...)
				} else if statusCode >= 400 {
					reqLogger.Warn("request completed", fields...)
				} else {
					reqLogger.Info("request completed", fields...)
				}
			}
		}
	}
}

// getRequestID gets or generates a request ID
func (m *LoggingMiddleware) getRequestID(ctx *fasthttp.RequestCtx) string {
	reqID := ctx.Request.Header.Peek("X-Request-ID")
	if len(reqID) == 0 {
		reqID = ctx.Request.Header.Peek("X-Request-Id")
	}
	if len(reqID) == 0 {
		reqID = ctx.Request.Header.Peek("Request-ID")
	}
	if len(reqID) == 0 {
		reqID = []byte(generateRequestID())
		ctx.Response.Header.Set("X-Request-ID", string(reqID))
	}
	return string(reqID)
}

// getClientIP extracts the client IP
func (m *LoggingMiddleware) getClientIP(ctx *fasthttp.RequestCtx) string {
	// Check X-Forwarded-For
	xforwarded := ctx.Request.Header.Peek("X-Forwarded-For")
	if len(xforwarded) > 0 {
		// Get first IP
		idx := strings.Index(string(xforwarded), ",")
		if idx != -1 {
			return strings.TrimSpace(string(xforwarded[:idx]))
		}
		return string(xforwarded)
	}

	// Check X-Real-IP
	xreal := ctx.Request.Header.Peek("X-Real-IP")
	if len(xreal) > 0 {
		return string(xreal)
	}

	// Use remote address
	return ctx.RemoteAddr()
}

// getHeaderFields extracts header fields
func (m *LoggingMiddleware) getHeaderFields(header *fasthttp.RequestHeader) []Field {
	fields := make([]Field, 0)

	header.VisitAll(func(key, value []byte) {
		// Skip some headers for security/cleanliness
		keyStr := string(key)
		if keyStr == "Authorization" || keyStr == "Cookie" {
			return
		}

		// Truncate long values
		valueStr := string(value)
		if len(valueStr) > 100 {
			valueStr = valueStr[:100] + "..."
		}

		fields = append(fields, F("header."+strings.ToLower(keyStr), valueStr))
	})

	return fields
}

// shouldSkip checks if logging should be skipped for this path
func (m *LoggingMiddleware) shouldSkip(path string) bool {
	if m.skipPaths[path] {
		return true
	}

	// Skip /health and /metrics by default
	if path == "/health" || path == "/metrics" || path == "/api/health" {
		return true
	}

	return false
}

// generateRequestID generates a unique request ID
func generateRequestID() string {
	return fmt.Sprintf("%d", time.Now().UnixNano())
}

// Global logger instance
var defaultLogger = NewStandardLogger(LogInfo, os.Stdout)

// Logger creates a logging middleware with default settings
func Logger(logger Logger) fasthttp.RequestHandler {
	cfg := DefaultLoggerConfig()
	m := NewLoggingMiddleware(cfg, logger)
	return m.Handler()
}

// Debug logs a debug message to the default logger
func Debug(msg string, fields ...Field) {
	defaultLogger.Debug(msg, fields...)
}

// Info logs an info message to the default logger
func Info(msg string, fields ...Field) {
	defaultLogger.Info(msg, fields...)
}

// Warn logs a warning message to the default logger
func Warn(msg string, fields ...Field) {
	defaultLogger.Warn(msg, fields...)
}

// Error logs an error message to the default logger
func Error(msg string, fields ...Field) {
	defaultLogger.Error(msg, fields...)
}

// RequestID is a middleware that adds a request ID to each request
func RequestID() fasthttp.RequestHandler {
	return func(next fasthttp.RequestHandler) fasthttp.RequestHandler {
		return func(ctx *fasthttp.RequestCtx) {
			// Get existing or generate new request ID
			reqID := ctx.Request.Header.Peek("X-Request-ID")
			if len(reqID) == 0 {
				reqID = []byte(generateRequestID())
			}

			// Store in context
			ctx.SetUserValue("request_id", string(reqID))

			// Add to response header
			ctx.Response.Header.Set("X-Request-ID", string(reqID))

			next(ctx)
		}
	}
}

// GetRequestID extracts the request ID from the context
func GetRequestID(ctx *fasthttp.RequestCtx) string {
	if reqID := ctx.UserValue("request_id"); reqID != nil {
		if str, ok := reqID.(string); ok {
			return str
		}
	}
	return ""
}

// AccessLogger provides simple access log format (Apache/Nginx style)
type AccessLogger struct {
	logger Logger
}

// NewAccessLogger creates a new access logger
func NewAccessLogger(logger Logger) *AccessLogger {
	return &AccessLogger{logger: logger}
}

// Handler returns the FastHTTP middleware handler
func (a *AccessLogger) Handler() fasthttp.RequestHandler {
	return func(next fasthttp.RequestHandler) fasthttp.RequestHandler {
		return func(ctx *fasthttp.RequestCtx) {
			start := time.Now()

			next(ctx)

			// Apache combined log format
			// host ident authuser [date] "request" status bytes "referer" "user-agent"
			logLine := fmt.Sprintf(
				"%s - - [%s] \"%s %s %s\" %d %d \"%s\" \"%s\" %d\n",
				m.getClientIP(ctx),
				start.Format("02/Jan/2006:15:04:05 -0700"),
				ctx.Method(),
				ctx.Path(),
				ctx.Request.Header.Peek("Protocol"),
				ctx.Response.StatusCode(),
				ctx.Response.Header.ContentLength(),
				ctx.Request.Header.Peek("Referer"),
				ctx.Request.Header.Peek("User-Agent"),
				time.Since(start).Milliseconds(),
			)

			a.logger.Info(logLine)
		}
	}
}

func (a *AccessLogger) getClientIP(ctx *fasthttp.RequestCtx) string {
	xforwarded := ctx.Request.Header.Peek("X-Forwarded-For")
	if len(xforwarded) > 0 {
		if idx := strings.Index(string(xforwarded), ","); idx != -1 {
			return strings.TrimSpace(string(xforwarded[:idx]))
		}
		return string(xforwarded)
	}

	xreal := ctx.Request.Header.Peek("X-Real-IP")
	if len(xreal) > 0 {
		return string(xreal)
	}

	return ctx.RemoteAddr()
}
