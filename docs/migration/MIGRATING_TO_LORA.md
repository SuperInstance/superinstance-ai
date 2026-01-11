# Migrating to LoRA Training for Agent Evolution

**Version:** 1.0.0
**Last Updated:** 2026-01-11
**Target Audience:** AI engineers, Backend developers, ML engineers

## Overview

This guide helps you migrate from static agent prompts to **LoRA (Low-Rank Adaptation)** training for agent evolution. LoRA enables agents to learn and adapt from experience, implementing the "Dog = LoRA Adapter" pattern from the biological agent mapping.

### Why LoRA for Agent Evolution?

- **Continuous Learning**: Agents improve from interactions
- **Cost Effective**: Fine-tuning vs full model training
- **Small Adapters**: 1-100MB per agent vs full model
- **Hot Swapping**: Zero-downtime adapter updates
- **A/B Testing**: Compare adapter performance
- **Personalization**: Unique behavior per character

### What's Changing

| Before | After |
|--------|-------|
| Static system prompts | LoRA-fine-tuned adapters |
| Fixed personality | Evolving from interactions |
| Single model per agent | Multiple adapter versions |
| Manual prompt updates | Automatic training triggers |
| No learning from users | Experience-based adaptation |

---

## Before/After: Code Examples

### Example 1: Agent Initialization

**Before (Static Prompt):**

```typescript
// Old: Static character configuration
interface Character {
  id: string;
  name: string;
  systemPrompt: string;
  personality: string[];
  knowledge: string[];
}

const tutorCharacter: Character = {
  id: 'tutor-001',
  name: 'Professor Quantum',
  systemPrompt: `You are Professor Quantum, an enthusiastic physics tutor.
You explain complex concepts with simple analogies.
You encourage students and celebrate their progress.`,
  personality: ['enthusiastic', 'patient', 'encouraging'],
  knowledge: ['physics', 'mathematics', 'scientific-method']
};

// Agent always behaves the same
async function chatWithTutor(message: string): Promise<string> {
  const response = await openai.chat.completions.create({
    model: 'gpt-4',
    messages: [
      { role: 'system', content: tutorCharacter.systemPrompt },
      { role: 'user', content: message }
    ]
  });
  return response.choices[0].message.content;
}
```

**After (LoRA-Augmented):**

```typescript
// New: Character with LoRA adapter support
interface Character {
  id: string;
  name: string;
  baseModel: string;  // e.g., 'meta-llama/Llama-3.1-8B'
  systemPrompt: string;
  loraAdapter?: {
    id: string;
    version: number;
    maturityLevel: number;  // 1-5
    trainedAt: number;
  };
  personality: string[];
  knowledge: string[];
  interactionCount: number;
  maturityThreshold: number;  // Interactions before training
}

const tutorCharacter: Character = {
  id: 'tutor-001',
  name: 'Professor Quantum',
  baseModel: 'meta-llama/Llama-3.1-8B',
  systemPrompt: `You are Professor Quantum, an enthusiastic physics tutor.`,
  // LoRA adapter after training
  loraAdapter: {
    id: 'lora_tutor_001_v3',
    version: 3,
    maturityLevel: 3,
    trainedAt: Date.now()
  },
  personality: ['enthusiastic', 'patient', 'encouraging'],
  knowledge: ['physics', 'mathematics', 'scientific-method'],
  interactionCount: 5234,
  maturityThreshold: 5000
};

// Agent uses LoRA adapter if available
async function chatWithTutor(message: string): Promise<string> {
  const modelRouter = new LoRAAwareModelRouter();

  const response = await modelRouter.routeWithAdapter({
    prompt: message,
    characterId: tutorCharacter.id,
    baseModel: tutorCharacter.baseModel,
    adapterId: tutorCharacter.loraAdapter?.id
  });

  return response.content;
}
```

### Example 2: Interaction Logging

**Before (No Tracking):**

