/**
 * GPU Orchestrator Worker - Type Definitions
 *
 * Shared types and interfaces for the multi-provider GPU orchestration system.
 * Supports Cloudflare Workers AI, Hugging Face, Vast.ai, Manus AI, and Local GPU.
 */

// ============================================================================
// Task Types
// ============================================================================

/**
 * GPU task types supported by the orchestrator
 */
export type TaskType =
  | 'text-generation'      // LLM text generation
  | 'code-generation'      // Code completion and generation
  | 'embedding'            // Vector embeddings
  | 'image-generation'     // Text-to-image
  | 'image-editing'        // Image manipulation
  | 'video-generation'     // Text-to-video
  | 'audio-generation'     // Text-to-speech
  | 'audio-transcription'  // Speech-to-text
  | 'translation'          // Language translation
  | 'summarization'        // Text summarization
  | 'classification'       // Text/image classification
  | 'ranscription'         // Audio/video transcription
  | 'code-analysis'        // Static code analysis
  | 'code-review'          // Automated code review
  | 'code-completion'      // IDE-style code completion
  | 'fine-tuning'          // Model fine-tuning
  | 'inference';           // General inference

/**
 * Urgency level for task execution
 */
export type Urgency = 'immediate' | 'batch' | 'economy';

/**
 * GPU type requirements
 */
export type GPURequirement = 'A100' | 'H100' | 'RTX4090' | 'RTX4080' | 'V100' | 'T4' | 'any';

/**
 * Task request to be executed on GPU
 */
export interface Task {
  /** Unique task identifier */
  id: string;
  /** Task type */
  type: TaskType;
  /** Input data for the task */
  input: TaskInput;
  /** Urgency level */
  urgency: Urgency;
  /** GPU requirement */
  gpuRequirement?: GPURequirement;
  /** Maximum time to wait for spot instance (hours) */
  maxWait?: number;
  /** Maximum bid for spot instance ($/hour) */
  maxBid?: number;
  /** User ID for billing and tracking */
  userId?: string;
  /** Preferred provider (optional) */
  preferredProvider?: ProviderName;
  /** Timeout for task execution (ms) */
  timeout?: number;
  /** Callback URL for async results */
  callbackUrl?: string;
  /** Metadata for tracking */
  metadata?: Record<string, unknown>;
}

/**
 * Task input data - varies by task type
 */
export type TaskInput =
  | TextGenerationInput
  | CodeGenerationInput
  | EmbeddingInput
  | ImageGenerationInput
  | AudioGenerationInput
  | TranslationInput
  | GenericInput;

/**
 * Text generation input
 */
export interface TextGenerationInput {
  type: 'text-generation';
  prompt: string;
  maxTokens?: number;
  temperature?: number;
  topP?: number;
  systemPrompt?: string;
  stopSequences?: string[];
}

/**
 * Code generation input
 */
export interface CodeGenerationInput {
  type: 'code-generation' | 'code-completion' | 'code-analysis' | 'code-review';
  prompt: string;
  language?: string;
  code?: string;
  context?: string;
  maxTokens?: number;
  temperature?: number;
}

/**
 * Embedding input
 */
export interface EmbeddingInput {
  type: 'embedding';
  text: string;
  model?: string;
  dimensions?: number;
}

/**
 * Image generation input
 */
export interface ImageGenerationInput {
  type: 'image-generation' | 'image-editing';
  prompt: string;
  negativePrompt?: string;
  width?: number;
  height?: number;
  steps?: number;
  guidanceScale?: number;
  seed?: number;
  inputImage?: string; // For editing
  maskImage?: string; // For inpainting
}

/**
 * Audio generation input
 */
export interface AudioGenerationInput {
  type: 'audio-generation' | 'audio-transcription';
  text?: string;
  audioUrl?: string;
  voice?: string;
  language?: string;
}

/**
 * Translation input
 */
export interface TranslationInput {
  type: 'translation';
  text: string;
  sourceLanguage: string;
  targetLanguage: string;
}

/**
 * Generic input for other task types
 */
