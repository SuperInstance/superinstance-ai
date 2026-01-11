import { Page, Locator, expect } from '@playwright/test';

/**
 * Auth Page Object Model
 *
 * Encapsulates interactions with the Authentication interface
 */
export class AuthPage {
  readonly page: Page;

  // Locators
  readonly loginContainer: Locator;
  readonly registerContainer: Locator;
  readonly forgotPasswordContainer: Locator;

  // Login form locators
  readonly loginEmailInput: Locator;
  readonly loginPasswordInput: Locator;
  readonly loginShowPasswordButton: Locator;
  readonly loginRememberMeCheckbox: Locator;
  readonly loginSubmitButton: Locator;
  readonly loginForgotPasswordLink: Locator;
  readonly loginRegisterLink: Locator;
  readonly loginWithGoogleButton: Locator;
  readonly loginWithGitHubButton: Locator;
  readonly loginErrorMessage: Locator;

  // Register form locators
  readonly registerNameInput: Locator;
  readonly registerEmailInput: Locator;
  readonly registerPasswordInput: Locator;
  readonly registerConfirmPasswordInput: Locator;
  readonly registerShowPasswordButton: Locator;
  readonly registerTermsCheckbox: Locator;
  readonly registerMarketingCheckbox: Locator;
  readonly registerSubmitButton: Locator;
  readonly registerLoginLink: Locator;
  readonly registerErrorMessage: Locator;
  readonly registerSuccessMessage: Locator;

  // Forgot password locators
  readonly forgotEmailInput: Locator;
  readonly forgotSubmitButton: Locator;
  readonly forgotBackToLoginLink: Locator;
  readonly forgotSuccessMessage: Locator;
  readonly forgotErrorMessage: Locator;

  // Password strength locators
  readonly passwordStrengthMeter: Locator;
  readonly passwordStrengthLabel: Locator;
  readonly passwordRequirements: Locator;

  // OAuth locators
  readonly oauthConsentScreen: Locator;
  readonly oauthPermissions: Locator;
  readonly oauthApproveButton: Locator;
  readonly oauthDenyButton: Locator;

  // Email verification locators
  readonly verificationRequiredMessage: Locator;
  readonly resendVerificationButton: Locator;
  readonly verificationCodeInput: Locator;
  readonly verifyEmailButton: Locator;

  // Session management
  readonly sessionTimeoutWarning: Locator;
  readonly extendSessionButton: Locator;
  readonly logoutButton: Locator;

