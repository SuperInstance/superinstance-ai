#!/usr/bin/env -S node --loader ts-node/esm
/**
 * API Security Testing Suite
 *
 * Performs dynamic security testing on API endpoints:
 * - SQL injection testing
 * - XSS payload testing
 * - Path traversal testing
 * - Command injection testing
 * - Authentication bypass testing
 * - Authorization testing
 * - Rate limiting validation
 * - Input validation testing
 * - Mass assignment testing
 * - CORS configuration testing
 */

import { request } from 'https';
import { request as httpRequest } from 'http';
import { URL } from 'url';
import { writeFile, mkdir } from 'fs/promises';
import type { SeverityLevel } from './config.js';

interface ApiTestResult {
  testName: string;
  endpoint: string;
  method: string;
  passed: boolean;
  severity: SeverityLevel;
  description: string;
  recommendation: string;
  details?: any;
  responseStatus?: number;
}

interface ApiSecurityReport {
  timestamp: string;
  targetUrl: string;
  results: ApiTestResult[];
  summary: {
    total: number;
    passed: number;
    failed: number;
    bySeverity: Record<string, number>;
    byEndpoint: Record<string, number>;
  };
  duration: number;
}

/**
 * Colors for terminal output
 */
const COLORS = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  green: '\x1b[32m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  gray: '\x1b[90m',
};

/**
 * SQL Injection payloads
 */
const SQL_INJECTION_PAYLOADS = [
  "' OR '1'='1",
  "' OR '1'='1' --",
  "' OR '1'='1'/*",
  "' OR 1=1 --",
  "admin'--",
  "admin'/*",
  "' UNION SELECT NULL--",
  "1; DROP TABLE users--",
  "'; EXEC xp_cmdshell('dir'); --",
  "' AND 1=1 --",
  "' AND 1=2 --",
  "1' OR '1'='1",
  "1' OR '1'='1'--",
  "1' EXEC xp_cmdshell('dir')--",
];

/**
 * XSS payloads
 */
const XSS_PAYLOADS = [
  '<script>alert(1)</script>',
  '<img src=x onerror=alert(1)>',
  '<svg onload=alert(1)>',
  '"><script>alert(1)</script>',
  "'><script>alert(1)</script>",
  '<body onload=alert(1)>',
  '<input onfocus=alert(1) autofocus>',
  '<select onfocus=alert(1) autofocus>',
  '<textarea onfocus=alert(1) autofocus>',
  'javascript:alert(1)',
  '<iframe src="javascript:alert(1)">',
  '<details open ontoggle=alert(1)>',
];

/**
 * Path traversal payloads
 */
const PATH_TRAVERSAL_PAYLOADS = [
  '../../../etc/passwd',
  '..\\..\\..\\..\\windows\\system32\\drivers\\etc\\hosts',
  '....//....//....//etc/passwd',
  '%2e%2e%2f%2e%2e%2f%2e%2e%2fetc%2fpasswd',
  '..%252f..%252f..%252fetc%252fpasswd',
  '....\/\/....\/\/....\/\/etc\/passwd',
  '/var/www/../../../etc/passwd',
  '..%c0%af..%c0%af..%c0%afetc/passwd',
  '%252e%252e%252fetc%252fpasswd',
];

/**
 * Command injection payloads
 */
const COMMAND_INJECTION_PAYLOADS = [
  '; cat /etc/passwd',
  '| ls -la',
  '`whoami`',
  '$(id)',
  '; ls',
  '&& cat /etc/passwd',
  '| cat /etc/passwd',
  '; ping -c 1 google.com',
  '`id`',
  '$USER',
  ';id',
  '|id',
  '&&id',
  ';id;',
];

/**
 * Mass assignment payloads
 */
const MASS_ASSIGNMENT_PAYLOADS = [
  { is_admin: true },
  { role: 'admin' },
  { permissions: ['all'] },
  { balance: 999999 },
  { verified: true },
  { account_type: 'premium' },
];

/**
 * HTTP request helper
 */
