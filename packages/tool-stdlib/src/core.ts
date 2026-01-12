/**
 * SuperInstance.AI - Tool Standard Library Core
 *
 * Standardized tool interface and composition framework based on Confucius
 * patterns for tool integration with AI agents.
 *
 * ## Architecture
 *
 * This module provides the core types and classes for the tool system:
 *
 * 1. **Tool Interface** - Common contract all tools must implement
 * 2. **ToolRegistry** - Central registry for tool discovery and management
 * 3. **ToolPipeline** - Composable tool chains with conditional execution
 * 4. **ToolExecutionTracker** - Monitoring and analytics for tool usage
 * 5. **Validation** - Standardized input validation and error handling
 *
 * @module tool-stdlib/core
 */

// ============================================================================
// Core Tool Interface
// ============================================================================

/**
 * Standard tool interface following Confucius patterns.
 *
 * All tools in the SuperInstance ecosystem implement this interface,
 * ensuring consistent behavior, error handling, and integration
 * with LLM function calling.
 *
 * @template TInput - The input parameter type
 * @template TOutput - The output/result type
 *
 * @example
 * ```typescript
 * const weatherTool: Tool<{ city: string }, { temp: number, condition: string }> = {
 *   id: 'weather:get',
 *   name: 'Get Weather',
 *   description: 'Get current weather for a city',
 *   category: 'utility',
 *   parameters: [
 *     {
 *       name: 'city',
 *       type: 'string',
 *       required: true,
 *       description: 'The name of the city',
 *     },
 *   ],
 *   execute: async (input, context) => {
 *     const weather = await fetchWeather(input.city);
 *     return {
 *       success: true,
 *       data: { temp: weather.temp, condition: weather.condition },
 *       duration: Date.now() - context.metadata.startTime,
 *     };
 *   },
 *   validate: (input) => {
 *     if (!input.city || input.city.length < 2) {
 *       return { valid: false, errors: [{ parameter: 'city', message: 'Invalid city name' }] };
 *     }
 *     return { valid: true, errors: [] };
 *   },
 *   metadata: {
 *     version: '1.0.0',
 *     tags: ['weather', 'api'],
 *     estimatedDuration: 500,
 *   },
 * };
 * ```
 */
export interface Tool<TInput = unknown, TOutput = unknown> {
  /** Unique tool identifier (e.g., 'weather:get', 'file:read') */
  id: string;
  /** Human-readable tool name */
  name: string;
  /** Tool description for LLM consumption (affects function calling) */
  description: string;
  /** Tool category for organization */
  category: ToolCategory;
  /** Input parameters schema */
  parameters: ToolParameter[];
  /** Execute the tool with given input */
  execute(input: TInput, context: ToolContext): Promise<ToolResult<TOutput>>;
  /** Optional: Validate input before execution */
  validate?: (input: TInput) => ValidationResult;
  /** Optional: Transform output before returning */
  transform?: (output: TOutput) => TOutput;
  /** Tool metadata */
  metadata: ToolMetadata;
}

/**
 * Tool categories for organization and discovery.
 *
 * Categories help group related tools and can be used to filter
 * available tools based on the current task.
 *
 * - **generation**: Content generation tools (text, image, audio)
 * - **analysis**: Data analysis and insight extraction
 * - **memory**: Memory operations (store, retrieve, search)
 * - **workflow**: Workflow orchestration and control flow
 * - **communication**: Inter-agent messaging
 * - **visualization**: Visual output generation
 * - **utility**: General-purpose helper tools
 */
export type ToolCategory =
  | 'generation'     // Content generation (text, image, audio)
  | 'analysis'       // Data analysis and insight extraction
  | 'memory'         // Memory operations (store, retrieve, search)
  | 'workflow'       // Workflow orchestration
  | 'communication'  // Inter-agent communication
  | 'visualization'  // Visual output generation
  | 'utility';       // General utilities

/**
 * Tool parameter definition.
 *
 * Parameters define the expected input schema for a tool. These are
 * used for validation, documentation, and LLM function calling schemas.
 */
