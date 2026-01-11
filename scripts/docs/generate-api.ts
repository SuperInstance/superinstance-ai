/**
 * API Documentation Generator
 *
 * Generates TypeDoc API documentation for all TypeScript packages.
 * Supports workers, extensions, packages, and mobile components.
 *
 * Usage:
 *   pnpm tsx scripts/docs/generate-api.ts
 *   pnpm tsx scripts/docs/generate-api.ts --workers
 *   pnpm tsx scripts/docs/generate-api.ts --extensions
 *   pnpm tsx scripts/docs/generate-api.ts --mobile
 */

import { execSync } from 'child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT_DIR = join(__dirname, '../..');

// ============================================================================
// Types
// ============================================================================

interface PackageJson {
  name: string;
  version: string;
  description: string;
  main?: string;
  types?: string;
  exports?: Record<string, string>;
  theiaExtensions?: Array<{ frontend?: string; backend?: string }>;
}

interface ApiGroup {
  name: string;
  path: string;
  packages: Array<{ name: string; path: string; entryPoints: string[] }>;
}

interface GenerateOptions {
  workers?: boolean;
  extensions?: boolean;
  mobile?: boolean;
  packages?: boolean;
  json?: boolean;
  watch?: boolean;
  verbose?: boolean;
}

// ============================================================================
// Configuration
// ============================================================================

const API_GROUPS: ApiGroup[] = [
  {
    name: 'workers',
    path: join(ROOT_DIR, 'backend/workers'),
    packages: [
      { name: 'gateway', path: 'gateway', entryPoints: ['src/index.ts'] },
      { name: 'session', path: 'session', entryPoints: ['src/index.ts'] },
      { name: 'memory', path: 'memory', entryPoints: ['src/index.ts'] },
      { name: 'escalation', path: 'escalation', entryPoints: ['src/types.ts', 'src/index.ts'] },
      { name: 'training-collector', path: 'training-collector', entryPoints: ['src/index.ts'] },
      { name: 'agent-director', path: 'agent-director', entryPoints: ['src/index.ts'] },
      { name: 'mcp-server', path: 'mcp-server', entryPoints: ['src/index.ts'] },
      { name: 'godot-integration', path: 'godot-integration', entryPoints: ['src/index.ts'] },
      { name: 'bazaar-marketplace', path: 'bazaar-marketplace', entryPoints: ['src/index.ts'] },
      { name: 'gamification', path: 'gamification', entryPoints: ['src/index.ts'] },
      { name: 'godot-project-gen', path: 'godot-project-gen', entryPoints: ['src/index.ts'] },
      { name: 'gpu-orchestrator', path: 'gpu-orchestrator', entryPoints: ['src/index.ts'] },
      { name: 'smart-scheduler', path: 'smart-scheduler', entryPoints: ['src/index.ts'] },
      { name: 'batch-processor', path: 'batch-processor', entryPoints: ['src/index.ts'] },
      { name: 'asset-audio', path: 'asset-audio', entryPoints: ['src/index.ts'] },
    ],
  },
  {
    name: 'extensions',
    path: join(ROOT_DIR, 'apps/theia-ide/extensions'),
    packages: [
      {
        name: 'si-agent-director',
        path: 'si-agent-director',
        entryPoints: ['src/browser/agent-director-frontend-module.ts'],
      },
      {
        name: 'si-bazaar',
        path: 'si-bazaar',
        entryPoints: ['src/browser/bazaar-frontend-module.ts'],
      },
      {
        name: 'si-cost-analytics',
        path: 'si-cost-analytics',
        entryPoints: ['src/browser/cost-analytics-frontend-module.ts'],
      },
      {
        name: 'si-digital-tutor',
        path: 'si-digital-tutor',
        entryPoints: ['src/browser/digital-tutor-frontend-module.ts'],
      },
      {
        name: 'si-gassist',
        path: 'si-gassist',
        entryPoints: ['src/browser/gassist-frontend-module.ts'],
      },
      {
        name: 'si-multi-model',
        path: 'si-multi-model',
        entryPoints: ['src/browser/multi-model-frontend-module.ts'],
      },
      {
        name: 'si-outcome-tracker',
        path: 'si-outcome-tracker',
        entryPoints: ['src/browser/outcome-tracker-frontend-module.ts'],
      },
      {
        name: 'si-setup-wizard',
        path: 'si-setup-wizard',
        entryPoints: ['src/browser/setup-wizard-frontend-module.ts'],
      },
    ],
  },
  {
    name: 'mobile',
    path: join(ROOT_DIR, 'apps/mobile'),
    packages: [
      {
        name: 'mobile-app',
        path: 'mobile',
        entryPoints: ['src/components', 'src/hooks'],
      },
    ],
  },
];