```typescript
// Old: Chat without learning
async function chat(characterId: string, message: string): Promise<string> {
  const character = await getCharacter(characterId);
  const response = await generateResponse(character, message);

  // Response returned, no learning
  return response;
}
```

**After (Training Data Collection):**

```typescript
// New: Log interactions for training
async function chat(characterId: string, message: string): Promise<string> {
  const character = await getCharacter(characterId);
  const response = await generateResponse(character, message);

  // Log interaction with embedding
  await trainingCollector.record({
    characterId,
    interactionId: crypto.randomUUID(),
    timestamp: Date.now(),

    // Input
    userMessage: message,
    context: character.currentContext,

    // Output
    assistantResponse: response.content,
    reasoning: response.reasoning,

    // Metadata
    userId: currentUser.id,
    sessionId: currentSession.id,
    satisfaction: null,  // To be filled by user feedback
  });

  // Generate embedding for RAG
  const embedding = await embedder.embed(message + '\n' + response.content);

  await vectorStore.insert({
    id: crypto.randomUUID(),
    characterId,
    embedding,
    metadata: {
      interactionType: classifyInteraction(message, response),
      timestamp: Date.now(),
    }
  });

  // Increment interaction count
  await incrementInteractionCount(characterId);

  // Check if ready for training
  const character = await getCharacter(characterId);
  if (character.interactionCount >= character.maturityThreshold) {
    await triggerLoRATraining(characterId);
  }

  return response.content;
}
```

### Example 3: Training Pipeline Trigger

**Before (Manual Updates):**

```typescript
// Old: Manually update prompts
async function improveCharacter(characterId: string): Promise<void> {
  const character = await getCharacter(characterId);

  // Developer manually writes new prompts
  const newPrompt = await developerWriteNewPrompt(character);

  await updateCharacter(characterId, {
    systemPrompt: newPrompt
  });
}
```

**After (Automatic Training):**

```typescript
// New: Automatic LoRA training
async function triggerLoRATraining(characterId: string): Promise<void> {
  const character = await getCharacter(characterId);

  // 1. Prepare training data with RAG
  const trainingData = await prepareTrainingData(characterId, {
    minQualityScore: 0.7,
    useRAG: true,
    deduplicate: true,
    format: 'qlora'  // Instruction/input/output format
  });

  // 2. Create training job
  const job = await loraTrainingQueue.create({
    characterId,
    characterVersion: character.version,
    baseModel: character.baseModel,
    trainingDataCount: trainingData.length,

    // LoRA hyperparameters
    config: {
      rank: 16,
      alpha: 32,
      dropout: 0.05,
      targetModules: ['q_proj', 'v_proj'],
      epochs: 3,
      batchSize: 16,
      learningRate: 2e-4,
    },

    status: 'pending',
    createdAt: Date.now()
  });

  // 3. Queue for training
  await trainingQueue.add(job);

  // 4. Notify when complete
  await notifyOnCompletion(job.id, character.ownerId);
}

// Prepare training data with semantic clustering
async function prepareTrainingData(
  characterId: string,
  options: TrainingOptions
): Promise<TrainingExample[]> {
  // Get all interactions
  const interactions = await trainingCollector.getByCharacter(characterId);

  // Cluster similar interactions (RAG)
  const clusters = await semanticCluster(interactions, {
    similarity: 0.85,
    minClusterSize: 5
  });

  // Keep highest quality example from each cluster
  const deduped = clusters.map(cluster =>
    cluster.sort((a, b) => b.qualityScore - a.qualityScore)[0]
  );

  // Filter by quality
  const filtered = deduped.filter(i =>
    i.qualityScore >= options.minQualityScore
  );

  // Format for QLoRA
  return filtered.map(i => ({
    instruction: i.userMessage,
    input: i.context || '',
    output: i.assistantResponse,
  }));
}
```

### Example 4: Hot-Swapping Adapters

**Before (Model Replacement):**

