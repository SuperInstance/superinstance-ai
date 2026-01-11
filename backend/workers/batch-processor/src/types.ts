/**
 * Batch Processing Worker - Type Definitions
 *
 * Comprehensive type system for intelligent batching of AI requests.
 * Supports multiple batching strategies for cost optimization.
 *
 * @module types
 */

// ============================================================================
// Core Batch Types
// ============================================================================

/**
 * Represents a task that can be batched with other similar tasks.
 * A task is a unit of work that requires AI processing.
 */
export interface Task {
  /** Unique identifier for this task */
  id: string;
  /** Type of task (determines batching compatibility) */
  type: TaskType;
  /** Model/provider to use for this task */
  model: string;
  /** Input data for the task (prompt, context, etc.) */
  input: TaskInput;
  /** Priority level for processing */
  priority: TaskPriority;
  /** Maximum acceptable latency in milliseconds */
  maxLatency?: number;
  /** Estimated cost if processed individually */
  estimatedCost: number;
  /** Callback URL for results (optional, supports polling) */
  callbackUrl?: string;
  /** Additional metadata for batching logic */
  metadata?: Record<string, unknown>;
}

/**
 * Task types that can be batched together.
 * Tasks of the same type are eligible for similar-task batching.
 */
export type TaskType =
  | 'chat-completion'
  | 'embedding'
  | 'image-generation'
  | 'text-completion'
  | 'code-completion'
  | 'classification'
  | 'summarization'
  | 'translation'
  | 'analysis';

/**
 * Task priority levels affecting batch ordering.
 */
export type TaskPriority = 'low' | 'normal' | 'high' | 'urgent';

/**
 * Input data for different task types.
 */
export type TaskInput =
  | ChatCompletionInput
  | EmbeddingInput
  | ImageGenerationInput
  | TextCompletionInput
  | CodeCompletionInput
  | ClassificationInput
  | SummarizationInput
  | TranslationInput
  | AnalysisInput;

/**
 * Chat completion input.
 */
export interface ChatCompletionInput {
  type: 'chat-completion';
  messages: Array<{
    role: 'system' | 'user' | 'assistant';
    content: string;
  }>;
  maxTokens?: number;
  temperature?: number;
  systemPrompt?: string;
}

/**
 * Embedding input.
 */
export interface EmbeddingInput {
  type: 'embedding';
  text: string | string[];
  model?: string;
  dimensions?: number;
}

/**
 * Image generation input.
 */
export interface ImageGenerationInput {
  type: 'image-generation';
  prompt: string;
  negativePrompt?: string;
  width?: number;
  height?: number;
  steps?: number;
  guidanceScale?: number;
}

/**
 * Text completion input.
 */
export interface TextCompletionInput {
  type: 'text-completion';
  prompt: string;
  maxTokens?: number;
  temperature?: number;
  stopSequences?: string[];
}

/**
 * Code completion input.
 */
export interface CodeCompletionInput {
  type: 'code-completion';
  prefix: string;
  suffix?: string;
  language?: string;
  maxTokens?: number;
  temperature?: number;
}

/**
 * Classification input.
 */
export interface ClassificationInput {
  type: 'classification';
  text: string;
  labels?: string[];
  multiLabel?: boolean;
}

/**
 * Summarization input.
 */
export interface SummarizationInput {
  type: 'summarization';
  text: string;
  maxLength?: number;
  style?: 'concise' | 'detailed' | 'bullet-points';
}

/**
 * Translation input.
 */
export interface TranslationInput {
  type: 'translation';
  text: string;
  sourceLanguage?: string;
  targetLanguage: string;
}

/**
 * Analysis input (general purpose).
 */
export interface AnalysisInput {
  type: 'analysis';
  text: string;
  analysisType?: string;
  options?: Record<string, unknown>;
}

// ============================================================================
// Batch Strategy Types
// ============================================================================

/**
 * Defines a batching strategy for optimizing API calls.
 */
