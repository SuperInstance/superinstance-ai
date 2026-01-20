# Terraform variables for SuperInstance.AI Edge-Native Infrastructure

variable "aws_region" {
  description = "AWS region for deployment"
  type        = string
  default     = "us-east-1"
}

variable "environment" {
  description = "Deployment environment (staging, production)"
  type        = string
  default     = "staging"
}

variable "image_tag" {
  description = "Docker image tag for deployment"
  type        = string
  default     = "latest"
}

variable "rollback" {
  description = "Enable rollback mode"
  type        = bool
  default     = false
}

variable "canary_tag" {
  description = "Canary deployment image tag"
  type        = string
  default     = ""
}

variable "canary_percentage" {
  description = "Canary deployment percentage"
  type        = number
  default     = 10
}

variable "service" {
  description = "Service to deploy"
  type        = string
  default     = "edge-native"
}

variable "promote_canary" {
  description = "Promote canary to production"
  type        = bool
  default     = false
}

variable "rollback_canary" {
  description = "Rollback canary deployment"
  type        = bool
  default     = false
}

variable "cluster_name" {
  description = "Custom EKS cluster name"
  type        = string
  default     = ""
}

variable "node_instance_type" {
  description = "EKS node instance type"
  type        = string
  default     = "m5.large"
}

variable "worker_instance_type" {
  description = "EKS worker instance type"
  type        = string
  default     = "m5.xlarge"
}

variable "min_nodes" {
  description = "Minimum number of EKS nodes"
  type        = number
  default     = 3
}

variable "max_nodes" {
  description = "Maximum number of EKS nodes"
  type        = number
  default     = 10
}

variable "desired_nodes" {
  description = "Desired number of EKS nodes"
  type        = number
  default     = 3
}

variable "disk_size" {
  description = "EKS node disk size in GB"
  type        = number
  default     = 50
}

variable "enable_monitoring" {
  description = "Enable monitoring stack (Prometheus, Grafana)"
  type        = bool
  default     = true
}

variable "enable_ingress" {
  description = "Enable NGINX ingress controller"
  type        = bool
  default     = true
}

variable "enable_cert_manager" {
  description = "Enable cert-manager for TLS certificates"
  type        = bool
  default     = true
}

variable "cert_manager_issuer" {
  description = "Cert manager issuer type"
  type        = string
  default     = "selfsigned"
}

variable "log_retention_days" {
  description = "CloudWatch log retention in days"
  type        = number
  default     = 7
}

variable "vpc_cidr" {
  description = "VPC CIDR block"
  type        = string
  default     = "10.0.0.0/16"
}

variable "enable_nat_gateway" {
  description = "Enable NAT gateway"
  type        = bool
  default     = true
}

variable "single_nat_gateway" {
  description = "Use single NAT gateway"
  type        = bool
  default     = true
}

variable "enable_dns_hostnames" {
  description = "Enable DNS hostnames in VPC"
  type        = bool
  default     = true
}

variable "database_password" {
  description = "Database password (use secrets manager in production)"
  type        = string
  sensitive   = true
}

variable "redis_password" {
  description = "Redis password (use secrets manager in production)"
  type        = string
  sensitive   = true
}

variable "slack_webhook_url" {
  description = "Slack webhook URL for notifications"
  type        = string
  sensitive   = true
  default     = ""
}

variable "email_smtp_host" {
  description = "Email SMTP host"
  type        = string
  default     = ""
}

variable "email_smtp_port" {
  description = "Email SMTP port"
  type        = number
  default     = 587
}

variable "email_smtp_user" {
  description = "Email SMTP username"
  type        = string
  sensitive   = true
  default     = ""
}

variable "email_smtp_password" {
  description = "Email SMTP password"
  type        = string
  sensitive   = true
  default     = ""
}

variable "email_from" {
  description = "Email from address"
  type        = string
  default     = "deployments@superinstance.ai"
}

variable "email_to" {
  description = "Email to address"
  type        = string
  default     = "devops@superinstance.ai"
}

variable "enable_auto_scaling" {
  description = "Enable cluster auto scaling"
  type        = bool
  default     = true
}

variable "cluster_autoscaler_min" {
  description = "Cluster autoscaler minimum nodes"
  type        = number
  default     = 3
}

