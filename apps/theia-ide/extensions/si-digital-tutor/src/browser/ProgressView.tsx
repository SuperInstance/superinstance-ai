/**
 * StudyLoG.AI - Progress View Component
 *
 * Displays user learning progress including XP, streaks,
 * badges, skills, and learning statistics.
 */

import * as React from 'react';
import {
  TutorWidgetState,
  Progress,
  SkillProgress,
  Badge,
} from '../../common/TutorTypes';
import { DigitalTutorFrontendService } from './digital-tutor-frontend-service';

// ============================================================================
// Props Interface
// ============================================================================

interface ProgressViewProps {
  service: DigitalTutorFrontendService;
  state: TutorWidgetState;
  setState: (update: Partial<TutorWidgetState>) => void;
}

// ============================================================================
// XP Progress Bar Component
// ============================================================================

interface XPProgressBarProps {
  current: number;
  toNext: number;
  level: string;
}

const XPProgressBar: React.FC<XPProgressBarProps> = ({ current, toNext, level }) => {
  const progress = (current / (current + toNext)) * 100;

  return (
    <div className="xp-progress-container">
      <div className="xp-header">
        <span className="xp-level">Level: {level}</span>
        <span className="xp-amount">
          {current} / {current + toNext} XP
        </span>
      </div>
      <div className="xp-bar">
        <div className="xp-fill" style={{ width: `${progress}%` }}>
          <div className="xp-glow" />
        </div>
      </div>
      <span className="xp-percentage">{Math.round(progress)}%</span>
    </div>
  );
};

// ============================================================================
// Streak Display Component
// ============================================================================

interface StreakDisplayProps {
  current: number;
  longest: number;
}

const StreakDisplay: React.FC<StreakDisplayProps> = ({ current, longest }) => {
  const days = Array.from({ length: 7 }, (_, i) => i);

  return (
    <div className="streak-display">
      <div className="streak-main">
        <i className="fas fa-fire flame-icon" />
        <div className="streak-count">
          <span className="streak-number">{current}</span>
          <span className="streak-label">day streak</span>
        </div>
      </div>
      <div className="streak-week">
        {days.map((day) => (
          <div
            key={day}
            className={`streak-day ${day < current ? 'active' : ''}`}
            title={day < current ? 'Active' : 'Inactive'}
          >
            <i className="fas fa-fire" />
          </div>
        ))}
      </div>
      <span className="streak-best">
        Best: {longest} days
        <i className="fas fa-trophy" />
      </span>
    </div>
  );
};

// ============================================================================
// Badge Showcase Component
// ============================================================================

interface BadgeShowcaseProps {
  badges: Badge[];
}

