/**
 * Documentation Generation Configuration
 *
 * Central configuration for all documentation generation scripts.
 * Controls output paths, templates, and generation options.
 */

import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT_DIR = join(__dirname, '../..');

// ============================================================================
// TypeDoc Configuration
// ============================================================================

export const typedocConfig = {
  // Output directory for generated API docs
  outDir: join(ROOT_DIR, 'docs/api'),

  // Entry points for documentation
  entryPoints: [
    'backend/workers/gateway/src/index.ts',
    'backend/workers/session/src/index.ts',
    'backend/workers/memory/src/index.ts',
    'backend/workers/escalation/src/types.ts',
    'backend/workers/training-collector/src/index.ts',
    'backend/workers/agent-director/src/index.ts',
    'backend/workers/mcp-server/src/index.ts',
    'backend/workers/godot-integration/src/index.ts',
    'backend/workers/bazaar-marketplace/src/index.ts',
    'backend/workers/gamification/src/index.ts',
    'backend/workers/godot-project-gen/src/index.ts',
    'backend/workers/gpu-orchestrator/src/index.ts',
    'backend/workers/smart-scheduler/src/index.ts',
    'backend/workers/batch-processor/src/index.ts',
    'backend/workers/asset-audio/src/index.ts',
  ],

  // Theia extensions
  extensions: [
    'apps/theia-ide/extensions/si-agent-director/src/browser/agent-director-frontend-module.ts',
    'apps/theia-ide/extensions/si-bazaar/src/browser/bazaar-frontend-module.ts',
    'apps/theia-ide/extensions/si-cost-analytics/src/browser/cost-analytics-frontend-module.ts',
    'apps/theia-ide/extensions/si-digital-tutor/src/browser/digital-tutor-frontend-module.ts',
    'apps/theia-ide/extensions/si-gassist/src/browser/gassist-frontend-module.ts',
    'apps/theia-ide/extensions/si-multi-model/src/browser/multi-model-frontend-module.ts',
    'apps/theia-ide/extensions/si-outcome-tracker/src/browser/outcome-tracker-frontend-module.ts',
    'apps/theia-ide/extensions/si-setup-wizard/src/browser/setup-wizard-frontend-module.ts',
  ],

  // Mobile components
  mobile: [
    'apps/mobile/src/components/**/*.{ts,tsx}',
    'apps/mobile/src/hooks/**/*.{ts,tsx}',
  ],

  // TypeDoc options
  options: {
    // Output format
    theme: 'default',

    // Documentation settings
    includeVersion: true,
    disableSources: false,
    hideGenerator: true,

    // Categorization
    categorizeByGroup: true,
    defaultCategory: 'General',
    categoryOrder: [
      'Services',
      'Workers',
      'Extensions',
      'Components',
      'Hooks',
      'Types',
      'Utilities',
      '*',
    ],

    // Output options
    out: join(ROOT_DIR, 'docs/api'),
    json: join(ROOT_DIR, 'docs/api/api-reference.json'),

    // Navigation
    name: 'SuperInstance.AI API Reference',
    readme: join(ROOT_DIR, 'README.md'),

    // Plugin options
    plugin: ['typedoc-plugin-markdown', 'typedoc-plugin-mermaid'],

    // Markdown options
    gitRevision: 'main',
    gitRemote: 'origin',
  },
};

// ============================================================================
// OpenAPI Configuration
// ============================================================================

export const openApiConfig = {
  // API info
  info: {
    title: 'SuperInstance.AI API',
    version: '1.0.0',
    description: 'API reference for SuperInstance.AI backend services',
    contact: {
      name: 'SuperInstance.AI',
      url: 'https://superinstance.ai',
      email: 'api@superinstance.ai',
    },
    license: {
      name: 'MIT',
      url: 'https://github.com/SuperInstance/cognitivemill/blob/main/LICENSE',
    },
  },

  // Server configurations
  servers: [
    {
      url: 'https://api.superinstance.ai',
      description: 'Production server',
    },
    {
      url: 'https://staging-api.superinstance.ai',
      description: 'Staging server',
    },
    {
      url: 'http://localhost:8787',
      description: 'Local development',
    },
  ],

  // Tags for grouping endpoints
  tags: [
    { name: 'Session', description: 'Session management endpoints' },
    { name: 'Memory', description: 'Memory system endpoints' },
    { name: 'Escalation', description: 'Escalation engine endpoints' },
    { name: 'Training', description: 'Training data collection' },
    { name: 'Agent', description: 'Agent orchestration endpoints' },
    { name: 'Godot', description: 'Godot integration endpoints' },
    { name: 'Bazaar', description: 'Marketplace endpoints' },
    { name: 'Gamification', description: 'Gamification endpoints' },
    { name: 'Health', description: 'Health check endpoints' },
  ],

  // Output paths
  outputPath: join(ROOT_DIR, 'docs/api/openapi.json'),
  yamlPath: join(ROOT_DIR, 'docs/api/openapi.yaml'),
  markdownPath: join(ROOT_DIR, 'docs/api/openapi.md'),

  // Security schemes
  securitySchemes: {
    bearerAuth: {
      type: 'http',
      scheme: 'bearer',
      bearerFormat: 'JWT',
    },
    apiKey: {
      type: 'apiKey',
      in: 'header',
      name: 'X-API-Key',
    },
  },
};

