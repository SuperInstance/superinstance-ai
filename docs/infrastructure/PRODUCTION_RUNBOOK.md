# ═══════════════════════════════════════════════════════════════════════════════
# SuperInstance.AI - Production Infrastructure Runbook
# ═══════════════════════════════════════════════════════════════════════════════

**Last Updated:** 2026-01-13
**Environment:** Production
**Status:** Operational

---

## Table of Contents

1. [Overview](#overview)
2. [Architecture](#architecture)
3. [Service Management](#service-management)
4. [Monitoring and Alerting](#monitoring-and-alerting)
5. [Backup and Recovery](#backup-and-recovery)
6. [Security Procedures](#security-procedures)
7. [Incident Response](#incident-response)
8. [Maintenance Procedures](#maintenance-procedures)
9. [Troubleshooting](#troubleshooting)
10. [Contact Information](#contact-information)

---

## Overview

### Infrastructure Stack

```
┌─────────────────────────────────────────────────────────────────┐
│                    CLOUDFLARE CDN / WAF                        │
│                   (DDoS Protection, SSL)                       │
└────────────────────────┬───────────────────────────────────────┘
                         │
┌────────────────────────▼───────────────────────────────────────┐
│                    NGINX REVERSE PROXY                         │
│                  (SSL Termination, Routing)                    │
└────────────────────────┬───────────────────────────────────────┘
                         │
┌────────────────────────▼───────────────────────────────────────┐
│                   GO NATIVE ROUTER                             │
│                 (Load Balancing, Cache)                        │
└─────┬───────┬───────┬───────┬───────┬───────┬───────┬─────────┘
      │       │       │       │       │       │       │
┌─────▼───┐ ┌─▼────┐ ┌▼────┐ ┌▼────┐ ┌▼────┐ ┌▼────┐ ┌▼────┐
│ SESSION │ │MEMORY│ │GPU  │ │BATCH│ │MCP  │ │ESCAL│ │SCHED│
│ WORKER  │ │WORKER│ │ORCH │ │PROC │ │SRV  │ │ATION│ │ULER │
└─────┬───┘ └───┬──┘ └─┬───┘ └─┬───┘ └─┬───┘ └─┬───┘ └─┬───┘
      │        │      │      │      │      │      │      │
┌─────▼────────▼──────▼──────▼──────▼──────▼──────▼──────▼──────┐
│                  DATA LAYER                                    │
│  ┌────────┐  ┌────────┐  ┌────────┐  ┌────────┐              │
│  │POSTGRES│  │ REDIS  │  │  D1    │  │   R2   │              │
│  │        │  │        │  │DATABASES│  │BUCKETS │              │
│  └────────┘  └────────┘  └────────┘  └────────┘              │
└────────────────────────────────────────────────────────────────┘
```

### Key Components

| Component | Technology | Purpose | Status |
|-----------|-----------|---------|--------|
| **CDN** | Cloudflare | DDoS protection, CDN, SSL | ✅ Active |
| **Load Balancer** | Nginx | Reverse proxy, SSL termination | ✅ Active |
| **Router** | Go Native | Request routing, load balancing | ✅ Active |
| **Workers** | TypeScript | Business logic (26 workers) | ✅ Active |
| **Databases** | PostgreSQL, Redis, D1 | Data persistence | ✅ Active |
| **Storage** | R2, Volumes | Object storage, file storage | ✅ Active |
| **Monitoring** | Prometheus, Grafana | Metrics, alerting, dashboards | ✅ Active |
| **Logging** | Cloudflare Logs | Centralized logging | ✅ Active |

---

## Architecture

### Network Topology

```
172.20.0.0/16 - superinstance (internal services)
172.21.0.0/16 - public (public-facing services)
172.22.0.0/16 - monitoring (monitoring stack)
```

### Service Ports

| Service | Port | Purpose |
|---------|------|---------|
| Nginx | 80, 443 | HTTP/HTTPS |
| Router | 8080 | Main API |
| Router Metrics | 8181 | Prometheus metrics |
| Session Worker | 8787 | Session management |
| Memory Worker | 8789 | Memory operations |
| GPU Orchestrator | 8793 | GPU orchestration |
| Prometheus | 9090 | Metrics collection |
| Alertmanager | 9093 | Alert routing |
| Grafana | 3001 | Dashboards |
| Node Exporter | 9100 | System metrics |
| cAdvisor | 8081 | Container metrics |

### Resource Allocation

| Service Type | CPU Limit | Memory Limit | Replicas |
|-------------|-----------|--------------|----------|
| Router | 2.0 | 512M | 1 |
| Session Worker | 1.0 | 256M | 2 |
| Memory Worker | 1.5 | 512M | 2 |
| GPU Orchestrator | 2.0 | 1G | 1 |
| Batch Processor | 2.0 | 512M | 2 |
| PostgreSQL | 2.0 | 2G | 1 |
| Redis | 1.0 | 512M | 1 |

---

## Service Management

### Starting All Services

```bash
# Start all production services
docker compose -f docker-compose.yml -f docker-compose.prod.yml --env-file .env.production up -d

# Start specific service
docker compose -f docker-compose.yml -f docker-compose.prod.yml --env-file .env.production up -d router

# Start with scaling
docker compose -f docker-compose.yml -f docker-compose.prod.yml --env-file .env.production up -d --scale session-worker=3
```

### Stopping Services

```bash
# Stop all services gracefully
docker compose -f docker-compose.yml -f docker-compose.prod.yml --env-file .env.production down

# Stop specific service
docker compose -f docker-compose.yml -f docker-compose.prod.yml --env-file .env.production stop session-worker

# Force stop
docker compose -f docker-compose.yml -f docker-compose.prod.yml --env-file .env.production kill session-worker
```

### Restarting Services

```bash
# Restart all services
docker compose -f docker-compose.yml -f docker-compose.prod.yml --env-file .env.production restart

# Restart specific service
docker compose -f docker-compose.yml -f docker-compose.prod.yml --env-file .env.production restart router
```

### Viewing Logs

```bash
# View all logs
docker compose -f docker-compose.yml -f docker-compose.prod.yml --env-file .env.production logs -f

# View specific service logs
docker compose -f docker-compose.yml -f docker-compose.prod.yml --env-file .env.production logs -f router

# View last 100 lines
docker compose -f docker-compose.yml -f docker-compose.prod.yml --env-file .env.production logs --tail=100 router

# View logs since timestamp
docker compose -f docker-compose.yml -f docker-compose.prod.yml --env-file .env.production logs --since="2024-01-15T10:00:00" router
```

### Service Health Checks

```bash
# Check all service health
docker compose -f docker-compose.yml -f docker-compose.prod.yml --env-file .env.production ps

# Check specific service health
docker inspect si-router --format='{{.State.Health.Status}}'

# Run health check script
node scripts/ops/health/check-all.ts production
```

---

## Monitoring and Alerting

### Monitoring Stack

**Prometheus:** http://localhost:9090
- Metrics collection and storage
- Alert evaluation
- Query interface

**Grafana:** http://localhost:3001
- Dashboard visualization
- Alert management
- User authentication (admin:password)

**Alertmanager:** http://localhost:9093
- Alert routing and deduplication
- Silences management
- Notification integration

### Key Metrics to Monitor

#### Infrastructure Metrics
- CPU usage (alert if >80% for 10min)
- Memory usage (alert if >85% for 10min)
- Disk space (alert if <15% available)
- Network traffic (alert if unusual spike)

#### Service Metrics
- Request rate (baseline: 100-500 req/s)
- Error rate (alert if >5%)
- Latency P99 (alert if >1s for 10min)
- Connection pool usage (alert if >90%)

#### Business Metrics
- Active sessions
- Memory consolidation lag
- GPU utilization
- Batch queue size

### Alert Levels

| Severity | Description | Response Time | Escalation |
|----------|-------------|---------------|------------|
| **Critical** | Service down, data loss | Immediate | Page on-call |
| **Warning** | Degraded performance | 15 minutes | Slack alert |
| **Info** | Informational | None | Log only |

### Alert Channels

- **Critical Alerts:** PagerDuty + Email + Slack
- **Warning Alerts:** Slack + Email
- **Info Alerts:** Log only

### Common Issues and Resolutions

#### High CPU Usage

**Symptoms:** CPU >80% for extended period

**Diagnosis:**
```bash
# Check top processes
docker stats --no-stream

# Check specific service
docker exec si-router top -b -n 1

# Check CPU metrics
curl http://localhost:9100/metrics | grep node_cpu
```

**Resolution:**
1. Identify consuming process
2. Check for runaway processes
3. Scale horizontally if needed
4. Optimize queries/code

#### High Memory Usage

**Symptoms:** Memory >85% for extended period

**Diagnosis:**
```bash
# Check memory usage
docker stats --no-stream | grep MEMORY

# Check service memory
docker exec si-memory-worker free -h

# Check memory metrics
curl http://localhost:9100/metrics | grep node_memory
```

**Resolution:**
1. Identify memory leak
2. Restart affected service
3. Increase memory limits if needed
4. Optimize memory usage

#### Disk Space Low

**Symptoms:** Disk space <15% available

**Diagnosis:**
```bash
# Check disk usage
df -h

# Check Docker disk usage
docker system df

# Find large files
find /var/lib/superinstance -type f -size +1G
```

**Resolution:**
1. Clean up old logs
2. Remove unused Docker resources
3. Clean up old backups
4. Expand disk if needed

---

## Backup and Recovery

### Backup Schedule

**Daily Backups (2:00 AM UTC):**
- PostgreSQL database
- Redis data
- Cloudflare D1 databases
- Cloudflare KV namespaces
- Worker configurations

**Retention Policy:**
- Daily backups: 30 days
- Weekly backups: 12 weeks
- Monthly backups: 12 months

### Creating Manual Backup

```bash
# Create full backup
node scripts/ops/backup/create-backup.ts production

# Create specific backup
docker exec si-postgres pg_dump -U postgres superinstance | gzip > backup-$(date +%Y%m%d).sql.gz

# Backup specific D1 database
npx wrangler d1 exports session-db --config wrangler.prod.toml
```

### Restoring from Backup

```bash
# List available backups
ls -la backups/production/

# Restore from specific backup
node scripts/ops/backup/restore.ts production 2024-01-15T02-00-00

# Restore PostgreSQL
gunzip < backup-20240115.sql.gz | docker exec -i si-postgres psql -U postgres -d superinstance

# Restore Redis
docker cp backup-20240115.rdb si-redis:/data/dump.rdb
docker compose restart redis
```

### Backup Verification

```bash
# Verify backup integrity
node scripts/ops/backup/verify.ts production

# Check backup size
du -sh backups/production/*

# Test restore in staging
node scripts/ops/backup/test-restore.ts staging 2024-01-15T02-00-00
```

### Disaster Recovery Procedure

**Scenario:** Complete system failure

**Steps:**
1. **Assess Damage**
   ```bash
   # Check what's running
   docker ps -a

   # Check system resources
   free -h
   df -h
   ```

2. **Restore Infrastructure**
   ```bash
   # Start base services
   docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d postgres redis

   # Wait for services to be ready
   sleep 30
   ```

3. **Restore Data**
   ```bash
   # Restore databases
   node scripts/ops/backup/restore.ts production <backup-timestamp>
   ```

4. **Verify Services**
   ```bash
   # Run health checks
   node scripts/ops/health/check-all.ts production
   ```

5. **Monitor**
   - Check Grafana dashboards
   - Review error logs
   - Verify all alerts are cleared

---

## Security Procedures

### Security Headers

All services include the following security headers:
- Strict-Transport-Security (HSTS)
- Content-Security-Policy (CSP)
- X-Frame-Options
- X-Content-Type-Options
- X-XSS-Protection
- Referrer-Policy
- Permissions-Policy

### Rate Limiting

**API Endpoints:** 10 requests/second, burst 20
**General Endpoints:** 30 requests/second, burst 50
**Connections per IP:** 10 concurrent connections

### SSL/TLS Configuration

**Protocols:** TLSv1.2, TLSv1.3
**Ciphers:** Strong encryption only
**OCSP Stapling:** Enabled
**Session Tickets:** Disabled

### Secrets Management

**Location:** `/run/secrets/`
**Required Secrets:**
- `session_secret` - Session encryption
- `jwt_secret` - JWT token signing
- `database_password` - Database access
- `redis_password` - Redis access
- `api_encryption_key` - API encryption
- `cloudflare_api_token` - Cloudflare API
- `openai_api_key` - OpenAI API
- `anthropic_api_key` - Anthropic API

**Rotating Secrets:**
```bash
# Generate new secret
openssl rand -base64 32 | sudo tee /run/secrets/session_secret

# Restart services to pick up new secret
docker compose -f docker-compose.yml -f docker-compose.prod.yml restart session-worker
```

### Security Audits

**Monthly:**
- Review access logs
- Check for unauthorized access attempts
- Review security group rules

**Quarterly:**
- Full security audit
- Penetration testing
- Secrets rotation
- SSL certificate review

---

## Incident Response

### Incident Levels

| Level | Description | Examples |
|-------|-------------|----------|
| **P0** | Critical - Complete outage | All services down |
| **P1** | Severe - Major functionality broken | Database down, router down |
| **P2** | Moderate - Partial functionality broken | Single worker down |
| **P3** | Minor - Minimal impact | Slow performance |

### Incident Response Process

1. **Detection**
   - Automated alerts
   - User reports
   - Monitoring dashboards

2. **Assessment**
   - Determine severity level
   - Identify affected services
   - Estimate impact

3. **Response**
   - P0/P1: Page on-call immediately
   - P2: Create incident, notify team
   - P3: Create ticket, address in normal flow

4. **Mitigation**
   - Implement temporary fix
   - Restore services
   - Verify resolution

5. **Resolution**
   - Confirm service restoration
   - Monitor for recurrence
   - Close incident

6. **Post-Mortem**
   - Document root cause
   - Create action items
   - Update runbooks

### Incident Communication

**Internal:**
- Slack: #incidents
- Email: incidents@superinstance.ai
- PagerDuty: Critical alerts

**External (if needed):**
- Status page: status.superinstance.ai
- Twitter: @superinstance_ai
- Email: users@superinstance.ai

### Common Incidents

#### Database Outage

**Symptoms:** All database-dependent services failing

**Diagnosis:**
```bash
# Check PostgreSQL
docker exec si-postgres pg_isready -U postgres

# Check logs
docker logs si-postgres --tail=100
```

**Resolution:**
1. Check PostgreSQL status
2. Restart if needed: `docker compose restart postgres`
3. Verify connections
4. Monitor metrics

#### Router Down

**Symptoms:** All API requests failing

**Diagnosis:**
```bash
# Check router health
curl http://localhost:8080/api/health

# Check logs
docker logs si-router --tail=100
```

**Resolution:**
1. Check router status
2. Restart if needed: `docker compose restart router`
3. Verify upstream services
4. Monitor metrics

#### Worker Failure

**Symptoms:** Specific functionality not working

**Diagnosis:**
```bash
# Check worker health
curl http://localhost:8789/health

# Check logs
docker logs si-memory-worker --tail=100
```

**Resolution:**
1. Check worker status
2. Restart if needed
3. Check dependencies
4. Scale horizontally if needed

---

## Maintenance Procedures

### Routine Maintenance

**Daily:**
- Review alerts and incidents
- Check backup completion
- Review system metrics

**Weekly:**
- Review performance trends
- Check disk usage
- Review security logs
- Update documentation

**Monthly:**
- Rotate secrets
- Review and update rate limits
- Review and optimize queries
- Capacity planning

### Maintenance Windows

**Schedule:** Sundays 2:00 AM - 4:00 AM UTC

**Process:**
1. Notify users 48 hours in advance
2. Set up maintenance page
3. Perform maintenance
4. Verify all services
5. Remove maintenance page
6. Send post-maintenance summary

### Rolling Updates

```bash
# Update specific service with zero downtime
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --no-deps --build session-worker

# Update with scaling (blue-green deployment)
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --scale session-worker=4 --no-deps --build session-worker
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --scale session-worker=2 session-worker
```

### Database Migrations

```bash
# Run migration
node scripts/ci/migrate.ts production

# Verify migration
docker exec si-postgres psql -U postgres -d superinstance -c "\dt"

# Rollback if needed
node scripts/ci/migrate.ts production --rollback
```

---

## Troubleshooting

### Service Won't Start

**Check:**
```bash
# Check service logs
docker logs <service-name> --tail=100

# Check service status
docker inspect <service-name> --format='{{.State.Status}}'

# Check dependencies
docker compose -f docker-compose.yml -f docker-compose.prod.yml config --services
```

**Common Causes:**
- Missing environment variables
- Port conflicts
- Volume mount issues
- Dependency failures

### High Latency

**Check:**
```bash
# Check service metrics
curl http://localhost:8181/metrics | grep duration

# Check database queries
docker exec si-postgres psql -U postgres -d superinstance -c "SELECT * FROM pg_stat_statements ORDER BY total_time DESC LIMIT 10;"

# Check network latency
ping router
```

**Common Causes:**
- Slow database queries
- Network issues
- Resource exhaustion
- Unoptimized code

### Memory Leaks

**Check:**
```bash
# Monitor memory usage
docker stats --format "table {{.Container}}\t{{.MemoryUsage}}\t{{.MemoryPerc}}" --no-stream

# Check memory growth over time
watch -n 5 'docker stats --no-stream | grep <service-name>'

# Check for memory leaks in Node.js
docker exec <service-name> node --inspect
```

**Resolution:**
1. Restart service
2. Investigate memory usage
3. Update dependencies
4. Optimize code

### Connection Issues

**Check:**
```bash
# Test connectivity
docker exec <service-name> ping <other-service>

# Check DNS resolution
docker exec <service-name> nslookup <other-service>

# Check network
docker network inspect si-superinstance-prod
```

**Common Causes:**
- Network misconfiguration
- DNS issues
- Firewall rules
- Service not ready

---

## Contact Information

### On-Call Rotation

**Primary On-Call:**
- Phone: +1-XXX-XXX-XXXX
- Email: oncall@superinstance.ai
- Slack: @oncall

**Secondary On-Call:**
- Phone: +1-XXX-XXX-XXXX
- Email: oncall-backup@superinstance.ai
- Slack: @oncall-backup

### Team Contacts

**Infrastructure Team:**
- Lead: infra-lead@superinstance.ai
- Slack: #infrastructure
- On-Call: Rotation (see above)

**Development Team:**
- Lead: dev-lead@superinstance.ai
- Slack: #development
- On-Call: N/A

**Security Team:**
- Lead: security-lead@superinstance.ai
- Slack: #security
- On-Call: security@superinstance.ai

### External Contacts

**Cloudflare Support:**
- Portal: https://dash.cloudflare.com
- Support: support@cloudflare.com

**GitHub Support:**
- Portal: https://github.com/SuperInstance/SuperInstance-ai
- Issues: https://github.com/SuperInstance/SuperInstance-ai/issues

---

## Appendix

### Useful Commands

```bash
# Check all services
docker compose -f docker-compose.yml -f docker-compose.prod.yml ps

# View service logs
docker compose -f docker-compose.yml -f docker-compose.prod.yml logs -f <service>

# Restart service
docker compose -f docker-compose.yml -f docker-compose.prod.yml restart <service>

# Check system resources
free -h && df -h && docker stats --no-stream

# Check service health
curl http://localhost:8080/api/health

# View metrics
curl http://localhost:8181/metrics

# Run backup
node scripts/ops/backup/create-backup.ts production

# Restore from backup
node scripts/ops/backup/restore.ts production <timestamp>

# Check logs in Grafana
# Open http://localhost:3001

# Check alerts in Alertmanager
# Open http://localhost:9093
```

### File Locations

**Configuration:**
- Docker Compose: `/home/eileen/projects/cognitivemill/docker-compose.prod.yml`
- Nginx Config: `/home/eileen/projects/cognitivemill/docker/config/nginx.conf`
- Prometheus Config: `/home/eileen/projects/cognitivemill/docker/config/prometheus.yml`
- Alertmanager Config: `/home/eileen/projects/cognitivemill/docker/config/alertmanager.yml`

**Data:**
- PostgreSQL: `/var/lib/superinstance/postgres`
- Redis: `/var/lib/superinstance/redis`
- Prometheus: `/var/lib/superinstance/prometheus`
- Grafana: `/var/lib/superinstance/grafana`

**Logs:**
- Service Logs: `docker logs <service>`
- Nginx Logs: `/var/log/nginx/`
- System Logs: `/var/log/`

**Backups:**
- Backup Directory: `/home/eileen/projects/cognitivemill/backups/production/`

---

**Document Version:** 1.0
**Last Modified:** 2026-01-13
**Next Review:** 2026-02-13

---

*For questions or updates to this runbook, please contact the infrastructure team at infra-lead@superinstance.ai*
