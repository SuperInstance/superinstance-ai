# Vulnerability Reporting

## Responsible Disclosure Policy

At SuperInstance.AI, we value the security community's contributions to making our platform more secure. We welcome responsible disclosure of security vulnerabilities.

## Scope

### In-Scope Assets

The following assets are covered by our vulnerability disclosure program:

| Asset | Type | Notes |
|-------|------|-------|
| *.cognitivemill.com | Web Application | Production domains |
| api.cognitivemill.com | API | REST and GraphQL endpoints |
| studylog.ai | Web Application | StudyLoG.AI product |
| dmlog.ai | Web Application | DMLoG.AI product |
| GitHub repositories | Source Code | Exclude test files and documentation |

### Out-of-Scope Assets

The following are explicitly out of scope:

- Third-party services hosted on subdomains
- Domains not listed above
- Physical security
- Social engineering attacks
- Rate limiting on non-authenticated endpoints
- CSRF on unauthenticated endpoints
- Clickjacking on public pages
- Known issues without demonstrating impact
- Theoretical vulnerabilities without proof of concept

## Safe Harbor

We commit to not pursue legal action against security researchers who:

1. Report vulnerabilities through our official disclosure process
2. Adhere to the guidelines outlined in this policy
3. Do not access, modify, or delete data other than their own
4. Do not degrade system performance or availability
5. Provide reasonable time to respond before public disclosure

## Guidelines

### What We Want to See

1. **Clear Description**: Explanation of the vulnerability
2. **Steps to Reproduce**: Detailed reproduction steps
3. **Proof of Concept**: Working demonstration (safe to execute)
4. **Impact Assessment**: Business impact of the vulnerability
5. **Suggested Fix**: Recommended remediation (optional but appreciated)

### What We Don't Want

1. Exploitation of actual user data
2. Disruption of service availability
3. Physical attacks against offices or data centers
4. Social engineering of employees or users
5. Spamming or flooding of systems
6. Public disclosure before coordinated fix release

### Testing Rules

When testing our systems:

- **DO**: Test against your own accounts
- **DO**: Use test accounts created for security testing
- **DON'T**: Access other users' data
- **DON'T**: Use automated scanners without permission
- **DON'T**: Exfiltrate large amounts of data
- **DON'T**: Degrade system performance

## How to Report

### Primary Reporting Method

**Email**: security@cognitivemill.com

**Required Information**:
- Description of the vulnerability
- Steps to reproduce
- Proof of concept (if applicable)
- Your preferred contact method

**Response Time**: Within 48 hours

### PGP Key

For encrypted reports, use our PGP key:

```
-----BEGIN PGP PUBLIC KEY BLOCK-----
Version: OpenPGP.js v4.10.1
Comment: https://openpgpjs.org

[Actual PGP key would be here - placeholder for documentation]
-----END PGP PUBLIC KEY BLOCK-----
```

### Alternative Methods

If you prefer not to use email:

- **GitHub Security Advisory**: For vulnerabilities in our open-source code
- **HackerOne**: For our managed bug bounty program participants

## Vulnerability Categories

### High-Priority Vulnerabilities

We prioritize the following categories:

1. **Authentication Bypass**
   - Login bypass
   - Session fixation
   - Privilege escalation

2. **Data Exposure**
   - Access to other users' data
   - Exfiltration of sensitive information
   - Unauthorized API access

3. **Injection**
   - SQL injection
   - Command injection
   - NoSQL injection

4. **Critical Configuration**
   - Default credentials
   - Exposed admin panels
   - Misconfigured cloud storage

### Medium-Priority Vulnerabilities

- XSS (reflected or stored)
- CSRF on authenticated endpoints
- IDOR on non-sensitive data
- Business logic errors

### Low-Priority Vulnerabilities

- Missing security headers
- Clickjacking on public pages
- Version disclosure
- Self-XSS

## Bug Bounty Program

### Rewards

We offer monetary rewards for qualifying vulnerabilities:

| Severity | Payout Range |
|----------|--------------|
| Critical | $1,000 - $5,000 |
| High | $500 - $1,000 |
| Medium | $100 - $500 |
| Low | $50 - $100 |

### Severity Definitions

| Severity | Description |
|----------|-------------|
| **Critical** | Direct access to user data or complete system compromise |
| **High** | Significant data exposure or authentication bypass with limitations |
| **Medium** | Limited data exposure or moderate impact on security controls |
| **Low** | Minor security issues with minimal impact |

### Reward Conditions

Rewards are paid for:
- First-to-report vulnerabilities
- Previously unknown issues
- Vulnerabilities within scope
- Clear reproduction steps

Rewards may be reduced or denied for:
- Low-quality reports
- Known issues
- Out-of-scope vulnerabilities
- Violation of testing guidelines

### Payment Process

1. Vulnerability confirmed by our security team
2. Severity assessed and reward determined
3. Payment method confirmed with researcher
4. Payment processed within 30 days of fix deployment

## Timeline

### Response SLAs

| Milestone | Timeline |
|-----------|----------|
| Initial response | 48 hours |
| Triage completion | 5 business days |
| Remediation start | 10 business days |
| Fix deployment | Varies by severity |
| Bounty payment | 30 days post-deployment |

### Remediation Timeline

| Severity | Target Fix Time |
|----------|-----------------|
| Critical | 48 hours |
| High | 1 week |
| Medium | 1 month |
| Low | Next release |

## Communication

### Updates You'll Receive

1. **Acknowledgment**: We received your report
2. **Triage**: We're investigating the issue
3. **Validation**: Vulnerability confirmed
4. **In Progress**: Fix is being developed
5. **Deployed**: Fix is in production
6. **Bounty**: Reward processing (if applicable)

### Disclosure Process

We coordinate public disclosure with researchers:

1. Fix is developed and tested
2. Fix is deployed to production
3. Researcher is notified
4. Coordinated disclosure within 7 days
5. Security advisory published
6. Researcher credited (with permission)

### Credit

With your permission, we will credit you in:
- Security advisories
- Our security hall of fame
- Release notes
- Social media announcements

## Legal

### Safe Harbor Agreement

SuperInstance.AI will not pursue legal action against security researchers who:

- Follow the guidelines in this policy
- Report vulnerabilities responsibly
- Do not access or damage user data
- Do not disrupt service availability

### Limitations

This policy does not apply to:
- Malicious actors
- Those who violate the law
- Those who cause harm to our systems or users

### Contact

For questions about this policy:
- Email: security@cognitivemill.com
- PGP: Available on request

## Resources

### Useful Tools

- OWASP ZAP: https://www.zaproxy.org/
- Burp Suite: https://portswigger.net/burp
- Postman: https://www.postman.com/
- Metasploit Framework: https://www.metasploit.com/

### Learning Resources

- OWASP Top 10: https://owasp.org/www-project-top-ten/
- Web Security Academy: https://portswigger.net/web-security
- Hacker101: https://www.hacker101.com/

---

**Last Updated**: January 2025
**Version**: 1.0
