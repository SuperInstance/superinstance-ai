#!/usr/bin/env tsx
/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * Deploy Extensions Script
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Orchestrates building and deploying Theia IDE extensions with
 * versioning, publishing to registry, and dependency management.
 *
 * Usage:
 *   tsx scripts/ci/deploy-extensions.ts [options]
 *
 * Options:
 *   --registry      Target registry: npm, github, local (default: npm)
 *   --extension     Deploy only specific extension
 *   --version       Version override (bump or specific version)
 *   --dry-run       Show what would be deployed without deploying
 *   --verbose       Verbose output
 *
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { execSync, spawn } from 'child_process';
import { existsSync, readFileSync, writeFileSync } from 'fs';
import { dirname, join, basename } from 'path';
import { fileURLToPath } from 'url';
import { promisify } from 'util';

const execAsync = promisify(execSync);

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT = join(__dirname, '../..');

// ═══════════════════════════════════════════════════════════════════════════════
// Types
// ═══════════════════════════════════════════════════════════════════════════════

type Registry = 'npm' | 'github' | 'local';
type VersionBump = 'major' | 'minor' | 'patch' | 'prerelease';

interface DeployOptions {
  registry: Registry;
  filter?: string;
  version?: string;
  dryRun: boolean;
  verbose: boolean;
  tag?: string;
}

interface ExtensionConfig {
  name: string;
  path: string;
  packageJson: PackageJson;
  version: string;
  hasBuildScript: boolean;
}

interface PackageJson {
  name: string;
  version: string;
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  theia?: any;
}