export interface GenericInput {
  type: string;
  [key: string]: unknown;
}

// ============================================================================
// Result Types
// ============================================================================

/**
 * Task execution result
 */
export interface Result {
  /** Task ID */
  taskId: string;
  /** Provider that executed the task */
  provider: ProviderName;
  /** Whether execution was successful */
  success: boolean;
  /** Result data */
  data?: ResultData;
  /** Error message if failed */
  error?: string;
  /** Actual cost incurred */
  cost: number;
  /** Execution time in milliseconds */
  executionTime: number;
  /** Timestamp of completion */
  completedAt: number;
  /** Additional metadata */
  metadata?: Record<string, unknown>;
}

/**
 * Result data - varies by task type
 */
export type ResultData =
  | TextGenerationResult
  | CodeGenerationResult
  | EmbeddingResult
  | ImageGenerationResult
  | AudioGenerationResult
  | GenericResult;

/**
 * Text generation result
 */
export interface TextGenerationResult {
  type: 'text-generation';
  text: string;
  tokensUsed: number;
  finishReason: 'stop' | 'length' | 'content_filter';
}

/**
 * Code generation result
 */
export interface CodeGenerationResult {
  type: 'code-generation' | 'code-completion' | 'code-analysis' | 'code-review';
  code: string;
  language?: string;
  tokensUsed: number;
  analysis?: CodeAnalysisIssue[];
}

/**
 * Code analysis issue
 */
export interface CodeAnalysisIssue {
  severity: 'error' | 'warning' | 'info';
  line: number;
  column: number;
  message: string;
  rule?: string;
}

/**
 * Embedding result
 */
export interface EmbeddingResult {
  type: 'embedding';
  embedding: number[];
  model: string;
  dimensions: number;
}

/**
 * Image generation result
 */
export interface ImageGenerationResult {
  type: 'image-generation' | 'image-editing';
  imageUrl: string;
  width: number;
  height: number;
  seed?: number;
}

/**
 * Audio generation result
 */
export interface AudioGenerationResult {
  type: 'audio-generation' | 'audio-transcription';
  audioUrl?: string;
  text?: string;
  duration?: number;
}

/**
 * Generic result
 */
export interface GenericResult {
  type: string;
  [key: string]: unknown;
}

// ============================================================================
// Provider Types
// ============================================================================

/**
 * Supported GPU provider names
 */
export type ProviderName =
  | 'cloudflare-workers'
  | 'huggingface'
  | 'vastai'
  | 'manus'
  | 'local';

/**
 * Provider type classification
 */
export type ProviderType = 'edge' | 'cloud' | 'spot' | 'local';

/**
 * Provider status
 */
export type ProviderStatus = 'available' | 'unavailable' | 'degraded' | 'rate-limited';

/**
 * Provider configuration
 */
export interface ProviderConfig {
  /** Provider name */
  name: ProviderName;
  /** Provider type */
  type: ProviderType;
  /** Base URL for API calls */
  baseUrl?: string;
  /** API key (from env or secret) */
  apiKey?: string;
  /** Models supported by this provider */
  models: string[];
  /** Default model to use */
  defaultModel: string;
  /** Whether provider is enabled */
  enabled: boolean;
  /** Priority for selection (lower = higher priority) */
  priority: number;
  /** Maximum concurrent requests */
  maxConcurrent?: number;
  /** Rate limit (requests per minute) */
  rateLimit?: number;
  /** Timeout in milliseconds */
  timeout?: number;
}

/**
 * Provider statistics
 */
export interface ProviderStats {
  /** Provider name */
  provider: ProviderName;
  /** Current status */
  status: ProviderStatus;
  /** Total requests served */
  totalRequests: number;
  /** Successful requests */
  successfulRequests: number;
  /** Failed requests */
  failedRequests: number;
  /** Average response time (ms) */
  avgResponseTime: number;
  /** Total cost incurred */
  totalCost: number;
  /** Current rate limit usage */
  rateLimitUsage?: number;
  /** Last updated timestamp */
  lastUpdated: number;
}

