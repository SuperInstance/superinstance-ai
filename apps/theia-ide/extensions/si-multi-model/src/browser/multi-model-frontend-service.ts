/**
 * Multi-Model Frontend Service
 *
 * Service layer for frontend-backend communication in the si-multi-model extension.
 */

import { injectable } from 'inversify';
import { EventEmitter, Event } from '@theia/core/lib/common/event';
import { FrontendApplicationContribution } from '@theia/core/lib/browser/frontend-application';

import {
  ProviderId,
  ProviderConfig,
  FallbackChain,
  UsageStats,
  HealthCheckResult,
  ModelTestRequest,
  ModelTestResponse,
  SystemAlert,
} from '../common/ProviderTypes';

/**
 * Configuration state interface
 */
interface ConfigState {
  providers: Record<ProviderId, Partial<ProviderConfig>>;
  fallbackChains: FallbackChain[];
  globalSettings: any;
}

/**
 * Multi-model frontend service
 */
@injectable()
export class MultiModelFrontendService implements FrontendApplicationContribution {

  private readonly _onConfigDidChange = new EventEmitter<ConfigState>();
  private readonly _onProviderHealthChanged = new EventEmitter<Record<ProviderId, ProviderHealthStatus>>();
  private readonly _onAlert = new EventEmitter<SystemAlert>();

  /**
   * Event fired when configuration changes
   */
  readonly onConfigDidChange: Event<ConfigState> = this._onConfigDidChange.event;

  /**
   * Event fired when provider health status changes
   */
  readonly onProviderHealthChanged: Event<Record<ProviderId, ProviderHealthStatus>> = this._onProviderHealthChanged.event;

  /**
   * Event fired when a new alert is created
   */
  readonly onAlert: Event<SystemAlert> = this._onAlert.event;

  async initialize(): Promise<void> {
    // Load initial configuration
    await this.loadConfig();
  }

  /**
   * Get current configuration from localStorage
   */
  async getConfig(): Promise<ConfigState> {
    try {
      const providersJson = localStorage.getItem('si-multi-model-providers');
      const chainsJson = localStorage.getItem('si-fallback-chains');
      const settingsJson = localStorage.getItem('si-router-settings');

      return {
        providers: providersJson ? JSON.parse(providersJson) : {},
        fallbackChains: chainsJson ? JSON.parse(chainsJson) : [],
        globalSettings: settingsJson ? JSON.parse(settingsJson) : this.getDefaultSettings(),
      };
    } catch (error) {
      console.error('Failed to load config:', error);
      return this.getDefaultConfig();
    }
  }

  /**
   * Save configuration to localStorage
   */
  async saveConfig(config: ConfigState): Promise<void> {
    try {
      localStorage.setItem('si-multi-model-providers', JSON.stringify(config.providers));
      localStorage.setItem('si-fallback-chains', JSON.stringify(config.fallbackChains));
      localStorage.setItem('si-router-settings', JSON.stringify(config.globalSettings));
      this._onConfigDidChange.fire(config);
    } catch (error) {
      console.error('Failed to save config:', error);
      throw error;
    }
  }

  /**
   * Get provider configurations
   */
  async getProviders(): Promise<Record<ProviderId, Partial<ProviderConfig>>> {
    const config = await this.getConfig();
    return config.providers;
  }

  /**
   * Update a single provider configuration
   */
  async updateProvider(providerId: ProviderId, updates: Partial<ProviderConfig>): Promise<void> {
    const config = await this.getConfig();
    config.providers[providerId] = { ...config.providers[providerId], ...updates };
    await this.saveConfig(config);
  }

  /**
   * Get fallback chains
   */
  async getFallbackChains(): Promise<FallbackChain[]> {
    const config = await this.getConfig();
    return config.fallbackChains;
  }

  /**
   * Update fallback chains
   */
  async updateFallbackChains(chains: FallbackChain[]): Promise<void> {
    const config = await this.getConfig();
    config.fallbackChains = chains;
    await this.saveConfig(config);
  }

