// ============================================================================
// SuperInstance.AI - KV Namespace Setup
// ============================================================================
//
// Creates and initializes Cloudflare KV namespaces for all workers.
// Handles:
// - Namespace creation
// - Initial data seeding
// - Bulk data import/export
// - Namespace management
//
// Usage:
//   npx tsx scripts/deploy/setup-kv.ts [command] [options]
//
// Commands:
//   create      Create all KV namespaces
//   seed        Seed initial data
//   list        List all namespaces
//   clear       Clear all data from namespace
//   export      Export namespace data
//   import      Import namespace data
//
// Examples:
//   npx tsx scripts/deploy/setup-kv.ts create
//   npx tsx scripts/deploy/setup-kv.ts create --namespace CACHE
//   npx tsx scripts/deploy/setup-kv.ts seed --namespace SESSION_CACHE
//   npx tsx scripts/deploy/setup-kv.ts export --namespace CACHE --output cache.json
//
// ============================================================================

import { execSync } from 'child_process';
import { readFileSync, writeFileSync, existsSync, mkdirSync, createReadStream } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { config, KV_NAMESPACES, KVNamespaceConfig } from './deploy-config';
import { createInterface } from 'readline';
import { promisify } from 'util';

// @ts-ignore - stream/consumers may not be available in all Node versions
import { text } from 'stream/consumers';

const __filename = fileURLToPath(import.meta.url);

// ============================================================================
// Types
// ============================================================================

type KVCommand = 'create' | 'seed' | 'list' | 'clear' | 'export' | 'import';

interface KVSetupOptions {
  namespace?: string;
  environment: string;
  force: boolean;
  dryRun: boolean;
  verbose: boolean;
  output?: string;
  input?: string;
  ttl?: number;
}

interface KVNamespaceInfo {
  id: string;
  title: string;
}

interface KVKeyData {
  key: string;
  value: string;
  metadata?: Record<string, unknown>;
}

// ============================================================================
// CLI Argument Parsing
// ============================================================================

function parseArgs(): { command: KVCommand; options: KVSetupOptions } {
  const args = process.argv.slice(2);

  let command: KVCommand = 'create';
  const options: KVSetupOptions = {
    environment: 'production',
    force: false,
    dryRun: false,
    verbose: false
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    if (['create', 'seed', 'list', 'clear', 'export', 'import'].includes(arg)) {
      command = arg as KVCommand;
    } else if (arg === '--namespace' || arg === '-n') {
      options.namespace = args[++i];
    } else if (arg === '--env' || arg === '-e') {
      options.environment = args[++i];
    } else if (arg === '--force' || arg === '-f') {
      options.force = true;
    } else if (arg === '--dry-run') {
      options.dryRun = true;
    } else if (arg === '--verbose' || arg === '-v') {
      options.verbose = true;
    } else if (arg === '--output' || arg === '-o') {
      options.output = args[++i];
    } else if (arg === '--input' || arg === '-i') {
      options.input = args[++i];
    } else if (arg === '--ttl') {
      options.ttl = parseInt(args[++i], 10);
    } else if (arg === '--help' || arg === '-h') {
      printHelp();
      process.exit(0);
    }
  }

  return { command, options };
}

function printHelp(): void {
  console.log(`
SuperInstance.AI - KV Namespace Setup

Usage:
  npx tsx scripts/deploy/setup-kv.ts [command] [options]

Commands:
  create      Create KV namespaces
  seed        Seed initial data
  list        List all namespaces
  clear       Clear all data from namespace
  export      Export namespace data to JSON
  import      Import namespace data from JSON

Options:
  -n, --namespace  Specific namespace to operate on
  -e, --env        Environment (development|staging|production)
  -f, --force      Force destructive operations
  --dry-run        Simulate without making changes
  -v, --verbose    Enable verbose output
  -o, --output     Output file for export
  -i, --input      Input file for import
  --ttl            Default TTL for keys (seconds)
  -h, --help       Show this help message

Examples:
  # Create all namespaces
  npx tsx scripts/deploy/setup-kv.ts create

  # Create specific namespace
  npx tsx scripts/deploy/setup-kv.ts create --namespace CACHE

  # Seed namespace with initial data
  npx tsx scripts/deploy/setup-kv.ts seed --namespace SESSION_CACHE

  # Export namespace data
  npx tsx scripts/deploy/setup-kv.ts export --namespace CACHE --output cache.json

  # Import namespace data
  npx tsx scripts/deploy/setup-kv.ts import --namespace CACHE --input cache.json

Namespaces:
  CACHE             General response caching
  RATE_LIMIT        Rate limiting data
  SESSION_CACHE     Session caching
  VECTOR_CACHE      Embedding caching
`);
}

