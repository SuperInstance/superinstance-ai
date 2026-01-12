/**
 * SuperInstance.AI - Tool Standard Library
 *
 * Standardized tool interface and composition framework
 * based on Confucius patterns for tool integration.
 *
 * Features:
 * - Common interface for all tools
 * - Execution tracking and monitoring
 * - Composable tool pipelines
 * - Tool output chaining
 * - Consistent error handling
 */

// ============================================================================
// Core Tool Interface
// ============================================================================

/**
 * Standard tool interface following Confucius patterns
 */
export interface Tool<TInput = unknown, TOutput = unknown> {
  /** Unique tool identifier */
  id: string;
  /** Tool name */
  name: string;
  /** Tool description for LLM consumption */
  description: string;
  /** Tool category */
  category: ToolCategory;
  /** Input parameters schema */
  parameters: ToolParameter[];
  /** Execute the tool */
  execute(input: TInput, context: ToolContext): Promise<ToolResult<TOutput>>;
  /** Optional: Validate input before execution */
  validate?: (input: TInput) => ValidationResult;
  /** Optional: Transform output */
  transform?: (output: TOutput) => TOutput;
  /** Tool metadata */
  metadata: ToolMetadata;
}

/**
 * Tool categories for organization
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
 * Tool parameter definition
 */
export interface ToolParameter {
  /** Parameter name */
  name: string;
  /** Parameter type */
  type: ToolParameterType;
  /** Parameter description */
  description: string;
  /** Whether parameter is required */
  required: boolean;
  /** Default value */
  default?: unknown;
  /** Validation constraints */
  constraints?: ParameterConstraints;
  /** Example value */
  example?: unknown;
}

/**
 * Supported parameter types
 */
export type ToolParameterType =
  | 'string'
  | 'number'
  | 'boolean'
  | 'object'
  | 'array'
  | 'file'
  | 'enum';

/**
 * Parameter validation constraints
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
  /** Allowed values (for enum) */
  enum?: unknown[];
  /** Pattern (regex for strings) */
  pattern?: string;
}

/**
 * Tool execution context
 */
export interface ToolContext {
  /** Session identifier */
  sessionId: string;
  /** User identifier */
  userId?: string;
  /** Agent identifier (if called by agent) */
  agentId?: string;
  /** Shared state across tools */
  state: Map<string, unknown>;
  /** Execution metadata */
  metadata: {
    startTime: number;
    traceId: string;
    parentTraceId?: string;
  };
}

/**
 * Tool execution result
 */
export interface ToolResult<TOutput = unknown> {
  /** Whether execution was successful */
  success: boolean;
  /** Result data */
  data?: TOutput;
  /** Error message if failed */
  error?: string;
  /** Error details */
  errorDetails?: unknown;
  /** Execution duration in milliseconds */
  duration: number;
  /** Tokens used (if applicable) */
  tokensUsed?: number;
  /** Additional metadata */
  metadata?: Record<string, unknown>;
}

/**
 * Validation result
 */
export interface ValidationResult {
  /** Whether input is valid */
  valid: boolean;
  /** Validation errors */
  errors: ValidationError[];
}

/**
 * Validation error
 */
export interface ValidationError {
  /** Parameter name with error */
  parameter: string;
  /** Error message */
  message: string;
  /** Error code */
  code?: string;
}

/**
 * Tool metadata
 */
export interface ToolMetadata {
  /** Tool version */
  version: string;
  /** Tool author */
  author?: string;
  /** Tags for search */
  tags: string[];
  /** Estimated execution time (ms) */
  estimatedDuration?: number;
  /** Whether tool requires API key */
  requiresAuth?: boolean;
  /** Required services */
  dependencies?: string[];
}

// ============================================================================
// Tool Pipeline
// ============================================================================

/**
 * Tool pipeline for composable operations
 */
export class ToolPipeline<TInput = unknown, TOutput = unknown> {
  private tools: Array<{
    tool: Tool;
    name: string;
    condition?: (result: ToolResult) => boolean;
  }> = [];

