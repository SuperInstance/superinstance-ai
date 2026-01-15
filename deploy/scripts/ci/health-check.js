#!/usr/bin/env node

/**
 * SuperInstance.AI - Health Check Script
 * Comprehensive health check for production deployment
 */

const https = require('https');
const { URL } = require('url');
const fs = require('fs');
const path = require('path');

// Configuration
const config = {
  productionUrl: process.env.PRODUCTION_URL || 'https://api.studylog.ai',
  authToken: process.env.AUTH_TOKEN || process.env.PRODUCTION_AUTH_TOKEN,
  timeout: 5000, // 5 seconds timeout
  retries: 3,
  checks: {
    gateway: {
      path: '/api/health',
      expectedStatus: 200,
      expectedBody: 'OK'
    },
    session: {
      path: '/api/session/health',
      expectedStatus: 200,
      expectedBody: '{"status":"ok"}'
    },
    memory: {
      path: '/api/memory/health',
      expectedStatus: 200,
      expectedBody: '{"status":"ok","version":"1.0.0"}'
    },
    escalation: {
      path: '/api/escalate/health',
      expectedStatus: 200,
      expectedBody: '{"status":"ok"}'
    },
    multiModel: {
      path: '/api/ai/health',
      expectedStatus: 200,
      expectedBody: '{"status":"ok","models":[]}'
    },
    training: {
      path: '/api/training/health',
      expectedStatus: 200,
      expectedBody: '{"status":"ok"}'
    },
    mcp: {
      path: '/api/mcp/health',
      expectedStatus: 200,
      expectedBody: '{"status":"ok"}'
    },
    godot: {
      path: '/api/godot/health',
      expectedStatus: 200,
      expectedBody: '{"status":"ok"}'
    },
    bazaar: {
      path: '/api/bazaar/health',
      expectedStatus: 200,
      expectedBody: '{"status":"ok"}'
    },
    scheduler: {
      path: '/api/scheduler/health',
      expectedStatus: 200,
      expectedBody: '{"status":"ok"}'
    },
    batch: {
      path: '/api/batch/health',
      expectedStatus: 200,
      expectedBody: '{"status":"ok"}'
    },
    gpu: {
      path: '/api/gpu/health',
      expectedStatus: 200,
      expectedBody: '{"status":"ok"}'
    }
  }
};

// Results storage
let results = {
  timestamp: new Date().toISOString(),
  environment: process.env.ENVIRONMENT || 'production',
  checks: {},
  summary: {
    total: 0,
    passed: 0,
    failed: 0,
    degraded: 0
  }
};

// Utility functions
function makeRequest(url, options) {
  return new Promise((resolve, reject) => {
    const req = https.request(url, options, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          body: data
        });
      });
    });

    req.on('error', (error) => {
      reject(error);
    });

    req.setTimeout(config.timeout, () => {
      req.destroy();
      reject(new Error(`Request timed out after ${config.timeout}ms`));
    });

    if (options.body) {
      req.write(options.body);
    }
    req.end();
  });
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function retryRequest(url, options, retries) {
  let lastError;

  for (let i = 0; i < retries; i++) {
    try {
      const result = await makeRequest(url, options);
      return result;
    } catch (error) {
      lastError = error;
      if (i < retries - 1) {
        await sleep(1000 * (i + 1)); // Exponential backoff
      }
    }
  }

  throw lastError;
}

async function checkService(serviceName, checkConfig) {
  const url = new URL(config.productionUrl + checkConfig.path);

  const options = {
    method: 'GET',
    headers: {
      'User-Agent': 'SuperInstance-HealthCheck/1.0',
      'Accept': 'application/json',
      'Authorization': `Bearer ${config.authToken}`
    }
  };

  try {
    const response = await retryRequest(url, options, config.retries);

    // Validate response
    const expectedStatus = checkConfig.expectedStatus || 200;
    const expectedBody = checkConfig.expectedBody || '';

    const statusValid = response.statusCode === expectedStatus;
    const bodyValid = !expectedBody || response.body.includes(expectedBody);

    const result = {
      service: serviceName,
      status: 'success',
      statusCode: response.statusCode,
      responseTime: Date.now() - (new Date()).getTime(), // Simplified
      responseHeaders: response.headers,
      responseBody: response.body,
      statusValid,
      bodyValid,
      error: null
    };

    if (!statusValid || !bodyValid) {
      result.status = 'degraded';
      result.error = `Status: ${statusValid ? 'OK' : 'FAIL'}, Body: ${bodyValid ? 'OK' : 'FAIL'}`;
    }

    return result;

  } catch (error) {
    return {
      service: serviceName,
      status: 'failed',
      statusCode: null,
      responseTime: null,
      responseHeaders: {},
      responseBody: '',
      statusValid: false,
      bodyValid: false,
      error: error.message
    };
  }
}

async function runHealthChecks() {
  const checkNames = Object.keys(config.checks);

  console.log(`Starting health checks for ${checkNames.length} services...`);
  console.log(`Target URL: ${config.productionUrl}`);
  console.log(`Environment: ${results.environment}`);
  console.log('');

  // Run checks in parallel
  const checkPromises = checkNames.map(async (serviceName) => {
    const checkConfig = config.checks[serviceName];
    console.log(`Checking ${serviceName}...`);

    const result = await checkService(serviceName, checkConfig);
    results.checks[serviceName] = result;

    // Update summary
    results.summary.total++;
    if (result.status === 'success') {
      results.summary.passed++;
    } else if (result.status === 'degraded') {
      results.summary.degraded++;
    } else {
      results.summary.failed++;
    }

    console.log(`${serviceName}: ${result.status.toUpperCase()} ${result.error || ''}`);
    console.log(`  Status: ${result.statusCode}`);
    if (result.responseTime) {
      console.log(`  Response Time: ${result.responseTime}ms`);
    }
    console.log('');

    return result;
  });

  await Promise.all(checkPromises);

  // Generate overall health status
  if (results.summary.failed === 0 && results.summary.degraded === 0) {
    results.overallStatus = 'HEALTHY';
    console.log('✅ All services are HEALTHY');
    process.exit(0);
  } else if (results.failed === 0) {
    results.overallStatus = 'DEGRADED';
    console.log('⚠️  Some services are DEGRADED');
    console.log(`   Passed: ${results.summary.passed}, Degraded: ${results.summary.degraded}`);
    process.exit(1);
  } else {
    results.overallStatus = 'UNHEALTHY';
    console.log('❌ Some services are UNHEALTHY');
    console.log(`   Passed: ${results.summary.passed}, Degraded: ${results.summary.degraded}, Failed: ${results.summary.failed}`);
    process.exit(2);
  }
}

function saveResultsToFile() {
  const filename = path.join(__dirname, '../health-check-results.json');
  fs.writeFileSync(filename, JSON.stringify(results, null, 2));
  console.log(`\nResults saved to: ${filename}`);
}

// Run health checks
runHealthChecks()
  .then(() => {
    saveResultsToFile();
  })
  .catch((error) => {
    console.error('Error running health checks:', error);
    process.exit(3);
  });