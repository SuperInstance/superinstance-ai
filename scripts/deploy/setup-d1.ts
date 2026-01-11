// ============================================================================
// SuperInstance.AI - D1 Database Setup
// ============================================================================
//
// Creates and initializes Cloudflare D1 databases for all workers.
// Handles:
// - Database creation
// - Schema migration
// - Initial data seeding
// - Backup and restore operations
//
// Usage:
//   npx tsx scripts/deploy/setup-d1.ts [command] [options]
//
// Commands:
//   create      Create all databases
//   migrate     Run schema migrations
//   seed        Seed initial data
//   backup      Backup database data
//   restore     Restore from backup
//   list        List all databases
//
// Examples:
//   npx tsx scripts/deploy/setup-d1.ts create
//   npx tsx scripts/deploy/setup-d1.ts create --db session-db
//   npx tsx scripts/deploy/setup-d1.ts migrate --db memory-db
//   npx tsx scripts/deploy/setup-d1.ts backup --db escalation-db
//
// ============================================================================

import { execSync } from 'child_process';
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'fs';
import { join, basename } from 'path';
import { fileURLToPath } from 'url';
import { config, D1_DATABASES, DatabaseConfig } from './deploy-config';

const __filename = fileURLToPath(import.meta.url);
const __dirname = fileURLToPath(import.meta.url);

// ============================================================================
// Types
// ============================================================================

type D1Command = 'create' | 'migrate' | 'seed' | 'backup' | 'restore' | 'list' | 'drop';

interface D1SetupOptions {
  db?: string;
  environment: string;
  force: boolean;
  dryRun: boolean;
  verbose: boolean;
}

interface DatabaseInfo {
  name: string;
  id: string;
  created_at: string;
  version?: string;
}

interface MigrationRecord {
  name: string;
  appliedAt: number;
  checksum: string;
}

// ============================================================================
// CLI Argument Parsing
// ============================================================================

