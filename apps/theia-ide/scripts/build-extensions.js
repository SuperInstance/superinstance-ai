#!/usr/bin/env node

/**
 * Build Extensions Script
 *
 * Compiles all Theia extensions using TypeScript.
 * Run this before running 'yarn build' for the main Theia application.
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const EXTENSIONS_DIR = path.join(__dirname, '..', 'extensions');

// List of all expected extensions
const EXTENSIONS = [
  'si-vibe-coder',
  'si-agent-director',
  'si-asset-generator',
  'si-bazaar',
  'si-cost-analytics',
  'si-creator-mode',
  'si-digital-tutor',
  'si-gassist',
  'si-hypergraph-viz',
  'si-multi-model',
  'si-openhands',
  'si-outcome-tracker',
  'si-setup-wizard',
  'si-workflow-editor'
];

let hasErrors = false;
const results = [];

function buildExtension(extName) {
  const extPath = path.join(EXTENSIONS_DIR, extName);

  console.log(`\n Building ${extName}...`);

  // Check if extension directory exists
  if (!fs.existsSync(extPath)) {
    console.error(`  ERROR: Extension directory not found: ${extPath}`);
    hasErrors = true;
    results.push({ name: extName, status: 'FAILED', error: 'Directory not found' });
    return;
  }

  // Check if package.json exists
  const packageJsonPath = path.join(extPath, 'package.json');
  if (!fs.existsSync(packageJsonPath)) {
    console.error(`  ERROR: package.json not found`);
    hasErrors = true;
    results.push({ name: extName, status: 'FAILED', error: 'package.json not found' });
    return;
  }

  // Check if tsconfig.json exists
  const tsconfigPath = path.join(extPath, 'tsconfig.json');
  if (!fs.existsSync(tsconfigPath)) {
    console.warn(`  WARNING: tsconfig.json not found, skipping TypeScript compilation`);
    results.push({ name: extName, status: 'SKIPPED', error: 'tsconfig.json not found' });
    return;
  }

  try {
    // Clean lib directory first
    const libPath = path.join(extPath, 'lib');
    if (fs.existsSync(libPath)) {
      fs.rmSync(libPath, { recursive: true, force: true });
    }

    // Run TypeScript compiler
    console.log(`  Compiling TypeScript...`);
    execSync('npx tsc', { cwd: extPath, stdio: 'inherit' });

    console.log(`  Status: SUCCESS`);
    results.push({ name: extName, status: 'SUCCESS' });
  } catch (error) {
    console.error(`  ERROR: Compilation failed`);
    hasErrors = true;
    results.push({ name: extName, status: 'FAILED', error: error.message });
  }
}

// Main execution
console.log('========================================');
console.log('SuperInstance.AI - Build Extensions');
console.log('========================================');

const startTime = Date.now();

// Build each extension
for (const extName of EXTENSIONS) {
  buildExtension(extName);
}

const duration = ((Date.now() - startTime) / 1000).toFixed(2);

// Print summary
console.log('\n========================================');
console.log('BUILD SUMMARY');
console.log('========================================');

for (const result of results) {
  const icon = result.status === 'SUCCESS' ? 'OK' : (result.status === 'SKIPPED' ? 'SKIP' : 'FAIL');
  console.log(`  [${icon}] ${result.name} - ${result.status}`);
  if (result.error) {
    console.log(`      Reason: ${result.error}`);
  }
}

console.log('========================================');
console.log(`Duration: ${duration}s`);
console.log('========================================');

if (hasErrors) {
  console.log('RESULT: BUILD FAILED - Fix errors and retry');
  console.log('========================================');
  process.exit(1);
} else {
  console.log('RESULT: ALL EXTENSIONS BUILT SUCCESSFULLY');
  console.log('========================================');
  process.exit(0);
}
