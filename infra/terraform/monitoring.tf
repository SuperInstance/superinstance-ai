# Monitoring and Alerting Configuration
# Defines monitoring resources, dashboards, and alert rules

# Cloudflare Analytics Engine for request metrics
resource "cloudflare_workersanalyticsengine_dataset" "request_metrics" {
  account_id = var.account_id

  # Collect request metrics
  request_metrics {
    request_count        = true
    request_latency      = true
    request_size         = true
    response_size        = true
    status_code          = true
    user_agent           = true
    request_headers      = true
    response_headers     = true
    cookie               = false
    request_body         = false
    response_body        = false
  }

  # Collect worker metrics
  worker_metrics {
    cpu_time             = true
    errors               = true
    exceptions           = true
    wall_time            = true
    memory               = true
    system_errors        = true
  }

  # Retention
  retention_days = 90
}

# Logpush Job for Cloudflare Logs to R2
resource "cloudflare_logpush_job" "access_logs" {
  account_id          = var.account_id
  name                = "${local.prefix}-access-logs"
  kind                = "http_requests"
  dataset             = "http_requests"
  enabled             = true

  r2_destination {
    bucket_name = cloudflare_r2_bucket.logs.name
    path        = "access-logs/{DATE}"
  }

  # Log fields to include
  fields = [
    "ClientIP",
    "ClientRequestHost",
    "ClientRequestMethod",
    "ClientRequestURI",
    "ClientRequestProtocol",
    "ClientRequestBytes",
    "ClientRequestUserAgent",
    "ClientRequestReferer",
    "EdgeEndTimestamp",
    "EdgeResponseBytes",
    "EdgeResponseStatus",
    "EdgeStartTimestamp",
    "RayID",
    "WorkerStatus",
    "WorkerCPUTime",
    "WorkerSubrequest",
    "WorkerSubrequestCount"
  ]

  filter = "EventSource eq 'worker'"
}

# Logpush for Worker Trace Events
resource "cloudflare_logpush_job" "worker_trace_logs" {
  account_id          = var.account_id
  name                = "${local.prefix}-worker-trace-logs"
  kind                = "workers_trace_events"
  dataset             = "workers_trace_events"
  enabled             = true

  r2_destination {
    bucket_name = cloudflare_r2_bucket.logs.name
    path        = "worker-traces/{DATE}"
  }

  filter = "Outcome eq 'exception' or Outcome eq 'exceededCpu'"
}

# Alerting Configuration

# Critical Alert: Worker Error Rate > 5%
resource "cloudflare_alert" "worker_error_rate_critical" {
  account_id = var.account_id
  name       = "${local.prefix}-worker-error-rate-critical"
  enabled    = true

  condition {
    type  = "worker"
    field = "errors"
    value = 0

    aggregation = "count"
    aggregator  = "sum"

    comparison = "greater_than"

    # Threshold: 5% error rate
    # This is calculated as (errors / total_requests) > 0.05
    operator = "percentage"
    threshold = 5
  }

  # Alert dimensions
  filter {
    field = "Environment"
    value = var.environment
  }

  # Notification channels
  notification {
    type  = "pagerduty"
    value = var.pagerduty_integration_key
  }

  notification {
    type  = "slack"
    value = var.slack_webhook_url
  }

  # Alert frequency
  frequency_seconds = 300  # Check every 5 minutes
}

# Warning Alert: Worker Error Rate > 1%
resource "cloudflare_alert" "worker_error_rate_warning" {
  account_id = var.account_id
  name       = "${local.prefix}-worker-error-rate-warning"
  enabled    = true

  condition {
    type  = "worker"
    field = "errors"
    aggregation = "count"
    aggregator  = "sum"
    comparison = "greater_than"
    operator = "percentage"
    threshold = 1
  }

  notification {
    type  = "slack"
    value = var.slack_webhook_url
  }

  frequency_seconds = 300
}

