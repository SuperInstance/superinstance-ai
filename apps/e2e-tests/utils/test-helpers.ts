import { Page, Locator, expect } from '@playwright/test';

/**
 * Test Helper Utilities
 *
 * Common helper functions used across E2E tests
 */

// ============================================================================
// Authentication Helpers
// ============================================================================

export interface LoginCredentials {
  email: string;
  password: string;
}

/**
 * Login with email and password
 */
export async function login(
  page: Page,
  credentials: LoginCredentials
): Promise<void> {
  await page.goto('/auth/login');
  await page.fill('[data-testid="login-email"]', credentials.email);
  await page.fill('[data-testid="login-password"]', credentials.password);
  await page.click('[data-testid="login-submit"]');

  // Wait for navigation to dashboard
  await page.waitForURL('/dashboard', { timeout: 10000 });
}

/**
 * Logout from the application
 */
export async function logout(page: Page): Promise<void> {
  await page.click('[data-testid="user-menu"]');
  await page.click('[data-testid="logout-button"]');
  await page.waitForURL('/auth/login');
}

/**
 * Login with test user (shortcut)
 */
export async function loginAsTestUser(page: Page): Promise<void> {
  await login(page, {
    email: 'test-user@example.com',
    password: 'TestPassword123!',
  });
}

/**
 * Login as admin user
 */
export async function loginAsAdmin(page: Page): Promise<void> {
  await login(page, {
    email: 'admin@example.com',
    password: 'AdminPassword123!',
  });
}

// ============================================================================
// Navigation Helpers
// ============================================================================

/**
 * Navigate to Cognitive Mill
 */
export async function navigateToCognitiveMill(page: Page): Promise<void> {
  await page.goto('/learn/cognitive-mill');
  await expect(page.locator('[data-testid="cognitive-mill-page"]')).toBeVisible();
}

/**
 * Navigate to Agents page
 */
export async function navigateToAgents(page: Page): Promise<void> {
  await page.goto('/agents');
  await expect(page.locator('[data-testid="agents-page"]')).toBeVisible();
}

/**
 * Navigate to Bazaar
 */
export async function navigateToBazaar(page: Page): Promise<void> {
  await page.goto('/bazaar');
  await expect(page.locator('[data-testid="bazaar-page"]')).toBeVisible();
}

/**
 * Navigate to Settings
 */
export async function navigateToSettings(page: Page): Promise<void> {
  await page.goto('/settings');
  await expect(page.locator('[data-testid="settings-page"]')).toBeVisible();
}

// ============================================================================
// Wait Helpers
// ============================================================================

/**
 * Wait for loading state to complete
 */
export async function waitForLoading(
  page: Page,
  selector = '[data-testid="loading"]'
): Promise<void> {
  const loader = page.locator(selector);
  if (await loader.count() > 0) {
    await expect(loader).not.toBeVisible({ timeout: 15000 });
  }
}

/**
 * Wait for API request to complete
 */
export async function waitForApiCall(
  page: Page,
  urlPattern: RegExp
): Promise<void> {
  await page.waitForResponse(
    (response) => response.url().match(urlPattern) !== null,
    { timeout: 30000 }
  );
}

/**
 * Wait for element to be stable (not moving/changing)
 */
export async function waitForStable(
  locator: Locator,
  timeout = 5000
): Promise<void> {
  const box = await locator.boundingBox();
  if (!box) throw new Error('Element not visible');

  const startTime = Date.now();
  while (Date.now() - startTime < timeout) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    const newBox = await locator.boundingBox();
    if (newBox && box.x === newBox.x && box.y === newBox.y) {
      return;
    }
  }
}

// ============================================================================
// Cognitive Mill Helpers
// ============================================================================

/**
 * Complete all sections of a lesson
 */
export async function completeLessonSections(
  page: Page,
  sectionCount: number
): Promise<void> {
  for (let i = 0; i < sectionCount; i++) {
    // Wait for section to load
    await expect(
      page.locator(`[data-testid="lesson-section-${i}"]`)
    ).toBeVisible();

    // Click next button to complete section
    const nextButton = page.locator('[data-testid="lesson-next-btn"]');
    if (await nextButton.count() > 0) {
      await nextButton.click();
    }
  }
}

/**
 * Start a quiz
 */
export async function startQuiz(page: Page, quizId: string): Promise<void> {
  await page.click(`[data-testid="quiz-${quizId}"]`);
  await expect(page.locator('[data-testid="quiz-active"]')).toBeVisible();
}

/**
 * Answer a quiz question
 */
export async function answerQuestion(
  page: Page,
  questionIndex: number,
  answerIndex: number
): Promise<void> {
  const answerSelector = `[data-testid="question-${questionIndex}-answer-${answerIndex}"]`;
  await page.click(answerSelector);
}

