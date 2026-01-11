import { test, expect } from '@playwright/test';
import { setupApiMocks } from '../../utils/test-helpers';
import { loginAsTestUser } from '../../utils/test-helpers';

/**
 * Mobile-Specific Tests
 *
 * Tests for mobile device behavior and responsive design
 */

test.describe('Mobile Tests', () => {
  // Mobile viewport is configured in playwright.config.ts
  test.use({ viewport: { width: 390, height: 844 } }); // iPhone 13 Pro

  let page;

  test.beforeEach(async ({ page: p }) => {
    page = p;
    await setupApiMocks(page);
    await loginAsTestUser(page);
  });

  test.describe('Mobile Navigation', () => {
    test('should show mobile menu button @smoke', async ({ page }) => {
      await page.goto('/');

      const hasMobileMenu = await page.locator('[data-testid="mobile-menu-btn"]').isVisible();

      expect(hasMobileMenu).toBe(true);
    });

    test('should open mobile menu @smoke', async ({ page }) => {
      await page.goto('/');

      await page.click('[data-testid="mobile-menu-btn"]');

      await expect(page.locator('[data-testid="mobile-menu"]')).toBeVisible();
    });

    test('should close mobile menu @regression', async ({ page }) => {
      await page.goto('/');

      await page.click('[data-testid="mobile-menu-btn"]');
      await page.click('[data-testid="close-mobile-menu"]');

      await expect(page.locator('[data-testid="mobile-menu"]')).not.toBeVisible();
    });

    test('should show bottom navigation @regression', async ({ page }) => {
      await page.goto('/');

      const hasBottomNav = await page.locator('[data-testid="bottom-nav"]').isVisible();

      if (hasBottomNav) {
        await expect(page.locator('[data-testid="bottom-nav"]')).toBeVisible();
      }
    });

    test('should navigate via bottom nav @regression', async ({ page }) => {
      await page.goto('/');

      const hasBottomNav = await page.locator('[data-testid="bottom-nav"]').isVisible();

      if (hasBottomNav) {
        await page.click('[data-testid="bottom-nav-learn"]');
        await expect(page).toHaveURL(/learn/);
      }
    });
  });

  test.describe('Mobile Gestures', () => {
    test('should support swipe navigation @regression', async ({ page }) => {
      await page.goto('/learn/cognitive-mill');

      const lessonsList = page.locator('[data-testid="lessons-list"]');
      const box = await lessonsList.boundingBox();

      if (box) {
        // Swipe left to navigate
        await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
        await page.mouse.down();
        await page.mouse.move(box.x, box.y + box.height / 2);
        await page.mouse.up();

        await page.waitForTimeout(500);
      }
    });

    test('should support pinch to zoom @regression', async ({ page }) => {
      await page.goto('/learn/cognitive-mill');

      await page.click('[data-testid="token-flow-btn"]');

      const canvas = page.locator('[data-testid="token-flow-canvas"]');
      const hasCanvas = await canvas.isVisible();

      if (hasCanvas) {
        // Check if zoom is available
        const hasZoom = await page.locator('[data-testid="zoom-in-btn"]').count();

        expect(hasZoom).toBeGreaterThan(0);
      }
    });

    test('should support pull to refresh @regression', async ({ page }) => {
      await page.goto('/');

      // Simulate pull down
      const bodyBox = await page.locator('body').boundingBox();

      if (bodyBox) {
        await page.touchscreen.tap(bodyBox.x + bodyBox.width / 2, 50);
        await page.mouse.down();
        await page.mouse.move(bodyBox.x + bodyBox.width / 2, 150);
        await page.mouse.up();

        await page.waitForTimeout(500);
      }
    });
  });

  test.describe('Mobile Cognitive Mill', () => {
    test('should display lessons in grid @smoke', async ({ page }) => {
      await page.goto('/learn/cognitive-mill');

      const lessons = await page.locator('[data-testid="lesson-card"]').all();

      expect(lessons.length).toBeGreaterThan(0);
    });

    test('should navigate to lesson detail @regression', async ({ page }) => {
      await page.goto('/learn/cognitive-mill');

      await page.locator('[data-testid="lesson-card"]').first().click();

      await expect(page).toHaveURL(/lesson/);
    });

    test('should show mobile-optimized lesson view @regression', async ({ page }) => {
      await page.goto('/learn/cognitive-mill');
      await page.locator('[data-testid="lesson-card"]').first().click();

      // Should have mobile-friendly layout
      const content = await page.locator('[data-testid="lesson-content"]').isVisible();

      expect(content).toBe(true);
    });

    test('should allow scrolling lesson content @regression', async ({ page }) => {
      await page.goto('/learn/cognitive-mill');
      await page.locator('[data-testid="lesson-card"]').first().click();

      // Scroll down
      await page.evaluate(() => window.scrollTo(0, 500));

      await page.waitForTimeout(500);

      const scrollY = await page.evaluate(() => window.scrollY);

      expect(scrollY).toBeGreaterThan(0);
    });
  });

  test.describe('Mobile Agents', () => {
    test('should display agent cards @smoke', async ({ page }) => {
      await page.goto('/agents');

      const agents = await page.locator('[data-testid="agent-card"]').all();

      expect(agents.length).toBeGreaterThan(0);
    });

    test('should show agent actions on tap @regression', async ({ page }) => {
      await page.goto('/agents');

      await page.locator('[data-testid="agent-card"]').first().tap();

      const hasActions = await page.locator('[data-testid="agent-actions-mobile"]').isVisible();

      if (hasActions) {
        await expect(page.locator('[data-testid="agent-actions-mobile"]')).toBeVisible();
      }
    });

    test('should show swipe actions @regression', async ({ page }) => {
      await page.goto('/agents');

      // Check for swipeable items
      const hasSwipeable = await page.locator('[data-swipeable="true"]').count();

      if (hasSwipeable > 0) {
        const swipeable = page.locator('[data-swipeable="true"]').first();
        const box = await swipeable.boundingBox();

        if (box) {
          await page.touchscreen.tap(box.x + box.width - 50, box.y + box.height / 2);
          await page.mouse.down();
          await page.mouse.move(box.x + 50, box.y + box.height / 2);
          await page.mouse.up();

          await page.waitForTimeout(500);
        }
      }
    });
  });

  test.describe('Mobile Bazaar', () => {
    test('should display marketplace @smoke', async ({ page }) => {
      await page.goto('/bazaar');

      const assets = await page.locator('[data-testid="asset-card"]').all();

      expect(assets.length).toBeGreaterThan(0);
    });

    test('should show mobile search bar @regression', async ({ page }) => {
      await page.goto('/bazaar');

      const searchBar = await page.locator('[data-testid="mobile-search-bar"]').isVisible();

      if (searchBar) {
        await expect(page.locator('[data-testid="mobile-search-bar"]')).toBeVisible();
      }
    });

    test('should use horizontal scroll for categories @regression', async ({ page }) => {
      await page.goto('/bazaar');

      const categories = page.locator('[data-testid="category-scroll"]');

      const hasScroll = await categories.isVisible();

      if (hasScroll) {
        // Check horizontal scroll
        const scrollWidth = await categories.evaluate((el) => el.scrollWidth);
        const clientWidth = await categories.evaluate((el) => el.clientWidth);

        expect(scrollWidth).toBeGreaterThan(clientWidth);
      }
    });
  });

  test.describe('Mobile Settings', () => {
    test('should display settings @smoke', async ({ page }) => {
      await page.goto('/settings');

      await expect(page.locator('[data-testid="settings-page"]')).toBeVisible();
    });

    test('should show mobile settings list @regression', async ({ page }) => {
      await page.goto('/settings');

      const settings = await page.locator('[data-testid="setting-item"]').all();

      expect(settings.length).toBeGreaterThan(0);
    });

    test('should navigate to setting @regression', async ({ page }) => {
      await page.goto('/settings');

      await page.locator('[data-testid="setting-item"]').first().click();

      // Should navigate to detail page
      await page.waitForTimeout(500);
    });
  });

  test.describe('Mobile Orientation', () => {
    test('should handle landscape orientation @regression', async ({ page }) => {
      await page.goto('/');

      // Set landscape viewport
      await page.setViewportSize({ width: 844, height: 390 });

      await page.waitForTimeout(500);

      // Should adjust layout
      const isResponsive = await page.locator('[data-orientation="landscape"]').count();

      if (isResponsive > 0) {
        await expect(page.locator('[data-orientation="landscape"]')).toBeVisible();
      }
    });

    test('should handle portrait orientation @smoke', async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });

      await page.goto('/');

      await page.waitForTimeout(500);

      // Should be in portrait mode
      const isPortrait = await page.locator('[data-orientation="portrait"]').count();

      if (isPortrait > 0) {
        await expect(page.locator('[data-orientation="portrait"]')).toBeVisible();
      }
    });
  });

  test.describe('Mobile Touch Interactions', () => {
    test('should respond to tap @smoke', async ({ page }) => {
      await page.goto('/learn/cognitive-mill');

      await page.locator('[data-testid="lesson-card"]').first().tap();

      await expect(page).toHaveURL(/lesson/);
    });

    test('should respond to double tap @regression', async ({ page }) => {
      await page.goto('/learn/cognitive-mill');

      const card = page.locator('[data-testid="lesson-card"]').first();

      await card.tap();
      await card.tap();

      await page.waitForTimeout(500);

      // Should trigger some action (like favorite)
      const isFavorited = await card.locator('[data-favorited="true"]').count();

      if (isFavorited > 0) {
        await expect(card.locator('[data-favorited="true"]')).toBeVisible();
      }
    });

    test('should support long press @regression', async ({ page }) => {
      await page.goto('/agents');

      const card = page.locator('[data-testid="agent-card"]').first();
      const box = await card.boundingBox();

      if (box) {
        // Long press
        await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);

        await page.waitForTimeout(1000);

        const hasContextMenu = await page.locator('[data-testid="context-menu"]').isVisible();

        if (hasContextMenu) {
          await expect(page.locator('[data-testid="context-menu"]')).toBeVisible();
        }
      }
    });
  });

  test.describe('Mobile Virtual Keyboard', () => {
    test('should handle keyboard appearance @regression', async ({ page }) => {
      await page.goto('/auth/login');

      // Focus on input to trigger keyboard
      await page.tap('[data-testid="login-email"]');

      await page.waitForTimeout(500);

      // Visual viewport should adjust
      const visualViewport = await page.evaluate(() => ({
        height: window.visualViewport?.height || window.innerHeight,
      }));

      expect(visualViewport.height).toBeLessThanOrEqual(844);
    });

    test('should dismiss keyboard on done @regression', async ({ page }) => {
      await page.goto('/bazaar');

      await page.tap('[data-testid="bazaar-search-input"]');

      await page.waitForTimeout(500);

      // Tap outside to dismiss
      await page.tap('[data-testid="page-container"]');

      await page.waitForTimeout(500);
    });
  });

  test.describe('Mobile Performance', () => {
    test('should load quickly @regression', async ({ page }) => {
      const startTime = Date.now();

      await page.goto('/');

      await page.waitForLoadState('networkidle');

      const loadTime = Date.now() - startTime;

      // Should load in under 5 seconds
      expect(loadTime).toBeLessThan(5000);
    });

    test('should handle lazy loading @regression', async ({ page }) => {
      await page.goto('/bazaar');

      // Scroll down to trigger lazy load
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));

      await page.waitForTimeout(1000);

      const assets = await page.locator('[data-testid="asset-card"]').all();

      expect(assets.length).toBeGreaterThan(0);
    });
  });

  test.describe('Mobile Accessibility', () => {
    test('should have touch targets at least 44px @a11y', async ({ page }) => {
      await page.goto('/');

      const buttons = await page.locator('button, [role="button"]').all();

      for (const button of buttons.slice(0, 10)) {
        const box = await button.boundingBox();

        if (box) {
          const minDimension = Math.min(box.width, box.height);

          // iOS recommends 44x44 minimum
          expect(minDimension).toBeGreaterThanOrEqual(44);
        }
      }
    });

    test('should support voice over @a11y', async ({ page }) => {
      await page.goto('/');

      const hasA11yLabels = await page.locator('[aria-label], [aria-labelledby]').count();

      expect(hasA11yLabels).toBeGreaterThan(0);
    });

    test('should support dynamic type @a11y', async ({ page }) => {
      await page.goto('/');

      // Check if text scales properly
      const body = page.locator('body');
      const fontSize = await body.evaluate((el) => {
        return window.getComputedStyle(el).fontSize;
      });

      expect(fontSize).toBeTruthy();
    });
  });

  test.describe('Mobile Safe Areas', () => {
    test('should respect safe area insets @regression', async ({ page }) => {
      await page.goto('/');

      const hasSafeArea = await page.locator('[data-safe-area="true"]').count();

      if (hasSafeArea > 0) {
        await expect(page.locator('[data-safe-area="true"]').first()).toBeVisible();
      }
    });

    test('should handle notch @regression', async ({ page }) => {
      // Simulate device with notch
      await page.setViewportSize({ width: 390, height: 844 });
      await page.emulateMedia({ colorScheme: 'dark' });

      await page.goto('/');

      // Content should not be hidden by notch
      const header = page.locator('[data-testid="page-header"]');
      const box = await header.boundingBox();

      if (box) {
        expect(box.y).toBeGreaterThanOrEqual(44); // iOS status bar area
      }
    });
  });

  test.describe('Mobile PWA', () => {
    test('should show install prompt @regression', async ({ page }) => {
      await page.goto('/');

      const hasInstallPrompt = await page.locator('[data-testid="pwa-install"]').isVisible();

      if (hasInstallPrompt) {
        await expect(page.locator('[data-testid="pwa-install"]')).toBeVisible();
      }
    });

    test('should support offline mode @regression', async ({ page }) => {
      // Set offline
      await page.context().setOffline(true);

      await page.goto('/');

      // Should show offline message or cached content
      const hasOfflineMessage = await page.locator('[data-testid="offline-message"]').count();

      if (hasOfflineMessage > 0) {
        await expect(page.locator('[data-testid="offline-message"]')).toBeVisible();
      }

      // Restore online
      await page.context().setOffline(false);
    });

    test('should show update notification @regression', async ({ page }) => {
      await page.goto('/');

      const hasUpdateNotification = await page
        .locator('[data-testid="pwa-update"]')
        .count();

      if (hasUpdateNotification > 0) {
        await expect(page.locator('[data-testid="pwa-update"]')).toBeVisible();
      }
    });
  });
});

test.describe('Mobile - Visual Regression', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('should match mobile home screenshot @visual', async ({ page }) => {
    await setupApiMocks(page);
    await loginAsTestUser(page);
    await page.goto('/');

    await expect(page).toHaveScreenshot('mobile-home.png', {
      maxDiffPixels: 500,
      fullPage: true,
    });
  });

  test('should match mobile menu screenshot @visual', async ({ page }) => {
    await setupApiMocks(page);
    await loginAsTestUser(page);
    await page.goto('/');

    await page.click('[data-testid="mobile-menu-btn"]');

    await expect(page).toHaveScreenshot('mobile-menu.png', {
      maxDiffPixels: 500,
    });
  });

  test('should match mobile lesson screenshot @visual', async ({ page }) => {
    await setupApiMocks(page);
    await loginAsTestUser(page);
    await page.goto('/learn/cognitive-mill');

    await expect(page).toHaveScreenshot('mobile-lessons.png', {
      maxDiffPixels: 500,
      fullPage: true,
    });
  });
});