  /**
   * Add a tool to the pipeline
   */
  add<T>(
    tool: Tool<T, unknown>,
    options?: {
      name?: string;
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
   * Execute the pipeline
   */
  async execute(
    initialInput: unknown,
    context: ToolContext
  ): Promise<ToolResult<TOutput>> {
    let currentInput = initialInput;
    const startTime = Date.now();

    for (const { tool, name, condition } of this.tools) {
      // Check condition if provided
      if (condition && this.tools.indexOf({ tool, name, condition }) > 0) {
        const prevResult = await this.tools[this.tools.indexOf({ tool, name, condition }) - 1].tool.execute(
          currentInput as never,
          context
        );
        if (!condition(prevResult)) {
          continue; // Skip this tool
        }
      }

      const result = await tool.execute(currentInput as never, context);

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
   * Get pipeline description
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
 * Central registry for all tools
 */
export class ToolRegistry {
  private tools: Map<string, Tool> = new Map();
  private categories: Map<ToolCategory, Set<string>> = new Map();

  /**
   * Register a tool
   */
  register<TInput, TOutput>(tool: Tool<TInput, TOutput>): void {
    this.tools.set(tool.id, tool);

    // Add to category
    if (!this.categories.has(tool.category)) {
      this.categories.set(tool.category, new Set());
    }
    this.categories.get(tool.category)!.add(tool.id);
  }

  /**
   * Get a tool by ID
   */
  get<TInput = unknown, TOutput = unknown>(id: string): Tool<TInput, TOutput> | undefined {
    return this.tools.get(id) as Tool<TInput, TOutput> | undefined;
  }

  /**
   * Get all tools
   */
  getAll(): Tool[] {
    return Array.from(this.tools.values());
  }

  /**
   * Get tools by category
   */
  getByCategory(category: ToolCategory): Tool[] {
    const ids = this.categories.get(category);
    if (!ids) return [];

    return Array.from(ids).map((id) => this.tools.get(id)!);
  }

  /**
   * Search tools by query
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
   * Unregister a tool
   */
  unregister(id: string): boolean {
    const tool = this.tools.get(id);
    if (!tool) return false;

    this.tools.delete(id);
    this.categories.get(tool.category)?.delete(id);
    return true;
  }

  /**
   * Get tool schema for LLM function calling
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
   * Get all tool schemas for LLM function calling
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
 * Tracks tool execution for monitoring and analytics
 */
export class ToolExecutionTracker {
  private executions: Map<string, ToolExecutionRecord> = new Map();

  /**
   * Record a tool execution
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
   * Get execution record by ID
   */
  get(id: string): ToolExecutionRecord | undefined {
    return this.executions.get(id);
  }

  /**
   * Get executions by tool ID
   */
  getByTool(toolId: string, limit: number = 100): ToolExecutionRecord[] {
    return Array.from(this.executions.values())
      .filter((r) => r.toolId === toolId)
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, limit);
  }

  /**
   * Get executions by session
   */
  getBySession(sessionId: string): ToolExecutionRecord[] {
    return Array.from(this.executions.values())
      .filter((r) => r.sessionId === sessionId)
      .sort((a, b) => a.timestamp - b.timestamp);
  }

  /**
   * Get statistics for a tool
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

  private generateId(): string {
    return `exec_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }
}

/**
 * Tool execution record
 */
export interface ToolExecutionRecord {
  id: string;
  toolId: string;
  sessionId: string;
  userId?: string;
  agentId?: string;
  timestamp: number;
  duration: number;
  success: boolean;
  error?: string;
  inputSize: number;
  outputSize: number;
  tokensUsed?: number;
}

/**
 * Tool statistics
 */
export interface ToolStats {
  totalExecutions: number;
  successRate: number;
  avgDuration: number;
  lastExecution: number;
}

// ============================================================================
// Singleton Instances
// ============================================================================

let defaultRegistry: ToolRegistry | null = null;
let defaultTracker: ToolExecutionTracker | null = null;

export function getToolRegistry(): ToolRegistry {
  if (!defaultRegistry) {
    defaultRegistry = new ToolRegistry();
  }
  return defaultRegistry;
}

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
 * Validate tool input against parameters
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
