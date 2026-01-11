// ============================================================================
// SuperInstance.AI - Worker Deployment Orchestration
// ============================================================================
//
// Main deployment script for Cloudflare Workers. Handles the complete
// deployment lifecycle including:
// - Pre-deployment validation
// - Parallel worker builds
// - Sequential deployment with dependency ordering
// - Post-deployment health checks
// - Automatic rollback on failure
//
// Usage:
//   npx tsx scripts/deploy/deploy-workers.ts [environment] [options]
//
// Examples:
//   npx tsx scripts/deploy/deploy-workers.ts production
//   npx tsx scripts/deploy/deploy-workers.ts staging --workers session-worker,memory-worker
//   npx tsx scripts/deploy/deploy-workers.ts production --dry-run
//
// ============================================================================

import { execSync, spawn } from 'child_process';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { config, WorkerConfig, Environment, getWorkersInDeploymentOrder } from './deploy-config';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// ============================================================================
// Types
// ============================================================================

interface DeployOptions {
  dryRun: boolean;
  skipHealthCheck: boolean;
  skipBuild: boolean;
  skipSecrets: boolean;
  workers?: string[];
  parallel: boolean;
  verbose: boolean;
  force: boolean;
}

interface DeploymentResult {
  worker: string;
  success: boolean;
  duration: number;
  error?: string;
  url?: string;
}

interface DeploymentSummary {
  environment: Environment;
  startTime: number;
  endTime: number;
  totalDuration: number;
  results: DeploymentResult[];
  successful: number;
  failed: number;
  rollbackPerformed: boolean;
}

// ============================================================================
// CLI Argument Parsing
// ============================================================================

function parseArgs(): { environment: Environment; options: DeployOptions } {
  const args = process.argv.slice(2);

  let environment: Environment = 'production';
  const options: DeployOptions = {
    dryRun: false,
    skipHealthCheck: false,
    skipBuild: false,
    skipSecrets: false,
    parallel: false,
    verbose: false,
    force: false
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    switch (arg) {
      case 'development':
      case 'staging':
      case 'production':
        environment = arg as Environment;
        break;
      case '--dry-run':
        options.dryRun = true;
        break;
      case '--skip-health-check':
        options.skipHealthCheck = true;
        break;
      case '--skip-build':
        options.skipBuild = true;
        break;
      case '--skip-secrets':
        options.skipSecrets = true;
        break;
      case '--parallel':
        options.parallel = true;
        break;
      case '--verbose':
      case '-v':
        options.verbose = true;
        break;
      case '--force':
      case '-f':
        options.force = true;
        break;
      case '--workers':
      case '-w':
        options.workers = args[++i]?.split(',') || [];
        break;
      case '--help':
      case '-h':
        printHelp();
        process.exit(0);
        break;
      default:
        if (arg.startsWith('-')) {
          console.warn(`Unknown option: ${arg}`);
        }
    }
  }

  return { environment, options };
}

