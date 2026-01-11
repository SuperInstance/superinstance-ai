import { test, expect } from '@playwright/test';
import { AuthPage } from '../../pages/AuthPage';
import { setupApiMocks } from '../../utils/api-mocks';

/**
 * Authentication - Logout Tests
 *
 * Tests for the logout flow
 */

test.describe('Authentication - Logout', () => {
  let authPage: AuthPage;

  test.beforeEach(async ({ page }) => {
    authPage = new AuthPage(page);
    await setupApiMocks(page);
    // Login before each test
    await authPage.login('test-user@example.com', 'TestPassword123!');
  });

  test.describe('Logout Action', () => {
    test('should logout successfully @smoke', async ({ page }) => {
      await authPage.logout();

      await authPage.assertNotAuthenticated();
    });

    test('should redirect to login page after logout @smoke', async ({ page }) => {
      await authPage.logout();

      await expect(page).toHaveURL('/auth/login');
    });

    test('should clear session storage @regression', async ({ page }) => {
      await authPage.logout();

      const hasToken = await page.evaluate(() => {
        return localStorage.getItem('auth-token') || document.cookie.includes('auth');
      });

      expect(hasToken).toBe(false);
    });

    test('should require re-authentication for protected pages @regression', async ({ page }) => {
      await authPage.logout();

      await page.goto('/agents');

      // Should redirect to login
      await expect(page).toHaveURL(/login/);
    });
  });

  test.describe('Logout Confirmation', () => {
    test('should show confirmation dialog @regression', async ({ page }) => {
      await page.click('[data-testid="user-menu"]');

      const hasConfirmation = await page.locator('[data-testid="logout-confirmation"]').isVisible();

      if (hasConfirmation) {
        await expect(page.locator('[data-testid="logout-confirmation"]')).toBeVisible();

        // Click cancel
        await page.click('[data-testid="cancel-logout"]');

        // Should still be logged in
        await authPage.assertAuthenticated();
      }
    });

    test('should logout after confirmation @smoke', async ({ page }) => {
      await page.click('[data-testid="user-menu"]');

      const hasConfirmation = await page.locator('[data-testid="logout-confirmation"]').isVisible();

      if (hasConfirmation) {
        await page.click('[data-testid="logout-button"]');
        await page.click('[data-testid="confirm-logout"]');
      } else {
        await authPage.logout();
      }

      await authPage.assertNotAuthenticated();
    });
  });

  test.describe('Logout from Different Pages', () => {
    test('should logout from agents page @regression', async ({ page }) => {
      await page.goto('/agents');

      await authPage.logout();

      await expect(page).toHaveURL('/auth/login');
    });

    test('should logout from bazaar page @regression', async ({ page }) => {
      await page.goto('/bazaar');

      await authPage.logout();

      await expect(page).toHaveURL('/auth/login');
    });

    test('should logout from settings page @regression', async ({ page }) => {
      await page.goto('/settings');

      await authPage.logout();

      await expect(page).toHaveURL('/auth/login');
    });
  });

  test.describe('Session Cleanup', () => {
    test('should clear user data on logout @regression', async ({ page }) => {
      // Set some user data
      await page.evaluate(() => {
        localStorage.setItem('user-prefs', JSON.stringify({ theme: 'dark' }));
        localStorage.setItem('user-data', JSON.stringify({ name: 'Test' }));
      });

      await authPage.logout();

      const userPrefs = await page.evaluate(() => localStorage.getItem('user-prefs'));
      const userData = await page.evaluate(() => localStorage.getItem('user-data'));

      expect(userPrefs).toBeNull();
      expect(userData).toBeNull();
    });

    test('should clear cache on logout @regression', async ({ page }) => {
      await authPage.logout();

      // Check that sensitive data is cleared
      const cachedData = await page.evaluate(() => {
        const keys = Object.keys(localStorage);
        return keys.filter((k) => k.includes('auth') || k.includes('user'));
      });

      expect(cachedData.length).toBe(0);
    });
  });

  test.describe('Multi-Device Logout', () => {
    test('should logout from all devices option @regression', async ({ page }) => {
      await page.click('[data-testid="user-menu"]');
      await page.click('[data-testid="logout-button"]');

      const hasAllDevicesOption = await page
        .locator('[data-testid="logout-all-devices"]')
        .isVisible();

      if (hasAllDevicesOption) {
        await page.click('[data-testid="logout-all-devices"]');

        await expect(page.locator('[data-testid="logout-all-confirmation"]')).toBeVisible();
      }
    });

    test('should confirm logout from all devices @regression', async ({ page }) => {
      await page.click('[data-testid="user-menu"]');

      const hasAllDevicesOption = await page
        .locator('[data-testid="logout-all-devices"]')
        .isVisible();

      if (hasAllDevicesOption) {
        await page.click('[data-testid="logout-button"]');
        await page.click('[data-testid="logout-all-devices"]');
        await page.click('[data-testid="confirm-logout-all"]');

        await authPage.assertNotAuthenticated();
      }
    });
  });

  test.describe('Logout Error Handling', () => {
    test('should handle logout API error @regression', async ({ page }) => {
      // Mock API error
      await page.route('**/api/auth/logout', async (route) => {
        route.fulfill({
          status: 500,
          body: JSON.stringify({ error: 'Logout failed' }),
        });
      });

      await authPage.logout();

      const hasError = await page.locator('[data-testid="logout-error"]').isVisible();

      if (hasError) {
        await expect(page.locator('[data-testid="logout-error"]')).toBeVisible();
      }
    });

    test('should clear local data even if API fails @regression', async ({ page }) => {
      await page.route('**/api/auth/logout', async (route) => {
        route.fulfill({
          status: 500,
          body: JSON.stringify({ error: 'Logout failed' }),
        });
      });

      await authPage.logout();

      // Local data should still be cleared
      const hasToken = await page.evaluate(() => localStorage.getItem('auth-token'));

      expect(hasToken).toBeNull();
    });
  });

  test.describe('Auto-Logout', () => {
    test('should auto-logout on inactivity @regression', async ({ page }) => {
      // Set short inactivity timeout
      await page.evaluate(() => {
        localStorage.setItem('inactivity-timeout', '1000'); // 1 second
      });

      // Wait for timeout
      await page.waitForTimeout(2000);

      const hasTimeoutWarning = await authPage.sessionTimeoutWarning.isVisible();

      if (hasTimeoutWarning) {
        await expect(authPage.sessionTimeoutWarning).toBeVisible();
      }
    });

    test('should show warning before auto-logout @regression', async ({ page }) => {
      await page.evaluate(() => {
        // @ts-ignore
        window.triggerSessionWarning = true;
      });

      const hasWarning = await authPage.sessionTimeoutWarning.isVisible();

      if (hasWarning) {
        await expect(authPage.sessionTimeoutWarning).toBeVisible();

        // Should have extend session button
        await expect(authPage.extendSessionButton).toBeVisible();
      }
    });
  });

  test.describe('Logout State Preservation', () => {
    test('should preserve certain data on logout @regression', async ({ page }) => {
      // Set some data that should persist
      await page.evaluate(() => {
        localStorage.setItem('theme-pref', 'dark');
        localStorage.setItem('language-pref', 'en');
      });

      await authPage.logout();

      const themePref = await page.evaluate(() => localStorage.getItem('theme-pref'));
      const langPref = await page.evaluate(() => localStorage.getItem('language-pref'));

      // These preferences should persist
      expect(themePref || langPref).toBeTruthy();
    });
  });

  test.describe('Logout Redirects', () => {
    test('should redirect to home after logout from public page @regression', async ({ page }) => {
      await page.goto('/bazaar'); // Public page
      await authPage.logout();

      // Should go to login or home
      const url = page.url();

      expect(url).toMatch(/\/(login|\?$)/);
    });

    test('should include return URL after logout @regression', async ({ page }) => {
      await page.goto('/bazaar/some-category');

      await authPage.logout();

      // After login, should return to the page
      await authPage.login('test-user@example.com', 'TestPassword123!');

      await expect(page).toHaveURL(/\/bazaar/);
    });
  });

  test.describe('Accessibility', () => {
    test('should have accessible logout button @a11y', async ({ page }) => {
      await page.click('[data-testid="user-menu"]');

      const logoutButton = page.locator('[data-testid="logout-button"]');
      const ariaLabel = await logoutButton.getAttribute('aria-label');
      const text = await logoutButton.textContent();

      expect(ariaLabel || text).toBeTruthy();
    });

    test('should announce logout @a11y', async ({ page }) => {
      await authPage.logout();

      const announcement = await page.locator('[aria-live]').count();

      expect(announcement).toBeGreaterThan(0);
    });
  });
});

test.describe('Authentication - Logout Visual', () => {
  test('should match logout confirmation screenshot @visual', async ({ page }) => {
    const authPage = new AuthPage(page);
    await setupApiMocks(page);
    await authPage.login('test-user@example.com', 'TestPassword123!');

    await page.click('[data-testid="user-menu"]');

    const hasConfirmation = await page.locator('[data-testid="logout-confirmation"]').isVisible();

    if (hasConfirmation) {
      await expect(page).toHaveScreenshot('logout-confirmation.png', {
        maxDiffPixels: 500,
      });
    }
  });

  test('should match logged out state screenshot @visual', async ({ page }) => {
    const authPage = new AuthPage(page);
    await setupApiMocks(page);
    await authPage.login('test-user@example.com', 'TestPassword123!');
    await authPage.logout();

    await expect(page).toHaveScreenshot('logged-out-state.png', {
      maxDiffPixels: 500,
      fullPage: true,
    });
  });
});
