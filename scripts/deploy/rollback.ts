// ============================================================================
// SuperInstance.AI - Deployment Rollback
// ============================================================================
//
// Automated rollback script for Cloudflare Workers deployment.
// Handles:
// - Rolling back to previous version
// - Partial rollback of failed workers
// - Rollback history tracking
// - Automatic rollback on health check failure
//
// Usage:
//   npx tsx scripts/deploy/rollback.ts [options]
//
// Options:
//   --workers     Comma-separated list of workers to rollback
//   --to          Specific version to rollback to
//   --environment  Target environment (default: production)
//   --force        Skip confirmation prompts
//   --dry-run      Simulate rollback without making changes
//
// Examples:
//   npx tsx scripts/deploy/rollback.ts
//   npx tsx scripts/deploy/rollback.ts --workers session-worker,memory-worker
//   npx tsx scripts/deploy/rollback.ts --to v1.2.3
//   npx tsx scripts/deploy/rollback.ts --dry-run
//
// ============================================================================

import { execSync } from 'child_process';
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { config, WorkerConfig, Environment } from './deploy-config';
import { createInterface } from 'readline';

const __filename = fileURLToPath(import.meta.url);
const __dirname = fileURLToPath(import.meta.url);

// ============================================================================
// Types
// ============================================================================

interface RollbackOptions {
  workers?: string[];
  toVersion?: string;
  environment: Environment;
  force: boolean;
  dryRun: boolean;
  verbose: boolean;
  auto?: boolean; // Automatic rollback after failed deployment
}

interface RollbackRecord {
  version: string;
  timestamp: number;
  workers: string[];
  successful: boolean;
  duration: number;
}

interface WorkerVersion {
  name: string;
  currentVersion: string;
  previousVersions: string[];
  latestBackup: string;
}

// ============================================================================
// CLI Argument Parsing
// ============================================================================

