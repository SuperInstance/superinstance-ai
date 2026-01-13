#!/usr/bin/env node
/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * SuperInstance.AI - Disaster Recovery Script
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Production disaster recovery script for restoring backups
 *
 * Usage:
 *   node scripts/ops/backup/restore.ts [environment] [backup-timestamp]
 *
 * Environment: production | staging | development (default: production)
 * Backup Timestamp: The timestamp of the backup to restore (format: YYYY-MM-DDTHH-MM-SS)
 *
 * Examples:
 *   node scripts/ops/backup/restore.ts production 2024-01-15T14-30-00
 *   node scripts/ops/backup/restore.ts staging 2024-01-15T14-30-00
 *
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { execSync } from 'child_process';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { cwd } from 'process';
import * as readline from 'readline';

// Configuration
const CONFIG = {
  environment: process.argv[2] || 'production',
  backupTimestamp: process.argv[3],
  backupDir: join(cwd(), 'backups'),
};

// Readline interface for user input
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

/**
 * Execute shell command
 */
function exec(command: string, cwd?: string): string {
  try {
    return execSync(command, { cwd, encoding: 'utf-8' });
  } catch (error) {
    console.error(`Command failed: ${command}`);
    throw error;
  }
}

/**
 * Prompt user for confirmation
 */
function prompt(question: string): Promise<boolean> {
  return new Promise((resolve) => {
    rl.question(`${question} (yes/no): `, (answer) => {
      resolve(answer.toLowerCase() === 'yes' || answer.toLowerCase() === 'y');
    });
  });
}

/**
 * Find available backups
 */
function findBackups(): string[] {
  const backupPath = join(CONFIG.backupDir, CONFIG.environment);
  const command = `ls -1 ${backupPath} | grep -E 'postgres-backup-.*.sql.gz$' | sed 's/postgres-backup-//' | sed 's/.sql.gz//'`;
  const output = exec(command);
  return output.trim().split('\n').filter(Boolean);
}

/**
 * Read backup manifest
 */
function readManifest(timestamp: string): any {
  const manifestPath = join(CONFIG.backupDir, CONFIG.environment, `manifest-${timestamp}.json`);

  if (!existsSync(manifestPath)) {
    throw new Error(`Manifest not found for timestamp: ${timestamp}`);
  }

  const manifest = JSON.parse(readFileSync(manifestPath, 'utf-8'));
  return manifest;
}

/**
 * Stop all services
 */
function stopServices(): void {
  console.log('🛑 Stopping services...');

  const command = `docker compose -f docker-compose.yml -f docker-compose.prod.yml --env-file .env.${CONFIG.environment} down`;
  exec(command);

  console.log('   ✅ Services stopped');
}

/**
 * Start services
 */
function startServices(): void {
  console.log('🚀 Starting services...');

  const command = `docker compose -f docker-compose.yml -f docker-compose.prod.yml --env-file .env.${CONFIG.environment} up -d`;
  exec(command);

  console.log('   ✅ Services started');
}

/**
 * Restore PostgreSQL database
 */
function restorePostgres(timestamp: string): void {
  console.log('🗄️  Restoring PostgreSQL...');

  const filename = `postgres-backup-${timestamp}.sql.gz`;
  const backupPath = join(CONFIG.backupDir, CONFIG.environment, filename);

  if (!existsSync(backupPath)) {
    throw new Error(`PostgreSQL backup not found: ${filename}`);
  }

  // Start PostgreSQL container
  console.log('   Starting PostgreSQL container...');
  exec(`docker compose -f docker-compose.yml -f docker-compose.prod.yml --env-file .env.${CONFIG.environment} up -d postgres`);

  // Wait for PostgreSQL to be ready
  console.log('   Waiting for PostgreSQL to be ready...');
  exec('sleep 10');

  // Restore database
  console.log('   Restoring database from backup...');
  const command = `gunzip < ${backupPath} | docker exec -i si-postgres psql -U postgres -d superinstance`;
  exec(command);

  console.log('   ✅ PostgreSQL restored');
}

/**
 * Restore Redis data
 */
function restoreRedis(timestamp: string): void {
  console.log('📦 Restoring Redis...');

  const filename = `redis-backup-${timestamp}.rdb`;
  const backupPath = join(CONFIG.backupDir, CONFIG.environment, filename);

  if (!existsSync(backupPath)) {
    throw new Error(`Redis backup not found: ${filename}`);
  }

  // Start Redis container
  console.log('   Starting Redis container...');
  exec(`docker compose -f docker-compose.yml -f docker-compose.prod.yml --env-file .env.${CONFIG.environment} up -d redis`);

  // Wait for Redis to be ready
  console.log('   Waiting for Redis to be ready...');
  exec('sleep 5');

  // Stop Redis to copy the RDB file
  console.log('   Stopping Redis to copy backup...');
  exec(`docker compose -f docker-compose.yml -f docker-compose.prod.yml --env-file .env.${CONFIG.environment} stop redis`);

  // Copy backup file
  console.log('   Copying backup file...');
  const copyCommand = `docker cp ${backupPath} si-redis:/data/dump.rdb`;
  exec(copyCommand);

  // Start Redis
  console.log('   Starting Redis...');
  exec(`docker compose -f docker-compose.yml -f docker-compose.prod.yml --env-file .env.${CONFIG.environment} start redis`);

  console.log('   ✅ Redis restored');
}

/**
 * Restore Cloudflare D1 databases
 */