const OUTPUT_DIR = join(ROOT_DIR, 'docs/api');
const TEMP_CONFIG_DIR = join(ROOT_DIR, '.typedoc-temp');

// ============================================================================
// Utilities
// ============================================================================

function log(message: string, verbose = false): void {
  if (verbose) {
    console.log(`[generate-api] ${message}`);
  }
}

function logStep(step: string): void {
  console.log(`\x1b[36m${step}\x1b[0m`);
}

function logSuccess(message: string): void {
  console.log(`\x1b[32m✓ ${message}\x1b[0m`);
}

function logError(message: string): void {
  console.error(`\x1b[31m✗ ${message}\x1b[0m`);
}

function logInfo(message: string): void {
  console.log(`  ${message}`);
}

function execCommand(command: string, cwd: string, verbose = false): string {
  log(`Running: ${command}`, verbose);
  try {
    return execSync(command, { cwd, encoding: 'utf-8' });
  } catch (error) {
    if (verbose) {
      console.error(error);
    }
    throw error;
  }
}

function readPackageJson(packagePath: string): PackageJson | null {
  const pkgPath = join(packagePath, 'package.json');
  if (!existsSync(pkgPath)) {
    return null;
  }
  try {
    return JSON.parse(readFileSync(pkgPath, 'utf-8'));
  } catch {
    return null;
  }
}

function ensureDir(dir: string): void {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
}

function cleanDir(dir: string): void {
  if (existsSync(dir)) {
    rmSync(dir, { recursive: true, force: true });
  }
}

// ============================================================================
// TypeDoc Config Generation
// ============================================================================

interface TypeDocConfig {
  entryPoints: string[];
  out: string;
  name?: string;
  readme?: string;
  json?: string;
  plugin?: string[];
  theme?: string;
  includeVersion?: boolean;
  disableSources?: boolean;
  hideGenerator?: boolean;
  categorizeByGroup?: boolean;
  defaultCategory?: string;
  categoryOrder?: string[];
  excludePrivate?: boolean;
  excludeProtected?: boolean;
  excludeInternal?: boolean;
  gitRevision?: string;
  gitRemote?: string;
}

function generateTypeDocConfig(
  group: ApiGroup,
  pkg: { name: string; path: string; entryPoints: string[] },
  outputDir: string
): TypeDocConfig {
  const packagePath = join(group.path, pkg.path);
  const pkgJson = readPackageJson(packagePath);

  const entryPoints = pkg.entryPoints
    .map((ep) => join(packagePath, ep))
    .filter((ep) => existsSync(ep));

  const config: TypeDocConfig = {
    entryPoints,
    out: outputDir,
    name: pkgJson?.name || pkg.name,
    readme: existsSync(join(packagePath, 'README.md'))
      ? join(packagePath, 'README.md')
      : undefined,
    includeVersion: true,
    disableSources: false,
    hideGenerator: true,
    categorizeByGroup: true,
    defaultCategory: 'General',
    categoryOrder: ['Services', 'Workers', 'Extensions', 'Components', 'Types', 'Utilities', '*'],
    excludePrivate: true,
    excludeProtected: false,
    excludeInternal: true,
    gitRevision: 'main',
    gitRemote: 'origin',
  };

  // Add plugins if available
  try {
    require('typedoc-plugin-markdown');
    require('typedoc-plugin-mermaid');
    config.plugin = ['typedoc-plugin-markdown', 'typedoc-plugin-mermaid'];
  } catch {
    // Plugins not installed, skip
  }

  return config;
}

