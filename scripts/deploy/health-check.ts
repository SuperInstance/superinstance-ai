// ============================================================================
// SuperInstance.AI - Post-Deployment Health Check
// ============================================================================
//
// Comprehensive health verification for deployed Cloudflare Workers.
// Handles:
// - Worker endpoint health checks
// - Database connectivity verification
// - KV namespace accessibility
// - R2 bucket operations
// - Vectorize index queries
// - Performance metrics collection
// - Dependency validation
//
// Usage:
//   npx tsx scripts/deploy/health-check.ts [options]
//
// Options:
//   --workers     Comma-separated list of workers to check
//   --environment Target environment (default: production)
//   --timeout     Health check timeout in seconds (default: 30)
//   --retries     Number of retries on failure (default: 3)
//   --verbose     Enable verbose output
//   --json        Output results as JSON
//
// Examples:
//   npx tsx scripts/deploy/health-check.ts
//   npx tsx scripts/deploy/health-check.ts --workers session-worker,memory-worker
//   npx tsx scripts/deploy/health-check.ts --environment staging
//   npx tsx scripts/deploy/health-check.ts --json > health-report.json
//
// ============================================================================

import { execSync } from 'child_process';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { config, WorkerConfig, Environment } from './deploy-config';

const __filename = fileURLToPath(import.meta.url);

// ============================================================================
// Types
// ============================================================================

interface HealthCheckOptions {
  workers?: string[];
  environment: Environment;
  timeout: number;
  retries: number;
  verbose: boolean;
  json: boolean;
}

interface HealthCheckResult {
  worker: string;
  healthy: boolean;
  responseTime: number;
  endpoints: EndpointCheck[];
  bindings: BindingCheck[];
  dependencies: DependencyCheck[];
  errors: string[];
  warnings: string[];
}

interface EndpointCheck {
  path: string;
  method: string;
  status: number;
  responseTime: number;
  healthy: boolean;
}

interface BindingCheck {
  type: 'd1' | 'kv' | 'r2' | 'vectorize';
  name: string;
  accessible: boolean;
  responseTime: number;
}

interface DependencyCheck {
  worker: string;
  accessible: boolean;
  responseTime: number;
}

interface HealthReport {
  timestamp: number;
  environment: Environment;
  duration: number;
  totalWorkers: number;
  healthyWorkers: number;
  unhealthyWorkers: number;
  results: HealthCheckResult[];
}

// ============================================================================
// CLI Argument Parsing
// ============================================================================

function parseArgs(): HealthCheckOptions {
  const args = process.argv.slice(2);

  const options: HealthCheckOptions = {
    environment: 'production',
    timeout: 30,
    retries: 3,
    verbose: false,
    json: false
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    switch (arg) {
      case '--workers':
      case '-w':
        options.workers = args[++i]?.split(',');
        break;
      case '--environment':
      case '-e':
        options.environment = args[++i] as Environment;
        break;
      case '--timeout':
      case '-t':
        options.timeout = parseInt(args[++i], 10);
        break;
      case '--retries':
      case '-r':
        options.retries = parseInt(args[++i], 10);
        break;
      case '--verbose':
      case '-v':
        options.verbose = true;
        break;
      case '--json':
      case '-j':
        options.json = true;
        break;
      case '--help':
      case '-h':
        printHelp();
        process.exit(0);
        break;
    }
  }

  return options;
}

function printHelp(): void {
  console.log(`
SuperInstance.AI - Post-Deployment Health Check

Usage:
  npx tsx scripts/deploy/health-check.ts [options]

Options:
  -w, --workers     Comma-separated list of workers to check
  -e, --environment Target environment (development|staging|production)
  -t, --timeout     Health check timeout in seconds (default: 30)
  -r, --retries     Number of retries on failure (default: 3)
  -v, --verbose     Enable verbose output
  -j, --json        Output results as JSON
  -h, --help        Show this help message

Examples:
  # Check all workers in production
  npx tsx scripts/deploy/health-check.ts

  # Check specific workers
  npx tsx scripts/deploy/health-check.ts --workers session-worker,memory-worker

  # Check staging environment
  npx tsx scripts/deploy/health-check.ts --environment staging

  # Output as JSON for CI/CD
  npx tsx scripts/deploy/health-check.ts --json > health-report.json

Health Checks Performed:
  - HTTP health endpoint (/health)
  - Worker bindings (D1, KV, R2, Vectorize)
  - Worker dependencies
  - Response time measurement
  - Error detection

Exit Codes:
  0 - All workers healthy
  1 - Some workers unhealthy
  2 - Critical failures
`);
}

