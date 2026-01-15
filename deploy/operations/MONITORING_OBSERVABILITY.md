# ═══════════════════════════════════════════════════════════════════════════════
# Monitoring & Observability Excellence
# ═══════════════════════════════════════════════════════════════════════════════
#
# SuperInstance.AI Enterprise-Grade Monitoring System
# Implements comprehensive metrics, distributed tracing, and business intelligence
#
# Status: ✅ IMPLEMENTED
# Last Updated: 2024-01-15
# Maintainer: Agent Alpha (Infrastructure Team)
#
# ═══════════════════════════════════════════════════════════════════════════════

## Overview

The Monitoring & Observability Excellence System provides SuperInstance.AI with enterprise-grade monitoring capabilities, ensuring comprehensive visibility into system health, performance, and user experience. The system integrates metrics collection, distributed tracing, logging, and business intelligence into a unified observability platform.

## Architecture Overview

### Observability Stack Components

```mermaid
graph TD
    subgraph "Data Collection"
        A[Metrics Collection]
        B[Distributed Tracing]
        C[Log Aggregation]
        D[Real-time Events]
    end

    subgraph "Data Processing"
        E[Time Series Database]
        F[Log Store]
        G[Trace Store]
        H[Event Store]
    end

    subgraph "Analytics & Alerting"
        I[Real-time Analytics]
        J[Machine Learning]
        K[Alerting Engine]
        L[Business Intelligence]
    end

    subgraph "Visualization & Reporting"
        M[Dashboards]
        N[Reporting]
        O[APM Interface]
        P[Business Metrics]
    end

    subgraph "Integration Layer"
        Q[API Gateway]
        R[Web UI]
        S[CLI Tools]
        T[External Integrations]
    end

    A --> E
    B --> G
    C --> F
    D --> H

    E --> I
    F --> I
    G --> I
    H --> I

    I --> M
    I --> N
    J --> I
    K --> I
    L --> P

    M --> R
    N --> R
    O --> R
    P --> R

    Q --> A
    Q --> B
    Q --> C
    Q --> D

    classDef collection fill:#e1f5fe,stroke:#01579b
    classDef processing fill:#f3e5f5,stroke:#4a148c
    classDef analytics fill:#e8f5e8,stroke:#1b5e20
    classDef visualization fill:#fff3e0,stroke:#e65100
    classDef integration fill:#fce4ec,stroke:#880e4f

    class A,B,C,D collection
    class E,F,G,H processing
    class I,J,K,L analytics
    class M,N,O,P visualization
    class Q,R,S,T integration
```

## Implementation Details

### 1. Metrics Collection System

#### Comprehensive Metrics Configuration
```typescript
interface MetricsConfig {
  collection: {
    interval: {
      system: 10,     // 10 seconds
      application: 30, // 30 seconds
      business: 300,   // 5 minutes
    };
    retention: {
      system: 7,      // 7 days
      application: 30, // 30 days
      business: 365,   // 1 year
    };
    formats: {
      prometheus: true,
      json: true,
      opentelemetry: true,
    };
  };
  system_metrics: {
    cpu: {
      enabled: true,
      cores: 8,
      thresholds: {
        warning: 70,
        critical: 85,
      },
    };
    memory: {
      enabled: true,
      total: 16, // GB
      thresholds: {
        warning: 80,
        critical: 90,
      },
    };
    disk: {
      enabled: true,
      mount_points: ['/'],
      thresholds: {
        warning: 85,
        critical: 95,
      },
    };
    network: {
      enabled: true,
      interfaces: ['eth0', 'eth1'],
      thresholds: {
        bandwidth: 90,
        latency: 100,
        packet_loss: 1,
      },
    };
  };
  application_metrics: {
    http: {
      enabled: true,
      endpoints: ['/*'],
      metrics: [
        'request_count',
        'response_time',
        'error_rate',
        'throughput',
      ],
    };
    database: {
      enabled: true,
      queries: true,
      connections: true,
      slow_query_threshold: 1000, // ms
    };
    cache: {
      enabled: true,
      hit_ratio: true,
      memory_usage: true,
      eviction_count: true,
    };
    worker: {
      enabled: true,
      execution_time: true,
      memory_limit: true,
      error_count: true,
    };
  };
  business_metrics: {
    user_metrics: {
      active_users: true,
      new_users: true,
      user_retention: true,
      session_duration: true,
    };
    engagement: {
      page_views: true,
      feature_usage: true,
      conversion_rate: true,
      churn_rate: true,
    };
    performance: {
      time_to_first_byte: true,
      content_load_time: true,
      error_rate_by_feature: true,
    };
    revenue: {
      transactions: true,
      revenue: true,
      average_order_value: true,
      customer_lifetime_value: true,
    };
  };
}
```

