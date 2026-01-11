import { Page, Locator, expect } from '@playwright/test';

/**
 * Agents Page Object Model
 *
 * Encapsulates interactions with the Agent creation and management interface
 */
export class AgentsPage {
  readonly page: Page;

  // Locators
  readonly pageContainer: Locator;
  readonly navigation: Locator;

  // Agent list locators
  readonly agentsList: Locator;
  readonly agentCard: (agentId: string) => Locator;
  readonly agentName: Locator;
  readonly agentType: Locator;
  readonly agentStatus: Locator;
  readonly agentStats: Locator;

  // Agent creation locators
  readonly createAgentButton: Locator;
  readonly createAgentModal: Locator;
  readonly agentNameInput: Locator;
  readonly agentTypeSelect: Locator;
  readonly agentDescriptionInput: Locator;
  readonly agentConfigOptions: Locator;
  readonly createAgentSubmit: Locator;
  readonly cancelAgentCreation: Locator;

  // Agent configuration locators
  readonly configureButton: Locator;
  readonly configModal: Locator;
  readonly learningRateInput: Locator;
  readonly batchSizeInput: Locator;
  readonly epochsInput: Locator;
  readonly saveConfigButton: Locator;

  // Training locators
  readonly trainAgentButton: Locator;
  readonly trainingModal: Locator;
  readonly datasetSelect: Locator;
  readonly startTrainingButton: Locator;
  readonly stopTrainingButton: Locator;
  readonly trainingProgress: Locator;
  readonly trainingStatus: Locator;
  readonly trainingResults: Locator;

  // Breeding locators
  readonly breedButton: Locator;
  readonly breedModal: Locator;
  readonly parent1Select: Locator;
  readonly parent2Select: Locator;
  readonly offspringNameInput: Locator;
  readonly startBreedingButton: Locator;
  readonly breedingProgress: Locator;
  readonly breedingResults: Locator;

  // Agent inventory locators
  readonly inventoryTab: Locator;
  readonly activeTab: Locator;
  readonly galleryTab: Locator;
  readonly inventoryGrid: Locator;
  readonly inventoryItem: (agentId: string) => Locator;

  // Performance locators
  readonly performanceButton: Locator;
  readonly performanceChart: Locator;
  readonly accuracyMetric: Locator;
  readonly lossMetric: Locator;
  readonly trainingHistory: Locator;

  // Agent actions
  readonly agentActionsMenu: (agentId: string) => Locator;
  readonly editAgentOption: Locator;
  readonly deleteAgentOption: Locator;
  readonly duplicateAgentOption: Locator;
  readonly exportAgentOption: Locator;

  // Navigation
  readonly homeButton: Locator;
  readonly cognitiveMillButton: Locator;
  readonly bazaarButton: Locator;
  readonly settingsButton: Locator;