// ============================================================================
// Logging Utilities
// ============================================================================

const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m'
};

function log(message: string, color: keyof typeof colors = 'reset'): void {
  if (!global.jsonOutput) {
    console.log(`${color ? colors[color] : ''}${message}${colors.reset}`);
  }
}

function logSection(title: string): void {
  console.log('');
  log('═══════════════════════════════════════════════════', 'cyan');
  log(`  ${title}`, 'cyan');
  log('═══════════════════════════════════════════════════', 'cyan');
}

// ============================================================================
// HTTP Health Check
// ============================================================================

async function checkEndpoint(
  url: string,
  method: string = 'GET',
  timeout: number
): Promise<{ status: number; responseTime: number; healthy: boolean; body?: any }> {
  const startTime = Date.now();

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout * 1000);

    const response = await fetch(url, {
      method,
      headers: {
        'User-Agent': 'SuperInstance-HealthCheck/1.0'
      },
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    const responseTime = Date.now() - startTime;

    let body: any;
    try {
      body = await response.json();
    } catch {
      body = await response.text();
    }

    return {
      status: response.status,
      responseTime,
      healthy: response.ok && (body?.status === 'healthy' || body?.status === 'ok')
    };
  } catch (error: any) {
    return {
      status: 0,
      responseTime: Date.now() - startTime,
      healthy: false
    };
  }
}

// ============================================================================
// Worker URL Resolution
// ============================================================================

function getWorkerUrl(worker: WorkerConfig, environment: Environment): string {
  const subdomain = worker.name.replace(/-worker$/, '');
  return `https://${subdomain}.${environment}.workers.dev`;
}

function getWorkerUrls(): Map<string, string> {
  const urls = new Map<string, string>();

  // Custom domain mappings from config
  urls.set('gateway-worker', 'https://api.superinstance.ai');
  urls.set('session-worker', 'https://sessions.superinstance.ai');
  urls.set('memory-worker', 'https://memory.superinstance.ai');
  urls.set('escalation-worker', 'https://escalation.superinstance.ai');
  urls.set('training-collector', 'https://training.superinstance.ai');
  urls.set('mcp-server', 'https://mcp.superinstance.ai');
  urls.set('smart-scheduler', 'https://scheduler.superinstance.ai');
  urls.set('gpu-orchestrator', 'https://gpu.superinstance.ai');
  urls.set('batch-processor', 'https://batch.superinstance.ai');
  urls.set('agent-director', 'https://agents.superinstance.ai');

  return urls;
}

// ============================================================================
// Worker Health Check
// ============================================================================