/**
 * Provider pricing information
 */
export interface ProviderPricing {
  /** Provider name */
  provider: ProviderName;
  /** Cost per million tokens for text generation */
  textGenerationPerMillion?: number;
  /** Cost per million tokens for code generation */
  codeGenerationPerMillion?: number;
  /** Cost per embedding */
  embeddingPerCall?: number;
  /** Cost per image generation */
  imageGenerationPerCall?: number;
  /** Cost per hour for GPU rental */
  gpuPerHour?: Record<GPURequirement, number>;
  /** Minimum cost per request */
  minCost?: number;
}

// ============================================================================
// Spot Instance Types
// ============================================================================

/**
 * Spot job for queuing
 */
export interface SpotJob {
  /** Unique job identifier */
  id: string;
  /** User ID */
  userId: string;
  /** Tasks in this job */
  tasks: Task[];
  /** Maximum wait time in hours */
  maxWait: number;
  /** GPU requirement */
  gpuRequirement: GPURequirement;
  /** Maximum bid in $/hour */
  maxBid: number;
  /** Job status */
  status: SpotJobStatus;
  /** Created at timestamp */
  createdAt: number;
  /** Estimated start time */
  estimatedStartAt?: number;
  /** Actual start time */
  startedAt?: number;
  /** Completed at timestamp */
  completedAt?: number;
  /** Assigned instance ID */
  instanceId?: string;
  /** Actual bid price */
  actualBid?: number;
  /** Callback URL for results */
  callbackUrl?: string;
  /** Error message if failed */
  error?: string;
}

/**
 * Spot job status
 */
export type SpotJobStatus =
  | 'queued'
  | 'bidding'
  | 'starting'
  | 'running'
  | 'completed'
  | 'failed'
  | 'cancelled'
  | 'timeout';

/**
 * Spot instance information
 */
export interface SpotInstance {
  /** Instance identifier */
  id: string;
  /** GPU type */
  gpuType: GPURequirement;
  /** Current bid price */
  currentBid: number;
  /** Instance status */
  status: 'available' | 'running' | 'terminated';
  /** Region */
  region?: string;
  /** Provider (Vast.ai, etc.) */
  provider: string;
  /** GPU count */
  gpuCount: number;
  /** VRAM in GB */
  vram: number;
  /** Host ID */
  hostId?: string;
}

// ============================================================================
// Batch Types
// ============================================================================

/**
 * Batch request for multiple tasks
 */
export interface BatchRequest {
  /** Batch ID */
  id?: string;
  /** Tasks to execute */
  tasks: Task[];
  /** Execution strategy */
  strategy: BatchStrategy;
  /** Maximum time to wait for batching (ms) */
  maxWait?: number;
  /** Callback URL for results */
  callbackUrl?: string;
}

/**
 * Batch execution strategy
 */
export type BatchStrategy = 'parallel' | 'sequential' | 'spot-aggregated' | 'provider-grouped';

/**
 * Batch result
 */
export interface BatchResult {
  /** Batch ID */
  batchId: string;
  /** Individual task results */
  results: Result[];
  /** Total cost for batch */
  totalCost: number;
  /** Total execution time (ms) */
  totalTime: number;
  /** Number of successful tasks */
  successfulTasks: number;
  /** Number of failed tasks */
  failedTasks: number;
  /** Completion timestamp */
  completedAt: number;
}

// ============================================================================
// Queue Types
// ============================================================================

/**
 * Queued task information
 */
export interface QueuedTask {
  /** Queue entry ID */
  id: string;
  /** Original task */
  task: Task;
  /** Enqueued at timestamp */
  enqueuedAt: number;
  /** Priority (lower = higher priority) */
  priority: number;
  /** Estimated wait time (ms) */
  estimatedWait?: number;
  /** Retry count */
  retryCount: number;
  /** Maximum retries */
  maxRetries: number;
}

// ============================================================================
// Cost Estimation Types
// ============================================================================

/**
 * Cost estimate for a task
 */
