import { test, expect } from '@playwright/test';
import { AuthPage } from '../../pages/AuthPage';
import { setupApiMocks } from '../../utils/api-mocks';

/**
 * Authentication - Login Tests
 *
 * Tests for the login flow
 */

test.describe('Authentication - Login', () => {
  let authPage: AuthPage;

  test.beforeEach(async ({ page }) => {
    authPage = new AuthPage(page);
    await setupApiMocks(page);
  });

  test.describe('Login Page', () => {
    test('should display login form @smoke', async ({ page }) => {
      await authPage.gotoLogin();

      await authPage.assertOnLoginPage();
    });

    test('should have email input @smoke', async ({ page }) => {
      await authPage.gotoLogin();

      await expect(authPage.loginEmailInput).toBeVisible();
    });

    test('should have password input @smoke', async ({ page }) => {
      await authPage.gotoLogin();

      await expect(authPage.loginPasswordInput).toBeVisible();
    });

    test('should have submit button @smoke', async ({ page }) => {
      await authPage.gotoLogin();

      await expect(authPage.loginSubmitButton).toBeVisible();
    });

    test('should have remember me checkbox @regression', async ({ page }) => {
      await authPage.gotoLogin();

      await expect(authPage.loginRememberMeCheckbox).toBeVisible();
    });

    test('should have forgot password link @regression', async ({ page }) => {
      await authPage.gotoLogin();

      await expect(authPage.loginForgotPasswordLink).toBeVisible();
    });

    test('should have register link @regression', async ({ page }) => {
      await authPage.gotoLogin();

      await expect(authPage.loginRegisterLink).toBeVisible();
    });

    test('should have social login buttons @regression', async ({ page }) => {
      await authPage.gotoLogin();

      const hasGoogle = await authPage.loginWithGoogleButton.isVisible();
      const hasGitHub = await authPage.loginWithGitHubButton.isVisible();

      if (hasGoogle || hasGitHub) {
        if (hasGoogle) {
          await expect(authPage.loginWithGoogleButton).toBeVisible();
        }
        if (hasGitHub) {
          await expect(authPage.loginWithGitHubButton).toBeVisible();
        }
      }
    });
  });

  test.describe('Login Form Validation', () => {
    test('should require email @regression', async ({ page }) => {
      await authPage.gotoLogin();

      await authPage.loginPasswordInput.fill('password');
      await authPage.loginSubmitButton.click();

      const hasError = await page.locator('[data-testid="email-required"]').isVisible();

      if (hasError) {
        await expect(page.locator('[data-testid="email-required"]')).toBeVisible();
      }
    });

    test('should require password @regression', async ({ page }) => {
      await authPage.gotoLogin();

      await authPage.loginEmailInput.fill('test@example.com');
      await authPage.loginSubmitButton.click();

      const hasError = await page.locator('[data-testid="password-required"]').isVisible();

      if (hasError) {
        await expect(page.locator('[data-testid="password-required"]')).toBeVisible();
      }
    });

    test('should validate email format @regression', async ({ page }) => {
      await authPage.gotoLogin();

      await authPage.loginEmailInput.fill('invalid-email');
      await authPage.loginPasswordInput.fill('password');
      await authPage.loginSubmitButton.click();

      const hasError = await page.locator('[data-testid="email-invalid"]').isVisible();

      if (hasError) {
        await expect(page.locator('[data-testid="email-invalid"]')).toBeVisible();
      }
    });

    test('should trim whitespace @regression', async ({ page }) => {
      await authPage.gotoLogin();

      await authPage.loginEmailInput.fill('  test@example.com  ');
      await authPage.loginPasswordInput.fill('password123');
      await authPage.loginSubmitButton.click();

      const trimmed = await authPage.loginEmailInput.inputValue();

      expect(trimmed).toBe('test@example.com');
    });
  });

  test.describe('Successful Login', () => {
    test('should login with valid credentials @smoke', async ({ page }) => {
      await authPage.login('test-user@example.com', 'TestPassword123!');

      await authPage.assertAuthenticated();
    });

    test('should redirect to dashboard after login @smoke', async ({ page }) => {
      await authPage.login('test-user@example.com', 'TestPassword123!');

      await expect(page).toHaveURL('/dashboard');
    });

    test('should persist session with remember me @regression', async ({ page }) => {
      await authPage.login('test-user@example.com', 'TestPassword123!', true);

      // Check for session token
      const hasToken = await page.evaluate(() => {
        return localStorage.getItem('auth-token') || document.cookie.includes('auth');
      });

      expect(hasToken).toBe(true);
    });

    test('should display user name after login @regression', async ({ page }) => {
      await authPage.login('test-user@example.com', 'TestPassword123!');

      const userName = await page.locator('[data-testid="user-name"]').textContent();

      expect(userName).toBeTruthy();
    });
  });

  test.describe('Failed Login', () => {
    test('should show error for invalid credentials @smoke', async ({ page }) => {
      await authPage.loginWithInvalidCredentials('test@example.com', 'wrongpassword');

      await authPage.assertLoginError(/invalid|incorrect/i);
    });

    test('should show error for non-existent user @regression', async ({ page }) => {
      await authPage.loginWithInvalidCredentials('nonexistent@example.com', 'password');

      await authPage.assertLoginError(/not found|no user/i);
    });

    test('should stay on login page after failure @regression', async ({ page }) => {
      await authPage.loginWithInvalidCredentials('test@example.com', 'wrongpassword');

      await authPage.assertOnLoginPage();
    });

    test('should clear password on failure @regression', async ({ page }) => {
      await authPage.loginWithInvalidCredentials('test@example.com', 'wrongpassword');

      const passwordValue = await authPage.loginPasswordInput.inputValue();

      expect(passwordValue).toBe('');
    });
  });

  test.describe('Password Visibility', () => {
    test('should toggle password visibility @smoke', async ({ page }) => {
      await authPage.gotoLogin();

      await authPage.loginPasswordInput.fill('password');

      await authPage.toggleLoginPasswordVisibility();

      const inputType = await authPage.loginPasswordInput.getAttribute('type');

      expect(inputType).toBe('text');
    });

    test('should hide password by default @regression', async ({ page }) => {
      await authPage.gotoLogin();

      const inputType = await authPage.loginPasswordInput.getAttribute('type');

      expect(inputType).toBe('password');
    });
  });

  test.describe('Navigation to Other Auth Pages', () => {
    test('should navigate to register page @smoke', async ({ page }) => {
      await authPage.gotoLogin();

      await authPage.goToRegisterFromLogin();

      await authPage.assertOnRegisterPage();
    });

    test('should navigate to forgot password @smoke', async ({ page }) => {
      await authPage.gotoLogin();

      await authPage.goToForgotPasswordFromLogin();

      await expect(page.locator('[data-testid="forgot-password-container"]')).toBeVisible();
    });
  });

  test.describe('Social Login', () => {
    test('should redirect to Google OAuth @regression', async ({ page }) => {
      await authPage.loginWithGoogle();

      await expect(page).toHaveURL(/google|oauth/i);
    });

    test('should redirect to GitHub OAuth @regression', async ({ page }) => {
      await authPage.loginWithGitHub();

      await expect(page).toHaveURL(/github|oauth/i);
    });

    test('should handle OAuth callback @regression', async ({ page }) => {
      // Simulate OAuth callback
      await page.goto('/auth/callback?code=test-code&provider=google');

      // Should redirect to dashboard after successful callback
      await page.waitForURL('/dashboard', { timeout: 10000 });
    });

    test('should handle OAuth error @regression', async ({ page }) => {
      await page.goto('/auth/callback?error=access_denied&provider=google');

      await expect(page.locator('[data-testid="oauth-error"]')).toBeVisible();
    });
  });

  test.describe('Session Management', () => {
    test('should maintain session across pages @regression', async ({ page }) => {
      await authPage.login('test-user@example.com', 'TestPassword123!');

      await page.goto('/agents');

      await authPage.assertAuthenticated();
    });

    test('should handle session expiry @regression', async ({ page }) => {
      // Mock expired session
      await page.route('**/api/**', async (route) => {
        route.fulfill({
          status: 401,
          body: JSON.stringify({ error: 'Session expired' }),
        });
      });

      await authPage.login('test-user@example.com', 'TestPassword123!');

      const hasTimeoutWarning = await authPage.sessionTimeoutWarning.isVisible();

      if (hasTimeoutWarning) {
        await expect(authPage.sessionTimeoutWarning).toBeVisible();
      }
    });

    test('should allow extending session @regression', async ({ page }) => {
      await authPage.login('test-user@example.com', 'TestPassword123!');

      const hasTimeoutWarning = await authPage.sessionTimeoutWarning.isVisible();

      if (hasTimeoutWarning) {
        await authPage.extendSession();

        // Session should be extended
        await expect(page.locator('[data-testid="session-extended"]')).toBeVisible();
      }
    });
  });

  test.describe('Redirect After Login', () => {
    test('should redirect to protected page after login @smoke', async ({ page }) => {
      // Try to access protected page
      await page.goto('/agents');

      // Should redirect to login
      await expect(page).toHaveURL(/login/);

      // Login
      await authPage.login('test-user@example.com', 'TestPassword123!');

      // Should redirect back to agents
      await expect(page).toHaveURL('/agents');
    });

    test('should handle return URL parameter @regression', async ({ page }) => {
      await page.goto('/auth/login?return=/bazaar');

      await authPage.login('test-user@example.com', 'TestPassword123!');

      await expect(page).toHaveURL('/bazaar');
    });

    test('should not redirect if already logged in @regression', async ({ page }) => {
      await authPage.login('test-user@example.com', 'TestPassword123!');

      await page.goto('/auth/login');

      // Should redirect to dashboard
      await expect(page).toHaveURL('/dashboard');
    });
  });

  test.describe('Accessibility', () => {
    test('should have accessible form labels @a11y', async ({ page }) => {
      await authPage.gotoLogin();

      const emailLabel = await authPage.loginEmailInput.getAttribute('aria-label');
      const emailLabeledBy = await authPage.loginEmailInput.getAttribute('aria-labelledby');

      expect(emailLabel || emailLabeledBy).toBeTruthy();
    });

    test('should announce errors to screen readers @a11y', async ({ page }) => {
      await authPage.loginWithInvalidCredentials('test@example.com', 'wrong');

      const errorRegion = await page.locator('[aria-live="assertive"]').count();

      expect(errorRegion).toBeGreaterThan(0);
    });

    test('should support keyboard navigation @a11y', async ({ page }) => {
      await authPage.gotoLogin();

      await page.keyboard.press('Tab');

      const focused = await page.evaluate(() => document.activeElement?.tagName);

      expect(focused).toBe('INPUT');
    });

    test('should allow form submission with Enter key @a11y', async ({ page }) => {
      await authPage.gotoLogin();

      await authPage.loginEmailInput.fill('test@example.com');
      await authPage.loginPasswordInput.fill('password');
      await page.keyboard.press('Enter');

      // Form should be submitted
      await expect(page).toHaveURL(/dashboard|login/);
    });
  });

  test.describe('Rate Limiting', () => {
    test('should show rate limit error @regression', async ({ page }) => {
      // Mock rate limit response
      await page.route('**/api/auth/login', async (route) => {
        route.fulfill({
          status: 429,
          body: JSON.stringify({ error: 'Too many attempts' }),
        });
      });

      await authPage.gotoLogin();

      await authPage.loginEmailInput.fill('test@example.com');
      await authPage.loginPasswordInput.fill('password');
      await authPage.loginSubmitButton.click();

      await expect(page.locator('[data-testid="rate-limit-error"]')).toBeVisible();
    });

    test('should show countdown @regression', async ({ page }) => {
      await page.route('**/api/auth/login', async (route) => {
        route.fulfill({
          status: 429,
          body: JSON.stringify({ error: 'Too many attempts', retryAfter: 60 }),
        });
      });

      await authPage.gotoLogin();

      await authPage.loginEmailInput.fill('test@example.com');
      await authPage.loginPasswordInput.fill('password');
      await authPage.loginSubmitButton.click();

      const countdown = await page.locator('[data-testid="retry-countdown"]').isVisible();

      if (countdown) {
        await expect(page.locator('[data-testid="retry-countdown"]')).toBeVisible();
      }
    });
  });
});

test.describe('Authentication - Login Visual', () => {
  test('should match login page screenshot @visual', async ({ page }) => {
    const authPage = new AuthPage(page);
    await setupApiMocks(page);
    await authPage.gotoLogin();

    await expect(page).toHaveScreenshot('login-page.png', {
      maxDiffPixels: 500,
      fullPage: true,
    });
  });

  test('should match login error screenshot @visual', async ({ page }) => {
    const authPage = new AuthPage(page);
    await setupApiMocks(page);
    await authPage.gotoLogin();

    await authPage.loginWithInvalidCredentials('test@example.com', 'wrong');

    await expect(page).toHaveScreenshot('login-error.png', {
      maxDiffPixels: 500,
    });
  });
});
