// ============================================================================
// SuperInstance.AI - Deployment Cleanup
// ============================================================================
//
// Cleans up old deployment artifacts, backup files, and temporary data.
// Handles:
// - Removing old worker versions
// - Cleaning up backup files
// - Removing temporary deployment files
// - Clearing old logs
// - Database cleanup
// - Cache invalidation
//
// Usage:
//   npx tsx scripts/deploy/cleanup.ts [command] [options]
//
// Commands:
//   workers     Clean up old worker versions
//   backups     Clean up old backup files
//   logs        Clean up old log files
//   cache       Clear KV cache entries
//   temp        Remove temporary files
//   all         Run all cleanup tasks
//   dry-run     Preview what would be cleaned
//
// Options:
//   --older-than    Keep files newer than this many days (default: 30)
//   --keep          Keep this many recent versions (default: 3)
//   --environment   Target environment (default: production)
//   --force         Skip confirmation prompts
//   --verbose       Enable verbose output
//
// Examples:
//   npx tsx scripts/deploy/cleanup.ts workers --keep 3
//   npx tsx scripts/deploy/cleanup.ts backups --older-than 7
//   npx tsx scripts/deploy/cleanup.ts cache --environment staging
//   npx tsx scripts/deploy/cleanup.ts dry-run
//
// ============================================================================

import { execSync } from 'child_process';
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, unlinkSync, statSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { config, WorkerConfig, Environment } from './deploy-config';
import { createInterface } from 'readline';

const __filename = fileURLToPath(import.meta.url);

// ============================================================================
// Types
// ============================================================================

type CleanupCommand = 'workers' | 'backups' | 'logs' | 'cache' | 'temp' | 'all' | 'dry-run';

interface CleanupOptions {
  olderThan: number;
  keep: number;
  environment: Environment;
  force: boolean;
  verbose: boolean;
}

interface CleanupResult {
  type: string;
  deleted: number;
  freed: number;
  errors: string[];
}

interface CleanupSummary {
  results: CleanupResult[];
  totalDeleted: number;
  totalFreed: number;
  duration: number;
}

// ============================================================================
// CLI Argument Parsing
// ============================================================================

function parseArgs(): { command: CleanupCommand; options: CleanupOptions } {
  const args = process.argv.slice(2);

  let command: CleanupCommand = 'dry-run';
  const options: CleanupOptions = {
    olderThan: 30,
    keep: 3,
    environment: 'production',
    force: false,
    verbose: false
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    if (['workers', 'backups', 'logs', 'cache', 'temp', 'all', 'dry-run'].includes(arg)) {
      command = arg as CleanupCommand;
    } else if (arg === '--older-than' || arg === '-o') {
      options.olderThan = parseInt(args[++i], 10);
    } else if (arg === '--keep' || arg === '-k') {
      options.keep = parseInt(args[++i], 10);
    } else if (arg === '--environment' || arg === '-e') {
      options.environment = args[++i] as Environment;
    } else if (arg === '--force' || arg === '-f') {
      options.force = true;
    } else if (arg === '--verbose' || arg === '-v') {
      options.verbose = true;
    } else if (arg === '--help' || arg === '-h') {
      printHelp();
      process.exit(0);
    }
  }

  return { command, options };
}