function parseArgs(): { command: D1Command; options: D1SetupOptions } {
  const args = process.argv.slice(2);

  let command: D1Command = 'create';
  const options: D1SetupOptions = {
    environment: 'production',
    force: false,
    dryRun: false,
    verbose: false
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    if (['create', 'migrate', 'seed', 'backup', 'restore', 'list', 'drop'].includes(arg)) {
      command = arg as D1Command;
    } else if (arg === '--db' || arg === '-d') {
      options.db = args[++i];
    } else if (arg === '--env' || arg === '-e') {
      options.environment = args[++i];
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
SuperInstance.AI - D1 Database Setup

Usage:
  npx tsx scripts/deploy/setup-d1.ts [command] [options]

Commands:
  create      Create D1 databases
  migrate     Run schema migrations
  seed        Seed initial data
  backup      Export database to SQL file
  restore     Import database from SQL file
  list        List all databases
  drop        Delete databases (requires --force)

Options:
  -d, --db    Specific database to operate on
  -e, --env   Environment (development|staging|production)
  -f, --force Force destructive operations
  --dry-run   Simulate without making changes
  -v, --verbose Enable verbose output
  -h, --help  Show this help message

Examples:
  # Create all databases
  npx tsx scripts/deploy/setup-d1.ts create

  # Create specific database
  npx tsx scripts/deploy/setup-d1.ts create --db session-db

  # Run migrations
  npx tsx scripts/deploy/setup-d1.ts migrate

  # Backup a database
  npx tsx scripts/deploy/setup-d1.ts backup --db session-db

  # Restore from backup
  npx tsx scripts/deploy/setup-d1.ts restore --db session-db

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
// Database Listing
// ============================================================================

async function listDatabases(options: D1SetupOptions): Promise<void> {
  logSection('D1 Databases');

  const result = execCommand('wrangler d1 list', { silent: true });

  if (!result.success) {
    log('Failed to list databases', 'red');
    log(result.stderr, 'dim');
    return;
  }

  // Parse output
  const lines = result.stdout.trim().split('\n');
  const databases: DatabaseInfo[] = [];

  for (const line of lines) {
    // Parse format: "database_name (database_id)"
    const match = line.match(/^(.+)\s+\(([a-f0-9]+)\)$/);
    if (match) {
      databases.push({
        name: match[1].trim(),
        id: match[2],
        created_at: ''
      });
    }
  }

  log(`Found ${databases.length} databases:`, 'cyan');

  for (const db of databases) {
    const configured = D1_DATABASES.find(d => d.name === db.name);
    const status = configured ? '✓' : '?';
    log(`  ${status} ${db.name} (${db.id})`, configured ? 'green' : 'yellow');
  }

  // Show configured databases that don't exist
  log('\nConfigured databases not yet created:', 'yellow');
  let missing = false;
  for (const db of D1_DATABASES) {
    if (!databases.find(d => d.name === db.name)) {
      log(`  ✗ ${db.name}`, 'yellow');
      missing = true;
    }
  }
  if (!missing) {
    log('  All configured databases exist', 'green');
  }
}

// ============================================================================
// Database Creation
// ============================================================================

async function createDatabase(dbConfig: DatabaseConfig, options: D1SetupOptions): Promise<boolean> {
  log(`Creating database: ${dbConfig.name}`, 'blue');

  if (options.dryRun) {
    log(`  [DRY RUN] Would create: ${dbConfig.name}`, 'yellow');
    return true;
  }

  // Check if database already exists
  const listResult = execCommand('wrangler d1 list', { silent: true });
  if (listResult.success && listResult.stdout.includes(dbConfig.name)) {
    log(`  Database already exists, skipping`, 'yellow');
    return true;
  }

  // Create database
  const createResult = execCommand(`wrangler d1 create ${dbConfig.name}`, { silent: true });

  if (!createResult.success) {
    log(`  Failed to create database`, 'red');
    log(createResult.stderr, 'dim');
    return false;
  }

  // Extract database ID from output
  const idMatch = createResult.stdout.match(/database_id\s*=\s*"([^"]+)"/);
  if (idMatch) {
    const dbId = idMatch[1];
    log(`  ✓ Database created with ID: ${dbId}`, 'green');

    // Update wrangler.toml files that reference this database
    await updateWranglerConfig(dbConfig.name, dbId);
  }

  return true;
}

async function updateWranglerConfig(databaseName: string, databaseId: string): Promise<void> {
  const workers = config.getEnabledWorkers();

  for (const worker of workers) {
    if (!worker.d1Databases) continue;

    const hasDb = worker.d1Databases.find(db => db.databaseName === databaseName);
    if (!hasDb) continue;

    const wranglerPath = join(worker.path, 'wrangler.toml');
    if (!existsSync(wranglerPath)) continue;

    let content = readFileSync(wranglerPath, 'utf-8');

    // Update database_id in all environments
    const pattern = new RegExp(
      `(database_name\\s*=\\s*["']${databaseName}["'][\\s\\S]*?database_id\\s*=\\s*)["'][^"']*["']`,
      'g'
    );

    content = content.replace(pattern, `$1"${databaseId}"`);

    writeFileSync(wranglerPath, content);
    log(`  Updated ${wranglerPath}`, 'dim');
  }
}

async function createAllDatabases(options: D1SetupOptions): Promise<void> {
  logSection('Creating D1 Databases');

  let databases = D1_DATABASES;

  if (options.db) {
    const filtered = databases.filter(db => db.name === options.db);
    if (filtered.length === 0) {
      log(`Database not found: ${options.db}`, 'red');
      return;
    }
    databases = filtered;
  }

  let successCount = 0;
  let failCount = 0;

  for (const db of databases) {
    const success = await createDatabase(db, options);
    if (success) {
      successCount++;
    } else {
      failCount++;
    }
  }

  console.log('');
  log(`Created: ${successCount}/${databases.length}`, successCount === databases.length ? 'green' : 'yellow');
  if (failCount > 0) {
    log(`Failed: ${failCount}`, 'red');
  }
}

// ============================================================================
// Schema Migration
// ============================================================================

async function getMigrations(dbConfig: DatabaseConfig): Promise<string[]> {
  const migrationsPath = dbConfig.migrationsPath;

  if (!existsSync(migrationsPath)) {
    return [];
  }

  const files = readdirSync(migrationsPath);
  return files
    .filter(f => f.endsWith('.sql'))
    .sort(); // Assumes numeric prefix: 001_initial.sql, 002_add_users.sql, etc.
}

async function getAppliedMigrations(databaseName: string): Promise<Set<string>> {
  // Check if migrations table exists
  const result = execCommand(
    `wrangler d1 execute ${databaseName} --command="SELECT name FROM schema_migrations"`,
    { silent: true }
  );

  if (!result.success) {
    return new Set();
  }

  // Parse output to extract applied migration names
  const applied = new Set<string>();
  const lines = result.stdout.split('\n');

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('│') && !trimmed.startsWith('─')) {
      applied.add(trimmed);
    }
  }

  return applied;
}

