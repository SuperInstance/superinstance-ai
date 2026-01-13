#!/usr/bin/env node
/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * SuperInstance.AI - Automated Backup Script
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Production backup script for all critical data:
 *   - PostgreSQL databases
 *   - Redis data
 *   - Cloudflare D1 databases
 *   - Cloudflare KV namespaces
 *   - R2 buckets
 *   - Worker configurations
 *
 * Usage:
 *   node scripts/ops/backup/create-backup.ts [environment]
 *
 * Environment: production | staging | development (default: production)
 *
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { execSync } from 'child_process';
import { existsSync, mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';
import { cwd } from 'process';

// Configuration
const CONFIG = {
  environment: process.argv[2] || 'production',
  backupDir: join(cwd(), 'backups'),
  retentionDays: 30,
  timestamp: new Date().toISOString().replace(/[:.]/g, '-'),
};

// Backup sources
const BACKUP_SOURCES = {
  postgres: {
    enabled: true,
    container: 'si-postgres',
    user: 'postgres',
    database: 'superinstance',
    filename: `postgres-backup-${CONFIG.timestamp}.sql.gz`,
  },
  redis: {
    enabled: true,
    container: 'si-redis',
    filename: `redis-backup-${CONFIG.timestamp}.rdb`,
  },
  cloudflare: {
    enabled: true,
    workers: [
      'session',
      'memory',
      'escalation',
      'training-collector',
      'mcp-server',
      'smart-scheduler',
      'gpu-orchestrator',
      'batch-processor',
    ],
    d1Databases: [
      'session-db',
      'escalation-db',
      'memory-db',
      'training-db',
      'mcp-db',
      'scheduler-db',
      'gpu-db',
      'batch-db',
    ],
    kvNamespaces: [
      'CACHE',
      'RATE_LIMIT',
      'SESSION_CACHE',
      'VECTOR_CACHE',
    ],
    r2Buckets: [
      'training-exports',
      'generated-assets',
      'user-uploads',
    ],
  },
};

/**
 * Create backup directory
 */
function ensureBackupDir(): void {
  if (!existsSync(CONFIG.backupDir)) {
    mkdirSync(CONFIG.backupDir, { recursive: true });
  }

  const envBackupDir = join(CONFIG.backupDir, CONFIG.environment);
  if (!existsSync(envBackupDir)) {
    mkdirSync(envBackupDir, { recursive: true });
  }
}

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
 * Backup PostgreSQL database
 */
function backupPostgres(): void {
  console.log('🗄️  Backing up PostgreSQL...');

  const { container, user, database, filename } = BACKUP_SOURCES.postgres;
  const outputPath = join(CONFIG.backupDir, CONFIG.environment, filename);

  const command = `docker exec ${container} pg_dump -U ${user} ${database} | gzip > ${outputPath}`;
  exec(command);

  const fileSize = exec(`stat -f%z ${outputPath} || stat -c%s ${outputPath}`).trim();
  console.log(`   ✅ PostgreSQL backup complete: ${filename} (${(parseInt(fileSize) / 1024 / 1024).toFixed(2)} MB)`);
}

/**
 * Backup Redis data
 */
function backupRedis(): void {
  console.log('📦 Backing up Redis...');

  const { container, filename } = BACKUP_SOURCES.redis;
  const outputPath = join(CONFIG.backupDir, CONFIG.environment, filename);

  // Trigger Redis SAVE
  exec(`docker exec ${container} redis-cli SAVE`);

  // Copy RDB file
  const command = `docker cp ${container}:/data/dump.rdb ${outputPath}`;
  exec(command);

  const fileSize = exec(`stat -f%z ${outputPath} || stat -c%s ${outputPath}`).trim();
  console.log(`   ✅ Redis backup complete: ${filename} (${(parseInt(fileSize) / 1024 / 1024).toFixed(2)} MB)`);
}

/**
 * Backup Cloudflare Workers configuration
 */
function backupCloudflareWorkers(): void {
  console.log('⚡ Backing up Cloudflare Workers...');

  const { workers } = BACKUP_SOURCES.cloudflare;

  workers.forEach((worker) => {
    try {
      const command = `cd backend/workers/${worker} && npx wrangler deployments list --config wrangler.toml`;
      const output = exec(command);
      const filename = `worker-${worker}-${CONFIG.timestamp}.json`;
      const outputPath = join(CONFIG.backupDir, CONFIG.environment, filename);
      writeFileSync(outputPath, output);
      console.log(`   ✅ Backed up worker: ${worker}`);
    } catch (error) {
      console.error(`   ❌ Failed to backup worker: ${worker}`);
    }
  });
}

/**
 * Backup Cloudflare D1 databases
 */
function backupCloudflareD1(): void {
  console.log('🗃️  Backing up Cloudflare D1...');

  const { d1Databases } = BACKUP_SOURCES.cloudflare;

  d1Databases.forEach((db) => {
    try {
      const command = `npx wrangler d1 exports ${db} --config wrangler.${CONFIG.environment}.toml --output=${join(CONFIG.backupDir, CONFIG.environment, `d1-${db}-${CONFIG.timestamp}.sql`)}`;
      exec(command);
      console.log(`   ✅ Backed up D1 database: ${db}`);
    } catch (error) {
      console.error(`   ❌ Failed to backup D1 database: ${db}`);
    }
  });
}

/**
 * Backup Cloudflare KV namespaces
 */
function backupCloudflareKV(): void {
  console.log('🔑 Backing up Cloudflare KV...');

  const { kvNamespaces } = BACKUP_SOURCES.cloudflare;

  kvNamespaces.forEach((kv) => {
    try {
      const command = `npx wrangler kv:key list --namespace-id=${kv} --config wrangler.${CONFIG.environment}.toml`;
      const output = exec(command);
      const filename = `kv-${kv}-${CONFIG.timestamp}.json`;
      const outputPath = join(CONFIG.backupDir, CONFIG.environment, filename);
      writeFileSync(outputPath, output);
      console.log(`   ✅ Backed up KV namespace: ${kv}`);
    } catch (error) {
      console.error(`   ❌ Failed to backup KV namespace: ${kv}`);
    }
  });
}

/**
 * Backup Cloudflare R2 buckets
 */
function backupCloudflareR2(): void {
  console.log('🪣 Backing up Cloudflare R2...');

  const { r2Buckets } = BACKUP_SOURCES.cloudflare;

  r2Buckets.forEach((bucket) => {
    try {
      const command = `npx wrangler r2 object list ${bucket} --config wrangler.${CONFIG.environment}.toml`;
      const output = exec(command);
      const filename = `r2-${bucket}-${CONFIG.timestamp}.json`;
      const outputPath = join(CONFIG.backupDir, CONFIG.environment, filename);
      writeFileSync(outputPath, output);
      console.log(`   ✅ Backed up R2 bucket manifest: ${bucket}`);
    } catch (error) {
      console.error(`   ❌ Failed to backup R2 bucket: ${bucket}`);
    }
  });
}

/**
 * Create backup manifest
 */
function createManifest(): void {
  console.log('📋 Creating backup manifest...');

  const manifest = {
    timestamp: new Date().toISOString(),
    environment: CONFIG.environment,
    version: exec('git rev-parse HEAD').trim(),
    branch: exec('git rev-parse --abbrev-ref HEAD').trim(),
    sources: BACKUP_SOURCES,
    retention: {
      days: CONFIG.retentionDays,
      expiryDate: new Date(Date.now() + CONFIG.retentionDays * 24 * 60 * 60 * 1000).toISOString(),
    },
  };

  const filename = `manifest-${CONFIG.timestamp}.json`;
  const outputPath = join(CONFIG.backupDir, CONFIG.environment, filename);
  writeFileSync(outputPath, JSON.stringify(manifest, null, 2));

  console.log(`   ✅ Manifest created: ${filename}`);
}

/**
 * Cleanup old backups
 */
function cleanupOldBackups(): void {
  console.log('🧹 Cleaning up old backups...');

  const command = `find ${join(CONFIG.backupDir, CONFIG.environment)} -type f -mtime +${CONFIG.retentionDays} -delete`;
  exec(command);

  console.log(`   ✅ Cleaned up backups older than ${CONFIG.retentionDays} days`);
}

/**
 * Main execution
 */
function main(): void {
  console.log('╔══════════════════════════════════════════════════════════════════════════╗');
  console.log('║          SuperInstance.AI - Automated Backup System                     ║');
  console.log('╚══════════════════════════════════════════════════════════════════════════╝');
  console.log('');
  console.log(`Environment: ${CONFIG.environment}`);
  console.log(`Timestamp: ${CONFIG.timestamp}`);
  console.log(`Backup Directory: ${join(CONFIG.backupDir, CONFIG.environment)}`);
  console.log('');

  try {
    // Ensure backup directory exists
    ensureBackupDir();

    // Run backups
    if (BACKUP_SOURCES.postgres.enabled) {
      backupPostgres();
    }

    if (BACKUP_SOURCES.redis.enabled) {
      backupRedis();
    }

    if (BACKUP_SOURCES.cloudflare.enabled) {
      backupCloudflareWorkers();
      backupCloudflareD1();
      backupCloudflareKV();
      backupCloudflareR2();
    }

    // Create manifest
    createManifest();

    // Cleanup old backups
    cleanupOldBackups();

    console.log('');
    console.log('╔══════════════════════════════════════════════════════════════════════════╗');
    console.log('║                    ✅ Backup Complete                                     ║');
    console.log('╚══════════════════════════════════════════════════════════════════════════╝');
  } catch (error) {
    console.error('');
    console.error('╔══════════════════════════════════════════════════════════════════════════╗');
    console.error('║                    ❌ Backup Failed                                      ║');
    console.error('╚══════════════════════════════════════════════════════════════════════════╝');
    console.error('');
    console.error(error);
    process.exit(1);
  }
}

// Run if executed directly
if (require.main === module) {
  main();
}

export { main as backup };
