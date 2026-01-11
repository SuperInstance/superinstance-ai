# Security Checklist

## Pre-Deployment Checklist

Use this checklist to verify security measures before deploying to production.

## Authentication & Authorization

### User Authentication
- [ ] Strong password requirements (min 12 chars, complexity)
- [ ] Multi-factor authentication for admin users
- [ ] Account lockout after failed attempts (5-10 attempts)
- [ ] Secure password reset process (token expires < 1 hour)
- [ ] No default credentials in production
- [ ] Session timeout configured (30 min idle, 8 hour absolute)
- [ ] Secure session storage (httpOnly, secure, sameSite flags)
- [ ] Session regeneration after login
- [ ] Secure logout (invalidate all sessions)

### Authorization
- [ ] Role-based access control (RBAC) implemented
- [ ] Least privilege principle applied
- [ ] Authorization checks on every protected endpoint
- [ ] No direct object references without authorization
- [ ] API authentication required for all endpoints
- [ ] Proper HTTP methods (GET vs POST vs PUT vs DELETE)

## Data Protection

### Encryption
- [ ] TLS 1.3 for all network connections
- [ ] HTTPS enforced (redirect HTTP to HTTPS)
- [ ] Certificate valid and not expired
- [ ] HSTS header configured
- [ ] Data encrypted at rest (AES-256)
- [ ] Environment variables for secrets (not hardcoded)
- [ ] Secrets stored in secure vault (e.g., Cloudflare Secrets)
- [ ] Database connections use TLS
- [ ] Backups encrypted

### Data Handling
- [ ] PII identified and classified
- [ ] Data minimization applied
- [ ] Retention policies defined
- [ ] Secure data deletion implemented
- [ ] Data masking in logs
- [ ] No sensitive data in URLs
- [ ] Input validation on all inputs
- [ ] Output encoding to prevent XSS

## API Security

### REST API
- [ ] Authentication required for all endpoints
- [ ] Rate limiting configured
- [ ] Request size limits configured
- [ ] Timeout values configured
- [ ] CORS properly configured
- [ ] API versioning implemented
- [ ] Proper HTTP status codes
- [ ] No sensitive data in error messages
- [ ] Request ID tracking for logs

### GraphQL API (if applicable)
- [ ] Query depth limiting
- [ ] Query complexity analysis
- [ ] Rate limiting per query
- [ ] Authentication on all queries/mutations
- [ ] No introspection in production
- [ ] Persistent query support

## Code Security

### Dependency Management
- [ ] No known critical/high vulnerabilities
- [ ] Dependencies up to date
- [ ] Lock files committed
- [ ] Regular dependency scans scheduled
- [ ] Dependabot configured
- [ ] License compliance verified

### Code Quality
- [ ] Code reviewed by peer
- [ ] Static analysis passed
- [ ] No hardcoded secrets
- [ ] No eval() or similar dangerous functions
- [ ] Parameterized queries for database
- [ ] Prepared statements for SQL
- [ ] No SQL concatenation
- [ ] No command injection risks

### Testing
- [ ] Unit tests with security cases
- [ ] Integration tests for auth flows
- [ ] Negative test cases covered
- [ ] Penetration testing completed (for major releases)

## Infrastructure Security

### Cloud Configuration
- [ ] Security groups/firewalls configured
- [ ] No public access to databases
- [ ] S3 buckets not public
- [ ] IAM roles least privilege
- [ ] No long-lived access keys
- [ ] MFA enabled for all admin accounts
- [ ] CloudTrail/logging enabled
- [ ] GuardDuty/threat detection enabled

### Container Security
- [ ] Images scanned for vulnerabilities
- [ ] No root user in containers
- [ ] Minimal base images used
- [ ] Image tags are specific (not 'latest')
- [ ] Secrets injected at runtime
- [ ] Resource limits configured
- [ ] Health checks implemented
- [ ] Read-only filesystem where possible

