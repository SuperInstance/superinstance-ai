// ============================================================================
// SuperInstance.AI - Secret Management
// ============================================================================
//
// Automated secret management for Cloudflare Workers.
// Handles:
// - Secret creation and updates
// - Secret encryption and storage
// - Secret synchronization across environments
// - Secret validation
// - Secure secret rotation
//
// Usage:
//   npx tsx scripts/deploy/secrets.ts [command] [options]
//
// Commands:
//   list        List all secrets for a worker
//   set         Set a secret value
//   get         Get a secret value (decrypted)
//   delete      Delete a secret
//   sync        Sync secrets across environments
//   validate    Validate all required secrets are set
//   rotate      Rotate a secret value
//   export      Export encrypted secrets to file
//   import      Import encrypted secrets from file
//
// Examples:
//   npx tsx scripts/deploy/secrets.ts list --worker session-worker
//   npx tsx scripts/deploy/secrets.ts set --worker session-worker --secret JWT_SECRET
//   npx tsx scripts/deploy/secrets.ts validate
//   npx tsx scripts/deploy/secrets.ts export --output secrets.enc
//
// ============================================================================

import { execSync, spawn } from 'child_process';
import { readFileSync, writeFileSync, existsSync, mkdirSync, createReadStream } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { config, WorkerConfig, Environment } from './deploy-config';
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'crypto';
import { createInterface } from 'readline';
import { promisify } from 'util';

const __filename = fileURLToPath(import.meta.url);

// ============================================================================
// Types
// ============================================================================

type SecretsCommand = 'list' | 'set' | 'get' | 'delete' | 'sync' | 'validate' | 'rotate' | 'export' | 'import';

interface SecretsOptions {
  worker?: string;
  secret?: string;
  environment: Environment;
  value?: string;
  file?: string;
  output?: string;
  input?: string;
  force: boolean;
  dryRun: boolean;
  verbose: boolean;
  encryptionKey?: string;
}

interface SecretEntry {
  worker: string;
  name: string;
  environment: Environment;
  encrypted: boolean;
  value?: string;
  createdAt: number;
  updatedAt: number;
}

interface SecretValidationResult {
  worker: string;
  secret: string;
  isSet: boolean;
  isValid: boolean;
  message?: string;
}

// ============================================================================
// CLI Argument Parsing
// ============================================================================

function parseArgs(): { command: SecretsCommand; options: SecretsOptions } {
  const args = process.argv.slice(2);

  let command: SecretsCommand = 'list';
  const options: SecretsOptions = {
    environment: 'production',
    force: false,
    dryRun: false,
    verbose: false
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    if (['list', 'set', 'get', 'delete', 'sync', 'validate', 'rotate', 'export', 'import'].includes(arg)) {
      command = arg as SecretsCommand;
    } else if (arg === '--worker' || arg === '-w') {
      options.worker = args[++i];
    } else if (arg === '--secret' || arg === '-s') {
      options.secret = args[++i];
    } else if (arg === '--environment' || arg === '-e') {
      options.environment = args[++i] as Environment;
    } else if (arg === '--value' || arg === '-v') {
      options.value = args[++i];
    } else if (arg === '--file' || arg === '-f') {
      options.file = args[++i];
    } else if (arg === '--output' || arg === '-o') {
      options.output = args[++i];
    } else if (arg === '--input' || arg === '-i') {
      options.input = args[++i];
    } else if (arg === '--force') {
      options.force = true;
    } else if (arg === '--dry-run') {
      options.dryRun = true;
    } else if (arg === '--verbose') {
      options.verbose = true;
    } else if (arg === '--key') {
      options.encryptionKey = args[++i];
    } else if (arg === '--help' || arg === '-h') {
      printHelp();
      process.exit(0);
    }
  }

  return { command, options };
}

