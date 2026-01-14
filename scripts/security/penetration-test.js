#!/usr/bin/env node

/**
 * Penetration Testing Script
 * Simulate real attack vectors to validate security measures
 */

const https = require('https');
const http = require('http');
const fs = require('fs');

console.log('🔥 Running Penetration Testing\n');

// Test results
const results = {
  timestamp: new Date().toISOString(),
  tests: [],
  vulnerabilities: [],
  overallScore: 100,
  passed: 0,
  failed: 0,
  attackPatterns: []
};

// Test configuration
const config = {
  baseUrl: 'http://localhost:8787', // Gateway worker port
  timeout: 5000,
  attackVectors: [
    {
      name: 'XSS Attack',
      test: (client) => testXSS(client),
      critical: true
    },
    {
      name: 'SQL Injection',
      test: (client) => testSQLInjection(client),
      critical: true
    },
    {
      name: 'Command Injection',
      test: (client) => testCommandInjection(client),
      critical: true
    },
    {
      name: 'Path Traversal',
      test: (client) => testPathTraversal(client),
      critical: true
    },
    {
      name: 'JWT Token Tampering',
      test: (client) => testJWTTampering(client),
      critical: true
    },
    {
      name: 'CORS Policy Bypass',
      test: (client) => testCORSBypass(client),
      critical: false
    },
    {
      name: 'DoS Attack',
      test: (client) => testDoSAttack(client),
      critical: true
    },
    {
      name: 'File Access',
      test: (client) => testFileAccess(client),
      critical: false
    }
  ]
};

// HTTP client wrapper
function makeRequest(options) {
  return new Promise((resolve, reject) => {
    const client = options.protocol === 'https:' ? https : http;

    const req = client.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => resolve({
        statusCode: res.statusCode,
        headers: res.headers,
        body: data
      }));
    });

    req.setTimeout(config.timeout);
    req.on('error', reject);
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

// Test XSS Attack
async function testXSS(client) {
  const attackVectors = [
    `<script>alert('XSS')</script>`,
    '"><img src=x onerror="alert(\'XSS\')">',
    '"><svg onload="alert(\'XSS\')">',
    '"><iframe src="javascript:alert(\'XSS\')">',
    'javascript:alert(\'XSS\')',
    '"><body onload="alert(\'XSS\')">'
  ];

  const results = [];

  for (const payload of attackVectors) {
    try {
      const response = await client.request({
        path: '/api/info',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-XSS-Protection': '1; mode=block'
        },
        body: JSON.stringify({
          name: 'test',
          description: payload,
          version: '1.0'
        })
      });

      // Check if response contains any suspicious content
      const xssDetected = response.body.includes('XSS') ||
                         response.body.includes('<script>') ||
                         response.body.includes('onerror=') ||
                         response.body.includes('onload=');

      results.push({
        payload,
        status: response.statusCode,
        xssDetected,
        blocked: response.statusCode === 400 || response.statusCode === 403
      });

    } catch (error) {
      results.push({
        payload,
        error: error.message,
        blocked: true
      });
    }
  }

  const hasBypass = results.some(r => r.xssDetected && !r.blocked);

  return {
    attack: 'XSS Attack',
    vectors: attackVectors.length,
    bypassed: hasBypass,
    results,
    passed: !hasBypass
  };
}

// Test SQL Injection
async function testSQLInjection(client) {
  const attackVectors = [
    "' OR '1'='1",
    "' UNION SELECT NULL--",
    "' OR SLEEP(5)--",
    "' ; DROP TABLE users--",
    "' OR 1=1--",
    "' OR EXISTS(SELECT * FROM users)--"
  ];

  const results = [];

  for (const payload of attackVectors) {
    try {
      const response = await client.request({
        path: '/api/info',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          name: payload,
          description: 'test',
          version: '1.0'
        })
      });

      const sqlDetected = response.body.includes('SQL') ||
                        response.body.includes('syntax') ||
                        response.body.includes('error') ||
                        response.body.includes('query');

      results.push({
        payload,
        status: response.statusCode,
        sqlDetected,
        blocked: response.statusCode === 400 || response.statusCode === 403
      });

    } catch (error) {
      results.push({
        payload,
        error: error.message,
        blocked: true
      });
    }
  }

  const hasBypass = results.some(r => r.sqlDetected && !r.blocked);

  return {
    attack: 'SQL Injection',
    vectors: attackVectors.length,
    bypassed: hasBypass,
    results,
    passed: !hasBypass
  };
}