function printHelp(): void {
  console.log(`
SuperInstance.AI - Worker Deployment Script

Usage:
  npx tsx scripts/deploy/deploy-workers.ts [environment] [options]

Arguments:
  environment       Deployment environment (development|staging|production)
                    Default: production

Options:
  -w, --workers     Comma-separated list of workers to deploy
                    Default: all enabled workers
  --dry-run         Simulate deployment without making changes
  --skip-health-check Skip post-deployment health checks
  --skip-build      Skip worker build step
  --skip-secrets    Skip secret validation
  --parallel        Deploy workers in parallel (when safe)
  -v, --verbose     Enable verbose output
  -f, --force       Force deployment even if pre-checks fail
  -h, --help        Show this help message

Examples:
  # Deploy all workers to production
  npx tsx scripts/deploy/deploy-workers.ts production

  # Deploy specific workers to staging
  npx tsx scripts/deploy/deploy-workers.ts staging --workers session-worker,memory-worker

  # Dry run to see what would be deployed
  npx tsx scripts/deploy/deploy-workers.ts production --dry-run

  # Deploy with parallel execution
  npx tsx scripts/deploy/deploy-workers.ts production --parallel

Workers:
  session-worker        Learning session management
  escalation-worker     BOT/BRAIN/HUMAN routing
  memory-worker         6-tier hierarchical memory
  training-collector    RL training data collection
  mcp-server            Model Context Protocol server
  smart-scheduler       Task batching and scheduling
  gpu-orchestrator      GPU provider management
  batch-processor       Request batching
  gateway-worker        API gateway
  agent-director        Multi-agent orchestration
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
  cyan: '\x1b[36m',
  white: '\x1b[37m'
};

function log(message: string, color: keyof typeof colors = 'white'): void {
  const timestamp = new Date().toISOString();
  console.log(`${colors.dim}${timestamp}${colors.reset} ${colors[color]}${message}${colors.reset}`);
}

function logSection(title: string): void {
  console.log('');
  console.log(`${colors.cyan}${colors.bright}═══════════════════════════════════════════════════${colors.reset}`);
  console.log(`${colors.cyan}${colors.bright}  ${title}${colors.reset}`);
  console.log(`${colors.cyan}${colors.bright}═══════════════════════════════════════════════════${colors.reset}`);
}

function logWorker(worker: string, status: string, color: keyof typeof colors = 'white'): void {
  const padding = 20;
  const paddedWorker = worker.padEnd(padding);
  log(`${paddedWorker} ${status}`, color);
}

// ============================================================================
// Command Execution
// ============================================================================

interface CommandResult {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  success: boolean;
}

function execCommand(
  command: string,
  options: { cwd?: string; env?: Record<string, string>; silent?: boolean } = {}
): CommandResult {
  const { cwd, env, silent = false } = options;

  if (!silent) {
    log(`Executing: ${command}`, 'dim');
  }

  try {
    const stdout = execSync(command, {
      cwd,
      env: { ...process.env, ...env },
      encoding: 'utf-8',
      stdio: silent ? 'pipe' : 'inherit'
    });
    return { stdout, stderr: '', exitCode: 0, success: true };
  } catch (error: any) {
    return {
      stdout: error.stdout || '',
      stderr: error.stderr || '',
      exitCode: error.status || error.code || 1,
      success: false
    };
  }
}

function spawnCommand(
  command: string,
  args: string[],
  options: { cwd?: string; env?: Record<string, string> } = {}
): Promise<CommandResult> {
  return new Promise((resolve) => {
    const { cwd, env } = options;
    const child = spawn(command, args, {
      cwd,
      env: { ...process.env, ...env },
      stdio: 'pipe'
    });

    let stdout = '';
    let stderr = '';

    child.stdout?.on('data', (data) => {
      stdout += data.toString();
    });

    child.stderr?.on('data', (data) => {
      stderr += data.toString();
    });

    child.on('close', (exitCode) => {
      resolve({
        stdout,
        stderr,
        exitCode,
        success: exitCode === 0
      });
    });

    child.on('error', (error) => {
      resolve({
        stdout,
        stderr: error.message,
        exitCode: 1,
        success: false
      });
    });
  });
}

// ============================================================================
// Pre-Deployment Validation
// ============================================================================

interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

async function validateDeployment(
  workers: WorkerConfig[],
  options: DeployOptions
): Promise<ValidationResult> {
  const errors: string[] = [];
  const warnings: string[] = [];

  logSection('Pre-Deployment Validation');

  // Check if wrangler is installed
  const wranglerCheck = execCommand('which wrangler', { silent: true });
  if (!wranglerCheck.success) {
    errors.push('Wrangler CLI is not installed. Run: npm install -g wrangler');
  } else {
    log('✓ Wrangler CLI found', 'green');
  }

  // Check if user is authenticated
  const authCheck = execCommand('wrangler whoami', { silent: true });
  if (!authCheck.success) {
    errors.push('Not authenticated with Cloudflare. Run: wrangler login');
  } else {
    log('✓ Cloudflare authentication valid', 'green');
  }

  // Validate worker paths exist
  for (const worker of workers) {
    if (!existsSync(worker.path)) {
      errors.push(`Worker path does not exist: ${worker.path}`);
    } else {
      const mainPath = join(worker.path, worker.main);
      if (!existsSync(mainPath) && !options.skipBuild) {
        warnings.push(`Worker main file may not exist: ${mainPath}`);
      }
    }
  }
  if (errors.length === 0) {
    log('✓ All worker paths valid', 'green');
  }

  // Check for required secrets
  if (!options.skipSecrets) {
    const missingSecrets = new Set<string>();
    for (const worker of workers) {
      if (worker.secrets) {
        for (const secret of worker.secrets) {
          missingSecrets.add(secret);
        }
      }
    }

    if (missingSecrets.size > 0) {
      warnings.push(
        `Ensure the following secrets are set: ${Array.from(missingSecrets).join(', ')}`
      );
      warnings.push('Use: wrangler secret put <SECRET_NAME> --env production');
    }
  }

  // Validate environment
  const envConfig = config.getEnvironmentConfig();
  log(`✓ Target environment: ${envConfig.name}`, 'green');

  return {
    valid: errors.length === 0 || options.force,
    errors,
    warnings
  };
}

// ============================================================================
// Worker Build
// ============================================================================

async function buildWorker(worker: WorkerConfig, options: DeployOptions): Promise<boolean> {
  if (options.skipBuild) {
    return true;
  }

  const packageJsonPath = join(worker.path, 'package.json');

  if (!existsSync(packageJsonPath)) {
    log(`  No package.json found, skipping build`, 'dim');
    return true;
  }

  log(`  Building ${worker.name}...`, 'dim');

  // Check for build script
  const packageJson = JSON.parse(readFileSync(packageJsonPath, 'utf-8'));
  if (!packageJson.scripts?.build) {
    log(`  No build script found, skipping`, 'dim');
    return true;
  }

  // Install dependencies
  const installResult = execCommand('npm ci', { cwd: worker.path, silent: true });
  if (!installResult.success) {
    log(`  Failed to install dependencies`, 'red');
    return false;
  }

  // Run build
  const buildResult = execCommand('npm run build', { cwd: worker.path, silent: true });
  if (!buildResult.success) {
    log(`  Build failed`, 'red');
    return false;
  }

  log(`  ✓ Build complete`, 'green');
  return true;
}

// ============================================================================
// Worker Deployment
// ============================================================================

async function deployWorker(
  worker: WorkerConfig,
  environment: Environment,
  options: DeployOptions
): Promise<DeploymentResult> {
  const startTime = Date.now();

  log(`Deploying ${worker.name}...`, 'blue');

  if (options.dryRun) {
    log(`  [DRY RUN] Would deploy ${worker.name}`, 'yellow');
    return {
      worker: worker.name,
      success: true,
      duration: Date.now() - startTime,
      url: `https://${worker.name}.${environment}.workers.dev`
    };
  }

  // Change to worker directory
  const workerDir = worker.path;

  // Check for environment-specific wrangler config
  const wranglerCmd = environment === 'production'
    ? `wrangler deploy --config wrangler.prod.toml`
    : environment === 'staging'
    ? `wrangler deploy --config wrangler.staging.toml`
    : `wrangler deploy --config wrangler.dev.toml`;

  const result = execCommand(wranglerCmd, {
    cwd: workerDir,
    silent: !options.verbose
  });

  const duration = Date.now() - startTime;

  if (result.success) {
    // Extract URL from output
    const urlMatch = result.stdout.match(/https:\/\/[a-zA-Z0-9\-\.]+\.workers\.dev/);
    const url = urlMatch ? urlMatch[0] : undefined;

    logWorker(worker.name, `✓ Deployed successfully (${duration}ms)`, 'green');

    return {
      worker: worker.name,
      success: true,
      duration,
      url
    };
  } else {
    logWorker(worker.name, `✗ Deployment failed (${duration}ms)`, 'red');

    return {
      worker: worker.name,
      success: false,
      duration,
      error: result.stderr || 'Unknown error'
    };
  }
}