export interface CostEstimate {
  /** Task being estimated */
  taskId: string;
  /** Provider for this estimate */
  provider: ProviderName;
  /** Estimated cost in USD */
  estimatedCost: number;
  /** Estimated execution time (ms) */
  estimatedTime: number;
  /** Confidence in estimate (0-1) */
  confidence: number;
  /** Breakdown of costs */
  breakdown?: CostBreakdown;
}

/**
 * Cost breakdown details
 */
export interface CostBreakdown {
  /** Compute cost */
  compute: number;
  /** Storage cost */
  storage?: number;
  /** Network cost */
  network?: number;
  /** Additional fees */
  fees?: number;
}

/**
 * Pricing comparison across providers
 */
export interface PricingComparison {
  /** Task being compared */
  taskId: string;
  /** Cost estimates by provider */
  byProvider: Record<ProviderName, CostEstimate>;
  /** Cheapest provider */
  cheapest: ProviderName;
  /** Fastest provider */
  fastest: ProviderName;
  /** Recommended provider (balanced) */
  recommended: ProviderName;
}

// ============================================================================
// Environment Types
// ============================================================================

/**
 * Environment variables for the GPU Orchestrator Worker
 */
export interface Env {
  // D1 Database
  DB?: D1Database;

  // KV Namespaces
  PROVIDER_CACHE?: KVNamespace;
  PRICING_CACHE?: KVNamespace;

  // Environment variables
  ENVIRONMENT?: string;
  LOG_LEVEL?: string;

  // Provider configurations (from secrets)
  CLOUDFLARE_ACCOUNT_ID?: string;
  CLOUDFLARE_API_TOKEN?: string;
  HUGGINGFACE_API_KEY?: string;
  VASTAI_API_KEY?: string;
  MANUS_API_KEY?: string;
  LOCAL_GPU_URL?: string;

  // Pricing configuration
  DEFAULT_MAX_BID?: string;
  SPOT_WAIT_TIMEOUT?: string;
  BATCH_TIMEOUT?: string;

  // Rate limiting
  RATE_LIMIT_ENABLED?: string;
  RATE_LIMIT_PER_MINUTE?: string;

  // Feature flags
  ENABLE_SPOT_INSTANCES?: string;
  ENABLE_LOCAL_GPU?: string;
  ENABLE_MANUS?: string;
}

// ============================================================================
// API Request/Response Types
// ============================================================================

/**
 * Execute task request
 */
export interface ExecuteTaskRequest extends Task {}

/**
 * Execute task response
 */
export interface ExecuteTaskResponse {
  /** Task ID */
  taskId: string;
  /** Provider selected */
  provider: ProviderName;
  /** Execution status */
  status: 'pending' | 'running' | 'completed' | 'failed';
  /** Result (if completed) */
  result?: Result;
  /** Estimated wait time (if queued) */
  estimatedWait?: number;
  /** Callback URL for async results */
  callbackUrl?: string;
}

/**
 * Queue spot job request
 */
export interface QueueSpotJobRequest {
  /** Tasks to queue */
  tasks: Task[];
  /** Maximum wait time (hours) */
  maxWait: number;
  /** GPU requirement */
  gpuRequirement: GPURequirement;
  /** Maximum bid ($/hour) */
  maxBid: number;
  /** Callback URL */
  callbackUrl?: string;
}

/**
 * Queue spot job response
 */
export interface QueueSpotJobResponse {
  /** Job ID */
  jobId: string;
  /** Status */
  status: SpotJobStatus;
  /** Estimated start time */
  estimatedStartAt?: number;
  /** Queue position */
  queuePosition?: number;
}

/**
 * Providers list response
 */
export interface ProvidersListResponse {
  /** Available providers */
  providers: Array<{
    name: ProviderName;
    type: ProviderType;
    status: ProviderStatus;
    enabled: boolean;
    models: string[];
    pricing?: ProviderPricing;
  }>;
  /** Total providers */
  total: number;
  /** Available count */
  available: number;
}

/**
 * Pricing comparison request
 */