export interface ToolParameter {
  /** Parameter name (must be valid JavaScript identifier) */
  name: string;
  /** Parameter type */
  type: ToolParameterType;
  /** Parameter description (important for LLM function calling) */
  description: string;
  /** Whether parameter is required */
  required: boolean;
  /** Default value (must be provided if not required) */
  default?: unknown;
  /** Validation constraints */
  constraints?: ParameterConstraints;
  /** Example value for documentation */
  example?: unknown;
}

/**
 * Supported parameter types.
 *
 * These types map to JSON Schema types and are used for validation
 * and LLM function calling schemas.
 */
export type ToolParameterType =
  | 'string'   // Text data
  | 'number'   // Numeric values (int or float)
  | 'boolean'  // true/false
  | 'object'   // JSON object
  | 'array'    // JSON array
  | 'file'     // File reference or blob
  | 'enum';    // One of a set of values

/**
 * Parameter validation constraints.
 *
 * Constraints define additional validation rules beyond type checking.
 * These are enforced by the validation helper functions.
 */
export interface ParameterConstraints {
  /** Minimum value (for numbers) */
  min?: number;
  /** Maximum value (for numbers) */
  max?: number;
  /** Minimum length (for strings/arrays) */
  minLength?: number;
  /** Maximum length (for strings/arrays) */
  maxLength?: number;
  /** Allowed values (for enum or restricted values) */
  enum?: unknown[];
  /** Regex pattern (for strings) */
  pattern?: string;
}

/**
 * Tool execution context.
 *
 * The context is passed to every tool execution and provides:
 * - Session and user identification
 * - Shared state across tools
 * - Execution metadata for tracing
 */
export interface ToolContext {
  /** Session identifier for grouping related operations */
  sessionId: string;
  /** User identifier (optional for anonymous operations) */
  userId?: string;
  /** Agent identifier (if called by an agent) */
  agentId?: string;
  /** Shared state across tools in the same session */
  state: Map<string, unknown>;
  /** Execution metadata for tracing and monitoring */
  metadata: {
    /** When the execution started */
    startTime: number;
    /** Unique trace identifier */
    traceId: string;
    /** Parent trace ID for nested operations */
    parentTraceId?: string;
  };
}

/**
 * Tool execution result.
 *
 * All tools must return a result in this format. The success flag
 * determines whether to use the data field or the error field.
 */
export interface ToolResult<TOutput = unknown> {
  /** Whether execution was successful */
  success: boolean;
  /** Result data (present if success = true) */
  data?: TOutput;
  /** Error message (present if success = false) */
  error?: string;
  /** Additional error details for debugging */
  errorDetails?: unknown;
  /** Execution duration in milliseconds */
  duration: number;
  /** Tokens used (if applicable, e.g., for LLM tools) */
  tokensUsed?: number;
  /** Additional metadata */
  metadata?: Record<string, unknown>;
}

/**
 * Validation result.
 *
 * Returned by tool validation functions to indicate whether input
 * is valid and provide detailed error information if not.
 */
export interface ValidationResult {
  /** Whether input is valid */
  valid: boolean;
  /** Validation errors (empty if valid) */
  errors: ValidationError[];
}

/**
 * Validation error detail.
 *
 * Provides specific information about what failed validation
 * and which parameter was problematic.
 */
export interface ValidationError {
  /** Parameter name with error */
  parameter: string;
  /** Human-readable error message */
  message: string;
  /** Optional error code for programmatic handling */
  code?: string;
}

/**
 * Tool metadata.
 *
 * Metadata provides additional information about the tool that
 * is useful for documentation, discovery, and monitoring.
 */
export interface ToolMetadata {
  /** Tool version (semver recommended) */
  version: string;
  /** Tool author or maintainer */
  author?: string;
  /** Tags for search and discovery */
  tags: string[];
  /** Estimated execution time in milliseconds (for planning) */
  estimatedDuration?: number;
  /** Whether tool requires API keys or authentication */
  requiresAuth?: boolean;
  /** Required services or dependencies */
  dependencies?: string[];
}

// ============================================================================
// Tool Pipeline
// ============================================================================

