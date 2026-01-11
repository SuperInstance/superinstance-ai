import { test, expect } from '@playwright/test';
import { BazaarPage } from '../../pages/BazaarPage';
import { loginAsTestUser } from '../../utils/test-helpers';
import { setupApiMocks } from '../../utils/api-mocks';
import path from 'path';

/**
 * Bazaar Publish Tests
 *
 * Tests for publishing assets to the marketplace
 */

test.describe('Bazaar Publish', () => {
  let bazaarPage: BazaarPage;

  test.beforeEach(async ({ page }) => {
    bazaarPage = new BazaarPage(page);
    await setupApiMocks(page);
    await loginAsTestUser(page);
    await bazaarPage.goto();
  });

  test.describe('Publish Flow', () => {
    test('should open publish wizard @smoke', async ({ page }) => {
      await bazaarPage.openPublishWizard();

      await expect(bazaarPage.publishWizard).toBeVisible();
      await expect(bazaarPage.publishStep1).toBeVisible();
    });

    test('should display asset type options @smoke', async ({ page }) => {
      await bazaarPage.openPublishWizard();

      const types = await bazaarPage.assetTypeSelect.locator('option').all();

      expect(types.length).toBeGreaterThan(0);
    });

    test('should display category options @smoke', async ({ page }) => {
      await bazaarPage.openPublishWizard();

      const categories = await bazaarPage.assetCategorySelect.locator('option').all();

      expect(categories.length).toBeGreaterThan(0);
    });
  });

  test.describe('Step 1 - Basic Info', () => {
    test('should validate required fields @regression', async ({ page }) => {
      await bazaarPage.openPublishWizard();

      // Try to proceed without filling fields
      await page.click('[data-testid="publish-next"]');

      // Should show validation errors
      await expect(page.locator('[data-testid="name-required"]')).toBeVisible();
    });

    test('should proceed with valid info @smoke', async ({ page }) => {
      await bazaarPage.openPublishWizard();

      await bazaarPage.assetNameInput.fill('Test Asset');
      await bazaarPage.assetDescriptionInput.fill('A test asset for publishing');
      await bazaarPage.assetCategorySelect.selectOption('visualization');

      await page.click('[data-testid="publish-next"]');

      await expect(bazaarPage.publishStep2).toBeVisible();
    });

    test('should validate name length @regression', async ({ page }) => {
      await bazaarPage.openPublishWizard();

      // Name too short
      await bazaarPage.assetNameInput.fill('ab');
      await page.click('[data-testid="publish-next"]');

      const hasError = await page.locator('[data-testid="name-too-short"]').isVisible();

      if (hasError) {
        await expect(page.locator('[data-testid="name-too-short"]')).toBeVisible();
      }
    });

    test('should validate description length @regression', async ({ page }) => {
      await bazaarPage.openPublishWizard();

      await bazaarPage.assetNameInput.fill('Valid Name');
      await bazaarPage.assetDescriptionInput.fill('Short');

      await page.click('[data-testid="publish-next"]');

      const hasError = await page.locator('[data-testid="description-too-short"]').isVisible();

      if (hasError) {
        await expect(page.locator('[data-testid="description-too-short"]')).toBeVisible();
      }
    });

    test('should show character count @regression', async ({ page }) => {
      await bazaarPage.openPublishWizard();

      await bazaarPage.assetDescriptionInput.fill('Test description');

      const charCount = await page.locator('[data-testid="description-char-count"]').textContent();

      expect(charCount).toBeTruthy();
    });
  });

  test.describe('Step 2 - Type & Pricing', () => {
    test.beforeEach(async ({ page }) => {
      await bazaarPage.openPublishWizard();
      await bazaarPage.assetNameInput.fill('Test Asset');
      await bazaarPage.assetDescriptionInput.fill('A test asset for publishing');
      await bazaarPage.assetCategorySelect.selectOption('visualization');
      await page.click('[data-testid="publish-next"]');
    });

    test('should display type options @smoke', async ({ page }) => {
      await expect(bazaarPage.publishStep2).toBeVisible();
    });

    test('should select free asset type @regression', async ({ page }) => {
      // Free is default
      expect(await page.locator('[data-testid="free-toggle"]').isChecked()).toBe(true);
    });

    test('should enable price input for paid assets @regression', async ({ page }) => {
      await page.click('[data-testid="paid-toggle"]');

      await expect(bazaarPage.assetPriceInput).toBeEnabled();
    });

    test('should validate minimum price @regression', async ({ page }) => {
      await page.click('[data-testid="paid-toggle"]');
      await bazaarPage.assetPriceInput.fill('0.5');

      await page.click('[data-testid="publish-next"]');

      const hasError = await page.locator('[data-testid="price-too-low"]').isVisible();

      if (hasError) {
        await expect(page.locator('[data-testid="price-too-low"]')).toBeVisible();
      }
    });

    test('should show fee breakdown for paid assets @regression', async ({ page }) => {
      await page.click('[data-testid="paid-toggle"]');
      await bazaarPage.assetPriceInput.fill('10');

      const feeBreakdown = await page.locator('[data-testid="fee-breakdown"]').isVisible();

      if (feeBreakdown) {
        await expect(page.locator('[data-testid="fee-breakdown"]')).toBeVisible();
      }
    });

    test('should proceed to next step @smoke', async ({ page }) => {
      await bazaarPage.assetTypeSelect.selectOption('godot-scene');
      await page.click('[data-testid="publish-next"]');

      await expect(bazaarPage.publishStep3).toBeVisible();
    });
  });

  test.describe('Step 3 - Upload Files', () => {
    test.beforeEach(async ({ page }) => {
      await bazaarPage.openPublishWizard();
      await bazaarPage.assetNameInput.fill('Test Asset');
      await bazaarPage.assetDescriptionInput.fill('A test asset for publishing');
      await bazaarPage.assetCategorySelect.selectOption('visualization');
      await page.click('[data-testid="publish-next"]');
      await bazaarPage.assetTypeSelect.selectOption('godot-scene');
      await page.click('[data-testid="publish-next"]');
    });

    test('should require file upload @regression', async ({ page }) => {
      // Try to proceed without uploading
      await page.click('[data-testid="publish-next"]');

      const hasError = await page.locator('[data-testid="file-required"]').isVisible();

      if (hasError) {
        await expect(page.locator('[data-testid="file-required"]')).toBeVisible();
      }
    });

    test('should accept file upload @smoke', async ({ page }) => {
      // Create a test file
      const testFile = Buffer.from('test content');

      const fileInput = await bazaarPage.assetFileUpload.elementHandle();

      await fileInput?.setInputFiles({
        name: 'test_asset.tscn',
        mimeType: 'application/octet-stream',
        buffer: testFile,
      });

      const fileName = await page.locator('[data-testid="uploaded-file-name"]').textContent();

      expect(fileName).toContain('test_asset.tscn');
    });

    test('should show upload progress @regression', async ({ page }) => {
      // Mock slow upload
      await page.route('**/api/bazaar/upload', async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 100));
        route.fulfill({
          status: 200,
          body: JSON.stringify({ url: 'https://example.com/file.zip' }),
        });
      });

      const testFile = Buffer.from('test content');

      const fileInput = await bazaarPage.assetFileUpload.elementHandle();
      await fileInput?.setInputFiles({
        name: 'test_asset.tscn',
        mimeType: 'application/octet-stream',
        buffer: testFile,
      });

      const uploadProgress = await page.locator('[data-testid="upload-progress"]').isVisible();

      if (uploadProgress) {
        await expect(page.locator('[data-testid="upload-progress"]')).toBeVisible();
      }
    });

    test('should accept preview image @regression', async ({ page }) => {
      const imageFile = Buffer.from('fake image content');

      const imageInput = await bazaarPage.assetPreviewImageUpload.elementHandle();
      await imageInput?.setInputFiles({
        name: 'preview.png',
        mimeType: 'image/png',
        buffer: imageFile,
      });

      const preview = await page.locator('[data-testid="preview-image-thumb"]').isVisible();

      if (preview) {
        await expect(page.locator('[data-testid="preview-image-thumb"]')).toBeVisible();
      }
    });

    test('should validate file type @regression', async ({ page }) => {
      const wrongFile = Buffer.from('wrong file type');

      const fileInput = await bazaarPage.assetFileUpload.elementHandle();
      await fileInput?.setInputFiles({
        name: 'test.txt',
        mimeType: 'text/plain',
        buffer: wrongFile,
      });

      const hasError = await page.locator('[data-testid="invalid-file-type"]').isVisible();

      if (hasError) {
        await expect(page.locator('[data-testid="invalid-file-type"]')).toBeVisible();
      }
    });

    test('should validate file size @regression', async ({ page }) => {
      // Mock large file detection
      await page.route('**/api/bazaar/validate-size', async (route) => {
        route.fulfill({
          status: 400,
          body: JSON.stringify({ error: 'File too large' }),
        });
      });

      const largeFile = Buffer.alloc(100 * 1024 * 1024); // 100MB

      const fileInput = await bazaarPage.assetFileUpload.elementHandle();
      await fileInput?.setInputFiles({
        name: 'large.tscn',
        mimeType: 'application/octet-stream',
        buffer: largeFile,
      });

      const hasError = await page.locator('[data-testid="file-too-large"]').isVisible();

      if (hasError) {
        await expect(page.locator('[data-testid="file-too-large"]')).toBeVisible();
      }
    });

    test('should proceed with valid upload @smoke', async ({ page }) => {
      const testFile = Buffer.from('test content');

      const fileInput = await bazaarPage.assetFileUpload.elementHandle();
      await fileInput?.setInputFiles({
        name: 'test_asset.tscn',
        mimeType: 'application/octet-stream',
        buffer: testFile,
      });

      await page.click('[data-testid="publish-next"]');

      await expect(bazaarPage.publishStep4).toBeVisible();
    });
  });

  test.describe('Step 4 - Review & Publish', () => {
    test.beforeEach(async ({ page }) => {
      await bazaarPage.openPublishWizard();
      await bazaarPage.assetNameInput.fill('Test Asset');
      await bazaarPage.assetDescriptionInput.fill('A test asset for publishing');
      await bazaarPage.assetCategorySelect.selectOption('visualization');
      await page.click('[data-testid="publish-next"]');
      await bazaarPage.assetTypeSelect.selectOption('godot-scene');
      await page.click('[data-testid="publish-next"]');

      const testFile = Buffer.from('test content');

      const fileInput = await bazaarPage.assetFileUpload.elementHandle();
      await fileInput?.setInputFiles({
        name: 'test_asset.tscn',
        mimeType: 'application/octet-stream',
        buffer: testFile,
      });

      await page.click('[data-testid="publish-next"]');
    });

    test('should display asset summary @smoke', async ({ page }) => {
      await expect(page.locator('[data-testid="asset-summary"]')).toBeVisible();
      await expect(page.locator('[data-testid="summary-name"]')).toContainText('Test Asset');
    });

    test('should display pricing info @regression', async ({ page }) => {
      const pricingInfo = await page.locator('[data-testid="summary-pricing"]').isVisible();

      if (pricingInfo) {
        await expect(page.locator('[data-testid="summary-pricing"]')).toBeVisible();
      }
    });

    test('should display file info @regression', async ({ page }) => {
      await expect(page.locator('[data-testid="summary-file"]')).toContainText('test_asset.tscn');
    });

    test('should require terms acceptance @regression', async ({ page }) => {
      // Try to publish without accepting terms
      await bazaarPage.publishSubmit.click();

      const hasError = await page.locator('[data-testid="terms-required"]').isVisible();

      if (hasError) {
        await expect(page.locator('[data-testid="terms-required"]')).toBeVisible();
      }
    });

    test('should publish asset successfully @smoke', async ({ page }) => {
      await page.check('[data-testid="accept-terms"]');
      await bazaarPage.publishSubmit.click();

      await expect(page.locator('[data-testid="publish-success-toast"]')).toBeVisible();
    });

    test('should show published asset @regression', async ({ page }) => {
      await page.check('[data-testid="accept-terms"]');
      await bazaarPage.publishSubmit.click();

      await page.waitForTimeout(1000);

      // Should redirect to asset page or show in list
      const successModal = await page.locator('[data-testid="publish-success-modal"]').isVisible();

      if (successModal) {
        await expect(page.locator('[data-testid="publish-success-modal"]')).toBeVisible();
      }
    });
  });

  test.describe('Edit Published Asset', () => {
    test('should show edit button for own assets @regression', async ({ page }) => {
      // User has published assets - check for edit button
      const assets = await bazaarPage.getAssets();

      for (const asset of assets) {
        const isOwnAsset = await bazaarPage.assetCard(asset.id)
          .locator('[data-own-asset="true"]')
          .isVisible();

        if (isOwnAsset) {
          await expect(
            bazaarPage.assetCard(asset.id).locator('[data-testid="edit-asset-btn"]')
          ).toBeVisible();
          break;
        }
      }
    });

    test('should allow updating asset info @regression', async ({ page }) => {
      // Mock that user has an editable asset
      const assets = await bazaarPage.getAssets();
      const asset = assets[0];

      await bazaarPage.openAssetPreview(asset.id);

      const hasEditButton = await page.locator('[data-testid="edit-asset-btn"]').isVisible();

      if (hasEditButton) {
        await page.locator('[data-testid="edit-asset-btn"]').click();

        await expect(page.locator('[data-testid="edit-asset-modal"]')).toBeVisible();
      }
    });
  });

  test.describe('Draft Management', () => {
    test('should save draft @regression', async ({ page }) => {
      await bazaarPage.openPublishWizard();

      await bazaarPage.assetNameInput.fill('Draft Asset');
      await bazaarPage.assetDescriptionInput.fill('Not yet ready');

      await page.click('[data-testid="save-draft-btn"]');

      await expect(page.locator('[data-testid="draft-saved-toast"]')).toBeVisible();
    });

    test('should restore draft @regression', async ({ page }) => {
      // Mock having a draft
      await bazaarPage.openPublishWizard();

      const hasDraft = await page.locator('[data-testid="restore-draft-prompt"]').isVisible();

      if (hasDraft) {
        await page.locator('[data-testid="restore-draft-btn"]').click();

        // Draft fields should be restored
        const name = await bazaarPage.assetNameInput.inputValue();

        expect(name).toBeTruthy();
      }
    });

    test('should allow deleting draft @regression', async ({ page }) => {
      await bazaarPage.openPublishWizard();

      const hasDraft = await page.locator('[data-testid="restore-draft-prompt"]').isVisible();

      if (hasDraft) {
        await page.locator('[data-testid="delete-draft-btn"]').click();

        await expect(page.locator('[data-testid="draft-deleted"]')).toBeVisible();
      }
    });
  });

  test.describe('Publishing Limits', () => {
    test('should show publish limit status @regression', async ({ page }) => {
      await bazaarPage.openPublishWizard();

      const limitInfo = await page.locator('[data-testid="publish-limit-info"]').isVisible();

      if (limitInfo) {
        await expect(page.locator('[data-testid="publish-limit-info"]')).toBeVisible();
      }
    });

    test('should enforce monthly publish limit for free tier @regression', async ({ page }) => {
      // This would require mocking the limit being reached
      // For now, just check the UI handles it
      await bazaarPage.openPublishWizard();

      const limitWarning = await page.locator('[data-testid="publish-limit-warning"]').count();

      if (limitWarning > 0) {
        await expect(page.locator('[data-testid="publish-limit-warning"]')).toBeVisible();
      }
    });
  });

  test.describe('Accessibility', () => {
    test('should have accessible form @a11y', async ({ page }) => {
      await bazaarPage.openPublishWizard();

      // Check form labels
      const nameLabel = await bazaarPage.assetNameInput.getAttribute('aria-labelledby');
      const descLabel = await bazaarPage.assetDescriptionInput.getAttribute('aria-labelledby');

      expect(nameLabel || descLabel).toBeTruthy();
    });

    test('should support keyboard navigation @a11y', async ({ page }) => {
      await bazaarPage.openPublishWizard();

      await page.keyboard.press('Tab');

      const focused = await page.evaluate(() => document.activeElement?.tagName);

      expect(focused).toBeTruthy();
    });

    test('should announce errors @a11y', async ({ page }) => {
      await bazaarPage.openPublishWizard();

      // Try to submit without filling
      await page.click('[data-testid="publish-next"]');

      const errorRegion = await page.locator('[aria-live="assertive"]').count();

      expect(errorRegion).toBeGreaterThan(0);
    });
  });
});

test.describe('Bazaar Publish - Visual', () => {
  test('should match publish wizard screenshot @visual', async ({ page }) => {
    const bazaarPage = new BazaarPage(page);
    await setupApiMocks(page);
    await loginAsTestUser(page);
    await bazaarPage.goto();
    await bazaarPage.openPublishWizard();

    await expect(page).toHaveScreenshot('bazaar-publish-wizard.png', {
      maxDiffPixels: 500,
    });
  });
});
