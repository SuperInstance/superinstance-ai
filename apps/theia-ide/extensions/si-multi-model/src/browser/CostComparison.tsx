/**
 * CostComparison - Cost visualization and comparison chart
 *
 * This component provides visual comparison of costs across providers
 * and models, helping users make cost-effective routing decisions.
 */

import * as React from 'react';
import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ProviderId,
  ModelConfig,
  CostComparisonData,
  PricingTier,
} from '../common/ProviderTypes';
import { DEFAULT_PROVIDERS, calculateRequestCost } from '../common/ProviderRegistry';
import '../style/multi-model.css';

interface CostComparisonProps {
  className?: string;
  onModelSelect?: (providerId: ProviderId, modelId: string) => void;
}

type ViewMode = 'chart' | 'table' | 'calculator';
type SortBy = 'cost' | 'latency' | 'name' | 'reliability';
type SortOrder = 'asc' | 'desc';

export const CostComparison: React.FC<CostComparisonProps> = ({
  className = '',
  onModelSelect,
}) => {
  const [viewMode, setViewMode] = useState<ViewMode>('chart');
  const [sortBy, setSortBy] = useState<SortBy>('cost');
  [sortOrder, setSortOrder] = useState<SortOrder>('asc');
  const [selectedProvider, setSelectedProvider] = useState<ProviderId | 'all'>('all');
  const [filterTier, setFilterTier] = useState<PricingTier | 'all'>('all');

  // Calculator state
  const [calcInput, setCalcInput] = useState(1000);
  const [calcOutput, setCalcOutput] = useState(1000);
  const [calcRequests, setCalcRequests] = useState(100);

  const costData = useMemo(() => {
    const data: CostComparisonData[] = [];

    Object.entries(DEFAULT_PROVIDERS).forEach(([providerId, provider]) => {
      provider.models.forEach(model => {
        if (model.available) {
          const inputCost = model.inputCostPerMillion;
          const outputCost = model.outputCostPerMillion;
          const avgCostPer1K = (inputCost + outputCost) / 2 / 1000;

          data.push({
            modelId: model.id,
            modelName: model.displayName,
            providerId: providerId as ProviderId,
            providerName: provider.displayName,
            inputCostPerMillion: inputCost,
            outputCostPerMillion: outputCost,
            estimatedCostPer1KTokens: avgCostPer1K,
            avgLatency: provider.avgLatency,
            reliability: 0.95, // Placeholder - would come from actual stats
          });
        }
      });
    });

    return data;
  }, []);

  const filteredAndSortedData = useMemo(() => {
    let filtered = [...costData];

    // Apply provider filter
    if (selectedProvider !== 'all') {
      filtered = filtered.filter(d => d.providerId === selectedProvider);
    }

    // Apply tier filter
    if (filterTier !== 'all') {
      filtered = filtered.filter(d => {
        const provider = DEFAULT_PROVIDERS[d.providerId];
        return provider.pricingTier === filterTier;
      });
    }

    // Sort
    filtered.sort((a, b) => {
      let comparison = 0;

      switch (sortBy) {
        case 'cost':
          comparison = a.estimatedCostPer1KTokens - b.estimatedCostPer1KTokens;
          break;
        case 'latency':
          comparison = a.avgLatency - b.avgLatency;
          break;
        case 'name':
          comparison = a.modelName.localeCompare(b.modelName);
          break;
        case 'reliability':
          comparison = a.reliability - b.reliability;
          break;
      }

      return sortOrder === 'asc' ? comparison : -comparison;
    });

    return filtered;
  }, [costData, selectedProvider, filterTier, sortBy, sortOrder]);

  const handleSort = useCallback((newSortBy: SortBy) => {
    if (sortBy === newSortBy) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(newSortBy);
      setSortOrder('asc');
    }
  }, [sortBy, sortOrder]);

  const calculateMonthlyCost = useCallback((data: CostComparisonData) => {
    const monthlyTokens = (calcInput + calcOutput) * calcRequests;
    const inputMonthly = calcInput * calcRequests;
    const outputMonthly = calcOutput * calcRequests;

    const inputCost = (inputMonthly / 1000000) * data.inputCostPerMillion;
    const outputCost = (outputMonthly / 1000000) * data.outputCostPerMillion;

    return inputCost + outputCost;
  }, [calcInput, calcOutput, calcRequests]);

  const maxCost = useMemo(() => {
    return Math.max(...filteredAndSortedData.map(d => d.estimatedCostPer1KTokens));
  }, [filteredAndSortedData]);

  const getCostColor = (cost: number): string => {
    if (cost === 0) return '#10b981'; // Free
    if (cost < 0.0001) return '#22c55e'; // Very cheap
    if (cost < 0.001) return '#84cc16'; // Cheap
    if (cost < 0.01) return '#eab308'; // Moderate
    if (cost < 0.1) return '#f97316'; // Expensive
    return '#ef4444'; // Very expensive
  };

  const formatCost = (cost: number): string => {
    if (cost === 0) return 'Free';
    if (cost < 0.00001) return `$${(cost * 1000000).toFixed(2)}/M`;
    if (cost < 0.0001) return `$${(cost * 1000000).toFixed(1)}/M`;
    if (cost < 0.001) return `$${(cost * 1000000).toFixed(0)}/M`;
    return `$${cost.toFixed(4)}/1K`;
  };

  const BarChart: React.FC = () => (
    <div className="cost-bar-chart">
      <div className="chart-header">
        <h4>Cost per 1K Tokens (Input + Output Average)</h4>
      </div>

      <div className="chart-container">
        {filteredAndSortedData.map((data) => {
          const barWidth = maxCost > 0 ? (data.estimatedCostPer1KTokens / maxCost) * 100 : 0;
          const costColor = getCostColor(data.estimatedCostPer1KTokens);

          return (
            <div key={`${data.providerId}-${data.modelId}`} className="chart-row">
              <div className="chart-label">
                <span className="model-name">{data.modelName}</span>
                <span className="provider-name">{data.providerName}</span>
              </div>

              <div className="chart-bar-container">
                <div
                  className="chart-bar"
                  style={{
                    width: `${Math.max(barWidth, 1)}%`,
                    backgroundColor: costColor,
                  }}
                >
                  <span className="bar-label">{formatCost(data.estimatedCostPer1KTokens)}</span>
                </div>
              </div>

              <div className="chart-details">
                <span>In: ${data.inputCostPerMillion}/M</span>
                <span>Out: ${data.outputCostPerMillion}/M</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  const TableView: React.FC = () => (
    <div className="cost-table-view">
      <div className="table-header">
        <h4>Cost Comparison Table</h4>
      </div>

      <div className="table-container">
        <table className="cost-table">
          <thead>
            <tr>
              <th onClick={() => handleSort('name')} className={sortBy === 'name' ? 'sorted' : ''}>
                Model {sortBy === 'name' && (sortOrder === 'asc' ? '↑' : '↓')}
              </th>
              <th>Provider</th>
              <th onClick={() => handleSort('cost')} className={sortBy === 'cost' ? 'sorted' : ''}>
                Cost/1K Tokens {sortBy === 'cost' && (sortOrder === 'asc' ? '↑' : '↓')}
              </th>
              <th>Input (per 1M)</th>
              <th>Output (per 1M)</th>
              <th onClick={() => handleSort('latency')} className={sortBy === 'latency' ? 'sorted' : ''}>
                Latency {sortBy === 'latency' && (sortOrder === 'asc' ? '↑' : '↓')}
              </th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {filteredAndSortedData.map((data) => (
              <tr
                key={`${data.providerId}-${data.modelId}`}
                className="table-row"
              >
                <td className="model-cell">
                  <span className="model-name">{data.modelName}</span>
                </td>
                <td className="provider-cell">
                  <span className="provider-badge" style={{
                    backgroundColor: getCostColor(data.estimatedCostPer1KTokens),
                  }}>
                    {data.providerName}
                  </span>
                </td>
                <td className="cost-cell">
                  <span className="cost-value" style={{
                    color: getCostColor(data.estimatedCostPer1KTokens),
                  }}>
                    {formatCost(data.estimatedCostPer1KTokens)}
                  </span>
                </td>
                <td className="input-cost-cell">${data.inputCostPerMillion.toFixed(2)}</td>
                <td className="output-cost-cell">${data.outputCostPerMillion.toFixed(2)}</td>
                <td className="latency-cell">{data.avgLatency}ms</td>
                <td className="action-cell">
                  <button
                    className="btn-sm btn-secondary"
                    onClick={() => onModelSelect?.(data.providerId, data.modelId)}
                  >
                    Select
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  const CalculatorView: React.FC = () => (
    <div className="cost-calculator-view">
      <div className="calculator-header">
        <h4>Cost Calculator</h4>
        <p>Estimate monthly costs based on your usage patterns.</p>
      </div>

      <div className="calculator-inputs">
        <div className="calc-input-group">
          <label>Average Input Tokens per Request</label>
          <input
            type="number"
            value={calcInput}
            onChange={(e) => setCalcInput(parseInt(e.target.value) || 0)}
            className="form-input"
          />
        </div>

        <div className="calc-input-group">
          <label>Average Output Tokens per Request</label>
          <input
            type="number"
            value={calcOutput}
            onChange={(e) => setCalcOutput(parseInt(e.target.value) || 0)}
            className="form-input"
          />
        </div>

        <div className="calc-input-group">
          <label>Requests per Month</label>
          <input
            type="number"
            value={calcRequests}
            onChange={(e) => setCalcRequests(parseInt(e.target.value) || 0)}
            className="form-input"
          />
        </div>
      </div>

      <div className="calculator-results">
        <h5>Estimated Monthly Cost by Model</h5>

        <div className="calc-results-list">
          {filteredAndSortedData.slice(0, 10).map((data) => {
            const monthlyCost = calculateMonthlyCost(data);
            return (
              <div key={`${data.providerId}-${data.modelId}`} className="calc-result-item">
                <div className="result-model">
                  <span className="model-name">{data.modelName}</span>
                  <span className="provider-name">{data.providerName}</span>
                </div>
                <div className="result-cost">
                  <span className="cost-value" style={{
                    color: getCostColor(monthlyCost),
                  }}>
                    ${monthlyCost.toFixed(2)}
                  </span>
                  <span className="cost-detail">
                    {((calcInput + calcOutput) * calcRequests / 1000).toFixed(0)}K tokens/month
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="calculator-summary">
        <div className="summary-card">
          <span className="summary-label">Total Tokens per Month</span>
          <span className="summary-value">
            {((calcInput + calcOutput) * calcRequests).toLocaleString()}
          </span>
        </div>
        <div className="summary-card">
          <span className="summary-label">Lowest Monthly Cost</span>
          <span className="summary-value green">
            ${Math.min(...filteredAndSortedData.map(d => calculateMonthlyCost(d))).toFixed(2)}
          </span>
        </div>
        <div className="summary-card">
          <span className="summary-label">Highest Monthly Cost</span>
          <span className="summary-value orange">
            ${Math.max(...filteredAndSortedData.map(d => calculateMonthlyCost(d))).toFixed(2)}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div className={`cost-comparison ${className}`}>
      <div className="panel-header">
        <h2>Cost Comparison</h2>
        <p className="panel-description">
          Compare costs across all providers and models to optimize your spending.
        </p>
      </div>

      <div className="panel-controls">
        <div className="view-mode-tabs">
          <button
            className={`view-tab ${viewMode === 'chart' ? 'active' : ''}`}
            onClick={() => setViewMode('chart')}
          >
            Chart
          </button>
          <button
            className={`view-tab ${viewMode === 'table' ? 'active' : ''}`}
            onClick={() => setViewMode('table')}
          >
            Table
          </button>
          <button
            className={`view-tab ${viewMode === 'calculator' ? 'active' : ''}`}
            onClick={() => setViewMode('calculator')}
          >
            Calculator
          </button>
        </div>

        <div className="filters">
          <select
            value={selectedProvider}
            onChange={(e) => setSelectedProvider(e.target.value as ProviderId | 'all')}
            className="form-select"
          >
            <option value="all">All Providers</option>
            {Object.entries(DEFAULT_PROVIDERS).map(([id, config]) => (
              <option key={id} value={id}>{config.displayName}</option>
            ))}
          </select>

          <select
            value={filterTier}
            onChange={(e) => setFilterTier(e.target.value as PricingTier | 'all')}
            className="form-select"
          >
            <option value="all">All Tiers</option>
            <option value={PricingTier.FREE}>Free</option>
            <option value={PricingTier.LOCAL}>Local</option>
            <option value={PricingTier.BUDGET}>Budget</option>
            <option value={PricingTier.STANDARD}>Standard</option>
            <option value={PricingTier.PREMIUM}>Premium</option>
          </select>
        </div>
      </div>

      <div className="cost-content">
        {viewMode === 'chart' && <BarChart />}
        {viewMode === 'table' && <TableView />}
        {viewMode === 'calculator' && <CalculatorView />}
      </div>

      <div className="panel-footer">
        <div className="cost-legend">
          <span className="legend-item">
            <span className="legend-color" style={{ backgroundColor: '#10b981' }}></span>
            Free
          </span>
          <span className="legend-item">
            <span className="legend-color" style={{ backgroundColor: '#22c55e' }}></span>
            &lt; $0.01/1K
          </span>
          <span className="legend-item">
            <span className="legend-color" style={{ backgroundColor: '#eab308' }}></span>
            $0.01 - $0.1/1K
          </span>
          <span className="legend-item">
            <span className="legend-color" style={{ backgroundColor: '#ef4444' }}></span>
            &gt; $0.1/1K
          </span>
        </div>
      </div>
    </div>
  );
};

export default CostComparison;
