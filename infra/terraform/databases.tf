# Cloudflare D1 Database Resources
# Defines all D1 databases for the platform

# Session Database - Stores session state and metadata
resource "cloudflare_d1_database" "session" {
  account_id = var.account_id
  name       = "${local.prefix}-sessions"
  # Note: Database creation is managed by Wrangler
  # This resource tracks the database for Terraform state
}

# Memory Database - Hierarchical memory storage
resource "cloudflare_d1_database" "memory" {
  account_id = var.account_id
  name       = "${local.prefix}-memory"
}

# Training Database - Decision and outcome data
resource "cloudflare_d1_database" "training" {
  account_id = var.account_id
  name       = "${local.prefix}-training"
}

# Bazaar Database - Marketplace listings and transactions
resource "cloudflare_d1_database" "bazaar" {
  account_id = var.account_id
  name       = "${local.prefix}-bazaar"
}

# Gamification Database - User progress and achievements
resource "cloudflare_d1_database" "gamification" {
  account_id = var.account_id
  name       = "${local.prefix}-gamification"
}

# Analytics Database - Platform analytics
resource "cloudflare_d1_database" "analytics" {
  account_id = var.account_id
  name       = "${local.prefix}-analytics"
}

# D1 Database Bindings for Workers
# These bindings are configured in wrangler.toml files but tracked here

# Session Worker Bindings
resource "cloudflare_worker_binding" "session_d1" {
  name        = "DB"
  namespace_id = cloudflare_d1_database.session.id
  type        = "d1"
  script_name = cloudflare_worker_script.session.name
}

# Memory Worker Bindings
resource "cloudflare_worker_binding" "memory_d1" {
  name        = "MEMORY_DB"
  namespace_id = cloudflare_d1_database.memory.id
  type        = "d1"
  script_name = cloudflare_worker_script.memory.name
}

# Training Worker Bindings
resource "cloudflare_worker_binding" "training_d1" {
  name        = "TRAINING_DB"
  namespace_id = cloudflare_d1_database.training.id
  type        = "d1"
  script_name = cloudflare_worker_script.training_collector.name
}

# Bazaar Worker Bindings
resource "cloudflare_worker_binding" "bazaar_d1" {
  name        = "BAZAAR_DB"
  namespace_id = cloudflare_d1_database.bazaar.id
  type        = "d1"
  script_name = cloudflare_worker_script.bazaar.name
}

# Gamification Worker Bindings
resource "cloudflare_worker_binding" "gamification_d1" {
  name        = "GAMIFICATION_DB"
  namespace_id = cloudflare_d1_database.gamification.id
  type        = "d1"
  script_name = cloudflare_worker_script.gamification.name
}

# D1 Database Backup Configuration
resource "cloudflare_d1_database_backup" "session_backup" {
  count      = var.backup_enabled ? 1 : 0
  account_id = var.account_id
  database_id = cloudflare_d1_database.session.id

  retention_days = var.backup_retention_days
  enabled        = true
}

resource "cloudflare_d1_database_backup" "memory_backup" {
  count      = var.backup_enabled ? 1 : 0
  account_id = var.account_id
  database_id = cloudflare_d1_database.memory.id

  retention_days = var.backup_retention_days
  enabled        = true
}

resource "cloudflare_d1_database_backup" "training_backup" {
  count      = var.backup_enabled ? 1 : 0
  account_id = var.account_id
  database_id = cloudflare_d1_database.training.id

  retention_days = var.backup_retention_days
  enabled        = true
}

# D1 Database Restore Points
resource "cloudflare_d1_database_restore" "session_restore" {
  count       = var.backup_enabled ? 1 : 0
  account_id  = var.account_id
  database_id = cloudflare_d1_database.session.id
  timestamp   = timestamp()  # Creates a restore point at apply time
}