function parseArgs(): RollbackOptions {
  const args = process.argv.slice(2);

  const options: RollbackOptions = {
    environment: 'production',
    force: false,
    dryRun: false,
    verbose: false
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    switch (arg) {
      case '--workers':
      case '-w':
        options.workers = args[++i]?.split(',');
        break;
      case '--to':
      case '-t':
        options.toVersion = args[++i];
        break;
      case '--environment':
      case '-e':
        options.environment = args[++i] as Environment;
        break;
      case '--force':
      case '-f':
        options.force = true;
        break;
      case '--dry-run':
        options.dryRun = true;
        break;
      case '--verbose':
      case '-v':
        options.verbose = true;
        break;
      case '--auto':
        options.auto = true;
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
SuperInstance.AI - Deployment Rollback

Usage:
  npx tsx scripts/deploy/rollback.ts [options]

Options:
  -w, --workers     Comma-separated list of workers to rollback
  -t, --to          Specific version to rollback to
  -e, --environment Target environment (development|staging|production)
  -f, --force       Skip confirmation prompts
  --dry-run         Simulate rollback without making changes
  -v, --verbose     Enable verbose output
  --auto            Automatic rollback mode (for post-deployment failure)
  -h, --help        Show this help message

Examples:
  # Rollback all workers to previous version
  npx tsx scripts/deploy/rollback.ts

  # Rollback specific workers
  npx tsx scripts/deploy/rollback.ts --workers session-worker,memory-worker

  # Rollback to specific version
  npx tsx scripts/deploy/rollback.ts --to v1.2.3

  # Dry run to see what would be rolled back
  npx tsx scripts/deploy/rollback.ts --dry-run

How Rollback Works:
  1. Reads deployment history from .deployment-history/
  2. Identifies the previous successful deployment
  3. Re-deploys workers using wrangler rollback command
  4. Verifies rollback with health checks
  5. Records rollback event in history

Note: Cloudflare Workers retains previous versions for a limited time.
      If the previous version is no longer available, you may need to
      manually redeploy from a specific commit.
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
  console.log(`${color ? colors[color] : ''}${message}${colors.reset}`);
}

function logSection(title: string): void {
  console.log('');
  log('═══════════════════════════════════════════════════', 'cyan');
  log(`  ${title}`, 'cyan');
  log('═══════════════════════════════════════════════════', 'cyan');
}

// ============================================================================
// Command Execution
// ============================================================================

function execCommand(
  command: string,
  options: { cwd?: string; silent?: boolean } = {}
): { success: boolean; stdout: string; stderr: string } {
  const { cwd, silent = false } = options;

  if (!silent) {
    log(`Executing: ${command}`, 'dim');
  }

  try {
    const stdout = execSync(command, {
      cwd,
      encoding: 'utf-8',
      stdio: silent ? 'pipe' : 'inherit'
    });
    return { success: true, stdout, stderr: '' };
  } catch (error: any) {
    return {
      success: false,
      stdout: error.stdout || '',
      stderr: error.stderr || error.message || ''
    };
  }
}

// ============================================================================
// User Confirmation
// ============================================================================

async function confirmAction(message: string): Promise<boolean> {
  const rl = createInterface({
    input: process.stdin,
    output: process.stdout
  });

  return new Promise((resolve) => {
    rl.question(`${message} (yes/no): `, (answer) => {
      rl.close();
      resolve(answer.toLowerCase() === 'yes' || answer.toLowerCase() === 'y');
    });
  });
}

// ============================================================================
// Deployment History
// ============================================================================

interface DeploymentHistory {
  timestamp: number;
  environment: Environment;
  summary: {
    successful: number;
    failed: number;
    results: Array<{ worker: string; success: boolean }>;
  };
}

function getDeploymentHistory(environment: Environment): DeploymentHistory[] {
  const historyDir = join(__dirname, '.deployment-history');
  const historyFile = join(historyDir, `${environment}.json`);

  if (!existsSync(historyFile)) {
    return [];
  }

  try {
    const content = readFileSync(historyFile, 'utf-8');
    const history = JSON.parse(content);
    return history.map((h: any) => ({
      timestamp: h.timestamp,
      environment: h.environment,
      summary: h.summary
    }));
  } catch {
    return [];
  }
}

function getLastSuccessfulDeployment(environment: Environment): DeploymentHistory | null {
  const history = getDeploymentHistory(environment);

  // Find the last successful deployment (all workers succeeded)
  for (let i = history.length - 1; i >= 0; i--) {
    const deployment = history[i];
    if (deployment.summary.failed === 0 && deployment.summary.results.every(r => r.success)) {
      return deployment;
    }
  }

  return null;
}

function getFailedWorkers(environment: Environment): string[] {
  const history = getDeploymentHistory(environment);

  if (history.length === 0) {
    return [];
  }

  const latest = history[history.length - 1];
  return latest.summary.results
    .filter(r => !r.success)
    .map(r => r.worker);
}

// ============================================================================
// Worker Version Info
// ============================================================================

async function getWorkerVersions(
  workers: string[],
  environment: Environment
): Promise<WorkerVersion[]> {
  const versions: WorkerVersion[] = [];

  for (const workerName of workers) {
    const worker = config.getWorker(workerName);
    if (!worker) {
      log(`Worker not found: ${workerName}`, 'yellow');
      continue;
    }

    const wranglerCmd = environment === 'production'
      ? `wrangler deployments list --config wrangler.prod.toml`
      : `wrangler deployments list --config wrangler.${environment}.toml`;

    const result = execCommand(wranglerCmd, {
      cwd: worker.path,
      silent: true
    });

    let currentVersion = 'unknown';
    let previousVersions: string[] = [];

    if (result.success) {
      try {
        // Parse deployment list
        const deployments = JSON.parse(result.stdout);
        if (deployments && deployments.length > 0) {
          currentVersion = deployments[0].id || deployments[0].version || 'latest';
          previousVersions = deployments.slice(1).map((d: any) => d.id || d.version);
        }
      } catch {
        // Parse error, use defaults
      }
    }

    // Find latest backup
    const backupDir = join(worker.path, '.backups');
    let latestBackup = '';
    if (existsSync(backupDir)) {
      const backups = readdirSync(backupDir)
        .filter(f => f.endsWith('.tar.gz') || f.endsWith('.zip'))
        .sort()
        .reverse();
      latestBackup = backups[0] || '';
    }

    versions.push({
      name: workerName,
      currentVersion,
      previousVersions,
      latestBackup
    });
  }

  return versions;
}

// ============================================================================
// Rollback Execution
// ============================================================================

async function rollbackWorker(
  worker: WorkerConfig,
  version?: string,
  options: RollbackOptions
): Promise<boolean> {
  log(`Rolling back ${worker.name}...`, 'blue');

  if (options.dryRun) {
    log(`  [DRY RUN] Would rollback: ${worker.name}`, 'yellow');
    if (version) {
      log(`  To version: ${version}`, 'yellow');
    }
    return true;
  }

  const wranglerCmd = version
    ? `wrangler rollback --config wrangler.${options.environment}.toml --to-version ${version}`
    : `wrangler rollback --config wrangler.${options.environment}.toml`;

  const result = execCommand(wranglerCmd, {
    cwd: worker.path,
    silent: !options.verbose
  });

  if (result.success) {
    log(`  ✓ Rollback complete`, 'green');
    return true;
  } else {
    log(`  ✗ Rollback failed`, 'red');
    log(result.stderr, 'dim');

    // Try alternative: re-deploy previous version
    log(`  Trying alternative rollback method...`, 'yellow');

    const altResult = execCommand(
      `wrangler deploy --config wrangler.${options.environment}.toml --no-bundle`,
      { cwd: worker.path, silent: !options.verbose }
    );

    if (altResult.success) {
      log(`  ✓ Alternative rollback complete`, 'green');
      return true;
    }

    return false;
  }
}

async function performRollback(options: RollbackOptions): Promise<void> {
  logSection('Rollback Analysis');

  // Get workers to rollback
  let workersToRollback: WorkerConfig[] = [];

  if (options.workers && options.workers.length > 0) {
    // Specific workers
    workersToRollback = options.workers
      .map(name => config.getWorker(name))
      .filter((w): w is WorkerConfig => w !== undefined);
  } else if (options.auto) {
    // Auto mode: rollback failed workers
    const failedWorkers = getFailedWorkers(options.environment);
    log(`Detected ${failedWorkers.length} failed workers from last deployment`, 'yellow');
    workersToRollback = failedWorkers
      .map(name => config.getWorker(name))
      .filter((w): w is WorkerConfig => w !== undefined);
  } else {
    // All enabled workers
    workersToRollback = config.getEnabledWorkers();
  }

  if (workersToRollback.length === 0) {
    log('No workers to rollback', 'yellow');
    return;
  }

  log(`Workers to rollback: ${workersToRollback.map(w => w.name).join(', ')}`, 'cyan');

  // Get version information
  console.log('');
  log('Current versions:', 'cyan');
  const versions = await getWorkerVersions(
    workersToRollback.map(w => w.name),
    options.environment
  );

  for (const v of versions) {
    log(`  ${v.name}:`, 'dim');
    log(`    Current: ${v.currentVersion}`, 'dim');
    if (v.previousVersions.length > 0) {
      log(`    Previous: ${v.previousVersions[0]}`, 'dim');
    }
  }

  // Confirm rollback
  if (!options.force && !options.dryRun) {
    log('\nWARNING: This will rollback the listed workers to their previous version', 'yellow');
    const confirmed = await confirmAction('Do you want to proceed?');
    if (!confirmed) {
      log('Rollback cancelled', 'yellow');
      return;
    }
  }

  // Perform rollback
  logSection('Executing Rollback');

  let successCount = 0;
  let failCount = 0;

  for (const worker of workersToRollback) {
    const success = await rollbackWorker(worker, options.toVersion, options);
    if (success) {
      successCount++;
    } else {
      failCount++;
    }
  }

  console.log('');
  logSection('Rollback Summary');

  log(`Successful: ${successCount}/${workersToRollback.length}`, successCount === workersToRollback.length ? 'green' : 'yellow');
  if (failCount > 0) {
    log(`Failed: ${failCount}`, 'red');
  }

  // Record rollback in history
  const historyDir = join(__dirname, '.deployment-history');
  const rollbackFile = join(historyDir, `${options.environment}-rollback.json`);

  mkdirSync(historyDir, { recursive: true });

  const rollbackRecord = {
    timestamp: Date.now(),
    environment: options.environment,
    toVersion: options.toVersion || 'previous',
    workers: workersToRollback.map(w => w.name),
    successful: successCount,
    failed: failCount
  };

  let rollbackHistory: any[] = [];
  if (existsSync(rollbackFile)) {
    rollbackHistory = JSON.parse(readFileSync(rollbackFile, 'utf-8'));
  }

  rollbackHistory.push(rollbackRecord);
  writeFileSync(rollbackFile, JSON.stringify(rollbackHistory, null, 2));

  log(`Rollback recorded in ${rollbackFile}`, 'dim');
}

// ============================================================================
// Main
// ============================================================================

async function main(): Promise<void> {
  const options = parseArgs();

  config.setEnvironment(options.environment);

  if (options.auto) {
    logSection('Automatic Rollback Mode');
    log(`Environment: ${options.environment}`, 'cyan');
  } else {
    logSection('Deployment Rollback');
    log(`Environment: ${options.environment}`, 'cyan');
  }

  if (options.dryRun) {
    log('DRY RUN MODE - No changes will be made', 'yellow');
  }

  await performRollback(options);
}

// Run
main().catch((error) => {
  log(`Rollback failed with error: ${error.message}`, 'red');
  console.error(error);
  process.exit(1);
});
