# Custom Domain Configuration for SuperInstance.AI
# Defines custom domains and routing configuration

# API Gateway Domain
resource "cloudflare_workers_custom_domain" "api_gateway" {
  account_id = var.account_id
  name       = "api.${var.domain}"
  service    = cloudflare_worker_script.gateway.name
  environment = "production"
}

# Staging API Domain
resource "cloudflare_workers_custom_domain" "api_gateway_staging" {
  count      = var.environment == "staging" || var.environment == "production" ? 1 : 0
  account_id = var.account_id
  name       = "api-staging.${var.domain}"
  service    = "${cloudflare_worker_script.gateway.name}-staging"
  environment = "staging"
}

# Development API Domain
resource "cloudflare_workers_custom_domain" "api_gateway_dev" {
  count      = var.environment == "development" || var.environment == "production" ? 1 : 0
  account_id = var.account_id
  name       = "api-dev.${var.domain}"
  service    = "${cloudflare_worker_script.gateway.name}-dev"
  environment = "development"
}

# Worker-specific domains
resource "cloudflare_workers_custom_domain" "session_service" {
  account_id = var.account_id
  name       = "${cloudflare_worker_script.session.name}.${var.domain}"
  service    = cloudflare_worker_script.session.name
  environment = "production"
}

resource "cloudflare_workers_custom_domain" "memory_service" {
  account_id = var.account_id
  name       = "${cloudflare_worker_script.memory.name}.${var.domain}"
  service    = cloudflare_worker_script.memory.name
  environment = "production"
}

resource "cloudflare_workers_custom_domain" "escalation_service" {
  account_id = var.account_id
  name       = "${cloudflare_worker_script.escalation.name}.${var.domain}"
  service    = cloudflare_worker_script.escalation.name
  environment = "production"
}

resource "cloudflare_workers_custom_domain" "bazaar_service" {
  account_id = var.account_id
  name       = "bazaar.${var.domain}"
  service    = cloudflare_worker_script.bazaar.name
  environment = "production"
}

# DNS Records for service discovery
resource "cloudflare_record" "api_gateway" {
  zone_id = data.cloudflare_zone.main.id
  name    = "api"
  type    = "CNAME"
  value   = "${cloudflare_worker_script.gateway.name}.workers.${data.cloudflare_zone.main.name}"
  ttl     = 300
  proxied = true
}

resource "cloudflare_record" "session_service_dns" {
  zone_id = data.cloudflare_zone.main.id
  name    = cloudflare_worker_script.session.name
  type    = "CNAME"
  value   = "${cloudflare_worker_script.session.name}.workers.${data.cloudflare_zone.main.name}"
  ttl     = 300
  proxied = true
}

resource "cloudflare_record" "memory_service_dns" {
  zone_id = data.cloudflare_zone.main.id
  name    = cloudflare_worker_script.memory.name
  type    = "CNAME"
  value   = "${cloudflare_worker_script.memory.name}.workers.${data.cloudflare_zone.main.name}"
  ttl     = 300
  proxied = true
}

resource "cloudflare_record" "escalation_service_dns" {
  zone_id = data.cloudflare_zone.main.id
  name    = cloudflare_worker_script.escalation.name
  type    = "CNAME"
  value   = "${cloudflare_worker_script.escalation.name}.workers.${data.cloudflare_zone.main.name}"
  ttl     = 300
  proxied = true
}

resource "cloudflare_record" "bazaar_service_dns" {
  zone_id = data.cloudflare_zone.main.id
  name    = "bazaar"
  type    = "CNAME"
  value   = "${cloudflare_worker_script.bazaar.name}.workers.${data.cloudflare_zone.main.name}"
  ttl     = 300
  proxied = true
}