// ============================================================================
// Logging Utilities
// ============================================================================

const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m'
};

function log(message: string, color: keyof typeof colors = 'reset'): void {
  console.log(`${color ? colors[color] : ''}${message}${colors.reset}`);
}

function logSection(title: string): void {
  console.log('');
  log('═══════════════════════════════════════════════════', 'cyan');
  log(`  ${title}`, 'cyan');
  log('═══════════════════════════════════════════════════', 'cyan');
}

// ============================================================================
// Command Execution
// ============================================================================

function execCommand(
  command: string,
  options: { silent?: boolean } = {}
): { success: boolean; stdout: string; stderr: string } {
  const { silent = false } = options;

  if (!silent) {
    log(`Executing: ${command}`, 'dim');
  }

  try {
    const stdout = execSync(command, {
      encoding: 'utf-8',
      stdio: silent ? 'pipe' : 'inherit'
    });
    return { success: true, stdout, stderr: '' };
  } catch (error: any) {
    return {
      success: false,
      stdout: error.stdout || '',
      stderr: error.stderr || error.message || ''
    };
  }
}

// ============================================================================
// Namespace Listing
// ============================================================================

async function listNamespaces(options: KVSetupOptions): Promise<void> {
  logSection('KV Namespaces');

  const result = execCommand('wrangler kv:namespace list', { silent: true });

  if (!result.success) {
    log('Failed to list namespaces', 'red');
    log(result.stderr, 'dim');
    return;
  }

  // Parse JSON output
  let namespaces: KVNamespaceInfo[] = [];

  try {
    namespaces = JSON.parse(result.stdout);
  } catch {
    // Try parsing text format
    const lines = result.stdout.trim().split('\n');
    for (const line of lines) {
      const match = line.match(/^.+?\s+\(.+?\)\s+\[id=([a-f0-9]+)\]/);
      if (match) {
        namespaces.push({
          id: match[1],
          title: line.replace(/\s+\[id=[a-f0-9]+\]/, '').trim()
        });
      }
    }
  }

  log(`Found ${namespaces.length} namespaces:`, 'cyan');

  for (const ns of namespaces) {
    const configured = KV_NAMESPACES.find(n => n.name === ns.title);
    const status = configured ? '✓' : '?';
    log(`  ${status} ${ns.title} (${ns.id})`, configured ? 'green' : 'yellow');
  }

  // Show configured namespaces that don't exist
  log('\nConfigured namespaces not yet created:', 'yellow');
  let missing = false;
  for (const ns of KV_NAMESPACES) {
    if (!namespaces.find(n => n.title === ns.name)) {
      log(`  ✗ ${ns.name}`, 'yellow');
      missing = true;
    }
  }
  if (!missing) {
    log('  All configured namespaces exist', 'green');
  }
}

// ============================================================================
// Namespace Creation
// ============================================================================