interface PublishResult {
  extension: string;
  success: boolean;
  duration: number;
  previousVersion: string;
  newVersion: string;
  published: boolean;
  error?: Error;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Configuration
// ═══════════════════════════════════════════════════════════════════════════════

const DEFAULT_OPTIONS: DeployOptions = {
  registry: 'npm',
  dryRun: false,
  verbose: false,
};

const EXTENSION_DIRS = [
  'apps/theia-ide/extensions/si-gassist',
  'apps/theia-ide/extensions/si-multi-model',
  'apps/theia-ide/extensions/si-godot-embed',
  'apps/theia-ide/extensions/si-agent-director',
  'apps/theia-ide/extensions/si-cognitive-mill',
  'apps/theia-ide/extensions/si-intelligence-ranch',
  'apps/theia-ide/extensions/si-sitka-sound',
  'apps/theia-ide/extensions/si-a2ui-renderer',
  'apps/theia-ide/extensions/si-bazaar',
  'apps/theia-ide/extensions/si-cost-analytics',
  'apps/theia-ide/extensions/si-outcome-tracker',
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

async function exec(
  command: string,
  options: { cwd?: string; env?: Record<string, string>; silent?: boolean } = {}
): Promise<{ stdout: string; stderr: string }> {
  const { cwd = ROOT, env = {}, silent = false } = options;

  if (DEFAULT_OPTIONS.verbose || !silent) {
    log(`Executing: ${command}${cwd ? ` (in ${cwd})` : ''}`);
  }

  return new Promise((resolve, reject) => {
    const proc = spawn(command, {
      cwd,
      shell: true,
      stdio: silent ? 'pipe' : 'inherit',
      env: { ...process.env, ...env },
    });

    let stdout = '';
    let stderr = '';

    if (silent) {
      proc.stdout?.on('data', (data) => {
        stdout += data.toString();
      });
      proc.stderr?.on('data', (data) => {
        stderr += data.toString();
      });
    }

    proc.on('close', (code) => {
      if (code === 0) {
        resolve({ stdout, stderr });
      } else {
        reject(new Error(`Command failed with exit code ${code}: ${command}\n${stderr}`));
      }
    });

    proc.on('error', (error) => {
      reject(error);
    });
  });
}

// ═══════════════════════════════════════════════════════════════════════════════
// Version Management
// ═══════════════════════════════════════════════════════════════════════════════

function bumpVersion(version: string, bump: VersionBump): string {
  const parts = version.split('-');
  const mainVersion = parts[0];
  const prerelease = parts[1];

  const [major, minor, patch] = mainVersion.split('.').map(Number);

  switch (bump) {
    case 'major':
      return `${major + 1}.0.0`;
    case 'minor':
      return `${major}.${minor + 1}.0`;
    case 'patch':
      return `${major}.${minor}.${patch + 1}`;
    case 'prerelease':
      if (prerelease) {
        const prereleaseParts = prerelease.split('.');
        const prereleaseNum = parseInt(prereleaseParts[1] || '0') + 1;
        return `${mainVersion}-${prereleaseParts[0]}.${prereleaseNum}`;
      }
      return `${mainVersion}-alpha.0`;
    default:
      return version;
  }
}

function parseVersion(version: string): string {
  if (['major', 'minor', 'patch', 'prerelease'].includes(version)) {
    throw new Error(`Cannot use bump type as explicit version. Use current version as reference.`);
  }
  return version;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Extension Discovery
// ═══════════════════════════════════════════════════════════════════════════════

function discoverExtensions(): ExtensionConfig[] {
  const extensions: ExtensionConfig[] = [];

  for (const extDir of EXTENSION_DIRS) {
    const fullPath = join(ROOT, extDir);
    if (!existsSync(fullPath)) continue;

    const packageJsonPath = join(fullPath, 'package.json');
    if (!existsSync(packageJsonPath)) continue;

    const packageJson: PackageJson = JSON.parse(readFileSync(packageJsonPath, 'utf-8'));

    extensions.push({
      name: packageJson.name,
      path: fullPath,
      packageJson,
      version: packageJson.version || '0.0.0',
      hasBuildScript: !!(packageJson.scripts?.build || packageJson.scripts?.compile),
    });
  }

  return extensions;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Build and Publish Functions
// ═══════════════════════════════════════════════════════════════════════════════

async function buildExtension(extension: ExtensionConfig, options: DeployOptions): Promise<void> {
  if (!extension.hasBuildScript) {
    log(`No build script for ${extension.name}, skipping build`, 'info');
    return;
  }

  log(`Building ${extension.name}...`, 'info');

  const buildCommand = extension.packageJson.scripts?.build || 'echo "No build script"';
  await exec(buildCommand, {
    cwd: extension.path,
    silent: !options.verbose,
  });

  log(`Built ${extension.name}`, 'success');
}

async function updateVersion(extension: ExtensionConfig, newVersion: string): Promise<void> {
  const packageJsonPath = join(extension.path, 'package.json');
  const packageJson = JSON.parse(readFileSync(packageJsonPath, 'utf-8'));

  packageJson.version = newVersion;

  // Also update Theia-specific version if present
  if (packageJson.theia) {
    packageJson.theia.version = newVersion;
  }

  writeFileSync(packageJsonPath, JSON.stringify(packageJson, null, 2) + '\n');
}

async function publishExtension(
  extension: ExtensionConfig,
  options: DeployOptions,
  newVersion: string
): Promise<PublishResult> {
  const startTime = Date.now();
  const previousVersion = extension.version;

  try {
    log(`Publishing ${extension.name} v${newVersion}...`, 'info');

    if (options.dryRun) {
      log(`[DRY RUN] Would publish ${extension.name} v${newVersion}`, 'warn');
      return {
        extension: extension.name,
        success: true,
        duration: Date.now() - startTime,
        previousVersion,
        newVersion,
        published: false,
      };
    }

    // Update version in package.json
    await updateVersion(extension, newVersion);

    // Build the extension
    await buildExtension(extension, options);

    // Publish based on registry type
    let publishCommand = 'pnpm publish --no-git-checks';
    let publishToRegistry = true;

    switch (options.registry) {
      case 'npm':
        publishCommand += ' --access public';
        break;
      case 'github':
        publishCommand = `npm publish --registry https://npm.pkg.github.com/${process.env.GITHUB_REPOSITORY?.split('/')[0] || 'superinstance'}`;
        break;
      case 'local':
        publishToRegistry = false;
        // For local, just build and copy to local registry
        await exec(`mkdir -p ${join(ROOT, '.local-registry')}`, { silent: true });
        await exec(`cp ${join(extension.path, '*.tgz')} ${join(ROOT, '.local-registry/')} 2>/dev/null || true`, { silent: true });
        break;
    }

    if (publishToRegistry) {
      await exec(publishCommand, {
        cwd: extension.path,
        env: {
          NODE_AUTH_TOKEN: process.env.NPM_TOKEN || process.env.GITHUB_TOKEN || '',
        },
        silent: !options.verbose,
      });
    }

    const duration = Date.now() - startTime;
    log(`Published ${extension.name} v${newVersion} in ${duration}ms`, 'success');

    return {
      extension: extension.name,
      success: true,
      duration,
      previousVersion,
      newVersion,
      published: publishToRegistry,
    };
  } catch (error: any) {
    const duration = Date.now() - startTime;
    log(`Failed to publish ${extension.name}: ${error.message}`, 'error');

    // Restore original version
    await updateVersion(extension, previousVersion);

    return {
      extension: extension.name,
      success: false,
      duration,
      previousVersion,
      newVersion,
      published: false,
      error,
    };
  }
}

async function publishExtensionsSequential(
  extensions: ExtensionConfig[],
  options: DeployOptions,
  version?: string
): Promise<PublishResult[]> {
  const results: PublishResult[] = [];

  for (const extension of extensions) {
    let newVersion = extension.version;

    if (version) {
      if (['major', 'minor', 'patch', 'prerelease'].includes(version)) {
        newVersion = bumpVersion(extension.version, version as VersionBump);
      } else {
        newVersion = version;
      }
    }

    const result = await publishExtension(extension, options, newVersion);
    results.push(result);

    if (!result.success) {
      log(`Stopping publication due to failure: ${extension.name}`, 'error');
      break;
    }
  }

  return results;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Registry Management
// ═══════════════════════════════════════════════════════════════════════════════

function configureRegistry(registry: Registry): void {
  switch (registry) {
    case 'npm':
      log('Configuring npm registry...', 'info');
      break;
    case 'github':
      log('Configuring GitHub packages registry...', 'info');
      if (!process.env.GITHUB_TOKEN) {
        log('Warning: GITHUB_TOKEN not set', 'warn');
      }
      break;
    case 'local':
      log('Using local registry', 'info');
      break;
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// Main
// ═══════════════════════════════════════════════════════════════════════════════

async function main(): Promise<void> {
  // Parse arguments
  const args = process.argv.slice(2);
  const options: DeployOptions = { ...DEFAULT_OPTIONS };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    switch (arg) {
      case '--registry':
      case '-r':
        options.registry = args[++i] as Registry;
        break;
      case '--extension':
      case '-e':
        options.filter = args[++i];
        break;
      case '--version':
      case '-v':
        options.version = args[++i];
        break;
      case '--tag':
      case '-t':
        options.tag = args[++i];
        break;
      case '--dry-run':
      case '-d':
        options.dryRun = true;
        break;
      case '--verbose':
        options.verbose = true;
        break;
      case '--help':
      case '-h':
        console.log(`
Deploy Extensions - Theia Extension Deployment Orchestrator

Usage: tsx scripts/ci/deploy-extensions.ts [options]

Options:
  --registry, -r     Target registry: npm, github, local (default: npm)
  --extension, -e    Deploy only specific extension
  --version, -v      Version bump (major/minor/patch/prerelease) or specific version
  --tag, -t          Distribution tag (latest, canary, etc.)
  --dry-run, -d      Show what would be deployed without deploying
  --verbose          Verbose output
  --help, -h         Show this help message

Environment Variables:
  NPM_TOKEN          npm authentication token
  GITHUB_TOKEN       GitHub token for GitHub Packages
        `);
        process.exit(0);
    }
  }

  log(`Starting extension deployment to ${options.registry}...`, 'info');

  if (options.dryRun) {
    log('DRY RUN MODE - No actual deployments will be made', 'warn');
  }

  // Configure registry
  configureRegistry(options.registry);

  // Discover extensions
  let extensions = discoverExtensions();

  // Filter if requested
  if (options.filter) {
    extensions = extensions.filter(e =>
      e.name.includes(options.filter!) ||
      e.path.includes(options.filter!)
    );
    log(`Filtering to ${extensions.length} extensions matching "${options.filter}"`, 'info');
  }

  if (extensions.length === 0) {
    log('No extensions found to deploy', 'warn');
    process.exit(0);
  }

  log(`Found ${extensions.length} extensions to deploy`, 'info');

  // Verify credentials
  if (!options.dryRun && options.registry === 'npm') {
    if (!process.env.NPM_TOKEN) {
      log('Warning: NPM_TOKEN not set', 'warn');
    }
  }

  // Deploy extensions
  const startTime = Date.now();
  const results = await publishExtensionsSequential(extensions, options, options.version);
  const duration = Date.now() - startTime;

  // Print summary
  log('', 'info');
  log('Deployment Summary', 'info');
  log('════════════════════════', 'info');
  log(`Duration: ${duration}ms`, 'info');
  log(`Published: ${results.filter(r => r.success && r.published).length}/${results.length}`, 'info');

  const failures = results.filter(r => !r.success);
  if (failures.length > 0) {
    log('', 'error');
    log(`Failed publications (${failures.length}):`, 'error');
    for (const failure of failures) {
      log(`  - ${failure.extension}: ${failure.error?.message || 'Unknown error'}`, 'error');
    }
  } else {
    // Print version changes
    log('', 'info');
    log('Version Changes:', 'info');
    for (const result of results) {
      if (result.previousVersion !== result.newVersion) {
        log(`  ${result.extension}: ${result.previousVersion} -> ${result.newVersion}`, 'info');
      }
    }
  }

  // Exit with appropriate code
  if (failures.length > 0) {
    process.exit(1);
  }

  log('Extension deployment completed successfully!', 'success');
}

main().catch(error => {
  log(`Fatal error: ${error.message}`, 'error');
  console.error(error);
  process.exit(1);
});