  constructor(page: Page) {
    this.page = page;

    // Page containers
    this.pageContainer = page.locator('[data-testid="agents-page"]');
    this.navigation = page.locator('[data-testid="agents-nav"]');

    // Agent list
    this.agentsList = page.locator('[data-testid="agents-list"]');
    this.agentCard = (agentId: string) =>
      page.locator(`[data-testid="agent-card-${agentId}"]`);
    this.agentName = page.locator('[data-testid="agent-name"]');
    this.agentType = page.locator('[data-testid="agent-type"]');
    this.agentStatus = page.locator('[data-testid="agent-status"]');
    this.agentStats = page.locator('[data-testid="agent-stats"]');

    // Agent creation
    this.createAgentButton = page.locator('[data-testid="create-agent-btn"]');
    this.createAgentModal = page.locator('[data-testid="create-agent-modal"]');
    this.agentNameInput = page.locator('[data-testid="agent-name-input"]');
    this.agentTypeSelect = page.locator('[data-testid="agent-type-select"]');
    this.agentDescriptionInput = page.locator('[data-testid="agent-description-input"]');
    this.agentConfigOptions = page.locator('[data-testid="agent-config-options"]');
    this.createAgentSubmit = page.locator('[data-testid="agent-create-submit"]');
    this.cancelAgentCreation = page.locator('[data-testid="cancel-agent-creation"]');

    // Agent configuration
    this.configureButton = page.locator('[data-testid="configure-agent-btn"]');
    this.configModal = page.locator('[data-testid="agent-config-modal"]');
    this.learningRateInput = page.locator('[data-testid="learning-rate-input"]');
    this.batchSizeInput = page.locator('[data-testid="batch-size-input"]');
    this.epochsInput = page.locator('[data-testid="epochs-input"]');
    this.saveConfigButton = page.locator('[data-testid="save-config-btn"]');

    // Training
    this.trainAgentButton = page.locator('[data-testid="train-agent-btn"]');
    this.trainingModal = page.locator('[data-testid="training-modal"]');
    this.datasetSelect = page.locator('[data-testid="training-dataset-select"]');
    this.startTrainingButton = page.locator('[data-testid="start-training-btn"]');
    this.stopTrainingButton = page.locator('[data-testid="stop-training-btn"]');
    this.trainingProgress = page.locator('[data-testid="training-progress"]');
    this.trainingStatus = page.locator('[data-testid="training-status"]');
    this.trainingResults = page.locator('[data-testid="training-results"]');

    // Breeding
    this.breedButton = page.locator('[data-testid="breed-agents-btn"]');
    this.breedModal = page.locator('[data-testid="breed-modal"]');
    this.parent1Select = page.locator('[data-testid="breed-parent1-select"]');
    this.parent2Select = page.locator('[data-testid="breed-parent2-select"]');
    this.offspringNameInput = page.locator('[data-testid="offspring-name-input"]');
    this.startBreedingButton = page.locator('[data-testid="start-breeding-btn"]');
    this.breedingProgress = page.locator('[data-testid="breeding-progress"]');
    this.breedingResults = page.locator('[data-testid="breeding-results"]');

    // Inventory
    this.inventoryTab = page.locator('[data-testid="inventory-tab"]');
    this.activeTab = page.locator('[data-testid="active-tab"]');
    this.galleryTab = page.locator('[data-testid="gallery-tab"]');
    this.inventoryGrid = page.locator('[data-testid="inventory-grid"]');
    this.inventoryItem = (agentId: string) =>
      page.locator(`[data-testid="inventory-item-${agentId}"]`);

    // Performance
    this.performanceButton = page.locator('[data-testid="performance-btn"]');
    this.performanceChart = page.locator('[data-testid="performance-chart"]');
    this.accuracyMetric = page.locator('[data-testid="accuracy-metric"]');
    this.lossMetric = page.locator('[data-testid="loss-metric"]');
    this.trainingHistory = page.locator('[data-testid="training-history"]');

    // Agent actions
    this.agentActionsMenu = (agentId: string) =>
      page.locator(`[data-testid="agent-${agentId}-actions"]`);
    this.editAgentOption = page.locator('[data-testid="edit-agent-option"]');
    this.deleteAgentOption = page.locator('[data-testid="delete-agent-option"]');
    this.duplicateAgentOption = page.locator('[data-testid="duplicate-agent-option"]');
    this.exportAgentOption = page.locator('[data-testid="export-agent-option"]');

    // Navigation
    this.homeButton = page.locator('[data-testid="nav-home"]');
    this.cognitiveMillButton = page.locator('[data-testid="nav-cognitive-mill"]');
    this.bazaarButton = page.locator('[data-testid="nav-bazaar"]');
    this.settingsButton = page.locator('[data-testid="nav-settings"]');
  }

  // ============================================================================
  // Navigation
  // ============================================================================

  /**
   * Navigate to Agents page
   */
  async goto(): Promise<void> {
    await this.page.goto('/agents');
    await this.waitForPageLoad();
  }

  /**
   * Wait for page to load
   */
  async waitForPageLoad(): Promise<void> {
    await expect(this.pageContainer).toBeVisible({ timeout: 10000 });
  }

  // ============================================================================
  // Agent List
  // ============================================================================

  /**
   * Get list of agents
   */
  async getAgents(): Promise<
    Array<{ id: string; name: string; type: string; status: string }>
  > {
    const cards = await this.agentsList.all();
    const agents: Array<{ id: string; name: string; type: string; status: string }> = [];

    for (const card of cards) {
      const id = await card.getAttribute('data-agent-id');
      const name = await card.locator('[data-testid="agent-name"]').textContent();
      const type = await card.locator('[data-testid="agent-type"]').textContent();
      const status = await card.locator('[data-testid="agent-status"]').textContent();

      if (id && name && type && status) {
        agents.push({ id, name, type, status });
      }
    }

    return agents;
  }

  /**
   * Get agent count
   */
  async getAgentCount(): Promise<number> {
    return await this.agentsList.locator('[data-agent-id]').count();
  }

  /**
   * Get agent by name
   */
  async getAgentByName(name: string): Promise<Locator | null> {
    const cards = await this.agentsList.locator('[data-agent-id]').all();
    for (const card of cards) {
      const cardName = await card.locator('[data-testid="agent-name"]').textContent();
      if (cardName === name) {
        return card;
      }
    }
    return null;
  }

  // ============================================================================
  // Agent Creation
  // ============================================================================

