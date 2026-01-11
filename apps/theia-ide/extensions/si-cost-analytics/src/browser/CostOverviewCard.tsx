/**
 * StudyLoG.AI - Cost Overview Cards Component
 *
 * Overview cards showing key cost metrics at a glance.
 */

import * as React from 'react';
import {
  CostDashboard,
  TimeRange,
} from '../common';
import { formatCost, formatNumber } from './analytics';

// ============================================================================
// Props Interface
// ============================================================================

interface CostOverviewCardProps {
  dashboard: CostDashboard;
  timeRange: TimeRange;
  onTimeRangeChange: (range: TimeRange) => void;
}

// ============================================================================
// Metric Card Component
// ============================================================================

interface MetricCardProps {
  icon: string;
  label: string;
  value: string | number;
  subtitle?: string;
  trend?: {
    value: number;
    isPositive: boolean;
  };
  color: string;
  size?: 'normal' | 'large';
}

const MetricCard: React.FC<MetricCardProps> = ({
  icon,
  label,
  value,
  subtitle,
  trend,
  color,
  size = 'normal',
}) => {
  return (
    <div className={`cost-metric-card ${size === 'large' ? 'large' : ''}`}>
      <div className="metric-icon" style={{ backgroundColor: color }}>
        <i className={`fa ${icon}`} />
      </div>
      <div className="metric-content">
        <span className="metric-label">{label}</span>
        <span className="metric-value">{typeof value === 'number' ? formatCost(value) : value}</span>
        {subtitle && <span className="metric-subtitle">{subtitle}</span>}
        {trend && (
          <span className={`metric-trend ${trend.isPositive ? 'positive' : 'negative'}`}>
            <i className={`fa fa-arrow-${trend.isPositive ? 'up' : 'down'}`} />
            {Math.abs(trend.value).toFixed(1)}%
          </span>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// Savings Card Component
// ============================================================================

interface SavingsCardProps {
  savings: number;
  percentage: number;
  baseline: number;
}

const SavingsCard: React.FC<SavingsCardProps> = ({ savings, percentage, baseline }) => {
  const isPositive = savings > 0;
  const color = isPositive ? '#22c55e' : '#ef4444';

  return (
    <div className="cost-savings-card">
      <div className="savings-header">
        <div className="savings-icon" style={{ backgroundColor: color }}>
          <i className={`fa fa-piggy-bank`} />
        </div>
        <div className="savings-title">
          <span>Savings vs Baseline</span>
          <span className="savings-baseline">Premium: {formatCost(baseline)}/mo</span>
        </div>
      </div>
      <div className="savings-amount" style={{ color }}>
        {isPositive ? '+' : ''}{formatCost(savings)}
      </div>
      <div className="savings-percentage" style={{ color }}>
        {isPositive ? '+' : ''}{percentage.toFixed(1)}% savings
      </div>
      <div className="savings-progress">
        <div
          className="savings-progress-bar"
          style={{
            width: `${Math.min(percentage, 100)}%`,
            backgroundColor: color,
          }}
        />
      </div>
      <div className="savings-target">
        Target: 94% ($32 → $2/mo)
      </div>
    </div>
  );
};

// ============================================================================
// Cost Overview Card Component
// ============================================================================

export const CostOverviewCard: React.FC<CostOverviewCardProps> = ({
  dashboard,
  timeRange,
  onTimeRangeChange,
}) => {
  const timeRangeOptions: { value: TimeRange; label: string }[] = [
    { value: 'today', label: 'Today' },
    { value: 'yesterday', label: 'Yesterday' },
    { value: 'last_7_days', label: 'Last 7 Days' },
    { value: 'last_30_days', label: 'Last 30 Days' },
    { value: 'this_month', label: 'This Month' },
    { value: 'last_month', label: 'Last Month' },
  ];

  return (
    <div className="cost-overview-section">
      <div className="overview-header">
        <h2 className="overview-title">Cost Overview</h2>
        <div className="overview-controls">
          <select
            className="overview-select"
            value={timeRange}
            onChange={(e) => onTimeRangeChange(e.target.value as TimeRange)}
          >
            {timeRangeOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <button className="overview-refresh" title="Refresh data">
            <i className="fa fa-sync" />
          </button>
        </div>
      </div>

      {/* Savings Highlight */}
      <SavingsCard
        savings={dashboard.savingsVsBaseline}
        percentage={dashboard.savingsPercentage}
        baseline={32} // Premium baseline
      />

      {/* Metric Cards Grid */}
      <div className="cost-metrics-grid">
        <MetricCard
          icon="fa-dollar-sign"
          label="Current Month Cost"
          value={dashboard.currentMonthCost}
          subtitle={`Projected: ${formatCost(dashboard.projectedMonthCost)}`}
          color="#3b82f6"
        />
        <MetricCard
          icon="fa-calculator"
          label="Cost Per Request"
          value={dashboard.costPerRequest * 1000}
          subtitle="per 1K requests"
          color="#8b5cf6"
        />
        <MetricCard
          icon="fa-user"
          label="Cost Per User"
          value={dashboard.costPerUser}
          subtitle="monthly average"
          color="#ec4899"
        />
        <MetricCard
          icon="fa-chart-line"
          label="Total Requests"
          value={formatNumber(
            Object.values(dashboard.costsByProvider).reduce((sum, p) => sum + p.requests, 0)
          )}
          color="#10b981"
        />
      </div>

      {/* Budget Progress (if budget is set) */}
      {dashboard.currentMonthCost > 0 && (
        <div className="cost-budget-section">
          <div className="budget-header">
            <span className="budget-label">Monthly Budget Usage</span>
            <span className="budget-value">
              {formatCost(dashboard.currentMonthCost)} of $5.00
            </span>
          </div>
          <div className="budget-progress">
            <div
              className={`budget-progress-bar ${
                (dashboard.currentMonthCost / 5) > 0.9 ? 'critical' :
                (dashboard.currentMonthCost / 5) > 0.7 ? 'warning' : ''
              }`}
              style={{ width: `${Math.min((dashboard.currentMonthCost / 5) * 100, 100)}%` }}
            />
          </div>
          <div className="budget-footer">
            <span className="budget-remaining">
              {formatCost(5 - dashboard.currentMonthCost)} remaining
            </span>
            <span className="budget-days">
              {new Date().getDate()} of {new Date(
                new Date().getFullYear(),
                new Date().getMonth() + 1,
                0
              ).getDate()} days
            </span>
          </div>
        </div>
      )}

      {/* Alerts */}
      {dashboard.activeAlerts.length > 0 && (
        <div className="cost-alerts-section">
          <h3 className="alerts-title">Active Alerts</h3>
          <div className="alerts-list">
            {dashboard.activeAlerts.map((alert) => (
              <div key={alert.id} className={`cost-alert ${alert.severity}`}>
                <div className="alert-icon">
                  <i className={`fa ${
                    alert.severity === 'critical' ? 'fa-exclamation-circle' :
                    alert.severity === 'warning' ? 'fa-exclamation-triangle' :
                    'fa-info-circle'
                  }`} />
                </div>
                <div className="alert-content">
                  <span className="alert-title">{alert.title}</span>
                  <span className="alert-message">{alert.message}</span>
                </div>
                <button className="alert-dismiss" title="Dismiss">
                  <i className="fa fa-times" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default CostOverviewCard;
