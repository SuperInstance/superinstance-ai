# SuperInstance.AI - Infrastructure as Code

This Terraform configuration manages the complete Cloudflare infrastructure for SuperInstance.AI, including workers, databases, storage, and security features.

## Overview

This IaC solution provides:
- **Multi-environment support** (dev, staging, prod)
- **Complete worker deployment** (26 workers across multiple services)
- **Database management** (D1 databases for persistent storage)
- **Storage solutions** (R2 buckets for file storage)
- **Security hardening** (rate limiting, DDoS protection, WAF)
- **Monitoring and analytics** (real-time metrics and logging)
- **Backup and recovery** (automated backup systems)
- **Cost optimization** (auto-scaling and resource optimization)

## Prerequisites

1. **Terraform v1.0+**
2. **Cloudflare Account** with API token
3. **Required permissions** for the Cloudflare API token:
   - Zone: Read, Write, DNS, Zone Settings
   - Workers: Write, Edit
   - Account: Edit, Storage

## Quick Start

### 1. Configure Variables

Copy the example configuration files and update with your values:

```bash
cp terraform.tfvars.example terraform.tfvars
# Edit terraform.tfvars with your Cloudflare credentials

cp terraform.dev.tfvars.example terraform.dev.tfvars
# For development environment

cp terraform.staging.tfvars.example terraform.staging.tfvars
# For staging environment

cp terraform.prod.tfvars.example terraform.prod.tfvars
# For production environment
```

### 2. Initialize Terraform

```bash
terraform init
```

### 3. Plan the Deployment

```bash
# Plan for production
terraform plan -var-file=terraform.tfvars

# Plan for development
terraform plan -var-file=terraform.dev.tfvars

# Plan for staging
terraform plan -var-file=terraform.staging.tfvars
```

### 4. Apply the Configuration

```bash
# Deploy to production
terraform apply -var-file=terraform.tfvars

# Deploy to development
terraform apply -var-file=terraform.dev.tfvars

# Deploy to staging
terraform apply -var-file=terraform.staging.tfvars
```

## Environment Management

Terraform workspaces are used to manage different environments:

```bash
# Create and switch to workspace
terraform workspace new dev
terraform workspace select dev

# List workspaces
terraform workspace list

# Apply to specific workspace
terraform apply -var-file=terraform.dev.tfvars

# Destroy workspace
terraform workspace destroy dev
```

## Resource Structure

```
terraform/
├── main.tf              # Main configuration
├── variables.tf         # Variable definitions
├── outputs.tf          # Output values
├── providers.tf        # Provider configuration
├── terraform.tfvars    # Production variables
├── terraform.dev.tfvars   # Development variables
├── terraform.staging.tfvars # Staging variables
└── workers/            # Worker scripts
    ├── gateway.worker.js
    ├── session.worker.js
    ├── memory.worker.js
    ├── escalation.worker.js
    ├── multi-model.worker.js
    ├── training-collector.worker.js
    ├── asset-audio.worker.js
    ├── asset-3d.worker.js
    ├── asset-2d.worker.js
    ├── mcp-server.worker.js
    ├── godot-integration.worker.js
    ├── bazaar.worker.js
    ├── smart-scheduler.worker.js
    ├── batch-processor.worker.js
    └── gpu-orchestrator.worker.js
```

## Workers Deployed

### Core Workers
- **Gateway**: Main request router
- **Session**: User session management
- **Memory**: Hierarchical memory system
- **Escalation**: Bot/Brain/Human decision routing

### AI Services
- **Multi-Model**: AI model routing and coordination
- **Training Collector**: Training data collection
- **Asset Generation**: 2D/3D/Audio asset creation

### Integration Services
- **MCP Server**: Model Context Protocol integration
- **Godot Integration**: Game engine bridge

### Marketplace
- **Bazaar**: Community marketplace

### Support Services
- **Smart Scheduler**: Task scheduling
- **Batch Processor**: Batch job processing
- **GPU Orchestrator**: GPU resource management

## Security Features

