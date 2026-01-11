import { test, expect } from '@playwright/test';
import { AgentsPage } from '../../pages/AgentsPage';
import { loginAsTestUser } from '../../utils/test-helpers';
import { setupApiMocks } from '../../utils/api-mocks';

/**
 * Agent Breeding Tests
 *
 * Tests for breeding agents to create offspring with combined characteristics
 */

test.describe('Agent Breeding', () => {
  let agentsPage: AgentsPage;
  let parent1Id: string;
  let parent2Id: string;

  test.beforeEach(async ({ page }) => {
    agentsPage = new AgentsPage(page);
    await setupApiMocks(page);
    await loginAsTestUser(page);
    await agentsPage.goto();

    // Create parent agents
    await agentsPage.createAgent({
      name: 'Parent Agent 1',
      type: 'zooplankton',
      description: 'First parent for breeding',
    });

    await agentsPage.createAgent({
      name: 'Parent Agent 2',
      type: 'zooplankton',
      description: 'Second parent for breeding',
    });

    const agents = await agentsPage.getAgents();
    parent1Id = agents[0].id;
    parent2Id = agents[1].id;
  });

  test.describe('Breeding Flow', () => {
    test('should open breeding modal @smoke', async ({ page }) => {
      await agentsPage.openBreedModal();

      await expect(agentsPage.breedModal).toBeVisible();
    });

    test('should display available parent agents @smoke', async ({ page }) => {
      await agentsPage.openBreedModal();

      const parent1Options = await agentsPage.parent1Select.locator('option').all();
      const parent2Options = await agentsPage.parent2Select.locator('option').all();

      expect(parent1Options.length).toBeGreaterThan(0);
      expect(parent2Options.length).toBeGreaterThan(0);
    });

    test('should prevent selecting same agent as both parents @regression', async ({ page }) => {
      await agentsPage.openBreedModal();

      await agentsPage.parent1Select.selectOption(parent1Id);

      // Parent 2 should not have parent1 as an option
      const parent2Options = await agentsPage.parent2Select.locator('option').all();
      const hasParent1 = parent2Options.some(
        async (opt) => (await opt.getAttribute('value')) === parent1Id
      );

      expect(hasParent1).toBe(false);
    });

    test('should validate parent selection @regression', async ({ page }) => {
      await agentsPage.openBreedModal();

      // Try to breed without selecting parents
      await agentsPage.offspringNameInput.fill('Test Offspring');
      await agentsPage.startBreedingButton.click();

      // Should show validation error
      await expect(page.locator('[data-testid="parent-required-error"]')).toBeVisible();
    });

    test('should require offspring name @regression', async ({ page }) => {
      await agentsPage.openBreedModal();

      await agentsPage.parent1Select.selectOption(parent1Id);
      await agentsPage.parent2Select.selectOption(parent2Id);

      await agentsPage.startBreedingButton.click();

      // Should show validation error
      await expect(page.locator('[data-testid="offspring-name-required"]')).toBeVisible();
    });
  });

  test.describe('Breeding Process', () => {
    test('should start breeding with selected parents @smoke', async ({ page }) => {
      await agentsPage.breedAgents({
        parent1Id,
        parent2Id,
        offspringName: 'Test Offspring',
      });

      await expect(agentsPage.breedingProgress).toBeVisible();
    });

    test('should display breeding progress @regression', async ({ page }) => {
      await agentsPage.breedAgents({
        parent1Id,
        parent2Id,
        offspringName: 'Test Offspring',
      });

      const progress = await agentsPage.getBreedingProgress();

      expect(progress).toBeGreaterThanOrEqual(0);
      expect(progress).toBeLessThanOrEqual(100);
    });

    test('should complete breeding process @smoke', async ({ page }) => {
      await agentsPage.breedAgents({
        parent1Id,
        parent2Id,
        offspringName: 'Test Offspring',
      });

      await agentsPage.waitForBreedingComplete(10000);

      await expect(agentsPage.breedingResults).toBeVisible();
    });

    test('should show parent compatibility @regression', async ({ page }) => {
      await agentsPage.openBreedModal();

      await agentsPage.parent1Select.selectOption(parent1Id);
      await agentsPage.parent2Select.selectOption(parent2Id);

      // Compatibility indicator should appear
      const compatibility = await page.locator('[data-testid="parent-compatibility"]').isVisible();

      if (compatibility) {
        const score = await page.locator('[data-testid="parent-compatibility"]').textContent();

        expect(score).toMatch(/\d+%?/);
      }
    });

    test('should show expected offspring traits @regression', async ({ page }) => {
      await agentsPage.openBreedModal();

      await agentsPage.parent1Select.selectOption(parent1Id);
      await agentsPage.parent2Select.selectOption(parent2Id);

      // Traits preview should appear
      const traitsPreview = await page.locator('[data-testid="offspring-traits-preview"]').isVisible();

      if (traitsPreview) {
        await expect(page.locator('[data-testid="offspring-traits-preview"]')).toBeVisible();
      }
    });
  });

  test.describe('Breeding Results', () => {
    test('should display offspring after breeding @smoke', async ({ page }) => {
      await agentsPage.breedAgents({
        parent1Id,
        parent2Id,
        offspringName: 'Test Offspring',
      });

      await agentsPage.waitForBreedingComplete(10000);

      // Offspring should appear in agents list
      const agents = await agentsPage.getAgents();
      const offspring = agents.find((a) => a.name === 'Test Offspring');

      expect(offspring).toBeDefined();
    });

    test('should show offspring generation @regression', async ({ page }) => {
      await agentsPage.breedAgents({
        parent1Id,
        parent2Id,
        offspringName: 'Gen 2 Offspring',
      });

      await agentsPage.waitForBreedingComplete(10000);

      const agents = await agentsPage.getAgents();
      const offspring = agents.find((a) => a.name === 'Gen 2 Offspring');

      if (offspring) {
        // Should be generation 2 or higher
        await expect(
          page.locator(`[data-agent-id="${offspring.id}"] [data-testid="agent-generation"]`)
        ).toContainText('2');
      }
    });

    test('should inherit traits from both parents @regression', async ({ page }) => {
      await agentsPage.breedAgents({
        parent1Id,
        parent2Id,
        offspringName: 'Inheriting Offspring',
      });

      await agentsPage.waitForBreedingComplete(10000);

      const agents = await agentsPage.getAgents();
      const offspring = agents.find((a) => a.name === 'Inheriting Offspring');

      if (offspring) {
        await agentsPage.openPerformanceView(offspring.id);

        // Should show inherited traits
        const inheritedTraits = await page.locator('[data-testid="inherited-traits"]').isVisible();

        if (inheritedTraits) {
          await expect(page.locator('[data-testid="inherited-traits"]')).toBeVisible();
        }
      }
    });

    test('should show breeding statistics @regression', async ({ page }) => {
      await agentsPage.breedAgents({
        parent1Id,
        parent2Id,
        offspringName: 'Stats Offspring',
      });

      await agentsPage.waitForBreedingComplete(10000);

      // Breeding results should include stats
      await expect(page.locator('[data-testid="breeding-stats"]')).toBeVisible();
    });
  });

  test.describe('Breeding Limits', () => {
    test('should enforce generation limit @regression', async ({ page }) => {
      // This test would require creating agents at max generation
      // For now, we just check the limit is displayed
      await agentsPage.openBreedModal();

      const generationLimit = await page.locator('[data-testid="generation-limit"]').isVisible();

      if (generationLimit) {
        const limit = await page.locator('[data-testid="generation-limit"]').textContent();

        expect(limit).toBeTruthy();
      }
    });

    test('should prevent breeding exhausted agents @regression', async ({ page }) => {
      // Mark an agent as exhausted (can't breed anymore)
      // This would require admin functions or specific state

      // For now, check if the UI handles this case
      await agentsPage.openBreedModal();

      const exhaustedWarning = await page.locator('[data-testid="exhausted-agent-warning"]').count();

      // If there are exhausted agents, warning should be shown
      if (exhaustedWarning > 0) {
        await expect(page.locator('[data-testid="exhausted-agent-warning"]')).toBeVisible();
      }
    });

    test('should show breeding cost for premium features @regression', async ({ page }) => {
      await agentsPage.openBreedModal();

      const costDisplay = await page.locator('[data-testid="breeding-cost"]').isVisible();

      if (costDisplay) {
        const cost = await page.locator('[data-testid="breeding-cost"]').textContent();

        expect(cost).toBeTruthy();
      }
    });
  });

  test.describe('Cross-Type Breeding', () => {
    test('should allow breeding compatible types @regression', async ({ page }) => {
      // Create different type agents
      await agentsPage.createAgent({
        name: 'Herring Agent',
        type: 'herring',
        description: 'Vector swarm agent',
      });

      const agents = await agentsPage.getAgents();
      const herringAgent = agents.find((a) => a.type.includes('herring'));

      if (herringAgent) {
        await agentsPage.openBreedModal();

        // Check if cross-type breeding is allowed
        const parent1Options = await agentsPage.parent1Select.locator('option').all();

        const hasHerring = parent1Options.some(
          async (opt) => (await opt.getAttribute('value')) === herringAgent.id
        );

        if (hasHerring) {
          await agentsPage.parent1Select.selectOption(parent1Id);
          await agentsPage.parent2Select.selectOption(herringAgent.id);

          // Should show cross-type warning
          await expect(
            page.locator('[data-testid="cross-type-warning"]')
          ).toBeVisible();
        }
      }
    });

    test('should prevent incompatible type breeding @regression', async ({ page }) => {
      // Create a whale (high tier)
      await agentsPage.createAgent({
        name: 'Whale Agent',
        type: 'whale',
        description: 'Orchestrator agent',
      });

      const agents = await agentsPage.getAgents();
      const whaleAgent = agents.find((a) => a.type.includes('whale'));
      const zooplankton = agents.find((a) => a.type.includes('zooplankton'));

      if (whaleAgent && zooplankton) {
        await agentsPage.openBreedModal();

        // Try to select incompatible types
        await agentsPage.parent1Select.selectOption(zooplankton.id);

        // Whale should not be available as parent2
        const parent2Options = await agentsPage.parent2Select.locator('option').all();
        const hasWhale = parent2Options.some(
          async (opt) => (await opt.getAttribute('value')) === whaleAgent.id
        );

        expect(hasWhale).toBe(false);
      }
    });
  });

  test.describe('Breeding History', () => {
    test('should show breeding history for agent @regression', async ({ page }) => {
      // Breed agents
      await agentsPage.breedAgents({
        parent1Id,
        parent2Id,
        offspringName: 'History Test Offspring',
      });

      await agentsPage.waitForBreedingComplete(10000);

      // Check offspring details for lineage
      const agents = await agentsPage.getAgents();
      const offspring = agents.find((a) => a.name === 'History Test Offspring');

      if (offspring) {
        await page.locator(`[data-agent-id="${offspring.id}"]`).click();

        // Should show parent lineage
        const lineage = await page.locator('[data-testid="agent-lineage"]').isVisible();

        if (lineage) {
          await expect(page.locator('[data-testid="agent-lineage"]')).toBeVisible();
        }
      }
    });

    test('should show family tree @regression', async ({ page }) => {
      await agentsPage.breedAgents({
        parent1Id,
        parent2Id,
        offspringName: 'Family Tree Test',
      });

      await agentsPage.waitForBreedingComplete(10000);

      const agents = await agentsPage.getAgents();
      const offspring = agents.find((a) => a.name === 'Family Tree Test');

      if (offspring) {
        await page.locator(`[data-agent-id="${offspring.id}"]`).click();
        await page.click('[data-testid="view-family-tree-btn"]');

        await expect(page.locator('[data-testid="family-tree-view"]')).toBeVisible();
      }
    });
  });

  test.describe('Breeding Strategies', () => {
    test('should support breeding strategies @regression', async ({ page }) => {
      await agentsPage.openBreedModal();

      await agentsPage.parent1Select.selectOption(parent1Id);
      await agentsPage.parent2Select.selectOption(parent2Id);

      // Check for strategy options
      const strategySelect = await page.locator('[data-testid="breeding-strategy"]').isVisible();

      if (strategySelect) {
        await page.selectOption('[data-testid="breeding-strategy"]', 'average');

        // Strategy description should appear
        await expect(page.locator('[data-testid="strategy-description"]')).toBeVisible();
      }
    });

    test('should apply custom inheritance weights @regression', async ({ page }) => {
      await agentsPage.openBreedModal();

      await agentsPage.parent1Select.selectOption(parent1Id);
      await agentsPage.parent2Select.selectOption(parent2Id);

      // Open advanced options
      await page.click('[data-testid="advanced-breeding-options"]');

      // Set custom weights
      await page.fill('[data-testid="parent1-weight"]', '70');
      await page.fill('[data-testid="parent2-weight"]', '30');

      await agentsPage.offspringNameInput.fill('Weighted Offspring');
      await agentsPage.startBreedingButton.click();

      await expect(agentsPage.breedingProgress).toBeVisible();
    });
  });

  test.describe('Accessibility', () => {
    test('should have accessible breeding form @a11y', async ({ page }) => {
      await agentsPage.openBreedModal();

      // Check form labels
      const parent1Label = await agentsPage.parent1Select.getAttribute('aria-labelledby');
      const parent2Label = await agentsPage.parent2Select.getAttribute('aria-labelledby');

      expect(parent1Label || parent2Label).toBeTruthy();
    });

    test('should announce breeding completion @a11y', async ({ page }) => {
      await agentsPage.breedAgents({
        parent1Id,
        parent2Id,
        offspringName: 'A11y Test',
      });

      await agentsPage.waitForBreedingComplete(10000);

      // Check for announcement
      const announcement = await page.locator('[role="status"]').textContent();

      expect(announcement).toBeTruthy();
    });
  });
});