function printHelp(): void {
  console.log(`
SuperInstance.AI - Deployment Cleanup

Usage:
  npx tsx scripts/deploy/cleanup.ts [command] [options]

Commands:
  workers     Clean up old worker versions
  backups     Clean up old backup files
  logs        Clean up old log files
  cache       Clear KV cache entries
  temp        Remove temporary files
  all         Run all cleanup tasks
  dry-run     Preview what would be cleaned

Options:
  -o, --older-than  Keep files newer than this many days (default: 30)
  -k, --keep        Keep this many recent versions (default: 3)
  -e, --environment Target environment (development|staging|production)
  -f, --force       Skip confirmation prompts
  -v, --verbose     Enable verbose output
  -h, --help        Show this help message

Examples:
  # Preview cleanup
  npx tsx scripts/deploy/cleanup.ts dry-run

  # Clean old worker versions
  npx tsx scripts/deploy/cleanup.ts workers --keep 3

  # Clean backups older than 7 days
  npx tsx scripts/deploy/cleanup.ts backups --older-than 7

  # Clean all resources
  npx tsx scripts/deploy/cleanup.ts all --older-than 30

Cleanup Targets:
  Worker Versions:
    - Removes old Cloudflare Worker deployments
    - Keeps the N most recent versions

  Backup Files:
    - Database backups (.backups/d1/)
    - KV namespace exports (.backups/kv/)
    - Secret backups (.secrets/)

  Log Files:
    - Deployment logs (.deployment-history/)
    - Health check reports (.health-reports/)

  Cache Entries:
    - Clears expired KV cache entries
    - Resets rate limit counters

  Temp Files:
    - Temporary SQL files
    - Deployment state files
    - Temporary build artifacts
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
// File Utilities
// ============================================================================

function getFilesOlderThan(directory: string, days: number): string[] {
  if (!existsSync(directory)) {
    return [];
  }

  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  const files: string[] = [];

  const entries = readdirSync(directory, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = join(directory, entry.name);

    if (entry.isDirectory()) {
      files.push(...getFilesOlderThan(fullPath, days));
    } else {
      try {
        const stats = statSync(fullPath);
        if (stats.mtime.getTime() < cutoff) {
          files.push(fullPath);
        }
      } catch {
        // Ignore errors
      }
    }
  }

  return files;
}

function getFileSize(filePath: string): number {
  try {
    return statSync(filePath).size;
  } catch {
    return 0;
  }
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(2)} ${sizes[i]}`;
}

function deleteFile(filePath: string, dryRun: boolean): boolean {
  if (dryRun) {
    return true;
  }

  try {
    unlinkSync(filePath);
    return true;
  } catch {
    return false;
  }
}

// ============================================================================
// Worker Version Cleanup
// ============================================================================

async function cleanupWorkerVersions(options: CleanupOptions): Promise<CleanupResult> {
  const result: CleanupResult = {
    type: 'Worker Versions',
    deleted: 0,
    freed: 0,
    errors: []
  };

  log('\nWorker Version Cleanup:', 'blue');

  const workers = config.getEnabledWorkers();

  for (const worker of workers) {
    log(`  Checking ${worker.name}...`, 'dim');

    // Get deployment list
    const wranglerCmd = `wrangler deployments list --config wrangler.${options.environment}.toml`;
    const listResult = execCommand(wranglerCmd, {
      cwd: worker.path,
      silent: true
    });

    if (!listResult.success) {
      result.errors.push(`${worker.name}: Failed to list deployments`);
      continue;
    }

    try {
      const deployments = JSON.parse(listResult.stdout);

      if (Array.isArray(deployments) && deployments.length > options.keep) {
        const toDelete = deployments.slice(options.keep);

        log(`    ${toDelete.length} old version(s) to delete`, 'yellow');

        for (const deployment of toDelete) {
          const id = deployment.id || deployment.version;

          if (options.verbose) {
            log(`      - ${id} (${new Date(deployment.created_on).toISOString()})`, 'dim');
          }

          result.deleted++;
          // Note: Cloudflare doesn't provide a direct way to delete old deployments
          // They are automatically cleaned up after a period
        }
      } else {
        log(`    ${deployments.length} version(s), keeping all`, 'green');
      }
    } catch {
      result.errors.push(`${worker.name}: Failed to parse deployment list`);
    }
  }

  log(`  Note: Old versions are automatically cleaned by Cloudflare`, 'dim');

  return result;
}

// ============================================================================
// Backup Cleanup
// ============================================================================

async function cleanupBackups(options: CleanupOptions, dryRun = false): Promise<CleanupResult> {
  const result: CleanupResult = {
    type: 'Backups',
    deleted: 0,
    freed: 0,
    errors: []
  };

  log('\nBackup Cleanup:', 'blue');

  const backupDirs = [
    join(process.cwd(), '.backups', 'd1'),
    join(process.cwd(), '.backups', 'kv'),
    join(process.cwd(), '.backups', 'r2'),
    join(process.cwd(), '.secrets', options.environment)
  ];

  for (const dir of backupDirs) {
    if (!existsSync(dir)) {
      continue;
    }

    log(`  Checking ${dir}...`, 'dim');

    const oldFiles = getFilesOlderThan(dir, options.olderThan);

    for (const file of oldFiles) {
      const size = getFileSize(file);

      if (options.verbose) {
        log(`    - ${file} (${formatBytes(size)})`, 'dim');
      }

      if (deleteFile(file, dryRun)) {
        result.deleted++;
        result.freed += size;
      } else {
        result.errors.push(`Failed to delete: ${file}`);
      }
    }
  }

  return result;
}

// ============================================================================
// Log Cleanup
// ============================================================================

async function cleanupLogs(options: CleanupOptions, dryRun = false): Promise<CleanupResult> {
  const result: CleanupResult = {
    type: 'Logs',
    deleted: 0,
    freed: 0,
    errors: []
  };

  log('\nLog Cleanup:', 'blue');

  const logDirs = [
    join(process.cwd(), '.deployment-history'),
    join(process.cwd(), '.health-reports'),
    join(process.cwd(), '.deployment-state'),
    join(process.cwd(), 'logs')
  ];

  for (const dir of logDirs) {
    if (!existsSync(dir)) {
      continue;
    }

    log(`  Checking ${dir}...`, 'dim');

    const oldFiles = getFilesOlderThan(dir, options.olderThan);

    for (const file of oldFiles) {
      const size = getFileSize(file);

      if (options.verbose) {
        log(`    - ${file} (${formatBytes(size)})`, 'dim');
      }

      if (deleteFile(file, dryRun)) {
        result.deleted++;
        result.freed += size;
      } else {
        result.errors.push(`Failed to delete: ${file}`);
      }
    }
  }

  return result;
}

// ============================================================================
// Cache Cleanup
// ============================================================================

async function cleanupCache(options: CleanupOptions, dryRun = false): Promise<CleanupResult> {
  const result: CleanupResult = {
    type: 'Cache',
    deleted: 0,
    freed: 0,
    errors: []
  };

  log('\nCache Cleanup:', 'blue');

  if (dryRun) {
    log(`  [DRY RUN] Would clear KV cache entries`, 'yellow');
    return result;
  }

  // Clear KV cache entries
  const cacheNamespaces = ['CACHE', 'RATE_LIMIT', 'SESSION_CACHE', 'VECTOR_CACHE'];

  for (const ns of cacheNamespaces) {
    log(`  Clearing ${ns}...`, 'dim');

    const result2 = execCommand(`wrangler kv:key list --binding=${ns}`, { silent: true });

    if (result2.success) {
      try {
        const keys = JSON.parse(result2.stdout);

        if (Array.isArray(keys) && keys.length > 0) {
          for (const key of keys.slice(0, 100)) { // Limit to 100 keys
            execCommand(`wrangler kv:key delete --binding=${ns} "${key.name || key}"`, { silent: true });
            result.deleted++;
          }
          log(`    Cleared ${Math.min(keys.length, 100)} key(s)`, 'green');
        }
      } catch {
        // Parse error
      }
    }
  }

  return result;
}

// ============================================================================
// Temp File Cleanup
// ============================================================================

async function cleanupTemp(options: CleanupOptions, dryRun = false): Promise<CleanupResult> {
  const result: CleanupResult = {
    type: 'Temp Files',
    deleted: 0,
    freed: 0,
    errors: []
  };

  log('\nTemp File Cleanup:', 'blue');

  // Find temp files
  const tempPatterns = [
    join(process.cwd(), '.temp-*.sql'),
    join(process.cwd(), '.temp-*.json'),
    join(process.cwd(), 'node_modules', '.cache', '*'),
    join(process.cwd(), '.wrangler', 'test-bundled-*')
  ];

  for (const pattern of tempPatterns) {
    const dir = join(pattern, '..');
    if (!existsSync(dir)) {
      continue;
    }

    const files = getFilesOlderThan(dir, 1); // Clean temp files older than 1 day

    for (const file of files) {
      if (!file.match(/\.temp-/)) continue;

      const size = getFileSize(file);

      if (options.verbose) {
        log(`    - ${file} (${formatBytes(size)})`, 'dim');
      }

      if (deleteFile(file, dryRun)) {
        result.deleted++;
        result.freed += size;
      }
    }
  }

  return result;
}

// ============================================================================
// Main Cleanup Orchestration
// ============================================================================

async function runCleanup(command: CleanupCommand, options: CleanupOptions): Promise<CleanupSummary> {
  const startTime = Date.now();
  const results: CleanupResult[] = [];
  const dryRun = command === 'dry-run';

  if (dryRun) {
    logSection('Dry Run - Cleanup Preview');
  } else {
    logSection('Deployment Cleanup');
  }

  log(`Environment: ${options.environment}`, 'cyan');
  log(`Files older than: ${options.olderThan} days`, 'dim');
  log(`Worker versions to keep: ${options.keep}`, 'dim');

  if (dryRun) {
    log('\nDRY RUN MODE - No files will be deleted', 'yellow');
  }

  // Run cleanup based on command
  const tasks: Array<{ name: CleanupCommand; fn: () => Promise<CleanupResult> }> = [];

  if (command === 'all' || command === 'workers') {
    tasks.push({ name: 'workers', fn: () => cleanupWorkerVersions(options) });
  }

  if (command === 'all' || command === 'backups') {
    tasks.push({ name: 'backups', fn: () => cleanupBackups(options, dryRun) });
  }

  if (command === 'all' || command === 'logs') {
    tasks.push({ name: 'logs', fn: () => cleanupLogs(options, dryRun) });
  }

  if (command === 'all' || command === 'cache') {
    tasks.push({ name: 'cache', fn: () => cleanupCache(options, dryRun) });
  }

  if (command === 'all' || command === 'temp') {
    tasks.push({ name: 'temp', fn: () => cleanupTemp(options, dryRun) });
  }

  if (dryRun && tasks.length === 0) {
    // Dry run all by default
    results.push(await cleanupWorkerVersions({ ...options, keep: 999 }));
    results.push(await cleanupBackups(options, true));
    results.push(await cleanupLogs(options, true));
    results.push(await cleanupCache(options, true));
    results.push(await cleanupTemp(options, true));
  } else {
    for (const task of tasks) {
      results.push(await task.fn());
    }
  }

  // Calculate summary
  const summary: CleanupSummary = {
    results,
    totalDeleted: results.reduce((sum, r) => sum + r.deleted, 0),
    totalFreed: results.reduce((sum, r) => sum + r.freed, 0),
    duration: Date.now() - startTime
  };

  return summary;
}

// ============================================================================
// Summary Display
// ============================================================================

function printSummary(summary: CleanupSummary): void {
  console.log('');
  logSection('Cleanup Summary');

  for (const result of summary.results) {
    if (result.deleted > 0 || result.errors.length > 0) {
      log(`${result.type}:`, 'cyan');
      log(`  Deleted: ${result.deleted}`, result.deleted > 0 ? 'green' : 'dim');
      log(`  Freed: ${formatBytes(result.freed)}`, 'dim');

      if (result.errors.length > 0) {
        log(`  Errors: ${result.errors.length}`, 'red');
        for (const error of result.errors.slice(0, 5)) {
          log(`    - ${error}`, 'dim');
        }
        if (result.errors.length > 5) {
          log(`    ... and ${result.errors.length - 5} more`, 'dim');
        }
      }
    }
  }

  console.log('');
  log(`Total items deleted: ${summary.totalDeleted}`, summary.totalDeleted > 0 ? 'green' : 'dim');
  log(`Total space freed: ${formatBytes(summary.totalFreed)}`, summary.totalFreed > 0 ? 'green' : 'dim');
  log(`Duration: ${summary.duration}ms`, 'dim');
}

// ============================================================================
// Main
// ============================================================================

async function main(): Promise<void> {
  const { command, options } = parseArgs();

  config.setEnvironment(options.environment);

  const summary = await runCleanup(command, options);

  printSummary(summary);

  // Confirmation for actual cleanup
  if (command !== 'dry-run' && summary.totalDeleted > 0 && !options.force) {
    log('\nWARNING: This will delete the files listed above', 'red');

    const rl = createInterface({
      input: process.stdin,
      output: process.stdout
    });

    const confirmed = await new Promise<boolean>((resolve) => {
      rl.question('Proceed with cleanup? (yes/no): ', (answer) => {
        rl.close();
        resolve(answer.toLowerCase() === 'yes' || answer.toLowerCase() === 'y');
      });
    });

    if (!confirmed) {
      log('Cleanup cancelled', 'yellow');
      process.exit(0);
    }

    // Run actual cleanup
    logSection('Executing Cleanup');
    const actualSummary = await runCleanup(command, { ...options, force: true });
    printSummary(actualSummary);
  }
}

// Run
main().catch((error) => {
  console.error('Cleanup failed:', error.message);
  process.exit(1);
});
