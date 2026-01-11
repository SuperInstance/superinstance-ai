#!/usr/bin/env tsx
/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * Build All Script
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Orchestrates building all packages in the monorepo with parallel execution,
 * dependency tracking, and comprehensive error handling.
 *
 * Usage:
 *   tsx scripts/ci/build-all.ts [options]
 *
 * Options:
 *   --watch       Watch mode for development
 *   --production  Production build (minified)
 *   --verbose     Verbose output
 *   --filter      Build only specific packages
 *   --parallel    Number of parallel builds (default: CPU count)
 *
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { execSync } from 'child_process';
import { existsSync, readFileSync } from 'fs';
import { dirname, join, relative } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT = join(__dirname, '../..');

// ═══════════════════════════════════════════════════════════════════════════════
// Types
// ═══════════════════════════════════════════════════════════════════════════════

interface PackageJson {
  name: string;
  version?: string;
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
}

interface BuildOptions {
  watch: boolean;
  production: boolean;
  verbose: boolean;
  filter?: string;
  parallel: number;
}

interface PackageInfo {
  name: string;
  path: string;
  packageJson: PackageJson;
  dependencies: string[];
  dependents: string[];
  hasBuildScript: boolean;
  built: boolean;
  failed: boolean;
  error?: Error;
}