variable "cluster_autoscaler_max" {
  description = "Cluster autoscaler maximum nodes"
  type        = number
  default     = 10
}

variable "enable_cost_optimization" {
  description = "Enable cost optimization features"
  type        = bool
  default     = true
}

variable "cost_optimization_schedule" {
  description = "Cost optimization schedule"
  type        = string
  default     = "0 2 * * *"  # Daily at 2 AM UTC
}

variable "backup_retention_days" {
  description = "Backup retention in days"
  type        = number
  default     = 30
}

variable "enable_backup" {
  description = "Enable backup functionality"
  type        = bool
  default     = true
}

variable "backup_schedule" {
  description = "Backup schedule"
  type        = string
  default     = "0 3 * * *"  # Daily at 3 AM UTC
}

variable "enable_security_scanning" {
  description = "Enable security scanning"
  type        = bool
  default     = true
}

variable "security_scan_schedule" {
  description = "Security scan schedule"
  type        = string
  default     = "0 4 * * 1"  # Weekly on Monday at 4 AM UTC
}

variable "enable_performance_monitoring" {
  description = "Enable performance monitoring"
  type        = bool
  default     = true
}

variable "performance_metrics_retention" {
  description = "Performance metrics retention in days"
  type        = number
  default     = 15
}

variable "alert_email" {
  description = "Email address for alerts"
  type        = string
  default     = "alerts@superinstance.ai"
}

variable "enable_alerting" {
  description = "Enable alerting"
  type        = bool
  default     = true
}

variable "log_level" {
  description = "Log level for services"
  type        = string
  default     = "info"
}

variable "replicas" {
  description = "Default replicas for services"
  type        = number
  default     = 1
}

variable "resource_limits_cpu" {
  description = "Default CPU resource limits"
  type        = string
  default     = "1000m"
}

variable "resource_limits_memory" {
  description = "Default memory resource limits"
  type        = string
  default     = "1Gi"
}

variable "resource_requests_cpu" {
  description = "Default CPU resource requests"
  type        = string
  default     = "100m"
}

variable "resource_requests_memory" {
  description = "Default memory resource requests"
  type        = string
  default     = "128Mi"
}

variable "enable_horizontal_scaling" {
  description = "Enable horizontal pod autoscaling"
  type        = bool
  default     = true
}

variable "scaling_min_replicas" {
  description = "Minimum replicas for horizontal scaling"
  type        = number
  default     = 1
}

variable "scaling_max_replicas" {
  description = "Maximum replicas for horizontal scaling"
  type        = number
  default     = 10
}

variable "scaling_target_cpu_utilization" {
  description = "Target CPU utilization percentage for scaling"
  type        = number
  default     = 70
}

variable "scaling_target_memory_utilization" {
  description = "Target memory utilization percentage for scaling"
  type        = number
  default     = 80
}

variable "enable_vertical_scaling" {
  description = "Enable vertical pod autoscaling"
  type        = bool
  default     = true
}

variable "enable_network_policies" {
  description = "Enable network policies"
  type        = bool
  default     = true
}

variable "enable_pod_security_policies" {
  description = "Enable pod security policies"
  type        = bool
  default     = true
}

variable "enable_secrets_management" {
  description = "Enable secrets management"
  type        = bool
  default     = true
}

variable "enable_config_management" {
  description = "Enable configuration management"
  type        = bool
  default     = true
}

variable "enable_service_mesh" {
  description = "Enable service mesh (Istio)"
  type        = bool
  default     = false
}

variable "enable_distributed_tracing" {
  description = "Enable distributed tracing (Jaeger)"
  type        = bool
  default     = false
}

variable "enable_log_aggregation" {
  description = "Enable log aggregation (Fluentd/EFK)"
  type        = bool
  default     = true
}

variable "log_retention_days_elasticsearch" {
  description = "Elasticsearch log retention in days"
  type        = number
  default     = 7
}

variable "enable_metrics_aggregation" {
  description = "Enable metrics aggregation (Prometheus + Thanos)"
  type        = bool
  default     = true
}

variable "enable_audit_logging" {
  description = "Enable audit logging"
  type        = bool
  default     = true
}

variable "audit_log_retention_days" {
  description = "Audit log retention in days"
  type        = number
  default     = 90
}

variable "enable_compliance_scanning" {
  description = "Enable compliance scanning"
  type        = bool
  default     = true
}

