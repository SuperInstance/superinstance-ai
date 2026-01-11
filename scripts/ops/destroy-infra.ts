#!/usr/bin/env -S pnpm tsx
/**
 * SuperInstance.AI - Infrastructure Teardown Script
 *
 * Destroys the infrastructure using Terraform. This is a dangerous operation
 * and should be used with caution, especially in production.
 *
 * Usage:
 *   pnpm tsx scripts/ops/destroy-infra.ts [environment]
 *
 * Environments:
 *   - development (default)
 *   - staging
 *   - production (requires confirmation)
 *
 * WARNING: This operation cannot be undone!
 */

import { execSync } from 'child_process';
import { existsSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import * as readline from 'readline';

const __filename = fileURLToPath(import.meta.url);
const __dirname = join(__filename, '..');

interface TeardownConfig {
  environment: string;
  account_id: string;
  api_token: string;
  force: boolean;
}

/**
 * Prompts the user for confirmation
 */
async function confirmDestruction(environment: string): Promise<boolean> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const confirmString = environment === 'production'
    ? `DESTROY-${environment.toUpperCase()}`
    : environment;

  const question = `\n${'='.repeat(60)}
WARNING: You are about to DESTROY the ${environment} infrastructure!
This action CANNOT be undone.

Type '${confirmString}' to confirm: `;

  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer === confirmString);
    });
  });
}

/**
 * Creates a backup before destruction
 */
function createBackup(config: TeardownConfig): void {
  console.log('\n=== Creating Backup Before Destruction ===');

  const backupScript = join(__dirname, 'backup/create-backup.ts');

  if (existsSync(backupScript)) {
    execSync(`pnpm tsx ${backupScript} ${config.environment}`, {
      stdio: 'inherit',
    });
  } else {
    console.warn('Backup script not found, proceeding without backup...');
  }
}

/**
 * Destroys Terraform infrastructure
 */
function destroyInfrastructure(config: TeardownConfig): void {
  console.log('\n=== Destroying Infrastructure ===');

  const infraDir = join(__dirname, '../../infra/terraform');

  if (!existsSync(infraDir)) {
    throw new Error(`Infrastructure directory not found: ${infraDir}`);
  }

  // Initialize Terraform
  console.log('Initializing Terraform...');
  execSync('terraform init', { cwd: infraDir, stdio: 'inherit' });

  // Show what will be destroyed
  console.log('\nPlanning destruction...');
  execSync(
    `terraform plan -destroy -var="account_id=${config.account_id}" -var="environment=${config.environment}"`,
    { cwd: infraDir, stdio: 'inherit' }
  );

  // Confirm destruction
  if (!config.force) {
    const confirmed = confirmDestruction(config.environment);
    if (!confirmed) {
      console.log('\nDestruction cancelled.');
      process.exit(0);
    }
  }

  // Execute destruction
  console.log('\nDestroying infrastructure...');
  execSync(
    `terraform destroy -auto-approve -var="account_id=${config.account_id}" -var="environment=${config.environment}"`,
    { cwd: infraDir, stdio: 'inherit' }
  );
}

/**
 * Removes workers from Cloudflare
 */
function removeWorkers(config: TeardownConfig): void {
  console.log('\n=== Removing Workers ===');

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
    const workerPath = join(__dirname, `../../backend/workers/${worker}`);
    const wranglerPath = join(workerPath, 'wrangler.toml');

    if (!existsSync(wranglerPath)) {
      continue;
    }

    try {
      console.log(`Removing worker: ${worker}`);
      const envFlag = config.environment !== 'production' ? `--env ${config.environment}` : '';
      execSync(`npx wrangler delete ${envFlag}`, {
        cwd: workerPath,
        stdio: 'inherit',
      });
    } catch (error) {
      console.warn(`Failed to remove worker ${worker}, it may have already been deleted.`);
    }
  }
}

/**
 * Removes KV namespaces
 */