# Load Balancer Configuration (for multi-region deployment)
resource "cloudflare_load_balancer" "api_load_balancer" {
  count      = var.enable_geo_routing ? 1 : 0
  account_id = var.account_id
  name       = "${local.prefix}-api-lb"
  zone       = data.cloudflare_zone.main.id

  fallback_pool_id = cloudflare_load_balancer_pool.primary[0].id

  # Default pool
  default_pool_ids = [
    cloudflare_load_balancer_pool.primary[0].id
  ]

  # Geographic routing
  region_pools {
    region = "WNAM"  # West North America
    pool_ids = [
      cloudflare_load_balancer_pool.primary[0].id
    ]
  }

  region_pools {
    region = "ENAM"  # East North America
    pool_ids = [
      cloudflare_load_balancer_pool.primary[0].id
    ]
  }

  # Health check
  health_check_id = cloudflare_load_balancer_check.api_health[0].id

  # Steering policy
  steering_policy = "geo"
}

# Load Balancer Pool
resource "cloudflare_load_balancer_pool" "primary" {
  count      = var.enable_geo_routing ? 1 : 0
  account_id = var.account_id
  name       = "${local.prefix}-primary-pool"

  # Origin servers (Workers)
  origins {
    name    = "gateway-worker"
    address = "${cloudflare_worker_script.gateway.name}.workers.${data.cloudflare_zone.main.name}"
    enabled = true
  }

  # Health check configuration
  check_regions    = ["WNAM", "ENAM"]
  origin_steering = {
    policy = "least_outstanding_requests"
  }
}

# Load Balancer Health Check
resource "cloudflare_load_balancer_check" "api_health" {
  count      = var.enable_geo_routing ? 1 : 0
  account_id = var.account_id
  name       = "${local.prefix}-api-health"

  description = "Health check for API gateway"

  # HTTP health check
  path    = "/health"
  method  = "GET"
  header {
    header = "User-Agent"
    values = ["Cloudflare-Health-Check"]
  }

  # Thresholds
  threshold    = 3
  interval     = 60
  timeout      = 5
  retries      = 2

  # Expected response
  expected_codes = "200,204"
  expected_body  = "\"status\":\"ok\""

  # Success conditions
  success_condition = "serving"
}

# DNS for Load Balancer
resource "cloudflare_record" "api_lb" {
  count      = var.enable_geo_routing ? 1 : 0
  zone_id    = data.cloudflare_zone.main.id
  name       = "api-lb"
  type       = "CNAME"
  value      = cloudflare_load_balancer.api_load_balancer[0].dns_name
  ttl        = 300
  proxied    = true
}

# Access Rules for API protection
resource "cloudflare_access_rule" "api_protection" {
  count      = var.environment == "production" ? 1 : 0
  zone_id    = data.cloudflare_zone.main.id
  mode       = "block"

  # Block known malicious IPs
  configuration {
    target = "ip"
    value  = "0.0.0.0/0"  # Placeholder - configure actual rules
  }

  # Rate limiting rules
  notes = "API access protection rules"
}

# Page Rules for caching
resource "cloudflare_page_rule" "api_cache" {
  zone_id  = data.cloudflare_zone.main.id
  target   = "api.${var.domain}/static/*"
  priority = 1

  actions {
    cache_level        = "cache_everything"
    edge_cache_ttl     = 86400  # 1 day
    browser_cache_ttl  = 3600   # 1 hour
  }
}

# DNS for Monitoring Services
resource "cloudflare_record" "grafana_dns" {
  count   = var.environment == "production" ? 1 : 0
  zone_id = data.cloudflare_zone.main.id
  name    = "grafana"
  type    = "CNAME"
  value   = "monitoring.${var.domain}"
  ttl     = 300
  proxied = true
}

resource "cloudflare_record" "prometheus_dns" {
  count   = var.environment == "production" ? 1 : 0
  zone_id = data.cloudflare_zone.main.id
  name    = "prometheus"
  type    = "CNAME"
  value   = "monitoring.${var.domain}"
  ttl     = 300
  proxied = true
}