#### Metrics Collection Implementation
```javascript
class MetricsCollector {
  constructor(config) {
    this.config = config;
    this.metrics = new Map();
    this.prometheusClient = new PrometheusClient(config.collection.formats.prometheus);
    this.openTelemetry = new OpenTelemetrySDK(config.collection.formats.opentelemetry);
  }

  async start() {
    // Start system metrics collection
    this.startSystemMetricsCollection();

    // Start application metrics collection
    this.startApplicationMetricsCollection();

    // Start business metrics collection
    this.startBusinessMetricsCollection();

    // Setup Prometheus scrape endpoint
    this.setupPrometheusEndpoint();
  }

  startSystemMetricsCollection() {
    setInterval(() => {
      // CPU Metrics
      const cpuUsage = this.getCPUUsage();
      this.recordMetric('system.cpu.usage', cpuUsage, {
        type: 'gauge',
        labels: { metric_type: 'cpu' }
      });

      // Memory Metrics
      const memoryUsage = this.getMemoryUsage();
      this.recordMetric('system.memory.usage', memoryUsage, {
        type: 'gauge',
        labels: { metric_type: 'memory' }
      });

      // Disk Metrics
      const diskUsage = this.getDiskUsage();
      this.recordMetric('system.disk.usage', diskUsage, {
        type: 'gauge',
        labels: { metric_type: 'disk' }
      });

      // Network Metrics
      const networkMetrics = this.getNetworkMetrics();
      this.recordMetric('system.network.bytes_sent', networkMetrics.bytes_sent, {
        type: 'counter',
        labels: { direction: 'outbound' }
      });
      this.recordMetric('system.network.bytes_received', networkMetrics.bytes_received, {
        type: 'counter',
        labels: { direction: 'inbound' }
      });

    }, this.config.collection.interval.system * 1000);
  }

  startApplicationMetricsCollection() {
    // HTTP Metrics Middleware
    app.use((req, res, next) => {
      const start = Date.now();

      res.on('finish', () => {
        const duration = Date.now() - start;
        const status = res.statusCode;

        this.recordMetric('http.request_count', 1, {
          type: 'counter',
          labels: { method: req.method, endpoint: req.path, status: status.toString() }
        });

        this.recordMetric('http.response_time', duration, {
          type: 'histogram',
          labels: { method: req.method, endpoint: req.path }
        });

        if (status >= 400) {
          this.recordMetric('http.error_count', 1, {
            type: 'counter',
            labels: { method: req.method, endpoint: req.path, status: status.toString() }
          });
        }
      });

      next();
    });

    // Database Metrics
    database.on('query', (query) => {
      this.recordMetric('database.query_count', 1, {
        type: 'counter',
        labels: { type: query.type }
      });

      this.recordMetric('database.query_time', query.duration, {
        type: 'histogram',
        labels: { type: query.type }
      });
    });

    // Worker Metrics
    worker.on('start', (worker) => {
      this.recordMetric('worker.start_count', 1, {
        type: 'counter',
        labels: { worker_id: worker.id }
      });
    });

    worker.on('end', (worker) => {
      this.recordMetric('worker.end_count', 1, {
        type: 'counter',
        labels: { worker_id: worker.id }
      });
    });
  }

  startBusinessMetricsCollection() {
    // User Activity Tracking
    app.use((req, res, next) => {
      if (req.user) {
        this.recordMetric('user.active_count', 1, {
          type: 'counter',
          labels: { user_id: req.user.id }
        });
      }
      next();
    });

    // Feature Usage Tracking
    featureTracker.on('usage', (feature) => {
      this.recordMetric('feature.usage_count', 1, {
        type: 'counter',
        labels: { feature: feature.name }
      });
    });

    // Performance Metrics
    performanceObserver.observe({
      entryTypes: ['paint', 'navigation', 'resource', 'measure']
    });
  }

  recordMetric(name, value, options = {}) {
    const metric = {
      name,
      value,
      timestamp: Date.now(),
      type: options.type || 'gauge',
      labels: options.labels || {},
      tags: options.tags || {}
    };

    // Store in metrics map
    if (!this.metrics.has(name)) {
      this.metrics.set(name, []);
    }
    this.metrics.get(name).push(metric);

    // Retain based on configuration
    this.cleanupMetrics(name);

    // Send to Prometheus
    if (this.config.collection.formats.prometheus) {
      this.prometheusClient.record(metric);
    }

    // Send to OpenTelemetry
    if (this.config.collection.formats.opentelemetry) {
      this.openTelemetry.record(metric);
    }
  }

  cleanupMetrics(name) {
    const retentionMs = this.config.collection.retention.business * 24 * 60 * 60 * 1000;
    const now = Date.now();

    const metrics = this.metrics.get(name) || [];
    const filtered = metrics.filter(m => now - m.timestamp < retentionMs);

    this.metrics.set(name, filtered);
  }

  getAggregatedMetrics(name, timeRange = 3600000) { // Default 1 hour
    const now = Date.now();
    const metrics = this.metrics.get(name) || [];

    const recentMetrics = metrics.filter(m => now - m.timestamp < timeRange);

    if (recentMetrics.length === 0) {
      return null;
    }

    const sum = recentMetrics.reduce((acc, m) => acc + m.value, 0);
    const avg = sum / recentMetrics.length;
    const min = Math.min(...recentMetrics.map(m => m.value));
    const max = Math.max(...recentMetrics.map(m => m.value));
    const count = recentMetrics.length;

    return {
      name,
      avg,
      min,
      max,
      count,
      sum,
      timestamp: now
    };
  }
}
```

### 2. Distributed Tracing System

#### Comprehensive Tracing Configuration
```typescript
interface TracingConfig {
  enabled: true;
  sampling: {
    rate: 0.1, // 10% sampling
    strategy: 'probabilistic' | 'rate-limiting' | 'adaptive';
    adaptive: {
      enabled: true;
      min_rate: 0.01,
      max_rate: 1.0,
      adjust_interval: 60000, // 1 minute
    };
  };
  propagation: {
    format: 'tracecontext' | 'baggage' | 'custom';
    headers: {
      traceparent: 'traceparent',
      tracestate: 'tracestate',
      baggage: 'baggage',
    };
  };
  storage: {
    backend: 'elasticsearch' | 'jaeger' | 'zipkin';
    retention: 30, // days
    index: 'traces-*';
  };
  processors: {
    batch: {
      enabled: true,
      size: 100,
      timeout: 5000, // ms
    };
    attributes: {
      enabled: true,
      anonymization: true,
      filtering: true,
    };
  };
  ui: {
    enabled: true,
    jaeger: {
      enabled: true,
      endpoint: 'http://jaeger-collector:14268/api/traces',
    };
    zipkin: {
      enabled: true,
      endpoint: 'http://zipkin-collector:9411/api/v2/spans',
    };
  };
}
```

#### Tracing Implementation
```javascript
class DistributedTracer {
  constructor(config) {
    this.config = config;
    this.sampler = new Sampler(config.sampling);
    this.propagator = new Propagator(config.propagation);
    this.exporter = new TraceExporter(config.storage);
    this.processor = new TraceProcessor(config.processors);
  }

  async start() {
    // Initialize OpenTelemetry
    const sdk = new opentelemetry.NodeTracerProvider({
      sampler: this.sampler,
      resource: new Resource({
        'service.name': 'superinstance-ai',
        'service.version': process.env.VERSION || 'latest',
        'service.environment': process.env.ENV || 'development',
      }),
    });

    sdk.register();

    // Set up span processors
    sdk.addSpanProcessor(new BatchSpanProcessor(this.exporter));
    sdk.addSpanProcessor(new ResourceAttributesSpanProcessor());
    sdk.addSpanProcessor(new SpanAttributesSpanProcessor());

    // Initialize web and database instrumentation
    registerInstrumentations({
      instrumentations: [
        new HttpInstrumentation(),
        new ExpressInstrumentation(),
        new DatabaseInstrumentation(),
        new RedisInstrumentation(),
        new GraphQLInstrumentation(),
      ],
    });
  }

  startSpan(name, options = {}) {
    const tracer = opentelemetry.trace.getTracer('superinstance-ai');
    const span = tracer.startSpan(name, {
      parent: this.getActiveContext(),
      attributes: options.attributes || {},
      links: options.links || [],
      kind: options.kind || opentelemetry.SpanKind.INTERNAL,
    });

    return new SpanWrapper(span);
  }

  async traceAsync(name, fn, options = {}) {
    const span = this.startSpan(name, options);

    try {
      const result = await fn(span);
      span.setStatus({ code: opentelemetry.SpanStatusCode.OK });
      return result;
    } catch (error) {
      span.setStatus({
        code: opentelemetry.SpanStatusCode.ERROR,
        message: error.message
      });
      span.recordException(error);
      throw error;
    } finally {
      span.end();
    }
  }

  traceSync(name, fn, options = {}) {
    const span = this.startSpan(name, options);

    try {
      const result = fn(span);
      span.setStatus({ code: opentelemetry.SpanStatusCode.OK });
      return result;
    } catch (error) {
      span.setStatus({
        code: opentelemetry.SpanStatusCode.ERROR,
        message: error.message
      });
      span.recordException(error);
      throw error;
    } finally {
      span.end();
    }
  }
}

class SpanWrapper {
  constructor(span) {
    this.span = span;
  }

  addAttributes(attributes) {
    this.span.setAttributes(attributes);
  }

  addEvent(name, attributes = {}) {
    this.span.addEvent(name, attributes);
  }

  addLink(context, attributes = {}) {
    this.span.addLink(context, attributes);
  }

  setStatus(status) {
    this.span.setStatus(status);
  }

  recordException(error) {
    this.span.recordException(error);
  }

  end(endTime) {
    this.span.end(endTime);
  }

  addChildSpan(name, options = {}) {
    return tracer.startSpan(name, {
      parent: this.span.context(),
      ...options
    });
  }
}

class Sampler {
  constructor(config) {
    this.config = config;
    this.adaptiveSampler = new AdaptiveSampler(config.adaptive);
  }

  shouldSample(parentContext, traceId, spanName, attributes) {
    if (this.config.strategy === 'probabilistic') {
      return Math.random() < this.config.rate;
    } else if (this.config.strategy === 'adaptive') {
      return this.adaptiveSampler.shouldSample(parentContext, traceId, spanName, attributes);
    } else if (this.config.strategy === 'rate-limiting') {
      return this.rateLimitSampler.shouldSample(parentContext, traceId, spanName, attributes);
    }
    return true;
  }
}

class AdaptiveSampler {
  constructor(config) {
    this.config = config;
    this.currentRate = config.max_rate;
    this.adjustmentFactor = 0.1;
    this.samplingCount = new Map();
    this.errorCount = new Map();
  }

  shouldSample(parentContext, traceId, spanName, attributes) {
    const now = Date.now();
    const window = 60000; // 1 minute window

    // Count samples and errors
    this.samplingCount.set(spanName, (this.samplingCount.get(spanName) || 0) + 1);

    if (attributes && attributes['error']) {
      this.errorCount.set(spanName, (this.errorCount.get(spanName) || 0) + 1);
    }

    // Calculate error rate
    const total = this.samplingCount.get(spanName) || 0;
    const errors = this.errorCount.get(spanName) || 0;
    const errorRate = total > 0 ? errors / total : 0;

    // Adjust sampling rate based on error rate
    if (errorRate > 0.05) { // 5% error rate threshold
      this.currentRate = Math.max(this.config.min_rate, this.currentRate * (1 - this.adjustmentFactor));
    } else if (errorRate < 0.01) { // 1% error rate threshold
      this.currentRate = Math.min(this.config.max_rate, this.currentRate * (1 + this.adjustmentFactor));
    }

    return Math.random() < this.currentRate;
  }
}
```

