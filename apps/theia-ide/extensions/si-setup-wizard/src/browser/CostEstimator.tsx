/**
 * SuperInstance.AI - Setup Wizard Cost Estimator
 *
 * Cost estimation component showing projected savings and
 * detailed cost breakdown.
 */

import * as React from 'react';
import { ServiceConfig, estimateCosts } from './service-definitions';

export interface CostEstimatorProps {
  selectedServices: ServiceConfig[];
  monthlyRequests?: number;
  onContinue: () => void;
  onBack: () => void;
}

type UsageLevel = 'low' | 'medium' | 'high' | 'enterprise';

interface UsagePreset {
  label: string;
  description: string;
  requests: number;
  baseline: number; // Cost with premium providers
}

const USAGE_PRESETS: Record<UsageLevel, UsagePreset> = {
  low: {
    label: 'Personal',
    description: 'Individual developer or small project',
    requests: 10000,
    baseline: 10,
  },
  medium: {
    label: 'Team',
    description: 'Small team or growing startup',
    requests: 100000,
    baseline: 50,
  },
  high: {
    label: 'Business',
    description: 'Medium business with heavy usage',
    requests: 1000000,
    baseline: 200,
  },
  enterprise: {
    label: 'Enterprise',
    description: 'Large-scale operations',
    requests: 10000000,
    baseline: 1000,
  },
};

const PREMIUM_COST_PER_1M_REQUESTS = 10; // Rough estimate for GPT-4
const FREE_TIER_LIMITS = {
  'cloudflare-workers-ai': 10000,
  'groq': 50000,
  'deepseek': 500000,
  'ollama': Infinity,
};

