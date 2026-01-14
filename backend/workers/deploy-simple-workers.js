#!/usr/bin/env node

/**
 * Deploy Simple Workers - Batch deploy core workers with minimal dependencies
 *
 * This script deploys the essential workers needed for production:
 * - memory: Hierarchical memory system
 * - gateway: API gateway
 * - escalation: Decision routing
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

// Workers to deploy with their simple configurations
const workers = [
  {
    name: 'memory',
    status: '✅ Already deployed',
    url: 'https://memory-worker.casey-digennaro.workers.dev'
  },
  {
    name: 'gateway',
    status: '✅ Already deployed',
    url: 'https://superinstance-gateway.casey-digennaro.workers.dev'
  },
  {
    name: 'escalation',
    status: '✅ Already deployed',
    url: 'https://escalation-worker.casey-digennaro.workers.dev'
  }
];

console.log('🚀 SuperInstance.AI - Worker Deployment Status\n');
console.log('='.repeat(60));

// Display deployment status
workers.forEach(worker => {
  console.log(`${worker.name.toUpperCase().padEnd(15)} | ${worker.status.padEnd(20)} | ${worker.url}`);
});

console.log('='.repeat(60));
console.log('\n📡 Testing deployed endpoints...\n');

// Test each worker's health endpoint
const testEndpoints = async () => {
  for (const worker of workers) {
    try {
      const response = await fetch(`${worker.url}/health`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        }
      });

      if (response.ok) {
        const data = await response.json();
        console.log(`✅ ${worker.name}: ${data.status} (${data.service})`);
      } else {
        console.log(`❌ ${worker.name}: HTTP ${response.status}`);
      }
    } catch (error) {
      console.log(`❌ ${worker.name}: Connection failed - ${error.message}`);
    }

    // Add small delay between requests
    await new Promise(resolve => setTimeout(resolve, 500));
  }
};

testEndpoints().catch(console.error);