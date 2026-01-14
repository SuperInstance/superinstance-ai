# Enterprise Operations Implementation Guide

## Overview

This guide provides step-by-step instructions for implementing and operating the enterprise-grade operational systems for SuperInstance.AI.

## Prerequisites

- Node.js 20+ installed
- pnpm package manager
- Access to Cloudflare account
- Grafana instance (self-hosted or cloud)
- PagerDuty account (for production)
- GitHub repository access

---

## Table of Contents

1. [Initial Setup](#initial-setup)
2. [Monitoring Implementation](#monitoring-implementation)
3. [Incident Response Setup](#incident-response-setup)
4. [Disaster Recovery Setup](#disaster-recovery-setup)
5. [Cost Management Setup](#cost-management-setup)
6. [SLA Monitoring Setup](#sla-monitoring-setup)
7. [Daily Operations](#daily-operations)
8. [Automation](#automation)

---

## Initial Setup

### 1. Environment Configuration

Create environment variables file:

```bash
# Create .env.production file
cat > .env.production << EOF
# Monitoring
GRAFANA_URL=https://grafana.superinstance.ai
GRAFANA_API_KEY=your-grafana-api-key

# On-Call
PAGERDUTY_API_KEY=your-pagerduty-api-key
PAGERDUTY_SCHEDULE_ID=your-schedule-id
PAGERDUTY_ESCALATION_POLICY=your-policy-id
ON_CALL_PRIMARY=@primary-engineer
ON_CALL_SECONDARY=@secondary-engineer
ON_CALL_MANAGER=@engineering-lead

# SLA
SLA_NOTIFICATION_EMAIL=ops@superinstance.ai
SLA_NOTIFICATION_SLACK=#operations

# Cost
CLOUDFLARE_ACCOUNT_ID=your-account-id
EOF
```

### 2. Install Dependencies

```bash
# Install all dependencies
pnpm install

# Build all packages
pnpm build
```

### 3. Create Directory Structure

```bash
# Create necessary directories
mkdir -p scripts/monitoring/dashboards
mkdir -p scripts/monitoring/alerts
mkdir -p scripts/monitoring/oncall
mkdir -p scripts/monitoring/sla
mkdir -p scripts/cost/reports
mkdir -p scripts/cost/recommendations
mkdir -p scripts/ops/incident/data
mkdir -p scripts/ops/sla/data
```

---

## Monitoring Implementation

### Step 1: Generate Monitoring Configurations

```bash
# Generate all monitoring configurations
node scripts/monitoring/setup.ts production
```

This creates:
- Grafana dashboards (JSON files)
- Prometheus alert rules
- On-call rotation config
- SLA monitoring config
- Status page config

### Step 2: Deploy Grafana Dashboards

```bash
# Using Grafana API
curl -X POST \
  -H "Authorization: Bearer $GRAFANA_API_KEY" \
  -H "Content-Type: application/json" \
  "$GRAFANA_URL/api/dashboards/db" \
  -d @scripts/monitoring/dashboards/system-overview.json

# Repeat for all dashboards
for dashboard in scripts/monitoring/dashboards/*.json; do
  curl -X POST \
    -H "Authorization: Bearer $GRAFANA_API_KEY" \
    -H "Content-Type: application/json" \
    "$GRAFANA_URL/api/dashboards/db" \
    -d @"$dashboard"
done
```

### Step 3: Configure Prometheus

Add to `prometheus.yml`:

```yaml
global:
  scrape_interval: 30s
  evaluation_interval: 30s

rule_files:
  - "scripts/monitoring/alerts/prometheus-rules.json"

scrape_configs:
  - job_name: 'superinstance-workers'
    static_configs:
      - targets: ['session-worker.superinstance.ai']
      - targets: ['memory-worker.superinstance.ai']
      # Add all workers
```

### Step 4: Set Up Alert Routing

Configure alert routing in AlertManager:

```yaml
# alertmanager.yml
route:
  receiver: 'default'
  group_by: ['alertname', 'severity']
  group_wait: 10s
  group_interval: 10s
  repeat_interval: 12h

  routes:
    - match:
        severity: critical
      receiver: 'pagerduty-critical'
      continue: true

    - match:
        severity: warning
      receiver: 'slack-warning'

receivers:
  - name: 'pagerduty-critical'
    pagerduty_configs:
      - service_key: '$PAGERDUTY_API_KEY'

  - name: 'slack-warning'
    slack_configs:
      - api_url: '$SLACK_WEBHOOK_URL'
        channel: '#incidents'
```

### Step 5: Verify Monitoring

```bash
# Check Prometheus targets
curl http://prometheus.superinstance.ai/api/v1/targets

# Check AlertManager status
curl http://alertmanager.superinstance.io/api/v1/status

# Verify dashboards are accessible
curl -I $GRAFANA_URL/d/system-overview
```

---

## Incident Response Setup

### Step 1: Configure On-Call Rotation

```bash
# Edit on-call configuration
cat > scripts/monitoring/oncall/config.json << EOF
{
  "schedule": {
    "primary": {
      "rotation": "weekly",
      "handoff": "Monday 09:00 America/Los_Angeles"
    }
  },
  "contacts": {
    "primary": "$ON_CALL_PRIMARY",
    "secondary": "$ON_CALL_SECONDARY",
    "manager": "$ON_CALL_MANAGER"
  }
}
EOF
```

### Step 2: Set Up Incident Storage

```bash
# Create incident data directory
mkdir -p scripts/ops/incident/data/reports

# Initialize incident counter
echo "0" > scripts/ops/incident/data/counter.txt
```

### Step 3: Test Incident Declaration

```bash
# Test declaring an incident
node scripts/ops/incident/response.ts declare \
  --title "Test incident" \
  --severity minor \
  --service test-service

# Verify incident was created
node scripts/ops/incident/response.ts list

# Clean up test incident
node scripts/ops/incident/response.ts resolve --id INC-[id]
```

### Step 4: Set Up Incident Notifications

Configure Slack integration:

```bash
# Create Slack webhook
# https://api.slack.com/messaging/webhooks

# Add to environment
export SLACK_WEBHOOK_URL=https://hooks.slack.com/services/YOUR/WEBHOOK/URL
```

### Step 5: Document Incident Procedures

Share documentation with team:

```bash
# Share runbooks
# docs/enterprise/README.md
# docs/ops/runbooks/
```

---

## Disaster Recovery Setup

### Step 1: Configure Backup System

```bash
# Edit backup configuration
# Review scripts/ops/backup/create-backup.ts

# Set retention period (default: 30 days)
# Configure backup sources
```

### Step 2: Test Backup Creation

```bash
# Create a test backup
node scripts/ops/backup/create-backup.ts production

# Verify backup files exist
ls -lh backups/production/
```

### Step 3: Configure Automated Backups

Add to crontab:

```bash
# Edit crontab
crontab -e

# Add daily backup at 2 AM UTC
0 2 * * * cd /home/eileen/projects/cognitivemill && node scripts/ops/backup/create-backup.ts production >> backups/backup.log 2>&1
```

### Step 4: Test Restore Procedure

```bash
# List available backups
node scripts/ops/backup/restore.ts

# Restore a specific backup (test)
node scripts/ops/backup/restore.ts [backup-id] --dry-run
```

### Step 5: Document Recovery Procedures

Ensure team has access to:
- Disaster Recovery Plan (docs/enterprise/BUSINESS_CONTINUITY.md)
- Runbooks (docs/ops/runbooks/)
- Emergency contacts

---

## Cost Management Setup

### Step 1: Configure Cost Tracking

```bash
# Set budget limits
# Edit scripts/cost/analyzer.ts

# Update BUDGET_CONFIG
# monthly: 10000 (adjust as needed)
```

### Step 2: Generate Initial Cost Report

```bash
# Analyze current costs
node scripts/cost/analyzer.ts analyze production
```

### Step 3: Set Up Cost Alerts

```bash
# Check budget compliance
node scripts/cost/analyzer.ts budget production

# This will alert if budget exceeded
```

### Step 4: Schedule Regular Analysis

Add to crontab:

```bash
# Daily cost check at 8 AM UTC
0 8 * * * cd /home/eileen/projects/cognitivemill && node scripts/cost/analyzer.ts analyze production >> costs/cost-report.log 2>&1

# Weekly optimization review (Monday 9 AM)
0 9 * * 1 cd /home/eileen/projects/cognitivemill && node scripts/cost/analyzer.ts optimize production >> costs/optimization.log 2>&1
```

---

## SLA Monitoring Setup

### Step 1: Configure SLA Targets

```bash
# Review SLA targets
# Edit scripts/ops/sla/monitor.ts

# Update SLA_TARGETS if needed
# availability: 99.9
# latency: { p50: 50, p95: 150, p99: 300 }
# errorRate: 1.0
```

### Step 2: Check Initial SLA Status

```bash
# Check current SLA compliance
node scripts/ops/sla/monitor.ts check production
```

### Step 3: Generate Initial Report

```bash
# Generate SLA report
node scripts/ops/sla/monitor.ts report production
```

### Step 4: Set Up Continuous Monitoring

Add to crontab:

```bash
# Hourly SLA check
0 * * * * cd /home/eileen/projects/cognitivemill && node scripts/ops/sla/monitor.ts check production >> sla/check.log 2>&1

# Daily SLA report (at midnight)
0 0 * * * cd /home/eileen/projects/cognitivemill && node scripts/ops/sla/monitor.ts report production >> sla/report.log 2>&1
```

---

## Daily Operations

### Morning Checklist (9 AM)

```bash
# 1. Check system health
node scripts/ops/health/check-all.ts production

# 2. Review Grafana dashboards
# Visit: https://grafana.superinstance.ai

# 3. Check for incidents
node scripts/ops/incident/response.ts list

# 4. Check SLA compliance
node scripts/ops/sla/monitor.ts check production

# 5. Review costs
node scripts/cost/analyzer.ts analyze production
```

### Weekly Tasks (Monday 9 AM)

```bash
# 1. Generate SLA report
node scripts/ops/sla/monitor.ts report production

# 2. Generate cost optimization report
node scripts/cost/analyzer.ts optimize production

# 3. Review on-call schedule
# Ensure next week's on-call is set

# 4. Review and update runbooks
# Based on lessons learned

# 5. Team status meeting
# Discuss incidents, metrics, improvements
```

### Monthly Tasks (First Monday)

```bash
# 1. Review all SLA reports
# Identify trends and issues

# 2. Review cost reports
# Check budget compliance

# 3. Conduct backup restore test
node scripts/ops/backup/restore.ts [latest-backup-id] --dry-run

# 4. Update documentation
# Based on changes and lessons learned

# 5. Security audit
# Review access logs, rotate keys if needed
```

### Quarterly Tasks

```bash
# 1. Full disaster recovery drill
# Simulate complete failure

# 2. Review and update BCP
# docs/enterprise/BUSINESS_CONTINUITY.md

# 3. Third-party audit
# Of security, compliance, processes

# 4. Team training
# On procedures, tools, best practices

# 5. Technology review
# Evaluate new tools and improvements
```

---

## Automation

### GitHub Actions Workflows

Create `.github/workflows/daily-health-check.yml`:

```yaml
name: Daily Health Check

on:
  schedule:
    - cron: '0 9 * * *'  # 9 AM UTC
  workflow_dispatch:

jobs:
  health-check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3

      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '20'

      - name: Install dependencies
        run: pnpm install

      - name: Run health check
        run: node scripts/ops/health/check-all.ts production

      - name: Check SLA
        run: node scripts/ops/sla/monitor.ts check production

      - name: Notify on failure
        if: failure()
        uses: slackapi/slack-github-action@v1
        with:
          webhook-url: ${{ secrets.SLACK_WEBHOOK_URL }}
          payload: |
            {
              "text": "❌ Daily health check failed",
              "blocks": [
                {
                  "type": "section",
                  "text": {
                    "type": "mrkdwn",
                    "text": "❌ *Daily health check failed*\n\n<https://github.com/${{ github.repository }}/actions/runs/${{ github.run_id }}|View logs>"
                  }
                }
              ]
            }
```

### Automated Incident Response

Create webhook endpoints for automatic alert handling:

```typescript
// automated-response.ts
export async function handleAlert(alert: Alert) {
  // Critical alerts: Create incident automatically
  if (alert.severity === 'critical') {
    await declareIncident({
      title: `Auto: ${alert.name}`,
      severity: 'critical',
      service: alert.labels.service,
    });

    // Notify on-call
    await notifyOnCall(alert);
  }

  // Warning alerts: Slack notification
  if (alert.severity === 'warning') {
    await notifySlack(alert);
  }
}
```

---

## Verification

### Complete System Verification

Run this verification script:

```bash
#!/bin/bash
# verify-enterprise-setup.sh

echo "Verifying enterprise setup..."

echo "1. Checking monitoring..."
node scripts/monitoring/setup.ts production || exit 1

echo "2. Checking incident response..."
node scripts/ops/incident/response.ts list || exit 1

echo "3. Checking backups..."
ls backups/production/ || exit 1

echo "4. Checking cost management..."
node scripts/cost/analyzer.ts analyze production || exit 1

echo "5. Checking SLA monitoring..."
node scripts/ops/sla/monitor.ts check production || exit 1

echo "✅ All systems operational!"
```

---

## Troubleshooting

### Common Issues

**Issue**: Monitoring dashboards not loading
**Solution**:
```bash
# Verify Grafana API key
curl -H "Authorization: Bearer $GRAFANA_API_KEY" $GRAFANA_URL/api/user

# Re-deploy dashboards
for dashboard in scripts/monitoring/dashboards/*.json; do
  curl -X POST \
    -H "Authorization: Bearer $GRAFANA_API_KEY" \
    -H "Content-Type: application/json" \
    "$GRAFANA_URL/api/dashboards/db" \
    -d @"$dashboard"
done
```

**Issue**: Backups failing
**Solution**:
```bash
# Check backup logs
cat backups/backup.log

# Run backup manually with verbose output
node scripts/ops/backup/create-backup.ts production --verbose
```

**Issue**: SLA breaches not detected
**Solution**:
```bash
# Check metrics are being collected
curl http://prometheus.superinstance.ai/api/v1/query?query=up

# Verify SLA configuration
cat scripts/monitoring/sla/config.json
```

---

## Next Steps

1. **Complete Setup**: Finish all implementation steps
2. **Train Team**: Ensure all team members are trained
3. **Test Procedures**: Run disaster recovery drill
4. **Monitor**: Monitor systems for first week
5. **Optimize**: Adjust based on observations

---

## Support

For implementation support:

- **Documentation**: docs/enterprise/
- **Runbooks**: docs/ops/runbooks/
- **Email**: ops@superinstance.ai
- **Slack**: #operations

---

Last updated: 2026-01-13
