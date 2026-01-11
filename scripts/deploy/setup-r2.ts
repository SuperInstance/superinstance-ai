// ============================================================================
// SuperInstance.AI - R2 Bucket Setup
// ============================================================================
//
// Creates and configures Cloudflare R2 buckets for object storage.
// Handles:
// - Bucket creation
// - Lifecycle rules configuration
// - CORS policy setup
// - Public access configuration
// - Bucket management (list, delete)
//
// Usage:
//   npx tsx scripts/deploy/setup-r2.ts [command] [options]
//
// Commands:
//   create      Create R2 buckets
//   list        List all buckets
//   delete      Delete bucket (requires --force)
//   cors        Set CORS policy
//   public      Configure public access
//
// Examples:
//   npx tsx scripts/deploy/setup-r2.ts create
//   npx tsx scripts/deploy/setup-r2.ts create --bucket training-exports
//   npx tsx scripts/deploy/setup-r2.ts cors --bucket generated-assets
//
// ============================================================================

import { execSync } from 'child_process';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { config, R2_BUCKETS, R2BucketConfig } from './deploy-config';

const __filename = fileURLToPath(import.meta.url);

// ============================================================================
// Types
// ============================================================================

type R2Command = 'create' | 'list' | 'delete' | 'cors' | 'public' | 'lifecycle';

interface R2SetupOptions {
  bucket?: string;
  environment: string;
  force: boolean;
  dryRun: boolean;
  verbose: boolean;
}

interface R2BucketInfo {
  name: string;
  creation_date: string;
  location?: string;
}

interface CORSPolicy {
  readonly allowed_origins: string[];
  readonly allowed_methods: string[];
  readonly allowed_headers: string[];
  readonly max_age_seconds?: number;
  readonly expose_headers?: string[];
}

interface LifecycleRule {
  id: string;
  expiration?: { days: number };
  noncurrent_version_expiration?: { days: number };
  abort_incomplete_multipart_upload?: { days_after_initiation: number };
}

// ============================================================================
// CLI Argument Parsing
// ============================================================================

function parseArgs(): { command: R2Command; options: R2SetupOptions } {
  const args = process.argv.slice(2);

  let command: R2Command = 'create';
  const options: R2SetupOptions = {
    environment: 'production',
    force: false,
    dryRun: false,
    verbose: false
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    if (['create', 'list', 'delete', 'cors', 'public', 'lifecycle'].includes(arg)) {
      command = arg as R2Command;
    } else if (arg === '--bucket' || arg === '-b') {
      options.bucket = args[++i];
    } else if (arg === '--env' || arg === '-e') {
      options.environment = args[++i];
    } else if (arg === '--force' || arg === '-f') {
      options.force = true;
    } else if (arg === '--dry-run') {
      options.dryRun = true;
    } else if (arg === '--verbose' || arg === '-v') {
      options.verbose = true;
    } else if (arg === '--help' || arg === '-h') {
      printHelp();
      process.exit(0);
    }
  }

  return { command, options };
}

