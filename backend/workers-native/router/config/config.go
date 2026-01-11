// Package config provides configuration management for the Native Performance Router.
//
// Configuration Features:
// - YAML file loading
// - Environment variable overrides
// - Default values
// - Validation
// - Hot reload support
//
// Author: Team 5 - Optimization Agents (Agent 8: team5-native-router)
package config

import (
	"fmt"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"gopkg.in/yaml.v3"
)

const (
	// DefaultConfigPath is the default configuration file path
	DefaultConfigPath = "./config.yaml"

	// DefaultPort is the default server port
	DefaultPort = 8080

	// DefaultHost is the default server host
	DefaultHost = "0.0.0.0"

	// DefaultReadBufferSize is the default read buffer size
	DefaultReadBufferSize = 4096

	// DefaultWriteBufferSize is the default write buffer size
	DefaultWriteBufferSize = 4096

	// DefaultReadTimeout is the default read timeout in seconds
	DefaultReadTimeout = 10

	// DefaultWriteTimeout is the default write timeout in seconds
	DefaultWriteTimeout = 10

	// DefaultIdleTimeout is the default idle timeout in seconds
	DefaultIdleTimeout = 60

	// DefaultMaxConnsPerIP is the default max connections per IP
	DefaultMaxConnsPerIP = 1024

	// DefaultMaxRequestsPerConn is the default max requests per connection
	DefaultMaxRequestsPerConn = 1000

	// DefaultKeepalivePeriod is the default keepalive period in seconds
	DefaultKeepalivePeriod = 60
)

// Config is the main configuration structure
type Config struct {
	Server    ServerConfig    `yaml:"server"`
	Cache     CacheConfig     `yaml:"cache"`
	Pool      PoolConfig      `yaml:"pool"`
	Auth      AuthConfig      `yaml:"auth"`
	RateLimit RateLimitConfig `yaml:"rate_limit"`
	Metrics   MetricsConfig   `yaml:"metrics"`
	CORS      CORSConfig      `yaml:"cors"`
	Logging   LoggingConfig   `yaml:"logging"`
	Providers ProvidersConfig `yaml:"providers"`
}

// ServerConfig holds server configuration
type ServerConfig struct {
	Host             string `yaml:"host"`
	Port             int    `yaml:"port"`
	ReadBufferSize   int    `yaml:"read_buffer_size"`
	WriteBufferSize  int    `yaml:"write_buffer_size"`
	ReadTimeout      int    `yaml:"read_timeout"`
	WriteTimeout     int    `yaml:"write_timeout"`
	IdleTimeout      int    `yaml:"idle_timeout"`
	MaxConnsPerIP    int    `yaml:"max_conns_per_ip"`
	MaxRequestsPerConn int  `yaml:"max_requests_per_conn"`
	KeepalivePeriod  int    `yaml:"keepalive_period"`
	PprofEnabled     bool   `yaml:"pprof_enabled"`
}

// CacheConfig holds cache configuration
type CacheConfig struct {
	Enabled    bool          `yaml:"enabled"`
	MaxSize    int           `yaml:"max_size"`
	DefaultTTL time.Duration `yaml:"default_ttl"`
	Shards     int           `yaml:"shards"`
}

// PoolConfig holds connection pool configuration
type PoolConfig struct {
	Enabled             bool          `yaml:"enabled"`
	MaxConns            int           `yaml:"max_conns"`
	MinConns            int           `yaml:"min_conns"`
	IdleTimeout         time.Duration `yaml:"idle_timeout"`
	MaxLifetime         time.Duration `yaml:"max_lifetime"`
	DialTimeout         time.Duration `yaml:"dial_timeout"`
	KeepAlive           time.Duration `yaml:"keep_alive"`
	HealthCheckInterval time.Duration `yaml:"health_check_interval"`
}

// AuthConfig holds authentication configuration
type AuthConfig struct {
	Enabled       bool     `yaml:"enabled"`
	JWTSecret     string   `yaml:"jwt_secret"`
	JWTAlgorithm  string   `yaml:"jwt_algorithm"`
	SkipPaths     []string `yaml:"skip_paths"`
	Required      bool     `yaml:"required"`
	TokenExpiry   int      `yaml:"token_expiry_hours"`
	RefreshExpiry int      `yaml:"refresh_expiry_hours"`
	Issuer        string   `yaml:"issuer"`
	Audience      string   `yaml:"audience"`
	APIKeys       []string `yaml:"api_keys"`
}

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

