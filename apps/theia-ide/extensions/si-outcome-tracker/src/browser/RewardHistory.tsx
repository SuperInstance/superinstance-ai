/**
 * StudyLoG.AI - Reward History Component
 *
 * Timeline view of rewards earned with filtering,
 * breakdown by source, and detailed reward information.
 */

import * as React from 'react';
import {
  Reward,
  RewardSource,
  RewardPeriod,
  RewardTimeline,
  RewardType,
} from '../../common';

// ============================================================================
// Types
// ============================================================================

interface RewardHistoryProps {
  rewards: Reward[];
  timeline: RewardTimeline;
  dateRange: { start: number; end: number };
  onDateRangeChange?: (range: { start: number; end: number }) => void;
}

// ============================================================================
// Reward Item Component
// ============================================================================

interface RewardItemProps {
  reward: Reward;
  onClick?: () => void;
}

const RewardItem: React.FC<RewardItemProps> = ({ reward, onClick }) => {
  const getSourceIcon = (source: RewardSource): string => {
    const icons: Record<RewardSource, string> = {
      lesson: 'fa-book',
      quiz: 'fa-question-circle',
      achievement: 'fa-trophy',
      streak: 'fa-fire',
      bonus: 'fa-gift',
      challenge: 'fa-flag',
      social: 'fa-users',
    };
    return icons[source];
  };

  const getSourceColor = (source: RewardSource): string => {
    const colors: Record<RewardSource, string> = {
      lesson: '#3b82f6',
      quiz: '#a855f7',
      achievement: '#f59e0b',
      streak: '#ef4444',
      bonus: '#22c55e',
      challenge: '#ec4899',
      social: '#06b6d4',
    };
    return colors[source];
  };

  const getTypeLabel = (type: RewardType): string => {
    const labels: Record<RewardType, string> = {
      xp: 'XP',
      skill: 'Skill Point',
      badge: 'Badge',
      title: 'Title',
      avatar: 'Avatar',
      'godot-asset': 'Godot Asset',
    };
    return labels[type];
  };

  const source = getSourceIcon(reward.source);
  const color = getSourceColor(reward.source);
  const date = new Date(reward.grantedAt);
  const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const dateStr = date.toLocaleDateString([], { month: 'short', day: 'numeric' });

  return (
    <div className="reward-item" onClick={onClick}>
      <div className="reward-icon" style={{ backgroundColor: color }}>
        <i className={`fa ${source}`} />
      </div>
      <div className="reward-content">
        <div className="reward-header">
          <span className="reward-source">{reward.source}</span>
          <span className="reward-time">
            {timeStr} • {dateStr}
          </span>
        </div>
        <div className="reward-description">{reward.description}</div>
        <div className="reward-details">
          <span className="reward-type">{getTypeLabel(reward.type)}</span>
          {reward.type === 'xp' && (
            <span className="reward-amount" style={{ color }}>
              +{reward.amount} XP
            </span>
          )}
        </div>
      </div>
      {reward.expiresAt && (
        <div className="reward-expiry">
          <i className="fa fa-clock" />
          <span>Expires {new Date(reward.expiresAt).toLocaleDateString()}</span>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Timeline Day Component
// ============================================================================

interface TimelineDayProps {
  period: RewardPeriod;
  isExpanded: boolean;
  onToggle: () => void;
  onRewardClick?: (reward: Reward) => void;
}

const TimelineDay: React.FC<TimelineDayProps> = ({ period, isExpanded, onToggle, onRewardClick }) => {
  const totalXP = period.xp;
  const rewardCount = period.count;

  // Generate mock rewards for this period
  const mockRewards: Reward[] = [];
  Object.entries(period.sources).forEach(([source, count]) => {
    for (let i = 0; i < count; i++) {
      mockRewards.push({
        id: `reward-${period.date}-${i}`,
        type: 'xp',
        amount: Math.floor(Math.random() * 50) + 25,
        source: source as RewardSource,
        sourceId: `source-${i}`,
        description: `Reward from ${source}`,
        grantedAt: period.date + i * 3600000,
      });
    }
  });

  return (
    <div className="timeline-day">
      <div className="timeline-day-header" onClick={onToggle}>
        <div className="timeline-date">
          <div className="date-day">{new Date(period.date).getDate()}</div>
          <div className="date-month">
            {new Date(period.date).toLocaleDateString('en-US', { month: 'short' })}
          </div>
          <div className="date-weekday">
            {new Date(period.date).toLocaleDateString('en-US', { weekday: 'short' })}
          </div>
        </div>
        <div className="timeline-stats">
          <div className="stat xp-stat">
            <i className="fa fa-star" />
            <span>{totalXP} XP</span>
          </div>
          <div className="stat count-stat">
            <i className="fa fa-gift" />
            <span>{rewardCount} rewards</span>
          </div>
        </div>
        <div className="timeline-expand">
          <i className={`fa fa-chevron-${isExpanded ? 'up' : 'down'}`} />
        </div>
      </div>

      {isExpanded && (
        <div className="timeline-day-rewards">
          {/* Source breakdown */}
          <div className="source-breakdown">
            {Object.entries(period.sources).map(([source, count]) => {
              const getSourceColor = (s: string): string => {
                const colors: Record<string, string> = {
                  lesson: '#3b82f6',
                  quiz: '#a855f7',
                  achievement: '#f59e0b',
                  streak: '#ef4444',
                  bonus: '#22c55e',
                  challenge: '#ec4899',
                  social: '#06b6d4',
                };
                return colors[s] || '#6b7280';
              };

              return (
                <div key={source} className="source-breakdown-item">
                  <div
                    className="source-dot"
                    style={{ backgroundColor: getSourceColor(source) }}
                  />
                  <span className="source-name">{source}</span>
                  <span className="source-count">{count}</span>
                </div>
              );
            })}
          </div>

          {/* Rewards list */}
          <div className="rewards-list">
            {mockRewards.map((reward) => (
              <RewardItem
                key={reward.id}
                reward={reward}
                onClick={() => onRewardClick?.(reward)}
              />
            ))}
          </div>

          {/* Achievements earned this day */}
          {period.achievements && period.achievements.length > 0 && (
            <div className="day-achievements">
              <span className="day-achievements-label">Achievements:</span>
              {period.achievements.map((achievement) => (
                <span key={achievement} className="day-achievement-tag">
                  <i className="fa fa-trophy" />
                  {achievement}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Stats Overview Component
// ============================================================================

interface RewardStatsProps {
  timeline: RewardTimeline;
}

const RewardStats: React.FC<RewardStatsProps> = ({ timeline }) => {
  const getTrendIcon = (trend: 'increasing' | 'stable' | 'decreasing'): string => {
    const icons = {
      increasing: 'fa-arrow-up',
      stable: 'fa-minus',
      decreasing: 'fa-arrow-down',
    };
    return icons[trend];
  };

  const getTrendColor = (trend: 'increasing' | 'stable' | 'decreasing'): string => {
    const colors = {
      increasing: '#22c55e',
      stable: '#9ca3af',
      decreasing: '#ef4444',
    };
    return colors[trend];
  };

  return (
    <div className="reward-stats-overview">
      <div className="stat-card total-xp">
        <div className="stat-icon">
          <i className="fa fa-star" />
        </div>
        <div className="stat-content">
          <span className="stat-value">{timeline.totalXP.toLocaleString()}</span>
          <span className="stat-label">Total XP</span>
        </div>
      </div>

      <div className="stat-card avg-xp">
        <div className="stat-icon">
          <i className="fa fa-chart-line" />
        </div>
        <div className="stat-content">
          <span className="stat-value">{Math.round(timeline.averagePerDay)}</span>
          <span className="stat-label">Avg XP/Day</span>
        </div>
        <div
          className="stat-trend"
          style={{ color: getTrendColor(timeline.trend) }}
        >
          <i className={`fa ${getTrendIcon(timeline.trend)}`} />
        </div>
      </div>

      <div className="stat-card best-day">
        <div className="stat-icon">
          <i className="fa fa-crown" />
        </div>
        <div className="stat-content">
          <span className="stat-value">{timeline.bestDay.xp}</span>
          <span className="stat-label">Best Day</span>
          <span className="stat-sublabel">
            {new Date(timeline.bestDay.date).toLocaleDateString()}
          </span>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Source Breakdown Chart Component
// ============================================================================

interface SourceBreakdownProps {
  sources: Record<RewardSource, number>;
  total: number;
}

const SourceBreakdown: React.FC<SourceBreakdownProps> = ({ sources, total }) => {
  const getSourceInfo = (source: RewardSource) => {
    const info: Record<RewardSource, { name: string; icon: string; color: string }> = {
      lesson: { name: 'Lessons', icon: 'fa-book', color: '#3b82f6' },
      quiz: { name: 'Quizzes', icon: 'fa-question-circle', color: '#a855f7' },
      achievement: { name: 'Achievements', icon: 'fa-trophy', color: '#f59e0b' },
      streak: { name: 'Streaks', icon: 'fa-fire', color: '#ef4444' },
      bonus: { name: 'Bonuses', icon: 'fa-gift', color: '#22c55e' },
      challenge: { name: 'Challenges', icon: 'fa-flag', color: '#ec4899' },
      social: { name: 'Social', icon: 'fa-users', color: '#06b6d4' },
    };
    return info[source];
  };

  const entries = Object.entries(sources).filter(([_, count]) => count > 0);

  return (
    <div className="source-breakdown-chart">
      <h4>XP by Source</h4>
      <div className="breakdown-list">
        {entries.map(([source, count]) => {
          const info = getSourceInfo(source as RewardSource);
          const percentage = total > 0 ? (count / total) * 100 : 0;

          return (
            <div key={source} className="breakdown-item">
              <div className="breakdown-header">
                <div className="breakdown-icon" style={{ backgroundColor: info.color }}>
                  <i className={`fa ${info.icon}`} />
                </div>
                <span className="breakdown-name">{info.name}</span>
                <span className="breakdown-count">{count} XP</span>
              </div>
              <div className="breakdown-bar">
                <div
                  className="breakdown-fill"
                  style={{ width: `${percentage}%`, backgroundColor: info.color }}
                />
              </div>
              <span className="breakdown-percentage">{percentage.toFixed(1)}%</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ============================================================================
// Date Range Selector Component
// ============================================================================

interface DateRangeSelectorProps {
  range: { start: number; end: number };
  onChange: (range: { start: number; end: number }) => void;
}

const DateRangeSelector: React.FC<DateRangeSelectorProps> = ({ range, onChange }) => {
  const presets = [
    { label: '7 Days', days: 7 },
    { label: '30 Days', days: 30 },
    { label: '90 Days', days: 90 },
    { label: 'All Time', days: 365 },
  ];

  const [selectedPreset, setSelectedPreset] = React.useState(30);

  const handlePresetClick = (days: number) => {
    setSelectedPreset(days);
    const end = Date.now();
    const start = end - days * 24 * 60 * 60 * 1000;
    onChange({ start, end });
  };

  return (
    <div className="date-range-selector">
      {presets.map((preset) => (
        <button
          key={preset.label}
          className={`preset-btn ${selectedPreset === preset.days ? 'active' : ''}`}
          onClick={() => handlePresetClick(preset.days)}
        >
          {preset.label}
        </button>
      ))}
    </div>
  );
};

// ============================================================================
// Main Reward History Component
// ============================================================================

export const RewardHistoryView: React.FC<RewardHistoryProps> = ({
  rewards,
  timeline,
  dateRange,
  onDateRangeChange,
}) => {
  const [expandedDays, setExpandedDays] = React.useState<Set<number>>(new Set());
  const [selectedReward, setSelectedReward] = React.useState<Reward | null>(null);

  // Calculate sources breakdown from timeline
  const sourcesBreakdown = React.useMemo(() => {
    const sources: Record<RewardSource, number> = {
      lesson: 0,
      quiz: 0,
      achievement: 0,
      streak: 0,
      bonus: 0,
      challenge: 0,
      social: 0,
    };

    timeline.periods.forEach((period) => {
      Object.entries(period.sources).forEach(([source, xp]) => {
        sources[source as RewardSource] += xp;
      });
    });

    return sources;
  }, [timeline]);

  const toggleDay = (date: number) => {
    const newExpanded = new Set(expandedDays);
    if (newExpanded.has(date)) {
      newExpanded.delete(date);
    } else {
      newExpanded.add(date);
    }
    setExpandedDays(newExpanded);
  };

  return (
    <div className="reward-history-view">
      {/* Header */}
      <div className="reward-history-header">
        <div className="header-left">
          <h2>Reward History</h2>
          <p>Track all the XP and rewards you've earned</p>
        </div>
        <div className="header-actions">
          <button className="export-btn">
            <i className="fa fa-download" />
            Export
          </button>
        </div>
      </div>

      {/* Stats Overview */}
      <RewardStats timeline={timeline} />

      {/* Date Range Selector */}
      <DateRangeSelector range={dateRange} onChange={onDateRangeChange || (() => {})} />

      {/* Main Content */}
      <div className="reward-history-content">
        {/* Timeline */}
        <div className="reward-timeline">
          <h3>Timeline</h3>
          <div className="timeline-days">
            {timeline.periods.map((period) => (
              <TimelineDay
                key={period.date}
                period={period}
                isExpanded={expandedDays.has(period.date)}
                onToggle={() => toggleDay(period.date)}
                onRewardClick={setSelectedReward}
              />
            ))}
          </div>
        </div>

        {/* Source Breakdown */}
        <div className="reward-breakdown-sidebar">
          <SourceBreakdown sources={sourcesBreakdown} total={timeline.totalXP} />

          {/* Recent rewards */}
          <div className="recent-rewards-sidebar">
            <h4>Recent Rewards</h4>
            <div className="recent-rewards-list">
              {rewards.slice(0, 5).map((reward) => (
                <RewardItem
                  key={reward.id}
                  reward={reward}
                  onClick={() => setSelectedReward(reward)}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Reward Detail Modal */}
      {selectedReward && (
        <div className="reward-detail-modal" onClick={() => setSelectedReward(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Reward Details</h3>
              <button
                className="modal-close"
                onClick={() => setSelectedReward(null)}
              >
                <i className="fa fa-times" />
              </button>
            </div>
            <div className="modal-body">
              <div className="detail-row">
                <span className="detail-label">Type</span>
                <span className="detail-value">{selectedReward.type}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Amount</span>
                <span className="detail-value">{selectedReward.amount}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Source</span>
                <span className="detail-value">{selectedReward.source}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Description</span>
                <span className="detail-value">{selectedReward.description}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Granted</span>
                <span className="detail-value">
                  {new Date(selectedReward.grantedAt).toLocaleString()}
                </span>
              </div>
              {selectedReward.expiresAt && (
                <div className="detail-row">
                  <span className="detail-label">Expires</span>
                  <span className="detail-value">
                    {new Date(selectedReward.expiresAt).toLocaleString()}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default RewardHistoryView;