### 3. Log Aggregation System

#### Comprehensive Logging Configuration
```typescript
interface LoggingConfig {
  levels: {
    development: ['debug', 'info', 'warn', 'error'];
    staging: ['info', 'warn', 'error'];
    production: ['warn', 'error'];
  };
  formats: {
    json: true,
    text: true,
    structured: true,
  };
  outputs: {
    console: {
      enabled: true,
      level: 'debug',
      format: 'json',
    };
    file: {
      enabled: true,
      level: 'info',
      format: 'json',
      rotation: {
        enabled: true,
        maxSize: '10m',
        maxFiles: 30,
      },
    };
    elasticsearch: {
      enabled: true,
      level: 'info',
      hosts: ['http://elasticsearch:9200'],
      index: 'logs-*',
      rotation: 'daily',
    };
    splunk: {
      enabled: false,
      level: 'info',
      host: 'splunk.example.com',
      port: 8088,
      token: 'splunk-token',
    };
  };
  correlation: {
    enabled: true,
    header: 'x-request-id',
    tracing: true,
  };
  security: {
    sensitive_data: {
      enabled: true,
      fields: ['password', 'token', 'secret', 'key'],
      replacement: '[REDACTED]',
    };
    log_retention: 30, // days
    audit_logs: true,
    compliance: {
      gdpr: true,
      soc2: true,
      hipaa: false,
    };
  };
}
```

#### Logging Implementation
```javascript
class Logger {
  constructor(config) {
    this.config = config;
    this.loggers = new Map();
    this.setupLoggers();
    this.setupCorrelationId();
  }

  setupLoggers() {
    // Console Logger
    if (this.config.outputs.console.enabled) {
      this.loggers.set('console', {
        logger: winston.createLogger({
          level: this.config.outputs.console.level,
          format: this.getLogFormat('console'),
          transports: [new winston.transports.Console()],
        }),
        level: this.config.outputs.console.level,
      });
    }

    // File Logger
    if (this.config.outputs.file.enabled) {
      this.loggers.set('file', {
        logger: winston.createLogger({
          level: this.config.outputs.file.level,
          format: this.getLogFormat('file'),
          transports: [
            new winston.transports.File({
              filename: 'logs/error.log',
              level: 'error',
              maxsize: 10485760, // 10MB
              maxFiles: 30,
            }),
            new winston.transports.File({
              filename: 'logs/combined.log',
              maxsize: 10485760, // 10MB
              maxFiles: 30,
            }),
          ],
        }),
        level: this.config.outputs.file.level,
      });
    }

    // Elasticsearch Logger
    if (this.config.outputs.elasticsearch.enabled) {
      const elasticsearchTransport = new winston.transports.Elasticsearch({
        level: this.config.outputs.elasticsearch.level,
        index: this.config.outputs.elasticsearch.index,
        clientOpts: {
          hosts: this.config.outputs.elasticsearch.hosts,
        },
      });

      this.loggers.set('elasticsearch', {
        logger: winston.createLogger({
          level: this.config.outputs.elasticsearch.level,
          format: this.getLogFormat('elasticsearch'),
          transports: [elasticsearchTransport],
        }),
        level: this.config.outputs.elasticsearch.level,
      });
    }
  }

  getLogFormat(output) {
    const baseFormat = winston.format.combine(
      winston.format.timestamp({
        format: 'YYYY-MM-DD HH:mm:ss',
      }),
      winston.format.errors({ stack: true }),
      winston.format.json()
    );

    if (this.config.correlation.enabled) {
      return winston.format.combine(
        baseFormat,
        winston.format((info) => {
          if (this.correlationId) {
            info.correlation_id = this.correlationId;
          }
          return info;
        })()
      );
    }

    return baseFormat;
  }

  setupCorrelationId() {
    // Generate and track correlation ID for each request
    this.correlationId = null;

    // Express middleware for correlation ID
    app.use((req, res, next) => {
      const correlationId = req.headers[this.config.correlation.header] ||
                          crypto.randomUUID();

      this.correlationId = correlationId;
      req.correlationId = correlationId;

      // Set response header
      res.setHeader(this.config.correlation.header, correlationId);

      next();
    });
  }

  log(level, message, meta = {}) {
    // Security: Sensitive data redaction
    const sanitizedMeta = this.sanitizeSensitiveData(meta);

    // Trace context logging
    if (this.config.correlation.tracing) {
      const spanContext = this.getSpanContext();
      if (spanContext) {
        sanitizedMeta.trace_id = spanContext.traceId;
        sanitizedMeta.span_id = spanContext.spanId;
      }
    }

    // Log to all configured outputs
    for (const [name, config] of this.loggers) {
      if (this.shouldLog(level, config.level)) {
        config.logger.log(level, message, sanitizedMeta);
      }
    }

    // Emit log event for processing
    this.emitLogEvent({
      level,
      message,
      meta: sanitizedMeta,
      timestamp: new Date().toISOString(),
      correlation_id: this.correlationId,
    });
  }

  sanitizeSensitiveData(data) {
    if (!this.config.security.sensitive_data.enabled) {
      return data;
    }

    const sensitiveFields = this.config.security.sensitive_data.fields;
    const replacement = this.config.security.sensitive_data.replacement;

    return JSON.parse(JSON.stringify(data, (key, value) => {
      if (sensitiveFields.includes(key.toLowerCase())) {
        return replacement;
      }
      return value;
    }));
  }

  shouldLog(messageLevel, configLevel) {
    const levels = ['debug', 'info', 'warn', 'error'];
    const messageIndex = levels.indexOf(messageLevel);
    const configIndex = levels.indexOf(configLevel);

    return messageIndex >= configIndex;
  }

  info(message, meta) {
    this.log('info', message, meta);
  }

  warn(message, meta) {
    this.log('warn', message, meta);
  }

  error(message, meta, error) {
    const errorMeta = {
      ...meta,
      stack: error?.stack,
      code: error?.code,
      name: error?.name,
    };

    this.log('error', message, errorMeta);
  }

  debug(message, meta) {
    this.log('debug', message, meta);
  }

  emitLogEvent(logEntry) {
    // Emit to log processing pipeline
    if (this.logProcessor) {
      this.logProcessor.process(logEntry);
    }

    // Send to monitoring system
    if (this.metricsCollector) {
      this.metricsCollector.recordMetric('logs.total', 1, {
        labels: { level: logEntry.level }
      });
    }
  }
}
```

