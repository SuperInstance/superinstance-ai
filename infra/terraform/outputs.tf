# Output Values for SuperInstance.AI Infrastructure
# These outputs are used by other Terraform configurations and scripts

output "account_id" {
  description = "Cloudflare Account ID"
  value       = var.account_id
}

output "environment" {
  description = "Current deployment environment"
  value       = var.environment
}

output "zone_id" {
  description = "Cloudflare Zone ID"
  value       = data.cloudflare_zone.main.id
}

# Worker URLs
output "gateway_url" {
  description = "Gateway worker URL"
  value       = var.environment == "production" ? "https://api.${var.domain}" : "https://api-${var.environment}.${var.domain}"
}

output "session_worker_url" {
  description = "Session worker URL"
  value       = "https://${var.session_worker_name}.${var.domain}"
}

output "memory_worker_url" {
  description = "Memory worker URL"
  value       = "https://${var.memory_worker_name}.${var.domain}"
}

output "escalation_worker_url" {
  description = "Escalation worker URL"
  value       = "https://${var.escalation_worker_name}.${var.domain}"
}

output "training_collector_url" {
  description = "Training collector URL"
  value       = "https://${var.training_collector_worker_name}.${var.domain}"
}

output "godot_integration_url" {
  description = "Godot integration URL"
  value       = "https://${var.godot_integration_worker_name}.${var.domain}"
}

output "asset_3d_url" {
  description = "3D asset worker URL"
  value       = "https://${var.asset_3d_worker_name}.${var.domain}"
}

output "asset_audio_url" {
  description = "Audio asset worker URL"
  value       = "https://${var.asset_audio_worker_name}.${var.domain}"
}

output "bazaar_url" {
  description = "Bazaar marketplace URL"
  value       = "https://${var.bazaar_worker_name}.${var.domain}"
}

output "gamification_url" {
  description = "Gamification worker URL"
  value       = "https://${var.gamification_worker_name}.${var.domain}"
}

output "mcp_server_url" {
  description = "MCP server URL"
  value       = "https://${var.mcp_server_worker_name}.${var.domain}"
}

# Database IDs
output "d1_session_database_id" {
  description = "D1 Session database ID"
  value       = try(cloudflare_d1_database.session[0].id, "")
}

output "d1_memory_database_id" {
  description = "D1 Memory database ID"
  value       = try(cloudflare_d1_database.memory[0].id, "")
}

output "d1_training_database_id" {
  description = "D1 Training database ID"
  value       = try(cloudflare_d1_database.training[0].id, "")
}

output "d1_bazaar_database_id" {
  description = "D1 Bazaar database ID"
  value       = try(cloudflare_d1_database.bazaar[0].id, "")
}

output "d1_gamification_database_id" {
  description = "D1 Gamification database ID"
  value       = try(cloudflare_d1_database.gamification[0].id, "")
}

# KV Namespace IDs
output "kv_rate_limit_id" {
  description = "Rate limit KV namespace ID"
  value       = try(cloudflare_workers_kv_namespace.rate_limit[0].id, "")
}

output "kv_cache_id" {
  description = "Cache KV namespace ID"
  value       = try(cloudflare_workers_kv_namespace.cache[0].id, "")
}

output "kv_session_cache_id" {
  description = "Session cache KV namespace ID"
  value       = try(cloudflare_workers_kv_namespace.session_cache[0].id, "")
}

output "kv_gap_cache_id" {
  description = "Gap vector cache KV namespace ID"
  value       = try(cloudflare_workers_kv_namespace.gap_cache[0].id, "")
}

# R2 Bucket IDs
output "r2_assets_id" {
  description = "R2 Assets bucket ID"
  value       = try(cloudflare_r2_bucket.assets[0].id, "")
}

output "r2_projects_id" {
  description = "R2 Projects bucket ID"
  value       = try(cloudflare_r2_bucket.projects[0].id, "")
}

output "r2_backups_id" {
  description = "R2 Backups bucket ID"
  value       = try(cloudflare_r2_bucket.backups[0].id, "")
}

output "r2_models_id" {
  description = "R2 Models bucket ID"
  value       = try(cloudflare_r2_bucket.models[0].id, "")
}

# Vectorize Index IDs
output "vectorize_memory_index_id" {
  description = "Vectorize memory embeddings index ID"
  value       = try(cloudflare_vectorize_index.memory[0].id, "")
}

output "vectorize_assets_index_id" {
  description = "Vectorize assets search index ID"
  value       = try(cloudflare_vectorize_index.assets[0].id, "")
}

output "vectorize_bazaar_index_id" {
  description = "Vectorize bazaar search index ID"
  value       = try(cloudflare_vectorize_index.bazaar[0].id, "")
}

# Custom Domains
output "api_domain" {
  description = "API custom domain"
  value       = "api.${var.domain}"
}

output "workers_domain" {
  description = "Workers subdomain"
  value       = "workers.${var.domain}"
}

# Monitoring Endpoints
output "grafana_url" {
  description = "Grafana dashboard URL"
  value       = var.environment == "production" ? "https://grafana.${var.domain}" : "https://grafana-${var.environment}.${var.domain}"
}

output "prometheus_url" {
  description = "Prometheus metrics URL"
  value       = "https://prometheus.${var.domain}/metrics"
}

# Analytics IDs
output "analytics_script_id" {
  description = "Cloudflare Analytics Engine script ID"
  value       = try(cloudflare_worker_script.analytics[0].id, "")
}

# Health Check Endpoints
output "health_check_url" {
  description = "Health check endpoint URL"
  value       = "${output.gateway_url.value}/health"
}
