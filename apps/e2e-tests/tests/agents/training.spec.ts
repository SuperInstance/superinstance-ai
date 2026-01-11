import { test, expect } from '@playwright/test';
import { AgentsPage } from '../../pages/AgentsPage';
import { loginAsTestUser } from '../../utils/test-helpers';
import { setupApiMocks } from '../../utils/api-mocks';

/**
 * Agent Training Tests
 *
 * Tests for training AI agents on datasets
 */

test.describe('Agent Training', () => {
  let agentsPage: AgentsPage;

  test.beforeEach(async ({ page }) => {
    agentsPage = new AgentsPage(page);
    await setupApiMocks(page);
    await loginAsTestUser(page);
    await agentsPage.goto();

    // Create a test agent
    await agentsPage.createAgent({
      name: 'Training Test Agent',
      type: 'zooplankton',
      description: 'Agent for training tests',
    });
  });

  test.describe('Start Training', () => {
    test('should open training modal @smoke', async ({ page }) => {
      const agents = await agentsPage.getAgents();
      const agent = agents[0];

      await agentsPage.openTrainingModal(agent.id);

      await expect(agentsPage.trainingModal).toBeVisible();
    });

    test('should display available datasets @smoke', async ({ page }) => {
      const agents = await agentsPage.getAgents();
      const agent = agents[0];

      await agentsPage.openTrainingModal(agent.id);

      const datasets = await agentsPage.datasetSelect.locator('option').all();

      expect(datasets.length).toBeGreaterThan(0);
    });

    test('should start training with dataset @smoke', async ({ page }) => {
      const agents = await agentsPage.getAgents();
      const agent = agents[0];

      await agentsPage.startTraining(agent.id, 'test-dataset-1');

      // Check training started
      const status = await agentsPage.getTrainingStatus(agent.id);

      expect(status.toLowerCase()).toContain('training');
    });

    test('should validate dataset selection @regression', async ({ page }) => {
      const agents = await agentsPage.getAgents();
      const agent = agents[0];

      await agentsPage.openTrainingModal(agent.id);

      // Try to start without selecting dataset
      await agentsPage.startTrainingButton.click();

      // Should show validation error
      await expect(page.locator('[data-testid="dataset-required-error"]')).toBeVisible();
    });

    test('should show dataset information @regression', async ({ page }) => {
      const agents = await agentsPage.getAgents();
      const agent = agents[0];

      await agentsPage.openTrainingModal(agent.id);

      // Select a dataset
      await agentsPage.datasetSelect.selectOption('test-dataset-1');

      // Dataset info should appear
      await expect(page.locator('[data-testid="dataset-info"]')).toBeVisible();
    });

    test('should display estimated training time @regression', async ({ page }) => {
      const agents = await agentsPage.getAgents();
      const agent = agents[0];

      await agentsPage.openTrainingModal(agent.id);
      await agentsPage.datasetSelect.selectOption('test-dataset-1');

      const timeEstimate = await page.locator('[data-testid="training-time-estimate"]');

      const hasEstimate = await timeEstimate.isVisible();

      if (hasEstimate) {
        const text = await timeEstimate.textContent();

        expect(text).toMatch(/\d+ min/);
      }
    });
  });

  test.describe('Training Progress', () => {
    test('should display training progress @smoke', async ({ page }) => {
      const agents = await agentsPage.getAgents();
      const agent = agents[0];

      await agentsPage.startTraining(agent.id, 'test-dataset-1');

      // Check progress display
      await expect(page.locator('[data-testid="training-progress-bar"]')).toBeVisible();
    });

    test('should update progress percentage @regression', async ({ page }) => {
      const agents = await agentsPage.getAgents();
      const agent = agents[0];

      await agentsPage.startTraining(agent.id, 'test-dataset-1');

      const initialProgress = await agentsPage.getTrainingProgress(agent.id);

      // Wait for progress update
      await page.waitForTimeout(2000);

      const updatedProgress = await agentsPage.getTrainingProgress(agent.id);

      expect(updatedProgress).toBeGreaterThanOrEqual(initialProgress);
    });

    test('should display current epoch @regression', async ({ page }) => {
      const agents = await agentsPage.getAgents();
      const agent = agents[0];

      await agentsPage.startTraining(agent.id, 'test-dataset-1');

      const epochDisplay = await page.locator('[data-testid="current-epoch"]').textContent();

      expect(epochDisplay).toMatch(/\d+\/\d+/);
    });

    test('should display loss metrics @regression', async ({ page }) => {
      const agents = await agentsPage.getAgents();
      const agent = agents[0];

      await agentsPage.startTraining(agent.id, 'test-dataset-1');

      const lossDisplay = await page.locator('[data-testid="current-loss"]');

      const hasLoss = await lossDisplay.isVisible();

      if (hasLoss) {
        const loss = await lossDisplay.textContent();

        expect(parseFloat(loss || '0')).toBeGreaterThan(0);
      }
    });

    test('should display accuracy metrics @regression', async ({ page }) => {
      const agents = await agentsPage.getAgents();
      const agent = agents[0];

      await agentsPage.startTraining(agent.id, 'test-dataset-1');

      const accuracyDisplay = await page.locator('[data-testid="current-accuracy"]');

      const hasAccuracy = await accuracyDisplay.isVisible();

      if (hasAccuracy) {
        const accuracy = await accuracyDisplay.textContent();

        expect(accuracy).toMatch(/\d+%/);
      }
    });
  });

  test.describe('Training Status', () => {
    test('should show idle status before training @regression', async ({ page }) => {
      const agents = await agentsPage.getAgents();
      const agent = agents[0];

      const status = await agentsPage.getTrainingStatus(agent.id);

      expect(status.toLowerCase()).toBe('idle');
    });

    test('should show training status during training @regression', async ({ page }) => {
      const agents = await agentsPage.getAgents();
      const agent = agents[0];

      await agentsPage.startTraining(agent.id, 'test-dataset-1');

      await page.waitForTimeout(1000);

      const status = await agentsPage.getTrainingStatus(agent.id);

      expect(status.toLowerCase()).toContain('training');
    });

    test('should show completed status after training @regression', async ({ page }) => {
      const agents = await agentsPage.getAgents();
      const agent = agents[0];

      await agentsPage.startTraining(agent.id, 'test-dataset-1');

      // Wait for completion (mock should complete quickly)
      await agentsPage.waitForTrainingComplete(agent.id, 10000);

      const status = await agentsPage.getTrainingStatus(agent.id);

      expect(status.toLowerCase()).toContain('completed');
    });
  });

  test.describe('Stop Training', () => {
    test('should stop training in progress @regression', async ({ page }) => {
      const agents = await agentsPage.getAgents();
      const agent = agents[0];

      await agentsPage.startTraining(agent.id, 'test-dataset-1');

      // Wait a bit then stop
      await page.waitForTimeout(1000);
      await agentsPage.stopTraining(agent.id);

      const status = await agentsPage.getTrainingStatus(agent.id);

      expect(status.toLowerCase()).toContain('stopped');
    });

    test('should show confirmation before stopping @regression', async ({ page }) => {
      const agents = await agentsPage.getAgents();
      const agent = agents[0];

      await agentsPage.startTraining(agent.id, 'test-dataset-1');

      // Click stop button
      await page.locator(`[data-agent-id="${agent.id}"] [data-testid="stop-training-btn"]`).click();

      // Confirmation dialog should appear
      await expect(page.locator('[data-testid="stop-training-confirm"]')).toBeVisible();
    });
  });

  test.describe('Training Results', () => {
    test('should show results after training completes @smoke', async ({ page }) => {
      const agents = await agentsPage.getAgents();
      const agent = agents[0];

      await agentsPage.startTraining(agent.id, 'test-dataset-1');

      // Wait for completion
      await agentsPage.waitForTrainingComplete(agent.id, 10000);

      // Results should be displayed
      await expect(agentsPage.trainingResults).toBeVisible();
    });

    test('should display final accuracy @regression', async ({ page }) => {
      const agents = await agentsPage.getAgents();
      const agent = agents[0];

      await agentsPage.startTraining(agent.id, 'test-dataset-1');

      await agentsPage.waitForTrainingComplete(agent.id, 10000);

      const accuracy = await agentsPage.getAgentAccuracy(agent.id);

      expect(accuracy).toBeGreaterThanOrEqual(0);
      expect(accuracy).toBeLessThanOrEqual(100);
    });

    test('should display final loss @regression', async ({ page }) => {
      const agents = await agentsPage.getAgents();
      const agent = agents[0];

      await agentsPage.startTraining(agent.id, 'test-dataset-1');

      await agentsPage.waitForTrainingComplete(agent.id, 10000);

      const loss = await agentsPage.getAgentLoss(agent.id);

      expect(loss).toBeGreaterThanOrEqual(0);
    });

    test('should display training time @regression', async ({ page }) => {
      const agents = await agentsPage.getAgents();
      const agent = agents[0];

      await agentsPage.startTraining(agent.id, 'test-dataset-1');

      await agentsPage.waitForTrainingComplete(agent.id, 10000);

      const trainingTime = await page.locator('[data-testid="training-time"]').textContent();

      expect(trainingTime).toBeTruthy();
      expect(trainingTime).toMatch(/\d+\s*(sec|min|hour)/);
    });

    test('should display training chart @regression', async ({ page }) => {
      const agents = await agentsPage.getAgents();
      const agent = agents[0];

      await agentsPage.startTraining(agent.id, 'test-dataset-1');

      await agentsPage.waitForTrainingComplete(agent.id, 10000);

      // Open performance view
      await agentsPage.openPerformanceView(agent.id);

      await expect(agentsPage.performanceChart).toBeVisible();
    });
  });

  test.describe('Retraining', () => {
    test('should allow retraining trained agent @regression', async ({ page }) => {
      const agents = await agentsPage.getAgents();
      const agent = agents[0];

      // First training
      await agentsPage.startTraining(agent.id, 'test-dataset-1');
      await agentsPage.waitForTrainingComplete(agent.id, 10000);

      // Train again with different dataset
      await agentsPage.startTraining(agent.id, 'test-dataset-2');

      const status = await agentsPage.getTrainingStatus(agent.id);

      expect(status.toLowerCase()).toContain('training');
    });

    test('should show training history @regression', async ({ page }) => {
      const agents = await agentsPage.getAgents();
      const agent = agents[0];

      // Train multiple times
      await agentsPage.startTraining(agent.id, 'test-dataset-1');
      await agentsPage.waitForTrainingComplete(agent.id, 10000);

      await agentsPage.startTraining(agent.id, 'test-dataset-2');
      await agentsPage.waitForTrainingComplete(agent.id, 10000);

      // Open performance view to see history
      await agentsPage.openPerformanceView(agent.id);

      await expect(agentsPage.trainingHistory).toBeVisible();
    });
  });

  test.describe('Training Configuration', () => {
    test('should allow customizing training parameters @regression', async ({ page }) => {
      const agents = await agentsPage.getAgents();
      const agent = agents[0];

      await agentsPage.openTrainingModal(agent.id);

      // Configure custom parameters
      await page.click('[data-testid="advanced-training-config"]');

      await page.fill('[data-testid="custom-epochs"]', '50');
      await page.fill('[data-testid="custom-batch-size"]', '16');
      await page.fill('[data-testid="custom-learning-rate"]', '0.01');

      await agentsPage.datasetSelect.selectOption('test-dataset-1');
      await agentsPage.startTrainingButton.click();

      await expect(page.locator('[data-testid="training-started-toast"]')).toBeVisible();
    });

    test('should save training presets @regression', async ({ page }) => {
      const agents = await agentsPage.getAgents();
      const agent = agents[0];

      await agentsPage.openTrainingModal(agent.id);

      // Configure and save preset
      await page.click('[data-testid="advanced-training-config"]');

      await page.fill('[data-testid="preset-name"]', 'Fast Training');
      await page.fill('[data-testid="custom-epochs"]', '10');

      await page.click('[data-testid="save-preset-btn"]');

      await expect(page.locator('[data-testid="preset-saved-toast"]')).toBeVisible();
    });

    test('should load training presets @regression', async ({ page }) => {
      const agents = await agentsPage.getAgents();
      const agent = agents[0];

      await agentsPage.openTrainingModal(agent.id);

      // Load preset
      await page.selectOption('[data-testid="training-preset"]', 'fast-training');

      // Check parameters are loaded
      const epochs = await page.locator('[data-testid="custom-epochs"]').inputValue();

      expect(epochs).toBeTruthy();
    });
  });

  test.describe('Multi-Agent Training', () => {
    test('should allow training multiple agents simultaneously @regression', async ({ page }) => {
      // Create another agent
      await agentsPage.createAgent({
        name: 'Second Agent',
        type: 'herring',
        description: 'For parallel training',
      });

      const agents = await agentsPage.getAgents();

      // Start training both agents
      await agentsPage.startTraining(agents[0].id, 'test-dataset-1');
      await agentsPage.startTraining(agents[1].id, 'test-dataset-1');

      const status1 = await agentsPage.getTrainingStatus(agents[0].id);
      const status2 = await agentsPage.getTrainingStatus(agents[1].id);

      expect(status1.toLowerCase()).toContain('training');
      expect(status2.toLowerCase()).toContain('training');
    });

    test('should show parallel training indicator @regression', async ({ page }) => {
      // Create another agent
      await agentsPage.createAgent({
        name: 'Second Agent',
        type: 'herring',
        description: 'For parallel training',
      });

      const agents = await agentsPage.getAgents();

      await agentsPage.startTraining(agents[0].id, 'test-dataset-1');
      await agentsPage.startTraining(agents[1].id, 'test-dataset-1');

      const parallelIndicator = await page.locator('[data-testid="parallel-training-count"]').isVisible();

      if (parallelIndicator) {
        const count = await page.locator('[data-testid="parallel-training-count"]').textContent();

        expect(count).toContain('2');
      }
    });
  });

  test.describe('Accessibility', () => {
    test('should announce training progress @a11y', async ({ page }) => {
      const agents = await agentsPage.getAgents();
      const agent = agents[0];

      await agentsPage.startTraining(agent.id, 'test-dataset-1');

      // Check for aria-live progress region
      const liveRegion = await page.locator('[aria-live]').count();

      expect(liveRegion).toBeGreaterThan(0);
    });

    test('should have accessible training controls @a11y', async ({ page }) => {
      const agents = await agentsPage.getAgents();
      const agent = agents[0];

      await agentsPage.openTrainingModal(agent.id);

      // Check button labels
      const startButton = agentsPage.startTrainingButton;
      const ariaLabel = await startButton.getAttribute('aria-label');

      expect(ariaLabel || (await startButton.textContent())).toBeTruthy();
    });
  });
});

test.describe('Agent Training - Visual', () => {
  test('should match training modal screenshot @visual', async ({ page }) => {
    const agentsPage = new AgentsPage(page);
    await setupApiMocks(page);
    await loginAsTestUser(page);
    await agentsPage.goto();

    await agentsPage.createAgent({
      name: 'Visual Test Agent',
      type: 'zooplankton',
      description: 'For visual tests',
    });

    const agents = await agentsPage.getAgents();
    await agentsPage.openTrainingModal(agents[0].id);

    await expect(page).toHaveScreenshot('training-modal.png', {
      maxDiffPixels: 500,
    });
  });

  test('should match training progress screenshot @visual', async ({ page }) => {
    const agentsPage = new AgentsPage(page);
    await setupApiMocks(page);
    await loginAsTestUser(page);
    await agentsPage.goto();

    await agentsPage.createAgent({
      name: 'Progress Test Agent',
      type: 'zooplankton',
      description: 'For progress tests',
    });

    const agents = await agentsPage.getAgents();
    await agentsPage.startTraining(agents[0].id, 'test-dataset-1');

    await expect(page).toHaveScreenshot('training-progress.png', {
      maxDiffPixels: 500,
    });
  });
});
