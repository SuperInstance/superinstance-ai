/**
 * End-to-End Test: Complete Vibe-Coding Flow
 *
 * This test validates the entire user journey from entering the game
 * to speaking commands and watching the world transform in real-time.
 *
 * Test Scenarios:
 * 1. User enters game world and opens vibe-coding interface
 * 2. User speaks natural language command to modify scene
 * 3. STT captures command and sends to coding agent
 * 4. Agent reads scene files and generates code
 * 5. Assets are generated via API
 * 6. Godot hot-reloads the scene
 * 7. User sees changes appear in real-time
 * 8. TTS confirms completion
 */

import { test, expect, Page, Browser } from '@playwright/test';
import { EventEmitter } from 'events';

// Test configuration
const TEST_TIMEOUT = 120000; // 2 minutes for full flow
const VOICE_COMMAND_DELAY = 2000;
const HOT_RELOAD_TIMEOUT = 10000;
const ASSET_GENERATION_TIMEOUT = 30000;

// Test data
const testScenarios = [
  {
    name: 'Create Forest',
    command: 'Make this area a dense forest with glowing mushrooms',
    expectedAssets: ['trees', 'mushrooms', 'forest_floor'],
    expectedCodeChanges: ['scene.gd', 'forest_generator.gd'],
    minEntities: 47,
  },
  {
    name: 'Create Castle',
    command: 'Build a medieval castle with towers and a moat',
    expectedAssets: ['castle_tower', 'castle_wall', 'moat'],
    expectedCodeChanges: ['castle.gd', 'moat_generator.gd'],
    minEntities: 23,
  },
  {
    name: 'Create Village',
    command: 'Create a small village with houses and a marketplace',
    expectedAssets: ['house', 'market_stall', 'village_square'],
    expectedCodeChanges: ['village.gd', 'npc_ai.gd'],
    minEntities: 35,
  },
];

interface VibeCodingTestContext {
  page: Page;
  browser: Browser;
  gameWorld: any;
  codingAgent: any;
  voicePipeline: any;
  godotBridge: any;
}

class VibeCodingHelper extends EventEmitter {
  constructor(private context: VibeCodingTestContext) {
    super();
  }

  /**
   * Initialize the game world and vibe-coding interface
   */
  async initializeGameWorld() {
    const { page } = this.context;

    // Navigate to game world
    await page.goto('http://localhost:3000/game-world');

    // Wait for game engine to initialize
    await page.waitForSelector('#game-canvas', { timeout: 10000 });
    await page.waitForLoadState('networkidle');

    // Open vibe-coding interface
    await page.click('#vibe-coding-toggle');
    await page.waitForSelector('#vibe-coding-panel', { timeout: 5000 });

    // Verify all components are loaded
    const components = await page.evaluate(() => {
      return {
        gameEngine: (window as any).gameEngine !== undefined,
        voicePipeline: (window as any).voicePipeline !== undefined,
        codingAgent: (window as any).codingAgent !== undefined,
        godotBridge: (window as any).godotBridge !== undefined,
      };
    });

    expect(components.gameEngine).toBe(true);
    expect(components.voicePipeline).toBe(true);
    expect(components.codingAgent).toBe(true);
    expect(components.godotBridge).toBe(true);

    this.emit('game-initialized', components);
    return components;
  }

  /**
   * Simulate voice command input
   */
  async speakCommand(command: string) {
    const { page } = this.context;

    // Simulate voice input via STT
    await page.evaluate((cmd) => {
      return (window as any).voicePipeline.simulateVoiceInput(cmd);
    }, command);

    // Wait for STT processing
    await this.delay(VOICE_COMMAND_DELAY);

    // Verify command was captured
    const captured = await page.evaluate(() => {
      return (window as any).voicePipeline.getLastTranscript();
    });

    expect(captured.toLowerCase()).toBe(command.toLowerCase());

    this.emit('command-spoken', { command, captured });
    return captured;
  }

  /**
   * Verify coding agent receives and processes command
   */
  async verifyAgentProcessing(command: string) {
    const { page } = this.context;

    // Wait for agent to start processing
    await page.waitForSelector('#agent-processing-indicator', { timeout: 5000 });

    // Get agent analysis
    const analysis = await page.evaluate((cmd) => {
      return (window as any).codingAgent.analyzeCommand(cmd);
    }, command);

    expect(analysis).toBeDefined();
    expect(analysis.intent).toBeDefined();
    expect(analysis.entities).toBeDefined();
    expect(analysis.confidence).toBeGreaterThan(0.5);

    this.emit('agent-analysis', analysis);
    return analysis;
  }