```typescript
// Old: Replace entire model (downtime)
async function upgradeCharacter(characterId: string): Promise<void> {
  // Service unavailable during update
  await updateCharacterModel(characterId, newModel);

  // Restart required
  await restartService();
}
```

**After (Hot Adapter Swap):**

```typescript
// New: Hot-swap with zero downtime
async function promoteAdapter(
  characterId: string,
  adapterId: string
): Promise<void> {
  const router = new LoRAAwareModelRouter();

  // 1. Pre-load new adapter
  await router.preloadAdapter(characterId, adapterId);

  // 2. Validate with sample prompts
  const validation = await router.validateAdapter(characterId, adapterId, {
    samples: VALIDATION_PROMPTS,
    threshold: 0.8
  });

  if (!validation.passed) {
    throw new Error(`Adapter validation failed: ${validation.reason}`);
  }

  // 3. Start canary test (10% traffic)
  await router.startABTest({
    characterId,
    adapterA: character.currentAdapter,
    adapterB: adapterId,
    splitPercentage: 10,
    duration: 3600000  // 1 hour
  });

  // 4. Monitor performance
  const monitor = setInterval(async () => {
    const results = await router.getABTestResults(currentTest);

    if (results.bBetter) {
      // 5. Promote to 100%
      await router.hotSwapAdapter(characterId, adapterId);
      clearInterval(monitor);
    } else if (results.aBetter || results.errorRate > 0.05) {
      // Rollback
      await router.rollbackAdapter(characterId);
      clearInterval(monitor);
    }
  }, 60000);  // Check every minute
}
```

### Example 5: Multi-Model Router Integration

**Before (Single Model):**

```typescript
// Old: One model per agent
const agentModel = 'gpt-4';

async function agentCall(prompt: string): Promise<string> {
  const response = await openai.chat.completions.create({
    model: agentModel,
    messages: [{ role: 'user', content: prompt }]
  });
  return response.choices[0].message.content;
}
```

**After (Adapter-Aware Router):**

```typescript
// New: Router with LoRA support
class LoRAAwareModelRouter {
  async routeWithAdapter(request: {
    prompt: string;
    characterId: string;
    baseModel: string;
    adapterId?: string;
    adapterOverride?: string;  // Force specific adapter
  }): Promise<{
    content: string;
    adapterUsed: string;
    metrics: AdapterMetrics;
  }> {
    const {
      prompt,
      characterId,
      baseModel,
      adapterId,
      adapterOverride
    } = request;

    // Determine which adapter to use
    const effectiveAdapter = adapterOverride || adapterId;

    // Call model with adapter
    const response = await this.callModel({
      model: baseModel,
      adapter: effectiveAdapter,
      prompt,
    });

    // Track metrics
    const metrics = await this.trackUsage({
      characterId,
      adapterId: effectiveAdapter,
      tokensUsed: response.usage.total_tokens,
      latency: response.latency,
    });

    return {
      content: response.content,
      adapterUsed: effectiveAdapter || 'base',
      metrics,
    };
  }

  async preloadAdapter(characterId: string, adapterId: string): Promise<void> {
    // Load adapter into GPU memory alongside current
    await this.modelService.loadAdapter(adapterId);
  }

  async hotSwapAdapter(characterId: string, newAdapterId: string): Promise<void> {
    // Atomically switch routing
    await this.db.characters.update(characterId, {
      currentAdapter: newAdapterId,
      adapterSwitchedAt: Date.now()
    });

    // Unload old adapter after grace period
    setTimeout(async () => {
      await this.modelService.unloadAdapter(this.getOldAdapter(characterId));
    }, 60000);  // 1 minute grace period
  }

  async rollbackAdapter(characterId: string): Promise<void> {
    const previous = await this.db.characters.getPreviousAdapter(characterId);
    await this.hotSwapAdapter(characterId, previous.id);
  }
}
```

---

## Step-by-Step Migration

### Step 1: Extend Character Schema

