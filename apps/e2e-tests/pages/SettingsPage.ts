import { Page, Locator, expect } from '@playwright/test';

/**
 * Settings Page Object Model
 *
 * Encapsulates interactions with the Settings interface
 */
export class SettingsPage {
  readonly page: Page;

  // Locators
  readonly pageContainer: Locator;
  readonly navigation: Locator;

  // Settings navigation
  readonly settingsNav: Locator;
  readonly apiKeysTab: Locator;
  readonly modelRouterTab: Locator;
  readonly costAlertsTab: Locator;
  readonly appearanceTab: Locator;
  readonly exportImportTab: Locator;
  readonly accountTab: Locator;
  readonly notificationsTab: Locator;

  // API Keys locators
  readonly providerList: Locator;
  readonly providerCard: (provider: string) => Locator;
  readonly providerStatus: Locator;
  readonly configureProviderButton: Locator;
  readonly providerConfigModal: Locator;
  readonly apiKeyInput: Locator;
  readonly providerBaseUrl: Locator;
  readonly testConnectionButton: Locator;
  readonly saveApiKeyButton: Locator;
  readonly removeApiKeyButton: Locator;
  readonly connectionStatus: Locator;
  readonly providerLatency: Locator;

  // Model Router locators
  readonly routerEnabledToggle: Locator;
  readonly fallbackChainList: Locator;
  readonly addFallbackButton: Locator;
  readonly removeFallbackButton: Locator;
  readonly fallbackModelSelect: Locator;
  readonly saveFallbackChainButton: Locator;
  readonly routerStats: Locator;
  readonly routerRequestsTotal: Locator;
  readonly routerRequestsByProvider: Locator;
  readonly routerFallbacks: Locator;

  // Cost Alerts locators
  readonly costAlertsEnabled: Locator;
  readonly costThresholdInput: Locator;
  readonly costPeriodSelect: Locator;
  readonly currentSpendDisplay: Locator;
  readonly projectedSpendDisplay: Locator;
  readonly costBreakdownChart: Locator;
  readonly costByProvider: Locator;
  readonly costByModel: Locator;
  readonly alertHistory: Locator;
  readonly addAlertButton: Locator;
  readonly deleteAlertButton: Locator;

  // Appearance locators
  readonly themeSelect: Locator;
  readonly darkModeToggle: Locator;
  readonly fontSizeSelect: Locator;
  readonly fontSelect: Locator;
  readonly accentColorPicker: Locator;
  readonly previewSection: Locator;
  readonly resetAppearanceButton: Locator;

  // Export/Import locators
  readonly exportButton: Locator;
  readonly exportFormatSelect: Locator;
  readonly exportOptions: Locator;
  readonly importButton: Locator;
  readonly importFileInput: Locator;
  readonly importPreview: Locator;
  readonly confirmImportButton: Locator;
  readonly resetSettingsButton: Locator;
  readonly resetConfirmation: Locator;

  // Account locators
  readonly profileSection: Locator;
  readonly avatarUpload: Locator;
  readonly nameInput: Locator;
  readonly emailInput: Locator;
  readonly passwordSection: Locator;
  readonly changePasswordButton: Locator;
  readonly currentPasswordInput: Locator;
  readonly newPasswordInput: Locator;
  readonly confirmPasswordInput: Locator;
  readonly savePasswordButton: Locator;
  readonly deleteAccountButton: Locator;
  readonly deleteAccountConfirmation: Locator;

  // Notifications locators
  readonly emailNotificationsToggle: Locator;
  readonly pushNotificationsToggle: Locator;
  readonly notificationCategories: Locator;
  readonly notificationTestButton: Locator;

  // Navigation
  readonly homeButton: Locator;
  readonly cognitiveMillButton: Locator;
  readonly agentsButton: Locator;
  readonly bazaarButton: Locator;

