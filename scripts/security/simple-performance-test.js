#!/usr/bin/env node

/**
 * Simple Performance Validation Test
 * Quick performance validation for security testing
 */

const https = require('https');
const http = require('http');
const fs = require('fs');

console.log('⚡ Running Simple Performance Validation Testing\n');

// Performance test results
const results = {
  timestamp: new Date().toISOString(),
  tests: [],
  performance: {},
  overallScore: 100,
  passed: 0,
  failed: 0
};

// Simple HTTP client
async function makeRequest(url, options = {}) {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(url);
    const client = urlObj.protocol === 'https:' ? https : http;

    const req = client.request({
      hostname: urlObj.hostname,
      port: urlObj.port || (urlObj.protocol === 'https:' ? 443 : 80),
      path: urlObj.pathname,
      method: options.method || 'GET',
      headers: options.headers || {},
      timeout: 5000
    }, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          body: data,
          duration: responseTime
        });
      });
    });

    const startTime = Date.now();
    let responseTime;

    req.on('response', () => {
      responseTime = Date.now() - startTime;
    });

    req.on('error', (error) => {
      reject(error);
    });

    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Request timeout'));
    });

    if (options.body) {
      req.write(options.body);
    }

    req.end();
  });
}

// Test individual endpoints
async function testEndpoints() {
  console.log('🎯 Testing Endpoints...\n');

  const endpoints = [
    { url: 'http://localhost:8787/health', name: 'Health Check' },
    { url: 'http://localhost:8787/ready', name: 'Readiness Check' },
    { url: 'http://localhost:8787/api/info', name: 'API Info' }
  ];

  for (const endpoint of endpoints) {
    console.log(`Testing: ${endpoint.name}`);

    try {
      const startTime = Date.now();
      const response = await makeRequest(endpoint.url);
      const responseTime = Date.now() - startTime;

      const passed = response.statusCode === 200 && responseTime < 1000;

      results.tests.push({
        endpoint: endpoint.name,
        statusCode: response.statusCode,
        responseTime,
        passed
      });

      if (passed) {
        results.passed++;
        console.log(`  ✅ PASSED - ${responseTime}ms`);
      } else {
        results.failed++;
        console.log(`  ❌ FAILED - Status: ${response.statusCode}, Time: ${responseTime}ms`);
      }

      console.log('');

    } catch (error) {
      results.tests.push({
        endpoint: endpoint.name,
        error: error.message,
        passed: false
      });
      results.failed++;
      console.log(`  ❌ ERROR: ${error.message}\n`);
    }
  }
}

// Test concurrent requests
async function testConcurrency() {
  console.log('🔥 Testing Concurrent Requests...\n');

  const concurrency = 20;
  const requests = [];
  let successful = 0;
  let totalResponseTime = 0;

  for (let i = 0; i < concurrency; i++) {
    const startTime = Date.now();
    requests.push(
      makeRequest('http://localhost:8787/api/info')
        .then((response) => {
          successful++;
          totalResponseTime += Date.now() - startTime;
          return response;
        })
        .catch(() => {
          // Count as failure
        })
    );
  }

  try {
    await Promise.all(requests);

    const avgResponseTime = successful > 0 ? totalResponseTime / successful : 0;
    const successRate = successful / concurrency * 100;

    const concurrencyScore = calculateConcurrencyScore(successRate, avgResponseTime);

    results.performance.concurrency = {
      concurrency,
      successful,
      successRate,
      avgResponseTime,
      score: concurrencyScore
    };

    if (concurrencyScore >= 70) {
      results.passed++;
      console.log(`  ✅ PASSED - Score: ${concurrencyScore}/100`);
      console.log(`     Success Rate: ${successRate.toFixed(2)}%`);
      console.log(`     Avg Response: ${avgResponseTime.toFixed(2)}ms`);
    } else {
      results.failed++;
      console.log(`  ❌ FAILED - Score: ${concurrencyScore}/100`);
      console.log(`     Success Rate: ${successRate.toFixed(2)}%`);
      console.log(`     Avg Response: ${avgResponseTime.toFixed(2)}ms`);
    }

  } catch (error) {
    results.performance.concurrency = { error: error.message };
    results.failed++;
    console.log(`  ❌ ERROR: ${error.message}`);
  }

  console.log('');
}