export interface BatchStrategy {
  /** Unique strategy identifier */
  name: string;
  /** Human-readable description */
  description: string;
  /** Maximum time to wait before processing (milliseconds) */
  maxWait: number;
  /** Maximum number of tasks in a single batch */
  maxBatch: number;
  /** Minimum cost threshold to trigger batching */
  costThreshold: number;
  /** Estimated cost savings percentage */
  estimatedSavings: number;
  /** Compatible task types for this strategy */
  compatibleTaskTypes: TaskType[];
  /** Priority multiplier for batch selection */
  priorityMultiplier: number;
  /** Whether this strategy is enabled */
  enabled: boolean;
}

/**
 * Strategy configuration for runtime behavior.
 */
export interface StrategyConfig {
  /** Whether the strategy is active */
  enabled: boolean;
  /** Override for max wait time */
  maxWait?: number;
  /** Override for max batch size */
  maxBatch?: number;
  /** Override for cost threshold */
  costThreshold?: number;
  /** Custom strategy parameters */
  params?: Record<string, unknown>;
}

// ============================================================================
// Batch Queue Types
// ============================================================================

/**
 * A task in the batch queue.
 */
export interface BatchTask extends Task {
  /** Queue entry identifier */
  queueId: string;
  /** User ID who submitted the task */
  userId: string;
  /** Assigned strategy for this task */
  strategy: string;
  /** Timestamp when task was added to queue */
  addedAt: number;
  /** Timestamp when batch should be processed at latest */
  deadline: number;
  /** Current status in queue */
  status: QueueStatus;
  /** ID of the batch this task belongs to (if assigned) */
  batchId?: string;
  /** Number of retry attempts */
  retries: number;
  /** Error message if processing failed */
  error?: string;
}

/**
 * Status of a task in the queue.
 */
export type QueueStatus = 'pending' | 'batched' | 'processing' | 'completed' | 'failed' | 'expired';

/**
 * A batch of tasks to be processed together.
 */
export interface Batch {
  /** Unique batch identifier */
  id: string;
  /** Strategy used for this batch */
  strategy: string;
  /** Tasks in this batch */
  tasks: BatchTask[];
  /** Batch status */
  status: BatchStatus;
  /** Timestamp when batch was created */
  createdAt: number;
  /** Timestamp when batch started processing */
  startedAt?: number;
  /** Timestamp when batch completed processing */
  completedAt?: number;
  /** Expected completion time */
  expectedCompletion?: number;
  /** Total estimated cost if processed individually */
  individualCost: number;
  /** Actual cost of batched processing */
  batchCost?: number;
  /** Calculated savings */
  savings?: number;
  /** Processing metadata */
  metadata: BatchMetadata;
  /** Result data (when completed) */
  results?: TaskResult[];
}

/**
 * Status of a batch.
 */
export type BatchStatus =
  | 'pending'
  | 'ready'
  | 'processing'
  | 'completed'
  | 'partial'
  | 'failed'
  | 'cancelled';

/**
 * Metadata attached to a batch.
 */
export interface BatchMetadata {
  /** User IDs in this batch */
  userIds: string[];
  /** Task types in this batch */
  taskTypes: TaskType[];
  /** Models required for this batch */
  models: string[];
  /** Priority level of this batch */
  priority: TaskPriority;
  /** Expected latency for this batch */
  expectedLatency: number;
  /** Number of tasks in batch */
  taskCount: number;
  /** Whether this is a spot GPU batch */
  isSpotBatch: boolean;
  /** Batch size in bytes (estimated) */
  estimatedSizeBytes: number;
}

// ============================================================================
// Result Types
// ============================================================================

/**
 * Result from processing a single task.
 */
export interface TaskResult {
  /** Task ID */
  taskId: string;
  /** Whether processing was successful */
  success: boolean;
  /** Result data (varies by task type) */
  data?: unknown;
  /** Error message if failed */
  error?: string;
  /** Actual cost of processing this task */
  cost: number;
  /** Processing time in milliseconds */
  processingTime: number;
  /** Token usage if applicable */
  tokenUsage?: TokenUsage;
  /** Additional metadata */
  metadata?: Record<string, unknown>;
}

/**
 * Token usage statistics.
 */
