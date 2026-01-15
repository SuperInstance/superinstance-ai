/**
 * CodeGeeX Service - Game Development Examples
 *
 * This file demonstrates game system generation for various
 * game engines and scenarios.
 */

import {
  createCodeGeeXService,
  CodeGeeXModel,
  CodeLanguage,
  CodeQuality,
  GameSystemType,
  type CodeGeeXConfig,
} from '@superinstance/codegeex-service';
import { GameAutomation } from '@superinstance/codegeex-service';

// ============================================================================
// Configuration
// ============================================================================

const config: CodeGeeXConfig = {
  apiKey: process.env.CODEGEEX_API_KEY || 'your-api-key-here',
  apiEndpoint: 'https://open.bigmodel.cn/api/paas/v4/chat/completions',
  defaultModel: CodeGeeXModel.CODEGEEX_4_ALL_9B,
  maxRetries: 3,
  timeout: 60000,
  cacheEnabled: true,
  cacheTTL: 3600000,
  maxConcurrency: 10,
};

const service = createCodeGeeXService(config);
const gameAutomation = new GameAutomation(service);

// ============================================================================
// Example 1: Generate Inventory System (Godot)
// ============================================================================

async function generateGodotInventory() {
  console.log('Example 1: Generating inventory system for Godot...');

  const inventory = await gameAutomation.generateInventorySystem({
    gameEngine: 'godot',
    language: CodeLanguage.GDSCRIPT,
    maxItems: 20,
    stackingEnabled: true,
    craftingSystem: true,
    quality: CodeQuality.PRODUCTION,
  });

  if (inventory.success) {
    console.log('Generated inventory system files:');
    for (const file of inventory.system.files) {
      console.log(`  - ${file.path}`);
    }
    console.log('\nMain file:');
    console.log(inventory.system.files.find(f => f.path === inventory.system.mainFile)?.content);
  }
}

// ============================================================================
// Example 2: Generate Dialogue System (Unity)
// ============================================================================

async function generateUnityDialogue() {
  console.log('Example 2: Generating dialogue system for Unity...');

  const dialogue = await gameAutomation.generateDialogueSystem({
    gameEngine: 'unity',
    language: CodeLanguage.CSHARP,
    branchingDialogues: true,
    voiceoverSupport: true,
    localization: true,
    quality: CodeQuality.PRODUCTION,
  });

  if (dialogue.success) {
    console.log('Generated dialogue system files:');
    for (const file of dialogue.system.files) {
      console.log(`  - ${file.path}`);
    }
    console.log('\nIntegration instructions:');
    console.log(dialogue.system.integrationInstructions);
  }
}

// ============================================================================
// Example 3: Generate Combat System (Unreal)
// ============================================================================

async function generateUnrealCombat() {
  console.log('Example 3: Generating combat system for Unreal...');

  const combat = await gameAutomation.generateCombatSystem({
    gameEngine: 'unreal',
    language: CodeLanguage.CPP,
    combatType: 'real_time',
    complexity: 'complex',
    quality: CodeQuality.ENTERPRISE,
  });

  if (combat.success) {
    console.log('Generated combat system:');
    console.log('Complexity:', combat.metadata.complexity);
    console.log('Estimated lines:', combat.metadata.estimatedLines);
    console.log('\nMain features:');
    for (const feature of combat.metadata.requiredFeatures) {
      console.log(`  - ${feature}`);
    }
  }
}

// ============================================================================
// Example 4: Generate Quest System
// ============================================================================

async function generateQuestSystem() {
  console.log('Example 4: Generating quest system...');

  const quest = await gameAutomation.generateQuestSystem({
    gameEngine: 'godot',
    language: CodeLanguage.GDSCRIPT,
    questTypes: ['main', 'side', 'daily', 'weekly'],
    achievementIntegration: true,
    quality: CodeQuality.PRODUCTION,
  });

  if (quest.success) {
    console.log('Generated quest system with', quest.system.files.length, 'files');
    console.log('Dependencies:', quest.system.dependencies);
  }
}

// ============================================================================
// Example 5: Generate AI Behavior System
// ============================================================================

async function generateAISystem() {
  console.log('Example 5: Generating AI behavior system...');

  const ai = await gameAutomation.generateAISystem({
    gameEngine: 'unity',
    language: CodeLanguage.CSHARP,
    aiType: 'behavior_tree',
    complexity: 'complex',
    quality: CodeQuality.PRODUCTION,
  });

  if (ai.success) {
    console.log('Generated AI system with behavior tree architecture');
    console.log('Files:', ai.system.files.length);
  }
}

// ============================================================================
// Example 6: Generate Complete Game
// ============================================================================