function writeTypeDocConfig(config: TypeDocConfig, configPath: string): void {
  const configContent = `
{
  ${Object.entries(config)
    .map(([key, value]) => {
      if (value === undefined) return '';
      if (Array.isArray(value)) {
        return `"${key}": ${JSON.stringify(value)}`;
      }
      if (typeof value === 'boolean' || typeof value === 'number') {
        return `"${key}": ${value}`;
      }
      return `"${key}": ${JSON.stringify(value)}`;
    })
    .filter(Boolean)
    .join(',\n  ')}
}
`.trim();
  writeFileSync(configPath, configContent, 'utf-8');
}

// ============================================================================
// Documentation Generation
// ============================================================================

async function generatePackageDocs(
  group: ApiGroup,
  pkg: { name: string; path: string; entryPoints: string[] },
  options: GenerateOptions
): Promise<boolean> {
  const packagePath = join(group.path, pkg.path);

  if (!existsSync(packagePath)) {
    logInfo(`Skipping ${pkg.name} (directory not found)`);
    return false;
  }

  const outputDir = join(OUTPUT_DIR, group.name, pkg.name);
  const configPath = join(TEMP_CONFIG_DIR, `${pkg.name}.json`);

  ensureDir(outputDir);

  const config = generateTypeDocConfig(group, pkg, outputDir);

  if (config.entryPoints.length === 0) {
    logInfo(`Skipping ${pkg.name} (no entry points found)`);
    return false;
  }

  writeTypeDocConfig(config, configPath);

  logInfo(`Generating docs for ${pkg.name}...`);

  try {
    const typedocPath = join(ROOT_DIR, 'node_modules', '.bin', 'typedoc');
    const cmd = `"${typedocPath}" --config "${configPath}"`;
    execCommand(cmd, ROOT_DIR, options.verbose);

    if (options.json) {
      const jsonOutput = join(OUTPUT_DIR, group.name, `${pkg.name}.json`);
      const jsonConfig = { ...config, out: undefined, json: jsonOutput };
      writeTypeDocConfig(jsonConfig, configPath);
      execCommand(`"${typedocPath}" --config "${configPath}"`, ROOT_DIR, options.verbose);
    }

    logSuccess(`Generated docs for ${pkg.name}`);
    return true;
  } catch (error) {
    logError(`Failed to generate docs for ${pkg.name}: ${error}`);
    return false;
  }
}

async function generateGroupDocs(
  group: ApiGroup,
  options: GenerateOptions
): Promise<{ generated: number; total: number }> {
  if (!existsSync(group.path)) {
    logInfo(`Skipping ${group.name} group (directory not found)`);
    return { generated: 0, total: 0 };
  }

  logStep(`\nGenerating ${group.name} API documentation...`);
  logInfo(`Source: ${group.path}`);
  logInfo(`Output: ${join(OUTPUT_DIR, group.name)}`);

  let generated = 0;
  const total = group.packages.length;

  for (const pkg of group.packages) {
    const result = await generatePackageDocs(group, pkg, options);
    if (result) generated++;
  }

  return { generated, total };
}

