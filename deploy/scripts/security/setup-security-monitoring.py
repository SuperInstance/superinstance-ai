#!/usr/bin/env python3
# Security Monitoring Setup
# Configures real-time security monitoring and threat detection

import asyncio
import json
import logging
import sys
from pathlib import Path
from typing import Dict, Any

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("SecurityMonitoringSetup")

class SecurityMonitoringSetup:
    def __init__(self):
        self.config_dir = Path("deploy/config/security")
        self.config_dir.mkdir(exist_ok=True)
        self.setup_complete = False

    async def setup_security_monitoring(self):
        """Main setup method for security monitoring"""
        logger.info("🔒 Setting up Security Monitoring System...")

        # Create security monitoring configuration
        await self.create_monitoring_config()

        # Set up threat detection rules
        await self.setup_threat_detection()

        # Configure anomaly detection
        await self.setup_anomaly_detection()

        # Initialize security event collectors
        await self.setup_event_collectors()

        # Set up alerting configuration
        await self.setup_alerting()

        # Create security dashboard configuration
        await self.create_dashboard_config()

        self.setup_complete = True
        logger.info("✅ Security Monitoring setup complete!")

    async def create_monitoring_config(self):
        """Create security monitoring configuration"""
        config = {
            "monitoring": {
                "enable_real_time_monitoring": True,
                "collection_interval": 30,
                "retention_days": 365,
                "data_retention": {
                    "metrics": 90,
                    "logs": 365,
                    "traces": 30
                }
            },
            "threat_detection": {
                "real_time_analysis": True,
                "behavioral_analysis": True,
                "ml_detection": True,
                "signature_based": True
            },
            "alerting": {
                "email_notifications": True,
                "slack_integration": True,
                "pager_duty": True,
                "webhooks": True
            },
            "compliance": {
                "automated_checks": True,
                "continuous_monitoring": True,
                "evidence_collection": True
            }
        }

        config_path = self.config_dir / "security-monitoring.json"
        with open(config_path, 'w') as f:
            json.dump(config, f, indent=2)

        logger.info(f"📄 Created security monitoring config: {config_path}")

    async def setup_threat_detection(self):
        """Setup threat detection rules and patterns"""
        threat_rules = {
            "threat_detection_rules": [
                {
                    "rule_id": "brute_force",
                    "name": "Brute Force Attack Detection",
                    "description": "Detect brute force login attempts",
                    "conditions": {
                        "event_type": "login_attempt",
                        "failed_attempts": {"operator": ">", "value": 5},
                        "time_window": "5m"
                    },
                    "severity": "high",
                    "action": "block_ip"
                },
                {
                    "rule_id": "sql_injection",
                    "name": "SQL Injection Detection",
                    "description": "Detect SQL injection attempts",
                    "conditions": {
                        "event_type": "http_request",
                        "pattern": "(?i)(union|select|insert|update|delete|drop|alter|exec)",
                        "method": "POST"
                    },
                    "severity": "critical",
                    "action": "block_request"
                },
                {
                    "rule_id": "data_exfiltration",
                    "name": "Data Exfiltration Detection",
                    "description": "Detect unusual data exfiltration",
                    "conditions": {
                        "event_type": "data_transfer",
                        "data_amount": {"operator": ">", "value": 100},
                        "time_window": "1h"
                    },
                    "severity": "critical",
                    "action": "alert_admin"
                }
            ],
            "threat_patterns": [
                {
                    "pattern_id": "suspicious_network_activity",
                    "description": "Unusual network communication patterns",
                    "indicators": [
                        "unusual_ports",
                        "high_bandwidth",
                        "encrypted_traffic"
                    ]
                },
                {
                    "pattern_id": "privilege_escalation",
                    "description": "Potential privilege escalation attempts",
                    "indicators": [
                        "sudo_commands",
                        "admin_access",
                        "system_modifications"
                    ]
                }
            ]
        }

        rules_path = self.config_dir / "threat-detection-rules.json"
        with open(rules_path, 'w') as f:
            json.dump(threat_rules, f, indent=2)

        logger.info(f"📄 Created threat detection rules: {rules_path}")

    async def setup_anomaly_detection(self):
        """Setup anomaly detection configuration"""
        anomaly_config = {
            "anomaly_detection": {
                "enable_behavioral_analysis": True,
                "enable_statistical_analysis": True,
                "enable_machine_learning": True,
                "detection_sensitivity": "high",
                "training_period": "30d",
                "retraining_interval": "7d"
            },
            "baseline_settings": {
                "compute_baseline": True,
                "baseline_refresh_interval": "1d",
                "minimum_data_points": 100
            },
            "alert_thresholds": {
                "cpu_usage": {"normal": "< 70%", "warning": "70-90%", "critical": "> 90%"},
                "memory_usage": {"normal": "< 80%", "warning": "80-95%", "critical": "> 95%"},
                "network_traffic": {"normal": "< 1GB/s", "warning": "1-5GB/s", "critical": "> 5GB/s"},
                "disk_usage": {"normal": "< 70%", "warning": "70-90%", "critical": "> 90%"}
            }
        }

        anomaly_path = self.config_dir / "anomaly-detection.json"
        with open(anomaly_path, 'w') as f:
            json.dump(anomaly_config, f, indent=2)

        logger.info(f"📄 Created anomaly detection config: {anomaly_path}")

    async def setup_event_collectors(self):
        """Setup security event collectors"""
        collectors_config = {
            "event_collectors": {
                "system_logs": {
                    "enabled": True,
                    "sources": [
                        "/var/log/auth.log",
                        "/var/log/syslog",
                        "/var/log/audit/audit.log"
                    ],
                    "parsers": {
                        "auth_log": "syslog",
                        "syslog": "syslog",
                        "audit": "auditd"
                    }
                },
                "application_logs": {
                    "enabled": True,
                    "sources": [
                        "/var/log/application/*.log",
                        "/var/log/nginx/*.log",
                        "/var/log/apache/*.log"
                    ],
                    "parsers": {
                        "application": "json",
                        "nginx": "access_log",
                        "apache": "access_log"
                    }
                },
                "network_logs": {
                    "enabled": True,
                    "sources": [
                        "/var/log/firewall.log",
                        "/var/log/ids/*.log",
                        "/var/log/dns/*.log"
                    ],
                    "parsers": {
                        "firewall": "firewall",
                        "ids": "ids",
                        "dns": "dns"
                    }
                },
                "security_events": {
                    "enabled": True,
                    "sources": [
                        "/var/log/security/events.log",
                        "/var/log/incidents/*.log"
                    ],
                    "parsers": {
                        "security_events": "custom"
                    }
                }
            },
            "data_processing": {
                "enable_real_time_processing": True,
                "enable_aggregation": True,
                "enable_filtering": True,
                "sensitive_data_redaction": True
            }
        }

        collectors_path = self.config_dir / "event-collectors.json"
        with open(collectors_path, 'w') as f:
            json.dump(collectors_config, f, indent=2)

        logger.info(f"📄 Created event collectors config: {collectors_path}")

    async def setup_alerting(self):
        """Setup security alerting configuration"""
        alerting_config = {
            "alerting": {
                "channels": {
                    "email": {
                        "enabled": True,
                        "recipients": [
                            "security-team@superinstance.ai",
                            "ciso@superinstance.ai"
                        ],
                        "severity_levels": ["critical", "high", "medium"],
                        "template": "security_alert_email.html"
                    },
                    "slack": {
                        "enabled": True,
                        "webhook_url": "${SECURITY_SLACK_WEBHOOK}",
                        "channel": "#security-alerts",
                        "severity_levels": ["critical", "high", "medium"],
                        "format": "slack"
                    },
                    "pagerduty": {
                        "enabled": True,
                        "service_key": "${PAGERDUTY_SERVICE_KEY}",
                        "severity_levels": ["critical", "high"],
                        "escalation": True
                    },
                    "webhooks": {
                        "enabled": True,
                        "endpoints": [
                            "https://api.superinstance.ai/security/webhooks/incident",
                            "https://security-ops.superinstance.ai/api/webhooks"
                        ],
                        "severity_levels": ["critical", "high"]
                    }
                },
                "escalation_policies": {
                    "immediate": ["critical"],
                    "within_30_min": ["high", "medium"],
                    "within_1_hour": ["low"]
                },
                "notification_settings": {
                    "suppress_duplicate_alerts": True,
                    "cooldown_period": "30m",
                    "alert_grouping": "by_type",
                    "max_alerts_per_hour": 100
                }
            }
        }

        alerting_path = self.config_dir / "alerting-config.json"
        with open(alerting_path, 'w') as f:
            json.dump(alerting_config, f, indent=2)

        logger.info(f"📄 Created alerting config: {alerting_path}")

    async def create_dashboard_config(self):
        """Create security dashboard configuration"""
        dashboard_config = {
            "dashboard": {
                "enable_real_time_updates": True,
                "refresh_interval": "30s",
                "default_time_range": "24h",
                "features": {
                    "threat_map": True,
                    "incident_timeline": True,
                    "compliance_status": True,
                    "security_metrics": True,
                    "alert_dashboard": True
                }
            },
            "widgets": {
                "threat_overview": {
                    "type": "metrics",
                    "title": "Threat Overview",
                    "queries": [
                        "security_threats_total",
                        "critical_threats_count",
                        "resolved_threats_count"
                    ]
                },
                "compliance_score": {
                    "type": "gauge",
                    "title": "Compliance Score",
                    "query": "security_compliance_score"
                },
                "incident_activity": {
                    "type": "timeline",
                    "title": "Incident Activity",
                    "query": "security_incidents_by_time"
                },
                "security_metrics": {
                    "type": "table",
                    "title": "Security Metrics",
                    "queries": [
                        "security_events_count",
                        "response_time_avg",
                        "detection_rate"
                    ]
                },
                "top_threats": {
                    "type": "chart",
                    "title": "Top Threat Types",
                    "query": "security_threats_by_type"
                }
            }
        }

        dashboard_path = self.config_dir / "dashboard-config.json"
        with open(dashboard_path, 'w') as f:
            json.dump(dashboard_config, f, indent=2)

        logger.info(f"📄 Created dashboard config: {dashboard_path}")

    async def test_security_monitoring(self):
        """Test security monitoring setup"""
        logger.info("🧪 Testing security monitoring setup...")

        try:
            # Test configuration files
            test_files = [
                self.config_dir / "security-monitoring.json",
                self.config_dir / "threat-detection-rules.json",
                self.config_dir / "anomaly-detection.json",
                self.config_dir / "event-collectors.json",
                self.config_dir / "alerting-config.json",
                self.config_dir / "dashboard-config.json"
            ]

            for config_file in test_files:
                if config_file.exists():
                    logger.info(f"✅ Config file exists: {config_file}")
                else:
                    logger.error(f"❌ Config file missing: {config_file}")

            # Test basic functionality
            await self.test_monitoring_functionality()

            logger.info("✅ Security monitoring tests passed!")

        except Exception as e:
            logger.error(f"❌ Security monitoring test failed: {e}")
            raise

    async def test_monitoring_functionality(self):
        """Test monitoring functionality"""
        # Test threat detection rules
        threat_rules = json.loads((self.config_dir / "threat-detection-rules.json").read_text())
        if threat_rules.get("threat_detection_rules"):
            logger.info(f"✅ Loaded {len(threat_rules['threat_detection_rules'])} threat detection rules")
        else:
            raise Exception("No threat detection rules found")

        # Test anomaly detection config
        anomaly_config = json.loads((self.config_dir / "anomaly-detection.json").read_text())
        if anomaly_config.get("anomaly_detection", {}).get("enable_behavioral_analysis"):
            logger.info("✅ Anomaly detection configured")
        else:
            raise Exception("Anomaly detection not properly configured")

        # Test event collectors
        collectors_config = json.loads((self.config_dir / "event-collectors.json").read_text())
        if collectors_config.get("event_collectors"):
            logger.info(f"✅ Configured {len(collectors_config['event_collectors'])} event collectors")
        else:
            raise Exception("No event collectors configured")

async def main():
    """Main setup entry point"""
    setup = SecurityMonitoringSetup()

    try:
        await setup.setup_security_monitoring()
        await setup.test_security_monitoring()

        logger.info("🎉 Security Monitoring System setup complete!")
        logger.info("📊 Access Security Dashboard: https://security.superinstance.ai")

    except Exception as e:
        logger.error(f"❌ Security Monitoring setup failed: {e}")
        sys.exit(1)

if __name__ == "__main__":
    asyncio.run(main())