  /**
   * Open create agent modal
   */
  async openCreateAgentModal(): Promise<void> {
    await this.createAgentButton.click();
    await expect(this.createAgentModal).toBeVisible();
  }

  /**
   * Create a new agent
   */
  async createAgent(config: {
    name: string;
    type: string;
    description?: string;
    learningRate?: number;
    batchSize?: number;
    epochs?: number;
  }): Promise<void> {
    await this.openCreateAgentModal();

    await this.agentNameInput.fill(config.name);
    await this.agentTypeSelect.selectOption(config.type);

    if (config.description) {
      await this.agentDescriptionInput.fill(config.description);
    }

    // Advanced configuration
    if (config.learningRate || config.batchSize || config.epochs) {
      await this.page.click('[data-testid="advanced-config-toggle"]');

      if (config.learningRate) {
        await this.learningRateInput.fill(config.learningRate.toString());
      }
      if (config.batchSize) {
        await this.batchSizeInput.fill(config.batchSize.toString());
      }
      if (config.epochs) {
        await this.epochsInput.fill(config.epochs.toString());
      }
    }

    await this.createAgentSubmit.click();

    // Wait for success message
    await expect(this.page.locator('[data-testid="agent-created-toast"]')).toBeVisible();
  }

  /**
   * Cancel agent creation
   */
  async cancelAgentCreation(): Promise<void> {
    await this.cancelAgentCreation.click();
    await expect(this.createAgentModal).not.toBeVisible();
  }

  // ============================================================================
  // Agent Configuration
  // ============================================================================

  /**
   * Open configuration modal for an agent
   */
  async openAgentConfig(agentId: string): Promise<void> {
    await this.agentCard(agentId).hover();
    await this.agentCard(agentId).locator('[data-testid="configure-agent-btn"]').click();
    await expect(this.configModal).toBeVisible();
  }

  /**
   * Configure agent parameters
   */
  async configureAgent(config: {
    learningRate: number;
    batchSize: number;
    epochs: number;
  }): Promise<void> {
    await this.learningRateInput.fill(config.learningRate.toString());
    await this.batchSizeInput.fill(config.batchSize.toString());
    await this.epochsInput.fill(config.epochs.toString());
    await this.saveConfigButton.click();

    await expect(this.page.locator('[data-testid="config-saved-toast"]')).toBeVisible();
  }

  // ============================================================================
  // Training
  // ============================================================================

  /**
   * Open training modal for an agent
   */
  async openTrainingModal(agentId: string): Promise<void> {
    await this.agentCard(agentId).hover();
    await this.agentCard(agentId).locator('[data-testid="train-agent-btn"]').click();
    await expect(this.trainingModal).toBeVisible();
  }

  /**
   * Start agent training
   */
  async startTraining(agentId: string, datasetId: string): Promise<void> {
    await this.openTrainingModal(agentId);
    await this.datasetSelect.selectOption(datasetId);
    await this.startTrainingButton.click();

    await expect(this.trainingProgress).toBeVisible();
  }

  /**
   * Get training progress percentage
   */
  async getTrainingProgress(agentId: string): Promise<number> {
    const progressText = await this.agentCard(agentId)
      .locator('[data-testid="training-progress"]')
      .textContent();
    const match = progressText?.match(/(\d+)%/);
    return match ? parseInt(match[1], 10) : 0;
  }

  /**
   * Get training status
   */
  async getTrainingStatus(agentId: string): Promise<string> {
    return (await this.agentCard(agentId)
      .locator('[data-testid="training-status"]')
      .textContent()) || '';
  }

  /**
   * Wait for training to complete
   */
  async waitForTrainingComplete(agentId: string, timeout = 120000): Promise<void> {
    await expect
      .poll(
        async () => await this.getTrainingStatus(agentId),
        { timeout }
      )
      .toBe('completed');
  }

  /**
   * Stop training
   */
  async stopTraining(agentId: string): Promise<void> {
    await this.agentCard(agentId).hover();
    await this.agentCard(agentId).locator('[data-testid="stop-training-btn"]').click();

    await expect(this.page.locator('[data-testid="training-stopped-toast"]')).toBeVisible();
  }

  // ============================================================================
  // Breeding
  // ============================================================================

  /**
   * Open breeding modal
   */
  async openBreedModal(): Promise<void> {
    await this.breedButton.click();
    await expect(this.breedModal).toBeVisible();
  }

  /**
   * Breed two agents
   */
  async breedAgents(config: {
    parent1Id: string;
    parent2Id: string;
    offspringName: string;
  }): Promise<void> {
    await this.openBreedModal();

    await this.parent1Select.selectOption(config.parent1Id);
    await this.parent2Select.selectOption(config.parent2Id);
    await this.offspringNameInput.fill(config.offspringName);

    await this.startBreedingButton.click();

    await expect(this.breedingProgress).toBeVisible();
  }