// ============================================================================
// Architecture Diagram Configuration
// ============================================================================

export const architectureConfig = {
  // Output directory for Mermaid diagrams
  outputDir: join(ROOT_DIR, 'docs/architecture/diagrams'),

  // Diagrams to generate
  diagrams: [
    {
      name: 'system-overview',
      title: 'SuperInstance.AI System Overview',
      type: 'flowchart',
    },
    {
      name: 'worker-architecture',
      title: 'Worker Architecture',
      type: 'flowchart',
    },
    {
      name: 'data-flow',
      title: 'Data Flow',
      type: 'flowchart',
    },
    {
      name: 'deployment',
      title: 'Deployment Architecture',
      type: 'flowchart',
    },
    {
      name: 'sequence-session',
      title: 'Session Lifecycle Sequence',
      type: 'sequenceDiagram',
    },
    {
      name: 'sequence-escalation',
      title: 'Escalation Flow Sequence',
      type: 'sequenceDiagram',
    },
    {
      name: 'sequence-memory',
      title: 'Memory Consolidation Sequence',
      type: 'sequenceDiagram',
    },
    {
      name: 'class-hierarchy',
      title: 'Class Hierarchy',
      type: 'classDiagram',
    },
    {
      name: 'state-machine',
      title: 'Session State Machine',
      type: 'stateDiagram',
    },
    {
      name: 'er-diagram',
      title: 'Database Entity Relationships',
      type: 'erDiagram',
    },
  ],

  // Mermaid configuration
  mermaid: {
    theme: 'default',
    direction: 'TD', // Top-Down
  },
};

// ============================================================================
// README Generation Configuration
// ============================================================================

export const readmeConfig = {
  // Templates directory
  templatesDir: join(__dirname, 'templates'),

  // Package categories
  categories: {
    workers: {
      path: 'backend/workers',
      template: 'worker-readme.md',
      outputPrefix: 'backend/workers',
    },
    extensions: {
      path: 'apps/theia-ide/extensions',
      template: 'extension-readme.md',
      outputPrefix: 'apps/theia-ide/extensions',
    },
    packages: {
      path: 'packages',
      template: 'package-readme.md',
      outputPrefix: 'packages',
    },
    mobile: {
      path: 'apps/mobile',
      template: 'mobile-readme.md',
      outputPrefix: 'apps/mobile',
    },
  },

  // Fields to include in generated READMEs
  fields: [
    'name',
    'version',
    'description',
    'author',
    'license',
    'homepage',
    'repository',
    'bugs',
    'keywords',
    'main',
    'exports',
    'scripts',
    'dependencies',
    'devDependencies',
    'peerDependencies',
    'theiaExtensions',
  ],

  // Section order in generated README
  sections: [
    'title',
    'badge',
    'description',
    'features',
    'installation',
    'usage',
    'api',
    'configuration',
    'development',
    'testing',
    'deployment',
    'contributing',
    'license',
  ],
};

// ============================================================================
// Changelog Configuration
// ============================================================================

export const changelogConfig = {
  // Output path
  outputPath: join(ROOT_DIR, 'CHANGELOG.md'),

  // Categories for changelog entries
  categories: [
    { title: '## New Features', emoji: '✨', keywords: ['feat', 'feature', 'new'] },
    { title: '## Bug Fixes', emoji: '🐛', keywords: ['fix', 'bugfix', 'bug'] },
    { title: '## Breaking Changes', emoji: '💥', keywords: ['breaking', 'break'] },
    { title: '## Performance', emoji: '⚡', keywords: ['perf', 'performance'] },
    { title: '## Documentation', emoji: '📚', keywords: ['docs', 'documentation'] },
    { title: '## Tests', emoji: '✅', keywords: ['test', 'testing'] },
    { title: '## Refactoring', emoji: '♻️', keywords: ['refactor', 'refactoring'] },
    { title: '## CI/CD', emoji: '🚀', keywords: ['ci', 'deploy', 'build'] },
  ],

  // Ignore patterns
  ignorePatterns: [
    /^Merge branch/,
    /^Merge pull request/,
    /^chore\(release\)/,
    /^chore\(deps\)/,
    /^docs\(changelog\)/,
  ],

  // Template for each entry
  entryTemplate: ({ category, commits, version, date }) => {
    return `
# ${version} - ${date}

${category}

${commits.map((commit) => `* ${commit.message} (${commit.hash})`).join('\n')}
`;
  },

  // Git configuration
  git: {
    tagPrefix: 'v',
    commitUrl: 'https://github.com/SuperInstance/cognitivemill/commit/',
    compareUrl: 'https://github.com/SuperInstance/cognitivemill/compare/',
  },
};