// MetricsConfig holds metrics configuration
type MetricsConfig struct {
	Enabled   bool              `yaml:"enabled"`
	Path      string            `yaml:"path"`
	Protected bool              `yaml:"protected"`
	Namespace string            `yaml:"namespace"`
	Subsystem string            `yaml:"subsystem"`
	Labels    map[string]string `yaml:"labels"`
}

// CORSConfig holds CORS configuration
type CORSConfig struct {
	Enabled          bool     `yaml:"enabled"`
	AllowedOrigins   []string `yaml:"allowed_origins"`
	AllowedMethods   []string `yaml:"allowed_methods"`
	AllowedHeaders   []string `yaml:"allowed_headers"`
	ExposedHeaders   []string `yaml:"exposed_headers"`
	AllowCredentials bool     `yaml:"allow_credentials"`
	MaxAge           int      `yaml:"max_age"`
}

// LoggingConfig holds logging configuration
type LoggingConfig struct {
	Level          string `yaml:"level"`
	EnableColors   bool   `yaml:"enable_colors"`
	EnableRequest  bool   `yaml:"enable_request"`
	EnableResponse bool   `yaml:"enable_response"`
	EnableHeaders  bool   `yaml:"enable_headers"`
	EnableBody     bool   `yaml:"enable_body"`
	MaxBodySize    int    `yaml:"max_body_size"`
	OutputPath     string `yaml:"output_path"`
}

// ProvidersConfig holds AI provider configuration
type ProvidersConfig struct {
	OpenAI     ProviderConfig `yaml:"openai"`
	Anthropic  ProviderConfig `yaml:"anthropic"`
	Zhipu      ProviderConfig `yaml:"zhipu"`
	DeepSeek   ProviderConfig `yaml:"deepseek"`
	Cloudflare ProviderConfig `yaml:"cloudflare"`
	Local      ProviderConfig `yaml:"local"`
}

// ProviderConfig holds configuration for a single AI provider
type ProviderConfig struct {
	Enabled    bool     `yaml:"enabled"`
	BaseURL    string   `yaml:"base_url"`
	APIKey     string   `yaml:"api_key"`
	Models     []string `yaml:"models"`
	CostPer1K  float64  `yaml:"cost_per_1k"`
	MaxTokens  int      `yaml:"max_tokens"`
	RateLimit  int      `yaml:"rate_limit"`
}

// Load loads configuration from file and environment variables
func Load() (*Config, error) {
	cfg := &Config{}

	// Set defaults
	setDefaults(cfg)

	// Try to load from file
	configPath := getConfigPath()
	if fileExists(configPath) {
		data, err := os.ReadFile(configPath)
		if err != nil {
			return nil, fmt.Errorf("failed to read config file: %w", err)
		}

		if err := yaml.Unmarshal(data, cfg); err != nil {
			return nil, fmt.Errorf("failed to parse config file: %w", err)
		}
	}

	// Override with environment variables
	applyEnvOverrides(cfg)

	// Validate configuration
	if err := Validate(cfg); err != nil {
		return nil, fmt.Errorf("invalid configuration: %w", err)
	}

	return cfg, nil
}