async function checkWorker(
  worker: WorkerConfig,
  options: HealthCheckOptions
): Promise<HealthCheckResult> {
  const result: HealthCheckResult = {
    worker: worker.name,
    healthy: true,
    responseTime: 0,
    endpoints: [],
    bindings: [],
    dependencies: [],
    errors: [],
    warnings: []
  };

  const startTime = Date.now();

  // Get worker URL
  const customUrls = getWorkerUrls();
  const baseUrl = customUrls.get(worker.name) || getWorkerUrl(worker, options.environment);

  // Check health endpoint
  const healthCheck = await checkEndpoint(
    `${baseUrl}/health`,
    'GET',
    options.timeout
  );

  result.endpoints.push({
    path: '/health',
    method: 'GET',
    status: healthCheck.status,
    responseTime: healthCheck.responseTime,
    healthy: healthCheck.healthy
  });

  if (!healthCheck.healthy) {
    result.healthy = false;
    if (healthCheck.status === 0) {
      result.errors.push(`Health endpoint unreachable: ${baseUrl}/health`);
    } else {
      result.errors.push(`Health check failed: HTTP ${healthCheck.status}`);
    }
  }

  // Check bindings (via binding health endpoint if available)
  if (worker.d1Databases) {
    for (const db of worker.d1Databases) {
      const bindingCheck = await checkEndpoint(
        `${baseUrl}/health/bindings/d1/${db.binding}`,
        'GET',
        options.timeout
      );

      result.bindings.push({
        type: 'd1',
        name: db.databaseName,
        accessible: bindingCheck.healthy,
        responseTime: bindingCheck.responseTime
      });

      if (!bindingCheck.healthy && bindingCheck.status !== 404) {
        result.warnings.push(`D1 binding ${db.binding} may have issues`);
      }
    }
  }

  if (worker.kvNamespaces) {
    for (const kv of worker.kvNamespaces) {
      const bindingCheck = await checkEndpoint(
        `${baseUrl}/health/bindings/kv/${kv.binding}`,
        'GET',
        options.timeout
      );

      result.bindings.push({
        type: 'kv',
        name: kv.namespaceName,
        accessible: bindingCheck.healthy,
        responseTime: bindingCheck.responseTime
      });
    }
  }

  if (worker.r2Buckets) {
    for (const r2 of worker.r2Buckets) {
      const bindingCheck = await checkEndpoint(
        `${baseUrl}/health/bindings/r2/${r2.binding}`,
        'GET',
        options.timeout
      );

      result.bindings.push({
        type: 'r2',
        name: r2.bucketName,
        accessible: bindingCheck.healthy,
        responseTime: bindingCheck.responseTime
      });
    }
  }

  if (worker.vectorizeIndexes) {
    for (const vec of worker.vectorizeIndexes) {
      const bindingCheck = await checkEndpoint(
        `${baseUrl}/health/bindings/vectorize/${vec.binding}`,
        'GET',
        options.timeout
      );

      result.bindings.push({
        type: 'vectorize',
        name: vec.indexName,
        accessible: bindingCheck.healthy,
        responseTime: bindingCheck.responseTime
      });
    }
  }

  // Check dependencies
  if (worker.dependencies) {
    const customUrls = getWorkerUrls();

    for (const depName of worker.dependencies) {
      const depWorker = config.getWorker(depName);
      if (!depWorker) continue;

      const depUrl = customUrls.get(depName) || getWorkerUrl(depWorker, options.environment);

      const depCheck = await checkEndpoint(
        `${depUrl}/health`,
        'GET',
        options.timeout
      );

      result.dependencies.push({
        worker: depName,
        accessible: depCheck.healthy,
        responseTime: depCheck.responseTime
      });

      if (!depCheck.healthy) {
        result.warnings.push(`Dependency ${depName} is unhealthy`);
      }
    }
  }

  result.responseTime = Date.now() - startTime;

  return result;
}

// ============================================================================
// Retry Logic
// ============================================================================

async function checkWithRetry(
  worker: WorkerConfig,
  options: HealthCheckOptions
): Promise<HealthCheckResult> {
  let lastResult: HealthCheckResult;

  for (let i = 0; i < options.retries; i++) {
    lastResult = await checkWorker(worker, options);

    if (lastResult.healthy) {
      return lastResult;
    }

    if (i < options.retries - 1) {
      if (options.verbose) {
        log(`  Retry ${i + 1}/${options.retries} for ${worker.name}...`, 'yellow');
      }
      await new Promise(resolve => setTimeout(resolve, 2000 * (i + 1)));
    }
  }

  return lastResult!;
}

// ============================================================================
// Report Generation
// ============================================================================

function generateReport(
  results: HealthCheckResult[],
  options: HealthCheckOptions
): HealthReport {
  const healthyWorkers = results.filter(r => r.healthy).length;
  const unhealthyWorkers = results.filter(r => !r.healthy).length;

  return {
    timestamp: Date.now(),
    environment: options.environment,
    duration: results.reduce((sum, r) => sum + r.responseTime, 0),
    totalWorkers: results.length,
    healthyWorkers,
    unhealthyWorkers,
    results
  };
}

