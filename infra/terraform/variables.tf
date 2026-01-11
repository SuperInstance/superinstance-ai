# Input Variables for SuperInstance.AI Infrastructure

variable "cloudflare_api_token" {
  type        = string
  description = "Cloudflare API token with appropriate permissions"
  sensitive   = true
}

variable "account_id" {
  type        = string
  description = "Cloudflare Account ID"
}

variable "environment" {
  type        = string
  description = "Deployment environment (production, staging, development)"
  default     = "production"

  validation {
    condition     = contains(["production", "staging", "development"], var.environment)
    error_message = "Environment must be one of: production, staging, development."
  }
}

variable "domain" {
  type        = string
  description = "Primary domain for SuperInstance.AI"
  default     = "superinstance.ai"
}

variable "staging_domain" {
  type        = string
  description = "Staging subdomain"
  default     = "staging.superinstance.ai"
}

variable "development_domain" {
  type        = string
  description = "Development subdomain"
  default     = "dev.superinstance.ai"
}

# Worker Configuration Variables
variable "gateway_worker_name" {
  type        = string
  description = "Name of the gateway worker"
  default     = "superinstance-gateway"
}

variable "session_worker_name" {
  type        = string
  description = "Name of the session worker"
  default     = "superinstance-session"
}

variable "memory_worker_name" {
  type        = string
  description = "Name of the memory worker"
  default     = "superinstance-memory"
}

variable "escalation_worker_name" {
  type        = string
  description = "Name of the escalation worker"
  default     = "superinstance-escalation"
}

variable "training_collector_worker_name" {
  type        = string
  description = "Name of the training collector worker"
  default     = "superinstance-training-collector"
}

variable "godot_integration_worker_name" {
  type        = string
  description = "Name of the Godot integration worker"
  default     = "superinstance-godot-integration"
}

variable "asset_3d_worker_name" {
  type        = string
  description = "Name of the 3D asset worker"
  default     = "superinstance-asset-3d"
}

variable "asset_audio_worker_name" {
  type        = string
  description = "Name of the audio asset worker"
  default     = "superinstance-asset-audio"
}

variable "bazaar_worker_name" {
  type        = string
  description = "Name of the bazaar marketplace worker"
  default     = "superinstance-bazaar"
}

variable "gamification_worker_name" {
  type        = string
  description = "Name of the gamification worker"
  default     = "superinstance-gamification"
}

variable "mcp_server_worker_name" {
  type        = string
  description = "Name of the MCP server worker"
  default     = "superinstance-mcp-server"
}

# Monitoring Variables
variable "alert_email" {
  type        = string
  description = "Email address for critical alerts"
  default     = "alerts@superinstance.ai"
}

variable "slack_webhook_url" {
  type        = string
  description = "Slack webhook URL for notifications"
  sensitive   = true
  default     = ""
}

variable "pagerduty_integration_key" {
  type        = string
  description = "PagerDuty integration key for critical alerts"
  sensitive   = true
  default     = ""
}

# Rate Limiting Variables
variable "default_rate_limit" {
  type        = number
  description = "Default rate limit per minute"
  default     = 100
}

variable "rate_limit_window" {
  type        = number
  description = "Rate limit window in seconds"
  default     = 60
}

# Backup Variables
variable "backup_enabled" {
  type        = bool
  description = "Enable automated backups"
  default     = true
}

variable "backup_retention_days" {
  type        = number
  description = "Number of days to retain backups"
  default     = 30
}

# Geographic Routing
variable "enable_geo_routing" {
  type        = bool
  description = "Enable geographic-based routing"
  default     = true
}

variable "primary_region" {
  type        = string
  description = "Primary region for deployment"
  default     = "wnam"  # North America West
}