// setDefaults sets default values for configuration
func setDefaults(cfg *Config) {
	// Server defaults
	cfg.Server = ServerConfig{
		Host:              DefaultHost,
		Port:              DefaultPort,
		ReadBufferSize:    DefaultReadBufferSize,
		WriteBufferSize:   DefaultWriteBufferSize,
		ReadTimeout:       DefaultReadTimeout,
		WriteTimeout:      DefaultWriteTimeout,
		IdleTimeout:       DefaultIdleTimeout,
		MaxConnsPerIP:     DefaultMaxConnsPerIP,
		MaxRequestsPerConn: DefaultMaxRequestsPerConn,
		KeepalivePeriod:   DefaultKeepalivePeriod,
		PprofEnabled:      false,
	}

	// Cache defaults
	cfg.Cache = CacheConfig{
		Enabled:    true,
		MaxSize:    10000,
		DefaultTTL: 5 * time.Minute,
		Shards:     256,
	}

	// Pool defaults
	cfg.Pool = PoolConfig{
		Enabled:             true,
		MaxConns:            100,
		MinConns:            0,
		IdleTimeout:         30 * time.Second,
		MaxLifetime:         5 * time.Minute,
		DialTimeout:         5 * time.Second,
		KeepAlive:           30 * time.Second,
		HealthCheckInterval: 30 * time.Second,
	}

	// Auth defaults
	cfg.Auth = AuthConfig{
		Enabled:       false,
		JWTAlgorithm:  "HS256",
		SkipPaths:     []string{"/health", "/metrics"},
		Required:      false,
		TokenExpiry:   24,
		RefreshExpiry: 168,
		Issuer:        "native-router",
	}

	// Rate limit defaults
	cfg.RateLimit = RateLimitConfig{
		Enabled:         true,
		RequestsPerMin:  60,
		Burst:           10,
		CleanupInterval: 5 * time.Minute,
		SkipPaths:       []string{"/health", "/metrics"},
		HeadersEnabled:  true,
	}

	// Metrics defaults
	cfg.Metrics = MetricsConfig{
		Enabled:   true,
		Path:      "/metrics",
		Protected: false,
		Namespace: "native_router",
		Subsystem: "http",
		Labels:    map[string]string{"env": "production"},
	}

	// CORS defaults
	cfg.CORS = CORSConfig{
		Enabled:          true,
		AllowedOrigins:   []string{"*"},
		AllowedMethods:   []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowedHeaders:   []string{"Content-Type", "Authorization"},
		AllowCredentials: false,
		MaxAge:           86400,
	}

	// Logging defaults
	cfg.Logging = LoggingConfig{
		Level:          "info",
		EnableColors:   true,
		EnableRequest:  true,
		EnableResponse: true,
		EnableHeaders:  false,
		EnableBody:     false,
		MaxBodySize:    1024,
	}

	// Provider defaults
	cfg.Providers = ProvidersConfig{
		OpenAI: ProviderConfig{
			Enabled:   false,
			BaseURL:   "https://api.openai.com/v1",
			CostPer1K: 0.002,
			MaxTokens: 128000,
			RateLimit: 10000,
		},
		Anthropic: ProviderConfig{
			Enabled:   false,
			BaseURL:   "https://api.anthropic.com/v1",
			CostPer1K: 0.003,
			MaxTokens: 200000,
			RateLimit: 5000,
		},
		Zhipu: ProviderConfig{
			Enabled:   false,
			BaseURL:   "https://open.bigmodel.cn/api/paas/v4",
			CostPer1K: 0.0001,
			MaxTokens: 128000,
			RateLimit: 1000,
		},
		DeepSeek: ProviderConfig{
			Enabled:   false,
			BaseURL:   "https://api.deepseek.com/v1",
			CostPer1K: 0.000014,
			MaxTokens: 128000,
			RateLimit: 500,
		},
		Cloudflare: ProviderConfig{
			Enabled:   false,
			BaseURL:   "https://api.cloudflare.com/client/v4",
			CostPer1K: 0.0,
			MaxTokens: 4096,
			RateLimit: 10000,
		},
		Local: ProviderConfig{
			Enabled:   true,
			BaseURL:   "http://localhost:11434/v1",
			CostPer1K: 0.0,
			MaxTokens: 8192,
			RateLimit: 1000000,
		},
	}
}

// getConfigPath gets the configuration file path
func getConfigPath() string {
	// Check environment variable first
	if path := os.Getenv("ROUTER_CONFIG"); path != "" {
		return path
	}

	// Check current directory
	if fileExists(DefaultConfigPath) {
		return DefaultConfigPath
	}

	// Check /etc directory
	etcPath := "/etc/native-router/config.yaml"
	if fileExists(etcPath) {
		return etcPath
	}

	return DefaultConfigPath
}

// fileExists checks if a file exists
func fileExists(path string) bool {
	info, err := os.Stat(path)
	return err == nil && !info.IsDir()
}

