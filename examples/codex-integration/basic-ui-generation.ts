/**
 * Codex CLI Integration Examples
 *
 * Complete examples demonstrating Codex CLI integration
 * with SuperInstance.AI for UI/UX code generation
 */

// ============================================================================
// Example 1: Basic UI Generation
// ============================================================================

import { createCodexService } from '@superinstance/codex-cli-worker';
import type { CodexOptions } from '@superinstance/codex-cli-worker';

async function generateBasicUI() {
  const codexService = createCodexService({
    CODEX_API_KEY: 'your-api-key',
    CODEX_API_URL: 'https://api.openai.com/v1',
    KV: {} as any, // Cloudflare KV namespace
    R2: {} as any, // Cloudflare R2 bucket
  });

  const response = await codexService.generateUI(
    'Create a responsive navigation bar with logo, menu items, and search button',
    {
      framework: 'react',
      language: 'typescript',
      styling: 'tailwind',
      accessibility: 'aa',
      responsiveness: 'all',
    }
  );

  console.log('Generated code:', response.code);
  console.log('Files:', response.files);
  console.log('Preview:', response.preview);
}

// ============================================================================
// Example 2: Godot UI Scene Generation
// ============================================================================

async function generateGodotUI() {
  const codexService = createCodexService({
    CODEX_API_KEY: 'your-api-key',
    KV: {} as any,
    R2: {} as any,
  });

  const hudResponse = await codexService.generateGodotUI(
    {
      type: 'hud',
      scenePath: 'res://ui/game_hud.tscn',
      rootNode: 'GameHUD',
      elements: [
        {
          type: 'ProgressBar',
          name: 'HealthBar',
          properties: {
            maxValue: 100,
            value: 100,
            sizeFlagsHorizontal: 3,
          },
        },
        {
          type: 'Label',
          name: 'HealthLabel',
          properties: {
            text: 'Health: 100',
          },
        },
        {
          type: 'Label',
          name: 'ScoreLabel',
          properties: {
            text: 'Score: 0',
          },
        },
      ],
      signals: [
        {
          name: 'health_changed',
          target: 'GameHUD',
          method: '_on_health_changed',
        },
      ],
      scripts: true,
    },
    'Create a game HUD with health bar and score display that updates in real-time'
  );

  console.log('Generated scene:', hudResponse.files);
}

// ============================================================================
// Example 3: Voice Command Processing
// ============================================================================

async function processVoiceCommand() {
  const codexService = createCodexService({
    CODEX_API_KEY: 'your-api-key',
    KV: {} as any,
    R2: {} as any,
  });

  const voiceResponse = await codexService.processVoiceCommand({
    transcript: 'Make me a game inventory screen with grid layout and item tooltips',
    intent: {
      action: 'create',
      target: 'inventory screen',
      specifications: {
        layout: 'grid',
        features: ['tooltips', 'dragDrop', 'stackableItems'],
      },
    },
    confidence: 0.95,
  });

  console.log('Voice-generated UI:', voiceResponse.code);
}

// ============================================================================
// Example 4: UI Refinement Workflow
// ============================================================================

async function refineUIWorkflow() {
  const codexService = createCodexService({
    CODEX_API_KEY: 'your-api-key',
    KV: {} as any,
    R2: {} as any,
  });

  // Initial generation
  let response = await codexService.generateUI(
    'Create a login form with email and password fields'
  );

  console.log('Initial UI:', response.code);

  // First refinement
  response = await codexService.refineUI(
    response.code!,
    'Add validation and show error messages for invalid inputs'
  );

  console.log('Refined UI v1:', response.code);

  // Second refinement
  response = await codexService.refineUI(
    response.code!,
    'Make the submit button green and add a loading state'
  );

  console.log('Refined UI v2:', response.code);

  // Final refinement
  response = await codexService.refineUI(
    response.code!,
    'Add a "forgot password" link and social login buttons'
  );

  console.log('Final UI:', response.code);
}

// ============================================================================
// Example 5: Custom Design System Integration
// ============================================================================

