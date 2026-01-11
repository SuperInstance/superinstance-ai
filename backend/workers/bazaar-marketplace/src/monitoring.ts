/**
 * Monitoring Module for Bazaar Marketplace Worker
 *
 * Performance tracking for asset publishing, purchasing, ratings,
 * reviews, reputation, moderation, and forking operations.
 */

import {
  getMonitoring,
  type MonitoringManager,
  type MonitoringConfig,
  createMonitoredKV,
} from '../../../shared/monitoring/src/index';

// ============================================================================
// Marketplace-Specific Metrics
// ============================================================================

export interface MarketplaceMetrics {
  recordListingPublished: (creatorId: string, assetType: string, price: number) => void;
  recordListingPurchased: (listingId: string, buyerId: string, price: number) => void;
  recordRatingSubmitted: (listingId: string, userId: string, score: number) => void;
  recordModerationAction: (action: string, targetId: string, result: string) => void;
  recordForkCreated: (originalListingId: string, forkListingId: string) => void;
  recordSearch: (query: string, resultCount: number, duration: number) => void;
  recordTransaction: (type: string, amount: number, success: boolean) => void;
}

// ============================================================================
// Configuration
// ============================================================================

const MARKETPLACE_BUDGETS = [
  {
    name: 'listing_publish_latency',
    budget: {
      maxLatency: 2000, // 2 seconds to publish
      maxErrorRate: 0.01,
      maxMemoryUsage: 70,
      maxCpuTime: 3000,
    },
    cooldown: 60000,
    handler: async (alert) => {
      console.warn(`[Marketplace Alert] ${alert.name}: ${alert.message}`);
    },
  },
  {
    name: 'purchase_latency',
    budget: {
      maxLatency: 3000, // 3 seconds for purchase
      maxErrorRate: 0.005, // Purchases should be very reliable
      maxMemoryUsage: 70,
      maxCpuTime: 5000,
    },
    cooldown: 30000,
    handler: async (alert) => {
      console.warn(`[Marketplace Alert] ${alert.name}: ${alert.message}`);
    },
  },
];

// ============================================================================
// Monitoring State
// ============================================================================

let monitoringManager: MonitoringManager | null = null;
let startTime: number = Date.now();

/**
 * Initialize monitoring for bazaar marketplace worker
 */
export function initializeMarketplaceMonitoring(env: any): MonitoringManager {
  if (monitoringManager) {
    return monitoringManager;
  }

  const config: MonitoringConfig = {
    serviceName: 'bazaar-marketplace-worker',
    environment: env.ENVIRONMENT || 'development',
    enabled: true,
    sampleRate: 1.0,
    maxSamples: 10000,
    budgets: MARKETPLACE_BUDGETS,
  };

  monitoringManager = getMonitoring(config);

  return monitoringManager;
}

/**
 * Get monitoring instance
 */
export function getMarketplaceMonitoring(): MonitoringManager | null {
  return monitoringManager;
}

// ============================================================================
// Marketplace Metrics
// ============================================================================

/**
 * Create marketplace-specific metrics recorder
 */
export function createMarketplaceMetrics(manager: MonitoringManager): MarketplaceMetrics {
  return {
    recordListingPublished: (creatorId: string, assetType: string, price: number) => {
      manager.getStore().incrementCounter('marketplace_listings_published_total', 1, {
        asset_type: assetType,
      });
      manager.getStore().setGauge('marketplace_listing_price', price, {
        asset_type: assetType,
      });
    },

    recordListingPurchased: (listingId: string, buyerId: string, price: number) => {
      manager.getStore().incrementCounter('marketplace_purchases_total', 1);
      manager.getStore().recordTiming('marketplace_purchase_duration', 0);
      manager.getStore().setGauge('marketplace_purchase_amount', price);
    },

    recordRatingSubmitted: (listingId: string, userId: string, score: number) => {
      manager.getStore().incrementCounter('marketplace_ratings_total', 1, {
        score: score.toString(),
      });
    },

    recordModerationAction: (action: string, targetId: string, result: string) => {
      manager.getStore().incrementCounter('marketplace_moderation_actions_total', 1, {
        action,
        result,
      });
    },

    recordForkCreated: (originalListingId: string, forkListingId: string) => {
      manager.getStore().incrementCounter('marketplace_forks_created_total', 1);
    },

    recordSearch: (query: string, resultCount: number, duration: number) => {
      manager.getStore().recordTiming('marketplace_search_duration', duration);
      manager.getStore().setGauge('marketplace_search_results', resultCount);
    },

    recordTransaction: (type: string, amount: number, success: boolean) => {
      manager.getStore().incrementCounter('marketplace_transactions_total', 1, {
        type,
        success: success.toString(),
      });
      manager.getStore().setGauge('marketplace_transaction_amount', amount, { type });
    },
  };
}

// ============================================================================
// Health Check
// ============================================================================

export interface MarketplaceHealthCheck {
  listings: {
    totalListings: number;
    pendingModeration: number;
    byType: Record<string, number>;
  };
  transactions: {
    totalPurchases: number;
    totalVolume: number;
    avgPurchaseValue: number;
  };
  ratings: {
    totalRatings: number;
    averageRating: number;
  };
  moderation: {
    queueSize: number;
    avgProcessingTime: number;
  };
}

/**
 * Perform marketplace health check
 */
export async function performMarketplaceHealthCheck(
  manager: MonitoringManager
): Promise<MarketplaceHealthCheck> {
  // Get metrics from store
  const totalPurchases = manager.getStore()['counters'].get('marketplace_purchases_total') || 0;
  const totalRatings = manager.getStore()['counters'].get('marketplace_ratings_total') || 0;

  return {
    listings: {
      totalListings: manager.getStore()['counters'].get('marketplace_listings_published_total') || 0,
      pendingModeration: 0, // Would query from moderation queue
      byType: {}, // Would aggregate from asset_type labels
    },
    transactions: {
      totalPurchases,
      totalVolume: 0, // Would sum from purchase amounts
      avgPurchaseValue: 0, // Would calculate from gauges
    },
    ratings: {
      totalRatings,
      averageRating: 0, // Would calculate from score distribution
    },
    moderation: {
      queueSize: 0, // Would query from moderation manager
      avgProcessingTime: manager.getStore().calculatePercentiles('marketplace_moderation_duration')?.avg || 0,
    },
  };
}

// ============================================================================
// Middleware
// ============================================================================>

/**
 * Wrap request handler with marketplace monitoring
 */
export function withMarketplaceMonitoring<T extends Request>(
  manager: MonitoringManager,
  handler: (request: T, env: any, ctx: ExecutionContext) => Promise<Response>
) {
  return async (request: T, env: any, ctx: ExecutionContext): Promise<Response> => {
    const url = new URL(request.url);
    const startTime = Date.now();
    const requestId = crypto.randomUUID();

    try {
      manager.recordRequest(request.method, url.pathname, 0);

      const response = await handler(request, env, ctx);

      const duration = Date.now() - startTime;
      manager.completeRequest(requestId, duration, request.method, url.pathname, response.status);

      response.headers.set('X-Request-ID', requestId);
      response.headers.set('X-Server-Timing', `total;dur=${duration}`);

      return response;
    } catch (error) {
      if (error instanceof Error) {
        manager.getStore().recordError(error, {
          type: error.name,
          endpoint: url.pathname,
        });
      }
      throw error;
    }
  };
}

// ============================================================================
// Re-exports
// ============================================================================

export { getMonitoring, type MonitoringManager, type MonitoringConfig };