/**
 * Tool pipeline for composable operations.
 *
 * Pipelines allow chaining multiple tools together, with the output
 * of each tool becoming the input to the next. Conditional execution
 * is supported based on previous results.
 *
 * @template TInput - Input type for the first tool
 * @template TOutput - Output type of the last tool
 *
 * @example
 * ```typescript
 * const pipeline = new ToolPipeline()
 *   .add(fetchUrlTool, { name: 'fetch' })
 *   .add(extractTextTool, {
 *     name: 'extract',
 *     condition: (result) => result.success && result.data?.type === 'html',
 *   })
 *   .add(summarizeTool, { name: 'summarize' });
 *
 * const result = await pipeline.execute({ url: 'https://example.com' }, context);
 * ```
 */
export class ToolPipeline<TInput = unknown, TOutput = unknown> {
  private tools: Array<{
    tool: Tool;
    name: string;
    condition?: (result: ToolResult<unknown>) => boolean;
  }> = [];

  /**
   * Add a tool to the pipeline.
   *
   * Tools are executed in the order they are added. The output of each
   * tool becomes the input to the next.
   *
   * @param tool - The tool to add
   * @param options - Optional name and condition for execution
   * @returns This pipeline for method chaining
   *
   * @example
   * ```typescript
   * pipeline
   *   .add(validateTool)
   *   .add(processTool, { condition: (r) => r.success })
   *   .add(notifyTool, { name: 'send-notification' });
   * ```
   */
  add<T>(
    tool: Tool<T, unknown>,
    options?: {
      /** Custom name for this step (defaults to tool.name) */
      name?: string;
      /** Condition function - if false, skip this tool */
      condition?: (result: ToolResult<unknown>) => boolean;
    }
  ): this {
    this.tools.push({
      tool,
      name: options?.name || tool.name,
      condition: options?.condition,
    });
    return this;
  }

  /**
   * Execute the pipeline.
   *
   * Each tool's output becomes the next tool's input. If any tool
   * fails, the pipeline stops and returns the error.
   *
   * @param initialInput - Input for the first tool
   * @param context - Execution context
   * @returns Result of the final tool or error if pipeline fails
   *
   * @example
   * ```typescript
   * const result = await pipeline.execute(
   *   { url: 'https://example.com' },
   *   { sessionId: 'sess-123', state: new Map(), metadata: { startTime: Date.now(), traceId: 'trace-abc' } }
   * );
   * ```
   */
  async execute(
    initialInput: unknown,
    context: ToolContext
  ): Promise<ToolResult<TOutput>> {
    let currentInput = initialInput;
    const startTime = Date.now();
    let previousResult: ToolResult<unknown> | undefined;

    for (const { tool, name, condition } of this.tools) {
      // Check condition if provided and we have a previous result
      // This allows conditional execution based on previous step results
      if (condition && previousResult !== undefined) {
        if (!condition(previousResult)) {
          continue; // Skip this tool based on condition
        }
      }

      const result = await tool.execute(currentInput as never, context);
      previousResult = result;

      if (!result.success) {
        return {
          success: false,
          error: `Pipeline failed at ${name}: ${result.error}`,
          duration: Date.now() - startTime,
        } as ToolResult<TOutput>;
      }

      currentInput = result.data;
    }

    return {
      success: true,
      data: currentInput as TOutput,
      duration: Date.now() - startTime,
    };
  }

  /**
   * Get a human-readable description of the pipeline.
   *
   * @returns Description of the pipeline steps
   *
   * @example
   * ```typescript
   * pipeline.describe();
   * // "Pipeline: fetch -> extract -> summarize"
   * ```
   */
  describe(): string {
    const steps = this.tools.map((t) => t.name).join(' -> ');
    return `Pipeline: ${steps}`;
  }
}

// ============================================================================
// Tool Registry
// ============================================================================

/**
 * Central registry for all tools.
 *
 * The registry provides tool discovery, lookup, and LLM schema generation.
 * Use the singleton `getToolRegistry()` function to access the global registry.
 *
 * @example
 * ```typescript
 * const registry = getToolRegistry();
 *
 * // Register a tool
 * registry.register(weatherTool);
 *
 * // Get a tool
 * const tool = registry.get<WeatherInput, WeatherOutput>('weather:get');
 *
 * // Search for tools
 * const analysisTools = registry.getByCategory('analysis');
 * const searchResults = registry.search('weather');
 *
 * // Get LLM function calling schema
 * const schema = registry.getToolSchema('weather:get');
 * ```
 */