async function generateCompleteGame() {
  console.log('Example 6: Generating complete RPG game...');

  const game = await gameAutomation.generateCompleteGame({
    name: 'DragonQuest',
    description: 'An epic fantasy RPG with dragon companions',
    genre: 'RPG',
    gameEngine: 'godot',
    language: CodeLanguage.GDSCRIPT,
    systems: [
      GameSystemType.INVENTORY,
      GameSystemType.DIALOGUE,
      GameSystemType.QUEST,
      GameSystemType.COMBAT,
      GameSystemType.SAVE_SYSTEM,
      GameSystemType.ACHIEVEMENT,
      GameSystemType.PROGRESSION,
      GameSystemType.AI_BEHAVIOR,
    ],
    quality: CodeQuality.PRODUCTION,
  });

  if (game.success) {
    console.log('Generated complete game with', game.files.length, 'files');
    console.log('\nSystems generated:');
    for (const [systemType, response] of game.systems.entries()) {
      console.log(`  - ${systemType}: ${response.system.files.length} files`);
    }
    console.log('\nIntegration guide:');
    console.log(game.integrationGuide);
  }
}

// ============================================================================
// Example 7: Generate Multiplayer System
// ============================================================================

async function generateMultiplayerSystem() {
  console.log('Example 7: Generating multiplayer system...');

  const multiplayer = await gameAutomation.generateMultiplayerSystem({
    gameEngine: 'unity',
    language: CodeLanguage.CSHARP,
    networkType: 'client_server',
    maxPlayers: 32,
    quality: CodeQuality.ENTERPRISE,
  });

  if (multiplayer.success) {
    console.log('Generated multiplayer system for 32 players');
    console.log('Features:', multiplayer.metadata.requiredFeatures);
  }
}

// ============================================================================
// Example 8: Generate Save System
// ============================================================================

async function generateSaveSystem() {
  console.log('Example 8: Generating save system...');

  const saveSystem = await gameAutomation.generateSaveSystem({
    gameEngine: 'godot',
    language: CodeLanguage.GDSCRIPT,
    saveSlots: 5,
    autoSave: true,
    cloudSync: true,
    quality: CodeQuality.PRODUCTION,
  });

  if (saveSystem.success) {
    console.log('Generated save system with cloud sync');
    console.log('Files:', saveSystem.system.files.length);
  }
}

// ============================================================================
// Example 9: Generate Progression System
// ============================================================================

async function generateProgressionSystem() {
  console.log('Example 9: Generating progression system...');

  const progression = await gameAutomation.generateProgressionSystem({
    gameEngine: 'unity',
    language: CodeLanguage.CSHARP,
    progressionType: 'skill_tree',
    quality: CodeQuality.PRODUCTION,
  });

  if (progression.success) {
    console.log('Generated skill tree progression system');
    console.log('Complexity:', progression.metadata.complexity);
  }
}

// ============================================================================
// Example 10: Generate Achievement System
// ============================================================================

async function generateAchievementSystem() {
  console.log('Example 10: Generating achievement system...');

  const achievements = await gameAutomation.generateAchievementSystem({
    gameEngine: 'unreal',
    language: CodeLanguage.CPP,
    platformIntegration: 'steam',
    achievementCount: 50,
    quality: CodeQuality.ENTERPRISE,
  });

  if (achievements.success) {
    console.log('Generated achievement system with Steam integration');
    console.log('Achievements:', achievements.metadata.systemType);
  }
}

// ============================================================================
// Run Examples
// ============================================================================

async function main() {
  console.log('CodeGeeX Service - Game Development Examples\n');
  console.log('===========================================\n');

  try {
    await generateGodotInventory();
    console.log('\n' + '='.repeat(60) + '\n');

    await generateUnityDialogue();
    console.log('\n' + '='.repeat(60) + '\n');

    await generateUnrealCombat();
    console.log('\n' + '='.repeat(60) + '\n');

    await generateQuestSystem();
    console.log('\n' + '='.repeat(60) + '\n');

    await generateAISystem();
    console.log('\n' + '='.repeat(60) + '\n');

    await generateMultiplayerSystem();
    console.log('\n' + '='.repeat(60) + '\n');

    await generateSaveSystem();
    console.log('\n' + '='.repeat(60) + '\n');

    await generateProgressionSystem();
    console.log('\n' + '='.repeat(60) + '\n');

    await generateAchievementSystem();
    console.log('\n' + '='.repeat(60) + '\n');

    await generateCompleteGame();

    // Print service metrics
    console.log('\n' + '='.repeat(60));
    console.log('\nService Metrics:');
    console.log(JSON.stringify(service.getMetrics(), null, 2));

  } catch (error) {
    console.error('Error running examples:', error);
  }
}

// Run if executed directly
if (require.main === module) {
  main();
}

// Export for use in other modules
export {
  generateGodotInventory,
  generateUnityDialogue,
  generateUnrealCombat,
  generateQuestSystem,
  generateAISystem,
  generateCompleteGame,
  generateMultiplayerSystem,
  generateSaveSystem,
  generateProgressionSystem,
  generateAchievementSystem,
};
