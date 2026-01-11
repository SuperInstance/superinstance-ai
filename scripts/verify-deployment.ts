#!/usr/bin/env node
/**
 * SuperInstance.AI - Pre-Deployment Verification Script
 *
 * This script verifies that all components are properly configured
 * and ready for production deployment.
 *
 * Usage: node scripts/verify-deployment.ts
 */

import { readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { execSync } from 'child_process';

interface CheckResult {
  category: string;
  name: string;
  status: 'pass' | 'fail' | 'warn';
  message: string;
  critical: boolean;
}

const results: CheckResult[] = [];

function addCheck(result: CheckResult) {
  results.push(result);
  const icon = result.status === 'pass' ? '✅' : result.status === 'warn' ? '⚠️' : '❌';
  const critical = result.critical ? ' [CRITICAL]' : '';
  console.log(`${icon} [${result.category}] ${result.name}${critical}`);
  if (result.message) {
    console.log(`   ${result.message}`);
  }
}

// ============================================================================
// FILE STRUCTURE CHECKS
// ============================================================================

function checkFileStructure() {
  console.log('\n📁 Checking File Structure...');

  const criticalPaths = [
    'backend/workers/session',
    'backend/workers/escalation',
    'backend/workers/memory',
    'backend/workers/training-collector',
    'backend/workers/mcp-server',
    'backend/workers/smart-scheduler',
    'backend/workers/gpu-orchestrator',
    'backend/workers/batch-processor',
    'backend/workers-native/router',
    'apps/theia-ide/extensions/si-gassist',
    'apps/theia-ide/extensions/si-agent-director',
    'apps/theia-ide/extensions/si-multi-model',
    'apps/theia-ide/extensions/si-outcome-tracker',
    'apps/theia-ide/extensions/si-bazaar',
    'apps/theia-ide/extensions/si-digital-tutor',
    'apps/theia-ide/extensions/si-cost-analytics',
    'apps/theia-ide/extensions/si-setup-wizard',
    'packages/native-components/embedding-wasm',
    'packages/native-components/vector-wasm',
    'apps/e2e-tests',
    'benchmarks',
    'tests/integration',
    'infra/terraform',
    'scripts/ci',
    'scripts/deploy',
    'scripts/ops',
    'scripts/security',
    'scripts/docs',
    'scripts/docker',
    'scripts/benchmark',
    '.github/workflows',
  ];

  let missingCount = 0;
  for (const path of criticalPaths) {
    if (existsSync(path)) {
      addCheck({
        category: 'Structure',
        name: path,
        status: 'pass',
        message: 'Directory exists',
        critical: true,
      });
    } else {
      missingCount++;
      addCheck({
        category: 'Structure',
        name: path,
        status: 'fail',
        message: 'Directory missing',
        critical: true,
      });
    }
  }

  return missingCount === 0;
}

// ============================================================================
// CONFIGURATION CHECKS
// ============================================================================

function checkConfiguration() {
  console.log('\n⚙️  Checking Configuration...');

  const configFiles = [
    { path: 'package.json', critical: true },
    { path: 'tsconfig.json', critical: true },
    { path: '.github/workflows/pr-check.yml', critical: true },
    { path: 'docker-compose.yml', critical: true },
    { path: 'wrangler.toml', critical: false },
    { path: '.env.example', critical: false },
    { path: '.gitignore', critical: true },
    { path: 'README.md', critical: true },
  ];

  for (const { path, critical } of configFiles) {
    if (existsSync(path)) {
      addCheck({
        category: 'Config',
        name: path,
        status: 'pass',
        message: 'File exists',
        critical,
      });
    } else {
      addCheck({
        category: 'Config',
        name: path,
        status: critical ? 'fail' : 'warn',
        message: critical ? 'Required file missing' : 'Optional file missing',
        critical,
      });
    }
  }
}

// ============================================================================
// DEPENDENCY CHECKS
// ============================================================================

function checkDependencies() {
  console.log('\n📦 Checking Dependencies...');

  try {
    // Check if node_modules exists
    if (!existsSync('node_modules')) {
      addCheck({
        category: 'Dependencies',
        name: 'node_modules',
        status: 'fail',
        message: 'Run: pnpm install',
        critical: true,
      });
      return false;
    }

    // Check package.json dependencies
    const pkgJson = JSON.parse(readFileSync('package.json', 'utf-8'));
    const deps = { ...pkgJson.dependencies, ...pkgJson.devDependencies };

    addCheck({
      category: 'Dependencies',
      name: 'Dependencies',
      status: 'pass',
      message: `${Object.keys(deps).length} packages installed`,
      critical: true,
    });

    // Check for critical dependencies
    const criticalDeps = [
      'typescript',
      'wrangler',
      'vitest',
      'playwright',
      'react',
      'theia',
    ];

    for (const dep of criticalDeps) {
      if (deps[dep]) {
        addCheck({
          category: 'Dependencies',
          name: dep,
          status: 'pass',
          message: deps[dep],
          critical: false,
        });
      } else {
        addCheck({
          category: 'Dependencies',
          name: dep,
          status: 'warn',
          message: 'Not installed',
          critical: false,
        });
      }
    }

    return true;
  } catch (error) {
    addCheck({
      category: 'Dependencies',
      name: 'package.json',
      status: 'fail',
      message: 'Error reading package.json',
      critical: true,
    });
    return false;
  }
}

// ============================================================================
// WORKER CONFIGURATION CHECKS
// ============================================================================

function checkWorkers() {
  console.log('\n👷 Checking Worker Configurations...');

  const workers = [
    'session',
    'escalation',
    'memory',
    'training-collector',
    'mcp-server',
    'smart-scheduler',
    'gpu-orchestrator',
    'batch-processor',
  ];

  for (const worker of workers) {
    const workerPath = `backend/workers/${worker}`;
    const wranglerPath = `${workerPath}/wrangler.toml`;
    const indexPath = `${workerPath}/src/index.ts`;
    const schemaPath = `${workerPath}/schema.sql`;

    if (existsSync(wranglerPath)) {
      addCheck({
        category: 'Workers',
        name: `${worker}/wrangler.toml`,
        status: 'pass',
        message: 'Worker config found',
        critical: true,
      });
    } else {
      addCheck({
        category: 'Workers',
        name: `${worker}/wrangler.toml`,
        status: 'fail',
        message: 'Missing wrangler.toml',
        critical: true,
      });
    }

    if (existsSync(indexPath)) {
      addCheck({
        category: 'Workers',
        name: `${worker}/src/index.ts`,
        status: 'pass',
        message: 'Worker entry point found',
        critical: true,
      });
    } else {
      addCheck({
        category: 'Workers',
        name: `${worker}/src/index.ts`,
        status: 'fail',
        message: 'Missing entry point',
        critical: true,
      });
    }

    if (existsSync(schemaPath)) {
      addCheck({
        category: 'Workers',
        name: `${worker}/schema.sql`,
        status: 'pass',
        message: 'Database schema found',
        critical: false,
      });
    }
  }
}

// ============================================================================
// EXTENSION CONFIGURATION CHECKS
// ============================================================================

function checkExtensions() {
  console.log('\n🔌 Checking Extension Configurations...');

  const extensions = [
    'si-gassist',
    'si-agent-director',
    'si-multi-model',
    'si-outcome-tracker',
    'si-bazaar',
    'si-digital-tutor',
    'si-cost-analytics',
    'si-setup-wizard',
  ];

  for (const ext of extensions) {
    const extPath = `apps/theia-ide/extensions/${ext}`;
    const packagePath = `${extPath}/package.json`;

    if (existsSync(packagePath)) {
      try {
        const pkgJson = JSON.parse(readFileSync(packagePath, 'utf-8'));
        addCheck({
          category: 'Extensions',
          name: ext,
          status: 'pass',
          message: `v${pkgJson.version}`,
          critical: true,
        });
      } catch {
        addCheck({
          category: 'Extensions',
          name: ext,
          status: 'warn',
          message: 'Invalid package.json',
          critical: false,
        });
      }
    } else {
      addCheck({
        category: 'Extensions',
        name: ext,
        status: 'fail',
        message: 'Extension package.json missing',
        critical: true,
      });
    }
  }
}

// ============================================================================
// NATIVE COMPONENTS CHECKS
// ============================================================================

function checkNativeComponents() {
  console.log('\n🦀 Checking Native Components...');

  const nativeComponents = [
    { name: 'embedding-wasm', lang: 'Rust', file: 'Cargo.toml' },
    { name: 'vector-wasm', lang: 'Rust', file: 'Cargo.toml' },
    { name: 'router', lang: 'Go', file: 'go.mod' },
  ];

  for (const comp of nativeComponents) {
    const compPath = comp.lang === 'Rust'
      ? `packages/native-components/${comp.name}`
      : `backend/workers-native/${comp.name}`;
    const filePath = `${compPath}/${comp.file}`;

    if (existsSync(filePath)) {
      addCheck({
        category: 'Native',
        name: `${comp.name} (${comp.lang})`,
        status: 'pass',
        message: 'Native component configured',
        critical: false,
      });
    } else {
      addCheck({
        category: 'Native',
        name: `${comp.name} (${comp.lang})`,
        status: 'warn',
        message: 'Native component not found',
        critical: false,
      });
    }
  }
}

// ============================================================================
// DOCUMENTATION CHECKS
// ============================================================================

function checkDocumentation() {
  console.log('\n📚 Checking Documentation...');

  const docs = [
    { path: 'docs/PERFORMANCE_OPTIMIZATION_PLAN.md', name: 'Performance Plan' },
    { path: 'docs/TEAM4_FRONTEND_TESTING_PLAN.md', name: 'Frontend Plan' },
    { path: 'docs/TEAM5_OPTIMIZATION_PLAN.md', name: 'Optimization Plan' },
    { path: 'docs/TEAM6_INTEGRATION_DEPLOYMENT_PLAN.md', name: 'Integration Plan' },
    { path: 'docs/DEPLOYMENT_GUIDE.md', name: 'Deployment Guide' },
    { path: 'docs/PLATFORM_SUMMARY.md', name: 'Platform Summary' },
    { path: 'docs/ROLLOUT_CHECKLIST.md', name: 'Rollout Checklist' },
    { path: 'README.md', name: 'Main README' },
  ];

  for (const { path, name } of docs) {
    if (existsSync(path)) {
      const content = readFileSync(path, 'utf-8');
      const lines = content.split('\n').length;
      addCheck({
        category: 'Docs',
        name: name,
        status: 'pass',
        message: `${lines} lines`,
        critical: false,
      });
    } else {
      addCheck({
        category: 'Docs',
        name: name,
        status: 'warn',
        message: 'Documentation missing',
        critical: false,
      });
    }
  }
}

// ============================================================================
// CI/CD CHECKS
// ============================================================================

function checkCICD() {
  console.log('\n🔄 Checking CI/CD Configuration...');

  const workflows = [
    'pr-check.yml',
    'deploy-staging.yml',
    'deploy-prod.yml',
    'test-workers.yml',
    'test-extensions.yml',
    'security-scan.yml',
    'release.yml',
    'docker.yml',
    'mobile-build.yml',
    'e2e-tests.yml',
  ];

  for (const workflow of workflows) {
    const path = `.github/workflows/${workflow}`;
    if (existsSync(path)) {
      addCheck({
        category: 'CI/CD',
        name: workflow,
        status: 'pass',
        message: 'Workflow configured',
        critical: false,
      });
    } else {
      addCheck({
        category: 'CI/CD',
        name: workflow,
        status: 'warn',
        message: 'Workflow not found',
        critical: false,
      });
    }
  }
}

// ============================================================================
// SECURITY CHECKS
// ============================================================================

function checkSecurity() {
  console.log('\n🔒 Checking Security Configuration...');

  // Check for .env file in repository (should not exist)
  if (existsSync('.env')) {
    addCheck({
      category: 'Security',
      name: '.env file',
      status: 'fail',
      message: '.env file should not be in repository',
      critical: true,
    });
  } else {
    addCheck({
      category: 'Security',
      name: '.env file',
      status: 'pass',
      message: 'No .env in repository (good)',
      critical: true,
    });
  }

  // Check for .gitignore
  if (existsSync('.gitignore')) {
    const gitignore = readFileSync('.gitignore', 'utf-8');
    const hasEnvIgnore = gitignore.includes('.env') || gitignore.includes('.env.local');
    if (hasEnvIgnore) {
      addCheck({
        category: 'Security',
        name: '.env in .gitignore',
        status: 'pass',
        message: '.env files properly ignored',
        critical: true,
      });
    } else {
      addCheck({
        category: 'Security',
        name: '.env in .gitignore',
        status: 'warn',
        message: '.env not in .gitignore',
        critical: true,
      });
    }
  }

  // Check for security scanning scripts
  const securityScripts = [
    'scripts/security/scan-dependencies.ts',
    'scripts/security/scan-secrets.ts',
    'scripts/security/scan-code.ts',
  ];

  for (const script of securityScripts) {
    if (existsSync(script)) {
      addCheck({
        category: 'Security',
        name: script.split('/').pop()!,
        status: 'pass',
        message: 'Security script available',
        critical: false,
      });
    }
  }
}

// ============================================================================
// DOCKER CHECKS
// ============================================================================

function checkDocker() {
  console.log('\n🐳 Checking Docker Configuration...');

  const dockerFiles = [
    'docker-compose.yml',
    'docker-compose.prod.yml',
    'docker/Dockerfile.router',
    'docker/Dockerfile.worker',
    'docker/Dockerfile.theia',
    '.dockerignore',
  ];

  for (const file of dockerFiles) {
    if (existsSync(file)) {
      addCheck({
        category: 'Docker',
        name: file.split('/').pop()!,
        status: 'pass',
        message: 'Docker config found',
        critical: false,
      });
    } else {
      addCheck({
        category: 'Docker',
        name: file.split('/').pop()!,
        status: 'warn',
        message: 'Docker config not found',
        critical: false,
      });
    }
  }
}

// ============================================================================
// INFRASTRUCTURE CHECKS
// ============================================================================

function checkInfrastructure() {
  console.log('\n🏗️  Checking Infrastructure as Code...');

  const terraformFiles = [
    'infra/terraform/main.tf',
    'infra/terraform/provider.tf',
    'infra/terraform/variables.tf',
    'infra/terraform/outputs.tf',
    'infra/terraform/workers.tf',
    'infra/terraform/databases.tf',
    'infra/terraform/storage.tf',
  ];

  for (const file of terraformFiles) {
    if (existsSync(file)) {
      addCheck({
        category: 'Infrastructure',
        name: file.split('/').pop()!,
        status: 'pass',
        message: 'Terraform config found',
        critical: false,
      });
    }
  }
}

// ============================================================================
// SUMMARY
// ============================================================================

function printSummary() {
  console.log('\n' + '='.repeat(60));
  console.log('📊 VERIFICATION SUMMARY');
  console.log('='.repeat(60));

  const pass = results.filter(r => r.status === 'pass').length;
  const fail = results.filter(r => r.status === 'fail').length;
  const warn = results.filter(r => r.status === 'warn').length;
  const criticalFail = results.filter(r => r.status === 'fail' && r.critical).length;

  console.log(`\n   ✅ Pass: ${pass}`);
  console.log(`   ⚠️  Warn: ${warn}`);
  console.log(`   ❌ Fail: ${fail}`);
  console.log(`   🚨 Critical Failures: ${criticalFail}`);

  if (criticalFail > 0) {
    console.log('\n❌ CRITICAL ISSUES FOUND - Deployment not recommended');
    console.log('\nCritical failures:');
    results
      .filter(r => r.status === 'fail' && r.critical)
      .forEach(r => {
        console.log(`   - [${r.category}] ${r.name}: ${r.message}`);
      });
  } else if (fail > 0) {
    console.log('\n⚠️  ISSUES FOUND - Review before deployment');
  } else {
    console.log('\n✅ ALL CHECKS PASSED - Ready for deployment!');
  }

  console.log('\n' + '='.repeat(60));

  if (criticalFail === 0) {
    console.log('\n🚀 Next Steps:');
    console.log('   1. Review warnings (if any)');
    console.log('   2. Run: pnpm test');
    console.log('   3. Run: pnpm deploy:staging');
    console.log('   4. Follow: docs/DEPLOYMENT_GUIDE.md');
  }

  console.log('');
}

// ============================================================================
// MAIN
// ============================================================================

async function main() {
  console.log('🔍 SuperInstance.AI - Pre-Deployment Verification');
  console.log('='.repeat(60));

  checkFileStructure();
  checkConfiguration();
  checkDependencies();
  checkWorkers();
  checkExtensions();
  checkNativeComponents();
  checkDocumentation();
  checkCICD();
  checkSecurity();
  checkDocker();
  checkInfrastructure();

  printSummary();

  const criticalFail = results.filter(r => r.status === 'fail' && r.critical).length;
  process.exit(criticalFail > 0 ? 1 : 0);
}

main().catch(console.error);
