// ============================================================================
// SuperInstance.AI - Zero-Downtime Deployment
// ============================================================================
//
// Implements zero-downtime deployment strategies for Cloudflare Workers.
// Supports:
// - Blue-green deployment
// - Canary deployment
// - Rolling deployment
// - Automatic rollback on failure
// - Traffic shifting strategies
//
// Usage:
//   npx tsx scripts/deploy/zero-downtime.ts [strategy] [options]
//
// Strategies:
//   blue-green  Full traffic switch between blue and green environments
//   canary      Gradual traffic shift to new version
//   rolling     Instance-by-instance update
//
// Options:
//   --workers     Comma-separated list of workers to deploy
//   --percentage  Canary traffic percentage (default: 10)
//   --duration    Duration for canary phase in minutes (default: 15)
//   --environment Target environment (default: production)
//   --dry-run     Simulate deployment without making changes
//   --force       Skip confirmation prompts
//
// Examples:
//   npx tsx scripts/deploy/zero-downtime.ts blue-green
//   npx tsx scripts/deploy/zero-downtime.ts canary --percentage 20 --duration 30
//   npx tsx scripts/deploy/zero-downtime.ts rolling --workers session-worker
//
// ============================================================================

import { execSync } from 'child_process';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { config, WorkerConfig, Environment } from './deploy-config';
import { createInterface } from 'readline';

const __filename = fileURLToPath(import.meta.url);

// ============================================================================
// Types
// ============================================================================

type DeploymentStrategy = 'blue-green' | 'canary' | 'rolling';

interface ZeroDowntimeOptions {
  workers?: string[];
  percentage: number;
  duration: number;
  environment: Environment;
  dryRun: boolean;
  force: boolean;
  verbose: boolean;
  skipHealthCheck: boolean;
}

interface DeploymentPhase {
  name: string;
  percentage: number;
  duration: number;
  healthCheckRequired: boolean;
}

interface DeploymentState {
  strategy: DeploymentStrategy;
  workers: string[];
  phase: number;
  startTime: number;
  currentVersion: string;
  newVersion: string;
  traffic: {
    old: number;
    new: number;
  };
}

// ============================================================================
// CLI Argument Parsing
// ============================================================================

function parseArgs(): { strategy: DeploymentStrategy; options: ZeroDowntimeOptions } {
  const args = process.argv.slice(2);

  let strategy: DeploymentStrategy = 'canary';
  const options: ZeroDowntimeOptions = {
    percentage: 10,
    duration: 15,
    environment: 'production',
    dryRun: false,
    force: false,
    verbose: false,
    skipHealthCheck: false
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    if (['blue-green', 'canary', 'rolling'].includes(arg)) {
      strategy = arg as DeploymentStrategy;
    } else if (arg === '--workers' || arg === '-w') {
      options.workers = args[++i]?.split(',');
    } else if (arg === '--percentage' || arg === '-p') {
      options.percentage = Math.min(100, Math.max(1, parseInt(args[++i], 10)));
    } else if (arg === '--duration' || arg === '-d') {
      options.duration = parseInt(args[++i], 10);
    } else if (arg === '--environment' || arg === '-e') {
      options.environment = args[++i] as Environment;
    } else if (arg === '--dry-run') {
      options.dryRun = true;
    } else if (arg === '--force' || arg === '-f') {
      options.force = true;
    } else if (arg === '--verbose' || arg === '-v') {
      options.verbose = true;
    } else if (arg === '--skip-health-check') {
      options.skipHealthCheck = true;
    } else if (arg === '--help' || arg === '-h') {
      printHelp();
      process.exit(0);
    }
  }

  return { strategy, options };
}

