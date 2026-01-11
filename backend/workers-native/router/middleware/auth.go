// Package middleware provides HTTP middleware for the Native Performance Router.
// This file contains JWT authentication middleware.
//
// Authentication Features:
// - JWT token validation
// - Bearer token extraction
// - Claims extraction and validation
// - Configurable skip paths
// - Token refresh support
//
// Author: Team 5 - Optimization Agents (Agent 8: team5-native-router)
package middleware

import (
	"crypto/subtle"
	"encoding/base64"
	"fmt"
	"strings"
	"sync/atomic"
	"time"

	"github.com/SuperInstance/native-router/config"
	"github.com/golang-jwt/jwt/v5"
	"github.com/valyala/fasthttp"
)

const (
	// AuthorizationHeader is the header name for authorization
	AuthorizationHeader = "Authorization"

	// BearerScheme is the bearer token scheme
	BearerScheme = "Bearer "

	// ContextKeyUserID is the context key for user ID
	ContextKeyUserID = "user_id"

	// ContextKeyClaims is the context key for JWT claims
	ContextKeyClaims = "jwt_claims"

	// ContextKeySkipAuth is the context key to skip auth
	ContextKeySkipAuth = "skip_auth"
)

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
}

// AuthMiddleware provides JWT authentication
type AuthMiddleware struct {
	config        *AuthConfig
	skipPaths     map[string]bool
	skipPrefixes  []string
	requestCount  uint64
	successCount  uint64
	failureCount  uint64
	secretBytes   []byte
}

// NewAuthMiddleware creates a new authentication middleware
func NewAuthMiddleware(cfg *config.Config) *AuthMiddleware {
	authCfg := &AuthConfig{
		Enabled:       cfg.Auth.Enabled,
		JWTSecret:     cfg.Auth.JWTSecret,
		JWTAlgorithm:  cfg.Auth.JWTAlgorithm,
		SkipPaths:     cfg.Auth.SkipPaths,
		Required:      cfg.Auth.Required,
		TokenExpiry:   cfg.Auth.TokenExpiry,
		RefreshExpiry: cfg.Auth.RefreshExpiry,
		Issuer:        cfg.Auth.Issuer,
		Audience:      cfg.Auth.Audience,
	}

	// Set defaults
	if authCfg.JWTAlgorithm == "" {
		authCfg.JWTAlgorithm = "HS256"
	}
	if authCfg.TokenExpiry == 0 {
		authCfg.TokenExpiry = 24
	}
	if authCfg.RefreshExpiry == 0 {
		authCfg.RefreshExpiry = 168 // 1 week
	}
	if authCfg.Issuer == "" {
		authCfg.Issuer = "native-router"
	}

	m := &AuthMiddleware{
		config:       authCfg,
		skipPaths:    make(map[string]bool),
		skipPrefixes: []string{},
		secretBytes:  []byte(authCfg.JWTSecret),
	}

	// Build skip paths map
	for _, path := range authCfg.SkipPaths {
		m.skipPaths[path] = true
	}

	return m
}

// Auth returns the FastHTTP middleware for authentication
func (m *AuthMiddleware) Auth() fasthttp.RequestHandler {
	return func(next fasthttp.RequestHandler) fasthttp.RequestHandler {
		return func(ctx *fasthttp.RequestCtx) {
			atomic.AddUint64(&m.requestCount, 1)

			// Check if auth is disabled
			if !m.config.Enabled {
				next(ctx)
				return
			}

			// Check if auth should be skipped
			if m.shouldSkipAuth(ctx) {
				next(ctx)
				return
			}

			// Extract and validate token
			claims, err := m.extractAndValidateToken(ctx)
			if err != nil {
				atomic.AddUint64(&m.failureCount, 1)
				m.unauthorized(ctx, err)
				return
			}

			atomic.AddUint64(&m.successCount, 1)

			// Store claims in context
			ctx.SetUserValue(ContextKeyClaims, claims)

			// Extract user ID from claims
			if userID, ok := claims["sub"].(string); ok {
				ctx.SetUserValue(ContextKeyUserID, userID)
			}

			next(ctx)
		}
	}
}

