// ============================================================================
// SuperInstance.AI - Database Migration Runner
// ============================================================================
//
// Automated database migration runner for D1 databases.
// Handles:
// - Creating new migrations
// - Running pending migrations
// - Rolling back migrations
// - Migration status tracking
// - Cross-database migrations
//
// Usage:
//   npx tsx scripts/deploy/migrate.ts [command] [options]
//
// Commands:
//   create      Create a new migration file
//   up          Run pending migrations (default)
//   down        Rollback last migration
//   status      Show migration status
//   list        List all migrations
//
// Examples:
//   npx tsx scripts/deploy/migrate.ts create --db session-db --name add_user_settings
//   npx tsx scripts/deploy/migrate.ts up
//   npx tsx scripts/deploy/migrate.ts up --db memory-db
//   npx tsx scripts/deploy/migrate.ts status
//
// ============================================================================

import { execSync } from 'child_process';
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, statSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { config, D1_DATABASES, DatabaseConfig } from './deploy-config';

const __filename = fileURLToPath(import.meta.url);

// ============================================================================
// Types
// ============================================================================

type MigrationCommand = 'create' | 'up' | 'down' | 'status' | 'list';

interface MigrationOptions {
  db?: string;
  name?: string;
  environment: string;
  force: boolean;
  dryRun: boolean;
  verbose: boolean;
  steps?: number;
}

interface MigrationFile {
  name: string;
  path: string;
  applied: boolean;
  appliedAt?: number;
}

// ============================================================================
// CLI Argument Parsing
// ============================================================================

