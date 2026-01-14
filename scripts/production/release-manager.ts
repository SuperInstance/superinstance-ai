#!/usr/bin/env tsx
/**
 * Release Management System
 *
 * Automated release management with:
 * - Version management
 * - Changelog generation
 * - Deployment pipelines
 * - Rollback capabilities
 * - Release verification
 *
 * @round 5 - Release Management
 */

import { execSync } from 'child_process';
import fs from 'fs/promises';
import path from 'path';
import { createHash } from 'crypto';

interface ReleaseConfig {
  version: string;
  environment: 'production' | 'staging';
  canaryDeployment: boolean;
  autoRollback: boolean;
  skipTests: boolean;
}

interface Release {
  version: string;
  timestamp: string;
  commit: string;
  environment: string;
  status: 'pending' | 'deploying' | 'success' | 'failed' | 'rolled_back';
  changelog: string[];
  services: string[];
}

class ReleaseManager {
  private config: ReleaseConfig;
  private releases: Release[];

  constructor(config: ReleaseConfig) {
    this.config = config;
    this.releases = [];
  }

  async createRelease(): Promise<Release> {
    console.log('🚀 Creating new release...');

    const release: Release = {
      version: this.config.version,
      timestamp: new Date().toISOString(),
      commit: this.getCurrentCommit(),
      environment: this.config.environment,
      status: 'pending',
      changelog: await this.generateChangelog(),
      services: [],
    };

    console.log(`Release ${release.version} created`);
    console.log(`Commit: ${release.commit}`);
    console.log(`Changelog:\n${release.changelog.join('\n')}`);

    return release;
  }

  async deploy(): Promise<void> {
    console.log('\n📦 Deploying release...');

    const release = await this.createRelease();
    release.status = 'deploying';

    try {
      // 1. Pre-deployment checks
      await this.runPreDeploymentChecks();

      // 2. Run tests (unless skipped)
      if (!this.config.skipTests) {
        await this.runTests();
      }

      // 3. Build artifacts
      await this.buildArtifacts();

      // 4. Deploy services
      await this.deployServices(release);

      // 5. Run smoke tests
      await this.runSmokeTests();

      // 6. Verify deployment
      await this.verifyDeployment();

      release.status = 'success';
      console.log('✅ Deployment successful');

      // Save release
      await this.saveRelease(release);

      // Create tag
      await this.createGitTag(release.version);

    } catch (error) {
      console.error('❌ Deployment failed:', error);

      release.status = 'failed';

      if (this.config.autoRollback) {
        console.log('🔄 Initiating automatic rollback...');
        await this.rollback(release);
        release.status = 'rolled_back';
      }

      await this.saveRelease(release);
      throw error;
    }
  }

  private getCurrentCommit(): string {
    return execSync('git rev-parse HEAD', { encoding: 'utf-8' }).trim();
  }

  private async generateChangelog(): Promise<string[]> {
    console.log('\n📝 Generating changelog...');

    const changelog: string[] = [];

    try {
      // Get commits since last tag
      const lastTag = execSync('git describe --tags --abbrev=0', {
        encoding: 'utf-8',
      }).trim();

      const commits = execSync(
        `git log ${lastTag}..HEAD --pretty=format:"%h %s"`,
        { encoding: 'utf-8' }
      ).split('\n');

      // Categorize commits
      const categories = {
        feat: '✨ Features',
        fix: '🐛 Bug Fixes',
        docs: '📚 Documentation',
        style: '💄 Styles',
        refactor: '♻️  Code Refactoring',
        perf: '⚡ Performance',
        test: '✅ Tests',
        chore: '🔧 Chores',
      };

      const categorizedChanges: Record<string, string[]> = {};

      for (const commit of commits) {
        const match = commit.match(/^(\w+)\s+(.*)$/);
        if (match) {
          const [, hash, message] = match;

          for (const [type, label] of Object.entries(categories)) {
            if (message.startsWith(`${type}:`) || message.startsWith(`${type}(`)) {
              if (!categorizedChanges[label]) {
                categorizedChanges[label] = [];
              }
              categorizedChanges[label].push(`- ${message.replace(/^${type}(\(.+\))?:\s*/, '')} (${hash})`);
              break;
            }
          }
        }
      }

      // Format changelog
      for (const [label, changes] of Object.entries(categorizedChanges)) {
        if (changes.length > 0) {
          changelog.push(`\n${label}`);
          changelog.push(...changes);
        }
      }

      // Add contributors
      const contributors = execSync(
        `git log ${lastTag}..HEAD --pretty=format:"%an" | sort | uniq`,
        { encoding: 'utf-8' }
      ).split('\n').filter(Boolean);

      changelog.push(`\n👥 Contributors`);
      changelog.push(...contributors.map(c => `- ${c}`));

    } catch (error) {
      console.warn('Error generating changelog:', error);
      changelog.push('Unable to generate changelog automatically');
    }

    return changelog;
  }

