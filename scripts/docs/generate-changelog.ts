/**
 * Changelog Generator
 *
 * Generates automated changelog from git commits following
 * Conventional Commits specification. Categories changes by type.
 *
 * Usage:
 *   pnpm tsx scripts/docs/generate-changelog.ts
 *   pnpm tsx scripts/docs/generate-changelog.ts --from v1.0.0 --to HEAD
 *   pnpm tsx scripts/docs/generate-changelog.ts --unreleased
 */

import { execSync } from 'child_process';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT_DIR = join(__dirname, '../..');
const OUTPUT_PATH = join(ROOT_DIR, 'CHANGELOG.md');

// ============================================================================
// Types
// ============================================================================

interface CommitInfo {
  hash: string;
  shortHash: string;
  author: string;
  date: Date;
  message: string;
  type: string;
  scope?: string;
  breaking?: boolean;
}

interface Category {
  title: string;
  emoji: string;
  keywords: string[];
}

interface VersionSection {
  version: string;
  date: Date;
  commits: CommitInfo[];
}

interface GenerateOptions {
  from?: string;
  to?: string;
  unreleased?: boolean;
  output?: string;
  verbose?: boolean;
}

// ============================================================================
// Configuration
// ============================================================================

const CATEGORIES: Category[] = [
  { title: '## New Features', emoji: '✨', keywords: ['feat', 'feature', 'new'] },
  { title: '## Bug Fixes', emoji: '🐛', keywords: ['fix', 'bugfix', 'bug'] },
  { title: '## Breaking Changes', emoji: '💥', keywords: ['breaking', 'break'] },
  { title: '## Performance', emoji: '⚡', keywords: ['perf', 'performance'] },
  { title: '## Documentation', emoji: '📚', keywords: ['docs', 'documentation'] },
  { title: '## Tests', emoji: '✅', keywords: ['test', 'testing'] },
  { title: '## Refactoring', emoji: '♻️', keywords: ['refactor', 'refactoring'] },
  { title: '## Build', emoji: '🏗️', keywords: ['build', 'ci', 'deps'] },
  { title: '## Chore', emoji: '🧹', keywords: ['chore'] },
];

const IGNORE_PATTERNS = [
  /^Merge branch/,
  /^Merge pull request/,
  /^chore\(release\)/,
  /^chore\(deps\)/,
  /^docs\(changelog\)/,
  /^ci\(skip\)/,
  /^refactor\(docs\)/,
  /Update README/,
  /Update CHANGELOG/,
];

const CONVENTIONAL_COMMIT_PATTERN =
  /^(?<type>[a-z]+)(\((?<scope>[a-z0-9-]+)\))?(!)?: (?<message>.+)$/i;

// ============================================================================
// Utilities
// ============================================================================

function ensureDir(dir: string): void {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
}

function log(message: string): void {
  console.log(message);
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

function execCommand(command: string, cwd: string = ROOT_DIR): string {
  try {
    return execSync(command, { cwd, encoding: 'utf-8' });
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`Command failed: ${error.message}`);
    }
    throw error;
  }
}

// ============================================================================
// Git Operations
// ============================================================================