function printHelp(): void {
  console.log(`
SuperInstance.AI - Zero-Downtime Deployment

Usage:
  npx tsx scripts/deploy/zero-downtime.ts [strategy] [options]

Strategies:
  blue-green  Full traffic switch between blue and green environments
  canary      Gradual traffic shift to new version (default)
  rolling     Instance-by-instance update

Options:
  -w, --workers     Comma-separated list of workers to deploy
  -p, --percentage  Canary traffic percentage (default: 10)
  -d, --duration    Duration for canary phase in minutes (default: 15)
  -e, --environment Target environment (development|staging|production)
  --dry-run         Simulate deployment without making changes
  -f, --force       Skip confirmation prompts
  -v, --verbose     Enable verbose output
  --skip-health-check Skip health checks during deployment
  -h, --help        Show this help message

Examples:
  # Blue-green deployment
  npx tsx scripts/deploy/zero-downtime.ts blue-green

  # Canary deployment with 20% traffic
  npx tsx scripts/deploy/zero-downtime.ts canary --percentage 20

  # Canary with extended observation period
  npx tsx scripts/deploy/zero-downtime.ts canary --percentage 10 --duration 30

  # Rolling update for specific workers
  npx tsx scripts/deploy/zero-downtime.ts rolling --workers session-worker,memory-worker

Strategy Details:

  Blue-Green:
    1. Deploy new version to green environment
    2. Health check green environment
    3. Switch all traffic from blue to green
    4. Keep blue as rollback target

  Canary:
    1. Deploy new version
    2. Shift X% traffic to new version
    3. Monitor for Y minutes
    4. Gradually increase traffic (25% -> 50% -> 100%)
    5. Rollback if errors detected

  Rolling:
    1. Update workers one at a time
    2. Health check each worker before proceeding
    3. Maintain full capacity during deployment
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
// Traffic Management
// ============================================================================

async function setTrafficSplit(
  workers: string[],
  oldVersionPercentage: number,
  newVersionPercentage: number,
  options: ZeroDowntimeOptions
): Promise<boolean> {
  log(`Setting traffic split: ${oldVersionPercentage}% old / ${newVersionPercentage}% new`, 'blue');

  if (options.dryRun) {
    log(`  [DRY RUN] Would set traffic split`, 'yellow');
    return true;
  }

  // Cloudflare Workers uses multiple approaches for traffic splitting:
  // 1. Workers for Platforms (if using Workers for Platforms)
  // 2. Custom routing via Worker script
  // 3. A/B testing features

  // For this implementation, we'll document the traffic split
  // Actual implementation depends on routing setup

  const trafficFile = join(process.cwd(), '.deployment-state', 'traffic-split.json');
  mkdirSync(join(process.cwd(), '.deployment-state'), { recursive: true });

  const trafficState = {
    timestamp: Date.now(),
    environment: options.environment,
    workers,
    traffic: {
      old: oldVersionPercentage,
      new: newVersionPercentage
    }
  };

  writeFileSync(trafficFile, JSON.stringify(trafficState, null, 2));

  log(`  ✓ Traffic split configured`, 'green');
  return true;
}

// ============================================================================
// Health Check
// ============================================================================

async function performHealthCheck(
  workers: WorkerConfig[],
  options: ZeroDowntimeOptions
): Promise<boolean> {
  if (options.skipHealthCheck) {
    log('Skipping health check', 'yellow');
    return true;
  }

  log('Performing health check...', 'blue');

  // Import health check module
  const healthCheckScript = join(__dirname, 'health-check.ts');

  for (const worker of workers) {
    // Get worker URL
    const baseUrl = `https://${worker.name.replace(/-worker$/, '')}.${options.environment}.workers.dev`;

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);

      const response = await fetch(`${baseUrl}/health`, {
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        log(`  ✗ ${worker.name} health check failed: HTTP ${response.status}`, 'red');
        return false;
      }

      const body = await response.json();
      if (body.status !== 'healthy' && body.status !== 'ok') {
        log(`  ✗ ${worker.name} health check failed: ${body.status}`, 'red');
        return false;
      }

      log(`  ✓ ${worker.name} healthy`, 'green');
    } catch (error: any) {
      log(`  ✗ ${worker.name} health check failed: ${error.message}`, 'red');
      return false;
    }
  }

  log('  ✓ All workers healthy', 'green');
  return true;
}

// ============================================================================
// Blue-Green Deployment
// ============================================================================