variable "compliance_framework" {
  description = "Compliance framework (ISO27001, SOC2, HIPAA)"
  type        = string
  default     = "ISO27001"
}

variable "enable_disaster_recovery" {
  description = "Enable disaster recovery"
  type        = bool
  default     = false
}

variable "disaster_recovery_region" {
  description = "Disaster recovery region"
  type        = string
  default     = "us-west-2"
}

variable "enable_multi_region" {
  description = "Enable multi-region deployment"
  type        = bool
  default     = false
}

variable "enable_auto_healing" {
  description = "Enable auto healing"
  type        = bool
  default     = true
}

variable "auto_healing_threshold" {
  description = "Auto healing threshold percentage"
  type        = number
  default     = 50
}

variable "enable_auto_recovery" {
  description = "Enable auto recovery"
  type        = bool
  default     = true
}

variable "auto_recovery_timeout" {
  description = "Auto recovery timeout in seconds"
  type        = number
  default     = 300
}

variable "enable_circuit_breaker" {
  description = "Enable circuit breaker pattern"
  type        = bool
  default     = true
}

variable "circuit_breaker_threshold" {
  description = "Circuit breaker threshold percentage"
  type        = number
  default     = 90
}

variable "enable_rate_limiting" {
  description = "Enable rate limiting"
  type        = bool
  default     = true
}

variable "rate_limit_requests_per_second" {
  description = "Rate limit requests per second"
  type        = number
  default     = 100
}

variable "enable_throttling" {
  description = "Enable throttling"
  type        = bool
  default     = true
}

variable "throttling_limit" {
  description = "Throttling limit per second"
  type        = number
  default     = 50
}

variable "enable_caching" {
  description = "Enable caching"
  type        = bool
  default     = true
}

variable "cache_ttl_seconds" {
  description = "Cache TTL in seconds"
  type        = number
  default     = 3600
}

variable "enable_compression" {
  description = "Enable compression"
  type        = bool
  default     = true
}

variable "compression_level" {
  description = "Compression level (1-9)"
  type        = number
  default     = 6
}

variable "enable_gzip" {
  description = "Enable GZIP compression"
  type        = bool
  default     = true
}

variable "enable_brotli" {
  description = "Enable Brotli compression"
  type        = bool
  default     = false
}

variable "enable_minification" {
  description = "Enable minification"
  type        = bool
  default     = true
}

variable "enable_lazy_loading" {
  description = "Enable lazy loading"
  type        = bool
  default     = true
}

variable "enable_cdn" {
  description = "Enable CDN (CloudFront)"
  type        = bool
  default     = true
}

variable "cdn_distribution_domain" {
  description = "CDN distribution domain"
  type        = string
  default     = ""
}

variable "enable_waf" {
  description = "Enable Web Application Firewall (WAF)"
  type        = bool
  default     = true
}

variable "waf_enable_sql_injection_protection" {
  description = "Enable SQL injection protection"
  type        = bool
  default     = true
}

variable "waf_enable_xss_protection" {
  description = "Enable XSS protection"
  type        = bool
  default     = true
}

variable "waf_enable_sqli_protection" {
  description = "Enable SQLi protection"
  type        = bool
  default     = true
}

variable "enable_ddos_protection" {
  description = "Enable DDoS protection"
  type        = bool
  default     = true
}

variable "enable_shield" {
  description = "Enable AWS Shield"
  type        = bool
  default     = true
}

variable "enable_backup_and_restore" {
  description = "Enable backup and restore"
  type        = bool
  default     = true
}

variable "backup_schedule_daily" {
  description = "Daily backup schedule"
  type        = string
  default     = "0 3 * * *"
}

variable "backup_schedule_weekly" {
  description = "Weekly backup schedule"
  type        = string
  default     = "0 4 * * 0"
}

variable "backup_retention_weekly" {
  description = "Weekly backup retention in days"
  type        = number
  default     = 30
}

variable "backup_retention_monthly" {
  description = "Monthly backup retention in days"
  type        = number
  default     = 90
}

variable "enable_encryption" {
  description = "Enable encryption"
  type        = bool
  default     = true
}

variable "encryption_algorithm" {
  description = "Encryption algorithm"
  type        = string
  default     = "AES256"
}

