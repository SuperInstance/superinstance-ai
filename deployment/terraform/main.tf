# Terraform main configuration for SuperInstance.AI Edge-Native Infrastructure

terraform {
  required_version = "~> 1.5"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
    kubernetes = {
      source  = "hashicorp/kubernetes"
      version = "~> 2.11"
    }
    helm = {
      source  = "hashicorp/helm"
      version = "~> 2.6"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.5"
    }
  }
}

# Provider configuration
provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Project     = "SuperInstance.AI"
      Environment = var.environment
      ManagedBy   = "Terraform"
    }
  }
}

# Generate random suffix for unique resource naming
resource "random_suffix" "suffix" {
  length  = 8
  lower   = true
  upper   = false
  numeric = false
}

# EKS Cluster
module "eks" {
  source  = "terraform-aws-modules/eks/aws"
  version = "~> 19.15"

  cluster_name    = "superinstance-edge-native-${var.environment}-${random_suffix.suffix.result}"
  cluster_version = "1.27"

  vpc_id     = module.vpc.vpc_id
  subnet_ids = module.vpc.private_subnets

  # EKS Managed Node Groups
  eks_managed_node_groups = {
    edge-nodes = {
      min_size     = 3
      max_size     = 10
      desired_size = 3

      instance_type = "m5.large"
      disk_size     = 50

      labels = {
        role = "edge-nodes"
      }

      tags = {
        "k8s.io/cluster-autoscaler/enabled" = "true"
        "k8s.io/cluster-autoscaler/node-group" = "${local.cluster_name}-edge-nodes"
      }
    }

    worker-nodes = {
      min_size     = 2
      max_size     = 20
      desired_size = 5

      instance_type = "m5.xlarge"
      disk_size     = 100

      labels = {
        role = "worker-nodes"
      }

      tags = {
        "k8s.io/cluster-autoscaler/enabled" = "true"
        "k8s.io/cluster-autoscaler/node-group" = "${local.cluster_name}-worker-nodes"
      }
    }
  }

  # Cluster configuration
  cluster_endpoint_public_access  = true
  cluster_endpoint_private_access = false

  # AWS Auth config map
  aws_auth_roles = [
    {
      rolearn  = module.eks_blueprints_kubernetes_manifest.irsa_iam_role_arn
      username = "system:serviceaccount:superinstance:irsa-superinstance"
      groups   = ["system:masters"]
    }
  ]

  tags = {
    Environment = var.environment
  }
}

# Kubernetes provider configuration
provider "kubernetes" {
  host                   = module.eks.cluster_endpoint
  cluster_ca_certificate = base64decode(module.eks.cluster_certificate_authority[0].data)
  token                  = data.aws_eks_cluster_auth.this.token
}

provider "helm" {
  kubernetes {
    host                   = module.eks.cluster_endpoint
    cluster_ca_certificate = base64decode(module.eks.cluster_certificate_authority[0].data)
    token                  = data.aws_eks_cluster_auth.this.token
  }
}

# EKS Cluster authentication
data "aws_eks_cluster_auth" "this" {
  name = module.eks.cluster_name
}

# VPC Configuration
module "vpc" {
  source  = "terraform-aws-modules/vpc/aws"
  version = "~> 5.0"

  name = "superinstance-edge-native-vpc-${var.environment}"
  cidr = "10.0.0.0/16"

  azs = data.aws_availability_zones.available.names

  private_subnets = ["10.0.1.0/24", "10.0.2.0/24", "10.0.3.0/24"]
  public_subnets  = ["10.0.101.0/24", "10.0.102.0/24", "10.0.103.0/24"]

  enable_nat_gateway   = true
  single_nat_gateway   = true
  enable_dns_hostnames = true

  tags = {
    Environment = var.environment
  }
}

# Load Balancer Controller
module "lb_controller" {
  source  = "terraform-aws-modules/eks/aws//modules/aws-load-balancer-controller"
  version = "~> 20.0"

  cluster_name = module.eks.cluster_name
  cluster_identity_oidc_issuer = module.eks.cluster_oidc_issuer_url

  # IRSA configuration
  irsa_oidc_provider_arn = module.eks.oidc_provider_arn
  irsa_namespace = "kube-system"
  irsa_service_account_name = "aws-load-balancer-controller"

  controller_metrics_service_monitor = false

  tags = {
    Environment = var.environment
  }
}

# Helm Release for Cert-Manager
resource "helm_release" "cert_manager" {
  name       = "cert-manager"
  namespace  = "cert-manager"
  repository = "https://charts.jetstack.io"
  chart      = "cert-manager"
  version    = "v1.12.0"

  set {
    name  = "installCRDs"
    value = "true"
  }

  set {
    name  = "prometheus.enabled"
    value = "false"
  }

  depends_on = [
    module.eks
  ]
}

