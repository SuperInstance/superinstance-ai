#!/usr/bin/env node

/**
 * Version Synchronization Script
 *
 * Updates all package.json files to use the root package.json overrides
 * for consistent dependency versions across the monorepo.
 *
 * Usage: pnpm sync:versions
 */

const fs = require('fs');
const path = require('path');
const { globSync } = require('glob');

// Standard versions from root package.json overrides
const STANDARD_VERSIONS = {
  typescript: '^5.9.3',
  wrangler: '^4.58.0',
  react: '^18.3.1',
  'react-dom': '^18.3.1',
  '@types/react': '^18.3.12',
  '@types/react-dom': '^18.3.1',
  vitest: '^2.1.9',
};

// Find all package.json files (excluding node_modules)
function findPackageJsons() {
  const patterns = [
    'apps/*/package.json',
    'apps/*/*/package.json',
    'backend/workers/*/package.json',
    'backend/workers/*/*/package.json',
    'packages/*/package.json',
    'packages/*/*/package.json',
    'workers/*/package.json',
    'extensions/*/package.json',
    'config/package.json',
  ];

  const files = [];
  for (const pattern of patterns) {
    try {
      const matched = globSync(pattern, { cwd: process.cwd(), absolute: true });
      files.push(...matched);
    } catch (e) {
      // Ignore patterns that don't match
    }
  }
  return [...new Set(files)].filter(f => !f.includes('node_modules'));
}

// Update a single package.json
function updatePackageJson(filePath) {
  const content = fs.readFileSync(filePath, 'utf8');
  const pkg = JSON.parse(content, null, 2);
  let modified = false;

  // Update dependencies
  for (const depType of ['dependencies', 'devDependencies', 'peerDependencies']) {
    if (!pkg[depType]) continue;

    for (const [dep, standardVersion] of Object.entries(STANDARD_VERSIONS)) {
      if (pkg[depType][dep]) {
        const currentVersion = pkg[depType][dep];
        if (currentVersion !== standardVersion) {
          console.log(`  ${path.relative(process.cwd(), filePath)}: ${dep} ${currentVersion} -> ${standardVersion}`);
          pkg[depType][dep] = standardVersion;
          modified = true;
        }
      }
    }
  }

  if (modified) {
    fs.writeFileSync(filePath, JSON.stringify(pkg, null, 2) + '\n');
    return true;
  }
  return false;
}

// Main function
function main() {
  const packageFiles = findPackageJsons();

  console.log('\n=== Synchronizing Dependency Versions ===\n');
  console.log(`Found ${packageFiles.length} package.json files\n`);

  let updatedCount = 0;

  for (const file of packageFiles) {
    try {
      if (updatePackageJson(file)) {
        updatedCount++;
      }
    } catch (e) {
      console.warn(`Warning: Could not update ${file}: ${e.message}`);
    }
  }

  console.log(`\nUpdated ${updatedCount} package.json files.`);
  console.log('\nNote: pnpm overrides in the root package.json will also enforce');
  console.log('these versions. Run "pnpm install" to apply changes.\n');

  process.exit(0);
}

main();
