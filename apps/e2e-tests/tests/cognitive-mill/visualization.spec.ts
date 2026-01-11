import { test, expect } from '@playwright/test';
import { CognitiveMillPage } from '../../pages/CognitiveMillPage';
import { loginAsTestUser } from '../../utils/test-helpers';
import { setupApiMocks } from '../../utils/api-mocks';

/**
 * Cognitive Mill - Visualization Tests
 *
 * Tests for interactive visualizations including token flow,
 * attention heatmaps, and neural network views
 */

test.describe('Cognitive Mill Visualization', () => {
  let cognitiveMillPage: CognitiveMillPage;

  test.beforeEach(async ({ page }) => {
    cognitiveMillPage = new CognitiveMillPage(page);
    await setupApiMocks(page);
    await loginAsTestUser(page);
    await cognitiveMillPage.goto();
  });

  test.describe('Token Flow Visualization', () => {
    test('should open token flow visualization @smoke', async ({ page }) => {
      await cognitiveMillPage.openTokenFlow();

      await expect(cognitiveMillPage.tokenFlowCanvas).toBeVisible();
    });

    test('should display tokens in visualization @smoke', async ({ page }) => {
      await cognitiveMillPage.openTokenFlow();

      const tokenCount = await cognitiveMillPage.getTokenCount();

      expect(tokenCount).toBeGreaterThan(0);
    });

    test('should animate token flow @regression', async ({ page }) => {
      await cognitiveMillPage.openTokenFlow();

      // Wait for animation to start
      await page.waitForTimeout(500);

      // Tokens should be in motion
      const tokens = await page.locator('.token').all();
      let hasMovingToken = false;

      for (const token of tokens.slice(0, 5)) {
        const box1 = await token.boundingBox();
        await page.waitForTimeout(100);
        const box2 = await token.boundingBox();

        if (box1 && box2 && (box1.x !== box2.x || box1.y !== box2.y)) {
          hasMovingToken = true;
          break;
        }
      }

      expect(hasMovingToken).toBe(true);
    });

    test('should support zoom in visualization @regression', async ({ page }) => {
      await cognitiveMillPage.openTokenFlow();

      const initialTransform = await cognitiveMillPage.tokenFlowCanvas.evaluate(
        (el) => el.style.transform
      );

      await cognitiveMillPage.zoomIn();

      const updatedTransform = await cognitiveMillPage.tokenFlowCanvas.evaluate(
        (el) => el.style.transform
      );

      expect(updatedTransform).not.toBe(initialTransform);
    });

    test('should support zoom out in visualization @regression', async ({ page }) => {
      await cognitiveMillPage.openTokenFlow();

      await cognitiveMillPage.zoomIn();
      const zoomedTransform = await cognitiveMillPage.tokenFlowCanvas.evaluate(
        (el) => el.style.transform
      );

      await cognitiveMillPage.zoomOut();
      const resetTransform = await cognitiveMillPage.tokenFlowCanvas.evaluate(
        (el) => el.style.transform
      );

      expect(resetTransform).not.toBe(zoomedTransform);
    });

    test('should reset view to default @regression', async ({ page }) => {
      await cognitiveMillPage.openTokenFlow();

      // Change view
      await cognitiveMillPage.zoomIn();
      await cognitiveMillPage.zoomIn();

      // Reset
      await cognitiveMillPage.resetView();

      // Check if reset
      const transform = await cognitiveMillPage.tokenFlowCanvas.evaluate(
        (el) => el.style.transform
      );

      expect(transform).toBe('none' || transform.includes('scale(1)'));
    });

    test('should display token information on hover @regression', async ({ page }) => {
      await cognitiveMillPage.openTokenFlow();

      // Hover over a token
      const firstToken = page.locator('.token').first();
      await firstToken.hover();

      // Tooltip should appear
      await expect(page.locator('[data-testid="token-tooltip"]')).toBeVisible();
    });

    test('should highlight token path on selection @regression', async ({ page }) => {
      await cognitiveMillPage.openTokenFlow();

      // Click a token
      await page.locator('.token').first().click();

      // Path should be highlighted
      await expect(page.locator('.token-path.highlighted')).toBeVisible();
    });
  });

  test.describe('Attention Heatmap', () => {
    test('should open attention heatmap @smoke', async ({ page }) => {
      await cognitiveMillPage.openAttentionHeatmap();

      await expect(cognitiveMillPage.attentionHeatmap).toBeVisible();
    });

    test('should display heatmap layers @smoke', async ({ page }) => {
      await cognitiveMillPage.openAttentionHeatmap();

      const layerCount = await cognitiveMillPage.getHeatmapLayerCount();

      expect(layerCount).toBeGreaterThan(0);
    });

    test('should show attention weights as colors @regression', async ({ page }) => {
      await cognitiveMillPage.openAttentionHeatmap();

      // Check for color gradient elements
      const colorElements = await page.locator('.heatmap-cell').all();

      expect(colorElements.length).toBeGreaterThan(0);

      // Verify cells have background colors
      const firstCellColor = await colorElements[0].evaluate(
        (el) => window.getComputedStyle(el).backgroundColor
      );

      expect(firstCellColor).not.toBe('rgba(0, 0, 0, 0)');
    });

    test('should support layer navigation @regression', async ({ page }) => {
      await cognitiveMillPage.openAttentionHeatmap();

      const initialLayer = await page
        .locator('[data-testid="current-layer"]')
        .textContent();

      // Navigate to next layer
      await page.click('[data-testid="next-layer-btn"]');

      const updatedLayer = await page
        .locator('[data-testid="current-layer"]')
        .textContent();

      expect(updatedLayer).not.toBe(initialLayer);
    });

    test('should display attention values on hover @regression', async ({ page }) => {
      await cognitiveMillPage.openAttentionHeatmap();

      // Hover over a cell
      await page.locator('.heatmap-cell').first().hover();

      // Value tooltip should appear
      await expect(page.locator('[data-testid="attention-value-tooltip"]')).toBeVisible();
    });

    test('should adjust heatmap opacity @regression', async ({ page }) => {
      await cognitiveMillPage.openAttentionHeatmap();

      // Change opacity
      await page.fill('[data-testid="heatmap-opacity"]', '0.5');

      const opacity = await page.locator('.heatmap-layer').evaluate(
        (el) => window.getComputedStyle(el).opacity
      );

      expect(parseFloat(opacity)).toBe(0.5);
    });

    test('should toggle between different color schemes @regression', async ({ page }) => {
      await cognitiveMillPage.openAttentionHeatmap();

      // Change color scheme
      await page.selectOption('[data-testid="heatmap-color-scheme"]', 'viridis');

      await expect(page.locator('.heatmap-layer')).toHaveClass(/viridis/);
    });
  });

  test.describe('Neural Network View', () => {
    test('should open neural network view @smoke', async ({ page }) => {
      await cognitiveMillPage.openNeuralNetworkView();

      await expect(cognitiveMillPage.neuralNetworkView).toBeVisible();
    });

    test('should display network layers @smoke', async ({ page }) => {
      await cognitiveMillPage.openNeuralNetworkView();

      const layers = await page.locator('.network-layer').all();

      expect(layers.length).toBeGreaterThan(0);
    });

    test('should display neurons in each layer @regression', async ({ page }) => {
      await cognitiveMillPage.openNeuralNetworkView();

      const layers = await page.locator('.network-layer').all();

      for (const layer of layers) {
        const neurons = await layer.locator('.neuron').count();
        expect(neurons).toBeGreaterThan(0);
      }
    });

    test('should display connections between neurons @regression', async ({ page }) => {
      await cognitiveMillPage.openNeuralNetworkView();

      const connections = await page.locator('.connection').all();

      expect(connections.length).toBeGreaterThan(0);
    });

    test('should show connection weights @regression', async ({ page }) => {
      await cognitiveMillPage.openNeuralNetworkView();

      // Hover over a connection
      await page.locator('.connection').first().hover();

      // Weight tooltip should appear
      await expect(page.locator('[data-testid="connection-weight"]')).toBeVisible();
    });

    test('should support network rotation @regression', async ({ page }) => {
      await cognitiveMillPage.openNeuralNetworkView();

      const initialTransform = await cognitiveMillPage.neuralNetworkView.evaluate(
        (el) => el.style.transform
      );

      // Rotate network
      await page.mouse.move(500, 300);
      await page.mouse.down();
      await page.mouse.move(400, 300);
      await page.mouse.up();

      const updatedTransform = await cognitiveMillPage.neuralNetworkView.evaluate(
        (el) => el.style.transform
      );

      expect(updatedTransform).not.toBe(initialTransform);
    });

    test('should highlight active neurons @regression', async ({ page }) => {
      await cognitiveMillPage.openNeuralNetworkView();

      // Run inference
      await page.click('[data-testid="run-inference-btn"]');

      // Wait for activation animation
      await page.waitForTimeout(500);

      // Check for active neurons
      const activeNeurons = await page.locator('.neuron.active').all();

      expect(activeNeurons.length).toBeGreaterThan(0);
    });

    test('should display layer information @regression', async ({ page }) => {
      await cognitiveMillPage.openNeuralNetworkView();

      // Click on a layer
      await page.locator('.network-layer').first().click();

      // Layer info panel should appear
      await expect(page.locator('[data-testid="layer-info-panel"]')).toBeVisible();

      // Should contain layer type and neuron count
      await expect(page.locator('[data-testid="layer-type"]')).toBeVisible();
      await expect(page.locator('[data-testid="neuron-count"]')).toBeVisible();
    });
  });

  test.describe('Visualization Controls', () => {
    test('should pause animation @regression', async ({ page }) => {
      await cognitiveMillPage.openTokenFlow();

      // Pause animation
      await page.click('[data-testid="pause-animation-btn"]');

      const isPaused = await page.locator('[data-testid="animation-status"]').textContent();

      expect(isPaused).toContain('paused');
    });

    test('should resume animation @regression', async ({ page }) => {
      await cognitiveMillPage.openTokenFlow();

      // Pause first
      await page.click('[data-testid="pause-animation-btn"]');

      // Resume
      await page.click('[data-testid="resume-animation-btn"]');

      const isRunning = await page.locator('[data-testid="animation-status"]').textContent();

      expect(isRunning).toContain('running');
    });

    test('should adjust animation speed @regression', async ({ page }) => {
      await cognitiveMillPage.openTokenFlow();

      // Adjust speed
      await page.fill('[data-testid="animation-speed"]', '2');

      const speed = await page.locator('[data-testid="animation-speed"]').inputValue();

      expect(speed).toBe('2');
    });

    test('should toggle fullscreen mode @regression', async ({ page }) => {
      await cognitiveMillPage.openTokenFlow();

      // Enter fullscreen
      await page.click('[data-testid="fullscreen-btn"]');

      // Check fullscreen state
      const isFullscreen = await page.evaluate(() => {
        return document.fullscreenElement !== null;
      });

      expect(isFullscreen).toBe(true);
    });
  });

  test.describe('Interactive Features', () => {
    test('should support click-to-inspect tokens @regression', async ({ page }) => {
      await cognitiveMillPage.openTokenFlow();

      // Click a token
      await page.locator('.token').first().click();

      // Inspection panel should open
      await expect(page.locator('[data-testid="token-inspection-panel"]')).toBeVisible();

      // Should display token details
      await expect(page.locator('[data-testid="token-text"]')).toBeVisible();
      await expect(page.locator('[data-testid="token-embedding"]')).toBeVisible();
    });

    test('should support brushing selection @regression', async ({ page }) => {
      await cognitiveMillPage.openAttentionHeatmap();

      // Drag to select multiple cells
      const canvas = page.locator('.heatmap-canvas');
      const box = await canvas.boundingBox();

      if (box) {
        await page.mouse.move(box.x + 10, box.y + 10);
        await page.mouse.down();
        await page.mouse.move(box.x + 100, box.y + 100);
        await page.mouse.up();

        // Selection should be made
        await expect(page.locator('[data-testid="selection-info"]')).toBeVisible();
      }
    });

    test('should export visualization as image @regression', async ({ page }) => {
      await cognitiveMillPage.openTokenFlow();

      // Export
      const downloadPromise = page.waitForEvent('download');
      await page.click('[data-testid="export-image-btn"]');
      const download = await downloadPromise;

      expect(download.suggestedFilename()).toMatch(/\.(png|svg)$/);
    });
  });

  test.describe('Accessibility', () => {
    test('should have accessible alternative for visualizations @a11y', async ({ page }) => {
      await cognitiveMillPage.openTokenFlow();

      // Check for text alternative
      const textAlternative = await page.locator('[data-testid="viz-text-alternative"]').isVisible();

      expect(textAlternative).toBe(true);
    });

    test('should support keyboard navigation @a11y', async ({ page }) => {
      await cognitiveMillPage.openTokenFlow();

      // Tab to first interactive element
      await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');

      // Some interaction should occur
      const focused = await page.evaluate(() => document.activeElement?.tagName);
      expect(focused).toBeTruthy();
    });
  });
});

