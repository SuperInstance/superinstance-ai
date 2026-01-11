/**
 * StudyLoG.AI - Outcome Analysis Component
 *
 * Analytics and insights about learning progress,
 * strengths, improvements, and recommendations.
 */

import * as React from 'react';
import {
  OutcomeAnalysis,
  SkillBreakdown,
  Strength,
  Improvement,
  LearningRecommendation,
  SkillCategory,
  SKILL_CATEGORY_ICONS,
} from '../../common';

// ============================================================================
// Types
// ============================================================================

interface OutcomeAnalysisProps {
  analysis: OutcomeAnalysis;
  onApplyRecommendation?: (recommendationId: string) => void;
}

// ============================================================================
// Summary Cards Component
// ============================================================================

interface SummaryCardsProps {
  analysis: OutcomeAnalysis;
}

const SummaryCards: React.FC<SummaryCardsProps> = ({ analysis }) => {
  const { summary, learningVelocity } = analysis;

  const cards = [
    {
      icon: 'fa-star',
      label: 'Total XP Gained',
      value: summary.xpGain.toLocaleString(),
      color: '#f59e0b',
    },
    {
      icon: 'fa-book',
      label: 'Lessons Completed',
      value: summary.lessonsCompleted,
      color: '#3b82f6',
    },
    {
      icon: 'fa-graduation-cap',
      label: 'Skills Unlocked',
      value: summary.skillsUnlocked,
      color: '#a855f7',
    },
    {
      icon: 'fa-fire',
      label: 'Active Days',
      value: summary.activeDays,
      color: '#ef4444',
    },
    {
      icon: 'fa-clock',
      label: 'Avg Session',
      value: `${Math.round(summary.averageSessionMinutes)}m`,
      color: '#22c55e',
    },
  ];

  const getVelocityIcon = (velocity: string): string => {
    if (velocity === 'accelerating') return 'fa-arrow-up';
    if (velocity === 'steady') return 'fa-minus';
    return 'fa-arrow-down';
  };

  const getVelocityColor = (velocity: string): string => {
    if (velocity === 'accelerating') return '#22c55e';
    if (velocity === 'steady') return '#9ca3af';
    return '#ef4444';
  };

  return (
    <div className="analysis-summary-cards">
      {cards.map((card, index) => (
        <div key={index} className="summary-card" style={{ borderTopColor: card.color }}>
          <div className="summary-icon" style={{ backgroundColor: card.color }}>
            <i className={`fa ${card.icon}`} />
          </div>
          <div className="summary-content">
            <span className="summary-label">{card.label}</span>
            <span className="summary-value">{card.value}</span>
          </div>
        </div>
      ))}

      {/* Learning Velocity Card */}
      <div
        className="summary-card velocity-card"
        style={{
          borderTopColor: getVelocityColor(learningVelocity.trend),
        }}
      >
        <div
          className="summary-icon"
          style={{ backgroundColor: getVelocityColor(learningVelocity.trend) }}
        >
          <i className={`fa ${getVelocityIcon(learningVelocity.trend)}`} />
        </div>
        <div className="summary-content">
          <span className="summary-label">Learning Pace</span>
          <span className="summary-value">{learningVelocity.trend}</span>
          <span className="summary-sub">
            {learningVelocity.xpPerHour.toFixed(0)} XP/hour
          </span>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Skill Breakdown Chart Component
// ============================================================================

interface SkillBreakdownChartProps {
  breakdown: SkillBreakdown[];
}

const SkillBreakdownChart: React.FC<SkillBreakdownChartProps> = ({ breakdown }) => {
  const maxValue = Math.max(...breakdown.map((b) => b.totalXP), 1);

  return (
    <div className="skill-breakdown-chart">
      <h3>Skills by Category</h3>
      <div className="breakdown-chart">
        {breakdown.map((item) => {
          const icon = SKILL_CATEGORY_ICONS[item.category];
          const percentage = (item.totalXP / maxValue) * 100;

          return (
            <div key={item.category} className="breakdown-item">
              <div className="breakdown-header">
                <div className="breakdown-category">
                  <i className={`fa ${icon}`} />
                  <span>{item.category.replace('-', ' ')}</span>
                </div>
                <div className="breakdown-stats">
                  <span className="breakdown-xp">{item.totalXP} XP</span>
                  <span className="breakdown-count">
                    {item.skillCount} skills
                  </span>
                </div>
              </div>
              <div className="breakdown-bar">
                <div
                  className="breakdown-fill"
                  style={{ width: `${percentage}%` }}
                />
              </div>
              <div className="breakdown-footer">
                <span>Avg Level: {item.averageLevel.toFixed(1)}</span>
                <span>{item.completionPercent}% complete</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ============================================================================
// Strengths Component
// ============================================================================

interface StrengthsProps {
  strengths: Strength[];
}

const StrengthsSection: React.FC<StrengthsProps> = ({ strengths }) => {
  const getCategoryIcon = (category: SkillCategory): string => {
    return SKILL_CATEGORY_ICONS[category];
  };

  return (
    <div className="strengths-section">
      <h3>
        <i className="fa fa-thumbs-up" />
        Your Strengths
      </h3>
      <div className="strengths-list">
        {strengths.map((strength, index) => (
          <div key={index} className="strength-card">
            <div className="strength-header">
              <div className="strength-category">
                <i className={`fa ${getCategoryIcon(strength.category)}`} />
                <span>{strength.category.replace('-', ' ')}</span>
              </div>
            </div>
            <p className="strength-description">{strength.description}</p>
            {strength.evidence.length > 0 && (
              <div className="strength-evidence">
                <span>Evidence:</span>
                <ul>
                  {strength.evidence.map((evidence, i) => (
                    <li key={i}>{evidence}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

// ============================================================================
// Improvements Component
// ============================================================================

interface ImprovementsProps {
  improvements: Improvement[];
}

const ImprovementsSection: React.FC<ImprovementsProps> = ({ improvements }) => {
  const getPriorityColor = (priority: string): string => {
    if (priority === 'high') return '#ef4444';
    if (priority === 'medium') return '#f59e0b';
    return '#22c55e';
  };

  const getPriorityIcon = (priority: string): string => {
    if (priority === 'high') return 'fa-exclamation-circle';
    if (priority === 'medium') return 'fa-exclamation-triangle';
    return 'fa-info-circle';
  };

  return (
    <div className="improvements-section">
      <h3>
        <i className="fa fa-chart-line" />
        Areas for Improvement
      </h3>
      <div className="improvements-list">
        {improvements.map((improvement, index) => (
          <div key={index} className="improvement-card">
            <div className="improvement-header">
              <div className="improvement-category">{improvement.category}</div>
              <div
                className="improvement-priority"
                style={{ color: getPriorityColor(improvement.priority) }}
              >
                <i className={`fa ${getPriorityIcon(improvement.priority)}`} />
                {improvement.priority}
              </div>
            </div>
            <p className="improvement-description">{improvement.description}</p>
            {improvement.suggestions.length > 0 && (
              <div className="improvement-suggestions">
                <span>Suggestions:</span>
                <ul>
                  {improvement.suggestions.map((suggestion, i) => (
                    <li key={i}>{suggestion}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

// ============================================================================
// Recommendations Component
// ============================================================================

interface RecommendationsProps {
  recommendations: LearningRecommendation[];
  onApply?: (recommendationId: string) => void;
}

const RecommendationsSection: React.FC<RecommendationsProps> = ({ recommendations, onApply }) => {
  const getPriorityColor = (priority: string): string => {
    if (priority === 'high') return '#ef4444';
    if (priority === 'medium') return '#f59e0b';
    return '#3b82f6';
  };

  const getTypeIcon = (type: string): string => {
    const icons: Record<string, string> = {
      'focus-area': 'fa-crosshairs',
      'skill-prerequisite': 'fa-link',
      'review-concept': 'fa-redo',
      'try-simulation': 'fa-flask',
      'increase-streak': 'fa-fire',
      'join-community': 'fa-users',
    };
    return icons[type] || 'fa-lightbulb';
  };

  return (
    <div className="recommendations-section">
      <h3>
        <i className="fa fa-lightbulb" />
        Personalized Recommendations
      </h3>
      <div className="recommendations-list">
        {recommendations.map((rec, index) => (
          <div key={index} className="recommendation-card">
            <div className="recommendation-header">
              <div className="recommendation-icon">
                <i className={`fa ${getTypeIcon(rec.type)}`} />
              </div>
              <div className="recommendation-info">
                <h4>{rec.title}</h4>
                <p>{rec.description}</p>
              </div>
              <div
                className="recommendation-priority"
                style={{ backgroundColor: getPriorityColor(rec.priority) }}
              >
                {rec.priority}
              </div>
            </div>
            <div className="recommendation-impact">
              <span>Estimated Impact:</span>
              <span className="impact-value">{rec.estimatedImpact}</span>
            </div>
            {rec.actions.length > 0 && (
              <div className="recommendation-actions">
                {rec.actions.map((action, i) => (
                  <button
                    key={i}
                    className="recommendation-action-btn"
                    onClick={() => onApply?.(rec.type)}
                  >
                    <i className="fa fa-play" />
                    {action.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

// ============================================================================
// Stage Progress Component
// ============================================================================

interface StageProgressChartProps {
  stageProgress: OutcomeAnalysis['stageProgress'];
}

const StageProgressChart: React.FC<StageProgressChartProps> = ({ stageProgress }) => {
  return (
    <div className="stage-progress-chart">
      <h3>Stage Progress</h3>
      <div className="stage-progress-list">
        {stageProgress.map((stage) => (
          <div key={stage.stageId} className="stage-progress-item">
            <div className="stage-progress-header">
              <span className="stage-name">
                {stage.stageId.replace('-', ' ').replace(/\b\w/g, (l) => l.toUpperCase())}
              </span>
              <span className="stage-percent">{Math.round(stage.progress)}%</span>
            </div>
            <div className="stage-progress-bar">
              <div
                className="stage-progress-fill"
                style={{ width: `${stage.progress}%` }}
              />
            </div>
            <div className="stage-progress-meta">
              <span>
                {stage.modulesCompleted} / {stage.totalModules} modules
              </span>
              <span>
                {Math.floor(stage.timeSpentMinutes / 60)}h spent • ~
                {Math.floor(stage.estimatedMinutesRemaining / 60)}h remaining
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ============================================================================
// Heatmap Component
// ============================================================================

interface ActivityHeatmapProps {
  activeDays: number[];
  startDate: number;
  endDate: number;
}

const ActivityHeatmap: React.FC<ActivityHeatmapProps> = ({ activeDays, startDate, endDate }) => {
  const getActivityLevel = (date: number): number => {
    // Mock activity level based on date
    const dayOfWeek = new Date(date).getDay();
    return activeDays.includes(date) ? (dayOfWeek % 3) + 1 : 0;
  };

  const getHeatmapColor = (level: number): string => {
    if (level === 0) return '#1f2937';
    if (level === 1) return '#22c55e40';
    if (level === 2) return '#22c55e80';
    return '#22c55e';
  };

  // Generate days for the last 12 weeks
  const days: number[] = [];
  const dayMs = 24 * 60 * 60 * 1000;
  for (let i = 84; i >= 0; i--) {
    days.push(Date.now() - i * dayMs);
  }

  const weeks: number[][] = [];
  for (let i = 0; i < days.length; i += 7) {
    weeks.push(days.slice(i, i + 7));
  }

  return (
    <div className="activity-heatmap">
      <h4>Activity Heatmap</h4>
      <div className="heatmap-grid">
        {weeks.map((week, weekIndex) => (
          <div key={weekIndex} className="heatmap-week">
            {week.map((day) => {
              const level = getActivityLevel(day);
              return (
                <div
                  key={day}
                  className="heatmap-day"
                  style={{ backgroundColor: getHeatmapColor(level) }}
                  title={new Date(day).toLocaleDateString()}
                />
              );
            })}
          </div>
        ))}
      </div>
      <div className="heatmap-legend">
        <span>Less</span>
        <div className="legend-colors">
          <div className="legend-color" style={{ backgroundColor: '#1f2937' }} />
          <div className="legend-color" style={{ backgroundColor: '#22c55e40' }} />
          <div className="legend-color" style={{ backgroundColor: '#22c55e80' }} />
          <div className="legend-color" style={{ backgroundColor: '#22c55e' }} />
        </div>
        <span>More</span>
      </div>
    </div>
  );
};

// ============================================================================
// Main Outcome Analysis Component
// ============================================================================

export const OutcomeAnalysisView: React.FC<OutcomeAnalysisProps> = ({
  analysis,
  onApplyRecommendation,
}) => {
  const [selectedPeriod, setSelectedPeriod] = React.useState<'week' | 'month' | 'all'>('month');

  return (
    <div className="outcome-analysis-view">
      {/* Header */}
      <div className="analysis-header">
        <div className="header-left">
          <h2>Learning Analytics</h2>
          <p>Detailed insights into your learning journey</p>
        </div>
        <div className="header-controls">
          <div className="period-selector">
            <button
              className={`period-btn ${selectedPeriod === 'week' ? 'active' : ''}`}
              onClick={() => setSelectedPeriod('week')}
            >
              Week
            </button>
            <button
              className={`period-btn ${selectedPeriod === 'month' ? 'active' : ''}`}
              onClick={() => setSelectedPeriod('month')}
            >
              Month
            </button>
            <button
              className={`period-btn ${selectedPeriod === 'all' ? 'active' : ''}`}
              onClick={() => setSelectedPeriod('all')}
            >
              All Time
            </button>
          </div>
          <button className="export-btn">
            <i className="fa fa-download" />
            Export
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <SummaryCards analysis={analysis} />

      {/* Main Content Grid */}
      <div className="analysis-content-grid">
        {/* Left Column */}
        <div className="analysis-left-col">
          {/* Skill Breakdown */}
          <SkillBreakdownChart breakdown={analysis.skillBreakdown} />

          {/* Stage Progress */}
          <StageProgressChart stageProgress={analysis.stageProgress} />

          {/* Activity Heatmap */}
          <ActivityHeatmap
            activeDays={[]}
            startDate={analysis.period.start}
            endDate={analysis.period.end}
          />
        </div>

        {/* Right Column */}
        <div className="analysis-right-col">
          {/* Strengths */}
          <StrengthsSection strengths={analysis.strengths} />

          {/* Improvements */}
          <ImprovementsSection improvements={analysis.improvements} />

          {/* Recommendations */}
          <RecommendationsSection
            recommendations={analysis.recommendations}
            onApply={onApplyRecommendation}
          />
        </div>
      </div>
    </div>
  );
};

export default OutcomeAnalysisView;