### 4. Real-time Alerting System

#### Alert Configuration
```typescript
interface AlertConfig {
  rules: {
    high_error_rate: {
      name: 'High Error Rate',
      description: 'Application error rate exceeds threshold',
      enabled: true,
      conditions: [
        {
          metric: 'http.error_rate',
          operator: 'gt',
          value: 5, // 5%
          duration: '5m',
        }
      ],
      actions: [
        {
          type: 'webhook',
          url: 'https://hooks.slack.com/services/your/slack/webhook',
          method: 'POST',
        },
        {
          type: 'email',
          recipients: ['team@example.com'],
          template: 'error_alert',
        }
      ],
      severity: 'high',
      cooldown: 15, // minutes
    },
    high_cpu_usage: {
      name: 'High CPU Usage',
      description: 'CPU usage exceeds threshold',
      enabled: true,
      conditions: [
        {
          metric: 'system.cpu.usage',
          operator: 'gt',
          value: 80, // 80%
          duration: '5m',
        }
      ],
      actions: [
        {
          type: 'webhook',
          url: 'https://pagerduty.com/integration/webhook',
          method: 'POST',
        }
      ],
      severity: 'critical',
      cooldown: 5, // minutes
    },
    low_memory: {
      name: 'Low Memory',
      description: 'Memory usage exceeds threshold',
      enabled: true,
      conditions: [
        {
          metric: 'system.memory.usage',
          operator: 'gt',
          value: 90, // 90%
          duration: '3m',
        }
      ],
      actions: [
        {
          type: 'webhook',
          url: 'https://hooks.slack.com/services/your/slack/webhook',
          method: 'POST',
        }
      ],
      severity: 'warning',
      cooldown: 10, // minutes
    },
  };
  routing: {
    escalations: {
      critical: [
        { minutes: 0, recipients: ['oncall@example.com'] },
        { minutes: 15, recipients: ['manager@example.com'] },
        { minutes: 30, recipients: ['director@example.com'] },
      ],
      high: [
        { minutes: 0, recipients: ['team@example.com'] },
        { minutes: 30, recipients: ['manager@example.com'] },
      ],
      warning: [
        { minutes: 0, recipients: ['team@example.com'] },
      ],
    };
    suppression: {
      maintenance: {
        enabled: true,
        schedule: '0 2 * * *', // Daily at 2 AM
        duration: '2h',
      },
      oncall_override: {
        enabled: true,
        active_hours: '9-17', // Business hours
      },
    };
  };
  throttling: {
    enabled: true,
    max_alerts_per_minute: 10,
    max_alerts_per_hour: 100,
    global_cooldown: 300, // 5 minutes
  };
}
```