async function createNamespace(nsConfig: KVNamespaceConfig, options: KVSetupOptions): Promise<boolean> {
  log(`Creating namespace: ${nsConfig.name}`, 'blue');

  if (options.dryRun) {
    log(`  [DRY RUN] Would create: ${nsConfig.name}`, 'yellow');
    return true;
  }

  // Check if namespace already exists
  const listResult = execCommand('wrangler kv:namespace list', { silent: true });
  if (listResult.success) {
    try {
      const existing = JSON.parse(listResult.stdout);
      if (existing.find((n: KVNamespaceInfo) => n.title === nsConfig.name)) {
        log(`  Namespace already exists, skipping`, 'yellow');
        return true;
      }
    } catch {
      // Parse error, continue anyway
    }
  }

  // Create namespace
  const createResult = execCommand(
    `wrangler kv:namespace create "${nsConfig.name}"`,
    { silent: true }
  );

  if (!createResult.success) {
    log(`  Failed to create namespace`, 'red');
    log(createResult.stderr, 'dim');
    return false;
  }

  // Extract namespace ID from output
  const idMatch = createResult.stdout.match(/id\s*=\s*"([^"]+)"/);
  if (idMatch) {
    const nsId = idMatch[1];
    log(`  ✓ Namespace created with ID: ${nsId}`, 'green');

    // Also create preview namespace
    const previewResult = execCommand(
      `wrangler kv:namespace create "${nsConfig.name}" --preview`,
      { silent: true }
    );

    if (previewResult.success) {
      const previewIdMatch = previewResult.stdout.match(/id\s*=\s*"([^"]+)"/);
      if (previewIdMatch) {
        log(`  ✓ Preview namespace created`, 'green');
      }
    }

    // Update wrangler.toml files that reference this namespace
    await updateWranglerConfig(nsConfig.name, nsId);
  }

  return true;
}

async function updateWranglerConfig(namespaceName: string, namespaceId: string): Promise<void> {
  const workers = config.getEnabledWorkers();

  for (const worker of workers) {
    if (!worker.kvNamespaces) continue;

    const hasNs = worker.kvNamespaces.find(ns => ns.namespaceName === namespaceName);
    if (!hasNs) continue;

    const wranglerPath = join(worker.path, 'wrangler.toml');
    if (!existsSync(wranglerPath)) continue;

    let content = readFileSync(wranglerPath, 'utf-8');

    // Update id in kv_namespaces binding
    const pattern = new RegExp(
      `(binding\\s*=\\s*["']${hasNs.binding}["'][\\s\\S]*?id\\s*=\\s*)["'][^"']*["']`,
      'g'
    );

    content = content.replace(pattern, `$1"${namespaceId}"`);

    writeFileSync(wranglerPath, content);
    log(`  Updated ${wranglerPath}`, 'dim');
  }
}

async function createAllNamespaces(options: KVSetupOptions): Promise<void> {
  logSection('Creating KV Namespaces');

  let namespaces = KV_NAMESPACES;

  if (options.namespace) {
    const filtered = namespaces.filter(ns => ns.name === options.namespace);
    if (filtered.length === 0) {
      log(`Namespace not found: ${options.namespace}`, 'red');
      return;
    }
    namespaces = filtered;
  }

  let successCount = 0;
  let failCount = 0;

  for (const ns of namespaces) {
    const success = await createNamespace(ns, options);
    if (success) {
      successCount++;
    } else {
      failCount++;
    }
  }

  console.log('');
  log(`Created: ${successCount}/${namespaces.length}`, successCount === namespaces.length ? 'green' : 'yellow');
  if (failCount > 0) {
    log(`Failed: ${failCount}`, 'red');
  }
}

// ============================================================================
// Data Seeding
// ============================================================================

async function putKeyValue(
  namespace: string,
  key: string,
  value: string,
  options: KVSetupOptions
): Promise<boolean> {
  const ttl = options.ttl || KV_NAMESPACES.find(ns => ns.name === namespace)?.ttl;

  let ttlPart = '';
  if (ttl) {
    ttlPart = ` --expiration-ttl=${ttl}`;
  }

  // Escape value for shell
  const escapedValue = value.replace(/'/g, "'\"'\"'");

  const result = execCommand(
    `wrangler kv:key put --binding=${namespace} "${key}" '${escapedValue}'${ttlPart}`,
    { silent: true }
  );

  return result.success;
}

