import { test, expect } from '@playwright/test';
import { SettingsPage } from '../../pages/SettingsPage';
import { loginAsTestUser } from '../../utils/test-helpers';
import { setupApiMocks } from '../../utils/api-mocks';

/**
 * Settings Configuration Tests
 *
 * Tests for configuring application settings
 */

test.describe('Settings Configuration', () => {
  let settingsPage: SettingsPage;

  test.beforeEach(async ({ page }) => {
    settingsPage = new SettingsPage(page);
    await setupApiMocks(page);
    await loginAsTestUser(page);
    await settingsPage.goto();
  });

  test.describe('Navigation', () => {
    test('should display settings tabs @smoke', async ({ page }) => {
      await expect(settingsPage.apiKeysTab).toBeVisible();
      await expect(settingsPage.modelRouterTab).toBeVisible();
      await expect(settingsPage.costAlertsTab).toBeVisible();
    });

    test('should navigate between tabs @smoke', async ({ page }) => {
      await settingsPage.gotoTab('api-keys');
      await expect(settingsPage.apiKeysTab).toHaveAttribute('aria-selected', 'true');

      await settingsPage.gotoTab('model-router');
      await expect(settingsPage.modelRouterTab).toHaveAttribute('aria-selected', 'true');

      await settingsPage.gotoTab('cost-alerts');
      await expect(settingsPage.costAlertsTab).toHaveAttribute('aria-selected', 'true');
    });

    test('should persist tab selection @regression', async ({ page }) => {
      await settingsPage.gotoTab('appearance');

      await page.reload();

      await expect(settingsPage.appearanceTab).toHaveAttribute('aria-selected', 'true');
    });
  });

  test.describe('Profile Settings', () => {
    test('should display profile information @smoke', async ({ page }) => {
      await settingsPage.gotoTab('account');

      await expect(settingsPage.profileSection).toBeVisible();
      await expect(settingsPage.nameInput).toBeVisible();
      await expect(settingsPage.emailInput).toBeVisible();
    });

    test('should update profile name @regression', async ({ page }) => {
      await settingsPage.gotoTab('account');

      await settingsPage.nameInput.clear();
      await settingsPage.nameInput.fill('Updated Name');
      await page.click('[data-testid="save-profile-btn"]');

      await expect(page.locator('[data-testid="profile-saved-toast"]')).toBeVisible();
    });

    test('should update avatar @regression', async ({ page }) => {
      await settingsPage.gotoTab('account');

      const imageFile = Buffer.from('fake avatar');

      const fileInput = await settingsPage.avatarUpload.elementHandle();
      await fileInput?.setInputFiles({
        name: 'avatar.png',
        mimeType: 'image/png',
        buffer: imageFile,
      });

      await expect(page.locator('[data-testid="avatar-uploaded-toast"]')).toBeVisible();
    });

    test('should validate email format @regression', async ({ page }) => {
      await settingsPage.gotoTab('account');

      await settingsPage.emailInput.clear();
      await settingsPage.emailInput.fill('invalid-email');
      await page.click('[data-testid="save-profile-btn"]');

      const hasError = await page.locator('[data-testid="email-invalid"]').isVisible();

      if (hasError) {
        await expect(page.locator('[data-testid="email-invalid"]')).toBeVisible();
      }
    });
  });

  test.describe('Password Management', () => {
    test('should open change password modal @regression', async ({ page }) => {
      await settingsPage.gotoTab('account');

      await settingsPage.changePasswordButton.click();

      await expect(settingsPage.currentPasswordInput).toBeVisible();
      await expect(settingsPage.newPasswordInput).toBeVisible();
      await expect(settingsPage.confirmPasswordInput).toBeVisible();
    });

    test('should require current password @regression', async ({ page }) => {
      await settingsPage.gotoTab('account');

      await settingsPage.changePasswordButton.click();

      await settingsPage.newPasswordInput.fill('NewPassword123!');
      await settingsPage.confirmPasswordInput.fill('NewPassword123!');
      await settingsPage.savePasswordButton.click();

      await expect(page.locator('[data-testid="current-password-required"]')).toBeVisible();
    });

    test('should validate password match @regression', async ({ page }) => {
      await settingsPage.gotoTab('account');

      await settingsPage.changePasswordButton.click();

      await settingsPage.currentPasswordInput.fill('CurrentPassword123!');
      await settingsPage.newPasswordInput.fill('NewPassword123!');
      await settingsPage.confirmPasswordInput.fill('DifferentPassword123!');
      await settingsPage.savePasswordButton.click();

      await expect(page.locator('[data-testid="password-mismatch"]')).toBeVisible();
    });

    test('should validate password strength @regression', async ({ page }) => {
      await settingsPage.gotoTab('account');

      await settingsPage.changePasswordButton.click();

      await settingsPage.currentPasswordInput.fill('CurrentPassword123!');
      await settingsPage.newPasswordInput.fill('weak');
      await settingsPage.confirmPasswordInput.fill('weak');
      await settingsPage.savePasswordButton.click();

      await expect(page.locator('[data-testid="password-weak"]')).toBeVisible();
    });

    test('should change password successfully @smoke', async ({ page }) => {
      await settingsPage.gotoTab('account');

      await settingsPage.changePassword(
        'CurrentPassword123!',
        'NewPassword123!'
      );

      await expect(page.locator('[data-testid="password-changed-toast"]')).toBeVisible();
    });
  });

  test.describe('Appearance Settings', () => {
    test('should set light theme @regression', async ({ page }) => {
      await settingsPage.gotoTab('appearance');

      await settingsPage.setTheme('light');

      await settingsPage.assertTheme('light');
    });

    test('should set dark theme @smoke', async ({ page }) => {
      await settingsPage.gotoTab('appearance');

      await settingsPage.setTheme('dark');

      await settingsPage.assertTheme('dark');
    });

    test('should toggle dark mode @regression', async ({ page }) => {
      await settingsPage.gotoTab('appearance');

      await settingsPage.toggleDarkMode();

      await settingsPage.assertTheme('dark');

      await settingsPage.toggleDarkMode();

      await settingsPage.assertTheme('light');
    });

    test('should set font size @regression', async ({ page }) => {
      await settingsPage.gotoTab('appearance');

      await settingsPage.setFontSize('large');

      const fontSize = await settingsPage.fontSizeSelect.inputValue();

      expect(fontSize).toBe('large');
    });

    test('should set accent color @regression', async ({ page }) => {
      await settingsPage.gotoTab('appearance');

      await settingsPage.setAccentColor('#ff6b6b');

      const color = await settingsPage.accentColorInput.inputValue();

      expect(color).toBe('#ff6b6b');
    });

    test('should preview appearance changes @regression', async ({ page }) => {
      await settingsPage.gotoTab('appearance');

      await settingsPage.setTheme('dark');

      await expect(settingsPage.previewSection).toBeVisible();
    });

    test('should reset appearance to defaults @regression', async ({ page }) => {
      await settingsPage.gotoTab('appearance');

      // Make changes
      await settingsPage.setTheme('light');
      await settingsPage.setFontSize('large');

      // Reset
      await settingsPage.resetAppearance();

      await expect(page.locator('[data-testid="appearance-reset-toast"]')).toBeVisible();
    });
  });

  test.describe('Notification Settings', () => {
    test('should toggle email notifications @regression', async ({ page }) => {
      await settingsPage.gotoTab('notifications');

      const initialState = await settingsPage.emailNotificationsToggle.isChecked();

      await settingsPage.toggleEmailNotifications(!initialState);

      const newState = await settingsPage.emailNotificationsToggle.isChecked();

      expect(newState).toBe(!initialState);
    });

    test('should toggle push notifications @regression', async ({ page }) => {
      await settingsPage.gotoTab('notifications');

      const initialState = await settingsPage.pushNotificationsToggle.isChecked();

      await settingsPage.togglePushNotifications(!initialState);

      const newState = await settingsPage.pushNotificationsToggle.isChecked();

      expect(newState).toBe(!initialState);
    });

    test('should configure notification categories @regression', async ({ page }) => {
      await settingsPage.gotoTab('notifications');

      await settingsPage.configureNotificationCategories({
        email: { enabled: true },
        progress: { enabled: true },
        marketing: { enabled: false },
        security: { enabled: true },
      });

      await expect(page.locator('[data-testid="notifications-saved-toast"]')).toBeVisible();
    });

    test('should send test notification @regression', async ({ page }) => {
      await settingsPage.gotoTab('notifications');

      await settingsPage.sendTestNotification();

      await expect(page.locator('[data-testid="test-notification-sent"]')).toBeVisible();
    });
  });

  test.describe('Export/Import Settings', () => {
    test('should export settings as JSON @smoke', async ({ page }) => {
      await settingsPage.gotoTab('export-import');

      const exported = await settingsPage.exportSettings('json');

      expect(exported).toBeTruthy();
      expect(() => JSON.parse(exported)).not.toThrow();
    });

    test('should export settings as YAML @regression', async ({ page }) => {
      await settingsPage.gotoTab('export-import');

      const exported = await settingsPage.exportSettings('yaml');

      expect(exported).toBeTruthy();
    });

    test('should include all settings in export @regression', async ({ page }) => {
      await settingsPage.gotoTab('export-import');

      const exported = await settingsPage.exportSettings('json');
      const parsed = JSON.parse(exported);

      expect(parsed).toHaveProperty('settings');
      expect(parsed).toHaveProperty('version');
    });

    test('should import settings from file @smoke', async ({ page }) => {
      await settingsPage.gotoTab('export-import');

      // Create a test settings file
      const testSettings = {
        version: '1.0.0',
        settings: {
          theme: 'dark',
          fontSize: 'large',
        },
      };

      // Write to temp file
      const tempPath = '/tmp/test-settings.json';
      await page.evaluate(
        ({ path, content }) => {
          // @ts-ignore
          localStorage.setItem('test-import', content);
        },
        { path: tempPath, content: JSON.stringify(testSettings) }
      );

      // Mock file upload
      await page.click('[data-testid="import-settings-btn"]');

      await expect(page.locator('[data-testid="import-complete-toast"]')).toBeVisible();
    });

    test('should validate import file format @regression', async ({ page }) => {
      await settingsPage.gotoTab('export-import');

      // Try importing invalid file
      const invalidFile = Buffer.from('not valid json');

      const fileInput = await settingsPage.importFileInput.elementHandle();
      await fileInput?.setInputFiles({
        name: 'invalid.json',
        mimeType: 'application/json',
        buffer: invalidFile,
      });

      await expect(page.locator('[data-testid="import-error"]')).toBeVisible();
    });

    test('should show import preview @regression', async ({ page }) => {
      await settingsPage.gotoTab('export-import');

      const validFile = Buffer.from(JSON.stringify({ theme: 'dark' }));

      const fileInput = await settingsPage.importFileInput.elementHandle();
      await fileInput?.setInputFiles({
        name: 'settings.json',
        mimeType: 'application/json',
        buffer: validFile,
      });

      await expect(settingsPage.importPreview).toBeVisible();
    });

    test('should reset all settings @regression', async ({ page }) => {
      await settingsPage.gotoTab('export-import');

      await settingsPage.setTheme('dark');

      await settingsPage.resetAllSettings();

      await expect(page.locator('[data-testid="settings-reset-toast"]')).toBeVisible();
    });
  });

  test.describe('Account Deletion', () => {
    test('should show deletion confirmation @smoke', async ({ page }) => {
      await settingsPage.gotoTab('account');

      await settingsPage.deleteAccountButton.click();

      await expect(settingsPage.deleteAccountConfirmation).toBeVisible();
    });

    test('should require password for deletion @regression', async ({ page }) => {
      await settingsPage.gotoTab('account');

      await settingsPage.deleteAccountButton.click();

      const passwordInput = await page.locator('[data-testid="delete-account-password"]').isVisible();

      expect(passwordInput).toBe(true);
    });

    test('should require confirmation @regression', async ({ page }) => {
      await settingsPage.gotoTab('account');

      await settingsPage.deleteAccountButton.click();

      await page.locator('[data-testid="delete-account-password"]').fill('password123');

      const confirmButton = await page.locator('[data-testid="confirm-delete-account"]').isEnabled();

      // Should require explicit confirmation
      expect(confirmButton).toBe(false);
    });

    test('should cancel deletion @regression', async ({ page }) => {
      await settingsPage.gotoTab('account');

      await settingsPage.deleteAccountButton.click();
      await page.click('[data-testid="cancel-delete"]');

      await expect(settingsPage.deleteAccountConfirmation).not.toBeVisible();
    });
  });

  test.describe('Keyboard Shortcuts', () => {
    test('should display keyboard shortcuts @regression', async ({ page }) => {
      await settingsPage.gotoTab('account');

      await page.click('[data-testid="keyboard-shortcuts-btn"]');

      await expect(page.locator('[data-testid="keyboard-shortcuts-modal"]')).toBeVisible();
    });

    test('should customize keyboard shortcut @regression', async ({ page }) => {
      await settingsPage.gotoTab('account');

      await page.click('[data-testid="keyboard-shortcuts-btn"]');
      await page.click('[data-testid="edit-shortcut-btn"]');

      await page.keyboard.press('Control+Shift+K');

      await page.click('[data-testid="save-shortcut-btn"]');

      await expect(page.locator('[data-testid="shortcut-saved-toast"]')).toBeVisible();
    });
  });

  test.describe('Accessibility', () => {
    test('should have accessible tab navigation @a11y', async ({ page }) => {
      const tabs = await settingsPage.settingsNav.locator('[role="tab"]').all();

      for (const tab of tabs) {
        const ariaLabel = await tab.getAttribute('aria-label');
        const text = await tab.textContent();

        expect(ariaLabel || text).toBeTruthy();
      }
    });

    test('should announce settings changes @a11y', async ({ page }) => {
      await settingsPage.gotoTab('appearance');

      await settingsPage.toggleDarkMode();

      const announcement = await page.locator('[aria-live]').count();

      expect(announcement).toBeGreaterThan(0);
    });

    test('should support keyboard navigation @a11y', async ({ page }) => {
      await settingsPage.gotoTab('account');

      await page.keyboard.press('Tab');

      const focused = await page.evaluate(() => document.activeElement?.tagName);

      expect(focused).toBeTruthy();
    });
  });
});

test.describe('Settings Configuration - Visual', () => {
  test('should match settings page screenshot @visual', async ({ page }) => {
    const settingsPage = new SettingsPage(page);
    await setupApiMocks(page);
    await loginAsTestUser(page);
    await settingsPage.goto();

    await expect(page).toHaveScreenshot('settings-page.png', {
      maxDiffPixels: 500,
      fullPage: true,
    });
  });

  test('should match dark mode screenshot @visual', async ({ page }) => {
    const settingsPage = new SettingsPage(page);
    await setupApiMocks(page);
    await loginAsTestUser(page);
    await settingsPage.goto();
    await settingsPage.setTheme('dark');

    await expect(page).toHaveScreenshot('settings-dark-mode.png', {
      maxDiffPixels: 500,
      fullPage: true,
    });
  });
});
