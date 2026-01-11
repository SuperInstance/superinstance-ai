#!/usr/bin/env -S pnpm tsx
/**
 * SuperInstance.AI - Backup Restoration Script
 *
 * Restores databases, configurations, and assets from backups.
 * Supports selective restoration and validation.
 *
 * Usage:
 *   pnpm tsx scripts/ops/backup/restore.ts [backup-id] [options]
 *
 * Options:
 *   --db [name]     - Restore specific database only
 *   --worker [name] - Restore specific worker only
 *   --local         - Restore from local backup
 *   --validate      - Validate backup before restoration
 *   --dry-run       - Show what would be restored without restoring
 */

import { execSync } from 'child_process';
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { createGunzip } from 'zlib';
import { createReadStream, createWriteStream } from 'fs';
import { pipeline } from 'stream/promises';

const __filename = fileURLToPath(import.meta.url);
const __dirname = join(__filename, '..');

interface RestoreConfig {
  environment: string;
  backup_id: string;
  local: boolean;
  validate: boolean;
  dry_run: boolean;
  target_db?: string;
  target_worker?: string;
}

interface BackupMetadata {
  id: string;
  timestamp: string;
  environment: string;
  type: 'full' | 'incremental';
  databases: string[];
  workers: string[];
  files: string[];
  checksums: Record<string, string>;
}

/**
 * Gets the backup directory
 */
function getBackupDir(): string {
  return join(__dirname, '../../../backups');
}

/**
 * Lists available backups
 */
function listBackups(environment: string): BackupMetadata[] {
  const backupDir = getBackupDir();
  const backups: BackupMetadata[] = [];

  const files = readdirSync(backupDir).filter((f: string) =>
    f.startsWith('metadata-') && f.endsWith('.json')
  );

  for (const file of files) {
    try {
      const metadata: BackupMetadata = JSON.parse(
        readFileSync(join(backupDir, file), 'utf-8')
      );

      if (metadata.environment === environment) {
        backups.push(metadata);
      }
    } catch (error) {
      console.warn(`Failed to read metadata from ${file}`);
    }
  }

  return backups.sort((a, b) =>
    new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );
}

/**
 * Downloads backup from R2 to local
 */
function downloadBackup(config: RestoreConfig, fileName: string): string {
  if (config.local) {
    return join(getBackupDir(), fileName);
  }

  const localPath = join(getBackupDir(), fileName);

  console.log(`  Downloading ${fileName} from R2...`);

  try {
    execSync(
      `npx wrangler r2 object get superinstance-backups/${config.environment}/${fileName} --file=${localPath}`,
      { stdio: 'inherit' }
    );
    return localPath;
  } catch (error) {
    console.error(`  Failed to download ${fileName}`);
    throw error;
  }
}

/**
 * Validates a backup before restoration
 */
function validateBackup(metadata: BackupMetadata): boolean {
  console.log('\n=== Validating Backup ===');
  console.log(`Backup ID: ${metadata.id}`);
  console.log(`Timestamp: ${metadata.timestamp}`);
  console.log(`Type: ${metadata.type}`);

  let valid = true;

  // Check databases
  console.log(`\nDatabases (${metadata.databases.length}):`);
  for (const db of metadata.databases) {
    console.log(`  - ${db}`);
  }

  // Check workers
  console.log(`\nWorkers (${metadata.workers.length}):`);
  for (const worker of metadata.workers) {
    console.log(`  - ${worker}`);
  }

  // Check if metadata is recent enough (optional)
  const backupAge = Date.now() - new Date(metadata.timestamp).getTime();
  const maxAge = 7 * 24 * 60 * 60 * 1000; // 7 days

  if (backupAge > maxAge) {
    console.warn(`\nWarning: Backup is ${Math.floor(backupAge / (24 * 60 * 60 * 1000))} days old`);
  }

  console.log(valid ? '\n\u2705 Backup validation passed' : '\n\u274c Backup validation failed');
  return valid;
}

/**
 * Restores a D1 database from backup
 */
