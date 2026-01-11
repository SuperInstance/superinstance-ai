/**
 * SuperInstance.AI - Cloudflare Configuration Auto-Detection
 *
 * Utilities for automatically detecting Cloudflare configuration from
 * wrangler.toml files, .wrangler directory, and environment variables.
 */

// ============================================================================
// Types
// ============================================================================

export interface CloudflareConfig {
  accountId?: string;
  apiToken?: string;
  workersAiEnabled?: boolean;
  r2Buckets?: string[];
  d1Databases?: string[];
  vectorizeIndexes?: string[];
  projectName?: string;
  source?: 'wrangler-toml' | 'env-file' | 'package-json' | 'manual';
}

export interface WranglerTomlConfig {
  name?: string;
  account_id?: string;
  workers_dev?: boolean;
  main?: string;
  compatibility_date?: string;
  compatibility_flags?: string[];
  vars?: Record<string, string>;
  [key: string]: any;
}

export interface WranglerBinding {
  type: 'r2' | 'd1' | 'vectorize' | 'ai' | 'kv' | 'durable';
  id?: string;
  bucket_name?: string;
  database_name?: string;
  index_name?: string;
  preview_id?: string;
  [key: string]: any;
}

// ============================================================================
// Parsing Utilities
// ============================================================================

/**
 * Parse a wrangler.toml file content
 */
export function parseWranglerToml(content: string): WranglerTomlConfig | null {
  try {
    const config: WranglerTomlConfig = {};

    // Simple TOML parser for our specific needs
    const lines = content.split('\n');
    let currentSection = '';

    for (const line of lines) {
      const trimmed = line.trim();

      // Skip comments and empty lines
      if (trimmed.startsWith('#') || trimmed === '') {
        continue;
      }

      // Section headers
      const sectionMatch = trimmed.match(/^\[([^\]]+)\]$/);
      if (sectionMatch) {
        currentSection = sectionMatch[1];
        continue;
      }

      // Key-value pairs
      const kvMatch = trimmed.match(/^(\w+)\s*=\s*(.+)$/);
      if (kvMatch) {
        const [, key, value] = kvMatch;

        // Remove quotes from string values
        const cleanValue = value.replace(/^["']|["']$/g, '');

        if (currentSection === '' || currentSection === 'name' || currentSection === 'compatibility_date') {
          config[key] = cleanValue;
        } else {
          // Nested configuration
          if (!config[currentSection]) {
            config[currentSection] = {};
          }
          (config[currentSection] as Record<string, string>)[key] = cleanValue;
        }
      }
    }

    return config;
  } catch (error) {
    console.error('Failed to parse wrangler.toml:', error);
    return null;
  }
}

/**
 * Extract Cloudflare bindings from wrangler.toml
 */
export function extractBindings(tomlContent: string): WranglerBinding[] {
  const bindings: WranglerBinding[] = [];
  const config = parseWranglerToml(tomlContent);

  if (!config) {
    return bindings;
  }

  // Check for [[r2_buckets]]
  const r2Matches = tomlContent.matchAll(/\[\[r2_buckets\]\](.*?)($|\n\[)/gs);
  for (const match of r2Matches) {
    const bucketContent = match[1];
    const nameMatch = bucketContent.match(/bucket_name\s*=\s*"([^"]+)"/);
    const idMatch = bucketContent.match(/id\s*=\s*"([^"]+)"/);
    if (nameMatch) {
      bindings.push({
        type: 'r2',
        bucket_name: nameMatch[1],
        id: idMatch?.[1],
      });
    }
  }

  // Check for [[d1_databases]]
  const d1Matches = tomlContent.matchAll(/\[\[d1_databases\]\](.*?)($|\n\[)/gs);
  for (const match of d1Matches) {
    const dbContent = match[1];
    const nameMatch = dbContent.match(/database_name\s*=\s*"([^"]+)"/);
    const idMatch = dbContent.match(/id\s*=\s*"([^"]+)"/);
    if (nameMatch) {
      bindings.push({
        type: 'd1',
        database_name: nameMatch[1],
        id: idMatch?.[1],
      });
    }
  }

  // Check for [[vectorize]]
  const vectorizeMatches = tomlContent.matchAll(/\[\[vectorize\]\](.*?)($|\n\[)/gs);
  for (const match of vectorizeMatches) {
    const indexContent = match[1];
    const nameMatch = indexContent.match(/index_name\s*=\s*"([^"]+)"/);
    const idMatch = indexContent.match(/id\s*=\s*"([^"]+)"/);
    if (nameMatch) {
      bindings.push({
        type: 'vectorize',
        index_name: nameMatch[1],
        id: idMatch?.[1],
      });
    }
  }

  // Check for [ai] section
  if (tomlContent.includes('[ai]') || tomlContent.includes('binding = "AI"')) {
    bindings.push({
      type: 'ai',
    });
  }

  return bindings;
}

