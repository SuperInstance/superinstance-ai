# =============================================================================
# SuperInstance.AI - Terraform Variables
# Configuration variables for Cloudflare Infrastructure
# =============================================================================

variable "cloudflare_account_id" {
  description = "Cloudflare Account ID"
  type        = string
  sensitive   = true
}

variable "cloudflare_api_token" {
  description = "Cloudflare API Token with required permissions"
  type        = string
  sensitive   = true
}

variable "cloudflare_zone_id" {
  description = "Cloudflare Zone ID for the SuperInstance domain"
  type        = string
}

variable "cloudflare_domain" {
  description = "Primary domain for SuperInstance"
  type        = string
  default     = "superinstance.ai"
}

variable "banned_ips" {
  description = "Comma-separated list of banned IP addresses"
  type        = string
  default     = "1.2.3.4,5.6.7.8"
}

variable "enable_monitoring" {
  description = "Enable advanced monitoring and analytics"
  type        = bool
  default     = true
}

variable "enable_security_compliance" {
  description = "Enable advanced security and compliance features"
  type        = bool
  default     = true
}

variable "enable_backup" {
  description = "Enable automated backup systems"
  type        = bool
  default     = true
}

variable "backup_retention_days" {
  description = "Number of days to retain backup data"
  type        = number
  default     = 30
}

variable "backup_schedule" {
  description = "Backup schedule in cron format"
  type        = string
  default     = "0 2 * * *"  # Daily at 2 AM UTC
}

variable "log_retention_days" {
  description = "Number of days to retain log data"
  type        = number
  default     = 7
}

variable "metric_retention_days" {
  description = "Number of days to retain metric data"
  type        = number
  default     = 90
}

variable "cost_alert_threshold" {
  description = "Monthly cost alert threshold in USD"
  type        = number
  default     = 1000
}

variable "auto_scale" {
  description = "Enable automatic scaling based on demand"
  type        = bool
  default     = true
}

variable "min_replicas" {
  description = "Minimum number of replicas per worker"
  type        = number
  default     = 1
}

variable "max_replicas" {
  description = "Maximum number of replicas per worker"
  type        = number
  default     = 10
}

variable "cpu_threshold" {
  description = "CPU threshold for auto-scaling (percentage)"
  type        = number
  default     = 70
}

variable "memory_threshold" {
  description = "Memory threshold for auto-scaling (percentage)"
  type        = number
  default     = 80
}

variable "request_threshold" {
  description = "Request threshold for auto-scaling (RPM)"
  type        = number
  default     = 1000
}

variable "cache_ttl_default" {
  description = "Default cache TTL in seconds"
  type        = number
  default     = 3600
}

variable "cache_ttl_static" {
  description = "Static asset cache TTL in seconds"
  type        = number
  default     = 86400
}

variable "cache_ttl_api" {
  description = "API response cache TTL in seconds"
  type        = number
  default     = 300
}

variable "enable_waf" {
  description = "Enable Web Application Firewall"
  type        = bool
  default     = true
}

variable "waf_mode" {
  description = "WAF mode: managed, disabled, or monitoring"
  type        = string
  default     = "managed"
}

variable "enable_ddos_protection" {
  description = "Enable Cloudflare DDoS Protection"
  type        = bool
  default     = true
}

variable "enable_bot_management" {
  description = "Enable bot management"
  type        = bool
  default     = true
}

variable "geo_restrictions" {
  description = "Enable geographic access restrictions"
  type        = bool
  default     = false
}

variable "allowed_countries" {
  description = "List of allowed country codes"
  type        = list(string)
  default     = []
}

variable "cdn_enabled" {
  description = "Enable CDN and caching optimizations"
  type        = bool
  default     = true
}

variable "gzip_compression" {
  description = "Enable Gzip compression"
  type        = bool
  default     = true
}

variable "brotli_compression" {
  description = "Enable Brotli compression"
  type        = bool
  default     = true
}

variable "http2_enabled" {
  description = "Enable HTTP/2"
  type        = bool
  default     = true
}

variable "http3_enabled" {
  description = "Enable HTTP/3 (QUIC)"
  type        = bool
  default     = true
}

variable "ipv6_enabled" {
  description = "Enable IPv6 support"
  type        = bool
  default     = true
}

variable "security_headers" {
  description = "Security headers configuration"
  type = object({
    strict_transport_security = string
    x_content_type_options = string
    x_frame_options = string
    x_xss_protection = string
    referrer_policy = string
    permissions_policy = string
    content_security_policy = string
  })
  default = {
    strict_transport_security = "max-age=31536000; includeSubDomains; preload"
    x_content_type_options = "nosniff"
    x_frame_options = "DENY"
    x_xss_protection = "1; mode=block"
    referrer_policy = "strict-origin-when-cross-origin"
    permissions_policy = "geolocation=(), microphone=(), camera=()"
    content_security_policy = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'"
  }
}