  constructor(page: Page) {
    this.page = page;

    // Page containers
    this.pageContainer = page.locator('[data-testid="settings-page"]');
    this.navigation = page.locator('[data-testid="settings-nav"]');
    this.settingsNav = page.locator('[data-testid="settings-tabs"]');

    // Settings navigation
    this.apiKeysTab = page.locator('[data-testid="tab-api-keys"]');
    this.modelRouterTab = page.locator('[data-testid="tab-model-router"]');
    this.costAlertsTab = page.locator('[data-testid="tab-cost-alerts"]');
    this.appearanceTab = page.locator('[data-testid="tab-appearance"]');
    this.exportImportTab = page.locator('[data-testid="tab-export-import"]');
    this.accountTab = page.locator('[data-testid="tab-account"]');
    this.notificationsTab = page.locator('[data-testid="tab-notifications"]');

    // API Keys
    this.providerList = page.locator('[data-testid="provider-list"]');
    this.providerCard = (provider: string) =>
      page.locator(`[data-testid="provider-${provider}"]`);
    this.providerStatus = page.locator('[data-testid="provider-status"]');
    this.configureProviderButton = page.locator('[data-testid="configure-provider-btn"]');
    this.providerConfigModal = page.locator('[data-testid="provider-config-modal"]');
    this.apiKeyInput = page.locator('[data-testid="api-key-input"]');
    this.providerBaseUrl = page.locator('[data-testid="provider-base-url"]');
    this.testConnectionButton = page.locator('[data-testid="test-connection-btn"]');
    this.saveApiKeyButton = page.locator('[data-testid="save-api-key-btn"]');
    this.removeApiKeyButton = page.locator('[data-testid="remove-api-key-btn"]');
    this.connectionStatus = page.locator('[data-testid="connection-status"]');
    this.providerLatency = page.locator('[data-testid="provider-latency"]');

    // Model Router
    this.routerEnabledToggle = page.locator('[data-testid="router-enabled-toggle"]');
    this.fallbackChainList = page.locator('[data-testid="fallback-chain-list"]');
    this.addFallbackButton = page.locator('[data-testid="add-fallback-btn"]');
    this.removeFallbackButton = page.locator('[data-testid="remove-fallback-btn"]');
    this.fallbackModelSelect = page.locator('[data-testid="fallback-model-select"]');
    this.saveFallbackChainButton = page.locator('[data-testid="save-fallback-chain-btn"]');
    this.routerStats = page.locator('[data-testid="router-stats"]');
    this.routerRequestsTotal = page.locator('[data-testid="requests-total"]');
    this.routerRequestsByProvider = page.locator('[data-testid="requests-by-provider"]');
    this.routerFallbacks = page.locator('[data-testid="router-fallbacks"]');

    // Cost Alerts
    this.costAlertsEnabled = page.locator('[data-testid="cost-alerts-enabled"]');
    this.costThresholdInput = page.locator('[data-testid="cost-threshold-input"]');
    this.costPeriodSelect = page.locator('[data-testid="cost-period-select"]');
    this.currentSpendDisplay = page.locator('[data-testid="current-spend"]');
    this.projectedSpendDisplay = page.locator('[data-testid="projected-spend"]');
    this.costBreakdownChart = page.locator('[data-testid="cost-breakdown-chart"]');
    this.costByProvider = page.locator('[data-testid="cost-by-provider"]');
    this.costByModel = page.locator('[data-testid="cost-by-model"]');
    this.alertHistory = page.locator('[data-testid="alert-history"]');
    this.addAlertButton = page.locator('[data-testid="add-alert-btn"]');
    this.deleteAlertButton = page.locator('[data-testid="delete-alert-btn"]');

    // Appearance
    this.themeSelect = page.locator('[data-testid="theme-select"]');
    this.darkModeToggle = page.locator('[data-testid="dark-mode-toggle"]');
    this.fontSizeSelect = page.locator('[data-testid="font-size-select"]');
    this.fontSelect = page.locator('[data-testid="font-select"]');
    this.accentColorPicker = page.locator('[data-testid="accent-color-picker"]');
    this.previewSection = page.locator('[data-testid="appearance-preview"]');
    this.resetAppearanceButton = page.locator('[data-testid="reset-appearance-btn"]');

    // Export/Import
    this.exportButton = page.locator('[data-testid="export-settings-btn"]');
    this.exportFormatSelect = page.locator('[data-testid="export-format-select"]');
    this.exportOptions = page.locator('[data-testid="export-options"]');
    this.importButton = page.locator('[data-testid="import-settings-btn"]');
    this.importFileInput = page.locator('[data-testid="import-file-input"]');
    this.importPreview = page.locator('[data-testid="import-preview"]');
    this.confirmImportButton = page.locator('[data-testid="confirm-import-btn"]');
    this.resetSettingsButton = page.locator('[data-testid="reset-settings-btn"]');
    this.resetConfirmation = page.locator('[data-testid="reset-confirmation"]');

    // Account
    this.profileSection = page.locator('[data-testid="profile-section"]');
    this.avatarUpload = page.locator('[data-testid="avatar-upload"]');
    this.nameInput = page.locator('[data-testid="name-input"]');
    this.emailInput = page.locator('[data-testid="email-input"]');
    this.passwordSection = page.locator('[data-testid="password-section"]');
    this.changePasswordButton = page.locator('[data-testid="change-password-btn"]');
    this.currentPasswordInput = page.locator('[data-testid="current-password-input"]');
    this.newPasswordInput = page.locator('[data-testid="new-password-input"]');
    this.confirmPasswordInput = page.locator('[data-testid="confirm-password-input"]');
    this.savePasswordButton = page.locator('[data-testid="save-password-btn"]');
    this.deleteAccountButton = page.locator('[data-testid="delete-account-btn"]');
    this.deleteAccountConfirmation = page.locator('[data-testid="delete-account-confirmation"]');

    // Notifications
    this.emailNotificationsToggle = page.locator(
      '[data-testid="email-notifications-toggle"]'
    );
    this.pushNotificationsToggle = page.locator(
      '[data-testid="push-notifications-toggle"]'
    );
    this.notificationCategories = page.locator('[data-testid="notification-categories"]');
    this.notificationTestButton = page.locator('[data-testid="test-notification-btn"]');

    // Navigation
    this.homeButton = page.locator('[data-testid="nav-home"]');
    this.cognitiveMillButton = page.locator('[data-testid="nav-cognitive-mill"]');
    this.agentsButton = page.locator('[data-testid="nav-agents"]');
    this.bazaarButton = page.locator('[data-testid="nav-bazaar"]');
  }

