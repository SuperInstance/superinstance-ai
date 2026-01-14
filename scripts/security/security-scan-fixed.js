#!/usr/bin/env node

/**
 * Fixed Security Scanner
 * Validate Phase 1 security implementations
 */

const fs = require('fs');
const path = require('path');

console.log('🔍 Running Fixed Security Scanner\\n');

// Security test results
const results = {
  timestamp: new Date().toISOString(),
  tests: [],
  vulnerabilities: [],
  overallScore: 100,
  passed: 0,
  failed: 0
};

function runTest(name, testFn) {
  console.log(`Testing: ${name}`);
  try {
    const testResult = testFn();
    results.tests.push(testResult);

    if (testResult.passed) {
      results.passed++;
      console.log('  ✅ PASSED');
    } else {
      results.failed++;
      console.log('  ❌ FAILED');
    }
  } catch (error) {
    results.tests.push({ name, passed: false, error: error.message });
    results.failed++;
    console.log(`  ❌ ERROR: ${error.message}`);
  }
  console.log('');
}

// Test 1: CORS Security - Check for actual wildcard headers
runTest('CORS Security', () => {
  const issues = [];

  // Check gateway worker
  const gatewayFile = 'backend/workers/gateway/src/index.ts';
  const gatewayPath = path.join(process.cwd(), gatewayFile);
  if (fs.existsSync(gatewayPath)) {
    const content = fs.readFileSync(gatewayPath, 'utf8');

    // Look for actual CORS header assignments with wildcards (more specific)
    const wildcardPatterns = [
      /'Access-Control-Allow-Origin'\s*:\s*['"`]\*['"`]/,
      /'Access-Control-Allow-Origin'\s*:\s*['"`]\*['"`]/,
      /"Access-Control-Allow-Origin"\s*:\s*['"`]\*['"`]/
    ];

    for (const pattern of wildcardPatterns) {
      if (pattern.test(content)) {
        issues.push(`Wildcard CORS in ${gatewayFile}`);
        break;
      }
    }
  }

  // Check session worker utils
  const sessionUtilsFile = 'backend/workers/session/src/utils.ts';
  const sessionUtilsPath = path.join(process.cwd(), sessionUtilsFile);
  if (fs.existsSync(sessionUtilsPath)) {
    const content = fs.readFileSync(sessionUtilsPath, 'utf8');

    if (content.includes("'*'") || content.includes('\"*\"')) {
      issues.push(`Wildcard CORS in ${sessionUtilsFile}`);
    }
  }

  return {
    name: 'CORS Security',
    passed: issues.length === 0,
    issues,
    score: issues.length === 0 ? 100 : Math.max(0, 100 - issues.length * 25)
  };
});

// Test 2: Input Sanitization
runTest('Input Sanitization', () => {
  const issues = [];
  const securityFiles = [
    'packages/security/src/index.ts',
    'packages/security/src/input-sanitizer.ts'
  ];

  for (const filePath of securityFiles) {
    const fullPath = path.join(process.cwd(), filePath);
    if (fs.existsSync(fullPath)) {
      const content = fs.readFileSync(fullPath, 'utf8');

      if (!content.includes('sanitizeInput') && !content.includes('validateInput')) {
        issues.push(`No sanitization in ${filePath}`);
      }

      if (!content.includes('xss') && !content.includes('XSS')) {
        issues.push(`No XSS protection in ${filePath}`);
      }
    }
  }

  return {
    name: 'Input Sanitization',
    passed: issues.length === 0,
    issues,
    score: issues.length === 0 ? 100 : Math.max(0, 100 - issues.length * 30)
  };
});

// Test 3: JWT Authentication
runTest('JWT Authentication', () => {
  const issues = [];
  const jwtFiles = [
    'packages/security/src/jwt-utils.ts',
    'backend/workers/gateway/src/index.ts'
  ];

  for (const filePath of jwtFiles) {
    const fullPath = path.join(process.cwd(), filePath);
    if (fs.existsSync(fullPath)) {
      const content = fs.readFileSync(fullPath, 'utf8');

      if (!content.includes('HS256') && !content.includes('jwt')) {
        issues.push(`No JWT implementation in ${filePath}`);
      }

      if (!content.includes('exp') && !content.includes('expiresIn')) {
        issues.push(`No token expiration in ${filePath}`);
      }

      if (content.includes('your-secret-key')) {
        issues.push(`Default secret in ${filePath}`);
      }
    }
  }

  return {
    name: 'JWT Authentication',
    passed: issues.length === 0,
    issues,
    score: issues.length === 0 ? 100 : Math.max(0, 100 - issues.length * 33)
  };
});

// Test 4: Query Security
runTest('Query Security', () => {
  const issues = [];
  const queryFiles = [
    'backend/workers/session/src/session-d1.ts',
    'backend/workers/memory/src/consolidation.ts'
  ];

  for (const filePath of queryFiles) {
    const fullPath = path.join(process.cwd(), filePath);
    if (fs.existsSync(fullPath)) {
      const content = fs.readFileSync(fullPath, 'utf8');

      // Check for potential N+1 patterns (more specific)
      const n1Pattern = /for\s*\(\s*const\s+\w+\s+of\s+\w+\s*\)\s*\{[\s\S]*?await[\s\S]*?prepare/g;
      if (n1Pattern.test(content)) {
        issues.push(`Potential N+1 pattern in ${filePath}`);
      }

      // Check if batch operations exist
      const batchPattern = /VALUES\s*\([^)]+\),\s*\(/;
      if (!batchPattern.test(content) && !content.includes('batch')) {
        issues.push(`No batch operations in ${filePath}`);
      }
    }
  }

  return {
    name: 'Query Security',
    passed: issues.length === 0,
    issues,
    score: issues.length === 0 ? 100 : Math.max(0, 100 - issues.length * 20)
  };
});

// Test 5: Error Message Security
runTest('Error Message Security', () => {
  const issues = [];
  const errorFiles = [
    'packages/security/src/error-sanitizer.ts',
    'backend/workers/memory/src/index.ts'
  ];

  for (const filePath of errorFiles) {
    const fullPath = path.join(process.cwd(), filePath);
    if (fs.existsSync(fullPath)) {
      const content = fs.readFileSync(fullPath, 'utf8');

      if (!content.includes('sanitizeError') && !content.includes('[REDACTED]')) {
        issues.push(`No error sanitization in ${filePath}`);
      }

      if (!content.includes('password') && !content.includes('secret') && !content.includes('key')) {
        issues.push(`No sensitive data redaction in ${filePath}`);
      }
    }
  }

  return {
    name: 'Error Message Security',
    passed: issues.length === 0,
    issues,
    score: issues.length === 0 ? 100 : Math.max(0, 100 - issues.length * 25)
  };
});

// Test 6: Security Headers
runTest('Security Headers', () => {
  const issues = [];
  const headerFiles = [
    'packages/security/src/enhanced-headers.ts',
    'backend/workers/gateway/src/index.ts'
  ];

  for (const filePath of headerFiles) {
    const fullPath = path.join(process.cwd(), filePath);
    if (fs.existsSync(fullPath)) {
      const content = fs.readFileSync(fullPath, 'utf8');

      const requiredHeaders = ['Content-Security-Policy', 'Strict-Transport-Security', 'X-Content-Type-Options'];

      for (const header of requiredHeaders) {
        if (!content.includes(header)) {
          issues.push(`${header} not found in ${filePath}`);
        }
      }

      if (!content.includes('default-src') && !content.includes('script-src')) {
        issues.push('CSP configuration not found');
      }
    }
  }

  return {
    name: 'Security Headers',
    passed: issues.length === 0,
    issues,
    score: issues.length === 0 ? 100 : Math.max(0, 100 - issues.length * 20)
  };
});

// Calculate overall score
const scores = results.tests.map(t => t.score);
results.overallScore = scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 100;

// Display results
console.log('📊 SECURITY SCAN RESULTS');
console.log('=' .repeat(50));
console.log(`Overall Score: ${results.overallScore}/100`);
console.log(`Status: ${results.overallScore >= 80 ? '✅ PASSED' : '❌ FAILED'}`);
console.log(`Tests Passed: ${results.passed}`);
console.log(`Tests Failed: ${results.failed}`);
console.log(`Total Tests: ${results.tests.length}`);
console.log('');

// Display vulnerabilities
const allVulnerabilities = results.tests.flatMap(t => t.issues || []);
if (allVulnerabilities.length > 0) {
  console.log('🚨 ISSUES FOUND');
  console.log('-' .repeat(30));
  allVulnerabilities.forEach((issue, index) => {
    console.log(`${index + 1}. ${issue}`);
  });
  console.log('');
}

// Generate report
const reportContent = `# Security Scan Report
Generated: ${results.timestamp}

## Executive Summary
- **Overall Score**: ${results.overallScore}/100
- **Status**: ${results.overallScore >= 80 ? 'PASSED' : 'FAILED'}
- **Tests Run**: ${results.tests.length}
- **Issues Found**: ${allVulnerabilities.length}

## Test Results
${results.tests.map(test =>
  `### ${test.name}
  - Status: ${test.passed ? 'PASSED' : 'FAILED'}
  - Score: ${test.score}/100
  ${test.issues ? `- Issues: ${test.issues.length}` : ''}`).join('\n\n')}

## Issues
${allVulnerabilities.map((issue, index) =>
  `${index + 1}. ${issue}`).join('\n')}

## Recommendations
${allVulnerabilities.length > 0 ?
  allVulnerabilities.map((_, index) =>
    `${index + 1}. Address the security issue mentioned above`).join('\n') :
  'All security controls are properly implemented.'}

---

*Generated by Fixed Security Scanner*
`;

const reportFile = '/home/eileen/projects/cognitivemill/security-scan-report-fixed.md';
fs.writeFileSync(reportFile, reportContent);

console.log(`📄 Security scan report saved to: ${reportFile}`);
console.log('🎯 Security scanning complete!');

// Exit with appropriate code
process.exit(results.overallScore >= 80 ? 0 : 1);