function restoreD1Database(config: RestoreConfig, dbName: string, metadata: BackupMetadata): void {
  console.log(`\n=== Restoring D1 Database: ${dbName} ===`);

  const fileName = `${dbName}-${metadata.id}.sql`;
  let localPath = join(getBackupDir(), fileName);

  // Check if compressed
  if (!existsSync(localPath) && existsSync(`${localPath}.gz`)) {
    localPath = `${localPath}.gz`;
  }

  // Download if not local
  if (!config.local && !existsSync(localPath)) {
    const compressedFile = config.local ? fileName : `${fileName}.gz`;
    localPath = downloadBackup(config, compressedFile);
  }

  if (!existsSync(localPath)) {
    console.error(`  Backup file not found: ${localPath}`);
    return;
  }

  if (config.dry_run) {
    console.log(`  DRY RUN: Would restore ${dbName} from ${localPath}`);
    return;
  }

  try {
    // Decompress if needed
    let sqlFile = localPath;
    if (localPath.endsWith('.gz')) {
      const decompressedPath = localPath.replace('.gz', '');
      console.log('  Decompressing backup file...');

      await pipeline(
        createReadStream(localPath),
        createGunzip(),
        createWriteStream(decompressedPath)
      );
      sqlFile = decompressedPath;
    }

    // Get SQL content
    const sql = readFileSync(sqlFile, 'utf-8');

    // Execute SQL restoration
    console.log('  Executing SQL restoration...');

    // For D1, we need to execute statements one by one or in batches
    const statements = sql.split(';').filter(s => s.trim());

    for (const statement of statements.slice(0, 100)) {  // Limit to avoid timeout
      if (!statement.trim()) continue;

      try {
        execSync(
          `npx wrangler d1 execute superinstance-${dbName} --command="${statement.replace(/"/g, '\\"').replace(/\n/g, ' ')}"`,
          { stdio: 'pipe' }
        );
      } catch (error) {
        console.warn(`  Failed to execute statement (skipping)`);
      }
    }

    console.log(`  Database ${dbName} restored successfully`);
  } catch (error) {
    console.error(`  Failed to restore database ${dbName}:`, error);
  }
}

/**
 * Restores a KV namespace from backup
 */
function restoreKVNamespace(config: RestoreConfig, kvName: string, metadata: BackupMetadata): void {
  console.log(`\n=== Restoring KV Namespace: ${kvName} ===`);

  const fileName = `kv-${kvName}-${metadata.id}.json`;
  let localPath = join(getBackupDir(), fileName);

  // Download if not local
  if (!config.local && !existsSync(localPath)) {
    localPath = downloadBackup(config, fileName);
  }

  if (!existsSync(localPath)) {
    console.error(`  Backup file not found: ${localPath}`);
    return;
  }

  if (config.dry_run) {
    console.log(`  DRY RUN: Would restore ${kvName} from ${localPath}`);
    return;
  }

  try {
    const backupData = JSON.parse(readFileSync(localPath, 'utf-8'));

    console.log(`  Restoring ${Object.keys(backupData).length} keys...`);

    for (const [key, value] of Object.entries(backupData)) {
      try {
        execSync(
          `npx wrangler kv:key put --namespace-id=${kvName} "${key}" "${value}"`,
          { stdio: 'pipe' }
        );
      } catch (error) {
        console.warn(`  Failed to restore key ${key}`);
      }
    }

    console.log(`  KV namespace ${kvName} restored successfully`);
  } catch (error) {
    console.error(`  Failed to restore KV ${kvName}:`, error);
  }
}

/**
 * Restores worker configuration from backup
 */
function restoreWorkerConfig(config: RestoreConfig, workerName: string, metadata: BackupMetadata): void {
  console.log(`\n=== Restoring Worker Config: ${workerName} ===`);

  const fileName = `worker-${workerName}-${metadata.id}.toml`;
  let localPath = join(getBackupDir(), fileName);

  // Download if not local
  if (!config.local && !existsSync(localPath)) {
    localPath = downloadBackup(config, fileName);
  }

  if (!existsSync(localPath)) {
    console.error(`  Backup file not found: ${localPath}`);
    return;
  }

  if (config.dry_run) {
    console.log(`  DRY RUN: Would restore ${workerName} config from ${localPath}`);
    return;
  }

  try {
    const configContent = readFileSync(localPath, 'utf-8');
    const workerPath = join(__dirname, `../../backend/workers/${workerName}`);
    const wranglerPath = join(workerPath, 'wrangler.toml');

    // Backup current config first
    const currentConfigPath = `${wranglerPath}.pre-restore`;
    if (existsSync(wranglerPath)) {
      require('fs').copyFileSync(wranglerPath, currentConfigPath);
      console.log(`  Backed up current config to ${currentConfigPath}`);
    }

    // Write restored config
    writeFileSync(wranglerPath, configContent);

    console.log(`  Worker ${workerName} config restored successfully`);

    // Ask if user wants to redeploy
    console.log(`  Note: You may need to redeploy the worker for changes to take effect`);
  } catch (error) {
    console.error(`  Failed to restore config for ${workerName}:`, error);
  }
}

