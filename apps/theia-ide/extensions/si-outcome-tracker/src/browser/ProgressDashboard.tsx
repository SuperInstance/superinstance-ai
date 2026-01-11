/**
 * StudyLoG.AI - Progress Dashboard
 *
 * Main dashboard widget for tracking student progress, outcomes,
 * and reward signals across all learning stages.
 */

import * as React from 'react';
import { injectable, postConstruct, inject } from '@theia/core/shared/inversify';
import { ReactWidget } from '@theia/core/lib/browser/widgets/react-widget';
import { MessageService } from '@theia/core';
import {
  StudentProgress,
  LearningStageId,
  LEARNING_STAGES,
  getLevelFromXP,
  getXPToNextLevel,
} from '../../common';
import './style/tracker.css';

// ============================================================================
// Props for Dashboard Content
// ============================================================================

interface DashboardContentProps {
  progress: StudentProgress;
  onRefresh: () => void;
  onViewChange: (view: DashboardView) => void;
  currentView: DashboardView;
}

type DashboardView =
  | 'overview'
  | 'stages'
  | 'skills'
  | 'achievements'
  | 'rewards'
  | 'analysis'
  | 'predictions';

// ============================================================================
// Overview Card Component
// ============================================================================

interface OverviewCardProps {
  icon: string;
  title: string;
  value: string | number;
  subtitle?: string;
  color?: string;
  trend?: {
    value: number;
    label: string;
    positive: boolean;
  };
}

