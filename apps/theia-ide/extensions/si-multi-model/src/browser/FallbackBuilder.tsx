/**
 * FallbackBuilder - Interactive fallback chain builder
 *
 * This component provides a drag-and-drop interface for building and
 * managing fallback chains for the multi-model router.
 */

import * as React from 'react';
import { useState, useEffect, useCallback } from 'react';
import {
  ProviderId,
  FallbackChain,
  FallbackCondition,
  FallbackConditionType,
} from '../common/ProviderTypes';
import { getProviderConfig, DEFAULT_PROVIDERS } from '../common/ProviderRegistry';
import '../style/multi-model.css';

interface FallbackBuilderProps {
  onChainChange?: (chains: FallbackChain[]) => void;
  className?: string;
}

interface DragItem {
  providerId: ProviderId;
  type: 'primary' | 'fallback' | 'available';
}

export const FallbackBuilder: React.FC<FallbackBuilderProps> = ({
  onChainChange,
  className = '',
}) => {
  const [chains, setChains] = useState<FallbackChain[]>([]);
  const [selectedChain, setSelectedChain] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editingChain, setEditingChain] = useState<Partial<FallbackChain>>({
    name: '',
    description: '',
    primaryProvider: ProviderId.OPENAI,
    fallbackProviders: [],
    conditions: [],
    maxRetries: 3,
    retryDelay: 1000,
    enabled: true,
  });

  useEffect(() => {
    loadChains();
  }, []);

  const loadChains = useCallback(async () => {
    try {
      const stored = localStorage.getItem('si-fallback-chains');
      if (stored) {
        const parsed = JSON.parse(stored);
        setChains(parsed);
      } else {
        // Create default chain
        const defaultChain: FallbackChain = {
          id: 'default',
          name: 'Default Chain',
          description: 'Standard fallback chain for general use',
          primaryProvider: ProviderId.OPENAI,
          fallbackProviders: [ProviderId.ANTHROPIC, ProviderId.GROQ],
          conditions: getDefaultConditions(),
          maxRetries: 3,
          retryDelay: 1000,
          enabled: true,
        };
        setChains([defaultChain]);
        saveChains([defaultChain]);
      }
    } catch (error) {
      console.error('Failed to load chains:', error);
    }
  }, []);

  const saveChains = useCallback((updatedChains: FallbackChain[]) => {
    setChains(updatedChains);
    localStorage.setItem('si-fallback-chains', JSON.stringify(updatedChains));
    onChainChange?.(updatedChains);
  }, [onChainChange]);

  const getDefaultConditions = (): FallbackCondition[] => [
    {
      type: FallbackConditionType.ERROR,
      enabled: true,
    },
    {
      type: FallbackConditionType.TIMEOUT,
      threshold: 30000,
      enabled: true,
    },
    {
      type: FallbackConditionType.RATE_LIMIT,
      enabled: true,
    },
  ];

  const startNewChain = useCallback(() => {
    setEditingChain({
      name: 'New Chain',
      description: '',
      primaryProvider: ProviderId.OPENAI,
      fallbackProviders: [],
      conditions: getDefaultConditions(),
      maxRetries: 3,
      retryDelay: 1000,
      enabled: true,
    });
    setIsEditing(true);
    setSelectedChain(null);
  }, []);

  const editChain = useCallback((chain: FallbackChain) => {
    setEditingChain(chain);
    setIsEditing(true);
    setSelectedChain(chain.id);
  }, []);

  const saveChain = useCallback(() => {
    if (!editingChain.name || !editingChain.primaryProvider) {
      alert('Please provide a name and primary provider');
      return;
    }

    const newChain: FallbackChain = {
      id: editingChain.id || `chain-${Date.now()}`,
      name: editingChain.name,
      description: editingChain.description || '',
      primaryProvider: editingChain.primaryProvider,
      fallbackProviders: editingChain.fallbackProviders || [],
      conditions: editingChain.conditions || getDefaultConditions(),
      maxRetries: editingChain.maxRetries || 3,
      retryDelay: editingChain.retryDelay || 1000,
      enabled: editingChain.enabled ?? true,
    };

    let updatedChains: FallbackChain[];
    const existingIndex = chains.findIndex(c => c.id === newChain.id);

    if (existingIndex >= 0) {
      updatedChains = [...chains];
      updatedChains[existingIndex] = newChain;
    } else {
      updatedChains = [...chains, newChain];
    }

    saveChains(updatedChains);
    setIsEditing(false);
    setSelectedChain(newChain.id);
  }, [editingChain, chains, saveChains]);

  const deleteChain = useCallback((chainId: string) => {
    if (confirm('Are you sure you want to delete this fallback chain?')) {
      const updated = chains.filter(c => c.id !== chainId);
      saveChains(updated);
      if (selectedChain === chainId) {
        setSelectedChain(null);
      }
    }
  }, [chains, selectedChain, saveChains]);

  const toggleChainEnabled = useCallback((chainId: string) => {
    const updated = chains.map(c =>
      c.id === chainId ? { ...c, enabled: !c.enabled } : c
    );
    saveChains(updated);
  }, [chains, saveChains]);

  const addToFallbacks = useCallback((providerId: ProviderId) => {
    if (!editingChain.fallbackProviders?.includes(providerId)) {
      setEditingChain(prev => ({
        ...prev,
        fallbackProviders: [...(prev.fallbackProviders || []), providerId],
      }));
    }
  }, [editingChain.fallbackProviders]);

  const removeFromFallbacks = useCallback((providerId: ProviderId) => {
    setEditingChain(prev => ({
      ...prev,
      fallbackProviders: prev.fallbackProviders?.filter(p => p !== providerId) || [],
    }));
  }, []);

  const moveFallback = useCallback((fromIndex: number, toIndex: number) => {
    const fallbacks = [...(editingChain.fallbackProviders || [])];
    const [removed] = fallbacks.splice(fromIndex, 1);
    fallbacks.splice(toIndex, 0, removed);
    setEditingChain(prev => ({ ...prev, fallbackProviders: fallbacks }));
  }, [editingChain.fallbackProviders]);

  const updateCondition = useCallback((index: number, updates: Partial<FallbackCondition>) => {
    const conditions = [...(editingChain.conditions || [])];
    conditions[index] = { ...conditions[index], ...updates };
    setEditingChain(prev => ({ ...prev, conditions }));
  }, [editingChain.conditions]);

  const getConditionLabel = (type: FallbackConditionType): string => {
    switch (type) {
      case FallbackConditionType.ERROR: return 'On Error';
      case FallbackConditionType.TIMEOUT: return 'On Timeout';
      case FallbackConditionType.RATE_LIMIT: return 'On Rate Limit';
      case FallbackConditionType.RETRY_COUNT: return 'Max Retries';
      case FallbackConditionType.COST_THRESHOLD: return 'Cost Threshold';
      case FallbackConditionType.LATENCY_THRESHOLD: return 'Latency Threshold';
      case FallbackConditionType.CONTENT_FILTER: return 'Content Filter';
      default: return type;
    }
  };

  const getConditionPlaceholder = (type: FallbackConditionType): string => {
    switch (type) {
      case FallbackConditionType.TIMEOUT: return 'Timeout (ms)';
      case FallbackConditionType.RETRY_COUNT: return 'Max retry count';
      case FallbackConditionType.COST_THRESHOLD: return 'Cost threshold ($)';
      case FallbackConditionType.LATENCY_THRESHOLD: return 'Latency threshold (ms)';
      default: return '';
    }
  };

  return (
    <div className={`fallback-builder ${className}`}>
      <div className="panel-header">
        <h2>Fallback Chain Builder</h2>
        <p className="panel-description">
          Configure provider fallback chains to ensure reliability and cost optimization.
          Drag to reorder fallback providers.
        </p>
      </div>

      <div className="fallback-builder-content">
        {/* Chain List Sidebar */}
        <div className="chain-list-sidebar">
          <div className="sidebar-header">
            <h3>Fallback Chains</h3>
            <button className="btn-primary btn-sm" onClick={startNewChain}>
              + New Chain
            </button>
          </div>

          <div className="chain-list">
            {chains.map(chain => (
              <div
                key={chain.id}
                className={`chain-list-item ${selectedChain === chain.id ? 'active' : ''} ${!chain.enabled ? 'disabled' : ''}`}
                onClick={() => !isEditing && editChain(chain)}
              >
                <div className="chain-item-header">
                  <h4>{chain.name}</h4>
                  <button
                    className="chain-toggle"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleChainEnabled(chain.id);
                    }}
                  >
                    {chain.enabled ? '🔌' : '⏻'}
                  </button>
                </div>
                <p className="chain-item-description">
                  {chain.primaryProvider} → {chain.fallbackProviders.slice(0, 2).join(', ')}
                  {chain.fallbackProviders.length > 2 && ` +${chain.fallbackProviders.length - 2}`}
                </p>
                {!isEditing && selectedChain === chain.id && (
                  <div className="chain-item-actions">
                    <button
                      className="btn-icon"
                      onClick={(e) => {
                        e.stopPropagation();
                        editChain(chain);
                      }}
                      title="Edit"
                    >
                      ✏️
                    </button>
                    <button
                      className="btn-icon btn-danger"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteChain(chain.id);
                      }}
                      title="Delete"
                    >
                      🗑️
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Chain Editor */}
        <div className="chain-editor">
          {isEditing ? (
            <div className="chain-edit-form">
              <div className="form-header">
                <h3>{editingChain.id ? 'Edit Chain' : 'New Chain'}</h3>
                <div className="form-actions">
                  <button className="btn-secondary btn-sm" onClick={() => setIsEditing(false)}>
                    Cancel
                  </button>
                  <button className="btn-primary btn-sm" onClick={saveChain}>
                    Save Chain
                  </button>
                </div>
              </div>

              <div className="form-group">
                <label>Chain Name</label>
                <input
                  type="text"
                  value={editingChain.name}
                  onChange={(e) => setEditingChain(prev => ({ ...prev, name: e.target.value }))}
                  className="form-input"
                  placeholder="e.g., Production Chain"
                />
              </div>

              <div className="form-group">
                <label>Description (Optional)</label>
                <input
                  type="text"
                  value={editingChain.description}
                  onChange={(e) => setEditingChain(prev => ({ ...prev, description: e.target.value }))}
                  className="form-input"
                  placeholder="Describe when this chain should be used"
                />
              </div>

              <div className="form-row">
                <div className="form-group flex-1">
                  <label>Primary Provider</label>
                  <select
                    value={editingChain.primaryProvider}
                    onChange={(e) => setEditingChain(prev => ({ ...prev, primaryProvider: e.target.value as ProviderId }))}
                    className="form-select"
                  >
                    {Object.entries(DEFAULT_PROVIDERS).map(([id, config]) => (
                      <option key={id} value={id}>{config.displayName}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label>Max Retries</label>
                  <input
                    type="number"
                    min="0"
                    max="10"
                    value={editingChain.maxRetries}
                    onChange={(e) => setEditingChain(prev => ({ ...prev, maxRetries: parseInt(e.target.value) }))}
                    className="form-input"
                  />
                </div>

                <div className="form-group">
                  <label>Retry Delay (ms)</label>
                  <input
                    type="number"
                    min="0"
                    max="30000"
                    step="100"
                    value={editingChain.retryDelay}
                    onChange={(e) => setEditingChain(prev => ({ ...prev, retryDelay: parseInt(e.target.value) }))}
                    className="form-input"
                  />
                </div>
              </div>

              <div className="fallback-providers-section">
                <h4>Fallback Providers</h4>
                <p className="section-hint">Drag to reorder. Fallbacks are tried in order.</p>

                {editingChain.fallbackProviders && editingChain.fallbackProviders.length > 0 ? (
                  <div className="fallback-providers-list">
                    {editingChain.fallbackProviders.map((providerId, index) => {
                      const config = getProviderConfig(providerId);
                      return (
                        <div key={providerId} className="fallback-provider-item">
                          <span className="provider-order">{index + 1}</span>
                          <span className="provider-name">{config.displayName}</span>
                          <div className="provider-actions">
                            <button
                              className="btn-icon"
                              onClick={() => moveFallback(index, Math.max(0, index - 1))}
                              disabled={index === 0}
                              title="Move up"
                            >
                              ↑
                            </button>
                            <button
                              className="btn-icon"
                              onClick={() => moveFallback(index, Math.min((editingChain.fallbackProviders?.length || 0) - 1, index + 1))}
                              disabled={index === (editingChain.fallbackProviders?.length || 0) - 1}
                              title="Move down"
                            >
                              ↓
                            </button>
                            <button
                              className="btn-icon btn-danger"
                              onClick={() => removeFromFallbacks(providerId)}
                              title="Remove"
                            >
                              ✕
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="empty-fallbacks">No fallback providers added.</p>
                )}

                <div className="add-fallback-dropdown">
                  <select
                    className="form-select"
                    onChange={(e) => {
                      if (e.target.value) {
                        addToFallbacks(e.target.value as ProviderId);
                        e.target.value = '';
                      }
                    }}
                    value=""
                  >
                    <option value="">+ Add fallback provider...</option>
                    {Object.entries(DEFAULT_PROVIDERS)
                      .filter(([id]) => id !== editingChain.primaryProvider && !(editingChain.fallbackProviders?.includes(id as ProviderId)))
                      .map(([id, config]) => (
                        <option key={id} value={id}>{config.displayName}</option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="fallback-conditions-section">
                <h4>Fallback Conditions</h4>
                <p className="section-hint">Configure when to trigger fallback to the next provider.</p>

                <div className="conditions-list">
                  {editingChain.conditions?.map((condition, index) => (
                    <div key={index} className="condition-item">
                      <label className="condition-checkbox">
                        <input
                          type="checkbox"
                          checked={condition.enabled}
                          onChange={(e) => updateCondition(index, { enabled: e.target.checked })}
                        />
                        <span className="condition-label">{getConditionLabel(condition.type)}</span>
                      </label>

                      {condition.threshold !== undefined && (
                        <input
                          type="number"
                          value={condition.threshold}
                          onChange={(e) => updateCondition(index, { threshold: parseFloat(e.target.value) })}
                          className="form-input condition-input"
                          placeholder={getConditionPlaceholder(condition.type)}
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : selectedChain ? (
            <div className="chain-view">
              {(() => {
                const chain = chains.find(c => c.id === selectedChain);
                if (!chain) return null;

                return (
                  <>
                    <div className="chain-view-header">
                      <div className="chain-status">
                        <span className={`status-badge ${chain.enabled ? 'enabled' : 'disabled'}`}>
                          {chain.enabled ? 'Enabled' : 'Disabled'}
                        </span>
                      </div>
                      <button className="btn-primary btn-sm" onClick={() => editChain(chain)}>
                        Edit Chain
                      </button>
                    </div>

                    <div className="chain-view-section">
                      <h4>Overview</h4>
                      <div className="chain-overview">
                        <div className="overview-item">
                          <span className="overview-label">Name</span>
                          <span className="overview-value">{chain.name}</span>
                        </div>
                        <div className="overview-item">
                          <span className="overview-label">Max Retries</span>
                          <span className="overview-value">{chain.maxRetries}</span>
                        </div>
                        <div className="overview-item">
                          <span className="overview-label">Retry Delay</span>
                          <span className="overview-value">{chain.retryDelay}ms</span>
                        </div>
                      </div>
                    </div>

                    <div className="chain-view-section">
                      <h4>Provider Chain</h4>
                      <div className="provider-chain-visual">
                        <div className="chain-step primary">
                          <div className="step-indicator primary">1</div>
                          <div className="step-content">
                            <span className="step-label">Primary</span>
                            <span className="step-provider">{getProviderConfig(chain.primaryProvider).displayName}</span>
                          </div>
                        </div>

                        {chain.fallbackProviders.map((providerId, index) => (
                          <React.Fragment key={providerId}>
                            <div className="chain-arrow">↓</div>
                            <div className="chain-step fallback">
                              <div className="step-indicator fallback">{index + 2}</div>
                              <div className="step-content">
                                <span className="step-label">Fallback {index + 1}</span>
                                <span className="step-provider">{getProviderConfig(providerId).displayName}</span>
                              </div>
                            </div>
                          </React.Fragment>
                        ))}
                      </div>
                    </div>

                    <div className="chain-view-section">
                      <h4>Trigger Conditions</h4>
                      <div className="conditions-tags">
                        {chain.conditions
                          .filter(c => c.enabled)
                          .map((condition, index) => (
                            <span key={index} className="condition-tag">
                              {getConditionLabel(condition.type)}
                              {condition.threshold && ` (${condition.threshold})`}
                            </span>
                          ))}
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>
          ) : (
            <div className="empty-chain-state">
              <div className="empty-state-icon">🔗</div>
              <h3>Select a Fallback Chain</h3>
              <p>Choose a chain from the sidebar or create a new one.</p>
              <button className="btn-primary" onClick={startNewChain}>
                Create New Chain
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default FallbackBuilder;
