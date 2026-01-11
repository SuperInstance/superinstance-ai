/**
 * LoRA Training Worker - Type Definitions
 *
 * Stage 3: PEFT Training for LoRA Training Pipeline
 * Training job queue with local RTX and cloud training options.
 */

// ============================================================================
// Training Job Types
// ============================================================================

export interface TrainingJob {
  jobId: string;
  characterId: string;
  characterVersion: number;
  baseModel: string;
  trainingConfig: LoRATrainingConfig;
  trainingDataCount: number;
  trainTestSplit: number;
  status: TrainingJobStatus;
  priority: number;
  submittedAt: number;
  startedAt?: number;
  completedAt?: number;
  trainingLocation?: TrainingLocation;
  workerId?: string;
  outputAdapterId?: string;
  validationMetrics?: ValidationMetrics;
  errorMessage?: string;
}

export type TrainingJobStatus =
  | 'pending'
  | 'queued'
  | 'running'
  | 'completed'
  | 'failed'
  | 'validating'
  | 'approved'
  | 'rejected';

export type TrainingLocation = 'local' | 'cloudflare' | 'aws' | 'gcp' | 'azure';

// ============================================================================
// LoRA Training Configuration
// ============================================================================

export interface LoRATrainingConfig {
  // LoRA hyperparameters
  rank: number; // 8-64, default 16
  alpha: number; // Usually 2x rank, default 32
  dropout: number; // 0.0-0.1, default 0.05
  targetModules: string[]; // ["q_proj", "v_proj"] for attention

  // Training parameters
  epochs: number; // 1-5, default 3
  batchSize: number; // 4-32, default 16
  learningRate: number; // 1e-5 to 1e-3, default 2e-4
  warmupSteps: number; // 5-10% of total steps
  maxSteps?: number; // Calculated from data size

  // Data settings
  trainTestSplit: number; // 0.8-0.95, default 0.9
  minQualityScore: number; // 0.5-0.9, default 0.7

  // Validation
  validationInterval: number; // Steps between validation
  earlyStoppingPatience: number; // 3-10, default 5

  // Hardware
  device: 'cpu' | 'cuda' | 'mps';
  mixedPrecision: boolean; // fp16/bf16
  gradientCheckpointing: boolean;

  // Output
  outputFormat: 'safetensors' | 'pt';
}

export const DEFAULT_TRAINING_CONFIG: LoRATrainingConfig = {
  rank: 16,
  alpha: 32,
  dropout: 0.05,
  targetModules: ['q_proj', 'v_proj'],
  epochs: 3,
  batchSize: 16,
  learningRate: 2e-4,
  warmupSteps: 100,
  trainTestSplit: 0.9,
  minQualityScore: 0.7,
  validationInterval: 500,
  earlyStoppingPatience: 5,
  device: 'cuda',
  mixedPrecision: true,
  gradientCheckpointing: true,
  outputFormat: 'safetensors',
};

// ============================================================================
// Validation Metrics
// ============================================================================

export interface ValidationMetrics {
  loss: {
    train: number;
    validation: number;
    final: number;
  };
  perplexity: {
    train: number;
    validation: number;
  };
  accuracy?: number;
  sampleScores: SampleScore[];
  latencyIncreasePercent: number;
  errorRate: number;
  estimatedCost: number;
}

export interface SampleScore {
  sampleId: string;
  prompt: string;
  response: string;
  score: number; // 0-1
  reason: string;
}

// ============================================================================
// Training Metrics (during training)
// ============================================================================

export interface TrainingProgress {
  jobId: string;
  currentEpoch: number;
  totalEpochs: number;
  currentStep: number;
  totalSteps: number;
  currentLoss: number;
  learningRate: number;
  elapsedSeconds: number;
  estimatedSecondsRemaining: number;
}

// ============================================================================
// Adapter Types
// ============================================================================

export interface LoRAAdapter {
  adapterId: string;
  characterId: string;
  characterVersion: number;
  baseModel: string;
  rank: number;
  alpha: number;
  dropout: number;
  targetModules: string[];
  r2Key: string;
  fileSizeBytes?: number;
  trainingJobId: string;
  validationMetrics?: ValidationMetrics;
  trainingMetrics?: TrainingMetrics;
  isActive: boolean;
  isCanary: boolean;
  canaryPercentage: number;
  createdAt: number;
  promotedAt?: number;
  deprecatedAt?: number;
}

export interface TrainingMetrics {
  epochs: number;
  steps: number;
  trainingTime: number; // milliseconds
  finalTrainLoss: number;
  gpuUtilized?: string;
  peakMemoryGB?: number;
  samplesPerSecond?: number;
}

// ============================================================================
// Request/Response Types
// ============================================================================

export interface SubmitTrainingJobRequest {
  characterId: string;
  baseModel: string;
  trainingConfig?: Partial<LoRATrainingConfig>;
  trainingDataCount?: number;
  priority?: number;
  trainingLocation?: TrainingLocation;
}

export interface SubmitTrainingJobResponse {
  jobId: string;
  status: TrainingJobStatus;
  estimatedStartAt?: number;
  estimatedCompletionAt?: number;
  queuePosition?: number;
}

export interface TrainingJobResponse {
  job: TrainingJob;
  progress?: TrainingProgress;
  logs?: TrainingLog[];
}

export interface TrainingLog {
  timestamp: number;
  level: 'info' | 'warning' | 'error';
  message: string;
  details?: unknown;
}

export interface ValidateAdapterRequest {
  adapterId: string;
  testSamples?: TestSample[];
  runBenchmark?: boolean;
}

export interface TestSample {
  prompt: string;
  expectedResponse?: string;
}

export interface ValidateAdapterResponse {
  adapterId: string;
  passed: boolean;
  metrics: ValidationMetrics;
  recommendations: string[];
  canPromote: boolean;
}

export interface PromoteAdapterRequest {
  adapterId: string;
  canary?: boolean;
  canaryPercentage?: number;
}

// ============================================================================
// Queue Management
// ============================================================================

export interface QueueStatus {
  pendingJobs: number;
  runningJobs: number;
  completedJobs: number;
  failedJobs: number;
  workers: WorkerStatus[];
}

export interface WorkerStatus {
  workerId: string;
  status: 'idle' | 'busy' | 'offline';
  currentJob?: string;
  capabilities: WorkerCapabilities;
  lastHeartbeat: number;
}

export interface WorkerCapabilities {
  supportedModels: string[];
  maxRank: number;
  gpuMemoryGB: number;
  trainingLocation: TrainingLocation;
}

// ============================================================================
// Training Script Types (for local RTX training)
// ============================================================================

export interface TrainingScript {
  scriptId: string;
  characterId: string;
  jobId: string;
  pythonScript: string;
  requirements: string[];
  datasetUrl: string;
  outputConfig: {
    r2Bucket: string;
    r2Key: string;
  };
}

// ============================================================================
// Environment Types
// ============================================================================

export interface Env {
  DB: D1Database;
  R2: R2Bucket;
  CACHE?: KVNamespace;
  QUEUE?: Queue;
  OPENAI_API_KEY?: string;
  ENVIRONMENT?: 'development' | 'production';
}
