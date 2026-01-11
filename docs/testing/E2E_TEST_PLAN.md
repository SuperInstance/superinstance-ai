# SuperInstance.AI - E2E Test Plan

**Version**: 1.0
**Last Updated**: 2026-01-11
**Status**: Active

---

## Overview

This document defines the End-to-End (E2E) testing strategy for SuperInstance.AI, ensuring comprehensive validation of critical user journeys across all products.

---

## Table of Contents

1. [E2E Testing Strategy](#e2e-testing-strategy)
2. [Test Scenarios](#test-scenarios)
3. [Test Environment Setup](#test-environment-setup)
4. [Page Object Model](#page-object-model)
5. [Test Data Management](#test-data-management)
6. [Execution Schedule](#execution-schedule)
7. [Failure Analysis](#failure-analysis)

---

## E2E Testing Strategy

### Testing Tools

| Tool | Purpose | Version |
|------|---------|---------|
| **Playwright** | E2E test framework | 1.57+ |
| **@playwright/test** | Test runner | Latest |
| **Chromatic** | Visual regression | Latest |
| **axe-core** | Accessibility testing | Latest |

### Test Categories

| Category | Tag | Purpose | Frequency |
|----------|-----|---------|-----------|
| **Smoke Tests** | @smoke | Critical path validation | Every commit |
| **Regression** | @regression | Feature coverage | Daily |
| **Visual** | @visual | UI regression | Weekly |
| **Accessibility** | @a11y | WCAG compliance | Weekly |
| **Mobile** | @mobile | Responsive design | Weekly |
| **Performance** | @perf | Load times | Weekly |
| **Security** | @security | Common vulnerabilities | Monthly |

### Browser Coverage

| Browser | Version | Priority | Test Frequency |
|---------|---------|----------|----------------|
| **Chromium** | Latest | P0 | Every test run |
| **Firefox** | Latest | P1 | Daily |
| **WebKit** | Latest | P1 | Daily |
| **Mobile Chrome** | Latest | P2 | Weekly |
| **Mobile Safari** | Latest | P2 | Weekly |

---

## Test Scenarios

### StudyLoG.AI User Journeys

#### Cognitive Mill

```typescript
/**
 * E2E: Cognitive Mill Learning Journey
 *
 * @tags @smoke @studylog @cognitive-mill
 */

test.describe('Cognitive Mill - Learning Journey', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsTestUser(page);
    await navigateToCognitiveMill(page);
  });

  test('should complete full learning flow @smoke', async ({ page }) => {
    // 1. View available lessons
    await expect(page.locator('[data-testid="lesson-list"]')).toBeVisible();

    // 2. Select and start lesson
    await page.click('[data-testid="lesson-card"]:first-child');
    await page.click('[data-testid="start-lesson-btn"]');

    // 3. Navigate through lesson sections
    const sections = await page.locator('[data-testid="lesson-section"]').count();
    for (let i = 0; i < sections - 1; i++) {
      await page.click('[data-testid="next-section-btn"]');
      await expect(page.locator('[data-testid="section-progress"]')).toBeVisible();
    }

    // 4. Complete lesson
    await page.click('[data-testid="complete-lesson-btn"]');
    await expect(page.locator('[data-testid="completion-badge"]')).toBeVisible();

    // 5. Verify progress saved
    await page.reload();
    await expect(page.locator('[data-testid="lesson-completed-indicator"]')).toBeVisible();
  });

  test('should visualize token flow @regression', async ({ page }) => {
    await navigateToVisualization(page, 'token-flow');

    // Verify visualization loads
    await expect(page.locator('[data-testid="token-canvas"]')).toBeVisible();

    // Start a prediction
    await page.fill('[data-testid="text-input"]', 'test input');
    await page.click('[data-testid="predict-btn"]');

    // Verify token animation
    await expect(page.locator('[data-testid="token-animation"]')).toBeVisible();

    // Verify attention heatmap
    await expect(page.locator('[data-testid="attention-heatmap"]')).toBeVisible();
  });

  test('should handle quiz completion @regression', async ({ page }) => {
    // Navigate to quiz
    await page.click('[data-testid="start-quiz-btn"]');

    // Answer quiz questions
    const questions = await page.locator('[data-testid="quiz-question"]').count();
    for (let i = 0; i < questions; i++) {
      await page.click('[data-testid="quiz-option"]:first-child');
      await page.click('[data-testid="submit-answer-btn"]');
    }

    // Verify quiz completion
    await expect(page.locator('[data-testid="quiz-results"]')).toBeVisible();
    await expect(page.locator('[data-testid="quiz-score"]')).toContainText(/\d+/);
  });
});
```

#### Intelligence Ranch

```typescript
/**
 * E2E: Intelligence Ranch Agent Journey
 *
 * @tags @regression @studylog @intelligence-ranch
 */

test.describe('Intelligence Ranch - Agent Journey', () => {
  test('should create and train agent @regression', async ({ page }) => {
    await loginAsTestUser(page);
    await navigateToIntelligenceRanch(page);

    // Create new agent
    await page.click('[data-testid="create-agent-btn"]');
    await page.fill('[data-testid="agent-name"]', 'Test Agent');
    await page.selectOption('[data-testid="agent-type"]', 'zooplankton');
    await page.click('[data-testid="confirm-create-btn"]');

    // Configure agent traits
    await page.click('[data-testid="configure-traits-btn"]');
    await page.fill('[data-testid="curiosity-trait"]', '0.8');
    await page.fill('[data-testid="persistence-trait"]', '0.6');
    await page.click('[data-testid="save-traits-btn"]');

    // Start training
    await page.click('[data-testid="start-training-btn"]');

    // Wait for training progress
    await expect(page.locator('[data-testid="training-progress"]')).toBeVisible();
    await expect(page.locator('[data-testid="training-progress"]'))
      .toContainText('100%', { timeout: 30000 });

    // Verify agent trained
    await expect(page.locator('[data-testid="agent-status"]')).toContainText('trained');
  });

  test('should breed two agents @regression', async ({ page }) => {
    // Setup: Create two agents
    await createTestAgent(page, { name: 'Parent A', traits: { speed: 0.9 } });
    await createTestAgent(page, { name: 'Parent B', traits: { intelligence: 0.9 } });

    // Navigate to breeding
    await navigateToBreedingPen(page);
    await page.click('[data-testid="breed-agents-btn"]');

    // Select parents
    await page.click('[data-testid="select-parent-a"]');
    await page.click('text=Parent A');
    await page.click('[data-testid="select-parent-b"]');
    await page.click('text=Parent B');

    // Configure breeding
    await page.click('[data-testid="start-breeding-btn"]');

    // Verify offspring created
    await expect(page.locator('[data-testid="offspring-created"]')).toBeVisible();
    const offspringTraits = await page.locator('[data-testid="offspring-traits"]').textContent();
    expect(offspringTraits).toBeDefined();
  });
});
```

### DMLoG.AI User Journeys

#### DM Preparation

```typescript
/**
 * E2E: DMLoG DM Preparation Journey
 *
 * @tags @regression @dmlog @dm-prep
 */

test.describe('DMLoG - DM Preparation', () => {
  test('should create encounter from template @regression', async ({ page }) => {
    await loginAsDungeonMaster(page);
    await navigateToDMPrep(page);

    // Create new encounter
    await page.click('[data-testid="create-encounter-btn"]');
    await page.selectOption('[data-testid="encounter-template"]', 'goblin-ambush');

    // Customize encounter
    await page.fill('[data-testid="encounter-name"]', 'Custom Goblin Ambush');
    await page.fill('[data-testid="player-count"]', '4');
    await page.fill('[data-testid="party-level"]', '3');

    // Generate encounter
    await page.click('[data-testid="generate-encounter-btn"]');

    // Verify generated NPCs
    await expect(page.locator('[data-testid="npc-list"]')).toBeVisible();
    const npcCount = await page.locator('[data-testid="npc-card"]').count();
    expect(npcCount).toBeGreaterThan(0);

    // Save encounter
    await page.click('[data-testid="save-encounter-btn"]');
    await expect(page.locator('[data-testid="save-success"]')).toBeVisible();
  });

  test('should generate NPC with personality @regression', async ({ page }) => {
    await navigateToNPCGenerator(page);

    // Configure NPC
    await page.selectOption('[data-testid="npc-race"]', 'elf');
    await page.selectOption('[data-testid="npc-class"]', 'wizard');
    await page.fill('[data-testid="npc-level"]', '5');

    // Generate personality
    await page.click('[data-testid="generate-personality-btn"]');

    // Verify personality traits
    await expect(page.locator('[data-testid="personality-traits"]')).toBeVisible();
    await expect(page.locator('[data-testid="npc-backstory"]')).toBeVisible();

    // Add to encounter
    await page.click('[data-testid="add-to-encounter-btn"]');
  });
});
```

### Cross-Product Journeys

#### Memory Transfer

```typescript
/**
 * E2E: Cross-Product Memory Transfer
 *
 * @tags @smoke @cross-product @memory
 */

test.describe('Cross-Product - Memory Transfer', () => {
  test('should transfer memory from StudyLoG to DMLoG @smoke', async ({ page, context }) => {
    // Create memory in StudyLoG
    await gotoStudyLog(page);
    await loginAsTestUser(page);
    await createMemory(page, {
      content: 'Learned about neural networks',
      importance: 'high',
      tags: ['ai', 'learning'],
    });

    // Switch to DMLoG
    const dmlogPage = await context.newPage();
    await gotoDMLog(dmlogPage);
    await loginAsTestUser(dmlogPage);

    // Navigate to transferred memory
    await dmlogPage.click('[data-testid="cross-product-memories"]');
    await dmlogPage.click('[data-testid="import-memory-btn"]');

    // Verify memory available
    await expect(dmlogPage.locator('text=neural networks')).toBeVisible();
    await dmlogPage.click('[data-testid="confirm-import-btn"]');

    // Verify memory in DMLoG context
    await dmlogPage.click('[data-testid="my-memories"]');
    await expect(dmlogPage.locator('text=neural networks')).toBeVisible();
  });
});
```

---

## Test Environment Setup

### Environment Configuration

```typescript
// e2e/.env.defaults
BASE_URL=http://localhost:3000
TEST_ENV=local
API_URL=http://localhost:8787
WS_URL=ws://localhost:8787

# Test credentials
TEST_USER_EMAIL=test@superinstance.local
TEST_USER_PASSWORD=test-password-123
TEST_ADMIN_EMAIL=admin@superinstance.local
TEST_ADMIN_PASSWORD=admin-password-123

# External services (mocked)
OPENAI_API_KEY=mock-key-for-testing
ANTHROPIC_API_KEY=mock-key-for-testing
```

### Docker Compose for E2E

```yaml
# docker-compose.e2e.yml
version: '3.8'

services:
  e2e-test:
    build:
      context: .
      dockerfile: Dockerfile.e2e
    environment:
      - BASE_URL=http://app:3000
      - TEST_ENV=docker
    depends_on:
      - app
      - workers

  app:
    image: superinstance/app:latest
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=development

  workers:
    image: superinstance/workers:latest
    ports:
      - "8787:8787"
```

### Test Data Seeding

```typescript
// e2e/scripts/seed-test-data.ts
export async function seedTestData() {
  const client = getTestClient();

  // Create test users
  await client.users.create({
    email: 'test@superinstance.local',
    role: 'student',
    verified: true,
  });

  // Create test sessions
  await client.sessions.create({
    userId: 'test-user-id',
    phase: 'cognitive-mill',
    status: 'active',
  });

  // Create test content
  await client.lessons.create({
    title: 'Test Lesson',
    difficulty: 'beginner',
    sections: generateTestSections(5),
  });
}
```

---

## Page Object Model

### Base Page Class

```typescript
// e2e/pages/BasePage.ts
import { Page, Locator } from '@playwright/test';

export class BasePage {
  readonly page: Page;
  readonly url: string;

  constructor(page: Page, url: string) {
    this.page = page;
    this.url = url;
  }

  async goto(): Promise<void> {
    await this.page.goto(this.url);
    await this.waitForLoad();
  }

  async waitForLoad(): Promise<void> {
    await this.page.waitForLoadState('networkidle');
    await expect(this.page.locator('[data-testid="app-loaded"]')).toBeVisible();
  }

  async click(dataTestId: string): Promise<void> {
    await this.page.click(`[data-testid="${dataTestId}"]`);
  }

  async fill(dataTestId: string, value: string): Promise<void> {
    await this.page.fill(`[data-testid="${dataTestId}"]`, value);
  }

  async getText(dataTestId: string): Promise<string> {
    return await this.page.locator(`[data-testid="${dataTestId}"]`).textContent() || '';
  }

  async isVisible(dataTestId: string): Promise<boolean> {
    return await this.page.locator(`[data-testid="${data-testid}"]`).isVisible()
      .catch(() => false);
  }
}
```

### Cognitive Mill Page

```typescript
// e2e/pages/CognitiveMillPage.ts
import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';

export class CognitiveMillPage extends BasePage {
  constructor(page: Page) {
    super(page, '/learn/cognitive-mill');
  }

  // Locators
  readonly lessonList = this.page.locator('[data-testid="lesson-list"]');
  readonly startLessonBtn = this.page.locator('[data-testid="start-lesson-btn"]');
  readonly nextSectionBtn = this.page.locator('[data-testid="next-section-btn"]');
  readonly completeLessonBtn = this.page.locator('[data-testid="complete-lesson-btn"]');
  readonly completionBadge = this.page.locator('[data-testid="completion-badge"]');
  readonly progressBar = this.page.locator('[data-testid="progress-bar"]');

  // Actions
  async startLesson(lessonId: string): Promise<void> {
    await this.goto();
    await this.page.click(`[data-lesson-id="${lessonId}"]`);
    await this.startLessonBtn.click();
  }

  async nextSection(): Promise<void> {
    await this.nextSectionBtn.click();
    await this.page.waitForTimeout(500); // Wait for animation
  }

  async completeLesson(): Promise<void> {
    await this.completeLessonBtn.click();
    await expect(this.completionBadge).toBeVisible({ timeout: 5000 });
  }

  async getProgress(): Promise<number> {
    const progressText = await this.progressBar.getAttribute('aria-valuenow');
    return parseInt(progressText || '0');
  }

  async assertLessonCompleted(lessonId: string): Promise<void> {
    await expect(
      this.page.locator(`[data-lesson-id="${lessonId}"][data-completed="true"]`)
    ).toBeVisible();
  }
}
```

---

## Test Data Management

### Test Data Builders

```typescript
// e2e/fixtures/builders.ts
export class TestUserBuilder {
  private user: Partial<User> = {
    email: `test-${Date.now()}@superinstance.local`,
    verified: true,
    role: 'student',
  };

  withEmail(email: string): this {
    this.user.email = email;
    return this;
  }

  withRole(role: string): this {
    this.user.role = role;
    return this;
  }

  unverified(): this {
    this.user.verified = false;
    return this;
  }

  build(): User {
    return { ...this.user } as User;
  }
}

// Usage
const adminUser = new TestUserBuilder()
  .withRole('admin')
  .withEmail('admin@test.local')
  .build();
```

### Test Data Cleanup

```typescript
// e2e/helpers/cleanup.ts
export async function cleanupTestData(testId: string) {
  const client = getTestClient();

  // Clean up in order of dependencies
  await client.sessions.delete({ testId });
  await client.agents.delete({ testId });
  await client.memories.delete({ testId });
  await client.users.delete({ testId });
}

// Use in test afterEach
test.afterEach(async ({}, testInfo) => {
  await cleanupTestData(testInfo.parallelIndex);
});
```

---

## Execution Schedule

### CI/CD Pipeline

```yaml
# .github/workflows/e2e.yml
name: E2E Tests

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]
  schedule:
    - cron: '0 6 * * *'  # Daily at 6 AM UTC

jobs:
  smoke:
    name: Smoke Tests
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: 18
      - run: pnpm install
      - run: pnpm install:browsers
      - run: pnpm test:e2e --project=chromium --grep @smoke

  regression:
    name: Regression Tests
    runs-on: ubuntu-latest
    timeout-minutes: 60
    needs: smoke
    steps:
      - run: pnpm test:e2e --project=chromium --grep @regression

  cross-browser:
    name: Cross Browser Tests
    runs-on: ubuntu-latest
    timeout-minutes: 90
    needs: smoke
    strategy:
      matrix:
        browser: [firefox, webkit]
    steps:
      - run: pnpm test:e2e --project=${{ matrix.browser }}

  visual:
    name: Visual Regression
    runs-on: ubuntu-latest
    timeout-minutes: 30
    steps:
      - run: pnpm test:e2e --grep @visual

  accessibility:
    name: Accessibility Tests
    runs-on: ubuntu-latest
    timeout-minutes: 30
    steps:
      - run: pnpm test:e2e --grep @a11y
```

### Local Development

```bash
# Run all E2E tests
pnpm test:e2e

# Run smoke tests only
pnpm test:e2e --grep @smoke

# Run specific file
pnpm test:e2e cognitive-mill-learning.spec.ts

# Run with UI
pnpm test:e2e:ui

# Debug mode
pnpm test:e2e:debug

# Run specific browser
pnpm test:e2e --project=firefox

# Run with trace on failure
pnpm test:e2e --trace on

# Run in headed mode
pnpm test:e2e:headed
```

---

## Failure Analysis

### Flaky Test Detection

```typescript
// e2e/utils/flaky-detection.ts
export interface TestResult {
  test: string;
  passed: boolean;
  duration: number;
  retry: number;
  error?: string;
}

export class FlakyTestDetector {
  private results: Map<string, TestResult[]> = new Map();

  record(result: TestResult): void {
    const existing = this.results.get(result.test) || [];
    existing.push(result);
    this.results.set(result.test, existing);
  }

  isFlaky(testName: string): boolean {
    const results = this.results.get(testName) || [];
    if (results.length < 3) return false;

    const failures = results.filter(r => !r.passed).length;
    return failures > 0 && failures < results.length;
  }

  getFlakyTests(): string[] {
    return Array.from(this.results.keys())
      .filter(name => this.isFlaky(name));
  }
}
```

### Screenshot Comparison

```typescript
// e2e/utils/visual-comparison.ts
export async function compareScreenshots(
  page: Page,
  name: string,
  options: { threshold?: number } = {}
) {
  const screenshot = await page.screenshot({ fullPage: true });

  const baseline = await loadBaselineScreenshot(name);
  const diff = await compareImages(screenshot, baseline, options);

  if (diff.pixelCount > options.threshold || 0) {
    // Save diff for review
    await saveDiffScreenshot(name, diff);
    throw new Error(`Visual diff exceeded threshold: ${diff.pixelCount} pixels`);
  }
}
```

### Test Report Analysis

```typescript
// e2e/scripts/analyze-results.ts
export interface TestAnalysis {
  totalTests: number;
  passed: number;
  failed: number;
  flaky: number;
  skipped: number;
  duration: number;
  slowestTests: string[];
  failures: TestFailure[];
}

export async function analyzeTestResults(resultsPath: string): Promise<TestAnalysis> {
  const results = await loadTestResults(resultsPath);

  return {
    totalTests: results.stats.expected,
    passed: results.stats.expected - results.stats.failed,
    failed: results.stats.failed,
    flaky: detectFlakyTests(results),
    skipped: results.stats.skipped,
    duration: results.stats.duration,
    slowestTests: getSlowestTests(results, 10),
    failures: analyzeFailures(results),
  };
}
```

---

## Visual Regression Testing

### Screenshot Strategy

| Page Type | Frequency | Viewports | Threshold |
|-----------|-----------|-----------|-----------|
| **Dashboard** | Weekly | Desktop, Tablet, Mobile | 0.1% |
| **Lesson View** | Weekly | Desktop, Tablet | 0.1% |
| **Agent Editor** | Weekly | Desktop | 0.15% |
| **Settings** | Monthly | Desktop, Tablet | 0.1% |
| **Mobile Views** | Weekly | Mobile only | 0.15% |

### Visual Test Example

```typescript
test('should match dashboard screenshot @visual', async ({ page }) => {
  const dashboard = new DashboardPage(page);
  await dashboard.goto();

  // Wait for all content to load
  await expect(page.locator('[data-testid="dashboard-loaded"]')).toBeVisible();

  // Take screenshot
  await expect(page).toHaveScreenshot('dashboard.png', {
    fullPage: true,
    maxDiffPixels: 500,
    animations: 'disabled',
  });
});
```

---

## Accessibility Testing

### A11y Test Standards

WCAG 2.1 Level AA compliance for all major user flows:

```typescript
test('should be accessible @a11y', async ({ page }) => {
  const cognitiveMill = new CognitiveMillPage(page);
  await cognitiveMill.goto();

  // Run axe-core
  const accessibilityScanResults = await new AxeBuilder({ page })
    .include('[data-testid="lesson-list"]')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();

  expect(accessibilityScanResults.violations).toEqual([]);
});

test('should be keyboard navigable @a11y', async ({ page }) => {
  await page.goto('/learn/cognitive-mill');

  // Tab through interactive elements
  const tabCount = 10;
  for (let i = 0; i < tabCount; i++) {
    await page.keyboard.press('Tab');

    const focused = await page.evaluate(() => document.activeElement);
    expect(focused?.tagName).toMatch(/^(A|BUTTON|INPUT|SELECT|TEXTAREA)$/);
  }
});
```

---

## Mobile Testing

### Mobile Test Strategy

| Device | Viewport | Orientation | Frequency |
|--------|----------|-------------|-----------|
| **iPhone 13 Pro** | 390x844 | Portrait | Weekly |
| **iPhone 13 Pro** | 390x844 | Landscape | Weekly |
| **iPad Pro** | 1024x1366 | Portrait | Monthly |
| **iPad Pro** | 1024x1366 | Landscape | Monthly |

### Mobile Test Example

```typescript
test('should work on mobile @mobile', async ({ page }) => {
  // Set mobile viewport
  await page.setViewportSize({ width: 390, height: 844 });

  const cognitiveMill = new CognitiveMillPage(page);
  await cognitiveMill.goto();

  // Mobile-specific UI
  await expect(page.locator('[data-testid="mobile-nav"]')).toBeVisible();

  // Touch interactions
  await page.tap('[data-testid="lesson-card"]:first-child');
  await expect(page.locator('[data-testid="lesson-detail"]')).toBeVisible();
});
```

---

## E2E Test Coverage Targets

| Feature Area | Current | Q2 2026 | Q4 2026 |
|--------------|---------|---------|---------|
| **Authentication** | 60% | 85% | 95% |
| **Cognitive Mill** | 40% | 75% | 85% |
| **Intelligence Ranch** | 20% | 65% | 75% |
| **Sitka Sound** | 10% | 50% | 65% |
| **Bazaar** | 30% | 70% | 80% |
| **Settings** | 40% | 70% | 80% |
| **Cross-Product** | 15% | 50% | 65% |
| **OVERALL** | 25% | 65% | 75% |

---

## Document References

- [Testing Roadmap](./TESTING_2026_ROADMAP.md)
- [Testing Standards](./TESTING_STANDARDS.md)
- [Coverage Targets](./COVERAGE_TARGETS.md)
- [Performance Test Plan](./PERFORMANCE_TEST_PLAN.md)

---

**Change History**

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-01-11 | QA Team | Initial E2E test plan |

---

**Next Review**: 2026-04-01