export interface TokenUsage {
  /** Input tokens consumed */
  inputTokens: number;
  /** Output tokens consumed */
  outputTokens: number;
  /** Total tokens */
  totalTokens: number;
  /** Cost per million tokens */
  costPerMillion: number;
}

/**
 * Result from processing an entire batch.
 */
export interface BatchResult {
  /** Batch ID */
  batchId: string;
  /** Strategy used */
  strategy: string;
  /** All task results */
  results: TaskResult[];
  /** Number of successful tasks */
  successCount: number;
  /** Number of failed tasks */
  failureCount: number;
  /** Actual cost of batch processing */
  actualCost: number;
  /** Cost if processed individually */
  individualCost: number;
  /** Calculated savings */
  savings: number;
  /** Savings percentage */
  savingsPercentage: number;
  /** Total processing time in milliseconds */
  processingTime: number;
  /** Average processing time per task */
  avgProcessingTime: number;
  /** Batch status */
  status: BatchStatus;
  /** Timestamps */
  timestamps: {
    createdAt: number;
    startedAt: number;
    completedAt: number;
  };
}

// ============================================================================
// Spot GPU Types
// ============================================================================

/**
 * Configuration for spot GPU batch processing.
 */
export interface SpotGPUBatchConfig {
  /** Whether spot GPU is enabled */
  enabled: boolean;
  /** Preferred time window for spot processing (hours 0-23) */
  preferredHours: number[];
  /** Maximum wait time for spot availability (milliseconds) */
  maxWaitTime: number;
  /** Maximum batch size for spot processing */
  maxBatchSize: number;
  /** Minimum cost threshold for spot consideration */
  minCostThreshold: number;
  /** Fallback to on-demand if spot unavailable */
  allowOnDemandFallback: boolean;
  /** Region preference for spot instances */
  preferredRegions: string[];
}

/**
 * Spot GPU batch queue entry.
 */
export interface SpotGPUQueueEntry {
  /** Unique identifier */
  id: string;
  /** User ID */
  userId: string;
  /** Batch to process on spot */
  batch: Batch;
  /** Queue entry timestamp */
  queuedAt: number;
  /** Desired processing time */
  desiredTime: number;
  /** Latest acceptable processing time */
  deadline: number;
  /** Current status */
  status: SpotStatus;
  /** Assigned spot instance (if any) */
  instanceId?: string;
  /** Region preference */
  region?: string;
}

/**
 * Status of a spot GPU queue entry.
 */
export type SpotStatus = 'queued' | 'scheduled' | 'running' | 'completed' | 'failed' | 'expired';

// ============================================================================
// Aggregation Types
// ============================================================================

/**
 * Group of similar tasks that can be aggregated.
 */
export interface TaskGroup {
  /** Group identifier */
  id: string;
  /** Key that groups these tasks */
  groupKey: string;
  /** Task type for this group */
  taskType: TaskType;
  /** Model to use */
  model: string;
  /** Tasks in this group */
  tasks: BatchTask[];
  /** Total estimated individual cost */
  individualCost: number;
  /** Estimated batch cost */
  batchCost: number;
  /** Estimated savings */
  savings: number;
  /** Priority of this group */
  priority: TaskPriority;
  /** Earliest deadline in group */
  earliestDeadline: number;
  /** Whether group is ready for processing */
  ready: boolean;
}

/**
 * Aggregation configuration.
 */
export interface AggregationConfig {
  /** Whether aggregation is enabled */
  enabled: boolean;
  /** Minimum similarity threshold (0-1) */
  minSimilarity: number;
  /** Maximum group size */
  maxGroupSize: number;
  /** Maximum wait for aggregation */
  maxWaitTime: number;
  /** Whether to aggregate across users */
  crossUserAggregation: boolean;
}

// ============================================================================
// Statistics and Analytics Types
// ============================================================================

/**
 * Batch processing statistics.
 */
export interface BatchStatistics {
  /** Total batches processed */
  totalBatches: number;
  /** Total tasks processed */
  totalTasks: number;
  /** Total cost savings */
  totalSavings: number;
  /** Average savings percentage */
  avgSavingsPercentage: number;
  /** Batches by strategy */
  batchesByStrategy: Record<string, number>;
  /** Tasks by type */
  tasksByType: Record<string, number>;
  /** Average processing time */
  avgProcessingTime: number;
  /** Success rate */
  successRate: number;
  /** Current queue size */
  queueSize: number;
  /** Active batches */
  activeBatches: number;
}