// Calculate concurrency score
function calculateConcurrencyScore(successRate, avgResponseTime) {
  let score = 100;

  // Success rate score (60% weight)
  score -= (100 - successRate) * 0.6;

  // Response time score (40% weight)
  if (avgResponseTime > 1000) {
    score -= (avgResponseTime - 1000) * 0.1;
  }

  return Math.round(Math.max(0, score));
}

// Run security headers check
async function checkSecurityHeaders() {
  console.log('🔒 Checking Security Headers...\n');

  try {
    const response = await makeRequest('http://localhost:8787/health');
    const headers = response.headers;

    const requiredHeaders = [
      'Content-Security-Policy',
      'Strict-Transport-Security',
      'X-Content-Type-Options'
    ];

    const missingHeaders = requiredHeaders.filter(header => !headers[header]);

    results.performance.securityHeaders = {
      headers: headers,
      missingHeaders,
      passed: missingHeaders.length === 0
    };

    if (missingHeaders.length === 0) {
      results.passed++;
      console.log('  ✅ PASSED - All security headers present');
    } else {
      results.failed++;
      console.log(`  ❌ FAILED - Missing headers: ${missingHeaders.join(', ')}`);
    }

  } catch (error) {
    results.performance.securityHeaders = { error: error.message };
    results.failed++;
    console.log(`  ❌ ERROR: ${error.message}`);
  }

  console.log('');
}

// Calculate final score
function calculateFinalScore() {
  const totalTests = results.tests.length + (results.performance.concurrency ? 1 : 0) + (results.performance.securityHeaders ? 1 : 0);
  const totalPassed = results.passed;

  return Math.round((totalPassed / totalTests) * 100);
}

// Main execution
async function main() {
  try {
    // Run all tests
    await testEndpoints();
    await testConcurrency();
    await checkSecurityHeaders();

    // Calculate final score
    results.overallScore = calculateFinalScore();

    // Display final results
    console.log('📊 PERFORMANCE VALIDATION RESULTS');
    console.log('=' .repeat(50));
    console.log(`Overall Score: ${results.overallScore}/100`);
    console.log(`Status: ${results.overallScore >= 80 ? '✅ PASSED' : '❌ FAILED'}`);
    console.log(`Tests Passed: ${results.passed}`);
    console.log(`Tests Failed: ${results.failed}`);
    console.log(`Total Tests: ${results.tests.length + 2}`);
    console.log('');

    // Generate report
    const reportContent = `# Performance Validation Report
Generated: ${results.timestamp}

## Executive Summary
- **Overall Score**: ${results.overallScore}/100
- **Status**: ${results.overallScore >= 80 ? 'PASSED' : 'FAILED'}
- **Total Tests**: ${results.tests.length + 2}

## Endpoint Tests

${results.tests.map((test, index) =>
  `### ${index + 1}. ${test.endpoint}
   - **Status**: ${test.passed ? 'PASSED' : 'FAILED'}
   - **Status Code**: ${test.statusCode}
   - **Response Time**: ${test.responseTime}ms`).join('\\n\\n')}

## Concurrency Test

### Concurrent Requests (20 simultaneous)
   - **Status**: ${results.performance.concurrency?.score >= 70 ? 'PASSED' : 'FAILED'}
   - **Score**: ${results.performance.concurrency?.score || 0}/100
   - **Success Rate**: ${results.performance.concurrency?.successRate.toFixed(2) || 0}%
   - **Avg Response Time**: ${results.performance.concurrency?.avgResponseTime.toFixed(2) || 0}ms

## Security Headers Check

### Security Headers Validation
   - **Status**: ${results.performance.securityHeaders?.passed ? 'PASSED' : 'FAILED'}
   - **Missing Headers**: ${results.performance.securityHeaders?.missingHeaders.join(', ') || 'None'}

## Performance Criteria
- **Target Success Rate**: 100%
- **Target Response Time**: < 1000ms per request
- **Target Concurrent Performance**: 20+ concurrent requests with 80%+ success rate
- **Security Headers**: All required headers present

---

*Generated by Simple Performance Validation Script*
`;

    const reportFile = '/home/eileen/projects/cognitivemill/performance-test-report.md';
    fs.writeFileSync(reportFile, reportContent);

    console.log(`📄 Performance validation report saved to: ${reportFile}`);
    console.log('⚡ Performance validation complete!');

    // Exit with appropriate code
    process.exit(results.overallScore >= 80 ? 0 : 1);

  } catch (error) {
    console.error('Fatal error during performance testing:', error);
    process.exit(1);
  }
}

// Run the main function
main();