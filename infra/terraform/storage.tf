# Cloudflare R2 Storage Resources
# Defines all R2 buckets for object storage

# Assets Bucket - Stores generated assets (3D models, audio, textures)
resource "cloudflare_r2_bucket" "assets" {
  account_id = var.account_id
  name       = "${local.prefix}-assets"
  location   = "ENAM"  # East North America (default)

  lifecycle_rule {
    enabled = true

    # Transition older assets to infrequent access
    transition {
      days          = 30
      storage_class = "infrequent-access"
    }

    # Delete unrecoverable versions after retention period
    noncurrent_version_expiration {
      noncurrent_days = var.backup_retention_days
    }
  }
}

# Projects Bucket - Stores user project files
resource "cloudflare_r2_bucket" "projects" {
  account_id = var.account_id
  name       = "${local.prefix}-projects"
  location   = "ENAM"

  lifecycle_rule {
    enabled = true

    # Archive inactive projects
    transition {
      days          = 90
      storage_class = "archive"
    }
  }

  # Enable versioning for project files
  versioning {
    enabled = true
  }
}

# Backups Bucket - Stores database backups and system backups
resource "cloudflare_r2_bucket" "backups" {
  account_id = var.account_id
  name       = "${local.prefix}-backups"
  location   = "WNAM"  # West North America for geographic distribution

  lifecycle_rule {
    enabled = true

    # Expire old backups
    expiration {
      days = var.backup_retention_days
    }

    # Transition to cold storage
    transition {
      days          = 7
      storage_class = "cold"
    }
  }
}

# Models Bucket - Stores AI model weights and fine-tuned adapters
resource "cloudflare_r2_bucket" "models" {
  account_id = var.account_id
  name       = "${local.prefix}-models"
  location   = "ENAM"

  lifecycle_rule {
    enabled = true
  }
}

# Logs Bucket - Stores application and system logs
resource "cloudflare_r2_bucket" "logs" {
  account_id = var.account_id
  name       = "${local.prefix}-logs"
  location   = "WNAM"

  lifecycle_rule {
    enabled = true

    # Expire old logs
    expiration {
      days = 90
    }
  }
}

# Cache Bucket - Stores cached content for performance
resource "cloudflare_r2_bucket" "cache" {
  account_id = var.account_id
  name       = "${local.prefix}-cache"
  location   = "ENAM"

  lifecycle_rule {
    enabled = true

    # Expire cache entries
    expiration {
      days = 7
    }
  }
}

# R2 Bucket CORS Configuration
resource "cloudflare_r2_bucket_cors_configuration" "assets_cors" {
  bucket_id = cloudflare_r2_bucket.assets.id

  cors_rule {
    allowed_origins = ["https://*.${var.domain}", "https://${var.domain}"]
    allowed_methods = ["GET", "HEAD", "OPTIONS"]
    allowed_headers = ["*"]
    max_age_seconds = 3600
  }
}

resource "cloudflare_r2_bucket_cors_configuration" "projects_cors" {
  bucket_id = cloudflare_r2_bucket.projects.id

  cors_rule {
    allowed_origins = ["https://*.${var.domain}", "https://${var.domain}"]
    allowed_methods = ["GET", "PUT", "POST", "DELETE", "HEAD", "OPTIONS"]
    allowed_headers = ["*"]
    expose_headers  = ["ETag"]
    max_age_seconds = 3600
  }
}

# R2 Bucket Public Access Configuration
resource "cloudflare_r2_bucket_public_access_block" "assets_public" {
  bucket_id = cloudflare_r2_bucket.assets.id
  # Block public access - use Workers for serving
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# R2 Custom Domain for Assets
resource "cloudflare_r2_bucket_custom_domain" "assets_domain" {
  account_id = var.account_id
  bucket_id  = cloudflare_r2_bucket.assets.id
  domain     = "assets.${var.domain}"

  # Use Workers for custom domain routing
  enabled    = true
}

# KV Namespaces for caching
resource "cloudflare_workers_kv_namespace" "cache" {
  account_id = var.account_id
  title      = "${local.prefix}-cache"
}

resource "cloudflare_workers_kv_namespace" "session_cache" {
  account_id = var.account_id
  title      = "${local.prefix}-session-cache"
}

resource "cloudflare_workers_kv_namespace" "gap_cache" {
  account_id = var.account_id
  title      = "${local.prefix}-gap-cache"
}

# KV Bindings to Workers
resource "cloudflare_worker_binding" "gateway_kv" {
  name        = "RATE_LIMIT_KV"
  namespace_id = cloudflare_workers_kv_namespace.rate_limit.id
  type        = "kv_namespace"
  script_name = cloudflare_worker_script.gateway.name
}

resource "cloudflare_worker_binding" "cache_kv" {
  name        = "CACHE_KV"
  namespace_id = cloudflare_workers_kv_namespace.cache.id
  type        = "kv_namespace"
  script_name = cloudflare_worker_script.gateway.name
}

resource "cloudflare_worker_binding" "session_cache_kv" {
  name        = "SESSION_CACHE_KV"
  namespace_id = cloudflare_workers_kv_namespace.session_cache.id
  type        = "kv_namespace"
  script_name = cloudflare_worker_script.session.name
}

resource "cloudflare_worker_binding" "memory_cache_kv" {
  name        = "CACHE_KV"
  namespace_id = cloudflare_workers_kv_namespace.cache.id
  type        = "kv_namespace"
  script_name = cloudflare_worker_script.memory.name
}