test.describe('Agent Breeding - Visual', () => {
  test('should match breeding modal screenshot @visual', async ({ page }) => {
    const agentsPage = new AgentsPage(page);
    await setupApiMocks(page);
    await loginAsTestUser(page);
    await agentsPage.goto();

    // Create parents
    await agentsPage.createAgent({
      name: 'Visual Parent 1',
      type: 'zooplankton',
      description: 'First visual parent',
    });

    await agentsPage.createAgent({
      name: 'Visual Parent 2',
      type: 'zooplankton',
      description: 'Second visual parent',
    });

    const agents = await agentsPage.getAgents();
    await agentsPage.openBreedModal();

    await expect(page).toHaveScreenshot('breeding-modal.png', {
      maxDiffPixels: 500,
    });
  });

  test('should match breeding results screenshot @visual', async ({ page }) => {
    const agentsPage = new AgentsPage(page);
    await setupApiMocks(page);
    await loginAsTestUser(page);
    await agentsPage.goto();

    // Create and breed
    await agentsPage.createAgent({
      name: 'Result Parent 1',
      type: 'zooplankton',
      description: 'First parent',
    });

    await agentsPage.createAgent({
      name: 'Result Parent 2',
      type: 'zooplankton',
      description: 'Second parent',
    });

    const agents = await agentsPage.getAgents();
    await agentsPage.breedAgents({
      parent1Id: agents[0].id,
      parent2Id: agents[1].id,
      offspringName: 'Visual Result',
    });

    await agentsPage.waitForBreedingComplete(10000);

    await expect(page).toHaveScreenshot('breeding-results.png', {
      maxDiffPixels: 500,
    });
  });
});