/**
 * Extract account ID from wrangler.toml
 */
export function extractAccountId(tomlContent: string): string | undefined {
  const config = parseWranglerToml(tomlContent);
  return config?.account_id;
}

/**
 * Extract project name from wrangler.toml
 */
export function extractProjectName(tomlContent: string): string | undefined {
  const config = parseWranglerToml(tomlContent);
  return config?.name;
}

// ============================================================================
// Environment Variable Detection
// ============================================================================

/**
 * Parse a .env file and extract Cloudflare-related variables
 */
export function parseEnvFile(content: string): Record<string, string> {
  const envVars: Record<string, string> = {};

  for (const line of content.split('\n')) {
    const trimmed = line.trim();

    // Skip comments and empty lines
    if (trimmed.startsWith('#') || trimmed === '') {
      continue;
    }

    // Parse KEY=VALUE
    const match = trimmed.match(/^([^=]+)=(.+)$/);
    if (match) {
      const [, key, value] = match;
      envVars[key.trim()] = value.trim().replace(/^["']|["']$/g, '');
    }
  }

  return envVars;
}

/**
 * Extract Cloudflare credentials from environment variables
 */
export function extractCloudflareFromEnv(envVars: Record<string, string>): Partial<CloudflareConfig> {
  const config: Partial<CloudflareConfig> = {};

  // Direct Cloudflare keys
  if (envVars.CLOUDFLARE_API_TOKEN) {
    config.apiToken = envVars.CLOUDFLARE_API_TOKEN;
  }
  if (envVars.CLOUDFLARE_ACCOUNT_ID) {
    config.accountId = envVars.CLOUDFLARE_ACCOUNT_ID;
  }

  // Wrangler-specific keys
  if (envVars.CLOUDFLARE_API_TOKEN && !config.apiToken) {
    config.apiToken = envVars.CLOUDFLARE_API_TOKEN;
  }
  if (envVars.CLOUDFLARE_ACCOUNT_ID && !config.accountId) {
    config.accountId = envVars.CLOUDFLARE_ACCOUNT_ID;
  }

  return config;
}

// ============================================================================
// Auto-Detection Functions
// ============================================================================

/**
 * Auto-detect Cloudflare configuration from the current project
 */
export async function autoDetectCloudflare(): Promise<CloudflareConfig> {
  const config: CloudflareConfig = {};

  try {
    // Try to read wrangler.toml
    const wranglerResponse = await fetch('/api/files/wrangler.toml');
    if (wranglerResponse.ok) {
      const tomlContent = await wranglerResponse.text();
      const bindings = extractBindings(tomlContent);

      config.accountId = extractAccountId(tomlContent);
      config.projectName = extractProjectName(tomlContent);
      config.source = 'wrangler-toml';

      // Extract bindings
      config.r2Buckets = bindings
        .filter((b) => b.type === 'r2')
        .map((b) => b.bucket_name!)
        .filter(Boolean);
      config.d1Databases = bindings
        .filter((b) => b.type === 'd1')
        .map((b) => b.database_name!)
        .filter(Boolean);
      config.vectorizeIndexes = bindings
        .filter((b) => b.type === 'vectorize')
        .map((b) => b.index_name!)
        .filter(Boolean);
      config.workersAiEnabled = bindings.some((b) => b.type === 'ai');
    }

    // Try to read .env file
    const envResponse = await fetch('/api/files/.env');
    if (envResponse.ok) {
      const envContent = await envResponse.text();
      const envVars = parseEnvFile(envContent);
      const cfConfig = extractCloudflareFromEnv(envVars);

      // Merge with existing config
      if (!config.accountId && cfConfig.accountId) {
        config.accountId = cfConfig.accountId;
      }
      if (!config.apiToken && cfConfig.apiToken) {
        config.apiToken = cfConfig.apiToken;
      }
      if (!config.source) {
        config.source = 'env-file';
      }
    }

    // Try to read .env.local
    const envLocalResponse = await fetch('/api/files/.env.local');
    if (envLocalResponse.ok) {
      const envContent = await envLocalResponse.text();
      const envVars = parseEnvFile(envContent);
      const cfConfig = extractCloudflareFromEnv(envVars);

      // Merge with existing config (local takes precedence)
      if (cfConfig.accountId) {
        config.accountId = cfConfig.accountId;
      }
      if (cfConfig.apiToken) {
        config.apiToken = cfConfig.apiToken;
      }
    }

    return config;
  } catch (error) {
    console.error('Failed to auto-detect Cloudflare config:', error);
    return config;
  }
}

/**
 * Detect if Cloudflare Workers AI is configured
 */
export async function isWorkersAIConfigured(): Promise<boolean> {
  const config = await autoDetectCloudflare();
  return !!(config.workersAiEnabled || config.apiToken);
}

/**
 * Detect if Cloudflare R2 is configured
 */
export async function isR2Configured(): Promise<boolean> {
  const config = await autoDetectCloudflare();
  return !!(config.r2Buckets && config.r2Buckets.length > 0);
}

/**
 * Detect if Cloudflare D1 is configured
 */
export async function isD1Configured(): Promise<boolean> {
  const config = await autoDetectCloudflare();
  return !!(config.d1Databases && config.d1Databases.length > 0);
}

/**
 * Detect if Cloudflare Vectorize is configured
 */
export async function isVectorizeConfigured(): Promise<boolean> {
  const config = await autoDetectCloudflare();
  return !!(config.vectorizeIndexes && config.vectorizeIndexes.length > 0);
}

// ============================================================================
// Validation Utilities
// ============================================================================

/**
 * Validate a Cloudflare Account ID format
 */
export function isValidAccountId(accountId: string): boolean {
  // Cloudflare Account IDs are 32-character hex strings
  return /^[a-f0-9]{32}$/i.test(accountId);
}

/**
 * Validate a Cloudflare API Token format (basic check)
 */
export function isValidApiToken(token: string): boolean {
  // API tokens are typically long strings
  return token.length >= 20;
}

/**
 * Generate a suggested wrangler.toml configuration
 */
export function generateWranglerConfig(config: {
  projectName: string;
  accountId: string;
  enableWorkersAI?: boolean;
  r2Buckets?: string[];
  d1Databases?: string[];
  vectorizeIndexes?: string[];
}): string {
  let toml = `name = "${config.projectName}"
main = "src/worker.ts"
compatibility_date = "2024-01-01"
account_id = "${config.accountId}"

workers_dev = true

[env.production]
name = "${config.projectName}-prod"

`;

  // Add AI binding if enabled
  if (config.enableWorkersAI) {
    toml += `[[env.production.ai]]
binding = "AI"

[[env.development.ai]]
binding = "AI"

`;
  }

  // Add R2 buckets
  if (config.r2Buckets && config.r2Buckets.length > 0) {
    toml += `# R2 Buckets
`;
    for (const bucket of config.r2Buckets) {
      toml += `[[r2_buckets]]
binding = "${bucket.toUpperCase()}_BUCKET"
bucket_name = "${bucket}"

`;
    }
  }

  // Add D1 databases
  if (config.d1Databases && config.d1Databases.length > 0) {
    toml += `# D1 Databases
`;
    for (const db of config.d1Databases) {
      toml += `[[d1_databases]]
binding = "${db.toUpperCase()}_DB"
database_name = "${db}"

`;
    }
  }

  // Add Vectorize indexes
  if (config.vectorizeIndexes && config.vectorizeIndexes.length > 0) {
    toml += `# Vectorize Indexes
`;
    for (const index of config.vectorizeIndexes) {
      toml += `[[vectorize]]
binding = "${index.toUpperCase()}_INDEX"
index_name = "${index}"

`;
    }
  }

  return toml;
}

/**
 * Generate a suggested .env configuration
 */
export function generateEnvConfig(config: {
  accountId?: string;
  apiToken?: string;
  r2Buckets?: string[];
  d1Databases?: string[];
  vectorizeIndexes?: string[];
}): string {
  let env = '# Cloudflare Configuration\n';

  if (config.accountId) {
    env += `CLOUDFLARE_ACCOUNT_ID=${config.accountId}\n`;
  }
  if (config.apiToken) {
    env += `CLOUDFLARE_API_TOKEN=${config.apiToken}\n`;
  }

  env += '\n# Service-specific URLs\n';
  env += `CLOUDFLARE_API_BASE_URL=https://api.cloudflare.com/client/v4\n`;

  if (config.r2Buckets && config.r2Buckets.length > 0) {
    env += '\n# R2 Configuration\n';
    for (const bucket of config.r2Buckets) {
      env += `R2_${bucket.toUpperCase()}_BUCKET=${bucket}\n`;
    }
  }

  if (config.d1Databases && config.d1Databases.length > 0) {
    env += '\n# D1 Configuration\n';
    for (const db of config.d1Databases) {
      env += `D1_${db.toUpperCase()}_DB=${db}\n`;
    }
  }

  if (config.vectorizeIndexes && config.vectorizeIndexes.length > 0) {
    env += '\n# Vectorize Configuration\n';
    for (const index of config.vectorizeIndexes) {
      env += `VECTORIZE_${index.toUpperCase()}_INDEX=${index}\n`;
    }
  }

  return env;
}

// ============================================================================
// Detection Summary
// ============================================================================

export interface DetectionSummary {
  cloudflareDetected: boolean;
  hasWorkersAI: boolean;
  hasR2: boolean;
  hasD1: boolean;
  hasVectorize: boolean;
  sources: string[];
  recommendations: string[];
}

/**
 * Get a summary of detected Cloudflare configuration
 */
export async function getDetectionSummary(): Promise<DetectionSummary> {
  const config = await autoDetectCloudflare();
  const summary: DetectionSummary = {
    cloudflareDetected: false,
    hasWorkersAI: false,
    hasR2: false,
    hasD1: false,
    hasVectorize: false,
    sources: [],
    recommendations: [],
  };

  if (config.source) {
    summary.sources.push(config.source);
  }

  if (config.accountId || config.apiToken) {
    summary.cloudflareDetected = true;
  }

  if (config.workersAiEnabled) {
    summary.hasWorkersAI = true;
  }

  if (config.r2Buckets && config.r2Buckets.length > 0) {
    summary.hasR2 = true;
  }

  if (config.d1Databases && config.d1Databases.length > 0) {
    summary.hasD1 = true;
  }

  if (config.vectorizeIndexes && config.vectorizeIndexes.length > 0) {
    summary.hasVectorize = true;
  }

  // Generate recommendations
  if (!summary.cloudflareDetected) {
    summary.recommendations.push(
      'Set up Cloudflare account for free edge AI inference',
      'Configure wrangler.toml with your account ID'
    );
  }

  if (!summary.hasWorkersAI) {
    summary.recommendations.push(
      'Add AI binding to wrangler.toml to enable Workers AI'
    );
  }

  if (!summary.hasD1) {
    summary.recommendations.push(
      'Create a D1 database for application state and user data'
    );
  }

  if (!summary.hasVectorize) {
    summary.recommendations.push(
      'Create a Vectorize index for semantic search capabilities'
    );
  }

  return summary;
}
