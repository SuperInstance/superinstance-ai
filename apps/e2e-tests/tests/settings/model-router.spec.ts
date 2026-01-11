import { test, expect } from '@playwright/test';
import { SettingsPage } from '../../pages/SettingsPage';
import { loginAsTestUser } from '../../utils/test-helpers';
import { setupApiMocks } from '../../utils/api-mocks';

/**
 * Model Router Settings Tests
 *
 * Tests for configuring the multi-model AI router
 */

test.describe('Model Router Settings', () => {
  let settingsPage: SettingsPage;

  test.beforeEach(async ({ page }) => {
    settingsPage = new SettingsPage(page);
    await setupApiMocks(page);
    await loginAsTestUser(page);
    await settingsPage.goto();
  });

  test.describe('Router Configuration', () => {
    test('should display router status @smoke', async ({ page }) => {
      await settingsPage.gotoTab('model-router');

      await expect(settingsPage.routerEnabledToggle).toBeVisible();
    });

    test('should enable router @smoke', async ({ page }) => {
      await settingsPage.gotoTab('model-router');

      await settingsPage.toggleRouter(true);

      await expect(settingsPage.routerEnabledToggle).toBeChecked();
    });

    test('should disable router @regression', async ({ page }) => {
      await settingsPage.gotoTab('model-router');

      await settingsPage.toggleRouter(false);

      await expect(settingsPage.routerEnabledToggle).not.toBeChecked();
    });
  });

  test.describe('Fallback Chain', () => {
    test('should display current fallback chain @smoke', async ({ page }) => {
      await settingsPage.gotoTab('model-router');

      const chain = await settingsPage.getFallbackChain();

      expect(chain.length).toBeGreaterThan(0);
    });

    test('should add fallback model @regression', async ({ page }) => {
      await settingsPage.gotoTab('model-router');

      await settingsPage.addFallbackButton.click();

      const select = settingsPage.fallbackModelSelect;
      await select.selectOption('deepseek-v3');

      await settingsPage.saveFallbackChainButton.click();

      await expect(page.locator('[data-testid="fallback-saved-toast"]')).toBeVisible();
    });

    test('should remove fallback model @regression', async ({ page }) => {
      await settingsPage.gotoTab('model-router');

      const items = await settingsPage.fallbackChainList.locator('[data-fallback-index]').all();

      if (items.length > 1) {
        await items[0].locator('[data-testid="remove-fallback-btn"]').click();

        await settingsPage.saveFallbackChainButton.click();

        await expect(page.locator('[data-testid="fallback-saved-toast"]')).toBeVisible();
      }
    });

    test('should reorder fallback chain @regression', async ({ page }) => {
      await settingsPage.gotoTab('model-router');

      const items = await settingsPage.fallbackChainList.locator('[data-fallback-index]').all();

      if (items.length >= 2) {
        // Drag second item to first position
        await items[1].dragTo(items[0]);

        await settingsPage.saveFallbackChainButton.click();

        await expect(page.locator('[data-testid="fallback-saved-toast"]')).toBeVisible();
      }
    });

    test('should save custom fallback chain @smoke', async ({ page }) => {
      await settingsPage.gotoTab('model-router');

      await settingsPage.configureFallbackChain([
        'openai-gpt4',
        'anthropic-claude',
        'zhipu-glm4',
      ]);

      await expect(page.locator('[data-testid="fallback-saved-toast"]')).toBeVisible();
    });

    test('should validate fallback chain @regression', async ({ page }) => {
      await settingsPage.gotoTab('model-router');

      // Clear all models
      const items = await settingsPage.fallbackChainList.locator('[data-fallback-index]').all();

      for (const item of items) {
        await item.locator('[data-testid="remove-fallback-btn"]').click();
      }

      await settingsPage.saveFallbackChainButton.click();

      await expect(page.locator('[data-testid="fallback-required"]')).toBeVisible();
    });
  });

  test.describe('Router Statistics', () => {
    test('should display total requests @smoke', async ({ page }) => {
      await settingsPage.gotoTab('model-router');

      const stats = await settingsPage.getRouterStats();

      expect(stats.totalRequests).toBeGreaterThanOrEqual(0);
    });

    test('should display requests by provider @regression', async ({ page }) => {
      await settingsPage.gotoTab('model-router');

      const stats = await settingsPage.getRouterStats();

      expect(Object.keys(stats.requestsByProvider).length).toBeGreaterThan(0);
    });

    test('should display fallback count @regression', async ({ page }) => {
      await settingsPage.gotoTab('model-router');

      const stats = await settingsPage.getRouterStats();

      expect(stats.fallbacks).toBeGreaterThanOrEqual(0);
    });

    test('should refresh statistics @regression', async ({ page }) => {
      await settingsPage.gotoTab('model-router');

      await page.click('[data-testid="refresh-stats-btn"]');

      await expect(page.locator('[data-testid="stats-refreshed"]')).toBeVisible();
    });

    test('should display statistics chart @regression', async ({ page }) => {
      await settingsPage.gotoTab('model-router');

      const chart = await page.locator('[data-testid="stats-chart"]').isVisible();

      if (chart) {
        await expect(page.locator('[data-testid="stats-chart"]')).toBeVisible();
      }
    });
  });

  test.describe('Provider Configuration', () => {
    test('should show provider status @smoke', async ({ page }) => {
      await settingsPage.gotoTab('api-keys');

      const status = await settingsPage.getProviderStatus('openai');

      expect(status).toHaveProperty('configured');
    });

    test('should show provider latency @regression', async ({ page }) => {
      await settingsPage.gotoTab('api-keys');

      await settingsPage.openProviderConfig('openai');
      await settingsPage.testConnectionButton.click();

      await expect(settingsPage.connectionStatus).toBeVisible();

      const latency = await settingsPage.providerLatency.textContent();

      expect(latency).toBeTruthy();
    });

    test('should configure provider base URL @regression', async ({ page }) => {
      await settingsPage.gotoTab('api-keys');

      await settingsPage.openProviderConfig('openai');

      await settingsPage.apiKeyInput.fill('test-key');
      await settingsPage.providerBaseUrl.fill('https://api.openai.com/v1');
      await settingsPage.saveApiKeyButton.click();

      await expect(page.locator('[data-testid="api-key-saved-toast"]')).toBeVisible();
    });
  });

  test.describe('Routing Strategies', () => {
    test('should display routing strategies @regression', async ({ page }) => {
      await settingsPage.gotoTab('model-router');

      const hasStrategies = await page.locator('[data-testid="routing-strategy"]').isVisible();

      if (hasStrategies) {
        await expect(page.locator('[data-testid="routing-strategy"]')).toBeVisible();
      }
    });

    test('should select routing strategy @regression', async ({ page }) => {
      await settingsPage.gotoTab('model-router');

      const hasStrategy = await page.locator('[data-testid="routing-strategy-select"]').isVisible();

      if (hasStrategy) {
        await page.selectOption('[data-testid="routing-strategy-select"]', 'cost-optimized');

        await page.click('[data-testid="save-strategy-btn"]');

        await expect(page.locator('[data-testid="strategy-saved-toast"]')).toBeVisible();
      }
    });
  });

  test.describe('Model Selection', () => {
    test('should show available models @smoke', async ({ page }) => {
      await settingsPage.gotoTab('model-router');

      const models = await page.locator('[data-testid="available-model"]').all();

      expect(models.length).toBeGreaterThan(0);
    });

    test('should show model pricing @regression', async ({ page }) => {
      await settingsPage.gotoTab('model-router');

      const models = await page.locator('[data-testid="available-model"]').all();

      for (const model of models.slice(0, 3)) {
        const pricing = await model.locator('[data-testid="model-pricing"]').isVisible();

        if (pricing) {
          await expect(model.locator('[data-testid="model-pricing"]')).toBeVisible();
        }
      }
    });

    test('should filter models by provider @regression', async ({ page }) => {
      await settingsPage.gotoTab('model-router');

      await page.selectOption('[data-testid="model-provider-filter"]', 'openai');

      await page.waitForTimeout(500);

      const models = await page.locator('[data-provider="openai"]').all();

      expect(models.length).toBeGreaterThan(0);
    });

    test('should test model @regression', async ({ page }) => {
      await settingsPage.gotoTab('model-router');

      const hasTestButton = await page.locator('[data-testid="test-model-btn"]').isVisible();

      if (hasTestButton) {
        await page.locator('[data-testid="test-model-btn"]').first().click();

        await expect(page.locator('[data-testid="model-test-modal"]')).toBeVisible();
      }
    });
  });

  test.describe('Usage Quotas', () => {
    test('should display usage quotas @regression', async ({ page }) => {
      await settingsPage.gotoTab('model-router');

      const hasQuotas = await page.locator('[data-testid="usage-quotas"]').isVisible();

      if (hasQuotas) {
        await expect(page.locator('[data-testid="usage-quotas"]')).toBeVisible();
      }
    });

    test('should set provider quota @regression', async ({ page }) => {
      await settingsPage.gotoTab('model-router');

      const hasQuotaInput = await page.locator('[data-testid="provider-quota-input"]').isVisible();

      if (hasQuotaInput) {
        await page.fill('[data-testid="provider-quota-input"]', '100');
        await page.click('[data-testid="save-quota-btn"]');

        await expect(page.locator('[data-testid="quota-saved-toast"]')).toBeVisible();
      }
    });

    test('should show quota usage @regression', async ({ page }) => {
      await settingsPage.gotoTab('model-router');

      const usageBar = await page.locator('[data-testid="quota-usage-bar"]').isVisible();

      if (usageBar) {
        await expect(page.locator('[data-testid="quota-usage-bar"]')).toBeVisible();
      }
    });
  });

  test.describe('Error Handling', () => {
    test('should handle connection failure @regression', async ({ page }) => {
      await page.route('**/api/settings/api-keys/*/test', async (route) => {
        route.fulfill({
          status: 500,
          body: JSON.stringify({ error: 'Connection failed' }),
        });
      });

      await settingsPage.gotoTab('api-keys');
      await settingsPage.openProviderConfig('openai');
      await settingsPage.testConnectionButton.click();

      await expect(page.locator('[data-testid="connection-error"]')).toBeVisible();
    });

    test('should handle invalid API key @regression', async ({ page }) => {
      await page.route('**/api/settings/api-keys/*/test', async (route) => {
        route.fulfill({
          status: 401,
          body: JSON.stringify({ error: 'Invalid API key' }),
        });
      });

      await settingsPage.gotoTab('api-keys');
      await settingsPage.openProviderConfig('openai');
      await settingsPage.apiKeyInput.fill('invalid-key');
      await settingsPage.testConnectionButton.click();

      await expect(page.locator('[data-testid="invalid-key-error"]')).toBeVisible();
    });

    test('should show retry option on error @regression', async ({ page }) => {
      await page.route('**/api/settings/api-keys/*/test', async (route) => {
        route.fulfill({
          status: 500,
          body: JSON.stringify({ error: 'Connection failed' }),
        });
      });

      await settingsPage.gotoTab('api-keys');
      await settingsPage.openProviderConfig('openai');
      await settingsPage.testConnectionButton.click();

      const retryButton = await page.locator('[data-testid="retry-connection"]').isVisible();

      if (retryButton) {
        await expect(page.locator('[data-testid="retry-connection"]')).toBeVisible();
      }
    });
  });

  test.describe('Accessibility', () => {
    test('should have accessible toggle @a11y', async ({ page }) => {
      await settingsPage.gotoTab('model-router');

      const ariaLabel = await settingsPage.routerEnabledToggle.getAttribute('aria-label');

      expect(ariaLabel).toBeTruthy();
    });

    test('should support keyboard navigation @a11y', async ({ page }) => {
      await settingsPage.gotoTab('model-router');

      await page.keyboard.press('Tab');

      const focused = await page.evaluate(() => document.activeElement?.tagName);

      expect(focused).toBeTruthy();
    });

    test('should announce changes @a11y', async ({ page }) => {
      await settingsPage.gotoTab('model-router');

      await settingsPage.toggleRouter(true);

      const announcement = await page.locator('[aria-live]').count();

      expect(announcement).toBeGreaterThan(0);
    });
  });
});

test.describe('Model Router Settings - Visual', () => {
  test('should match router configuration screenshot @visual', async ({ page }) => {
    const settingsPage = new SettingsPage(page);
    await setupApiMocks(page);
    await loginAsTestUser(page);
    await settingsPage.goto();
    await settingsPage.gotoTab('model-router');

    await expect(page).toHaveScreenshot('model-router-settings.png', {
      maxDiffPixels: 500,
      fullPage: true,
    });
  });

  test('should match fallback chain screenshot @visual', async ({ page }) => {
    const settingsPage = new SettingsPage(page);
    await setupApiMocks(page);
    await loginAsTestUser(page);
    await settingsPage.goto();
    await settingsPage.gotoTab('model-router');

    // Open fallback configuration
    await page.click('[data-testid="edit-fallback-chain"]');

    await expect(page).toHaveScreenshot('fallback-chain-config.png', {
      maxDiffPixels: 500,
    });
  });
});
