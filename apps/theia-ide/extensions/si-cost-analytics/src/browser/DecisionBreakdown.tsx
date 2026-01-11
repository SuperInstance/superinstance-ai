/**
 * StudyLoG.AI - Decision Type Breakdown Component
 *
 * Visual breakdown of costs by decision type (BOT/BRAIN/HUMAN etc.)
 */

import * as React from 'react';
import { DecisionTypeCost, DecisionType, DECISION_TYPE_NAMES, DECISION_TYPE_COLORS } from '../common';
import { formatCost, formatNumber } from './analytics';

// ============================================================================
// Props Interface
// ============================================================================

interface DecisionBreakdownProps {
  decisions: Record<DecisionType, DecisionTypeCost>;
}

// ============================================================================
// Types for Chart
// ============================================================================

interface ChartData {
  type: DecisionType;
  name: string;
  requests: number;
  cost: number;
  percentage: number;
  color: string;
  savings: number;
}

// ============================================================================
// Helper Functions
// ============================================================================

function prepareChartData(decisions: Record<DecisionType, DecisionTypeCost>): ChartData[] {
  const data: ChartData[] = [];
  const totalRequests = Object.values(decisions).reduce((sum, d) => sum + d.requests, 0);

  for (const [type, decision] of Object.entries(decisions)) {
    if (decision.requests > 0) {
      data.push({
        type: type as DecisionType,
        name: DECISION_TYPE_NAMES[type as DecisionType],
        requests: decision.requests,
        cost: decision.cost,
        percentage: totalRequests > 0 ? decision.percentage : 0,
        color: DECISION_TYPE_COLORS[type as DecisionType],
        savings: decision.savingsVsPremium * decision.requests,
      });
    }
  }

  return data.sort((a, b) => b.requests - a.requests);
}

// ============================================================================
// Escalation Engine Visualization
// ============================================================================

