# Security Scanning Tools

Comprehensive security scanning and auditing tools for the SuperInstance.AI platform.

## Overview

This directory contains automated security scanners that check for vulnerabilities, enforce security policies, and ensure compliance across the codebase.

## Tools

| Script | Purpose | Language |
|--------|---------|----------|
| `scan-dependencies.ts` | Dependency vulnerability scanning | TypeScript |
| `scan-secrets.ts` | Secret detection in code | TypeScript |
| `scan-code.ts` | Static code security analysis | TypeScript |
| `test-auth.ts` | Authentication security testing | TypeScript |
| `test-api.ts` | API security testing | TypeScript |
| `generate-report.ts` | Aggregated security reporting | TypeScript |
| `container-scan.ts` | Container image scanning | TypeScript |
| `config.ts` | Security scanning configuration | TypeScript |

## Installation

```bash
# Install dependencies
pnpm install

# Install security tools globally (optional)
npm install -g trivy
npm install -g snyk
```

## Usage

### Dependency Vulnerability Scanning

Scans project dependencies for known security vulnerabilities.

```bash
# Scan all dependencies
pnpm exec ts-node scripts/security/scan-dependencies.ts

# Scan specific directory
pnpm exec ts-node scripts/security/scan-dependencies.ts ./backend

# Custom output directory
pnpm exec ts-node scripts/security/scan-dependencies.ts . reports/security
```

**What it checks**:
- npm/yarn/pnpm dependencies
- Go modules
- Cargo packages
- Known CVEs
- Outdated packages

### Secret Detection

Scans codebase for potential secrets, credentials, and sensitive data.

```bash
# Scan entire project
pnpm exec ts-node scripts/security/scan-secrets.ts

# Scan specific directory
pnpm exec ts-node scripts/security/scan-secrets.ts ./packages

# Custom output directory
pnpm exec ts-node scripts/security/scan-secrets.ts . reports/security
```

**What it checks**:
- API keys (AWS, GitHub, OpenAI, etc.)
- Database connection strings
- JWT tokens
- Private keys
- Certificates
- High-entropy strings

### Static Code Security Analysis

Performs static analysis to identify security issues in source code.

```bash
# Scan all code
pnpm exec ts-node scripts/security/scan-code.ts

# Scan specific directory
pnpm exec ts-node scripts/security/scan-code.ts ./backend

# Custom output directory
pnpm exec ts-node scripts/security/scan-code.ts . reports/security
```

**What it checks**:
- SQL injection vulnerabilities
- XSS vulnerabilities
- Path traversal issues
- Command injection risks
- Insecure cryptographic practices
- Hardcoded secrets
- Authentication/authorization issues

### Authentication Security Testing

Tests authentication and authorization mechanisms.

```bash
# Test authentication endpoints
pnpm exec ts-node scripts/security/test-auth.ts https://api.example.com

# Custom output directory
pnpm exec ts-node scripts/security/test-auth.ts https://api.example.com reports/security
```

**What it tests**:
- Session fixation attacks
- CSRF token validation
- JWT token security
- Password strength requirements
- Account enumeration prevention
- Brute force protection
- Security headers
- HTTPS enforcement

### API Security Testing

Performs dynamic security testing on API endpoints.

```bash
# Test API endpoints
pnpm exec ts-node scripts/security/test-api.ts https://api.example.com

# Custom output directory
pnpm exec ts-node scripts/security/test-api.ts https://api.example.com reports/security
```

**What it tests**:
- SQL injection
- XSS payloads
- Path traversal
- Command injection
- Authentication bypass
- Authorization issues
- Rate limiting
- CORS configuration

### Container Image Scanning

Scans Docker container images for security vulnerabilities.

```bash
# Scan container images
pnpm exec ts-node scripts/security/container-scan.ts node:18-alpine,nginx:latest

# Custom output directory
pnpm exec ts-node scripts/security/container-scan.ts node:18-alpine reports/security
```

**What it checks**:
- Base image vulnerabilities
- Outdated packages
- Root user detection
- Secret detection
- Insecure configurations