/**
 * Per-user batch statistics.
 */
export interface UserBatchStats {
  /** User ID */
  userId: string;
  /** Total tasks submitted */
  totalTasks: number;
  /** Tasks completed */
  tasksCompleted: number;
  /** Tasks failed */
  tasksFailed: number;
  /** Total cost incurred */
  totalCost: number;
  /** Total savings achieved */
  totalSavings: number;
  /** Average savings percentage */
  avgSavingsPercentage: number;
  /** Preferred strategies */
  preferredStrategies: string[];
  /** Most common task types */
  commonTaskTypes: TaskType[];
}

/**
 * Strategy performance metrics.
 */
export interface StrategyPerformance {
  /** Strategy name */
  strategy: string;
  /** Number of batches processed */
  batchCount: number;
  /** Number of tasks processed */
  taskCount: number;
  /** Average batch size */
  avgBatchSize: number;
  /** Average savings percentage */
  avgSavingsPercentage: number;
  /** Average processing time */
  avgProcessingTime: number;
  /** Success rate */
  successRate: number;
  /** Total savings */
  totalSavings: number;
}

// ============================================================================
// Request/Response Types
// ============================================================================

/**
 * Request to add a task to the batch queue.
 */
export interface AddTaskRequest {
  /** Task to batch */
  task: Task;
  /** User ID */
  userId: string;
  /** Strategy to use (optional: auto-select) */
  strategy?: string;
  /** Maximum wait time (overrides strategy default) */
  maxWait?: number;
  /** Priority (overrides task default) */
  priority?: TaskPriority;
}

/**
 * Response when adding a task to the queue.
 */
export interface AddTaskResponse {
  /** Queue entry ID */
  queueId: string;
  /** Task ID */
  taskId: string;
  /** Assigned batch ID (if immediately batched) */
  batchId?: string;
  /** Estimated completion time */
  estimatedCompletion: number;
  /** Strategy assigned */
  strategy: string;
  /** Expected savings */
  expectedSavings: number;
}

/**
 * Request to process a batch immediately.
 */
export interface ProcessBatchRequest {
  /** Batch ID to process */
  batchId: string;
  /** Force processing even if not full */
  force?: boolean;
  /** Priority boost for this processing */
  priority?: TaskPriority;
}

/**
 * Response for batch processing.
 */
export interface ProcessBatchResponse {
  /** Batch ID */
  batchId: string;
  /** Processing status */
  status: BatchStatus;
  /** Results (if available) */
  results?: BatchResult;
  /** Message */
  message: string;
}

/**
 * Request to queue for spot GPU processing.
 */
export interface QueueSpotRequest {
  /** Batch or tasks to process on spot */
  batchId?: string;
  tasks?: Task[];
  /** User ID */
  userId: string;
  /** Desired processing time (optional) */
  desiredTime?: number;
  /** Maximum deadline */
  deadline: number;
  /** Region preference */
  region?: string;
  /** Allow on-demand fallback */
  allowFallback?: boolean;
}

/**
 * Response for spot GPU queue.
 */
export interface QueueSpotResponse {
  /** Queue entry ID */
  queueId: string;
  /** Status */
  status: SpotStatus;
  /** Estimated processing time */
  estimatedProcessingTime: number;
  /** Expected savings */
  expectedSavings: number;
  /** Message */
  message: string;
}

/**
 * Batch status query response.
 */
export interface BatchStatusResponse {
  /** Batch ID */
  batchId: string;
  /** Status */
  status: BatchStatus;
  /** Task count */
  taskCount: number;
  /** Completed tasks */
  completedCount: number;
  /** Failed tasks */
  failedCount: number;
  /** Current savings */
  savings?: number;
  /** Timestamps */
  timestamps: {
    createdAt: number;
    startedAt?: number;
    completedAt?: number;
    expectedCompletion?: number;
  };
}

/**
 * Available strategies response.
 */