const EscalationVisualization: React.FC<{ data: ChartData[] }> = ({ data }) => {
  // Group by escalation level
  const botData = data.find((d) => d.type === 'bot');
  const brainData = data.find((d) => d.type === 'brain');
  const humanData = data.find((d) => d.type === 'human');

  return (
    <div className="escalation-visualization">
      <div className="escalation-flow">
        <div className="escalation-level level-bot">
          <div className="level-header">
            <i className="fa fa-robot" />
            <span>BOT</span>
            <span className="level-badge">Fully Automated</span>
          </div>
          <div className="level-metrics">
            {botData && (
              <>
                <span className="level-requests">{formatNumber(botData.requests)} requests</span>
                <span className="level-cost">{formatCost(botData.cost)}</span>
              </>
            )}
          </div>
          <div className="level-savings">
            {botData && `~${formatCost(botData.savings)} saved`}
          </div>
        </div>

        <div className="escalation-arrow" />

        <div className="escalation-level level-brain">
          <div className="level-header">
            <i className="fa fa-brain" />
            <span>BRAIN</span>
            <span className="level-badge">AI Assistance</span>
          </div>
          <div className="level-metrics">
            {brainData && (
              <>
                <span className="level-requests">{formatNumber(brainData.requests)} requests</span>
                <span className="level-cost">{formatCost(brainData.cost)}</span>
              </>
            )}
          </div>
          <div className="level-savings">
            {brainData && `~${formatCost(brainData.savings)} saved`}
          </div>
        </div>

        <div className="escalation-arrow" />

        <div className="escalation-level level-human">
          <div className="level-header">
            <i className="fa fa-user" />
            <span>HUMAN</span>
            <span className="level-badge">Manual Review</span>
          </div>
          <div className="level-metrics">
            {humanData && (
              <>
                <span className="level-requests">{formatNumber(humanData.requests)} requests</span>
                <span className="level-cost">{formatCost(humanData.cost)}</span>
              </>
            )}
          </div>
          <div className="level-note">
            No cost savings - human intervention required
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Optimization Breakdown
// ============================================================================

const OptimizationBreakdown: React.FC<{ data: ChartData[] }> = ({ data }) => {
  const optimizations = data.filter((d) =>
    d.type === 'cache_hit' || d.type === 'batch' || d.type === 'spot_gpu' || d.type === 'fallback'
  );

  if (optimizations.length === 0) {
    return (
      <div className="optimization-empty">
        <i className="fa fa-info-circle" />
        <p>No optimizations detected</p>
        <span>Enable caching, batching, or spot instances to reduce costs</span>
      </div>
    );
  }

  const totalSavings = optimizations.reduce((sum, d) => sum + d.savings, 0);

  return (
    <div className="optimization-breakdown">
      <div className="optimization-header">
        <span>Optimization Savings</span>
        <span className="optimization-total">{formatCost(totalSavings)}</span>
      </div>
      <div className="optimization-list">
        {optimizations.map((opt) => (
          <div key={opt.type} className="optimization-item">
            <div
              className="optimization-indicator"
              style={{ backgroundColor: opt.color }}
            />
            <div className="optimization-content">
              <span className="optimization-name">{opt.name}</span>
              <span className="optimization-stats">
                {formatNumber(opt.requests)} requests · {opt.percentage.toFixed(1)}%
              </span>
            </div>
            <div className="optimization-savings">
              {formatCost(opt.savings)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ============================================================================
// Decision Type Chart (Horizontal Bar)
// ============================================================================

const DecisionBarChart: React.FC<{ data: ChartData[] }> = ({ data }) => {
  const maxRequests = Math.max(...data.map((d) => d.requests), 1);

  return (
    <div className="decision-bar-chart">
      {data.map((d) => (
        <div key={d.type} className="decision-bar-row">
          <div className="decision-bar-label">
            <span
              className="decision-color-dot"
              style={{ backgroundColor: d.color }}
            />
            <span className="decision-name">{d.name}</span>
          </div>
          <div className="decision-bar-track">
            <div
              className="decision-bar-fill"
              style={{
                width: `${(d.requests / maxRequests) * 100}%`,
                backgroundColor: d.color,
              }}
            />
          </div>
          <div className="decision-bar-stats">
            <span className="stat-requests">{formatNumber(d.requests)}</span>
            <span className="stat-cost">{formatCost(d.cost)}</span>
            <span className="stat-percent">{d.percentage.toFixed(1)}%</span>
          </div>
        </div>
      ))}
    </div>
  );
};

// ============================================================================
// Main Decision Breakdown Component
// ============================================================================

export const DecisionBreakdown: React.FC<DecisionBreakdownProps> = ({ decisions }) => {
  const [activeTab, setActiveTab] = React.useState<'escalation' | 'breakdown' | 'chart'>('escalation');
  const chartData = React.useMemo(() => prepareChartData(decisions), [decisions]);

  const totalCost = Object.values(decisions).reduce((sum, d) => sum + d.cost, 0);
  const totalRequests = Object.values(decisions).reduce((sum, d) => sum + d.requests, 0);
  const totalSavings = chartData.reduce((sum, d) => sum + d.savings, 0);

  return (
    <div className="decision-breakdown-section">
      <div className="section-header">
        <h3 className="section-title">Decision Type Breakdown</h3>
      </div>

      {/* Summary Cards */}
      <div className="decision-summary-grid">
        <div className="decision-summary-card">
          <span className="card-label">Total Requests</span>
          <span className="card-value">{formatNumber(totalRequests)}</span>
        </div>
        <div className="decision-summary-card">
          <span className="card-label">Total Cost</span>
          <span className="card-value">{formatCost(totalCost)}</span>
        </div>
        <div className="decision-summary-card highlight">
          <span className="card-label">Est. Savings</span>
          <span className="card-value">{formatCost(totalSavings)}</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="decision-tabs">
        <button
          className={`decision-tab ${activeTab === 'escalation' ? 'active' : ''}`}
          onClick={() => setActiveTab('escalation')}
        >
          <i className="fa fa-sitemap" />
          Escalation Flow
        </button>
        <button
          className={`decision-tab ${activeTab === 'breakdown' ? 'active' : ''}`}
          onClick={() => setActiveTab('breakdown')}
        >
          <i className="fa fa-bolt" />
          Optimizations
        </button>
        <button
          className={`decision-tab ${activeTab === 'chart' ? 'active' : ''}`}
          onClick={() => setActiveTab('chart')}
        >
          <i className="fa fa-chart-bar" />
          Full Breakdown
        </button>
      </div>

      {/* Content */}
      <div className="decision-content">
        {activeTab === 'escalation' && <EscalationVisualization data={chartData} />}
        {activeTab === 'breakdown' && <OptimizationBreakdown data={chartData} />}
        {activeTab === 'chart' && <DecisionBarChart data={chartData} />}
      </div>

      {/* Decision Type Legend */}
      <div className="decision-legend">
        <h4>Decision Types</h4>
        <div className="legend-grid">
          {Object.entries(DECISION_TYPE_NAMES).map(([type, name]) => {
            const decision = decisions[type as DecisionType];
            const hasData = decision && decision.requests > 0;
            return (
              <div
                key={type}
                className={`legend-item ${hasData ? 'has-data' : ''}`}
              >
                <span
                  className="legend-dot"
                  style={{
                    backgroundColor: DECISION_TYPE_COLORS[type as DecisionType],
                    opacity: hasData ? 1 : 0.3,
                  }}
                />
                <span className="legend-label">{name}</span>
                {hasData && (
                  <span className="legend-count">{decision.requests}</span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default DecisionBreakdown;
