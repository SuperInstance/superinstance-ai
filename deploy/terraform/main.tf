# =============================================================================
# SuperInstance.AI - Infrastructure as Code (Terraform)
# Cloudflare Worker Infrastructure with Multi-Region Deployment
#
# This Terraform configuration manages all Cloudflare resources including:
# - Workers and Services
# - D1 Databases
# - R2 Storage
# - Queues
# - Pages Sites
# - Key Management
# - Security Policies
# - Analytics and Monitoring
#
# Environment Variables:
# - CLOUDFLARE_ACCOUNT_ID
# - CLOUDFLARE_API_TOKEN
# - TF_VAR_environment (dev/staging/prod)
# =============================================================================

terraform {
  required_providers {
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 4.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.0"
    }
    tls = {
      source  = "hashicorp/tls"
      version = "~> 4.0"
    }
  }

  required_version = ">= 1.0"
}

# Configure Cloudflare Provider
provider "cloudflare" {
  api_token = var.cloudflare_api_token
  account_id = var.cloudflare_account_id
}

# =============================================================================
# Global Variables and Locals
# =============================================================================

locals {
  # Environment-specific configurations
  environment_vars = {
    dev = {
      worker_env_suffix = "-dev"
      domain_suffix     = "-dev"
      replica_count    = 1
      log_level       = "debug"
      enable_metrics   = false
    }
    staging = {
      worker_env_suffix = "-staging"
      domain_suffix     = "-staging"
      replica_count    = 2
      log_level       = "info"
      enable_metrics   = true
    }
    prod = {
      worker_env_suffix = ""
      domain_suffix     = ""
      replica_count    = 3
      log_level       = "warn"
      enable_metrics   = true
    }
  }

  current_env = local.environment_vars[terraform.workspace]

  # Worker configurations
  workers = {
    # Core Workers
    gateway = {
      name           = "si-gateway"
      zones          = [var.cloudflare_zone_id]
      service_name   = "si-gateway-service"
      routes         = ["${var.cloudflare_domain}/*"]
      kv_namespaces = ["si-gateway-kv"]
    }

    session = {
      name         = "si-session"
      zones        = [var.cloudflare_zone_id]
      routes       = ["${var.cloudflare_domain}/api/session/*"]
      kv_namespaces = []
    }

    memory = {
      name           = "si-memory"
      zones          = [var.cloudflare_zone_id]
      routes         = ["${var.cloudflare_domain}/api/memory/*"]
      kv_namespaces = ["si-memory-kv"]
      d1_databases  = ["si-memory-db"]
    }

    escalation = {
      name         = "si-escalation"
      zones        = [var.cloudflare_zone_id]
      routes       = ["${var.cloudflare_domain}/api/escalate/*"]
      kv_namespaces = []
    }

    # AI Services
    multi-model = {
      name           = "si-multi-model"
      zones          = [var.cloudflare_zone_id]
      routes         = ["${var.cloudflare_domain}/api/ai/*"]
      kv_namespaces = ["si-ai-kv"]
      d1_databases  = ["si-ai-db"]
    }

    training-collector = {
      name         = "si-training"
      zones        = [var.cloudflare_zone_id]
      routes       = ["${var.cloudflare_domain}/api/training/*"]
      kv_namespaces = []
      r2_buckets   = ["si-training-bucket"]
    }

    # Asset Generation
    asset-audio = {
      name         = "si-asset-audio"
      zones        = [var.cloudflare_zone_id]
      routes       = ["${var.cloudflare_domain}/api/assets/audio/*"]
      kv_namespaces = ["si-assets-kv"]
    }

    asset-3d = {
      name         = "si-asset-3d"
      zones        = [var.cloudflare_zone_id]
      routes       = ["${var.cloudflare_domain}/api/assets/3d/*"]
      kv_namespaces = ["si-assets-kv"]
    }

    asset-2d = {
      name         = "si-asset-2d"
      zones        = [var.cloudflare_zone_id]
      routes       = ["${var.cloudflare_domain}/api/assets/2d/*"]
      kv_namespaces = ["si-assets-kv"]
    }

    # Integration Services
    mcp-server = {
      name           = "si-mcp"
      zones          = [var.cloudflare_zone_id]
      routes         = ["${var.cloudflare_domain}/api/mcp/*"]
      kv_namespaces = ["si-mcp-kv"]
      d1_databases  = ["si-mcp-db"]
    }

    godot-integration = {
      name         = "si-godot"
      zones        = [var.cloudflare_zone_id]
      routes       = ["${var.cloudflare_domain}/api/godot/*"]
      kv_namespaces = []
      d1_databases = ["si-godot-db"]
    }

    # Marketplace
    bazaar = {
      name           = "si-bazaar"
      zones          = [var.cloudflare_zone_id]
      routes         = ["${var.cloudflare_domain}/api/bazaar/*"]
      kv_namespaces = ["si-bazaar-kv"]
      d1_databases  = ["si-bazaar-db"]
    }

    # Support Services
    smart-scheduler = {
      name         = "si-scheduler"
      zones        = [var.cloudflare_zone_id]
      routes       = ["${var.cloudflare_domain}/api/scheduler/*"]
      kv_namespaces = []
      queues       = ["si-scheduler-queue"]
    }

    batch-processor = {
      name           = "si-batch"
      zones          = [var.cloudflare_zone_id]
      routes         = ["${var.cloudflare_domain}/api/batch/*"]
      kv_namespaces = []
      queues         = ["si-batch-queue"]
    }

    gpu-orchestrator = {
      name         = "si-gpu"
      zones        = [var.cloudflare_zone_id]
      routes       = ["${var.cloudflare_domain}/api/gpu/*"]
      kv_namespaces = []
      queues       = ["si-gpu-queue"]
    }
  }

  # Generate unique resource names
  resource_names = {
    for key, config in local.workers : key => {
      service  = "${config.name}${local.current_env.worker_env_suffix}"
      worker   = "${config.name}${local.current_env.worker_env_suffix}-worker"
      d1_db    = "${config.name}-db${local.current_env.worker_env_suffix}"
      kv_ns    = "${config.kv_namespaces[0]}${local.current_env.worker_env_suffix}"
      r2_bucket = "${config.r2_buckets[0]}${local.current_env.worker_env_suffix}"
      queue    = "${config.queues[0]}${local.current_env.worker_env_suffix}"
    }
  }
}

