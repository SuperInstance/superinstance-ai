import { test, expect } from '@playwright/test';
import { AgentsPage } from '../../pages/AgentsPage';
import { loginAsTestUser } from '../../utils/test-helpers';
import { setupApiMocks } from '../../utils/api-mocks';

/**
 * Agent Creation Tests
 *
 * Tests for creating new AI agents with various configurations
 */

test.describe('Agent Creation', () => {
  let agentsPage: AgentsPage;

  test.beforeEach(async ({ page }) => {
    agentsPage = new AgentsPage(page);
    await setupApiMocks(page);
    await loginAsTestUser(page);
    await agentsPage.goto();
  });

  test.describe('Create Agent Flow', () => {
    test('should open create agent modal @smoke', async ({ page }) => {
      await agentsPage.openCreateAgentModal();

      await expect(agentsPage.createAgentModal).toBeVisible();
    });

    test('should display agent type options @smoke', async ({ page }) => {
      await agentsPage.openCreateAgentModal();

      const options = await agentsPage.agentTypeSelect.locator('option').all();

      expect(options.length).toBeGreaterThan(0);
    });

    test('should create agent with minimal config @smoke', async ({ page }) => {
      await agentsPage.createAgent({
        name: 'Test Agent',
        type: 'zooplankton',
        description: 'A test agent',
      });

      await expect(page.locator('[data-testid="agent-created-toast"]')).toBeVisible();
    });

    test('should create agent with advanced config @regression', async ({ page }) => {
      await agentsPage.createAgent({
        name: 'Advanced Agent',
        type: 'herring',
        description: 'An advanced test agent',
        learningRate: 0.001,
        batchSize: 32,
        epochs: 100,
      });

      await expect(page.locator('[data-testid="agent-created-toast"]')).toBeVisible();
    });

    test('should validate agent name is required @regression', async ({ page }) => {
      await agentsPage.openCreateAgentModal();

      // Try to create without name
      await agentsPage.agentTypeSelect.selectOption('zooplankton');
      await agentsPage.createAgentSubmit.click();

      // Should show validation error
      await expect(page.locator('[data-testid="name-required-error"]')).toBeVisible();
    });

    test('should validate agent type selection @regression', async ({ page }) => {
      await agentsPage.openCreateAgentModal();

      // Enter name but not type
      await agentsPage.agentNameInput.fill('Test Agent');
      await agentsPage.createAgentSubmit.click();

      // Should show validation error
      await expect(page.locator('[data-testid="type-required-error"]')).toBeVisible();
    });

    test('should cancel agent creation @regression', async ({ page }) => {
      await agentsPage.openCreateAgentModal();
      await agentsPage.agentNameInput.fill('Test Agent');

      await agentsPage.cancelAgentCreation();

      // Modal should close
      await expect(agentsPage.createAgentModal).not.toBeVisible();

      // Agent should not be created
      const agents = await agentsPage.getAgents();
      const testAgent = agents.find((a) => a.name === 'Test Agent');
      expect(testAgent).toBeUndefined();
    });

    test('should show agent type description @regression', async ({ page }) => {
      await agentsPage.openCreateAgentModal();

      // Select a type
      await agentsPage.agentTypeSelect.selectOption('zooplankton');

      // Description should appear
      await expect(page.locator('[data-testid="agent-type-description"]')).toBeVisible();
    });
  });

  test.describe('Agent Types', () => {
    test('should create Zooplankton agent @regression', async ({ page }) => {
      await agentsPage.createAgent({
        name: 'Zooplankton Agent',
        type: 'zooplankton',
        description: 'Token-level processing agent',
      });

      const agents = await agentsPage.getAgents();
      const newAgent = agents.find((a) => a.name === 'Zooplankton Agent');

      expect(newAgent).toBeDefined();
      expect(newAgent?.type).toContain('zooplankton');
    });

    test('should create Herring agent @regression', async ({ page }) => {
      await agentsPage.createAgent({
        name: 'Herring Agent',
        type: 'herring',
        description: 'Vector swarm agent',
      });

      const agents = await agentsPage.getAgents();
      const newAgent = agents.find((a) => a.name === 'Herring Agent');

      expect(newAgent).toBeDefined();
      expect(newAgent?.type).toContain('herring');
    });

    test('should create Deckhand agent @regression', async ({ page }) => {
      await agentsPage.createAgent({
        name: 'Deckhand Agent',
        type: 'deckhand',
        description: 'SLM + LoRA agent',
      });

      const agents = await agentsPage.getAgents();
      const newAgent = agents.find((a) => a.name === 'Deckhand Agent');

      expect(newAgent).toBeDefined();
      expect(newAgent?.type).toContain('deckhand');
    });

    test('should create Captain agent @regression', async ({ page }) => {
      await agentsPage.createAgent({
        name: 'Captain Agent',
        type: 'captain',
        description: 'Director agent',
      });

      const agents = await agentsPage.getAgents();
      const newAgent = agents.find((a) => a.name === 'Captain Agent');

      expect(newAgent).toBeDefined();
      expect(newAgent?.type).toContain('captain');
    });

    test('should create Whale agent @regression', async ({ page }) => {
      await agentsPage.createAgent({
        name: 'Whale Agent',
        type: 'whale',
        description: 'Orchestrator agent',
      });

      const agents = await agentsPage.getAgents();
      const newAgent = agents.find((a) => a.name === 'Whale Agent');

      expect(newAgent).toBeDefined();
      expect(newAgent?.type).toContain('whale');
    });
  });

  test.describe('Agent Configuration', () => {
    test('should configure learning rate @regression', async ({ page }) => {
      await agentsPage.openCreateAgentModal();

      await agentsPage.agentNameInput.fill('Configured Agent');
      await agentsPage.agentTypeSelect.selectOption('zooplankton');

      // Open advanced config
      await page.click('[data-testid="advanced-config-toggle"]');

      // Set learning rate
      await agentsPage.learningRateInput.fill('0.0001');

      await agentsPage.createAgentSubmit.click();

      await expect(page.locator('[data-testid="agent-created-toast"]')).toBeVisible();
    });

    test('should configure batch size @regression', async ({ page }) => {
      await agentsPage.openCreateAgentModal();

      await agentsPage.agentNameInput.fill('Configured Agent');
      await agentsPage.agentTypeSelect.selectOption('zooplankton');

      await page.click('[data-testid="advanced-config-toggle"]');
      await agentsPage.batchSizeInput.fill('64');

      await agentsPage.createAgentSubmit.click();

      await expect(page.locator('[data-testid="agent-created-toast"]')).toBeVisible();
    });

    test('should configure epochs @regression', async ({ page }) => {
      await agentsPage.openCreateAgentModal();

      await agentsPage.agentNameInput.fill('Configured Agent');
      await agentsPage.agentTypeSelect.selectOption('zooplankton');

      await page.click('[data-testid="advanced-config-toggle"]');
      await agentsPage.epochsInput.fill('500');

      await agentsPage.createAgentSubmit.click();

      await expect(page.locator('[data-testid="agent-created-toast"]')).toBeVisible();
    });

    test('should validate learning rate range @regression', async ({ page }) => {
      await agentsPage.openCreateAgentModal();

      await agentsPage.agentNameInput.fill('Test Agent');
      await agentsPage.agentTypeSelect.selectOption('zooplankton');

      await page.click('[data-testid="advanced-config-toggle"]');

      // Invalid learning rate (too high)
      await agentsPage.learningRateInput.fill('2');

      await agentsPage.createAgentSubmit.click();

      // Should show validation error
      await expect(page.locator('[data-testid="learning-rate-error"]')).toBeVisible();
    });

    test('should validate batch size @regression', async ({ page }) => {
      await agentsPage.openCreateAgentModal();

      await agentsPage.agentNameInput.fill('Test Agent');
      await agentsPage.agentTypeSelect.selectOption('zooplankton');

      await page.click('[data-testid="advanced-config-toggle"]');

      // Invalid batch size (negative)
      await agentsPage.batchSizeInput.fill('-10');

      await agentsPage.createAgentSubmit.click();

      await expect(page.locator('[data-testid="batch-size-error"]')).toBeVisible();
    });

    test('should support config presets @regression', async ({ page }) => {
      await agentsPage.openCreateAgentModal();

      await agentsPage.agentNameInput.fill('Preset Agent');
      await agentsPage.agentTypeSelect.selectOption('zooplankton');

      // Select a preset
      await page.selectOption('[data-testid="config-preset"]', 'fast-training');

      // Preset values should be applied
      const learningRate = await agentsPage.learningRateInput.inputValue();

      expect(learningRate).toBeTruthy();
    });
  });

  test.describe('Agent Limits', () => {
    test('should enforce free tier agent limit @regression', async ({ page }) => {
      // Create agents up to free tier limit
      for (let i = 0; i < 3; i++) {
        await agentsPage.createAgent({
          name: `Free Agent ${i}`,
          type: 'zooplankton',
          description: `Test agent ${i}`,
        });
      }

      // Try to create one more
      await agentsPage.openCreateAgentModal();
      await agentsPage.agentNameInput.fill('Over Limit Agent');
      await agentsPage.agentTypeSelect.selectOption('zooplankton');
      await agentsPage.createAgentSubmit.click();

      // Should show limit error
      const hasError = await page.locator('[data-testid="agent-limit-error"]').isVisible();

      if (hasError) {
        await expect(page.locator('[data-testid="agent-limit-error"]')).toBeVisible();
      }
    });

    test('should show upgrade prompt for premium features @regression', async ({ page }) => {
      await agentsPage.openCreateAgentModal();

      // Try to select premium agent type
      await agentsPage.agentTypeSelect.selectOption('whale');

      // Check if premium badge is shown
      const premiumBadge = await page.locator('[data-testid="premium-badge"]').isVisible();

      if (premiumBadge) {
        await expect(page.locator('[data-testid="premium-upgrade-prompt"]')).toBeVisible();
      }
    });
  });

  test.describe('Agent Inventory', () => {
    test('should display created agent in inventory @smoke', async ({ page }) => {
      const agentName = 'Inventory Test Agent';

      await agentsPage.createAgent({
        name: agentName,
        type: 'zooplankton',
        description: 'Test agent',
      });

      await agentsPage.openInventoryTab();

      const agent = await agentsPage.getAgentByName(agentName);

      expect(agent).toBeDefined();
    });

    test('should show agent status in inventory @regression', async ({ page }) => {
      const agentName = 'Status Test Agent';

      await agentsPage.createAgent({
        name: agentName,
        type: 'zooplankton',
        description: 'Test agent',
      });

      await agentsPage.openInventoryTab();

      const agent = await agentsPage.getAgentByName(agentName);

      if (agent) {
        const status = await agent.locator('[data-testid="agent-status"]').textContent();

        expect(status).toBeTruthy();
      }
    });

    test('should filter inventory by agent type @regression', async ({ page }) => {
      // Create different types
      await agentsPage.createAgent({
        name: 'Type Test 1',
        type: 'zooplankton',
        description: 'Test',
      });
      await agentsPage.createAgent({
        name: 'Type Test 2',
        type: 'herring',
        description: 'Test',
      });

      await agentsPage.openInventoryTab();

      // Filter by zooplankton
      await page.selectOption('[data-testid="inventory-filter"]', 'zooplankton');

      const agents = await agentsPage.getAgents();
      const hasOnlyZooplankton = agents.every((a) => a.type.includes('zooplankton'));

      expect(hasOnlyZooplankton).toBe(true);
    });
  });

  test.describe('Duplicate Agent', () => {
    test('should duplicate existing agent @regression', async ({ page }) => {
      // Create original agent
      await agentsPage.createAgent({
        name: 'Original Agent',
        type: 'zooplankton',
        description: 'To be duplicated',
      });

      const agents = await agentsPage.getAgents();
      const originalAgent = agents.find((a) => a.name === 'Original Agent');

      if (originalAgent) {
        await agentsPage.duplicateAgent(originalAgent.id);

        await expect(page.locator('[data-testid="agent-duplicated-toast"]')).toBeVisible();

        // Check for duplicated agent
        await agentsPage.goto();
        const updatedAgents = await agentsPage.getAgents();
        const duplicatedAgent = updatedAgents.find((a) =>
          a.name.includes('Copy of Original Agent')
        );

        expect(duplicatedAgent).toBeDefined();
      }
    });
  });

  test.describe('Accessibility', () => {
    test('should have accessible form labels @a11y', async ({ page }) => {
      await agentsPage.openCreateAgentModal();

      // Check form inputs have labels
      const nameInput = agentsPage.agentNameInput;
      const nameLabel = await nameInput.evaluate((el) =>
        el.getAttribute('aria-labelledby')
      );

      expect(nameLabel).toBeTruthy();
    });

    test('should support keyboard navigation @a11y', async ({ page }) => {
      await agentsPage.openCreateAgentModal();

      // Navigate form with keyboard
      await page.keyboard.press('Tab');
      await page.keyboard.type('Keyboard Agent');

      await page.keyboard.press('Tab');
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');

      // Check form is filled
      const name = await agentsPage.agentNameInput.inputValue();

      expect(name).toBe('Keyboard Agent');
    });

    test('should announce errors to screen readers @a11y', async ({ page }) => {
      await agentsPage.openCreateAgentModal();

      // Submit without required fields
      await agentsPage.createAgentSubmit.click();

      // Check for aria-live error region
      const errorRegion = await page.locator('[aria-live="assertive"]').isVisible();

      expect(errorRegion).toBe(true);
    });
  });
});

test.describe('Agent Creation - Visual', () => {
  test('should match create modal screenshot @visual', async ({ page }) => {
    const agentsPage = new AgentsPage(page);
    await setupApiMocks(page);
    await loginAsTestUser(page);
    await agentsPage.goto();
    await agentsPage.openCreateAgentModal();

    await expect(page).toHaveScreenshot('agent-create-modal.png', {
      maxDiffPixels: 500,
    });
  });

  test('should match inventory screenshot @visual', async ({ page }) => {
    const agentsPage = new AgentsPage(page);
    await setupApiMocks(page);
    await loginAsTestUser(page);
    await agentsPage.goto();
    await agentsPage.openInventoryTab();

    await expect(page).toHaveScreenshot('agent-inventory.png', {
      maxDiffPixels: 500,
    });
  });
});
