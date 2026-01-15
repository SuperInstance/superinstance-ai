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

import { existsSync, readFileSync, readdirSync, statSync } from 'fs';
import { join } from 'path';
import { cwd } from 'process';
import * as readline from 'readline';
import { SecureFileOperations } from '../../../packages/security/src/file-security';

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
 * Execute shell command (SECURE VERSION - only for whitelisted commands)
 */
function exec(command: string, args: string[], cwd?: string): string {
  // Whitelist of allowed commands
  const ALLOWED_COMMANDS = ['docker'];

  if (!ALLOWED_COMMANDS.includes(command)) {
    throw new Error(`Command not allowed: ${command}`);
  }

  // Validate all arguments
  const { execSync } = require('child_process');
  const { InputValidator } = require('../../../packages/security/src/input-validator');

  const validation = InputValidator.validateCommandArgs(args);
  if (!validation.valid) {
    throw new Error(`Invalid command arguments: ${validation.errors.join(', ')}`);
  }

  try {
    return execSync(`${command} ${validation.sanitizedArgs!.join(' ')}`, { cwd, encoding: 'utf-8' });
  } catch (error) {
    console.error(`Command failed: ${command} ${args.join(' ')}`);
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
 * Find available backups (SECURE VERSION - uses filesystem operations instead of shell commands)
 */
function findBackups(): string[] {
  try {
    const backupPath = join(CONFIG.backupDir, CONFIG.environment);

    // Validate path to prevent directory traversal
    const validation = SecureFileOperations.validatePath(backupPath, CONFIG.backupDir);
    if (!validation.valid) {
      throw new Error(validation.error);
    }

    // Check if directory exists
    if (!existsSync(validation.sanitizedPath!)) {
      console.warn(`Backup directory not found: ${validation.sanitizedPath}`);
      return [];
    }

    // Read directory contents securely
    const files = readdirSync(validation.sanitizedPath!);

    // Filter for backup files using regex (not shell commands)
    const backupRegex = /^postgres-backup-(.+)\.sql\.gz$/;
    const backups: string[] = [];

    for (const file of files) {
      const match = file.match(backupRegex);
      if (match) {
        // Validate the timestamp format
        const timestamp = match[1];
        if (/^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}$/.test(timestamp)) {
          backups.push(timestamp);
        }
      }
    }

    return backups.sort().reverse(); // Most recent first
  } catch (error) {
    console.error(`Failed to find backups: ${error instanceof Error ? error.message : 'Unknown error'}`);
    return [];
  }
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

  exec('docker', [
    'compose',
    '-f', 'docker-compose.yml',
    '-f', 'docker-compose.prod.yml',
    `--env-file`, `.env.${CONFIG.environment}`,
    'down'
  ]);

  console.log('   ✅ Services stopped');
}

/**
 * Start services
 */
function startServices(): void {
  console.log('🚀 Starting services...');

  exec('docker', [
    'compose',
    '-f', 'docker-compose.yml',
    '-f', 'docker-compose.prod.yml',
    `--env-file`, `.env.${CONFIG.environment}`,
    'up', '-d'
  ]);

  console.log('   ✅ Services started');
}

/**
 * Restore PostgreSQL database
 */
function restorePostgres(timestamp: string): void {
  console.log('🗄️  Restoring PostgreSQL...');

  const filename = `postgres-backup-${timestamp}.sql.gz`;
  const backupPath = join(CONFIG.backupDir, CONFIG.environment, filename);

  // Validate backup path
  const validation = SecureFileOperations.validatePath(backupPath, CONFIG.backupDir);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  if (!existsSync(validation.sanitizedPath!)) {
    throw new Error(`PostgreSQL backup not found: ${filename}`);
  }

  // Start PostgreSQL container
  console.log('   Starting PostgreSQL container...');
  exec('docker', [
    'compose',
    '-f', 'docker-compose.yml',
    '-f', 'docker-compose.prod.yml',
    `--env-file`, `.env.${CONFIG.environment}`,
    'up', '-d', 'postgres'
  ]);

  // Wait for PostgreSQL to be ready
  console.log('   Waiting for PostgreSQL to be ready...');
  exec('sleep', ['10']);

  // Restore database using secure file operations
  console.log('   Restoring database from backup...');
  const { execSync } = require('child_process');
  const gunzip = execSync(`gunzip < "${validation.sanitizedPath}"`, { encoding: 'utf-8' });
  execSync('docker exec -i si-postgres psql -U postgres -d superinstance', { input: gunzip });

  console.log('   ✅ PostgreSQL restored');
}

/**
 * Restore Redis data
 */
function restoreRedis(timestamp: string): void {
  console.log('📦 Restoring Redis...');

  const filename = `redis-backup-${timestamp}.rdb`;
  const backupPath = join(CONFIG.backupDir, CONFIG.environment, filename);

  // Validate backup path
  const validation = SecureFileOperations.validatePath(backupPath, CONFIG.backupDir);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  if (!existsSync(validation.sanitizedPath!)) {
    throw new Error(`Redis backup not found: ${filename}`);
  }

  // Start Redis container
  console.log('   Starting Redis container...');
  exec('docker', [
    'compose',
    '-f', 'docker-compose.yml',
    '-f', 'docker-compose.prod.yml',
    `--env-file`, `.env.${CONFIG.environment}`,
    'up', '-d', 'redis'
  ]);

  // Wait for Redis to be ready
  console.log('   Waiting for Redis to be ready...');
  exec('sleep', ['5']);

  // Stop Redis to copy the RDB file
  console.log('   Stopping Redis to copy backup...');
  exec('docker', [
    'compose',
    '-f', 'docker-compose.yml',
    '-f', 'docker-compose.prod.yml',
    `--env-file`, `.env.${CONFIG.environment}`,
    'stop', 'redis'
  ]);

  // Copy backup file (validated path)
  console.log('   Copying backup file...');
  exec('docker', [
    'cp',
    validation.sanitizedPath!,
    'si-redis:/data/dump.rdb'
  ]);

  // Start Redis
  console.log('   Starting Redis...');
  exec('docker', [
    'compose',
    '-f', 'docker-compose.yml',
    '-f', 'docker-compose.prod.yml',
    `--env-file`, `.env.${CONFIG.environment}`,
    'start', 'redis'
  ]);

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

    // Validate backup path
    const validation = SecureFileOperations.validatePath(backupPath, CONFIG.backupDir);
    if (!validation.valid) {
      console.error(`   ⚠️  Invalid backup path: ${validation.error}`);
      return;
    }

    if (!existsSync(validation.sanitizedPath!)) {
      console.error(`   ⚠️  D1 backup not found: ${filename}`);
      return;
    }

    try {
      exec('npx', [
        'wrangler',
        'd1',
        'execute',
        db,
        `--file=${validation.sanitizedPath}`,
        `--config=wrangler.${CONFIG.environment}.toml`
      ]);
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
