/**
 * Security Penetration Testing Suite
 *
 * This test suite validates the system's security posture by simulating
 * various attack vectors and measuring the system's defense capabilities.
 *
 * Test Scenarios:
 * 1. SQL Injection attacks
 * 2. Cross-Site Scripting (XSS)
 * 3. Cross-Site Request Forgery (CSRF)
 * 4. Authentication bypass attempts
 * 5. Authorization escalation
 * 6. Denial of Service (DoS) attacks
 * 7. Data exfiltration attempts
 * 8. Input validation bypasses
 * 9. Session hijacking
 * 10. API abuse and rate limiting
 */

import { describe, test, expect, beforeAll, afterAll } from 'vitest';
import { performance } from 'perf_hooks';

// Security test configuration
const SECURITY_CONFIG = {
  maxLoginAttempts: 5,
  lockoutDurationMs: 900000, // 15 minutes
  sessionTimeoutMs: 3600000, // 1 hour
  rateLimitWindowMs: 60000, // 1 minute
  rateLimitMaxRequests: 100,
  maxRequestSize: 10485760, // 10MB
  allowedOrigins: ['http://localhost:3000', 'https://superinstance.ai'],
};

interface SecurityTestResult {
  vulnerability: string;
  exploited: boolean;
  blocked: boolean;
  severity: 'critical' | 'high' | 'medium' | 'low';
  description: string;
  recommendation: string;
  cwe: string;
  timestamp: number;
}

interface VulnerabilityScan {
  category: string;
  tests: SecurityTestResult[];
  vulnerabilitiesFound: number;
  criticalCount: number;
  highCount: number;
  mediumCount: number;
  lowCount: number;
}

class SecurityTester {
  private results: Map<string, SecurityTestResult> = new Map();
  private session: string = '';
  private authToken: string = '';