  /**
   * Verify code generation and scene file reading
   */
  async verifyCodeGeneration(expectedFiles: string[]) {
    const { page } = this.context;

    // Wait for code generation to complete
    await page.waitForSelector('#code-generation-complete', { timeout: 15000 });

    // Get generated code
    const generatedCode = await page.evaluate(() => {
      return (window as any).codingAgent.getGeneratedCode();
    });

    expect(generatedCode).toBeDefined();
    expect(generatedCode.files.length).toBeGreaterThan(0);

    // Verify expected files were generated
    for (const file of expectedFiles) {
      const fileExists = generatedCode.files.some((f: any) =>
        f.name.includes(file)
      );
      expect(fileExists).toBe(true);
    }

    this.emit('code-generated', generatedCode);
    return generatedCode;
  }

  /**
   * Verify asset generation via API
   */
  async verifyAssetGeneration(expectedAssets: string[]) {
    const { page } = this.context;

    // Wait for asset generation to start
    await page.waitForSelector('#asset-generation-progress', { timeout: 5000 });

    // Wait for completion or timeout
    await Promise.race([
      page.waitForSelector('#asset-generation-complete', {
        timeout: ASSET_GENERATION_TIMEOUT,
      }),
      this.delay(ASSET_GENERATION_TIMEOUT),
    ]);

    // Get generated assets
    const assets = await page.evaluate(() => {
      return (window as any).codingAgent.getGeneratedAssets();
    });

    expect(assets).toBeDefined();
    expect(assets.length).toBeGreaterThan(0);

    // Verify expected asset types were generated
    for (const assetType of expectedAssets) {
      const assetExists = assets.some((a: any) => a.type.includes(assetType));
      expect(assetExists).toBe(true);
    }

    this.emit('assets-generated', assets);
    return assets;
  }

  /**
   * Verify Godot hot-reload and scene update
   */
  async verifyHotReload(expectedEntityCount: number) {
    const { page } = this.context;

    // Wait for hot-reload to complete
    await Promise.race([
      page.waitForSelector('#hot-reload-complete', {
        timeout: HOT_RELOAD_TIMEOUT,
      }),
      this.delay(HOT_RELOAD_TIMEOUT),
    ]);

    // Get scene state after reload
    const sceneState = await page.evaluate(() => {
      return (window as any).gameEngine.getSceneState();
    });

    expect(sceneState).toBeDefined();
    expect(sceneState.entities.length).toBeGreaterThanOrEqual(expectedEntityCount);

    this.emit('hot-reload-complete', sceneState);
    return sceneState;
  }

  /**
   * Verify TTS confirmation
   */
  async verifyTTSConfirmation() {
    const { page } = this.context;

    // Wait for TTS to speak
    await this.delay(2000);

    // Get last TTS message
    const message = await page.evaluate(() => {
      return (window as any).voicePipeline.getLastTTSMessage();
    });

    expect(message).toBeDefined();
    expect(message.length).toBeGreaterThan(0);

    this.emit('tts-confirmation', message);
    return message;
  }

  /**
   * Verify visual changes in game world
   */
  async verifyVisualChanges(beforeState: any, afterState: any) {
    // Compare scene states
    expect(afterState.entities.length).toBeGreaterThan(beforeState.entities.length);

    // Verify new entities are visible
    const newEntities = afterState.entities.filter(
      (e: any) => !beforeState.entities.some((be: any) => be.id === e.id)
    );

    expect(newEntities.length).toBeGreaterThan(0);

    // Verify entities are rendered
    for (const entity of newEntities) {
      expect(entity.visible).toBe(true);
      expect(entity.position).toBeDefined();
    }

    this.emit('visual-changes-verified', { newEntities });
    return newEntities;
  }

  /**
   * Complete end-to-end flow test
   */
  async runCompleteFlow(scenario: any) {
    this.emit('test-started', scenario);

    // 1. Initialize game world
    const components = await this.initializeGameWorld();

    // 2. Capture initial scene state
    const beforeState = await this.context.page.evaluate(() => {
      return (window as any).gameEngine.getSceneState();
    });

    // 3. Speak command
    await this.speakCommand(scenario.command);

    // 4. Verify agent processing
    await this.verifyAgentProcessing(scenario.command);

    // 5. Verify code generation
    await this.verifyCodeGeneration(scenario.expectedCodeChanges);

    // 6. Verify asset generation
    await this.verifyAssetGeneration(scenario.expectedAssets);

    // 7. Verify hot-reload
    const afterState = await this.verifyHotReload(scenario.minEntities);

    // 8. Verify TTS confirmation
    await this.verifyTTSConfirmation();

    // 9. Verify visual changes
    const newEntities = await this.verifyVisualChanges(beforeState, afterState);

    this.emit('test-completed', {
      scenario,
      newEntities: newEntities.length,
      totalEntities: afterState.entities.length,
    });

    return {
      components,
      beforeState,
      afterState,
      newEntities,
    };
  }