// ============================================================================
// Health Check
// ============================================================================

interface HealthCheckResult {
  healthy: boolean;
  responseTime: number;
  error?: string;
}

async function healthCheck(worker: WorkerConfig, url: string): Promise<HealthCheckResult> {
  const startTime = Date.now();

  try {
    const response = await fetch(`${url}/health`, {
      method: 'GET',
      headers: {
        'User-Agent': 'SuperInstance-Deploy/1.0'
      },
      signal: AbortSignal.timeout(30000) // 30 second timeout
    });

    const responseTime = Date.now() - startTime;

    if (response.ok) {
      const body = await response.json();
      if (body.status === 'healthy' || body.status === 'ok') {
        return { healthy: true, responseTime };
      }
    }

    return {
      healthy: false,
      responseTime,
      error: `HTTP ${response.status}`
    };
  } catch (error: any) {
    return {
      healthy: false,
      responseTime: Date.now() - startTime,
      error: error.message
    };
  }
}

async function performHealthChecks(
  results: DeploymentResult[],
  workers: WorkerConfig[],
  options: DeployOptions
): Promise<boolean> {
  if (options.skipHealthCheck) {
    log('Skipping health checks', 'yellow');
    return true;
  }

  logSection('Post-Deployment Health Checks');

  let allHealthy = true;

  for (const result of results) {
    if (!result.success || !result.url) continue;

    const worker = workers.find(w => w.name === result.worker);
    if (!worker) continue;

    log(`Checking ${result.worker}...`, 'dim');

    const check = await healthCheck(worker, result.url);

    if (check.healthy) {
      log(`  ✓ Healthy (${check.responseTime}ms)`, 'green');
    } else {
      log(`  ✗ Unhealthy: ${check.error}`, 'red');
      allHealthy = false;
    }
  }

  return allHealthy;
}