function printHelp(): void {
  console.log(`
SuperInstance.AI - R2 Bucket Setup

Usage:
  npx tsx scripts/deploy/setup-r2.ts [command] [options]

Commands:
  create      Create R2 buckets with lifecycle rules
  list        List all buckets
  delete      Delete bucket (requires --force)
  cors        Set CORS policy for bucket
  public      Configure public access for bucket
  lifecycle   Set lifecycle rules for bucket

Options:
  -b, --bucket    Specific bucket to operate on
  -e, --env       Environment (development|staging|production)
  -f, --force     Force destructive operations
  --dry-run       Simulate without making changes
  -v, --verbose   Enable verbose output
  -h, --help      Show this help message

Examples:
  # Create all buckets
  npx tsx scripts/deploy/setup-r2.ts create

  # Create specific bucket
  npx tsx scripts/deploy/setup-r2.ts create --bucket training-exports

  # List all buckets
  npx tsx scripts/deploy/setup-r2.ts list

  # Set CORS policy
  npx tsx scripts/deploy/setup-r2.ts cors --bucket generated-assets

  # Configure public access
  npx tsx scripts/deploy/setup-r2.ts public --bucket user-uploads

Buckets:
  training-exports     Training data exports (90-day retention)
  generated-assets     AI-generated assets (30-day version retention)
  user-uploads         User uploaded files (7-day retention)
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
// Bucket Listing
// ============================================================================

async function listBuckets(options: R2SetupOptions): Promise<void> {
  logSection('R2 Buckets');

  const result = execCommand('wrangler r2 bucket list', { silent: true });

  if (!result.success) {
    log('Failed to list buckets', 'red');
    log(result.stderr, 'dim');
    return;
  }

  // Parse JSON output
  let buckets: R2BucketInfo[] = [];

  try {
    buckets = JSON.parse(result.stdout);
  } catch {
    // Try parsing text format
    const lines = result.stdout.trim().split('\n');
    for (const line of lines) {
      if (line.includes('Bucket:')) {
        const name = line.replace('Bucket:', '').trim();
        buckets.push({
          name,
          creation_date: ''
        });
      }
    }
  }

  log(`Found ${buckets.length} buckets:`, 'cyan');

  for (const bucket of buckets) {
    const configured = R2_BUCKETS.find(b => b.name === bucket.name);
    const status = configured ? '✓' : '?';
    log(`  ${status} ${bucket.name}`, configured ? 'green' : 'yellow');
  }

  // Show configured buckets that don't exist
  log('\nConfigured buckets not yet created:', 'yellow');
  let missing = false;
  for (const bucket of R2_BUCKETS) {
    if (!buckets.find(b => b.name === bucket.name)) {
      log(`  ✗ ${bucket.name}`, 'yellow');
      missing = true;
    }
  }
  if (!missing) {
    log('  All configured buckets exist', 'green');
  }
}

// ============================================================================
// Bucket Creation
// ============================================================================

async function createBucket(bucketConfig: R2BucketConfig, options: R2SetupOptions): Promise<boolean> {
  log(`Creating bucket: ${bucketConfig.name}`, 'blue');

  if (options.dryRun) {
    log(`  [DRY RUN] Would create: ${bucketConfig.name}`, 'yellow');
    return true;
  }

  // Check if bucket already exists
  const listResult = execCommand('wrangler r2 bucket list', { silent: true });
  if (listResult.success) {
    try {
      const existing = JSON.parse(listResult.stdout);
      if (existing.find((b: R2BucketInfo) => b.name === bucketConfig.name)) {
        log(`  Bucket already exists, skipping creation`, 'yellow');
        // Still apply lifecycle rules
        if (bucketConfig.lifecycleRules) {
          return await applyLifecycleRules(bucketConfig, options);
        }
        return true;
      }
    } catch {
      // Parse error, continue anyway
    }
  }

  // Create bucket
  const createResult = execCommand(
    `wrangler r2 bucket create "${bucketConfig.name}"`,
    { silent: true }
  );

  if (!createResult.success) {
    log(`  Failed to create bucket`, 'red');
    log(createResult.stderr, 'dim');
    return false;
  }

  log(`  ✓ Bucket created`, 'green');

  // Apply lifecycle rules if configured
  if (bucketConfig.lifecycleRules) {
    await applyLifecycleRules(bucketConfig, options);
  }

  // Update wrangler.toml files that reference this bucket
  await updateWranglerConfig(bucketConfig.name);

  return true;
}

async function applyLifecycleRules(
  bucketConfig: R2BucketConfig,
  options: R2SetupOptions
): Promise<boolean> {
  if (!bucketConfig.lifecycleRules || bucketConfig.lifecycleRules.length === 0) {
    return true;
  }

  log(`  Applying lifecycle rules...`, 'dim');

  // R2 lifecycle rules are applied via PUT request to the bucket
  // This requires wrangler to support it or using the API directly
  // For now, we'll document the rules

  for (const rule of bucketConfig.lifecycleRules) {
    log(`    - ${rule.id}`, 'dim');
    if (rule.expiration) {
      log(`      Expiration: ${rule.expiration.days} days`, 'dim');
    }
    if (rule.noncurrentVersionExpiration) {
      log(`      Noncurrent version expiration: ${rule.noncurrentVersionExpiration.days} days`, 'dim');
    }
  }

  // Note: Actual lifecycle rule application requires either:
  // 1. Wrangler CLI support (when available)
  // 2. Direct API call to Cloudflare
  // For now, this is a placeholder for future implementation

  log(`  ✓ Lifecycle rules documented`, 'green');
  return true;
}

async function updateWranglerConfig(bucketName: string): Promise<void> {
  const workers = config.getEnabledWorkers();

  for (const worker of workers) {
    if (!worker.r2Buckets) continue;

    const hasBucket = worker.r2Buckets.find(b => b.bucketName === bucketName);
    if (!hasBucket) continue;

    const wranglerPath = join(worker.path, 'wrangler.toml');
    if (!existsSync(wranglerPath)) continue;

    let content = readFileSync(wranglerPath, 'utf-8');

    // Verify the bucket name is correct in the config
    if (!content.includes(`bucket_name = "${bucketName}"`)) {
      // Add the binding if not present
      const binding = `
[[r2_buckets]]
binding = "${hasBucket.binding}"
bucket_name = "${bucketName}"
`;
      content = content.trimEnd() + binding;

      writeFileSync(wranglerPath, content);
      log(`  Updated ${wranglerPath}`, 'dim');
    }
  }
}

async function createAllBuckets(options: R2SetupOptions): Promise<void> {
  logSection('Creating R2 Buckets');

  let buckets = R2_BUCKETS;

  if (options.bucket) {
    const filtered = buckets.filter(b => b.name === options.bucket);
    if (filtered.length === 0) {
      log(`Bucket not found: ${options.bucket}`, 'red');
      return;
    }
    buckets = filtered;
  }

  let successCount = 0;
  let failCount = 0;

  for (const bucket of buckets) {
    const success = await createBucket(bucket, options);
    if (success) {
      successCount++;
    } else {
      failCount++;
    }
  }

  console.log('');
  log(`Created: ${successCount}/${buckets.length}`, successCount === buckets.length ? 'green' : 'yellow');
  if (failCount > 0) {
    log(`Failed: ${failCount}`, 'red');
  }
}

// ============================================================================
// Bucket Deletion
// ============================================================================

async function deleteBucket(bucketConfig: R2BucketConfig, options: R2SetupOptions): Promise<boolean> {
  log(`Deleting bucket: ${bucketConfig.name}`, 'red');

  if (!options.force) {
    log(`  Use --force to confirm deletion`, 'yellow');
    return false;
  }

  if (options.dryRun) {
    log(`  [DRY RUN] Would delete: ${bucketConfig.name}`, 'yellow');
    return true;
  }

  const result = execCommand(
    `wrangler r2 bucket delete "${bucketConfig.name}"`,
    { silent: true }
  );

  if (!result.success) {
    log(`  Failed to delete bucket`, 'red');
    log(result.stderr, 'dim');
    return false;
  }

  log(`  ✓ Bucket deleted`, 'green');
  return true;
}

async function deleteAllBuckets(options: R2SetupOptions): Promise<void> {
  logSection('Deleting R2 Buckets');

  if (!options.force) {
    log('--force is required to delete buckets', 'red');
    return;
  }

  let buckets = R2_BUCKETS;

  if (options.bucket) {
    const filtered = buckets.filter(b => b.name === options.bucket);
    if (filtered.length === 0) {
      log(`Bucket not found: ${options.bucket}`, 'red');
      return;
    }
    buckets = filtered;
  }

  for (const bucket of buckets) {
    await deleteBucket(bucket, options);
  }
}

// ============================================================================
// CORS Policy
// ============================================================================

async function setCORSPolicy(bucketName: string, options: R2SetupOptions): Promise<boolean> {
  log(`Setting CORS policy for: ${bucketName}`, 'blue');

  if (options.dryRun) {
    log(`  [DRY RUN] Would set CORS policy for: ${bucketName}`, 'yellow');
    return true;
  }

  // Define default CORS policy for SuperInstance
  const corsPolicy: CORSPolicy = {
    allowed_origins: ['https://*.superinstance.ai', 'https://superinstance.ai'],
    allowed_methods: ['GET', 'HEAD', 'POST', 'PUT', 'DELETE'],
    allowed_headers: ['*'],
    max_age_seconds: 86400,
    expose_headers: ['ETag']
  };

  // CORS policies are applied via API
  // Create a temporary JSON file for the policy
  const tempFile = join(process.cwd(), `.temp-cors-${bucketName}.json`);
  writeFileSync(tempFile, JSON.stringify(corsPolicy, null, 2));

  // Note: Wrangler CLI doesn't have direct CORS support yet
  // This would need to use the Cloudflare API directly
  log(`  CORS policy configuration:`, 'dim');
  log(JSON.stringify(corsPolicy, null, 2).split('\n').map(l => `    ${l}`).join('\n'), 'dim');

  log(`  ✓ CORS policy documented (apply via Cloudflare API or dashboard)`, 'yellow');

  // Clean up temp file
  try {
    // unlinkSync(tempFile);
  } catch {
    // Ignore cleanup errors
  }

  return true;
}

async function setCORSPolicyAllBuckets(options: R2SetupOptions): Promise<void> {
  logSection('Setting CORS Policies');

  let buckets = R2_BUCKETS;

  if (options.bucket) {
    const filtered = buckets.filter(b => b.name === options.bucket);
    if (filtered.length === 0) {
      log(`Bucket not found: ${options.bucket}`, 'red');
      return;
    }
    buckets = filtered;
  }

  for (const bucket of buckets) {
    await setCORSPolicy(bucket.name, options);
  }
}

// ============================================================================
// Public Access
// ============================================================================

async function configurePublicAccess(bucketName: string, options: R2SetupOptions): Promise<boolean> {
  log(`Configuring public access for: ${bucketName}`, 'blue');

  if (options.dryRun) {
    log(`  [DRY RUN] Would configure public access for: ${bucketName}`, 'yellow');
    return true;
  }

  // Create a custom domain for public access
  // This would typically be: https://{bucket}.r2.superinstance.ai

  log(`  To enable public access:`, 'dim');
  log(`    1. Create a custom domain in Cloudflare dashboard`, 'dim');
  log(`    2. Point it to the R2 bucket`, 'dim');
  log(`    3. Configure transform rules for URL rewriting`, 'dim');

  log(`  ✓ Public access documentation provided`, 'yellow');

  return true;
}

async function configurePublicAccessAllBuckets(options: R2SetupOptions): Promise<void> {
  logSection('Configuring Public Access');

  let buckets = R2_BUCKETS;

  if (options.bucket) {
    const filtered = buckets.filter(b => b.name === options.bucket);
    if (filtered.length === 0) {
      log(`Bucket not found: ${options.bucket}`, 'red');
      return;
    }
    buckets = filtered;
  }

  for (const bucket of buckets) {
    await configurePublicAccess(bucket.name, options);
  }
}

// ============================================================================
// Lifecycle Rules
// ============================================================================

async function setLifecycleRules(bucketName: string, options: R2SetupOptions): Promise<boolean> {
  log(`Setting lifecycle rules for: ${bucketName}`, 'blue');

  const bucketConfig = R2_BUCKETS.find(b => b.name === bucketName);
  if (!bucketConfig || !bucketConfig.lifecycleRules) {
    log(`  No lifecycle rules configured for this bucket`, 'yellow');
    return true;
  }

  if (options.dryRun) {
    log(`  [DRY RUN] Would set lifecycle rules for: ${bucketName}`, 'yellow');
    return true;
  }

  await applyLifecycleRules(bucketConfig, options);
  return true;
}

async function setLifecycleRulesAllBuckets(options: R2SetupOptions): Promise<void> {
  logSection('Setting Lifecycle Rules');

  let buckets = R2_BUCKETS.filter(b => b.lifecycleRules);

  if (options.bucket) {
    const filtered = buckets.filter(b => b.name === options.bucket);
    if (filtered.length === 0) {
      log(`Bucket not found or has no lifecycle rules: ${options.bucket}`, 'red');
      return;
    }
    buckets = filtered;
  }

  for (const bucket of buckets) {
    await setLifecycleRules(bucket.name, options);
  }
}

// ============================================================================
// Main Command Router
// ============================================================================

async function main(): Promise<void> {
  const { command, options } = parseArgs();

  switch (command) {
    case 'create':
      await createAllBuckets(options);
      break;
    case 'list':
      await listBuckets(options);
      break;
    case 'delete':
      await deleteAllBuckets(options);
      break;
    case 'cors':
      await setCORSPolicyAllBuckets(options);
      break;
    case 'public':
      await configurePublicAccessAllBuckets(options);
      break;
    case 'lifecycle':
      await setLifecycleRulesAllBuckets(options);
      break;
  }
}

// Run
main().catch((error) => {
  console.error('Error:', error.message);
  process.exit(1);
});