async function createMigrationsTable(databaseName: string): Promise<void> {
  const createTableSQL = `
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name TEXT PRIMARY KEY,
      applied_at INTEGER NOT NULL,
      checksum TEXT NOT NULL
    );
  `;

  // Write to temp file
  const tempFile = join(process.cwd(), `.temp-migrations-${Date.now()}.sql`);
  writeFileSync(tempFile, createTableSQL);

  execCommand(`wrangler d1 execute ${databaseName} --file="${tempFile}"`, { silent: true });

  // Clean up temp file
  try {
    // @ts-ignore - existsSync check
    if (existsSync(tempFile)) {
      // unlinkSync(tempFile); // Uncomment if using fs/promises
    }
  } catch {
    // Ignore cleanup errors
  }
}

async function migrateDatabase(dbConfig: DatabaseConfig, options: D1SetupOptions): Promise<boolean> {
  log(`Migrating database: ${dbConfig.name}`, 'blue');

  if (options.dryRun) {
    log(`  [DRY RUN] Would migrate: ${dbConfig.name}`, 'yellow');
    return true;
  }

  // First, apply the main schema
  if (existsSync(dbConfig.schemaPath)) {
    log(`  Applying main schema...`, 'dim');
    const schemaResult = execCommand(
      `wrangler d1 execute ${dbConfig.name} --file="${dbConfig.schemaPath}"`,
      { silent: true }
    );

    if (!schemaResult.success) {
      log(`  Failed to apply schema`, 'red');
      return false;
    }

    log(`  ✓ Schema applied`, 'green');
  }

  // Ensure migrations table exists
  await createMigrationsTable(dbConfig.name);

  // Get available migrations
  const migrations = await getMigrations(dbConfig);

  if (migrations.length === 0) {
    log(`  No migrations found`, 'yellow');
    return true;
  }

  // Get already applied migrations
  const applied = await getAppliedMigrations(dbConfig.name);

  // Apply pending migrations
  let appliedCount = 0;

  for (const migration of migrations) {
    if (applied.has(migration)) {
      log(`  Skipping (already applied): ${migration}`, 'dim');
      continue;
    }

    log(`  Applying migration: ${migration}`, 'dim');

    const migrationPath = join(dbConfig.migrationsPath, migration);
    const result = execCommand(
      `wrangler d1 execute ${dbConfig.name} --file="${migrationPath}"`,
      { silent: true }
    );

    if (!result.success) {
      log(`  Failed to apply migration: ${migration}`, 'red');
      return false;
    }

    // Record migration
    const recordSql = `INSERT INTO schema_migrations (name, applied_at, checksum) VALUES ('${migration}', ${Date.now()}, '${migration}');`;
    execCommand(`wrangler d1 execute ${dbConfig.name} --command="${recordSql}"`, { silent: true });

    appliedCount++;
  }

  if (appliedCount > 0) {
    log(`  ✓ Applied ${appliedCount} migration(s)`, 'green');
  } else {
    log(`  ✓ Database up to date`, 'green');
  }

  return true;
}

async function migrateAllDatabases(options: D1SetupOptions): Promise<void> {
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

  let successCount = 0;
  let failCount = 0;

  for (const db of databases) {
    const success = await migrateDatabase(db, options);
    if (success) {
      successCount++;
    } else {
      failCount++;
    }
  }

  console.log('');
  log(`Migrated: ${successCount}/${databases.length}`, successCount === databases.length ? 'green' : 'yellow');
  if (failCount > 0) {
    log(`Failed: ${failCount}`, 'red');
  }
}

// ============================================================================
// Data Seeding
// ============================================================================

async function seedDatabase(dbConfig: DatabaseConfig, options: D1SetupOptions): Promise<boolean> {
  log(`Seeding database: ${dbConfig.name}`, 'blue');

  if (!dbConfig.seedDataPath) {
    log(`  No seed data configured`, 'yellow');
    return true;
  }

  if (!existsSync(dbConfig.seedDataPath)) {
    log(`  Seed data file not found: ${dbConfig.seedDataPath}`, 'yellow');
    return true;
  }

  if (options.dryRun) {
    log(`  [DRY RUN] Would seed: ${dbConfig.name}`, 'yellow');
    return true;
  }

  const result = execCommand(
    `wrangler d1 execute ${dbConfig.name} --file="${dbConfig.seedDataPath}"`,
    { silent: !options.verbose }
  );

  if (!result.success) {
    log(`  Failed to seed database`, 'red');
    return false;
  }

  log(`  ✓ Database seeded`, 'green');
  return true;
}

async function seedAllDatabases(options: D1SetupOptions): Promise<void> {
  logSection('Seeding Databases');

  let databases = D1_DATABASES.filter(db => db.seedDataPath);

  if (options.db) {
    const filtered = databases.filter(db => db.name === options.db);
    if (filtered.length === 0) {
      log(`Database not found or has no seed data: ${options.db}`, 'red');
      return;
    }
    databases = filtered;
  }

  for (const db of databases) {
    await seedDatabase(db, options);
  }
}

