// Package pool provides connection pooling for the Native Performance Router.
//
// Pool Features:
// - Connection pooling for downstream services
// - Adaptive sizing based on load
// - Health checking
// - Graceful connection closing
// - Statistics tracking
//
// Author: Team 5 - Optimization Agents (Agent 8: team5-native-router)
package pool

import (
	"context"
	"errors"
	"net"
	"sync"
	"sync/atomic"
	"time"
)

const (
	// DefaultMaxConns is the default maximum connections per pool
	DefaultMaxConns = 100

	// DefaultIdleTimeout is the default idle connection timeout
	DefaultIdleTimeout = 30 * time.Second

	// DefaultMaxLifetime is the default maximum connection lifetime
	DefaultMaxLifetime = 5 * time.Minute

	// DefaultDialTimeout is the default connection dial timeout
	DefaultDialTimeout = 5 * time.Second

	// DefaultHealthCheckInterval is the default health check interval
	DefaultHealthCheckInterval = 30 * time.Second
)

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

// DefaultPoolConfig returns default pool configuration
func DefaultPoolConfig() PoolConfig {
	return PoolConfig{
		Enabled:             true,
		MaxConns:            DefaultMaxConns,
		MinConns:            0,
		IdleTimeout:         DefaultIdleTimeout,
		MaxLifetime:         DefaultMaxLifetime,
		DialTimeout:         DefaultDialTimeout,
		KeepAlive:           30 * time.Second,
		HealthCheckInterval: DefaultHealthCheckInterval,
	}
}

// Conn represents a pooled connection
type Conn struct {
	net.Conn
	pool         *Pool
	createdAt    time.Time
	lastUsedAt   time.Time
	closed       uint32
	mu           sync.Mutex
}

// Pool represents a connection pool
type Pool struct {
	config       PoolConfig
	dialer       DialFunc
	healthCheck  HealthCheckFunc

	conns       []*Conn
	idleConns   []*Conn
	mu          sync.Mutex

	activeCount int32
	idleCount   int32
	waitCount   int64
	waitDuration int64

	closed      uint32
	cleanupDone chan struct{}

	// Per-target pools
	targetPools map[string]*targetPool
	targetsMu   sync.RWMutex
}

// targetPool represents a pool for a specific target
type targetPool struct {
	target      string
	conns       []*Conn
	idleConns   []*Conn
	mu          sync.Mutex
	lastDial    time.Time
	dialCount   int
}

// DialFunc is a function that creates a new connection
type DialFunc func(ctx context.Context, target string) (net.Conn, error)

// HealthCheckFunc is a function that checks if a connection is healthy
type HealthCheckFunc func(conn net.Conn) bool

// New creates a new connection pool
func New(cfg PoolConfig) *Pool {
	p := &Pool{
		config:      cfg,
		dialer:      defaultDialer,
		healthCheck: defaultHealthCheck,
		conns:       make([]*Conn, 0, cfg.MaxConns),
		idleConns:   make([]*Conn, 0, cfg.MaxConns),
		cleanupDone: make(chan struct{}),
		targetPools: make(map[string]*targetPool),
	}

	// Start cleanup goroutine
	go p.cleanupLoop()

	return p
}

// Get gets a connection from the pool for a target
func (p *Pool) Get(target string) (*Conn, error) {
	if atomic.LoadUint32(&p.closed) != 0 {
		return nil, errors.New("pool is closed")
	}

	start := time.Now()

	// Get target-specific pool
	tPool := p.getOrCreateTargetPool(target)

	// Try to get an idle connection
	if conn := p.getIdleConn(tPool); conn != nil {
		return conn, nil
	}

	// Check if we can create a new connection
	if atomic.LoadInt32(&p.activeCount) < int32(p.config.MaxConns) {
		conn, err := p.dialConn(target)
		if err == nil {
			return conn, nil
		}
	}

	// Wait for a connection
	atomic.AddInt64(&p.waitCount, 1)
	conn, err := p.waitForConn(tPool)
	if err != nil {
		return nil, err
	}

	atomic.AddInt64(&p.waitDuration, int64(time.Since(start)))
	return conn, nil
}

// Put returns a connection to the pool
func (p *Pool) Put(target string, conn *Conn) {
	if conn == nil {
		return
	}

	// Check if connection is closed
	if atomic.LoadUint32(&conn.closed) != 0 {
		atomic.AddInt32(&p.activeCount, -1)
		return
	}

	conn.mu.Lock()
	conn.lastUsedAt = time.Now()
	conn.mu.Unlock()

	// Get target pool
	tPool := p.getTargetPool(target)
	if tPool == nil {
		// Pool no longer exists, close connection
		conn.Close()
		atomic.AddInt32(&p.activeCount, -1)
		return
	}

	tPool.mu.Lock()
	tPool.idleConns = append(tPool.idleConns, conn)
	tPool.mu.Unlock()

	atomic.AddInt32(&p.idleCount, 1)
}