  // ============================================================================
  // Navigation
  // ============================================================================

  /**
   * Navigate to Settings
   */
  async goto(): Promise<void> {
    await this.page.goto('/settings');
    await this.waitForPageLoad();
  }

  /**
   * Wait for page to load
   */
  async waitForPageLoad(): Promise<void> {
    await expect(this.pageContainer).toBeVisible({ timeout: 10000 });
  }

  /**
   * Navigate to specific settings tab
   */
  async gotoTab(tab: 'api-keys' | 'model-router' | 'cost-alerts' | 'appearance' | 'export-import' | 'account' | 'notifications'): Promise<void> {
    const tabButton = {
      'api-keys': this.apiKeysTab,
      'model-router': this.modelRouterTab,
      'cost-alerts': this.costAlertsTab,
      'appearance': this.appearanceTab,
      'export-import': this.exportImportTab,
      'account': this.accountTab,
      'notifications': this.notificationsTab,
    }[tab];

    await tabButton.click();
    await expect(tabButton).toHaveAttribute('aria-selected', 'true');
  }

  // ============================================================================
  // API Keys
  // ============================================================================

  /**
   * Open provider configuration modal
   */
  async openProviderConfig(provider: string): Promise<void> {
    await this.gotoTab('api-keys');
    await this.providerCard(provider).locator('[data-testid="configure-provider-btn"]').click();
    await expect(this.providerConfigModal).toBeVisible();
  }

  /**
   * Configure API key for provider
   */
  async configureApiKey(
    provider: string,
    apiKey: string,
    baseUrl?: string
  ): Promise<void> {
    await this.openProviderConfig(provider);

    await this.apiKeyInput.fill(apiKey);

    if (baseUrl) {
      await this.providerBaseUrl.fill(baseUrl);
    }

    await this.saveApiKeyButton.click();

    await expect(this.page.locator('[data-testid="api-key-saved-toast"]')).toBeVisible();
  }

  /**
   * Test API connection
   */
  async testApiConnection(provider: string): Promise<{
    success: boolean;
    latency?: number;
  }> {
    await this.openProviderConfig(provider);
    await this.testConnectionButton.click();

    await expect(this.connectionStatus).toBeVisible();

    const statusText = await this.connectionStatus.textContent();
    const success = statusText?.toLowerCase().includes('success') || false;

    const latencyText = await this.providerLatency.textContent();
    const latency = latencyText ? parseInt(latencyText, 10) : undefined;

    return { success, latency };
  }

  /**
   * Remove API key
   */
  async removeApiKey(provider: string): Promise<void> {
    await this.openProviderConfig(provider);
    await this.removeApiKeyButton.click();

    // Confirm removal
    await this.page.click('[data-testid="confirm-remove-key"]');

    await expect(this.page.locator('[data-testid="api-key-removed-toast"]')).toBeVisible();
  }