# Critical Alert: P95 Latency > 500ms
resource "cloudflare_alert" "latency_p95_critical" {
  account_id = var.account_id
  name       = "${local.prefix}-latency-p95-critical"
  enabled    = true

  condition {
    type  = "worker"
    field = "wall_time"
    aggregation = "percentile"
    aggregator  = "p95"
    comparison = "greater_than"
    threshold = 500000000  # 500ms in nanoseconds
  }

  notification {
    type  = "pagerduty"
    value = var.pagerduty_integration_key
  }

  notification {
    type  = "slack"
    value = var.slack_webhook_url
  }

  frequency_seconds = 300
}

# Warning Alert: P95 Latency > 200ms
resource "cloudflare_alert" "latency_p95_warning" {
  account_id = var.account_id
  name       = "${local.prefix}-latency-p95-warning"
  enabled    = true

  condition {
    type  = "worker"
    field = "wall_time"
    aggregation = "percentile"
    aggregator  = "p95"
    comparison = "greater_than"
    threshold = 200000000  # 200ms in nanoseconds
  }

  notification {
    type  = "slack"
    value = var.slack_webhook_url
  }

  frequency_seconds = 300
}

# Critical Alert: Database Connection Failures
resource "cloudflare_alert" "database_connection_failure" {
  account_id = var.account_id
  name       = "${local.prefix}-database-connection-failure"
  enabled    = true

  condition {
    type  = "worker"
    field = "exceptions"
    aggregation = "count"
    aggregator  = "sum"
    comparison = "greater_than"
    threshold = 10
  }

  filter {
    field = "Exception"
    value = "D1_ERROR"
  }

  notification {
    type  = "pagerduty"
    value = var.pagerduty_integration_key
  }

  notification {
    type  = "slack"
    value = var.slack_webhook_url
  }

  frequency_seconds = 60  # Check every minute
}

# Warning Alert: Memory Usage > 80%
resource "cloudflare_alert" "memory_usage_warning" {
  account_id = var.account_id
  name       = "${local.prefix}-memory-usage-warning"
  enabled    = true

  condition {
    type  = "worker"
    field = "memory"
    aggregation = "avg"
    aggregator  = "avg"
    comparison = "greater_than"
    # 80% of 128MB worker limit = ~102MB
    threshold = 102400000  # ~102MB in bytes
  }

  notification {
    type  = "slack"
    value = var.slack_webhook_url
  }

  frequency_seconds = 300
}

# Warning Alert: Cache Hit Rate < 60%
resource "cloudflare_alert" "cache_hit_rate_warning" {
  account_id = var.account_id
  name       = "${local.prefix}-cache-hit-rate-warning"
  enabled    = true

  condition {
    type  = "worker"
    field = "cache_hits"
    aggregation = "percentage"
    aggregator  = "sum"
    comparison = "less_than"
    threshold = 60
  }

  notification {
    type  = "slack"
    value = var.slack_webhook_url
  }

  frequency_seconds = 600  # Check every 10 minutes
}

# Critical Alert: Service Down
resource "cloudflare_alert" "service_down" {
  account_id = var.account_id
  name       = "${local.prefix}-service-down"
  enabled    = true

  condition {
    type  = "worker"
    field = "status_code"
    aggregation = "count"
    aggregator  = "sum"
    comparison = "greater_than"
    threshold = 50
  }

  filter {
    field = "EdgeResponseStatus"
    value = "502,503,504"
  }

  notification {
    type  = "pagerduty"
    value = var.pagerduty_integration_key
  }

  notification {
    type  = "slack"
    value = var.slack_webhook_url
  }

  frequency_seconds = 60
}

# Monitoring Dashboard Resources
# Note: These resources assume integration with Grafana/Loki

