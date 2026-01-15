# CodeGeeX Automation - Complete Examples

This document provides complete, runnable examples for all automation features.

## Table of Contents

1. [Quick Start Example](#quick-start-example)
2. [Game System Examples](#game-system-examples)
3. [AI Behavior Examples](#ai-behavior-examples)
4. [Multiplayer Examples](#multiplayer-examples)
5. [Workflow Examples](#workflow-examples)
6. [Integration Examples](#integration-examples)

---

## Quick Start Example

### Generate Complete Game Setup

```typescript
import { quickStart } from '@superinstance/automation';

async function main() {
  console.log('🚀 Starting SuperInstance.AI Automation...\n');

  // Generate essential game systems
  const setup = await quickStart({
    gameEngine: 'godot',
    language: 'gdscript',
  });

  console.log('✅ Generated Systems:');
  setup.systems.forEach(system => {
    console.log(`  - ${system.systemType}`);
    console.log(`    Files: ${system.files.length}`);
    console.log(`    Build Time: ${system.estimatedBuildTime}ms`);
  });

  console.log('\n✅ Generated AI Behaviors:');
  setup.ai.forEach(behavior => {
    console.log(`  - ${behavior.behaviorType}`);
    console.log(`    Files: ${behavior.files.length}`);
  });

  console.log('\n✅ Complete!');
}

main().catch(console.error);
```

**Output:**
```
🚀 Starting SuperInstance.AI Automation...

✅ Generated Systems:
  - inventory
    Files: 4
    Build Time: 30000ms
  - dialogue
    Files: 3
    Build Time: 45000ms
  - quest
    Files: 2
    Build Time: 40000ms
  - save_load
    Files: 1
    Build Time: 20000ms

✅ Generated AI Behaviors:
  - behavior_tree
    Files: 4

✅ Complete!
```

---

## Game System Examples

### Example 1: Complete RPG Inventory

```typescript
import { createGameSystemGenerator } from '@superinstance/automation';

async function generateRPGInventory() {
  const generator = createGameSystemGenerator();

  const config = {
    systemType: 'inventory' as const,
    gameEngine: 'godot' as const,
    language: 'gdscript' as const,
    features: [
      'item_slots',           // 24-slot grid
      'stacking',             // Stackable items
      'drag_drop',            // Drag and drop UI
      'auto_sort',            // Auto-sort button
      'categories',           // Weapon, Armor, etc.
      'rarity_system',        // Common to Legendary
      'gold_tracking',        // Currency management
      'equipment_slots',      // Separate equip slots
    ],
    multiplayer: true,        // Sync across network
    persistence: true,        // Save to disk
  };

  const system = await generator.generateSystem(config);

  // Display generated files
  console.log('📦 Generated Files:\n');
  system.files.forEach(file => {
    console.log(`${file.type}: ${file.path}`);
    console.log(`  ${file.description}`);
    console.log(`  ${file.content.length} bytes\n`);
  });

  // Display integration guide
  console.log('📖 Integration Guide:\n');
  console.log(system.integrationGuide);

  // Save files
  const fs = require('fs');
  const path = require('path');

  system.files.forEach(file => {
    const fullPath = path.join('generated', file.path);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, file.content);
    console.log(`💾 Saved: ${fullPath}`);
  });

  return system;
}

// Run it
generateRPGInventory().then(system => {
  console.log(`\n✅ Generated ${system.files.length} files`);
  console.log(`⏱️  Estimated build time: ${system.estimatedBuildTime}ms`);
});
```

### Example 2: Dialogue System with Branches

```typescript
async function generateDialogueSystem() {
  const generator = createGameSystemGenerator();

  const system = await generator.generateSystem({
    systemType: 'dialogue',
    gameEngine: 'godot',
    language: 'gdscript',
    features: [
      'branching_conversations',
      'character_portraits',
      'voiceover_support',
      'conditions',
      'variables',
    ],
    multiplayer: false,
    persistence: true,
  });

  console.log('🗨️  Dialogue System Generated:');
  system.files.forEach(file => {
    console.log(`  - ${file.path}`);
  });

  return system;
}
```

### Example 3: Quest Tracking System

```typescript
async function generateQuestSystem() {
  const generator = createGameSystemGenerator();

  const system = await generator.generateSystem({
    systemType: 'quest',
    gameEngine: 'godot',
    language: 'gdscript',
    features: [
      'quest_objectives',
      'progress_tracking',
      'rewards',
      'prerequisites',
      'quest_chains',
      'optional_objectives',
    ],
    multiplayer: true,
    persistence: true,
  });

  console.log('📜 Quest System Generated:');
  system.files.forEach(file => {
    console.log(`  - ${file.path}`);
  });

  return system;
}
```

---

## AI Behavior Examples

### Example 1: Guard Enemy AI

```typescript
import { createAIBehaviorGenerator } from '@superinstance/automation';

async function generateGuardAI() {
  const generator = createAIBehaviorGenerator();

  const config = {
    description: `
      Guard enemy with the following behavior:
      - Patrols along a predefined route when idle
      - Investigates suspicious noises
      - Chases player when spotted
      - Attacks with sword when in range
      - Raises alarm to alert other guards
      - Retreats to heal when health below 20%
      - Returns to patrol when threat is gone
    `,
    behaviorType: 'behavior_tree' as const,
    gameEngine: 'godot' as const,
    complexity: 'medium' as const,
    features: ['patrol', 'search', 'chase', 'attack', 'flee'],
    multiplayer: false,
  };

  const behavior = await generator.generateFromDescription(config);

  // Display behavior tree structure
  console.log('🌳 Behavior Tree Structure:\n');
  const nodes = behavior.nodes as any[];

  function printTree(node: any, indent: string = '') {
    console.log(`${indent}${node.id}: ${node.type} - ${node.name}`);
    if (node.children) {
      node.children.forEach((child: any) => {
        printTree(child, indent + '  ');
      });
    }
  }

  nodes[0] && printTree(nodes[0]);

  // Display explanation
  console.log('\n📖 Behavior Explanation:\n');
  console.log(behavior.explanation);

  // Save files
  const fs = require('fs');
  const path = require('path');

  behavior.files.forEach(file => {
    const fullPath = path.join('generated', file.path);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, file.content);
    console.log(`💾 Saved: ${fullPath}`);
  });

  return behavior;
}

// Run it
generateGuardAI().then(behavior => {
  console.log(`\n✅ Generated ${behavior.files.length} files`);
});
```

**Output:**
```
🌳 Behavior Tree Structure:

root: selector - AI Root
  attack_sequence: sequence - Attack Behavior
    can_attack: condition - Can Attack?
    attack_action: action - Attack Target
  chase_sequence: sequence - Chase Behavior
    can_see_target: condition - Can See Target?
    chase_action: action - Chase Target
  patrol_sequence: sequence - Patrol Behavior
    has_patrol_route: condition - Has Patrol Route?
    patrol_action: action - Follow Patrol Route
  flee_action: action - Flee

📖 Behavior Explanation:
...
```

### Example 2: Boss AI with Phases

```typescript
async function generateBossAI() {
  const generator = createAIBehaviorGenerator();

  const behavior = await generator.generateFromDescription({
    description: `
      Boss with 3 phases:
      Phase 1: Melee attacks, throws rocks at player
      Phase 2: Adds ranged attacks, summons minions every 30 seconds
      Phase 3: Enraged mode, faster attacks, area damage attacks

      Switch to Phase 2 at 66% health
      Switch to Phase 3 at 33% health
      Heal to full if player leaves arena for more than 10 seconds

      Idle: Roam around arena
      Aggro: Chase player and attack
      Enraged: Use special attacks
    `,
    behaviorType: 'state_machine',
    gameEngine: 'godot',
    complexity: 'complex',
    features: ['combat', 'phases', 'summon', 'heal'],
  });

  console.log('👹 Boss AI Generated:');
  console.log(`  Type: ${behavior.behaviorType}`);
  console.log(`  Files: ${behavior.files.length}`);

  return behavior;
}
```

### Example 3: Utility AI for Companion

```typescript
async function generateCompanionAI() {
  const generator = createAIBehaviorGenerator();

  const behavior = await generator.generateFromDescription({
    description: `
      AI companion that:
      - Follows player when nearby
      - Attacks enemies when player is in combat
      - Heals player when health is low
      - Loots items when combat ends
      - Warns of dangers ahead
      - Interacts with objects based on utility scores
    `,
    behaviorType: 'utility_ai',
    gameEngine: 'godot',
    complexity: 'medium',
    features: ['follow', 'combat', 'heal', 'loot'],
  });

  console.log('🤖 Companion AI Generated');
  return behavior;
}
```

---

## Multiplayer Examples

### Example 1: FPS Multiplayer Setup

```typescript
import { createMultiplayerGenerator } from '@superinstance/automation';

async function generateFPSMultiplayer() {
  const generator = createMultiplayerGenerator();

  const config = {
    gameType: 'fps' as const,
    maxPlayers: 32,
    networkTopology: 'dedicated_server' as const,
    gameEngine: 'godot' as const,
    features: [
      'rollback_netcode',      // Fair gameplay
      'input_prediction',      // Responsive controls
      'state_sync',           // Sync game state
      'interpolation',        // Smooth movement
      'matchmaking',          // Find matches
      'lobby_system',         // Pre-game lobbies
      'voice_chat',           // Team communication
      'anti_cheat',           // Prevent cheating
      'server_authoritative', // Server validation
    ],
    regionSupport: ['us-east', 'us-west', 'eu-west', 'asia-east'],
    tickRate: 60,
  };

  const system = await generator.generateMultiplayerSystem(config);

  // Display networking diagram
  console.log('🌐 Network Topology:\n');
  console.log(system.networkingDiagram);

  // Display setup instructions
  console.log('\n📋 Setup Instructions:\n');
  console.log(system.setupInstructions);

  // Save files
  const fs = require('fs');
  const path = require('path');

  system.files.forEach(file => {
    const fullPath = path.join('generated', file.path);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, file.content);
    console.log(`💾 Saved: ${fullPath}`);
  });

  return system;
}

// Run it
generateFPSMultiplayer().then(system => {
  console.log(`\n✅ Generated ${system.files.length} files`);
});
```

**Output:**
```
🌐 Network Topology:

┌─────────────────────────────────────────────────────────────┐
│                     NETWORK TOPOLOGY                         │
└─────────────────────────────────────────────────────────────┘

┌─────────────┐         ┌─────────────┐         ┌─────────────┐
│   Client 1  │◄───────►│   Server    │◄───────►│   Client 2  │
│             │         │ (Authoritative)         │             │
└─────────────┘         └─────────────┘         └─────────────┘
        ▲                       ▲                       ▲
        │                       │                       │
        └───────────────────────┴───────────────────────┘
                    All communication goes through server
```

### Example 2: Cooperative Game

```typescript
async function generateCoopMultiplayer() {
  const generator = createMultiplayerGenerator();

  const system = await generator.generateMultiplayerSystem({
    gameType: 'cooperative',
    maxPlayers: 4,
    networkTopology: 'peer_to_peer',
    gameEngine: 'godot',
    features: [
      'state_sync',
      'input_prediction',
      'lobby_system',
      'voice_chat',
    ],
    regionSupport: ['us-east'],
    tickRate: 30,
  });

  console.log('🤝 Co-op Multiplayer Generated');
  return system;
}
```

### Example 3: Battle Royale

```typescript
async function generateBattleRoyale() {
  const generator = createMultiplayerGenerator();

  const system = await generator.generateMultiplayerSystem({
    gameType: 'battle_royale',
    maxPlayers: 100,
    networkTopology: 'dedicated_server',
    gameEngine: 'godot',
    features: [
      'rollback_netcode',
      'input_prediction',
      'state_sync',
      'interpolation',
      'matchmaking',
      'anti_cheat',
      'server_authoritative',
    ],
    regionSupport: ['us-east', 'us-west', 'eu-west', 'asia-east', 'sa-east'],
    tickRate: 60,
  });

  console.log('🏆 Battle Royale Multiplayer Generated');
  return system;
}
```

---

## Workflow Examples

### Example 1: Generate Code from Specification

```typescript
import { createWorkflowAutomationEngine } from '@superinstance/automation';

async function generateCodeWorkflow() {
  const engine = createWorkflowAutomationEngine();

  // Get code generation workflow
  const workflow = engine.getWorkflow('code_generation_pipeline');

  if (!workflow) {
    throw new Error('Workflow not found');
  }

  console.log('🔄 Workflow:', workflow.name);
  console.log('📝 Description:', workflow.description);
  console.log('⏱️  Duration:', workflow.metadata?.estimatedDurationMs, 'ms');

  // Display nodes
  console.log('\n🌳 Workflow Nodes:\n');
  workflow.nodes.forEach(node => {
    console.log(`${node.id}: ${node.type} - ${node.name}`);
    if (node.next) {
      const next = Array.isArray(node.next) ? node.next.map(n => n.to).join(', ') : node.next.to;
      console.log(`  → ${next}`);
    }
  });

  return workflow;
}

// Run it
generateCodeWorkflow().then(workflow => {
  console.log(`\n✅ Workflow has ${workflow.nodes.length} nodes`);
});
```

### Example 2: Batch Refactoring

```typescript
async function runBatchRefactor() {
  const engine = createWorkflowAutomationEngine();

  const workflow = engine.getWorkflow('batch_refactor');

  if (!workflow) {
    throw new Error('Workflow not found');
  }

  console.log('🔧 Batch Refactoring Workflow');
  console.log('Nodes:', workflow.nodes.length);

  // Simulate execution
  console.log('\n⚙️  Executing workflow...\n');

  const steps = [
    'Scan files',
    'Analyze refactoring',
    'Apply refactoring (parallel)',
    '  - Rename variables',
    '  - Extract methods',
    '  - Optimize imports',
    'Validate changes',
    'Complete',
  ];

  for (const step of steps) {
    console.log(`✓ ${step}`);
    await new Promise(resolve => setTimeout(resolve, 500));
  }

  console.log('\n✅ Refactoring complete!');

  return workflow;
}
```

### Example 3: Test Generation

```typescript
async function generateTests() {
  const engine = createWorkflowAutomationEngine();

  const workflow = engine.getWorkflow('test_generator');

  if (!workflow) {
    throw new Error('Workflow not found');
  }

  console.log('🧪 Test Generation Workflow');
  console.log('Nodes:', workflow.nodes.length);

  // Display workflow
  workflow.nodes.forEach(node => {
    console.log(`  ${node.type}: ${node.name}`);
  });

  return workflow;
}
```

---

## Integration Examples

### Example 1: Complete Game Pipeline

```typescript
import {
  createGameSystemGenerator,
  createAIBehaviorGenerator,
  createMultiplayerGenerator,
} from '@superinstance/automation';

async function createCompleteGame() {
  console.log('🎮 Creating Complete Game...\n');

  // 1. Generate game systems
  console.log('📦 Generating Game Systems...');
  const systemGen = createGameSystemGenerator();

  const inventory = await systemGen.generateSystem({
    systemType: 'inventory',
    gameEngine: 'godot',
    language: 'gdscript',
    features: ['stacking', 'categories'],
    multiplayer: true,
    persistence: true,
  });

  const dialogue = await systemGen.generateSystem({
    systemType: 'dialogue',
    gameEngine: 'godot',
    language: 'gdscript',
    features: ['branching'],
    multiplayer: false,
    persistence: true,
  });

  console.log(`✅ Generated ${2} systems\n`);

  // 2. Generate AI behaviors
  console.log('🤖 Generating AI Behaviors...');
  const behaviorGen = createAIBehaviorGenerator();

  const enemyAI = await behaviorGen.generateFromDescription({
    description: 'Enemy patrols and chases player',
    behaviorType: 'behavior_tree',
    gameEngine: 'godot',
    complexity: 'simple',
    features: ['patrol', 'chase'],
  });

  console.log(`✅ Generated AI behavior\n`);

  // 3. Generate multiplayer
  console.log('🌐 Generating Multiplayer...');
  const multiplayerGen = createMultiplayerGenerator();

  const multiplayer = await multiplayerGen.generateMultiplayerSystem({
    gameType: 'cooperative',
    maxPlayers: 4,
    networkTopology: 'peer_to_peer',
    gameEngine: 'godot',
    features: ['state_sync', 'input_prediction'],
    regionSupport: ['us-east'],
    tickRate: 30,
  });

  console.log(`✅ Generated multiplayer system\n`);

  // 4. Save all files
  console.log('💾 Saving Files...');
  const fs = require('fs');
  const path = require('path');

  let totalFiles = 0;

  const saveFiles = (files: any[]) => {
    files.forEach(file => {
      const fullPath = path.join('generated/game', file.path);
      fs.mkdirSync(path.dirname(fullPath), { recursive: true });
      fs.writeFileSync(fullPath, file.content);
      totalFiles++;
    });
  };

  saveFiles(inventory.files);
  saveFiles(dialogue.files);
  saveFiles(enemyAI.files);
  saveFiles(multiplayer.files);

  console.log(`✅ Saved ${totalFiles} files\n`);

  console.log('🎉 Complete Game Generated!');
  console.log(`  Systems: 2`);
  console.log(`  AI Behaviors: 1`);
  console.log(`  Multiplayer: Yes`);
  console.log(`  Total Files: ${totalFiles}`);
}

// Run it
createCompleteGame().catch(console.error);
```

### Example 2: Language-Independent Generation

```typescript
async function generateForMultipleEngines() {
  const systemGen = createGameSystemGenerator();

  const engines = [
    { engine: 'godot' as const, language: 'gdscript' as const },
    { engine: 'unity' as const, language: 'csharp' as const },
    { engine: 'unreal' as const, language: 'cpp' as const },
  ];

  for (const { engine, language } of engines) {
    console.log(`\n🎯 Generating for ${engine} (${language})...`);

    const system = await systemGen.generateSystem({
      systemType: 'inventory',
      gameEngine: engine,
      language: language,
      features: ['stacking'],
    });

    console.log(`✅ Generated ${system.files.length} files for ${engine}`);
  }
}
```

### Example 3: Custom Workflow

```typescript
async function createCustomWorkflow() {
  const engine = createWorkflowAutomationEngine();

  // Create custom workflow
  const customWorkflow = engine.createCustomWorkflow(
    'code_generation_pipeline',
    {
      nodes: [
        {
          id: 'custom_step',
          type: 'agent',
          name: 'Custom Processing Step',
          agentType: 'captain',
          decisionSource: 'brain',
          config: {
            task: 'Apply custom processing',
            custom_rules: ['rule1', 'rule2'],
          },
          next: 'complete',
        },
        {
          id: 'complete',
          type: 'outcome',
          name: 'Complete',
          config: { success: true },
        },
      ],
    }
  );

  if (customWorkflow) {
    console.log('✅ Custom workflow created');
    console.log(`  Nodes: ${customWorkflow.nodes.length}`);
  }

  return customWorkflow;
}
```

---

## Advanced Examples

### Example 1: Batch System Generation

```typescript
async function generateMultipleSystems() {
  const generator = createGameSystemGenerator();

  const systems = await Promise.all([
    generator.generateSystem({
      systemType: 'inventory',
      gameEngine: 'godot',
      language: 'gdscript',
      features: ['stacking'],
    }),
    generator.generateSystem({
      systemType: 'dialogue',
      gameEngine: 'godot',
      language: 'gdscript',
      features: ['branching'],
    }),
    generator.generateSystem({
      systemType: 'quest',
      gameEngine: 'godot',
      language: 'gdscript',
      features: ['objectives'],
    }),
    generator.generateSystem({
      systemType: 'save_load',
      gameEngine: 'godot',
      language: 'gdscript',
      features: ['multiple_slots'],
    }),
  ]);

  console.log(`✅ Generated ${systems.length} systems in batch`);

  return systems;
}
```

### Example 2: Conditional Feature Selection

```typescript
async function generateWithConditionalFeatures() {
  const generator = createGameSystemGenerator();

  const needsMultiplayer = true;
  const needsPersistence = true;

  const features = ['stacking', 'categories'];

  if (needsMultiplayer) {
    features.push('multiplayer_sync');
  }

  if (needsPersistence) {
    features.push('auto_save');
  }

  const system = await generator.generateSystem({
    systemType: 'inventory',
    gameEngine: 'godot',
    language: 'gdscript',
    features,
    multiplayer: needsMultiplayer,
    persistence: needsPersistence,
  });

  console.log('✅ Generated with conditional features');
  return system;
}
```

### Example 3: Progressive Enhancement

```typescript
async function progressiveGeneration() {
  const generator = createGameSystemGenerator();

  // Start with basic system
  console.log('🔰 Generating basic system...');
  let system = await generator.generateSystem({
    systemType: 'inventory',
    gameEngine: 'godot',
    language: 'gdscript',
    features: ['basic_slots'],
  });

  console.log('✅ Basic system generated');

  // Add features progressively
  console.log('⬆️  Adding stacking...');
  system = await generator.generateSystem({
    systemType: 'inventory',
    gameEngine: 'godot',
    language: 'gdscript',
    features: ['basic_slots', 'stacking'],
  });

  console.log('⬆️  Adding categories...');
  system = await generator.generateSystem({
    systemType: 'inventory',
    gameEngine: 'godot',
    language: 'gdscript',
    features: ['basic_slots', 'stacking', 'categories'],
  });

  console.log('⬆️  Adding multiplayer...');
  system = await generator.generateSystem({
    systemType: 'inventory',
    gameEngine: 'godot',
    language: 'gdscript',
    features: ['basic_slots', 'stacking', 'categories'],
    multiplayer: true,
  });

  console.log('✅ Fully enhanced system generated');
  return system;
}
```

---

## Error Handling Examples

### Example 1: Validation

```typescript
async function generateWithValidation() {
  const generator = createGameSystemGenerator();

  try {
    const system = await generator.generateSystem({
      systemType: 'inventory',
      gameEngine: 'godot',
      language: 'gdscript',
      features: [],
    });

    // Validate generated files
    system.files.forEach(file => {
      if (!file.content || file.content.length === 0) {
        throw new Error(`Empty file: ${file.path}`);
      }
    });

    console.log('✅ All files validated');
    return system;

  } catch (error) {
    console.error('❌ Generation failed:', error);
    throw error;
  }
}
```

### Example 2: Retry Logic

```typescript
async function generateWithRetry(maxRetries = 3) {
  const generator = createGameSystemGenerator();

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      console.log(`🔄 Attempt ${attempt}/${maxRetries}...`);

      const system = await generator.generateSystem({
        systemType: 'inventory',
        gameEngine: 'godot',
        language: 'gdscript',
        features: ['stacking'],
      });

      console.log('✅ Success!');
      return system;

    } catch (error) {
      console.error(`❌ Attempt ${attempt} failed:`, error);

      if (attempt === maxRetries) {
        throw error;
      }

      // Wait before retry
      await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
    }
  }
}
```

---

## Performance Examples

### Example 1: Parallel Generation

```typescript
async function parallelGeneration() {
  console.time('⚡ Parallel Generation');

  const results = await Promise.all([
    createGameSystemGenerator().then(gen =>
      gen.generateSystem({
        systemType: 'inventory',
        gameEngine: 'godot',
        language: 'gdscript',
        features: ['stacking'],
      })
    ),
    createGameSystemGenerator().then(gen =>
      gen.generateSystem({
        systemType: 'dialogue',
        gameEngine: 'godot',
        language: 'gdscript',
        features: ['branching'],
      })
    ),
    createGameSystemGenerator().then(gen =>
      gen.generateSystem({
        systemType: 'quest',
        gameEngine: 'godot',
        language: 'gdscript',
        features: ['objectives'],
      })
    ),
  ]);

  console.timeEnd('⚡ Parallel Generation');
  console.log(`✅ Generated ${results.length} systems`);

  return results;
}
```

### Example 2: Streaming File Output

```typescript
async function streamGeneratedFiles() {
  const generator = createGameSystemGenerator();

  const system = await generator.generateSystem({
    systemType: 'inventory',
    gameEngine: 'godot',
    language: 'gdscript',
    features: ['stacking'],
  });

  console.log(`📦 Generating ${system.files.length} files...\n`);

  for (const file of system.files) {
    console.log(`  📄 ${file.path} (${file.content.length} bytes)`);

    // Save immediately
    const fs = require('fs');
    const path = require('path');
    const fullPath = path.join('generated', file.path);

    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, file.content);

    console.log(`    ✅ Saved`);
  }

  console.log('\n✅ All files saved');

  return system;
}
```

---

## Summary

These examples demonstrate:

✅ **Quick Start** - Generate complete game setup in one call
✅ **Game Systems** - Inventory, dialogue, quest, etc.
✅ **AI Behaviors** - Natural language to AI systems
✅ **Multiplayer** - Complete networking solutions
✅ **Workflows** - Automated development tasks
✅ **Integration** - Combine multiple generators
✅ **Advanced** - Batch, conditional, progressive features
✅ **Error Handling** - Validation and retry logic
✅ **Performance** - Parallel generation and streaming

All examples are runnable and can be adapted for your specific needs.

---

**For more information, see:**
- [Integration Guide](./INTEGRATION_GUIDE.md)
- [README](./README.md)
- [Main Documentation](../)
