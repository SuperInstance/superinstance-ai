#!/usr/bin/env node
/**
 * Configuration Validation Script
 *
 * Validates all worker configurations before deployment
 */

import { loadConfig } from '@superinstance/config';
import { readdirSync, existsSync } from 'fs';
import { join } from 'path';

interface ValidationResult {
  worker: string;
  valid: boolean;
  errors: string[];
  warnings: string[];
}

const results: ValidationResult[] = [];

async function validateWorker(workerPath: string, workerName: string): Promise<ValidationResult> {
  const result: ValidationResult = {
    worker: workerName,
    valid: true,
    errors: [],
    warnings: [],
  };

  try {
    // Check if config file exists
    const configPath = join(workerPath, 'src/config.ts');
    if (!existsSync(configPath)) {
      result.errors.push(`Config file not found: ${configPath}`);
      result.valid = false;
      return result;
    }

    // Check if wrangler.toml exists
    const wranglerPath = join(workerPath, 'wrangler.toml');
    if (!existsSync(wranglerPath)) {
      result.errors.push(`wrangler.toml not found: ${wranglerPath}`);
      result.valid = false;
      return result;
    }

    // Try to load configuration
    const config = await loadConfig({
      environment: 'development',
      validate: true,
    });

    // Check worker-specific configuration
    if (config.worker.name !== workerName) {
      result.warnings.push(
        `Worker name mismatch: expected "${workerName}", got "${config.worker.name}"`
      );
    }

    // Check required environment variables
    const requiredVars = [
      'CLOUDFLARE_ACCOUNT_ID',
      'CLOUDFLARE_API_TOKEN',
      'SESSION_SECRET',
    ];

    for (const varName of requiredVars) {
      if (!process.env[varName]) {
        result.warnings.push(`Required environment variable not set: ${varName}`);
      }
    }

    console.log(`✅ ${workerName}: Valid`);
  } catch (error) {
    result.valid = false;
    result.errors.push(error instanceof Error ? error.message : String(error));
    console.log(`❌ ${workerName}: Invalid`);
  }

  return result;
}

async function main() {
  const workersPath = join(process.cwd(), 'backend/workers');
  const workers = readdirSync(workersPath, { withFileTypes: true })
    .filter(dirent => dirent.isDirectory())
    .map(dirent => dirent.name)
    .filter(name => !name.startsWith('.'));

  console.log('🔍 Validating worker configurations...\n');

  for (const worker of workers) {
    const workerPath = join(workersPath, worker);
    const result = await validateWorker(workerPath, worker);
    results.push(result);
  }

  // Print summary
  console.log('\n📊 Validation Summary:');
  console.log('='.repeat(60));

  const valid = results.filter(r => r.valid).length;
  const invalid = results.filter(r => !r.valid).length;
  const warnings = results.filter(r => r.warnings.length > 0).length;

  console.log(`✅ Valid: ${valid}/${results.length}`);
  console.log(`❌ Invalid: ${invalid}/${results.length}`);
  console.log(`⚠️  With Warnings: ${warnings}/${results.length}`);

  // Print errors
  if (invalid > 0) {
    console.log('\n❌ Errors:');
    for (const result of results.filter(r => !r.valid)) {
      console.log(`\n${result.worker}:`);
      for (const error of result.errors) {
        console.log(`  - ${error}`);
      }
    }
  }

  // Print warnings
  if (warnings > 0) {
    console.log('\n⚠️  Warnings:');
    for (const result of results.filter(r => r.warnings.length > 0)) {
      console.log(`\n${result.worker}:`);
      for (const warning of result.warnings) {
        console.log(`  - ${warning}`);
      }
    }
  }

  // Exit with error code if any validation failed
  if (invalid > 0) {
    process.exit(1);
  }
}

main().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});
