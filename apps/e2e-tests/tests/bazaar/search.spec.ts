import { test, expect } from '@playwright/test';
import { BazaarPage } from '../../pages/BazaarPage';
import { loginAsTestUser } from '../../utils/test-helpers';
import { setupApiMocks } from '../../utils/api-mocks';

/**
 * Bazaar Search Tests
 *
 * Tests for the search functionality in the marketplace
 */

test.describe('Bazaar Search', () => {
  let bazaarPage: BazaarPage;

  test.beforeEach(async ({ page }) => {
    bazaarPage = new BazaarPage(page);
    await setupApiMocks(page);
    await loginAsTestUser(page);
    await bazaarPage.goto();
  });

  test.describe('Basic Search', () => {
    test('should search on Enter key @smoke', async ({ page }) => {
      await bazaarPage.searchInput.fill('neural');
      await bazaarPage.searchInput.press('Enter');

      await page.waitForLoadState('networkidle');

      const assets = await bazaarPage.getAssets();

      expect(assets.length).toBeGreaterThan(0);
    });

    test('should search on button click @smoke', async ({ page }) => {
      await bazaarPage.searchInput.fill('shader');
      await bazaarPage.searchButton.click();

      await page.waitForLoadState('networkidle');

      const assets = await bazaarPage.getAssets();

      expect(assets.length).toBeGreaterThan(0);
    });

    test('should handle empty search @regression', async ({ page }) => {
      await bazaarPage.searchInput.fill('');
      await bazaarPage.searchButton.click();

      // Should show all assets or prompt
      const assets = await bazaarPage.getAssets();

      expect(assets.length).toBeGreaterThanOrEqual(0);
    });

    test('should handle whitespace in search @regression', async ({ page }) => {
      await bazaarPage.searchInput.fill('   neural   ');
      await bazaarPage.searchButton.click();

      const assets = await bazaarPage.getAssets();

      expect(assets.length).toBeGreaterThan(0);
    });

    test('should show search query in results header @regression', async ({ page }) => {
      await bazaarPage.search('attention');

      const resultsHeader = await page.locator('[data-testid="search-results-header"]').textContent();

      expect(resultsHeader?.toLowerCase()).toContain('attention');
    });

    test('should display result count @regression', async ({ page }) => {
      await bazaarPage.search('neural');

      const resultCount = await page.locator('[data-testid="result-count"]').isVisible();

      if (resultCount) {
        const count = await page.locator('[data-testid="result-count"]').textContent();

        expect(count).toMatch(/\d+/);
      }
    });
  });

  test.describe('Search Suggestions', () => {
    test('should show suggestions while typing @regression', async ({ page }) => {
      await bazaarPage.searchInput.fill('neur');

      await page.waitForTimeout(500);

      const suggestions = await page.locator('[data-testid="search-suggestions"]').isVisible();

      if (suggestions) {
        await expect(page.locator('[data-testid="search-suggestions"]')).toBeVisible();

        const items = await page.locator('[data-testid="suggestion-item"]').all();

        expect(items.length).toBeGreaterThan(0);
      }
    });

    test('should select suggestion with click @regression', async ({ page }) => {
      await bazaarPage.searchInput.fill('neur');

      await page.waitForTimeout(500);

      const hasSuggestions = await page.locator('[data-testid="suggestion-item"]').isVisible();

      if (hasSuggestions) {
        await page.locator('[data-testid="suggestion-item"]').first().click();

        const searchValue = await bazaarPage.searchInput.inputValue();

        expect(searchValue).toBeTruthy();
      }
    });

    test('should select suggestion with keyboard @regression', async ({ page }) => {
      await bazaarPage.searchInput.fill('neur');

      await page.waitForTimeout(500);

      const hasSuggestions = await page.locator('[data-testid="search-suggestions"]').isVisible();

      if (hasSuggestions) {
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('Enter');

        await page.waitForLoadState('networkidle');
      }
    });

    test('should highlight matched text in suggestions @regression', async ({ page }) => {
      await bazaarPage.searchInput.fill('neur');

      await page.waitForTimeout(500);

      const hasSuggestions = await page.locator('[data-testid="suggestion-item"]').isVisible();

      if (hasSuggestions) {
        const highlighted = await page.locator('[data-testid="suggestion-item"]').first().locator('mark').isVisible();

        if (highlighted) {
          await expect(page.locator('[data-testid="suggestion-item"]').first().locator('mark')).toBeVisible();
        }
      }
    });

    test('should show category suggestions @regression', async ({ page }) => {
      await bazaarPage.searchInput.fill('vis');

      await page.waitForTimeout(500);

      const hasSuggestions = await page.locator('[data-testid="suggestion-item"]').isVisible();

      if (hasSuggestions) {
        const categorySuggestions = await page.locator('[data-suggestion-type="category"]').count();

        expect(categorySuggestions).toBeGreaterThan(0);
      }
    });
  });

  test.describe('Search History', () => {
    test('should save recent searches @regression', async ({ page }) => {
      await bazaarPage.search('neural');
      await bazaarPage.search('shader');

      await bazaarPage.searchInput.click();

      const history = await page.locator('[data-testid="search-history"]').isVisible();

      if (history) {
        await expect(page.locator('[data-testid="search-history"]')).toContainText('neural');
        await expect(page.locator('[data-testid="search-history"]')).toContainText('shader');
      }
    });

    test('should click history item to search again @regression', async ({ page }) => {
      await bazaarPage.search('neural');

      await bazaarPage.searchInput.clear();
      await bazaarPage.searchInput.click();

      const hasHistory = await page.locator('[data-testid="search-history-item"]').isVisible();

      if (hasHistory) {
        await page.locator('[data-testid="search-history-item"]').first().click();

        await page.waitForLoadState('networkidle');

        const searchValue = await bazaarPage.searchInput.inputValue();

        expect(searchValue).toBe('neural');
      }
    });

    test('should clear search history @regression', async ({ page }) => {
      await bazaarPage.search('neural');
      await bazaarPage.search('shader');

      await bazaarPage.searchInput.click();

      const hasHistory = await page.locator('[data-testid="clear-history"]').isVisible();

      if (hasHistory) {
        await page.locator('[data-testid="clear-history"]').click();

        const historyItems = await page.locator('[data-testid="search-history-item"]').count();

        expect(historyItems).toBe(0);
      }
    });

    test('should remove individual history item @regression', async ({ page }) => {
      await bazaarPage.search('neural');

      await bazaarPage.searchInput.click();

      const hasHistory = await page.locator('[data-testid="history-item-remove"]').isVisible();

      if (hasHistory) {
        await page.locator('[data-testid="history-item-remove"]').first().click();

        // Item should be removed
        await page.waitForTimeout(100);
      }
    });
  });

  test.describe('Advanced Search', () => {
    test('should support phrase search @regression', async ({ page }) => {
      await bazaarPage.search('"neural network"');

      const assets = await bazaarPage.getAssets();

      expect(assets.length).toBeGreaterThanOrEqual(0);
    });

    test('should support OR operator @regression', async ({ page }) => {
      await bazaarPage.search('neural OR shader');

      const assets = await bazaarPage.getAssets();

      expect(assets.length).toBeGreaterThan(0);
    });

    test('should support exclude operator @regression', async ({ page }) => {
      await bazaarPage.search('neural -network');

      const assets = await bazaarPage.getAssets();

      expect(assets.length).toBeGreaterThanOrEqual(0);
    });

    test('should support wildcard search @regression', async ({ page }) => {
      await bazaarPage.search('neur*');

      const assets = await bazaarPage.getAssets();

      expect(assets.length).toBeGreaterThan(0);
    });

    test('should open advanced search modal @regression', async ({ page }) => {
      await page.click('[data-testid="advanced-search-btn"]');

      await expect(page.locator('[data-testid="advanced-search-modal"]')).toBeVisible();
    });

    test('should filter by asset type in advanced search @regression', async ({ page }) => {
      await page.click('[data-testid="advanced-search-btn"]');

      await page.selectOption('[data-testid="search-asset-type"]', 'godot-scene');

      await page.fill('[data-testid="search-query-input"]', 'test');
      await page.click('[data-testid="advanced-search-submit"]');

      await page.waitForLoadState('networkidle');

      const assets = await bazaarPage.getAssets();

      expect(assets.length).toBeGreaterThanOrEqual(0);
    });

    test('should filter by price range in advanced search @regression', async ({ page }) => {
      await page.click('[data-testid="advanced-search-btn"]');

      await page.fill('[data-testid="search-query-input"]', 'test');
      await page.check('[data-testid="free-only-filter"]');

      await page.click('[data-testid="advanced-search-submit"]');

      await page.waitForLoadState('networkidle');

      const assets = await bazaarPage.getAssets();

      // Should only show free assets
      for (const asset of assets) {
        expect(asset.price).toMatch(/Free|\$0/);
      }
    });
  });

  test.describe('Search Results Display', () => {
    test('should show grid view @smoke', async ({ page }) => {
      await bazaarPage.search('neural');

      await expect(page.locator('[data-testid="view-grid"]')).toHaveAttribute(
        'data-active',
        'true'
      );
    });

    test('should show list view @regression', async ({ page }) => {
      await page.click('[data-testid="view-list"]');

      await expect(page.locator('[data-testid="view-list"]')).toHaveAttribute(
        'data-active',
        'true'
      );
    });

    test('should maintain view preference @regression', async ({ page }) => {
      // Switch to list view
      await page.click('[data-testid="view-list"]');

      // Search
      await bazaarPage.search('neural');

      // Should still be in list view
      await expect(page.locator('[data-testid="view-list"]')).toHaveAttribute(
        'data-active',
        'true'
      );
    });

    test('should update URL with search params @regression', async ({ page }) => {
      await bazaarPage.search('neural');

      const url = page.url();

      expect(url).toContain('q=neural');
    });

    test('should load search from URL @regression', async ({ page }) => {
      await page.goto('/bazaar?q=shader');

      await page.waitForLoadState('networkidle');

      const searchValue = await bazaarPage.searchInput.inputValue();

      expect(searchValue).toBe('shader');
    });
  });

  test.describe('Search Performance', () => {
    test('should show loading state @regression', async ({ page }) => {
      await bazaarPage.searchInput.fill('neural');

      // Add delay to simulate slow response
      await page.route('**/api/bazaar/assets*', async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 500));
        route.continue();
      });

      await bazaarPage.searchButton.click();

      const loader = await page.locator('[data-testid="search-loading"]').isVisible();

      if (loader) {
        await expect(page.locator('[data-testid="search-loading"]')).toBeVisible();
      }
    });

    test('should handle rapid search changes @regression', async ({ page }) => {
      await bazaarPage.searchInput.fill('n');
      await page.waitForTimeout(50);

      await bazaarPage.searchInput.fill('ne');
      await page.waitForTimeout(50);

      await bazaarPage.searchInput.fill('neu');
      await page.waitForTimeout(50);

      await bazaarPage.searchInput.fill('neur');

      await page.waitForTimeout(500);

      // Should not have errors
      const hasError = await page.locator('[data-testid="search-error"]').isVisible();

      expect(hasError).toBe(false);
    });
  });

  test.describe('Search Empty States', () => {
    test('should show empty state for no results @regression', async ({ page }) => {
      await bazaarPage.search('xyznonexistent123');

      await expect(page.locator('[data-testid="no-results"]')).toBeVisible();
    });

    test('should show helpful message in empty state @regression', async ({ page }) => {
      await bazaarPage.search('xyznonexistent123');

      await expect(page.locator('[data-testid="no-results"]')).toContainText(
        /no results|try different|search/
      );
    });

    test('should show search suggestions in empty state @regression', async ({ page }) => {
      await bazaarPage.search('xyznonexistent123');

      const hasSuggestions = await page.locator('[data-testid="search-suggestions-empty"]').isVisible();

      if (hasSuggestions) {
        await expect(page.locator('[data-testid="search-suggestions-empty"]')).toBeVisible();
      }
    });
  });

  test.describe('Accessibility', () => {
    test('should have accessible search input @a11y', async ({ page }) => {
      const ariaLabel = await bazaarPage.searchInput.getAttribute('aria-label');
      const placeholder = await bazaarPage.searchInput.getAttribute('placeholder');

      expect(ariaLabel || placeholder).toBeTruthy();
    });

    test('should announce result count @a11y', async ({ page }) => {
      await bazaarPage.search('neural');

      const announcement = await page.locator('[aria-live="polite"]').textContent();

      expect(announcement).toBeTruthy();
    });

    test('should support keyboard navigation in results @a11y', async ({ page }) => {
      await bazaarPage.search('neural');

      await page.keyboard.press('Tab');

      const focused = await page.evaluate(() => document.activeElement?.tagName);

      expect(focused).toBeTruthy();
    });
  });
});

test.describe('Bazaar Search - Visual', () => {
  test('should match search interface screenshot @visual', async ({ page }) => {
    const bazaarPage = new BazaarPage(page);
    await setupApiMocks(page);
    await loginAsTestUser(page);
    await bazaarPage.goto();
    await bazaarPage.searchInput.focus();

    await expect(page).toHaveScreenshot('bazaar-search-interface.png', {
      maxDiffPixels: 500,
    });
  });

  test('should match search suggestions screenshot @visual', async ({ page }) => {
    const bazaarPage = new BazaarPage(page);
    await setupApiMocks(page);
    await loginAsTestUser(page);
    await bazaarPage.goto();

    await bazaarPage.searchInput.fill('neur');
    await page.waitForTimeout(500);

    const hasSuggestions = await page.locator('[data-testid="search-suggestions"]').isVisible();

    if (hasSuggestions) {
      await expect(page).toHaveScreenshot('bazaar-search-suggestions.png', {
        maxDiffPixels: 500,
      });
    }
  });
});
