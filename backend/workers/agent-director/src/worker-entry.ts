/**
 * SuperInstance.AI - Agent Director Worker Entry Point
 *
 * Entry point that wires up the DI container and exports the worker.
 */

import { getRootContainer, registerService, registerServiceValue } from '@superinstance/di';
import { StructuredLogger, ILoggingService } from '@superinstance/di/services';
import { SecurityServiceAdapter, ISecurityService } from '@superinstance/di/services';
import { ConfigService, IConfigService } from '@superinstance/di/services';
import type { Env } from './AgentDirectorWorker.js';
import { createWorker } from './AgentDirectorWorker.js';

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
      serviceName: 'agent-director-worker',
      minLevel: process.env.LOG_LEVEL as any || 'info',
    });
    registerServiceValue(ILoggingService, logger);
  }

  if (!container.has(ISecurityService)) {
    const security = new SecurityServiceAdapter();
    registerServiceValue(ISecurityService, security);
  }

  if (!container.has(IConfigService)) {
    const config = new ConfigService();
    registerServiceValue(IConfigService, config);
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
const config = container.resolve<typeof ConfigService>(IConfigService);

// Create worker instance
const worker = createWorker({ security, logger, config });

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
  name: 'agent-director-worker',
  version: '2.0.0',
  description: 'Multi-agent orchestration worker with dependency injection',
  author: 'SuperInstance.AI',
  license: 'MIT',
};