/**
 * Complete quiz with specified answers
 */
export async function completeQuiz(
  page: Page,
  answers: number[]
): Promise<void> {
  for (let i = 0; i < answers.length; i++) {
    await answerQuestion(page, i, answers[i]);
    await page.click('[data-testid="quiz-next"]');

    // Check if quiz is complete
    const nextButton = page.locator('[data-testid="quiz-next"]');
    if (!(await nextButton.count())) {
      break;
    }
  }

  // Wait for results
  await expect(page.locator('[data-testid="quiz-results"]')).toBeVisible();
}

/**
 * Complete quiz with all correct answers (assuming first option is correct)
 */
export async function completeQuizPerfectly(
  page: Page,
  questionCount: number
): Promise<void> {
  await completeQuiz(page, Array(questionCount).fill(0));
}

// ============================================================================
// Agent Helpers
// ============================================================================

/**
 * Create a new agent
 */
export async function createAgent(
  page: Page,
  agentConfig: {
    name: string;
    type: string;
    description: string;
  }
): Promise<void> {
  await page.click('[data-testid="create-agent-btn"]');
  await page.fill('[data-testid="agent-name-input"]', agentConfig.name);
  await page.selectOption('[data-testid="agent-type-select"]', agentConfig.type);
  await page.fill('[data-testid="agent-description-input"]', agentConfig.description);
  await page.click('[data-testid="agent-create-submit"]');

  await expect(page.locator('[data-testid="agent-created-toast"]')).toBeVisible();
}

/**
 * Start training an agent
 */
export async function startAgentTraining(
  page: Page,
  agentId: string,
  datasetId: string
): Promise<void> {
  await page.click(`[data-testid="agent-${agentId}-actions"]`);
  await page.click('[data-testid="train-agent-btn"]');
  await page.selectOption('[data-testid="training-dataset-select"]', datasetId);
  await page.click('[data-testid="start-training-btn"]');

  await expect(page.locator('[data-testid="training-started-toast"]')).toBeVisible();
}

/**
 * Wait for training to complete
 */
export async function waitForTrainingComplete(
  page: Page,
  agentId: string,
  timeout = 120000
): Promise<void> {
  const statusLocator = page.locator(`[data-testid="agent-${agentId}-training-status"]`);
  await expect(statusLocator).toContainText('completed', { timeout });
}

/**
 * Select two agents for breeding
 */
export async function selectAgentsForBreeding(
  page: Page,
  agent1Id: string,
  agent2Id: string
): Promise<void> {
  await page.goto('/agents/breed');
  await page.click(`[data-testid="breed-select-agent1"]`);
  await page.click(`[data-testid="agent-option-${agent1Id}"]`);

  await page.click(`[data-testid="breed-select-agent2"]`);
  await page.click(`[data-testid="agent-option-${agent2Id}"]`);
}

// ============================================================================
// Bazaar Helpers
// ============================================================================

/**
 * Search for content in Bazaar
 */
export async function searchBazaar(page: Page, query: string): Promise<void> {
  await page.fill('[data-testid="bazaar-search-input"]', query);
  await page.press('[data-testid="bazaar-search-input"]', 'Enter');
  await waitForLoading(page);
}

/**
 * Filter Bazaar content by category
 */
export async function filterBazaarByCategory(
  page: Page,
  category: string
): Promise<void> {
  await page.click('[data-testid="bazaar-filter-btn"]');
  await page.click(`[data-testid="category-${category}"]`);
  await waitForLoading(page);
}

/**
 * Preview an asset in Bazaar
 */
export async function previewAsset(page: Page, assetId: string): Promise<void> {
  await page.click(`[data-testid="asset-${assetId}"]`);
  await expect(page.locator('[data-testid="asset-preview-modal"]')).toBeVisible();
}

/**
 * Install an asset from Bazaar
 */
export async function installAsset(
  page: Page,
  assetId: string,
  version?: string
): Promise<void> {
  await previewAsset(page, assetId);

  if (version) {
    await page.selectOption('[data-testid="version-select"]', version);
  }

  await page.click('[data-testid="install-asset-btn"]');
  await expect(page.locator('[data-testid="install-progress"]')).toBeVisible();

  // Wait for installation to complete
  await expect(page.locator('[data-testid="install-complete-toast"]')).toBeVisible({
    timeout: 60000,
  });
}

/**
 * Rate an asset
 */
export async function rateAsset(
  page: Page,
  assetId: string,
  rating: number
): Promise<void> {
  await previewAsset(page, assetId);
  await page.click('[data-testid="reviews-tab"]');

  // Click the star rating
  for (let i = 0; i < rating; i++) {
    await page.click(`[data-testid="rating-star-${i + 1}"]`);
  }

  await page.fill('[data-testid="review-text"]', 'Great asset!');
  await page.click('[data-testid="submit-review-btn"]');

  await expect(page.locator('[data-testid="review-submitted-toast"]')).toBeVisible();
}

