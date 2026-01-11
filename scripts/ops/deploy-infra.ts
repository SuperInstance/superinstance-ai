#!/usr/bin/env -S pnpm tsx
/**
 * SuperInstance.AI - Infrastructure Deployment Script
 *
 * Deploys the complete infrastructure using Terraform and Wrangler.
 * This script orchestrates the deployment of all Cloudflare resources.
 *
 * Usage:
 *   pnpm tsx scripts/ops/deploy-infra.ts [environment]
 *
 * Environments:
 *   - development (default)
 *   - staging
 *   - production
 */

import { execSync } from 'child_process';
import { readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = join(__filename, '..');

interface DeploymentConfig {
  environment: string;
  account_id: string;
  api_token: string;
  domain: string;
  dry_run: boolean;
}

interface WorkerDeployment {
  name: string;
  path: string;
  environment?: string;
}

interface DatabaseDeployment {
  name: string;
  migrations: string[];
}

/**
 * Validates the deployment environment
 */
function validateEnvironment(env: string): boolean {
  const validEnvs = ['development', 'staging', 'production'];
  return validEnvs.includes(env);
}

/**
 * Loads configuration from environment variables
 */
function loadConfig(environment: string): DeploymentConfig {
  const config: DeploymentConfig = {
    environment,
    account_id: process.env.CLOUDFLARE_ACCOUNT_ID || '',
    api_token: process.env.CLOUDFLARE_API_TOKEN || '',
    domain: process.env.DOMAIN || 'superinstance.ai',
    dry_run: process.env.DRY_RUN === 'true',
  };

  // Validate required configuration
  if (!config.account_id) {
    throw new Error('CLOUDFLARE_ACCOUNT_ID environment variable is required');
  }
  if (!config.api_token) {
    throw new Error('CLOUDFLARE_API_TOKEN environment variable is required');
  }

  return config;
}

/**
 * Executes a command and returns the output
 */
function execCommand(command: string, options: { silent?: boolean; cwd?: string } = {}): string {
  const { silent = false, cwd } = options;

  if (!silent) {
    console.log(`Executing: ${command}`);
  }

  try {
    const output = execSync(command, {
      encoding: 'utf-8',
      stdio: silent ? 'pipe' : 'inherit',
      cwd,
    });
    return output;
  } catch (error) {
    throw new Error(`Command failed: ${command}\n${error}`);
  }
}

/**
 * Initializes Terraform
 */
function initTerraform(config: DeploymentConfig): void {
  console.log('\n=== Initializing Terraform ===');

  const infraDir = join(__dirname, '../../infra/terraform');

  if (!existsSync(infraDir)) {
    throw new Error(`Infrastructure directory not found: ${infraDir}`);
  }

  const tfVars = [
    `cloudflare_api_token=${config.api_token}`,
    `account_id=${config.account_id}`,
    `environment=${config.environment}`,
    `domain=${config.domain}`,
  ].join(' ');

  execCommand(`terraform init -upgrade`, { cwd: infraDir });
  execCommand(`terraform fmt -check`, { cwd: infraDir, silent: true });
}

/**
 * Validates Terraform configuration
 */
function validateTerraform(config: DeploymentConfig): void {
  console.log('\n=== Validating Terraform Configuration ===');

  const infraDir = join(__dirname, '../../infra/terraform');

  execCommand(`terraform validate`, { cwd: infraDir });

  // Plan the deployment
  console.log('\n=== Planning Infrastructure Changes ===');
  execCommand(`terraform plan -out=tfplan -var="account_id=${config.account_id}" -var="environment=${config.environment}"`, {
    cwd: infraDir,
  });
}

/**
 * Deploys infrastructure using Terraform
 */
function deployInfrastructure(config: DeploymentConfig): void {
  console.log('\n=== Deploying Infrastructure ===');

  const infraDir = join(__dirname, '../../infra/terraform');

  if (config.dry_run) {
    console.log('DRY RUN: Skipping terraform apply');
    return;
  }

  const applyCmd = `terraform apply -auto-approve -var="account_id=${config.account_id}" -var="environment=${config.environment}"`;

  execCommand(applyCmd, { cwd: infraDir });
}

/**
 * Gets the list of workers to deploy
 */
function getWorkersToDeploy(): WorkerDeployment[] {
  const workers: WorkerDeployment[] = [
    { name: 'gateway', path: '../../backend/workers/gateway' },
    { name: 'session', path: '../../backend/workers/session' },
    { name: 'memory', path: '../../backend/workers/memory' },
    { name: 'escalation', path: '../../backend/workers/escalation' },
    { name: 'training-collector', path: '../../backend/workers/training-collector' },
    { name: 'godot-integration', path: '../../backend/workers/godot-integration' },
    { name: 'asset-3d', path: '../../backend/workers/asset-3d' },
    { name: 'asset-audio', path: '../../backend/workers/asset-audio' },
    { name: 'bazaar-marketplace', path: '../../backend/workers/bazaar-marketplace' },
    { name: 'gamification', path: '../../backend/workers/gamification' },
    { name: 'mcp-server', path: '../../backend/workers/mcp-server' },
  ];

  return workers;
}

/**
 * Deploys a single worker using Wrangler
 */
function deployWorker(worker: WorkerDeployment, config: DeploymentConfig): void {
  console.log(`\n=== Deploying Worker: ${worker.name} ===`);

  const workerPath = join(__dirname, worker.path);
  const wranglerPath = join(workerPath, 'wrangler.toml');

  if (!existsSync(wranglerPath)) {
    console.warn(`Wrangler config not found for ${worker.name}, skipping...`);
    return;
  }

  if (config.dry_run) {
    console.log(`DRY RUN: Would deploy ${worker.name}`);
    return;
  }

  // Build the worker if package.json exists
  const packageJsonPath = join(workerPath, 'package.json');
  if (existsSync(packageJsonPath)) {
    console.log(`Installing dependencies for ${worker.name}...`);
    execCommand(`pnpm install`, { cwd: workerPath, silent: true });

    console.log(`Building ${worker.name}...`);
    execCommand(`pnpm build`, { cwd: workerPath });
  }

  // Deploy with Wrangler
  const envFlag = config.environment !== 'production' ? `--env ${config.environment}` : '';
  execCommand(`npx wrangler deploy ${envFlag}`, { cwd: workerPath });
}

/**
 * Deploys all workers
 */
function deployWorkers(config: DeploymentConfig): void {
  console.log('\n=== Deploying Workers ===');

  const workers = getWorkersToDeploy();

  for (const worker of workers) {
    try {
      deployWorker(worker, config);
    } catch (error) {
      console.error(`Failed to deploy worker ${worker.name}:`, error);
      if (config.environment === 'production') {
        throw error;  // Fail fast in production
      }
    }
  }
}

/**
 * Runs post-deployment health checks
 */
function runHealthChecks(config: DeploymentConfig): void {
  console.log('\n=== Running Health Checks ===');

  const healthCheckScript = join(__dirname, 'health/check-all.ts');

  if (existsSync(healthCheckScript)) {
    execCommand(`pnpm tsx ${healthCheckScript} ${config.environment}`);
  } else {
    console.warn('Health check script not found, skipping...');
  }
}

/**
 * Outputs deployment summary
 */
function printSummary(config: DeploymentConfig): void {
  console.log('\n=== Deployment Summary ===');
  console.log(`Environment: ${config.environment}`);
  console.log(`Domain: ${config.domain}`);
  console.log(`Dry Run: ${config.dry_run}`);
  console.log('\nWorker URLs:');
  console.log(`- API Gateway: https://api.${config.domain}`);
  console.log(`- Session: https://superinstance-session.${config.domain}`);
  console.log(`- Memory: https://superinstance-memory.${config.domain}`);
  console.log(`- Escalation: https://superinstance-escalation.${config.domain}`);
  console.log(`- Bazaar: https://bazaar.${config.domain}`);
}

/**
 * Main deployment function
 */
async function main() {
  const args = process.argv.slice(2);
  const environment = args[0] || 'development';

  if (!validateEnvironment(environment)) {
    console.error(`Invalid environment: ${environment}`);
    console.error('Valid environments: development, staging, production');
    process.exit(1);
  }

  console.log(`=== SuperInstance.AI Infrastructure Deployment ===`);
  console.log(`Environment: ${environment}`);
  console.log(`Started at: ${new Date().toISOString()}`);

  try {
    const config = loadConfig(environment);

    // Initialize and validate Terraform
    initTerraform(config);
    validateTerraform(config);

    // Deploy infrastructure
    deployInfrastructure(config);

    // Deploy workers
    deployWorkers(config);

    // Run health checks
    if (!config.dry_run) {
      runHealthChecks(config);
    }

    // Print summary
    printSummary(config);

    console.log('\n=== Deployment Completed Successfully ===');
    console.log(`Finished at: ${new Date().toISOString()}`);

  } catch (error) {
    console.error('\n=== Deployment Failed ===');
    console.error(error);
    process.exit(1);
  }
}

// Run the deployment
main().catch(console.error);