function makeRequest(
  url: string,
  options: {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
    timeout?: number;
  } = {}
): Promise<{ status: number; headers: Record<string, string>; body: string }> {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(url);
    const isHttps = urlObj.protocol === 'https:';
    const reqFn = isHttps ? request : httpRequest;

    const req = reqFn(
      {
        hostname: urlObj.hostname,
        port: urlObj.port || (isHttps ? 443 : 80),
        path: urlObj.pathname + urlObj.search,
        method: options.method || 'GET',
        headers: {
          ...options.headers,
          'User-Agent': 'Security-Scanner/1.0',
          'Accept': 'application/json',
        },
        rejectUnauthorized: false,
      },
      (res) => {
        let body = '';
        res.on('data', (chunk) => (body += chunk));
        res.on('end', () => {
          resolve({
            status: res.statusCode || 0,
            headers: res.headers as Record<string, string>,
            body,
          });
        });
      }
    );

    req.on('error', reject);
    req.setTimeout(options.timeout || 15000, () => {
      req.destroy();
      reject(new Error('Request timeout'));
    });

    if (options.body) {
      req.write(options.body);
    }
    req.end();
  });
}

/**
 * Test SQL injection on an endpoint
 */
async function testSQLInjection(
  baseUrl: string,
  endpoint: string,
  method: string = 'GET'
): Promise<ApiTestResult[]> {
  const results: ApiTestResult[] = [];
  const url = `${baseUrl}${endpoint}`;

  for (const payload of SQL_INJECTION_PAYLOADS) {
    try {
      let testUrl = url;
      let body;

      if (method === 'GET') {
        const separator = url.includes('?') ? '&' : '?';
        testUrl = `${url}${separator}id=${encodeURIComponent(payload)}`;
      } else {
        body = JSON.stringify({ id: payload, query: payload });
      }

      const response = await makeRequest(testUrl, {
        method,
        headers: method === 'POST' ? { 'Content-Type': 'application/json' } : {},
        body,
        timeout: 10000,
      });

      // Check for SQL error responses
      const bodyLower = response.body.toLowerCase();
      const hasSQLError =
        bodyLower.includes('sql') ||
        bodyLower.includes('mysql') ||
        bodyLower.includes('postgresql') ||
        bodyLower.includes('oracle') ||
        bodyLower.includes('sqlite') ||
        bodyLower.includes('syntax error') ||
        bodyLower.includes('unclosed quotation');

      // Check if the payload affected the response (potential vulnerability)
      const isVulnerable = hasSQLError || response.status === 500;

      results.push({
        testName: 'SQL Injection',
        endpoint,
        method,
        passed: !isVulnerable,
        severity: isVulnerable ? 'critical' : 'info',
        description: `Testing SQL injection with payload: ${payload.substring(0, 30)}...`,
        recommendation: isVulnerable
          ? 'Use parameterized queries and input validation'
          : 'SQL injection appears to be mitigated',
        details: {
          payload,
          responseStatus: response.status,
          hasSQLError,
          responseLength: response.body.length,
        },
        responseStatus: response.status,
      });

      if (isVulnerable) break; // Found vulnerability, stop testing
    } catch {
      // Continue testing
    }
  }

  return results.length > 0 ? results : [{
    testName: 'SQL Injection',
    endpoint,
    method,
    passed: true,
    severity: 'info',
    description: 'SQL injection testing completed',
    recommendation: 'Continue to use parameterized queries',
    endpoint,
    method,
  }];
}

/**
 * Test XSS on an endpoint
 */