export class ToolRegistry {
  private tools: Map<string, Tool> = new Map();
  private categories: Map<ToolCategory, Set<string>> = new Map();

  /**
   * Register a tool.
   *
   * Tools are registered by their unique ID. Registering a tool with
   * an existing ID will replace the previous tool.
   *
   * @param tool - The tool to register
   *
   * @example
   * ```typescript
   * registry.register({
   *   id: 'calculator:add',
   *   name: 'Add Numbers',
   *   description: 'Add two numbers together',
   *   category: 'utility',
   *   parameters: [...],
   *   execute: async (input) => ({ success: true, data: input.a + input.b, duration: 0 }),
   *   metadata: { version: '1.0.0', tags: ['math'] },
   * });
   * ```
   */
  register<TInput, TOutput>(tool: Tool<TInput, TOutput>): void {
    this.tools.set(tool.id, tool);

    // Add to category index for efficient lookup
    if (!this.categories.has(tool.category)) {
      this.categories.set(tool.category, new Set());
    }
    this.categories.get(tool.category)!.add(tool.id);
  }

  /**
   * Get a tool by ID.
   *
   * @param id - The tool ID
   * @returns The tool, or undefined if not found
   *
   * @example
   * ```typescript
   * const tool = registry.get('weather:get');
   * if (tool) {
   *   const result = await tool.execute({ city: 'Tokyo' }, context);
   * }
   * ```
   */
  get<TInput = unknown, TOutput = unknown>(id: string): Tool<TInput, TOutput> | undefined {
    return this.tools.get(id) as Tool<TInput, TOutput> | undefined;
  }

  /**
   * Get all registered tools.
   *
   * @returns Array of all tools
   */
  getAll(): Tool[] {
    return Array.from(this.tools.values());
  }

  /**
   * Get tools by category.
   *
   * @param category - The category to filter by
   * @returns Array of tools in the category
   *
   * @example
   * ```typescript
   * const analysisTools = registry.getByCategory('analysis');
   * const memoryTools = registry.getByCategory('memory');
   * ```
   */
  getByCategory(category: ToolCategory): Tool[] {
    const ids = this.categories.get(category);
    if (!ids) return [];

    return Array.from(ids).map((id) => this.tools.get(id)!);
  }

  /**
   * Search tools by query.
   *
   * Searches tool names, descriptions, and tags for the query string.
   * Case-insensitive.
   *
   * @param query - The search query
   * @returns Array of matching tools
   *
   * @example
   * ```typescript
   * const weatherTools = registry.search('weather');
   * const apiTools = registry.search('api');
   * ```
   */
  search(query: string): Tool[] {
    const queryLower = query.toLowerCase();

    return this.getAll().filter(
      (tool) =>
        tool.name.toLowerCase().includes(queryLower) ||
        tool.description.toLowerCase().includes(queryLower) ||
        tool.metadata.tags.some((tag) => tag.toLowerCase().includes(queryLower))
    );
  }

  /**
   * Unregister a tool.
   *
   * @param id - The tool ID to unregister
   * @returns True if the tool was found and removed, false otherwise
   *
   * @example
   * ```typescript
   * const removed = registry.unregister('old:tool');
   * if (removed) {
   *   console.log('Tool removed successfully');
   * }
   * ```
   */
  unregister(id: string): boolean {
    const tool = this.tools.get(id);
    if (!tool) return false;

    this.tools.delete(id);
    this.categories.get(tool.category)?.delete(id);
    return true;
  }

  /**
   * Get tool schema for LLM function calling.
   *
   * Generates a schema compatible with OpenAI-style function calling.
   * The schema includes parameter types, descriptions, and required fields.
   *
   * @param id - The tool ID
   * @returns Function calling schema, or undefined if tool not found
   *
   * @example
   * ```typescript
   * const schema = registry.getToolSchema('weather:get');
   * // Returns: { type: 'function', function: { name: 'weather:get', parameters: {...} } }
   * ```
   */
  getToolSchema(id: string): unknown | undefined {
    const tool = this.tools.get(id);
    if (!tool) return undefined;

    return {
      type: 'function',
      function: {
        name: tool.id,
        description: tool.description,
        parameters: {
          type: 'object',
          properties: Object.fromEntries(
            tool.parameters.map((param) => [
              param.name,
              {
                type: param.type,
                description: param.description,
                ...(param.default !== undefined && { default: param.default }),
                ...(param.constraints?.enum && { enum: param.constraints.enum }),
              },
            ])
          ),
          required: tool.parameters.filter((p) => p.required).map((p) => p.name),
        },
      },
    };
  }