function printReport(report: HealthReport): void {
  logSection('Health Check Report');

  log(`Environment: ${report.environment}`, 'cyan');
  log(`Timestamp: ${new Date(report.timestamp).toISOString()}`, 'dim');
  log(`Duration: ${report.duration}ms`, 'dim');

  console.log('');
  log(`Workers Checked: ${report.totalWorkers}`, 'cyan');
  log(`Healthy: ${report.healthyWorkers}`, report.healthyWorkers === report.totalWorkers ? 'green' : 'yellow');
  log(`Unhealthy: ${report.unhealthyWorkers}`, report.unhealthyWorkers === 0 ? 'green' : 'red');

  console.log('');
  logSection('Worker Details');

  for (const result of report.results) {
    const status = result.healthy ? '✓ HEALTHY' : '✗ UNHEALTHY';
    const statusColor = result.healthy ? 'green' : 'red';

    log(`${result.worker}: ${status} (${result.responseTime}ms)`, statusColor);

    if (options.verbose || !result.healthy) {
      // Show endpoints
      for (const endpoint of result.endpoints) {
        const epStatus = endpoint.healthy ? '✓' : '✗';
        const epColor = endpoint.healthy ? 'green' : 'red';
        log(`  ${epStatus} ${endpoint.method} ${endpoint.path} - ${endpoint.status} (${endpoint.responseTime}ms)`, epColor);
      }

      // Show bindings
      for (const binding of result.bindings) {
        const bindStatus = binding.accessible ? '✓' : '✗';
        const bindColor = binding.accessible ? 'green' : 'yellow';
        log(`  ${bindStatus} ${binding.type.toUpperCase()}: ${binding.name} (${binding.responseTime}ms)`, bindColor);
      }

      // Show errors
      for (const error of result.errors) {
        log(`  ✗ ${error}`, 'red');
      }

      // Show warnings
      for (const warning of result.warnings) {
        log(`  ⚠ ${warning}`, 'yellow');
      }
    }
  }

  // Show recommendations
  if (report.unhealthyWorkers > 0) {
    console.log('');
    logSection('Recommendations');

    log('1. Check worker logs in Cloudflare dashboard', 'yellow');
    log('2. Verify all bindings are configured correctly', 'yellow');
    log('3. Ensure dependencies are deployed and healthy', 'yellow');
    log('4. Run rollback if needed: npx tsx scripts/deploy/rollback.ts', 'yellow');
  }
}

function saveReport(report: HealthReport): void {
  const reportsDir = join(process.cwd(), '.health-reports');
  mkdirSync(reportsDir, { recursive: true });

  const filename = `health-${report.environment}-${Date.now()}.json`;
  const filepath = join(reportsDir, filename);

  writeFileSync(filepath, JSON.stringify(report, null, 2));
  log(`Report saved: ${filepath}`, 'dim');
}

// ============================================================================
// Main
// ============================================================================

async function main(): Promise<void> {
  const options = parseArgs();

  config.setEnvironment(options.environment);

  if (options.json) {
    global.jsonOutput = true;
  }

  // Get workers to check
  let workersToCheck = config.getEnabledWorkers();

  if (options.workers && options.workers.length > 0) {
    const specificWorkers = options.workers
      .map(name => config.getWorker(name))
      .filter((w): w is WorkerConfig => w !== undefined);
    workersToCheck = specificWorkers;
  }

  if (!options.json) {
    logSection('SuperInstance.AI - Health Check');
    log(`Environment: ${options.environment}`, 'cyan');
    log(`Workers: ${workersToCheck.map(w => w.name).join(', ')}`, 'cyan');
    log(`Timeout: ${options.timeout}s`, 'dim');
    log(`Retries: ${options.retries}`, 'dim');
  }

  // Run health checks
  const results: HealthCheckResult[] = [];

  for (const worker of workersToCheck) {
    const result = await checkWithRetry(worker, options);
    results.push(result);

    if (!options.json && !options.verbose) {
      const status = result.healthy ? '✓' : '✗';
      const color = result.healthy ? 'green' : 'red';
      log(`${status} ${result.worker} (${result.responseTime}ms)`, color);
    }
  }

  // Generate and print report
  const report = generateReport(results, options);

  if (options.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log('');
    printReport(report);
  }

  // Save report
  saveReport(report);

  // Exit with appropriate code
  if (report.unhealthyWorkers > 0) {
    process.exit(1);
  }
}

// Run
main().catch((error) => {
  console.error('Health check failed:', error.message);
  process.exit(2);
});
