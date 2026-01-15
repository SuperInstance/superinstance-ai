/**
 * SuperInstance.AI - Memory Worker Entry Point
 *
 * Entry point that wires up the DI container and exports the worker.
 */

import { getRootContainer, registerServiceValue } from '@superinstance/di';
import { StructuredLogger, ILoggingService } from '@superinstance/di/services';
import { SecurityServiceAdapter, ISecurityService } from '@superinstance/di/services';
import type { Env } from './MemoryWorker.js';
import { createWorker } from './MemoryWorker.js';

// ============================================================================
// Container Bootstrap
// ============================================================================

/**
 * Initialize the DI container with required services
 */
function bootstrapContainer() {
  const container = getRootContainer();

  // Register core services if not already registered
  if (!container.has(ILoggingService)) {
    const logger = new StructuredLogger({
      serviceName: 'memory-worker',
      minLevel: process.env.LOG_LEVEL as any || 'info',
    });
    registerServiceValue(ILoggingService, logger);
  }

  if (!container.has(ISecurityService)) {
    const security = new SecurityServiceAdapter();
    registerServiceValue(ISecurityService, security);
  }

  return container;
}

// ============================================================================
// Worker Instance
// ============================================================================

// Bootstrap container
const container = bootstrapContainer();

// Resolve services
const security = container.resolve<typeof SecurityServiceAdapter>(ISecurityService);
const logger = container.resolve<typeof StructuredLogger>(ILoggingService);

// Create worker instance
const worker = createWorker({ security, logger });

// ============================================================================
// Cloudflare Worker Export
// ============================================================================

export default {
  /**
   * Main fetch handler for Cloudflare Workers
   */
  fetch: (request: Request, env: Env, ctx: ExecutionContext) => {
    return worker.fetch(request, env, ctx);
  },
};

// ============================================================================
// Module Info
// ============================================================================

export const moduleInfo = {
  name: 'memory-worker',
  version: '2.0.0',
  description: 'Memory system worker with dependency injection',
  author: 'SuperInstance.AI',
  license: 'MIT',
};