  private delay(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

// Test suite
test.describe('Vibe-Coding Complete Flow', () => {
  let browser: Browser;
  let page: Page;
  let helper: VibeCodingHelper;
  let context: VibeCodingTestContext;

  test.beforeAll(async ({ browser: testBrowser }) => {
    browser = testBrowser;
  });

  test.afterAll(async () => {
    await browser.close();
  });

  test.beforeEach(async ({ page: testPage }) => {
    page = testPage;
    context = { page, browser };
    helper = new VibeCodingHelper(context);
  });

  test.afterEach(async () => {
    // Cleanup and reset game state
    await page.evaluate(() => {
      return (window as any).gameEngine?.resetScene();
    });
  });

  test.describe('Individual Scenario Tests', () => {
    for (const scenario of testScenarios) {
      test(
        `${scenario.name}: ${scenario.command}`,
        async () => {
          const result = await helper.runCompleteFlow(scenario);

          // Verify minimum entity count
          expect(result.afterState.entities.length).toBeGreaterThanOrEqual(
            scenario.minEntities
          );

          // Verify new entities were added
          expect(result.newEntities.length).toBeGreaterThan(0);
        },
        { timeout: TEST_TIMEOUT }
      );
    }
  });

  test.describe('Performance Tests', () => {
    test('should complete full flow within 60 seconds', async () => {
      const startTime = Date.now();

      await helper.runCompleteFlow(testScenarios[0]);

      const duration = Date.now() - startTime;
      expect(duration).toBeLessThan(60000);
    });

    test('should handle rapid successive commands', async () => {
      const results = [];

      for (const scenario of testScenarios.slice(0, 2)) {
        const result = await helper.runCompleteFlow(scenario);
        results.push(result);
      }

      expect(results.length).toBe(2);
      expect(results[1].afterState.entities.length).toBeGreaterThan(
        results[0].afterState.entities.length
      );
    });
  });

  test.describe('Error Handling Tests', () => {
    test('should handle asset generation failure gracefully', async () => {
      await helper.initializeGameWorld();

      // Mock asset generation failure
      await page.evaluate(() => {
        (window as any).codingAgent.mockAssetGenerationFailure = true;
      });

      await helper.speakCommand(testScenarios[0].command);

      // Verify error was handled
      const errorMessage = await page.evaluate(() => {
        return (window as any).codingAgent.getLastError();
      });

      expect(errorMessage).toBeDefined();
      expect(errorMessage).toContain('asset generation');
    });

    test('should handle hot-reload failure gracefully', async () => {
      await helper.initializeGameWorld();

      // Mock hot-reload failure
      await page.evaluate(() => {
        (window as any).godotBridge.mockHotReloadFailure = true;
      });

      await helper.speakCommand(testScenarios[0].command);

      // Verify fallback mechanism
      const fallbackUsed = await page.evaluate(() => {
        return (window as any).godotBridge.fallbackUsed;
      });

      expect(fallbackUsed).toBe(true);
    });
  });

  test.describe('Integration Tests', () => {
    test('should maintain state across multiple sessions', async () => {
      // First session
      const session1 = await helper.runCompleteFlow(testScenarios[0]);

      // Reload page
      await page.reload();
      await helper.initializeGameWorld();

      // Verify state persists
      const persistedState = await page.evaluate(() => {
        return (window as any).gameEngine.getSceneState();
      });

      expect(persistedState.entities.length).toBe(
        session1.afterState.entities.length
      );
    });

    test('should support undo/redo operations', async () => {
      await helper.initializeGameWorld();

      const beforeState = await page.evaluate(() => {
        return (window as any).gameEngine.getSceneState();
      });

      await helper.runCompleteFlow(testScenarios[0]);

      // Undo
      await page.click('#undo-button');
      await page.waitForTimeout(2000);

      const afterUndo = await page.evaluate(() => {
        return (window as any).gameEngine.getSceneState();
      });

      expect(afterUndo.entities.length).toBe(beforeState.entities.length);

      // Redo
      await page.click('#redo-button');
      await page.waitForTimeout(2000);

      const afterRedo = await page.evaluate(() => {
        return (window as any).gameEngine.getSceneState();
      });

      expect(afterRedo.entities.length).toBeGreaterThan(beforeState.entities.length);
    });
  });

  test.describe('Accessibility Tests', () => {
    test('should provide visual feedback for voice commands', async () => {
      await helper.initializeGameWorld();

      await helper.speakCommand(testScenarios[0].command);

      // Verify visual indicator
      const indicatorVisible = await page.isVisible(
        '#voice-command-indicator'
      );

      expect(indicatorVisible).toBe(true);
    });

    test('should support keyboard navigation', async () => {
      await helper.initializeGameWorld();

      // Tab to voice input
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');

      const focused = await page.evaluate(() => {
        return document.activeElement?.id;
      });

      expect(focused).toBe('voice-input-button');
    });

    test('should announce changes via screen reader', async () => {
      await helper.initializeGameWorld();

      await helper.runCompleteFlow(testScenarios[0]);

      // Verify ARIA live region
      const announcement = await page.evaluate(() => {
        return document
          .querySelector('[aria-live="polite"]')
          ?.textContent;
      });

      expect(announcement).toBeDefined();
      expect(announcement?.length).toBeGreaterThan(0);
    });
  });
});
