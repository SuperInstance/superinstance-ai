#!/usr/bin/env -S pnpm tsx
/**
 * SuperInstance.AI - Health Check Script
 *
 * Performs health checks on all services and reports their status.
 * Used in CI/CD pipelines and manual verification.
 *
 * Usage:
 *   pnpm tsx scripts/ops/health/check-all.ts [environment]
 *
 * Exit codes:
 *   0 - All services healthy
 *   1 - One or more services unhealthy
 *   2 - Configuration error
 */

import { execSync } from 'child_process';
import { existsSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = join(__filename, '..');

interface HealthCheckResult {
  service: string;
  url: string;
  status: 'healthy' | 'unhealthy' | 'degraded';
  responseTime: number;
  message: string;
}

interface HealthCheckConfig {
  environment: string;
  domain: string;
  timeout: number;
  verbose: boolean;
}

/**
 * Performs a health check on a single service
 */
async function checkServiceHealth(
  serviceName: string,
  url: string,
  config: HealthCheckConfig
): Promise<HealthCheckResult> {
  const startTime = Date.now();

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'User-Agent': 'SuperInstance-HealthCheck/1.0',
      },
      signal: AbortSignal.timeout(config.timeout),
    });

    const responseTime = Date.now() - startTime;

    if (response.ok) {
      try {
        const body = await response.json();

        if (body.status === 'ok' || body.healthy === true) {
          return {
            service: serviceName,
            url,
            status: 'healthy',
            responseTime,
            message: 'Service is healthy',
          };
        }

        return {
          service: serviceName,
          url,
          status: 'degraded',
          responseTime,
          message: body.message || 'Service reported degraded status',
        };
      } catch {
        // If we can't parse JSON but got 200, consider it healthy
        return {
          service: serviceName,
          url,
          status: 'healthy',
          responseTime,
          message: 'Service is healthy (no detailed status)',
        };
      }
    }

    return {
      service: serviceName,
      url,
      status: 'unhealthy',
      responseTime,
      message: `HTTP ${response.status}: ${response.statusText}`,
    };

  } catch (error) {
    const responseTime = Date.now() - startTime;

    return {
      service: serviceName,
      url,
      status: 'unhealthy',
      responseTime,
      message: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Gets the list of services to check
 */
function getServicesToCheck(config: HealthCheckConfig): Array<{ name: string; path: string }> {
  const protocol = 'https';

  return [
    { name: 'API Gateway', path: `api.${config.domain}/health` },
    { name: 'Session Worker', path: `superinstance-session.${config.domain}/health` },
    { name: 'Memory Worker', path: `superinstance-memory.${config.domain}/health` },
    { name: 'Escalation Worker', path: `superinstance-escalation.${config.domain}/health` },
    { name: 'Training Collector', path: `superinstance-training-collector.${config.domain}/health` },
    { name: 'Godot Integration', path: `superinstance-godot-integration.${config.domain}/health` },
    { name: 'Asset 3D Worker', path: `superinstance-asset-3d.${config.domain}/health` },
    { name: 'Asset Audio Worker', path: `superinstance-asset-audio.${config.domain}/health` },
    { name: 'Bazaar Marketplace', path: `bazaar.${config.domain}/health` },
    { name: 'Gamification Worker', path: `superinstance-gamification.${config.domain}/health` },
    { name: 'MCP Server', path: `superinstance-mcp-server.${config.domain}/health` },
  ];
}

/**
 * Checks database connectivity
 */
async function checkDatabases(config: HealthCheckConfig): Promise<HealthCheckResult[]> {
  const results: HealthCheckResult[] = [];

  const databases = [
    { name: 'Session Database', service: 'session' },
    { name: 'Memory Database', service: 'memory' },
    { name: 'Training Database', service: 'training-collector' },
    { name: 'Bazaar Database', service: 'bazaar-marketplace' },
  ];

  for (const db of databases) {
    const url = `https://superinstance-${db.service}.${config.domain}/health/db`;

    try {
      const response = await fetch(url, {
        method: 'GET',
        signal: AbortSignal.timeout(config.timeout),
      });

      if (response.ok) {
        const body = await response.json();

        results.push({
          service: db.name,
          url,
          status: body.database?.connected ? 'healthy' : 'unhealthy',
          responseTime: 0,
          message: body.database?.message || 'Database check completed',
        });
      } else {
        results.push({
          service: db.name,
          url,
          status: 'unhealthy',
          responseTime: 0,
          message: `HTTP ${response.status}`,
        });
      }
    } catch (error) {
      results.push({
        service: db.name,
        url,
        status: 'unhealthy',
        responseTime: 0,
        message: error instanceof Error ? error.message : 'Connection failed',
      });
    }
  }

  return results;
}

/**
 * Checks KV namespace connectivity
 */
async function checkKVNamespaces(config: HealthCheckConfig): Promise<HealthCheckResult[]> {
  const results: HealthCheckResult[] = [];

  const url = `https://api.${config.domain}/health/kv`;

  try {
    const response = await fetch(url, {
      method: 'GET',
      signal: AbortSignal.timeout(config.timeout),
    });

    if (response.ok) {
      const body = await response.json();

      for (const [namespace, status] of Object.entries(body.kv || {})) {
        results.push({
          service: `KV: ${namespace}`,
          url: `kv://${namespace}`,
          status: (status as { connected?: boolean }).connected ? 'healthy' : 'unhealthy',
          responseTime: 0,
          message: 'KV namespace check',
        });
      }
    }
  } catch (error) {
    results.push({
      service: 'KV Namespaces',
      url,
      status: 'unhealthy',
      responseTime: 0,
      message: error instanceof Error ? error.message : 'KV check failed',
    });
  }

  return results;
}

/**
 * Formats health check output
 */
function formatOutput(results: HealthCheckResult[], config: HealthCheckConfig): void {
  console.log('\n' + '='.repeat(60));
  console.log('SuperInstance.AI Health Check Results');
  console.log('='.repeat(60));
  console.log(`Environment: ${config.environment}`);
  console.log(`Domain: ${config.domain}`);
  console.log(`Checked at: ${new Date().toISOString()}`);
  console.log('='.repeat(60));

  const healthy: HealthCheckResult[] = [];
  const degraded: HealthCheckResult[] = [];
  const unhealthy: HealthCheckResult[] = [];

  for (const result of results) {
    switch (result.status) {
      case 'healthy':
        healthy.push(result);
        break;
      case 'degraded':
        degraded.push(result);
        break;
      case 'unhealthy':
        unhealthy.push(result);
        break;
    }
  }

  // Print healthy services
  if (healthy.length > 0) {
    console.log('\n\u001b[32mHealthy Services:\u001b[0m');
    for (const service of healthy) {
      console.log(`  \u001b[32m\u2713\u001b[0m ${service.padEnd(30)} (${service.responseTime}ms)`);
    }
  }

  // Print degraded services
  if (degraded.length > 0) {
    console.log('\n\u001b[33mDegraded Services:\u001b[0m');
    for (const service of degraded) {
      console.log(`  \u001b[33m!\u001b[0m ${service.padEnd(30)} - ${service.message}`);
    }
  }

  // Print unhealthy services
  if (unhealthy.length > 0) {
    console.log('\n\u001b[31mUnhealthy Services:\u001b[0m');
    for (const service of unhealthy) {
      console.log(`  \u001b[31m\u2717\u001b[0m ${service.padEnd(30)} - ${service.message}`);
    }
  }

  // Summary
  console.log('\n' + '='.repeat(60));
  console.log('Summary:');
  console.log(`  Healthy:   ${healthy.length}`);
  console.log(`  Degraded:  ${degraded.length}`);
  console.log(`  Unhealthy: ${unhealthy.length}`);
  console.log('='.repeat(60));

  // Detailed output for verbose mode
  if (config.verbose) {
    console.log('\nDetailed Results:');
    console.log(JSON.stringify(results, null, 2));
  }
}

/**
 * Main health check function
 */
async function main() {
  const args = process.argv.slice(2);
  const environment = args[0] || 'development';

  const validEnvs = ['development', 'staging', 'production'];
  if (!validEnvs.includes(environment)) {
    console.error(`Invalid environment: ${environment}`);
    console.error('Valid environments: development, staging, production');
    process.exit(2);
  }

  const config: HealthCheckConfig = {
    environment,
    domain: environment === 'production' ? 'superinstance.ai' : `${environment}.superinstance.ai`,
    timeout: 10000,  // 10 seconds
    verbose: args.includes('--verbose') || args.includes('-v'),
  };

  // Override domain from environment variable if set
  if (process.env.DOMAIN) {
    config.domain = process.env.DOMAIN;
  }

  console.log(`=== SuperInstance.AI Health Check ===`);
  console.log(`Checking services in ${environment}...`);

  const services = getServicesToCheck(config);
  const results: HealthCheckResult[] = [];

  // Check each service
  for (const service of services) {
    const url = `https://${service.path}`;
    const result = await checkServiceHealth(service.name, url, config);
    results.push(result);

    if (config.verbose) {
      console.log(`${result.status === 'healthy' ? '\u2713' : '\u2717'} ${service.name}: ${result.message}`);
    }
  }

  // Check databases
  const dbResults = await checkDatabases(config);
  results.push(...dbResults);

  // Check KV namespaces
  const kvResults = await checkKVNamespaces(config);
  results.push(...kvResults);

  // Format and print output
  formatOutput(results, config);

  // Determine exit code
  const hasUnhealthy = results.some(r => r.status === 'unhealthy');
  const hasDegraded = results.some(r => r.status === 'degraded');

  if (hasUnhealthy) {
    process.exit(1);
  } else if (hasDegraded) {
    process.exit(1);
  }

  process.exit(0);
}

main().catch(console.error);
