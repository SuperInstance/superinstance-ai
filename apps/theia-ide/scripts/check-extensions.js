#!/usr/bin/env node

/**
 * Check Extensions Script
 *
 * Validates that all Theia extensions are properly configured before building.
 * Checks for:
 * - package.json existence
 * - tsconfig.json existence
 * - Source module files matching package.json references
 */

const fs = require('fs');
const path = require('path');

const EXTENSIONS_DIR = path.join(__dirname, '..', 'extensions');

// List of all expected extensions
const EXPECTED_EXTENSIONS = [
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

function checkExtension(extName) {
  const extPath = path.join(EXTENSIONS_DIR, extName);

  console.log(`\n Checking ${extName}...`);

  // Check extension directory exists
  if (!fs.existsSync(extPath)) {
    console.error(`  ERROR: Extension directory not found: ${extPath}`);
    hasErrors = true;
    return;
  }

  // Check package.json exists
  const packageJsonPath = path.join(extPath, 'package.json');
  if (!fs.existsSync(packageJsonPath)) {
    console.error(`  ERROR: package.json not found`);
    hasErrors = true;
    return;
  }

  // Read and parse package.json
  let packageJson;
  try {
    packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
  } catch (e) {
    console.error(`  ERROR: Invalid package.json: ${e.message}`);
    hasErrors = true;
    return;
  }

  // Check tsconfig.json exists
  const tsconfigPath = path.join(extPath, 'tsconfig.json');
  if (!fs.existsSync(tsconfigPath)) {
    console.warn(`  WARNING: tsconfig.json not found`);
  } else {
    console.log(`  package.json: found`);
    console.log(`  tsconfig.json: found`);
  }

  // Check theiaExtensions configuration
  const theiaExtensions = packageJson.theiaExtensions;
  if (!theiaExtensions || !Array.isArray(theiaExtensions) || theiaExtensions.length === 0) {
    console.error(`  ERROR: No theiaExtensions defined in package.json`);
    hasErrors = true;
    return;
  }

  // Check each extension entry
  for (const extEntry of theiaExtensions) {
    if (extEntry.frontend) {
      const frontendModulePath = extEntry.frontend.replace('lib/', 'src/').replace('.js', '.ts');
      const frontendModuleFile = path.join(extPath, frontendModulePath);
      if (!fs.existsSync(frontendModuleFile)) {
        console.warn(`  WARNING: Frontend module file not found: ${frontendModulePath}`);
      } else {
        console.log(`  frontend module: ${frontendModulePath} found`);
      }
    }

    if (extEntry.backend) {
      const backendModulePath = extEntry.backend.replace('lib/', 'src/').replace('.js', '.ts');
      const backendModuleFile = path.join(extPath, backendModulePath);
      if (!fs.existsSync(backendModuleFile)) {
        console.warn(`  WARNING: Backend module file not found: ${backendModulePath}`);
      } else {
        console.log(`  backend module: ${backendModulePath} found`);
      }
    }
  }

  console.log(`  Status: OK`);
}

// Main execution
console.log('========================================');
console.log('SuperInstance.AI - Extension Check');
console.log('========================================');

// Check each extension
for (const extName of EXPECTED_EXTENSIONS) {
  checkExtension(extName);
}

console.log('\n========================================');
if (hasErrors) {
  console.log('RESULT: ERRORS FOUND - Fix before building');
  console.log('========================================');
  process.exit(1);
} else {
  console.log('RESULT: ALL EXTENSIONS VALID');
  console.log('========================================');
  process.exit(0);
}