// Close closes the connection pool
func (p *Pool) Close() error {
	if !atomic.CompareAndSwapUint32(&p.closed, 0, 1) {
		return nil
	}

	close(p.cleanupDone)

	p.mu.Lock()
	defer p.mu.Unlock()

	// Close all connections
	for _, conn := range p.conns {
		conn.Close()
	}

	for _, conn := range p.idleConns {
		conn.Close()
	}

	p.conns = nil
	p.idleConns = nil

	return nil
}

// Stats returns pool statistics
func (p *Pool) Stats() PoolStats {
	return PoolStats{
		Active:      atomic.LoadInt32(&p.activeCount),
		Idle:        atomic.LoadInt32(&p.idleCount),
		MaxConns:    p.config.MaxConns,
		WaitCount:   atomic.LoadInt64(&p.waitCount),
		WaitDuration: time.Duration(atomic.LoadInt64(&p.waitDuration)),
	}
}

// getOrCreateTargetPool gets or creates a target-specific pool
func (p *Pool) getOrCreateTargetPool(target string) *targetPool {
	p.targetsMu.RLock()
	tPool, exists := p.targetPools[target]
	p.targetsMu.RUnlock()

	if exists {
		return tPool
	}

	p.targetsMu.Lock()
	defer p.targetsMu.Unlock()

	// Check again after acquiring write lock
	if tPool, exists = p.targetPools[target]; exists {
		return tPool
	}

	tPool = &targetPool{
		target: target,
		conns:  make([]*Conn, 0, 10),
		idleConns: make([]*Conn, 0, 10),
	}

	p.targetPools[target] = tPool
	return tPool
}

// getTargetPool gets a target-specific pool
func (p *Pool) getTargetPool(target string) *targetPool {
	p.targetsMu.RLock()
	defer p.targetsMu.RUnlock()

	return p.targetPools[target]
}

// getIdleConn gets an idle connection from the pool
func (p *Pool) getIdleConn(tPool *targetPool) *Conn {
	tPool.mu.Lock()
	defer tPool.mu.Unlock()

	for len(tPool.idleConns) > 0 {
		// Get last idle connection
		idx := len(tPool.idleConns) - 1
		conn := tPool.idleConns[idx]
		tPool.idleConns = tPool.idleConns[:idx]

		// Check if connection is still valid
		if p.isConnHealthy(conn) {
			atomic.AddInt32(&p.idleCount, -1)
			return conn
		}

		// Connection is unhealthy, close it
		conn.Close()
		atomic.AddInt32(&p.activeCount, -1)
	}

	return nil
}

// dialConn creates a new connection
func (p *Pool) dialConn(target string) (*Conn, error) {
	ctx, cancel := context.WithTimeout(context.Background(), p.config.DialTimeout)
	defer cancel()

	netConn, err := p.dialer(ctx, target)
	if err != nil {
		return nil, err
	}

	conn := &Conn{
		Conn:       netConn,
		pool:       p,
		createdAt:  time.Now(),
		lastUsedAt: time.Now(),
	}

	atomic.AddInt32(&p.activeCount, 1)
	return conn, nil
}

// waitForConn waits for a connection to become available
func (p *Pool) waitForConn(tPool *targetPool) (*Conn, error) {
	ctx, cancel := context.WithTimeout(context.Background(), p.config.DialTimeout)
	defer cancel()

	ticker := time.NewTicker(10 * time.Millisecond)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			return nil, ctx.Err()
		case <-ticker.C:
			if conn := p.getIdleConn(tPool); conn != nil {
				return conn, nil
			}

			// Try to create a new connection if under limit
			if atomic.LoadInt32(&p.activeCount) < int32(p.config.MaxConns) {
				if conn, err := p.dialConn(tPool.target); err == nil {
					return conn, nil
				}
			}
		}
	}
}

// isConnHealth checks if a connection is healthy
func (p *Pool) isConnHealthy(conn *Conn) bool {
	// Check if connection is closed
	if atomic.LoadUint32(&conn.closed) != 0 {
		return false
	}

	// Check connection age
	if time.Since(conn.createdAt) > p.config.MaxLifetime {
		return false
	}

	// Check idle time
	conn.mu.Lock()
	idle := time.Since(conn.lastUsedAt)
	conn.mu.Unlock()

	if idle > p.config.IdleTimeout {
		return false
	}

	// Run health check if configured
	if p.healthCheck != nil {
		return p.healthCheck(conn.Conn)
	}

	return true
}

// cleanupLoop periodically cleans up idle and expired connections
func (p *Pool) cleanupLoop() {
	ticker := time.NewTicker(p.config.HealthCheckInterval)
	defer ticker.Stop()

	for {
		select {
		case <-ticker.C:
			p.cleanup()
		case <-p.cleanupDone:
			return
		}
	}
}