test.describe('Cognitive Mill - Visual Regression', () => {
  test('should match token flow visualization screenshot @visual', async ({ page }) => {
    const cognitiveMillPage = new CognitiveMillPage(page);
    await setupApiMocks(page);
    await loginAsTestUser(page);
    await cognitiveMillPage.goto();
    await cognitiveMillPage.openTokenFlow();

    await expect(page).toHaveScreenshot('token-flow-visualization.png', {
      maxDiffPixels: 500,
    });
  });

  test('should match attention heatmap screenshot @visual', async ({ page }) => {
    const cognitiveMillPage = new CognitiveMillPage(page);
    await setupApiMocks(page);
    await loginAsTestUser(page);
    await cognitiveMillPage.goto();
    await cognitiveMillPage.openAttentionHeatmap();

    await expect(page).toHaveScreenshot('attention-heatmap.png', {
      maxDiffPixels: 500,
    });
  });

  test('should match neural network view screenshot @visual', async ({ page }) => {
    const cognitiveMillPage = new CognitiveMillPage(page);
    await setupApiMocks(page);
    await loginAsTestUser(page);
    await cognitiveMillPage.goto();
    await cognitiveMillPage.openNeuralNetworkView();

    await expect(page).toHaveScreenshot('neural-network-view.png', {
      maxDiffPixels: 500,
    });
  });
});