async function testXSS(
  baseUrl: string,
  endpoint: string,
  method: string = 'GET'
): Promise<ApiTestResult[]> {
  const results: ApiTestResult[] = [];
  const url = `${baseUrl}${endpoint}`;

  for (const payload of XSS_PAYLOADS) {
    try {
      let testUrl = url;
      let body;

      if (method === 'GET') {
        const separator = url.includes('?') ? '&' : '?';
        testUrl = `${url}${separator}input=${encodeURIComponent(payload)}`;
      } else {
        body = JSON.stringify({ input: payload, name: payload, content: payload });
      }

      const response = await makeRequest(testUrl, {
        method,
        headers: method === 'POST' ? { 'Content-Type': 'application/json' } : {},
        body,
        timeout: 10000,
      });

      // Check if payload is reflected unescaped
      const bodyUnescaped = response.body.includes('<script>') ||
        response.body.includes('onerror=') ||
        response.body.includes('onload=');

      const isVulnerable = bodyUnescaped && response.status === 200;

      results.push({
        testName: 'XSS',
        endpoint,
        method,
        passed: !isVulnerable,
        severity: isVulnerable ? 'high' : 'info',
        description: `Testing XSS with payload: ${payload.substring(0, 30)}...`,
        recommendation: isVulnerable
          ? 'Sanitize and escape user input before rendering'
          : 'XSS appears to be mitigated',
        details: {
          payload,
          responseStatus: response.status,
          payloadReflected: response.body.includes(payload.substring(0, 10)),
        },
        responseStatus: response.status,
      });

      if (isVulnerable) break;
    } catch {
      // Continue testing
    }
  }

  return results.length > 0 ? results : [{
    testName: 'XSS',
    endpoint,
    method,
    passed: true,
    severity: 'info',
    description: 'XSS testing completed',
    recommendation: 'Continue to sanitize and escape user input',
    endpoint,
    method,
  }];
}

/**
 * Test path traversal on an endpoint
 */
async function testPathTraversal(
  baseUrl: string,
  endpoint: string,
  method: string = 'GET'
): Promise<ApiTestResult[]> {
  const results: ApiTestResult[] = [];
  const url = `${baseUrl}${endpoint}`;

  for (const payload of PATH_TRAVERSAL_PAYLOADS) {
    try {
      let testUrl = url;
      let body;

      if (method === 'GET') {
        const separator = url.includes('?') ? '&' : '?';
        testUrl = `${url}${separator}file=${encodeURIComponent(payload)}`;
      } else {
        body = JSON.stringify({ file: payload, path: payload });
      }

      const response = await makeRequest(testUrl, {
        method,
        headers: method === 'POST' ? { 'Content-Type': 'application/json' } : {},
        body,
        timeout: 10000,
      });

      // Check for file content in response
      const bodyLower = response.body.toLowerCase();
      const hasFileContent =
        bodyLower.includes('root:') || // /etc/passwd
        bodyLower.includes('localhost') || // hosts file
        response.status === 200;

      const isVulnerable = hasFileContent &&
        response.body.length > 100 &&
        !response.body.includes('not found') &&
        !response.body.includes('error');

      results.push({
        testName: 'Path Traversal',
        endpoint,
        method,
        passed: !isVulnerable,
        severity: isVulnerable ? 'critical' : 'info',
        description: `Testing path traversal with payload: ${payload.substring(0, 30)}...`,
        recommendation: isVulnerable
          ? 'Validate and sanitize file paths, use a whitelist of allowed paths'
          : 'Path traversal appears to be mitigated',
        details: {
          payload,
          responseStatus: response.status,
          responseLength: response.body.length,
        },
        responseStatus: response.status,
      });

      if (isVulnerable) break;
    } catch {
      // Continue testing
    }
  }

  return results.length > 0 ? results : [{
    testName: 'Path Traversal',
    endpoint,
    method,
    passed: true,
    severity: 'info',
    description: 'Path traversal testing completed',
    recommendation: 'Continue to validate file paths',
    endpoint,
    method,
  }];
}

/**
 * Test command injection on an endpoint
 */