async function generateWithDesignSystem() {
  const codexService = createCodexService({
    CODEX_API_KEY: 'your-api-key',
    KV: {} as any,
    R2: {} as any,
  });

  const response = await codexService.generateUI(
    'Create a product card with image, title, description, price, and add to cart button',
    {
      framework: 'react',
      language: 'typescript',
      styling: 'tailwind',
      accessibility: 'aa',
      responsiveness: 'all',
      theme: {
        name: 'CorporateTheme',
        mode: 'light',
        primaryColor: '#3B82F6',
      },
    },
    {
      designSystem: {
        name: 'CorporateDS',
        version: '2.0.0',
        colors: {
          primary: '#3B82F6',
          secondary: '#6C757D',
          accent: '#EC4899',
          background: '#FFFFFF',
          foreground: '#1F2937',
        },
        typography: {
          fontFamily: 'Inter, system-ui, sans-serif',
          sizes: {
            xs: '0.75rem',
            sm: '0.875rem',
            md: '1rem',
            lg: '1.125rem',
            xl: '1.25rem',
            '2xl': '1.5rem',
            '3xl': '1.875rem',
          },
        },
        spacing: {
          xs: '0.25rem',
          sm: '0.5rem',
          md: '1rem',
          lg: '1.5rem',
          xl: '2rem',
          '2xl': '3rem',
        },
        components: [
          {
            name: 'Button',
            props: {
              variant: {
                type: 'enum',
                required: false,
                default: 'primary',
                description: 'Button style variant',
              },
              size: {
                type: 'enum',
                required: false,
                default: 'md',
                description: 'Button size',
              },
            },
            variants: ['primary', 'secondary', 'danger', 'ghost'],
          },
          {
            name: 'Card',
            props: {
              elevation: {
                type: 'number',
                required: false,
                default: 1,
                description: 'Card elevation level',
              },
            },
          },
        ],
      },
    }
  );

  console.log('Design system compliant UI:', response.code);
}

// ============================================================================
// Example 6: Real-time Preview Generation
// ============================================================================

async function generateWithRealtimePreview() {
  const codexService = createCodexService({
    CODEX_API_KEY: 'your-api-key',
    KV: {} as any,
    R2: {} as any,
  });

  const sessionId = 'session_123';

  // Simulate streaming updates
  const updates = [];

  for (let progress = 0; progress <= 100; progress += 10) {
    const update = await codexService.generatePreviewUpdate(
      sessionId,
      `<!-- Generating UI... ${progress}% -->`,
      progress
    );
    updates.push(update);

    // In real implementation, send this to frontend via WebSocket
    console.log(`Progress: ${progress}%`, update);
  }

  return updates;
}

// ============================================================================
// Example 7: Complete Game UI Generation
// ============================================================================

async function generateGameUISuite() {
  const codexService = createCodexService({
    CODEX_API_KEY: 'your-api-key',
    KV: {} as any,
    R2: {} as any,
  });

  // Generate main menu
  const mainMenu = await codexService.generateGodotUI(
    {
      type: 'menu',
      scenePath: 'res://ui/main_menu.tscn',
      rootNode: 'MainMenu',
      elements: [
        {
          type: 'VBoxContainer',
          name: 'MenuContainer',
          children: [
            {
              type: 'Button',
              name: 'PlayButton',
              properties: { text: 'Play' },
            },
            {
              type: 'Button',
              name: 'SettingsButton',
              properties: { text: 'Settings' },
            },
            {
              type: 'Button',
              name: 'QuitButton',
              properties: { text: 'Quit' },
            },
          ],
        },
      ],
      scripts: true,
    },
    'Create a main menu with play, settings, and quit buttons'
  );

  // Generate game HUD
  const gameHUD = await codexService.generateGodotUI(
    {
      type: 'hud',
      scenePath: 'res://ui/game_hud.tscn',
      rootNode: 'GameHUD',
      elements: [
        {
          type: 'ProgressBar',
          name: 'HealthBar',
          properties: { maxValue: 100, value: 100 },
        },
        {
          type: 'ProgressBar',
          name: 'ManaBar',
          properties: { maxValue: 50, value: 50 },
        },
        {
          type: 'Label',
          name: 'ScoreLabel',
          properties: { text: 'Score: 0' },
        },
        {
          type: 'Label',
          name: 'LevelLabel',
          properties: { text: 'Level: 1' },
        },
      ],
      scripts: true,
    },
    'Create a game HUD with health bar, mana bar, score, and level display'
  );

  // Generate pause menu
  const pauseMenu = await codexService.generateGodotUI(
    {
      type: 'dialog',
      scenePath: 'res://ui/pause_menu.tscn',
      rootNode: 'PauseMenu',
      elements: [
        {
          type: 'VBoxContainer',
          name: 'PauseContainer',
          children: [
            {
              type: 'Button',
              name: 'ResumeButton',
              properties: { text: 'Resume' },
            },
            {
              type: 'Button',
              name: 'RestartButton',
              properties: { text: 'Restart' },
            },
            {
              type: 'Button',
              name: 'QuitButton',
              properties: { text: 'Quit to Menu' },
            },
          ],
        },
      ],
      scripts: true,
    },
    'Create a pause menu with resume, restart, and quit options'
  );

  // Generate settings screen
  const settingsScreen = await codexService.generateGodotUI(
    {
      type: 'dialog',
      scenePath: 'res://ui/settings.tscn',
      rootNode: 'SettingsDialog',
      elements: [
        {
          type: 'VBoxContainer',
          name: 'SettingsContainer',
          children: [
            {
              type: 'HBoxContainer',
              name: 'VolumeContainer',
              children: [
                {
                  type: 'Label',
                  name: 'VolumeLabel',
                  properties: { text: 'Volume' },
                },
                {
                  type: 'HSlider',
                  name: 'VolumeSlider',
                  properties: { minValue: 0, maxValue: 100, value: 50 },
                },
              ],
            },
            {
              type: 'CheckBox',
              name: 'FullscreenCheckbox',
              properties: { text: 'Fullscreen' },
            },
            {
              type: 'Button',
              name: 'BackButton',
              properties: { text: 'Back' },
            },
          ],
        },
      ],
      scripts: true,
    },
    'Create a settings screen with volume slider, fullscreen checkbox, and back button'
  );

  return {
    mainMenu: mainMenu.files,
    gameHUD: gameHUD.files,
    pauseMenu: pauseMenu.files,
    settingsScreen: settingsScreen.files,
  };
}