function getTags(): string[] {
  try {
    const output = execCommand('git tag -l --sort=-v:refname');
    return output
      .split('\n')
      .map((t) => t.trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}

function getCommitRange(from: string, to: string): CommitInfo[] {
  const range = from === 'UNRELEASED' ? `HEAD..origin/main` : `${from}..${to}`;

  try {
    const output = execCommand(`git log ${range} --pretty=format:"%H|%h|%an|%ai|%s"`);

    if (!output.trim()) {
      return [];
    }

    return output
      .split('\n')
      .filter(Boolean)
      .map(parseCommit)
      .filter(isValidCommit);
  } catch {
    return [];
  }
}

function parseCommit(line: string): CommitInfo {
  const [hash, shortHash, author, dateStr, message] = line.split('|');
  const match = message.match(CONVENTIONAL_COMMIT_PATTERN);

  const type = match?.groups?.type?.toLowerCase() || 'chore';
  const scope = match?.groups?.scope;
  const breaking = match?.[0].includes('!');

  return {
    hash,
    shortHash,
    author,
    date: new Date(dateStr),
    message: match?.groups?.message || message,
    type,
    scope,
    breaking,
  };
}

function isValidCommit(commit: CommitInfo): boolean {
  for (const pattern of IGNORE_PATTERNS) {
    if (pattern.test(commit.message)) {
      return false;
    }
  }
  return true;
}

function getVersionDate(version: string): Date {
  try {
    const output = execCommand(`git log -1 --format=%ai ${version}`);
    return new Date(output.trim());
  } catch {
    return new Date();
  }
}

// ============================================================================
// Changelog Generation
// ============================================================================

function categorizeCommits(commits: CommitInfo[]): Map<Category, CommitInfo[]> {
  const categorized = new Map<Category, CommitInfo[]>();

  // Initialize categories
  for (const category of CATEGORIES) {
    categorized.set(category, []);
  }

  for (const commit of commits) {
    let assigned = false;

    // Check for breaking changes first
    if (commit.breaking) {
      const breakingCategory = CATEGORIES.find((c) => c.title === '## Breaking Changes');
      if (breakingCategory) {
        categorized.get(breakingCategory)!.push(commit);
        assigned = true;
      }
    }

    if (!assigned) {
      for (const category of CATEGORIES) {
        if (category.keywords.some((kw) => commit.type.includes(kw))) {
          categorized.get(category)!.push(commit);
          assigned = true;
          break;
        }
      }
    }

    // Uncategorized commits go to chore
    if (!assigned) {
      const choreCategory = CATEGORIES.find((c) => c.title === '## Chore');
      if (choreCategory) {
        categorized.get(choreCategory)!.push(commit);
      }
    }
  }

  return categorized;
}

function formatCommit(commit: CommitInfo, includeHash: boolean = true): string {
  const hashPart = includeHash ? ` ([${commit.shortHash}](${getCommitUrl(commit.shortHash)}))` : '';
  const scopePart = commit.scope ? `**${commit.scope}**: ` : '';
  const breakingPrefix = commit.breaking ? '**BREAKING:** ' : '';

  return `- ${breakingPrefix}${scopePart}${commit.message}${hashPart}`;
}

function getCommitUrl(shortHash: string): string {
  return `https://github.com/SuperInstance/cognitivemill/commit/${shortHash}`;
}

function getCompareUrl(from: string, to: string): string {
  return `https://github.com/SuperInstance/cognitivemill/compare/${from}...${to}`;
}

function generateVersionSection(
  version: string,
  commits: CommitInfo[],
  previousVersion?: string
): string {
  if (commits.length === 0) {
    return '';
  }

  const date = version === 'Unreleased' ? new Date() : getVersionDate(version);
  const dateStr = date.toISOString().split('T')[0];
  const categorized = categorizeCommits(commits);

  let content = `## [${version}](${getCompareUrl(previousVersion || 'v0.0.0', version)}) - ${dateStr}\n\n`;

  // Generate categories
  let hasContent = false;
  for (const category of CATEGORIES) {
    const categoryCommits = categorized.get(category)!;
    if (categoryCommits.length === 0) continue;

    content += `${category.emoji} ${category.title}\n\n`;
    hasContent = true;

    for (const commit of categoryCommits) {
      content += `${formatCommit(commit)}\n`;
    }
    content += '\n';
  }

  // Add contributors section
  const contributors = [...new Set(commits.map((c) => c.author))].sort();
  if (contributors.length > 0) {
    content += `**Contributors:** ${contributors.join(', ')}\n\n`;
  }

  return hasContent ? content + '\n' : '';
}

function generateFullChangelog(
  unreleased: boolean,
  fromVersion?: string,
  toVersion?: string
): string {
  let content = `# Changelog

All notable changes to SuperInstance.AI will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

`;

  const tags = getTags();

  // Handle specific range
  if (fromVersion && toVersion) {
    const commits = getCommitRange(fromVersion, toVersion);
    content += generateVersionSection(toVersion, commits, fromVersion);
    return content;
  }

  // Handle unreleased only
  if (unreleased) {
    const commits = getCommitRange('HEAD', 'HEAD');
    content += generateVersionSection('Unreleased', commits);
    return content;
  }

  // Generate full changelog with all versions

  // Unreleased section
  try {
    const unreleasedCommits = getCommitRange('HEAD..origin/main', 'HEAD');
    if (unreleasedCommits.length > 0) {
      content += generateVersionSection('Unreleased', unreleasedCommits);
    }
  } catch {
    // No origin/main, skip unreleased
  }

  // Version sections
  for (let i = 0; i < tags.length; i++) {
    const currentTag = tags[i];
    const previousTag = tags[i + 1] || '';

    const commits = getCommitRange(previousTag || '', currentTag);
    if (commits.length > 0) {
      content += generateVersionSection(currentTag, commits, previousTag || 'initial');
    }
  }

  return content;
}

// ============================================================================
// CLI Parsing
// ============================================================================

function parseArgs(args: string[]): GenerateOptions {
  const options: GenerateOptions = {};

  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case '--from':
        options.from = args[++i];
        break;
      case '--to':
        options.to = args[++i];
        break;
      case '--unreleased':
        options.unreleased = true;
        break;
      case '--output':
      case '-o':
        options.output = args[++i];
        break;
      case '--verbose':
      case '-v':
        options.verbose = true;
        break;
    }
  }

  return options;
}

// ============================================================================
// Main
// ============================================================================

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const options = parseArgs(args);

  console.log('\x1b[1m\x1b[36mSuperInstance.AI Changelog Generator\x1b[0m\n');

  // Check if we're in a git repository
  try {
    execCommand('git rev-parse --is-inside-work-tree');
  } catch {
    logError('Not a git repository');
    process.exit(1);
  }

  logStep('Generating changelog...');

  // Generate changelog content
  const content = generateFullChangelog(
    options.unreleased,
    options.from,
    options.to
  );

  // Write to file
  const outputPath = options.output || OUTPUT_PATH;
  ensureDir(dirname(outputPath));
  writeFileSync(outputPath, content, 'utf-8');

  logSuccess(`Generated ${outputPath}`);

  // Statistics
  const tags = getTags();
  console.log('\n' + '='.repeat(50));
  logStep('Summary');
  logInfo(`Git tags found: ${tags.length}`);
  logInfo(`Output file: ${outputPath}`);
  console.log('='.repeat(50));
}

main().catch((error) => {
  logError(`Generation failed: ${error.message}`);
  process.exit(1);
});