  constructor(page: Page) {
    this.page = page;

    // Login form
    this.loginContainer = page.locator('[data-testid="login-container"]');
    this.loginEmailInput = page.locator('[data-testid="login-email"]');
    this.loginPasswordInput = page.locator('[data-testid="login-password"]');
    this.loginShowPasswordButton = page.locator('[data-testid="login-show-password"]');
    this.loginRememberMeCheckbox = page.locator('[data-testid="login-remember-me"]');
    this.loginSubmitButton = page.locator('[data-testid="login-submit"]');
    this.loginForgotPasswordLink = page.locator('[data-testid="login-forgot-password"]');
    this.loginRegisterLink = page.locator('[data-testid="login-register"]');
    this.loginWithGoogleButton = page.locator('[data-testid="login-google"]');
    this.loginWithGitHubButton = page.locator('[data-testid="login-github"]');
    this.loginErrorMessage = page.locator('[data-testid="login-error"]');

    // Register form
    this.registerContainer = page.locator('[data-testid="register-container"]');
    this.registerNameInput = page.locator('[data-testid="register-name"]');
    this.registerEmailInput = page.locator('[data-testid="register-email"]');
    this.registerPasswordInput = page.locator('[data-testid="register-password"]');
    this.registerConfirmPasswordInput = page.locator('[data-testid="register-confirm-password"]');
    this.registerShowPasswordButton = page.locator('[data-testid="register-show-password"]');
    this.registerTermsCheckbox = page.locator('[data-testid="register-terms"]');
    this.registerMarketingCheckbox = page.locator('[data-testid="register-marketing"]');
    this.registerSubmitButton = page.locator('[data-testid="register-submit"]');
    this.registerLoginLink = page.locator('[data-testid="register-login"]');
    this.registerErrorMessage = page.locator('[data-testid="register-error"]');
    this.registerSuccessMessage = page.locator('[data-testid="register-success"]');

    // Forgot password
    this.forgotPasswordContainer = page.locator('[data-testid="forgot-password-container"]');
    this.forgotEmailInput = page.locator('[data-testid="forgot-email"]');
    this.forgotSubmitButton = page.locator('[data-testid="forgot-submit"]');
    this.forgotBackToLoginLink = page.locator('[data-testid="forgot-back-to-login"]');
    this.forgotSuccessMessage = page.locator('[data-testid="forgot-success"]');
    this.forgotErrorMessage = page.locator('[data-testid="forgot-error"]');

    // Password strength
    this.passwordStrengthMeter = page.locator('[data-testid="password-strength-meter"]');
    this.passwordStrengthLabel = page.locator('[data-testid="password-strength-label"]');
    this.passwordRequirements = page.locator('[data-testid="password-requirements"]');

    // OAuth
    this.oauthConsentScreen = page.locator('[data-testid="oauth-consent"]');
    this.oauthPermissions = page.locator('[data-testid="oauth-permissions"]');
    this.oauthApproveButton = page.locator('[data-testid="oauth-approve"]');
    this.oauthDenyButton = page.locator('[data-testid="oauth-deny"]');

    // Email verification
    this.verificationRequiredMessage = page.locator('[data-testid="verification-required"]');
    this.resendVerificationButton = page.locator('[data-testid="resend-verification"]');
    this.verificationCodeInput = page.locator('[data-testid="verification-code"]');
    this.verifyEmailButton = page.locator('[data-testid="verify-email"]');

    // Session management
    this.sessionTimeoutWarning = page.locator('[data-testid="session-timeout-warning"]');
    this.extendSessionButton = page.locator('[data-testid="extend-session"]');
    this.logoutButton = page.locator('[data-testid="logout-button"]');
  }

  // ============================================================================
  // Navigation
  // ============================================================================

  /**
   * Navigate to login page
   */
  async gotoLogin(): Promise<void> {
    await this.page.goto('/auth/login');
    await expect(this.loginContainer).toBeVisible({ timeout: 10000 });
  }

  /**
   * Navigate to register page
   */
  async gotoRegister(): Promise<void> {
    await this.page.goto('/auth/register');
    await expect(this.registerContainer).toBeVisible({ timeout: 10000 });
  }

  /**
   * Navigate to forgot password page
   */
  async gotoForgotPassword(): Promise<void> {
    await this.page.goto('/auth/forgot-password');
    await expect(this.forgotPasswordContainer).toBeVisible({ timeout: 10000 });
  }

  // ============================================================================
  // Login
  // ============================================================================

  /**
   * Login with email and password
   */
  async login(email: string, password: string, rememberMe = false): Promise<void> {
    await this.gotoLogin();

    await this.loginEmailInput.fill(email);
    await this.loginPasswordInput.fill(password);

    if (rememberMe) {
      await this.loginRememberMeCheckbox.check();
    }

    await this.loginSubmitButton.click();

    // Wait for navigation to dashboard
    await this.page.waitForURL('/dashboard', { timeout: 10000 });
  }

  /**
   * Attempt login with invalid credentials
   */
  async loginWithInvalidCredentials(email: string, password: string): Promise<void> {
    await this.gotoLogin();

    await this.loginEmailInput.fill(email);
    await this.loginPasswordInput.fill(password);
    await this.loginSubmitButton.click();

    // Should stay on login page and show error
    await expect(this.loginContainer).toBeVisible();
    await expect(this.loginErrorMessage).toBeVisible();
  }

