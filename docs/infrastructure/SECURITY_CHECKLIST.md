# 🔒 Security Deployment Checklist

## Pre-Deployment Security Checklist

Use this checklist before deploying to production.

### Critical (Must Complete)

- [ ] **Secrets Management**
  - [ ] All secrets stored in secure vault (NOT in code)
  - [ ] `.env` file created with strong passwords
  - [ ] `.env` added to `.gitignore`
  - [ ] No hardcoded credentials in any files
  - [ ] API keys obtained from providers

- [ ] **Database Security**
  - [ ] PostgreSQL strong password set
  - [ ] Redis authentication enabled
  - [ ] `pg_hba.conf` configured with SSL enforcement
  - [ ] Database ports NOT exposed publicly
  - [ ] Database connections use SSL/TLS

- [ ] **SSL/TLS Certificates**
  - [ ] Production SSL certificate obtained (Let's Encrypt or commercial)
  - [ ] Certificate valid for domain
  - [ ] Certificate chain complete
  - [ ] SSL stapling enabled
  - [ ] HSTS preloaded

### High Priority

- [ ] **Network Security**
  - [ ] Network isolation configured (public/backend/database)
  - [ ] Database services on internal network only
  - [ ] Firewall rules configured
  - [ ] Only necessary ports exposed
  - [ ] Services communicate via internal networks

- [ ] **Application Security**
  - [ ] JWT authentication implemented
  - [ ] Rate limiting configured
  - [ ] CORS properly configured
  - [ ] Input validation implemented
  - [ ] Output encoding enabled

- [ ] **Security Headers**
  - [ ] Strict-Transport-Security
  - [ ] X-Frame-Options
  - [ ] X-Content-Type-Options
  - [ ] Content-Security-Policy
  - [ ] X-XSS-Protection
  - [ ] Referrer-Policy
  - [ ] Permissions-Policy

### Medium Priority

- [ ] **Monitoring & Logging**
  - [ ] Security monitoring enabled
  - [ ] Access logs configured
  - [ ] Error logging enabled
  - [ ] Alert rules configured
  - [ ] Log aggregation setup

- [ ] **Container Security**
  - [ ] Containers run as non-root user
  - [ ] Minimal base images used
  - [ ] File permissions hardened
  - [ ] Resource limits configured
  - [ ] Health checks enabled

- [ ] **Backup & Recovery**
  - [ ] Automated backups configured
  - [ ] Backup encryption enabled
  - [ ] Disaster recovery tested
  - [ ] Restoration procedure documented
  - [ ] Backups stored securely

## Post-Deployment Security Checklist

Complete these after deployment.

### Immediate (Day 1)

- [ ] **Verification**
  - [ ] SSL certificate valid and loading
  - [ ] HTTP redirects to HTTPS
  - [ ] Database connections working with SSL
  - [ ] Authentication working properly
  - [ ] No ports exposed except 80/443

- [ ] **Testing**
  - [ ] Security headers verified (securityheaders.com)
  - [ ] SSL configuration tested (ssl Labs)
  - [ ] Authentication flow tested
  - [ ] Rate limiting tested
  - [ ] Error handling tested

### First Week

- [ ] **Monitoring Setup**
  - [ ] Prometheus alerts configured
  - [ ] Grafana dashboards created
  - [ ] Log aggregation working
  - [ ] Error tracking enabled
  - [ ] Performance monitoring active

- [ ] **Security Scanning**
  - [ ] Dependency vulnerability scan completed
  - [ ] Container image scan completed
  - [ ] Application security scan completed
  - [ ] Network security audit completed
  - [ ] Penetration testing scheduled

### Ongoing

- [ ] **Maintenance**
  - [ ] Weekly dependency updates
  - [ ] Monthly security patches
  - [ ] Quarterly password rotation
  - [ ] Annual security audit
  - [ ] Regular penetration testing

## Security Quick Reference

### Files to Check

```
Security Configuration:
├── .env                          # Environment variables (NEVER commit)
├── docker-compose.yml            # Service configuration
├── docker-compose.secure.yml     # Secure configuration
├── docker/config/
│   ├── nginx.conf               # Web server configuration
│   ├── nginx-https.conf         # HTTPS configuration
│   ├── nginx-redirect.conf      # HTTP to HTTPS redirect
│   ├── pg_hba.conf              # PostgreSQL authentication
│   ├── postgresql.conf          # PostgreSQL settings
│   └── redis.conf               # Redis configuration
└── docker/ssl/
    ├── server.crt               # SSL certificate
    ├── server.key               # SSL private key (600 permissions)
    ├── generate-ssl.sh          # SSL generation script
    └── setup-letsencrypt.sh     # Let's Encrypt setup
```

### Common Security Commands

```bash
# Check SSL certificate
openssl x509 -in docker/ssl/server.crt -text -noout

# Verify SSL certificate chain
openssl verify -CAfile docker/ssl/server.crt docker/ssl/server.crt

# Check SSL key permissions
stat -c "%a %n" docker/ssl/server.key

# Test SSL configuration
openssl s_client -connect localhost:443 -tls1_2

# Check for exposed ports
docker ps --format "table {{.Names}}\t{{.Ports}}"

# Scan for vulnerabilities
npx auditjs ossi --json .

# Check security headers
curl -I https://yourdomain.com

# Test database connection with SSL
psql "postgresql://user:pass@localhost:5432/db?sslmode=require"

# Test Redis with authentication
redis-cli -a yourpassword ping
```

### Security Score Calculation

```
Component                    Weight   Score   Weighted
────────────────────────────────────────────────────
SSL/TLS Configuration        20%      70%     14.0
Security Headers             15%      95%     14.25
Authentication               20%      60%     12.0
Database Security            15%      50%     7.5
Network Security             15%      60%     9.0
Container Security           10%      80%     8.0
Secrets Management           5%       20%     1.0
────────────────────────────────────────────────────
OVERALL SCORE                                  65.75%
```

### Emergency Procedures

#### Security Incident Response

1. **Immediate Actions**
   - Isolate affected systems
   - Preserve logs and evidence
   - Notify security team
   - Document all actions

2. **Investigation**
   - Review access logs
   - Identify compromised accounts
   - Determine scope of breach
   - Assess data exposure

3. **Remediation**
   - Rotate all credentials
   - Patch vulnerabilities
   - Restore from clean backups
   - Implement additional controls

4. **Post-Incident**
   - Conduct post-mortem
   - Update procedures
   - Implement lessons learned
   - Notify stakeholders

### Contact Information

```
Security Team: security@superinstance.ai
Incident Response: incidents@superinstance.ai
Infrastructure Ops: ops@superinstance.ai
```

---

**Last Updated**: 2026-01-14  
**Version**: 1.0  
**Maintained By**: Security Configuration Agent