function printHelp(): void {
  console.log(`
SuperInstance.AI - Secret Management

Usage:
  npx tsx scripts/deploy/secrets.ts [command] [options]

Commands:
  list        List all secrets for a worker
  set         Set a secret value
  get         Get a secret value (decrypted)
  delete      Delete a secret
  sync        Sync secrets across environments
  validate    Validate all required secrets are set
  rotate      Rotate a secret value
  export      Export encrypted secrets to file
  import      Import encrypted secrets from file

Options:
  -w, --worker     Target worker
  -s, --secret     Secret name
  -e, --environment Target environment (development|staging|production)
  -v, --value      Secret value (use with --set)
  -f, --file       Secrets file
  -o, --output     Output file for export
  -i, --input      Input file for import
  --key            Encryption key (uses SUPERINSTANCE_ENCRYPTION_KEY env var by default)
  --force          Force operation without confirmation
  --dry-run        Simulate without making changes
  --verbose        Enable verbose output
  -h, --help       Show this help message

Examples:
  # List secrets for a worker
  npx tsx scripts/deploy/secrets.ts list --worker session-worker

  # Set a secret interactively
  npx tsx scripts/deploy/secrets.ts set --worker session-worker --secret JWT_SECRET

  # Set a secret with value (not recommended for production)
  npx tsx scripts/deploy/secrets.ts set --worker session-worker --secret API_KEY --value "your-key"

  # Validate all secrets are set
  npx tsx scripts/deploy/secrets.ts validate

  # Export secrets to encrypted file
  npx tsx scripts/deploy/secrets.ts export --output secrets.enc

  # Import secrets from encrypted file
  npx tsx scripts/deploy/secrets.ts import --input secrets.enc

Security Notes:
  - All secrets are encrypted at rest
  - Encryption key should be set via SUPERINSTANCE_ENCRYPTION_KEY environment variable
  - Never commit secrets to version control
  - Use different secrets for different environments
  - Rotate secrets regularly using the rotate command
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
// Encryption Utilities
// ============================================================================

function getEncryptionKey(): Buffer {
  // Try environment variable first
  const envKey = process.env.SUPERINSTANCE_ENCRYPTION_KEY || process.env.ENCRYPTION_KEY;
  if (envKey) {
    return scryptSync(envKey, 'salt', 32);
  }

  // Try provided key
  const configPath = join(process.cwd(), '.secrets', '.key');
  if (existsSync(configPath)) {
    const key = readFileSync(configPath, 'utf-8').trim();
    return scryptSync(key, 'salt', 32);
  }

  // Generate and save new key
  const newKey = randomBytes(32).toString('hex');
  const secretsDir = join(process.cwd(), '.secrets');
  mkdirSync(secretsDir, { recursive: true });
  writeFileSync(configPath, newKey, { mode: 0o600 });
  log(`Generated new encryption key: ${configPath}`, 'yellow');
  log(`Store this key securely! It is required to decrypt secrets.`, 'red');

  return scryptSync(newKey, 'salt', 32);
}

function encryptValue(value: string, key?: Buffer): string {
  const encKey = key || getEncryptionKey();
  const iv = randomBytes(16);
  const cipher = createCipheriv('aes-256-gcm', encKey, iv);

  let encrypted = cipher.update(value, 'utf8', 'hex');
  encrypted += cipher.final('hex');

  const authTag = cipher.getAuthTag();

  // Return format: iv:authTag:encrypted
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`;
}

function decryptValue(encrypted: string, key?: Buffer): string {
  const encKey = key || getEncryptionKey();

  const parts = encrypted.split(':');
  if (parts.length !== 3) {
    throw new Error('Invalid encrypted value format');
  }

  const iv = Buffer.from(parts[0], 'hex');
  const authTag = Buffer.from(parts[1], 'hex');
  const encryptedData = parts[2];

  const decipher = createDecipheriv('aes-256-gcm', encKey, iv);
  decipher.setAuthTag(authTag);

  let decrypted = decipher.update(encryptedData, 'hex', 'utf8');
  decrypted += decipher.final('utf8');

  return decrypted;
}

// ============================================================================
// Command Execution
// ============================================================================

function execCommand(
  command: string,
  options: { cwd?: string; silent?: boolean; input?: string } = {}
): { success: boolean; stdout: string; stderr: string } {
  const { cwd, silent = false, input } = options;

  if (!silent) {
    log(`Executing: ${command}`, 'dim');
  }

  try {
    const stdout = execSync(command, {
      cwd,
      encoding: 'utf-8',
      stdio: silent ? 'pipe' : 'inherit',
      input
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
// User Input
// ============================================================================

async function promptForValue(prompt: string, hidden = false): Promise<string> {
  const rl = createInterface({
    input: process.stdin,
    output: process.stdout
  });

  return new Promise((resolve) => {
    rl.question(prompt, (answer) => {
      rl.close();
      resolve(answer);
    });

    if (hidden) {
      // For hidden input, we'd need a different approach
      // Node.js doesn't support hidden input natively
      // Consider using the 'readline' module with proper configuration
    }
  });
}

// ============================================================================
// List Secrets
// ============================================================================

async function listSecrets(workerName: string, options: SecretsOptions): Promise<void> {
  logSection(`Secrets for ${workerName}`);

  const worker = config.getWorker(workerName);
  if (!worker) {
    log(`Worker not found: ${workerName}`, 'red');
    return;
  }

  if (!worker.secrets || worker.secrets.length === 0) {
    log('No secrets configured for this worker', 'yellow');
    return;
  }

  log(`Required secrets: ${worker.secrets.length}`, 'cyan');

  // List secrets from wrangler
  const wranglerCmd = `wrangler secret list --config wrangler.${options.environment}.toml`;
  const result = execCommand(wranglerCmd, {
    cwd: worker.path,
    silent: true
  });

  if (result.success) {
    try {
      const secrets = JSON.parse(result.stdout);
      if (Array.isArray(secrets)) {
        log('Secrets currently set:', 'dim');
        for (const secret of secrets) {
          const name = secret.name || secret.key;
          const isRequired = worker.secrets?.includes(name);
          log(`  ${isRequired ? '✓' : ' '} ${name}`, isRequired ? 'green' : 'dim');
        }
      }
    } catch {
      log('Could not parse secret list', 'yellow');
    }
  }

  // Check for missing secrets
  log('\nSecrets status:', 'cyan');
  for (const secretName of worker.secrets) {
    const isSet = result.stdout.includes(secretName);
    const status = isSet ? '✓ Set' : '✗ Missing';
    const color = isSet ? 'green' : 'red';
    log(`  ${status}: ${secretName}`, color);
  }
}

// ============================================================================
// Set Secret
// ============================================================================

async function setSecret(workerName: string, secretName: string, options: SecretsOptions): Promise<boolean> {
  logSection(`Setting Secret: ${workerName}/${secretName}`);

  const worker = config.getWorker(workerName);
  if (!worker) {
    log(`Worker not found: ${workerName}`, 'red');
    return false;
  }

  let value = options.value;

  if (!value) {
    value = await promptForValue(`Enter value for ${secretName}: `, true);
  }

  if (!value) {
    log('No value provided', 'red');
    return false;
  }

  if (options.dryRun) {
    log(`[DRY RUN] Would set secret: ${secretName}`, 'yellow');
    log(`  Value: ${'*'.repeat(value.length)}`, 'dim');
    return true;
  }

  // Set secret using wrangler
  const wranglerCmd = `wrangler secret put ${secretName} --config wrangler.${options.environment}.toml`;
  const result = execCommand(wranglerCmd, {
    cwd: worker.path,
    silent: false,
    input: value
  });

  if (result.success) {
    log(`✓ Secret set successfully`, 'green');

    // Store encrypted copy locally for backup
    await storeSecretBackup(workerName, secretName, value, options);
    return true;
  } else {
    log(`✗ Failed to set secret`, 'red');
    return false;
  }
}

async function storeSecretBackup(
  workerName: string,
  secretName: string,
  value: string,
  options: SecretsOptions
): Promise<void> {
  const secretsDir = join(process.cwd(), '.secrets', options.environment);
  mkdirSync(secretsDir, { recursive: true });

  const secretFile = join(secretsDir, `${workerName}.json`);

  let secrets: Record<string, { name: string; value: string; updatedAt: number }> = {};

  if (existsSync(secretFile)) {
    secrets = JSON.parse(readFileSync(secretFile, 'utf-8'));
  }

  secrets[secretName] = {
    name: secretName,
    value: encryptValue(value),
    updatedAt: Date.now()
  };

  writeFileSync(secretFile, JSON.stringify(secrets, null, 2), { mode: 0o600 });
  log(`  Backup stored: ${secretFile}`, 'dim');
}

// ============================================================================
// Get Secret
// ============================================================================

async function getSecret(workerName: string, secretName: string, options: SecretsOptions): Promise<void> {
  logSection(`Getting Secret: ${workerName}/${secretName}`);

  const worker = config.getWorker(workerName);
  if (!worker) {
    log(`Worker not found: ${workerName}`, 'red');
    return;
  }

  // Try to get from backup first
  const secretsDir = join(process.cwd(), '.secrets', options.environment);
  const secretFile = join(secretsDir, `${workerName}.json`);

  if (existsSync(secretFile)) {
    const secrets = JSON.parse(readFileSync(secretFile, 'utf-8'));
    if (secrets[secretName]) {
      try {
        const decrypted = decryptValue(secrets[secretName].value);
        log(`Decrypted value: ${decrypted}`, 'green');
        log(`(Last updated: ${new Date(secrets[secretName].updatedAt).toISOString()})`, 'dim');
        return;
      } catch {
        log('Failed to decrypt backup value', 'yellow');
      }
    }
  }

  log('Secret not found in local backup', 'yellow');
  log('Note: Cloudflare does not allow retrieving secret values after they are set', 'yellow');
  log('Use the backup file or set the secret again', 'dim');
}

// ============================================================================
// Delete Secret
// ============================================================================

async function deleteSecret(workerName: string, secretName: string, options: SecretsOptions): Promise<boolean> {
  logSection(`Deleting Secret: ${workerName}/${secretName}`);

  const worker = config.getWorker(workerName);
  if (!worker) {
    log(`Worker not found: ${workerName}`, 'red');
    return false;
  }

  if (!options.force) {
    const confirmed = await promptForValue('Are you sure? (yes/no): ');
    if (confirmed.toLowerCase() !== 'yes') {
      log('Deletion cancelled', 'yellow');
      return false;
    }
  }

  if (options.dryRun) {
    log(`[DRY RUN] Would delete secret: ${secretName}`, 'yellow');
    return true;
  }

  // Delete secret using wrangler
  const wranglerCmd = `wrangler secret delete ${secretName} --config wrangler.${options.environment}.toml`;
  const result = execCommand(wranglerCmd, {
    cwd: worker.path,
    silent: !options.verbose
  });

  if (result.success) {
    log(`✓ Secret deleted successfully`, 'green');
    return true;
  } else {
    log(`✗ Failed to delete secret`, 'red');
    return false;
  }
}

// ============================================================================
// Validate Secrets
// ============================================================================

async function validateSecrets(options: SecretsOptions): Promise<void> {
  logSection('Validating Secrets');

  const workers = config.getEnabledWorkers();
  const results: SecretValidationResult[] = [];

  for (const worker of workers) {
    if (!worker.secrets || worker.secrets.length === 0) {
      continue;
    }

    log(`Checking ${worker.name}...`, 'dim');

    const wranglerCmd = `wrangler secret list --config wrangler.${options.environment}.toml`;
    const result = execCommand(wranglerCmd, {
      cwd: worker.path,
      silent: true
    });

    const setSecrets = new Set<string>();
    if (result.success) {
      try {
        const secrets = JSON.parse(result.stdout);
        if (Array.isArray(secrets)) {
          for (const s of secrets) {
            setSecrets.add(s.name || s.key);
          }
        }
      } catch {
        // Parse error
      }
    }

    for (const secretName of worker.secrets) {
      const isSet = setSecrets.has(secretName);
      results.push({
        worker: worker.name,
        secret: secretName,
        isSet,
        isValid: isSet,
        message: isSet ? 'Set' : 'Missing'
      });
    }
  }

  console.log('');
  log('Validation Results:', 'cyan');

  const missing: SecretValidationResult[] = [];
  for (const result of results) {
    const icon = result.isSet ? '✓' : '✗';
    const color = result.isSet ? 'green' : 'red';
    log(`  ${icon} ${result.worker}/${result.secret}: ${result.message}`, color);

    if (!result.isSet) {
      missing.push(result);
    }
  }

  console.log('');
  if (missing.length === 0) {
    log('All required secrets are set!', 'green');
  } else {
    log(`Missing ${missing.length} secret(s)`, 'red');
    log('\nTo set missing secrets:', 'yellow');
    for (const m of missing) {
      log(`  npx tsx scripts/deploy/secrets.ts set --worker ${m.worker} --secret ${m.secret}`, 'dim');
    }
  }
}

// ============================================================================
// Export Secrets
// ============================================================================

async function exportSecrets(options: SecretsOptions): Promise<void> {
  logSection('Exporting Secrets');

  const outputFile = options.output || join(process.cwd(), '.secrets', 'backup.enc');

  if (options.dryRun) {
    log(`[DRY RUN] Would export secrets to: ${outputFile}`, 'yellow');
    return;
  }

  const workers = config.getEnabledWorkers();
  const exportData: Record<string, SecretEntry[]> = {};

  for (const worker of workers) {
    if (!worker.secrets || worker.secrets.length === 0) {
      continue;
    }

    const secretsDir = join(process.cwd(), '.secrets', options.environment);
    const secretFile = join(secretsDir, `${worker.name}.json`);

    if (!existsSync(secretFile)) {
      continue;
    }

    const secrets = JSON.parse(readFileSync(secretFile, 'utf-8'));

    exportData[worker.name] = Object.entries(secrets).map(([name, data]: [string, any]) => ({
      worker: worker.name,
      name,
      environment: options.environment,
      encrypted: true,
      value: data.value,
      createdAt: data.updatedAt,
      updatedAt: data.updatedAt
    }));
  }

  const encryptedExport = encryptValue(JSON.stringify(exportData));
  writeFileSync(outputFile, encryptedExport, { mode: 0o600 });

  log(`✓ Secrets exported to: ${outputFile}`, 'green');
  log(`  Remember to keep this file secure!`, 'yellow');
}

// ============================================================================
// Import Secrets
// ============================================================================

async function importSecrets(options: SecretsOptions): Promise<void> {
  logSection('Importing Secrets');

  const inputFile = options.input || join(process.cwd(), '.secrets', 'backup.enc');

  if (!existsSync(inputFile)) {
    log(`Input file not found: ${inputFile}`, 'red');
    return;
  }

  if (options.dryRun) {
    log(`[DRY RUN] Would import secrets from: ${inputFile}`, 'yellow');
    return;
  }

  const encrypted = readFileSync(inputFile, 'utf-8');
  const decrypted = decryptValue(encrypted);
  const exportData = JSON.parse(decrypted) as Record<string, SecretEntry[]>;

  let importCount = 0;

  for (const [workerName, secrets] of Object.entries(exportData)) {
    log(`Importing secrets for ${workerName}...`, 'dim');

    for (const secret of secrets) {
      const value = decryptValue(secret.value);
      const success = await setSecret(workerName, secret.name, {
        ...options,
        value
      });

      if (success) {
        importCount++;
      }
    }
  }

  log(`✓ Imported ${importCount} secret(s)`, 'green');
}

// ============================================================================
// Main Command Router
// ============================================================================

async function main(): Promise<void> {
  const { command, options } = parseArgs();

  config.setEnvironment(options.environment);

  switch (command) {
    case 'list':
      if (!options.worker) {
        log('--worker is required for list command', 'red');
        process.exit(1);
      }
      await listSecrets(options.worker, options);
      break;

    case 'set':
      if (!options.worker || !options.secret) {
        log('--worker and --secret are required for set command', 'red');
        process.exit(1);
      }
      await setSecret(options.worker, options.secret, options);
      break;

    case 'get':
      if (!options.worker || !options.secret) {
        log('--worker and --secret are required for get command', 'red');
        process.exit(1);
      }
      await getSecret(options.worker, options.secret, options);
      break;

    case 'delete':
      if (!options.worker || !options.secret) {
        log('--worker and --secret are required for delete command', 'red');
        process.exit(1);
      }
      await deleteSecret(options.worker, options.secret, options);
      break;

    case 'sync':
      log('Sync command not yet implemented', 'yellow');
      break;

    case 'validate':
      await validateSecrets(options);
      break;

    case 'rotate':
      if (!options.worker || !options.secret) {
        log('--worker and --secret are required for rotate command', 'red');
        process.exit(1);
      }
      await setSecret(options.worker, options.secret, options);
      break;

    case 'export':
      await exportSecrets(options);
      break;

    case 'import':
      await importSecrets(options);
      break;
  }
}

// Run
main().catch((error) => {
  console.error('Error:', error.message);
  process.exit(1);
});
