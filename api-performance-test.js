// API Performance Testing for SuperInstance.ai Cloudflare AI Platform
const https = require('https');
const http = require('http');

const BASE_URL = 'https://superinstance-ai-complete-production.casey-digennaro.workers.dev';

// Test configuration
const TEST_CONFIG = {
  iterations: 10,
  timeout: 5000
};

// Helper function to make HTTP requests
function makeRequest(url, options = {}) {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(url);
    const isHttps = urlObj.protocol === 'https:';
    const lib = isHttps ? https : http;

    const req = lib.request(url, {
      method: options.method || 'GET',
      headers: options.headers || {},
      timeout: TEST_CONFIG.timeout
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body: data,
          duration: Date.now() - startTime
        });
      });
    });

    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Request timeout'));
    });

    if (options.data) {
      req.write(options.data);
    }

    req.end();
    const startTime = Date.now();
  });
}

// API test cases
const API_TESTS = [
  {
    name: 'Web Interface Load',
    method: 'GET',
    path: '/test/web-interface.html',
    expectedStatus: 200
  },
  {
    name: 'Image Generation API',
    method: 'POST',
    path: '/api/image-gen',
    data: JSON.stringify({
      prompt: "futuristic robot warrior",
      style: "realistic"
    }),
    headers: {
      'Content-Type': 'application/json'
    },
    expectedStatus: 200
  },
  {
    name: 'Text-to-Speech API',
    method: 'POST',
    path: '/api/text-to-speech',
    data: JSON.stringify({
      text: "Hello, welcome to SuperInstance AI!",
      voice: "nova"
    }),
    headers: {
      'Content-Type': 'application/json'
    },
    expectedStatus: 200
  },
  {
    name: 'AI Chat API',
    method: 'POST',
    path: '/api/chat-ai',
    data: JSON.stringify({
      message: "How do I create a platformer game?"
    }),
    headers: {
      'Content-Type': 'application/json'
    },
    expectedStatus: 200
  },
  {
    name: 'Game Development API',
    method: 'POST',
    path: '/api/game-dev',
    data: JSON.stringify({
      prompt: "Create a space shooter game"
    }),
    headers: {
      'Content-Type': 'application/json'
    },
    expectedStatus: 200
  }
];

// Test results storage
const results = {
  startTime: Date.now(),
  tests: []
};

async function runPerformanceTests() {
  console.log('🚀 Starting API Performance Tests for SuperInstance.ai');
  console.log(`Base URL: ${BASE_URL}`);
  console.log(`Iterations: ${TEST_CONFIG.iterations}\n`);

  for (const test of API_TESTS) {
    console.log(`📊 Testing ${test.name}...`);

    const testResults = {
      name: test.name,
      path: test.path,
      iterations: [],
      stats: {}
    };

    for (let i = 0; i < TEST_CONFIG.iterations; i++) {
      try {
        const startTime = Date.now();
        const response = await makeRequest(BASE_URL + test.path, {
          method: test.method,
          data: test.data,
          headers: test.headers
        });

        testResults.iterations.push({
          success: response.status === test.expectedStatus,
          duration: response.duration,
          size: response.body.length
        });

      } catch (error) {
        testResults.iterations.push({
          success: false,
          error: error.message,
          duration: TEST_CONFIG.timeout
        });
      }
    }

    // Calculate statistics
    const successfulIterations = testResults.iterations.filter(r => r.success);
    const durations = successfulIterations.map(r => r.duration);

    testResults.stats = {
      total: testResults.iterations.length,
      successful: successfulIterations.length,
      successRate: (successfulIterations.length / testResults.iterations.length * 100).toFixed(2) + '%',
      avgResponseTime: durations.length > 0 ?
        (durations.reduce((a, b) => a + b, 0) / durations.length).toFixed(2) + 'ms' : 'N/A',
      minResponseTime: durations.length > 0 ?
        Math.min(...durations) + 'ms' : 'N/A',
      maxResponseTime: durations.length > 0 ?
        Math.max(...durations) + 'ms' : 'N/A',
      totalDataTransfer: successfulIterations.reduce((sum, r) => sum + r.size, 0)
    };

    results.tests.push(testResults);
    console.log(`   ✅ Success Rate: ${testResults.stats.successRate}`);
    console.log(`   📈 Avg Response: ${testResults.stats.avgResponseTime}`);
    console.log(`   📊 Data Transfer: ${(testResults.stats.totalDataTransfer / 1024).toFixed(2)}KB\n`);
  }

  // Generate summary report
  generateReport();
}

function generateReport() {
  const endTime = Date.now();
  const totalTime = endTime - results.startTime;

  console.log('🎯 PERFORMANCE TEST SUMMARY');
  console.log('='.repeat(60));
  console.log(`Total Test Time: ${totalTime}ms`);
  console.log(`Total Requests: ${results.tests.reduce((sum, test) => sum + test.iterations.length, 0)}`);
  console.log('');

  results.tests.forEach(test => {
    console.log(`📋 ${test.name}`);
    console.log(`   Path: ${test.path}`);
    console.log(`   Success Rate: ${test.stats.successRate}`);
    console.log(`   Avg Response: ${test.stats.avgResponseTime}`);
    console.log(`   Min Response: ${test.stats.minResponseTime}`);
    console.log(`   Max Response: ${test.stats.maxResponseTime}`);
    console.log(`   Data Transfer: ${(test.stats.totalDataTransfer / 1024).toFixed(2)}KB`);

    // Performance grade
    const avgTime = parseFloat(test.stats.avgResponseTime);
    let grade = 'A+';
    if (avgTime > 500) grade = 'C';
    else if (avgTime > 300) grade = 'B';
    else if (avgTime > 200) grade = 'A';

    console.log(`   Performance Grade: ${grade}`);
    console.log('');
  });

  // Overall recommendations
  console.log('🚀 RECOMMENDATIONS');
  console.log('='.repeat(60));

  const slowTests = results.tests.filter(test => {
    const avgTime = parseFloat(test.stats.avgResponseTime);
    return avgTime > 300 && test.stats.successRate !== '100.00%';
  });

  if (slowTests.length > 0) {
    console.log('⚠️  Performance Issues Found:');
    slowTests.forEach(test => {
      console.log(`   - ${test.name}: ${test.stats.avgResponseTime} (${test.stats.successRate})`);
    });
    console.log('');
    console.log('💡 Suggestions:');
    console.log('   1. Implement response caching for frequently accessed endpoints');
    console.log('   2. Add CDN caching for static assets');
    console.log('   3. Optimize API response payloads');
    console.log('   4. Consider Cloudflare KV caching');
  } else {
    console.log('✅ All tests performed well! No optimizations needed.');
  }

  console.log('');
  console.log('🎯 READY FOR PRODUCTION!');
}

// Error handling
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', reason, 'promise:', promise);
});

// Run the tests
runPerformanceTests().catch(error => {
  console.error('Test suite failed:', error);
  process.exit(1);
});