export interface StrategiesResponse {
  /** All available strategies */
  strategies: BatchStrategy[];
  /** Currently active strategies */
  activeStrategies: string[];
  /** Recommended strategy for each task type */
  recommendations: Record<TaskType, string>;
}

// ============================================================================
// Environment Types
// ============================================================================

/**
 * Cloudflare Worker environment bindings.
 */
export interface Env {
  /** D1 Database for batch tracking */
  DB?: D1Database;

  /** KV Namespace for caching */
  BATCH_CACHE?: KVNamespace;

  /** Durable Object for batch coordination */
  BATCH_COORDINATOR?: DurableObjectNamespace;

  /** Environment variables */
  ENVIRONMENT?: string;
  LOG_LEVEL?: string;

  /** Batch configuration */
  MAX_BATCH_SIZE?: string;
  DEFAULT_MAX_WAIT?: string;
  ENABLE_SPOT_GPU?: string;
  SPOT_PREFERRED_HOURS?: string;

  /** Multi-model router URL */
  MULTI_MODEL_ROUTER_URL?: string;
  GPU_ORCHESTRATOR_URL?: string;

  /** API keys for various providers */
  ANTHROPIC_API_KEY?: string;
  OPENAI_API_KEY?: string;
  DEEPSEEK_API_KEY?: string;
  ZHIPU_API_KEY?: string;
}

// ============================================================================
// D1 Database Row Types
// ============================================================================

/**
 * Raw batch queue row from D1.
 */
export interface BatchQueueRow {
  id: string;
  user_id: string;
  task_id: string;
  task_type: string;
  task_data: string;
  strategy: string;
  priority: string;
  status: string;
  batch_id: string | null;
  added_at: number;
  deadline: number;
  estimated_cost: number;
  retries: number;
  error_message: string | null;
  metadata: string | null;
}

/**
 * Raw batch row from D1.
 */
export interface BatchRow {
  id: string;
  strategy: string;
  status: string;
  created_at: number;
  started_at: number | null;
  completed_at: number | null;
  expected_completion: number | null;
  individual_cost: number;
  batch_cost: number | null;
  savings: number | null;
  task_count: number;
  metadata: string | null;
}

/**
 * Raw spot queue row from D1.
 */
export interface SpotQueueRow {
  id: string;
  user_id: string;
  batch_id: string;
  batch_data: string;
  queued_at: number;
  desired_time: number | null;
  deadline: number;
  status: string;
  instance_id: string | null;
  region: string | null;
}

/**
 * Raw statistics row from D1.
 */
export interface BatchStatsRow {
  id: string;
  user_id: string | null;
  stat_date: string;
  total_batches: number;
  total_tasks: number;
  total_savings: number;
  avg_savings_percentage: number;
  avg_processing_time: number;
  success_rate: number;
  breakdown: string | null;
}

// ============================================================================
// Error Types
// ============================================================================

/**
 * Batch processing error.
 */
export class BatchError extends Error {
  constructor(
    message: string,
    public code: BatchErrorCode,
    public details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'BatchError';
  }
}

/**
 * Error codes for batch operations.
 */
export type BatchErrorCode =
  | 'INVALID_TASK'
  | 'INVALID_STRATEGY'
  | 'QUEUE_FULL'
  | 'BATCH_NOT_FOUND'
  | 'BATCH_EXPIRED'
  | 'PROCESSING_FAILED'
  | 'SPOT_UNAVAILABLE'
  | 'AGGREGATION_FAILED'
  | 'DATABASE_ERROR'
  | 'RATE_LIMITED';

/**
 * Validation error for task input.
 */
export class ValidationError extends Error {
  constructor(
    message: string,
    public field: string,
    public value?: unknown
  ) {
    super(message);
    this.name = 'ValidationError';
  }
}

// ============================================================================
// Utility Types
// ============================================================================

/**
 * Deep partial type for nested objects.
 */
export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P];
};

/**
 * Omit keys from type.
 */
export type OmitKeys<T, K extends keyof T> = Omit<T, K>;

/**
 * Pick keys from type.
 */
export type PickKeys<T, K extends keyof T> = Pick<T, K>;
