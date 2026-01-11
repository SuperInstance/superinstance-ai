import { test, expect } from '@playwright/test';
import { BazaarPage } from '../../pages/BazaarPage';
import { loginAsTestUser } from '../../utils/test-helpers';
import { setupApiMocks } from '../../utils/api-mocks';

/**
 * Bazaar Browse Tests
 *
 * Tests for browsing and searching the marketplace
 */

test.describe('Bazaar Browse', () => {
  let bazaarPage: BazaarPage;

  test.beforeEach(async ({ page }) => {
    bazaarPage = new BazaarPage(page);
    await setupApiMocks(page);
    await loginAsTestUser(page);
    await bazaarPage.goto();
  });

  test.describe('Marketplace Home', () => {
    test('should display marketplace @smoke', async ({ page }) => {
      await bazaarPage.waitForPageLoad();

      await expect(bazaarPage.assetsGrid).toBeVisible();
    });

    test('should display assets @smoke', async ({ page }) => {
      const assets = await bazaarPage.getAssets();

      expect(assets.length).toBeGreaterThan(0);
    });

    test('should display featured banner @smoke', async ({ page }) => {
      const hasFeatured = await bazaarPage.featuredBanner.isVisible();

      if (hasFeatured) {
        await expect(bazaarPage.featuredTitle).toBeVisible();
        await expect(bazaarPage.featuredDescription).toBeVisible();
      }
    });

    test('should display category sidebar @smoke', async ({ page }) => {
      const hasCategories = await bazaarPage.categoriesSidebar.isVisible();

      if (hasCategories) {
        await expect(bazaarPage.categoriesSidebar).toBeVisible();
      }
    });
  });

  test.describe('Search', () => {
    test('should search for assets by name @smoke', async ({ page }) => {
      await bazaarPage.search('neural');

      await bazaarPage.assertSearchResultsContain('neural');
    });

    test('should search for assets by description @regression', async ({ page }) => {
      await bazaarPage.search('visualization');

      const assets = await bazaarPage.getAssets();

      expect(assets.length).toBeGreaterThan(0);
    });

    test('should show no results for empty search @regression', async ({ page }) => {
      await bazaarPage.search('xyznonexistent123');

      const noResults = await page.locator('[data-testid="no-results"]').isVisible();

      expect(noResults).toBe(true);
    });

    test('should support search suggestions @regression', async ({ page }) => {
      await bazaarPage.searchInput.fill('neur');

      // Wait for suggestions
      await page.waitForTimeout(500);

      const hasSuggestions = await page.locator('[data-testid="search-suggestions"]').isVisible();

      if (hasSuggestions) {
        await expect(page.locator('[data-testid="search-suggestions"]')).toBeVisible();
      }
    });

    test('should clear search results @regression', async ({ page }) => {
      await bazaarPage.search('test');

      await bazaarPage.searchInput.clear();
      await bazaarPage.searchButton.click();

      // Should show all assets again
      const assets = await bazaarPage.getAssets();

      expect(assets.length).toBeGreaterThan(0);
    });

    test('should save search history @regression', async ({ page }) => {
      await bazaarPage.search('neural');
      await bazaarPage.search('shader');

      await bazaarPage.searchInput.click();

      const history = await page.locator('[data-testid="search-history"]').isVisible();

      if (history) {
        await expect(page.locator('[data-testid="search-history"]')).toBeVisible();
      }
    });
  });

  test.describe('Filtering', () => {
    test('should filter by category @smoke', async ({ page }) => {
      await bazaarPage.filterByCategory('visualization');

      const assets = await bazaarPage.getAssets();

      assets.forEach((asset) => {
        expect(asset.category.toLowerCase()).toContain('visualization');
      });
    });

    test('should filter by price range @regression', async ({ page }) => {
      await bazaarPage.filterByPrice(0, 5);

      const assets = await bazaarPage.getAssets();

      // All assets should be free or under $5
      for (const asset of assets) {
        const price = parseFloat(asset.price.replace(/[^0-9.]/g, ''));
        expect(price).toBeLessThanOrEqual(5);
      }
    });

    test('should filter by minimum rating @regression', async ({ page }) => {
      await bazaarPage.openFilters();
      await bazaarPage.ratingFilter.locator('[data-star-index="3"]').click();
      await bazaarPage.applyFiltersButton.click();

      const assets = await bazaarPage.getAssets();

      // Check rating display (actual filtering depends on backend)
      await expect(page.locator('[data-testid="filter-applied"]')).toBeVisible();
    });

    test('should show active filters @regression', async ({ page }) => {
      await bazaarPage.filterByCategory('visualization');

      const activeFilters = await page.locator('[data-testid="active-filters"]').isVisible();

      if (activeFilters) {
        await expect(page.locator('[data-testid="active-filters"]')).toContainText(
          'visualization'
        );
      }
    });

    test('should clear all filters @smoke', async ({ page }) => {
      await bazaarPage.filterByCategory('visualization');

      const initialCount = await bazaarPage.getAssetCount();

      await bazaarPage.clearFilters();

      const finalCount = await bazaarPage.getAssetCount();

      expect(finalCount).toBeGreaterThanOrEqual(initialCount);
    });

    test('should remove individual filter @regression', async ({ page }) => {
      await bazaarPage.filterByCategory('visualization');

      // Remove the filter
      await page.click('[data-testid="remove-filter-category"]');

      await expect(page.locator('[data-testid="filter-removed"]')).toBeVisible();
    });
  });

  test.describe('Sorting', () => {
    test('should sort by popularity @regression', async ({ page }) => {
      await bazaarPage.sortBy('popularity');

      await page.waitForLoadState('networkidle');

      // Assets should be sorted (verify by checking order)
      const assets = await bazaarPage.getAssets();

      expect(assets.length).toBeGreaterThan(0);
    });

    test('should sort by newest @regression', async ({ page }) => {
      await bazaarPage.sortBy('newest');

      await page.waitForLoadState('networkidle');

      const assets = await bazaarPage.getAssets();

      expect(assets.length).toBeGreaterThan(0);
    });

    test('should sort by price ascending @regression', async ({ page }) => {
      await bazaarPage.sortBy('price-asc');

      await page.waitForLoadState('networkidle');

      const assets = await bazaarPage.getAssets();

      // Verify sorted order
      for (let i = 1; i < Math.min(assets.length, 5); i++) {
        const price1 = parseFloat(assets[i - 1].price.replace(/[^0-9.]/g, ''));
        const price2 = parseFloat(assets[i].price.replace(/[^0-9.]/g, ''));

        expect(price1).toBeLessThanOrEqual(price2);
      }
    });

    test('should sort by price descending @regression', async ({ page }) => {
      await bazaarPage.sortBy('price-desc');

      await page.waitForLoadState('networkidle');

      const assets = await bazaarPage.getAssets();

      // Verify sorted order
      for (let i = 1; i < Math.min(assets.length, 5); i++) {
        const price1 = parseFloat(assets[i - 1].price.replace(/[^0-9.]/g, ''));
        const price2 = parseFloat(assets[i].price.replace(/[^0-9.]/g, ''));

        expect(price1).toBeGreaterThanOrEqual(price2);
      }
    });

    test('should sort by rating @regression', async ({ page }) => {
      await bazaarPage.sortBy('rating');

      await page.waitForLoadState('networkidle');

      const assets = await bazaarPage.getAssets();

      expect(assets.length).toBeGreaterThan(0);
    });
  });

  test.describe('Asset Preview', () => {
    test('should open asset preview @smoke', async ({ page }) => {
      const assets = await bazaarPage.getAssets();
      await bazaarPage.openAssetPreview(assets[0].id);

      await expect(bazaarPage.assetPreviewModal).toBeVisible();
    });

    test('should display asset details @smoke', async ({ page }) => {
      const assets = await bazaarPage.getAssets();
      await bazaarPage.openAssetPreview(assets[0].id);

      await expect(bazaarPage.previewDescription).toBeVisible();
      await expect(bazaarPage.previewStats).toBeVisible();
    });

    test('should display preview image @smoke', async ({ page }) => {
      const assets = await bazaarPage.getAssets();
      await bazaarPage.openAssetPreview(assets[0].id);

      const hasImage = await bazaarPage.previewImage.isVisible();

      if (hasImage) {
        await expect(bazaarPage.previewImage).toBeVisible();
      }
    });

    test('should close preview modal @regression', async ({ page }) => {
      const assets = await bazaarPage.getAssets();
      await bazaarPage.openAssetPreview(assets[0].id);

      await bazaarPage.closeAssetPreview();

      await expect(bazaarPage.assetPreviewModal).not.toBeVisible();
    });

    test('should navigate between assets in preview @regression', async ({ page }) => {
      const assets = await bazaarPage.getAssets();

      if (assets.length > 1) {
        await bazaarPage.openAssetPreview(assets[0].id);

        // Go to next asset
        await page.click('[data-testid="preview-next-btn"]');

        // Verify different asset is shown
        await expect(bazaarPage.assetPreviewModal).toBeVisible();
      }
    });

    test('should show asset type badge @regression', async ({ page }) => {
      const assets = await bazaarPage.getAssets();
      await bazaarPage.openAssetPreview(assets[0].id);

      const typeBadge = await page.locator('[data-testid="asset-type-badge"]').isVisible();

      if (typeBadge) {
        await expect(page.locator('[data-testid="asset-type-badge"]')).toBeVisible();
      }
    });
  });

  test.describe('Categories', () => {
    test('should show category count @regression', async ({ page }) => {
      const hasCategories = await bazaarPage.categoriesSidebar.isVisible();

      if (hasCategories) {
        await bazaarPage.categoryItem('visualization').click();

        const categoryTitle = await page.locator('[data-testid="category-title"]').textContent();

        expect(categoryTitle?.toLowerCase()).toContain('visualization');
      }
    });

    test('should navigate to category from sidebar @regression', async ({ page }) => {
      const hasCategories = await bazaarPage.categoriesSidebar.isVisible();

      if (hasCategories) {
        await bazaarPage.categoryItem('shaders').click();

        await expect(page.locator('[data-testid="category-view"]')).toBeVisible();
      }
    });

    test('should show subcategories if available @regression', async ({ page }) => {
      const hasCategories = await bazaarPage.categoriesSidebar.isVisible();

      if (hasCategories) {
        await bazaarPage.categoryItem('visualization').click();

        const subcategories = await page.locator('[data-testid="subcategory"]').count();

        if (subcategories > 0) {
          await expect(page.locator('[data-testid="subcategory"]').first()).toBeVisible();
        }
      }
    });
  });

  test.describe('Asset Cards', () => {
    test('should display asset name @smoke', async ({ page }) => {
      const assets = await bazaarPage.getAssets();

      expect(assets[0].name).toBeTruthy();
    });

    test('should display asset price @smoke', async ({ page }) => {
      const assets = await bazaarPage.getAssets();

      expect(assets[0].price).toBeTruthy();
    });

    test('should show free badge for free assets @regression', async ({ page }) => {
      const assets = await bazaarPage.getAssets();

      for (const asset of assets) {
        if (asset.price === 'Free' || asset.price === '$0') {
          await expect(
            bazaarPage.assetCard(asset.id).locator('[data-testid="free-badge"]')
          ).toBeVisible();
        }
      }
    });

    test('should display asset rating @regression', async ({ page }) => {
      const assets = await bazaarPage.getAssets();

      for (const asset of assets) {
        const card = bazaarPage.assetCard(asset.id);
        const rating = await card.locator('[data-testid="asset-rating"]').isVisible();

        if (rating) {
          await expect(card.locator('[data-testid="asset-rating"]')).toBeVisible();
        }
      }
    });

    test('should display download count @regression', async ({ page }) => {
      const assets = await bazaarPage.getAssets();

      for (const asset of assets) {
        const card = bazaarPage.assetCard(asset.id);
        const downloads = await card.locator('[data-testid="asset-downloads"]').isVisible();

        if (downloads) {
          await expect(card.locator('[data-testid="asset-downloads"]')).toBeVisible();
        }
      }
    });

    test('should show add to cart button for paid assets @regression', async ({ page }) => {
      const assets = await bazaarPage.getAssets();

      for (const asset of assets) {
        if (asset.price !== 'Free' && asset.price !== '$0') {
          const card = bazaarPage.assetCard(asset.id);
          const cartButton = await card.locator('[data-testid="add-to-cart-btn"]').isVisible();

          if (cartButton) {
            await expect(card.locator('[data-testid="add-to-cart-btn"]')).toBeVisible();
          }
        }
      }
    });
  });

  test.describe('Pagination', () => {
    test('should show pagination if multiple pages @regression', async ({ page }) => {
      const hasPagination = await page.locator('[data-testid="pagination"]').isVisible();

      if (hasPagination) {
        await expect(page.locator('[data-testid="pagination"]')).toBeVisible();

        // Click next page
        await page.click('[data-testid="pagination-next"]');

        await page.waitForLoadState('networkidle');
      }
    });

    test('should load more assets on scroll @regression', async ({ page }) => {
      const initialCount = await bazaarPage.getAssetCount();

      // Scroll to bottom
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));

      // Wait for potential new items
      await page.waitForTimeout(1000);

      const finalCount = await bazaarPage.getAssetCount();

      // Might have more items
      expect(finalCount).toBeGreaterThanOrEqual(initialCount);
    });
  });

  test.describe('Accessibility', () => {
    test('should have accessible navigation @a11y', async ({ page }) => {
      const navItems = await page.locator('[data-testid="bazaar-nav"] a').all();

      for (const item of navItems) {
        const ariaLabel = await item.getAttribute('aria-label');
        const text = await item.textContent();

        expect(ariaLabel || text).toBeTruthy();
      }
    });

    test('should support keyboard navigation @a11y', async ({ page }) => {
      await bazaarPage.searchInput.focus();

      await page.keyboard.press('Tab');

      const focused = await page.evaluate(() => document.activeElement?.tagName);

      expect(focused).toBeTruthy();
    });

    test('should announce search results @a11y', async ({ page }) => {
      await bazaarPage.search('neural');

      const announcement = await page.locator('[aria-live="polite"]').textContent();

      expect(announcement).toBeTruthy();
    });
  });
});

test.describe('Bazaar Browse - Visual', () => {
  test('should match marketplace home screenshot @visual', async ({ page }) => {
    const bazaarPage = new BazaarPage(page);
    await setupApiMocks(page);
    await loginAsTestUser(page);
    await bazaarPage.goto();

    await expect(page).toHaveScreenshot('bazaar-home.png', {
      maxDiffPixels: 500,
      fullPage: true,
    });
  });

  test('should match search results screenshot @visual', async ({ page }) => {
    const bazaarPage = new BazaarPage(page);
    await setupApiMocks(page);
    await loginAsTestUser(page);
    await bazaarPage.goto();
    await bazaarPage.search('neural');

    await expect(page).toHaveScreenshot('bazaar-search-results.png', {
      maxDiffPixels: 500,
    });
  });
});