variable "enable_key_rotation" {
  description = "Enable key rotation"
  type        = bool
  default     = true
}

variable "key_rotation_schedule" {
  description = "Key rotation schedule"
  type        = string
  default     = "30"
}

variable "enable_audit_trail" {
  description = "Enable audit trail"
  type        = bool
  default     = true
}

variable "audit_trail_retention_days" {
  description = "Audit trail retention in days"
  type        = number
  default     = 365
}

variable "enable_vulnerability_scanning" {
  description = "Enable vulnerability scanning"
  type        = bool
  default     = true
}

variable "vulnerability_scan_schedule" {
  description = "Vulnerability scan schedule"
  type        = string
  default     = "0 5 * * 1"
}

variable "enable_compliance_report" {
  description = "Enable compliance report"
  type        = bool
  default     = true
}

variable "compliance_report_schedule" {
  description = "Compliance report schedule"
  type        = string
  default     = "0 6 1 * *"
}

variable "enable_incident_response" {
  description = "Enable incident response"
  type        = bool
  default     = true
}

variable "incident_response_team" {
  description = "Incident response team email"
  type        = string
  default     = "incident-response@superinstance.ai"
}

variable "enable_change_tracking" {
  description = "Enable change tracking"
  type        = bool
  default     = true
}

variable "change_tracking_retention_days" {
  description = "Change tracking retention in days"
  type        = number
  default     = 180
}

variable "enable_configuration_drift_detection" {
  description = "Enable configuration drift detection"
  type        = bool
  default     = true
}

variable "configuration_drift_detection_schedule" {
  description = "Configuration drift detection schedule"
  type        = string
  default     = "0 7 * * *"
}

variable "enable_licensing_management" {
  description = "Enable licensing management"
  type        = bool
  default     = true
}

variable "licensing_management_schedule" {
  description = "Licensing management schedule"
  type        = string
  default     = "0 8 1 * *"
}

variable "enable_software_asset_management" {
  description = "Enable software asset management"
  type        = bool
  default     = true
}

variable "software_asset_management_schedule" {
  description = "Software asset management schedule"
  type        = string
  default     = "0 9 1 * *"
}

variable "enable_hardware_asset_management" {
  description = "Enable hardware asset management"
  type        = bool
  default     = true
}

variable "hardware_asset_management_schedule" {
  description = "Hardware asset management schedule"
  type        = string
  default     = "0 10 1 * *"
}

variable "enable_financial_management" {
  description = "Enable financial management"
  type        = bool
  default     = true
}

variable "financial_management_schedule" {
  description = "Financial management schedule"
  type        = string
  default     = "0 11 1 * *"
}

variable "enable_capacity_planning" {
  description = "Enable capacity planning"
  type        = bool
  default     = true
}

variable "capacity_planning_schedule" {
  description = "Capacity planning schedule"
  type        = string
  default     = "0 12 1 * *"
}

variable "enable_cost_optimization_report" {
  description = "Enable cost optimization report"
  type        = bool
  default     = true
}

variable "cost_optimization_report_schedule" {
  description = "Cost optimization report schedule"
  type        = string
  default     = "0 13 1 * *"
}

variable "enable_performance_tuning" {
  description = "Enable performance tuning"
  type        = bool
  default     = true
}

variable "performance_tuning_schedule" {
  description = "Performance tuning schedule"
  type        = string
  default     = "0 14 * * 0"
}

variable "enable_load_balancing" {
  description = "Enable load balancing"
  type        = bool
  default     = true
}

variable "load_balancing_algorithm" {
  description = "Load balancing algorithm"
  type        = string
  default     = "round-robin"
}

variable "enable_session_affinity" {
  description = "Enable session affinity"
  type        = bool
  default     = true
}

variable "session_affinity_timeout" {
  description = "Session affinity timeout in seconds"
  type        = number
  default     = 3600
}

variable "enable_sticky_sessions" {
  description = "Enable sticky sessions"
  type        = bool
  default     = true
}

variable "sticky_sessions_timeout" {
  description = "Sticky sessions timeout in seconds"
  type        = number
  default     = 3600
}

variable "enable_health_checks" {
  description = "Enable health checks"
  type        = bool
  default     = true
}

variable "health_check_interval" {
  description = "Health check interval in seconds"
  type        = number
  default     = 30
}

