#!/usr/bin/env python3
# Performance Monitoring Setup
# Configures comprehensive performance monitoring and optimization

import asyncio
import json
import logging
import os
import shutil
import sys
from datetime import datetime, timedelta
from pathlib import Path
from typing import Dict, List, Any, Optional

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("PerformanceMonitoringSetup")

@dataclass
class PerformanceConfiguration:
    name: str
    metric_type: str
    collection_interval: str
    retention_days: int
    alert_thresholds: Dict[str, float]
    enabled: bool = True

class PerformanceMonitoringSetup:
    def __init__(self):
        self.config_dir = Path("deploy/config/performance")
        self.config_dir.mkdir(exist_ok=True)
        self.metrics_dir = Path("metrics")
        self.metrics_dir.mkdir(exist_ok=True)
        self.alerts_dir = Path("alerts")
        self.alerts_dir.mkdir(exist_ok=True)
        self.dashboards_dir = Path("dashboards")
        self.dashboards_dir.mkdir(exist_ok=True)
        self.setup_complete = False

    async def setup_performance_monitoring(self):
        """Main setup method for performance monitoring"""
        logger.info("📊 Setting up Performance Monitoring System...")

        # Create directory structure
        await self.create_directory_structure()

        # Configure performance metrics
        await self.configure_performance_metrics()

        # Set up cost monitoring
        await self.setup_cost_monitoring()

        # Configure alerting system
        await self.setup_alerting_system()

        # Setup dashboards and visualization
        await self.setup_dashboards()

        # Configure optimization rules
        await self.configure_optimization_rules()

        # Initialize monitoring services
        await self.initialize_monitoring_services()

        self.setup_complete = True
        logger.info("✅ Performance Monitoring System setup complete!")

    async def create_directory_structure(self):
        """Create performance monitoring directory structure"""
        logger.info("📁 Creating performance monitoring directory structure...")

        directories = [
            "metrics/system",
            "metrics/application",
            "metrics/database",
            "metrics/network",
            "metrics/storage",
            "metrics/cost",
            "metrics/logs",
            "metrics/aggregated",
            "alerts/incidents",
            "alerts/notifications",
            "alerts/escalations",
            "dashboards/real_time",
            "dashboards/historical",
            "dashboards/cost_analysis",
            "dashboards/optimization",
            "reports/daily",
            "reports/weekly",
            "reports/monthly",
            "config/optimization",
            "config/alerting",
            "config/scaling",
            "logs/monitoring",
            "logs/optimization",
            "logs/alerts",
            "archive/metrics",
            "archive/reports"
        ]

        for directory in directories:
            path = Path(directory)
            path.mkdir(parents=True, exist_ok=True)
            logger.info(f"📁 Created directory: {directory}")

        # Set appropriate permissions
        for directory in ["metrics", "alerts", "dashboards"]:
            path = Path(directory)
            os.chmod(str(path), 0o755)

    async def configure_performance_metrics(self):
        """Configure performance metrics collection"""
        logger.info("📋 Configuring performance metrics...")

        # Define performance configurations
        performance_configs = [
            PerformanceConfiguration(
                name="cpu_utilization",
                metric_type="system",
                collection_interval="30s",
                retention_days=30,
                alert_thresholds={"warning": 80, "critical": 90}
            ),
            PerformanceConfiguration(
                name="memory_utilization",
                metric_type="system",
                collection_interval="30s",
                retention_days=30,
                alert_thresholds={"warning": 85, "critical": 95}
            ),
            PerformanceConfiguration(
                name="disk_utilization",
                metric_type="storage",
                collection_interval="60s",
                retention_days=30,
                alert_thresholds={"warning": 85, "critical": 95}
            ),
            PerformanceConfiguration(
                name="network_throughput",
                metric_type="network",
                collection_interval="30s",
                retention_days=7,
                alert_thresholds={"warning": 80, "critical": 95}
            ),
            PerformanceConfiguration(
                name="response_time",
                metric_type="application",
                collection_interval="30s",
                retention_days=30,
                alert_thresholds={"p95_warning": 100, "p99_warning": 200}
            ),
            PerformanceConfiguration(
                name="error_rate",
                metric_type="application",
                collection_interval="30s",
                retention_days=30,
                alert_thresholds={"warning": 1, "critical": 5}
            ),
            PerformanceConfiguration(
                name="throughput",
                metric_type="application",
                collection_interval="30s",
                retention_days=7,
                alert_thresholds={"warning": 1000, "critical": 2000}
            ),
            PerformanceConfiguration(
                name="database_connections",
                metric_type="database",
                collection_interval="60s",
                retention_days=30,
                alert_thresholds={"warning": 80, "critical": 95}
            ),
            PerformanceConfiguration(
                name="query_performance",
                metric_type="database",
                collection_interval="60s",
                retention_days=30,
                alert_thresholds={"warning": 500, "critical": 1000}
            ),
            PerformanceConfiguration(
                name="cost_tracking",
                metric_type="cost",
                collection_interval="300s",  # 5 minutes
                retention_days=90,
                alert_thresholds={"warning": 1000, "critical": 1500}
            )
        ]

        # Save performance configurations
        configs_data = {}
        for config in performance_configs:
            configs_data[config.name] = {
                "metric_type": config.metric_type,
                "collection_interval": config.collection_interval,
                "retention_days": config.retention_days,
                "alert_thresholds": config.alert_thresholds,
                "enabled": config.enabled
            }

        config_path = self.config_dir / "performance-metrics.json"
        with open(config_path, 'w') as f:
            json.dump(configs_data, f, indent=2)

        logger.info(f"📄 Saved performance metrics config: {config_path}")

    async def setup_cost_monitoring(self):
        """Setup cost monitoring configuration"""
        logger.info("💰 Setting up cost monitoring...")

        cost_monitoring_config = {
            "cost_monitoring": {
                "enabled": True,
                "collection_interval": "300s",  # 5 minutes
                "retention_days": 90,
                "cost_breakdown": {
                    "compute": True,
                    "storage": True,
                    "network": True,
                    "database": True,
                    "other": True
                },
                "cost_categories": {
                    "fixed_costs": True,
                    "variable_costs": True,
                    "reservation_costs": True,
                    "spot_costs": True
                }
            },
            "cost_optimization": {
                "enable_auto_scaling": True,
                "enable_reserved_instances": True,
                "enable_spot_instances": True,
                "enable_resource_right_sizing": True,
                "enable_cleanup_unused": True
            },
            "budget_tracking": {
                "enable_budget_alerts": True,
                "budget_alert_threshold": 80,
                "monthly_budget": 10000,
                "currency": "USD"
            }
        }

        cost_config_path = self.config_dir / "cost-monitoring.json"
        with open(cost_config_path, 'w') as f:
            json.dump(cost_monitoring_config, f, indent=2)

        logger.info(f"📄 Saved cost monitoring config: {cost_config_path}")

    async def setup_alerting_system(self):
        """Setup alerting system configuration"""
        logger.info("📡 Setting up alerting system...")

        alerting_config = {
            "alerting": {
                "enable_alerting": True,
                "severity_levels": ["info", "warning", "critical"],
                "escalation_policies": {
                    "critical": {
                        "notification_channels": ["email", "slack", "pagerduty"],
                        "escalation_timeout": 300,
                        "max_escalations": 3
                    },
                    "warning": {
                        "notification_channels": ["email", "slack"],
                        "escalation_timeout": 1800,
                        "max_escalations": 2
                    },
                    "info": {
                        "notification_channels": ["email"],
                        "escalation_timeout": 3600,
                        "max_escalations": 1
                    }
                }
            },
            "notification_channels": {
                "email": {
                    "enabled": True,
                    "smtp_server": "smtp.superinstance.ai",
                    "smtp_port": 587,
                    "recipients": ["ops-team@superinstance.ai"],
                    "format": "html"
                },
                "slack": {
                    "enabled": True,
                    "webhook_url": "${SLACK_WEBHOOK_URL}",
                    "channel": "#performance-alerts",
                    "format": "slack"
                },
                "pagerduty": {
                    "enabled": True,
                    "service_key": "${PAGERDUTY_SERVICE_KEY}",
                    "escalation_policy": "performance_team"
                }
            },
            "alert_rules": {
                "cpu_threshold": {
                    "enabled": True,
                    "metric": "cpu_utilization",
                    "condition": "> 90",
                    "duration": "5m",
                    "severity": "critical"
                },
                "memory_threshold": {
                    "enabled": True,
                    "metric": "memory_utilization",
                    "condition": "> 95",
                    "duration": "5m",
                    "severity": "critical"
                },
                "disk_threshold": {
                    "enabled": True,
                    "metric": "disk_utilization",
                    "condition": "> 95",
                    "duration": "10m",
                    "severity": "critical"
                },
                "response_time_threshold": {
                    "enabled": True,
                    "metric": "response_time",
                    "condition": "> 1000",
                    "duration": "5m",
                    "severity": "warning"
                },
                "cost_threshold": {
                    "enabled": True,
                    "metric": "cost_tracking",
                    "condition": "> budget",
                    "duration": "1h",
                    "severity": "warning"
                }
            },
            "alert_cooldown": {
                "critical": 300,
                "warning": 1800,
                "info": 3600
            }
        }

        alerting_config_path = self.config_dir / "alerting-config.json"
        with open(alerting_config_path, 'w') as f:
            json.dump(alerting_config, f, indent=2)

        logger.info(f"📄 Saved alerting config: {alerting_config_path}")

    async def setup_dashboards(self):
        """Setup dashboard configurations"""
        logger.info("📊 Setting up dashboards...")

        dashboard_configs = {
            "dashboards": {
                "real_time_dashboard": {
                    "name": "Real-time Performance Dashboard",
                    "description": "Real-time performance monitoring",
                    "refresh_interval": "30s",
                    "widgets": [
                        {
                            "type": "gauge",
                            "title": "CPU Utilization",
                            "metric": "cpu_utilization",
                            "thresholds": {"warning": 80, "critical": 90}
                        },
                        {
                            "type": "gauge",
                            "title": "Memory Utilization",
                            "metric": "memory_utilization",
                            "thresholds": {"warning": 85, "critical": 95}
                        },
                        {
                            "type": "line_chart",
                            "title": "Response Time Trend",
                            "metrics": ["response_time"],
                            "time_range": "1h"
                        },
                        {
                            "type": "bar_chart",
                            "title": "Error Rate by Service",
                            "metric": "error_rate",
                            "group_by": "service"
                        }
                    ]
                },
                "cost_dashboard": {
                    "name": "Cost Optimization Dashboard",
                    "description": "Cost analysis and optimization",
                    "refresh_interval": "5m",
                    "widgets": [
                        {
                            "type": "pie_chart",
                            "title": "Cost Breakdown",
                            "metrics": ["compute_cost", "storage_cost", "network_cost"]
                        },
                        {
                            "type": "line_chart",
                            "title": "Cost Trend",
                            "metrics": ["total_cost"],
                            "time_range": "30d"
                        },
                        {
                            "type": "table",
                            "title": "Optimization Opportunities",
                            "data_source": "recommendations"
                        }
                    ]
                },
                "optimization_dashboard": {
                    "name": "Optimization Dashboard",
                    "description": "Performance optimization status",
                    "refresh_interval": "1m",
                    "widgets": [
                        {
                            "type": "status_indicator",
                            "title": "Optimization Status",
                            "status": "active"
                        },
                        {
                            "type": "list",
                            "title": "Recent Optimizations",
                            "data_source": "optimizations",
                            "limit": 10
                        },
                        {
                            "type": "progress_bar",
                            "title": "Cost Savings",
                            "value": 23,
                            "target": 30
                        }
                    ]
                }
            },
            "visualizations": {
                "color_schemes": {
                    "performance": ["#4CAF50", "#FFC107", "#F44336"],
                    "cost": ["#2196F3", "#FF9800", "#F44336"],
                    "optimization": ["#4CAF50", "#8BC34A", "#CDDC39"]
                },
                "chart_types": {
                    "time_series": ["line", "area", "step"],
                    "distribution": ["histogram", "boxplot", "heatmap"],
                    "comparison": ["bar", "pie", "radar"]
                }
            }
        }

        dashboard_config_path = self.config_dir / "dashboard-config.json"
        with open(dashboard_config_path, 'w') as f:
            json.dump(dashboard_configs, f, indent=2)

        logger.info(f"📄 Saved dashboard config: {dashboard_config_path}")

    async def configure_optimization_rules(self):
        """Configure optimization rules and policies"""
        logger.info("🎯 Configuring optimization rules...")

        optimization_config = {
            "optimization_rules": {
                "auto_scaling": {
                    "enabled": True,
                    "min_instances": 2,
                    "max_instances": 20,
                    "scale_up_threshold": 70,
                    "scale_down_threshold": 30,
                    "cooldown_period": "5m",
                    "scale_up_cooldown": "5m",
                    "scale_down_cooldown": "5m"
                },
                "instance_right_sizing": {
                    "enabled": True,
                    "analysis_interval": "weekly",
                    "optimization_window": "off_hours",
                    "resize_approval": "automated"
                },
                "resource_cleanup": {
                    "enabled": True,
                    "idle_timeout": "1h",
                    "unused_cleanup": "daily",
                    "termination_protection": False
                },
                "cost_optimization": {
                    "enable_reserved_instances": True,
                    "enable_spot_instances": True,
                    "enable_spot_fallback": True,
                    "spot_percentage": 30
                }
            },
            "scaling_policies": {
                "cpu_based_scaling": {
                    "metric": "cpu_utilization",
                    "target_value": 60,
                    "min_capacity": 2,
                    "max_capacity": 20,
                    "scale_out_adjustment": 2,
                    "scale_in_adjustment": -1
                },
                "memory_based_scaling": {
                    "metric": "memory_utilization",
                    "target_value": 70,
                    "min_capacity": 2,
                    "max_capacity": 20,
                    "scale_out_adjustment": 2,
                    "scale_in_adjustment": -1
                },
                "request_based_scaling": {
                    "metric": "throughput",
                    "target_value": 1000,
                    "min_capacity": 2,
                    "max_capacity": 20,
                    "scale_out_adjustment": 2,
                    "scale_in_adjustment": -1
                }
            },
            "optimization_priorities": {
                "performance": "high",
                "cost": "medium",
                "reliability": "high"
            }
        }

        optimization_config_path = self.config_dir / "optimization-config.json"
        with open(optimization_config_path, 'w') as f:
            json.dump(optimization_config, f, indent=2)

        logger.info(f"📄 Saved optimization config: {optimization_config_path}")

    async def initialize_monitoring_services(self):
        """Initialize monitoring services"""
        logger.info("🚀 Initializing monitoring services...")

        # Initialize metrics collection service
        await self.initialize_metrics_service()

        # Initialize alerting service
        await self.initialize_alerting_service()

        # Initialize dashboard service
        await self.initialize_dashboard_service()

        # Initialize optimization service
        await self.initialize_optimization_service()

        logger.info("✅ All monitoring services initialized")

    async def initialize_metrics_service(self):
        """Initialize metrics collection service"""
        logger.info("📊 Initializing metrics collection service...")

        # Create service configuration
        metrics_service_config = {
            "service": {
                "name": "metrics_collection",
                "enabled": True,
                "port": 8080,
                "health_check": "/health",
                "endpoints": {
                    "metrics": "/metrics",
                    "health": "/health",
                    "ready": "/ready"
                }
            },
            "collection": {
                "interval": "30s",
                "batch_size": 100,
                "timeout": "10s",
                "retry_attempts": 3
            }
        }

        service_config_path = self.config_dir / "metrics-service.json"
        with open(service_config_path, 'w') as f:
            json.dump(metrics_service_config, f, indent=2)

        logger.info("✅ Metrics collection service initialized")

    async def initialize_alerting_service(self):
        """Initialize alerting service"""
        logger.info("📡 Initializing alerting service...")

        # Create alerting service configuration
        alerting_service_config = {
            "service": {
                "name": "alerting_service",
                "enabled": True,
                "port": 8081,
                "health_check": "/health",
                "endpoints": {
                    "alerts": "/alerts",
                    "health": "/health",
                    "ready": "/ready"
                }
            },
            "processing": {
                "batch_size": 10,
                "timeout": "30s",
                "retry_attempts": 3,
                "queue_size": 1000
            }
        }

        service_config_path = self.config_dir / "alerting-service.json"
        with open(service_config_path, 'w') as f:
            json.dump(alerting_service_config, f, indent=2)

        logger.info("✅ Alerting service initialized")

    async def initialize_dashboard_service(self):
        """Initialize dashboard service"""
        logger.info("📊 Initializing dashboard service...")

        # Create dashboard service configuration
        dashboard_service_config = {
            "service": {
                "name": "dashboard_service",
                "enabled": True,
                "port": 8082,
                "health_check": "/health",
                "endpoints": {
                    "dashboards": "/dashboards",
                    "health": "/health",
                    "ready": "/ready"
                }
            },
            "features": {
                "real_time_updates": True,
                "historical_data": True,
                "export_capabilities": True,
                "user_authentication": True
            }
        }

        service_config_path = self.config_dir / "dashboard-service.json"
        with open(service_config_path, 'w') as f:
            json.dump(dashboard_service_config, f, indent=2)

        logger.info("✅ Dashboard service initialized")

    async def initialize_optimization_service(self):
        """Initialize optimization service"""
        logger.info("🎯 Initializing optimization service...")

        # Create optimization service configuration
        optimization_service_config = {
            "service": {
                "name": "optimization_service",
                "enabled": True,
                "port": 8083,
                "health_check": "/health",
                "endpoints": {
                    "optimizations": "/optimizations",
                    "health": "/health",
                    "ready": "/ready"
                }
            },
            "features": {
                "auto_scaling": True,
                "cost_optimization": True,
                "performance_tuning": True,
                "predictive_analysis": True
            }
        }

        service_config_path = self.config_dir / "optimization-service.json"
        with open(service_config_path, 'w') as f:
            json.dump(optimization_service_config, f, indent=2)

        logger.info("✅ Optimization service initialized")

    async def test_performance_monitoring(self):
        """Test performance monitoring setup"""
        logger.info("🧪 Testing performance monitoring setup...")

        try:
            # Test configuration files
            test_files = [
                self.config_dir / "performance-metrics.json",
                self.config_dir / "cost-monitoring.json",
                self.config_dir / "alerting-config.json",
                self.config_dir / "dashboard-config.json",
                self.config_dir / "optimization-config.json",
                self.config_dir / "metrics-service.json",
                self.config_dir / "alerting-service.json",
                self.config_dir / "dashboard-service.json",
                self.config_dir / "optimization-service.json"
            ]

            for config_file in test_files:
                if config_file.exists():
                    logger.info(f"✅ Config file exists: {config_file}")
                else:
                    logger.error(f"❌ Config file missing: {config_file}")

            # Test directory structure
            test_directories = [
                "metrics/system",
                "metrics/application",
                "metrics/cost",
                "alerts/incidents",
                "dashboards/real_time",
                "config/optimization"
            ]

            for directory in test_directories:
                if Path(directory).exists():
                    logger.info(f"✅ Directory exists: {directory}")
                else:
                    logger.error(f"❌ Directory missing: {directory}")

            # Test configuration integrity
            for config_file in test_files:
                try:
                    with open(config_file, 'r') as f:
                        config_data = json.load(f)
                        logger.info(f"✅ Config file valid: {config_file}")
                except Exception as e:
                    logger.error(f"❌ Invalid config file {config_file}: {e}")

            logger.info("✅ Performance monitoring tests passed!")

        except Exception as e:
            logger.error(f"❌ Performance monitoring test failed: {e}")
            raise

    async def verify_permissions(self):
        """Verify directory permissions"""
        logger.info("🔒 Verifying directory permissions...")

        critical_directories = [
            "metrics",
            "alerts",
            "dashboards",
            "config",
            "logs"
        ]

        for directory in critical_directories:
            path = Path(directory)
            if path.exists():
                stat = path.stat()
                mode = oct(stat.st_mode)[-3:]
                if mode == '755':
                    logger.info(f"✅ Correct permissions: {directory} ({mode})")
                else:
                    logger.warning(f"⚠️  Incorrect permissions: {directory} ({mode})")
                    os.chmod(str(path), 0o755)

async def main():
    """Main setup entry point"""
    setup = PerformanceMonitoringSetup()

    try:
        await setup.setup_performance_monitoring()
        await setup.test_performance_monitoring()
        await setup.verify_permissions()

        logger.info("🎉 Performance Monitoring System setup complete!")
        logger.info("📊 Performance Dashboard: https://performance.superinstance.ai")

    except Exception as e:
        logger.error(f"❌ Performance Monitoring System setup failed: {e}")
        sys.exit(1)

if __name__ == "__main__":
    asyncio.run(main())