  /**
   * Get all tool schemas for LLM function calling.
   *
   * Returns schemas for all registered tools in the format expected
   * by OpenAI-style function calling APIs.
   *
   * @returns Array of function calling schemas
   *
   * @example
   * ```typescript
   * const schemas = registry.getAllToolSchemas();
   * // Pass to OpenAI API: { functions: schemas }
   * ```
   */
  getAllToolSchemas(): unknown[] {
    return Array.from(this.tools.keys())
      .map((id) => this.getToolSchema(id))
      .filter((s): s is unknown => s !== undefined);
  }
}

// ============================================================================
// Tool Execution Tracker
// ============================================================================

/**
 * Tracks tool execution for monitoring and analytics.
 *
 * The tracker records all tool executions with timing, success/failure,
 * and input/output sizes. This data is useful for:
 * - Performance monitoring
 * - Usage analytics
 * - Cost tracking (for API-based tools)
 * - Debugging and troubleshooting
 *
 * @example
 * ```typescript
 * const tracker = getToolTracker();
 *
 * // Record an execution
 * const recordId = tracker.record({
 *   toolId: 'weather:get',
 *   sessionId: 'sess-123',
 *   timestamp: Date.now(),
 *   duration: 500,
 *   success: true,
 *   inputSize: 20,
 *   outputSize: 100,
 * });
 *
 * // Get statistics
 * const stats = tracker.getStats('weather:get');
 * console.log(`Success rate: ${stats.successRate * 100}%`);
 * ```
 */
export class ToolExecutionTracker {
  private executions: Map<string, ToolExecutionRecord> = new Map();

  /**
   * Record a tool execution.
   *
   * @param record - The execution record (ID is auto-generated)
   * @returns The ID of the created record
   *
   * @example
   * ```typescript
   * const recordId = tracker.record({
   *   toolId: 'weather:get',
   *   sessionId: 'sess-123',
   *   userId: 'user-456',
   *   timestamp: Date.now(),
   *   duration: 523,
   *   success: true,
   *   inputSize: 15,
   *   outputSize: 85,
   *   tokensUsed: 100,
   * });
   * ```
   */
  record(record: Omit<ToolExecutionRecord, 'id'>): string {
    const id = this.generateId();
    this.executions.set(id, {
      ...record,
      id,
    });
    return id;
  }

  /**
   * Get execution record by ID.
   *
   * @param id - The record ID
   * @returns The execution record, or undefined if not found
   */
  get(id: string): ToolExecutionRecord | undefined {
    return this.executions.get(id);
  }