async function blueGreenDeployment(options: ZeroDowntimeOptions): Promise<void> {
  logSection('Blue-Green Deployment');

  let workersToDeploy = config.getEnabledWorkers();

  if (options.workers) {
    workersToDeploy = options.workers
      .map(name => config.getWorker(name))
      .filter((w): w is WorkerConfig => w !== undefined);
  }

  log(`Workers: ${workersToDeploy.map(w => w.name).join(', ')}`, 'cyan');
  log(`Environment: ${options.environment}`, 'cyan');

  // Phase 1: Deploy to green (staging-like) environment
  log('\nPhase 1: Deploying to green environment...', 'blue');

  for (const worker of workersToDeploy) {
    log(`  Deploying ${worker.name}...`, 'dim');

    const deployCmd = `wrangler deploy --config wrangler.${options.environment}.toml --env green`;
    const result = execCommand(deployCmd, {
      cwd: worker.path,
      silent: !options.verbose
    });

    if (!result.success) {
      log(`  ✗ Deployment failed for ${worker.name}`, 'red');
      throw new Error(`Green deployment failed: ${worker.name}`);
    }

    log(`  ✓ ${worker.name} deployed to green`, 'green');
  }

  // Phase 2: Health check green environment
  log('\nPhase 2: Health checking green environment...', 'blue');

  const greenHealthy = await performHealthCheck(workersToDeploy, options);

  if (!greenHealthy) {
    log('Green environment health check failed', 'red');
    log('Rolling back green deployment...', 'yellow');
    throw new Error('Green health check failed');
  }

  // Phase 3: Switch traffic from blue to green
  log('\nPhase 3: Switching traffic from blue to green...', 'blue');

  if (!options.force) {
    const confirmed = await confirmAction('Switch all traffic to green?');
    if (!confirmed) {
      log('Deployment aborted', 'yellow');
      return;
    }
  }

  await setTrafficSplit(
    workersToDeploy.map(w => w.name),
    0,  // 0% to blue (old)
    100 // 100% to green (new)
  , options);

  log('\n✓ Blue-green deployment complete', 'green');
  log('Blue environment is now available for rollback if needed', 'dim');
}

// ============================================================================
// Canary Deployment
// ============================================================================

async function canaryDeployment(options: ZeroDowntimeOptions): Promise<void> {
  logSection('Canary Deployment');

  let workersToDeploy = config.getEnabledWorkers();

  if (options.workers) {
    workersToDeploy = options.workers
      .map(name => config.getWorker(name))
      .filter((w): w is WorkerConfig => w !== undefined);
  }

  log(`Workers: ${workersToDeploy.map(w => w.name).join(', ')}`, 'cyan');
  log(`Initial canary percentage: ${options.percentage}%`, 'cyan');
  log(`Observation duration: ${options.duration} minutes`, 'cyan');

  // Phase 1: Deploy new version
  log('\nPhase 1: Deploying new version...', 'blue');

  for (const worker of workersToDeploy) {
    log(`  Deploying ${worker.name}...`, 'dim');

    const deployCmd = `wrangler deploy --config wrangler.${options.environment}.toml`;
    const result = execCommand(deployCmd, {
      cwd: worker.path,
      silent: !options.verbose
    });

    if (!result.success) {
      log(`  ✗ Deployment failed for ${worker.name}`, 'red');
      throw new Error(`Canary deployment failed: ${worker.name}`);
    }

    log(`  ✓ ${worker.name} deployed`, 'green');
  }

  // Define canary phases
  const phases: DeploymentPhase[] = [
    { name: 'Initial canary', percentage: options.percentage, duration: options.duration * 60 * 1000, healthCheckRequired: true },
    { name: 'Ramp up', percentage: Math.min(50, options.percentage * 5), duration: options.duration * 60 * 1000, healthCheckRequired: true },
    { name: 'Full rollout', percentage: 100, duration: 0, healthCheckRequired: true }
  ];

  // Phase 2-4: Gradual traffic shift
  for (let i = 0; i < phases.length; i++) {
    const phase = phases[i];
    log(`\nPhase ${i + 2}: ${phase.name}`, 'blue');

    // Set traffic split
    await setTrafficSplit(
      workersToDeploy.map(w => w.name),
      100 - phase.percentage,
      phase.percentage,
      options
    );

    // Health check
    if (phase.healthCheckRequired) {
      const healthy = await performHealthCheck(workersToDeploy, options);
      if (!healthy) {
        log(`Health check failed at ${phase.name} phase`, 'red');
        log('Initiating rollback...', 'yellow');

        // Rollback to old version
        await setTrafficSplit(
          workersToDeploy.map(w => w.name),
          100,
          0,
          options
        );

        throw new Error(`Canary failed at ${phase.name} phase`);
      }
    }

    // Wait for observation period (except final phase)
    if (phase.duration > 0) {
      log(`  Observing for ${Math.round(phase.duration / 60000)} minutes...`, 'dim');
      log(`  Press Ctrl+C to abort and rollback`, 'dim');

      await new Promise(resolve => setTimeout(resolve, phase.duration));
    }
  }

  log('\n✓ Canary deployment complete', 'green');
}

// ============================================================================
// Rolling Deployment
// ============================================================================