// shouldSkipAuth checks if authentication should be skipped for this request
func (m *AuthMiddleware) shouldSkipAuth(ctx *fasthttp.RequestCtx) bool {
	// Check context flag
	if skip := ctx.UserValue(ContextKeySkipAuth); skip != nil {
		if skipBool, ok := skip.(bool); ok && skipBool {
			return true
		}
	}

	path := string(ctx.Path())

	// Check exact path match
	if m.skipPaths[path] {
		return true
	}

	// Check prefix match
	for _, prefix := range m.skipPrefixes {
		if strings.HasPrefix(path, prefix) {
			return true
		}
	}

	return false
}

// extractAndValidateToken extracts and validates the JWT token
func (m *AuthMiddleware) extractAndValidateToken(ctx *fasthttp.RequestCtx) (jwt.MapClaims, error) {
	// Extract token from Authorization header
	token, err := m.extractToken(ctx)
	if err != nil {
		return nil, err
	}

	// Parse and validate token
	return m.validateToken(token)
}

// extractToken extracts the JWT token from the request
func (m *AuthMiddleware) extractToken(ctx *fasthttp.RequestCtx) (string, error) {
	authHeader := ctx.Request.Header.Peek(AuthorizationHeader)

	if len(authHeader) == 0 {
		// Try cookie
		cookie := ctx.Request.Header.Cookie("jwt_token")
		if len(cookie) > 0 {
			return string(cookie), nil
		}

		// Try query param (not recommended, but some clients use it)
		token := ctx.QueryArgs().Peek("token")
		if len(token) > 0 {
			return string(token), nil
		}

		return "", fmt.Errorf("missing authorization header")
	}

	authStr := string(authHeader)

	if !strings.HasPrefix(authStr, BearerScheme) {
		return "", fmt.Errorf("invalid authorization header format")
	}

	token := strings.TrimPrefix(authStr, BearerScheme)
	if token == "" {
		return "", fmt.Errorf("empty token")
	}

	return token, nil
}

// validateToken validates a JWT token
func (m *AuthMiddleware) validateToken(tokenString string) (jwt.MapClaims, error) {
	// Parse token
	token, err := jwt.Parse(tokenString, func(token *jwt.Token) (interface{}, error) {
		// Validate signing method
		if token.Method.Alg() != m.config.JWTAlgorithm {
			return nil, fmt.Errorf("unexpected signing method: %v", token.Method.Alg())
		}

		return m.secretBytes, nil
	})

	if err != nil {
		return nil, fmt.Errorf("failed to parse token: %w", err)
	}

	// Extract claims
	if claims, ok := token.Claims.(jwt.MapClaims); ok && token.Valid {
		// Validate claims
		if err := m.validateClaims(claims); err != nil {
			return nil, err
		}

		return claims, nil
	}

	return nil, fmt.Errorf("invalid token")
}

// validateClaims validates JWT claims
func (m *AuthMiddleware) validateClaims(claims jwt.MapClaims) error {
	// Check expiration
	if exp, ok := claims["exp"].(float64); ok {
		if time.Now().Unix() > int64(exp) {
			return fmt.Errorf("token expired")
		}
	}

	// Check not before
	if nbf, ok := claims["nbf"].(float64); ok {
		if time.Now().Unix() < int64(nbf) {
			return fmt.Errorf("token not yet valid")
		}
	}

	// Check issuer
	if m.config.Issuer != "" {
		if iss, ok := claims["iss"].(string); ok && iss != m.config.Issuer {
			return fmt.Errorf("invalid issuer")
		}
	}

	// Check audience
	if m.config.Audience != "" {
		if aud, ok := claims["aud"]; ok {
			switch v := aud.(type) {
			case string:
				if v != m.config.Audience {
					return fmt.Errorf("invalid audience")
				}
			case []string:
				valid := false
				for _, a := range v {
					if a == m.config.Audience {
						valid = true
						break
					}
				}
				if !valid {
					return fmt.Errorf("invalid audience")
				}
			case []interface{}:
				valid := false
				for _, a := range v {
					if s, ok := a.(string); ok && s == m.config.Audience {
						valid = true
						break
					}
				}
				if !valid {
					return fmt.Errorf("invalid audience")
				}
			}
		}
	}

	return nil
}