// ============================================================================
// Settings Helpers
// ============================================================================

/**
 * Configure API key for a provider
 */
export async function configureApiKey(
  page: Page,
  provider: string,
  apiKey: string
): Promise<void> {
  await page.goto('/settings/api-keys');
  await page.click(`[data-testid="provider-${provider}-configure"]`);
  await page.fill('[data-testid="api-key-input"]', apiKey);
  await page.click('[data-testid="save-api-key-btn"]');

  await expect(page.locator('[data-testid="api-key-saved-toast"]')).toBeVisible();
}

/**
 * Configure fallback chain for model router
 */
export async function configureFallbackChain(
  page: Page,
  models: string[]
): Promise<void> {
  await page.goto('/settings/model-router');
  await page.click('[data-testid="edit-fallback-chain"]');

  for (let i = 0; i < models.length; i++) {
    await page.selectOption(
      `[data-testid="fallback-position-${i}"]`,
      models[i]
    );
  }

  await page.click('[data-testid="save-fallback-chain"]');
  await expect(page.locator('[data-testid="fallback-saved-toast"]')).toBeVisible();
}

/**
 * Set cost alert threshold
 */
export async function setCostAlert(
  page: Page,
  threshold: number,
  period: 'daily' | 'weekly' | 'monthly'
): Promise<void> {
  await page.goto('/settings/cost-alerts');
  await page.fill('[data-testid="cost-threshold-input"]', threshold.toString());
  await page.selectOption('[data-testid="cost-period-select"]', period);
  await page.click('[data-testid="save-cost-alert-btn"]');

  await expect(page.locator('[data-testid="cost-alert-saved-toast"]')).toBeVisible();
}

/**
 * Export settings
 */
export async function exportSettings(page: Page): Promise<object> {
  await page.goto('/settings/export');
  await page.click('[data-testid="export-settings-btn"]');

  // Wait for download
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.click('[data-testid="confirm-export"]'),
  ]);

  const content = await download.createReadStream();
  const text = await streamToString(content);
  return JSON.parse(text);
}

/**
 * Stream to string helper
 */
async function streamToString(stream: NodeJS.ReadableStream): Promise<string> {
  const chunks: Buffer[] = [];
  return new Promise((resolve, reject) => {
    stream.on('data', (chunk) => chunks.push(chunk));
    stream.on('error', reject);
    stream.on('end', () => resolve(Buffer.concat(chunks).toString()));
  });
}

/**
 * Import settings
 */
export async function importSettings(
  page: Page,
  settings: object
): Promise<void> {
  await page.goto('/settings/import');
  await page.click('[data-testid="import-settings-btn"]');

  // Create file for upload
  const fileContent = JSON.stringify(settings, null, 2);
  const fileBuffer = Buffer.from(fileContent);

  const fileChooserPromise = page.waitForEvent('filechooser');
  await page.click('[data-testid="select-import-file"]');
  const fileChooser = await fileChooserPromise;
  await fileChooser.setFiles({
    name: 'settings.json',
    mimeType: 'application/json',
    buffer: fileBuffer,
  });

  await page.click('[data-testid="confirm-import"]');
  await expect(page.locator('[data-testid="import-complete-toast"]')).toBeVisible();
}

/**
 * Toggle dark mode
 */
export async function toggleDarkMode(page: Page): Promise<void> {
  await page.goto('/settings/appearance');
  await page.click('[data-testid="dark-mode-toggle"]');

  // Wait for theme change
  await page.waitForTimeout(500);
}

// ============================================================================
// Accessibility Helpers
// ============================================================================

/**
 * Check accessibility using axe-core
 */
export async function checkAccessibility(
  page: Page,
  context?: string
): Promise<void> {
  const violations = await page.evaluate(() => {
    // @ts-ignore - axe-core injected globally
    return axe.run();
  });

  if (violations.length > 0) {
    console.error(
      `Accessibility violations found${context ? ` in ${context}` : ''}:`,
      violations
    );
  }

  expect(violations).toHaveLength(0);
}

/**
 * Check keyboard navigation
 */
export async function checkKeyboardNavigation(
  page: Page,
  selector: string
): Promise<void> {
  const element = page.locator(selector);
  await element.focus();

  const isFocused = await element.evaluate((el) => document.activeElement === el);
  expect(isFocused).toBe(true);
}

// ============================================================================
// Visual Regression Helpers
// ============================================================================

/**
 * Take a screenshot with specific options
 */