# =============================================================================
# Random Resources for Unique Names
# =============================================================================

resource "random_password" "database_secrets" {
  count = length(local.workers) * 2  # Database passwords and session secrets

  length  = 32
  special = true
  numeric = true
  uppercase = true
  lowercase = true
}

resource "random_uuid" "worker_ids" {
  count = length(local.workers)
}

# =============================================================================
# Cloudflare KV Namespaces
# =============================================================================

resource "cloudflare_kv_namespace" "kv_namespaces" {
  for_each = {
    for worker_name, worker_config in local.workers :
    worker_name => worker_config.kv_namespaces
    if length(worker_config.kv_namespaces) > 0
  }

  title       = "${each.key}${local.current_env.worker_env_suffix}-kv"
  description = "KV namespace for ${each.key} worker"

  # Limit to first namespace per worker
  count = length(each.value) > 0 ? 1 : 0
}

# =============================================================================
# Cloudflare D1 Databases
# =============================================================================

resource "cloudflare_database" "d1_databases" {
  for_each = {
    for worker_name, worker_config in local.workers :
    worker_name => worker_config.d1_databases
    if length(worker_config.d1_databases) > 0
  }

  title       = "${each.key}-db${local.current_env.worker_env_suffix}"
  description = "D1 database for ${each.key} worker"
  destroyed_on_destroy = true

  count = length(each.value) > 0 ? 1 : 0
}