// unauthorized sends an unauthorized response
func (m *AuthMiddleware) unauthorized(ctx *fasthttp.RequestCtx, err error) {
	ctx.SetContentType("application/json")
	ctx.SetStatusCode(fasthttp.StatusUnauthorized)

	// Add WWW-Authenticate header
	realm := m.config.Issuer
	if realm == "" {
		realm = "native-router"
	}
	ctx.Response.Header.Set("WWW-Authenticate", fmt.Sprintf(`Bearer realm="%s"`, realm))

	response := fmt.Sprintf(`{
		"error": "unauthorized",
		"message": "%s"
	}`, err.Error())

	ctx.SetBodyString(response)
}

// GenerateToken generates a new JWT token
func (m *AuthMiddleware) GenerateToken(userID string, additionalClaims map[string]interface{}) (string, error) {
	now := time.Now()

	claims := jwt.MapClaims{
		"sub": userID,
		"iat": now.Unix(),
		"exp": now.Add(time.Duration(m.config.TokenExpiry) * time.Hour).Unix(),
		"nbf": now.Unix(),
		"iss": m.config.Issuer,
	}

	if m.config.Audience != "" {
		claims["aud"] = m.config.Audience
	}

	// Add additional claims
	for k, v := range additionalClaims {
		claims[k] = v
	}

	token := jwt.NewWithClaims(jwt.GetSigningMethod(m.config.JWTAlgorithm), claims)

	tokenString, err := token.SignedString(m.secretBytes)
	if err != nil {
		return "", fmt.Errorf("failed to sign token: %w", err)
	}

	return tokenString, nil
}

// GenerateRefreshToken generates a refresh token
func (m *AuthMiddleware) GenerateRefreshToken(userID string) (string, error) {
	now := time.Now()

	claims := jwt.MapClaims{
		"sub": userID,
		"iat": now.Unix(),
		"exp": now.Add(time.Duration(m.config.RefreshExpiry) * time.Hour).Unix(),
		"iss": m.config.Issuer,
		"type": "refresh",
	}

	token := jwt.NewWithClaims(jwt.GetSigningMethod(m.config.JWTAlgorithm), claims)

	tokenString, err := token.SignedString(m.secretBytes)
	if err != nil {
		return "", fmt.Errorf("failed to sign refresh token: %w", err)
	}

	return tokenString, nil
}

// ValidateRefreshToken validates a refresh token
func (m *AuthMiddleware) ValidateRefreshToken(tokenString string) (string, error) {
	claims, err := m.validateToken(tokenString)
	if err != nil {
		return "", err
	}

	// Check if it's a refresh token
	tokenType, ok := claims["type"].(string)
	if !ok || tokenType != "refresh" {
		return "", fmt.Errorf("not a refresh token")
	}

	// Extract user ID
	userID, ok := claims["sub"].(string)
	if !ok {
		return "", fmt.Errorf("invalid subject in token")
	}

	return userID, nil
}

// RefreshToken generates a new access token from a refresh token
func (m *AuthMiddleware) RefreshToken(refreshToken string) (string, error) {
	userID, err := m.ValidateRefreshToken(refreshToken)
	if err != nil {
		return "", err
	}

	return m.GenerateToken(userID, nil)
}

// Stats returns authentication statistics
func (m *AuthMiddleware) Stats() map[string]interface{} {
	return map[string]interface{}{
		"request_count":  atomic.LoadUint64(&m.requestCount),
		"success_count":  atomic.LoadUint64(&m.successCount),
		"failure_count":  atomic.LoadUint64(&m.failureCount),
		"success_rate":   float64(atomic.LoadUint64(&m.successCount)) /
			float64(atomic.LoadUint64(&m.requestCount)) * 100,
	}
}

// APIKeyAuth provides API key authentication middleware
type APIKeyAuth struct {
	apiKeys       [][]byte
	apiKeyMap     map[string]bool
	headerName    string
	queryParam    string
	cookieName    string
	requestCount  uint64
	successCount  uint64
	failureCount  uint64
}