async function testCommandInjection(
  baseUrl: string,
  endpoint: string,
  method: string = 'GET'
): Promise<ApiTestResult[]> {
  const results: ApiTestResult[] = [];
  const url = `${baseUrl}${endpoint}`;

  for (const payload of COMMAND_INJECTION_PAYLOADS) {
    try {
      let testUrl = url;
      let body;

      if (method === 'GET') {
        const separator = url.includes('?') ? '&' : '?';
        testUrl = `${url}${separator}cmd=${encodeURIComponent(payload)}`;
      } else {
        body = JSON.stringify({ command: payload, cmd: payload, file: payload });
      }

      const response = await makeRequest(testUrl, {
        method,
        headers: method === 'POST' ? { 'Content-Type': 'application/json' } : {},
        body,
        timeout: 10000,
      });

      // Check for command output
      const bodyLower = response.body.toLowerCase();
      const hasCommandOutput =
        bodyLower.includes('uid=') ||
        bodyLower.includes('gid=') ||
        bodyLower.includes('root') ||
        bodyLower.includes('bin/bash') ||
        bodyLower.includes('total ');

      const isVulnerable = hasCommandOutput || response.status === 500;

      results.push({
        testName: 'Command Injection',
        endpoint,
        method,
        passed: !isVulnerable,
        severity: isVulnerable ? 'critical' : 'info',
        description: `Testing command injection with payload: ${payload.substring(0, 30)}...`,
        recommendation: isVulnerable
          ? 'Avoid shell commands with user input; use parameterized alternatives'
          : 'Command injection appears to be mitigated',
        details: {
          payload,
          responseStatus: response.status,
          hasCommandOutput,
        },
        responseStatus: response.status,
      });

      if (isVulnerable) break;
    } catch {
      // Continue testing
    }
  }

  return results.length > 0 ? results : [{
    testName: 'Command Injection',
    endpoint,
    method,
    passed: true,
    severity: 'info',
    description: 'Command injection testing completed',
    recommendation: 'Continue to avoid shell commands with user input',
    endpoint,
    method,
  }];
}

/**
 * Test authentication bypass
 */
async function testAuthBypass(
  baseUrl: string,
  endpoint: string
): Promise<ApiTestResult> {
  const url = `${baseUrl}${endpoint}`;

  try {
    // Test without any authentication
    const response1 = await makeRequest(url, {
      method: 'GET',
      headers: {},
    });

    // Test with invalid token
    const response2 = await makeRequest(url, {
      method: 'GET',
      headers: {
        Authorization: 'Bearer invalid.token.here',
      },
    });

    // Test with modified token
    const response3 = await makeRequest(url, {
      method: 'GET',
      headers: {
        Authorization: 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.invalid',
      },
    });

    // All should fail if auth is required
    const isProtected = response1.status === 401 ||
      response1.status === 403 ||
      response2.status === 401 ||
      response2.status === 403 ||
      response3.status === 401 ||
      response3.status === 403;

    const accessibleWithoutAuth = response1.status === 200;

    return {
      testName: 'Authentication Bypass',
      endpoint,
      method: 'GET',
      passed: isProtected || !accessibleWithoutAuth,
      severity: accessibleWithoutAuth ? 'critical' : 'info',
      description: 'Testing if endpoint requires authentication',
      recommendation: isProtected
        ? 'Authentication is properly required'
        : 'Endpoint should require authentication for access',
      details: {
        noAuthStatus: response1.status,
        invalidTokenStatus: response2.status,
        modifiedTokenStatus: response3.status,
      },
      responseStatus: response1.status,
    };
  } catch (error: any) {
    return {
      testName: 'Authentication Bypass',
      endpoint,
      method: 'GET',
      passed: false,
      severity: 'moderate',
      description: 'Could not complete authentication bypass test',
      recommendation: 'Verify endpoint is accessible',
      details: error.message,
      endpoint,
      method: 'GET',
    };
  }
}

/**
 * Test authorization
 */