  /**
   * Get usage statistics for a period
   */
  async getUsageStats(period: string = 'day'): Promise<UsageStats | null> {
    try {
      const stored = localStorage.getItem(`si-usage-stats-${period}`);
      if (stored) {
        const data = JSON.parse(stored);
        // Convert date strings back to Date objects
        if (data.startDate) data.startDate = new Date(data.startDate);
        if (data.endDate) data.endDate = new Date(data.endDate);
        if (data.costOverTime) {
          data.costOverTime.forEach((point: any) => {
            point.timestamp = new Date(point.timestamp);
          });
        }
        return data;
      }
      return null;
    } catch (error) {
      console.error('Failed to get usage stats:', error);
      return null;
    }
  }

  /**
   * Get provider health status
   */
  async getProviderHealth(): Promise<Record<ProviderId, ProviderHealthStatus>> {
    try {
      const stored = localStorage.getItem('si-provider-health');
      if (stored) {
        const data = JSON.parse(stored);
        // Extract just the status for each provider
        const health: Record<ProviderId, ProviderHealthStatus> = {} as any;
        Object.entries(data).forEach(([id, healthData]: [string, any]) => {
          health[id as ProviderId] = healthData.status;
        });
        return health;
      }
      return {} as Record<ProviderId, ProviderHealthStatus>;
    } catch (error) {
      console.error('Failed to get provider health:', error);
      return {} as Record<ProviderId, ProviderHealthStatus>;
    }
  }

  /**
   * Run health check on all enabled providers
   */
  async runHealthCheck(providerId?: ProviderId): Promise<Record<string, HealthCheckResult>> {
    // In production, this would make backend API calls
    // For now, return mock data
    const results: Record<string, HealthCheckResult> = {};

    const providersToCheck = providerId
      ? [providerId]
      : Object.keys(await this.getProviders());

    for (const id of providersToCheck) {
      results[id] = {
        providerId: id as ProviderId,
        status: 'healthy',
        timestamp: new Date(),
        latency: Math.floor(Math.random() * 2000) + 500,
        details: {
          apiKeyValid: Math.random() > 0.1,
          endpointReachable: true,
          modelsAvailable: [],
        },
      };
    }

    // Update health status in localStorage
    this.updateProviderHealth(results);

    return results;
  }