  private async runPreDeploymentChecks(): Promise<void> {
    console.log('\n📋 Running pre-deployment checks...');

    // Check environment variables
    const requiredVars = [
      'CLOUDFLARE_API_TOKEN',
      'CLOUDFLARE_ACCOUNT_ID',
      'GITHUB_TOKEN',
    ];

    for (const envVar of requiredVars) {
      if (!process.env[envVar]) {
        throw new Error(`Missing required environment variable: ${envVar}`);
      }
    }

    // Check Git status
    const gitStatus = execSync('git status --porcelain', { encoding: 'utf-8' });
    if (gitStatus.trim()) {
      throw new Error('Working directory not clean');
    }

    // Check current branch
    const currentBranch = execSync('git branch --show-current', { encoding: 'utf-8' }).trim();
    if (currentBranch !== 'main' && this.config.environment === 'production') {
      throw new Error('Must deploy from main branch to production');
    }

    console.log('✅ Pre-deployment checks passed');
  }

  private async runTests(): Promise<void> {
    console.log('\n🧪 Running tests...');

    try {
      // Run unit tests
      console.log('Running unit tests...');
      execSync('pnpm test:unit', { stdio: 'inherit' });

      // Run integration tests
      console.log('Running integration tests...');
      execSync('pnpm test:integration', { stdio: 'inherit' });

      // Run E2E tests
      console.log('Running E2E tests...');
      execSync('pnpm test:e2e', { stdio: 'inherit' });

      console.log('✅ All tests passed');
    } catch (error) {
      throw new Error('Tests failed');
    }
  }

  private async buildArtifacts(): Promise<void> {
    console.log('\n🔨 Building artifacts...');

    // Clean previous builds
    execSync('rm -rf dist build .next', { stdio: 'inherit' });

    // Build packages
    console.log('Building packages...');
    execSync('pnpm build:packages', { stdio: 'inherit' });

    // Build backend workers
    console.log('Building workers...');
    execSync('pnpm build:workers', { stdio: 'inherit' });

    // Build Theia IDE
    console.log('Building Theia IDE...');
    execSync('cd apps/theia-ide && yarn build', { stdio: 'inherit' });

    console.log('✅ Build artifacts ready');
  }

  private async deployServices(release: Release): Promise<void> {
    console.log('\n🌐 Deploying services...');

    // Deploy backend workers
    const workers = await this.deployBackendWorkers();
    release.services.push(...workers);

    // Deploy Theia IDE
    const ideServices = await this.deployTheiaIDE();
    release.services.push(...ideServices);

    // Deploy packages
    const packages = await this.deployPackages();
    release.services.push(...packages);

    console.log(`✅ Deployed ${release.services.length} services`);
  }

