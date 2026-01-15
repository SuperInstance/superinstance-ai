# =============================================================================
# SuperInstance.AI - Terraform Outputs
# Provides useful outputs for deployment management
# =============================================================================

# Worker Service URLs
output "worker_service_urls" {
  description = "URLs for all deployed worker services"
  value = {
    gateway = cloudflare_worker_service.worker_services["gateway"].service_url
    session = cloudflare_worker_service.worker_services["session"].service_url
    memory = cloudflare_worker_service.worker_services["memory"].service_url
    escalation = cloudflare_worker_service.worker_services["escalation"].service_url
    multi_model = cloudflare_worker_service.worker_services["multi-model"].service_url
    training_collector = cloudflare_worker_service.worker_services["training-collector"].service_url
    asset_audio = cloudflare_worker_service.worker_services["asset-audio"].service_url
    asset_3d = cloudflare_worker_service.worker_services["asset-3d"].service_url
    asset_2d = cloudflare_worker_service.worker_services["asset-2d"].service_url
    mcp_server = cloudflare_worker_service.worker_services["mcp-server"].service_url
    godot_integration = cloudflare_worker_service.worker_services["godot-integration"].service_url
    bazaar = cloudflare_worker_service.worker_services["bazaar"].service_url
    smart_scheduler = cloudflare_worker_service.worker_services["smart-scheduler"].service_url
    batch_processor = cloudflare_worker_service.worker_services["batch-processor"].service_url
    gpu_orchestrator = cloudflare_worker_service.worker_services["gpu-orchestrator"].service_url
  }
  sensitive = false
}

# Database Information
output "database_info" {
  description = "Connection information for all databases"
  value = {
    for name, db in cloudflare_database.d1_databases :
    name => {
      id = db.id
      title = db.title
      created = db.created_on
      modified = db.modified_on
    }
  }
  sensitive = true
}

# Storage Buckets
output "storage_buckets" {
  description = "Information about all storage buckets"
  value = {
    for name, bucket in cloudflare_r2_bucket.r2_buckets :
    name => {
      id = bucket.id
      title = bucket.title
      created = bucket.created_on
    }
  }
  sensitive = false
}

# Queue Information
output "queues_info" {
  description = "Information about all configured queues"
  value = {
    for name, queue in cloudflare_queue.queues :
    name => {
      id = queue.id
      name = queue.name
      topic = queue.topic
      max_retries = queue.max_retries
    }
  }
  sensitive = false
}

# Security Configuration
output "security_config" {
  description = "Security configuration details"
  value = {
    api_shield_enabled = cloudflare_api_shield.api_shield.enabled
    rate_limits = {
      gateway = cloudflare_rate_limit.api_rate_limits["gateway"].threshold
      session = cloudflare_rate_limit.api_rate_limits["session"].threshold
      memory = cloudflare_rate_limit.api_rate_limits["memory"].threshold
      escalation = cloudflare_rate_limit.api_rate_limits["escalation"].threshold
      ai = cloudflare_rate_limit.api_rate_limits["ai"].threshold
      assets = cloudflare_rate_limit.api_rate_limits["assets"].threshold
    }
    banned_ips = var.banned_ips
  }
  sensitive = false
}

# Monitoring Configuration
output "monitoring_info" {
  description = "Monitoring and analytics configuration"
  value = {
    enabled = var.enable_monitoring
    log_retention_days = var.log_retention_days
    metric_retention_days = var.metric_retention_days
    cost_alert_threshold = var.cost_alert_threshold
  }
  sensitive = false
}

# Auto-scaling Configuration
output "scaling_info" {
  description = "Auto-scaling configuration"
  value = {
    enabled = var.auto_scale
    min_replicas = var.min_replicas
    max_replicas = var.max_replicas
    cpu_threshold = var.cpu_threshold
    memory_threshold = var.memory_threshold
    request_threshold = var.request_threshold
  }
  sensitive = false
}

# Cache Configuration
output "cache_info" {
  description = "Caching and CDN configuration"
  value = {
    enabled = var.cdn_enabled
    default_ttl = var.cache_ttl_default
    static_ttl = var.cache_ttl_static
    api_ttl = var.cache_ttl_api
    compression = {
      gzip = var.gzip_compression
      brotli = var.brotli_compression
    }
    protocols = {
      http2 = var.http2_enabled
      http3 = var.http3_enabled
      ipv6 = var.ipv6_enabled
    }
  }
  sensitive = false
}

# Resource Names
output "resource_names" {
  description = "Generated resource names for easy reference"
  value = local.resource_names
}

# Environment Information
output "environment_info" {
  description = "Current deployment environment information"
  value = {
    environment = terraform.workspace
    replica_count = local.current_env.replica_count
    log_level = local.current_env.log_level
    enable_metrics = local.current_env.enable_metrics
  }
  sensitive = false
}

# Terraform State Information
output "terraform_state" {
  description = "Terraform state information"
  value = {
    backend = {
      type = "local"
      path = "terraform.tfstate"
    }
  }
  sensitive = false
}

# Cost Estimates
output "cost_estimate" {
  description = "Estimated monthly costs"
  value = {
    workers = length(local.workers) * 20  # $20 per worker per month
    databases = length(cloudflare_database.d1_databases) * 5  # $5 per DB per month
    storage = length(cloudflare_r2_bucket.r2_buckets) * 10  # $10 per bucket per month
    queues = length(cloudflare_queue.queues) * 2  # $2 per queue per month
    total = (length(local.workers) * 20) +
            (length(cloudflare_database.d1_databases) * 5) +
            (length(cloudflare_r2_bucket.r2_buckets) * 10) +
            (length(cloudflare_queue.queues) * 2)
  }
  sensitive = false
}