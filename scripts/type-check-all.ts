#!/usr/bin/env node

import { execSync } from 'child_process';
import fs from 'fs';

interface Project {
  name: string;
  path: string;
  typeCheckCommand?: string;
}

const packages: Project[] = [
  { name: '@superinstance/shared', path: 'packages/shared', typeCheckCommand: 'pnpm run type-check' },
  { name: '@superinstance/security', path: 'packages/security', typeCheckCommand: 'pnpm run type-check' }
];

const extensions: Project[] = [
  { name: 'si-vibe-coder', path: 'apps/theia-ide/extensions/si-vibe-coder', typeCheckCommand: 'pnpm run type-check' },
  { name: 'si-agent-director', path: 'apps/theia-ide/extensions/si-agent-director', typeCheckCommand: 'pnpm run type-check' },
  { name: 'si-multi-model', path: 'apps/theia-ide/extensions/si-multi-model', typeCheckCommand: 'pnpm run type-check' },
  { name: 'si-bazaar', path: 'apps/theia-ide/extensions/si-bazaar', typeCheckCommand: 'pnpm run type-check' },
  { name: 'si-gassist', path: 'apps/theia-ide/extensions/si-gassist', typeCheckCommand: 'pnpm run type-check' },
  { name: 'si-hypergraph-viz', path: 'apps/theia-ide/extensions/si-hypergraph-viz', typeCheckCommand: 'pnpm run type-check' },
  { name: 'si-creator-mode', path: 'apps/theia-ide/extensions/si-creator-mode', typeCheckCommand: 'pnpm run type-check' },
  { name: 'si-outcome-tracker', path: 'apps/theia-ide/extensions/si-outcome-tracker', typeCheckCommand: 'pnpm run type-check' },
  { name: 'si-cost-analytics', path: 'apps/theia-ide/extensions/si-cost-analytics', typeCheckCommand: 'pnpm run type-check' },
  { name: 'si-digital-tutor', path: 'apps/theia-ide/extensions/si-digital-tutor', typeCheckCommand: 'pnpm run type-check' },
  { name: 'si-asset-generator', path: 'apps/theia-ide/extensions/si-asset-generator', typeCheckCommand: 'pnpm run type-check' },
  { name: 'si-workflow-editor', path: 'apps/theia-ide/extensions/si-workflow-editor', typeCheckCommand: 'pnpm run type-check' },
  { name: 'si-openhands', path: 'apps/theia-ide/extensions/si-openhands', typeCheckCommand: 'pnpm run type-check' },
  { name: 'si-setup-wizard', path: 'apps/theia-ide/extensions/si-setup-wizard', typeCheckCommand: 'pnpm run type-check' },
  { name: 'si-workflow-marketplace', path: 'apps/theia-ide/extensions/si-workflow-marketplace', typeCheckCommand: 'pnpm run type-check' }
];

const workers: Project[] = [
  { name: 'memory', path: 'backend/workers/memory', typeCheckCommand: 'pnpm run type-check' },
  { name: 'agent-director', path: 'backend/workers/agent-director', typeCheckCommand: 'pnpm run type-check' },
  { name: 'mcp-server', path: 'backend/workers/mcp-server', typeCheckCommand: 'pnpm run type-check' },
  { name: 'langgraph', path: 'backend/workers/langgraph', typeCheckCommand: 'pnpm run type-check' },
  { name: 'slm-swarm', path: 'backend/workers/slm-swarm', typeCheckCommand: 'pnpm run type-check' },
  { name: 'asset-generation', path: 'backend/workers/asset-generation', typeCheckCommand: 'pnpm run type-check' },
  { name: 'voice-pipeline', path: 'backend/workers/voice-pipeline', typeCheckCommand: 'pnpm run type-check' },
  { name: 'escalation', path: 'backend/workers/escalation', typeCheckCommand: 'pnpm run type-check' },
  { name: 'preference-learning', path: 'backend/workers/preference-learning', typeCheckCommand: 'pnpm run type-check' },
  { name: 'smart-scheduler', path: 'backend/workers/smart-scheduler', typeCheckCommand: 'pnpm run type-check' },
  { name: 'gamification', path: 'backend/workers/gamification', typeCheckCommand: 'pnpm run type-check' },
  { name: 'gpu-orchestrator', path: 'backend/workers/gpu-orchestrator', typeCheckCommand: 'pnpm run type-check' }
];

function executeCommand(command: string, cwd: string, description: string): void {
  console.log(`🔍 ${description}: ${command}`);
  console.log(`📁 In directory: ${cwd}`);

  try {
    execSync(command, {
      cwd,
      stdio: 'inherit',
      env: { ...process.env, NODE_ENV: 'development' }
    });
    console.log(`✅ Success: ${description}\n`);
  } catch (error) {
    console.error(`❌ Failed: ${description}`);
    console.error(`📁 In directory: ${cwd}`);
    console.error(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    process.exit(1);
  }
}

function runTypeChecks(projects: Project[]): void {
  const startTime = Date.now();

  for (const project of projects) {
    if (!fs.existsSync(project.path)) {
      console.warn(`⚠️  Project path does not exist: ${project.path}`);
      continue;
    }

    if (project.typeCheckCommand) {
      executeCommand(
        project.typeCheckCommand,
        project.path,
        `Type checking ${project.name}`
      );
    } else {
      console.log(`⚠️  No type check command found for ${project.name}`);
    }
  }

  const endTime = Date.now();
  console.log(`✅ Type checking completed in ${(endTime - startTime) / 1000}s`);
}

function main() {
  console.log('🚀 Starting type-check-all script...\n');

  const args = process.argv.slice(2);
  const specificPackage = args.find(arg => !arg.startsWith('--'));

  if (specificPackage) {
    // Check if it's a package, extension, or worker
    const project = [...packages, ...extensions, ...workers].find(p =>
      p.name === specificPackage || p.path.includes(specificPackage)
    );

    if (project) {
      runTypeChecks([project]);
    } else {
      console.error(`❌ Project not found: ${specificPackage}`);
      console.log('Available projects:');
      [...packages, ...extensions, ...workers].forEach(p => {
        console.log(`  - ${p.name} (${p.path})`);
      });
      process.exit(1);
    }
  } else {
    // Run type checks for all projects
    console.log('📝 Type checking all packages...');
    runTypeChecks(packages);

    console.log('\n🔌 Type checking all extensions...');
    runTypeChecks(extensions);

    console.log('\n⚙️  Type checking all workers...');
    runTypeChecks(workers);

    console.log('\n🎉 All type checks completed successfully!');
  }
}

// Export functions for individual use
export { runTypeChecks };

// Run main if this file is executed directly
if (require.main === module) {
  main();
}