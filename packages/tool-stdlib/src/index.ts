/**
 * @superinstance/tool-stdlib - Tool Standard Library
 *
 * Standardized tool interface and composition framework
 * based on Confucius patterns for tool integration.
 */

export * from './core';

// Re-exports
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