function restoreCloudflareD1(timestamp: string): void {
  console.log('🗃️  Restoring Cloudflare D1...');

  const manifest = readManifest(timestamp);
  const databases = manifest.sources.cloudflare.d1Databases;

  databases.forEach((db: string) => {
    const filename = `d1-${db}-${timestamp}.sql`;
    const backupPath = join(CONFIG.backupDir, CONFIG.environment, filename);

    if (!existsSync(backupPath)) {
      console.error(`   ⚠️  D1 backup not found: ${filename}`);
      return;
    }

    try {
      const command = `npx wrangler d1 execute ${db} --file=${backupPath} --config wrangler.${CONFIG.environment}.toml`;
      exec(command);
      console.log(`   ✅ Restored D1 database: ${db}`);
    } catch (error) {
      console.error(`   ❌ Failed to restore D1 database: ${db}`);
    }
  });
}

/**
 * Restore Cloudflare KV namespaces
 */
function restoreCloudflareKV(timestamp: string): void {
  console.log('🔑 Restoring Cloudflare KV...');

  const manifest = readManifest(timestamp);
  const namespaces = manifest.sources.cloudflare.kvNamespaces;

  namespaces.forEach((kv: string) => {
    const filename = `kv-${kv}-${timestamp}.json`;
    const backupPath = join(CONFIG.backupDir, CONFIG.environment, filename);

    if (!existsSync(backupPath)) {
      console.error(`   ⚠️  KV backup not found: ${filename}`);
      return;
    }

    try {
      const data = JSON.parse(readFileSync(backupPath, 'utf-8'));

      // Restore each key-value pair
      data.forEach((item: any) => {
        const command = `npx wrangler kv:key put --namespace-id=${kv} --key=${item.key} --value="${item.value}" --config wrangler.${CONFIG.environment}.toml`;
        exec(command);
      });

      console.log(`   ✅ Restored KV namespace: ${kv}`);
    } catch (error) {
      console.error(`   ❌ Failed to restore KV namespace: ${kv}`);
    }
  });
}

/**
 * Verify restore
 */
function verifyRestore(timestamp: string): void {
  console.log('🔍 Verifying restore...');

  const manifest = readManifest(timestamp);

  // Verify PostgreSQL
  console.log('   Verifying PostgreSQL...');
  const pgResult = exec('docker exec si-postgres pg_isready -U postgres').trim();
  if (pgResult.includes('accepting connections')) {
    console.log('   ✅ PostgreSQL is ready');
  } else {
    throw new Error('PostgreSQL verification failed');
  }

  // Verify Redis
  console.log('   Verifying Redis...');
  const redisResult = exec('docker exec si-redis redis-cli ping').trim();
  if (redisResult === 'PONG') {
    console.log('   ✅ Redis is ready');
  } else {
    throw new Error('Redis verification failed');
  }

  console.log('   ✅ All services verified');
}

/**
 * Main execution
 */
async function main(): Promise<void> {
  console.log('╔══════════════════════════════════════════════════════════════════════════╗');
  console.log('║          SuperInstance.AI - Disaster Recovery System                    ║');
  console.log('╚══════════════════════════════════════════════════════════════════════════╝');
  console.log('');
  console.log('⚠️  WARNING: This will replace all current data with the selected backup!');
  console.log('');

  // Find available backups
  const backups = findBackups();

  if (backups.length === 0) {
    console.error('❌ No backups found for the specified environment');
    process.exit(1);
  }

  // If no timestamp specified, list available backups and prompt user
  if (!CONFIG.backupTimestamp) {
    console.log('Available backups:');
    backups.forEach((backup, index) => {
      console.log(`  ${index + 1}. ${backup}`);
    });
    console.log('');
    console.log('Usage: node scripts/ops/backup/restore.ts [environment] [backup-timestamp]');
    process.exit(1);
  }

  // Verify backup exists
  const manifest = readManifest(CONFIG.backupTimestamp);

  console.log('Backup Details:');
  console.log(`  Environment: ${manifest.environment}`);
  console.log(`  Timestamp: ${manifest.timestamp}`);
  console.log(`  Version: ${manifest.version}`);
  console.log(`  Branch: ${manifest.branch}`);
  console.log('');

  // Prompt for confirmation
  const confirmed = await prompt('Do you want to proceed with the restore?');

  if (!confirmed) {
    console.log('❌ Restore cancelled by user');
    process.exit(0);
  }

  // Additional confirmation for production
  if (CONFIG.environment === 'production') {
    const prodConfirmed = await prompt('⚠️  PRODUCTION ENVIRONMENT: Are you absolutely sure you want to continue?');
    if (!prodConfirmed) {
      console.log('❌ Restore cancelled by user');
      process.exit(0);
    }
  }

  try {
    console.log('');
    console.log('🔄 Starting restore process...');
    console.log('');

    // Stop services
    stopServices();

    // Restore databases
    restorePostgres(CONFIG.backupTimestamp);
    restoreRedis(CONFIG.backupTimestamp);

    // Restore Cloudflare resources
    restoreCloudflareD1(CONFIG.backupTimestamp);
    restoreCloudflareKV(CONFIG.backupTimestamp);

    // Start all services
    startServices();

    // Verify restore
    verifyRestore(CONFIG.backupTimestamp);

    console.log('');
    console.log('╔══════════════════════════════════════════════════════════════════════════╗');
    console.log('║                    ✅ Restore Complete                                    ║');
    console.log('╚══════════════════════════════════════════════════════════════════════════╝');
    console.log('');
    console.log('Please verify that all services are running correctly.');
    console.log('');
  } catch (error) {
    console.error('');
    console.error('╔══════════════════════════════════════════════════════════════════════════╗');
    console.error('║                    ❌ Restore Failed                                      ║');
    console.error('╚══════════════════════════════════════════════════════════════════════════╝');
    console.error('');
    console.error(error);
    process.exit(1);
  } finally {
    rl.close();
  }
}

// Run if executed directly
if (require.main === module) {
  main().catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}

export { main as restore };