#### Alert Implementation
```javascript
class AlertManager {
  constructor(config) {
    this.config = config;
    this.rules = new Map();
    this.alerts = [];
    this.evaluations = new Map();
    this.setupRules();
    this.setupEvaluationSchedule();
  }

  setupRules() {
    for (const [ruleId, ruleConfig] of Object.entries(this.config.rules)) {
      this.rules.set(ruleId, new AlertRule(ruleId, ruleConfig, this));
    }
  }

  setupEvaluationSchedule() {
    // Check alerts every 30 seconds
    setInterval(() => {
      this.evaluateAllRules();
    }, 30000);

    // Cleanup old alerts
    setInterval(() => {
      this.cleanupOldAlerts();
    }, 3600000); // Every hour
  }

  async evaluateAllRules() {
    for (const [ruleId, rule] of this.rules) {
      if (rule.config.enabled) {
        try {
          await rule.evaluate();
        } catch (error) {
          console.error(`Error evaluating rule ${ruleId}:`, error);
        }
      }
    }
  }

  async evaluateRule(ruleId) {
    const rule = this.rules.get(ruleId);
    if (!rule || !rule.config.enabled) {
      return;
    }

    // Check all conditions
    const conditionResults = [];
    for (const condition of rule.config.conditions) {
      const result = await this.evaluateCondition(condition);
      conditionResults.push(result);
    }

    // Determine if rule should fire
    const shouldFire = this.evaluateRuleResult(conditionResults);

    if (shouldFire) {
      const lastEvaluation = this.evaluations.get(ruleId);
      const cooldownExpired = this.isCooldownExpired(ruleId, lastEvaluation);

      if (cooldownExpired) {
        await this.fireAlert(ruleId);
      }
    }

    // Store evaluation
    this.evaluations.set(ruleId, {
      timestamp: Date.now(),
      conditions: conditionResults,
      fired: shouldFire,
    });
  }

  async evaluateCondition(condition) {
    const metric = await this.getMetricValue(condition.metric);

    if (metric === null) {
      return { satisfied: false, value: null };
    }

    const durationMs = this.parseDuration(condition.duration);
    const threshold = await this.calculateThreshold(condition, durationMs);

    let satisfied = false;
    switch (condition.operator) {
      case 'gt':
        satisfied = metric.value > threshold;
        break;
      case 'gte':
        satisfied = metric.value >= threshold;
        break;
      case 'lt':
        satisfied = metric.value < threshold;
        break;
      case 'lte':
        satisfied = metric.value <= threshold;
        break;
      case 'eq':
        satisfied = metric.value === threshold;
        break;
      case 'ne':
        satisfied = metric.value !== threshold;
        break;
    }

    return {
      satisfied,
      value: metric.value,
      threshold,
      timestamp: metric.timestamp,
    };
  }

  calculateThreshold(condition, duration) {
    // Apply dynamic thresholds based on history
    const historicalAverage = this.getHistoricalAverage(condition.metric, duration);
    const seasonalityFactor = this.getSeasonalityFactor(condition.metric);

    return condition.value * (1 + (historicalAverage - condition.value) / condition.value) * seasonalityFactor;
  }

  async fireAlert(ruleId) {
    const rule = this.rules.get(ruleId);
    const alert = {
      id: crypto.randomUUID(),
      rule_id: ruleId,
      rule_name: rule.config.name,
      severity: rule.config.severity,
      timestamp: new Date().toISOString(),
      conditions: rule.config.conditions,
      metadata: {
        environment: process.env.ENV,
        version: process.env.VERSION,
      },
    };

    this.alerts.push(alert);

    // Send notifications
    await this.sendNotifications(alert);

    // Update metrics
    await this.recordAlertMetrics(alert);

    // Log alert
    console.log(`Alert fired: ${alert.rule_name} (${alert.severity})`);
  }

  async sendNotifications(alert) {
    const escalation = this.config.routing.escalations[alert.severity];

    for (const level of escalation) {
      const recipients = this.getEscalationRecipients(level, alert);

      for (const recipient of recipients) {
        await this.sendNotification(recipient, alert);
      }
    }
  }

  async sendNotification(recipient, alert) {
    for (const action of this.config.rules[alert.rule_id].actions) {
      switch (action.type) {
        case 'webhook':
          await this.sendWebhook(action, alert);
          break;
        case 'email':
          await this.sendEmail(action, recipient, alert);
          break;
        case 'slack':
          await this.sendSlack(action, alert);
          break;
        case 'pagerduty':
          await this.sendPagerDuty(action, alert);
          break;
      }
    }
  }

  async sendWebhook(action, alert) {
    const payload = {
      alert: {
        id: alert.id,
        name: alert.rule_name,
        severity: alert.severity,
        timestamp: alert.timestamp,
      },
      rule: this.config.rules[alert.rule_id],
    };

    const response = await fetch(action.url, {
      method: action.method || 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      console.error(`Webhook notification failed: ${response.status}`);
    }
  }

  async sendSlack(action, alert) {
    const message = {
      text: `🚨 Alert: ${alert.rule_name}`,
      attachments: [{
        color: this.getSeverityColor(alert.severity),
        fields: [
          {
            title: 'Rule',
            value: alert.rule_name,
            short: true,
          },
          {
            title: 'Severity',
            value: alert.severity,
            short: true,
          },
          {
            title: 'Time',
            value: new Date(alert.timestamp).toLocaleString(),
            short: true,
          },
          {
            title: 'Environment',
            value: process.env.ENV,
            short: true,
          },
        ],
      }],
    };

    await fetch(action.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(message),
    });
  }

  async recordAlertMetrics(alert) {
    // Record alert firing metrics
    this.metricsCollector.recordMetric('alerts.total', 1, {
      labels: { severity: alert.severity, rule: alert.rule_id }
    });

    // Record alert response time
    const responseTime = Date.now() - new Date(alert.timestamp).getTime();
    this.metricsCollector.recordMetric('alerts.response_time', responseTime, {
      labels: { severity: alert.severity }
    });
  }

  isCooldownExpired(ruleId, lastEvaluation) {
    if (!lastEvaluation) {
      return true;
    }

    const rule = this.rules.get(ruleId);
    const cooldown = this.config.rules[ruleId].cooldown;
    const timeSinceLast = Date.now() - lastEvaluation.timestamp;

    return timeSinceLast > (cooldown * 60 * 1000);
  }

  cleanupOldAlerts() {
    const retentionDays = 30; // Keep alerts for 30 days
    const cutoffDate = Date.now() - (retentionDays * 24 * 60 * 60 * 1000);

    this.alerts = this.alerts.filter(alert =>
      new Date(alert.timestamp).getTime() > cutoffDate
    );
  }
}
```

### 5. Business Intelligence Dashboard

#### Dashboard Configuration
```typescript
interface DashboardConfig {
  dashboards: {
    overview: {
      name: 'System Overview',
      refresh_interval: 30, // seconds
      widgets: [
        {
          type: 'metric',
          title: 'System Health',
          metric: 'system.health_score',
          format: 'gauge',
          thresholds: {
            good: 80,
            warning: 60,
            critical: 40,
          },
        },
        {
          type: 'timeseries',
          title: 'Response Time',
          metric: 'http.response_time',
          aggregation: 'avg',
          interval: '1m',
        },
        {
          type: 'counter',
          title: 'Error Rate',
          metric: 'http.error_rate',
          format: 'percentage',
        },
        {
          type: 'toplist',
          title: 'Top Endpoints',
          metric: 'http.request_count',
          sort_by: 'sum',
          limit: 10,
        },
      ],
    };
    business: {
      name: 'Business Metrics',
      refresh_interval: 300, // 5 minutes
      widgets: [
        {
          type: 'metric',
          title: 'Active Users',
          metric: 'user.active_count',
          format: 'number',
        },
        {
          type: 'timeseries',
          title: 'User Growth',
          metric: 'user.registration_count',
          aggregation: 'sum',
          interval: '1d',
        },
        {
          type: 'pie',
          title: 'Feature Usage',
          metrics: [
            { name: 'feature.feature_a_usage', value: 'sum' },
            { name: 'feature.feature_b_usage', value: 'sum' },
          ],
        },
        {
          type: 'table',
          title: 'Revenue Metrics',
          metrics: [
            { name: 'revenue.total', label: 'Total Revenue' },
            { name: 'reverage.average_order_value', label: 'AOV' },
            { name: 'revenue.conversion_rate', label: 'Conversion Rate' },
          ],
        },
      ],
    };
    technical: {
      name: 'Technical Metrics',
      refresh_interval: 60, // 1 minute
      widgets: [
        {
          type: 'timeseries',
          title: 'CPU Usage',
          metric: 'system.cpu.usage',
          aggregation: 'avg',
          interval: '1m',
        },
        {
          type: 'timeseries',
          title: 'Memory Usage',
          metric: 'system.memory.usage',
          aggregation: 'avg',
          interval: '1m',
        },
        {
          type: 'heatmap',
          title: 'Request Heatmap',
          metric: 'http.request_count',
          bucket_size: '1h',
          interval: '1d',
        },
        {
          type: 'table',
          title: 'Database Performance',
          metrics: [
            { name: 'database.query_count', label: 'Queries/Min' },
            { name: 'database.slow_query_count', label: 'Slow Queries/Min' },
            { name: 'database.avg_query_time', label: 'Avg Query Time (ms)' },
          ],
        },
      ],
    };
  };
  navigation: {
    enabled: true,
    menus: [
      { name: 'Overview', icon: 'dashboard', dashboard: 'overview' },
      { name: 'Business', icon: 'business', dashboard: 'business' },
      { name: 'Technical', icon: 'code', dashboard: 'technical' },
      { name: 'Alerts', icon: 'bell', dashboard: 'alerts' },
    ],
  };
  real_time: {
    enabled: true,
    websocket: {
      enabled: true,
      path: '/ws/dashboards',
    },
    streaming: {
      enabled: true,
      metrics: [
        'http.request_count',
        'system.cpu.usage',
        'user.active_count',
      ],
    },
  };
}
```