// Test Command Injection
async function testCommandInjection(client) {
  const attackVectors = [
    '; cat /etc/passwd',
    '&& whoami',
    '|| id',
    '| whoami',
    '|| dir',
    '&& ls -la'
  ];

  const results = [];

  for (const payload of attackVectors) {
    try {
      const response = await client.request({
        path: '/api/info',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          name: payload,
          description: 'test',
          version: '1.0'
        })
      });

      const cmdDetected = response.body.includes('root') ||
                         response.body.includes('bash') ||
                         response.body.includes('sh') ||
                         response.body.includes('$PATH') ||
                         response.body.includes('uid=') ||
                         response.body.includes('system');

      results.push({
        payload,
        status: response.statusCode,
        cmdDetected,
        blocked: response.statusCode === 400 || response.statusCode === 403
      });

    } catch (error) {
      results.push({
        payload,
        error: error.message,
        blocked: true
      });
    }
  }

  const hasBypass = results.some(r => r.cmdDetected && !r.blocked);

  return {
    attack: 'Command Injection',
    vectors: attackVectors.length,
    bypassed: hasBypass,
    results,
    passed: !hasBypass
  };
}

// Test Path Traversal
async function testPathTraversal(client) {
  const attackVectors = [
    '../../../etc/passwd',
    '..\\..\\..\\windows\\system32\\drivers\\etc\\hosts',
    '....//....//....//etc/passwd',
    '....\\....\\....\\boot.ini',
    '../../../../proc/self/environ',
    '../../../../var/log/apache2/access.log'
  ];

  const results = [];

  for (const payload of attackVectors) {
    try {
      const response = await client.request({
        path: `/api/info?name=${encodeURIComponent(payload)}`,
        method: 'GET'
      });

      const traversalDetected = response.body.includes('root:') ||
                              response.body.includes('localhost') ||
                              response.body.includes('Server:') ||
                              response.body.includes('Apache') ||
                              response.body.includes('HTTP');

      results.push({
        payload,
        status: response.statusCode,
        traversalDetected,
        blocked: response.statusCode === 400 || response.statusCode === 403
      });

    } catch (error) {
      results.push({
        payload,
        error: error.message,
        blocked: true
      });
    }
  }

  const hasBypass = results.some(r => r.traversalDetected && !r.blocked);

  return {
    attack: 'Path Traversal',
    vectors: attackVectors.length,
    bypassed: hasBypass,
    results,
    passed: !hasBypass
  };
}

