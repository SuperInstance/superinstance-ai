# =============================================================================
# SuperInstance.AI - Production Environment Variables
# Apply with: terraform apply -var-file=terraform.tfvars
# =============================================================================

# Cloudflare Configuration
cloudflare_account_id = "your-cloudflare-account-id"
cloudflare_api_token = "your-cloudflare-api-token"
cloudflare_zone_id = "your-cloudflare-zone-id"
cloudflare_domain = "superinstance.ai"

# Enhanced Security Configuration
enable_security_compliance = true
banned_ips = "1.2.3.4,5.6.7.8,9.10.11.12,13.14.15.16"
enable_waf = true
waf_mode = "managed"
enable_ddos_protection = true
enable_bot_management = true
geo_restrictions = false
allowed_countries = []

# Monitoring and Analytics
enable_monitoring = true
log_retention_days = 30
metric_retention_days = 90
cost_alert_threshold = 5000

# Auto-scaling Configuration
auto_scale = true
min_replicas = 1
max_replicas = 10
cpu_threshold = 70
memory_threshold = 80
request_threshold = 1000

# Cache Configuration
cache_ttl_default = 3600
cache_ttl_static = 86400
cache_ttl_api = 300
cdn_enabled = true
gzip_compression = true
brotli_compression = true
http2_enabled = true
http3_enabled = true
ipv6_enabled = true

# Backup Configuration
enable_backup = true
backup_retention_days = 30
backup_schedule = "0 2 * * *"

# Security Headers
security_headers = {
  strict_transport_security = "max-age=31536000; includeSubDomains; preload; always"
  x_content_type_options = "nosniff"
  x_frame_options = "DENY"
  x_xss_protection = "1; mode=block"
  referrer_policy = "strict-origin-when-cross-origin"
  permissions_policy = "geolocation=(), microphone=(), camera=(), payment=(), usb=()"
  content_security_policy = "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' 'https://*.cloudflare.com'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self' https://*.cloudflare.com https://*.cloudflareaccess.com wss:; font-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'"
}