  /**
   * Toggle password visibility on login form
   */
  async toggleLoginPasswordVisibility(): Promise<void> {
    await this.loginShowPasswordButton.click();

    const inputType = await this.loginPasswordInput.getAttribute('type');
    expect(inputType).toBe('text');
  }

  /**
   * Navigate to register from login
   */
  async goToRegisterFromLogin(): Promise<void> {
    await this.loginRegisterLink.click();
    await expect(this.registerContainer).toBeVisible();
  }

  /**
   * Navigate to forgot password from login
   */
  async goToForgotPasswordFromLogin(): Promise<void> {
    await this.loginForgotPasswordLink.click();
    await expect(this.forgotPasswordContainer).toBeVisible();
  }

  // ============================================================================
  // Registration
  // ============================================================================

  /**
   * Register a new account
   */
  async register(config: {
    name: string;
    email: string;
    password: string;
    confirmPassword?: string;
    acceptTerms?: boolean;
    acceptMarketing?: boolean;
  }): Promise<void> {
    await this.gotoRegister();

    await this.registerNameInput.fill(config.name);
    await this.registerEmailInput.fill(config.email);
    await this.registerPasswordInput.fill(config.password);

    await this.registerConfirmPasswordInput.fill(
      config.confirmPassword || config.password
    );

    if (config.acceptTerms !== false) {
      await this.registerTermsCheckbox.check();
    }

    if (config.acceptMarketing) {
      await this.registerMarketingCheckbox.check();
    }

    await this.registerSubmitButton.click();
  }

  /**
   * Register with invalid data
   */
  async registerWithInvalidData(config: {
    name?: string;
    email?: string;
    password?: string;
    confirmPassword?: string;
    acceptTerms?: boolean;
  }): Promise<void> {
    await this.gotoRegister();

    if (config.name !== undefined) {
      await this.registerNameInput.fill(config.name);
    }
    if (config.email !== undefined) {
      await this.registerEmailInput.fill(config.email);
    }
    if (config.password !== undefined) {
      await this.registerPasswordInput.fill(config.password);
    }
    if (config.confirmPassword !== undefined) {
      await this.registerConfirmPasswordInput.fill(config.confirmPassword);
    }
    if (config.acceptTerms !== undefined && config.acceptTerms) {
      await this.registerTermsCheckbox.check();
    }

    await this.registerSubmitButton.click();

    // Should show error
    await expect(this.registerErrorMessage).toBeVisible();
  }

  /**
   * Toggle password visibility on register form
   */
  async toggleRegisterPasswordVisibility(): Promise<void> {
    await this.registerShowPasswordButton.click();

    const inputType = await this.registerPasswordInput.getAttribute('type');
    expect(inputType).toBe('text');
  }

  /**
   * Navigate to login from register
   */
  async goToLoginFromRegister(): Promise<void> {
    await this.registerLoginLink.click();
    await expect(this.loginContainer).toBeVisible();
  }

  // ============================================================================
  // Forgot Password
  // ============================================================================

  /**
   * Request password reset
   */
  async requestPasswordReset(email: string): Promise<void> {
    await this.gotoForgotPassword();

    await this.forgotEmailInput.fill(email);
    await this.forgotSubmitButton.click();

    await expect(this.forgotSuccessMessage).toBeVisible();
  }

  /**
   * Navigate back to login from forgot password
   */
  async goToLoginFromForgotPassword(): Promise<void> {
    await this.forgotBackToLoginLink.click();
    await expect(this.loginContainer).toBeVisible();
  }

  // ============================================================================
  // Password Strength
  // ============================================================================

  /**
   * Get password strength
   */
  async getPasswordStrength(): Promise<{
    score: number;
    label: string;
  }> {
    const strengthText = await this.passwordStrengthLabel.textContent();
    const label = strengthText || '';

    let score = 0;
    if (label.includes('Strong')) score = 4;
    else if (label.includes('Good')) score = 3;
    else if (label.includes('Fair')) score = 2;
    else if (label.includes('Weak')) score = 1;

    return { score, label };
  }

