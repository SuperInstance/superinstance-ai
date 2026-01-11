#!/usr/bin/env tsx
/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * Deploy Workers Script
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Orchestrates deployment of Cloudflare Workers with health checks,
 * rollback capabilities, and multi-environment support.
 *
 * Usage:
 *   tsx scripts/ci/deploy-workers.ts [options]
 *
 * Options:
 *   --environment   Target environment: dev, staging, production (default: staging)
 *   --worker        Deploy only specific worker
 *   --skip-health   Skip post-deployment health checks
 *   --dry-run       Show what would be deployed without deploying
 *   --verbose       Verbose output
 *
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { execSync, spawn } from 'child_process';
import { existsSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'fs';
import { dirname, join, basename } from 'path';
import { fileURLToPath } from 'url';
import { promisify } from 'util';

const execAsync = promisify(execSync);

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT = join(__dirname, '../..');

// ═══════════════════════════════════════════════════════════════════════════════
// Types
// ═══════════════════════════════════════════════════════════════════════════════

type Environment = 'dev' | 'staging' | 'production';

interface DeployOptions {
  environment: Environment;
  filter?: string;
  skipHealth: boolean;
  dryRun: boolean;
  verbose: boolean;
  parallel: number;
}

interface WorkerConfig {
  name: string;
  path: string;
  wranglerConfig?: {
    name: string;
    main?: string;
    compatibility_date?: string;
    vars?: Record<string, string>;
    env?: Record<string, any>;
  };
}

interface DeploymentResult {
  worker: string;
  success: boolean;
  duration: number;
  previousVersion?: string;
  newVersion?: string;
  error?: Error;
}

interface HealthCheckResult {
  worker: string;
  healthy: boolean;
  responseTime?: number;
  error?: string;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Configuration
// ═══════════════════════════════════════════════════════════════════════════════

const DEFAULT_OPTIONS: DeployOptions = {
  environment: 'staging',
  skipHealth: false,
  dryRun: false,
  verbose: false,
  parallel: 3,
};

const WORKER_DIRS = [
  'backend/workers/gateway',
  'backend/workers/session',
  'backend/workers/memory',
  'backend/workers/escalation',
  'backend/workers/multi-model-router',
  'backend/workers/training-collector',
  'backend/workers/mcp-server',
  'backend/workers/godot-integration',
  'backend/workers/gamification',
  'backend/workers/bazaar-marketplace',
  'backend/workers/agent-director',
  'backend/workers/smart-scheduler',
  'backend/workers/batch-processor',
  'backend/workers/gpu-orchestrator',
  'backend/workers/asset-audio',
  'backend/workers/asset-3d',
  'backend/workers/asset-2d',
  'backend/workers/godot-project-gen',
];

// ═══════════════════════════════════════════════════════════════════════════════
// Utilities
// ═══════════════════════════════════════════════════════════════════════════════

function log(message: string, level: 'info' | 'warn' | 'error' | 'success' = 'info'): void {
  const timestamp = new Date().toISOString();
  const prefix = {
    info: '\x1b[36m[INFO]\x1b[0m',
    warn: '\x1b[33m[WARN]\x1b[0m',
    error: '\x1b[31m[ERROR]\x1b[0m',
    success: '\x1b[32m[SUCCESS]\x1b[0m',
  }[level];
  console.log(`${timestamp} ${prefix} ${message}`);
}

async function exec(
  command: string,
  options: { cwd?: string; env?: Record<string, string>; silent?: boolean } = {}
): Promise<{ stdout: string; stderr: string }> {
  const { cwd = ROOT, env = {}, silent = false } = options;

  if (DEFAULT_OPTIONS.verbose || !silent) {
    log(`Executing: ${command}${cwd ? ` (in ${cwd})` : ''}`);
  }

  return new Promise((resolve, reject) => {
    const proc = spawn(command, {
      cwd,
      shell: true,
      stdio: silent ? 'pipe' : 'inherit',
      env: { ...process.env, ...env },
    });

    let stdout = '';
    let stderr = '';

    if (silent) {
      proc.stdout?.on('data', (data) => {
        stdout += data.toString();
      });
      proc.stderr?.on('data', (data) => {
        stderr += data.toString();
      });
    }

    proc.on('close', (code) => {
      if (code === 0) {
        resolve({ stdout, stderr });
      } else {
        reject(new Error(`Command failed with exit code ${code}: ${command}\n${stderr}`));
      }
    });

    proc.on('error', (error) => {
      reject(error);
    });
  });
}

function parseWranglerConfig(workerPath: string): WorkerConfig['wranglerConfig'] | undefined {
  const configPath = join(workerPath, 'wrangler.toml');
  if (!existsSync(configPath)) {
    return undefined;
  }

  // Simple TOML parser (for basic configs)
  const content = readFileSync(configPath, 'utf-8');
  const config: any = { name: '' };

  let currentSection = '';
  for (const line of content.split('\n')) {
    const trimmed = line.trim();

    // Skip comments and empty lines
    if (!trimmed || trimmed.startsWith('#')) continue;

    // Section headers
    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      currentSection = trimmed.slice(1, -1);
      continue;
    }

    // Key-value pairs
    const match = trimmed.match(/^(\w+)\s*=\s*"?(.*?)"?$/);
    if (match) {
      const [, key, value] = match;
      const numValue = parseFloat(value);
      const finalValue = isNaN(numValue) ? value.replace(/^"|"$/g, '') : numValue;

      if (currentSection) {
        if (!config[currentSection]) config[currentSection] = {};
        config[currentSection][key] = finalValue;
      } else {
        config[key] = finalValue;
      }
    }
  }

  return config;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Worker Discovery
// ═══════════════════════════════════════════════════════════════════════════════

function discoverWorkers(): WorkerConfig[] {
  const workers: WorkerConfig[] = [];

  for (const workerDir of WORKER_DIRS) {
    const fullPath = join(ROOT, workerDir);
    if (!existsSync(fullPath)) continue;

    const wranglerConfig = parseWranglerConfig(fullPath);
    workers.push({
      name: wranglerConfig?.name || basename(workerDir),
      path: fullPath,
      wranglerConfig,
    });
  }

  return workers;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Deployment Functions
// ═══════════════════════════════════════════════════════════════════════════════

async function backupWorker(worker: WorkerConfig, environment: Environment): Promise<string> {
  const backupDir = join(ROOT, '.deploy-backups', environment, worker.name);
  if (!existsSync(backupDir)) {
    mkdirSync(backupDir, { recursive: true });
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupPath = join(backupDir, `backup-${timestamp}.txt`);

  // Store current version info
  const version = {
    timestamp: new Date().toISOString(),
    commit: process.env.GITHUB_SHA || 'unknown',
    worker: worker.name,
  };

  writeFileSync(backupPath, JSON.stringify(version, null, 2));
  return backupPath;
}

async function deployWorker(
  worker: WorkerConfig,
  options: DeployOptions
): Promise<DeploymentResult> {
  const startTime = Date.now();

  try {
    log(`Deploying ${worker.name} to ${options.environment}...`, 'info');

    if (options.dryRun) {
      log(`[DRY RUN] Would deploy ${worker.name}`, 'warn');
      return {
        worker: worker.name,
        success: true,
        duration: Date.now() - startTime,
      };
    }

    // Backup current version
    const backupPath = await backupWorker(worker, options.environment);

    // Build if needed
    const packageJsonPath = join(worker.path, 'package.json');
    if (existsSync(packageJsonPath)) {
      try {
        await exec('pnpm install', { cwd: worker.path, silent: true });
        await exec('pnpm build', { cwd: worker.path, silent: true });
      } catch {
        // Build might not exist or failed, continue anyway
      }
    }

    // Deploy with wrangler
    const envFlag = options.environment === 'production' ? '' : `--env ${options.environment}`;
    const command = `npx wrangler deploy ${envFlag}`;

    await exec(command, {
      cwd: worker.path,
      env: {
        CLOUDFLARE_API_TOKEN: process.env.CLOUDFLARE_API_TOKEN || '',
        CLOUDFLARE_ACCOUNT_ID: process.env.CLOUDFLARE_ACCOUNT_ID || '',
      },
      silent: !options.verbose,
    });

    const duration = Date.now() - startTime;
    log(`Deployed ${worker.name} in ${duration}ms`, 'success');

    return {
      worker: worker.name,
      success: true,
      duration,
      previousVersion: backupPath,
      newVersion: process.env.GITHUB_SHA || 'dev',
    };
  } catch (error: any) {
    const duration = Date.now() - startTime;
    log(`Failed to deploy ${worker.name}: ${error.message}`, 'error');

    return {
      worker: worker.name,
      success: false,
      duration,
      error,
    };
  }
}

async function deployWorkersParallel(
  workers: WorkerConfig[],
  options: DeployOptions
): Promise<DeploymentResult[]> {
  const results: DeploymentResult[] = [];
  const maxConcurrency = options.parallel;
  let currentIndex = 0;

  const deployNext = async (): Promise<void> => {
    if (currentIndex >= workers.length) return;

    const worker = workers[currentIndex++];
    const result = await deployWorker(worker, options);
    results.push(result);

    await deployNext();
  };

  const workersArr = Array.from({ length: Math.min(maxConcurrency, workers.length) }, () =>
    deployNext().catch(err => log(`Worker error: ${err.message}`, 'error'))
  );

  await Promise.all(workersArr);
  return results;
}

async function deployWorkersSequential(
  workers: WorkerConfig[],
  options: DeployOptions
): Promise<DeploymentResult[]> {
  const results: DeploymentResult[] = [];

  for (const worker of workers) {
    const result = await deployWorker(worker, options);
    results.push(result);

    if (!result.success) {
      log(`Stopping deployment due to failure: ${worker.name}`, 'error');
      break;
    }
  }

  return results;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Health Checks
// ═══════════════════════════════════════════════════════════════════════════════

async function healthCheckWorker(
  worker: WorkerConfig,
  environment: Environment
): Promise<HealthCheckResult> {
  const startTime = Date.now();

  try {
    // Get worker URL based on environment
    const subdomain = {
      dev: `${worker.name}.dev`,
      staging: `${worker.name}.staging`,
      production: `${worker.name}.production`,
    }[environment];

    const url = `https://${subdomain}.workers.dev`;

    // Simple fetch health check
    const response = await fetch(`${url}/health`, {
      method: 'GET',
      signal: AbortSignal.timeout(10000),
    });

    const responseTime = Date.now() - startTime;

    return {
      worker: worker.name,
      healthy: response.ok,
      responseTime,
    };
  } catch (error: any) {
    return {
      worker: worker.name,
      healthy: false,
      error: error.message,
    };
  }
}

async function runHealthChecks(
  workers: WorkerConfig[],
  environment: Environment
): Promise<HealthCheckResult[]> {
  const results: HealthCheckResult[] = [];

  log('Running health checks...', 'info');

  for (const worker of workers) {
    const result = await healthCheckWorker(worker, environment);
    results.push(result);

    if (result.healthy) {
      log(`✓ ${worker.name} is healthy (${result.responseTime}ms)`, 'success');
    } else {
      log(`✗ ${worker.name} health check failed: ${result.error || 'Unknown error'}`, 'warn');
    }
  }

  return results;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Rollback
// ═══════════════════════════════════════════════════════════════════════════════

async function rollbackWorker(worker: WorkerConfig, environment: Environment): Promise<boolean> {
  const backupDir = join(ROOT, '.deploy-backups', environment, worker.name);
  if (!existsSync(backupDir)) {
    log(`No backup found for ${worker.name}`, 'warn');
    return false;
  }

  try {
    // Find latest backup
    const backups = require('fs').readdirSync(backupDir)
      .filter((f: string) => f.startsWith('backup-'))
      .sort()
      .reverse();

    if (backups.length === 0) {
      log(`No backups found for ${worker.name}`, 'warn');
      return false;
    }

    const latestBackup = join(backupDir, backups[0]);
    const backupData = JSON.parse(readFileSync(latestBackup, 'utf-8'));

    log(`Rolling back ${worker.name} to ${backupData.timestamp}`, 'info');

    // Deploy previous version
    const envFlag = environment === 'production' ? '' : `--env ${environment}`;
    const command = `npx wrangler rollback ${envFlag}`;

    await exec(command, {
      cwd: worker.path,
      env: {
        CLOUDFLARE_API_TOKEN: process.env.CLOUDFLARE_API_TOKEN || '',
        CLOUDFLARE_ACCOUNT_ID: process.env.CLOUDFLARE_ACCOUNT_ID || '',
      },
    });

    log(`Rolled back ${worker.name} successfully`, 'success');
    return true;
  } catch (error: any) {
    log(`Failed to rollback ${worker.name}: ${error.message}`, 'error');
    return false;
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// Main
// ═══════════════════════════════════════════════════════════════════════════════

async function main(): Promise<void> {
  // Parse arguments
  const args = process.argv.slice(2);
  const options: DeployOptions = { ...DEFAULT_OPTIONS };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    switch (arg) {
      case '--environment':
      case '-e':
        options.environment = args[++i] as Environment;
        break;
      case '--worker':
      case '-w':
        options.filter = args[++i];
        break;
      case '--skip-health':
        options.skipHealth = true;
        break;
      case '--dry-run':
      case '-d':
        options.dryRun = true;
        break;
      case '--verbose':
      case '-v':
        options.verbose = true;
        break;
      case '--parallel':
      case '-p':
        options.parallel = parseInt(args[++i]);
        break;
      case '--help':
      case '-h':
        console.log(`
Deploy Workers - Cloudflare Workers Deployment Orchestrator

Usage: tsx scripts/ci/deploy-workers.ts [options]

Options:
  --environment, -e  Target environment: dev, staging, production (default: staging)
  --worker, -w       Deploy only specific worker
  --skip-health      Skip post-deployment health checks
  --dry-run, -d      Show what would be deployed without deploying
  --verbose, -v      Verbose output
  --parallel, -p     Number of parallel deployments
  --help, -h         Show this help message

Environment Variables:
  CLOUDFLARE_API_TOKEN     Cloudflare API token
  CLOUDFLARE_ACCOUNT_ID    Cloudflare account ID
        `);
        process.exit(0);
    }
  }

  log(`Starting deployment to ${options.environment}...`, 'info');

  if (options.dryRun) {
    log('DRY RUN MODE - No actual deployments will be made', 'warn');
  }

  // Discover workers
  let workers = discoverWorkers();

  // Filter if requested
  if (options.filter) {
    workers = workers.filter(w =>
      w.name.includes(options.filter!) ||
      w.path.includes(options.filter!)
    );
    log(`Filtering to ${workers.length} workers matching "${options.filter}"`, 'info');
  }

  if (workers.length === 0) {
    log('No workers found to deploy', 'warn');
    process.exit(0);
  }

  log(`Found ${workers.length} workers to deploy`, 'info');

  // Verify credentials
  if (!options.dryRun) {
    if (!process.env.CLOUDFLARE_API_TOKEN) {
      log('Warning: CLOUDFLARE_API_TOKEN not set', 'warn');
    }
    if (!process.env.CLOUDFLARE_ACCOUNT_ID) {
      log('Warning: CLOUDFLARE_ACCOUNT_ID not set', 'warn');
    }
  }

  // Deploy workers
  const startTime = Date.now();
  let results: DeploymentResult[];

  if (options.parallel > 1) {
    results = await deployWorkersParallel(workers, options);
  } else {
    results = await deployWorkersSequential(workers, options);
  }

  const duration = Date.now() - startTime;

  // Print summary
  log('', 'info');
  log('Deployment Summary', 'info');
  log('═══════════════════════', 'info');
  log(`Duration: ${duration}ms`, 'info');
  log(`Deployed: ${results.filter(r => r.success).length}/${results.length}`, 'info');

  const failures = results.filter(r => !r.success);
  if (failures.length > 0) {
    log('', 'error');
    log(`Failed deployments (${failures.length}):`, 'error');
    for (const failure of failures) {
      log(`  - ${failure.worker}: ${failure.error?.message || 'Unknown error'}`, 'error');
    }
  }

  // Run health checks
  if (!options.skipHealth && results.every(r => r.success)) {
    const deployedWorkers = workers.filter((w, i) => results[i].success);
    const healthResults = await runHealthChecks(deployedWorkers, options.environment);

    const unhealthy = healthResults.filter(r => !r.healthy);
    if (unhealthy.length > 0) {
      log('', 'warn');
      log('Some workers are unhealthy after deployment', 'warn');
      log('Consider rolling back:', 'warn');
      for (const result of unhealthy) {
        log(`  - ${result.worker}`, 'warn');
      }
    }
  }

  // Exit with appropriate code
  if (failures.length > 0) {
    process.exit(1);
  }

  log('Deployment completed successfully!', 'success');
}

main().catch(error => {
  log(`Fatal error: ${error.message}`, 'error');
  console.error(error);
  process.exit(1);
});