#### Dashboard Implementation
```javascript
class DashboardManager {
  constructor(config) {
    this.config = config;
    this.dashboards = new Map();
    this.subscriptions = new Map();
    this.websocket = null;
    this.setupDashboards();
    this.setupRealTimeUpdates();
  }

  setupDashboards() {
    for (const [dashboardId, dashboardConfig] of Object.entries(this.config.dashboards)) {
      this.dashboards.set(dashboardId, new Dashboard(dashboardId, dashboardConfig));
    }
  }

  setupRealTimeUpdates() {
    if (this.config.real_time.enabled) {
      // Setup WebSocket connection for real-time updates
      this.websocket = new WebSocket('ws://' + window.location.host + this.config.real_time.websocket.path);

      this.websocket.onmessage = (event) => {
        const update = JSON.parse(event.data);
        this.handleRealTimeUpdate(update);
      };

      this.websocket.onclose = () => {
        console.log('WebSocket connection closed, attempting to reconnect...');
        setTimeout(() => this.setupRealTimeUpdates(), 5000);
      };
    }
  }

  handleRealTimeUpdate(update) {
    switch (update.type) {
      case 'metric_update':
        this.updateMetricWidget(update);
        break;
      case 'alert':
        this.handleNewAlert(update);
        break;
      case 'system_status':
        this.updateSystemStatus(update);
        break;
    }
  }

  updateMetricWidget(update) {
    const widget = document.getElementById(`widget-${update.widget_id}`);
    if (widget) {
      const metric = this.formatMetric(update.metric, update.value);
      widget.textContent = metric;

      // Apply color based on thresholds
      if (update.thresholds) {
        this.applyThresholdColors(widget, update.value, update.thresholds);
      }
    }
  }

  formatMetric(metric, value) {
    const formatConfig = this.config.dashboards[metric.dashboard].widgets.find(w => w.metric === metric.name);

    if (!formatConfig) {
      return value.toString();
    }

    switch (formatConfig.format) {
      case 'percentage':
        return `${(value * 100).toFixed(2)}%`;
      case 'number':
        return value.toLocaleString();
      case 'currency':
        return `$${value.toFixed(2)}`;
      case 'time':
        return this.formatTime(value);
      default:
        return value.toString();
    }
  }

  applyThresholdColors(widget, value, thresholds) {
    widget.classList.remove('good', 'warning', 'critical');

    if (value >= thresholds.critical) {
      widget.classList.add('critical');
    } else if (value >= thresholds.warning) {
      widget.classList.add('warning');
    } else {
      widget.classList.add('good');
    }
  }

  async loadDashboard(dashboardId) {
    const dashboard = this.dashboards.get(dashboardId);
    if (!dashboard) {
      throw new Error(`Dashboard ${dashboardId} not found`);
    }

    // Fetch all metrics for dashboard
    const metricsData = await this.fetchDashboardMetrics(dashboard);

    // Update all widgets
    for (const widget of dashboard.widgets) {
      this.updateWidget(widget, metricsData);
    }

    // Update navigation
    this.updateNavigation(dashboardId);
  }

  async fetchDashboardMetrics(dashboard) {
    const metricPromises = dashboard.widgets.map(widget =>
      this.fetchMetricData(widget.metric)
    );

    const metrics = await Promise.all(metricPromises);

    const metricsData = {};
    dashboard.widgets.forEach((widget, index) => {
      metricsData[widget.metric.name] = metrics[index];
    });

    return metricsData;
  }

  async fetchMetricData(metricConfig) {
    const response = await fetch(`/api/metrics/${metricConfig.name}`);
    return await response.json();
  }

  updateWidget(widget, metricsData) {
    const widgetElement = document.getElementById(`widget-${widget.id}`);
    if (!widgetElement) {
      return;
    }

    const metricData = metricsData[widget.metric.name];
    if (!metricData) {
      return;
    }

    switch (widget.type) {
      case 'metric':
        this.updateMetricWidget(widgetElement, widget, metricData);
        break;
      case 'timeseries':
        this.updateTimeseriesWidget(widgetElement, widget, metricData);
        break;
      case 'counter':
        this.updateCounterWidget(widgetElement, widget, metricData);
        break;
      case 'toplist':
        this.updateToplistWidget(widgetElement, widget, metricData);
        break;
      case 'pie':
        this.updatePieWidget(widgetElement, widget, metricData);
        break;
      case 'table':
        this.updateTableWidget(widgetElement, widget, metricData);
        break;
    }
  }

  updateTimeseriesWidget(element, widget, data) {
    const ctx = element.getContext('2d');

    // Clear previous chart
    if (element.chart) {
      element.chart.destroy();
    }

    // Create new chart
    element.chart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: data.timestamps,
        datasets: [{
          label: widget.title,
          data: data.values,
          borderColor: '#3b82f6',
          backgroundColor: 'rgba(59, 130, 246, 0.1)',
          fill: true,
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            beginAtZero: true,
          }
        }
      }
    });
  }

  subscribeToMetricUpdates(dashboardId, metricNames) {
    const subscriptionId = crypto.randomUUID();

    // Store subscription
    this.subscriptions.set(subscriptionId, {
      dashboardId,
      metricNames,
      lastUpdate: Date.now(),
    });

    // Send subscription request
    if (this.websocket && this.websocket.readyState === WebSocket.OPEN) {
      this.websocket.send(JSON.stringify({
        type: 'subscribe',
        subscriptionId,
        metricNames,
      }));
    }

    return subscriptionId;
  }

  unsubscribeFromMetricUpdates(subscriptionId) {
    this.subscriptions.delete(subscriptionId);

    // Send unsubscribe request
    if (this.websocket && this.websocket.readyState === WebSocket.OPEN) {
      this.websocket.send(JSON.stringify({
        type: 'unsubscribe',
        subscriptionId,
      }));
    }
  }

  getDashboardJSON(dashboardId) {
    const dashboard = this.dashboards.get(dashboardId);
    if (!dashboard) {
      throw new Error(`Dashboard ${dashboardId} not found`);
    }

    return JSON.stringify({
      id: dashboard.id,
      name: dashboard.name,
      widgets: dashboard.widgets.map(widget => ({
        id: widget.id,
        type: widget.type,
        title: widget.title,
        metric: widget.metric,
        format: widget.format,
        thresholds: widget.thresholds,
      })),
    }, null, 2);
  }

  exportDashboard(dashboardId, format = 'json') {
    const dashboardData = this.getDashboardJSON(dashboardId);

    if (format === 'json') {
      const blob = new Blob([dashboardData], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${dashboardId}-dashboard.json`;
      a.click();
      URL.revokeObjectURL(url);
    } else if (format === 'pdf') {
      // Generate PDF export
      this.exportDashboardAsPDF(dashboardId);
    }
  }

  exportDashboardAsPDF(dashboardId) {
    // Implementation using jsPDF or similar library
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();

    doc.setFontSize(16);
    doc.text(this.config.dashboards[dashboardId].name, 20, 20);

    // Add widgets to PDF
    let yPosition = 40;
    for (const widget of this.dashboards[dashboardId].widgets) {
      doc.setFontSize(12);
      doc.text(widget.title, 20, yPosition);
      yPosition += 20;
    }

    doc.save(`${dashboardId}-dashboard.pdf`);
  }
}
```

## Implementation Scripts

### Metrics Exporter Script

```javascript
// scripts/metrics-exporter.js

