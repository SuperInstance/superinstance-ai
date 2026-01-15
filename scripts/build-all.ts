#!/usr/bin/env node

import { execSync } from 'child_process';
import path from 'path';
import fs from 'fs';

interface PackageInfo {
  name: string;
  path: string;
  scripts: { [key: string]: string };
}

const packages: PackageInfo[] = [
  { name: '@superinstance/shared', path: 'packages/shared', scripts: { build: 'tsc' } },
  { name: '@superinstance/security', path: 'packages/security', scripts: { build: 'tsc' } }
];

const extensions = [
  { name: 'si-vibe-coder', path: 'apps/theia-ide/extensions/si-vibe-coder', scripts: { build: 'tsc' } },
  { name: 'si-agent-director', path: 'apps/theia-ide/extensions/si-agent-director', scripts: { build: 'tsc' } },
  { name: 'si-multi-model', path: 'apps/theia-ide/extensions/si-multi-model', scripts: { build: 'tsc' } },
  { name: 'si-bazaar', path: 'apps/theia-ide/extensions/si-bazaar', scripts: { build: 'tsc' } },
  { name: 'si-gassist', path: 'apps/theia-ide/extensions/si-gassist', scripts: { build: 'tsc' } },
  { name: 'si-hypergraph-viz', path: 'apps/theia-ide/extensions/si-hypergraph-viz', scripts: { build: 'tsc' } },
  { name: 'si-creator-mode', path: 'apps/theia-ide/extensions/si-creator-mode', scripts: { build: 'tsc' } },
  { name: 'si-outcome-tracker', path: 'apps/theia-ide/extensions/si-outcome-tracker', scripts: { build: 'tsc' } },
  { name: 'si-cost-analytics', path: 'apps/theia-ide/extensions/si-cost-analytics', scripts: { build: 'tsc' } },
  { name: 'si-digital-tutor', path: 'apps/theia-ide/extensions/si-digital-tutor', scripts: { build: 'tsc' } },
  { name: 'si-asset-generator', path: 'apps/theia-ide/extensions/si-asset-generator', scripts: { build: 'tsc' } },
  { name: 'si-workflow-editor', path: 'apps/theia-ide/extensions/si-workflow-editor', scripts: { build: 'tsc' } },
  { name: 'si-openhands', path: 'apps/theia-ide/extensions/si-openhands', scripts: { build: 'tsc' } },
  { name: 'si-setup-wizard', path: 'apps/theia-ide/extensions/si-setup-wizard', scripts: { build: 'tsc' } },
  { name: 'si-workflow-marketplace', path: 'apps/theia-ide/extensions/si-workflow-marketplace', scripts: { build: 'tsc' } }
];

const workers = [
  'memory',
  'agent-director',
  'mcp-server',
  'langgraph',
  'slm-swarm',
  'asset-generation',
  'voice-pipeline',
  'escalation',
  'preference-learning',
  'smart-scheduler',
  'gamification',
  'gpu-orchestrator',
  'cache-optimizer',
  'batch-processor',
  'tracing',
  'session',
  'gateway',
  'character-context',
  'godot-integration',
  'training-collector',
  'multi-region-deployer',
  'community-marketplace',
  'bazaar-marketplace',
  'performance-monitor',
  'auto-scaler',
  'playtesting-agents',
  'godot-project-gen',
  'performance',
  'asset-audio'
];

function executeCommand(command: string, cwd: string = process.cwd()): void {
  console.log(`🚀 Running: ${command}`);
  console.log(`📁 In directory: ${cwd}`);

  try {
    execSync(command, {
      cwd,
      stdio: 'inherit',
      env: { ...process.env, NODE_ENV: 'production' }
    });
    console.log(`✅ Success: ${command}\n`);
  } catch (error) {
    console.error(`❌ Failed: ${command}`);
    console.error(`📁 In directory: ${cwd}`);
    console.error(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    process.exit(1);
  }
}

function buildPackages(packages: PackageInfo[]): void {
  console.log('🏗️  Building packages...\n');

  const startTime = Date.now();

  for (const pkg of packages) {
    if (!fs.existsSync(pkg.path)) {
      console.warn(`⚠️  Package path does not exist: ${pkg.path}`);
      continue;
    }

    console.log(`📦 Building ${pkg.name}...`);

    if (pkg.scripts.build) {
      executeCommand(`pnpm run build`, pkg.path);
    }

    // Run type check if available
    if (pkg.scripts.typeCheck) {
      executeCommand(`pnpm run type-check`, pkg.path);
    }
  }

  const endTime = Date.now();
  console.log(`✅ Package builds completed in ${(endTime - startTime) / 1000}s`);
}

function buildWorkers(): void {
  console.log('🏗️  Building backend workers...\n');

  const startTime = Date.now();

  for (const worker of workers) {
    const workerPath = `backend/workers/${worker}`;
    if (!fs.existsSync(workerPath)) {
      console.warn(`⚠️  Worker path does not exist: ${workerPath}`);
      continue;
    }

    console.log(`🔄 Building worker: ${worker}`);
    executeCommand(`pnpm run build`, workerPath);
  }

  const endTime = Date.now();
  console.log(`✅ Worker builds completed in ${(endTime - startTime) / 1000}s`);
}

function buildExtensions(): void {
  console.log('🏗️  building extensions...\n');

  const startTime = Date.now();

  for (const ext of extensions) {
    if (!fs.existsSync(ext.path)) {
      console.warn(`⚠️  Extension path does not exist: ${ext.path}`);
      continue;
    }

    console.log(`🔌 Building extension: ${ext.name}`);
    executeCommand(`pnpm run build`, ext.path);
  }

  const endTime = Date.now();
  console.log(`✅ Extension builds completed in ${(endTime - startTime) / 1000}s`);
}

function main() {
  console.log('🚀 Starting build-all script...\n');

  // Build packages
  buildPackages(packages);

  // Build extensions
  buildExtensions();

  // Build workers
  buildWorkers();

  console.log('🎉 All builds completed successfully!');
}

// Export functions for individual use
export { buildPackages, buildExtensions, buildWorkers, executeCommand };

// Run main if this file is executed directly
if (require.main === module) {
  main();
}