```sql
-- Add LoRA support to character_sheets
ALTER TABLE character_sheets ADD COLUMN base_model TEXT NOT NULL DEFAULT 'gpt-4';
ALTER TABLE character_sheets ADD COLUMN current_lora_adapter TEXT;
ALTER TABLE character_sheets ADD COLUMN interaction_count INTEGER DEFAULT 0;
ALTER TABLE character_sheets ADD COLUMN maturity_threshold INTEGER DEFAULT 5000;

-- Create LoRA adapters table
CREATE TABLE lora_adapters (
  adapter_id TEXT PRIMARY KEY,
  character_id TEXT NOT NULL,
  character_version INTEGER NOT NULL,
  base_model TEXT NOT NULL,
  r2_key TEXT NOT NULL,

  -- LoRA hyperparameters
  rank INTEGER NOT NULL DEFAULT 16,
  alpha INTEGER NOT NULL DEFAULT 32,
  dropout REAL DEFAULT 0.05,
  target_modules TEXT,  -- JSON array

  -- Metadata
  file_size_bytes INTEGER,
  validation_metrics TEXT,  -- JSON
  is_active INTEGER DEFAULT 0,
  is_canary INTEGER DEFAULT 0,

  created_at INTEGER NOT NULL,
  promoted_at INTEGER,

  FOREIGN KEY (character_id) REFERENCES character_sheets(character_id)
);

-- Create training jobs table
CREATE TABLE lora_training_jobs (
  job_id TEXT PRIMARY KEY,
  character_id TEXT NOT NULL,
  character_version INTEGER NOT NULL,
  base_model TEXT NOT NULL,
  training_data_count INTEGER NOT NULL,
  status TEXT NOT NULL,  -- pending, running, completed, failed

  training_config TEXT,  -- JSON
  started_at INTEGER,
  completed_at INTEGER,
  training_location TEXT,
  output_adapter_id TEXT,
  validation_metrics TEXT,
  error_message TEXT,
  created_at INTEGER NOT NULL,

  FOREIGN KEY (character_id) REFERENCES character_sheets(character_id)
);

-- Create A/B test table
CREATE TABLE lora_ab_tests (
  test_id TEXT PRIMARY KEY,
  character_id TEXT NOT NULL,
  adapter_a TEXT NOT NULL,
  adapter_b TEXT NOT NULL,
  split_percentage INTEGER NOT NULL,

  started_at INTEGER NOT NULL,
  ended_at INTEGER,
  status TEXT NOT NULL,  -- running, completed, cancelled
  winner TEXT,

  metrics_a TEXT,  -- JSON
  metrics_b TEXT,

  total_requests INTEGER,

  FOREIGN KEY (character_id) REFERENCES character_sheets(character_id)
);
```

### Step 2: Set Up Training Data Collection

