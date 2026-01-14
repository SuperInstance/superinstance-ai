/**
 * SuperInstance.AI - Simple Backend Server
 *
 * Basic Express server for production deployment
 * Provides health checks and basic API endpoints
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

// Redis client
const redisClient = redis.createClient({
  host: process.env.REDIS_HOST || 'localhost',
  port: process.env.REDIS_PORT || 6379
});

redisClient.on('error', (err) => {
  console.error('Redis Error:', err);
});

// Health check endpoint
app.get('/health', async (req, res) => {
  try {
    // Check Redis connection
    const pingResult = await redisClient.ping();

    res.json({
      status: 'ok',
      service: 'simple-backend',
      timestamp: Date.now(),
      version: '1.0.0',
      checks: {
        redis: pingResult === 'PONG' ? 'connected' : 'disconnected',
        memory: process.memoryUsage(),
        uptime: process.uptime()
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      service: 'simple-backend',
      timestamp: Date.now(),
      error: error.message,
      checks: {
        redis: 'failed',
        memory: process.memoryUsage(),
        uptime: process.uptime()
      }
    });
  }
});

// Basic API endpoint
app.get('/api/info', (req, res) => {
  res.json({
    name: 'SuperInstance.AI Simple Backend',
    version: '1.0.0',
    description: 'Simple Node.js backend for SuperInstance.AI Platform',
    endpoints: {
      health: '/health',
      api: '/api/info'
    },
    timestamp: Date.now()
  });
});

// Simple counter endpoint for testing
app.get('/api/counter', async (req, res) => {
  try {
    const counter = await redisClient.incr('visit_counter');
    res.json({
      count: counter,
      timestamp: Date.now()
    });
  } catch (error) {
    res.status(500).json({
      error: 'Failed to increment counter',
      message: error.message,
      timestamp: Date.now()
    });
  }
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
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  server.close(() => {
    console.log('Process terminated');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully');
  server.close(() => {
    console.log('Process terminated');
    process.exit(0);
  });
});