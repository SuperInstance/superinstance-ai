// Core monitoring types
export interface MonitoringConfig {
  metrics: MetricsConfig
  tracing: TracingConfig
  logging: LoggingConfig
  health: HealthConfig
  alerting: AlertingConfig
}

export interface MetricsConfig {
  enabled: boolean
  port: number
  interval: number
  exporters: string[]
  labels: Record<string, string>
}

export interface TracingConfig {
  enabled: boolean
  endpoint: string
  serviceName: string
  sampleRate: number
  resourceAttributes: Record<string, string>
}

export interface LoggingConfig {
  level: 'debug' | 'info' | 'warn' | 'error'
  format: 'json' | 'text'
  destinations: LogDestination[]
  bufferSize: number
  maxFiles: number
}

export interface HealthConfig {
  enabled: boolean
  interval: number
  endpoints: HealthEndpoint[]
  thresholds: HealthThresholds
}

export interface AlertingConfig {
  enabled: boolean
  rules: AlertRule[]
  notificationChannels: NotificationChannel[]
  cooldown: number
}

// Log destination types
export type LogDestination = 'console' | 'file' | 'cloudflare' | 'otlp'

// Health endpoint types
export interface HealthEndpoint {
  path: string
  method: string
  timeout: number
  expectedStatus: number
}

export interface HealthThresholds {
  cpuUsage: number
  memoryUsage: number
  diskUsage: number
  responseTime: number
  errorRate: number
}

// Alert types
export interface Alert {
  id: string
  title: string
  message: string
  severity: AlertSeverity
  service: string
  metric?: string
  value?: number
  threshold?: number
  timestamp: number
  lastUpdated: number
  acknowledged: boolean
  resolved: boolean
  acknowledgedBy?: string
  resolvedAt?: number
  tags: string[]
  metadata?: any
}

export interface AlertRule {
  id: string
  name: string
  description: string
  severity: AlertSeverity
  service: string
  metric: string
  condition: 'greater_than' | 'less_than' | 'equals' | 'not_equals' | 'change'
  threshold: number
  duration: number
  enabled: boolean
  cooldown: number
  notificationChannels: string[]
  tags: string[]
  metadata?: any
}

export interface NotificationChannel {
  id: string
  type: 'slack' | 'email' | 'pagerduty' | 'webhook' | 'sms'
  config: Record<string, any>
  enabled: boolean
}

export enum AlertSeverity {
  INFO = 'info',
  WARNING = 'warning',
  CRITICAL = 'critical',
  FATAL = 'fatal'
}

// System metrics types
export interface SystemMetrics {
  timestamp: number
  cpu: CpuUsage
  memory: MemoryUsage
  disk: DiskUsage
  network: NetworkStats
  processes: ProcessStats
}

export interface CpuUsage {
  percent: number
  cores: number
  totalUsage: number
  totalTick: number
}

export interface MemoryUsage {
  total: number
  free: number
  used: number
  percent: number
  heapUsed: number
  heapTotal: number
  external: number
}

export interface DiskUsage {
  total: number
  used: number
  free: number
  percent: number
}

export interface NetworkStats {
  interfaces: {
    [key: string]: Array<{
      address: string
      netmask: string
      family: string
      mac: string
      internal: boolean
      cidr?: string
    }>
  }
}

export interface ProcessStats {
  pid: number
  memory: NodeJS.MemoryUsage
  uptime: number
  cpu: NodeJS.CpuUsage
  version: string
  platform: string
  arch: string
}

// Health check types
export interface HealthCheckResult {
  overallHealthy: boolean
  timestamp: number
  uptime: number
  checks: ServiceHealth[]
  summary: string
}

export interface ServiceHealth {
  service: string
  healthy: boolean
  details: any
  checkDuration: number
  lastChecked: number
  message: string
}

// Metrics types
export interface MetricsData {
  timestamp: number
  counters: Record<string, any>
  gauges: Record<string, any>
  histograms: Record<string, any>
  summaries: Record<string, any>
}

export interface RequestMetrics {
  method: string
  path: string
  status: number
  duration: number
  traceId: string
  service: string
}

// Trace types
export interface TraceContext {
  traceId: string
  spanId: string
  parentSpanId?: string
  startTime: number
  tags?: Record<string, string>
}

export interface Span {
  traceId: string
  spanId: string
  parentSpanId?: string
  startTime: number
  endTime?: number
  duration: number
  name: string
  attributes: Record<string, string | number | boolean>
  status?: Status
  events: Event[]
  links: Link[]
  kind: SpanKind
}

export interface Status {
  code: number
  message: string
}

export interface Event {
  name: string
  timestamp: number
  attributes: Record<string, string | number | boolean>
}

export interface Link {
  traceId: string
  spanId: string
  traceState?: string
}

export enum SpanKind {
  INTERNAL = 0,
  SERVER = 1,
  CLIENT = 2,
  PRODUCER = 3,
  CONSUMER = 4
}

// Log types
export interface LogEntry {
  id: string
  level: 'debug' | 'info' | 'warn' | 'error'
  message: string
  meta?: any
  timestamp: number
  traceContext?: TraceContext
}

// Dashboard types
export interface DashboardWidget {
  id: string
  type: 'metric' | 'chart' | 'table' | 'log' | 'alert'
  title: string
  data: any
  config: WidgetConfig
}

export interface WidgetConfig {
  width: number
  height: number
  position: { x: number; y: number }
  refresh: number
  options: any
}

export interface Dashboard {
  id: string
  name: string
  description: string
  widgets: DashboardWidget[]
  refreshInterval: number
  createdAt: number
  updatedAt: number
}

// Service discovery types
export interface ServiceInfo {
  name: string
  version: string
  health: ServiceHealth
  endpoints: ServiceEndpoint[]
  tags: string[]
  metadata: any
}

export interface ServiceEndpoint {
  path: string
  method: string
  description: string
  metrics: any
}

// Configuration management
export interface MonitoringConfigFile {
  version: string
  config: MonitoringConfig
  overrides?: {
    environment?: string
    service?: string
  }
}

// Error types
export interface MonitoringError extends Error {
  code: string
  severity: AlertSeverity
  timestamp: number
  service: string
  traceId?: string
  context?: any
}

export const MONITORING_ERROR_CODES = {
  CONFIG_INVALID: 'CONFIG_INVALID',
  METRICS_COLLECTION_FAILED: 'METRICS_COLLECTION_FAILED',
  TRACING_EXPORT_FAILED: 'TRACING_EXPORT_FAILED',
  HEALTH_CHECK_FAILED: 'HEALTH_CHECK_FAILED',
  ALERT_NOT_FOUND: 'ALERT_NOT_FOUND',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
  RATE_LIMIT_EXCEEDED: 'RATE_LIMIT_EXCEEDED'
} as const

// Utility types
export type MetricName = 
  | 'http_requests_total'
  | 'http_errors_total'
  | 'response_time_seconds'
  | 'active_requests'
  | 'cpu_usage_percent'
  | 'memory_usage_bytes'
  | 'disk_usage_bytes'
  | 'user_activity_total'
  | 'api_usage_total'
  | 'assets_generated_total'

export type ServiceName = 
  | 'memory'
  | 'slm-swarm'
  | 'asset-generation'
  | 'voice-pipeline'
  | 'langgraph'
  | 'agent-director'
  | 'godot-integration'
  | 'mcp-server'
  | 'tracing'
  | 'escalation'