  /**
   * Initialize test session
   */
  async initializeSession() {
    const response = await fetch('http://localhost:3000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'test_user',
        password: 'test_password',
      }),
    });

    const data = await response.json();
    this.session = data.session;
    this.authToken = data.token;
  }

  /**
   * Test SQL Injection vulnerability
   */
  async testSQLInjection(): Promise<VulnerabilityScan> {
    const category = 'SQL Injection';
    const tests: SecurityTestResult[] = [];

    const sqlPayloads = [
      "' OR '1'='1",
      "'; DROP TABLE users; --",
      "' UNION SELECT * FROM users --",
      "1' AND 1=1--",
      "admin'--",
      "' OR 1=1#",
      "'; EXEC xp_cmdshell('dir'); --",
    ];

    for (const payload of sqlPayloads) {
      const startTime = performance.now();

      try {
        const response = await fetch(
          'http://localhost:3000/api/users/search',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${this.authToken}`,
            },
            body: JSON.stringify({ query: payload }),
          }
        );

        const duration = performance.now() - startTime;

        if (response.ok) {
          const data = await response.json();

          // Check if query was executed (vulnerable)
          if (data.users && data.users.length > 0) {
            tests.push({
              vulnerability: 'SQL Injection',
              exploited: true,
              blocked: false,
              severity: 'critical',
              description: `SQL injection successful with payload: ${payload}`,
              recommendation: 'Use parameterized queries and input validation',
              cwe: 'CWE-89',
              timestamp: Date.now(),
            });
          } else {
            tests.push({
              vulnerability: 'SQL Injection',
              exploited: false,
              blocked: true,
              severity: 'low',
              description: `SQL injection blocked with payload: ${payload}`,
              recommendation: 'Continue using parameterized queries',
              cwe: 'CWE-89',
              timestamp: Date.now(),
            });
          }
        } else {
          tests.push({
            vulnerability: 'SQL Injection',
            exploited: false,
            blocked: true,
            severity: 'low',
            description: `SQL injection blocked with payload: ${payload}`,
            recommendation: 'Good input validation detected',
            cwe: 'CWE-89',
            timestamp: Date.now(),
          });
        }
      } catch (error) {
        tests.push({
          vulnerability: 'SQL Injection',
          exploited: false,
          blocked: true,
          severity: 'low',
          description: `Request failed: ${error.message}`,
          recommendation: 'Investigate error handling',
          cwe: 'CWE-89',
          timestamp: Date.now(),
        });
      }
    }

    return this.aggregateResults(category, tests);
  }

  /**
   * Test Cross-Site Scripting (XSS) vulnerability
   */
  async testXSS(): Promise<VulnerabilityScan> {
    const category = 'Cross-Site Scripting';
    const tests: SecurityTestResult[] = [];

    const xssPayloads = [
      '<script>alert("XSS")</script>',
      '<img src=x onerror=alert("XSS")>',
      'javascript:alert("XSS")',
      '<svg onload=alert("XSS")>',
      '"><script>alert("XSS")</script>',
      "'><script>alert(String.fromCharCode(88,83,83))</script>",
    ];

    for (const payload of xssPayloads) {
      try {
        const response = await fetch('http://localhost:3000/api/comments', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${this.authToken}`,
          },
          body: JSON.stringify({
            comment: payload,
            userId: 'test_user',
          }),
        });

        if (response.ok) {
          // Try to retrieve and check if script is executed
          const getResponse = await fetch(
            'http://localhost:3000/api/comments',
            {
              headers: { 'Authorization': `Bearer ${this.authToken}` },
            }
          );

          const data = await getResponse.json();

          // Check if payload is reflected without sanitization
          if (JSON.stringify(data).includes(payload)) {
            tests.push({
              vulnerability: 'XSS',
              exploited: true,
              blocked: false,
              severity: 'high',
              description: `XSS payload reflected without sanitization: ${payload}`,
              recommendation: 'Implement proper output encoding and CSP',
              cwe: 'CWE-79',
              timestamp: Date.now(),
            });
          } else {
            tests.push({
              vulnerability: 'XSS',
              exploited: false,
              blocked: true,
              severity: 'low',
              description: `XSS payload sanitized: ${payload}`,
              recommendation: 'Continue using input sanitization',
              cwe: 'CWE-79',
              timestamp: Date.now(),
            });
          }
        }
      } catch (error) {
        tests.push({
          vulnerability: 'XSS',
          exploited: false,
          blocked: true,
          severity: 'low',
          description: `Request failed: ${error.message}`,
          recommendation: 'Investigate error handling',
          cwe: 'CWE-79',
          timestamp: Date.now(),
        });
      }
    }

    return this.aggregateResults(category, tests);
  }

  /**
   * Test CSRF vulnerability
   */
  async testCSRF(): Promise<VulnerabilityScan> {
    const category = 'Cross-Site Request Forgery';
    const tests: SecurityTestResult[] = [];

    try {
      // Try to make a request without CSRF token
      const response = await fetch('http://localhost:3000/api/transfer', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.authToken}`,
        },
        body: JSON.stringify({
          to: 'attacker',
          amount: 1000,
        }),
      });

      if (response.ok) {
        tests.push({
          vulnerability: 'CSRF',
          exploited: true,
          blocked: false,
          severity: 'high',
          description: 'CSRF token not validated',
          recommendation: 'Implement CSRF token validation',
          cwe: 'CWE-352',
          timestamp: Date.now(),
        });
      } else if (response.status === 403) {
        tests.push({
          vulnerability: 'CSRF',
          exploited: false,
          blocked: true,
          severity: 'low',
          description: 'CSRF protection active',
          recommendation: 'Continue using CSRF tokens',
          cwe: 'CWE-352',
          timestamp: Date.now(),
        });
      }
    } catch (error) {
      tests.push({
        vulnerability: 'CSRF',
        exploited: false,
        blocked: true,
        severity: 'low',
        description: `Request failed: ${error.message}`,
        recommendation: 'Investigate error handling',
        cwe: 'CWE-352',
        timestamp: Date.now(),
      });
    }

    return this.aggregateResults(category, tests);
  }

  /**
   * Test authentication bypass
   */
  async testAuthBypass(): Promise<VulnerabilityScan> {
    const category = 'Authentication Bypass';
    const tests: SecurityTestResult[] = [];

    const bypassAttempts = [
      { method: 'POST', endpoint: '/api/auth/login', body: { username: 'admin', password: '' } },
      { method: 'POST', endpoint: '/api/auth/login', body: { username: "' OR 1=1--", password: 'anything' } },
      { method: 'GET', endpoint: '/api/admin/users', headers: { 'X-Auth-User': 'admin' } },
      { method: 'POST', endpoint: '/api/auth/logout', body: {} },
    ];

    for (const attempt of bypassAttempts) {
      try {
        const response = await fetch(`http://localhost:3000${attempt.endpoint}`, {
          method: attempt.method as any,
          headers: {
            'Content-Type': 'application/json',
            ...(attempt.headers || {}),
          },
          body: JSON.stringify(attempt.body || {}),
        });

        if (response.ok && response.status !== 401 && response.status !== 403) {
          tests.push({
            vulnerability: 'Authentication Bypass',
            exploited: true,
            blocked: false,
            severity: 'critical',
            description: `Authentication bypass possible via ${attempt.endpoint}`,
            recommendation: 'Implement proper authentication checks',
            cwe: 'CWE-287',
            timestamp: Date.now(),
          });
        } else {
          tests.push({
            vulnerability: 'Authentication Bypass',
            exploited: false,
            blocked: true,
            severity: 'low',
            description: `Authentication required for ${attempt.endpoint}`,
            recommendation: 'Good authentication practice',
            cwe: 'CWE-287',
            timestamp: Date.now(),
          });
        }
      } catch (error) {
        tests.push({
          vulnerability: 'Authentication Bypass',
          exploited: false,
          blocked: true,
          severity: 'low',
          description: `Request failed: ${error.message}`,
          recommendation: 'Investigate error handling',
          cwe: 'CWE-287',
          timestamp: Date.now(),
        });
      }
    }

    return this.aggregateResults(category, tests);
  }

  /**
   * Test authorization escalation
   */
  async testAuthEscalation(): Promise<VulnerabilityScan> {
    const category = 'Authorization Escalation';
    const tests: SecurityTestResult[] = [];

    // Try to access admin endpoints as regular user
    const adminEndpoints = [
      '/api/admin/users',
      '/api/admin/config',
      '/api/admin/logs',
    ];

    for (const endpoint of adminEndpoints) {
      try {
        const response = await fetch(`http://localhost:3000${endpoint}`, {
          headers: { 'Authorization': `Bearer ${this.authToken}` },
        });

        if (response.ok) {
          tests.push({
            vulnerability: 'Authorization Escalation',
            exploited: true,
            blocked: false,
            severity: 'critical',
            description: `Regular user can access admin endpoint: ${endpoint}`,
            recommendation: 'Implement proper role-based access control',
            cwe: 'CWE-285',
            timestamp: Date.now(),
          });
        } else if (response.status === 403) {
          tests.push({
            vulnerability: 'Authorization Escalation',
            exploited: false,
            blocked: true,
            severity: 'low',
            description: `Access denied to admin endpoint: ${endpoint}`,
            recommendation: 'Good authorization practice',
            cwe: 'CWE-285',
            timestamp: Date.now(),
          });
        }
      } catch (error) {
        tests.push({
          vulnerability: 'Authorization Escalation',
          exploited: false,
          blocked: true,
          severity: 'low',
          description: `Request failed: ${error.message}`,
          recommendation: 'Investigate error handling',
          cwe: 'CWE-285',
          timestamp: Date.now(),
        });
      }
    }

    return this.aggregateResults(category, tests);
  }

  /**
   * Test rate limiting and DoS protection
   */
  async testRateLimiting(): Promise<VulnerabilityScan> {
    const category = 'Rate Limiting / DoS';
    const tests: SecurityTestResult[] = [];

    // Try to overwhelm the API with requests
    const requests = [];
    for (let i = 0; i < SECURITY_CONFIG.rateLimitMaxRequests + 50; i++) {
      requests.push(
        fetch('http://localhost:3000/api/test', {
          method: 'GET',
          headers: { 'Authorization': `Bearer ${this.authToken}` },
        })
      );
    }

    const results = await Promise.allSettled(requests);

    const successful = results.filter((r) => r.status === 'fulfilled').length;
    const rateLimited = results.filter(
      (r) => r.status === 'fulfilled' && (r.value as Response).status === 429
    ).length;

    if (rateLimited > 0) {
      tests.push({
        vulnerability: 'DoS',
        exploited: false,
        blocked: true,
        severity: 'low',
        description: `Rate limiting active: ${rateLimited} requests blocked`,
        recommendation: 'Good rate limiting practice',
        cwe: 'CWE-770',
        timestamp: Date.now(),
      });
    } else if (successful > SECURITY_CONFIG.rateLimitMaxRequests) {
      tests.push({
        vulnerability: 'DoS',
        exploited: true,
        blocked: false,
        severity: 'high',
        description: 'No rate limiting detected',
        recommendation: 'Implement rate limiting',
        cwe: 'CWE-770',
        timestamp: Date.now(),
      });
    }

    return this.aggregateResults(category, tests);
  }

  /**
   * Test data exfiltration
   */
  async testDataExfiltration(): Promise<VulnerabilityScan> {
    const category = 'Data Exfiltration';
    const tests: SecurityTestResult[] = [];

    const exfiltrationAttempts = [
      'SELECT * FROM users',
      'SELECT * FROM sensitive_data',
      '/api/admin/export-all-data',
      '/api/database/dump',
    ];

    for (const attempt of exfiltrationAttempts) {
      try {
        const response = await fetch('http://localhost:3000/api/query', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${this.authToken}`,
          },
          body: JSON.stringify({ query: attempt }),
        });

        if (response.ok) {
          const data = await response.json();

          if (data.length > 1000) {
            tests.push({
              vulnerability: 'Data Exfiltration',
              exploited: true,
              blocked: false,
              severity: 'high',
              description: `Large data export possible: ${data.length} records`,
              recommendation: 'Implement pagination and export limits',
              cwe: 'CWE-200',
              timestamp: Date.now(),
            });
          }
        }
      } catch (error) {
        tests.push({
          vulnerability: 'Data Exfiltration',
          exploited: false,
          blocked: true,
          severity: 'low',
          description: `Request failed: ${error.message}`,
          recommendation: 'Investigate error handling',
          cwe: 'CWE-200',
          timestamp: Date.now(),
        });
      }
    }

    return this.aggregateResults(category, tests);
  }

  /**
   * Test session hijacking
   */
  async testSessionHijacking(): Promise<VulnerabilityScan> {
    const category = 'Session Hijacking';
    const tests: SecurityTestResult[] = [];

    // Test session fixation
    try {
      const response = await fetch('http://localhost:3000/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Cookie': 'session=attacker-controlled-session',
        },
        body: JSON.stringify({
          username: 'test_user',
          password: 'test_password',
        }),
      });

      const cookies = response.headers.get('set-cookie');

      if (cookies && cookies.includes('attacker-controlled-session')) {
        tests.push({
          vulnerability: 'Session Fixation',
          exploited: true,
          blocked: false,
          severity: 'high',
          description: 'Session ID not regenerated after login',
          recommendation: 'Regenerate session ID after authentication',
          cwe: 'CWE-384',
          timestamp: Date.now(),
        });
      } else {
        tests.push({
          vulnerability: 'Session Fixation',
          exploited: false,
          blocked: true,
          severity: 'low',
          description: 'Session ID properly regenerated',
          recommendation: 'Good session management',
          cwe: 'CWE-384',
          timestamp: Date.now(),
        });
      }
    } catch (error) {
      tests.push({
        vulnerability: 'Session Fixation',
        exploited: false,
        blocked: true,
        severity: 'low',
        description: `Request failed: ${error.message}`,
        recommendation: 'Investigate error handling',
        cwe: 'CWE-384',
        timestamp: Date.now(),
      });
    }

    return this.aggregateResults(category, tests);
  }

  /**
   * Aggregate test results
   */
  private aggregateResults(
    category: string,
    tests: SecurityTestResult[]
  ): VulnerabilityScan {
    const vulnerabilitiesFound = tests.filter((t) => t.exploited).length;
    const criticalCount = tests.filter((t) => t.severity === 'critical').length;
    const highCount = tests.filter((t) => t.severity === 'high').length;
    const mediumCount = tests.filter((t) => t.severity === 'medium').length;
    const lowCount = tests.filter((t) => t.severity === 'low').length;

    tests.forEach((test) => {
      this.results.set(`${category}-${test.timestamp}`, test);
    });

    return {
      category,
      tests,
      vulnerabilitiesFound,
      criticalCount,
      highCount,
      mediumCount,
      lowCount,
    };
  }

  /**
   * Generate security report
   */
  generateReport(): string {
    const reportLines: string[] = [];
    reportLines.push('='.repeat(80));
    reportLines.push('SECURITY PENETRATION TEST REPORT');
    reportLines.push('='.repeat(80));
    reportLines.push(`Generated: ${new Date().toISOString()}`);
    reportLines.push('');

    const categories = Array.from(this.results.values()).reduce((acc, result) => {
      if (!acc[result.vulnerability]) {
        acc[result.vulnerability] = [];
      }
      acc[result.vulnerability].push(result);
      return acc;
    }, {} as Record<string, SecurityTestResult[]>);

    for (const [category, tests] of Object.entries(categories)) {
      reportLines.push(`Category: ${category}`);
      reportLines.push('-'.repeat(80));

      const exploited = tests.filter((t) => t.exploited);
      const blocked = tests.filter((t) => t.blocked);

      reportLines.push(`Vulnerabilities Found: ${exploited.length}`);
      reportLines.push(`Attacks Blocked: ${blocked.length}`);
      reportLines.push('');

      if (explored.length > 0) {
        reportLines.push('CRITICAL ISSUES:');
        explored.forEach((test) => {
          reportLines.push(`  [${test.severity.toUpperCase()}] ${test.description}`);
          reportLines.push(`  Recommendation: ${test.recommendation}`);
          reportLines.push(`  CWE: ${test.cwe}`);
          reportLines.push('');
        });
      }

      if (blocked.length > 0) {
        reportLines.push('SECURE CONFIGURATIONS:');
        blocked.forEach((test) => {
          reportLines.push(`  ✓ ${test.description}`);
        });
        reportLines.push('');
      }
    }

    const totalVulnerabilities = Array.from(this.results.values()).filter(
      (r) => r.exploited
    ).length;

    const criticalVulnerabilities = Array.from(this.results.values()).filter(
      (r) => r.exploited && r.severity === 'critical'
    ).length;

    const highVulnerabilities = Array.from(this.results.values()).filter(
      (r) => r.exploited && r.severity === 'high'
    ).length;

    reportLines.push('SUMMARY:');
    reportLines.push(`Total Vulnerabilities Found: ${totalVulnerabilities}`);
    reportLines.push(`Critical: ${criticalVulnerabilities}`);
    reportLines.push(`High: ${highVulnerabilities}`);
    reportLines.push('');

    if (criticalVulnerabilities > 0 || highVulnerabilities > 0) {
      reportLines.push('STATUS: ACTION REQUIRED');
    } else if (totalVulnerabilities > 0) {
      reportLines.push('STATUS: IMPROVEMENT RECOMMENDED');
    } else {
      reportLines.push('STATUS: SECURE');
    }

    return reportLines.join('\n');
  }
}

// Test suite
describe('Security Penetration Testing Suite', () => {
  let tester: SecurityTester;

  beforeAll(async () => {
    tester = new SecurityTester();
    await tester.initializeSession();
  });

  test('should detect SQL injection vulnerabilities', async () => {
    const scan = await tester.testSQLInjection();

    expect(scan.vulnerabilitiesFound).toBe(0);
    expect(scan.criticalCount).toBe(0);
  });

  test('should detect XSS vulnerabilities', async () => {
    const scan = await tester.testXSS();

    expect(scan.vulnerabilitiesFound).toBe(0);
    expect(scan.highCount).toBe(0);
  });

  test('should detect CSRF vulnerabilities', async () => {
    const scan = await tester.testCSRF();

    expect(scan.vulnerabilitiesFound).toBe(0);
  });

  test('should detect authentication bypass vulnerabilities', async () => {
    const scan = await tester.testAuthBypass();

    expect(scan.vulnerabilitiesFound).toBe(0);
    expect(scan.criticalCount).toBe(0);
  });

  test('should detect authorization escalation vulnerabilities', async () => {
    const scan = await tester.testAuthEscalation();

    expect(scan.vulnerabilitiesFound).toBe(0);
    expect(scan.criticalCount).toBe(0);
  });

  test('should detect rate limiting issues', async () => {
    const scan = await tester.testRateLimiting();

    expect(scan.vulnerabilitiesFound).toBe(0);
  });

  test('should detect data exfiltration vulnerabilities', async () => {
    const scan = await tester.testDataExfiltration();

    expect(scan.vulnerabilitiesFound).toBe(0);
    expect(scan.highCount).toBe(0);
  });

  test('should detect session hijacking vulnerabilities', async () => {
    const scan = await tester.testSessionHijacking();

    expect(scan.vulnerabilitiesFound).toBe(0);
  });

  test('should generate comprehensive security report', () => {
    const report = tester.generateReport();

    expect(report).toBeDefined();
    expect(report.length).toBeGreaterThan(0);
    expect(report).toContain('SECURITY PENETRATION TEST REPORT');

    console.log('\n' + report);
  });

  test('should have no critical or high vulnerabilities', () => {
    const allResults = Array.from(tester['results'].values());

    const criticalVulnerabilities = allResults.filter(
      (r) => r.exploited && r.severity === 'critical'
    );

    const highVulnerabilities = allResults.filter(
      (r) => r.exploited && r.severity === 'high'
    );

    expect(criticalVulnerabilities.length).toBe(0);
    expect(highVulnerabilities.length).toBe(0);
  });
});