async function generateIndexDocs(options: GenerateOptions): Promise<void> {
  logStep('\nGenerating API index...');

  const indexPath = join(OUTPUT_DIR, 'README.md');

  let content = `# SuperInstance.AI API Documentation

This directory contains auto-generated API documentation for all SuperInstance.AI packages.

## Categories

`;

  for (const group of API_GROUPS) {
    content += `### ${group.name.charAt(0).toUpperCase() + group.name.slice(1)}\n\n`;

    for (const pkg of group.packages) {
      const docPath = `${group.name}/${pkg.name}/index.md`;
      content += `- [${pkg.name}](${docPath})`;

      const pkgJson = readPackageJson(join(group.path, pkg.path));
      if (pkgJson?.description) {
        content += ` - ${pkgJson.description}`;
      }

      content += '\n';
    }

    content += '\n';
  }

  content += `
## Generation

This documentation is generated using TypeDoc. To regenerate:

\`\`\`bash
pnpm docs:generate
\`\`\`

To generate documentation for a specific category:

\`\`\`bash
pnpm docs:generate --workers
pnpm docs:generate --extensions
pnpm docs:generate --mobile
\`\`\`

## API Categories

### Workers
Backend Cloudflare Workers that handle API routing, session management, memory operations, escalation decisions, and training data collection.

### Extensions
Theia IDE extensions providing the frontend interface for agent orchestration, marketplace, cost analytics, and more.

### Mobile
React Native components and hooks for the mobile application.

---

*Generated on ${new Date().toISOString()}*
`;

  writeFileSync(indexPath, content, 'utf-8');
  logSuccess('Generated API index');
}

// ============================================================================
// CLI Parsing
// ============================================================================

function parseArgs(args: string[]): GenerateOptions {
  const options: GenerateOptions = {};

  for (const arg of args) {
    switch (arg) {
      case '--workers':
        options.workers = true;
        break;
      case '--extensions':
        options.extensions = true;
        break;
      case '--mobile':
        options.mobile = true;
        break;
      case '--packages':
        options.packages = true;
        break;
      case '--json':
        options.json = true;
        break;
      case '--watch':
        options.watch = true;
        break;
      case '--verbose':
      case '-v':
        options.verbose = true;
        break;
      case '--all':
        options.workers = true;
        options.extensions = true;
        options.mobile = true;
        options.packages = true;
        break;
    }
  }

  // If no specific category selected, generate all
  if (!options.workers && !options.extensions && !options.mobile && !options.packages) {
    options.workers = true;
    options.extensions = true;
    options.mobile = true;
    options.packages = true;
  }

  return options;
}

// ============================================================================
// Main
// ============================================================================

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const options = parseArgs(args);

  console.log('\x1b[1m\x1b[36mSuperInstance.AI API Documentation Generator\x1b[0m\n');

  // Clean output directory
  if (!options.watch) {
    logStep('Cleaning output directory...');
    cleanDir(OUTPUT_DIR);
    ensureDir(OUTPUT_DIR);
  }

  // Create temp config directory
  ensureDir(TEMP_CONFIG_DIR);

  let totalGenerated = 0;
  let totalPackages = 0;

  // Generate documentation for each selected group
  if (options.workers) {
    const workers = API_GROUPS.find((g) => g.name === 'workers');
    if (workers) {
      const result = await generateGroupDocs(workers, options);
      totalGenerated += result.generated;
      totalPackages += result.total;
    }
  }

  if (options.extensions) {
    const extensions = API_GROUPS.find((g) => g.name === 'extensions');
    if (extensions) {
      const result = await generateGroupDocs(extensions, options);
      totalGenerated += result.generated;
      totalPackages += result.total;
    }
  }

  if (options.mobile) {
    const mobile = API_GROUPS.find((g) => g.name === 'mobile');
    if (mobile) {
      const result = await generateGroupDocs(mobile, options);
      totalGenerated += result.generated;
      totalPackages += result.total;
    }
  }

  // Generate index
  await generateIndexDocs(options);

  // Clean up temp directory
  cleanDir(TEMP_CONFIG_DIR);

  // Summary
  console.log('\n' + '='.repeat(50));
  logStep('Summary');
  logInfo(`Packages processed: ${totalPackages}`);
  logInfo(`Documentation generated: ${totalGenerated}`);
  logInfo(`Output directory: ${OUTPUT_DIR}`);

  if (totalGenerated < totalPackages) {
    logInfo(`Skipped: ${totalPackages - totalGenerated} packages`);
  }

  console.log('=' .repeat(50));

  if (options.watch) {
    console.log('\nWatch mode enabled. Press Ctrl+C to stop.\n');
  }
}

main().catch((error) => {
  logError(`Generation failed: ${error.message}`);
  process.exit(1);
});