// ============================================================================
// Backup and Restore
// ============================================================================

async function backupDatabase(dbConfig: DatabaseConfig, options: D1SetupOptions): Promise<boolean> {
  log(`Backing up database: ${dbConfig.name}`, 'blue');

  if (options.dryRun) {
    log(`  [DRY RUN] Would backup: ${dbConfig.name}`, 'yellow');
    return true;
  }

  const backupDir = join(process.cwd(), '.backups', 'd1');
  if (!existsSync(backupDir)) {
    mkdirSync(backupDir, { recursive: true });
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupFile = join(backupDir, `${dbConfig.name}-${timestamp}.sql`);

  // Export schema and data
  const result = execCommand(
    `wrangler d1 export ${dbConfig.name} --output="${backupFile}"`,
    { silent: !options.verbose }
  );

  if (!result.success) {
    log(`  Failed to backup database`, 'red');
    log(`  Note: wrangler d1 export may not be available. Use manual SQL dump instead.`, 'yellow');
    return false;
  }

  log(`  ✓ Backup saved to: ${backupFile}`, 'green');
  return true;
}

async function backupAllDatabases(options: D1SetupOptions): Promise<void> {
  logSection('Backing Up Databases');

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
    await backupDatabase(db, options);
  }
}

async function restoreDatabase(dbConfig: DatabaseConfig, options: D1SetupOptions): Promise<boolean> {
  log(`Restoring database: ${dbConfig.name}`, 'blue');

  if (options.dryRun) {
    log(`  [DRY RUN] Would restore: ${dbConfig.name}`, 'yellow');
    return true;
  }

  const backupDir = join(process.cwd(), '.backups', 'd1');

  if (!existsSync(backupDir)) {
    log(`  No backups found`, 'red');
    return false;
  }

  // Find latest backup
  const backups = readdirSync(backupDir)
    .filter(f => f.startsWith(dbConfig.name) && f.endsWith('.sql'))
    .sort()
    .reverse();

  if (backups.length === 0) {
    log(`  No backups found for ${dbConfig.name}`, 'red');
    return false;
  }

  const backupFile = join(backupDir, backups[0]);
  log(`  Restoring from: ${backups[0]}`, 'dim');

  if (!options.force) {
    log(`  Warning: This will replace all data in ${dbConfig.name}`, 'yellow');
    log(`  Use --force to confirm`, 'yellow');
    return false;
  }

  const result = execCommand(
    `wrangler d1 execute ${dbConfig.name} --file="${backupFile}"`,
    { silent: !options.verbose }
  );

  if (!result.success) {
    log(`  Failed to restore database`, 'red');
    return false;
  }

  log(`  ✓ Database restored`, 'green');
  return true;
}

async function restoreAllDatabases(options: D1SetupOptions): Promise<void> {
  logSection('Restoring Databases');

  if (!options.force) {
    log('--force is required for restore operations', 'red');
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
    await restoreDatabase(db, options);
  }
}

// ============================================================================
// Drop Database
// ============================================================================

async function dropDatabase(dbConfig: DatabaseConfig, options: D1SetupOptions): Promise<boolean> {
  log(`Dropping database: ${dbConfig.name}`, 'red');

  if (!options.force) {
    log(`  --force is required to drop databases`, 'red');
    return false;
  }

  if (options.dryRun) {
    log(`  [DRY RUN] Would drop: ${dbConfig.name}`, 'yellow');
    return true;
  }

  const result = execCommand(`wrangler d1 delete ${dbConfig.name} --yes`, { silent: true });

  if (!result.success) {
    log(`  Failed to drop database`, 'red');
    return false;
  }

  log(`  ✓ Database dropped`, 'green');
  return true;
}

async function dropAllDatabases(options: D1SetupOptions): Promise<void> {
  logSection('Dropping Databases');

  if (!options.force) {
    log('--force is required to drop databases', 'red');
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
    await dropDatabase(db, options);
  }
}

// ============================================================================
// Main Command Router
// ============================================================================

async function main(): Promise<void> {
  const { command, options } = parseArgs();

  switch (command) {
    case 'create':
      await createAllDatabases(options);
      break;
    case 'migrate':
      await migrateAllDatabases(options);
      break;
    case 'seed':
      await seedAllDatabases(options);
      break;
    case 'backup':
      await backupAllDatabases(options);
      break;
    case 'restore':
      await restoreAllDatabases(options);
      break;
    case 'list':
      await listDatabases(options);
      break;
    case 'drop':
      await dropAllDatabases(options);
      break;
  }
}

// Run
main().catch((error) => {
  console.error('Error:', error.message);
  process.exit(1);
});