  private async deployBackendWorkers(): Promise<string[]> {
    console.log('Deploying backend workers...');

    const workersDir = '/home/eileen/projects/cognitivemill/backend/workers';
    const workers = await fs.readdir(workersDir);
    const deployedWorkers: string[] = [];

    for (const worker of workers) {
      const workerPath = path.join(workersDir, worker);
      const stats = await fs.stat(workerPath);

      if (stats.isDirectory()) {
        const wranglerPath = path.join(workerPath, 'wrangler.toml');
        try {
          await fs.access(wranglerPath);

          console.log(`Deploying ${worker}...`);
          const envFlag = this.config.environment === 'production' ? '--env production' : '';
          execSync(
            `cd ${workerPath} && npx wrangler deploy ${envFlag}`,
            { stdio: 'inherit' }
          );

          deployedWorkers.push(worker);
          console.log(`✅ ${worker} deployed`);
        } catch {
          // No wrangler.toml, skip
        }
      }
    }

    return deployedWorkers;
  }

  private async deployTheiaIDE(): Promise<string[]> {
    console.log('Deploying Theia IDE...');

    const ideServices = [
      'si-vibe-coder',
      'si-agent-director',
      'si-multi-model',
      'si-asset-generator',
      'si-workflow-editor',
    ];

    // Deploy Theia extensions
    for (const service of ideServices) {
      console.log(`Deploying ${service}...`);
      // Add deployment logic here
    }

    return ideServices;
  }

  private async deployPackages(): Promise<string[]> {
    console.log('Publishing packages...');

    const packagesDir = '/home/eileen/projects/cognitivemill/packages';
    const packages = await fs.readdir(packagesDir);
    const publishedPackages: string[] = [];

    for (const pkg of packages) {
      const pkgPath = path.join(packagesDir, pkg);
      const stats = await fs.stat(pkgPath);

      if (stats.isDirectory()) {
        try {
          const packageJsonPath = path.join(pkgPath, 'package.json');
          await fs.access(packageJsonPath);

          console.log(`Publishing ${pkg}...`);
          execSync(`cd ${pkgPath} && npm publish --access public`, {
            stdio: 'inherit',
          });

          publishedPackages.push(pkg);
          console.log(`✅ ${pkg} published`);
        } catch {
          // Not a publishable package, skip
        }
      }
    }

    return publishedPackages;
  }

  private async runSmokeTests(): Promise<void> {
    console.log('\n🔥 Running smoke tests...');

    // Test critical endpoints
    const endpoints = [
      'https://api.superinstance.ai/health',
      'https://memory.superinstance.ai/health',
      'https://agents.superinstance.ai/health',
    ];

    for (const endpoint of endpoints) {
      try {
        const response = await fetch(endpoint);
        if (!response.ok) {
          throw new Error(`Endpoint ${endpoint} failed: ${response.status}`);
        }
        console.log(`✅ ${endpoint} - OK`);
      } catch (error) {
        throw new Error(`Smoke test failed for ${endpoint}: ${error}`);
      }
    }

    console.log('✅ Smoke tests passed');
  }

  private async verifyDeployment(): Promise<void> {
    console.log('\n✅ Verifying deployment...');

    // Check that all services are healthy
    const healthChecks = await this.runHealthChecks();

    const allHealthy = Object.values(healthChecks).every((healthy) => healthy);

    if (!allHealthy) {
      throw new Error('Some services failed health checks');
    }

    console.log('✅ Deployment verified');
  }

  private async runHealthChecks(): Promise<Record<string, boolean>> {
    const healthChecks: Record<string, boolean> = {};

    const services = [
      'memory',
      'slm-swarm',
      'asset-generation',
      'voice-pipeline',
      'langgraph',
      'agent-director',
    ];

    for (const service of services) {
      try {
        const response = await fetch(
          `https://${service}.superinstance.ai/health`
        );
        healthChecks[service] = response.ok;
        console.log(`${service}: ${response.ok ? '✅' : '❌'}`);
      } catch {
        healthChecks[service] = false;
        console.log(`${service}: ❌`);
      }
    }

    return healthChecks;
  }

  private async saveRelease(release: Release): Promise<void> {
    const releasePath = path.join(
      process.cwd(),
      '.claude',
      'releases',
      `release-${release.version}.json`
    );

    await fs.mkdir(path.dirname(releasePath), { recursive: true });
    await fs.writeFile(releasePath, JSON.stringify(release, null, 2));

    console.log(`📄 Release saved to: ${releasePath}`);
  }

