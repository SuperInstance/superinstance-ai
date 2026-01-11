/**
 * Frontend Module - si-multi-model extension
 *
 * This module binds all frontend components and services for Theia IDE.
 */

import { ContainerModule } from 'inversify';
import { WidgetFactory } from '@theia/core/lib/browser/widget-manager';
import { FrontendApplicationContribution, FrontendApplication } from '@theia/core/lib/browser/frontend-application';
import { CommandContribution, CommandRegistry } from '@theia/core/lib/common';
import { MenuContribution, MenuModelRegistry } from '@theia/core/lib/common/menu';
import { TabBarToolbarContribution, TabBarToolbarRegistry } from '@theia/core/lib/browser/shell/tab-bar-toolbar';

import {
  MultiModelWidget,
  MultiModelFrontendContribution,
  MultiModelCommandContribution,
  MultiModelMenuContribution,
  MultiModelToolbarContribution,
} from '../MultiModelExtension';

import { ProviderConfigPanel } from './ProviderConfigPanel';
import { ApiKeyManager } from './ApiKeyManager';
import { FallbackBuilder } from './FallbackBuilder';
import { CostComparison } from './CostComparison';
import { LatencyMonitor } from './LatencyMonitor';
import { UsageStats } from './UsageStats';
import { ModelPlayground } from './ModelPlayground';
import { HealthStatus } from './HealthStatus';

import '../style/multi-model.css';

/**
 * Frontend module container
 */
export default new ContainerModule((bind, _unbind, isBound, rebind) => {
  // Bind main widget
  bind(MultiModelWidget).toSelf();
  bind(WidgetFactory).toDynamicValue(ctx => ({
    id: MultiModelWidget.ID,
    createWidget: () => ctx.container.get<MultiModelWidget>(MultiModelWidget),
  })).inSingletonScope();

  // Bind frontend contributions
  bind(MultiModelFrontendContribution).toSelf().inSingletonScope();
  bind(FrontendApplicationContribution).toService(MultiModelFrontendContribution);

  // Bind command contribution
  bind(MultiModelCommandContribution).toSelf().inSingletonScope();
  bind(CommandContribution).toService(MultiModelCommandContribution);

  // Bind menu contribution
  bind(MultiModelMenuContribution).toSelf().inSingletonScope();
  bind(MenuContribution).toService(MultiModelMenuContribution);

  // Bind toolbar contribution
  bind(MultiModelToolbarContribution).toSelf().inSingletonScope();
  bind(TabBarToolbarContribution).toService(MultiModelToolbarContribution);

  // Export components for potential external use
  bind(ProviderConfigPanel).toSelf();
  bind(ApiKeyManager).toSelf();
  bind(FallbackBuilder).toSelf();
  bind(CostComparison).toSelf();
  bind(LatencyMonitor).toSelf();
  bind(UsageStats).toSelf();
  bind(ModelPlayground).toSelf();
  bind(HealthStatus).toSelf();
});

/**
 * Service for interacting with the multi-model router
 */
export const MultiModelService = {
  /**
   * Get the current provider configuration
   */
  async getProviderConfig(): Promise<any> {
    try {
      const stored = localStorage.getItem('si-multi-model-providers');
      return stored ? JSON.parse(stored) : {};
    } catch (error) {
      console.error('Failed to get provider config:', error);
      return {};
    }
  },

  /**
   * Update provider configuration
   */
  async updateProviderConfig(providerId: string, config: any): Promise<void> {
    try {
      const stored = localStorage.getItem('si-multi-model-providers');
      const providers = stored ? JSON.parse(stored) : {};
      providers[providerId] = { ...providers[providerId], ...config };
      localStorage.setItem('si-multi-model-providers', JSON.stringify(providers));
    } catch (error) {
      console.error('Failed to update provider config:', error);
      throw error;
    }
  },

  /**
   * Get fallback chains configuration
   */
  async getFallbackChains(): Promise<any[]> {
    try {
      const stored = localStorage.getItem('si-fallback-chains');
      return stored ? JSON.parse(stored) : [];
    } catch (error) {
      console.error('Failed to get fallback chains:', error);
      return [];
    }
  },

  /**
   * Update fallback chains configuration
   */
  async updateFallbackChains(chains: any[]): Promise<void> {
    try {
      localStorage.setItem('si-fallback-chains', JSON.stringify(chains));
    } catch (error) {
      console.error('Failed to update fallback chains:', error);
      throw error;
    }
  },

  /**
   * Get usage statistics
   */
  async getUsageStats(period: string = 'day'): Promise<any> {
    try {
      const stored = localStorage.getItem(`si-usage-stats-${period}`);
      return stored ? JSON.parse(stored) : null;
    } catch (error) {
      console.error('Failed to get usage stats:', error);
      return null;
    }
  },

  /**
   * Get provider health status
   */
  async getProviderHealth(): Promise<any> {
    try {
      const stored = localStorage.getItem('si-provider-health');
      return stored ? JSON.parse(stored) : {};
    } catch (error) {
      console.error('Failed to get provider health:', error);
      return {};
    }
  },

  /**
   * Run health check on a provider
   */
  async runHealthCheck(providerId: string): Promise<any> {
    try {
      // In production, this would call the backend service
      // For now, return a mock result
      return {
        providerId,
        status: 'healthy',
        timestamp: new Date().toISOString(),
        latency: Math.floor(Math.random() * 2000) + 500,
      };
    } catch (error) {
      console.error('Failed to run health check:', error);
      throw error;
    }
  },

  /**
   * Test a model with a prompt
   */
  async testModel(request: any): Promise<any> {
    try {
      // In production, this would call the backend router
      // For now, return a mock result
      await new Promise(resolve => setTimeout(resolve, 1500));
      return {
        providerId: request.providerId,
        modelId: request.modelId,
        success: true,
        latency: 1500,
        tokens: { input: 100, output: 200, total: 300 },
        cost: 0.002,
        response: 'This is a simulated response. In production, this would contain the actual model response.',
      };
    } catch (error) {
      console.error('Failed to test model:', error);
      throw error;
    }
  },
};

// Export types for external use
export * from '../common/ProviderTypes';
export * from '../common/ProviderRegistry';