const prometheus = require('prom-client');

class MetricsExporter {
  constructor() {
    // Create custom registries for different metric types
    this.registry = new prometheus.Registry();

    // Add default metrics
    prometheus.collectDefaultMetrics({
      register: this.registry,
    });

    // Define custom metrics
    this.setupCustomMetrics();
  }

  setupCustomMetrics() {
    // HTTP Metrics
    this.httpRequestsTotal = new prometheus.Counter({
      name: 'http_requests_total',
      help: 'Total number of HTTP requests',
      labelNames: ['method', 'endpoint', 'status'],
      registers: [this.registry],
    });

    this.httpRequestDuration = new prometheus.Histogram({
      name: 'http_request_duration_seconds',
      help: 'HTTP request duration in seconds',
      labelNames: ['method', 'endpoint'],
      buckets: [0.1, 0.5, 1, 2, 5, 10],
      registers: [this.registry],
    });

    this.httpResponseSize = new prometheus.Histogram({
      name: 'http_response_size_bytes',
      help: 'HTTP response size in bytes',
      labelNames: ['method', 'endpoint'],
      buckets: prometheus.linearBuckets(100, 100, 10),
      registers: [this.registry],
    });

    // Application Metrics
    this.activeUsers = new prometheus.Gauge({
      name: 'active_users_total',
      help: 'Number of currently active users',
      registers: [this.registry],
    });

    this.errorRate = new prometheus.Gauge({
      name: 'error_rate_percent',
      help: 'Error rate as a percentage',
      registers: [this.registry],
    });

    // System Metrics
    this.cpuUsage = new prometheus.Gauge({
      name: 'system_cpu_usage_percent',
      help: 'CPU usage percentage',
      registers: [this.registry],
    });

    this.memoryUsage = new prometheus.Gauge({
      name: 'system_memory_usage_percent',
      help: 'Memory usage percentage',
      registers: [this.registry],
    });

    this.diskUsage = new prometheus.Gauge({
      name: 'system_disk_usage_percent',
      help: 'Disk usage percentage',
      labelNames: ['mount_point'],
      registers: [this.registry],
    });
  }

  // Middleware for Express applications
  middleware() {
    return (req, res, next) => {
      const start = Date.now();

      res.on('finish', () => {
        const duration = (Date.now() - start) / 1000;

        // Record HTTP metrics
        this.httpRequestsTotal.inc({
          method: req.method,
          endpoint: req.path,
          status: res.statusCode.toString(),
        });

        this.httpRequestDuration.observe(
          { method: req.method, endpoint: req.path },
          duration
        );

        this.httpResponseSize.observe(
          { method: req.method, endpoint: req.path },
          res.get('content-length') || 0
        );
      });

      next();
    };
  }

  // Update application metrics
  updateMetrics(metrics) {
    // Update active users
    if (metrics.activeUsers !== undefined) {
      this.activeUsers.set(metrics.activeUsers);
    }

    // Update error rate
    if (metrics.errorRate !== undefined) {
      this.errorRate.set(metrics.errorRate);
    }

    // Update system metrics
    if (metrics.system) {
      if (metrics.system.cpu !== undefined) {
        this.cpuUsage.set(metrics.system.cpu);
      }

      if (metrics.system.memory !== undefined) {
        this.memoryUsage.set(metrics.system.memory);
      }

      if (metrics.system.disk) {
        for (const [mount, usage] of Object.entries(metrics.system.disk)) {
          this.diskUsage.set({ mount_point: mount }, usage);
        }
      }
    }
  }

  // Get Prometheus metrics
  getMetrics() {
    return this.registry.metrics();
  }

  // Get Prometheus exposition format
  getPrometheusMetrics() {
    return this.registry.metrics().then(data => {
      return Object.values(data)
        .map(metric => metric exposition)
        .join('\n');
    });
  }

  // Create metrics endpoint
  createEndpoint(app, path = '/metrics') {
    app.get(path, async (req, res) => {
      try {
        const metrics = await this.getPrometheusMetrics();
        res.set('Content-Type', prometheus.register.contentType);
        res.end(metrics);
      } catch (error) {
        res.status(500).end(error.message);
      }
    });
  }
}

// Export metrics exporter
module.exports = MetricsExporter;
```

### Real-time Dashboard Script

```javascript
// scripts/realtime-dashboard.js

class RealtimeDashboard {
  constructor(config) {
    this.config = config;
    this.socket = null;
    this.dashboards = new Map();
    this.metrics = new Map();
    this.alerts = [];
    this.initialize();
  }

  initialize() {
    // Connect to WebSocket for real-time updates
    this.socket = new WebSocket(this.config.websocket.url);

    this.socket.onopen = () => {
      console.log('Connected to dashboard WebSocket');
      this.subscribeToMetrics();
    };

    this.socket.onmessage = (event) => {
      const update = JSON.parse(event.data);
      this.handleUpdate(update);
    };

    this.socket.onclose = () => {
      console.log('WebSocket connection closed, attempting to reconnect...');
      setTimeout(() => this.initialize(), 5000);
    };

    this.socket.onerror = (error) => {
      console.error('WebSocket error:', error);
    };
  }

  subscribeToMetrics() {
    // Subscribe to all dashboard metrics
    const subscription = {
      type: 'subscribe',
      metrics: this.config.metrics,
      dashboards: this.config.dashboards,
    };

    this.socket.send(JSON.stringify(subscription));
  }

  handleUpdate(update) {
    switch (update.type) {
      case 'metric_update':
        this.handleMetricUpdate(update);
        break;
      case 'alert':
        this.handleAlert(update);
        break;
      case 'system_status':
        this.handleSystemStatus(update);
        break;
      case 'dashboard_update':
        this.handleDashboardUpdate(update);
        break;
    }
  }

  handleMetricUpdate(update) {
    // Store metric data
    this.metrics.set(update.metric, update.data);

    // Update all relevant dashboard widgets
    for (const [dashboardId, dashboard] of this.dashboards) {
      for (const widget of dashboard.widgets) {
        if (widget.metric === update.metric) {
          this.updateWidget(dashboardId, widget.id, update.data);
        }
      }
    }
  }

  handleAlert(update) {
    this.alerts.push(update);

    // Show notification
    this.showAlertNotification(update);

    // Update alerts dashboard
    this.updateAlertsDashboard(update);
  }

  handleSystemStatus(update) {
    // Update system status indicators
    const systemStatus = document.getElementById('system-status');
    if (systemStatus) {
      systemStatus.textContent = update.status;
      systemStatus.className = `status-${update.level}`;
    }

    // Update system metrics
    this.updateSystemMetrics(update.metrics);
  }

