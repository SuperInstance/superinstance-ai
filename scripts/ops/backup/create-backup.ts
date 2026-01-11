#!/usr/bin/env -S pnpm tsx
/**
 * SuperInstance.AI - Backup Creation Script
 *
 * Creates automated backups of databases, configurations, and assets.
 * Supports incremental backups, compression, and R2 storage.
 *
 * Usage:
 *   pnpm tsx scripts/ops/backup/create-backup.ts [environment] [options]
 *
 * Options:
 *   --full          - Create a full backup (default: incremental)
 *   --include-r2    - Include R2 bucket data
 *   --compress      - Compress backup files
 *   --local         - Store backup locally (default: R2)
 */

import { execSync } from 'child_process';
import { writeFileSync, readFileSync, existsSync, mkdirSync, readdirSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { createGzip } from 'zlib';
import { createReadStream, createWriteStream } from 'fs';
import { pipeline } from 'stream/promises';

const __filename = fileURLToPath(import.meta.url);
const __dirname = join(__filename, '..');

interface BackupConfig {
  environment: string;
  full: boolean;
  include_r2: boolean;
  compress: boolean;
  local: boolean;
  backup_dir: string;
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
 * Generates a unique backup ID
 */
function generateBackupId(): string {
  const date = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
  const time = Date.now().toString(36);
  return `backup-${date}-${time}`;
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
 * Creates a D1 database backup
 */
function backupD1Database(config: BackupConfig, dbName: string, metadata: BackupMetadata): void {
  console.log(`\nBacking up D1 database: ${dbName}`);

  const backupId = metadata.id;
  const fileName = `${dbName}-${backupId}.sql`;
  const localPath = join(getBackupDir(), fileName);

  try {
    // Export D1 database to SQL
    const sql = execSync(
      `npx wrangler d1 export superinstance-${dbName} --output=-`,
      { encoding: 'utf-8' }
    );

    writeFileSync(localPath, sql);

    console.log(`  Exported ${sql.length} bytes`);

    // Compress if requested
    if (config.compress) {
      const compressedPath = `${localPath}.gz`;
      execSync(`gzip -c ${localPath} > ${compressedPath}`);
      console.log(`  Compressed to ${compressedPath}`);
    }

    // Upload to R2 if not local
    if (!config.local) {
      const r2Key = `d1/${config.environment}/${dbName}/${fileName}`;
      const uploadPath = config.compress ? `${localPath}.gz` : localPath;

      execSync(
        `npx wrangler r2 object put superinstance-backups/${r2Key} --file=${uploadPath}`,
        { stdio: 'inherit' }
      );

      console.log(`  Uploaded to R2: ${r2Key}`);
    }

    metadata.databases.push(dbName);
  } catch (error) {
    console.error(`  Failed to backup ${dbName}:`, error);
  }
}

/**
 * Creates KV namespace backup
 */
function backupKVNamespace(config: BackupConfig, kvName: string, metadata: BackupMetadata): void {
  console.log(`\nBacking up KV namespace: ${kvName}`);

  const backupId = metadata.id;
  const fileName = `kv-${kvName}-${backupId}.json`;
  const localPath = join(getBackupDir(), fileName);

  try {
    // List all keys in the namespace
    const keys = execSync(
      `npx wrangler kv:key list --namespace-id=${kvName}`,
      { encoding: 'utf-8' }
    );

    const keysData = JSON.parse(keys);
    const backupData: Record<string, string> = {};

    // Export each key's value
    for (const key of keysData) {
      try {
        const value = execSync(
          `npx wrangler kv:key get --namespace-id=${kvName} "${key.name}"`,
          { encoding: 'utf-8' }
        );
        backupData[key.name] = value;
      } catch (error) {
        console.warn(`  Failed to export key ${key.name}`);
      }
    }

    writeFileSync(localPath, JSON.stringify(backupData, null, 2));
    console.log(`  Exported ${Object.keys(backupData).length} keys`);

    // Upload to R2 if not local
    if (!config.local) {
      const r2Key = `kv/${config.environment}/${kvName}/${fileName}`;
      execSync(
        `npx wrangler r2 object put superinstance-backups/${r2Key} --file=${localPath}`,
        { stdio: 'inherit' }
      );
      console.log(`  Uploaded to R2: ${r2Key}`);
    }

    metadata.databases.push(`kv-${kvName}`);
  } catch (error) {
    console.error(`  Failed to backup KV ${kvName}:`, error);
  }
}

/**
 * Backs up worker configuration
 */
function backupWorkerConfig(config: BackupConfig, workerName: string, metadata: BackupMetadata): void {
  console.log(`\nBacking up worker config: ${workerName}`);

  const backupId = metadata.id;
  const fileName = `worker-${workerName}-${backupId}.toml`;
  const localPath = join(getBackupDir(), fileName);

  try {
    const workerPath = join(__dirname, `../../backend/workers/${workerName}`);
    const wranglerPath = join(workerPath, 'wrangler.toml');

    if (!existsSync(wranglerPath)) {
      console.warn(`  No wrangler.toml found for ${workerName}`);
      return;
    }

    const config = readFileSync(wranglerPath, 'utf-8');
    writeFileSync(localPath, config);

    console.log(`  Backed up configuration`);

    // Upload to R2 if not local
    if (!config.local) {
      const r2Key = `workers/${config.environment}/${workerName}/${fileName}`;
      execSync(
        `npx wrangler r2 object put superinstance-backups/${r2Key} --file=${localPath}`,
        { stdio: 'inherit' }
      );
      console.log(`  Uploaded to R2: ${r2Key}`);
    }

    metadata.workers.push(workerName);
  } catch (error) {
    console.error(`  Failed to backup config for ${workerName}:`, error);
  }
}

/**
 * Backs up Terraform state
 */
function backupTerraformState(config: BackupConfig, metadata: BackupMetadata): void {
  console.log('\nBacking up Terraform state');

  const backupId = metadata.id;
  const terraformDir = join(__dirname, '../../infra/terraform');
  const stateFiles = ['terraform.tfstate', 'terraform.tfstate.backup'];

  for (const file of stateFiles) {
    const statePath = join(terraformDir, file);

    if (!existsSync(statePath)) {
      continue;
    }

    const fileName = `terraform-${file}-${backupId}`;
    const localPath = join(getBackupDir(), fileName);

    try {
      const state = readFileSync(statePath, 'utf-8');
      writeFileSync(localPath, state);

      console.log(`  Backed up ${file}`);

      // Upload to R2
      if (!config.local) {
        const r2Key = `terraform/${config.environment}/${fileName}`;
        execSync(
          `npx wrangler r2 object put superinstance-backups/${r2Key} --file=${localPath}`,
          { stdio: 'inherit' }
        );
      }
    } catch (error) {
      console.error(`  Failed to backup ${file}:`, error);
    }
  }
}

/**
 * Creates R2 bucket snapshot
 */
function backupR2Bucket(config: BackupConfig, bucketName: string, metadata: BackupMetadata): void {
  console.log(`\nBacking up R2 bucket: ${bucketName}`);

  if (!config.include_r2) {
    console.log('  Skipped (use --include-r2 to enable)');
    return;
  }

  try {
    // R2 buckets are backed up via lifecycle rules and versioning
    // Here we create a manifest of the current state
    const objects = execSync(
      `npx wrangler r2 object list superinstance-${bucketName}`,
      { encoding: 'utf-8' }
    );

    const backupId = metadata.id;
    const fileName = `r2-${bucketName}-${backupId}.json`;
    const localPath = join(getBackupDir(), fileName);

    writeFileSync(localPath, objects);

    console.log(`  Created bucket manifest with ${JSON.parse(objects).length} objects`);

    // Upload manifest to R2
    if (!config.local) {
      const r2Key = `r2/${config.environment}/${bucketName}/${fileName}`;
      execSync(
        `npx wrangler r2 object put superinstance-backups/${r2Key} --file=${localPath}`,
        { stdio: 'inherit' }
      );
    }

    metadata.files.push(fileName);
  } catch (error) {
    console.error(`  Failed to backup R2 bucket ${bucketName}:`, error);
  }
}

/**
 * Creates backup metadata file
 */
function createBackupMetadata(config: BackupConfig, metadata: BackupMetadata): void {
  const fileName = `metadata-${metadata.id}.json`;
  const localPath = join(getBackupDir(), fileName);

  writeFileSync(localPath, JSON.stringify(metadata, null, 2));

  // Upload to R2
  if (!config.local) {
    const r2Key = `metadata/${config.environment}/${fileName}`;
    execSync(
      `npx wrangler r2 object put superinstance-backups/${r2Key} --file=${localPath}`,
      { stdio: 'inherit' }
    );
  }

  console.log(`\nBackup metadata saved: ${fileName}`);
}

/**
 * Cleans up old backups based on retention policy
 */
function cleanupOldBackups(config: BackupConfig): void {
  console.log('\n=== Cleaning Up Old Backups ===');

  const retentionDays = 30; // Default retention
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - retentionDays);

  console.log(`Retaining backups newer than: ${cutoffDate.toISOString()}`);

  // Clean local backups
  const backupDir = getBackupDir();
  const files = readdirSync(backupDir);

  for (const file of files) {
    const filePath = join(backupDir, file);
    const stats = require('fs').statSync(filePath);

    if (stats.mtime < cutoffDate) {
      console.log(`  Removing old backup: ${file}`);
      try {
        require('fs').unlinkSync(filePath);
      } catch (error) {
        console.warn(`  Failed to remove ${file}`);
      }
    }
  }

  // Clean R2 backups (if configured)
  if (!config.local) {
    console.log('  R2 lifecycle rules will automatically expire old objects');
  }
}

/**
 * Main backup creation function
 */
async function main() {
  const args = process.argv.slice(2);
  const environment = args[0] || process.env.ENVIRONMENT || 'development';

  const validEnvs = ['development', 'staging', 'production'];
  if (!validEnvs.includes(environment)) {
    console.error(`Invalid environment: ${environment}`);
    process.exit(1);
  }

  const config: BackupConfig = {
    environment,
    full: args.includes('--full'),
    include_r2: args.includes('--include-r2'),
    compress: args.includes('--compress'),
    local: args.includes('--local'),
    backup_dir: getBackupDir(),
  };

  console.log(`=== SuperInstance.AI Backup Creation ===`);
  console.log(`Environment: ${environment}`);
  console.log(`Type: ${config.full ? 'Full' : 'Incremental'}`);
  console.log(`Storage: ${config.local ? 'Local' : 'R2'}`);
  console.log(`Started at: ${new Date().toISOString()}`);

  const metadata: BackupMetadata = {
    id: generateBackupId(),
    timestamp: new Date().toISOString(),
    environment,
    type: config.full ? 'full' : 'incremental',
    databases: [],
    workers: [],
    files: [],
    checksums: {},
  };

  try {
    // Backup D1 databases
    console.log('\n=== Backing Up D1 Databases ===');
    const databases = ['sessions', 'memory', 'training', 'bazaar', 'gamification'];
    for (const db of databases) {
      backupD1Database(config, db, metadata);
    }

    // Backup KV namespaces
    console.log('\n=== Backing Up KV Namespaces ===');
    const kvNamespaces = [
      process.env.KV_RATE_LIMIT_ID || '',
      process.env.KV_CACHE_ID || '',
      process.env.KV_SESSION_CACHE_ID || '',
    ].filter(Boolean);

    for (const kvId of kvNamespaces) {
      // Extract name from ID or use a pattern
      const kvName = kvId.split('-')[0] || 'unknown';
      backupKVNamespace(config, kvId, metadata);
    }

    // Backup worker configurations
    console.log('\n=== Backing Up Worker Configurations ===');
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
      backupWorkerConfig(config, worker, metadata);
    }

    // Backup Terraform state
    backupTerraformState(config, metadata);

    // Backup R2 buckets (if requested)
    if (config.include_r2) {
      console.log('\n=== Backing Up R2 Buckets ===');
      const buckets = ['assets', 'projects', 'models', 'cache'];
      for (const bucket of buckets) {
        backupR2Bucket(config, bucket, metadata);
      }
    }

    // Create metadata file
    createBackupMetadata(config, metadata);

    // Cleanup old backups
    cleanupOldBackups(config);

    // Summary
    console.log('\n=== Backup Summary ===');
    console.log(`Backup ID: ${metadata.id}`);
    console.log(`Databases: ${metadata.databases.length}`);
    console.log(`Workers: ${metadata.workers.length}`);
    console.log(`Files: ${metadata.files.length}`);
    console.log(`Completed at: ${new Date().toISOString()}`);

  } catch (error) {
    console.error('\n=== Backup Failed ===');
    console.error(error);
    process.exit(1);
  }
}

main().catch(console.error);
