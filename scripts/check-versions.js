#!/usr/bin/env node

/**
 * Version Consistency Checker
 *
 * Scans all package.json files in the monorepo and reports version
 * inconsistencies for key dependencies.
 *
 * Usage: pnpm check:versions
 */

const fs = require('fs');
const path = require('path');
const { globSync } = require('glob');

// Dependencies to check for consistency
const KEY_DEPS = [
  'typescript',
  'wrangler',
  'react',
  'react-dom',
  '@types/react',
  '@types/react-dom',
  'vitest',
  'vite',
  'eslint',
  'prettier',
];

// Find all package.json files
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
  return [...new Set(files)];
}

// Extract dependency versions from package.json
function extractDeps(pkgJson) {
  const deps = {};
  const allDeps = {
    ...pkgJson.dependencies,
    ...pkgJson.devDependencies,
    ...pkgJson.peerDependencies,
    ...pkgJson.optionalDependencies,
  };
  for (const [name, version] of Object.entries(allDeps)) {
    if (KEY_DEPS.includes(name)) {
      deps[name] = version;
    }
  }
  return deps;
}

// Main function
function main() {
  const packageFiles = findPackageJsons();
  const versionsByKey = {};

  for (const file of packageFiles) {
    try {
      const content = fs.readFileSync(file, 'utf8');
      const pkg = JSON.parse(content);
      const deps = extractDeps(pkg);

      for (const [dep, version] of Object.entries(deps)) {
        if (!versionsByKey[dep]) {
          versionsByKey[dep] = {};
        }
        if (!versionsByKey[dep][version]) {
          versionsByKey[dep][version] = [];
        }
        versionsByKey[dep][version].push(file);
      }
    } catch (e) {
      console.warn(`Warning: Could not read ${file}: ${e.message}`);
    }
  }

  // Report inconsistencies
  let hasIssues = false;

  console.log('\n=== Dependency Version Consistency Check ===\n');

  for (const [dep, versionMap] of Object.entries(versionsByKey)) {
    const versions = Object.keys(versionMap);
    if (versions.length > 1) {
      hasIssues = true;
      console.log(`\n${dep} has ${versions.length} different versions:`);
      for (const [version, files] of Object.entries(versionMap)) {
        console.log(`  ${version}`);
        for (const file of files) {
          const relPath = path.relative(process.cwd(), file);
          console.log(`    - ${relPath}`);
        }
      }
    } else {
      console.log(`\n${dep}: consistent (${versions[0]})`);
    }
  }

  console.log('\n');

  if (hasIssues) {
    console.log('Version inconsistencies found. Run "pnpm sync:versions" to apply overrides.');
    process.exit(1);
  } else {
    console.log('All key dependencies are consistent!');
    process.exit(0);
  }
}

main();
