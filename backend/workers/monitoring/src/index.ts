import { Hono } from 'hono'
import { serve } from '@hono/node-server'
import { MetricsHandler } from './metrics'
import { TracingHandler } from './tracing'
import { LoggingHandler } from './logging'
import { HealthCheckHandler } from './health'
import { AlertingHandler } from './alerting'

// Initialize monitoring handlers
const metrics = new MetricsHandler()
const tracing = new TracingHandler()
const logging = new LoggingHandler()
const health = new HealthCheckHandler()
const alerting = new AlertingHandler()

// Create Hono app
const app = new Hono()

// Middleware for request tracing
app.use('*', async (c, next) => {
  const traceContext = tracing.startTrace(c.req)
  c.set('traceId', traceContext.traceId)
  c.set('spanId', traceContext.spanId)
  
  // Log request start
  logging.info({
    event: 'request_start',
    method: c.req.method,
    path: c.req.path,
    traceId: traceContext.traceId,
    spanId: traceContext.spanId,
    userAgent: c.req.header('user-agent'),
    ip: c.req.header('x-forwarded-for') || c.req.header('cf-connecting-ip')
  })
  
  await next()
  
  // Log response completion
  logging.info({
    event: 'request_complete',
    method: c.req.method,
    path: c.req.path,
    traceId: traceContext.traceId,
    spanId: traceContext.spanId,
    status: c.res.status,
    responseTime: Date.now() - traceContext.startTime
  })
  
  // Record metrics
  metrics.recordRequest({
    method: c.req.method,
    path: c.req.path,
    status: c.res.status,
    duration: Date.now() - traceContext.startTime,
    traceId: traceContext.traceId
  })
  
  // Check for alerts
  alerting.checkAlerts({
    status: c.res.status,
    path: c.req.path,
    duration: Date.now() - traceContext.startTime,
    traceId: traceContext.traceId
  })
})

// Health check endpoint
app.get('/health', (c) => {
  const healthStatus = health.checkAll()
  
  if (healthStatus.allHealthy) {
    return c.json(healthStatus)
  }
  
  c.status(503)
  return c.json(healthStatus)
})

// Metrics endpoint (Prometheus format)
app.get('/metrics', (c) => {
  const metricsData = metrics.getMetrics()
  return c.text(metricsData)
})

// Metrics endpoint (JSON format)
app.get('/api/v1/metrics', (c) => {
  const metricsData = metrics.getMetricsJSON()
  return c.json(metricsData)
})

// Tracing endpoint
app.get('/api/v1/traces', (c) => {
  const traceId = c.req.query('traceId')
  const traces = tracing.getTraces(traceId)
  return c.json(traces)
})

// Logs endpoint
app.get('/api/v1/logs', (c) => {
  const query = c.req.query()
  const logs = logging.queryLogs(query)
  return c.json(logs)
})

// System metrics endpoint
app.get('/api/v1/system', (c) => {
  const systemMetrics = health.getSystemMetrics()
  return c.json(systemMetrics)
})

// Alert management endpoints
app.get('/api/v1/alerts', (c) => {
  const alerts = alerting.getActiveAlerts()
  return c.json(alerts)
})

app.post('/api/v1/alerts/:id/acknowledge', (c) => {
  const alertId = c.req.param('id')
  const result = alerting.acknowledgeAlert(alertId)
  return c.json(result)
})

app.post('/api/v1/alerts/:id/resolve', (c) => {
  const alertId = c.req.param('id')
  const result = alerting.resolveAlert(alertId)
  return c.json(result)
})

// Custom monitoring endpoints for specific services
app.get('/api/v1/services', (c) => {
  const services = health.getServiceStatus()
  return c.json(services)
})

// Start the server
const port = process.env.PORT ? parseInt(process.env.PORT) : 3000

console.log(`Starting monitoring server on port ${port}`)

serve({
  fetch: app.fetch,
  port
}, (info) => {
  console.log(`📊 Monitoring server running at http://localhost:${info.port}`)
  console.log(`📈 Metrics available at: http://localhost:${info.port}/metrics`)
  console.log(`🏥 Health check at: http://localhost:${info.port}/health`)
  console.log(`🔍 Traces at: http://localhost:${info.port}/api/v1/traces`)
  console.log(`📝 Logs at: http://localhost:${info.port}/api/v1/logs`)
})
