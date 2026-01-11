/**
 * StudyLoG.AI - Optimization Recommendations Component
 *
 * Displays cost optimization recommendations with potential savings
 * and implementation actions.
 */

import * as React from 'react';
import { CostRecommendation, RecommendationPriority, RecommendationType } from '../common';
import { formatCost } from './analytics';

// ============================================================================
// Props Interface
// ============================================================================

interface RecommendationsProps {
  recommendations: CostRecommend[];
  onDismiss?: (id: string) => void;
  onImplement?: (recommendation: CostRecommendation) => void;
}

// ============================================================================
// Types
// ============================================================================

export type { CostRecommendation as CostRecommend };

// ============================================================================
// Recommendation Type Icons and Colors
// ============================================================================

const RECOMMENDATION_CONFIG: Record<
  RecommendationType,
  { icon: string; color: string; label: string }
> = {
  switch_provider: { icon: 'fa-exchange-alt', color: '#3b82f6', label: 'Switch Provider' },
  enable_batching: { icon: 'fa-layer-group', color: '#8b5cf6', label: 'Enable Batching' },
  use_spot: { icon: 'fa-bolt', color: '#f59e0b', label: 'Use Spot GPU' },
  increase_cache: { icon: 'fa-database', color: '#10b981', label: 'Increase Cache' },
  adjust_model_tier: { icon: 'fa-sliders-h', color: '#ec4899', label: 'Adjust Model Tier' },
  enable_local: { icon: 'fa-laptop', color: '#6366f1', label: 'Enable Local' },
  optimize_prompt: { icon: 'fa-compress-alt', color: '#14b8a6', label: 'Optimize Prompts' },
};

const PRIORITY_CONFIG: Record<
  RecommendationPriority,
  { color: string; bgColor: string; label: string }
> = {
  high: { color: '#dc2626', bgColor: '#fef2f2', label: 'High' },
  medium: { color: '#d97706', bgColor: '#fffbeb', label: 'Medium' },
  low: { color: '#059669', bgColor: '#f0fdf4', label: 'Low' },
};

const EFFORT_CONFIG: Record<
  'easy' | 'medium' | 'complex',
  { icon: string; label: string }
> = {
  easy: { icon: 'fa-check-circle', label: 'Easy' },
  medium: { icon: 'fa-tools', label: 'Medium' },
  complex: { icon: 'fa-cogs', label: 'Complex' },
};

// ============================================================================
// Recommendation Card Component
// ============================================================================

interface RecommendationCardProps {
  recommendation: CostRecommendation;
  onDismiss?: (id: string) => void;
  onImplement?: (recommendation: CostRecommendation) => void;
  expanded?: boolean;
  onToggle?: () => void;
}