async function seedNamespace(nsConfig: KVNamespaceConfig, options: KVSetupOptions): Promise<boolean> {
  log(`Seeding namespace: ${nsConfig.name}`, 'blue');

  if (!nsConfig.seedData || Object.keys(nsConfig.seedData).length === 0) {
    log(`  No seed data configured`, 'yellow');
    return true;
  }

  if (options.dryRun) {
    log(`  [DRY RUN] Would seed: ${nsConfig.name}`, 'yellow');
    return true;
  }

  let successCount = 0;
  let failCount = 0;

  for (const [key, value] of Object.entries(nsConfig.seedData)) {
    const success = await putKeyValue(nsConfig.name, key, value, options);
    if (success) {
      log(`  ✓ Set: ${key}`, 'green');
      successCount++;
    } else {
      log(`  ✗ Failed: ${key}`, 'red');
      failCount++;
    }
  }

  log(`  Seeded ${successCount} keys`, successCount === successCount + failCount ? 'green' : 'yellow');

  return failCount === 0;
}

async function seedAllNamespaces(options: KVSetupOptions): Promise<void> {
  logSection('Seeding KV Namespaces');

  let namespaces = KV_NAMESPACES.filter(ns => ns.seedData && Object.keys(ns.seedData).length > 0);

  if (options.namespace) {
    const filtered = namespaces.filter(ns => ns.name === options.namespace);
    if (filtered.length === 0) {
      log(`Namespace not found or has no seed data: ${options.namespace}`, 'red');
      return;
    }
    namespaces = filtered;
  }

  for (const ns of namespaces) {
    await seedNamespace(ns, options);
  }
}

// ============================================================================
// Clear Namespace
// ============================================================================

async function clearNamespace(namespace: string, options: KVSetupOptions): Promise<boolean> {
  log(`Clearing namespace: ${namespace}`, 'yellow');

  if (!options.force) {
    log(`  Use --force to confirm`, 'yellow');
    return false;
  }

  if (options.dryRun) {
    log(`  [DRY RUN] Would clear: ${namespace}`, 'yellow');
    return true;
  }

  // List all keys first
  const listResult = execCommand(
    `wrangler kv:key list --binding=${namespace}`,
    { silent: true }
  );

  if (!listResult.success) {
    log(`  Failed to list keys`, 'red');
    return false;
  }

  let keys: string[] = [];
  try {
    const data = JSON.parse(listResult.stdout);
    keys = data.map((k: any) => k.name);
  } catch {
    log(`  No keys to delete`, 'yellow');
    return true;
  }

  if (keys.length === 0) {
    log(`  No keys to delete`, 'yellow');
    return true;
  }

  log(`  Deleting ${keys.length} keys...`, 'dim');

  let deletedCount = 0;
  for (const key of keys) {
    const result = execCommand(
      `wrangler kv:key delete --binding=${namespace} "${key}"`,
      { silent: true }
    );
    if (result.success) {
      deletedCount++;
    }
  }

  log(`  ✓ Deleted ${deletedCount} keys`, 'green');
  return true;
}

async function clearAllNamespaces(options: KVSetupOptions): Promise<void> {
  logSection('Clearing KV Namespaces');

  if (!options.force) {
    log('--force is required to clear namespaces', 'red');
    return;
  }

  let namespaces = KV_NAMESPACES;

  if (options.namespace) {
    const filtered = namespaces.filter(ns => ns.name === options.namespace);
    if (filtered.length === 0) {
      log(`Namespace not found: ${options.namespace}`, 'red');
      return;
    }
    namespaces = filtered;
  }

  for (const ns of namespaces) {
    await clearNamespace(ns.name, options);
  }
}

// ============================================================================
// Export Namespace
// ============================================================================