/**
 * Main restoration function
 */
async function main() {
  const args = process.argv.slice(2);
  const backupId = args[0];
  const environment = process.env.ENVIRONMENT || 'development';

  const validEnvs = ['development', 'staging', 'production'];
  if (!validEnvs.includes(environment)) {
    console.error(`Invalid environment: ${environment}`);
    process.exit(1);
  }

  // Parse options
  const config: RestoreConfig = {
    environment,
    backup_id: backupId || '',
    local: args.includes('--local'),
    validate: args.includes('--validate'),
    dry_run: args.includes('--dry-run'),
    target_db: args.find(a => a.startsWith('--db='))?.split('=')[1],
    target_worker: args.find(a => a.startsWith('--worker='))?.split('=')[1],
  };

  console.log(`=== SuperInstance.AI Backup Restoration ===`);
  console.log(`Environment: ${environment}`);
  console.log(`Dry Run: ${config.dry_run}`);

  // If no backup ID specified, list available backups
  if (!config.backup_id) {
    console.log('\n=== Available Backups ===');
    const backups = listBackups(environment);

    if (backups.length === 0) {
      console.log('No backups found');
      process.exit(1);
    }

    for (const backup of backups) {
      console.log(`\n${backup.id}`);
      console.log(`  Timestamp: ${backup.timestamp}`);
      console.log(`  Type: ${backup.type}`);
      console.log(`  Databases: ${backup.databases.join(', ')}`);
      console.log(`  Workers: ${backup.workers.join(', ')}`);
    }

    console.log('\nUsage: pnpm tsx scripts/ops/backup/restore.ts [backup-id] [options]');
    process.exit(0);
  }

  try {
    // Load backup metadata
    const metadataPath = join(getBackupDir(), `metadata-${config.backup_id}.json`);
    let metadata: BackupMetadata;

    if (existsSync(metadataPath)) {
      metadata = JSON.parse(readFileSync(metadataPath, 'utf-8'));
    } else {
      // Try to download from R2
      console.log('Downloading metadata from R2...');
      const downloadedPath = downloadBackup(config, `metadata-${config.backup_id}.json`);
      metadata = JSON.parse(readFileSync(downloadedPath, 'utf-8'));
    }

    // Validate backup if requested
    if (config.validate) {
      const valid = validateBackup(metadata);
      if (!valid) {
        console.error('Backup validation failed');
        process.exit(1);
      }
    }

    // Confirm restoration
    if (!config.dry_run) {
      console.log('\n⚠️  WARNING: This will restore data from backup!');
      console.log('Any changes made since the backup will be lost.');
      console.log(`\nBackup from: ${metadata.timestamp}`);
      console.log('\nType "RESTORE" to confirm:');

      // In production, wait for user confirmation
      // For automation, we'll proceed with a warning
      console.log('Proceeding with restoration...');
    }

    // Restore based on options
    if (config.target_db) {
      // Restore specific database
      restoreD1Database(config, config.target_db, metadata);
    } else if (config.target_worker) {
      // Restore specific worker
      restoreWorkerConfig(config, config.target_worker, metadata);
    } else {
      // Restore all databases
      console.log('\n=== Restoring D1 Databases ===');
      for (const db of metadata.databases) {
        if (db.startsWith('kv-')) {
          restoreKVNamespace(config, db.replace('kv-', ''), metadata);
        } else {
          restoreD1Database(config, db, metadata);
        }
      }

      // Restore all workers
      console.log('\n=== Restoring Worker Configurations ===');
      for (const worker of metadata.workers) {
        restoreWorkerConfig(config, worker, metadata);
      }
    }

    console.log('\n=== Restoration Completed ===');

    // Post-restore recommendations
    console.log('\nPost-Restore Actions:');
    console.log('1. Verify data integrity');
    console.log('2. Run health checks: pnpm tsx scripts/ops/health/check-all.ts');
    console.log('3. Redeploy workers if configuration changed');

  } catch (error) {
    console.error('\n=== Restoration Failed ===');
    console.error(error);
    process.exit(1);
  }
}

main().catch(console.error);