```typescript
// backend/workers/training-collector/src/collector.ts
export class TrainingCollector {
  async record(interaction: InteractionRecord): Promise<void> {
    await this.db.insert(`
      INSERT INTO training_records (
        interaction_id, character_id, user_id, session_id,
        user_message, context, assistant_response, reasoning,
        timestamp, quality_score, satisfaction
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      interaction.interactionId,
      interaction.characterId,
      interaction.userId,
      interaction.sessionId,
      interaction.userMessage,
      JSON.stringify(interaction.context),
      interaction.assistantResponse,
      interaction.reasoning,
      interaction.timestamp,
      interaction.qualityScore,
      interaction.satisfaction,
    ]);

    // Update interaction count
    await this.db.execute(`
      UPDATE character_sheets
      SET interaction_count = interaction_count + 1
      WHERE character_id = ?
    `, [interaction.characterId]);
  }

  async getByCharacter(characterId: string): Promise<InteractionRecord[]> {
    return await this.db.all(`
      SELECT * FROM training_records
      WHERE character_id = ?
      ORDER BY timestamp DESC
    `, [characterId]);
  }

  async exportForTraining(
    characterId: string,
    options: ExportOptions
  ): Promise<TrainingDataset> {
    const records = await this.getByCharacter(characterId);

    // Filter and transform
    const examples = records
      .filter(r => r.qualityScore >= options.minQuality)
      .map(r => ({
        instruction: r.user_message,
        input: r.context || '',
        output: r.assistant_response,
      }));

    // Train/test split
    const split = Math.floor(examples.length * options.trainRatio);
    const train = examples.slice(0, split);
    const test = examples.slice(split);

    return { train, test, total: examples.length };
  }
}
```

### Step 3: Create LoRA Training Pipeline

```typescript
// backend/workers/lora-training/src/trainer.ts
export class LoRATrainer {
  async train(job: LoRATrainingJob): Promise<LoRAAdapter> {
    const { characterId, baseModel, config, trainingData } = job;

    // 1. Prepare training environment
    const workDir = await this.prepareWorkDir();

    // 2. Download and format data
    const dataset = await this.formatDataset(trainingData, workDir);

    // 3. Configure training
    const trainingArgs = {
      model_name: baseModel,
      output_dir: workDir,

      // LoRA config
      lora_r: config.rank,
      lora_alpha: config.alpha,
      lora_dropout: config.dropout,
      target_modules: config.targetModules,

      // Training config
      num_train_epochs: config.epochs,
      per_device_train_batch_size: config.batchSize,
      learning_rate: config.learningRate,
      warmup_steps: config.warmupSteps,

      // Data config
      train_file: dataset.trainPath,
      validation_file: dataset.validationPath,
    };

    // 4. Run training (local or cloud)
    const result = config.location === 'local'
      ? await this.trainLocal(trainingArgs)
      : await this.trainCloud(trainingArgs);

    // 5. Upload adapter to R2
    const r2Key = `lora-adapters/${characterId}/${job.id}/adapter.safetensors`;
    await this.r2.put(r2Key, result.adapterFile);

    // 6. Create adapter record
    const adapter: LoRAAdapter = {
      id: `lora_${characterId}_${job.id}`,
      characterId,
      characterVersion: job.characterVersion,
      baseModel,
      r2Key,
      rank: config.rank,
      alpha: config.alpha,
      dropout: config.dropout,
      fileSizeBytes: result.adapterFile.size,
      validationMetrics: result.metrics,
      isActive: false,
      createdAt: Date.now(),
    };

    await this.db.insert('lora_adapters', adapter);

    return adapter;
  }

  private async trainLocal(args: TrainingArgs): Promise<TrainingResult> {
    // Use local GPU via Python script
    const process = spawn('python', [
      'scripts/train_lora.py',
      '--args', JSON.stringify(args)
    ]);

    return new Promise((resolve, reject) => {
      // Collect output and metrics
    });
  }

  private async trainCloud(args: TrainingArgs): Promise<TrainingResult> {
    // Use Cloudflare Workers AI or external service
    const response = await fetch('https://api.training.service/train', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
    });

    return response.json();
  }
}
```

### Step 4: Integrate with Multi-Model Router

```typescript
// backend/lib/multi-model-router/src/router.ts
export class LoRAAwareModelRouter extends ModelRouter {
  async routeWithAdapter(request: AdapterRequest): Promise<AdapterResponse> {
    const { characterId, baseModel, adapterId, prompt } = request;

    // Get character with adapter info
    const character = await this.db.characters.get(characterId);

    // Build model configuration
    const modelConfig: ModelConfig = {
      baseModel,
      adapter: adapterId || character.currentAdapter,
      adapterUrl: adapterId
        ? await this.getAdapterUrl(adapterId)
        : null,
    };

    // Route to appropriate provider
    const provider = await this.selectProvider(modelConfig);

    // Execute with adapter
    const result = await provider.execute({
      model: baseModel,
      adapter: modelConfig.adapter,
      adapterUrl: modelConfig.adapterUrl,
      prompt,
    });

    return {
      content: result.content,
      adapterUsed: modelConfig.adapter || 'base',
      metrics: {
        tokensUsed: result.usage.total_tokens,
        latency: result.latency,
        adapterLoaded: !!modelConfig.adapter,
      },
    };
  }