  /**
   * Get provider configuration status
   */
  async getProviderStatus(provider: string): Promise<{
    configured: boolean;
    lastUsed?: string;
  }> {
    await this.gotoTab('api-keys');

    const card = this.providerCard(provider);
    const configured = await card.locator('[data-testid="provider-configured"]').isVisible();

    let lastUsed: string | undefined;
    if (configured) {
      lastUsed = await card.locator('[data-testid="provider-last-used"]').textContent() || undefined;
    }

    return { configured, lastUsed };
  }

  // ============================================================================
  // Model Router
  // ============================================================================

  /**
   * Toggle model router enabled/disabled
   */
  async toggleRouter(enabled: boolean): Promise<void> {
    await this.gotoTab('model-router');

    const currentStatus = await this.routerEnabledToggle.isChecked();
    if (currentStatus !== enabled) {
      await this.routerEnabledToggle.click();
    }

    await expect(this.routerEnabledToggle).setChecked(enabled);
  }

  /**
   * Configure fallback chain
   */
  async configureFallbackChain(models: string[]): Promise<void> {
    await this.gotoTab('model-router');

    // Clear existing chain
    const existingItems = await this.fallbackChainList.locator('[data-fallback-index]').all();
    for (const item of existingItems) {
      await item.locator('[data-testid="remove-fallback-btn"]').click();
    }

    // Add models to chain
    for (let i = 0; i < models.length; i++) {
      if (i > 0) {
        await this.addFallbackButton.click();
      }
      const select = this.fallbackChainList.locator(
        `[data-fallback-index="${i}"] [data-testid="fallback-model-select"]`
      );
      await select.selectOption(models[i]);
    }

    await this.saveFallbackChainButton.click();

    await expect(this.page.locator('[data-testid="fallback-saved-toast"]')).toBeVisible();
  }

  /**
   * Get current fallback chain
   */
  async getFallbackChain(): Promise<string[]> {
    await this.gotoTab('model-router');

    const items = await this.fallbackChainList.locator('[data-fallback-index]').all();
    const chain: string[] = [];

    for (const item of items) {
      const model = await item.locator('[data-testid="fallback-model"]').textContent();
      if (model) {
        chain.push(model);
      }
    }

    return chain;
  }

  /**
   * Get router statistics
   */
  async getRouterStats(): Promise<{
    totalRequests: number;
    requestsByProvider: Record<string, number>;
    fallbacks: number;
  }> {
    await this.gotoTab('model-router');

    const totalText = await this.routerRequestsTotal.textContent();
    const totalRequests = totalText ? parseInt(totalText, 10) : 0;

    const requestsByProvider: Record<string, number> = {};
    const providerItems = await this.routerRequestsByProvider.locator('[data-provider]').all();

    for (const item of providerItems) {
      const provider = await item.locator('[data-provider]').textContent();
      const countText = await item.locator('[data-request-count]').textContent();
      if (provider && countText) {
        requestsByProvider[provider] = parseInt(countText, 10);
      }
    }

    const fallbacksText = await this.routerFallbacks.textContent();
    const fallbacks = fallbacksText ? parseInt(fallbacksText, 10) : 0;

    return { totalRequests, requestsByProvider, fallbacks };
  }

  // ============================================================================
  // Cost Alerts
  // ============================================================================

  /**
   * Toggle cost alerts
   */
  async toggleCostAlerts(enabled: boolean): Promise<void> {
    await this.gotoTab('cost-alerts');

    const currentStatus = await this.costAlertsEnabled.isChecked();
    if (currentStatus !== enabled) {
      await this.costAlertsEnabled.click();
    }
  }

  /**
   * Set cost alert threshold
   */
  async setCostAlert(threshold: number, period: 'daily' | 'weekly' | 'monthly'): Promise<void> {
    await this.gotoTab('cost-alerts');

    await this.costThresholdInput.fill(threshold.toString());
    await this.costPeriodSelect.selectOption(period);

    await this.page.click('[data-testid="save-cost-alert-btn"]');

    await expect(this.page.locator('[data-testid="cost-alert-saved-toast"]')).toBeVisible();
  }

