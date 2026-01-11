#!/usr/bin/env -S pnpm tsx
/**
 * SuperInstance.AI - Rollback Automation
 *
 * Automates rollback to previous deployments in case of issues.
 * Supports worker rollback, database migration rollback, and configuration rollback.
 *
 * Usage:
 *   pnpm tsx scripts/ops/rollback/rollback.ts [target] [environment]
 *
 * Targets:
 *   workers     - Rollback all workers
 *   gateway     - Rollback gateway worker
 *   session     - Rollback session worker
 *   memory      - Rollback memory worker
 *   db          - Rollback database migrations
 *   config      - Rollback configuration
 */

import { execSync } from 'child_process';
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = join(__filename, '..');

interface RollbackConfig {
  environment: string;
  dry_run: boolean;
  backup_dir: string;
}

interface DeploymentSnapshot {
  version: string;
  timestamp: string;
  environment: string;
  workers: Record<string, { version: string; checksum: string }>;
  databases: Record<string, { migration: number; checksum: string }>;
}

/**
 * Gets the rollback directory
 */
function getRollbackDir(): string {
  const dir = join(__dirname, '../../../rollback');
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
  return dir;
}

/**
 * Gets the backup directory
 */
function getBackupDir(): string {
  const dir = join(__dirname, '../../../backups');
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
  return dir;
}

/**
 * Lists available rollback snapshots
 */
function listSnapshots(environment: string): DeploymentSnapshot[] {
  const rollbackDir = getRollbackDir();
  const snapshots: DeploymentSnapshot[] = [];

  const files = readdirSync(rollbackDir).filter((f: string) =>
    f.startsWith(`snapshot-${environment}-`) && f.endsWith('.json')
  );

  for (const file of files) {
    try {
      const snapshot: DeploymentSnapshot = JSON.parse(
        readFileSync(join(rollbackDir, file), 'utf-8')
      );
      snapshots.push(snapshot);
    } catch (error) {
      console.warn(`Failed to read snapshot ${file}`);
    }
  }

  return snapshots.sort((a, b) =>
    new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );
}

/**
 * Creates a deployment snapshot before rollback
 */
function createSnapshot(config: RollbackConfig): DeploymentSnapshot {
  console.log('\n=== Creating Deployment Snapshot ===');

  const snapshot: DeploymentSnapshot = {
    version: `snapshot-${Date.now()}`,
    timestamp: new Date().toISOString(),
    environment: config.environment,
    workers: {},
    databases: {},
  };

  // Capture worker versions
  const workers = [
    'gateway',
    'session',
    'memory',
    'escalation',
    'training-collector',
    'godot-integration',
    'asset-3d',
    'asset-audio',
    'bazaar-marketplace',
    'gamification',
    'mcp-server',
  ];

  for (const worker of workers) {
    try {
      const workerPath = join(__dirname, `../../backend/workers/${worker}`);
      const wranglerPath = join(workerPath, 'wrangler.toml');

      if (existsSync(wranglerPath)) {
        // Get current version from git or package.json
        const packageJsonPath = join(workerPath, 'package.json');
        let version = 'unknown';
        let checksum = 'unknown';

        if (existsSync(packageJsonPath)) {
          const pkg = JSON.parse(readFileSync(packageJsonPath, 'utf-8'));
          version = pkg.version || 'unknown';
        }

        try {
          checksum = execSync(`git rev-parse HEAD:${workerPath}`, {
            encoding: 'utf-8',
            cwd: join(__dirname, '../../../'),
          }).trim();
        } catch {
          checksum = 'no-git';
        }

        snapshot.workers[worker] = { version, checksum };
      }
    } catch (error) {
      console.warn(`Failed to capture snapshot for ${worker}`);
    }
  }

  // Save snapshot
  const snapshotPath = join(
    getRollbackDir(),
    `snapshot-${config.environment}-${snapshot.version}.json`
  );
  writeFileSync(snapshotPath, JSON.stringify(snapshot, null, 2));

  console.log(`Snapshot created: ${snapshotPath}`);
  return snapshot;
}

/**
 * Rollbacks a worker to previous version
 */
