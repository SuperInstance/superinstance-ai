/**
 * si-agent-director - Common Module Exports
 *
 * Central export point for all common types, registries,
 * and shared utilities.
 */

// Re-export all types
export * from './AgentTypes';

// Re-export registry functions
export * from './AgentRegistry';

// Re-export context manager (Confucius-pattern integration)
export * from './AgentContextManager';