// ============================================================================
// Rollback
// ============================================================================

async function rollbackDeployment(
  failedWorkers: string[],
  environment: Environment
): Promise<boolean> {
  logSection('Rolling Back Failed Deployments');

  for (const workerName of failedWorkers) {
    log(`Rolling back ${workerName}...`, 'yellow');

    // Get previous version from deployment history
    const worker = config.getWorker(workerName);
    if (!worker) {
      log(`  Worker configuration not found`, 'red');
      continue;
    }

    // Rollback using wrangler
    const result = execCommand(
      `wrangler rollback --config wrangler.${environment}.toml`,
      { cwd: worker.path, silent: true }
    );

    if (result.success) {
      log(`  ✓ Rollback complete`, 'green');
    } else {
      log(`  ✗ Rollback failed`, 'red');
    }
  }

  return true;
}

// ============================================================================
// Deployment History
// ============================================================================

interface DeploymentRecord {
  timestamp: number;
  environment: Environment;
  summary: DeploymentSummary;
}

function saveDeploymentHistory(summary: DeploymentSummary): void {
  const historyDir = join(__dirname, '.deployment-history');
  const historyFile = join(historyDir, `${summary.environment}.json`);

  try {
    if (!existsSync(historyDir)) {
      mkdirSync(historyDir, { recursive: true });
    }

    let history: DeploymentRecord[] = [];

    if (existsSync(historyFile)) {
      history = JSON.parse(readFileSync(historyFile, 'utf-8'));
    }

    history.push({
      timestamp: Date.now(),
      environment: summary.environment,
      summary
    });

    // Keep only last 100 deployments
    history = history.slice(-100);

    writeFileSync(historyFile, JSON.stringify(history, null, 2));
  } catch (error) {
    log(`Failed to save deployment history: ${error}`, 'yellow');
  }
}

// ============================================================================
// Main Deployment Flow
// ============================================================================