  /**
   * Test a model with a prompt
   */
  async testModel(request: ModelTestRequest): Promise<ModelTestResponse> {
    // In production, this would route through the backend
    await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 2000));

    const latency = Math.floor(Math.random() * 2000) + 500;
    const inputTokens = Math.floor(request.prompt.length / 4);
    const outputTokens = Math.floor(Math.random() * 500) + 100;

    return {
      providerId: request.providerId,
      modelId: request.modelId,
      success: Math.random() > 0.1,
      latency,
      tokens: {
        input: inputTokens,
        output: outputTokens,
        total: inputTokens + outputTokens,
      },
      cost: (inputTokens + outputTokens) * 0.000001,
      response: 'Simulated response from the model. In production, this would be the actual AI response.',
    };
  }

  /**
   * Get alerts
   */
  async getAlerts(): Promise<SystemAlert[]> {
    try {
      const stored = localStorage.getItem('si-provider-alerts');
      if (stored) {
        const alerts = JSON.parse(stored);
        // Convert date strings back to Date objects
        alerts.forEach((alert: SystemAlert) => {
          alert.timestamp = new Date(alert.timestamp);
        });
        return alerts;
      }
      return [];
    } catch (error) {
      console.error('Failed to get alerts:', error);
      return [];
    }
  }

  /**
   * Acknowledge an alert
   */
  async acknowledgeAlert(alertId: string): Promise<void> {
    const alerts = await this.getAlerts();
    const updated = alerts.map(a =>
      a.id === alertId ? { ...a, acknowledged: true } : a
    );
    localStorage.setItem('si-provider-alerts', JSON.stringify(updated));
  }

  /**
   * Dismiss an alert
   */
  async dismissAlert(alertId: string): Promise<void> {
    const alerts = await this.getAlerts();
    const updated = alerts.filter(a => a.id !== alertId);
    localStorage.setItem('si-provider-alerts', JSON.stringify(updated));
  }

  /**
   * Get API key info (without exposing the actual key)
   */
  async getApiKeyInfo(providerId: ProviderId): Promise<{ hasKey: boolean; last4?: string; keyName?: string } | null> {
    try {
      const stored = localStorage.getItem(`si-api-key-${providerId}`);
      if (stored) {
        const keyInfo = JSON.parse(stored);
        return {
          hasKey: true,
          last4: keyInfo.keyLast4,
          keyName: keyInfo.keyName,
        };
      }
      return { hasKey: false };
    } catch (error) {
      console.error('Failed to get API key info:', error);
      return null;
    }
  }

  /**
   * Set API key for a provider
   */
  async setApiKey(providerId: ProviderId, key: string, keyName?: string): Promise<void> {
    const keyInfo = {
      providerId,
      keyLast4: key.slice(-4),
      keyName: keyName || `${providerId} Key`,
      createdAt: new Date().toISOString(),
      lastValidated: new Date().toISOString(),
    };

    localStorage.setItem(`si-api-key-${providerId}`, JSON.stringify(keyInfo));

    // Store encrypted key (in production, use proper encryption)
    const encrypted = btoa(key);
    localStorage.setItem(`si-api-key-${providerId}-encrypted`, encrypted);
  }

  /**
   * Remove API key for a provider
   */
  async removeApiKey(providerId: ProviderId): Promise<void> {
    localStorage.removeItem(`si-api-key-${providerId}`);
    localStorage.removeItem(`si-api-key-${providerId}-encrypted`);
  }

  /**
   * Get default configuration
   */
  private getDefaultConfig(): ConfigState {
    return {
      providers: {},
      fallbackChains: [],
      globalSettings: this.getDefaultSettings(),
    };
  }

  /**
   * Get default global settings
   */
  private getDefaultSettings(): any {
    return {
      maxRetries: 3,
      retryDelay: 1000,
      timeout: 30000,
      enableCostOptimization: true,
      costAlertThreshold: 10.0,
      enableLatencyTracking: true,
      enableHealthChecks: true,
      healthCheckInterval: 30000,
    };
  }

  /**
   * Load configuration on initialize
   */
  private async loadConfig(): Promise<void> {
    await this.getConfig();
  }

  /**
   * Update provider health in localStorage
   */
  private updateProviderHealth(results: Record<string, HealthCheckResult>): void {
    try {
      const stored = localStorage.getItem('si-provider-health');
      const existing = stored ? JSON.parse(stored) : {};

      Object.entries(results).forEach(([providerId, result]) => {
        existing[providerId] = {
          providerId: result.providerId,
          status: result.status,
          lastCheck: result.timestamp,
          latency: result.latency,
          uptime: 0.95,
          errorRate: result.status === 'healthy' ? 0 : 0.1,
          consecutiveFailures: result.status === 'healthy' ? 0 : 1,
        };
      });

      localStorage.setItem('si-provider-health', JSON.stringify(existing));

      // Fire health change event
      const healthStatus: Record<ProviderId, ProviderHealthStatus> = {} as any;
      Object.entries(results).forEach(([id, result]) => {
        healthStatus[id as ProviderId] = result.status;
      });
      this._onProviderHealthChanged.fire(healthStatus);
    } catch (error) {
      console.error('Failed to update provider health:', error);
    }
  }
}

// Re-export types for convenience
export type { ConfigState };

// Import ProviderHealthStatus for type usage
type ProviderHealthStatus = 'healthy' | 'degraded' | 'down' | 'unknown';
