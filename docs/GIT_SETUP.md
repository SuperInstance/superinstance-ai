# SuperInstance.AI - Git Setup Documentation

## Overview

This document describes the git repository setup for the main SuperInstance.AI monorepo.

## Repository Status

- **Location**: `/mnt/c/cognitivemill`
- **Initialized**: January 11, 2026
- **Initial Branch**: `main`
- **Initial Commit**: `0ac5a5f`

## Commit Strategy

### Initial Commit: Single Comprehensive Commit

The repository uses a **single large initial commit** strategy with the following rationale:

1. **Atomic Foundation**: The entire codebase represents a cohesive unit that should be treated as a single starting point
2. **Monorepo Integrity**: All packages and applications are interconnected and designed to work together
3. **Historical Clarity**: Future commits will be feature-focused and easier to understand against a clean baseline
4. **Ease of Onboarding**: New contributors get the complete foundation in one clone operation

### Going Forward: Feature-Based Commits

After the initial commit, the project will follow conventional commits with feature-based granularity:

```
feat: add multi-model router with fallback support
fix: resolve memory hierarchy consolidation bug
docs: update agent orchestration architecture
test: add e2e tests for Godot bridge
chore: upgrade TypeScript to 5.8
```

## Excluded Directories and Files

The `.gitignore` is configured to exclude the following:

### Separate Repositories
- `studylog-github/` - Separate StudyLoG repository
- `studylog-cognitivemill/` - Backup/staging directory
- `godot-source/` - Godot Engine (will be added as submodule if needed)

### Dependencies and Build Artifacts
- `node_modules/` - All npm/pnpm dependencies
- `dist/`, `build/`, `lib/` - Compiled output
- `.wrangler/`, `dev/` - Cloudflare Workers artifacts
- `.cache/` - Build caches

### IDE and Editor Files
- `.vscode/`, `.idea/` - IDE configurations
- `*.swp`, `*.swo` - Vim swap files

### Large Binaries and Downloads
- `Godot_v4.5.1-stable_linux.x86_64*` - Godot binaries (download separately)
- `godot.zip` - Godot archives
- `sdkmanager-*.tar.gz` - Android SDK downloads
- `*.tar.gz`, `*.zip`, `*.7z` - Archive files

### Test Artifacts
- `test-*.html`, `test-*.json` - Generated test files
- `test-logs/`, `test-checkpoints/` - Test runtime data

### AI/ML Model Files
- `*.safetensors`, `*.gguf`, `*.bin` - Large model files
- `data/*.json` - User progress data (except schema)

### Research and Chat History
- `kimi*.md`, `Kimi*.md` - AI chat transcripts
- `Prompts*.md` - Prompt research notes
- `architecture*.md` - Historical architecture docs

### Temporary Files
- `tmp/`, `temp/` - Temporary directories
- `*.log` - Log files
- `*.tmp`, `*.temp` - Temporary files

## Initial Commit Statistics

- **Files Committed**: 1,387
- **Lines Inserted**: 458,069
- **Commit Hash**: `0ac5a5f`

## Directory Structure in Git

```
cognitivemill/
├── .github/              # GitHub Actions workflows, Dependabot
├── .gitignore            # Comprehensive ignore patterns
├── .gitmessage           # Commit message template
├── .gitmessage-templates/ # Commit message templates by type
├── CLAUDE.md             # Project instructions for AI
├── README.md             # Project overview
├── CONTRIBUTING.md       # Contribution guidelines
├── CHANGELOG.md          # Version history
├── SETUP.md              # Development setup guide
├── a2ui/                 # Agent-to-UI components
├── apps/                 # Frontend applications
│   ├── e2e-tests/        # End-to-end test suite
│   ├── mobile/           # Mobile application
│   └── theia-ide/        # Theia IDE extensions
├── backend/              # Core backend services
├── benchmarks/           # Performance benchmarks
├── config/               # Shared configuration
├── data/                 # Data schemas (structure only)
├── docker/               # Docker configurations
├── docs/                 # Documentation
├── examples/             # Usage examples
├── extensions/           # Theia extensions
├── godot-microverse/     # Godot integrations
├── hardware/             # Hardware detection utilities
├── infra/                # Infrastructure as code
├── migrations/           # Database migrations
├── packages/             # Shared packages
│   ├── character-sdk/    # AI character SDK
│   ├── escalation/       # Decision routing engine
│   ├── hardware/         # GPU detection
│   └── ...
├── scripts/              # Build and deploy scripts
├── src/                  # Shared source code
├── tests/                # Test suites
├── workers/              # Cloudflare Workers
├── docker-compose*.yml   # Docker compose files
├── package.json          # Root package configuration
├── pnpm-workspace.yaml   # PNPM workspace config
├── tsconfig.json         # TypeScript configuration
├── typedoc.json          # API documentation config
├── webpack.config.js     # Webpack configuration
└── wrangler*.toml        # Cloudflare Workers config
```

## Branch Configuration

### Main Branch
- **Name**: `main`
- **Purpose**: Production-ready code
- **Protection**: Should be configured with branch protection rules

### Recommended Branch Protection Rules
```yaml
- Require pull request reviews before merging
- Require status checks to pass before merging
  - ci
  - security-scan
  - test-workers
  - test-extensions
- Do not allow bypassing the above settings
- Require branches to be up to date before merging
```

## Next Steps for Remote Setup

### 1. Create Remote Repository

Create a new repository on GitHub (or your preferred host):
- Name: `superinstance-ai` or `cognitivemill`
- Description: "SuperInstance.AI - The Minecraft of generative agent-based open worlds"
- Visibility: Private (initially)
- Initialize: Empty repository (no README, no .gitignore)

### 2. Add Remote

```bash
git remote add origin git@github.com:SuperInstance/superinstance-ai.git
```

### 3. Push to Remote

```bash
git push -u origin main
```

### 4. Configure Branch Protection

Via GitHub UI:
1. Settings → Branches
2. Add rule for `main` branch
3. Enable:
   - Require pull request reviews (1 approval)
   - Require status checks to pass
   - Require branches to be up to date

### 5. Set Up Branch Descriptions

```bash
git config branch.main.description "Production-ready code"
```

## Submodules (Future)

The following may be added as submodules in the future:

- `godot-source/` - Godot Engine source code
- External libraries that need version pinning

## Contributing Workflow

1. Create feature branch from `main`
   ```bash
   git checkout -b feat/your-feature-name
   ```

2. Make changes and commit with conventional commits
   ```bash
   git commit -m "feat: description of your feature"
   ```

3. Push and create pull request
   ```bash
   git push -u origin feat/your-feature-name
   ```

4. Ensure CI/CD checks pass

5. Request review and merge

## Tags and Releases

Tags will follow semantic versioning:

```bash
git tag -a v0.1.0 -m "Initial release"
git push origin v0.1.0
```

## Maintenance

### Updating .gitignore

If new files need to be excluded:
1. Edit `.gitignore`
2. Remove accidentally committed files:
   ```bash
   git rm --cached -r path/to/files
   git commit -m "chore: update .gitignore patterns"
   ```

### Large File Storage (Git LFS)

If large files become necessary:
```bash
git lfs track "*.gguf"
git lfs track "*.safetensors"
```

## Related Documentation

- [CONTRIBUTING.md](../CONTRIBUTING.md) - Contribution guidelines
- [CLAUDE.md](../CLAUDE.md) - Project build manifest
- [SETUP.md](../SETUP.md) - Development setup guide
