#!/usr/bin/env node

/**
 * Performance Validation Testing
 * Test system performance under various load conditions
 */

const https = require('https');
const http = require('http');
const fs = require('fs');
const cluster = require('cluster');
const os = require('os');

console.log('⚡ Running Performance Validation Testing\n');

// Performance test results
const results = {
  timestamp: new Date().toISOString(),
  tests: [],
  performance: {},
  overallScore: 100,
  passed: 0,
  failed: 0,
  recommendations: []
};

// Test configuration
const config = {
  baseUrl: 'http://localhost:8787',
  timeout: 10000,
  concurrencyLevels: [10, 50, 100],
  testDuration: 30000, // 30 seconds per test
  endpoints: [
    { path: '/health', method: 'GET', weight: 0.2 },
    { path: '/api/info', method: 'GET', weight: 0.3 },
    { path: '/ready', method: 'GET', weight: 0.1 },
    { path: '/api/auth/login', method: 'POST', weight: 0.4 }
  ]
};

// Performance metrics tracking
class PerformanceMetrics {
  constructor() {
    this.requests = [];
    this.errors = [];
    this.startTimes = new Map();
  }

  startRequest(id) {
    this.startTimes.set(id, Date.now());
  }

  endRequest(id, success = true) {
    const startTime = this.startTimes.get(id);
    if (startTime) {
      const duration = Date.now() - startTime;
      this.requests.push({
        id,
        duration,
        timestamp: startTime,
        success
      });
      this.startTimes.delete(id);
    }
  }

  addError(error) {
    this.errors.push({
      timestamp: Date.now(),
      error
    });
  }

  getStats() {
    const durations = this.requests.map(r => r.duration);
    const successful = durations.filter(d => d > 0);
    const failed = this.errors.length;

    if (successful.length === 0) {
      return {
        totalRequests: this.requests.length,
        successful: 0,
        failed,
        avgResponseTime: 0,
        minResponseTime: 0,
        maxResponseTime: 0,
        requestsPerSecond: 0,
        errorRate: failed / (this.requests.length + failed) * 100
      };
    }

    return {
      totalRequests: this.requests.length,
      successful: successful.length,
      failed,
      avgResponseTime: successful.reduce((a, b) => a + b, 0) / successful.length,
      minResponseTime: Math.min(...successful),
      maxResponseTime: Math.max(...successful),
      requestsPerSecond: successful.length / (this.testDuration / 1000),
      errorRate: failed / (this.requests.length + failed) * 100
    };
  }

  getPercentile(p) {
    const sorted = [...this.requests]
      .filter(r => r.success)
      .map(r => r.duration)
      .sort((a, b) => a - b);

    const index = Math.ceil(sorted.length * p / 100) - 1;
    return sorted[index] || 0;
  }

  reset() {
    this.requests = [];
    this.errors = [];
    this.startTimes.clear();
  }
}

// HTTP client wrapper with load balancing
class LoadTestClient {
  constructor(options) {
    this.options = options;
    this.requestId = 0;
  }

  async request(endpoint) {
    const id = ++this.requestId;
    this.metrics.startRequest(id);

    try {
      const url = new URL(this.options.baseUrl + endpoint.path);
      const protocol = url.protocol;
      const client = protocol === 'https:' ? https : http;

      const reqOptions = {
        protocol,
        hostname: url.hostname,
        port: url.port || (protocol === 'https:' ? 443 : 80),
        path: endpoint.path,
        method: endpoint.method,
        timeout: this.options.timeout
      };

      if (endpoint.method === 'POST') {
        reqOptions.headers = {
          'Content-Type': 'application/json'
        };
      }

      return new Promise((resolve, reject) => {
        const req = client.request(reqOptions, (res) => {
          let data = '';
          res.on('data', (chunk) => data += chunk);
          res.on('end', () => {
            this.metrics.endRequest(id, res.statusCode < 500);
            resolve({
              statusCode: res.statusCode,
              headers: res.headers,
              body: data
            });
          });
        });

        req.on('error', (error) => {
          this.metrics.endRequest(id, false);
          this.metrics.addError(error.message);
          reject(error);
        });

        req.on('timeout', () => {
          req.destroy();
          this.metrics.endRequest(id, false);
          this.metrics.addError('Request timeout');
          reject(new Error('Request timeout'));
        });

        if (endpoint.method === 'POST') {
          req.write(JSON.stringify({
            username: 'testuser',
            password: 'testpass'
          }));
        }

        req.end();
      });
    } catch (error) {
      this.metrics.endRequest(id, false);
      this.metrics.addError(error.message);
      throw error;
    }
  }