async function exportNamespace(namespace: string, options: KVSetupOptions): Promise<boolean> {
  log(`Exporting namespace: ${namespace}`, 'blue');

  const outputFile = options.output || join(process.cwd(), '.backups', 'kv', `${namespace}.json`);

  if (options.dryRun) {
    log(`  [DRY RUN] Would export: ${namespace}`, 'yellow');
    return true;
  }

  // Create backup directory
  const backupDir = join(process.cwd(), '.backups', 'kv');
  if (!existsSync(backupDir)) {
    mkdirSync(backupDir, { recursive: true });
  }

  // List all keys
  const listResult = execCommand(
    `wrangler kv:key list --binding=${namespace}`,
    { silent: true }
  );

  if (!listResult.success) {
    log(`  Failed to list keys`, 'red');
    return false;
  }

  let keys: string[] = [];
  try {
    const data = JSON.parse(listResult.stdout);
    keys = data.map((k: any) => k.name);
  } catch {
    log(`  No keys to export`, 'yellow');
    return true;
  }

  if (keys.length === 0) {
    log(`  No keys to export`, 'yellow');
    return true;
  }

  log(`  Exporting ${keys.length} keys...`, 'dim');

  const exportData: Record<string, string> = {};
  let successCount = 0;

  for (const key of keys) {
    const getResult = execCommand(
      `wrangler kv:key get --binding=${namespace} "${key}"`,
      { silent: true }
    );

    if (getResult.success) {
      exportData[key] = getResult.stdout.trim();
      successCount++;
    }
  }

  // Write to file
  writeFileSync(outputFile, JSON.stringify(exportData, null, 2));

  log(`  ✓ Exported ${successCount} keys to ${outputFile}`, 'green');
  return true;
}

async function exportAllNamespaces(options: KVSetupOptions): Promise<void> {
  logSection('Exporting KV Namespaces');

  let namespaces = KV_NAMESPACES;

  if (options.namespace) {
    const filtered = namespaces.filter(ns => ns.name === options.namespace);
    if (filtered.length === 0) {
      log(`Namespace not found: ${options.namespace}`, 'red');
      return;
    }
    namespaces = filtered;
  }

  for (const ns of namespaces) {
    await exportNamespace(ns.name, options);
  }
}

// ============================================================================
// Import Namespace
// ============================================================================

async function importNamespace(namespace: string, options: KVSetupOptions): Promise<boolean> {
  log(`Importing to namespace: ${namespace}`, 'blue');

  const inputFile = options.input || join(process.cwd(), '.backups', 'kv', `${namespace}.json`);

  if (!existsSync(inputFile)) {
    log(`  Input file not found: ${inputFile}`, 'red');
    return false;
  }

  if (options.dryRun) {
    log(`  [DRY RUN] Would import to: ${namespace}`, 'yellow');
    return true;
  }

  let importData: Record<string, string>;
  try {
    importData = JSON.parse(readFileSync(inputFile, 'utf-8'));
  } catch {
    log(`  Failed to parse input file`, 'red');
    return false;
  }

  const keys = Object.keys(importData);
  log(`  Importing ${keys.length} keys...`, 'dim');

  let successCount = 0;
  let failCount = 0;

  for (const [key, value] of Object.entries(importData)) {
    const success = await putKeyValue(namespace, key, value, options);
    if (success) {
      successCount++;
    } else {
      failCount++;
      if (options.verbose) {
        log(`  ✗ Failed: ${key}`, 'red');
      }
    }
  }

  log(`  ✓ Imported ${successCount} keys`, successCount === keys.length ? 'green' : 'yellow');
  if (failCount > 0) {
    log(`  ✗ Failed: ${failCount} keys`, 'red');
  }

  return failCount === 0;
}

async function importAllNamespaces(options: KVSetupOptions): Promise<void> {
  logSection('Importing to KV Namespaces');

  let namespaces = KV_NAMESPACES;

  if (options.namespace) {
    const filtered = namespaces.filter(ns => ns.name === options.namespace);
    if (filtered.length === 0) {
      log(`Namespace not found: ${options.namespace}`, 'red');
      return;
    }
    namespaces = filtered;
  }

  for (const ns of namespaces) {
    await importNamespace(ns.name, options);
  }
}

// ============================================================================
// Main Command Router
// ============================================================================

async function main(): Promise<void> {
  const { command, options } = parseArgs();

  switch (command) {
    case 'create':
      await createAllNamespaces(options);
      break;
    case 'seed':
      await seedAllNamespaces(options);
      break;
    case 'list':
      await listNamespaces(options);
      break;
    case 'clear':
      await clearAllNamespaces(options);
      break;
    case 'export':
      await exportAllNamespaces(options);
      break;
    case 'import':
      await importAllNamespaces(options);
      break;
  }
}

// Run
main().catch((error) => {
  console.error('Error:', error.message);
  process.exit(1);
});