variable "health_check_timeout" {
  description = "Health check timeout in seconds"
  type        = number
  default     = 5
}

variable "health_check_unhealthy_threshold" {
  description = "Health check unhealthy threshold"
  type        = number
  default     = 3
}

variable "health_check_healthy_threshold" {
  description = "Health check healthy threshold"
  type        = number
  default     = 2
}

variable "enable_connection_draining" {
  description = "Enable connection draining"
  type        = bool
  default     = true
}

variable "connection_draining_timeout" {
  description = "Connection draining timeout in seconds"
  type        = number
  default     = 300
}

variable "enable_cross_zone_load_balancing" {
  description = "Enable cross-zone load balancing"
  type        = bool
  default     = true
}

variable "enable_deletion_protection" {
  description = "Enable deletion protection"
  type        = bool
  default     = true
}

variable "enable_termination_protection" {
  description = "Enable termination protection"
  type        = bool
  default     = true
}

variable "enable_vpc_endpoint" {
  description = "Enable VPC endpoint"
  type        = bool
  default     = true
}

variable "enable_vpc_peering" {
  description = "Enable VPC peering"
  type        = bool
  default     = false
}

variable "enable_transit_gateway" {
  description = "Enable transit gateway"
  type        = bool
  default     = false
}

variable "enable_direct_connect" {
  description = "Enable Direct Connect"
  type        = bool
  default     = false
}

variable "enable_site_to_site_vpn" {
  description = "Enable site-to-site VPN"
  type        = bool
  default     = false
}

variable "enable_client_vpn" {
  description = "Enable client VPN"
  type        = bool
  default     = false
}

variable "enable_transit_gateway_connect" {
  description = "Enable transit gateway connect"
  type        = bool
  default     = false
}

variable "enable_transit_gateway_peering" {
  description = "Enable transit gateway peering"
  type        = bool
  default     = false
}

variable "enable_transit_gateway_route_table" {
  description = "Enable transit gateway route table"
  type        = bool
  default     = false
}

variable "enable_transit_gateway_attachment" {
  description = "Enable transit gateway attachment"
  type        = bool
  default     = false
}

variable "enable_transit_gateway_multicast_domain" {
  description = "Enable transit gateway multicast domain"
  type        = bool
  default     = false
}

variable "enable_transit_gateway_vpc_attachment" {
  description = "Enable transit gateway VPC attachment"
  type        = bool
  default     = false
}

variable "enable_transit_gateway_vpc_peering" {
  description = "Enable transit gateway VPC peering"
  type        = bool
  default     = false
}

variable "enable_transit_gateway_vpc_attachment_options" {
  description = "Enable transit gateway VPC attachment options"
  type        = bool
  default     = false
}

variable "enable_transit_gateway_vpc_attachment_policy" {
  description = "Enable transit gateway VPC attachment policy"
  type        = bool
  default     = false
}

variable "enable_transit_gateway_vpc_attachment_auto_accept" {
  description = "Enable transit gateway VPC attachment auto accept"
  type        = bool
  default     = false
}

variable "enable_transit_gateway_vpc_attachment_dns_support" {
  description = "Enable transit gateway VPC attachment DNS support"
  type        = bool
  default     = false
}

variable "enable_transit_gateway_vpc_attachment_ipv6_support" {
  description = "Enable transit gateway VPC attachment IPv6 support"
  type        = bool
  default     = false
}

variable "enable_transit_gateway_vpc_attachment_security_group_referencing" {
  description = "Enable transit gateway VPC attachment security group referencing"
  type        = bool
  default     = false
}

variable "enable_transit_gateway_vpc_attachment_static_routes_only" {
  description = "Enable transit gateway VPC attachment static routes only"
  type        = bool
  default     = false
}

variable "enable_transit_gateway_vpc_attachment_additional_routes" {
  description = "Enable transit gateway VPC attachment additional routes"
  type        = bool
  default     = false
}

variable "enable_transit_gateway_vpc_attachment_attachment_type" {
  description = "Enable transit gateway VPC attachment attachment type"
  type        = bool
  default     = false
}

variable "enable_transit_gateway_vpc_attachment_subnet_ids" {
  description = "Enable transit gateway VPC attachment subnet IDs"
  type        = bool
  default     = false
}

