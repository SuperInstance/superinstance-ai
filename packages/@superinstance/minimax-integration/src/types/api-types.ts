/**
 * API Types for MiniMax Integration
 *
 * Complete type definitions for MiniMax OpenAI-compatible API
 * Supports all three MiniMax models (M2.1, VL-01, Speech-2.6)
 *
 * @see /docs/research/minimax/ROUND_6_MINIMAX_SYNTHESIS.md
 * @priority P0 - Foundation for all MiniMax integration
 */

// ============================================================================
// Message Types
// ============================================================================

/**
 * Chat message role
 */
export type ChatMessageRole = 'system' | 'user' | 'assistant';

/**
 * Chat message content (supports multimodal)
 */
export type MessageContent = string | MessageContentPart[];

/**
 * Message content part for multimodal support
 */
export interface MessageContentPart {
  type: 'text' | 'image_url';
  text?: string;
  image_url?: {
    url: string;
    detail?: 'low' | 'high' | 'auto';
  };
}

/**
 * Chat message interface
 */
export interface ChatMessage {
  role: ChatMessageRole;
  content: string | MessageContentPart[];
  name?: string;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
}

/**
 * Tool call for function calling
 */
export interface ToolCall {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string;
  };
}

/**
 * Tool definition
 */
export interface ToolDefinition {
  type: 'function';
  function: {
    name: string;
    description?: string;
    parameters?: Record<string, unknown>;
  };
}

// Type guard for ChatMessage
export function isChatMessage(value: unknown): value is ChatMessage {
  return (
    typeof value === 'object' &&
    value !== null &&
    'role' in value &&
    'content' in value &&
    ['system', 'user', 'assistant'].includes((value as ChatMessage).role)
  );
}

// ============================================================================
// Request Types
// ============================================================================

/**
 * Supported MiniMax and z.ai GLM models
 */
export type MiniMaxModel =
  // MiniMax models
  | 'MiniMax-M2.1'
  | 'MiniMax-VL-01'
  | 'MiniMax-Speech-2.6'
  // z.ai GLM models
  | 'glm-4'
  | 'glm-4-plus'
  | 'glm-4v-plus'
  | 'glm-4-flash'
  | 'glm-4-air';

/**
 * Chat completion request
 */
export interface ChatCompletionRequest {
  model: MiniMaxModel;
  messages: ChatMessage[];
  temperature?: number;
  top_p?: number;
  max_tokens?: number;
  stream?: boolean;
  stop?: string | string[];
  presence_penalty?: number;
  frequency_penalty?: number;
  tools?: ToolDefinition[];
  tool_choice?: 'none' | 'auto' | { type: 'function'; name: string };
  user?: string;
}

/**
 * Streaming chat completion request
 */
export interface ChatCompletionStreamRequest extends Omit<ChatCompletionRequest, 'stream'> {
  stream: true;
}

// ============================================================================
// Response Types
// ============================================================================

/**
 * Chat completion response
 */
export interface ChatCompletionResponse {
  id: string;
  object: string;
  created: number;
  model: MiniMaxModel;
  choices: CompletionChoice[];
  usage: TokenUsage;
  system_fingerprint?: string;
}

/**
 * Completion choice
 */
export interface CompletionChoice {
  index: number;
  message: ChatMessage;
  finish_reason: FinishReason;
  logprobs: null | Record<string, unknown>;
}

/**
 * Finish reason
 */
export type FinishReason = 'stop' | 'length' | 'content_filter' | 'tool_calls' | 'unknown';

/**
 * Token usage information
 */
export interface TokenUsage {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
}

/**
 * Usage metrics with cost calculation
 */
export interface UsageMetrics extends TokenUsage {
  estimatedCost: number;
}

// ============================================================================
// Streaming Types
// ============================================================================

/**
 * Stream chunk (Server-Sent Events format)
 */
export interface StreamChunk {
  id: string;
  object: string;
  created: number;
  model: MiniMaxModel;
  choices: StreamChoice[];
}

/**
 * Stream choice
 */
export interface StreamChoice {
  index: number;
  delta: StreamDelta;
  finish_reason: FinishReason | null;
  logprobs: null | Record<string, unknown>;
}