  /**
   * Get unmet password requirements
   */
  async getPasswordRequirements(): Promise<
    Array<{ requirement: string; met: boolean }>
  > {
    const requirements = await this.passwordRequirements.locator('[data-requirement]').all();
    const results: Array<{ requirement: string; met: boolean }> = [];

    for (const req of requirements) {
      const text = await req.textContent();
      const metClass = await req.getAttribute('class');
      const met = metClass?.includes('met') || false;

      if (text) {
        results.push({ requirement: text, met });
      }
    }

    return results;
  }

  // ============================================================================
  // Email Verification
  // ============================================================================

  /**
   * Verify email with code
   */
  async verifyEmail(code: string): Promise<void> {
    await this.verificationCodeInput.fill(code);
    await this.verifyEmailButton.click();

    // Should redirect to dashboard
    await this.page.waitForURL('/dashboard', { timeout: 10000 });
  }

  /**
   * Resend verification email
   */
  async resendVerification(): Promise<void> {
    await this.resendVerificationButton.click();

    await expect(this.page.locator('[data-testid="verification-resent"]')).toBeVisible();
  }

  // ============================================================================
  // Session Management
  // ============================================================================

  /**
   * Logout
   */
  async logout(): Promise<void> {
    await this.page.click('[data-testid="user-menu"]');
    await this.logoutButton.click();

    await this.page.waitForURL('/auth/login');
  }

  /**
   * Extend session
   */
  async extendSession(): Promise<void> {
    await this.extendSessionButton.click();

    await expect(this.sessionTimeoutWarning).not.toBeVisible();
  }

  /**
   * Check if user is logged in
   */
  async isLoggedIn(): Promise<boolean> {
    return await this.page.locator('[data-testid="user-menu"]').isVisible().catch(() => false);
  }

  // ============================================================================
  // Social Login
  // ============================================================================

  /**
   * Initiate Google login
   */
  async loginWithGoogle(): Promise<void> {
    await this.gotoLogin();
    await this.loginWithGoogleButton.click();

    // Would normally redirect to Google OAuth
    await expect(this.page).toHaveURL(/google|oauth/i);
  }

  /**
   * Initiate GitHub login
   */
  async loginWithGitHub(): Promise<void> {
    await this.gotoLogin();
    await this.loginWithGitHubButton.click();

    // Would normally redirect to GitHub OAuth
    await expect(this.page).toHaveURL(/github|oauth/i);
  }

  /**
   * Approve OAuth consent
   */
  async approveOAuth(): Promise<void> {
    await this.oauthApproveButton.click();

    // Should redirect back to app
    await this.page.waitForURL('/dashboard', { timeout: 10000 });
  }

  /**
   * Deny OAuth consent
   */
  async denyOAuth(): Promise<void> {
    await this.oauthDenyButton.click();

    // Should return to login with error
    await expect(this.loginContainer).toBeVisible();
    await expect(this.loginErrorMessage).toBeVisible();
  }

  // ============================================================================
  // Assertions
  // ============================================================================

  /**
   * Assert login error message
   */
  async assertLoginError(message: string): Promise<void> {
    await expect(this.loginErrorMessage).toContainText(message);
  }

  /**
   * Assert register error message
   */
  async assertRegisterError(message: string): Promise<void> {
    await expect(this.registerErrorMessage).toContainText(message);
  }

  /**
   * Assert user is on login page
   */
  async assertOnLoginPage(): Promise<void> {
    await expect(this.loginContainer).toBeVisible();
  }

  /**
   * Assert user is on register page
   */
  async assertOnRegisterPage(): Promise<void> {
    await expect(this.registerContainer).toBeVisible();
  }

  /**
   * Assert user is authenticated
   */
  async assertAuthenticated(): Promise<void> {
    await expect(this.page.locator('[data-testid="user-menu"]')).toBeVisible();
  }

  /**
   * Assert user is not authenticated
   */
  async assertNotAuthenticated(): Promise<void> {
    await expect(this.page.locator('[data-testid="user-menu"]')).not.toBeVisible();
  }
}