function removeKVNamespaces(config: TeardownConfig): void {
  console.log('\n=== Removing KV Namespaces ===');

  const kvNamespaces = [
    'rate-limit',
    'cache',
    'session-cache',
    'gap-cache',
  ];

  const prefix = config.environment === 'production' ? 'superinstance' : `superinstance-${config.environment}`;

  for (const kv of kvNamespaces) {
    try {
      const name = `${prefix}-${kv}`;
      console.log(`Removing KV namespace: ${name}`);
      execSync(`npx wrangler kv:namespace delete "${name}"`, {
        stdio: 'inherit',
      });
    } catch (error) {
      console.warn(`Failed to remove KV namespace ${kv}, it may have already been deleted.`);
    }
  }
}

/**
 * Removes D1 databases
 */
function removeD1Databases(config: TeardownConfig): void {
  console.log('\n=== Removing D1 Databases ===');

  const databases = [
    'sessions',
    'memory',
    'training',
    'bazaar',
    'gamification',
    'analytics',
  ];

  const prefix = config.environment === 'production' ? 'superinstance' : `superinstance-${config.environment}`;

  for (const db of databases) {
    try {
      const name = `${prefix}-${db}`;
      console.log(`Removing D1 database: ${name}`);
      execSync(`npx wrangler d1 delete "${name}"`, {
        stdio: 'inherit',
      });
    } catch (error) {
      console.warn(`Failed to remove D1 database ${db}, it may have already been deleted.`);
    }
  }
}

/**
 * Removes R2 buckets
 */
function removeR2Buckets(config: TeardownConfig): void {
  console.log('\n=== Emptying R2 Buckets ===');

  const buckets = [
    'assets',
    'projects',
    'backups',
    'models',
    'logs',
    'cache',
  ];

  const prefix = config.environment === 'production' ? 'superinstance' : `superinstance-${config.environment}`;

  for (const bucket of buckets) {
    try {
      const name = `${prefix}-${bucket}`;
      console.log(`Emptying R2 bucket: ${name}`);

      // First, list all objects in the bucket
      const objects = execSync(`npx wrangler r2 object list "${name}"`, {
        encoding: 'utf-8',
      });

      // Delete all objects
      if (objects.trim()) {
        execSync(`npx wrangler r2 bucket delete "${name}"`, {
          stdio: 'inherit',
        });
      }
    } catch (error) {
      console.warn(`Failed to empty R2 bucket ${bucket}, it may already be empty.`);
    }
  }
}

/**
 * Main teardown function
 */
async function main() {
  const args = process.argv.slice(2);
  const environment = args[0] || 'development';
  const force = args.includes('--force');

  const validEnvs = ['development', 'staging', 'production'];
  if (!validEnvs.includes(environment)) {
    console.error(`Invalid environment: ${environment}`);
    console.error('Valid environments: development, staging, production');
    process.exit(1);
  }

  console.log(`=== SuperInstance.AI Infrastructure Teardown ===`);
  console.log(`Environment: ${environment}`);
  console.log(`Started at: ${new Date().toISOString()}`);

  // Production requires extra confirmation
  if (environment === 'production' && !force) {
    const confirmed = await confirmDestruction(environment);
    if (!confirmed) {
      console.log('\nDestruction cancelled.');
      process.exit(0);
    }
  }

  const config: TeardownConfig = {
    environment,
    account_id: process.env.CLOUDFLARE_ACCOUNT_ID || '',
    api_token: process.env.CLOUDFLARE_API_TOKEN || '',
    force,
  };

  if (!config.account_id) {
    throw new Error('CLOUDFLARE_ACCOUNT_ID environment variable is required');
  }
  if (!config.api_token) {
    throw new Error('CLOUDFLARE_API_TOKEN environment variable is required');
  }

  try {
    // Create backup before destruction
    if (environment === 'production' || environment === 'staging') {
      createBackup(config);
    }

    // Destroy Terraform infrastructure
    destroyInfrastructure(config);

    // Remove workers
    removeWorkers(config);

    // Remove KV namespaces
    removeKVNamespaces(config);

    // Remove D1 databases
    removeD1Databases(config);

    // Empty R2 buckets
    removeR2Buckets(config);

    console.log('\n=== Teardown Completed ===');
    console.log(`Finished at: ${new Date().toISOString()}`);
    console.log('\nNOTE: Some resources may take a few minutes to be fully removed.');

  } catch (error) {
    console.error('\n=== Teardown Failed ===');
    console.error(error);
    process.exit(1);
  }
}

main().catch(console.error);