// applyEnvOverrides applies environment variable overrides to configuration
func applyEnvOverrides(cfg *Config) {
	// Server
	if v := os.Getenv("ROUTER_HOST"); v != "" {
		cfg.Server.Host = v
	}
	if v := os.Getenv("ROUTER_PORT"); v != "" {
		if port, err := strconv.Atoi(v); err == nil {
			cfg.Server.Port = port
		}
	}

	// Auth
	if v := os.Getenv("ROUTER_JWT_SECRET"); v != "" {
		cfg.Auth.JWTSecret = v
		cfg.Auth.Enabled = true
	}

	// API Keys from environment
	if v := os.Getenv("OPENAI_API_KEY"); v != "" {
		cfg.Providers.OpenAI.APIKey = v
		cfg.Providers.OpenAI.Enabled = true
	}
	if v := os.Getenv("ANTHROPIC_API_KEY"); v != "" {
		cfg.Providers.Anthropic.APIKey = v
		cfg.Providers.Anthropic.Enabled = true
	}
	if v := os.Getenv("ZHIPU_API_KEY"); v != "" {
		cfg.Providers.Zhipu.APIKey = v
		cfg.Providers.Zhipu.Enabled = true
	}
	if v := os.Getenv("DEEPSEEK_API_KEY"); v != "" {
		cfg.Providers.DeepSeek.APIKey = v
		cfg.Providers.DeepSeek.Enabled = true
	}
	if v := os.Getenv("CLOUDFLARE_API_KEY"); v != "" {
		cfg.Providers.Cloudflare.APIKey = v
		cfg.Providers.Cloudflare.Enabled = true
	}

	// Logging
	if v := os.Getenv("ROUTER_LOG_LEVEL"); v != "" {
		cfg.Logging.Level = strings.ToLower(v)
	}

	// Rate limiting
	if v := os.Getenv("ROUTER_RATE_LIMIT"); v != "" {
		if limit, err := strconv.Atoi(v); err == nil {
			cfg.RateLimit.RequestsPerMin = limit
		}
	}
}

// Validate validates the configuration
func Validate(cfg *Config) error {
	// Validate server config
	if cfg.Server.Port < 1 || cfg.Server.Port > 65535 {
		return fmt.Errorf("invalid port: %d", cfg.Server.Port)
	}

	// Validate auth config
	if cfg.Auth.Enabled && cfg.Auth.JWTSecret == "" {
		return fmt.Errorf("JWT secret is required when auth is enabled")
	}

	// Validate rate limit config
	if cfg.RateLimit.RequestsPerMin < 1 {
		return fmt.Errorf("rate limit requests per minute must be at least 1")
	}

	// Validate cache config
	if cfg.Cache.MaxSize < 1 {
		return fmt.Errorf("cache max size must be at least 1")
	}

	// Validate pool config
	if cfg.Pool.MaxConns < 1 {
		return fmt.Errorf("pool max connections must be at least 1")
	}

	return nil
}

// GetDefaultConfigPath returns the default config file path
func GetDefaultConfigPath() (string, error) {
	home, err := os.UserHomeDir()
	if err != nil {
		return "", err
	}

	return filepath.Join(home, ".config", "native-router", "config.yaml"), nil
}

// Save saves the configuration to a file
func (c *Config) Save(path string) error {
	data, err := yaml.Marshal(c)
	if err != nil {
		return fmt.Errorf("failed to marshal config: %w", err)
	}

	// Create directory if needed
	dir := filepath.Dir(path)
	if err := os.MkdirAll(dir, 0755); err != nil {
		return fmt.Errorf("failed to create config directory: %w", err)
	}

	if err := os.WriteFile(path, data, 0600); err != nil {
		return fmt.Errorf("failed to write config file: %w", err)
	}

	return nil
}

// GetListenAddress returns the server listen address
func (c *Config) GetListenAddress() string {
	return fmt.Sprintf("%s:%d", c.Server.Host, c.Server.Port)
}

// IsProduction returns true if running in production mode
func (c *Config) IsProduction() bool {
	return strings.ToLower(os.Getenv("ENV")) == "production" ||
		c.Metrics.Labels["env"] == "production"
}

// IsDevelopment returns true if running in development mode
func (c *Config) IsDevelopment() bool {
	return strings.ToLower(os.Getenv("ENV")) == "development" ||
		c.Metrics.Labels["env"] == "development"
}

// IsDebug returns true if debug mode is enabled
func (c *Config) IsDebug() bool {
	return c.Logging.Level == "debug" || os.Getenv("DEBUG") != ""
}
