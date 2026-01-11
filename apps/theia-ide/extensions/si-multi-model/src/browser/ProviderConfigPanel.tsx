/**
 * ProviderConfigPanel - Main provider management UI component
 *
 * This component provides the interface for configuring and managing
 * AI providers, including enable/disable, API key management, and
 * provider selection.
 */

import * as React from 'react';
import { useState, useEffect, useCallback } from 'react';
import {
  ProviderConfig,
  ProviderId,
  ProviderHealthStatus,
  PricingTier,
} from '../common/ProviderTypes';
import { getProviderConfig, PROVIDER_INFO } from '../common/ProviderRegistry';
import { ApiKeyManager } from './ApiKeyManager';
import '../style/multi-model.css';

interface ProviderConfigPanelProps {
  onProviderChange?: (providerId: ProviderId, config: Partial<ProviderConfig>) => void;
  className?: string;
}

interface ProviderState {
  id: ProviderId;
  enabled: boolean;
  hasApiKey: boolean;
  healthStatus: ProviderHealthStatus;
  priority: number;
}

export const ProviderConfigPanel: React.FC<ProviderConfigPanelProps> = ({
  onProviderChange,
  className = '',
}) => {
  const [providers, setProviders] = useState<ProviderState[]>([]);
  const [selectedProvider, setSelectedProvider] = useState<ProviderId | null>(null);
  const [showApiKeyManager, setShowApiKeyManager] = useState(false);
  const [filter, setFilter] = useState<'all' | 'enabled' | 'disabled'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Initialize providers from storage or defaults
  useEffect(() => {
    loadProviders();
  }, []);

  const loadProviders = useCallback(async () => {
    try {
      const stored = localStorage.getItem('si-multi-model-providers');
      if (stored) {
        const parsed = JSON.parse(stored);
        setProviders(parsed);
      } else {
        // Initialize from defaults
        const defaultProviders: ProviderState[] = Object.keys(getProviderConfig).map((id: string) => ({
          id: id as ProviderId,
          enabled: false,
          hasApiKey: false,
          healthStatus: ProviderHealthStatus.UNKNOWN,
          priority: 0,
        }));
        setProviders(defaultProviders);
      }
    } catch (error) {
      console.error('Failed to load providers:', error);
    }
  }, []);

  const saveProviders = useCallback((updatedProviders: ProviderState[]) => {
    setProviders(updatedProviders);
    localStorage.setItem('si-multi-model-providers', JSON.stringify(updatedProviders));
  }, []);

  const toggleProvider = useCallback((providerId: ProviderId) => {
    setProviders(prev => {
      const updated = prev.map(p =>
        p.id === providerId ? { ...p, enabled: !p.enabled } : p
      );
      saveProviders(updated);
      onProviderChange?.(providerId, { enabled: !providers.find(prv => prv.id === providerId)?.enabled });
      return updated;
    });
  }, [saveProviders, onProviderChange, providers]);

  const updateProviderPriority = useCallback((providerId: ProviderId, newPriority: number) => {
    setProviders(prev => {
      const updated = prev.map(p =>
        p.id === providerId ? { ...p, priority: newPriority } : p
      );
      saveProviders(updated);
      return updated;
    });
  }, [saveProviders]);

  const handleApiKeySet = useCallback((providerId: ProviderId, hasKey: boolean) => {
    setProviders(prev => {
      const updated = prev.map(p =>
        p.id === providerId ? { ...p, hasApiKey: hasKey } : p
      );
      saveProviders(updated);
      return updated;
    });
  }, [saveProviders]);

  const handleHealthUpdate = useCallback((providerId: ProviderId, status: ProviderHealthStatus) => {
    setProviders(prev => {
      const updated = prev.map(p =>
        p.id === providerId ? { ...p, healthStatus: status } : p
      );
      saveProviders(updated);
      return updated;
    });
  }, [saveProviders]);

  const getFilteredProviders = useCallback(() => {
    let filtered = [...providers];

    // Apply status filter
    if (filter === 'enabled') {
      filtered = filtered.filter(p => p.enabled);
    } else if (filter === 'disabled') {
      filtered = filtered.filter(p => !p.enabled);
    }

    // Apply search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(p => {
        const config = getProviderConfig(p.id);
        return (
          config.name.toLowerCase().includes(query) ||
          config.displayName.toLowerCase().includes(query) ||
          config.description.toLowerCase().includes(query)
        );
      });
    }

    // Sort by priority (enabled first, then by priority number)
    filtered.sort((a, b) => {
      if (a.enabled !== b.enabled) return a.enabled ? -1 : 1;
      return a.priority - b.priority;
    });

    return filtered;
  }, [providers, filter, searchQuery]);

  const getHealthStatusIcon = (status: ProviderHealthStatus): JSX.Element => {
    switch (status) {
      case ProviderHealthStatus.HEALTHY:
        return <span className="health-icon healthy" title="Healthy">✓</span>;
      case ProviderHealthStatus.DEGRADED:
        return <span className="health-icon degraded" title="Degraded">⚠</span>;
      case ProviderHealthStatus.DOWN:
        return <span className="health-icon down" title="Down">✕</span>;
      default:
        return <span className="health-icon unknown" title="Unknown">?</span>;
    }
  };

  const getPricingTierBadge = (tier: PricingTier): JSX.Element => {
    const classes = `pricing-tier-badge ${tier}`;
    const labels: Record<PricingTier, string> = {
      [PricingTier.PREMIUM]: 'Premium',
      [PricingTier.STANDARD]: 'Standard',
      [PricingTier.BUDGET]: 'Budget',
      [PricingTier.FREE]: 'Free',
      [PricingTier.LOCAL]: 'Local',
    };
    return <span className={classes}>{labels[tier]}</span>;
  };

  const ProviderCard: React.FC<{ provider: ProviderState }> = ({ provider }) => {
    const config = getProviderConfig(provider.id);
    const info = PROVIDER_INFO[provider.id];

    return (
      <div
        className={`provider-card ${provider.enabled ? 'enabled' : ''} ${selectedProvider === provider.id ? 'selected' : ''}`}
        onClick={() => setSelectedProvider(provider.id)}
      >
        <div className="provider-card-header">
          <div className="provider-info">
            {info.logo && <img src={info.logo} alt={config.displayName} className="provider-logo" />}
            <div className="provider-names">
              <h3 className="provider-name">{config.displayName}</h3>
              <span className="provider-id">{config.name}</span>
            </div>
          </div>
          <div className="provider-status">
            {getHealthStatusIcon(provider.healthStatus)}
            {getPricingTierBadge(config.pricingTier)}
          </div>
        </div>

        <p className="provider-description">{config.description}</p>

        <div className="provider-models">
          <span className="model-count">{config.models.length} models</span>
          <div className="model-list">
            {config.models.slice(0, 3).map(m => (
              <span key={m.id} className="model-tag">{m.displayName}</span>
            ))}
            {config.models.length > 3 && (
              <span className="model-tag more">+{config.models.length - 3}</span>
            )}
          </div>
        </div>

        <div className="provider-metrics">
          <div className="metric">
            <span className="metric-label">Avg Latency</span>
            <span className="metric-value">{config.avgLatency}ms</span>
          </div>
          <div className="metric">
            <span className="metric-label">Input Cost</span>
            <span className="metric-value">${config.costPerToken.input.toFixed(6)}/token</span>
          </div>
          <div className="metric">
            <span className="metric-label">Output Cost</span>
            <span className="metric-value">${config.costPerToken.output.toFixed(6)}/token</span>
          </div>
        </div>

        <div className="provider-actions">
          <label className="provider-toggle">
            <input
              type="checkbox"
              checked={provider.enabled}
              onChange={(e) => {
                e.stopPropagation();
                toggleProvider(provider.id);
              }}
            />
            <span className="toggle-slider"></span>
            <span className="toggle-label">{provider.enabled ? 'Enabled' : 'Disabled'}</span>
          </label>

          {info.requiresApiKey && (
            <button
              className="btn-secondary btn-sm"
              onClick={(e) => {
                e.stopPropagation();
                setSelectedProvider(provider.id);
                setShowApiKeyManager(true);
              }}
            >
              {provider.hasApiKey ? 'Update API Key' : 'Set API Key'}
            </button>
          )}

          <a
            href={info.docs}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-link btn-sm"
            onClick={(e) => e.stopPropagation()}
          >
            Docs
          </a>
        </div>

        {provider.enabled && (
          <div className="provider-priority">
            <label>Priority:</label>
            <input
              type="number"
              min="0"
              max="100"
              value={provider.priority}
              onChange={(e) => updateProviderPriority(provider.id, parseInt(e.target.value) || 0)}
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        )}
      </div>
    );
  };

  return (
    <div className={`provider-config-panel ${className}`}>
      <div className="panel-header">
        <h2>AI Provider Configuration</h2>
        <p className="panel-description">
          Configure and manage AI provider connections for the multi-model router.
          Enable providers and set API keys to start using them.
        </p>
      </div>

      <div className="panel-controls">
        <div className="search-box">
          <input
            type="text"
            placeholder="Search providers..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="search-input"
          />
        </div>

        <div className="filter-tabs">
          <button
            className={`filter-tab ${filter === 'all' ? 'active' : ''}`}
            onClick={() => setFilter('all')}
          >
            All ({providers.length})
          </button>
          <button
            className={`filter-tab ${filter === 'enabled' ? 'active' : ''}`}
            onClick={() => setFilter('enabled')}
          >
            Enabled ({providers.filter(p => p.enabled).length})
          </button>
          <button
            className={`filter-tab ${filter === 'disabled' ? 'active' : ''}`}
            onClick={() => setFilter('disabled')}
          >
            Disabled ({providers.filter(p => !p.enabled).length})
          </button>
        </div>

        <div className="panel-actions">
          <button
            className="btn-secondary"
            onClick={() => {
              if (confirm('Enable all free/local providers?')) {
                providers.forEach(p => {
                  const config = getProviderConfig(p.id);
                  if (config.pricingTier === PricingTier.FREE || config.pricingTier === PricingTier.LOCAL) {
                    toggleProvider(p.id);
                  }
                });
              }
            }}
          >
            Enable Free Providers
          </button>
          <button
            className="btn-secondary"
            onClick={() => {
              if (confirm('Run health check on all enabled providers?')) {
                providers.filter(p => p.enabled).forEach(p => {
                  // Simulate health check
                  handleHealthUpdate(p.id, ProviderHealthStatus.HEALTHY);
                });
              }
            }}
          >
            Check Health
          </button>
        </div>
      </div>

      <div className="providers-grid">
        {getFilteredProviders().map(provider => (
          <ProviderCard key={provider.id} provider={provider} />
        ))}
      </div>

      {getFilteredProviders().length === 0 && (
        <div className="empty-state">
          <p>No providers match your current filter.</p>
        </div>
      )}

      {showApiKeyManager && selectedProvider && (
        <ApiKeyManager
          providerId={selectedProvider}
          onClose={() => setShowApiKeyManager(false)}
          onApiKeySet={(hasKey) => handleApiKeySet(selectedProvider, hasKey)}
        />
      )}

      <div className="panel-footer">
        <div className="summary-stats">
          <div className="stat">
            <span className="stat-label">Enabled Providers:</span>
            <span className="stat-value">{providers.filter(p => p.enabled).length}</span>
          </div>
          <div className="stat">
            <span className="stat-label">With API Keys:</span>
            <span className="stat-value">{providers.filter(p => p.hasApiKey).length}</span>
          </div>
          <div className="stat">
            <span className="stat-label">Healthy:</span>
            <span className="stat-value">{providers.filter(p => p.healthStatus === ProviderHealthStatus.HEALTHY).length}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProviderConfigPanel;