  /**
   * Get current spending
   */
  async getCurrentSpend(): Promise<number> {
    await this.gotoTab('cost-alerts');

    const spendText = await this.currentSpendDisplay.textContent();
    return spendText ? parseFloat(spendText.replace(/[^0-9.]/g, '')) : 0;
  }

  /**
   * Get projected spending
   */
  async getProjectedSpend(): Promise<number> {
    await this.gotoTab('cost-alerts');

    const spendText = await this.projectedSpendDisplay.textContent();
    return spendText ? parseFloat(spendText.replace(/[^0-9.]/g, '')) : 0;
  }

  /**
   * Get cost breakdown by provider
   */
  async getCostByProvider(): Promise<Record<string, number>> {
    await this.gotoTab('cost-alerts');

    const breakdown: Record<string, number> = {};
    const items = await this.costByProvider.locator('[data-provider]').all();

    for (const item of items) {
      const provider = await item.locator('[data-provider]').textContent();
      const costText = await item.locator('[data-cost]').textContent();
      if (provider && costText) {
        breakdown[provider] = parseFloat(costText.replace(/[^0-9.]/g, ''));
      }
    }

    return breakdown;
  }

  // ============================================================================
  // Appearance
  // ============================================================================

  /**
   * Set theme
   */
  async setTheme(theme: 'light' | 'dark' | 'auto'): Promise<void> {
    await this.gotoTab('appearance');
    await this.themeSelect.selectOption(theme);

    await expect(this.page.locator('[data-testid="theme-saved-toast"]')).toBeVisible();
  }

  /**
   * Toggle dark mode
   */
  async toggleDarkMode(): Promise<void> {
    await this.gotoTab('appearance');
    await this.darkModeToggle.click();

    // Wait for theme change
    await this.page.waitForTimeout(500);
  }

  /**
   * Set font size
   */
  async setFontSize(size: 'small' | 'medium' | 'large'): Promise<void> {
    await this.gotoTab('appearance');
    await this.fontSizeSelect.selectOption(size);
  }

  /**
   * Set accent color
   */
  async setAccentColor(color: string): Promise<void> {
    await this.gotoTab('appearance');
    await this.accentColorPicker.fill(color);
  }

  /**
   * Reset appearance settings
   */
  async resetAppearance(): Promise<void> {
    await this.gotoTab('appearance');
    await this.resetAppearanceButton.click();

    // Confirm reset
    await this.page.click('[data-testid="confirm-reset-appearance"]');

    await expect(this.page.locator('[data-testid="appearance-reset-toast"]')).toBeVisible();
  }

  // ============================================================================
  // Export/Import
  // ============================================================================

  /**
   * Export settings
   */
  async exportSettings(format: 'json' | 'yaml' = 'json'): Promise<string> {
    await this.gotoTab('export-import');
    await this.exportFormatSelect.selectOption(format);

    const downloadPromise = this.page.waitForEvent('download');
    await this.exportButton.click();
    const download = await downloadPromise;

    const content = await download.createReadStream();
    const text = await this.streamToString(content);

    return text;
  }

  /**
   * Stream to string helper
   */
  private async streamToString(stream: NodeJS.ReadableStream): Promise<string> {
    const chunks: Buffer[] = [];
    return new Promise((resolve, reject) => {
      stream.on('data', (chunk) => chunks.push(chunk));
      stream.on('error', reject);
      stream.on('end', () => resolve(Buffer.concat(chunks).toString()));
    });
  }

  /**
   * Import settings
   */
  async importSettings(settingsFile: string): Promise<void> {
    await this.gotoTab('export-import');
    await this.importButton.click();

    const fileInput = await this.importFileInput.elementHandle();
    await fileInput?.setInputFiles(settingsFile);

    // Preview shows up
    await expect(this.importPreview).toBeVisible();

    await this.confirmImportButton.click();

    await expect(this.page.locator('[data-testid="import-complete-toast"]')).toBeVisible();
  }

  /**
   * Reset all settings
   */
  async resetAllSettings(): Promise<void> {
    await this.gotoTab('export-import');
    await this.resetSettingsButton.click();

    await expect(this.resetConfirmation).toBeVisible();
    await this.page.click('[data-testid="confirm-reset-settings"]');

    await expect(this.page.locator('[data-testid="settings-reset-toast"]')).toBeVisible();
  }

  // ============================================================================
  // Account
  // ============================================================================

