/**
 * @superinstance/tool-stdlib - Tool Standard Library
 *
 * A standardized tool interface and composition framework based on Confucius
 * patterns for tool integration with AI agents.
 *
 * @packageDocumentation
 *
 * ## Overview
 *
 * This library provides a common interface for defining, registering, and
 * executing tools that can be called by AI agents. It implements patterns
 * from the Confucius AI research project for consistent tool composition,
 * execution tracking, and error handling.
 *
 * ## Key Features
 *
 * - **Common Interface**: All tools implement the same Tool interface
 * - **Execution Tracking**: Record all tool executions for monitoring and analytics
 * - **Tool Pipelines**: Chain tools together with conditional execution
 * - **LLM Integration**: Generate schemas for function calling
 * - **Input Validation**: Standardized parameter validation
 *
 * ## Usage
 *
 * ```typescript
 * import { Tool, getToolRegistry, ToolCategory } from '@superinstance/tool-stdlib';
 *
 * // Define a tool
 * const weatherTool: Tool<{ city: string }, { temp: number }> = {
 *   id: 'weather:get',
 *   name: 'Get Weather',
 *   description: 'Get current weather for a city',
 *   category: 'utility',
 *   parameters: [
 *     { name: 'city', type: 'string', required: true, description: 'City name' },
 *   ],
 *   execute: async (input, context) => {
 *     const temp = await fetchTemperature(input.city);
 *     return { success: true, data: { temp }, duration: 100 };
 *   },
 *   metadata: { version: '1.0.0', tags: ['weather', 'api'] },
 * };
 *
 * // Register the tool
 * const registry = getToolRegistry();
 * registry.register(weatherTool);
 *
 * // Use in a pipeline
 * const pipeline = new ToolPipeline()
 *   .add(weatherTool)
 *   .add(formatTool);
 * ```
 */

export * from './core';

// ============================================================================
// Public API Re-exports
// ============================================================================

// Re-exports with proper documentation
import {
  Tool,
  ToolRegistry,
  ToolPipeline,
  ToolExecutionTracker,
  getToolRegistry,
  getToolTracker,
  validateToolInput,
} from './core';

export {
  Tool,
  ToolRegistry,
  ToolPipeline,
  ToolExecutionTracker,
  getToolRegistry,
  getToolTracker,
  validateToolInput,
};

// Types
export type {
  ToolCategory,
  ToolContext,
  ToolParameter,
  ToolResult,
  ValidationResult,
  ToolMetadata,
  ToolExecutionRecord,
  ToolStats,
} from './core';