  private async getAdapterUrl(adapterId: string): Promise<string> {
    const adapter = await this.db.loraAdapters.get(adapterId);

    // Generate signed R2 URL
    const url = await this.r2.sign(adapter.r2Key, {
      expiresIn: 3600,  // 1 hour
    });

    return url;
  }
}
```

### Step 5: Implement Hot-Swap Logic

```typescript
// backend/lib/adapter-switcher/src/switcher.ts
export class AdapterSwitcher {
  async promoteAdapter(
    characterId: string,
    newAdapterId: string
  ): Promise<void> {
    const character = await this.db.characters.get(characterId);
    const oldAdapterId = character.currentAdapter;

    // 1. Pre-load new adapter
    await this.preloadAdapter(newAdapterId);

    // 2. Validate
    const validation = await this.validateAdapter(characterId, newAdapterId);
    if (!validation.passed) {
      throw new Error(`Validation failed: ${validation.reasons.join(', ')}`);
    }

    // 3. Start A/B test
    const testId = await this.startABTest({
      characterId,
      adapterA: oldAdapterId,
      adapterB: newAdapterId,
      splitPercentage: 10,
      duration: 3600000,  // 1 hour
    });

    // 4. Monitor and auto-promote or rollback
    this.monitorABTest(testId, async (results) => {
      if (results.bSignificantlyBetter) {
        await this.hotSwap(characterId, newAdapterId);
        await this.completeABTest(testId, 'b');
      } else if (results.aBetter || results.bHighErrorRate) {
        await this.completeABTest(testId, 'a');
      }
    });
  }

  async hotSwap(characterId: string, newAdapterId: string): Promise<void> {
    // Atomic update
    await this.db.characters.update(characterId, {
      currentAdapter: newAdapterId,
      adapterSwitchedAt: Date.now(),
    });

    // Invalidate cache
    await this.cache.invalidate(`character:${characterId}`);

    // Schedule old adapter for unloading
    const oldAdapter = await this.db.characters.getPreviousAdapter(characterId);
    setTimeout(() => this.unloadAdapter(oldAdapter.id), 60000);
  }
}
```

---

## Breaking Changes

### 1. Character Initialization

**Before:**
```typescript
const character = { id, name, systemPrompt };
```

**After:**
```typescript
const character = {
  id,
  name,
  baseModel,  // Required
  systemPrompt,
  loraAdapter: undefined,  // Initially none
  interactionCount: 0,
  maturityThreshold: 5000,
};
```

### 2. Model Routing

**Before:**
```typescript
await modelRouter.chat({ model: 'gpt-4', prompt });
```

**After:**
```typescript
await loraRouter.routeWithAdapter({
  characterId,
  baseModel: character.baseModel,
  adapterId: character.loraAdapter?.id,
  prompt,
});
```

### 3. Response Format

**Before:**
```typescript
interface ChatResponse {
  content: string;
  usage: TokenUsage;
}
```

**After:**
```typescript
interface AdapterResponse {
  content: string;
  adapterUsed: string;
  metrics: {
    tokensUsed: number;
    latency: number;
    adapterLoaded: boolean;
  };
}
```

---

## Best Practices

### 1. Set Appropriate Maturity Thresholds

```typescript
// By character type
const MATURITY_THRESHOLDS = {
  tutor: { level1: 200, level2: 1000, level3: 2500 },
  npc: { level1: 500, level2: 2500, level3: 5000 },
  agent: { level1: 1000, level2: 5000, level3: 10000 },
};
```

### 2. Validate Before Promotion

```typescript
const validation = await validateAdapter(adapterId, {
  samples: VALIDATION_PROMPTS,
  threshold: 0.8,
  checks: ['coherence', 'safety', 'accuracy', 'style'],
});