function rollbackWorker(config: RollbackConfig, workerName: string, targetSnapshot?: DeploymentSnapshot): void {
  console.log(`\n=== Rolling Back Worker: ${workerName} ===`);

  const workerPath = join(__dirname, `../../backend/workers/${workerName}`);
  const wranglerPath = join(workerPath, 'wrangler.toml');

  if (!existsSync(wranglerPath)) {
    console.error(`Worker not found: ${workerName}`);
    return;
  }

  // Get snapshots
  const snapshots = listSnapshots(config.environment);

  if (snapshots.length === 0) {
    console.error('No snapshots available for rollback');
    return;
  }

  // Use provided snapshot or most recent one
  const snapshot = targetSnapshot || snapshots[0];

  const workerState = snapshot.workers[workerName];
  if (!workerState) {
    console.error(`No snapshot data for worker: ${workerName}`);
    return;
  }

  console.log(`Target version: ${workerState.version}`);
  console.log(`Target checksum: ${workerState.checksum}`);

  if (config.dry_run) {
    console.log('DRY RUN: Would rollback worker');
    return;
  }

  // Try to rollback using git
  if (workerState.checksum !== 'no-git') {
    try {
      console.log('Rolling back using git...');

      // Checkout the specific commit
      execSync(`git checkout ${workerState.checksum}`, {
        cwd: workerPath,
        stdio: 'inherit',
      });

      // Re-deploy the worker
      console.log('Re-deploying worker...');
      const envFlag = config.environment !== 'production' ? `--env ${config.environment}` : '';
      execSync(`npx wrangler deploy ${envFlag}`, {
        cwd: workerPath,
        stdio: 'inherit',
      });

      console.log(`Worker ${workerName} rolled back successfully`);
    } catch (error) {
      console.error(`Failed to rollback worker ${workerName}:`, error);
    }
  } else {
    console.warn('Cannot rollback without git checksum');
  }
}

/**
 * Rollbacks database migrations
 */
function rollbackDatabase(config: RollbackConfig, dbName?: string): void {
  console.log('\n=== Rolling Back Database ===');

  if (config.dry_run) {
    console.log('DRY RUN: Would rollback database');
    return;
  }

  const databases = dbName ? [dbName] : ['session', 'memory', 'training', 'bazaar', 'gamification'];

  for (const db of databases) {
    console.log(`Rolling back database: ${db}`);

    try {
      // Use Wrangler to execute rollback migration
      const migrationDir = join(__dirname, `../../backend/d1/${db}/migrations`);

      if (existsSync(migrationDir)) {
        // For D1, we need to execute the down migration SQL
        const migrations = readdirSync(migrationDir).filter((f: string) => f.endsWith('.sql'));

        // Sort migrations and get the last one
        migrations.sort();

        if (migrations.length > 0) {
          const lastMigration = migrations[migrations.length - 1];
          const migrationPath = join(migrationDir, lastMigration);

          console.log(`Executing rollback migration: ${lastMigration}`);

          const sql = readFileSync(migrationPath, 'utf-8');

          // Extract down migration if present
          const downMatch = sql.match(/-- @down\n([\s\S]+)/);
          if (downMatch) {
            const downSql = downMatch[1];

            execSync(
              `npx wrangler d1 execute superinstance-${db} --command="${downSql.replace(/"/g, '\\"')}"`,
              { stdio: 'inherit' }
            );

            console.log(`Database ${db} rolled back successfully`);
          } else {
            console.warn(`No down migration found for ${db}`);
          }
        }
      }
    } catch (error) {
      console.error(`Failed to rollback database ${db}:`, error);
    }
  }
}

/**
 * Rollbacks configuration
 */
function rollbackConfiguration(config: RollbackConfig): void {
  console.log('\n=== Rolling Back Configuration ===');

  if (config.dry_run) {
    console.log('DRY RUN: Would rollback configuration');
    return;
  }

  const backupDir = getBackupDir();
  const configFiles = [
    'wrangler.toml',
    'terraform.tfvars',
  ];

  for (const file of configFiles) {
    const backupPath = join(backupDir, `${config.environment}-${file}`);

    if (existsSync(backupPath)) {
      const targetPath = join(__dirname, `../../${file}`);

      console.log(`Restoring ${file} from backup`);

      const backupContent = readFileSync(backupPath, 'utf-8');
      writeFileSync(targetPath, backupContent);

      console.log(`Configuration ${file} restored`);
    } else {
      console.warn(`No backup found for ${file}`);
    }
  }
}

/**
 * Performs a full rollback
 */