const RecommendationCard: React.FC<RecommendationCardProps> = ({
  recommendation,
  onDismiss,
  onImplement,
  expanded = false,
  onToggle,
}) => {
  const config = RECOMMENDATION_CONFIG[recommendation.type];
  const priorityConfig = PRIORITY_CONFIG[recommendation.priority];
  const effortConfig = EFFORT_CONFIG[recommendation.effort];

  return (
    <div
      className={`recommendation-card priority-${recommendation.priority} ${expanded ? 'expanded' : ''}`}
    >
      <div className="recommendation-header" onClick={onToggle}>
        <div className="recommendation-icon" style={{ backgroundColor: config.color }}>
          <i className={`fa ${config.icon}`} />
        </div>
        <div className="recommendation-info">
          <div className="recommendation-title-row">
            <h4 className="recommendation-title">{recommendation.title}</h4>
            <div className="recommendation-badges">
              <span
                className="priority-badge"
                style={{ backgroundColor: priorityConfig.bgColor, color: priorityConfig.color }}
              >
                {priorityConfig.label}
              </span>
              <span className="effort-badge" title={`Estimated effort: ${effortConfig.label}`}>
                <i className={`fa ${effortConfig.icon}`} />
              </span>
            </div>
          </div>
          <p className="recommendation-description">{recommendation.description}</p>
        </div>
        <div className="recommendation-savings">
          <span className="savings-label">Potential Savings</span>
          <span className="savings-amount">{formatCost(recommendation.potentialSavings)}</span>
        </div>
        <div className="recommendation-expand">
          <i className={`fa fa-chevron-${expanded ? 'up' : 'down'}`} />
        </div>
      </div>

      {expanded && (
        <div className="recommendation-details">
          {/* Meta information */}
          <div className="recommendation-meta">
            <div className="meta-item">
              <i className="fa fa-clock" />
              <span>Est. Time: {recommendation.estimatedImplementationTime}</span>
            </div>
            <div className="meta-item">
              <i className="fa fa-signal" />
              <span>Effort: {effortConfig.label}</span>
            </div>
            <div className="meta-item">
              <i className="fa fa-chart-line" />
              <span>Priority: {priorityConfig.label}</span>
            </div>
          </div>

          {/* Actions */}
          {recommendation.actions.length > 0 && (
            <div className="recommendation-actions">
              <span className="actions-label">Suggested Actions:</span>
              <div className="actions-list">
                {recommendation.actions.map((action, i) => (
                  <button
                    key={i}
                    className="action-btn"
                    onClick={() => onImplement?.(recommendation)}
                  >
                    <i className="fa fa-arrow-right" />
                    {action.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Action buttons */}
          <div className="recommendation-footer">
            <button
              className="btn-dismiss"
              onClick={(e) => {
                e.stopPropagation();
                onDismiss?.(recommendation.id);
              }}
            >
              <i className="fa fa-times" />
              Dismiss
            </button>
            <button
              className="btn-implement"
              onClick={(e) => {
                e.stopPropagation();
                onImplement?.(recommendation);
              }}
            >
              <i className="fa fa-check" />
              Implement
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Summary Stats Component
// ============================================================================

interface RecommendationsSummaryProps {
  recommendations: CostRecommendation[];
  implementedCount: number;
}

const RecommendationsSummary: React.FC<RecommendationsSummaryProps> = ({
  recommendations,
  implementedCount,
}) => {
  const totalPotentialSavings = recommendations.reduce((sum, r) => sum + r.potentialSavings, 0);
  const highPriorityCount = recommendations.filter((r) => r.priority === 'high').length;
  const mediumPriorityCount = recommendations.filter((r) => r.priority === 'medium').length;
  const lowPriorityCount = recommendations.filter((r) => r.priority === 'low').length;

  return (
    <div className="recommendations-summary">
      <div className="summary-card">
        <div className="summary-icon" style={{ backgroundColor: '#22c55e' }}>
          <i className="fa fa-piggy-bank" />
        </div>
        <div className="summary-content">
          <span className="summary-label">Total Potential Savings</span>
          <span className="summary-value">{formatCost(totalPotentialSavings)}</span>
          <span className="summary-sub">per month</span>
        </div>
      </div>

      <div className="summary-card">
        <div className="summary-icon" style={{ backgroundColor: '#3b82f6' }}>
          <i className="fa fa-list-check" />
        </div>
        <div className="summary-content">
          <span className="summary-label">Recommendations</span>
          <span className="summary-value">{recommendations.length}</span>
          <span className="summary-sub">{implementedCount} implemented</span>
        </div>
      </div>

      <div className="summary-card">
        <div className="summary-icon" style={{ backgroundColor: '#ef4444' }}>
          <i className="fa fa-exclamation-circle" />
        </div>
        <div className="summary-content">
          <span className="summary-label">High Priority</span>
          <span className="summary-value">{highPriorityCount}</span>
          <span className="summary-sub">action needed</span>
        </div>
      </div>

      <div className="summary-priority-breakdown">
        <div className="priority-bar">
          <div
            className="priority-segment high"
            style={{ width: `${(highPriorityCount / recommendations.length) * 100}%` }}
            title={`${highPriorityCount} high priority`}
          />
          <div
            className="priority-segment medium"
            style={{ width: `${(mediumPriorityCount / recommendations.length) * 100}%` }}
            title={`${mediumPriorityCount} medium priority`}
          />
          <div
            className="priority-segment low"
            style={{ width: `${(lowPriorityCount / recommendations.length) * 100}%` }}
            title={`${lowPriorityCount} low priority`}
          />
        </div>
        <div className="priority-legend">
          <span className="legend-item">
            <span className="legend-dot high" />
            High ({highPriorityCount})
          </span>
          <span className="legend-item">
            <span className="legend-dot medium" />
            Medium ({mediumPriorityCount})
          </span>
          <span className="legend-item">
            <span className="legend-dot low" />
            Low ({lowPriorityCount})
          </span>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Filter Component
// ============================================================================

interface RecommendationFiltersProps {
  activeFilter: 'all' | RecommendationPriority;
  onFilterChange: (filter: 'all' | RecommendationPriority) => void;
  counts: Record<string, number>;
}

const RecommendationFilters: React.FC<RecommendationFiltersProps> = ({
  activeFilter,
  onFilterChange,
  counts,
}) => {
  const filters: Array<{ value: 'all' | RecommendationPriority; label: string }> = [
    { value: 'all', label: 'All' },
    { value: 'high', label: 'High' },
    { value: 'medium', label: 'Medium' },
    { value: 'low', label: 'Low' },
  ];

  return (
    <div className="recommendation-filters">
      {filters.map((filter) => (
        <button
          key={filter.value}
          className={`filter-btn ${activeFilter === filter.value ? 'active' : ''}`}
          onClick={() => onFilterChange(filter.value)}
        >
          {filter.label}
          <span className="filter-count">{counts[filter.value] || 0}</span>
        </button>
      ))}
    </div>
  );
};

// ============================================================================
// Main Recommendations Component
// ============================================================================

export const Recommendations: React.FC<RecommendationsProps> = ({
  recommendations,
  onDismiss,
  onImplement,
}) => {
  const [expandedId, setExpandedId] = React.useState<string | null>(null);
  const [activeFilter, setActiveFilter] = React.useState<'all' | RecommendationPriority>('all');
  const [dismissedIds, setDismissedIds] = React.useState<Set<string>>(new Set());

  const visibleRecommendations = React.useMemo(() => {
    return recommendations.filter((r) =>
      !dismissedIds.has(r.id) &&
      (activeFilter === 'all' || r.priority === activeFilter)
    );
  }, [recommendations, dismissedIds, activeFilter]);

  const filterCounts = React.useMemo(() => {
    const counts: Record<string, number> = { all: recommendations.length };
    for (const rec of recommendations) {
      counts[rec.priority] = (counts[rec.priority] || 0) + 1;
    }
    return counts;
  }, [recommendations]);

  const handleDismiss = (id: string) => {
    setDismissedIds((prev) => new Set([...prev, id]));
    if (expandedId === id) {
      setExpandedId(null);
    }
    onDismiss?.(id);
  };

  const handleImplement = (recommendation: CostRecommendation) => {
    onImplement?.(recommendation);
  };

  const handleToggle = (id: string) => {
    setExpandedId(expandedId === id ? null : id);
  };

  return (
    <div className="recommendations-section">
      <div className="section-header">
        <h3 className="section-title">Optimization Recommendations</h3>
        <button
          className="reset-dismissals-btn"
          onClick={() => setDismissedIds(new Set())}
          disabled={dismissedIds.size === 0}
          title="Restore dismissed recommendations"
        >
          <i className="fa fa-undo" />
          Reset
        </button>
      </div>

      <RecommendationsSummary
        recommendations={recommendations}
        implementedCount={0}
      />

      <RecommendationFilters
        activeFilter={activeFilter}
        onFilterChange={setActiveFilter}
        counts={filterCounts}
      />

      <div className="recommendations-list">
        {visibleRecommendations.length === 0 ? (
          <div className="recommendations-empty">
            <i className="fa fa-check-circle" />
            <p>
              {dismissedIds.size > 0
                ? 'All recommendations have been dismissed'
                : activeFilter !== 'all'
                ? `No ${activeFilter} priority recommendations`
                : 'No recommendations at this time'}
            </p>
            {dismissedIds.size > 0 && (
              <button onClick={() => setDismissedIds(new Set())}>
                Restore Dismissed
              </button>
            )}
          </div>
        ) : (
          visibleRecommendations.map((rec) => (
            <RecommendationCard
              key={rec.id}
              recommendation={rec}
              expanded={expandedId === rec.id}
              onToggle={() => handleToggle(rec.id)}
              onDismiss={handleDismiss}
              onImplement={handleImplement}
            />
          ))
        )}
      </div>

      {/* Quick tips */}
      {visibleRecommendations.length > 0 && (
        <div className="recommendations-tips">
          <h4>Quick Tips for Cost Optimization</h4>
          <ul>
            <li>
              <i className="fa fa-lightbulb" style={{ color: '#f59e0b' }} />
              Enable caching for repeated queries to save up to 50%
            </li>
            <li>
              <i className="fa fa-lightbulb" style={{ color: '#f59e0b' }} />
              Use standard models for simple tasks, reserve premium for complex reasoning
            </li>
            <li>
              <i className="fa fa-lightbulb" style={{ color: '#f59e0b' }} />
              Batch non-urgent requests to process during off-peak hours
            </li>
            <li>
              <i className="fa fa-lightbulb" style={{ color: '#f59e0b' }} />
              Set up local models (Ollama) for zero-cost common queries
            </li>
          </ul>
        </div>
      )}
    </div>
  );
};

export default Recommendations;