export interface PricingRequest {
  /** Task to compare pricing for */
  task: Task;
  /** Specific providers to compare (optional) */
  providers?: ProviderName[];
}

/**
 * Pricing comparison response
 */
export interface PricingResponse {
  /** Comparison data */
  comparison: PricingComparison;
  /** Timestamp of comparison */
  timestamp: number;
  /** Cache TTL (seconds) */
  cacheTtl: number;
}

// ============================================================================
// D1 Database Row Types
// ============================================================================

/**
 * Provider metrics row
 */
export interface ProviderMetricsRow {
  provider: string;
  status: string;
  total_requests: number;
  successful_requests: number;
  failed_requests: number;
  avg_response_time: number;
  total_cost: number;
  rate_limit_usage: number;
  last_updated: number;
}

/**
 * Spot job row
 */
export interface SpotJobRow {
  id: string;
  user_id: string;
  tasks: string;
  max_wait: number;
  gpu_requirement: string;
  max_bid: number;
  status: string;
  created_at: number;
  estimated_start_at: number;
  started_at: number;
  completed_at: number;
  instance_id: string;
  actual_bid: number;
  callback_url: string;
  error: string;
}

/**
 * Execution history row
 */
export interface ExecutionHistoryRow {
  id: string;
  task_id: string;
  provider: string;
  task_type: string;
  user_id: string;
  success: boolean;
  cost: number;
  execution_time: number;
  tokens_used: number;
  model: string;
  error: string;
  metadata: string;
  created_at: number;
}

/**
 * Cost tracking row
 */
export interface CostTrackingRow {
  id: string;
  user_id: string;
  provider: string;
  task_type: string;
  cost: number;
  tokens: number;
  date: string;
  created_at: number;
}

// ============================================================================
// Error Types
// ============================================================================

/**
 * Error codes for the GPU Orchestrator
 */
export type ErrorCode =
  | 'NO_AVAILABLE_PROVIDERS'
  | 'ALL_PROVIDERS_FAILED'
  | 'TASK_TIMEOUT'
  | 'INVALID_TASK'
  | 'RATE_LIMITED'
  | 'INSUFFICIENT_FUNDS'
  | 'SPOT_INSTANCE_UNAVAILABLE'
  | 'SPOT_BID_FAILED'
  | 'PROVIDER_ERROR'
  | 'NETWORK_ERROR'
  | 'AUTHENTICATION_ERROR'
  | 'QUOTA_EXCEEDED';

/**
 * Detailed error information
 */
export interface OrchestratorError extends Error {
  code: ErrorCode;
  provider?: ProviderName;
  taskId?: string;
  details?: Record<string, unknown>;
  retryable: boolean;
}

/**
 * Create an orchestrator error
 */
export function createOrchestratorError(
  code: ErrorCode,
  message: string,
  details?: Record<string, unknown>
): OrchestratorError {
  const error = new Error(message) as OrchestratorError;
  error.code = code;
  error.details = details;
  error.retryable = [
    'NETWORK_ERROR',
    'RATE_LIMITED',
    'PROVIDER_ERROR',
    'SPOT_INSTANCE_UNAVAILABLE',
  ].includes(code);
  return error;
}

// ============================================================================
// Utility Types
// ============================================================================

/**
 * Deep partial type
 */
export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P];
};

/**
 * Provider name to model mapping
 */
export type ProviderModelMap = Record<ProviderName, string[]>;

/**
 * Task type to compatible providers mapping
 */
export type TaskProviderMap = Partial<Record<TaskType, ProviderName[]>>;

/**
 * Provider selection criteria
 */
export interface SelectionCriteria {
  /** Maximum cost allowed */
  maxCost?: number;
  /** Maximum latency allowed (ms) */
  maxLatency?: number;
  /** Minimum quality required (0-1) */
  minQuality?: number;
  /** Preferred provider type */
  preferredType?: ProviderType;
  /** Exclude providers */
  excludeProviders?: ProviderName[];
  /** Only use these providers */
  onlyProviders?: ProviderName[];
}
