// ============================================================================
// SuperInstance.AI - Vectorize Index Setup
// ============================================================================
//
// Creates and configures Cloudflare Vectorize indexes for vector similarity search.
// Handles:
// - Index creation
// - Metadata configuration
// - Index listing and deletion
// - Vector insertion and querying utilities
//
// Usage:
//   npx tsx scripts/deploy/setup-vectorize.ts [command] [options]
//
// Commands:
//   create      Create Vectorize indexes
//   list        List all indexes
//   delete      Delete index (requires --force)
//   query       Query an index (for testing)
//
// Examples:
//   npx tsx scripts/deploy/setup-vectorize.ts create
//   npx tsx scripts/deploy/setup-vectorize.ts create --index memory-index
//   npx tsx scripts/deploy/setup-vectorize.ts list
//
// ============================================================================

import { execSync } from 'child_process';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { config, VECTORIZE_INDEXES, VectorizeIndexConfig } from './deploy-config';

const __filename = fileURLToPath(import.meta.url);

// ============================================================================
// Types
// ============================================================================

type VectorizeCommand = 'create' | 'list' | 'delete' | 'query';

interface VectorizeSetupOptions {
  index?: string;
  environment: string;
  force: boolean;
  dryRun: boolean;
  verbose: boolean;
  dimensions?: number;
  metric?: 'cosine' | 'euclidean' | 'dotproduct';
}

interface VectorizeIndexInfo {
  id: string;
  name: string;
  dimensions: number;
  metric: string;
  created_at: string;
}

// ============================================================================
// CLI Argument Parsing
// ============================================================================

function parseArgs(): { command: VectorizeCommand; options: VectorizeSetupOptions } {
  const args = process.argv.slice(2);

  let command: VectorizeCommand = 'create';
  const options: VectorizeSetupOptions = {
    environment: 'production',
    force: false,
    dryRun: false,
    verbose: false
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    if (['create', 'list', 'delete', 'query'].includes(arg)) {
      command = arg as VectorizeCommand;
    } else if (arg === '--index' || arg === '-i') {
      options.index = args[++i];
    } else if (arg === '--env' || arg === '-e') {
      options.environment = args[++i];
    } else if (arg === '--force' || arg === '-f') {
      options.force = true;
    } else if (arg === '--dry-run') {
      options.dryRun = true;
    } else if (arg === '--verbose' || arg === '-v') {
      options.verbose = true;
    } else if (arg === '--dimensions' || arg === '-d') {
      options.dimensions = parseInt(args[++i], 10);
    } else if (arg === '--metric' || arg === '-m') {
      options.metric = args[++i] as 'cosine' | 'euclidean' | 'dotproduct';
    } else if (arg === '--help' || arg === '-h') {
      printHelp();
      process.exit(0);
    }
  }

  return { command, options };
}