# Helm Release for Prometheus
resource "helm_release" "prometheus" {
  name       = "prometheus"
  namespace  = "monitoring"
  repository = "https://prometheus-community.github.io/helm-charts"
  chart      = "kube-prometheus-stack"
  version    = "45.2.1"

  set {
    name  = "grafana.enabled"
    value = "true"
  }

  set {
    name  = "prometheus.prometheusSpec.retention"
    value = "15d"
  }

  set {
    name  = "prometheus.prometheusSpec.scrapeInterval"
    value = "15s"
  }

  set {
    name  = "prometheus.prometheusSpec.storageSpec.volumeClaimTemplate.spec.resources.requests.storage"
    value = "50Gi"
  }

  depends_on = [
    module.eks,
    helm_release.cert_manager
  ]
}

# Helm Release for NGINX Ingress Controller
resource "helm_release" "nginx_ingress" {
  name       = "nginx-ingress"
  namespace  = "ingress-nginx"
  repository = "https://kubernetes.github.io/ingress-nginx"
  chart      = "ingress-nginx"
  version    = "4.5.2"

  set {
    name  = "controller.service.type"
    value = "LoadBalancer"
  }

  set {
    name  = "controller.metrics.enabled"
    value = "true"
  }

  set {
    name  = "controller.service.annotations.service\\.beta\\.kubernetes\\.io/aws-load-balancer-type"
    value = "nlb"
  }

  depends_on = [
    module.eks
  ]
}

# IAM Roles for Service Accounts
module "eks_blueprints_kubernetes_manifest" {
  source  = "cloudposse/eks-kubernetes-manifests/aws"
  version = "~> 0.10.0"

  depends_on = [
    module.eks
  ]
}

# CloudWatch Log Group for EKS
resource "aws_cloudwatch_log_group" "eks" {
  name              = "/aws/eks/${local.cluster_name}/cluster"
  retention_in_days = 7

  tags = {
    Environment = var.environment
  }
}

# Security Group for EKS Nodes
resource "aws_security_group" "eks_nodes" {
  name        = "eks-nodes-${local.cluster_name}"
  description = "Security group for EKS nodes"
  vpc_id      = module.vpc.vpc_id

  ingress {
    description = "Allow all traffic from cluster security group"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    self        = true
  }

  egress {
    description = "Allow all outbound traffic"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Environment = var.environment
    Name        = "eks-nodes"
  }
}

# S3 Bucket for Terraform State
resource "aws_s3_bucket" "terraform_state" {
  bucket = "superinstance-edge-native-terraform-state-${var.environment}"

  tags = {
    Environment = var.environment
  }
}

# S3 Bucket Versioning
resource "aws_s3_bucket_versioning" "terraform_state" {
  bucket = aws_s3_bucket.terraform_state.id
  versioning_configuration {
    status = "Enabled"
  }
}

# S3 Bucket Server-side Encryption
resource "aws_s3_bucket_server_side_encryption_configuration" "terraform_state" {
  bucket = aws_s3_bucket.terraform_state.id
  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}

# S3 Bucket Public Access Block
resource "aws_s3_bucket_public_access_block" "terraform_state" {
  bucket                  = aws_s3_bucket.terraform_state.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# DynamoDB Table for Terraform Lock State
resource "aws_dynamodb_table" "terraform_locks" {
  name         = "superinstance-edge-native-terraform-locks-${var.environment}"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "LockID"

  attribute {
    name = "LockID"
    type = "S"
  }

  tags = {
    Environment = var.environment
  }
}

# Local variables
locals {
  cluster_name = module.eks.cluster_name
}

# Data sources
data "aws_availability_zones" "available" {
  state = "available"
}

# Outputs
output "cluster_endpoint" {
  description = "EKS cluster endpoint"
  value       = module.eks.cluster_endpoint
}

output "cluster_name" {
  description = "EKS cluster name"
  value       = module.eks.cluster_name
}

output "kubeconfig" {
  description = "Kubeconfig for EKS cluster"
  value       = module.eks.kubeconfig
}

output "vpc_id" {
  description = "VPC ID"
  value       = module.vpc.vpc_id
}

output "private_subnets" {
  description = "Private subnet IDs"
  value       = module.vpc.private_subnets
}

output "load_balancer_dns" {
  description = "NGINX Ingress Load Balancer DNS"
  value       = helm_release.nginx_ingress.status[0].load_balancer[0].hostname
}

output "prometheus_url" {
  description = "Prometheus URL"
  value       = "http://${helm_release.prometheus.name}-monitoring.${helm_release.prometheus.namespace}.svc.cluster.local:9090"
}

output "grafana_url" {
  description = "Grafana URL"
  value       = "http://${helm_release.prometheus.name}-grafana.${helm_release.prometheus.namespace}.svc.cluster.local:3000"
}

output "terraform_state_bucket" {
  description = "Terraform state S3 bucket name"
  value       = aws_s3_bucket.terraform_state.id
}

output "terraform_lock_table" {
  description = "Terraform lock DynamoDB table name"
  value       = aws_dynamodb_table.terraform_locks.name
}