/**
 * Stream delta (partial content)
 */
export interface StreamDelta {
  role?: ChatMessageRole;
  content?: string;
  tool_calls?: ToolCall[];
}

/**
 * Stream event type for processing
 */
export type StreamEventType = 'token' | 'done' | 'error' | 'metadata';

/**
 * Parsed stream event
 */
export interface StreamEvent {
  type: StreamEventType;
  content?: string;
  metadata?: {
    id: string;
    model: MiniMaxModel;
    finish_reason?: FinishReason;
  };
  error?: string;
}

// Type guard for StreamChunk
export function isStreamChunk(value: unknown): value is StreamChunk {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    'choices' in value &&
    Array.isArray((value as StreamChunk).choices)
  );
}

// ============================================================================
// Error Types
// ============================================================================

/**
 * MiniMax API error response
 */
export interface ErrorResponse {
  error: MiniMaxError;
}

/**
 * MiniMax error details
 */
export interface MiniMaxError {
  message: string;
  type: string;
  param?: string;
  code?: string | number;
}

/**
 * Error type enum
 */
export type ErrorType =
  | 'invalid_request_error'
  | 'invalid_api_key'
  | 'rate_limit_exceeded'
  | 'quota_exceeded'
  | 'content_filter'
  | 'server_error'
  | 'timeout';

/**
 * Error code enum
 */
export type ErrorCode =
  | '1001' // Invalid API key
  | '1002' // Invalid request
  | '2001' // Rate limit exceeded
  | '2002' // Quota exceeded
  | '3001' // Content filter
  | '5001' // Server error
  | '5002'; // Timeout

/**
 * Custom API error class
 */
export class MiniMaxAPIError extends Error {
  constructor(
    message: string,
    public type: ErrorType,
    public code?: ErrorCode,
    public statusCode?: number
  ) {
    super(message);
    this.name = 'MiniMaxAPIError';
  }
}

// Type guard for ErrorResponse
export function isErrorResponse(value: unknown): value is ErrorResponse {
  return (
    typeof value === 'object' &&
    value !== null &&
    'error' in value &&
    typeof (value as ErrorResponse).error === 'object'
  );
}

// Type guard for successful response
export function isSuccessResponse(value: unknown): value is ChatCompletionResponse {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    'choices' in value &&
    Array.isArray((value as ChatCompletionResponse).choices)
  );
}

// ============================================================================
// Utility Types
// ============================================================================

/**
 * Extract response type from request
 */
export type ModelFromRequest<T extends ChatCompletionRequest> = T['model'];

/**
 * Extract response type from request
 */
export type ResponseFromRequest<T extends ChatCompletionRequest> = ChatCompletionResponse;

/**
 * Async stream response type
 */
export type AsyncStreamResponse = AsyncGenerator<StreamEvent, void, unknown>;

/**
 * Batch request type
 */
export type BatchRequest = ChatCompletionRequest[];

/**
 * Batch response type
 */
export type BatchResponse = ChatCompletionResponse[];

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Extract text content from message
 */
export function extractTextContent(message: ChatMessage): string {
  const content = message.content;
  if (typeof content === 'string') {
    return content;
  }
  return content
    .filter(part => part.type === 'text')
    .map(part => part.text || '')
    .join('');
}

/**
 * Estimate token count (rough approximation: ~4 characters per token)
 */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

/**
 * Format message for logging
 */
export function formatMessage(message: ChatMessage): string {
  const content = extractTextContent(message);
  const truncated = content.length > 50 ? content.substring(0, 50) + '...' : content;
  return `[${message.role}] ${truncated}`;
}

/**
 * Validate chat completion request
 */
export function validateRequest(request: ChatCompletionRequest): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!request.model) {
    errors.push('Model is required');
  }

  if (!request.messages || request.messages.length === 0) {
    errors.push('At least one message is required');
  }

  if (request.temperature !== undefined && (request.temperature < 0 || request.temperature > 2)) {
    errors.push('Temperature must be between 0 and 2');
  }

  if (request.max_tokens !== undefined && request.max_tokens < 1) {
    errors.push('max_tokens must be at least 1');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