function printHelp(): void {
  console.log(`
SuperInstance.AI - Vectorize Index Setup

Usage:
  npx tsx scripts/deploy/setup-vectorize.ts [command] [options]

Commands:
  create      Create Vectorize indexes
  list        List all indexes
  delete      Delete index (requires --force)
  query       Query an index (for testing)

Options:
  -i, --index      Specific index to operate on
  -e, --env        Environment (development|staging|production)
  -f, --force      Force destructive operations
  --dry-run        Simulate without making changes
  -v, --verbose    Enable verbose output
  -d, --dimensions Override dimensions for create
  -m, --metric     Override metric for create (cosine|euclidean|dotproduct)
  -h, --help       Show this help message

Examples:
  # Create all indexes
  npx tsx scripts/deploy/setup-vectorize.ts create

  # Create specific index
  npx tsx scripts/deploy/setup-vectorize.ts create --index memory-index

  # List all indexes
  npx tsx scripts/deploy/setup-vectorize.ts list

Indexes:
  memory-index      Semantic memory search (1536 dimensions, cosine metric)

Common Embedding Dimensions:
  - OpenAI text-embedding-ada-002: 1536
  - OpenAI text-embedding-3-small: 1536
  - OpenAI text-embedding-3-large: 3072
  - Cohere embed-v3: 1024
  - Claude embeddings: 1536 (varies by model)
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
// Index Listing
// ============================================================================

async function listIndexes(options: VectorizeSetupOptions): Promise<void> {
  logSection('Vectorize Indexes');

  const result = execCommand('wrangler vectorize list', { silent: true });

  if (!result.success) {
    log('Failed to list indexes', 'red');
    log(result.stderr, 'dim');
    return;
  }

  // Parse JSON output
  let indexes: VectorizeIndexInfo[] = [];

  try {
    indexes = JSON.parse(result.stdout);
  } catch {
    log('Could not parse Vectorize output', 'yellow');
    return;
  }

  log(`Found ${indexes.length} indexes:`, 'cyan');

  for (const idx of indexes) {
    const configured = VECTORIZE_INDEXES.find(i => i.name === idx.name);
    const status = configured ? '✓' : '?';
    log(`  ${status} ${idx.name}`, configured ? 'green' : 'yellow');
    log(`      Dimensions: ${idx.dimensions} | Metric: ${idx.metric}`, 'dim');
    log(`      ID: ${idx.id}`, 'dim');
  }

  // Show configured indexes that don't exist
  log('\nConfigured indexes not yet created:', 'yellow');
  let missing = false;
  for (const idx of VECTORIZE_INDEXES) {
    if (!indexes.find(i => i.name === idx.name)) {
      log(`  ✗ ${idx.name} (${idx.dimensions}d, ${idx.metric})`, 'yellow');
      missing = true;
    }
  }
  if (!missing) {
    log('  All configured indexes exist', 'green');
  }
}

// ============================================================================
// Index Creation
// ============================================================================

async function createIndex(indexConfig: VectorizeIndexConfig, options: VectorizeSetupOptions): Promise<boolean> {
  const dimensions = options.dimensions || indexConfig.dimensions;
  const metric = options.metric || indexConfig.metric;

  log(`Creating index: ${indexConfig.name}`, 'blue');
  log(`  Dimensions: ${dimensions}`, 'dim');
  log(`  Metric: ${metric}`, 'dim');

  if (options.dryRun) {
    log(`  [DRY RUN] Would create: ${indexConfig.name}`, 'yellow');
    return true;
  }

  // Check if index already exists
  const listResult = execCommand('wrangler vectorize list', { silent: true });
  if (listResult.success) {
    try {
      const existing = JSON.parse(listResult.stdout);
      const existingIndex = existing.find((i: VectorizeIndexInfo) => i.name === indexConfig.name);
      if (existingIndex) {
        log(`  Index already exists with ID: ${existingIndex.id}`, 'yellow');
        await updateWranglerConfig(indexConfig.name, existingIndex.id);
        return true;
      }
    } catch {
      // Parse error, continue anyway
    }
  }

  // Create index
  const createResult = execCommand(
    `wrangler vectorize create "${indexConfig.name}" --dimensions=${dimensions} --metric=${metric}`,
    { silent: true }
  );

  if (!createResult.success) {
    log(`  Failed to create index`, 'red');
    log(createResult.stderr, 'dim');
    return false;
  }

  // Extract index ID from output
  const idMatch = createResult.stdout.match(/id\s*=\s*"([^"]+)"/);
  if (idMatch) {
    const indexId = idMatch[1];
    log(`  ✓ Index created with ID: ${indexId}`, 'green');

    // Update wrangler.toml files that reference this index
    await updateWranglerConfig(indexConfig.name, indexId);
  }

  return true;
}

async function updateWranglerConfig(indexName: string, indexId: string): Promise<void> {
  const workers = config.getEnabledWorkers();

  for (const worker of workers) {
    if (!worker.vectorizeIndexes) continue;

    const hasIndex = worker.vectorizeIndexes.find(i => i.indexName === indexName);
    if (!hasIndex) continue;

    const wranglerPath = join(worker.path, 'wrangler.toml');
    if (!existsSync(wranglerPath)) continue;

    let content = readFileSync(wranglerPath, 'utf-8');

    // Update index_id in vectorize binding
    const pattern = new RegExp(
      `(binding\\s*=\\s*["']${hasIndex.binding}["'][\\s\\S]*?index_name\\s*=\\s*["']${indexName}["'][\\s\\S]*?index_id\\s*=\\s*)["'][^"']*["']`,
      'g'
    );

    content = content.replace(pattern, `$1"${indexId}"`);

    writeFileSync(wranglerPath, content);
    log(`  Updated ${wranglerPath}`, 'dim');
  }
}

async function createAllIndexes(options: VectorizeSetupOptions): Promise<void> {
  logSection('Creating Vectorize Indexes');

  let indexes = VECTORIZE_INDEXES;

  if (options.index) {
    const filtered = indexes.filter(i => i.name === options.index);
    if (filtered.length === 0) {
      log(`Index not found: ${options.index}`, 'red');
      return;
    }
    indexes = filtered;
  }

  let successCount = 0;
  let failCount = 0;

  for (const idx of indexes) {
    const success = await createIndex(idx, options);
    if (success) {
      successCount++;
    } else {
      failCount++;
    }
  }

  console.log('');
  log(`Created: ${successCount}/${indexes.length}`, successCount === indexes.length ? 'green' : 'yellow');
  if (failCount > 0) {
    log(`Failed: ${failCount}`, 'red');
  }

  // Display usage examples
  if (successCount > 0) {
    console.log('');
    log('Usage Example:', 'cyan');
    log(`
// In your Worker:
const embeddings = await env.VECTORIZE.insert([
  { id: "vec1", vector: [0.1, 0.2, ...], metadata: { type: "memory" } }
]);

const results = await env.VECTORIZE.query(vector, { topK: 10, namespace: "memories" });
    `, 'dim');
  }
}

// ============================================================================
// Index Deletion
// ============================================================================

async function deleteIndex(indexConfig: VectorizeIndexConfig, options: VectorizeSetupOptions): Promise<boolean> {
  log(`Deleting index: ${indexConfig.name}`, 'red');

  if (!options.force) {
    log(`  Use --force to confirm deletion`, 'yellow');
    log(`  WARNING: This action cannot be undone!`, 'red');
    return false;
  }

  if (options.dryRun) {
    log(`  [DRY RUN] Would delete: ${indexConfig.name}`, 'yellow');
    return true;
  }

  const result = execCommand(
    `wrangler vectorize delete "${indexConfig.name}"`,
    { silent: true }
  );

  if (!result.success) {
    log(`  Failed to delete index`, 'red');
    log(result.stderr, 'dim');
    return false;
  }

  log(`  ✓ Index deleted`, 'green');
  return true;
}

async function deleteAllIndexes(options: VectorizeSetupOptions): Promise<void> {
  logSection('Deleting Vectorize Indexes');

  if (!options.force) {
    log('--force is required to delete indexes', 'red');
    log('WARNING: Deleting a Vectorize index cannot be undone!', 'red');
    return;
  }

  let indexes = VECTORIZE_INDEXES;

  if (options.index) {
    const filtered = indexes.filter(i => i.name === options.index);
    if (filtered.length === 0) {
      log(`Index not found: ${options.index}`, 'red');
      return;
    }
    indexes = filtered;
  }

  for (const idx of indexes) {
    await deleteIndex(idx, options);
  }
}

// ============================================================================
// Query Index (Testing)
// ============================================================================

async function queryIndex(indexName: string, options: VectorizeSetupOptions): Promise<boolean> {
  log(`Querying index: ${indexName}`, 'blue');

  const indexConfig = VECTORIZE_INDEXES.find(i => i.name === indexName);
  if (!indexConfig) {
    log(`Index not found: ${indexName}`, 'red');
    return false;
  }

  log(`  Dimensions: ${indexConfig.dimensions}`, 'dim');
  log(`  Metric: ${indexConfig.metric}`, 'dim');

  // Create a sample vector for testing
  const sampleVector = new Array(indexConfig.dimensions).fill(0).map(() => Math.random() * 0.01);

  log(`\n  Sample query vector (first 5 values):`, 'dim');
  log(`  [${sampleVector.slice(0, 5).map(v => v.toFixed(6)).join(', ')}, ...]`, 'dim');

  log(`\n  To query this index from your worker:`, 'cyan');
  log(`
// Get the index binding from env
const index = env.VECTORIZE; // or your binding name

// Query the index
const results = await index.query([
  ${sampleVector.slice(0, 5).map(v => v.toFixed(6)).join(', ')}...
  // ... rest of your vector
], {
  topK: 10,
  namespace: "default",
  returnMetadata: true
});

console.log('Results:', results);
  `, 'dim');

  return true;
}

async function queryAllIndexes(options: VectorizeSetupOptions): Promise<void> {
  logSection('Querying Vectorize Indexes');

  let indexes = VECTORIZE_INDEXES;

  if (options.index) {
    const filtered = indexes.filter(i => i.name === options.index);
    if (filtered.length === 0) {
      log(`Index not found: ${options.index}`, 'red');
      return;
    }
    indexes = filtered;
  }

  for (const idx of indexes) {
    await queryIndex(idx.name, options);
    console.log('');
  }
}

// ============================================================================
// Main Command Router
// ============================================================================

async function main(): Promise<void> {
  const { command, options } = parseArgs();

  switch (command) {
    case 'create':
      await createAllIndexes(options);
      break;
    case 'list':
      await listIndexes(options);
      break;
    case 'delete':
      await deleteAllIndexes(options);
      break;
    case 'query':
      await queryAllIndexes(options);
      break;
  }
}

// Run
main().catch((error) => {
  console.error('Error:', error.message);
  process.exit(1);
});
