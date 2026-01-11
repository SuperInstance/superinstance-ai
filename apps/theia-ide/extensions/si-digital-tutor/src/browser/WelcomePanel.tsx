/**
 * StudyLoG.AI - Digital Tutor Welcome Panel
 *
 * Welcome/home screen for the digital tutor with quick actions
 * and learning overview.
 */

import * as React from 'react';
import {
  TutorWidgetState,
  TutorViewMode,
  Explanation,
  CodeLanguage,
} from '../../common/TutorTypes';
import { DigitalTutorFrontendService } from './digital-tutor-frontend-service';

// ============================================================================
// Props Interface
// ============================================================================

interface WelcomePanelProps {
  service: DigitalTutorFrontendService;
  state: TutorWidgetState;
  setState: (update: Partial<TutorWidgetState>) => void;
  onNavigate: (mode: TutorViewMode) => void;
}

// ============================================================================
// Quick Action Card Component
// ============================================================================

interface QuickActionCardProps {
  icon: string;
  title: string;
  description: string;
  color: string;
  onClick: () => void;
}

const QuickActionCard: React.FC<QuickActionCardProps> = ({
  icon,
  title,
  description,
  color,
  onClick,
}) => {
  return (
    <button className="quick-action-card" onClick={onClick} style={{ '--card-color': color } as React.CSSProperties}>
      <div className="card-icon" style={{ backgroundColor: color }}>
        <i className={`fas ${icon}`} />
      </div>
      <div className="card-content">
        <h3 className="card-title">{title}</h3>
        <p className="card-description">{description}</p>
      </div>
      <i className="fas fa-chevron-right card-arrow" />
    </button>
  );
};

// ============================================================================
// Stat Card Component
// ============================================================================

interface StatCardProps {
  icon: string;
  value: string | number;
  label: string;
  trend?: number;
}