# Prometheus Remote Write for Metrics
resource "cloudflare_logpush_job" "prometheus_metrics" {
  count   = var.environment == "production" ? 1 : 0
  account_id = var.account_id
  name     = "${local.prefix}-prometheus-metrics"
  kind     = "workers_trace_events"
  dataset  = "workers_trace_events"
  enabled  = true

  # Forward to external Prometheus
  destination_conf = "https://prometheus.${var.domain}/api/v1/write"
}

# Synthetic Monitoring for uptime
resource "cloudflare_synthetics_monitor" "api_uptime" {
  account_id     = var.account_id
  name           = "${local.prefix}-api-uptime"
  type           = "http"
  enabled        = true
  frequency      = 60  # Every minute
  locations      = ["us_central", "us_east", "us_west", "eu_west"]

  # API endpoint to monitor
  target         = "https://api.${var.domain}/health"

  # Expected response
  assert {
    type        = "statusCode"
    operator    = "equals"
    target      = 200
  }

  assert {
    type        = "body"
    operator    = "contains"
    target      = "\"status\":\"ok\""
  }

  # Alert on failure
  alert_config {
    enabled    = true
    threshold  = 2  # Alert after 2 consecutive failures
    url        = var.slack_webhook_url
  }
}

resource "cloudflare_synthetics_monitor" "session_worker_uptime" {
  account_id = var.account_id
  name       = "${local.prefix}-session-worker-uptime"
  type       = "http"
  enabled    = true
  frequency  = 60
  locations  = ["us_central", "us_east"]

  target     = "https://${cloudflare_worker_script.session.name}.${var.domain}/health"

  assert {
    type     = "statusCode"
    operator = "equals"
    target   = 200
  }

  alert_config {
    enabled   = true
    threshold = 3
    url       = var.slack_webhook_url
  }
}

resource "cloudflare_synthetics_monitor" "memory_worker_uptime" {
  account_id = var.account_id
  name       = "${local.prefix}-memory-worker-uptime"
  type       = "http"
  enabled    = true
  frequency  = 60
  locations  = ["us_central", "us_east"]

  target     = "https://${cloudflare_worker_script.memory.name}.${var.domain}/health"

  assert {
    type     = "statusCode"
    operator = "equals"
    target   = 200
  }

  alert_config {
    enabled   = true
    threshold = 3
    url       = var.slack_webhook_url
  }
}

# D1 Database Monitoring
resource "cloudflare_synthetics_monitor" "d1_session_db" {
  account_id = var.account_id
  name       = "${local.prefix}-d1-session-db"
  type       = "http"
  enabled    = true
  frequency  = 300  # Every 5 minutes
  locations  = ["us_central"]

  target     = "https://${cloudflare_worker_script.session.name}.${var.domain}/health/db"

  assert {
    type     = "statusCode"
    operator = "equals"
    target   = 200
  }

  alert_config {
    enabled   = true
    threshold = 2
    url       = var.slack_webhook_url
  }
}

# Business Metrics Monitoring
resource "cloudflare_alert" "active_sessions_monitor" {
  account_id = var.account_id
  name       = "${local.prefix}-active-sessions-monitor"
  enabled    = true

  condition {
    type  = "custom"
    field = "active_sessions"
    aggregation = "sum"
    aggregator  = "sum"
    comparison = "less_than"
    threshold = 10  # Alert if active sessions drop below 10
  }

  notification {
    type  = "slack"
    value = var.slack_webhook_url
  }

  frequency_seconds = 600
}

# Cost Tracking Alert
resource "cloudflare_alert" "cost_budget_alert" {
  account_id = var.account_id
  name       = "${local.prefix}-cost-budget-alert"
  enabled    = true

  condition {
    type  = "custom"
    field = "worker_requests"
    aggregation = "sum"
    aggregator  = "sum"
    comparison = "greater_than"
    threshold = 10000000  # 10M requests
  }

  notification {
    type  = "slack"
    value = var.slack_webhook_url
  }

  frequency_seconds = 3600  # Check hourly
}
