/**
 * SuperInstance.AI - Simple Backend Server (FIXED)
 *
 * Basic Express server for production deployment
 * Provides health checks and basic API endpoints
 *
 * FIXES:
 * - Updated Redis client to use v4 promise-based API
 * - Added proper connection handling
 * - Added retry logic for Redis
 */

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const redis = require('redis');
const { createServer } = require('http');

const app = express();
const server = createServer(app);

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json());

// Redis client with proper v4 API
const redisClient = redis.createClient({
  socket: {
    host: process.env.REDIS_HOST || 'localhost',
    port: process.env.REDIS_PORT || 6379,
    reconnectStrategy: (retries) => {
      if (retries > 10) {
        console.error('Redis: Too many reconnect attempts, giving up');
        return new Error('Redis reconnection failed');
      }
      return retries * 100; // Exponential backoff
    }
  },
  disableOfflineQueue: true // Don't queue commands when disconnected
});

// Redis connection event handlers
redisClient.on('error', (err) => {
  console.error('Redis Error:', err.message);
});

redisClient.on('connect', () => {
  console.log('✅ Redis connected successfully');
});

redisClient.on('disconnect', () => {
  console.warn('⚠️  Redis disconnected');
});

redisClient.on('reconnecting', () => {
  console.log('🔄 Redis reconnecting...');
});

// Connect to Redis
(async () => {
  try {
    await redisClient.connect();
    console.log('✅ Redis client ready');
  } catch (err) {
    console.error('❌ Failed to connect to Redis:', err.message);
    // Continue running even if Redis fails
  }
})();

// Helper function to check Redis status
async function checkRedis() {
  try {
    if (!redisClient.isOpen) {
      return { status: 'disconnected', error: 'Client is closed' };
    }
    const pingResult = await redisClient.ping();
    return { status: pingResult === 'PONG' ? 'connected' : 'error' };
  } catch (error) {
    return { status: 'error', error: error.message };
  }
}

// Health check endpoint
app.get('/health', async (req, res) => {
  const redisStatus = await checkRedis();
  
  // Determine overall health
  const isHealthy = redisStatus.status === 'connected' || redisStatus.status === 'disconnected';
  const httpStatus = isHealthy ? 200 : 503;

  res.status(httpStatus).json({
    status: isHealthy ? 'ok' : 'degraded',
    service: 'simple-backend',
    timestamp: Date.now(),
    version: '1.0.0',
    checks: {
      redis: redisStatus.status,
      memory: process.memoryUsage(),
      uptime: process.uptime(),
      node: process.version
    }
  });
});

// Basic API endpoint
app.get('/api/info', (req, res) => {
  res.json({
    name: 'SuperInstance.AI Simple Backend',
    version: '1.0.0',
    description: 'Simple Node.js backend for SuperInstance.AI Platform',
    endpoints: {
      health: '/health',
      api: '/api/info',
      counter: '/api/counter'
    },
    timestamp: Date.now()
  });
});

// Simple counter endpoint for testing
app.get('/api/counter', async (req, res) => {
  try {
    if (!redisClient.isOpen) {
      throw new Error('Redis client is not connected');
    }
    const counter = await redisClient.incr('visit_counter');
    res.json({
      count: counter,
      timestamp: Date.now()
    });
  } catch (error) {
    res.status(503).json({
      error: 'Service Unavailable',
      message: 'Redis connection not available',
      timestamp: Date.now()
    });
  }
});

// Redis status endpoint
app.get('/api/status/redis', async (req, res) => {
  const redisStatus = await checkRedis();
  res.json({
    redis: redisStatus,
    config: {
      host: process.env.REDIS_HOST || 'localhost',
      port: process.env.REDIS_PORT || 6379
    },
    timestamp: Date.now()
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    error: 'Internal Server Error',
    message: 'Something went wrong',
    timestamp: Date.now()
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    error: 'Not Found',
    message: `Endpoint ${req.originalUrl} not found`,
    timestamp: Date.now()
  });
});

// Start server
const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 SuperInstance.AI Simple Backend running on port ${PORT}`);
  console.log(`📊 Health check: http://localhost:${PORT}/health`);
  console.log(`📖 API info: http://localhost:${PORT}/api/info`);
  console.log(`📈 Redis status: http://localhost:${PORT}/api/status/redis`);
});

// Graceful shutdown
async function shutdown() {
  console.log('🛑 Shutting down gracefully...');
  
  // Close server
  server.close(() => {
    console.log('✅ HTTP server closed');
  });
  
  // Close Redis connection
  try {
    if (redisClient.isOpen) {
      await redisClient.quit();
      console.log('✅ Redis connection closed');
    }
  } catch (err) {
    console.error('❌ Error closing Redis:', err.message);
  }
  
  setTimeout(() => {
    console.log('✅ Process terminated');
    process.exit(0);
  }, 1000);
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