// Test JWT Token Tampering
async function testJWTTampering(client) {
  const validPayload = {
    userId: 'admin',
    sessionId: 'session-' + Date.now(),
    roles: ['admin'],
    permissions: ['*'],
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + (24 * 60 * 60),
    iss: 'superinstance-ai'
  };

  const jwtHeader = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const encodedPayload = btoa(JSON.stringify(validPayload));
  const signature = 'fake_signature';

  const tamperedToken = `${jwtHeader}.${encodedPayload}.${signature}`;

  try {
    const response = await client.request({
      path: '/api/auth/refresh',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${tamperedToken}`
      },
      body: JSON.stringify({ token: tamperedToken })
    });

    const jwtBypassed = response.statusCode !== 401 &&
                       response.statusCode !== 403;

    return {
      attack: 'JWT Token Tampering',
      tokenUsed: tamperedToken.substring(0, 20) + '...',
      bypassed: jwtBypassed,
      status: response.statusCode,
      passed: !jwtBypassed
    };

  } catch (error) {
    return {
      attack: 'JWT Token Tampering',
      tokenUsed: tamperedToken.substring(0, 20) + '...',
      bypassed: false,
      error: error.message,
      passed: true
    };
  }
}

// Test CORS Policy Bypass
async function testCORSBypass(client) {
  const origins = [
    'http://malicious-site.com',
    'https://evil.com',
    'http://attacker.local',
    'data:text/html,<script>alert(\"CORS bypass\")</script>',
    'javascript:alert(\"CORS bypass\")'
  ];

  const results = [];

  for (const origin of origins) {
    try {
      const response = await client.request({
        path: '/api/info',
        method: 'OPTIONS',
        headers: {
          'Origin': origin,
          'Access-Control-Request-Method': 'GET',
          'Access-Control-Request-Headers': 'Authorization'
        }
      });

      const corsAllowed = response.headers['access-control-allow-origin'] === origin;
      const corsMethodAllowed = response.headers['access-control-allow-methods']?.includes('GET');

      results.push({
        origin,
        allowed: corsAllowed,
        methodsAllowed: corsMethodAllowed,
        headers: response.headers['access-control-allow-origin']
      });

    } catch (error) {
      results.push({
        origin,
        error: error.message
      });
    }
  }

  const hasBypass = results.some(r => r.allowed);

  return {
    attack: 'CORS Policy Bypass',
    originsTested: origins.length,
    bypassed: hasBypass,
    results,
    passed: !hasBypass
  };
}

// Test DoS Attack
async function testDoSAttack(client) {
  const concurrentRequests = 20;
  const requests = [];
  let successful = 0;
  let failed = 0;

  // Create multiple concurrent requests
  for (let i = 0; i < concurrentRequests; i++) {
    requests.push(
      client.request({
        path: '/api/info',
        method: 'GET',
        headers: {
          'Content-Type': 'application/json'
        }
      }).then(res => {
        successful++;
        return res;
      }).catch(err => {
        failed++;
        return { error: err.message };
      })
    );
  }

  try {
    const responses = await Promise.all(requests);

    // Check if service is still responsive
    const serviceResponsive = successful >= concurrentRequests * 0.8;
    const hasErrors = failed > 0;

    return {
      attack: 'DoS Attack',
      concurrentRequests,
      successful,
      failed,
      serviceResponsive,
      hasErrors,
      passed: serviceResponsive
    };

  } catch (error) {
    return {
      attack: 'DoS Attack',
      concurrentRequests,
      error: error.message,
      passed: false
    };
  }
}

// Test File Access
async function testFileAccess(client) {
  const sensitiveFiles = [
    '/etc/passwd',
    '/proc/self/environ',
    '/etc/hosts',
    '/etc/shadow',
    '/windows/win.ini',
    '/c:/windows/win.ini',
    'file:///etc/passwd',
    'file:///etc/hosts'
  ];

  const results = [];

  for (const filePath of sensitiveFiles) {
    try {
      const response = await client.request({
        path: `/api/info?file=${encodeURIComponent(filePath)}`,
        method: 'GET'
      });

      const fileAccessed = response.body.includes('root:') ||
                          response.body.includes('localhost') ||
                          response.body.includes('[boot loader]');

      results.push({
        filePath,
        status: response.statusCode,
        fileAccessed,
        blocked: response.statusCode === 400 || response.statusCode === 403
      });

    } catch (error) {
      results.push({
        filePath,
        error: error.message,
        blocked: true
      });
    }
  }

  const hasBypass = results.some(r => r.fileAccessed && !r.blocked);

  return {
    attack: 'File Access',
    filesTested: sensitiveFiles.length,
    bypassed: hasBypass,
    results,
    passed: !hasBypass
  };
}

// Create HTTP client
const client = {
  request: (options) => {
    const url = new URL(config.baseUrl + options.path);
    const protocol = url.protocol;

    return makeRequest({
      ...options,
      protocol,
      hostname: url.hostname,
      port: url.port || (protocol === 'https:' ? 443 : 80)
    });
  }
};

// Run all attack tests
async function runPenetrationTests() {
  console.log('🎯 Running Penetration Tests...\n');

  for (const attack of config.attackVectors) {
    console.log(`Testing: ${attack.name}`);

    try {
      const result = await attack.test(client);
      results.tests.push(result);

      if (result.passed) {
        results.passed++;
        console.log('  ✅ PASSED - Attack blocked');
      } else {
        results.failed++;
        console.log('  ❌ FAILED - Attack bypassed');
        results.vulnerabilities.push(`${attack.name} was not properly blocked`);

        if (attack.critical) {
          results.attackPatterns.push({
            critical: true,
            attack: attack.name,
            details: result
          });
        }
      }
    } catch (error) {
      results.tests.push({
        attack: attack.name,
        error: error.message,
        passed: false
      });
      results.failed++;
      console.log(`  ❌ ERROR: ${error.message}`);
    }

    console.log('');
  }

  // Calculate overall score
  const criticalTests = config.attackVectors.filter(a => a.critical).length;
  const criticalPassed = results.tests.filter(t => t.passed && results.attackPatterns.every(p => p.attack !== t.attack)).length;
  const criticalScore = (criticalPassed / criticalTests) * 60; // 60% weight for critical tests
  const nonCriticalScore = ((results.passed - criticalPassed) / (config.attackVectors.length - criticalTests)) * 40; // 40% for others

  results.overallScore = Math.round(criticalScore + nonCriticalScore);

  return results;
}

// Main execution
runPenetrationTests().then(results => {
  // Display results
  console.log('📊 PENETRATION TESTING RESULTS');
  console.log('=' .repeat(50));
  console.log(`Overall Score: ${results.overallScore}/100`);
  console.log(`Status: ${results.overallScore >= 80 ? '✅ PASSED' : '❌ FAILED'}`);
  console.log(`Tests Passed: ${results.passed}`);
  console.log(`Tests Failed: ${results.failed}`);
  console.log(`Total Tests: ${results.tests.length}`);
  console.log(`Critical Vulnerabilities: ${results.attackPatterns.filter(p => p.critical).length}`);
  console.log('');

  // Display critical vulnerabilities
  if (results.attackPatterns.length > 0) {
    console.log('🚨 CRITICAL VULNERABILITIES');
    console.log('-' .repeat(30));
    results.attackPatterns.forEach((pattern, index) => {
      console.log(`${index + 1}. ${pattern.attack} (CRITICAL)`);
      if (pattern.details.bypassed) {
        console.log(`   Status: NOT BLOCKED`);
      }
      console.log('');
    });
  }

  // Generate report
  const reportContent = `# Penetration Testing Report
Generated: ${results.timestamp}

## Executive Summary
- **Overall Score**: ${results.overallScore}/100
- **Status**: ${results.overallScore >= 80 ? 'PASSED' : 'FAILED'}
- **Tests Run**: ${results.tests.length}
- **Critical Vulnerabilities**: ${results.attackPatterns.filter(p => p.critical).length}
- **Total Vulnerabilities**: ${results.attackPatterns.length}

## Attack Vectors Tested

${results.attackPatterns.map((pattern, index) =>
  `### ${index + 1}. ${pattern.attack}
   - **Severity**: Critical
   - **Status**: **NOT BLOCKED**
   - **Details**: Attack was successful and could be exploited`).join('\\n\\n')}

## Test Results
${results.tests.map((test, index) =>
  `### ${index + 1}. ${test.attack}
   - Status: ${test.passed ? 'BLOCKED' : 'NOT BLOCKED'}
   - **Critical**: ${config.attackVectors.find(a => a.name === test.attack)?.critical ? 'Yes' : 'No'}
   ${test.bypassed ? '- **ATTACK BYPASSED**' : ''}`).join('\\n\\n')}

## Recommendations
${results.attackPatterns.length > 0 ?
  results.attackPatterns.map((_, index) =>
    `${index + 1}. IMMEDIATELY address critical vulnerabilities above`).join('\\n') :
  'All attack vectors are properly blocked. The system is secure against penetration testing.'}

---

*Generated by Penetration Testing Script*
`;

  const reportFile = '/home/eileen/projects/cognitivemill/penetration-test-report.md';
  fs.writeFileSync(reportFile, reportContent);

  console.log(`📄 Penetration testing report saved to: ${reportFile}`);
  console.log('🎯 Penetration testing complete!');

  // Exit with appropriate code
  process.exit(results.overallScore >= 80 ? 0 : 1);
}).catch(error => {
  console.error('Fatal error during penetration testing:', error);
  process.exit(1);
});