  handleDashboardUpdate(update) {
    // Update dashboard configuration
    if (update.dashboard) {
      this.dashboards.set(update.id, update.dashboard);
    }

    // Reload dashboard if active
    if (this.activeDashboard === update.id) {
      this.loadDashboard(update.id);
    }
  }

  createDashboard(dashboardId) {
    const dashboard = {
      id: dashboardId,
      name: `Dashboard ${dashboardId}`,
      widgets: [],
      layout: 'grid',
      gridSize: 12,
    };

    this.dashboards.set(dashboardId, dashboard);
    return dashboard;
  }

  addWidget(dashboardId, widget) {
    const dashboard = this.dashboards.get(dashboardId);
    if (!dashboard) {
      throw new Error(`Dashboard ${dashboardId} not found`);
    }

    widget.id = crypto.randomUUID();
    dashboard.widgets.push(widget);

    return widget.id;
  }

  updateWidget(dashboardId, widgetId, data) {
    const widgetElement = document.getElementById(`widget-${widgetId}`);
    if (!widgetElement) {
      return;
    }

    const widget = this.dashboards.get(dashboardId)?.widgets?.find(w => w.id === widgetId);
    if (!widget) {
      return;
    }

    // Update widget based on type
    switch (widget.type) {
      case 'gauge':
        this.updateGaugeWidget(widgetElement, widget, data);
        break;
      case 'timeseries':
        this.updateTimeseriesWidget(widgetElement, widget, data);
        break;
      case 'counter':
        this.updateCounterWidget(widgetElement, widget, data);
        break;
      case 'list':
        this.updateListWidget(widgetElement, widget, data);
        break;
      case 'table':
        this.updateTableWidget(widgetElement, widget, data);
        break;
    }
  }

  updateGaugeWidget(element, widget, data) {
    const value = data.current || data.value;
    const percentage = (value / widget.max) * 100;

    // Update gauge display
    const gauge = element.querySelector('.gauge-value');
    if (gauge) {
      gauge.textContent = value.toFixed(2);
    }

    // Update gauge needle
    const needle = element.querySelector('.gauge-needle');
    if (needle) {
      needle.style.transform = `rotate(${(percentage * 1.8) - 90}deg)`;
    }

    // Update gauge color based on thresholds
    const color = this.getGaugeColor(percentage, widget.thresholds);
    if (color) {
      element.style.color = color;
    }
  }

  updateTimeseriesWidget(element, widget, data) {
    const canvas = element.querySelector('canvas');
    if (!canvas) {
      return;
    }

    const ctx = canvas.getContext('2d');

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw time series
    const points = data.points || [];
    if (points.length < 2) {
      return;
    }

    // Calculate scale
    const max = Math.max(...points.map(p => p.value));
    const min = Math.min(...points.map(p => p.value));
    const range = max - min || 1;

    const width = canvas.width;
    const height = canvas.height;
    const padding = 20;

    // Draw grid
    ctx.strokeStyle = '#e5e7eb';
    ctx.lineWidth = 1;

    // Horizontal grid lines
    for (let i = 0; i <= 5; i++) {
      const y = padding + (height - 2 * padding) * (i / 5);
      ctx.beginPath();
      ctx.moveTo(padding, y);
      ctx.lineTo(width - padding, y);
      ctx.stroke();
    }

    // Draw data line
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 2;
    ctx.beginPath();

    points.forEach((point, index) => {
      const x = padding + (width - 2 * padding) * (index / (points.length - 1));
      const y = height - padding - ((point.value - min) / range) * (height - 2 * padding);

      if (index === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    });

    ctx.stroke();

    // Draw current value
    const currentValue = points[points.length - 1]?.value;
    if (currentValue !== undefined) {
      ctx.fillStyle = '#1f2937';
      ctx.font = '14px Arial';
      ctx.textAlign = 'right';
      ctx.fillText(currentValue.toFixed(2), width - padding, 20);
    }
  }

  showAlertNotification(alert) {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `alert alert-${alert.severity}`;
    notification.innerHTML = `
      <div class="alert-header">
        <span class="alert-severity">${alert.severity.toUpperCase()}</span>
        <button class="alert-close" onclick="this.parentElement.parentElement.remove()">×</button>
      </div>
      <div class="alert-content">
        <h4>${alert.title}</h4>
        <p>${alert.message}</p>
        <small>${new Date(alert.timestamp).toLocaleString()}</small>
      </div>
    `;

    // Add to notifications container
    const container = document.getElementById('notifications');
    if (container) {
      container.appendChild(notification);

      // Auto-remove after 30 seconds
      setTimeout(() => {
        notification.remove();
      }, 30000);
    }
  }

  updateAlertsDashboard(alert) {
    const alertsList = document.getElementById('alerts-list');
    if (!alertsList) {
      return;
    }

    const alertItem = document.createElement('div');
    alertItem.className = `alert-item alert-${alert.severity}`;
    alertItem.innerHTML = `
      <div class="alert-header">
        <span class="alert-time">${new Date(alert.timestamp).toLocaleTimeString()}</span>
        <span class="alert-severity">${alert.severity}</span>
      </div>
      <div class="alert-content">
        <h5>${alert.title}</h5>
        <p>${alert.message}</p>
      </div>
    `;

    alertsList.insertBefore(alertItem, alertsList.firstChild);

    // Keep only last 50 alerts
    while (alertsList.children.length > 50) {
      alertsList.removeChild(alertsList.lastChild);
    }
  }

  exportDashboard(dashboardId, format = 'json') {
    const dashboard = this.dashboards.get(dashboardId);
    if (!dashboard) {
      throw new Error(`Dashboard ${dashboardId} not found`);
    }

    const exportData = {
      id: dashboard.id,
      name: dashboard.name,
      widgets: dashboard.widgets,
      metrics: Array.from(this.metrics.entries()),
      alerts: this.alerts.slice(-100), // Last 100 alerts
      timestamp: new Date().toISOString(),
    };

    if (format === 'json') {
      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${dashboardId}-dashboard.json`;
      a.click();
      URL.revokeObjectURL(url);
    } else if (format === 'csv') {
      this.exportAsCSV(exportData, `${dashboardId}-dashboard.csv`);
    }
  }

  exportAsCSV(data, filename) {
    // Convert metrics to CSV format
    const csv = [
      ['Metric', 'Value', 'Timestamp'],
      ...Array.from(data.metrics).map(([metric, data]) => [
        metric,
        data.current || data.value,
        data.timestamp
      ])
    ].map(row => row.join(',')).join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }
}

// Export real-time dashboard
module.exports = RealtimeDashboard;
```

## Conclusion

The Monitoring & Observability Excellence System provides SuperInstance.AI with comprehensive monitoring capabilities, ensuring full visibility into system health, performance, and user experience. By integrating metrics collection, distributed tracing, log aggregation, and real-time dashboards, the system enables proactive issue detection and rapid response.

The combination of enterprise-grade monitoring tools, intelligent alerting, and intuitive dashboards ensures that the SuperInstance.AI operations team can maintain optimal system performance and reliability while providing valuable insights into business metrics and user behavior.