### Kubernetes (if applicable)
- [ ] RBAC enabled
- [ ] Network policies configured
- [ ] Pod security policies enabled
- [ ] Secrets encrypted
- [ ] No privileged containers
- [ ] Resource quotas set
- [ ] Image pull policy configured
- [ ] Ingress TLS configured

## Monitoring & Logging

### Logging
- [ ] Security events logged
- [ ] Audit trail for admin actions
- [ ] Failed login attempts logged
- [ ] Access to sensitive data logged
- [ ] Logs forwarded to SIEM
- [ ] Log retention policy configured
- [ ] No sensitive data in logs
- [ ] Structured logging format

### Monitoring
- [ ] Uptime monitoring configured
- [ ] Performance monitoring configured
- [ ] Anomaly detection configured
- [ ] Alerting configured
- [ ] Dashboards for security metrics
- [ ] Incident response process documented
- [ ] On-call rotation established

### Incident Response
- [ ] Incident response plan documented
- [ ] Team contacts up to date
- [ ] Escalation paths defined
- [ ] Runbooks for common incidents
- [ ] Communication templates prepared
- [ ] Post-incident review process

## Compliance & Documentation

### Documentation
- [ ] Security policy reviewed
- [ ] Data classification documented
- [ ] Privacy policy updated
- [ ] Terms of service current
- [ ] Cookie disclosure present
- [ ] Security contact information available

### Compliance
- [ ] GDPR compliance verified
- [ ] CCPA compliance verified
- [ ] SOC 2 controls implemented (if applicable)
- [ ] HIPAA controls implemented (if applicable)
- [ ] Privacy assessment completed
- [ ] DPIA completed for high-risk processing

## Release Checklist

### Before Release
- [ ] Security review completed
- [ ] Vulnerability scan passed
- [ ] Penetration testing passed (major releases)
- [ ] Dependencies updated
- [ ] Secrets rotated (if needed)
- [ ] Backup verified
- [ ] Rollback plan documented

### After Release
- [ ] Monitoring verified
- [ ] Performance validated
- [ ] Error rates within baseline
- [ ] Security events reviewed
- [ ] User access verified
- [ ] Documentation updated

## Specific Checks by Component

### Backend Workers
- [ ] Input validation on all inputs
- [ ] Output encoding
- [ ] SQL injection prevention
- [ ] No command injection risks
- [ ] Secrets from environment
- [ ] Error handling secure

### Frontend Applications
- [ ] CSP headers configured
- [ ] XSS prevention
- [ ] CSRF tokens on forms
- [ ] No sensitive data in localStorage
- [ ] Secure cookies
- [ ] Subresource Integrity (SRI)

### Database
- [ ] Encrypted connections
- [ ] Backup encryption
- [ ] Access restricted
- [ ] Audit logging enabled
- [ ] No test data in production
- [ ] Migration scripts reviewed

### Cloudflare Workers
- [ ] No secrets in code
- [ ] Environment variables for config
- [ ] Rate limiting configured
- [ ] CORS configured
- [ ] Request validation
- [ ] Error responses sanitized

## Severity-Based Quick Checks

### Critical (Must Have)
- [ ] No critical vulnerabilities in dependencies
- [ ] Authentication required for all sensitive operations
- [ ] TLS enabled everywhere
- [ ] No secrets in code
- [ ] Input validation on all inputs

### High (Should Have)
- [ ] No high vulnerabilities in dependencies
- [ ] Rate limiting configured
- [ ] MFA for admin users
- [ ] Security monitoring enabled
- [ ] Incident response process

### Medium (Nice to Have)
- [ ] No moderate vulnerabilities
- [ ] Automated security scans in CI/CD
- [ ] Security headers configured
- [ ] Regular security training
- [ ] Bug bounty program

---

**Usage**: Copy this checklist for each release and check off items as completed.

**Last Updated**: January 2025