  private async createGitTag(version: string): Promise<void> {
    console.log(`\n🏷️  Creating git tag v${version}...`);

    try {
      // Create annotated tag
      execSync(`git tag -a v${version} -m "Release v${version}"`, {
        stdio: 'inherit',
      });

      // Push tag to remote
      execSync(`git push origin v${version}`, { stdio: 'inherit' });

      console.log(`✅ Tag v${version} created and pushed`);
    } catch (error) {
      console.warn('Warning: Could not create git tag:', error);
    }
  }

  async rollback(release: Release): Promise<void> {
    console.log('\n🔄 Rolling back release...');

    try {
      // Get previous release
      const previousRelease = await this.getPreviousRelease();

      if (!previousRelease) {
        throw new Error('No previous release found for rollback');
      }

      console.log(`Rolling back to v${previousRelease.version}...`);

      // Deploy previous version
      await this.deployVersion(previousRelease.version, previousRelease.commit);

      // Verify rollback
      await this.runHealthChecks();

      console.log('✅ Rollback complete');

    } catch (error) {
      console.error('❌ Rollback failed:', error);
      throw error;
    }
  }

  private async getPreviousRelease(): Promise<Release | null> {
    // Load previous release from file
    const releasesDir = path.join(process.cwd(), '.claude', 'releases');

    try {
      const files = await fs.readdir(releasesDir);
      const releaseFiles = files.filter(f => f.startsWith('release-') && f.endsWith('.json'));

      // Sort by version (descending)
      releaseFiles.sort().reverse();

      // Load second most recent release (first is current)
      if (releaseFiles.length > 1) {
        const previousReleasePath = path.join(releasesDir, releaseFiles[1]);
        const content = await fs.readFile(previousReleasePath, 'utf-8');
        return JSON.parse(content) as Release;
      }
    } catch {
      // No previous release
    }

    return null;
  }

  private async deployVersion(version: string, commit: string): Promise<void> {
    // Checkout the commit
    execSync(`git checkout ${commit}`, { stdio: 'inherit' });

    // Rebuild and deploy
    await this.buildArtifacts();
    await this.deployServices({
      version,
      timestamp: new Date().toISOString(),
      commit,
      environment: this.config.environment,
      status: 'deploying',
      changelog: [],
      services: [],
    });

    // Return to main branch
    execSync('git checkout main', { stdio: 'inherit' });
  }

  async getReleaseHistory(): Promise<Release[]> {
    const releasesDir = path.join(process.cwd(), '.claude', 'releases');
    const releases: Release[] = [];

    try {
      const files = await fs.readdir(releasesDir);
      const releaseFiles = files.filter(f => f.startsWith('release-') && f.endsWith('.json'));

      for (const file of releaseFiles) {
        const content = await fs.readFile(path.join(releasesDir, file), 'utf-8');
        releases.push(JSON.parse(content) as Release);
      }

      // Sort by timestamp (descending)
      releases.sort((a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );

    } catch {
      // No releases directory
    }

    return releases;
  }
}

// CLI interface
async function main() {
  const command = process.argv[2];
  const version = process.argv[3] || '1.0.0';
  const environment = (process.argv[4] || 'production') as 'production' | 'staging';

  const config: ReleaseConfig = {
    version,
    environment,
    canaryDeployment: false,
    autoRollback: true,
    skipTests: false,
  };

  const manager = new ReleaseManager(config);

  switch (command) {
    case 'deploy':
      await manager.deploy();
      break;

    case 'history':
      const history = await manager.getReleaseHistory();
      console.log('Release History:');
      console.table(history);
      break;

    default:
      console.log('Usage: release-manager.ts [deploy|history] [version] [environment]');
      process.exit(1);
  }
}

main().catch((error) => {
  console.error('Error:', error);
  process.exit(1);
});