function parseArgs(): { command: MigrationCommand; options: MigrationOptions } {
  const args = process.argv.slice(2);

  let command: MigrationCommand = 'up';
  const options: MigrationOptions = {
    environment: 'production',
    force: false,
    dryRun: false,
    verbose: false
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    if (['create', 'up', 'down', 'status', 'list'].includes(arg)) {
      command = arg as MigrationCommand;
    } else if (arg === '--db' || arg === '-d') {
      options.db = args[++i];
    } else if (arg === '--name' || arg === '-n') {
      options.name = args[++i];
    } else if (arg === '--environment' || arg === '-e') {
      options.environment = args[++i];
    } else if (arg === '--steps' || arg === '-s') {
      options.steps = parseInt(args[++i], 10);
    } else if (arg === '--force' || arg === '-f') {
      options.force = true;
    } else if (arg === '--dry-run') {
      options.dryRun = true;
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
SuperInstance.AI - Database Migration Runner

Usage:
  npx tsx scripts/deploy/migrate.ts [command] [options]

Commands:
  create      Create a new migration file
  up          Run pending migrations (default)
  down        Rollback last migration
  status      Show migration status
  list        List all migrations

Options:
  -d, --db        Target database (default: all)
  -n, --name      Migration name (for create command)
  -e, --environment Target environment (development|staging|production)
  -s, --steps     Number of migrations to run/rollback
  -f, --force     Force migration without confirmation
  --dry-run       Simulate without making changes
  -v, --verbose   Enable verbose output
  -h, --help      Show this help message

Examples:
  # Create a new migration
  npx tsx scripts/deploy/migrate.ts create --db session-db --name add_user_settings

  # Run all pending migrations
  npx tsx scripts/deploy/migrate.ts up

  # Run migrations for specific database
  npx tsx scripts/deploy/migrate.ts up --db memory-db

  # Rollback last migration
  npx tsx scripts/deploy/migrate.ts down

  # Check migration status
  npx tsx scripts/deploy/migrate.ts status

Migration Files:
  Migrations are stored in: backend/workers/{worker}/migrations/
  Naming convention: {number}_{description}.sql
  Example: 001_add_user_tables.sql

Databases:
  session-db         Session management
  escalation-db      Routing decisions and history
  memory-db          Hierarchical memory storage
  training-db        Training data collection
  mcp-db             MCP server data
  scheduler-db       Task queue and batches
  gpu-db             GPU provider tracking
  batch-db           Batch processing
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
  options: { silent?: boolean } = {}
): { success: boolean; stdout: string; stderr: string } {
  const { silent = false } = options;

  if (!silent) {
    log(`Executing: ${command}`, 'dim');
  }

  try {
    const stdout = execSync(command, {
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
// Migration File Management
// ============================================================================

function getMigrationFiles(dbConfig: DatabaseConfig): MigrationFile[] {
  const migrationsPath = dbConfig.migrationsPath;

  if (!existsSync(migrationsPath)) {
    return [];
  }

  const files = readdirSync(migrationsPath)
    .filter(f => f.endsWith('.sql'))
    .sort();

  return files.map(f => ({
    name: f,
    path: join(migrationsPath, f),
    applied: false
  }));
}

function getNextMigrationNumber(dbConfig: DatabaseConfig): number {
  const files = getMigrationFiles(dbConfig);

  if (files.length === 0) {
    return 1;
  }

  const lastFile = files[files.length - 1];
  const match = lastFile.name.match(/^(\d+)_/);

  if (match) {
    return parseInt(match[1], 10) + 1;
  }

  return 1;
}

async function createMigration(dbConfig: DatabaseConfig, name: string, options: MigrationOptions): Promise<void> {
  const migrationsPath = dbConfig.migrationsPath;

  if (!existsSync(migrationsPath)) {
    mkdirSync(migrationsPath, { recursive: true });
  }

  const number = getNextMigrationNumber(dbConfig);
  const filename = `${String(number).padStart(3, '0')}_${name}.sql`;
  const filepath = join(migrationsPath, filename);

  const timestamp = new Date().toISOString();
  const template = `-- Migration: ${name}
-- Created: ${timestamp}
-- Database: ${dbConfig.name}

-- Write your migration SQL here

-- Record this migration
INSERT OR IGNORE INTO schema_migrations (name, applied_at, checksum)
VALUES ('${filename}', ${Date.now()}, '${filename}');

`;

  if (options.dryRun) {
    log(`[DRY RUN] Would create: ${filepath}`, 'yellow');
    log(`\nContent:\n${template}`, 'dim');
    return;
  }

  writeFileSync(filepath, template);

  log(`✓ Migration created: ${filepath}`, 'green');
}

async function createAllMigrations(name: string, options: MigrationOptions): Promise<void> {
  logSection('Creating Migration');

  if (!name) {
    log('--name is required for create command', 'red');
    return;
  }

  let databases = D1_DATABASES;

  if (options.db) {
    const filtered = databases.filter(db => db.name === options.db);
    if (filtered.length === 0) {
      log(`Database not found: ${options.db}`, 'red');
      return;
    }
    databases = filtered;
  }

  for (const db of databases) {
    await createMigration(db, name, options);
  }
}

// ============================================================================
// Applied Migrations
// ============================================================================

async function getAppliedMigrations(databaseName: string): Promise<Set<string>> {
  const result = execCommand(
    `wrangler d1 execute ${databaseName} --command="SELECT name FROM schema_migrations ORDER BY name"`,
    { silent: true }
  );

  if (!result.success) {
    return new Set();
  }

  const applied = new Set<string>();
  const lines = result.stdout.split('\n');

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('│') && !trimmed.startsWith('─') && !trimmed.includes('name')) {
      applied.add(trimmed);
    }
  }

  return applied;
}

async function ensureMigrationsTable(databaseName: string): Promise<boolean> {
  const createTableSQL = `
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name TEXT PRIMARY KEY,
      applied_at INTEGER NOT NULL,
      checksum TEXT NOT NULL
    );
  `;

  const tempFile = join(process.cwd(), `.temp-migrations-${Date.now()}.sql`);
  writeFileSync(tempFile, createTableSQL);

  const result = execCommand(
    `wrangler d1 execute ${databaseName} --file="${tempFile}"`,
    { silent: true }
  );

  // Clean up temp file
  try {
    // unlinkSync(tempFile);
  } catch {
    // Ignore
  }

  return result.success;
}

// ============================================================================
// Run Migrations
// ============================================================================

async function runMigration(
  dbConfig: DatabaseConfig,
  migration: MigrationFile,
  options: MigrationOptions
): Promise<boolean> {
  log(`Applying migration: ${migration.name}`, 'blue');

  if (options.dryRun) {
    log(`  [DRY RUN] Would apply: ${migration.name}`, 'yellow');
    return true;
  }

  // Read migration file
  const content = readFileSync(migration.path, 'utf-8');

  // Execute migration
  const result = execCommand(
    `wrangler d1 execute ${dbConfig.name} --file="${migration.path}"`,
    { silent: !options.verbose }
  );

  if (!result.success) {
    log(`  ✗ Failed to apply migration`, 'red');
    log(result.stderr, 'dim');
    return false;
  }

  log(`  ✓ Migration applied`, 'green');
  return true;
}

async function runMigrationsUp(options: MigrationOptions): Promise<void> {
  logSection('Running Migrations');

  let databases = D1_DATABASES;

  if (options.db) {
    const filtered = databases.filter(db => db.name === options.db);
    if (filtered.length === 0) {
      log(`Database not found: ${options.db}`, 'red');
      return;
    }
    databases = filtered;
  }

  let totalApplied = 0;
  let totalFailed = 0;

  for (const db of databases) {
    log(`\nDatabase: ${db.name}`, 'cyan');

    // Ensure migrations table exists
    await ensureMigrationsTable(db.name);

    // Get migration files
    const migrations = getMigrationFiles(db);

    if (migrations.length === 0) {
      log('  No migrations found', 'yellow');
      continue;
    }

    // Get applied migrations
    const applied = await getAppliedMigrations(db.name);

    // Filter to pending migrations
    const pending = migrations.filter(m => !applied.has(m.name));

    if (pending.length === 0) {
      log('  No pending migrations', 'green');
      continue;
    }

    log(`  Found ${pending.length} pending migration(s)`, 'dim');

    // Apply migrations
    for (const migration of pending) {
      const success = await runMigration(db, migration, options);
      if (success) {
        totalApplied++;
      } else {
        totalFailed++;
        if (!options.force) {
          log('  Stopping due to error', 'red');
          break;
        }
      }
    }
  }

  console.log('');
  logSection('Migration Summary');
  log(`Applied: ${totalApplied}`, totalApplied > 0 ? 'green' : 'yellow');
  if (totalFailed > 0) {
    log(`Failed: ${totalFailed}`, 'red');
  }
}

// ============================================================================
// Rollback Migrations
// ============================================================================

async function rollbackLastMigration(
  dbConfig: DatabaseConfig,
  options: MigrationOptions
): Promise<boolean> {
  log(`Rolling back last migration for: ${dbConfig.name}`, 'yellow');

  if (options.dryRun) {
    log(`  [DRY RUN] Would rollback last migration`, 'yellow');
    return true;
  }

  // Get applied migrations
  const applied = await getAppliedMigrations(dbConfig.name);

  if (applied.size === 0) {
    log('  No migrations to rollback', 'yellow');
    return true;
  }

  // Get the last applied migration
  const lastApplied = Array.from(applied).sort().pop();

  if (!lastApplied) {
    log('  No migrations to rollback', 'yellow');
    return true;
  }

  log(`  Rolling back: ${lastApplied}`, 'dim');

  // Delete the migration record
  const deleteSQL = `DELETE FROM schema_migrations WHERE name = '${lastApplied}';`;
  const result = execCommand(
    `wrangler d1 execute ${dbConfig.name} --command="${deleteSQL}"`,
    { silent: true }
  );

  if (result.success) {
    log(`  ✓ Migration rolled back`, 'green');
    return true;
  } else {
    log(`  ✗ Failed to rollback`, 'red');
    return false;
  }
}

async function runMigrationsDown(options: MigrationOptions): Promise<void> {
  logSection('Rolling Back Migrations');

  if (!options.force) {
    log('WARNING: This will rollback the last migration', 'red');
    log('Use --force to confirm', 'yellow');
    return;
  }

  let databases = D1_DATABASES;

  if (options.db) {
    const filtered = databases.filter(db => db.name === options.db);
    if (filtered.length === 0) {
      log(`Database not found: ${options.db}`, 'red');
      return;
    }
    databases = filtered;
  }

  for (const db of databases) {
    await rollbackLastMigration(db, options);
  }
}

// ============================================================================
// Migration Status
// ============================================================================

async function showMigrationStatus(options: MigrationOptions): Promise<void> {
  logSection('Migration Status');

  let databases = D1_DATABASES;

  if (options.db) {
    const filtered = databases.filter(db => db.name === options.db);
    if (filtered.length === 0) {
      log(`Database not found: ${options.db}`, 'red');
      return;
    }
    databases = filtered;
  }

  for (const db of databases) {
    log(`\nDatabase: ${db.name}`, 'cyan');

    // Ensure migrations table exists
    await ensureMigrationsTable(db.name);

    // Get migration files
    const migrations = getMigrationFiles(db);

    if (migrations.length === 0) {
      log('  No migrations found', 'yellow');
      continue;
    }

    // Get applied migrations
    const applied = await getAppliedMigrations(db.name);

    log(`  Total migrations: ${migrations.length}`, 'dim');
    log(`  Applied: ${applied.size}`, 'dim');
    log(`  Pending: ${migrations.length - applied.size}`, 'dim');

    // Show status for each migration
    for (const migration of migrations) {
      const isApplied = applied.has(migration.name);
      const status = isApplied ? '✓' : '○';
      const color = isApplied ? 'green' : 'yellow';
      log(`  ${status} ${migration.name}`, color);
    }
  }
}

// ============================================================================
// List Migrations
// ============================================================================

async function listMigrations(options: MigrationOptions): Promise<void> {
  logSection('Migration Files');

  let databases = D1_DATABASES;

  if (options.db) {
    const filtered = databases.filter(db => db.name === options.db);
    if (filtered.length === 0) {
      log(`Database not found: ${options.db}`, 'red');
      return;
    }
    databases = filtered;
  }

  for (const db of databases) {
    log(`\nDatabase: ${db.name}`, 'cyan');
    log(`  Path: ${db.migrationsPath}`, 'dim');

    const migrations = getMigrationFiles(db);

    if (migrations.length === 0) {
      log('  No migrations found', 'yellow');
      continue;
    }

    for (const migration of migrations) {
      const stats = statSync(migration.path);
      const size = (stats.size / 1024).toFixed(2);
      log(`  ${migration.name} (${size} KB)`, 'white');
    }
  }
}

// ============================================================================
// Main Command Router
// ============================================================================

async function main(): Promise<void> {
  const { command, options } = parseArgs();

  switch (command) {
    case 'create':
      await createAllMigrations(options.name || '', options);
      break;
    case 'up':
      await runMigrationsUp(options);
      break;
    case 'down':
      await runMigrationsDown(options);
      break;
    case 'status':
      await showMigrationStatus(options);
      break;
    case 'list':
      await listMigrations(options);
      break;
  }
}

// Run
main().catch((error) => {
  console.error('Error:', error.message);
  process.exit(1);
});