const StatCard: React.FC<StatCardProps> = ({ icon, value, label, trend }) => {
  return (
    <div className="stat-card">
      <div className="stat-icon">
        <i className={`fas ${icon}`} />
      </div>
      <div className="stat-info">
        <span className="stat-value">{value}</span>
        <span className="stat-label">{label}</span>
      </div>
      {trend !== undefined && (
        <div className={`stat-trend ${trend >= 0 ? 'positive' : 'negative'}`}>
          <i className={`fas fa-arrow-${trend >= 0 ? 'up' : 'down'}`} />
          <span>{Math.abs(trend)}%</span>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Daily Challenge Card Component
// ============================================================================

interface DailyChallengeProps {
  title: string;
  description: string;
  xp: number;
  onStart: () => void;
  completed: boolean;
}

const DailyChallenge: React.FC<DailyChallengeProps> = ({
  title,
  description,
  xp,
  onStart,
  completed,
}) => {
  return (
    <div className={`daily-challenge ${completed ? 'completed' : ''}`}>
      <div className="challenge-header">
        <div className="challenge-badge">
          <i className="fas fa-bolt" />
        </div>
        <div className="challenge-info">
          <h4 className="challenge-title">Daily Challenge</h4>
          <span className="challenge-xp">+{xp} XP</span>
        </div>
      </div>
      <div className="challenge-content">
        <h5>{title}</h5>
        <p>{description}</p>
      </div>
      {!completed && (
        <button className="challenge-start-btn" onClick={onStart}>
          Start Challenge
        </button>
      )}
      {completed && (
        <div className="challenge-completed">
          <i className="fas fa-check-circle" />
          <span>Completed!</span>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Main Welcome Panel Component
// ============================================================================

export const WelcomePanel: React.FC<WelcomePanelProps> = ({
  service,
  state,
  setState,
  onNavigate,
}) => {
  const [greeting, setGreeting] = React.useState<string>('');
  const [tip, setTip] = React.useState<string>('');

  React.useEffect(() => {
    // Load greeting and tip
    const loadWelcomeContent = async () => {
      try {
        const [greetingMsg, tipMsg] = await Promise.all([
          service.getGreeting(state.settings?.personality || 'friendly'),
          service.getTip('general'),
        ]);
        setGreeting(greetingMsg);
        setTip(tipMsg);
      } catch (error) {
        console.error('Error loading welcome content:', error);
      }
    };

    loadWelcomeContent();
  }, [service, state.settings?.personality]);

  const handleExplainCode = async () => {
    setState({ isProcessing: true, error: null });

    try {
      // This would get code from the current editor in the actual widget
      // For now, we'll navigate to the explainer view
      onNavigate('explainer');
    } catch (error) {
      setState({ error: 'Failed to load code explainer' });
    } finally {
      setState({ isProcessing: false });
    }
  };

  const handleStartQuiz = () => {
    onNavigate('quiz');
  };

  const handleBrowseTutorials = () => {
    onNavigate('tutorial');
  };

  const handleViewProgress = () => {
    onNavigate('progress');
  };

  const handleViewConcepts = () => {
    onNavigate('concepts');
  };

  const handleViewPath = () => {
    onNavigate('learning-path');
  };

  // Quick actions configuration
  const quickActions: QuickActionCardProps[] = [
    {
      icon: 'fa-code',
      title: 'Explain Code',
      description: 'Get explanations for your code',
      color: '#3b82f6',
      onClick: handleExplainCode,
    },
    {
      icon: 'fa-question-circle',
      title: 'Take a Quiz',
      description: 'Test your knowledge',
      color: '#8b5cf6',
      onClick: handleStartQuiz,
    },
    {
      icon: 'fa-book',
      title: 'Browse Tutorials',
      description: 'Step-by-step lessons',
      color: '#10b981',
      onClick: handleBrowseTutorials,
    },
    {
      icon: 'fa-lightbulb',
      title: 'Explore Concepts',
      description: 'Learn programming concepts',
      color: '#f59e0b',
      onClick: handleViewConcepts,
    },
    {
      icon: 'fa-road',
      title: 'Learning Path',
      description: 'Your personalized journey',
      color: '#ec4899',
      onClick: handleViewPath,
    },
    {
      icon: 'fa-chart-line',
      title: 'View Progress',
      description: 'Track your achievements',
      color: '#06b6d4',
      onClick: handleViewProgress,
    },
  ];

  const progress = state.progress;

  return (
    <div className="welcome-panel">
      {/* Greeting Section */}
      <div className="welcome-greeting">
        <div className="greeting-content">
          <h2 className="greeting-text">{greeting || 'Welcome back!'}</h2>
          {tip && (
            <div className="tip-box">
              <i className="fas fa-lightbulb tip-icon" />
              <span className="tip-text">{tip}</span>
            </div>
          )}
        </div>
      </div>

      {/* Stats Overview */}
      {progress && (
        <div className="stats-overview">
          <StatCard
            icon="fa-star"
            value={progress.totalXP}
            label="Total XP"
          />
          <StatCard
            icon="fa-fire"
            value={progress.streak}
            label="Day Streak"
            trend={progress.streak > 0 ? 5 : 0}
          />
          <StatCard
            icon="fa-check-circle"
            value={progress.completedTutorials.length}
            label="Tutorials Done"
          />
          <StatCard
            icon="fa-clock"
            value={`${progress.totalTimeSpent}m`}
            label="Time Learned"
          />
        </div>
      )}

      {/* Daily Challenge */}
      <DailyChallenge
        title="JavaScript Variables Quiz"
        description="Test your knowledge of let, const, and var in this quick quiz."
        xp={50}
        completed={false}
        onStart={handleStartQuiz}
      />

      {/* Quick Actions */}
      <div className="quick-actions-section">
        <h3 className="section-title">Quick Actions</h3>
        <div className="quick-actions-grid">
          {quickActions.map((action) => (
            <QuickActionCard key={action.title} {...action} />
          ))}
        </div>
      </div>

      {/* Continue Learning */}
      {progress && progress.completedTutorials.length > 0 && (
        <div className="continue-learning">
          <h3 className="section-title">Continue Learning</h3>
          <div className="continue-card">
            <div className="continue-icon">
              <i className="fas fa-play-circle" />
            </div>
            <div className="continue-info">
              <h4>Next: Async/Await Patterns</h4>
              <p>Continue your JavaScript journey</p>
              <div className="progress-bar">
                <div className="progress-fill" style={{ width: '35%' }} />
              </div>
            </div>
            <button className="continue-btn" onClick={handleBrowseTutorials}>
              Resume
            </button>
          </div>
        </div>
      )}

      {/* Recent Activity */}
      {progress && progress.badges.length > 0 && (
        <div className="recent-badges">
          <h3 className="section-title">Recent Badges</h3>
          <div className="badges-list">
            {progress.badges.slice(-3).reverse().map((badge) => (
              <div key={badge.id} className="badge-item" title={badge.description}>
                <i className={`fas ${badge.icon} badge-icon`} />
                <span className="badge-name">{badge.name}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