export const CostEstimator: React.FC<CostEstimatorProps> = ({
  selectedServices,
  monthlyRequests = 10000,
  onContinue,
  onBack,
}) => {
  const [usageLevel, setUsageLevel] = React.useState<UsageLevel>('medium');
  const [customRequests, setCustomRequests] = React.useState(monthlyRequests);
  const [isCustom, setIsCustom] = React.useState(false);

  const currentRequests = isCustom ? customRequests : USAGE_PRESETS[usageLevel].requests;
  const baselineCost = isCustom
    ? (currentRequests / 1_000_000) * PREMIUM_COST_PER_1M_REQUESTS
    : USAGE_PRESETS[usageLevel].baseline;

  // Calculate costs
  const costs = React.useMemo(() => {
    return estimateCosts(selectedServices, currentRequests);
  }, [selectedServices, currentRequests]);

  // Calculate total estimated cost
  const totalEstimatedCost = costs.reduce((sum, item) => sum + item.estimatedCost, 0);

  // Calculate savings
  const savingsPercentage = Math.max(0, Math.round((1 - totalEstimatedCost / baselineCost) * 100));
  const savingsAmount = Math.max(0, baselineCost - totalEstimatedCost);

  // Calculate how many requests are covered by free tiers
  const coveredByFree = selectedServices.filter((s) => {
    const limit = FREE_TIER_LIMITS[s.id as keyof typeof FREE_TIER_LIMITS];
    return limit && limit >= currentRequests;
  });

  return (
    <div className="setup-wizard-content cost-estimator">
      <div className="estimator-header">
        <h1>Cost Estimation & Savings</h1>
        <p className="estimator-subtitle">
          See how much you'll save by using free tier services with intelligent
          routing.
        </p>
      </div>

      {/* Usage Level Selector */}
      <div className="usage-selector">
        <h3>Select Your Expected Usage</h3>
        <div className="usage-levels">
          {(Object.entries(USAGE_PRESETS) as [UsageLevel, UsagePreset][]).map(
            ([level, preset]) => (
              <button
                key={level}
                className={`usage-level-btn ${usageLevel === level && !isCustom ? 'active' : ''}`}
                onClick={() => {
                  setIsCustom(false);
                  setUsageLevel(level);
                }}
              >
                <div className="level-icon">
                  <i
                    className={`fa ${
                      level === 'low'
                        ? 'fa-user'
                        : level === 'medium'
                        ? 'fa-users'
                        : level === 'high'
                        ? 'fa-building'
                        : 'fa-city'
                    }`}
                  />
                </div>
                <div className="level-info">
                  <strong>{preset.label}</strong>
                  <span>{preset.description}</span>
                </div>
                <div className="level-requests">
                  {preset.requests.toLocaleString()} requests/mo
                </div>
              </button>
            )
          )}

          <button
            className={`usage-level-btn custom ${isCustom ? 'active' : ''}`}
            onClick={() => setIsCustom(true)}
          >
            <div className="level-icon">
              <i className="fa fa-sliders-h" />
            </div>
            <div className="level-info">
              <strong>Custom</strong>
              <span>Set your own usage</span>
            </div>
          </button>
        </div>

        {isCustom && (
          <div className="custom-usage-input">
            <label>Monthly Requests</label>
            <input
              type="number"
              value={customRequests}
              onChange={(e) => setCustomRequests(parseInt(e.target.value) || 0)}
              min={0}
              step={1000}
              className="custom-input"
            />
          </div>
        )}
      </div>

      {/* Savings Overview */}
      <div className="savings-overview">
        <div className="savings-comparison">
          <div className="cost-card baseline">
            <div className="card-header">
              <h3>Without SuperInstance</h3>
              <span className="card-subtitle">Using premium providers only</span>
            </div>
            <div className="cost-amount">
              ${baselineCost.toFixed(2)}
              <span className="cost-period">/month</span>
            </div>
          </div>

          <div className="savings-arrow">
            <i className="fa fa-arrow-right" />
            <div className="savings-badge">
              Save {savingsPercentage}%
            </div>
          </div>

          <div className="cost-card optimized">
            <div className="card-header">
              <h3>With SuperInstance</h3>
              <span className="card-subtitle">Free tiers + intelligent routing</span>
            </div>
            <div className="cost-amount">
              ${totalEstimatedCost.toFixed(2)}
              <span className="cost-period">/month</span>
            </div>
          </div>
        </div>

        {/* Annual Savings */}
        <div className="annual-savings">
          <div className="savings-icon">
            <i className="fa fa-piggy-bank" />
          </div>
          <div className="savings-content">
            <h3>Projected Annual Savings</h3>
            <div className="savings-amount">${(savingsAmount * 12).toFixed(2)}</div>
            <p className="savings-note">
              Based on {currentRequests.toLocaleString()} requests per month
            </p>
          </div>
        </div>
      </div>

      {/* Services Covered by Free Tier */}
      {coveredByFree.length > 0 && (
        <div className="free-tier-coverage">
          <div className="coverage-header">
            <i className="fa fa-gift" />
            <h3>Covered by Free Tiers</h3>
            <span className="coverage-count">
              {coveredByFree.length} of {selectedServices.length} services
            </span>
          </div>
          <p className="coverage-description">
            These services offer free tiers that cover your expected usage:
          </p>
          <div className="covered-services">
            {coveredByFree.map((service) => (
              <div key={service.id} className="covered-service">
                <div
                  className="service-icon-small"
                  style={{ backgroundColor: service.color }}
                >
                  <i className={`fa ${service.icon}`} />
                </div>
                <span>{service.name}</span>
                <span className="free-badge">FREE</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Cost Breakdown */}
      <div className="cost-breakdown">
        <h3>Cost Breakdown by Service</h3>
        <div className="breakdown-list">
          {costs.map((item) => (
            <div key={item.service.id} className="breakdown-item">
              <div className="breakdown-service">
                <div
                  className="service-icon-small"
                  style={{ backgroundColor: item.service.color }}
                >
                  <i className={`fa ${item.service.icon}`} />
                </div>
                <div className="service-details">
                  <strong>{item.service.name}</strong>
                  <span className="service-note">{item.usageNote}</span>
                </div>
              </div>

              <div className="breakdown-cost">
                {item.isFree ? (
                  <span className="cost-free">FREE</span>
                ) : (
                  <span className="cost-paid">
                    ${item.estimatedCost.toFixed(2)}/mo
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Total */}
        <div className="breakdown-total">
          <span>Estimated Monthly Total</span>
          <span className="total-amount">
            ${totalEstimatedCost.toFixed(2)}
          </span>
        </div>
      </div>

      {/* Cost Comparison Chart */}
      <div className="cost-chart">
        <h3>Cost Comparison Over Time</h3>
        <div className="chart-container">
          <div className="chart-bars">
            {['1 month', '6 months', '1 year', '2 years'].map((period) => {
              const months = period === '1 month' ? 1 : period === '6 months' ? 6 : period === '1 year' ? 12 : 24;
              const baseline = baselineCost * months;
              const optimized = totalEstimatedCost * months;
              const max = Math.max(baseline, 1);

              return (
                <div key={period} className="chart-bar-group">
                  <div className="bar-label">{period}</div>
                  <div className="bar-container">
                    <div
                      className="bar baseline"
                      style={{ width: `${(baseline / max) * 100}%` }}
                      title={`Without: $${baseline.toFixed(2)}`}
                    >
                      <span className="bar-value">${baseline.toFixed(0)}</span>
                    </div>
                    <div
                      className="bar optimized"
                      style={{ width: `${(optimized / max) * 100}%` }}
                      title={`With SuperInstance: $${optimized.toFixed(2)}`}
                    >
                      <span className="bar-value">${optimized.toFixed(0)}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="chart-legend">
            <div className="legend-item">
              <div className="legend-color baseline" />
              <span>Premium Providers</span>
            </div>
            <div className="legend-item">
              <div className="legend-color optimized" />
              <span>SuperInstance (Free Tiers)</span>
            </div>
          </div>
        </div>
      </div>

      {/* ROI Summary */}
      <div className="roi-summary">
        <div className="roi-card">
          <div className="roi-icon">
            <i className="fa fa-chart-line" />
          </div>
          <div className="roi-content">
            <h4>Time to Value</h4>
            <p className="roi-value">Immediate</p>
            <p className="roi-note">Services work from day one</p>
          </div>
        </div>

        <div className="roi-card">
          <div className="roi-icon">
            <i className="fa fa-sync" />
          </div>
          <div className="roi-content">
            <h4>Payback Period</h4>
            <p className="roi-value">0 months</p>
            <p className="roi-note">No upfront investment required</p>
          </div>
        </div>

        <div className="roi-card">
          <div className="roi-icon">
            <i className="fa fa-rocket" />
          </div>
          <div className="roi-content">
            <h4>Setup Time</h4>
            <p className="roi-value">&lt;15 minutes</p>
            <p className="roi-note">Quick and easy configuration</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <div className="estimator-navigation">
        <button className="si-button secondary" onClick={onBack}>
          <i className="fa fa-arrow-left" />
          Back
        </button>

        <button className="si-button primary" onClick={onContinue}>
          Complete Setup
          <i className="fa fa-check" />
        </button>
      </div>
    </div>
  );
};

export default CostEstimator;