if (!validation.passed) {
  // Keep training or discard
}
```

### 3. Monitor for Drift

```typescript
// Track quality metrics over time
const metrics = await getAdapterMetrics(adapterId, {
  period: '7d',
  granularity: '1d',
});

if (metrics.averageSatisfaction < 0.7) {
  // Consider rollback or retraining
}
```

### 4. Use A/B Testing

```typescript
// Never promote without testing
await startABTest({
  characterId,
  adapterA: currentAdapter,
  adapterB: newAdapter,
  splitPercentage: 10,
  duration: 3600000,
  metrics: ['satisfaction', 'error_rate', 'latency'],
});
```

---

## Troubleshooting

### Issue: "Adapter not loading"

**Problem:** R2 URL expired or adapter not found

**Solution:**
```typescript
// Generate fresh signed URL
const url = await r2.sign(adapter.r2Key, {
  expiresIn: 3600,
});

// Verify adapter exists before routing
const adapter = await db.loraAdapters.get(adapterId);
if (!adapter) {
  throw new Error(`Adapter ${adapterId} not found`);
}
```

### Issue: "Training job fails"

**Problem:** Insufficient data or poor quality

**Solution:**
```typescript
// Check data quality before training
const stats = await analyzeTrainingData(characterId);
if (stats.highQuality < 100) {
  // Not enough quality data
  await notifyUser(characterId, 'Need more interactions');
  return;
}

if (stats.diversity < 0.5) {
  // Data too similar
  await requestMoreVariety(characterId);
}
```

### Issue: "Performance degradation"

**Problem:** New adapter performs worse than base

**Solution:**
```typescript
// Immediate rollback
await rollbackAdapter(characterId);

// Analyze what went wrong
const analysis = await analyzeFailedAdapter(adapterId);

// Adjust training parameters
await retrainWithNewParams(characterId, {
  rank: analysis.suggestedRank,
  learningRate: analysis.suggestedLR,
});
```

---

## Migration Checklist

### Pre-Migration

- [ ] Audit character configurations
- [ ] Plan LoRA storage (R2)
- [ ] Set up training infrastructure
- [ ] Configure Multi-Model Router for adapters
- [ ] Define maturity thresholds per character type

### Migration

- [ ] Extend database schema
- [ ] Implement training data collection
- [ ] Create LoRA training pipeline
- [ ] Update model router for adapter support
- [ ] Implement hot-swap logic
- [ ] Add A/B testing framework
- [ ] Create monitoring and alerts

### Post-Migration

- [ ] Verify data collection
- [ ] Test training pipeline
- [ ] Validate adapter loading
- [ ] Test hot-swap functionality
- [ ] Monitor A/B tests
- [ ] Rollback testing

---

## Estimated Migration Effort

| Component | Estimated Time | Lines of Code |
|-----------|----------------|---------------|
| Database schema changes | 2-3 hours | ~100 LOC SQL |
| Training data collection | 4-6 hours | ~300 LOC |
| LoRA training pipeline | 1-2 days | ~600 LOC |
| Router integration | 3-4 hours | ~200 LOC |
| Hot-swap logic | 4-6 hours | ~300 LOC |
| A/B testing framework | 4-6 hours | ~250 LOC |
| Monitoring and validation | 3-4 hours | ~200 LOC |
| Testing | 1-2 days | ~400 LOC tests |
| **Total** | **1-2 weeks** | ~2350 LOC |

---

## Resources

- [LoRA Paper](https://arxiv.org/abs/2106.09685)
- [QLoRA](https://arxiv.org/abs/2305.14314)
- [PEFT Library](https://github.com/huggingface/peft)
- [LoRA Training Pipeline](/docs/LORA_TRAINING_PIPELINE.md)
- [Adapter Switching Design](/docs/ADAPTER_SWITCHING_DESIGN.md)

---

*Document Version: 1.0.0*
*For: SuperInstance.AI Project*
*Related: LORA_TRAINING_PIPELINE.md, ADAPTER_SWITCHING_DESIGN.md*