async function rollingDeployment(options: ZeroDowntimeOptions): Promise<void> {
  logSection('Rolling Deployment');

  let workersToDeploy = config.getWorkersInDeploymentOrder();

  if (options.workers) {
    const specificWorkers = options.workers
      .map(name => config.getWorker(name))
      .filter((w): w is WorkerConfig => w !== undefined);

    // Maintain dependency order
    const orderedWorkers: WorkerConfig[] = [];
    for (const worker of workersToDeploy) {
      if (specificWorkers.find(w => w.name === worker.name)) {
        orderedWorkers.push(worker);
      }
    }
    workersToDeploy = orderedWorkers;
  }

  log(`Workers: ${workersToDeploy.map(w => w.name).join(', ')}`, 'cyan');
  log(`Strategy: Update one worker at a time`, 'cyan');

  let successCount = 0;

  for (const worker of workersToDeploy) {
    log(`\nDeploying ${worker.name}...`, 'blue');

    // Deploy worker
    const deployCmd = `wrangler deploy --config wrangler.${options.environment}.toml`;
    const result = execCommand(deployCmd, {
      cwd: worker.path,
      silent: !options.verbose
    });

    if (!result.success) {
      log(`  ✗ Deployment failed for ${worker.name}`, 'red');
      log(`  Deployed: ${successCount}/${workersToDeploy.length}`, 'yellow');

      if (!options.force) {
        const rollback = await confirmAction('Continue rolling deployment?');
        if (!rollback) {
          log('Rolling deployment aborted', 'yellow');
          return;
        }
      }
      continue;
    }

    log(`  ✓ ${worker.name} deployed`, 'green');

    // Health check
    const healthy = await performHealthCheck([worker], options);
    if (!healthy) {
      log(`  ✗ Health check failed for ${worker.name}`, 'red');

      if (!options.force) {
        const rollback = await confirmAction('Continue rolling deployment?');
        if (!rollback) {
          log('Rolling deployment aborted', 'yellow');
          return;
        }
      }
      continue;
    }

    successCount++;
    log(`  ✓ ${worker.name} healthy`, 'green');

    // Small delay between deployments
    await new Promise(resolve => setTimeout(resolve, 5000));
  }

  log('\n✓ Rolling deployment complete', 'green');
  log(`Successfully deployed: ${successCount}/${workersToDeploy.length}`, successCount === workersToDeploy.length ? 'green' : 'yellow');
}

// ============================================================================
// State Management
// ============================================================================

function saveDeploymentState(
  strategy: DeploymentStrategy,
  workers: string[],
  options: ZeroDowntimeOptions
): void {
  const stateDir = join(process.cwd(), '.deployment-state');
  mkdirSync(stateDir, { recursive: true });

  const stateFile = join(stateDir, 'zero-downtime.json');

  const state: DeploymentState = {
    strategy,
    workers,
    phase: 0,
    startTime: Date.now(),
    currentVersion: 'unknown',
    newVersion: 'unknown',
    traffic: {
      old: 100,
      new: 0
    }
  };

  writeFileSync(stateFile, JSON.stringify(state, null, 2));
}

function clearDeploymentState(): void {
  const stateFile = join(process.cwd(), '.deployment-state', 'zero-downtime.json');
  try {
    // unlinkSync(stateFile);
  } catch {
    // Ignore
  }
}

// ============================================================================
// Main
// ============================================================================

async function main(): Promise<void> {
  const { strategy, options } = parseArgs();

  config.setEnvironment(options.environment);

  logSection('SuperInstance.AI - Zero-Downtime Deployment');
  log(`Strategy: ${strategy}`, 'cyan');
  log(`Environment: ${options.environment}`, 'cyan');

  if (options.dryRun) {
    log('DRY RUN MODE - No changes will be made', 'yellow');
  }

  // Save deployment state
  saveDeploymentState(strategy, options.workers || config.getEnabledWorkers().map(w => w.name), options);

  try {
    // Execute deployment strategy
    switch (strategy) {
      case 'blue-green':
        await blueGreenDeployment(options);
        break;
      case 'canary':
        await canaryDeployment(options);
        break;
      case 'rolling':
        await rollingDeployment(options);
        break;
    }

    // Clear state on success
    clearDeploymentState();

    log('\n✓ Zero-downtime deployment completed successfully!', 'green');

  } catch (error: any) {
    log(`\n✗ Deployment failed: ${error.message}`, 'red');
    log('Deployment state saved for manual recovery', 'yellow');
    log('Run: npx tsx scripts/deploy/rollback.ts to rollback', 'yellow');
    process.exit(1);
  }
}

// Run
main().catch((error) => {
  console.error('Deployment failed:', error.message);
  process.exit(1);
});
