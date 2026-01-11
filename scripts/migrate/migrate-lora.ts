#!/usr/bin/env -S node
/**
 * migrate-lora.ts
 * Migration script: Static Prompts -> LoRA Adapters
 *
 * Usage:
 *   node scripts/migrate/migrate-lora.ts --dry-run
 *   node scripts/migrate/migrate-lora.ts --apply
 */

import { parseArgs } from 'node:util';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const PROJECT_ROOT = join(__dirname, '../..');

// Colors
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  blue: '\x1b[34m',
};

function log(message: string, color: keyof typeof colors = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

// Interfaces
interface CharacterConfig {
  id: string;
  name: string;
  systemPrompt?: string;
  personality?: string[];
  knowledge?: string[];
}

interface MigrationResult {
  file: string;
  hasSystemPrompt: boolean;
  needsAdapter: boolean;
  suggestedComponents: string[];
}

// Find character configuration files
function findCharacterFiles(): string[] {
  // This would search the actual project
  return [
    'packages/characters/data/tutors/*.json',
    'packages/characters/data/npcs/*.json',
  ];
}

// Analyze character config for LoRA migration
function analyzeCharacter(filePath: string): MigrationResult {
  const content = readFileSync(join(PROJECT_ROOT, filePath), 'utf-8');
  const config: CharacterConfig = JSON.parse(content);

  const result: MigrationResult = {
    file: filePath,
    hasSystemPrompt: !!config.systemPrompt,
    needsAdapter: true,
    suggestedComponents: [],
  };

  // Check for migration needs
  if (config.systemPrompt) {
    result.suggestedComponents.push('ContextLibrary');
  }
  if (config.personality && config.personality.length > 0) {
    result.suggestedComponents.push('SemanticMemory');
  }
  if (config.knowledge && config.knowledge.length > 0) {
    result.suggestedComponents.push('TrainingCollector');
  }

  return result;
}

// Generate LoRA-ready character schema
function generateLoRASchema(config: CharacterConfig): string {
  return JSON.stringify({
    id: config.id,
    name: config.name,
    baseModel: 'meta-llama/Llama-3.1-8B',
    systemPrompt: config.systemPrompt || '',
    loraAdapter: undefined,
    personality: config.personality || [],
    knowledge: config.knowledge || [],
    interactionCount: 0,
    maturityThreshold: 5000,
    metadata: {
      createdAt: new Date().toISOString(),
      migration: 'lora-v1',
    },
  }, null, 2);
}

// Generate SQL migration for LoRA support
function generateSQLMigration(): string {
  return `-- LoRA Adapter Support Migration
-- Generated at: ${new Date().toISOString()}

-- Extend character_sheets table
ALTER TABLE character_sheets ADD COLUMN base_model TEXT NOT NULL DEFAULT 'gpt-4';
ALTER TABLE character_sheets ADD COLUMN current_lora_adapter TEXT;
ALTER TABLE character_sheets ADD COLUMN interaction_count INTEGER DEFAULT 0;
ALTER TABLE character_sheets ADD COLUMN maturity_threshold INTEGER DEFAULT 5000;

-- Create lora_adapters table
CREATE TABLE IF NOT EXISTS lora_adapters (
  adapter_id TEXT PRIMARY KEY,
  character_id TEXT NOT NULL,
  character_version INTEGER NOT NULL,
  base_model TEXT NOT NULL,
  r2_key TEXT NOT NULL,
  rank INTEGER NOT NULL DEFAULT 16,
  alpha INTEGER NOT NULL DEFAULT 32,
  dropout REAL DEFAULT 0.05,
  target_modules TEXT,
  file_size_bytes INTEGER,
  validation_metrics TEXT,
  is_active INTEGER DEFAULT 0,
  is_canary INTEGER DEFAULT 0,
  created_at INTEGER NOT NULL,
  promoted_at INTEGER,
  FOREIGN KEY (character_id) REFERENCES character_sheets(character_id)
);

-- Create lora_training_jobs table
CREATE TABLE IF NOT EXISTS lora_training_jobs (
  job_id TEXT PRIMARY KEY,
  character_id TEXT NOT NULL,
  character_version INTEGER NOT NULL,
  base_model TEXT NOT NULL,
  training_data_count INTEGER NOT NULL,
  status TEXT NOT NULL,
  training_config TEXT,
  started_at INTEGER,
  completed_at INTEGER,
  training_location TEXT,
  output_adapter_id TEXT,
  validation_metrics TEXT,
  error_message TEXT,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (character_id) REFERENCES character_sheets(character_id)
);

-- Create lora_ab_tests table
CREATE TABLE IF NOT EXISTS lora_ab_tests (
  test_id TEXT PRIMARY KEY,
  character_id TEXT NOT NULL,
  adapter_a TEXT NOT NULL,
  adapter_b TEXT NOT NULL,
  split_percentage INTEGER NOT NULL,
  started_at INTEGER NOT NULL,
  ended_at INTEGER,
  status TEXT NOT NULL,
  winner TEXT,
  metrics_a TEXT,
  metrics_b TEXT,
  total_requests INTEGER,
  FOREIGN KEY (character_id) REFERENCES character_sheets(character_id)
);
`;
}

// Generate TypeScript migration code
function generateTypeScriptMigration(): string {
  return `// LoRA Migration Types
// Generated at: ${new Date().toISOString()}

export interface CharacterWithLoRA {
  id: string;
  name: string;
  baseModel: string;
  systemPrompt: string;
  loraAdapter?: LoRAAdapter;
  personality: string[];
  knowledge: string[];
  interactionCount: number;
  maturityThreshold: number;
}

export interface LoRAAdapter {
  id: string;
  characterId: string;
  characterVersion: number;
  baseModel: string;
  r2Key: string;
  rank: number;
  alpha: number;
  dropout: number;
  targetModules?: string[];
  fileSizeBytes?: number;
  validationMetrics?: ValidationMetrics;
  isActive: boolean;
  isCanary: boolean;
  createdAt: number;
  promotedAt?: number;
}

export interface LoRATrainingJob {
  jobId: string;
  characterId: string;
  characterVersion: number;
  baseModel: string;
  trainingDataCount: number;
  status: 'pending' | 'running' | 'completed' | 'failed';
  trainingConfig: LoRATrainingConfig;
  startedAt?: number;
  completedAt?: number;
  trainingLocation?: string;
  outputAdapterId?: string;
  validationMetrics?: ValidationMetrics;
  errorMessage?: string;
  createdAt: number;
}

export interface LoRATrainingConfig {
  rank: number;
  alpha: number;
  dropout: number;
  targetModules: string[];
  epochs: number;
  batchSize: number;
  learningRate: number;
  warmupSteps?: number;
  maxSteps?: number;
}

export interface ValidationMetrics {
  trainingLoss: number;
  validationLoss: number;
  perplexity: number;
  sampleQuality: number;
}

export interface AdapterRequest {
  prompt: string;
  characterId: string;
  baseModel: string;
  adapterId?: string;
  adapterOverride?: string;
}

export interface AdapterResponse {
  content: string;
  adapterUsed: string;
  metrics: {
    tokensUsed: number;
    latency: number;
    adapterLoaded: boolean;
  };
}
`;
}

// Main migration
async function main() {
  const { values } = parseArgs({
    args: process.argv.slice(2),
    options: {
      'dry-run': { type: 'boolean', default: false },
      'apply': { type: 'boolean', default: false },
      'verbose': { type: 'boolean', default: false },
      'help': { type: 'boolean', default: false },
    },
  });

  if (values.help) {
    console.log(`
Usage: migrate-lora.ts [options]

Migrate static character prompts to LoRA adapter support.

Options:
  --dry-run    Show changes without applying
  --apply      Apply the migrations
  --verbose    Show detailed output
  --help       Show this help message
    `);
    process.exit(0);
  }

  log('Starting LoRA Adapter migration...', 'green');
  log(`Project root: ${PROJECT_ROOT}`, 'blue');

  if (values['dry-run']) {
    log('DRY RUN: No changes will be applied', 'yellow');
  }

  // Create output directory
  const outputDir = join(PROJECT_ROOT, 'migrations', 'lora');
  if (!existsSync(outputDir)) {
    mkdirSync(outputDir, { recursive: true });
  }

  // Generate SQL migration
  const sqlPath = join(outputDir, '001_lora_support.sql');
  log(`Generating SQL migration: ${sqlPath}`, 'blue');
  if (!values['dry-run']) {
    writeFileSync(sqlPath, generateSQLMigration());
  }

  // Generate TypeScript types
  const tsPath = join(outputDir, 'lora-types.ts');
  log(`Generating TypeScript types: ${tsPath}`, 'blue');
  if (!values['dry-run']) {
    writeFileSync(tsPath, generateTypeScriptMigration());
  }

  // Summary
  log('', 'reset');
  log('Migration Summary:', 'green');
  log('  SQL migration: migrations/lora/001_lora_support.sql', 'blue');
  log('  TypeScript types: migrations/lora/lora-types.ts', 'blue');
  log('  Estimated effort: 1-2 weeks', 'blue');

  if (values['dry-run']) {
    log('To apply migrations, run: node scripts/migrate/migrate-lora.ts --apply', 'yellow');
  }
}

main().catch(console.error);
