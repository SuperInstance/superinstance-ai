# =============================================================================
# SuperInstance.AI - Staging Environment Variables
# Apply with: terraform apply -var-file=terraform.staging.tfvars -var environment=staging
# =============================================================================

# Cloudflare Configuration
cloudflare_account_id = "your-cloudflare-account-id"
cloudflare_api_token = "your-cloudflare-api-token"
cloudflare_zone_id = "your-cloudflare-zone-id"
cloudflare_domain = "staging.superinstance.ai"

# Staging Settings
enable_monitoring = true
log_retention_days = 14
metric_retention_days = 45

# Staging Security
enable_security_compliance = true
enable_waf = true
waf_mode = "managed"
enable_ddos_protection = true

# Staging Scaling
auto_scale = true
min_replicas = 2
max_replicas = 5
cpu_threshold = 75
memory_threshold = 85

# Staging Cache
cache_ttl_default = 1800
cache_ttl_static = 43200
cache_ttl_api = 900
cdn_enabled = true

# Staging Backup
enable_backup = true
backup_retention_days = 14

# Staging Features
gzip_compression = true
brotli_compression = true
http2_enabled = true
http3_enabled = true
ipv6_enabled = true

# Security Headers (production-level but staging-specific)
security_headers = {
  strict_transport_security = "max-age=31536000; includeSubDomains; preload"
  x_content_type_options = "nosniff"
  x_frame_options = "DENY"
  x_xss_protection = "1; mode=block"
  referrer_policy = "strict-origin-when-cross-origin"
  permissions_policy = "geolocation=(), microphone=(), camera=()"
  content_security_policy = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self' https://*.cloudflare.com; font-src 'self' data:; object-src 'none'; base-uri 'self'"
}