#!/usr/bin/env node

import { execSync } from 'child_process';
import fs from 'fs';

interface TestConfig {
  name: string;
  path: string;
  testCommand: string;
  coverageCommand?: string;
  typeCheckCommand?: string;
}

const testConfigs: TestConfig[] = [
  {
    name: '@superinstance/shared',
    path: 'packages/shared',
    testCommand: 'pnpm test',
    coverageCommand: 'pnpm test:coverage',
    typeCheckCommand: 'pnpm run type-check'
  },
  {
    name: '@superinstance/security',
    path: 'packages/security',
    testCommand: 'pnpm test',
    coverageCommand: 'pnpm test:coverage'
  }
];

const extensionConfigs: TestConfig[] = [
  { name: 'si-vibe-coder', path: 'apps/theia-ide/extensions/si-vibe-coder', testCommand: 'pnpm test' },
  { name: 'si-agent-director', path: 'apps/theia-ide/extensions/si-agent-director', testCommand: 'pnpm test' },
  { name: 'si-multi-model', path: 'apps/theia-ide/extensions/si-multi-model', testCommand: 'pnpm test' },
  { name: 'si-bazaar', path: 'apps/theia-ide/extensions/si-bazaar', testCommand: 'pnpm test' },
  { name: 'si-gassist', path: 'apps/theia-ide/extensions/si-gassist', testCommand: 'pnpm test' },
  { name: 'si-hypergraph-viz', path: 'apps/theia-ide/extensions/si-hypergraph-viz', testCommand: 'pnpm test' },
  { name: 'si-creator-mode', path: 'apps/theia-ide/extensions/si-creator-mode', testCommand: 'pnpm test' },
  { name: 'si-outcome-tracker', path: 'apps/theia-ide/extensions/si-outcome-tracker', testCommand: 'pnpm test' },
  { name: 'si-cost-analytics', path: 'apps/theia-ide/extensions/si-cost-analytics', testCommand: 'pnpm test' },
  { name: 'si-digital-tutor', path: 'apps/theia-ide/extensions/si-digital-tutor', testCommand: 'pnpm test' },
  { name: 'si-asset-generator', path: 'apps/theia-ide/extensions/si-asset-generator', testCommand: 'pnpm test' },
  { name: 'si-workflow-editor', path: 'apps/theia-ide/extensions/si-workflow-editor', testCommand: 'pnpm test' },
  { name: 'si-openhands', path: 'apps/theia-ide/extensions/si-openhands', testCommand: 'pnpm test' },
  { name: 'si-setup-wizard', path: 'apps/theia-ide/extensions/si-setup-wizard', testCommand: 'pnpm test' },
  { name: 'si-workflow-marketplace', path: 'apps/theia-ide/extensions/si-workflow-marketplace', testCommand: 'pnpm test' }
];

const workerConfigs: TestConfig[] = [
  { name: 'memory', path: 'backend/workers/memory', testCommand: 'pnpm test' },
  { name: 'agent-director', path: 'backend/workers/agent-director', testCommand: 'pnpm test' },
  { name: 'mcp-server', path: 'backend/workers/mcp-server', testCommand: 'pnpm test' },
  { name: 'langgraph', path: 'backend/workers/langgraph', testCommand: 'pnpm test' },
  { name: 'slm-swarm', path: 'backend/workers/slm-swarm', testCommand: 'pnpm test' },
  { name: 'asset-generation', path: 'backend/workers/asset-generation', testCommand: 'pnpm test' },
  { name: 'voice-pipeline', path: 'backend/workers/voice-pipeline', testCommand: 'pnpm test' },
  { name: 'escalation', path: 'backend/workers/escalation', testCommand: 'pnpm test' },
  { name: 'preference-learning', path: 'backend/workers/preference-learning', testCommand: 'pnpm test' },
  { name: 'smart-scheduler', path: 'backend/workers/smart-scheduler', testCommand: 'pnpm test' },
  { name: 'gamification', path: 'backend/workers/gamification', testCommand: 'pnpm test' },
  { name: 'gpu-orchestrator', path: 'backend/workers/gpu-orchestrator', testCommand: 'pnpm test' }
];

function executeCommand(command: string, cwd: string, description: string): void {
  console.log(`🔍 ${description}: ${command}`);
  console.log(`📁 In directory: ${cwd}`);

  try {
    execSync(command, {
      cwd,
      stdio: 'inherit',
      env: { ...process.env, NODE_ENV: 'test' }
    });
    console.log(`✅ Success: ${description}\n`);
  } catch (error) {
    console.error(`❌ Failed: ${description}`);
    console.error(`📁 In directory: ${cwd}`);
    console.error(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    process.exit(1);
  }
}

function runTypeChecks(configs: TestConfig[]): void {
  console.log('🔍 Running type checks...\n');

  const typeCheckConfigs = configs.filter(config => config.typeCheckCommand);

  for (const config of typeCheckConfigs) {
    if (!fs.existsSync(config.path)) {
      console.warn(`⚠️  Path does not exist: ${config.path}`);
      continue;
    }

    executeCommand(
      config.typeCheckCommand!,
      config.path,
      `Type checking ${config.name}`
    );
  }
}

function runTests(configs: TestConfig[], runCoverage: boolean = false): void {
  console.log(runCoverage ? '🔍 Running tests with coverage...\n' : '🔍 Running tests...\n');

  const commandType = runCoverage ? 'coverage' : 'tests';

  for (const config of configs) {
    if (!fs.existsSync(config.path)) {
      console.warn(`⚠️  Path does not exist: ${config.path}`);
      continue;
    }

    const command = runCoverage && config.coverageCommand
      ? config.coverageCommand
      : config.testCommand;

    executeCommand(
      command,
      config.path,
      `Running ${commandType} for ${config.name}`
    );
  }
}

function main() {
  console.log('🚀 Starting test-all script...\n');

  const args = process.argv.slice(2);
  const coverage = args.includes('--coverage');
  const typeCheckOnly = args.includes('--typecheck');
  const noTypeCheck = args.includes('--no-typecheck');

  // Run type checks first unless explicitly skipped
  if (!noTypeCheck) {
    console.log('📝 Phase 1: Type Checking');
    runTypeChecks([...testConfigs, ...extensionConfigs, ...workerConfigs]);
  }

  if (typeCheckOnly) {
    console.log('🎉 Type checking completed successfully!');
    return;
  }

  console.log('\n🧪 Phase 2: Running Tests');

  // Run tests with or without coverage
  runTests([...testConfigs, ...extensionConfigs, ...workerConfigs], coverage);

  console.log('🎉 All tests completed successfully!');
}

// Export functions for individual use
export { runTests, runTypeChecks };

// Run main if this file is executed directly
if (require.main === module) {
  main();
}