interface BuildResult {
  name: string;
  success: boolean;
  duration: number;
  error?: Error;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Configuration
// ═══════════════════════════════════════════════════════════════════════════════

const DEFAULT_OPTIONS: BuildOptions = {
  watch: false,
  production: true,
  verbose: false,
  parallel: process.env.CPUS ? parseInt(process.env.CPUS) : Math.max(2, (require('os').cpus() || { length: 2 }).length - 1),
};

const WORKSPACE_DIRS = [
  'packages/*',
  'backend/workers/*',
  'apps/*',
  'extensions/*',
  'apps/theia-ide/extensions/*',
];

// ═══════════════════════════════════════════════════════════════════════════════
// Utilities
// ═══════════════════════════════════════════════════════════════════════════════

function log(message: string, level: 'info' | 'warn' | 'error' | 'success' = 'info'): void {
  const timestamp = new Date().toISOString();
  const prefix = {
    info: '\x1b[36m[INFO]\x1b[0m',
    warn: '\x1b[33m[WARN]\x1b[0m',
    error: '\x1b[31m[ERROR]\x1b[0m',
    success: '\x1b[32m[SUCCESS]\x1b[0m',
  }[level];
  console.log(`${timestamp} ${prefix} ${message}`);
}

function exec(command: string, cwd: string = ROOT, verbose: boolean = false): string {
  if (verbose) {
    log(`Executing: ${command} (in ${relative(ROOT, cwd)})`);
  }
  try {
    return execSync(command, {
      cwd,
      stdio: verbose ? 'inherit' : 'pipe',
      encoding: 'utf-8',
      maxBuffer: 50 * 1024 * 1024, // 50MB buffer
    });
  } catch (error: any) {
    if (verbose) {
      console.error(error.stdout);
      console.error(error.stderr);
    }
    throw new Error(`Command failed: ${command}\n${error.message}`);
  }
}

function findPackageJsons(root: string): string[] {
  const { globSync } = require('glob');
  const patterns = WORKSPACE_DIRS.map(dir => join(root, dir, 'package.json'));
  const files = globSync(patterns, { ignore: '**/node_modules/**' });
  return files.filter(f => existsSync(f));
}

function loadPackageJson(path: string): PackageJson {
  return JSON.parse(readFileSync(path, 'utf-8'));
}

// ═══════════════════════════════════════════════════════════════════════════════
// Package Graph
// ═══════════════════════════════════════════════════════════════════════════════

function buildPackageGraph(packagePaths: string[]): Map<string, PackageInfo> {
  const packages = new Map<string, PackageInfo>();

  // First pass: load all packages
  for (const pkgPath of packagePaths) {
    const pkgDir = dirname(pkgPath);
    const pkgJson = loadPackageJson(pkgPath);

    packages.set(pkgJson.name, {
      name: pkgJson.name,
      path: pkgDir,
      packageJson: pkgJson,
      dependencies: [],
      dependents: [],
      hasBuildScript: !!(pkgJson.scripts?.build || pkgJson.scripts?.compile),
      built: false,
      failed: false,
    });
  }

  // Second pass: build dependency graph
  for (const [, pkg] of packages) {
    const allDeps = {
      ...pkg.packageJson.dependencies,
      ...pkg.packageJson.devDependencies,
      ...pkg.packageJson.peerDependencies,
    };

    for (const dep of Object.keys(allDeps)) {
      if (packages.has(dep)) {
        pkg.dependencies.push(dep);
        packages.get(dep)!.dependents.push(pkg.name);
      }
    }
  }

  return packages;
}

function getBuildOrder(packages: Map<string, PackageInfo>): PackageInfo[] {
  const built = new Set<string>();
  const building = new Set<string>();
  const order: PackageInfo[] = [];

  function visit(pkg: PackageInfo): void {
    if (built.has(pkg.name)) return;
    if (building.has(pkg.name)) {
      throw new Error(`Circular dependency detected involving ${pkg.name}`);
    }

    building.add(pkg.name);

    for (const dep of pkg.dependencies) {
      const depPkg = packages.get(dep);
      if (depPkg) {
        visit(depPkg);
      }
    }

    building.delete(pkg.name);
    built.add(pkg.name);
    order.push(pkg);
  }

  for (const pkg of packages.values()) {
    if (!built.has(pkg.name)) {
      visit(pkg);
    }
  }

  return order;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Build Functions
// ═══════════════════════════════════════════════════════════════════════════════

async function buildPackage(pkg: PackageInfo, options: BuildOptions): Promise<BuildResult> {
  const startTime = Date.now();

  if (!pkg.hasBuildScript) {
    log(`Skipping ${pkg.name} (no build script)`, 'info');
    return {
      name: pkg.name,
      success: true,
      duration: Date.now() - startTime,
    };
  }

  log(`Building ${pkg.name}...`, 'info');

  try {
    const buildScript = pkg.packageJson.scripts?.build || pkg.packageJson.scripts?.compile;
    const command = buildScript || 'echo "No build script found"';

    exec(command, pkg.path, options.verbose);

    const duration = Date.now() - startTime;
    log(`Built ${pkg.name} in ${duration}ms`, 'success');

    return {
      name: pkg.name,
      success: true,
      duration,
    };
  } catch (error: any) {
    const duration = Date.now() - startTime;
    log(`Failed to build ${pkg.name} after ${duration}ms`, 'error');

    return {
      name: pkg.name,
      success: false,
      duration,
      error,
    };
  }
}

async function buildParallel(
  packages: PackageInfo[],
  options: BuildOptions
): Promise<BuildResult[]> {
  const results: BuildResult[] = [];
  const queue = [...packages];
  const inProgress = new Set<string>();
  let pending = 0;

  return new Promise((resolve, reject) => {
    const processNext = async (): Promise<void> => {
      if (queue.length === 0 && pending === 0) {
        resolve(results);
        return;
      }

      // Find packages that can be built (all dependencies satisfied)
      const available = queue.filter(pkg =>
        pkg.dependencies.every(dep =>
          results.some(r => r.name === dep && r.success)
        )
      );

      if (available.length === 0 && pending === 0) {
        // Deadlock - likely circular or failed dependencies
        resolve(results);
        return;
      }

      // Build up to parallel limit
      const toBuild = available.slice(0, Math.max(1, options.parallel - pending));

      for (const pkg of toBuild) {
        const idx = queue.indexOf(pkg);
        if (idx > -1) {
          queue.splice(idx, 1);
        }

        inProgress.add(pkg.name);
        pending++;

        buildPackage(pkg, options)
          .then(result => {
            results.push(result);
            pkg.built = result.success;
            pkg.failed = !result.success;
          })
          .catch(error => {
            results.push({
              name: pkg.name,
              success: false,
              duration: Date.now() - Date.now(),
              error,
            });
            pkg.failed = true;
          })
          .finally(() => {
            inProgress.delete(pkg.name);
            pending--;
            processNext();
          });
      }

      if (pending < options.parallel && queue.length > 0) {
        processNext();
      }
    };

    processNext();
  });
}

function buildSequential(packages: PackageInfo[], options: BuildOptions): BuildResult[] {
  const results: BuildResult[] = [];

  for (const pkg of packages) {
    const result = buildPackage(pkg, options);

    // For watch mode, don't wait
    if (options.watch) {
      result.then(r => results.push(r));
    } else {
      results.push(result);
    }

    if (!options.watch && result && typeof result.then === 'function') {
      results.push((result as any) as BuildResult);
    } else if (result && typeof result === 'object' && 'then' in result) {
      results.push((result as unknown) as BuildResult);
    }

    if (result && !result.then && result instanceof Promise) {
      const syncResult = result as unknown as BuildResult;
      if (syncResult.error) {
        throw syncResult.error;
      }
    }
  }

  return results;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Main
// ═══════════════════════════════════════════════════════════════════════════════

async function main(): Promise<void> {
  // Parse arguments
  const args = process.argv.slice(2);
  const options: BuildOptions = { ...DEFAULT_OPTIONS };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    switch (arg) {
      case '--watch':
        options.watch = true;
        break;
      case '--production':
        options.production = true;
        break;
      case '--verbose':
      case '-v':
        options.verbose = true;
        break;
      case '--filter':
        options.filter = args[++i];
        break;
      case '--parallel':
        options.parallel = parseInt(args[++i]);
        break;
      case '--help':
      case '-h':
        console.log(`
Build All - Monorepo Build Orchestrator

Usage: tsx scripts/ci/build-all.ts [options]

Options:
  --watch, -w       Watch mode for development
  --production, -p  Production build (minified)
  --verbose, -v     Verbose output
  --filter <pkg>    Build only specific package
  --parallel <n>    Number of parallel builds
  --help, -h        Show this help message
        `);
        process.exit(0);
    }
  }

  log('Starting build process...', 'info');

  // Find all packages
  const packagePaths = findPackageJsons(ROOT);
  log(`Found ${packagePaths.length} packages`, 'info');

  // Build package graph
  const packages = buildPackageGraph(packagePaths);
  log(`Loaded ${packages.size} packages into dependency graph`, 'info');

  // Filter if requested
  let buildPackages = Array.from(packages.values());
  if (options.filter) {
    buildPackages = buildPackages.filter(pkg =>
      pkg.name.includes(options.filter!) ||
      pkg.path.includes(options.filter!)
    );
    log(`Filtering to ${buildPackages.length} packages matching "${options.filter}"`, 'info');
  }

  // Determine build order
  const buildOrder = getBuildOrder(new Map(buildPackages.map(p => [p.name, p])));

  // Only build packages with build scripts
  const toBuild = buildOrder.filter(pkg => pkg.hasBuildScript);
  log(`Building ${toBuild.length} packages (with build scripts)`, 'info');

  if (toBuild.length === 0) {
    log('No packages to build', 'warn');
    process.exit(0);
  }

  // Set environment
  process.env.NODE_ENV = options.production ? 'production' : 'development';

  // Build packages
  const startTime = Date.now();

  let results: BuildResult[];
  if (options.watch) {
    // Watch mode - run sequentially in foreground
    results = buildSequential(toBuild, options);
  } else if (options.parallel > 1) {
    // Parallel build
    results = await buildParallel(toBuild, options);
  } else {
    // Sequential build
    results = buildSequential(toBuild, options);
  }

  const duration = Date.now() - startTime;

  // Print summary
  log('', 'info');
  log('Build Summary', 'info');
  log('═══════════════', 'info');
  log(`Total time: ${duration}ms`, 'info');
  log(`Built: ${results.filter(r => r.success).length}/${results.length}`, 'info');

  const failures = results.filter(r => !r.success);
  if (failures.length > 0) {
    log('', 'error');
    log(`Failed packages (${failures.length}):`, 'error');
    for (const failure of failures) {
      log(`  - ${failure.name}: ${failure.error?.message || 'Unknown error'}`, 'error');
    }
    process.exit(1);
  }

  log('All builds completed successfully!', 'success');
}

main().catch(error => {
  log(`Fatal error: ${error.message}`, 'error');
  console.error(error);
  process.exit(1);
});