// ============================================================================
// ADR Configuration
// ============================================================================

export const adrConfig = {
  // Output directory
  outputDir: join(ROOT_DIR, 'docs/architecture/decisions'),

  // Template file
  templatePath: join(__dirname, 'templates/adr-template.md'),

  // ADR numbering
  startNumber: 1,

  // Status values
  statuses: ['Proposed', 'Accepted', 'Rejected', 'Superseded', 'Deprecated'],

  // Default metadata
  defaults: {
    authors: ['SuperInstance.AI Team'],
    tags: [],
  },

  // Required sections
  requiredSections: [
    'Context',
    'Decision',
    'Consequences',
  ],
};

// ============================================================================
// Guides Configuration
// ============================================================================

export const guidesConfig = {
  // User guides
  userGuides: [
    { title: 'Getting Started', path: 'getting-started.md' },
    { title: 'User Interface Overview', path: 'ui-overview.md' },
    { title: 'Creating Your First Mill', path: 'first-mill.md' },
    { title: 'Working with Agents', path: 'working-with-agents.md' },
    { title: 'Using the Bazaar', path: 'using-bazaar.md' },
    { title: 'Keyboard Shortcuts', path: 'keyboard-shortcuts.md' },
  ],

  // Developer guides
  developerGuides: [
    { title: 'Development Setup', path: 'dev-setup.md' },
    { title: 'Project Structure', path: 'project-structure.md' },
    { title: 'Creating a Worker', path: 'creating-worker.md' },
    { title: 'Creating an Extension', path: 'creating-extension.md' },
    { title: 'Working with Memory', path: 'working-with-memory.md' },
    { title: 'Testing Guidelines', path: 'testing.md' },
    { title: 'Code Style Guide', path: 'code-style.md' },
    { title: 'Contributing', path: 'contributing.md' },
  ],

  // Deployment guides
  deploymentGuides: [
    { title: 'Deployment Overview', path: 'overview.md' },
    { title: 'Environment Configuration', path: 'environment-config.md' },
    { title: 'Deploying Workers', path: 'deploying-workers.md' },
    { title: 'Deploying Extensions', path: 'deploying-extensions.md' },
    { title: 'Database Migrations', path: 'database-migrations.md' },
    { title: 'Monitoring & Logging', path: 'monitoring.md' },
    { title: 'Rollback Procedures', path: 'rollback.md' },
  ],
};

// ============================================================================
// CLI Reference Configuration
// ============================================================================

export const cliConfig = {
  commands: [
    {
      name: 'pnpm dev',
      description: 'Start all development servers',
      options: [
        { flag: '--filter', description: 'Filter to specific package' },
        { flag: '--watch', description: 'Watch mode for file changes' },
      ],
    },
    {
      name: 'pnpm build',
      description: 'Build all packages',
      options: [
        { flag: '--filter', description: 'Filter to specific package' },
        { flag: '--production', description: 'Production build' },
      ],
    },
    {
      name: 'pnpm test',
      description: 'Run tests',
      options: [
        { flag: '--unit', description: 'Run unit tests only' },
        { flag: '--integration', description: 'Run integration tests only' },
        { flag: '--e2e', description: 'Run end-to-end tests only' },
        { flag: '--coverage', description: 'Generate coverage report' },
      ],
    },
    {
      name: 'pnpm docs:generate',
      description: 'Generate documentation',
      options: [
        { flag: '--api', description: 'Generate API docs only' },
        { flag: '--architecture', description: 'Generate architecture docs only' },
        { flag: '--all', description: 'Generate all documentation' },
      ],
    },
  ],
};

// ============================================================================
// Export all configuration
// ============================================================================

export const docsConfig = {
  rootDir: ROOT_DIR,
  typedoc: typedocConfig,
  openApi: openApiConfig,
  architecture: architectureConfig,
  readme: readmeConfig,
  changelog: changelogConfig,
  adr: adrConfig,
  guides: guidesConfig,
  cli: cliConfig,
};

export default docsConfig;