// NewAPIKeyAuth creates a new API key authentication middleware
func NewAPIKeyAuth(apiKeys []string, headerName, queryParam, cookieName string) *APIKeyAuth {
	m := &APIKeyAuth{
		apiKeys:    make([][]byte, len(apiKeys)),
		apiKeyMap:  make(map[string]bool),
		headerName: headerName,
		queryParam: queryParam,
		cookieName: cookieName,
	}

	for i, key := range apiKeys {
		m.apiKeys[i] = []byte(key)
		m.apiKeyMap[key] = true
	}

	return m
}

// Authenticate validates an API key
func (m *APIKeyAuth) Authenticate(ctx *fasthttp.RequestCtx) bool {
	atomic.AddUint64(&m.requestCount, 1)

	var apiKey []byte

	// Try header first
	if m.headerName != "" {
		apiKey = ctx.Request.Header.Peek(m.headerName)
	}

	// Try query param
	if len(apiKey) == 0 && m.queryParam != "" {
		apiKey = ctx.QueryArgs().Peek(m.queryParam)
	}

	// Try cookie
	if len(apiKey) == 0 && m.cookieName != "" {
		apiKey = ctx.Request.Header.Cookie(m.cookieName)
	}

	if len(apiKey) == 0 {
		atomic.AddUint64(&m.failureCount, 1)
		return false
	}

	// Check against known keys
	for _, validKey := range m.apiKeys {
		if subtle.ConstantTimeCompare(apiKey, validKey) == 1 {
			atomic.AddUint64(&m.successCount, 1)
			return true
		}
	}

	atomic.AddUint64(&m.failureCount, 1)
	return false
}

// BasicAuth provides HTTP basic authentication
type BasicAuth struct {
	username      []byte
	password      []byte
	realm         string
	requestCount  uint64
	successCount  uint64
	failureCount  uint64
}

// NewBasicAuth creates a new basic authentication middleware
func NewBasicAuth(username, password, realm string) *BasicAuth {
	return &BasicAuth{
		username: []byte(username),
		password: []byte(password),
		realm:    realm,
	}
}

// Authenticate validates basic auth credentials
func (m *BasicAuth) Authenticate(ctx *fasthttp.RequestCtx) bool {
	atomic.AddUint64(&m.requestCount, 1)

	authHeader := ctx.Request.Header.Peek("Authorization")

	if len(authHeader) == 0 {
		atomic.AddUint64(&m.failureCount, 1)
		return false
	}

	if !strings.HasPrefix(string(authHeader), "Basic ") {
		atomic.AddUint64(&m.failureCount, 1)
		return false
	}

	encoded := strings.TrimPrefix(string(authHeader), "Basic ")
	decoded, err := base64.StdEncoding.DecodeString(encoded)
	if err != nil {
		atomic.AddUint64(&m.failureCount, 1)
		return false
	}

	credentials := strings.SplitN(string(decoded), ":", 2)
	if len(credentials) != 2 {
		atomic.AddUint64(&m.failureCount, 1)
		return false
	}

	username := credentials[0]
	password := credentials[1]

	if subtle.ConstantTimeCompare([]byte(username), m.username) == 1 &&
		subtle.ConstantTimeCompare([]byte(password), m.password) == 1 {
		atomic.AddUint64(&m.successCount, 1)
		return true
	}

	atomic.AddUint64(&m.failureCount, 1)
	return false
}

// RequestAuthChallenge sends a basic auth challenge
func (m *BasicAuth) RequestAuthChallenge(ctx *fasthttp.RequestCtx) {
	realm := m.realm
	if realm == "" {
		realm = "native-router"
	}

	ctx.Response.Header.Set("WWW-Authenticate", fmt.Sprintf(`Basic realm="%s"`, realm))
	ctx.SetStatusCode(fasthttp.StatusUnauthorized)
}

// GetUserID extracts the user ID from the request context
func GetUserID(ctx *fasthttp.RequestCtx) string {
	if userID := ctx.UserValue(ContextKeyUserID); userID != nil {
		if str, ok := userID.(string); ok {
			return str
		}
	}
	return ""
}

// GetClaims extracts JWT claims from the request context
func GetClaims(ctx *fasthttp.RequestCtx) jwt.MapClaims {
	if claims := ctx.UserValue(ContextKeyClaims); claims != nil {
		if c, ok := claims.(jwt.MapClaims); ok {
			return c
		}
	}
	return nil
}