const BadgeShowcase: React.FC<BadgeShowcaseProps> = ({ badges }) => {
  const [selectedBadge, setSelectedBadge] = React.useState<Badge | null>(null);

  const rarityOrder = ['legendary', 'epic', 'rare', 'common'];
  const sortedBadges = [...badges].sort(
    (a, b) => rarityOrder.indexOf(a.rarity) - rarityOrder.indexOf(b.rarity)
  );

  return (
    <div className="badge-showcase">
      <h3>
        <i className="fas fa-medal" />
        Badges
        <span className="badge-count">{badges.length}</span>
      </h3>

      <div className="badges-grid">
        {sortedBadges.map((badge) => (
          <button
            key={badge.id}
            className={`badge-item rarity-${badge.rarity}`}
            onClick={() => setSelectedBadge(badge)}
          >
            <div className="badge-icon-wrapper">
              <i className={`fas ${badge.icon} badge-icon`} />
            </div>
            <span className="badge-name">{badge.name}</span>
            {badge.progress && badge.required && (
              <div className="badge-progress">
                <div
                  className="badge-progress-fill"
                  style={{ width: `${(badge.progress / badge.required) * 100}%` }}
                />
              </div>
            )}
          </button>
        ))}
      </div>

      {badges.length === 0 && (
        <div className="empty-badges">
          <i className="fas fa-lock" />
          <p>Complete activities to earn badges!</p>
        </div>
      )}

      {/* Badge Detail Modal */}
      {selectedBadge && (
        <div className="badge-modal" onClick={() => setSelectedBadge(null)}>
          <div
            className="badge-modal-content"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="modal-close"
              onClick={() => setSelectedBadge(null)}
            >
              <i className="fas fa-times" />
            </button>

            <div className={`badge-detail rarity-${selectedBadge.rarity}`}>
              <i className={`fas ${selectedBadge.icon} badge-detail-icon`} />
            </div>

            <h2>{selectedBadge.name}</h2>
            <p className="badge-description">{selectedBadge.description}</p>

            <div className="badge-meta">
              <span className={`rarity-tag rarity-${selectedBadge.rarity}`}>
                {selectedBadge.rarity}
              </span>
              <span className="earned-date">
                Earned {new Date(selectedBadge.earnedAt).toLocaleDateString()}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Skill Card Component
// ============================================================================

interface SkillCardProps {
  skill: SkillProgress;
  onClick: () => void;
}

const SkillCard: React.FC<SkillCardProps> = ({ skill, onClick }) => {
  const progress = skill.progress;
  const levelColors: Record<SkillProgress['level'], string> = {
    novice: '#64748b',
    beginner: '#22c55e',
    competent: '#3b82f6',
    proficient: '#8b5cf6',
    expert: '#f59e0b',
  };

  return (
    <div className="skill-card" onClick={onClick}>
      <div className="skill-header">
        <h4 className="skill-name">{skill.name}</h4>
        <span
          className="skill-level"
          style={{ color: levelColors[skill.level] }}
        >
          {skill.level}
        </span>
      </div>

      <div className="skill-progress-bar">
        <div
          className="skill-progress-fill"
          style={{
            width: `${progress}%`,
            backgroundColor: levelColors[skill.level],
          }}
        />
      </div>

      <div className="skill-stats">
        <span className="skill-xp">{skill.xp} XP</span>
        <span className="skill-next">+{skill.xpToNext} to next</span>
      </div>

      {skill.streak > 0 && (
        <div className="skill-streak">
          <i className="fas fa-fire" />
          {skill.streak} day streak
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Stats Grid Component
// ============================================================================

interface StatsGridProps {
  progress: Progress;
}

const StatsGrid: React.FC<StatsGridProps> = ({ progress }) => {
  const stats = [
    {
      icon: 'fa-star',
      value: progress.totalXP,
      label: 'Total XP',
      color: '#fbbf24',
    },
    {
      icon: 'fa-book',
      value: progress.completedTutorials.length,
      label: 'Tutorials',
      color: '#3b82f6',
    },
    {
      icon: 'fa-question-circle',
      value: progress.completedQuizzes.length,
      label: 'Quizzes',
      color: '#8b5cf6',
    },
    {
      icon: 'fa-clock',
      value: `${progress.totalTimeSpent}m`,
      label: 'Time Spent',
      color: '#10b981',
    },
  ];

  return (
    <div className="stats-grid">
      {stats.map((stat) => (
        <div key={stat.label} className="stat-card">
          <div
            className="stat-icon-wrapper"
            style={{ backgroundColor: `${stat.color}20` }}
          >
            <i className={`fas ${stat.icon}`} style={{ color: stat.color }} />
          </div>
          <div className="stat-value">{stat.value}</div>
          <div className="stat-label">{stat.label}</div>
        </div>
      ))}
    </div>
  );
};

// ============================================================================
// Recent Activity Component
// ============================================================================

interface RecentActivityProps {
  progress: Progress;
}

const RecentActivity: React.FC<RecentActivityProps> = ({ progress }) => {
  const activities = [
    ...progress.completedQuizzes.map((q) => ({
      type: 'quiz',
      id: q.quizId,
      date: q.completedAt,
      score: q.score,
    })),
    ...progress.completedTutorials.map((t) => ({
      type: 'tutorial',
      id: t,
      date: Date.now(),
    })),
  ].sort((a, b) => b.date - a.date).slice(0, 5);

  return (
    <div className="recent-activity">
      <h3>
        <i className="fas fa-history" />
        Recent Activity
      </h3>

      {activities.length > 0 ? (
        <div className="activity-list">
          {activities.map((activity, idx) => (
            <div key={idx} className="activity-item">
              <div
                className={`activity-icon ${
                  activity.type === 'quiz' ? 'quiz' : 'tutorial'
                }`}
              >
                <i
                  className={`fas ${
                    activity.type === 'quiz' ? 'fa-question-circle' : 'fa-book'
                  }`}
                />
              </div>
              <div className="activity-info">
                <span className="activity-type">
                  {activity.type === 'quiz' ? 'Quiz' : 'Tutorial'} completed
                </span>
                <span className="activity-date">
                  {new Date(activity.date).toLocaleDateString()}
                </span>
              </div>
              {'score' in activity && (
                <span className="activity-score">{activity.score}%</span>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="empty-activity">
          <p>No recent activity</p>
          <span>Start learning to see your progress here!</span>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Main Progress View Component
// ============================================================================

export const ProgressView: React.FC<ProgressViewProps> = ({
  service,
  state,
  setState,
}) => {
  const [progress, setProgress] = React.useState<Progress | null>(state.progress);
  const [loading, setLoading] = React.useState(false);

  const handleRefreshProgress = async () => {
    setLoading(true);
    try {
      const updatedProgress = await service.getProgress(state.userId);
      setProgress(updatedProgress);
      setState({ progress: updatedProgress });
    } catch (error) {
      setState({ error: 'Failed to refresh progress' });
    } finally {
      setLoading(false);
    }
  };

  // Calculate XP to next level
  const getXPToNext = () => {
    if (!progress) return 100;
    const levelThresholds = [50, 200, 500, 1000];
    const currentLevel = progress.overallLevel;

    const levelIndex = ['novice', 'beginner', 'competent', 'proficient', 'expert'].indexOf(
      currentLevel
    );
    if (levelIndex < levelThresholds.length) {
      const threshold = levelThresholds[levelIndex];
      const prevThreshold = levelIndex > 0 ? levelThresholds[levelIndex - 1] : 0;
      return threshold - progress.totalXP;
    }
    return 100;
  };

  if (!progress) {
    return (
      <div className="progress-view loading">
        <i className="fas fa-spinner fa-spin" />
        <p>Loading progress...</p>
      </div>
    );
  }

  return (
    <div className="progress-view">
      <div className="progress-header">
        <div className="header-left">
          <i className="fas fa-chart-line" />
          <div>
            <h2>Your Progress</h2>
            <p>Track your learning journey</p>
          </div>
        </div>
        <button
          className="refresh-btn"
          onClick={handleRefreshProgress}
          disabled={loading}
        >
          <i className={`fas fa-sync ${loading ? 'fa-spin' : ''}`} />
        </button>
      </div>

      {/* XP Progress */}
      <XPProgressBar
        current={progress.totalXP}
        toNext={getXPToNext()}
        level={progress.overallLevel}
      />

      {/* Stats Grid */}
      <StatsGrid progress={progress} />

      {/* Streak */}
      <StreakDisplay current={progress.streak} longest={progress.longestStreak} />

      {/* Skills */}
      {progress.skills.length > 0 && (
        <div className="skills-section">
          <h3>
            <i className="fas fa-code" />
            Skills
          </h3>
          <div className="skills-grid">
            {progress.skills.map((skill) => (
              <SkillCard key={skill.skillId} skill={skill} onClick={() => {}} />
            ))}
          </div>
        </div>
      )}

      {/* Badges */}
      <BadgeShowcase badges={progress.badges} />

      {/* Recent Activity */}
      <RecentActivity progress={progress} />

      {/* Goals */}
      {progress.goals.length > 0 && (
        <div className="goals-section">
          <h3>
            <i className="fas fa-bullseye" />
            Learning Goals
          </h3>
          <div className="goals-list">
            {progress.goals.map((goal) => (
              <div key={goal.id} className="goal-item">
                <div className="goal-info">
                  <span className="goal-title">{goal.title}</span>
                  <span className="goal-target">{goal.target}</span>
                </div>
                <div className="goal-progress">
                  <div className="goal-progress-bar">
                    <div
                      className="goal-progress-fill"
                      style={{ width: `${goal.progress}%` }}
                    />
                  </div>
                  <span className="goal-percentage">{goal.progress}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Mastered Topics */}
      {progress.masteredTopics.length > 0 && (
        <div className="mastered-topics">
          <h3>
            <i className="fas fa-graduation-cap" />
            Mastered Topics
          </h3>
          <div className="topics-list">
            {progress.masteredTopics.map((topic) => (
              <span key={topic} className="mastered-topic-tag">
                <i className="fas fa-check-circle" />
                {topic}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
