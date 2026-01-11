# Cloudflare Workers Configuration
# Defines all worker scripts and their settings

# Gateway Worker - Main API entry point
resource "cloudflare_worker_script" "gateway" {
  account_id = var.account_id
  name       = local.workers.gateway.name
  content    = fileexists(local.workers.gateway.script_path) ? file(local.workers.gateway.script_path) : null

  # Note: In production, use Wrangler to deploy workers
  # This resource is for tracking and metadata

  compat_date = "2024-01-01"

  logpush = true

  placement {
    mode = "smart"
  }
}

# Session Worker - Session lifecycle management
resource "cloudflare_worker_script" "session" {
  account_id = var.account_id
  name       = local.workers.session.name
  compat_date = "2024-01-01"
  logpush     = true
}

# Memory Worker - Hierarchical memory system
resource "cloudflare_worker_script" "memory" {
  account_id = var.account_id
  name       = local.workers.memory.name
  compat_date = "2024-01-01"
  logpush     = true
}

# Escalation Worker - Decision routing engine
resource "cloudflare_worker_script" "escalation" {
  account_id = var.account_id
  name       = local.workers.escalation.name
  compat_date = "2024-01-01"
  logpush     = true
}

# Training Collector - Decision and outcome data collection
resource "cloudflare_worker_script" "training_collector" {
  account_id = var.account_id
  name       = local.workers.training_collector.name
  compat_date = "2024-01-01"
  logpush     = true
}

# Godot Integration Worker - Godot bridge
resource "cloudflare_worker_script" "godot_integration" {
  account_id = var.account_id
  name       = local.workers.godot_integration.name
  compat_date = "2024-01-01"
  logpush     = true
}

# Asset 3D Worker - 3D asset generation
resource "cloudflare_worker_script" "asset_3d" {
  account_id = var.account_id
  name       = local.workers.asset_3d.name
  compat_date = "2024-01-01"
  logpush     = true
}

# Asset Audio Worker - Audio asset generation
resource "cloudflare_worker_script" "asset_audio" {
  account_id = var.account_id
  name       = local.workers.asset_audio.name
  compat_date = "2024-01-01"
  logpush     = true
}

# Bazaar Marketplace Worker - Community marketplace
resource "cloudflare_worker_script" "bazaar" {
  account_id = var.account_id
  name       = local.workers.bazaar.name
  compat_date = "2024-01-01"
  logpush     = true
}

# Gamification Worker - Gamification logic
resource "cloudflare_worker_script" "gamification" {
  account_id = var.account_id
  name       = local.workers.gamification.name
  compat_date = "2024-01-01"
  logpush     = true
}

# MCP Server Worker - Model Context Protocol server
resource "cloudflare_worker_script" "mcp_server" {
  account_id = var.account_id
  name       = local.workers.mcp_server.name
  compat_date = "2024-01-01"
  logpush     = true
}

# Worker Routes Configuration
resource "cloudflare_worker_route" "gateway_api" {
  zone_id     = data.cloudflare_zone.main.id
  pattern     = "api.${var.domain}/*"
  script_name = cloudflare_worker_script.gateway.name
}

resource "cloudflare_worker_route" "gateway_api_staging" {
  count       = var.environment == "staging" ? 1 : 0
  zone_id     = data.cloudflare_zone.main.id
  pattern     = "api-staging.${var.domain}/*"
  script_name = "${cloudflare_worker_script.gateway.name}-staging"
}

# Worker Cron Triggers for scheduled tasks
resource "cloudflare_worker_cron_trigger" "memory_consolidation" {
  account_id     = var.account_id
  script_name    = cloudflare_worker_script.memory.name
  schedules      = ["0 */6 * * *"]  # Every 6 hours
}

resource "cloudflare_worker_cron_trigger" "training_export" {
  account_id     = var.account_id
  script_name    = cloudflare_worker_script.training_collector.name
  schedules      = ["0 2 * * *"]  # Daily at 2 AM
}

resource "cloudflare_worker_cron_trigger" "backup_databases" {
  account_id     = var.account_id
  script_name    = cloudflare_worker_script.gateway.name
  schedules      = ["0 3 * * 0"]  # Weekly on Sunday at 3 AM
}

# Worker Settings
resource "cloudflare_workers_kv_namespace" "rate_limit" {
  account_id = var.account_id
  title      = "${local.prefix}-rate-limit"
}

# Durable Object for Session State
resource "cloudflare_durable_object_namespace" "session_state" {
  account_id = var.account_id
  name       = "${local.prefix}-session-state"
  script     = cloudflare_worker_script.session.name
}

# Worker Environment Variables
resource "cloudflare_worker_script_secret" "gateway_secrets" {
  account_id = var.account_id
  script_name = cloudflare_worker_script.gateway.name

  # Secrets should be set via environment or secret management
  # This is a placeholder
  secret_text = "placeholder"
}

# Worker Settings for Logpush
resource "cloudflare_logpush_job" "worker_logs" {
  account_id          = var.account_id
  name                = "${local.prefix}-worker-logs"
  kind                = "worker"
  logpush_options     = true
  dataset             = "workers_trace_events"
  enabled             = true

  # Forward to R2 for long-term storage
  r2_destination {
    bucket_name = cloudflare_r2_bucket.backups[0].name
    path        = "worker-logs/{DATE}"
  }

  filter = "EventSource eq 'worker'"

  # Retention policy
  retention_days = var.backup_retention_days
}
