# =============================================================================
# SuperInstance.AI - Terraform Provider Configuration
# Provider settings and backend configuration
# =============================================================================

terraform {
  required_providers {
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 4.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.0"
    }
    tls = {
      source  = "hashicorp/tls"
      version = "~> 4.0"
    }
  }

  required_version = ">= 1.0"

  # Configure backend for state management
  backend "s3" {
    # S3 bucket configuration for remote state management
    # Enable this when using remote state in production
    # bucket = "superinstance-terraform-state"
    # key    = "prod/terraform.tfstate"
    # region = "us-east-1"
    # dynamodb_table = "superinstance-terraform-locks"
    # encrypt = true

    # For local development, comment out the S3 backend above
    # and use the default local backend
  }
}

# Configure Cloudflare Provider
provider "cloudflare" {
  api_token = var.cloudflare_api_token
  account_id = var.cloudflare_account_id
}

# Configure random provider
provider "random" {
  # No special configuration needed
}

# Configure TLS provider for certificates
provider "tls" {
  # No special configuration needed
}

# Configure AWS provider for additional resources if needed
provider "aws" {
  region = var.aws_region
  assume_role {
    role_arn = var.aws_iam_role_arn
  }
}

# Configure additional providers as needed
provider "google" {
  credentials = file(var.gcp_service_account_key)
  project     = var.gcp_project_id
}

# Configure Azure provider if needed
provider "azurerm" {
  features {}
}