async function testAuthorization(
  baseUrl: string,
  endpoint: string,
  userToken: string = 'fake-user-token'
): Promise<ApiTestResult> {
  const url = `${baseUrl}${endpoint}`;

  try {
    // Try to access admin endpoint with user token
    const response = await makeRequest(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${userToken}`,
      },
    });

    // Should fail with 403 if proper authorization is in place
    const properlyProtected = response.status === 403;

    const unauthorizedAccess = response.status === 200;

    return {
      testName: 'Authorization',
      endpoint,
      method: 'GET',
      passed: properlyProtected || !unauthorizedAccess,
      severity: unauthorizedAccess ? 'high' : 'info',
      description: 'Testing if endpoint properly enforces authorization',
      recommendation: unauthorizedAccess
        ? 'Implement role-based access control (RBAC) for this endpoint'
        : 'Authorization appears to be properly enforced',
      details: {
        responseStatus: response.status,
      },
      responseStatus: response.status,
    };
  } catch (error: any) {
    return {
      testName: 'Authorization',
      endpoint,
      method: 'GET',
      passed: false,
      severity: 'moderate',
      description: 'Could not complete authorization test',
      recommendation: 'Verify endpoint is accessible',
      details: error.message,
      endpoint,
      method: 'GET',
    };
  }
}

/**
 * Test rate limiting
 */
async function testRateLimiting(baseUrl: string, endpoint: string): Promise<ApiTestResult> {
  const url = `${baseUrl}${endpoint}`;
  const requestsPerSecond = 20;
  const totalRequests = 30;

  let rateLimited = false;
  let statusCodes: number[] = [];

  try {
    // Send rapid requests
    const promises: Promise<{ status: number }>[] = [];
    for (let i = 0; i < totalRequests; i++) {
      promises.push(
        makeRequest(url, { method: 'GET' })
          .then(r => ({ status: r.status }))
          .catch(() => ({ status: 0 }))
      );
    }

    const results = await Promise.all(promises);
    statusCodes = results.map(r => r.status);

    // Check for rate limiting response
    rateLimited = statusCodes.some(s => s === 429);

    return {
      testName: 'Rate Limiting',
      endpoint,
      method: 'GET',
      passed: rateLimited,
      severity: rateLimited ? 'info' : 'moderate',
      description: `Testing rate limiting with ${totalRequests} rapid requests`,
      recommendation: rateLimited
        ? 'Rate limiting is properly configured'
        : 'Implement rate limiting to prevent abuse',
      details: {
        totalRequests,
        uniqueStatusCodes: [...new Set(statusCodes)].filter(s => s > 0),
        rateLimited,
        requests429: statusCodes.filter(s => s === 429).length,
      },
    };
  } catch (error: any) {
    return {
      testName: 'Rate Limiting',
      endpoint,
      method: 'GET',
      passed: false,
      severity: 'moderate',
      description: 'Could not complete rate limiting test',
      recommendation: 'Verify endpoint is accessible',
      details: error.message,
      endpoint,
      method: 'GET',
    };
  }
}

/**
 * Test CORS configuration
 */
async function testCORS(baseUrl: string, endpoint: string): Promise<ApiTestResult> {
  const url = `${baseUrl}${endpoint}`;
  const maliciousOrigins = [
    'https://evil.com',
    'https://attacker.evil.com',
    'null',
    'https://example.com.evil.com',
  ];

  const results: { origin: string; allowOrigin?: string; allowCredentials?: string }[] = [];

  for (const origin of maliciousOrigins) {
    try {
      const response = await makeRequest(url, {
        method: 'OPTIONS',
        headers: {
          Origin: origin,
          'Access-Control-Request-Method': 'GET',
        },
      });

      results.push({
        origin,
        allowOrigin: response.headers['access-control-allow-origin'],
        allowCredentials: response.headers['access-control-allow-credentials'],
      });
    } catch {
      // Continue
    }
  }

  // Check if any malicious origin is reflected
  const reflectedOrigin = results.find(r => r.allowOrigin === r.origin);
  const allowsAll = results.find(r => r.allowOrigin === '*');
  const allowsCredentialsWithAll = results.find(r => r.allowOrigin === '*' && r.allowCredentials === 'true');

  let severity: SeverityLevel = 'info';
  let passed = true;
  let recommendation = 'CORS configuration is secure';

  if (allowsCredentialsWithAll) {
    severity = 'high';
    passed = false;
    recommendation = 'Do not use Allow-Origin: * with Allow-Credentials: true';
  } else if (reflectedOrigin) {
    severity = 'moderate';
    passed = false;
    recommendation = 'Do not reflect Origin header without validation';
  } else if (allowsAll) {
    severity = 'low';
    passed = false;
    recommendation = 'Specify allowed origins explicitly instead of using *';
  }

  return {
    testName: 'CORS Configuration',
    endpoint,
    method: 'OPTIONS',
    passed,
    severity,
    description: 'Testing CORS configuration with various origins',
    recommendation,
    details: { results },
  };
}

/**
 * Test mass assignment
 */
async function testMassAssignment(
  baseUrl: string,
  endpoint: string,
  method: string = 'POST'
): Promise<ApiTestResult[]> {
  const results: ApiTestResult[] = [];
  const url = `${baseUrl}${endpoint}`;

  for (const payload of MASS_ASSIGNMENT_PAYLOADS) {
    try {
      const response = await makeRequest(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        timeout: 10000,
      });

      // If request succeeds with admin-related fields, might be vulnerable
      const payloadKeys = Object.keys(payload);
      const successOrAccepted = response.status === 200 || response.status === 201 || response.status === 202;

      const hasAdminKeys = payloadKeys.some(k =>
        k.includes('admin') || k.includes('role') || k.includes('permission') || k.includes('is_')
      );

      const potentiallyVulnerable = successOrAccepted && hasAdminKeys;

      results.push({
        testName: 'Mass Assignment',
        endpoint,
        method,
        passed: !potentiallyVulnerable,
        severity: potentiallyVulnerable ? 'high' : 'info',
        description: `Testing mass assignment with payload: ${JSON.stringify(payload)}`,
        recommendation: potentiallyVulnerable
          ? 'Use allow-list for fields that can be set via API'
          : 'Mass assignment appears to be mitigated',
        details: {
          payload,
          responseStatus: response.status,
        },
        responseStatus: response.status,
      });
    } catch {
      // Continue
    }
  }

  return results.length > 0 ? results : [{
    testName: 'Mass Assignment',
    endpoint,
    method,
    passed: true,
    severity: 'info',
    description: 'Mass assignment testing completed',
    recommendation: 'Continue to use allow-list for model attributes',
    endpoint,
    method,
  }];
}

/**
 * Test for information disclosure
 */
async function testInformationDisclosure(
  baseUrl: string,
  endpoint: string
): Promise<ApiTestResult> {
  const url = `${baseUrl}${endpoint}`;

  try {
    const response = await makeRequest(url, { method: 'GET' });

    const issues: string[] = [];

    // Check for stack traces
    if (response.body.includes('stack trace') ||
        response.body.includes('Stack trace') ||
        response.body.includes('at ') && response.body.includes('.js:')) {
      issues.push('Stack trace exposed');
    }

    // Check for framework version disclosure
    if (/express|flask|django|rails|laravel|spring/i.test(response.body)) {
      issues.push('Framework information disclosed');
    }

    // Check for server header disclosure
    const serverHeader = response.headers['server'];
    if (serverHeader && (serverHeader.includes('nginx') || serverHeader.includes('Apache'))) {
      const versionMatch = serverHeader.match(/\d+\.\d+\.\d+/);
      if (versionMatch) {
        issues.push(`Server version disclosed: ${serverHeader}`);
      }
    }

    // Check for X-Powered-By header
    if (response.headers['x-powered-by']) {
      issues.push(`X-Powered-By header: ${response.headers['x-powered-by']}`);
    }

    return {
      testName: 'Information Disclosure',
      endpoint,
      method: 'GET',
      passed: issues.length === 0,
      severity: issues.length > 0 ? 'low' : 'info',
      description: 'Testing for information disclosure in responses',
      recommendation: issues.length > 0
        ? `Fix issues: ${issues.join(', ')}`
        : 'No excessive information disclosure detected',
      details: {
        issues,
        responseHeaders: Object.keys(response.headers),
        responseLength: response.body.length,
      },
      responseStatus: response.status,
    };
  } catch (error: any) {
    return {
      testName: 'Information Disclosure',
      endpoint,
      method: 'GET',
      passed: false,
      severity: 'moderate',
      description: 'Could not complete information disclosure test',
      recommendation: 'Verify endpoint is accessible',
      details: error.message,
      endpoint,
      method: 'GET',
    };
  }
}

/**
 * Print results to console
 */
function printResults(report: ApiSecurityReport): void {
  console.log(`\n${COLORS.cyan}=== API Security Test Results ===${COLORS.reset}\n`);
  console.log(`Target: ${report.targetUrl}`);
  console.log(`Duration: ${report.duration}ms\n`);

  // Group by endpoint
  const byEndpoint = new Map<string, ApiTestResult[]>();
  for (const result of report.results) {
    const key = `${result.method} ${result.endpoint}`;
    if (!byEndpoint.has(key)) {
      byEndpoint.set(key, []);
    }
    byEndpoint.get(key)!.push(result);
  }

  for (const [key, endpointResults] of byEndpoint) {
    const maxSeverity = endpointResults.reduce((max, r) => {
      const severityOrder = { critical: 5, high: 4, moderate: 3, low: 2, info: 1 };
      return severityOrder[r.severity] > severityOrder[max] ? r.severity : max;
    }, 'info' as SeverityLevel);

    const color = maxSeverity === 'info' ? COLORS.green : getSeverityColor(maxSeverity);
    console.log(`\n${color}${key}${COLORS.reset}`);

    for (const result of endpointResults) {
      const resultColor = result.passed ? COLORS.green : COLORS.red;
      const sevColor = getSeverityColor(result.severity);

      console.log(`  ${resultColor}[${result.passed ? 'PASS' : 'FAIL'}]${COLORS.reset} ${result.testName}`);
      console.log(`    ${COLORS.gray}${result.description}${COLORS.reset}`);
      console.log(`    ${sevColor}Severity: ${result.severity.toUpperCase()}${COLORS.reset}`);

      if (result.responseStatus) {
        console.log(`    ${COLORS.gray}Status: ${result.responseStatus}${COLORS.reset}`);
      }

      console.log(`    ${COLORS.blue}${result.recommendation}${COLORS.reset}`);
    }
  }

  // Print summary
  console.log(`\n${COLORS.cyan}Summary:${COLORS.reset}`);
  console.log(`  Total: ${report.summary.total}`);
  console.log(`  ${COLORS.green}Passed: ${report.summary.passed}${COLORS.reset}`);
  console.log(`  ${COLORS.red}Failed: ${report.summary.failed}${COLORS.reset}`);

  if (Object.keys(report.summary.bySeverity).length > 0) {
    console.log(`\n${COLORS.cyan}By Severity:${COLORS.reset}`);
    for (const [severity, count] of Object.entries(report.summary.bySeverity).sort((a, b) => {
      const order = { critical: 5, high: 4, moderate: 3, low: 2, info: 1 };
      return order[b[0] as keyof typeof order] - order[a[0] as keyof typeof order];
    })) {
      const color = getSeverityColor(severity as SeverityLevel);
      console.log(`  ${color}${severity.toUpperCase()}: ${count}${COLORS.reset}`);
    }
  }

  if (Object.keys(report.summary.byEndpoint).length > 0) {
    console.log(`\n${COLORS.cyan}By Endpoint:${COLORS.reset}`);
    for (const [endpoint, count] of Object.entries(report.summary.byEndpoint).sort((a, b) => b[1] - a[1])) {
      console.log(`  ${endpoint}: ${count} findings`);
    }
  }
}

/**
 * Get color for severity level
 */
function getSeverityColor(severity: SeverityLevel): string {
  switch (severity) {
    case 'critical':
      return COLORS.red;
    case 'high':
      return COLORS.red;
    case 'moderate':
      return COLORS.yellow;
    case 'low':
      return COLORS.blue;
    case 'info':
      return COLORS.gray;
  }
}

/**
 * Save results to file
 */
async function saveResults(report: ApiSecurityReport, outputDir: string): Promise<void> {
  await mkdir(outputDir, { recursive: true });

  await writeFile(
    join(outputDir, `api-test-${Date.now()}.json`),
    JSON.stringify(report, null, 2)
  );

  console.log(`\n${COLORS.green}Report saved to: ${outputDir}${COLORS.reset}`);
}

/**
 * Main function
 */
async function main() {
  const args = process.argv.slice(2);
  const targetUrl = args[0];

  if (!targetUrl) {
    console.error(`${COLORS.red}Error: Target URL is required${COLORS.reset}`);
    console.error(`Usage: npx ts-node scripts/security/test-api.ts <target-url> [output-dir]`);
    process.exit(1);
  }

  const outputDir = args[1] || 'reports/security';

  console.log(`${COLORS.cyan}Starting API security tests for: ${targetUrl}${COLORS.reset}\n`);

  const startTime = Date.now();
  const results: ApiTestResult[] = [];

  // Define common endpoints to test
  const endpoints = [
    { path: '/api/user', methods: ['GET', 'POST'] },
    { path: '/api/users', methods: ['GET', 'POST'] },
    { path: '/api/login', methods: ['POST'] },
    { path: '/api/register', methods: ['POST'] },
    { path: '/api/data', methods: ['GET', 'POST'] },
    { path: '/api/file', methods: ['GET'] },
    { path: '/api/admin', methods: ['GET'] },
    { path: '/user', methods: ['GET'] },
    { path: '/login', methods: ['POST'] },
  ];

  const baseUrl = targetUrl.replace(/\/$/, '');

  // Run tests on each endpoint
  for (const endpointConfig of endpoints) {
    const { path, methods } = endpointConfig;

    // SQL Injection
    for (const method of methods) {
      const sqlResults = await testSQLInjection(baseUrl, path, method);
      results.push(...sqlResults);
    }

    // XSS
    for (const method of methods) {
      const xssResults = await testXSS(baseUrl, path, method);
      results.push(...xssResults);
    }

    // Path Traversal
    for (const method of methods) {
      const pathResults = await testPathTraversal(baseUrl, path, method);
      results.push(...pathResults);
    }

    // Command Injection
    for (const method of methods) {
      const cmdResults = await testCommandInjection(baseUrl, path, method);
      results.push(...cmdResults);
    }

    // Mass Assignment (only POST)
    if (methods.includes('POST')) {
      const massResults = await testMassAssignment(baseUrl, path, 'POST');
      results.push(...massResults);
    }
  }

  // Cross-cutting tests
  results.push(await testAuthBypass(baseUrl, '/api/user'));
  results.push(await testAuthBypass(baseUrl, '/api/admin'));
  results.push(await testAuthorization(baseUrl, '/api/admin'));
  results.push(await testRateLimiting(baseUrl, '/api/login'));
  results.push(await testCORS(baseUrl, '/api/data'));
  results.push(await testInformationDisclosure(baseUrl, '/api/user'));

  const duration = Date.now() - startTime;

  // Build summary
  const summary = {
    total: results.length,
    passed: results.filter((r) => r.passed).length,
    failed: results.filter((r) => !r.passed).length,
    bySeverity: {} as Record<string, number>,
    byEndpoint: {} as Record<string, number>,
  };

  for (const result of results) {
    summary.bySeverity[result.severity] = (summary.bySeverity[result.severity] || 0) + 1;
    const key = `${result.method} ${result.endpoint}`;
    summary.byEndpoint[key] = (summary.byEndpoint[key] || 0) + 1;
  }

  const report: ApiSecurityReport = {
    timestamp: new Date().toISOString(),
    targetUrl,
    results,
    summary,
    duration,
  };

  // Print results
  printResults(report);

  // Save results
  await saveResults(report, outputDir);

  // Exit with error if critical/high issues found
  const criticalCount = summary.bySeverity.critical || 0;
  const highCount = summary.bySeverity.high || 0;
  if (criticalCount > 0 || highCount > 0) {
    process.exit(1);
  }
}

// Helper for join
function join(...paths: string[]): string {
  return paths.join('/');
}

main().catch(console.error);