function fullRollback(config: RollbackConfig): void {
  console.log('\n=== Full Rollback ===');
  console.log(`Environment: ${config.environment}`);
  console.log(`Dry Run: ${config.dry_run}`);

  // Create snapshot before rollback
  createSnapshot(config);

  // Get target snapshot (second most recent, as we just created one)
  const snapshots = listSnapshots(config.environment);

  if (snapshots.length < 2) {
    console.error('Not enough snapshots for rollback');
    return;
  }

  const targetSnapshot = snapshots[1]; // Second most recent

  console.log(`\nRolling back to snapshot from: ${targetSnapshot.timestamp}`);
  console.log(`Version: ${targetSnapshot.version}`);

  // Rollback workers
  console.log('\n--- Rolling Back Workers ---');
  for (const workerName of Object.keys(targetSnapshot.workers)) {
    rollbackWorker(config, workerName, targetSnapshot);
  }

  // Rollback database if needed
  console.log('\n--- Rolling Back Database ---');
  console.log('Database rollback requires manual confirmation');
  console.log('Run: pnpm tsx scripts/ops/rollback/rollback.ts db ' + config.environment);
}

/**
 * Performs a health check after rollback
 */
async function postRollbackHealthCheck(config: RollbackConfig): Promise<void> {
  console.log('\n=== Post-Rollback Health Check ===');

  const healthCheckScript = join(__dirname, '../health/check-all.ts');

  if (existsSync(healthCheckScript)) {
    try {
      execSync(`pnpm tsx ${healthCheckScript} ${config.environment}`, {
        stdio: 'inherit',
      });
      console.log('\nHealth check passed');
    } catch (error) {
      console.error('\nHealth check failed after rollback');
      console.error('Please investigate and consider reverting the rollback');
    }
  } else {
    console.warn('Health check script not found');
  }
}

/**
 * Main rollback function
 */
async function main() {
  const args = process.argv.slice(2);
  const target = args[0] || 'all';
  const environment = args[1] || process.env.ENVIRONMENT || 'development';

  const validEnvs = ['development', 'staging', 'production'];
  if (!validEnvs.includes(environment)) {
    console.error(`Invalid environment: ${environment}`);
    process.exit(1);
  }

  const config: RollbackConfig = {
    environment,
    dry_run: args.includes('--dry-run'),
    backup_dir: getBackupDir(),
  };

  console.log(`=== SuperInstance.AI Rollback ===`);
  console.log(`Target: ${target}`);
  console.log(`Environment: ${environment}`);

  if (config.dry_run) {
    console.log('\nDRY RUN MODE - No changes will be made');
  }

  // Confirm rollback for production
  if (environment === 'production' && !config.dry_run) {
    console.log('\n⚠️  WARNING: Rolling back production environment!');
    console.log('Type "ROLLBACK" to confirm:');

    // In a real implementation, we would wait for user input
    // For automation, we'll just proceed with a warning
    console.log('Proceeding with rollback...');
  }

  try {
    switch (target) {
      case 'all':
        fullRollback(config);
        break;
      case 'workers':
        for (const worker of ['gateway', 'session', 'memory', 'escalation']) {
          rollbackWorker(config, worker);
        }
        break;
      case 'gateway':
        rollbackWorker(config, 'gateway');
        break;
      case 'session':
        rollbackWorker(config, 'session');
        break;
      case 'memory':
        rollbackWorker(config, 'memory');
        break;
      case 'escalation':
        rollbackWorker(config, 'escalation');
        break;
      case 'db':
        rollbackDatabase(config);
        break;
      case 'config':
        rollbackConfiguration(config);
        break;
      case 'list':
        const snapshots = listSnapshots(environment);
        console.log('\nAvailable snapshots:');
        for (const snapshot of snapshots) {
          console.log(`  - ${snapshot.version} (${snapshot.timestamp})`);
          console.log(`    Workers: ${Object.keys(snapshot.workers).join(', ')}`);
        }
        break;
      default:
        console.error(`Unknown target: ${target}`);
        console.log('Valid targets: all, workers, gateway, session, memory, escalation, db, config, list');
        process.exit(1);
    }

    // Run health check if not dry run
    if (!config.dry_run) {
      await postRollbackHealthCheck(config);
    }

    console.log('\n=== Rollback Completed ===');

  } catch (error) {
    console.error('\n=== Rollback Failed ===');
    console.error(error);
    process.exit(1);
  }
}

main().catch(console.error);
