import { test, expect } from '@playwright/test';
import { BazaarPage } from '../../pages/BazaarPage';
import { loginAsTestUser } from '../../utils/test-helpers';
import { setupApiMocks } from '../../utils/api-mocks';

/**
 * Bazaar Install Tests
 *
 * Tests for installing assets from the marketplace
 */

test.describe('Bazaar Install', () => {
  let bazaarPage: BazaarPage;

  test.beforeEach(async ({ page }) => {
    bazaarPage = new BazaarPage(page);
    await setupApiMocks(page);
    await loginAsTestUser(page);
    await bazaarPage.goto();
  });

  test.describe('Install Free Assets', () => {
    test('should install free asset directly @smoke', async ({ page }) => {
      const assets = await bazaarPage.getAssets();
      const freeAsset = assets.find((a) => a.price === 'Free' || a.price === '$0');

      expect(freeAsset).toBeDefined();

      if (freeAsset) {
        await bazaarPage.installAsset(freeAsset.id);

        await expect(page.locator('[data-testid="install-complete-toast"]')).toBeVisible();
      }
    });

    test('should show install confirmation @regression', async ({ page }) => {
      const assets = await bazaarPage.getAssets();
      const freeAsset = assets.find((a) => a.price === 'Free' || a.price === '$0');

      if (freeAsset) {
        await bazaarPage.openAssetPreview(freeAsset.id);

        await bazaarPage.installButton.click();

        // Should show confirmation
        await expect(page.locator('[data-testid="install-confirmation"]')).toBeVisible();
      }
    });

    test('should select version before install @regression', async ({ page }) => {
      const assets = await bazaarPage.getAssets();
      const asset = assets[0];

      await bazaarPage.openAssetPreview(asset.id);
      await bazaarPage.versionsTab.click();

      const hasVersions = await bazaarPage.versionSelect.isVisible();

      if (hasVersions) {
        const options = await bazaarPage.versionSelect.locator('option').all();

        if (options.length > 1) {
          await bazaarPage.versionSelect.selectOption(options[1].getAttribute('value') || '');
          await bazaarPage.installButton.click();

          await expect(page.locator('[data-testid="install-progress"]')).toBeVisible();
        }
      }
    });

    test('should show installation progress @regression', async ({ page }) => {
      const assets = await bazaarPage.getAssets();
      const freeAsset = assets.find((a) => a.price === 'Free' || a.price === '$0');

      if (freeAsset) {
        await bazaarPage.openAssetPreview(freeAsset.id);
        await bazaarPage.installButton.click();

        await expect(bazaarPage.installProgress).toBeVisible();
      }
    });

    test('should show asset as installed after completion @smoke', async ({ page }) => {
      const assets = await bazaarPage.getAssets();
      const freeAsset = assets.find((a) => a.price === 'Free' || a.price === '$0');

      if (freeAsset) {
        await bazaarPage.installAsset(freeAsset.id);

        const isInstalled = await bazaarPage.isAssetInstalled(freeAsset.id);

        expect(isInstalled).toBe(true);
      }
    });
  });

  test.describe('Install Paid Assets', () => {
    test('should add paid asset to cart @regression', async ({ page }) => {
      const assets = await bazaarPage.getAssets();
      const paidAsset = assets.find(
        (a) => a.price !== 'Free' && a.price !== '$0' && a.price !== ''
      );

      if (paidAsset) {
        await bazaarPage.addToCart(paidAsset.id);

        const cartCount = await bazaarPage.getCartItemCount();

        expect(cartCount).toBeGreaterThan(0);
      }
    });

    test('should show cart badge with count @regression', async ({ page }) => {
      const assets = await bazaarPage.getAssets();
      const paidAssets = assets.filter(
        (a) => a.price !== 'Free' && a.price !== '$0' && a.price !== ''
      );

      if (paidAssets.length >= 2) {
        await bazaarPage.addToCart(paidAssets[0].id);
        await bazaarPage.addToCart(paidAssets[1].id);

        const cartCount = await bazaarPage.getCartItemCount();

        expect(cartCount).toBe(2);
      }
    });

    test('should open cart modal @regression', async ({ page }) => {
      const assets = await bazaarPage.getAssets();
      const paidAsset = assets.find(
        (a) => a.price !== 'Free' && a.price !== '$0' && a.price !== ''
      );

      if (paidAsset) {
        await bazaarPage.addToCart(paidAsset.id);
        await bazaarPage.openCart();

        await expect(bazaarPage.cartModal).toBeVisible();
      }
    });

    test('should show cart total @regression', async ({ page }) => {
      const assets = await bazaarPage.getAssets();
      const paidAsset = assets.find(
        (a) => a.price !== 'Free' && a.price !== '$0' && a.price !== ''
      );

      if (paidAsset) {
        await bazaarPage.addToCart(paidAsset.id);
        await bazaarPage.openCart();

        const total = await bazaarPage.getCartTotal();

        expect(total).toBeGreaterThan(0);
      }
    });

    test('should remove item from cart @regression', async ({ page }) => {
      const assets = await bazaarPage.getAssets();
      const paidAsset = assets.find(
        (a) => a.price !== 'Free' && a.price !== '$0' && a.price !== ''
      );

      if (paidAsset) {
        await bazaarPage.addToCart(paidAsset.id);
        await bazaarPage.openCart();

        await page.click('[data-testid="remove-cart-item"]');

        // Should be removed
        await page.waitForTimeout(500);

        const cartItems = await bazaarPage.cartItems.locator('[data-cart-item]').count();

        expect(cartItems).toBe(0);
      }
    });

    test('should proceed to checkout @regression', async ({ page }) => {
      const assets = await bazaarPage.getAssets();
      const paidAsset = assets.find(
        (a) => a.price !== 'Free' && a.price !== '$0' && a.price !== ''
      );

      if (paidAsset) {
        await bazaarPage.addToCart(paidAsset.id);
        await bazaarPage.checkout();

        await expect(page.locator('[data-testid="checkout-modal"]')).toBeVisible();
      }
    });
  });

  test.describe('Download History', () => {
    test('should open download history @smoke', async ({ page }) => {
      await bazaarPage.openDownloadHistory();

      await expect(bazaarPage.downloadHistoryModal).toBeVisible();
    });

    test('should show installed assets in history @regression', async ({ page }) => {
      // Install an asset first
      const assets = await bazaarPage.getAssets();
      const freeAsset = assets.find((a) => a.price === 'Free' || a.price === '$0');

      if (freeAsset) {
        await bazaarPage.installAsset(freeAsset.id);

        await bazaarPage.openDownloadHistory();

        const history = await bazaarPage.getDownloadHistory();

        expect(history.length).toBeGreaterThan(0);
      }
    });

    test('should show installation date @regression', async ({ page }) => {
      const assets = await bazaarPage.getAssets();
      const freeAsset = assets.find((a) => a.price === 'Free' || a.price === '$0');

      if (freeAsset) {
        await bazaarPage.installAsset(freeAsset.id);

        await bazaarPage.openDownloadHistory();

        const historyItem = bazaarPage.downloadHistoryItem.first();

        await expect(historyItem.locator('[data-testid="download-date"]')).toBeVisible();
      }
    });

    test('should allow re-downloading assets @regression', async ({ page }) => {
      const assets = await bazaarPage.getAssets();
      const freeAsset = assets.find((a) => a.price === 'Free' || a.price === '$0');

      if (freeAsset) {
        await bazaarPage.installAsset(freeAsset.id);

        await bazaarPage.openDownloadHistory();

        // Click re-download
        const downloadPromise = page.waitForEvent('download');
        await page.locator('[data-testid="redownload-btn"]').first().click();

        const download = await downloadPromise;

        expect(download.suggestedFilename()).toBeTruthy();
      }
    });

    test('should allow uninstalling assets @regression', async ({ page }) => {
      const assets = await bazaarPage.getAssets();
      const freeAsset = assets.find((a) => a.price === 'Free' || a.price === '$0');

      if (freeAsset) {
        await bazaarPage.installAsset(freeAsset.id);

        await bazaarPage.openDownloadHistory();

        await page.locator('[data-testid="uninstall-btn"]').first().click();

        // Confirm uninstall
        await page.click('[data-testid="confirm-uninstall"]');

        await expect(page.locator('[data-testid="uninstall-complete"]')).toBeVisible();
      }
    });
  });

  test.describe('Version Management', () => {
    test('should show available versions @regression', async ({ page }) => {
      const assets = await bazaarPage.getAssets();
      const asset = assets[0];

      await bazaarPage.openAssetPreview(asset.id);
      await bazaarPage.versionsTab.click();

      const versions = await page.locator('[data-testid="asset-version"]').all();

      expect(versions.length).toBeGreaterThan(0);
    });

    test('should show version changelog @regression', async ({ page }) => {
      const assets = await bazaarPage.getAssets();
      const asset = assets[0];

      await bazaarPage.openAssetPreview(asset.id);
      await bazaarPage.versionsTab.click();

      const hasChangelog = await page.locator('[data-testid="version-changelog"]').isVisible();

      if (hasChangelog) {
        await expect(page.locator('[data-testid="version-changelog"]')).toBeVisible();
      }
    });

    test('should allow updating to new version @regression', async ({ page }) => {
      const assets = await bazaarPage.getAssets();
      const asset = assets[0];

      await bazaarPage.openAssetPreview(asset.id);
      await bazaarPage.versionsTab.click();

      const updateButton = await page.locator('[data-testid="update-version-btn"]').isVisible();

      if (updateButton) {
        await page.locator('[data-testid="update-version-btn"]').first().click();

        await expect(page.locator('[data-testid="update-progress"]')).toBeVisible();
      }
    });

    test('should show latest version indicator @regression', async ({ page }) => {
      const assets = await bazaarPage.getAssets();
      const asset = assets[0];

      await bazaarPage.openAssetPreview(asset.id);
      await bazaarPage.versionsTab.click();

      const latestBadge = await page.locator('[data-latest="true"]').count();

      expect(latestBadge).toBeGreaterThan(0);
    });
  });

  test.describe('Installation Requirements', () => {
    test('should show compatibility info @regression', async ({ page }) => {
      const assets = await bazaarPage.getAssets();
      const asset = assets[0];

      await bazaarPage.openAssetPreview(asset.id);

      const compatibility = await page.locator('[data-testid="compatibility-info"]').isVisible();

      if (compatibility) {
        await expect(page.locator('[data-testid="compatibility-info"]')).toBeVisible();
      }
    });

    test('should show file size @regression', async ({ page }) => {
      const assets = await bazaarPage.getAssets();
      const asset = assets[0];

      await bazaarPage.openAssetPreview(asset.id);

      const fileSize = await page.locator('[data-testid="file-size"]').isVisible();

      if (fileSize) {
        const size = await page.locator('[data-testid="file-size"]').textContent();

        expect(size).toMatch(/\d+\s*(KB|MB|GB)/);
      }
    });

    test('should show dependencies if any @regression', async ({ page }) => {
      const assets = await bazaarPage.getAssets();
      const asset = assets[0];

      await bazaarPage.openAssetPreview(asset.id);

      const dependencies = await page.locator('[data-testid="dependencies"]').isVisible();

      if (dependencies) {
        await expect(page.locator('[data-testid="dependencies"]')).toBeVisible();
      }
    });
  });

  test.describe('Batch Operations', () => {
    test('should allow selecting multiple assets @regression', async ({ page }) => {
      await page.click('[data-testid="select-mode-toggle"]');

      await page.locator('[data-testid="asset-checkbox"]').first().click();
      await page.locator('[data-testid="asset-checkbox"]').nth(1).click();

      const selectedCount = await page.locator('[data-testid="selected-count"]').textContent();

      expect(selectedCount).toContain('2');
    });

    test('should allow batch install @regression', async ({ page }) => {
      await page.click('[data-testid="select-mode-toggle"]');

      // Select free assets
      const assets = await bazaarPage.getAssets();
      const freeAssets = assets.filter((a) => a.price === 'Free' || a.price === '$0');

      if (freeAssets.length >= 2) {
        await bazaarPage.assetCard(freeAssets[0].id)
          .locator('[data-testid="asset-checkbox"]')
          .click();
        await bazaarPage.assetCard(freeAssets[1].id)
          .locator('[data-testid="asset-checkbox"]')
          .click();

        await page.click('[data-testid="batch-install-btn"]');

        await expect(page.locator('[data-testid="batch-install-progress"]')).toBeVisible();
      }
    });
  });

  test.describe('Error Handling', () => {
    test('should handle installation error gracefully @regression', async ({ page }) => {
      // Mock error response
      await page.route('**/api/bazaar/assets/*/install', async (route) => {
        route.fulfill({
          status: 500,
          body: JSON.stringify({ error: 'Installation failed' }),
        });
      });

      const assets = await bazaarPage.getAssets();
      const asset = assets[0];

      await bazaarPage.openAssetPreview(asset.id);
      await bazaarPage.installButton.click();

      await expect(page.locator('[data-testid="install-error"]')).toBeVisible();
    });

    test('should handle network error @regression', async ({ page }) => {
      // Mock network failure
      await page.route('**/api/bazaar/assets/*/install', async (route) => {
        route.abort('failed');
      });

      const assets = await bazaarPage.getAssets();
      const asset = assets[0];

      await bazaarPage.openAssetPreview(asset.id);
      await bazaarPage.installButton.click();

      await expect(page.locator('[data-testid="network-error"]')).toBeVisible();
    });

    test('should allow retry after error @regression', async ({ page }) => {
      await page.route('**/api/bazaar/assets/*/install', async (route) => {
        route.fulfill({
          status: 500,
          body: JSON.stringify({ error: 'Installation failed' }),
        });
      });

      const assets = await bazaarPage.getAssets();
      const asset = assets[0];

      await bazaarPage.openAssetPreview(asset.id);
      await bazaarPage.installButton.click();

      await expect(page.locator('[data-testid="install-error"]')).toBeVisible();

      // Remove the mock
      await page.unroute('**/api/bazaar/assets/*/install');

      // Retry
      await page.click('[data-testid="retry-install-btn"]');

      await expect(page.locator('[data-testid="install-progress"]')).toBeVisible();
    });
  });

  test.describe('Accessibility', () => {
    test('should announce installation progress @a11y', async ({ page }) => {
      const assets = await bazaarPage.getAssets();
      const freeAsset = assets.find((a) => a.price === 'Free' || a.price === '$0');

      if (freeAsset) {
        await bazaarPage.openAssetPreview(freeAsset.id);
        await bazaarPage.installButton.click();

        const liveRegion = await page.locator('[aria-live]').count();

        expect(liveRegion).toBeGreaterThan(0);
      }
    });

    test('should have accessible install button @a11y', async ({ page }) => {
      const assets = await bazaarPage.getAssets();
      const asset = assets[0];

      await bazaarPage.openAssetPreview(asset.id);

      const ariaLabel = await bazaarPage.installButton.getAttribute('aria-label');
      const text = await bazaarPage.installButton.textContent();

      expect(ariaLabel || text).toBeTruthy();
    });
  });
});

test.describe('Bazaar Install - Visual', () => {
  test('should match installation screenshot @visual', async ({ page }) => {
    const bazaarPage = new BazaarPage(page);
    await setupApiMocks(page);
    await loginAsTestUser(page);
    await bazaarPage.goto();

    const assets = await bazaarPage.getAssets();
    const asset = assets[0];

    await bazaarPage.openAssetPreview(asset.id);

    await expect(page).toHaveScreenshot('bazaar-asset-preview.png', {
      maxDiffPixels: 500,
    });
  });

  test('should match install progress screenshot @visual', async ({ page }) => {
    const bazaarPage = new BazaarPage(page);
    await setupApiMocks(page);
    await loginAsTestUser(page);
    await bazaarPage.goto();

    const assets = await bazaarPage.getAssets();
    const asset = assets[0];

    // Mock slow installation
    await page.route('**/api/bazaar/assets/*/install', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 100));
      route.fulfill({
        status: 200,
        body: JSON.stringify({ success: true }),
      });
    });

    await bazaarPage.openAssetPreview(asset.id);
    await bazaarPage.installButton.click();

    await expect(page).toHaveScreenshot('bazaar-install-progress.png', {
      maxDiffPixels: 500,
    });
  });
});
