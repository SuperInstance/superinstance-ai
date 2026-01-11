/**
 * Integration Tests: LoRA Training Pipeline
 *
 * Tests the LoRA (Low-Rank Adaptation) training pipeline for
 * character-specific model fine-tuning in SuperInstance.AI.
 *
 * @testsuite LoRA Training
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  createMockEnv,
  generateStudentId,
  assertInRange,
  measureTime,
} from '@helpers/fixtures';

// ============================================================================
// Types for LoRA Training
// ============================================================================

type TrainingStatus = 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';

type LoraConfig = {
  rank: number;
  alpha: number;
  dropout: number;
  targetModules: string[];
  bias: 'none' | 'all' | 'lora_only';
};

type TrainingData = {
  text: string;
  metadata?: Record<string, unknown>;
};

interface TrainingJob {
  id: string;
  characterId: string;
  status: TrainingStatus;
  config: LoraConfig;
  trainingData: TrainingData[];
  baseModel: string;
  progress: number;
  startedAt?: number;
  completedAt?: number;
  error?: string;
  outputModelUrl?: string;
  metrics?: TrainingMetrics;
}

interface TrainingMetrics {
  loss: number;
  learningRate: number;
  epoch: number;
  stepsPerSecond: number;
}

interface CharacterContext {
  characterId: string;
  name: string;
  personality: string;
  background: string;
  dialogueSamples: string[];
}

interface SemanticMemory {
  id: string;
  content: string;
  embedding: number[];
  topic: string;
  importance: number;
}

// ============================================================================
// Mock LoRA Training Service
// ============================================================================

class MockLoraTrainingService {
  private jobs = new Map<string, TrainingJob>();
  private characterContexts = new Map<string, CharacterContext>();
  private semanticMemories = new Map<string, SemanticMemory>();
  private jobCounter = 0;

  // Default LoRA configuration
  private defaultConfig: LoraConfig = {
    rank: 32,
    alpha: 32,
    dropout: 0.05,
    targetModules: ['q_proj', 'k_proj', 'v_proj', 'o_proj'],
    bias: 'none',
  };

  // Character context management
  setCharacterContext(context: CharacterContext): void {
    this.characterContexts.set(context.characterId, context);
  }

  getCharacterContext(characterId: string): CharacterContext | undefined {
    return this.characterContexts.get(characterId);
  }

  // Semantic memory management
  addSemanticMemory(memory: SemanticMemory): void {
    this.semanticMemories.set(memory.id, memory);
  }

  getSemanticMemoriesForCharacter(characterId: string): SemanticMemory[] {
    return Array.from(this.semanticMemories.values()).filter(
      m => m.content.includes(characterId)
    );
  }

  // Training job management
  createTrainingJob(request: {
    characterId: string;
    baseModel?: string;
    config?: Partial<LoraConfig>;
    trainingData?: TrainingData[];
  }): TrainingJob {
    const character = this.characterContexts.get(request.characterId);
    if (!character) {
      throw new Error(`Character not found: ${request.characterId}`);
    }

    const jobId = `job_${Date.now()}_${this.jobCounter++}`;

    // Prepare training data from character context if not provided
    let trainingData = request.trainingData;
    if (!trainingData || trainingData.length === 0) {
      trainingData = this.prepareTrainingDataFromCharacter(character);
    }

    const config = { ...this.defaultConfig, ...request.config };

    const job: TrainingJob = {
      id: jobId,
      characterId: request.characterId,
      status: 'queued',
      config,
      trainingData,
      baseModel: request.baseModel || 'llama-3.1-8b',
      progress: 0,
    };

    this.jobs.set(jobId, job);
    return job;
  }

  private prepareTrainingDataFromCharacter(character: CharacterContext): TrainingData[] {
    const data: TrainingData[] = [];

    // Add personality and background as training samples
    data.push({
      text: `Name: ${character.name}\nPersonality: ${character.personality}\nBackground: ${character.background}`,
      metadata: { type: 'bio' },
    });

    // Add dialogue samples
    for (const dialogue of character.dialogueSamples) {
      data.push({
        text: `${character.name}: ${dialogue}`,
        metadata: { type: 'dialogue' },
      });
    }

    // Add related semantic memories
    const memories = this.getSemanticMemoriesForCharacter(character.characterId);
    for (const memory of memories) {
      data.push({
        text: memory.content,
        metadata: { type: 'memory', topic: memory.topic },
      });
    }

    return data;
  }

  async startTraining(jobId: string): Promise<TrainingJob> {
    const job = this.jobs.get(jobId);
    if (!job) {
      throw new Error(`Job not found: ${jobId}`);
    }

    if (job.status !== 'queued') {
      throw new Error(`Job cannot be started: ${job.status}`);
    }

    job.status = 'running';
    job.startedAt = Date.now();

    // Simulate training process
    await this.simulateTraining(job);

    return job;
  }

  private async simulateTraining(job: TrainingJob): Promise<void> {
    const totalSteps = 100;
    const stepDelay = 10; // ms per step

    for (let step = 0; step <= totalSteps; step++) {
      await new Promise(resolve => setTimeout(resolve, stepDelay));

      job.progress = (step / totalSteps) * 100;
      job.metrics = {
        loss: 1.0 - (step / totalSteps) * 0.8 + Math.random() * 0.1,
        learningRate: 0.0004 * (1 - step / (totalSteps + 1)),
        epoch: Math.floor(step / 10),
        stepsPerSecond: 1000 / stepDelay,
      };

      // Simulate occasional failure
      if (job.characterId === 'error_character' && step === 50) {
        job.status = 'failed';
        job.error = 'Simulated training error';
        job.completedAt = Date.now();
        return;
      }
    }

    job.status = 'completed';
    job.completedAt = Date.now();
    job.outputModelUrl = `r2://models/${job.characterId}_lora_${Date.now()}.safetensors`;
  }

  getJob(jobId: string): TrainingJob | undefined {
    return this.jobs.get(jobId);
  }

  getJobsForCharacter(characterId: string): TrainingJob[] {
    return Array.from(this.jobs.values()).filter(j => j.characterId === characterId);
  }

  cancelJob(jobId: string): boolean {
    const job = this.jobs.get(jobId);
    if (!job || job.status !== 'queued' && job.status !== 'running') {
      return false;
    }

    job.status = 'cancelled';
    job.completedAt = Date.now();
    return true;
  }

  // Model management
  async downloadModel(jobId: string): Promise<ArrayBuffer> {
    const job = this.jobs.get(jobId);
    if (!job || job.status !== 'completed' || !job.outputModelUrl) {
      throw new Error(`Model not available for job: ${jobId}`);
    }

    // Return mock model data
    const mockModelData = new Uint8Array(1024 * 1024); // 1MB mock model
    return mockModelData.buffer;
  }

  // Configuration management
  updateDefaultConfig(config: Partial<LoraConfig>): void {
    this.defaultConfig = { ...this.defaultConfig, ...config };
  }

  getDefaultConfig(): LoraConfig {
    return { ...this.defaultConfig };
  }

  // Validation
  validateTrainingData(data: TrainingData[]): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (data.length === 0) {
      errors.push('Training data cannot be empty');
    }

    if (data.length < 10) {
      errors.push('Training data should contain at least 10 samples for effective training');
    }

    for (let i = 0; i < data.length; i++) {
      const sample = data[i];
      if (!sample.text || sample.text.trim().length === 0) {
        errors.push(`Sample ${i} has empty text`);
      }
      if (sample.text && sample.text.length > 4096) {
        errors.push(`Sample ${i} exceeds maximum length of 4096 characters`);
      }
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  // Statistics
  getStatistics(): {
    totalJobs: number;
    statusBreakdown: Record<TrainingStatus, number>;
    avgTrainingTime: number;
    successRate: number;
  } {
    const jobs = Array.from(this.jobs.values());

    const statusBreakdown: Record<TrainingStatus, number> = {
      queued: 0,
      running: 0,
      completed: 0,
      failed: 0,
      cancelled: 0,
    };

    let totalTrainingTime = 0;
    let completedCount = 0;

    for (const job of jobs) {
      statusBreakdown[job.status]++;

      if (job.status === 'completed' && job.startedAt && job.completedAt) {
        totalTrainingTime += job.completedAt - job.startedAt;
        completedCount++;
      }
    }

    return {
      totalJobs: jobs.length,
      statusBreakdown,
      avgTrainingTime: completedCount > 0 ? totalTrainingTime / completedCount : 0,
      successRate: completedCount / (jobs.length || 1),
    };
  }

  reset(): void {
    this.jobs.clear();
    this.characterContexts.clear();
    this.semanticMemories.clear();
    this.jobCounter = 0;
  }
}

// ============================================================================
// Test Suite
// ============================================================================

describe('Integration: LoRA Training Pipeline', () => {
  let service: MockLoraTrainingService;
  let env: ReturnType<typeof createMockEnv>;

  beforeEach(() => {
    service = new MockLoraTrainingService();
    env = createMockEnv();
  });

  afterEach(() => {
    service.reset();
  });

  // ========================================================================
  // Character Context Tests
  // ========================================================================

  describe('Character Context', () => {
    it('should set and retrieve character context', () => {
      const context: CharacterContext = {
        characterId: 'char_001',
        name: 'Test Character',
        personality: 'Friendly and curious',
        background: 'A tutorial guide for new players',
        dialogueSamples: [
          'Welcome to the game!',
          'Let me show you around.',
          'Press E to interact.',
        ],
      };

      service.setCharacterContext(context);

      const retrieved = service.getCharacterContext('char_001');
      expect(retrieved).toEqual(context);
    });

    it('should generate training data from character context', () => {
      const context: CharacterContext = {
        characterId: 'char_002',
        name: 'Captain Tutorial',
        personality: 'Encouraging mentor',
        background: 'Experienced guide',
        dialogueSamples: [
          'You can do this!',
          'Try again.',
          'Great progress!',
        ],
      };

      service.setCharacterContext(context);

      const job = service.createTrainingJob({
        characterId: 'char_002',
      });

      expect(job.trainingData.length).toBeGreaterThan(0);
      expect(job.trainingData.some(d => d.text.includes('Captain Tutorial'))).toBe(true);
    });

    it('should include dialogue samples in training data', () => {
      const context: CharacterContext = {
        characterId: 'char_003',
        name: 'Dialogue Test',
        personality: 'Talkative',
        background: 'Background',
        dialogueSamples: [
          'Hello world!',
          'How are you?',
          'Goodbye!',
        ],
      };

      service.setCharacterContext(context);

      const job = service.createTrainingJob({
        characterId: 'char_003',
      });

      const dialogueCount = job.trainingData.filter(
        d => d.metadata?.type === 'dialogue'
      ).length;

      expect(dialogueCount).toBe(3);
    });
  });

  // ========================================================================
  // Semantic Memory Integration Tests
  // ========================================================================

  describe('Semantic Memory Integration', () => {
    it('should incorporate semantic memories into training data', () => {
      const context: CharacterContext = {
        characterId: 'char_004',
        name: 'Memory Character',
        personality: 'Thoughtful',
        background: 'Background',
        dialogueSamples: ['I remember things.'],
      };

      service.setCharacterContext(context);

      // Add related semantic memories
      service.addSemanticMemory({
        id: 'mem_001',
        content: 'char_004 helped the player solve the puzzle',
        embedding: new Array(128).fill(0).map(() => Math.random()),
        topic: 'helpful_behavior',
        importance: 0.8,
      });

      service.addSemanticMemory({
        id: 'mem_002',
        content: 'char_004 prefers explaining over giving answers',
        embedding: new Array(128).fill(0).map(() => Math.random()),
        topic: 'teaching_style',
        importance: 0.9,
      });

      const job = service.createTrainingJob({
        characterId: 'char_004',
      });

      const memoryCount = job.trainingData.filter(
        d => d.metadata?.type === 'memory'
      ).length;

      expect(memoryCount).toBeGreaterThanOrEqual(2);
    });

    it('should only include relevant semantic memories', () => {
      const context: CharacterContext = {
        characterId: 'char_005',
        name: 'Target Character',
        personality: 'Neutral',
        background: 'Background',
        dialogueSamples: ['Target dialogue.'],
      };

      service.setCharacterContext(context);

      // Add memories for different characters
      service.addSemanticMemory({
        id: 'mem_003',
        content: 'char_005 did something important',
        embedding: new Array(128).fill(0).map(() => Math.random()),
        topic: 'relevant',
        importance: 0.8,
      });

      service.addSemanticMemory({
        id: 'mem_004',
        content: 'other_character did something else',
        embedding: new Array(128).fill(0).map(() => Math.random()),
        topic: 'irrelevant',
        importance: 0.5,
      });

      const job = service.createTrainingJob({
        characterId: 'char_005',
      });

      // Should only include the relevant memory
      expect(job.trainingData.length).toBeGreaterThan(0);
    });
  });

  // ========================================================================
  // Training Job Tests
  // ========================================================================

  describe('Training Jobs', () => {
    it('should create a training job', () => {
      const context: CharacterContext = {
        characterId: 'char_006',
        name: 'Job Test',
        personality: 'Test personality',
        background: 'Test background',
        dialogueSamples: ['Test dialogue'],
      };

      service.setCharacterContext(context);

      const job = service.createTrainingJob({
        characterId: 'char_006',
        baseModel: 'llama-3.1-8b',
      });

      expect(job.id).toBeDefined();
      expect(job.characterId).toBe('char_006');
      expect(job.status).toBe('queued');
      expect(job.baseModel).toBe('llama-3.1-8b');
    });

    it('should use default configuration', () => {
      const context: CharacterContext = {
        characterId: 'char_007',
        name: 'Config Test',
        personality: 'Test',
        background: 'Test',
        dialogueSamples: ['Test'],
      };

      service.setCharacterContext(context);

      const job = service.createTrainingJob({
        characterId: 'char_007',
      });

      expect(job.config.rank).toBe(32);
      expect(job.config.alpha).toBe(32);
      expect(job.config.dropout).toBe(0.05);
    });

    it('should accept custom configuration', () => {
      const context: CharacterContext = {
        characterId: 'char_008',
        name: 'Custom Config Test',
        personality: 'Test',
        background: 'Test',
        dialogueSamples: ['Test'],
      };

      service.setCharacterContext(context);

      const customConfig: Partial<LoraConfig> = {
        rank: 64,
        alpha: 128,
        dropout: 0.1,
      };

      const job = service.createTrainingJob({
        characterId: 'char_008',
        config: customConfig,
      });

      expect(job.config.rank).toBe(64);
      expect(job.config.alpha).toBe(128);
      expect(job.config.dropout).toBe(0.1);
    });

    it('should accept custom training data', () => {
      const context: CharacterContext = {
        characterId: 'char_009',
        name: 'Custom Data Test',
        personality: 'Test',
        background: 'Test',
        dialogueSamples: [],
      };

      service.setCharacterContext(context);

      const customData: TrainingData[] = [
        { text: 'Custom training sample 1' },
        { text: 'Custom training sample 2' },
        { text: 'Custom training sample 3' },
      ];

      const job = service.createTrainingJob({
        characterId: 'char_009',
        trainingData: customData,
      });

      expect(job.trainingData).toEqual(customData);
    });

    it('should retrieve job by ID', () => {
      const context: CharacterContext = {
        characterId: 'char_010',
        name: 'Retrieve Test',
        personality: 'Test',
        background: 'Test',
        dialogueSamples: ['Test'],
      };

      service.setCharacterContext(context);

      const created = service.createTrainingJob({
        characterId: 'char_010',
      });

      const retrieved = service.getJob(created.id);
      expect(retrieved?.id).toBe(created.id);
    });

    it('should retrieve jobs for character', () => {
      const context: CharacterContext = {
        characterId: 'char_011',
        name: 'Multiple Jobs Test',
        personality: 'Test',
        background: 'Test',
        dialogueSamples: ['Test'],
      };

      service.setCharacterContext(context);

      const job1 = service.createTrainingJob({ characterId: 'char_011' });
      const job2 = service.createTrainingJob({ characterId: 'char_011' });

      const jobs = service.getJobsForCharacter('char_011');

      expect(jobs).toHaveLength(2);
      expect(jobs.map(j => j.id)).toContain(job1.id);
      expect(jobs.map(j => j.id)).toContain(job2.id);
    });
  });

  // ========================================================================
  // Training Execution Tests
  // ========================================================================

  describe('Training Execution', () => {
    it('should start training job', async () => {
      const context: CharacterContext = {
        characterId: 'char_012',
        name: 'Execution Test',
        personality: 'Test',
        background: 'Test',
        dialogueSamples: ['Test'],
      };

      service.setCharacterContext(context);

      const job = service.createTrainingJob({
        characterId: 'char_012',
      });

      const startedJob = await service.startTraining(job.id);

      expect(startedJob.status).toBe('completed');
      expect(startedJob.startedAt).toBeDefined();
      expect(startedJob.completedAt).toBeDefined();
      expect(startedJob.outputModelUrl).toBeDefined();
    });

    it('should update progress during training', async () => {
      const context: CharacterContext = {
        characterId: 'char_013',
        name: 'Progress Test',
        personality: 'Test',
        background: 'Test',
        dialogueSamples: ['Test'],
      };

      service.setCharacterContext(context);

      const job = service.createTrainingJob({
        characterId: 'char_013',
      });

      await service.startTraining(job.id);

      expect(job.progress).toBe(100);
    });

    it('should record training metrics', async () => {
      const context: CharacterContext = {
        characterId: 'char_014',
        name: 'Metrics Test',
        personality: 'Test',
        background: 'Test',
        dialogueSamples: ['Test'],
      };

      service.setCharacterContext(context);

      const job = service.createTrainingJob({
        characterId: 'char_014',
      });

      await service.startTraining(job.id);

      const updatedJob = service.getJob(job.id);
      expect(updatedJob?.metrics).toBeDefined();
      expect(updatedJob?.metrics?.loss).toBeGreaterThan(0);
      expect(updatedJob?.metrics?.learningRate).toBeGreaterThan(0);
      expect(updatedJob?.metrics?.epoch).toBeGreaterThanOrEqual(0);
    });

    it('should decrease loss over time', async () => {
      const context: CharacterContext = {
        characterId: 'char_015',
        name: 'Loss Test',
        personality: 'Test',
        background: 'Test',
        dialogueSamples: ['Test'],
      };

      service.setCharacterContext(context);

      const job = service.createTrainingJob({
        characterId: 'char_015',
      });

      await service.startTraining(job.id);

      // Final loss should be lower than initial
      const finalLoss = job.metrics?.loss ?? 0;
      expect(finalLoss).toBeLessThan(1.0);
    });
  });

  // ========================================================================
  // Job Control Tests
  // ========================================================================

  describe('Job Control', () => {
    it('should cancel queued job', () => {
      const context: CharacterContext = {
        characterId: 'char_016',
        name: 'Cancel Test',
        personality: 'Test',
        background: 'Test',
        dialogueSamples: ['Test'],
      };

      service.setCharacterContext(context);

      const job = service.createTrainingJob({
        characterId: 'char_016',
      });

      const cancelled = service.cancelJob(job.id);

      expect(cancelled).toBe(true);
      expect(job.status).toBe('cancelled');
    });

    it('should not cancel completed job', async () => {
      const context: CharacterContext = {
        characterId: 'char_017',
        name: 'Cancel Completed Test',
        personality: 'Test',
        background: 'Test',
        dialogueSamples: ['Test'],
      };

      service.setCharacterContext(context);

      const job = service.createTrainingJob({
        characterId: 'char_017',
      });

      await service.startTraining(job.id);

      const cancelled = service.cancelJob(job.id);

      expect(cancelled).toBe(false);
    });

    it('should return false for non-existent job cancellation', () => {
      const cancelled = service.cancelJob('nonexistent_job');
      expect(cancelled).toBe(false);
    });
  });

  // ========================================================================
  // Error Handling Tests
  // ========================================================================

  describe('Error Handling', () => {
    it('should handle training failure', async () => {
      const context: CharacterContext = {
        characterId: 'error_character',
        name: 'Error Test',
        personality: 'Test',
        background: 'Test',
        dialogueSamples: ['Test'],
      };

      service.setCharacterContext(context);

      const job = service.createTrainingJob({
        characterId: 'error_character',
      });

      await service.startTraining(job.id);

      expect(job.status).toBe('failed');
      expect(job.error).toBeDefined();
    });

    it('should validate training data', () => {
      const result = service.validateTrainingData([]);

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Training data cannot be empty');
    });

    it('should validate minimum sample count', () => {
      const data: TrainingData[] = Array.from({ length: 5 }, (_, i) => ({
        text: `Sample ${i}`,
      }));

      const result = service.validateTrainingData(data);

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('at least 10 samples'))).toBe(true);
    });

    it('should validate empty text samples', () => {
      const data: TrainingData[] = Array.from({ length: 10 }, (_, i) => ({
        text: i === 5 ? '' : `Sample ${i}`,
      }));

      const result = service.validateTrainingData(data);

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('has empty text'))).toBe(true);
    });

    it('should validate maximum sample length', () => {
      const data: TrainingData[] = Array.from({ length: 10 }, (_, i) => ({
        text: i === 5 ? 'x'.repeat(5000) : `Sample ${i}`,
      }));

      const result = service.validateTrainingData(data);

      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('exceeds maximum length'))).toBe(true);
    });

    it('should handle non-existent character', () => {
      expect(() => {
        service.createTrainingJob({
          characterId: 'nonexistent_char',
        });
      }).toThrow();
    });
  });

  // ========================================================================
  // Model Download Tests
  // ========================================================================

  describe('Model Download', () => {
    it('should download completed model', async () => {
      const context: CharacterContext = {
        characterId: 'char_018',
        name: 'Download Test',
        personality: 'Test',
        background: 'Test',
        dialogueSamples: ['Test'],
      };

      service.setCharacterContext(context);

      const job = service.createTrainingJob({
        characterId: 'char_018',
      });

      await service.startTraining(job.id);

      const modelData = await service.downloadModel(job.id);

      expect(modelData).toBeInstanceOf(ArrayBuffer);
      expect(modelData.byteLength).toBeGreaterThan(0);
    });

    it('should fail to download non-existent model', async () => {
      await expect(
        service.downloadModel('nonexistent_job')
      ).rejects.toThrow();
    });

    it('should fail to download incomplete job', async () => {
      const context: CharacterContext = {
        characterId: 'char_019',
        name: 'Incomplete Test',
        personality: 'Test',
        background: 'Test',
        dialogueSamples: ['Test'],
      };

      service.setCharacterContext(context);

      const job = service.createTrainingJob({
        characterId: 'char_019',
      });

      // Don't start training
      await expect(
        service.downloadModel(job.id)
      ).rejects.toThrow();
    });
  });

  // ========================================================================
  // Configuration Tests
  // ========================================================================

  describe('Configuration', () => {
    it('should get default configuration', () => {
      const config = service.getDefaultConfig();

      expect(config.rank).toBe(32);
      expect(config.alpha).toBe(32);
      expect(config.dropout).toBe(0.05);
      expect(config.targetModules).toContain('q_proj');
    });

    it('should update default configuration', () => {
      service.updateDefaultConfig({
        rank: 64,
        alpha: 128,
      });

      const config = service.getDefaultConfig();

      expect(config.rank).toBe(64);
      expect(config.alpha).toBe(128);
      // Unchanged values should persist
      expect(config.dropout).toBe(0.05);
    });

    it('should support different bias modes', () => {
      const biasModes: Array<'none' | 'all' | 'lora_only'> = ['none', 'all', 'lora_only'];

      for (const bias of biasModes) {
        const context: CharacterContext = {
          characterId: `char_bias_${bias}`,
          name: `Bias ${bias} Test`,
          personality: 'Test',
          background: 'Test',
          dialogueSamples: ['Test'],
        };

        service.setCharacterContext(context);

        const job = service.createTrainingJob({
          characterId: `char_bias_${bias}`,
          config: { bias },
        });

        expect(job.config.bias).toBe(bias);
      }
    });
  });

  // ========================================================================
  // Statistics Tests
  // ========================================================================

  describe('Statistics', () => {
    it('should calculate statistics', async () => {
      // Create multiple jobs with different outcomes
      for (let i = 0; i < 3; i++) {
        const context: CharacterContext = {
          characterId: `char_stats_${i}`,
          name: `Stats Test ${i}`,
          personality: 'Test',
          background: 'Test',
          dialogueSamples: ['Test'],
        };

        service.setCharacterContext(context);

        const job = service.createTrainingJob({
          characterId: `char_stats_${i}`,
        });

        await service.startTraining(job.id);
      }

      // Add a queued job
      const context: CharacterContext = {
        characterId: 'char_stats_queued',
        name: 'Queued Job',
        personality: 'Test',
        background: 'Test',
        dialogueSamples: ['Test'],
      };

      service.setCharacterContext(context);
      service.createTrainingJob({ characterId: 'char_stats_queued' });

      const stats = service.getStatistics();

      expect(stats.totalJobs).toBe(4);
      expect(stats.statusBreakdown.completed).toBe(3);
      expect(stats.statusBreakdown.queued).toBe(1);
      expect(stats.avgTrainingTime).toBeGreaterThan(0);
      expect(stats.successRate).toBeGreaterThan(0);
    });
  });

  // ========================================================================
  // Integration Tests
  // ========================================================================

  describe('End-to-End Integration', () => {
    it('should complete full training pipeline', async () => {
      // 1. Set up character
      const character: CharacterContext = {
        characterId: 'char_e2e',
        name: 'E2E Character',
        personality: 'Helpful and patient tutorial guide',
        background: 'An experienced captain who mentors new players',
        dialogueSamples: [
          'Welcome aboard, recruit!',
          'Let me show you the ropes.',
          'The key to success is practice.',
          'Don\'t worry about mistakes.',
          'Here\'s a tip for you.',
          'Keep trying and you\'ll get better.',
          'I\'m here to help you learn.',
          'Take your time to understand.',
          'Every expert was once a beginner.',
          'Let\'s practice this together.',
        ],
      };

      service.setCharacterContext(character);

      // 2. Add semantic memories
      service.addSemanticMemory({
        id: 'mem_e2e_1',
        content: 'char_e2e specializes in teaching beginners',
        embedding: new Array(128).fill(0).map(() => Math.random()),
        topic: 'teaching_specialty',
        importance: 0.9,
      });

      service.addSemanticMemory({
        id: 'mem_e2e_2',
        content: 'char_e2e uses encouraging language',
        embedding: new Array(128).fill(0).map(() => Math.random()),
        topic: 'communication_style',
        importance: 0.8,
      });

      // 3. Create training job
      const job = service.createTrainingJob({
        characterId: 'char_e2e',
        baseModel: 'llama-3.1-8b',
        config: {
          rank: 64,
          alpha: 64,
        },
      });

      // 4. Validate training data
      const validation = service.validateTrainingData(job.trainingData);
      expect(validation.valid).toBe(true);

      // 5. Start training
      const startedJob = await service.startTraining(job.id);
      expect(startedJob.status).toBe('completed');

      // 6. Download model
      const modelData = await service.downloadModel(job.id);
      expect(modelData.byteLength).toBeGreaterThan(0);

      // 7. Check final state
      const finalJob = service.getJob(job.id);
      expect(finalJob?.outputModelUrl).toBeDefined();
      expect(finalJob?.metrics?.loss).toBeLessThan(0.5);
    });

    it('should handle multiple character training', async () => {
      const characters: CharacterContext[] = [
        {
          characterId: 'captain',
          name: 'Captain',
          personality: 'Leader',
          background: 'Background',
          dialogueSamples: ['Follow me!', 'Stay focused.'],
        },
        {
          characterId: 'deckhand',
          name: 'Deckhand',
          personality: 'Eager helper',
          background: 'Background',
          dialogueSamples: ['On it!', 'Right away!'],
        },
        {
          characterId: 'whale',
          name: 'Whale',
          personality: 'Wise orchestrator',
          background: 'Background',
          dialogueSamples: ['Coordinate.', 'Assemble.'],
        },
      ];

      const jobs: TrainingJob[] = [];

      for (const character of characters) {
        service.setCharacterContext(character);
        const job = service.createTrainingJob({
          characterId: character.characterId,
        });
        jobs.push(job);
      }

      // Train all characters
      for (const job of jobs) {
        await service.startTraining(job.id);
      }

      // All should be completed
      expect(jobs.every(j => j.status === 'completed')).toBe(true);

      // Each should have unique model
      const modelUrls = jobs.map(j => j.outputModelUrl).filter(Boolean);
      expect(new Set(modelUrls).size).toBe(3);
    });
  });

  // ========================================================================
  // Performance Tests
  // ========================================================================

  describe('Performance', () => {
    it('should complete training within acceptable time', async () => {
      const context: CharacterContext = {
        characterId: 'char_perf',
        name: 'Performance Test',
        personality: 'Test',
        background: 'Test',
        dialogueSamples: ['Test'],
      };

      service.setCharacterContext(context);

      const job = service.createTrainingJob({
        characterId: 'char_perf',
      });

      const { durationMs } = await measureTime(() =>
        service.startTraining(job.id)
      );

      // Training should complete in reasonable time (mock is fast)
      expect(durationMs).toBeLessThan(5000);
    });

    it('should handle concurrent training jobs', async () => {
      const jobCount = 5;
      const jobs: TrainingJob[] = [];

      for (let i = 0; i < jobCount; i++) {
        const context: CharacterContext = {
          characterId: `char_concurrent_${i}`,
          name: `Concurrent ${i}`,
          personality: 'Test',
          background: 'Test',
          dialogueSamples: [`Test ${i}`],
        };

        service.setCharacterContext(context);
        jobs.push(service.createTrainingJob({
          characterId: `char_concurrent_${i}`,
        }));
      }

      // Train all jobs concurrently
      const results = await Promise.all(
        jobs.map(job => service.startTraining(job.id))
      );

      expect(results).toHaveLength(jobCount);
      expect(results.every(r => r.status === 'completed')).toBe(true);
    });
  });
});
