/**
 * Community Marketplace - Main Entry Point
 * Complete marketplace with collaboration, education, and recommendations
 */

import { EnhancedSecurityHeaders } from '@superinstance/security/enhanced-headers';

import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';

import { marketplaceRouter } from './routes/marketplace';
import { collaborationRouter } from './routes/collaboration';
import { educationRouter } from './routes/education';
import { socialRouter } from './routes/social';
import { recommendationsRouter } from './routes/recommendations';
import { moderationRouter } from './routes/moderation';
import type { Env } from './types';

const app = new Hono<{ Bindings: Env }>();

// Middleware
app.use('*', logger());
app.use('*', cors({
  origin: '*',
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization'],
}));

// Health check
app.get('/', (c) => {
  return c.json({
    name: 'Community Marketplace',
    version: '1.0.0',
    status: 'healthy',
    timestamp: Date.now(),
    environment: c.env.ENVIRONMENT,
  });
});

app.get('/health', (c) => {
  return c.json({ status: 'healthy' });
});

// Mount routers
app.route('/api/marketplace', marketplaceRouter);
app.route('/api/collaboration', collaborationRouter);
app.route('/api/education', educationRouter);
app.route('/api/social', socialRouter);
app.route('/api/recommendations', recommendationsRouter);
app.route('/api/moderation', moderationRouter);

// Error handling
app.onError((err, c) => {
  EnhancedSecurityHeaders.logSecurityEvent({ type: "error", severity: "high", details: { error: 'Error:', err }, request });;
  return c.json({
    success: false,
    error: err.message,
    timestamp: Date.now(),
  }, 500);
});

// 404 handler
app.notFound((c) => {
  return c.json({
    success: false,
    error: 'Not found',
    timestamp: Date.now(),
  }, 404);
});

export default app;
