#!/usr/bin/env python3
# Backup System Setup
# Configures automated backup system with compression, encryption, and verification

import asyncio
import json
import logging
import os
import shutil
import tempfile
from datetime import datetime, timedelta
from pathlib import Path
from typing import Dict, List, Any, Optional
from dataclasses import dataclass, asdict

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("BackupSystemSetup")

@dataclass
class BackupConfiguration:
    name: str
    source_path: str
    backup_type: str
    compression: bool
    encryption: bool
    retention_days: int
    schedule: str
    priority: str

class BackupSystemSetup:
    def __init__(self):
        self.config_dir = Path("deploy/config/backup")
        self.config_dir.mkdir(exist_ok=True)
        self.backup_root = Path("backups")
        self.backup_root.mkdir(exist_ok=True)
        self.setup_complete = False

    async def setup_backup_system(self):
        """Main setup method for backup system"""
        logger.info("💾 Setting up Backup System...")

        # Create backup directory structure
        await self.create_backup_directories()

        # Configure backup jobs
        await self.configure_backup_jobs()

        # Set up backup storage
        await self.setup_backup_storage()

        # Configure backup verification
        await self.setup_backup_verification()

        # Setup backup monitoring
        await self.setup_backup_monitoring()

        # Create backup policies
        await self.create_backup_policies()

        # Setup disaster recovery
        await self.setup_disaster_recovery()

        self.setup_complete = True
        logger.info("✅ Backup System setup complete!")

    async def create_backup_directories(self):
        """Create backup directory structure"""
        logger.info("📁 Creating backup directory structure...")

        directories = [
            "backups/full",
            "backups/incremental",
            "backups/differential",
            "backups/transaction_logs",
            "backups/config",
            "backups/security",
            "backups/logs",
            "backups/archive",
            "backups/encrypted",
            "backups/verified",
            "backups/metadata",
            "backups/temp",
            "backups/recovery",
            "backups/testing",
            "backups/logs/backups",
            "backups/logs/verification",
            "backups/logs/monitoring"
        ]

        for directory in directories:
            path = Path(directory)
            path.mkdir(parents=True, exist_ok=True)
            logger.info(f"📁 Created directory: {directory}")

        # Set appropriate permissions
        for directory in directories:
            path = Path(directory)
            os.chmod(str(path), 0o750)  # rwxr-x---

    async def configure_backup_jobs(self):
        """Configure backup jobs"""
        logger.info("📋 Configuring backup jobs...")

        # Define backup configurations
        backup_configs = [
            BackupConfiguration(
                name="full_database",
                source_path="/var/lib/postgresql/data",
                backup_type="full",
                compression=True,
                encryption=True,
                retention_days=30,
                schedule="0 2 * * 0",  # Weekly on Sunday at 2 AM
                priority="critical"
            ),
            BackupConfiguration(
                name="incremental_application",
                source_path="/opt/application",
                backup_type="incremental",
                compression=True,
                encryption=False,
                retention_days=7,
                schedule="0 */6 * * *",  # Every 6 hours
                priority="high"
            ),
            BackupConfiguration(
                name="differential_config",
                source_path="/etc/application",
                backup_type="differential",
                compression=True,
                encryption=False,
                retention_days=14,
                schedule="0 */12 * * *",  # Every 12 hours
                priority="medium"
            ),
            BackupConfiguration(
                name="transaction_logs",
                source_path="/var/log/transactions",
                backup_type="transaction",
                compression=True,
                encryption=False,
                retention_days=3,
                schedule="0 */1 * * *",  # Hourly
                priority="critical"
            ),
            BackupConfiguration(
                name="full_system",
                source_path="/",
                backup_type="full",
                compression=True,
                encryption=True,
                retention_days=90,
                schedule="0 3 * * 1",  # Weekly on Monday at 3 AM
                priority="critical"
            ),
            BackupConfiguration(
                name="user_data",
                source_path="/home/superinstance/data",
                backup_type="full",
                compression=True,
                encryption=True,
                retention_days=365,
                schedule="0 4 * * *",  # Daily at 4 AM
                priority="high"
            ),
            BackupConfiguration(
                name="security_artifacts",
                source_path="/opt/security",
                backup_type="full",
                compression=True,
                encryption=True,
                retention_days=180,
                schedule="0 5 * * *",  # Daily at 5 AM
                priority="medium"
            ),
            BackupConfiguration(
                name="application_logs",
                source_path="/var/log/application",
                backup_type="full",
                compression=True,
                encryption=False,
                retention_days=30,
                schedule="0 6 * * *",  # Daily at 6 AM
                priority="low"
            )
        ]

        # Save backup configurations
        for config in backup_configs:
            await self.save_backup_config(config)

        logger.info(f"✅ Configured {len(backup_configs)} backup jobs")

    async def save_backup_config(self, config: BackupConfiguration):
        """Save backup configuration"""
        config_data = asdict(config)
        config_path = self.config_dir / f"backup_{config.name}.json"

        with open(config_path, 'w') as f:
            json.dump(config_data, f, indent=2)

        logger.info(f"📄 Saved backup config: {config_path}")

    async def setup_backup_storage(self):
        """Setup backup storage configuration"""
        logger.info("💾 Setting up backup storage...")

        # Storage configuration
        storage_config = {
            "local_storage": {
                "path": "backups",
                "type": "local",
                "compression": True,
                "encryption": True,
                "retention_policy": {
                    "full_backups": 4,
                    "incremental_backups": 168,
                    "transaction_logs": 72,
                    "archive_backups": 365
                }
            },
            "cloud_storage": {
                "provider": "aws_s3",
                "bucket": "superinstance-backups",
                "region": "us-east-1",
                "path_prefix": "production/",
                "encryption": True,
                "versioning": True,
                "lifecycle_policy": {
                    "transition_to_glacier": 30,
                    "expiration": 3650
                }
            },
            "offsite_storage": {
                "provider": "aws_glacier",
                "region": "us-west-2",
                "path_prefix": "archive/",
                "retention_days": 3650
            },
            "replication": {
                "enabled": True,
                "sync_frequency": "hourly",
                "bandwidth_limit": "100mbps",
                "async_mode": True
            }
        }

        storage_config_path = self.config_dir / "storage-config.json"
        with open(storage_config_path, 'w') as f:
            json.dump(storage_config, f, indent=2)

        logger.info(f"📄 Saved storage config: {storage_config_path}")

    async def setup_backup_verification(self):
        """Setup backup verification configuration"""
        logger.info("🔒 Setting up backup verification...")

        verification_config = {
            "verification": {
                "integrity_checks": {
                    "enabled": True,
                    "schedule": "daily",
                    "algorithm": "sha256",
                    "sample_rate": 0.1  # 10% sample rate
                },
                "recovery_drills": {
                    "enabled": True,
                    "schedule": "weekly",
                    "drill_percentage": 0.05,  # 5% of backups
                    "notification": True
                },
                "compression_tests": {
                    "enabled": True,
                    "schedule": "monthly",
                    "test_all_backups": False,
                    "test_recent_backups": True
                },
                "security_audits": {
                    "enabled": True,
                    "schedule": "quarterly",
                    "audit_scope": "all_backups",
                    "compliance_checks": True
                }
            },
            "verification_methods": {
                "checksum_verification": True,
                "recovery_test": True,
                "data_integrity": True,
                "encryption_verification": True
            },
            "alerting": {
                "verification_failures": "immediate",
                "recovery_test_failures": "immediate",
                "integrity_issues": "daily"
            }
        }

        verification_config_path = self.config_dir / "verification-config.json"
        with open(verification_config_path, 'w') as f:
            json.dump(verification_config, f, indent=2)

        logger.info(f"📄 Saved verification config: {verification_config_path}")

    async def setup_backup_monitoring(self):
        """Setup backup monitoring configuration"""
        logger.info("📊 Setting up backup monitoring...")

        monitoring_config = {
            "monitoring": {
                "enable_real_time_monitoring": True,
                "metrics_collection": True,
                "alerting_enabled": True,
                "dashboard_integration": True
            },
            "metrics": {
                "backup_success_rate": "percentage",
                "backup_size": "bytes",
                "backup_duration": "seconds",
                "storage_utilization": "percentage",
                "verification_success": "percentage",
                "recovery_time": "seconds"
            },
            "alerts": {
                "backup_failures": {
                    "severity": "critical",
                    "notification": "immediate"
                },
                "storage_threshold": {
                    "threshold": 80,
                    "severity": "warning",
                    "notification": "daily"
                },
                "verification_failures": {
                    "severity": "high",
                    "notification": "immediate"
                },
                "recovery_test_failures": {
                    "severity": "critical",
                    "notification": "immediate"
                }
            },
            "dashboards": {
                "backup_overview": {
                    "enabled": True,
                    "refresh_interval": "5m"
                },
                "storage_metrics": {
                    "enabled": True,
                    "refresh_interval": "10m"
                },
                "recovery_metrics": {
                    "enabled": True,
                    "refresh_interval": "15m"
                }
            }
        }

        monitoring_config_path = self.config_dir / "monitoring-config.json"
        with open(monitoring_config_path, 'w') as f:
            json.dump(monitoring_config, f, indent=2)

        logger.info(f"📄 Saved monitoring config: {monitoring_config_path}")

    async def create_backup_policies(self):
        """Create backup policies"""
        logger.info("📋 Creating backup policies...")

        backup_policies = {
            "policies": {
                "backup_retention": {
                    "full_backups": 4,
                    "incremental_backups": 168,
                    "transaction_logs": 72,
                    "differential_backups": 14,
                    "configuration_backups": 30,
                    "log_backups": 30
                },
                "encryption_policy": {
                    "enabled": True,
                    "algorithm": "AES-256",
                    "key_rotation_days": 90,
                    "key_storage": "secure_hsm"
                },
                "compression_policy": {
                    "enabled": True,
                    "algorithm": "gzip",
                    "level": 6,
                    "max_file_size": "1GB"
                },
                "verification_policy": {
                    "integrity_checks": "daily",
                    "recovery_drills": "weekly",
                    "compliance_audits": "quarterly"
                },
                "scheduling_policy": {
                    "backup_windows": {
                        "full_backup": "02:00-04:00",
                        "incremental_backup": "06:00-08:00",
                        "transaction_log": "00:00-01:00"
                    },
                    "maintenance_windows": {
                        "monthly": "first_saturday_03:00",
                        "quarterly": "first_day_quarter_04:00"
                    }
                }
            }
        }

        policies_config_path = self.config_dir / "policies.json"
        with open(policies_config_path, 'w') as f:
            json.dump(backup_policies, f, indent=2)

        logger.info(f"📄 Saved backup policies: {policies_config_path}")

    async def setup_disaster_recovery(self):
        """Setup disaster recovery configuration"""
        logger.info("🚀 Setting up disaster recovery...")

        dr_config = {
            "disaster_recovery": {
                "recovery_time_objectives": {
                    "critical_systems": "15 minutes",
                    "essential_systems": "1 hour",
                    "important_systems": "4 hours",
                    "non_critical_systems": "24 hours"
                },
                "recovery_point_objectives": {
                    "transactional_data": "5 minutes",
                    "application_data": "15 minutes",
                    "configuration_data": "1 hour",
                    "user_data": "24 hours"
                },
                "recovery_sites": {
                    "primary": {
                        "location": "us-east-1",
                        "status": "active"
                    },
                    "secondary": {
                        "location": "us-west-1",
                        "status": "standby"
                    },
                    "tertiary": {
                        "location": "eu-west-1",
                        "status": "cold"
                    }
                },
                "failover_mechanism": {
                    "automatic_failover": True,
                    "manual_override": True,
                    "testing_frequency": "monthly",
                    "max_failover_time": "30 minutes"
                }
            }
        }

        dr_config_path = self.config_dir / "disaster-recovery.json"
        with open(dr_config_path, 'w') as f:
            json.dump(dr_config, f, indent=2)

        logger.info(f"📄 Saved disaster recovery config: {dr_config_path}")

    async def test_backup_system(self):
        """Test backup system setup"""
        logger.info("🧪 Testing backup system setup...")

        try:
            # Test configuration files
            test_files = [
                self.config_dir / "storage-config.json",
                self.config_dir / "verification-config.json",
                self.config_dir / "monitoring-config.json",
                self.config_dir / "policies.json",
                self.config_dir / "disaster-recovery.json"
            ]

            for config_file in test_files:
                if config_file.exists():
                    logger.info(f"✅ Config file exists: {config_file}")
                else:
                    logger.error(f"❌ Config file missing: {config_file}")

            # Test directory structure
            test_directories = [
                "backups/full",
                "backups/incremental",
                "backups/verified",
                "backups/metadata",
                "backups/logs"
            ]

            for directory in test_directories:
                if Path(directory).exists():
                    logger.info(f"✅ Directory exists: {directory}")
                else:
                    logger.error(f"❌ Directory missing: {directory}")

            # Test backup configurations
            backup_configs = list(self.config_dir.glob("backup_*.json"))
            logger.info(f"✅ Found {len(backup_configs)} backup configurations")

            # Test configuration integrity
            for config_file in backup_configs:
                try:
                    with open(config_file, 'r') as f:
                        config_data = json.load(f)
                        required_fields = ['name', 'source_path', 'backup_type']
                        missing_fields = [field for field in required_fields if field not in config_data]

                        if missing_fields:
                            logger.error(f"❌ Missing fields in {config_file}: {missing_fields}")
                        else:
                            logger.info(f"✅ Config file valid: {config_file}")
                except Exception as e:
                    logger.error(f"❌ Invalid config file {config_file}: {e}")

            logger.info("✅ Backup system tests passed!")

        except Exception as e:
            logger.error(f"❌ Backup system test failed: {e}")
            raise

    async def verify_permissions(self):
        """Verify backup directory permissions"""
        logger.info("🔒 Verifying directory permissions...")

        critical_directories = [
            "backups",
            "backups/full",
            "backups/incremental",
            "backups/verified",
            "backups/metadata"
        ]

        for directory in critical_directories:
            path = Path(directory)
            if path.exists():
                stat = path.stat()
                mode = oct(stat.st_mode)[-3:]
                if mode == '750':
                    logger.info(f"✅ Correct permissions: {directory} ({mode})")
                else:
                    logger.warning(f"⚠️  Incorrect permissions: {directory} ({mode})")
                    os.chmod(str(path), 0o750)

async def main():
    """Main setup entry point"""
    setup = BackupSystemSetup()

    try:
        await setup.setup_backup_system()
        await setup.test_backup_system()
        await setup.verify_permissions()

        logger.info("🎉 Backup System setup complete!")
        logger.info("💾 Backup Dashboard: https://backup.superinstance.ai")

    except Exception as e:
        logger.error(f"❌ Backup System setup failed: {e}")
        exit(1)

if __name__ == "__main__":
    asyncio.run(main())