// ============================================================================
// Example 8: HTML/CSS Game Interface
// ============================================================================

async function generateWebGameInterface() {
  const codexService = createCodexService({
    CODEX_API_KEY: 'your-api-key',
    KV: {} as any,
    R2: {} as any,
  });

  const response = await codexService.generateHTMLCSS(
    'Create a game interface with player stats panel on the left, inventory grid in the center, and action buttons on the right',
    {
      styling: 'tailwind',
      accessibility: 'aa',
      responsiveness: 'all',
    },
    {
      designSystem: {
        name: 'GameTheme',
        colors: {
          primary: '#8B5CF6',
          secondary: '#EC4899',
          background: '#1F2937',
          surface: '#374151',
        },
      },
    }
  );

  console.log('Web game interface:', response.files);
}

// ============================================================================
// Example 9: Vibe-Coding Integration
// ============================================================================

async function vibeCodingExample() {
  const codexService = createCodexService({
    CODEX_API_KEY: 'your-api-key',
    KV: {} as any,
    R2: {} as any,
  });

  // Simulate voice input during gameplay
  const voiceCommands = [
    {
      transcript: 'Add a health bar in the top left corner',
      intent: {
        action: 'create',
        target: 'health bar UI',
        specifications: {
          position: 'top-left',
        },
      },
      confidence: 0.95,
    },
    {
      transcript: 'Make it green when health is high and red when low',
      intent: {
        action: 'modify',
        target: 'health bar UI',
        specifications: {
          highHealthColor: 'green',
          lowHealthColor: 'red',
        },
      },
      confidence: 0.92,
    },
    {
      transcript: 'Add a score counter next to it',
      intent: {
        action: 'create',
        target: 'score counter',
        specifications: {
          position: 'next-to-health-bar',
        },
      },
      confidence: 0.98,
    },
  ];

  const results = [];

  for (const command of voiceCommands) {
    const response = await codexService.processVoiceCommand(command);
    results.push(response);

    console.log(`Generated: ${command.transcript}`);
    console.log(`Success: ${response.success}`);
  }

  return results;
}

// ============================================================================
// Run Examples
// ============================================================================

async function main() {
  console.log('=== Codex CLI Integration Examples ===\n');

  console.log('1. Basic UI Generation');
  await generateBasicUI();
  console.log('\n');

  console.log('2. Godot UI Scene Generation');
  await generateGodotUI();
  console.log('\n');

  console.log('3. Voice Command Processing');
  await processVoiceCommand();
  console.log('\n');

  console.log('4. UI Refinement Workflow');
  await refineUIWorkflow();
  console.log('\n');

  console.log('5. Custom Design System Integration');
  await generateWithDesignSystem();
  console.log('\n');

  console.log('6. Real-time Preview Generation');
  await generateWithRealtimePreview();
  console.log('\n');

  console.log('7. Complete Game UI Suite');
  await generateGameUISuite();
  console.log('\n');

  console.log('8. HTML/CSS Game Interface');
  await generateWebGameInterface();
  console.log('\n');

  console.log('9. Vibe-Coding Integration');
  await vibeCodingExample();
  console.log('\n');

  console.log('=== All Examples Complete ===');
}

// Export for use in other files
export {
  generateBasicUI,
  generateGodotUI,
  processVoiceCommand,
  refineUIWorkflow,
  generateWithDesignSystem,
  generateWithRealtimePreview,
  generateGameUISuite,
  generateWebGameInterface,
  vibeCodingExample,
};