  runLoadTest(concurrency, testDuration) {
    this.metrics = new PerformanceMetrics();
    const startTime = Date.now();
    const endTime = startTime + testDuration;

    // Weighted endpoint selection
    const totalWeight = config.endpoints.reduce((sum, e) => sum + e.weight, 0);
    const weightedEndpoints = config.endpoints.map(e => ({
      ...e,
      weight: e.weight / totalWeight
    }));

    // Worker function
    const worker = async () => {
      while (Date.now() < endTime) {
        // Select weighted random endpoint
        const rand = Math.random();
        let cumulative = 0;
        let selectedEndpoint = weightedEndpoints[0];

        for (const endpoint of weightedEndpoints) {
          cumulative += endpoint.weight;
          if (rand <= cumulative) {
            selectedEndpoint = endpoint;
            break;
          }
        }

        try {
          await this.request(selectedEndpoint);
        } catch (error) {
          // Error already tracked in metrics
        }
      }
    };

    // Create workers
    const workers = [];
    for (let i = 0; i < concurrency; i++) {
      workers.push(worker());
    }

    // Wait for all workers to complete
    return Promise.all(workers).then(() => {
      return this.metrics.getStats();
    });
  }
}

// Run performance tests
async function runPerformanceTests() {
  console.log('🎯 Running Performance Validation Tests...\n');

  const client = new LoadTestClient(config);

  for (const concurrency of config.concurrencyLevels) {
    console.log(`Testing concurrency: ${concurrency} users`);

    try {
      const stats = await client.runLoadTest(concurrency, config.testDuration);

      results.tests.push({
        concurrency,
        duration: config.testDuration,
        stats
      });

      // Calculate performance score
      const score = calculatePerformanceScore(stats);

      if (score >= 70) {
        results.passed++;
        console.log(`  ✅ PASSED - Score: ${score}/100`);
        console.log(`     RPS: ${stats.requestsPerSecond.toFixed(2)}`);
        console.log(`     Avg Response: ${stats.avgResponseTime.toFixed(2)}ms`);
        console.log(`     Error Rate: ${stats.errorRate.toFixed(2)}%`);
      } else {
        results.failed++;
        console.log(`  ❌ FAILED - Score: ${score}/100`);
        console.log(`     RPS: ${stats.requestsPerSecond.toFixed(2)}`);
        console.log(`     Avg Response: ${stats.avgResponseTime.toFixed(2)}ms`);
        console.log(`     Error Rate: ${stats.errorRate.toFixed(2)}%`);
      }

      // Add recommendations based on performance
      if (stats.errorRate > 5) {
        results.recommendations.push(`High error rate at ${concurrency} concurrency (${stats.errorRate.toFixed(2)}%)`);
      }
      if (stats.avgResponseTime > 1000) {
        results.recommendations.push(`High response time at ${concurrency} concurrency (${stats.avgResponseTime.toFixed(2)}ms)`);
      }
      if (stats.requestsPerSecond < 100) {
        results.recommendations.push(`Low throughput at ${concurrency} concurrency (${stats.requestsPerSecond.toFixed(2)} RPS)`);
      }

      console.log('');

    } catch (error) {
      results.tests.push({
        concurrency,
        error: error.message
      });
      results.failed++;
      console.log(`  ❌ ERROR: ${error.message}\n`);
    }
  }

  // Calculate overall performance score
  const allScores = results.tests.map(test => {
    if (test.stats) {
      return calculatePerformanceScore(test.stats);
    }
    return 0;
  });

  results.overallScore = Math.round(allScores.reduce((a, b) => a + b, 0) / allScores.length);

  return results;
}

// Calculate performance score (0-100)
function calculatePerformanceScore(stats) {
  let score = 100;

  // Response time score (40% weight)
  let responseTimeScore = 100;
  if (stats.avgResponseTime > 1000) {
    responseTimeScore = Math.max(0, 100 - (stats.avgResponseTime - 1000) / 100);
  }
  score -= (100 - responseTimeScore) * 0.4;

  // Error rate score (30% weight)
  let errorRateScore = 100;
  if (stats.errorRate > 0) {
    errorRateScore = Math.max(0, 100 - stats.errorRate * 2);
  }
  score -= (100 - errorRateScore) * 0.3;

  // Throughput score (30% weight)
  let throughputScore = 100;
  if (stats.requestsPerSecond < 50) {
    throughputScore = Math.max(0, 100 - (50 - stats.requestsPerSecond) * 2);
  }
  score -= (100 - throughputScore) * 0.3;

  return Math.round(Math.max(0, score));
}