variable "enable_transit_gateway_vpc_attachment_appliance_mode_support" {
  description = "Enable transit gateway VPC attachment appliance mode support"
  type        = bool
  default     = false
}

variable "enable_transit_gateway_vpc_attachment_tags" {
  description = "Enable transit gateway VPC attachment tags"
  type        = bool
  default     = false
}

variable "enable_transit_gateway_vpc_attachment_vpc_id" {
  description = "Enable transit gateway VPC attachment VPC ID"
  type        = bool
  default     = false
}

variable "enable_transit_gateway_vpc_attachment_transit_gateway_id" {
  description = "Enable transit gateway VPC attachment transit gateway ID"
  type        = bool
  default     = false
}

variable "enable_transit_gateway_vpc_attachment_transit_gateway_owner_id" {
  description = "Enable transit gateway VPC attachment transit gateway owner ID"
  type        = bool
  default     = false
}

variable "enable_transit_gateway_vpc_attachment_creation_time" {
  description = "Enable transit gateway VPC attachment creation time"
  type        = bool
  default     = false
}

variable "enable_transit_gateway_vpc_attachment_state" {
  description = "Enable transit gateway VPC attachment state"
  type        = bool
  default     = false
}

variable "enable_transit_gateway_vpc_attachment_resource_type" {
  description = "Enable transit gateway VPC attachment resource type"
  type        = bool
  default     = false
}

variable "enable_transit_gateway_vpc_attachment_owner_id" {
  description = "Enable transit gateway VPC attachment owner ID"
  type        = bool
  default     = false
}

variable "enable_transit_gateway_vpc_attachment_requester_id" {
  description = "Enable transit gateway VPC attachment requester ID"
  type        = bool
  default     = false
}

variable "enable_transit_gateway_vpc_attachment_accepter_id" {
  description = "Enable transit gateway VPC attachment accepter ID"
  type        = bool
  default     = false
}

variable "enable_transit_gateway_vpc_attachment_attachment_id" {
  description = "Enable transit gateway VPC attachment attachment ID"
  type        = bool
  default     = false
}

variable "enable_transit_gateway_vpc_attachment_propagated_route_table_ids" {
  description = "Enable transit gateway VPC attachment propagated route table IDs"
  type        = bool
  default     = false
}

variable "enable_transit_gateway_vpc_attachment_file_transfer_protocol_enabled" {
  description = "Enable transit gateway VPC attachment file transfer protocol enabled"
  type        = bool
  default     = false
}

variable "enable_transit_gateway_vpc_attachment_path_monitoring_enabled" {
  description = "Enable transit gateway VPC attachment path monitoring enabled"
  type        = bool
  default     = false
}

variable "enable_transit_gateway_vpc_attachment_options" {
  description = "Enable transit gateway VPC attachment options"
  type        = bool
  default     = false
}

variable "enable_transit_gateway_vpc_attachment_policy_rule_number" {
  description = "Enable transit gateway VPC attachment policy rule number"
  type        = bool
  default     = false
}

variable "enable_transit_gateway_vpc_attachment_policy_rule_priority" {
  description = "Enable transit gateway VPC attachment policy rule priority"
  type        = bool
  default     = false
}

variable "enable_transit_gateway_vpc_attachment_policy_rule_type" {
  description = "Enable transit gateway VPC attachment policy rule type"
  type        = bool
  default     = false
}

variable "enable_transit_gateway_vpc_attachment_policy_rule_index" {
  description = "Enable transit gateway VPC attachment policy rule index"
  type        = bool
  default     = false
}

variable "enable_transit_gateway_vpc_attachment_policy_rule_resource_type" {
  description = "Enable transit gateway VPC attachment policy rule resource type"
  type        = bool
  default     = false
}

variable "enable_transit_gateway_vpc_attachment_policy_rule_destination_cidr_blocks" {
  description = "Enable transit gateway VPC attachment policy rule destination CIDR blocks"
  type        = bool
  default     = false
}

variable "enable_transit_gateway_vpc_attachment_policy_rule_prefix_list_ids" {
  description = "Enable transit gateway VPC attachment policy rule prefix list IDs"
  type        = bool
  default     = false
}

variable "enable_transit_gateway_vpc_attachment_policy_rule_transit_gateway_arns" {
  description = "Enable transit gateway VPC attachment policy rule transit gateway ARNs"
  type        = bool
  default     = false
}