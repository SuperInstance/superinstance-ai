import { Counter, Gauge, Histogram, register, Summary } from 'prom-client'
import type { Context } from 'hono'
import { performance } from 'perf_hooks'

export class MetricsHandler {
  // Basic counters
  private requestCounter: Counter<string>
  private errorCounter: Counter<string>
  private activeRequestsGauge: Gauge<string>
  
  // Response time metrics
  private responseTimeHistogram: Histogram<string>
  private responseTimeSummary: Summary<string>
  
  // Business metrics
  private userActivityCounter: Counter<string>
  private apiUsageCounter: Counter<string>
  private generatedAssetsCounter: Counter<string>
  
  // System metrics
  private cpuUsageGauge: Gauge<string>
  private memoryUsageGauge: Gauge<string>
  private diskUsageGauge: Gauge<string>
  
  constructor() {
    this.requestCounter = new Counter({
      name: 'http_requests_total',
      help: 'Total number of HTTP requests',
      labelNames: ['method', 'path', 'status', 'service']
    })
    
    this.errorCounter = new Counter({
      name: 'http_errors_total',
      help: 'Total number of HTTP errors',
      labelNames: ['status', 'method', 'path', 'service']
    })
    
    this.activeRequestsGauge = new Gauge({
      name: 'active_requests',
      help: 'Number of active requests',
      labelNames: ['method', 'path', 'service']
    })
    
    this.responseTimeHistogram = new Histogram({
      name: 'http_response_time_seconds',
      help: 'HTTP response time in seconds',
      labelNames: ['method', 'path', 'service'],
      buckets: [0.1, 0.5, 1, 2, 5, 10, 30, 60]
    })
    
    this.responseTimeSummary = new Summary({
      name: 'http_response_time_summary_seconds',
      help: 'HTTP response time summary',
      labelNames: ['method', 'path', 'service'],
      percentiles: [0.5, 0.9, 0.95, 0.99]
    })
    
    this.userActivityCounter = new Counter({
      name: 'user_activity_total',
      help: 'Total user activity events',
      labelNames: ['action', 'user_id', 'platform']
    })
    
    this.apiUsageCounter = new Counter({
      name: 'api_usage_total',
      help: 'Total API usage',
      labelNames: ['endpoint', 'user_id', 'auth_type']
    })
    
    this.generatedAssetsCounter = new Counter({
      name: 'assets_generated_total',
      help: 'Total assets generated',
      labelNames: ['type', 'quality', 'user_id']
    })
    
    this.cpuUsageGauge = new Gauge({
      name: 'process_cpu_usage_percent',
      help: 'Process CPU usage percentage'
    })
    
    this.memoryUsageGauge = new Gauge({
      name: 'process_memory_usage_bytes',
      help: 'Process memory usage in bytes'
    })
    
    this.diskUsageGauge = new Gauge({
      name: 'disk_usage_bytes',
      help: 'Disk usage in bytes',
      labelNames: ['device', 'mount_point']
    })
    
    this.collectSystemMetrics()
  }
  
  recordRequest(options: {
    method: string
    path: string
    status: number
    duration: number
    traceId: string
    service?: string
  }) {
    const labels = {
      method: options.method,
      path: options.path,
      status: options.status.toString(),
      service: options.service || 'unknown'
    }
    
    this.requestCounter.inc(labels)
    
    if (options.status >= 400) {
      this.errorCounter.inc({
        status: options.status.toString(),
        method: options.method,
        path: options.path,
        service: options.service || 'unknown'
      })
    }
    
    this.responseTimeHistogram.observe(labels, options.duration / 1000)
    this.responseTimeSummary.observe(labels, options.duration / 1000)
    
    this.recordUserActivity({
      action: 'api_request',
      userId: this.extractUserId(options.traceId),
      platform: 'api'
    })
  }
  
  recordError(options: {
    errorType: string
    service: string
    path?: string
    userId?: string
    traceId: string
  }) {
    this.errorCounter.inc({
      status: 'error',
      method: 'unknown',
      path: options.path || 'unknown',
      service: options.service
    })
    
    this.recordUserActivity({
      action: 'error',
      userId: options.userId || this.extractUserId(options.traceId),
      platform: 'api'
    })
  }
  
  recordBusinessMetric(options: {
    metricName: 'user_activity' | 'api_usage' | 'generated_assets'
    action: string
    userId?: string
    platform?: string
    details?: Record<string, string>
  }) {
    switch (options.metricName) {
      case 'user_activity':
        this.userActivityCounter.inc({
          action: options.action,
          user_id: options.userId || 'anonymous',
          platform: options.platform || 'unknown'
        })
        break
      case 'api_usage':
        this.apiUsageCounter.inc({
          endpoint: options.action,
          user_id: options.userId || 'anonymous',
          auth_type: options.details?.auth_type || 'unknown'
        })
        break
      case 'generated_assets':
        this.generatedAssetsCounter.inc({
          type: options.details?.type || 'unknown',
          quality: options.details?.quality || 'unknown',
          user_id: options.userId || 'anonymous'
        })
        break
    }
  }
  
  getMetrics(): string {
    return register.metrics()
  }
  
  getMetricsJSON(): any {
    return {
      timestamp: new Date().toISOString(),
      metrics: {
        counters: this.getCounterData(),
        gauges: this.getGaugeData(),
        histograms: this.getHistogramData(),
        summaries: this.getSummaryData()
      }
    }
  }
  
  getCounterData(): any {
    return {
      http_requests_total: this.requestCounter.hashMap,
      http_errors_total: this.errorCounter.hashMap,
      user_activity_total: this.userActivityCounter.hashMap,
      api_usage_total: this.apiUsageCounter.hashMap,
      assets_generated_total: this.generatedAssetsCounter.hashMap
    }
  }
  
  getGaugeData(): any {
    return {
      active_requests: this.activeRequestsGauge.hashMap,
      process_cpu_usage_percent: this.cpuUsageGauge.hashMap,
      process_memory_usage_bytes: this.memoryUsageGauge.hashMap,
      disk_usage_bytes: this.diskUsageGauge.hashMap
    }
  }
  
  getHistogramData(): any {
    return {
      http_response_time_seconds: this.responseTimeHistogram.hashMap
    }
  }
  
  getSummaryData(): any {
    return {
      http_response_time_summary_seconds: this.responseTimeSummary.hashMap
    }
  }
  
  private collectSystemMetrics() {
    setInterval(() => {
      try {
        // Get CPU usage
        const cpuUsage = process.cpuUsage()
        const totalCpu = (cpuUsage.user + cpuUsage.system) / 1000000 * 100
        this.cpuUsageGauge.set(totalCpu)
        
        // Get memory usage
        const memoryUsage = process.memoryUsage()
        this.memoryUsageGauge.set(memoryUsage.heapTotal)
        
        // Get disk usage (basic implementation)
        this.diskUsageGauge.set({ device: 'root', mount_point: '/' }, 0) // Would need fs.stats implementation
      } catch (error) {
        console.error('Error collecting system metrics:', error)
      }
    }, 5000) // Collect every 5 seconds
  }
  
  private extractUserId(traceId: string): string {
    // Extract user ID from trace ID or return anonymous
    // This would be implemented based on your authentication system
    return 'anonymous'
  }
}