export async function takeScreenshot(
  page: Page,
  name: string,
  options: {
    fullPage?: boolean;
    clip?: { x: number; y: number; width: number; height: number };
  } = {}
): Promise<void> {
  await page.screenshot({
    path: `test-results/screenshots/${name}.png`,
    ...options,
  });
}

/**
 * Compare screenshot to baseline
 */
export async function compareScreenshot(
  page: Page,
  name: string,
  maxDiffPixels = 100
): Promise<void> {
  await expect(page).toHaveScreenshot(`${name}.png`, {
    maxDiffPixels,
  });
}

// ============================================================================
// Mobile Helpers
// ============================================================================

/**
 * Check if viewport is mobile size
 */
export function isMobileViewport(viewport: { width: number }): boolean {
  return viewport.width < 768;
}

/**
 * Open mobile menu
 */
export async function openMobileMenu(page: Page): Promise<void> {
  const viewport = page.viewportSize();
  if (viewport && isMobileViewport(viewport)) {
    await page.click('[data-testid="mobile-menu-btn"]');
    await expect(page.locator('[data-testid="mobile-menu"]')).toBeVisible();
  }
}

/**
 * Swipe gesture (for mobile)
 */
export async function swipe(
  page: Page,
  selector: string,
  direction: 'left' | 'right' | 'up' | 'down'
): Promise<void> {
  const element = page.locator(selector);
  const box = await element.boundingBox();
  if (!box) throw new Error('Element not visible');

  const startX = box.x + box.width / 2;
  const startY = box.y + box.height / 2;
  let endX = startX;
  let endY = startY;

  switch (direction) {
    case 'left':
      endX = box.x;
      break;
    case 'right':
      endX = box.x + box.width;
      break;
    case 'up':
      endY = box.y;
      break;
    case 'down':
      endY = box.y + box.height;
      break;
  }

  await page.touchscreen.tap(startX, startY);
  await page.mouse.down();
  await page.mouse.move(endX, endY);
  await page.mouse.up();
}

// ============================================================================
// Storage Helpers
// ============================================================================

/**
 * Clear all local storage
 */
export async function clearStorage(page: Page): Promise<void> {
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
}

/**
 * Get item from local storage
 */
export async function getStorageItem(
  page: Page,
  key: string
): Promise<string | null> {
  return await page.evaluate((k) => localStorage.getItem(k), key);
}

/**
 * Set item in local storage
 */
export async function setStorageItem(
  page: Page,
  key: string,
  value: string
): Promise<void> {
  await page.evaluate(
    ({ k, v }) => localStorage.setItem(k, v),
    { k: key, v: value }
  );
}

/**
 * Get all items from local storage
 */
export async function getAllStorage(page: Page): Promise<Record<string, string>> {
  return await page.evaluate(() => {
    const items: Record<string, string> = {};
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key) {
        items[key] = localStorage.getItem(key) || '';
      }
    }
    return items;
  });
}

// ============================================================================
// Network Helpers
// ============================================================================

/**
 * Mock network delay
 */
export async function mockNetworkDelay(page: Page, delayMs: number): Promise<void> {
  await page.route('**/*', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    route.continue();
  });
}

/**
 * Mock network offline
 */
export async function goOffline(page: Page): Promise<void> {
  await page.context().setOffline(true);
}

/**
 * Mock network online
 */
export async function goOnline(page: Page): Promise<void> {
  await page.context().setOffline(false);
}

/**
 * Intercept and mock API response
 */
export async function mockApiResponse(
  page: Page,
  urlPattern: string,
  response: object
): Promise<void> {
  await page.route(urlPattern, (route) => {
    route.fulfill({
      status: 200,
      body: JSON.stringify(response),
      headers: {
        'Content-Type': 'application/json',
      },
    });
  });
}

// ============================================================================
// Assertion Helpers
// ============================================================================

/**
 * Assert element is visible and has text
 */
export async function assertTextVisible(
  page: Page,
  selector: string,
  text: string
): Promise<void> {
  await expect(page.locator(selector)).toBeVisible();
  await expect(page.locator(selector)).toContainText(text);
}

/**
 * Assert toast notification appears
 */
export async function assertToast(
  page: Page,
  message: string
): Promise<void> {
  await expect(page.locator('[data-testid="toast"]')).toBeVisible();
  await expect(page.locator('[data-testid="toast"]')).toContainText(message);
}

/**
 * Assert URL matches pattern
 */
export async function assertURL(
  page: Page,
  pattern: RegExp
): Promise<void> {
  await expect(page).toHaveURL(pattern);
}

/**
 * Assert page title
 */
export async function assertPageTitle(
  page: Page,
  title: string
): Promise<void> {
  await expect(page).toHaveTitle(new RegExp(title, 'i'));
}