  /**
   * Get breeding progress
   */
  async getBreedingProgress(): Promise<number> {
    const progressText = await this.breedingProgress.textContent();
    const match = progressText?.match(/(\d+)%/);
    return match ? parseInt(match[1], 10) : 0;
  }

  /**
   * Wait for breeding to complete
   */
  async waitForBreedingComplete(timeout = 60000): Promise<void> {
    await expect
      .poll(
        async () => await this.getBreedingProgress(),
        { timeout }
      )
      .toBe(100);
  }

  // ============================================================================
  // Inventory
  // ============================================================================

  /**
   * Switch to inventory tab
   */
  async openInventoryTab(): Promise<void> {
    await this.inventoryTab.click();
    await expect(this.inventoryGrid).toBeVisible();
  }

  /**
   * Switch to active agents tab
   */
  async openActiveTab(): Promise<void> {
    await this.activeTab.click();
  }

  /**
   * Switch to gallery tab
   */
  async openGalleryTab(): Promise<void> {
    await this.galleryTab.click();
  }

  // ============================================================================
  // Performance
  // ============================================================================

  /**
   * Open performance view for an agent
   */
  async openPerformanceView(agentId: string): Promise<void> {
    await this.agentCard(agentId).hover();
    await this.agentCard(agentId).locator('[data-testid="performance-btn"]').click();
    await expect(this.performanceChart).toBeVisible();
  }

  /**
   * Get agent accuracy
   */
  async getAgentAccuracy(agentId: string): Promise<number> {
    const accuracyText = await this.agentCard(agentId)
      .locator('[data-testid="accuracy-metric"]')
      .textContent();
    const match = accuracyText?.match(/(\d+)%/);
    return match ? parseInt(match[1], 10) : 0;
  }

  /**
   * Get agent loss metric
   */
  async getAgentLoss(agentId: string): Promise<number> {
    const lossText = await this.agentCard(agentId)
      .locator('[data-testid="loss-metric"]')
      .textContent();
    return lossText ? parseFloat(lossText) : 0;
  }

  // ============================================================================
  // Agent Actions
  // ============================================================================

  /**
   * Open agent actions menu
   */
  async openAgentActions(agentId: string): Promise<void> {
    await this.agentCard(agentId).hover();
    await this.agentActionsMenu(agentId).click();
  }

  /**
   * Edit agent
   */
  async editAgent(agentId: string): Promise<void> {
    await this.openAgentActions(agentId);
    await this.editAgentOption.click();
    await expect(this.configModal).toBeVisible();
  }

  /**
   * Delete agent
   */
  async deleteAgent(agentId: string): Promise<void> {
    await this.openAgentActions(agentId);
    await this.deleteAgentOption.click();

    // Confirm deletion
    await this.page.click('[data-testid="confirm-delete-btn"]');

    await expect(this.page.locator('[data-testid="agent-deleted-toast"]')).toBeVisible();
  }

  /**
   * Duplicate agent
   */
  async duplicateAgent(agentId: string): Promise<void> {
    await this.openAgentActions(agentId);
    await this.duplicateAgentOption.click();

    await expect(this.page.locator('[data-testid="agent-duplicated-toast"]')).toBeVisible();
  }

  /**
   * Export agent
   */
  async exportAgent(agentId: string): Promise<void> {
    await this.openAgentActions(agentId);
    await this.exportAgentOption.click();

    // Wait for download
    const download = await this.page.waitForEvent('download');
    expect(download.suggestedFilename()).toContain(agentId);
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
   * Navigate to Bazaar
   */
  async goToBazaar(): Promise<void> {
    await this.bazaarButton.click();
  }

  /**
   * Navigate to Settings
   */
  async goToSettings(): Promise<void> {
    await this.settingsButton.click();
  }

  // ============================================================================
  // Assertions
  // ============================================================================

  /**
   * Assert agent exists
   */
  async assertAgentExists(agentName: string): Promise<void> {
    await expect(this.page.locator(`[data-agent-name="${agentName}"]`)).toBeVisible();
  }

  /**
   * Assert agent is in status
   */
  async assertAgentStatus(agentId: string, status: string): Promise<void> {
    await expect(this.agentCard(agentId)).toContainText(status);
  }

  /**
   * Assert agent count
   */
  async assertAgentCount(count: number): Promise<void> {
    await expect(this.agentsList.locator('[data-agent-id]')).toHaveCount(count);
  }
}