### Security Report Generation

Aggregates results from all scans into comprehensive reports.

```bash
# Generate report from scan results
pnpm exec ts-node scripts/security/generate-report.ts reports/security

# Specify output formats (json, sarif, markdown, html, junit)
pnpm exec ts-node scripts/security/generate-report.ts reports/security reports/security json,sarif,markdown,html
```

**Report formats**:
- JSON - Machine-readable for CI/CD
- SARIF - GitHub/GitLab integration
- Markdown - Human-readable documentation
- HTML - Visual web reports
- JUnit - Test reporting integration

## Configuration

### Security Configuration

Edit `config.ts` to customize scanning behavior:

```typescript
import { DEFAULT_SECURITY_CONFIG } from './config';

// Customize severity levels
const config = {
  ...DEFAULT_SECURITY_CONFIG,
  dependencies: {
    ...DEFAULT_SECURITY_CONFIG.dependencies,
    severityLevels: ['critical', 'high'], // Only critical and high
  },
};
```

### Ignore Patterns

Edit `.secretscanignore` to exclude patterns from secret scanning:

```
# Test fixtures
**/*test*secret*

# Documentation
**/docs/examples/**

# Development files
**/*.local.*
```

## CI/CD Integration

All security scanners run automatically in CI/CD:

```yaml
# .github/workflows/security-scan.yml
- name: Run security scans
  run: |
    pnpm exec ts-node scripts/security/scan-dependencies.ts
    pnpm exec ts-node scripts/security/scan-secrets.ts
    pnpm exec ts-node scripts/security/scan-code.ts
```

## Output

Reports are generated in the `reports/security/` directory:

```
reports/security/
├── dependency-scan-1234567890.json
├── secret-scan-1234567890.json
├── code-scan-1234567890.json
├── security-report-1234567890.md
├── security-report-1234567890.html
└── security-report-1234567890.sarif
```

## Exit Codes

- `0` - No critical or high severity issues found
- `1` - Critical or high severity issues detected

## Severity Levels

| Level | Description |
|-------|-------------|
| Critical | Immediate action required, security breach possible |
| High | Important security issue, should fix soon |
| Moderate | Security best practice violation |
| Low | Minor security concern |
| Info | Informational finding |

## OWASP Mapping

Findings are mapped to OWASP Top 10 (2021):

- A01: Broken Access Control
- A02: Cryptographic Failures
- A03: Injection
- A04: Insecure Design
- A05: Security Misconfiguration
- A06: Vulnerable Components
- A07: Authentication Failures
- A08: Data Integrity Failures
- A09: Logging Failures
- A10: Server-Side Request Forgery

## False Positives

If you encounter false positives:

1. Add patterns to `.secretscanignore`
2. Update rules in `config.ts`
3. Exclude files/directories in configuration
4. Report the issue for scanner improvement

## Development

### Running in Development

```bash
# Watch mode for development
pnpm exec ts-node --watch scripts/security/scan-code.ts

# Debug mode
DEBUG=* pnpm exec ts-node scripts/security/scan-secrets.ts
```

### Adding New Scanners

1. Create new scanner in `scripts/security/`
2. Import configuration from `config.ts`
3. Follow the existing scanner pattern
4. Update `generate-report.ts` if needed

## Troubleshooting

### Scanner Fails to Run

```bash
# Clear cache and reinstall
rm -rf node_modules pnpm-lock.yaml
pnpm install
```

### False Positives in Secret Scanning

Edit `.secretscanignore` to add exclusion patterns.

### High Scan Times

- Exclude large directories in configuration
- Reduce the number of file types scanned
- Run scans incrementally

## Related Documentation

- [Security Policy](../../docs/security/security-policy.md)
- [Compliance Documentation](../../docs/security/compliance.md)
- [Vulnerability Reporting](../../docs/security/reporting.md)
- [Security Checklist](../../docs/security/checklist.md)

## License

MIT

## Security

For security issues, see [Vulnerability Reporting](../../docs/security/reporting.md).

---

**Last Updated**: January 2025
