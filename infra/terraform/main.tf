# Main Terraform Configuration for SuperInstance.AI
# This file orchestrates all infrastructure components

locals {
  prefix = var.environment == "production" ? "superinstance" : "superinstance-${var.environment}"

  # Worker configuration map
  workers = {
    gateway           = { name = var.gateway_worker_name, script_path = "${path.module}/../../backend/workers/gateway/src/index.ts" }
    session           = { name = var.session_worker_name, script_path = "${path.module}/../../backend/workers/session/src/index.ts" }
    memory            = { name = var.memory_worker_name, script_path = "${path.module}/../../backend/workers/memory/src/index.ts" }
    escalation        = { name = var.escalation_worker_name, script_path = "${path.module}/../../backend/workers/escalation/src/index.ts" }
    training_collector = { name = var.training_collector_worker_name, script_path = "${path.module}/../../backend/workers/training-collector/src/index.ts" }
    godot_integration  = { name = var.godot_integration_worker_name, script_path = "${path.module}/../../backend/workers/godot-integration/src/index.ts" }
    asset_3d          = { name = var.asset_3d_worker_name, script_path = "${path.module}/../../backend/workers/asset-3d/src/index.ts" }
    asset_audio       = { name = var.asset_audio_worker_name, script_path = "${path.module}/../../backend/workers/asset-audio/src/index.ts" }
    bazaar            = { name = var.bazaar_worker_name, script_path = "${path.module}/../../backend/workers/bazaar-marketplace/src/index.ts" }
    gamification      = { name = var.gamification_worker_name, script_path = "${path.module}/../../backend/workers/gamification/src/index.ts" }
    mcp_server        = { name = var.mcp_server_worker_name, script_path = "${path.module}/../../backend/workers/mcp-server/src/index.ts" }
  }

  # Domain configuration
  domains = {
    production = var.domain
    staging    = var.staging_domain
    development = var.development_domain
  }

  # Common tags for all resources
  common_tags = {
    Project     = "SuperInstance.AI"
    Environment = var.environment
    ManagedBy   = "Terraform"
  }

  # Monitoring thresholds
  thresholds = {
    error_rate_critical = 0.05  # 5%
    error_rate_warning  = 0.01  # 1%
    latency_p95_critical = 500  # ms
    latency_p95_warning  = 200  # ms
    memory_usage_warning = 0.8  # 80%
    cache_hit_rate_min   = 0.6  # 60%
  }
}

# Data source for the zone
data "cloudflare_zone" "main" {
  name = var.domain
}

# Resource group for organization
resource "cloudflare_resource_set" "workers" {
  name   = "${local.prefix}-workers"
  type   = "worker"

  dynamic "resource" {
    for_each = local.workers
    content {
      identifier = resource.cloudflare_worker_script.workers[resource.key].name
      type       = "worker_script"
    }
  }
}

# Workers are defined in workers.tf
# Databases are defined in databases.tf
# Storage is defined in storage.tf
# Vectorize indexes are defined in vectorize.tf
# Domains are defined in domains.tf
# Monitoring is defined in monitoring.tf