const OverviewCard: React.FC<OverviewCardProps> = ({
  icon,
  title,
  value,
  subtitle,
  color,
  trend,
}) => {
  return (
    <div className="overview-card" style={{ borderTopColor: color }}>
      <div className="card-icon" style={{ backgroundColor: color }}>
        <i className={`fa ${icon}`} />
      </div>
      <div className="card-content">
        <div className="card-title">{title}</div>
        <div className="card-value">{value}</div>
        {subtitle && <div className="card-subtitle">{subtitle}</div>}
        {trend && (
          <div className={`card-trend ${trend.positive ? 'positive' : 'negative'}`}>
            <i className={`fa ${trend.positive ? 'fa-arrow-up' : 'fa-arrow-down'}`} />
            <span>{trend.value}%</span>
            <span className="trend-label">{trend.label}</span>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// Stage Progress Mini Card
// ============================================================================

interface StageMiniCardProps {
  stageId: LearningStageId;
  progress: number;
  status: 'locked' | 'in-progress' | 'completed';
  onClick: () => void;
}

const StageMiniCard: React.FC<StageMiniCardProps> = ({
  stageId,
  progress,
  status,
  onClick,
}) => {
  const stage = LEARNING_STAGES[stageId];
  const isClickable = status !== 'locked';

  return (
    <div
      className={`stage-mini-card status-${status}`}
      onClick={isClickable ? onClick : undefined}
      style={{ cursor: isClickable ? 'pointer' : 'not-allowed' }}
    >
      <div
        className="stage-mini-icon"
        style={{ backgroundColor: status === 'locked' ? '#6b7280' : stage.color }}
      >
        <i className={`fa ${stage.icon}`} />
      </div>
      <div className="stage-mini-info">
        <div className="stage-mini-name">{stage.name}</div>
        {status !== 'locked' && (
          <div className="stage-mini-progress">
            <div className="progress-track">
              <div
                className="progress-fill"
                style={{
                  width: `${progress}%`,
                  backgroundColor: stage.color,
                }}
              />
            </div>
            <span className="progress-text">{progress}%</span>
          </div>
        )}
        {status === 'locked' && (
          <div className="stage-mini-locked">
            <i className="fa fa-lock" />
            <span>Locked</span>
          </div>
        )}
      </div>
      {status === 'completed' && (
        <div className="stage-mini-complete">
          <i className="fa fa-check-circle" />
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Recent Activity Component
// ============================================================================

interface RecentActivity {
  id: string;
  type: 'lesson' | 'skill' | 'achievement' | 'reward';
  title: string;
  description: string;
  timestamp: number;
  icon: string;
  color: string;
}

const RecentActivityWidget: React.FC<{ activities: RecentActivity[] }> = ({ activities }) => {
  const formatTime = (timestamp: number): string => {
    const diff = Date.now() - timestamp;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
  };

  return (
    <div className="recent-activity-widget">
      <div className="widget-header">
        <h4>Recent Activity</h4>
        <button className="view-all-btn">View All</button>
      </div>
      <div className="activity-list">
        {activities.slice(0, 5).map((activity) => (
          <div key={activity.id} className="activity-item">
            <div className="activity-icon" style={{ backgroundColor: activity.color }}>
              <i className={`fa ${activity.icon}`} />
            </div>
            <div className="activity-content">
              <div className="activity-title">{activity.title}</div>
              <div className="activity-description">{activity.description}</div>
            </div>
            <div className="activity-time">{formatTime(activity.timestamp)}</div>
          </div>
        ))}
        {activities.length === 0 && (
          <div className="activity-empty">
            <i className="fa fa-history" />
            <p>No recent activity</p>
            <span>Start learning to see your progress here</span>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// Daily Goal Component
// ============================================================================

interface DailyGoalProps {
  currentXP: number;
  targetXP: number;
  streak: number;
}

const DailyGoalWidget: React.FC<DailyGoalProps> = ({ currentXP, targetXP, streak }) => {
  const progress = Math.min(100, (currentXP / targetXP) * 100);
  const remaining = Math.max(0, targetXP - currentXP);

  return (
    <div className="daily-goal-widget">
      <div className="goal-header">
        <div className="goal-title">Daily Goal</div>
        <div className="goal-streak">
          <i className="fa fa-fire" style={{ color: streak > 0 ? '#f59e0b' : '#9ca3af' }} />
          <span>{streak} day streak</span>
        </div>
      </div>
      <div className="goal-progress-section">
        <div className="goal-stats">
          <span className="goal-current">{currentXP} XP</span>
          <span className="goal-target">/ {targetXP} XP</span>
        </div>
        <div className="goal-bar">
          <div className="goal-fill" style={{ width: `${progress}%` }} />
        </div>
        <div className="goal-remaining">
          {progress >= 100 ? (
            <span className="goal-complete">Daily goal complete!</span>
          ) : (
            <span>{remaining} XP to go</span>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Quick Actions Component
// ============================================================================

const QuickActionsWidget: React.FC<{
  onContinueLearning: () => void;
  onViewSkills: () => void;
  onViewAchievements: () => void;
}> = ({ onContinueLearning, onViewSkills, onViewAchievements }) => {
  const actions = [
    { icon: 'fa-play', label: 'Continue Learning', color: '#8b5cf6', onClick: onContinueLearning },
    { icon: 'fa-sitemap', label: 'View Skills', color: '#3b82f6', onClick: onViewSkills },
    { icon: 'fa-trophy', label: 'Achievements', color: '#f59e0b', onClick: onViewAchievements },
    { icon: 'fa-chart-line', label: 'View Analytics', color: '#22c55e', onClick: () => {} },
  ];

  return (
    <div className="quick-actions-widget">
      <div className="widget-header">
        <h4>Quick Actions</h4>
      </div>
      <div className="actions-grid">
        {actions.map((action, index) => (
          <button
            key={index}
            className="quick-action-btn"
            style={{ borderLeftColor: action.color }}
            onClick={action.onClick}
          >
            <div className="action-icon" style={{ backgroundColor: action.color }}>
              <i className={`fa ${action.icon}`} />
            </div>
            <span className="action-label">{action.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

// ============================================================================
// Main Dashboard Content
// ============================================================================

const DashboardContent: React.FC<DashboardContentProps> = ({
  progress,
  onRefresh,
  onViewChange,
  currentView,
}) => {
  const [isRefreshing, setIsRefreshing] = React.useState(false);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await onRefresh();
    setTimeout(() => setIsRefreshing(false), 500);
  };

  const level = getLevelFromXP(progress.totalXP);
  const xpToNext = getXPToNextLevel(progress.totalXP);
  const currentStage = LEARNING_STAGES[progress.currentStage];

  // Calculate stage statuses
  const getStageStatus = (stageId: LearningStageId): 'locked' | 'in-progress' | 'completed' => {
    const stageProgress = progress.stageProgress.find((sp) => sp.stageId === stageId);
    if (!stageProgress) return 'locked';
    if (stageProgress.progress >= 100) return 'completed';
    return 'in-progress';
  };

  // Mock recent activities
  const recentActivities: RecentActivity[] = [
    {
      id: '1',
      type: 'lesson',
      title: 'Completed Lesson',
      description: 'Introduction to Neural Networks',
      timestamp: Date.now() - 3600000,
      icon: 'fa-check',
      color: '#22c55e',
    },
    {
      id: '2',
      type: 'skill',
      title: 'Skill Unlocked',
      description: 'Token Understanding',
      timestamp: Date.now() - 7200000,
      icon: 'fa-unlock',
      color: '#3b82f6',
    },
    {
      id: '3',
      type: 'achievement',
      title: 'Achievement Unlocked',
      description: 'First Steps',
      timestamp: Date.now() - 86400000,
      icon: 'fa-trophy',
      color: '#f59e0b',
    },
  ];

  const overviewCards = [
    {
      icon: 'fa-star',
      title: 'Current Level',
      value: level,
      subtitle: `${xpToNext} XP to next level`,
      color: '#f59e0b',
      trend: { value: 12, label: 'XP gained today', positive: true },
    },
    {
      icon: 'fa-brain',
      title: 'Total XP',
      value: progress.totalXP.toLocaleString(),
      subtitle: 'Lifetime experience',
      color: '#8b5cf6',
    },
    {
      icon: currentStage.icon,
      title: 'Current Stage',
      value: currentStage.name,
      subtitle: `${Math.round(progress.overallProgress)}% complete`,
      color: currentStage.color,
    },
    {
      icon: 'fa-fire',
      title: 'Learning Streak',
      value: progress.streakDays,
      subtitle: 'days in a row',
      color: '#ef4444',
    },
  ];

  const statsCards = [
    { icon: 'fa-book', title: 'Lessons', value: progress.statistics.lessonsCompleted, color: '#3b82f6' },
    { icon: 'fa-graduation-cap', title: 'Skills', value: progress.totalSkills, color: '#22c55e' },
    { icon: 'fa-trophy', title: 'Achievements', value: progress.totalAchievements, color: '#f59e0b' },
    {
      icon: 'fa-clock',
      title: 'Time Spent',
      value: `${Math.floor(progress.statistics.totalTimeSpentMinutes / 60)}h`,
      color: '#6366f1',
    },
  ];

  return (
    <div className="outcome-tracker-dashboard">
      {/* Header */}
      <div className="dashboard-header">
        <div className="header-left">
          <div className="user-info">
            <div className="user-avatar">
              {progress.avatar ? (
                <img src={progress.avatar} alt={progress.displayName} />
              ) : (
                <i className="fa fa-user" />
              )}
            </div>
            <div className="user-details">
              <h2 className="user-name">{progress.displayName}</h2>
              <div className="user-level">Level {level}</div>
            </div>
          </div>
        </div>
        <div className="header-actions">
          <button
            className={`refresh-btn ${isRefreshing ? 'refreshing' : ''}`}
            onClick={handleRefresh}
            title="Refresh progress"
          >
            <i className={`fa fa-sync ${isRefreshing ? 'fa-spin' : ''}`} />
          </button>
          <button className="settings-btn" title="Settings">
            <i className="fa fa-cog" />
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="dashboard-nav">
        <button
          className={`nav-tab ${currentView === 'overview' ? 'active' : ''}`}
          onClick={() => onViewChange('overview')}
        >
          <i className="fa fa-th-large" />
          <span>Overview</span>
        </button>
        <button
          className={`nav-tab ${currentView === 'stages' ? 'active' : ''}`}
          onClick={() => onViewChange('stages')}
        >
          <i className="fa fa-map-signs" />
          <span>Stages</span>
        </button>
        <button
          className={`nav-tab ${currentView === 'skills' ? 'active' : ''}`}
          onClick={() => onViewChange('skills')}
        >
          <i className="fa fa-sitemap" />
          <span>Skills</span>
        </button>
        <button
          className={`nav-tab ${currentView === 'achievements' ? 'active' : ''}`}
          onClick={() => onViewChange('achievements')}
        >
          <i className="fa fa-trophy" />
          <span>Achievements</span>
          {progress.totalAchievements > 0 && (
            <span className="tab-badge">{progress.totalAchievements}</span>
          )}
        </button>
        <button
          className={`nav-tab ${currentView === 'rewards' ? 'active' : ''}`}
          onClick={() => onViewChange('rewards')}
        >
          <i className="fa fa-gift" />
          <span>Rewards</span>
        </button>
        <button
          className={`nav-tab ${currentView === 'analysis' ? 'active' : ''}`}
          onClick={() => onViewChange('analysis')}
        >
          <i className="fa fa-chart-bar" />
          <span>Analytics</span>
        </button>
        <button
          className={`nav-tab ${currentView === 'predictions' ? 'active' : ''}`}
          onClick={() => onViewChange('predictions')}
        >
          <i className="fa fa-crystal-ball" />
          <span>Predictions</span>
        </button>
      </div>

      {/* Main Content */}
      <div className="dashboard-body">
        {currentView === 'overview' && (
          <div className="overview-content">
            {/* Overview Cards */}
            <div className="overview-cards-row">
              {overviewCards.map((card, index) => (
                <OverviewCard key={index} {...card} />
              ))}
            </div>

            {/* Stage Progress Row */}
            <div className="stages-row-section">
              <h3 className="section-title">Learning Journey</h3>
              <div className="stages-mini-list">
                {(Object.keys(LEARNING_STAGES) as LearningStageId[]).map((stageId) => {
                  const stageProgress = progress.stageProgress.find((sp) => sp.stageId === stageId);
                  return (
                    <StageMiniCard
                      key={stageId}
                      stageId={stageId}
                      progress={stageProgress?.progress || 0}
                      status={getStageStatus(stageId)}
                      onClick={() => onViewChange('stages')}
                    />
                  );
                })}
              </div>
            </div>

            {/* Stats Row */}
            <div className="stats-cards-row">
              {statsCards.map((card, index) => (
                <OverviewCard key={index} {...card} />
              ))}
            </div>

            {/* Widgets Grid */}
            <div className="widgets-grid">
              <DailyGoalWidget currentXP={150} targetXP={200} streak={progress.streakDays} />
              <QuickActionsWidget
                onContinueLearning={() => onViewChange('stages')}
                onViewSkills={() => onViewChange('skills')}
                onViewAchievements={() => onViewChange('achievements')}
              />
              <RecentActivityWidget activities={recentActivities} />
            </div>

            {/* Level Progress */}
            <div className="level-progress-section">
              <div className="level-progress-header">
                <h3>Level {level} Progress</h3>
                <span className="level-xp-info">
                  {progress.totalXP.toLocaleString()} / {(progress.totalXP + xpToNext).toLocaleString()} XP
                </span>
              </div>
              <div className="level-progress-bar">
                <div
                  className="level-progress-fill"
                  style={{
                    width: `${((progress.totalXP - getLevelFromXP(progress.totalXP)) / xpToNext) * 100}%`,
                  }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Other views will be rendered by their respective components */}
        {currentView !== 'overview' && (
          <div className="view-placeholder">
            <i className="fa fa-tools" />
            <h3>{currentView.charAt(0).toUpperCase() + currentView.slice(1)} View</h3>
            <p>This view will be implemented by the respective component.</p>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// Mock Data Generator
// ============================================================================

function generateMockProgress(): StudentProgress {
  return {
    userId: 'student-001',
    displayName: 'Alex Chen',
    avatar: undefined,
    currentStage: 'cognitive-mill',
    overallProgress: 35,
    totalXP: 1250,
    level: 3,
    stageProgress: [
      {
        stageId: 'cognitive-mill',
        startedAt: Date.now() - 86400000 * 7,
        progress: 45,
        completedModules: ['cognitive-101'],
        totalXP: 500,
        timeSpentMinutes: 180,
      },
      {
        stageId: 'intelligence-ranch',
        startedAt: undefined,
        progress: 0,
        completedModules: [],
        totalXP: 0,
        timeSpentMinutes: 0,
      },
    ],
    skills: [],
    achievements: [],
    activeGoals: [],
    completedGoals: [],
    statistics: {
      totalTimeSpentMinutes: 480,
      lessonsCompleted: 12,
      quizzesPassed: 8,
      exercisesCompleted: 15,
      simulationsRun: 3,
      averageQuizScore: 85,
      perfectQuizCount: 3,
      longestStreakDays: 5,
      totalAchievements: 3,
      totalSkills: 7,
      activeDayCount: 12,
    },
    preferences: {
      theme: 'dark',
      notifications: {
        achievements: true,
        reminders: true,
        weeklyReport: true,
        milestoneAlerts: true,
        streakWarnings: true,
      },
      privacy: {
        showProgress: true,
        showAchievements: true,
        showLeaderboard: false,
        allowDataCollection: true,
      },
      learning: {
        difficulty: 'intermediate',
        autoplayVideos: false,
        showHints: true,
        adaptiveDifficulty: true,
      },
    },
    streakDays: 3,
    lastActiveAt: Date.now() - 3600000,
    createdAt: Date.now() - 86400000 * 30,
    updatedAt: Date.now(),
  };
}

// ============================================================================
// Main Dashboard Widget
// ============================================================================

@injectable()
export class ProgressDashboardWidget extends ReactWidget {
  static readonly ID = 'si-outcome-tracker:dashboard';
  static readonly LABEL = 'Progress Tracker';

  @inject(MessageService)
  protected readonly messageService!: MessageService;

  private progress: StudentProgress | null = null;
  private currentView: DashboardView = 'overview';

  @postConstruct()
  protected async init(): Promise<void> {
    this.id = ProgressDashboardWidget.ID;
    this.title.label = ProgressDashboardWidget.LABEL;
    this.title.caption = 'Track your learning progress and achievements';
    this.title.closable = true;
    this.title.iconClass = 'fa fa-chart-line';
    this.addClass('si-outcome-tracker-dashboard');
    this.update();

    // Load initial data
    await this.loadProgress();
  }

  protected render(): React.ReactNode {
    if (!this.progress) {
      return (
        <div className="tracker-loading">
          <i className="fa fa-spinner fa-spin" />
          <p>Loading progress data...</p>
        </div>
      );
    }

    return (
      <DashboardContent
        progress={this.progress}
        onRefresh={this.handleRefresh}
        onViewChange={this.handleViewChange}
        currentView={this.currentView}
      />
    );
  }

  private async loadProgress(): Promise<void> {
    try {
      // In a real implementation, this would fetch from the backend API
      // For now, generate mock data
      await new Promise((resolve) => setTimeout(resolve, 300));
      this.progress = generateMockProgress();
    } catch (error) {
      this.messageService.error(`Failed to load progress: ${error}`);
    } finally {
      this.update();
    }
  }

  private handleRefresh = async (): Promise<void> => {
    await this.loadProgress();
  };

  private handleViewChange = (view: DashboardView): void => {
    this.currentView = view;
    this.update();
  };

  dispose(): void {
    super.dispose();
  }
}