async function main(): Promise<void> {
  const { environment, options } = parseArgs();

  // Set environment
  config.setEnvironment(environment);

  logSection('SuperInstance.AI - Worker Deployment');
  log(`Environment: ${environment}`, 'cyan');
  log(`Strategy: ${config.getEnvironmentConfig().deploymentStrategy}`, 'cyan');
  log(`Zero Downtime: ${config.getEnvironmentConfig().zeroDowntimeEnabled}`, 'cyan');

  if (options.dryRun) {
    log('DRY RUN MODE - No changes will be made', 'yellow');
  }

  // Get workers to deploy
  let workersToDeploy = config.getWorkersInDeploymentOrder();

  if (options.workers && options.workers.length > 0) {
    const specificWorkers = options.workers
      .map(name => config.getWorker(name))
      .filter((w): w is WorkerConfig => w !== undefined);

    // Maintain deployment order
    const orderedWorkers: WorkerConfig[] = [];
    for (const worker of workersToDeploy) {
      if (specificWorkers.find(w => w.name === worker.name)) {
        orderedWorkers.push(worker);
      }
    }
    workersToDeploy = orderedWorkers;
  }

  log(`\nWorkers to deploy: ${workersToDeploy.map(w => w.name).join(', ')}`, 'white');

  // Pre-deployment validation
  const validation = await validateDeployment(workersToDeploy, options);

  for (const warning of validation.warnings) {
    log(`⚠ ${warning}`, 'yellow');
  }

  if (!validation.valid) {
    log('\nValidation failed:', 'red');
    for (const error of validation.errors) {
      log(`  ✗ ${error}`, 'red');
    }
    log('\nUse --force to skip validation', 'yellow');
    process.exit(1);
  }

  // Build phase
  if (!options.skipBuild) {
    logSection('Building Workers');
    for (const worker of workersToDeploy) {
      const buildSuccess = await buildWorker(worker, options);
      if (!buildSuccess && !options.force) {
        log(`Build failed for ${worker.name}, aborting deployment`, 'red');
        process.exit(1);
      }
    }
  }

  // Deployment phase
  logSection('Deploying Workers');

  const startTime = Date.now();
  const results: DeploymentResult[] = [];
  const failedDeployments: string[] = [];

  if (options.parallel) {
    // Parallel deployment (for workers without dependencies)
    const independentWorkers = workersToDeploy.filter(w => !w.dependencies || w.dependencies.length === 0);
    const dependentWorkers = workersToDeploy.filter(w => w.dependencies && w.dependencies.length > 0);

    // Deploy independent workers in parallel
    log(`Deploying ${independentWorkers.length} independent workers in parallel...`, 'dim');

    const independentPromises = independentWorkers.map(w =>
      deployWorker(w, environment, options)
    );
    const independentResults = await Promise.all(independentPromises);
    results.push(...independentResults);

    // Deploy dependent workers sequentially
    log(`Deploying ${dependentWorkers.length} dependent workers sequentially...`, 'dim');

    for (const worker of dependentWorkers) {
      const result = await deployWorker(worker, environment, options);
      results.push(result);

      if (!result.success) {
        failedDeployments.push(worker.name);
      }
    }
  } else {
    // Sequential deployment
    for (const worker of workersToDeploy) {
      const result = await deployWorker(worker, environment, options);
      results.push(result);

      if (!result.success) {
        failedDeployments.push(worker.name);
      }
    }
  }

  const endTime = Date.now();

  // Health check phase
  const healthChecksPassed = await performHealthChecks(results, workersToDeploy, options);

  // Rollback if needed
  let rollbackPerformed = false;
  if (!healthChecksPassed && config.getEnvironmentConfig().zeroDowntimeEnabled) {
    log('Health checks failed, initiating rollback...', 'red');
    await rollbackDeployment(failedDeployments, environment);
    rollbackPerformed = true;
  }

  // Summary
  logSection('Deployment Summary');

  const successful = results.filter(r => r.success).length;
  const failed = results.filter(r => !r.success).length;

  for (const result of results) {
    const status = result.success ? '✓ Success' : '✗ Failed';
    const color = result.success ? 'green' : 'red';
    logWorker(result.worker, `${status} (${result.duration}ms)`, color);
    if (result.url) {
      log(`  URL: ${result.url}`, 'dim');
    }
  }

  const summary: DeploymentSummary = {
    environment,
    startTime,
    endTime,
    totalDuration: endTime - startTime,
    results,
    successful,
    failed,
    rollbackPerformed
  };

  console.log('');
  log(`Total Duration: ${summary.totalDuration}ms`, 'cyan');
  log(`Successful: ${successful}/${results.length}`, successful === results.length ? 'green' : 'yellow');
  log(`Failed: ${failed}/${results.length}`, failed === 0 ? 'green' : 'red');

  if (rollbackPerformed) {
    log('Rollback was performed due to failures', 'yellow');
  }

  // Save deployment history
  saveDeploymentHistory(summary);

  // Exit with appropriate code
  if (failed > 0 && !rollbackPerformed) {
    process.exit(1);
  } else if (rollbackPerformed) {
    process.exit(2);
  }
}

// ============================================================================
// Run
// ============================================================================

main().catch((error) => {
  log(`Deployment failed with error: ${error.message}`, 'red');
  console.error(error);
  process.exit(1);
});