### API Protection
- **Rate Limiting**: Configurable per endpoint
- **DDoS Protection**: Cloudflare DDoS mitigation
- **WAF**: Web Application Firewall
- **Bot Management**: Automated bot detection

### Access Control
- **IP Whitelisting**: Allow specific IP addresses
- **Geographic Restrictions**: Country-based access control
- **Authentication**: JWT token validation

### Compliance
- **GDPR Ready**: Data privacy compliance
- **SOC 2 Ready**: Security controls
- **Backup Encryption**: Encrypted backups

## Monitoring and Analytics

### Real-time Metrics
- **Worker Metrics**: CPU, memory, response times
- **Error Rates**: Error tracking and alerting
- **Request Volumes**: Traffic analysis
- **Performance**: P95/P99 latency metrics

### Logging
- **Structured Logging**: JSON-formatted logs
- **Log Retention**: Configurable retention periods
- **Log Analysis**: Centralized log management

### Alerting
- **Cost Alerts**: Budget threshold alerts
- **Performance Alerts**: Slow response time alerts
- **Security Alerts**: Security incident notifications

## Backup and Recovery

### Automated Backups
- **Schedule**: Daily automated backups
- **Retention**: Configurable retention periods
- **Encryption**: Encrypted backup storage

### Disaster Recovery
- **Multi-Region**: Geographic redundancy
- **Point-in-Time Recovery**: Rollback to specific points
- **Automated Failover**: Automatic failover on failure

## Cost Optimization

### Auto-scaling
- **CPU-based**: Scale based on CPU usage
- **Memory-based**: Scale based on memory usage
- **Request-based**: Scale based on request volume

### Resource Optimization
- **Idle Resources**: Automatic cleanup of idle resources
- **Cost Monitoring**: Real-time cost tracking
- **Budget Alerts**: Cost threshold notifications

## Deployment Strategies

### Blue-Green Deployment
- **Zero-downtime deployments**: Switch traffic instantly
- **Rollback capability**: Quick rollback to previous version
- **Feature flags**: Safe feature deployment

### Canary Deployment
- **Gradual rollout**: Gradual traffic increase
- **Monitoring**: Real-time performance monitoring
- **Automated rollback**: Automatic rollback if issues detected

## Maintenance

### State Management
- **Remote State**: S3 or equivalent for team collaboration
- **State Locking**: Prevent concurrent modifications
- **Backup State**: Regular state backups

### Updates and Patches
- **Infrastructure Updates**: Regular Terraform updates
- **Security Patches**: Automated security updates
- **Version Control**: Git-based version control

### Cleanup
- **Destroy Resources**: `terraform destroy`
- **Remove Workspace**: `terraform workspace destroy`
- **Cleanup State**: Remove unused state files

## Troubleshooting

### Common Issues

1. **API Token Permissions**
   ```
   Error: Invalid API token
   Solution: Ensure token has required permissions
   ```

2. **Zone ID Mismatch**
   ```
   Error: Zone not found
   Solution: Verify Cloudflare Zone ID
   ```

3. **Resource Limits**
   ```
   Error: Rate limit exceeded
   Solution: Wait for rate limit reset or increase limits
   ```

### Debug Commands

```bash
# View current state
terraform show

# View plan details
terraform plan -out=tfplan
terraform show tfplan

# View outputs
terraform output

# Check provider versions
terraform version

# Format configuration
terraform fmt

# Validate configuration
terraform validate
```

## Support

For support and questions:
- **Documentation**: [SuperInstance.AI Docs](https://docs.superinstance.ai)
- **Issues**: [GitHub Issues](https://github.com/SuperInstance/SuperInstance-ai/issues)
- **Community**: [Community Forum](https://community.superinstance.ai)

## License

This project is licensed under the MIT License - see the [LICENSE](../LICENSE) file for details.

## Contributing

Contributions are welcome! Please read our [Contributing Guide](../CONTRIBUTING.md) for details on our code of conduct and the process for submitting pull requests.

## Changelog

See [CHANGELOG.md](CHANGELOG.md) for a list of changes and updates.