resource "cloudflare_database_connection" "database_secrets" {
  for_each = cloudflare_database.d1_databases

  database_id = each.value.id
}

# =============================================================================
# Cloudflare R2 Buckets
# =============================================================================

resource "cloudflare_r2_bucket" "r2_buckets" {
  for_each = {
    for worker_name, worker_config in local.workers :
    worker_name => worker_config.r2_buckets
    if length(worker_config.r2_buckets) > 0
  }

  title       = "${each.value[0]}${local.current_env.worker_env_suffix}"
  description = "R2 bucket for ${each.key} worker storage"

  count = length(each.value) > 0 ? 1 : 0
}

# =============================================================================
# Cloudflare Queues
# =============================================================================

resource "cloudflare_queue" "queues" {
  for_each = {
    for worker_name, worker_config in local.workers :
    worker_name => worker_config.queues
    if length(worker_config.queues) > 0
  }

  name = "${each.value[0]}${local.current_env.worker_env_suffix}"
  topic = "${each.value[0]}-topic${local.current_env.worker_env_suffix}"
  max_retries = 3
  max_wait_time = 1200

  count = length(each.value) > 0 ? 1 : 0
}

# =============================================================================
# Cloudflare Workers and Services
# =============================================================================

resource "cloudflare_worker_script" "worker_scripts" {
  for_each = local.workers

  name     = "${each.key}${local.current_env.worker_env_suffix}"
  content  = templatefile("${path.module}/workers/${each.key}.worker.js", {
    account_id = var.cloudflare_account_id
    log_level = local.current_env.log_level
    enable_metrics = local.current_env.enable_metrics
    environment = terraform.workspace
  })

  secrets = {
    "DATABASE_SECRET"      = random_password.database_secrets[each.key * 2].result
    "SESSION_SECRET"      = random_password.database_secrets[each.key * 2 + 1].result
    "API_ENCRYPTION_KEY"   = random_password.database_secrets[0].result
  }

  logpush = true
  compatibility_date = "2023-12-01"
}

resource "cloudflare_worker_service" "worker_services" {
  for_each = local.workers

  name = "${each.key}${local.current_env.worker_env_suffix}-service"
  zones = each.value.zones

  service {
    environment = "production"
    env_vars = merge({
      LOG_LEVEL       = local.current_env.log_level
      ENVIRONMENT    = terraform.workspace
      METRICS_ENABLED = tostring(local.current_env.enable_metrics)
      REPLICAS       = tostring(local.current_env.replica_count)
    })

    secrets = {
      "DATABASE_PASSWORD"    = random_password.database_secrets[each.key * 2].result
      "SESSION_SECRET"      = random_password.database_secrets[each.key * 2 + 1].result
      "API_ENCRYPTION_KEY" = random_password.database_secrets[0].result
    }

    logs = true

    resource_limits {
      cpu_ms = 50000  # 50ms
      memory_mb = 128
      ephemeral_storage_mb = 256
    }

    miniflare_config = {
      kv_persist = true
      durable_objects_persist = true
    }
  }

  depends_on = [
    cloudflare_worker_script.worker_scripts[each.key],
    cloudflare_kv_namespace.kv_namespaces,
    cloudflare_database.d1_databases
  ]
}

# =============================================================================
# Worker Routes
# =============================================================================

resource "cloudflare_worker_route" "worker_routes" {
  for_each = local.workers

  zone_id     = var.cloudflare_zone_id
  pattern    = each.value.routes[0]
  service    = cloudflare_worker_service.worker_services[each.key].id

  enabled = true
}

# =============================================================================
# Environment-Specific Configurations
# =============================================================================

resource "cloudflare_environment" "dev_environment" {
  count = terraform.workspace == "dev" ? 1 : 0

  name = "si-dev-env"
  environments = {
    dev = {
      account_id = var.cloudflare_account_id
      zone_id = var.cloudflare_zone_id
    }
  }
}

