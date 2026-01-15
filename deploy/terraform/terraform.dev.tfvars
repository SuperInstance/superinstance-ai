# =============================================================================
# SuperInstance.AI - Development Environment Variables
# Apply with: terraform apply -var-file=terraform.dev.tfvars -var environment=dev
# =============================================================================

# Cloudflare Configuration
cloudflare_account_id = "your-cloudflare-account-id"
cloudflare_api_token = "your-cloudflare-api-token"
cloudflare_zone_id = "your-cloudflare-zone-id"
cloudflare_domain = "dev.superinstance.ai"

# Development Settings
enable_monitoring = false
log_retention_days = 3
metric_retention_days = 7

# Development Security
enable_security_compliance = false
enable_waf = false
waf_mode = "monitoring"
enable_ddos_protection = false

# Development Scaling
auto_scale = false
min_replicas = 1
max_replicas = 3
cpu_threshold = 80
memory_threshold = 90

# Development Cache
cache_ttl_default = 300
cache_ttl_static = 3600
cache_ttl_api = 60
cdn_enabled = true

# Development Backup
enable_backup = false
backup_retention_days = 3

# Development Features
gzip_compression = true
brotli_compression = false
http2_enabled = true
http3_enabled = false
ipv6_enabled = true

# Security Headers (less strict for development)
security_headers = {
  strict_transport_security = "max-age=86400; includeSubDomains"
  x_content_type_options = "nosniff"
  x_frame_options = "SAMEORIGIN"
  x_xss_protection = "1; mode=block"
  referrer_policy = "strict-origin-when-cross-origin"
  permissions_policy = "geolocation=(), microphone=(), camera=()"
  content_security_policy = "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self' *"
}