  /**
   * Get executions by tool ID.
   *
   * @param toolId - The tool ID
   * @param limit - Maximum records to return (default: 100)
   * @returns Array of execution records, sorted by most recent
   *
   * @example
   * ```typescript
   * const recentWeatherCalls = tracker.getByTool('weather:get', 50);
   * ```
   */
  getByTool(toolId: string, limit: number = 100): ToolExecutionRecord[] {
    return Array.from(this.executions.values())
      .filter((r) => r.toolId === toolId)
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, limit);
  }

  /**
   * Get executions by session.
   *
   * @param sessionId - The session ID
   * @returns Array of execution records, sorted chronologically
   *
   * @example
   * ```typescript
   * const sessionExecutions = tracker.getBySession('sess-123');
   * ```
   */
  getBySession(sessionId: string): ToolExecutionRecord[] {
    return Array.from(this.executions.values())
      .filter((r) => r.sessionId === sessionId)
      .sort((a, b) => a.timestamp - b.timestamp);
  }

  /**
   * Get statistics for a tool.
   *
   * Calculates success rate, average duration, and last execution time.
   *
   * @param toolId - The tool ID
   * @returns Statistics for the tool
   *
   * @example
   * ```typescript
   * const stats = tracker.getStats('weather:get');
   * console.log(`Executions: ${stats.totalExecutions}`);
   * console.log(`Success rate: ${(stats.successRate * 100).toFixed(1)}%`);
   * console.log(`Avg duration: ${stats.avgDuration}ms`);
   * ```
   */
  getStats(toolId: string): ToolStats {
    const executions = this.getByTool(toolId, 10000);

    const successful = executions.filter((e) => e.success).length;
    const totalDuration = executions.reduce((sum, e) => sum + e.duration, 0);

    return {
      totalExecutions: executions.length,
      successRate: executions.length > 0 ? successful / executions.length : 0,
      avgDuration: executions.length > 0 ? totalDuration / executions.length : 0,
      lastExecution: executions[0]?.timestamp || 0,
    };
  }

  /**
   * Generate a unique record ID.
   *
   * @returns A unique ID string
   * @private
   */
  private generateId(): string {
    return `exec_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }
}

/**
 * Tool execution record.
 *
 * Stores information about a single tool execution for tracking
 * and analytics purposes.
 */
export interface ToolExecutionRecord {
  /** Unique record identifier */
  id: string;
  /** ID of the tool that was executed */
  toolId: string;
  /** Session ID for the execution */
  sessionId: string;
  /** User ID (optional) */
  userId?: string;
  /** Agent ID (if executed by an agent) */
  agentId?: string;
  /** When the execution occurred */
  timestamp: number;
  /** Execution duration in milliseconds */
  duration: number;
  /** Whether the execution was successful */
  success: boolean;
  /** Error message (if unsuccessful) */
  error?: string;
  /** Size of input data (bytes or item count) */
  inputSize: number;
  /** Size of output data (bytes or item count) */
  outputSize: number;
  /** Tokens used (if applicable, e.g., for LLM tools) */
  tokensUsed?: number;
}

/**
 * Tool statistics.
 *
 * Aggregated statistics for a tool based on execution history.
 */
export interface ToolStats {
  /** Total number of executions tracked */
  totalExecutions: number;
  /** Success rate (0 to 1) */
  successRate: number;
  /** Average execution duration in milliseconds */
  avgDuration: number;
  /** Timestamp of the most recent execution */
  lastExecution: number;
}

// ============================================================================
// Singleton Instances
// ============================================================================

/** Default global tool registry instance */
let defaultRegistry: ToolRegistry | null = null;
/** Default global execution tracker instance */
let defaultTracker: ToolExecutionTracker | null = null;

/**
 * Get the global tool registry.
 *
 * Returns a singleton ToolRegistry instance that can be used
 * throughout the application.
 *
 * @returns The global tool registry
 *
 * @example
 * ```typescript
 * const registry = getToolRegistry();
 * registry.register(myTool);
 * ```
 */
export function getToolRegistry(): ToolRegistry {
  if (!defaultRegistry) {
    defaultRegistry = new ToolRegistry();
  }
  return defaultRegistry;
}

/**
 * Get the global execution tracker.
 *
 * Returns a singleton ToolExecutionTracker instance that can be used
 * throughout the application.
 *
 * @returns The global execution tracker
 *
 * @example
 * ```typescript
 * const tracker = getToolTracker();
 * tracker.record({ toolId: 'my:tool', ... });
 * ```
 */
export function getToolTracker(): ToolExecutionTracker {
  if (!defaultTracker) {
    defaultTracker = new ToolExecutionTracker();
  }
  return defaultTracker;
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Validate tool input against parameters.
 *
 * Performs comprehensive validation of input data against a tool's
 * parameter schema, including type checking and constraint validation.
 *
 * @param input - The input object to validate
 * @param parameters - The parameter schema to validate against
 * @returns Validation result with any errors found
 *
 * @example
 * ```typescript
 * const result = validateToolInput(
 *   { city: 'Tokyo', units: 'celsius' },
 *   weatherTool.parameters
 * );
 *
 * if (!result.valid) {
 *   console.error('Validation errors:', result.errors);
 * }
 * ```
 */
export function validateToolInput(
  input: Record<string, unknown>,
  parameters: ToolParameter[]
): ValidationResult {
  const errors: ValidationError[] = [];

  for (const param of parameters) {
    const value = input[param.name];

    // Check required parameters
    if (param.required && (value === undefined || value === null)) {
      errors.push({
        parameter: param.name,
        message: `Parameter '${param.name}' is required`,
      });
      continue;
    }

    // Skip validation if value is optional and not provided
    if (!param.required && (value === undefined || value === null)) {
      continue;
    }

    // Type validation
    if (!validateType(value, param.type)) {
      errors.push({
        parameter: param.name,
        message: `Parameter '${param.name}' must be of type ${param.type}`,
        code: 'TYPE_MISMATCH',
      });
      continue;
    }

    // Constraint validation
    if (param.constraints) {
      const constraintErrors = validateConstraints(value, param, param.constraints);
      errors.push(...constraintErrors);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Validate a value's type.
 *
 * @param value - The value to check
 * @param type - The expected type
 * @returns True if the value matches the type
 * @private
 */
function validateType(value: unknown, type: ToolParameterType): boolean {
  switch (type) {
    case 'string':
      return typeof value === 'string';
    case 'number':
      return typeof value === 'number';
    case 'boolean':
      return typeof value === 'boolean';
    case 'object':
      return typeof value === 'object' && value !== null && !Array.isArray(value);
    case 'array':
      return Array.isArray(value);
    case 'file':
      return typeof value === 'object' && value !== null;
    case 'enum':
      return true; // Enum validation handled in constraints
    default:
      return true;
  }
}

/**
 * Validate parameter constraints.
 *
 * @param value - The value to validate
 * @param param - The parameter definition
 * @param constraints - The constraints to check
 * @returns Array of validation errors
 * @private
 */
function validateConstraints(
  value: unknown,
  param: ToolParameter,
  constraints: ParameterConstraints
): ValidationError[] {
  const errors: ValidationError[] = [];

  if (typeof value !== 'object' && typeof value !== 'string' && typeof value !== 'number' && !Array.isArray(value)) {
    return errors;
  }

  // Min/Max for numbers
  if (param.type === 'number') {
    const num = value as number;
    if (constraints.min !== undefined && num < constraints.min) {
      errors.push({
        parameter: param.name,
        message: `Must be at least ${constraints.min}`,
        code: 'MIN_VIOLATION',
      });
    }
    if (constraints.max !== undefined && num > constraints.max) {
      errors.push({
        parameter: param.name,
        message: `Must be at most ${constraints.max}`,
        code: 'MAX_VIOLATION',
      });
    }
  }

  // Min/Max length for strings and arrays
  if (param.type === 'string') {
    const str = value as string;
    if (constraints.minLength && str.length < constraints.minLength) {
      errors.push({
        parameter: param.name,
        message: `Must be at least ${constraints.minLength} characters`,
        code: 'MIN_LENGTH_VIOLATION',
      });
    }
    if (constraints.maxLength && str.length > constraints.maxLength) {
      errors.push({
        parameter: param.name,
        message: `Must be at most ${constraints.maxLength} characters`,
        code: 'MAX_LENGTH_VIOLATION',
      });
    }
    if (constraints.pattern && !new RegExp(constraints.pattern).test(str)) {
      errors.push({
        parameter: param.name,
        message: `Must match pattern: ${constraints.pattern}`,
        code: 'PATTERN_MISMATCH',
      });
    }
  }

  if (param.type === 'array') {
    const arr = value as unknown[];
    if (constraints.minLength && arr.length < constraints.minLength) {
      errors.push({
        parameter: param.name,
        message: `Must have at least ${constraints.minLength} items`,
        code: 'MIN_LENGTH_VIOLATION',
      });
    }
    if (constraints.maxLength && arr.length > constraints.maxLength) {
      errors.push({
        parameter: param.name,
        message: `Must have at most ${constraints.maxLength} items`,
        code: 'MAX_LENGTH_VIOLATION',
      });
    }
  }

  // Enum validation
  if (constraints.enum && !constraints.enum.includes(value)) {
    errors.push({
      parameter: param.name,
      message: `Must be one of: ${constraints.enum.join(', ')}`,
      code: 'ENUM_VIOLATION',
    });
  }

  return errors;
}