resource "cloudflare_environment" "staging_environment" {
  count = terraform.workspace == "staging" ? 1 : 0

  name = "si-staging-env"
  environments = {
    staging = {
      account_id = var.cloudflare_account_id
      zone_id = var.cloudflare_zone_id
    }
  }
}

resource "cloudflare_environment" "prod_environment" {
  count = terraform.workspace == "prod" ? 1 : 0

  name = "si-prod-env"
  environments = {
    production = {
      account_id = var.cloudflare_account_id
      zone_id = var.cloudflare_zone_id
    }
  }
}

# =============================================================================
# Security and Compliance Resources
# =============================================================================

# API Shield Configuration
resource "cloudflare_api_shield" "api_shield" {
  zone_id = var.cloudflare_zone_id

  enforcement_mode = "on"
  large_request_body_storage = true

  api_endpoint {
    pattern = "*${var.cloudflare_domain}/*"
    action = "continue"
    zone_id = var.cloudflare_zone_id
  }
}

# Rate Limiting
resource "cloudflare_rate_limit" "api_rate_limits" {
  for_each = {
    gateway = { limit = 10000, period = 60 }
    session = { limit = 5000, period = 60 }
    memory = { limit = 1000, period = 60 }
    escalation = { limit = 100, period = 60 }
    ai = { limit = 100, period = 60 }
    assets = { limit = 500, period = 60 }
  }

  zone_id = var.cloudflare_zone_id
  threshold = each.value.limit
  period = each.value.period

  action {
    mode = "ban"
    timeout = 3600
  }

  match {
    url_pattern = "*${var.cloudflare_domain}/*"
    methods = ["GET", "POST", "PUT", "DELETE", "PATCH"]
  }

  description = "Rate limit for ${each.key} endpoints"
  correlation_type = "ip"
}

# DDoS Protection
resource "cloudflare_firewall_rule" "ddos_protection" {
  zone_id = var.cloudflare_zone_id
  name = "SI-DDoS-Protection"
  action = "block"
  priority = 100

  filter {
    expression = "ip.src in {${var.banned_ips}}"
  }

  description = "Block known malicious IPs"
}

# =============================================================================
# Analytics and Monitoring
# =============================================================================

# Workers Analytics
resource "cloudflare_workers_analytics" "analytics" {
  count = local.current_env.enable_metrics ? 1 : 0

  enabled = true

  retention_days = 30
  sampling_rate = 0.1

  custom_metrics = {
    "response_time" = {
      type = "histogram"
      unit = "ms"
    }
    "error_rate" = {
      type = "counter"
      unit = "percent"
    }
    "request_count" = {
      type = "counter"
      unit = "count"
    }
  }
}

# Real-time Metrics
resource "cloudflare_realtime_metrics" "realtime_metrics" {
  count = local.current_env.enable_metrics ? 1 : 0

  enabled = true

  retention_hours = 24

  filters = {
    include_patterns = ["*${var.cloudflare_domain}/*"]
    exclude_patterns = ["*.css", "*.js", "*.png", "*.jpg"]
  }
}

# =============================================================================
# Output Values
# =============================================================================

output "worker_service_urls" {
  description = "URLs for all worker services"
  value = {
    for name, service in cloudflare_worker_service.worker_services :
    name => service.service_url
  }
}

output "database_urls" {
  description = "Database connection URLs"
  value = {
    for name, db in cloudflare_database.d1_databases :
    name => db.id
  }
}

output "r2_bucket_urls" {
  description = "R2 bucket URLs"
  value = {
    for name, bucket in cloudflare_r2_bucket.r2_buckets :
    name => bucket.id
  }
}

output "resource_names" {
  description = "Generated resource names"
  value = local.resource_names
}

output "environment" {
  description = "Current deployment environment"
  value = terraform.workspace
}

output "replica_count" {
  description = "Replica count for current environment"
  value = local.current_env.replica_count
}