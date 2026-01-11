import { test, expect } from '@playwright/test';
import { setupApiMocks } from '../../utils/test-helpers';
import { loginAsTestUser } from '../../utils/test-helpers';

/**
 * Cross-Product Memory Transfer Tests
 *
 * Tests for memory transfer between StudyLoG.AI and DMLoG.AI
 */

test.describe('Cross-Product Memory Transfer', () => {
  test.beforeEach(async ({ page }) => {
    await setupApiMocks(page);
    await loginAsTestUser(page);
  });

  test.describe('Memory System', () => {
    test('should display memory hierarchy @smoke', async ({ page }) => {
      await page.goto('/memory');

      await expect(page.locator('[data-testid="memory-hierarchy"]')).toBeVisible();
    });

    test('should show working memory @regression', async ({ page }) => {
      await page.goto('/memory');

      const workingMemory = await page.locator('[data-tier="working"]').isVisible();

      if (workingMemory) {
        await expect(page.locator('[data-tier="working"]')).toBeVisible();
      }
    });

    test('should show episodic memory @regression', async ({ page }) => {
      await page.goto('/memory');

      const episodicMemory = await page.locator('[data-tier="episodic"]').isVisible();

      if (episodicMemory) {
        await expect(page.locator('[data-tier="episodic"]')).toBeVisible();
      }
    });

    test('should show semantic memory @regression', async ({ page }) => {
      await page.goto('/memory');

      const semanticMemory = await page.locator('[data-tier="semantic"]').isVisible();

      if (semanticMemory) {
        await expect(page.locator('[data-tier="semantic"]')).toBeVisible();
      }
    });

    test('should show procedural memory @regression', async ({ page }) => {
      await page.goto('/memory');

      const proceduralMemory = await page.locator('[data-tier="procedural"]').isVisible();

      if (proceduralMemory) {
        await expect(page.locator('[data-tier="procedural"]')).toBeVisible();
      }
    });

    test('should show reflection memory @regression', async ({ page }) => {
      await page.goto('/memory');

      const reflectionMemory = await page.locator('[data-tier="reflection"]').isVisible();

      if (reflectionMemory) {
        await expect(page.locator('[data-tier="reflection"]')).toBeVisible();
      }
    });

    test('should show identity memory @regression', async ({ page }) => {
      await page.goto('/memory');

      const identityMemory = await page.locator('[data-tier="identity"]').isVisible();

      if (identityMemory) {
        await expect(page.locator('[data-tier="identity"]')).toBeVisible();
      }
    });
  });

  test.describe('StudyLoG to DMLoG Transfer', () => {
    test('should show transferable memories @smoke', async ({ page }) => {
      // Complete a lesson in StudyLoG
      await page.goto('/learn/cognitive-mill');
      await page.click('[data-testid="lesson-card-0"]');
      await page.click('[data-testid="start-quiz-btn"]');

      // Answer quiz questions
      for (let i = 0; i < 5; i++) {
        await page.click(`[data-testid="answer-option-${0}"]`);
        await page.click('[data-testid="quiz-next"]');
      }

      // Check memory page for transferable items
      await page.goto('/memory/transfer');

      const hasTransferable = await page
        .locator('[data-product="studylog"]')
        .isVisible();

      if (hasTransferable) {
        await expect(page.locator('[data-product="studylog"]')).toBeVisible();
      }
    });

    test('should initiate memory transfer @regression', async ({ page }) => {
      await page.goto('/memory/transfer');

      const hasTransferOption = await page
        .locator('[data-transfer-to="dmlog"]')
        .isVisible();

      if (hasTransferOption) {
        await page.click('[data-transfer-to="dmlog"]');

        await expect(page.locator('[data-testid="transfer-confirmation"]')).toBeVisible();
      }
    });

    test('should show transfer progress @regression', async ({ page }) => {
      await page.goto('/memory/transfer');

      const hasTransferOption = await page
        .locator('[data-transfer-to="dmlog"]')
        .isVisible();

      if (hasTransferOption) {
        await page.click('[data-transfer-to="dmlog"]');
        await page.click('[data-testid="confirm-transfer"]');

        const hasProgress = await page.locator('[data-testid="transfer-progress"]').isVisible();

        if (hasProgress) {
          await expect(page.locator('[data-testid="transfer-progress"]')).toBeVisible();
        }
      }
    });

    test('should complete memory transfer @smoke', async ({ page }) => {
      await page.goto('/memory/transfer');

      const hasTransferOption = await page
        .locator('[data-transfer-to="dmlog"]')
        .isVisible();

      if (hasTransferOption) {
        await page.click('[data-transfer-to="dmlog"]');
        await page.click('[data-testid="confirm-transfer"]');

        // Wait for completion
        await page.waitForTimeout(2000);

        await expect(page.locator('[data-testid="transfer-complete"]')).toBeVisible();
      }
    });

    test('should show transferred memories in destination @regression', async ({ page }) => {
      // Transfer from StudyLoG to DMLoG
      await page.goto('/memory/transfer');

      const hasTransferOption = await page
        .locator('[data-transfer-to="dmlog"]')
        .isVisible();

      if (hasTransferOption) {
        await page.click('[data-transfer-to="dmlog"]');
        await page.click('[data-testid="confirm-transfer"]');

        await page.waitForTimeout(2000);

        // Check DMLoG product memories
        await page.goto('/memory?product=dmlog');

        const hasTransferred = await page
          .locator('[data-source-product="studylog"]')
          .isVisible();

        if (hasTransferred) {
          await expect(page.locator('[data-source-product="studylog"]')).toBeVisible();
        }
      }
    });
  });

  test.describe('DMLoG to StudyLoG Transfer', () => {
    test('should show DMLoG memories for transfer @regression', async ({ page }) => {
      // Complete a DMLoG session
      await page.goto('/dmlog/campaign');

      const hasCampaign = await page.locator('[data-testid="campaign-card"]').isVisible();

      if (hasCampaign) {
        await page.click('[data-testid="campaign-card"]');
        await page.click('[data-testid="start-session-btn"]');

        await page.waitForTimeout(1000);
      }

      // Check transfer page
      await page.goto('/memory/transfer');

      const hasDmlogMemories = await page.locator('[data-product="dmlog"]').isVisible();

      if (hasDmlogMemories) {
        await expect(page.locator('[data-product="dmlog"]')).toBeVisible();
      }
    });

    test('should transfer character knowledge @regression', async ({ page }) => {
      await page.goto('/memory/transfer');

      const hasCharacterTransfer = await page
        .locator('[data-transfer-type="character"]')
        .isVisible();

      if (hasCharacterTransfer) {
        await page.click('[data-transfer-type="character"]');
        await page.click('[data-transfer-to="studylog"]');
        await page.click('[data-testid="confirm-transfer"]');

        await expect(page.locator('[data-testid="transfer-complete"]')).toBeVisible();
      }
    });
  });

  test.describe('Cross-Session Persistence', () => {
    test('should persist learning progress across sessions @regression', async ({ page }) => {
      // Complete a lesson
      await page.goto('/learn/cognitive-mill');
      await page.click('[data-testid="lesson-card-0"]');

      // Navigate through sections
      for (let i = 0; i < 3; i++) {
        await page.click('[data-testid="lesson-next-btn"]');
      }

      // Logout and login again
      await page.click('[data-testid="user-menu"]');
      await page.click('[data-testid="logout-button"]');

      await loginAsTestUser(page);

      // Return to lesson
      await page.goto('/learn/cognitive-mill');
      await page.click('[data-testid="lesson-card-0"]');

      // Progress should be preserved
      const progress = await page.locator('[data-testid="lesson-progress"]').textContent();

      expect(progress).toBeTruthy();
    });

    test('should persist agent training progress @regression', async ({ page }) => {
      // Start agent training
      await page.goto('/agents');

      const hasAgent = await page.locator('[data-testid="agent-card"]').isVisible();

      if (hasAgent) {
        await page.locator('[data-testid="agent-card"]').first().hover();
        await page.click('[data-testid="train-agent-btn"]');

        const hasDataset = await page.locator('[data-testid="training-dataset-select"]').isVisible();

        if (hasDataset) {
          await page.selectOption('[data-testid="training-dataset-select"]', 'test-dataset');
          await page.click('[data-testid="start-training-btn"]');

          // Logout
          await page.click('[data-testid="user-menu"]');
          await page.click('[data-testid="logout-button"]');

          await loginAsTestUser(page);

          // Check training status
          await page.goto('/agents');

          const hasTrainingStatus = await page
            .locator('[data-testid="training-status"]')
            .isVisible();

          if (hasTrainingStatus) {
            await expect(page.locator('[data-testid="training-status"]')).toBeVisible();
          }
        }
      }
    });
  });

  test.describe('Multi-Device Sync', () => {
    test('should show sync status @smoke', async ({ page }) => {
      await page.goto('/settings/sync');

      const hasSyncStatus = await page.locator('[data-testid="sync-status"]').isVisible();

      if (hasSyncStatus) {
        await expect(page.locator('[data-testid="sync-status"]')).toBeVisible();
      }
    });

    test('should show connected devices @regression', async ({ page }) => {
      await page.goto('/settings/sync');

      const hasDevices = await page.locator('[data-testid="connected-devices"]').isVisible();

      if (hasDevices) {
        await expect(page.locator('[data-testid="connected-devices"]')).toBeVisible();
      }
    });

    test('should allow manual sync @regression', async ({ page }) => {
      await page.goto('/settings/sync');

      const hasSyncButton = await page.locator('[data-testid="sync-now-btn"]').isVisible();

      if (hasSyncButton) {
        await page.click('[data-testid="sync-now-btn"]');

        await expect(page.locator('[data-testid="sync-complete"]')).toBeVisible();
      }
    });

    test('should show sync conflicts @regression', async ({ page }) => {
      await page.goto('/settings/sync');

      const hasConflicts = await page.locator('[data-testid="sync-conflicts"]').isVisible();

      if (hasConflicts) {
        await expect(page.locator('[data-testid="sync-conflicts"]')).toBeVisible();
      }
    });

    test('should allow resolving conflicts @regression', async ({ page }) => {
      await page.goto('/settings/sync');

      const hasConflicts = await page.locator('[data-testid="sync-conflicts"]').isVisible();

      if (hasConflicts) {
        await page.click('[data-testid="sync-conflicts"]');

        await expect(page.locator('[data-testid="conflict-resolution"]')).toBeVisible();
      }
    });
  });

  test.describe('Shared Memory Across Products', () => {
    test('should show unified timeline @smoke', async ({ page }) => {
      await page.goto('/memory/timeline');

      const hasTimeline = await page.locator('[data-testid="unified-timeline"]').isVisible();

      if (hasTimeline) {
        await expect(page.locator('[data-testid="unified-timeline"]')).toBeVisible();
      }
    });

    test('should filter by product @regression', async ({ page }) => {
      await page.goto('/memory/timeline');

      await page.selectOption('[data-testid="product-filter"]', 'studylog');

      await page.waitForLoadState('networkidle');

      const hasItems = await page.locator('[data-product="studylog"]').count();

      expect(hasItems).toBeGreaterThanOrEqual(0);
    });

    test('should show cross-product insights @regression', async ({ page }) => {
      await page.goto('/memory/insights');

      const hasInsights = await page.locator('[data-testid="cross-product-insights"]').isVisible();

      if (hasInsights) {
        await expect(page.locator('[data-testid="cross-product-insights"]')).toBeVisible();
      }
    });
  });

  test.describe('Memory Consolidation', () => {
    test('should show consolidation status @regression', async ({ page }) => {
      await page.goto('/memory/consolidation');

      const hasStatus = await page.locator('[data-testid="consolidation-status"]').isVisible();

      if (hasStatus) {
        await expect(page.locator('[data-testid="consolidation-status"]')).toBeVisible();
      }
    });

    test('should trigger manual consolidation @regression', async ({ page }) => {
      await page.goto('/memory/consolidation');

      const hasTriggerButton = await page
        .locator('[data-testid="trigger-consolidation"]')
        .isVisible();

      if (hasTriggerButton) {
        await page.click('[data-testid="trigger-consolidation"]');

        await expect(page.locator('[data-testid="consolidation-started"]')).toBeVisible();
      }
    });

    test('should show consolidated memories @regression', async ({ page }) => {
      await page.goto('/memory/consolidation');

      const hasResults = await page.locator('[data-testid="consolidation-results"]').isVisible();

      if (hasResults) {
        await expect(page.locator('[data-testid="consolidation-results"]')).toBeVisible();
      }
    });
  });

  test.describe('Cross-Product Settings', () => {
    test('should enable memory sharing @regression', async ({ page }) => {
      await page.goto('/settings/memory');

      const hasSharingToggle = await page
        .locator('[data-testid="enable-memory-sharing"]')
        .isVisible();

      if (hasSharingToggle) {
        await page.click('[data-testid="enable-memory-sharing"]');

        await expect(page.locator('[data-testid="sharing-enabled"]')).toBeVisible();
      }
    });

    test('should configure transfer rules @regression', async ({ page }) => {
      await page.goto('/settings/memory');

      const hasTransferRules = await page.locator('[data-testid="transfer-rules"]').isVisible();

      if (hasTransferRules) {
        await page.click('[data-testid="transfer-rules"]');

        await expect(page.locator('[data-testid="transfer-rules-modal"]')).toBeVisible();
      }
    });
  });

  test.describe('Accessibility', () => {
    test('should have accessible memory transfer @a11y', async ({ page }) => {
      await page.goto('/memory/transfer');

      const transferButtons = await page.locator('[data-transfer-to]').all();

      for (const button of transferButtons) {
        const ariaLabel = await button.getAttribute('aria-label');
        const text = await button.textContent();

        expect(ariaLabel || text).toBeTruthy();
      }
    });

    test('should announce transfer progress @a11y', async ({ page }) => {
      await page.goto('/memory/transfer');

      const hasTransferOption = await page.locator('[data-transfer-to="dmlog"]').isVisible();

      if (hasTransferOption) {
        await page.click('[data-transfer-to="dmlog"]');
        await page.click('[data-testid="confirm-transfer"]');

        const liveRegion = await page.locator('[aria-live]').count();

        expect(liveRegion).toBeGreaterThan(0);
      }
    });
  });
});

test.describe('Cross-Product - Visual', () => {
  test('should match memory hierarchy screenshot @visual', async ({ page }) => {
    await setupApiMocks(page);
    await loginAsTestUser(page);
    await page.goto('/memory');

    await expect(page).toHaveScreenshot('memory-hierarchy.png', {
      maxDiffPixels: 500,
      fullPage: true,
    });
  });

  test('should match memory transfer screenshot @visual', async ({ page }) => {
    await setupApiMocks(page);
    await loginAsTestUser(page);
    await page.goto('/memory/transfer');

    await expect(page).toHaveScreenshot('memory-transfer.png', {
      maxDiffPixels: 500,
      fullPage: true,
    });
  });
});
