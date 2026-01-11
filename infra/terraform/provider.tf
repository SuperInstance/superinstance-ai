# Terraform Provider Configuration for SuperInstance.AI
# Cloudflare Provider for Workers, D1, KV, R2, and Vectorize

terraform {
  required_version = ">= 1.5.0"

  required_providers {
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 4.20"
    }
  }

  backend "http" {
    # State backend configuration - use Terraform Cloud or remote state for production
    # For local development, state will be stored in terraform.tfstate
  }
}

provider "cloudflare" {
  api_token = var.cloudflare_api_token
}

# Variable definitions are in variables.tf
# Output definitions are in outputs.tf