  /**
   * Update profile name
   */
  async updateProfileName(name: string): Promise<void> {
    await this.gotoTab('account');
    await this.nameInput.fill(name);
    await this.page.click('[data-testid="save-profile-btn"]');

    await expect(this.page.locator('[data-testid="profile-saved-toast"]')).toBeVisible();
  }

  /**
   * Update avatar
   */
  async updateAvatar(imagePath: string): Promise<void> {
    await this.gotoTab('account');

    const fileInput = await this.avatarUpload.elementHandle();
    await fileInput?.setInputFiles(imagePath);

    await expect(this.page.locator('[data-testid="avatar-uploaded-toast"]')).toBeVisible();
  }

  /**
   * Change password
   */
  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    await this.gotoTab('account');
    await this.changePasswordButton.click();

    await this.currentPasswordInput.fill(currentPassword);
    await this.newPasswordInput.fill(newPassword);
    await this.confirmPasswordInput.fill(newPassword);

    await this.savePasswordButton.click();

    await expect(this.page.locator('[data-testid="password-changed-toast"]')).toBeVisible();
  }

  /**
   * Delete account
   */
  async deleteAccount(password: string): Promise<void> {
    await this.gotoTab('account');
    await this.deleteAccountButton.click();

    await expect(this.deleteAccountConfirmation).toBeVisible();

    await this.page.locator('[data-testid="delete-account-password"]').fill(password);
    await this.page.click('[data-testid="confirm-delete-account"]');

    await this.page.waitForURL('/auth/login');
  }

  // ============================================================================
  // Notifications
  // ============================================================================

  /**
   * Toggle email notifications
   */
  async toggleEmailNotifications(enabled: boolean): Promise<void> {
    await this.gotoTab('notifications');

    const currentStatus = await this.emailNotificationsToggle.isChecked();
    if (currentStatus !== enabled) {
      await this.emailNotificationsToggle.click();
    }
  }

  /**
   * Toggle push notifications
   */
  async togglePushNotifications(enabled: boolean): Promise<void> {
    await this.gotoTab('notifications');

    const currentStatus = await this.pushNotificationsToggle.isChecked();
    if (currentStatus !== enabled) {
      await this.pushNotificationsToggle.click();
    }
  }

  /**
   * Configure notification categories
   */
  async configureNotificationCategories(
    categories: Record<string, boolean>
  ): Promise<void> {
    await this.gotoTab('notifications');

    for (const [category, enabled] of Object.entries(categories)) {
      const toggle = this.notificationCategories.locator(
        `[data-category="${category}"] [data-testid="category-toggle"]`
      );

      const currentStatus = await toggle.isChecked();
      if (currentStatus !== enabled) {
        await toggle.click();
      }
    }

    await this.page.click('[data-testid="save-notifications-btn"]');

    await expect(this.page.locator('[data-testid="notifications-saved-toast"]')).toBeVisible();
  }

  /**
   * Send test notification
   */
  async sendTestNotification(): Promise<void> {
    await this.gotoTab('notifications');
    await this.notificationTestButton.click();

    await expect(this.page.locator('[data-testid="test-notification-sent"]')).toBeVisible();
  }

  // ============================================================================
  // Navigation
  // ============================================================================

  /**
   * Navigate to Cognitive Mill
   */
  async goToCognitiveMill(): Promise<void> {
    await this.cognitiveMillButton.click();
  }

  /**
   * Navigate to Agents
   */
  async goToAgents(): Promise<void> {
    await this.agentsButton.click();
  }

  /**
   * Navigate to Bazaar
   */
  async goToBazaar(): Promise<void> {
    await this.bazaarButton.click();
  }

  // ============================================================================
  // Assertions
  // ============================================================================

  /**
   * Assert theme is active
   */
  async assertTheme(theme: 'light' | 'dark'): Promise<void> {
    const html = this.page.locator('html');
    await expect(html).toHaveAttribute('data-theme', theme);
  }

  /**
   * Assert provider is configured
   */
  async assertProviderConfigured(provider: string): Promise<void> {
    await this.gotoTab('api-keys');
    await expect(this.providerCard(provider)).toContainAttribute('data-configured', 'true');
  }

  /**
   * Assert cost alert is set
   */
  async assertCostAlert(threshold: number): Promise<void> {
    await this.gotoTab('cost-alerts');

    const thresholdText = await this.costThresholdInput.inputValue();
    expect(thresholdText).toBe(threshold.toString());
  }
}