// Run stress test
async function runStressTest() {
  console.log('🔥 Running Stress Test (200 concurrent users for 60s)...\n');

  const stressClient = new LoadTestClient({
    ...config,
    timeout: 15000
  });

  try {
    const stats = await stressClient.runLoadTest(200, 60000);

    results.performance.stress = {
      concurrency: 200,
      duration: 60000,
      stats
    };

    const stressScore = calculatePerformanceScore(stats);

    if (stressScore >= 60) {
      console.log('  ✅ STRESS TEST PASSED');
    } else {
      console.log('  ❌ STRESS TEST FAILED');
    }

    console.log(`     RPS: ${stats.requestsPerSecond.toFixed(2)}`);
    console.log(`     Avg Response: ${stats.avgResponseTime.toFixed(2)}ms`);
    console.log(`     Error Rate: ${stats.errorRate.toFixed(2)}%`);
    console.log(`     Score: ${stressScore}/100`);

  } catch (error) {
    results.performance.stress = {
      error: error.message
    };
    console.log(`  ❌ ERROR: ${error.message}`);
  }
}

// Main execution
async function main() {
  try {
    // Run performance tests
    await runPerformanceTests();

    // Run stress test
    await runStressTest();

    // Display final results
    console.log('📊 PERFORMANCE VALIDATION RESULTS');
    console.log('=' .repeat(50));
    console.log(`Overall Score: ${results.overallScore}/100`);
    console.log(`Status: ${results.overallScore >= 80 ? '✅ PASSED' : '❌ FAILED'}`);
    console.log(`Tests Passed: ${results.passed}`);
    console.log(`Tests Failed: ${results.failed}`);
    console.log(`Total Tests: ${results.tests.length}`);
    console.log('');

    // Display recommendations
    if (results.recommendations.length > 0) {
      console.log('⚠️  PERFORMANCE RECOMMENDATIONS');
      console.log('-' .repeat(30));
      results.recommendations.forEach((rec, index) => {
        console.log(`${index + 1}. ${rec}`);
      });
      console.log('');
    }

    // Generate report
    const reportContent = `# Performance Validation Report
Generated: ${results.timestamp}

## Executive Summary
- **Overall Score**: ${results.overallScore}/100
- **Status**: ${results.overallScore >= 80 ? 'PASSED' : 'FAILED'}
- **Tests Run**: ${results.tests.length}
- **Recommendations**: ${results.recommendations.length}

## Load Test Results

${results.tests.map((test, index) =>
  `### ${index + 1}. ${test.concurrency} Concurrency
   - **Status**: ${test.stats ? (calculatePerformanceScore(test.stats) >= 70 ? 'PASSED' : 'FAILED') : 'ERROR'}
   - **Duration**: ${test.duration}ms
   - **Requests/Second**: ${test.stats?.requestsPerSecond.toFixed(2) || 'N/A'}
   - **Avg Response Time**: ${test.stats?.avgResponseTime.toFixed(2) || 'N/A'}ms
   - **Error Rate**: ${test.stats?.errorRate.toFixed(2) || 'N/A'}%`).join('\\n\\n')}

${results.performance.stress ? `
## Stress Test Results

### Stress Test (200 concurrent users, 60s)
   - **Status**: ${calculatePerformanceScore(results.performance.stress.stats) >= 60 ? 'PASSED' : 'FAILED'}
   - **Duration**: ${results.performance.stress.duration}ms
   - **Requests/Second**: ${results.performance.stress.stats.requestsPerSecond.toFixed(2)}
   - **Avg Response Time**: ${results.performance.stress.stats.avgResponseTime.toFixed(2)}ms
   - **Error Rate**: ${results.performance.stress.stats.errorRate.toFixed(2)}%
` : ''}

## Recommendations
${results.recommendations.length > 0 ?
  results.recommendations.map((rec, index) =>
    `${index + 1}. ${rec}`).join('\\n') :
  'All performance tests passed successfully.'}

## Performance Metrics
- **Target RPS**: 100+ under normal load
- **Target Response Time**: < 1000ms
- **Target Error Rate**: < 5%
- **Stress Test Target**: Maintain performance under 200 concurrent users

---

*Generated by Performance Validation Script*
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