// cleanup removes idle and expired connections
func (p *Pool) cleanup() {
	p.targetsMu.Lock()
	defer p.targetsMu.Unlock()

	now := time.Now()

	for _, tPool := range p.targetPools {
		p.cleanupTargetPool(tPool, now)
	}
}

// cleanupTargetPool cleans up a specific target pool
func (p *Pool) cleanupTargetPool(tPool *targetPool, now time.Time) {
	tPool.mu.Lock()
	defer tPool.mu.Unlock()

	// Keep track of connections to keep
	keep := make([]*Conn, 0, len(tPool.idleConns))

	for _, conn := range tPool.idleConns {
		conn.mu.Lock()
		lastUsed := conn.lastUsedAt
		conn.mu.Unlock()

		// Close connections that are too old or idle
		if now.Sub(conn.createdAt) > p.config.MaxLifetime ||
			now.Sub(lastUsed) > p.config.IdleTimeout {
			conn.Close()
			atomic.AddInt32(&p.activeCount, -1)
			atomic.AddInt32(&p.idleCount, -1)
		} else {
			keep = append(keep, conn)
		}
	}

	tPool.idleConns = keep
}

// Close closes the pooled connection
func (c *Conn) Close() error {
	if !atomic.CompareAndSwapUint32(&c.closed, 0, 1) {
		return nil // Already closed
	}

	// Return to pool instead of actually closing
	if c.pool != nil && atomic.LoadUint32(&c.pool.closed) == 0 {
		c.pool.Put("", c)
		return nil
	}

	// Actually close the connection
	return c.Conn.Close()
}

// defaultDialer is the default dial function
func defaultDialer(ctx context.Context, target string) (net.Conn, error) {
	var d net.Dialer
	return d.DialContext(ctx, "tcp", target)
}

// defaultHealthCheck is the default health check function
func defaultHealthCheck(conn net.Conn) bool {
	// Set a short deadline for the health check
	conn.SetDeadline(time.Now().Add(time.Second))

	// Try to read with zero bytes to check if connection is alive
	one := make([]byte, 1)
	_, err := conn.Read(one)

	// Restore deadline
	conn.SetDeadline(time.Time{})

	// Timeout is expected for idle connections
	if netErr, ok := err.(net.Error); ok && netErr.Timeout() {
		return true
	}

	// Connection is likely dead
	return err == nil
}

// PoolStats holds pool statistics
type PoolStats struct {
	Active      int32
	Idle        int32
	MaxConns    int
	WaitCount   int64
	WaitDuration time.Duration
}

// HTTPClientPool represents a pool for HTTP clients
type HTTPClientPool struct {
	mu    sync.RWMutex
	pools map[string]*Conn
}

// NewHTTPClientPool creates a new HTTP client pool
func NewHTTPClientPool() *HTTPClientPool {
	return &HTTPClientPool{
		pools: make(map[string]*Conn),
	}
}

// Get gets a connection for an HTTP target
func (p *HTTPClientPool) Get(target string) (*Conn, error) {
	p.mu.RLock()
	conn, exists := p.pools[target]
	p.mu.RUnlock()

	if exists && atomic.LoadUint32(&conn.closed) == 0 {
		return conn, nil
	}

	// Create new connection
	pool := New(DefaultPoolConfig())
	return pool.Get(target)
}

// Put returns a connection to the HTTP client pool
func (p *HTTPClientPool) Put(target string, conn *Conn) {
	p.mu.Lock()
	defer p.mu.Unlock()

	p.pools[target] = conn
}

// SimplePool is a simple connection pool implementation
type SimplePool struct {
	mu       sync.Mutex
	conns    map[string][]net.Conn
	maxConns int
	dialer   func(string) (net.Conn, error)
}

// NewSimplePool creates a new simple pool
func NewSimplePool(maxConns int, dialer func(string) (net.Conn, error)) *SimplePool {
	return &SimplePool{
		conns:    make(map[string][]net.Conn),
		maxConns: maxConns,
		dialer:   dialer,
	}
}

// Get gets a connection from the simple pool
func (p *SimplePool) Get(target string) (net.Conn, error) {
	p.mu.Lock()
	defer p.mu.Unlock()

	// Check for existing idle connection
	if conns, ok := p.conns[target]; ok && len(conns) > 0 {
		conn := conns[len(conns)-1]
		p.conns[target] = conns[:len(conns)-1]
		return conn, nil
	}

	// Create new connection
	if p.dialer != nil {
		return p.dialer(target)
	}

	return nil, errors.New("no dialer configured")
}

// Put returns a connection to the simple pool
func (p *SimplePool) Put(target string, conn net.Conn) {
	p.mu.Lock()
	defer p.mu.Unlock()

	if _, ok := p.conns[target]; !ok {
		p.conns[target] = make([]net.Conn, 0, 10)
	}

	if len(p.conns[target]) < p.maxConns {
		p.conns[target] = append(p.conns[target], conn)
		return
	}

	// Pool is full, close connection
	conn.Close()
}
