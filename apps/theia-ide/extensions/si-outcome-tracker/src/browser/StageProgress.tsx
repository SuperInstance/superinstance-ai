/**
 * StudyLoG.AI - Stage Progress Component
 *
 * Detailed view of progress within each learning stage,
 * including modules, lessons, and completion tracking.
 */

import * as React from 'react';
import {
  LearningStageId,
  StageProgress,
  LEARNING_STAGES,
  Module,
  Lesson,
  Difficulty,
  DIFFICULTY_COLORS,
} from '../../common';

// ============================================================================
// Types
// ============================================================================

interface StageProgressProps {
  stageProgress: StageProgress[];
  currentStage: LearningStageId;
  onModuleSelect?: (moduleId: string) => void;
  onLessonStart?: (lessonId: string) => void;
}

interface StageCardProps {
  stageId: LearningStageId;
  progress: StageProgress;
  isCurrent: boolean;
  isLocked: boolean;
  onClick: () => void;
  expanded?: boolean;
}

// ============================================================================
// Lesson Item Component
// ============================================================================

interface LessonItemProps {
  lesson: Lesson;
  completed: boolean;
  locked: boolean;
  onStart?: () => void;
}

const LessonItem: React.FC<LessonItemProps> = ({ lesson, completed, locked, onStart }) => {
  const getDifficultyColor = (difficulty: Difficulty): string => {
    return DIFFICULTY_COLORS[difficulty];
  };

  const getTypeIcon = (type: string): string => {
    const icons: Record<string, string> = {
      video: 'fa-video',
      interactive: 'fa-hand-pointer',
      quiz: 'fa-question-circle',
      exercise: 'fa-code',
      simulation: 'fa-flask',
      'godot-scene': 'fa-cube',
      reading: 'fa-book-open',
    };
    return icons[type] || 'fa-file';
  };

  return (
    <div
      className={`lesson-item ${completed ? 'completed' : ''} ${locked ? 'locked' : ''}`}
      onClick={!locked && !completed ? onStart : undefined}
    >
      <div className="lesson-status">
        {completed ? (
          <i className="fa fa-check-circle completed" />
        ) : locked ? (
          <i className="fa fa-lock locked" />
        ) : (
          <i className="fa fa-circle unparsed" />
        )}
      </div>
      <div className="lesson-type-icon">
        <i className={`fa ${getTypeIcon(lesson.type)}`} />
      </div>
      <div className="lesson-info">
        <div className="lesson-name">{lesson.name}</div>
        <div className="lesson-meta">
          <span className="lesson-duration">{lesson.durationMinutes} min</span>
          <span
            className="lesson-difficulty"
            style={{ color: getDifficultyColor(lesson.difficulty) }}
          >
            {lesson.difficulty}
          </span>
        </div>
      </div>
      <div className="lesson-reward">
        <span className="xp-badge">+{lesson.completionReward} XP</span>
      </div>
      {!locked && !completed && (
        <button className="lesson-start-btn">
          <i className="fa fa-play" />
        </button>
      )}
    </div>
  );
};

// ============================================================================
// Module Card Component
// ============================================================================

interface ModuleCardProps {
  module: Module;
  progress: number;
  completedLessons: string[];
  expanded: boolean;
  onToggle: () => void;
  onLessonClick?: (lessonId: string) => void;
}

const ModuleCard: React.FC<ModuleCardProps> = ({
  module,
  progress,
  completedLessons,
  expanded,
  onToggle,
  onLessonClick,
}) => {
  const completedCount = module.lessons.filter((l) => completedLessons.includes(l.id)).length;

  return (
    <div className={`module-card ${expanded ? 'expanded' : ''}`}>
      <div className="module-header" onClick={onToggle}>
        <div className="module-expand-icon">
          <i className={`fa fa-chevron-${expanded ? 'up' : 'right'}`} />
        </div>
        <div className="module-info">
          <div className="module-name">{module.name}</div>
          <div className="module-meta">
            <span>{module.lessons.length} lessons</span>
            <span>~{Math.floor(module.estimatedMinutes / 60)}h</span>
            <span>
              {completedCount}/{module.lessons.length} completed
            </span>
          </div>
        </div>
        <div className="module-progress">
          <div className="progress-ring">
            <svg width={48} height={48}>
              <circle
                cx={24}
                cy={24}
                r={20}
                fill="none"
                stroke="var(--theia-ui-font-color3)"
                strokeWidth={4}
              />
              <circle
                cx={24}
                cy={24}
                r={20}
                fill="none"
                stroke="var(--theia-accent-color3)"
                strokeWidth={4}
                strokeDasharray={`${progress * 1.26} 126`}
                transform="rotate(-90 24 24)"
                strokeLinecap="round"
              />
            </svg>
            <span className="progress-text">{Math.round(progress)}%</span>
          </div>
        </div>
      </div>

      {expanded && (
        <div className="module-content">
          <p className="module-description">{module.description}</p>

          {/* Skills earned */}
          {module.skills.length > 0 && (
            <div className="module-skills">
              <span className="skills-label">Skills:</span>
              {module.skills.map((skill) => (
                <span key={skill} className="skill-tag">
                  <i className="fa fa-star" />
                  {skill}
                </span>
              ))}
            </div>
          )}

          {/* Lessons list */}
          <div className="lessons-list">
            {module.lessons.map((lesson) => (
              <LessonItem
                key={lesson.id}
                lesson={lesson}
                completed={completedLessons.includes(lesson.id)}
                locked={false}
                onStart={() => onLessonClick?.(lesson.id)}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Stage Card Component
// ============================================================================

const StageCard: React.FC<StageCardProps> = ({
  stageId,
  progress,
  isCurrent,
  isLocked,
  onClick,
  expanded = false,
}) => {
  const stage = LEARNING_STAGES[stageId];
  const completedModules = progress.completedModules || [];

  // Mock modules data
  const modules: Module[] = [
    {
      id: `${stageId}-mod-1`,
      stageId,
      name: `Foundations of ${stage.name}`,
      description: `Learn the fundamental concepts of ${stage.name.toLowerCase()}.`,
      lessons: [
        {
          id: `${stageId}-l1`,
          moduleId: `${stageId}-mod-1`,
          name: 'Introduction',
          description: 'Get started with the basics',
          type: 'video',
          durationMinutes: 15,
          difficulty: 'beginner',
          skills: [],
          order: 1,
          completionReward: 50,
        },
        {
          id: `${stageId}-l2`,
          moduleId: `${stageId}-mod-1`,
          name: 'Core Concepts',
          description: 'Understanding key ideas',
          type: 'interactive',
          durationMinutes: 30,
          difficulty: 'beginner',
          skills: [],
          order: 2,
          completionReward: 75,
        },
        {
          id: `${stageId}-l3`,
          moduleId: `${stageId}-mod-1`,
          name: 'Practice Quiz',
          description: 'Test your knowledge',
          type: 'quiz',
          durationMinutes: 20,
          difficulty: 'intermediate',
          skills: [],
          order: 3,
          completionReward: 100,
        },
      ],
      skills: ['basics', 'fundamentals'],
      completionThreshold: 80,
      estimatedMinutes: 65,
      order: 1,
    },
    {
      id: `${stageId}-mod-2`,
      stageId,
      name: `Advanced ${stage.name} Techniques`,
      description: `Dive deeper into ${stage.name.toLowerCase()} advanced topics.`,
      lessons: [
        {
          id: `${stageId}-l4`,
          moduleId: `${stageId}-mod-2`,
          name: 'Advanced Patterns',
          description: 'Learn advanced techniques',
          type: 'exercise',
          durationMinutes: 45,
          difficulty: 'advanced',
          skills: [],
          order: 1,
          completionReward: 150,
        },
        {
          id: `${stageId}-l5`,
          moduleId: `${stageId}-mod-2`,
          name: 'Simulation Lab',
          description: 'Hands-on simulation practice',
          type: 'simulation',
          durationMinutes: 60,
          difficulty: 'advanced',
          skills: [],
          order: 2,
          completionReward: 200,
        },
      ],
      skills: ['advanced', 'patterns'],
      completionThreshold: 75,
      estimatedMinutes: 105,
      order: 2,
    },
  ];

  const [expandedModule, setExpandedModule] = React.useState<string | null>(
    isCurrent ? modules[0]?.id : null
  );

  const stageStatus = isLocked
    ? 'locked'
    : progress.progress >= 100
    ? 'completed'
    : 'in-progress';

  return (
    <div className={`stage-card status-${stageStatus}`}>
      <div className="stage-card-header" onClick={onClick}>
        <div
          className="stage-card-icon"
          style={{
            backgroundColor: isLocked ? '#6b7280' : stage.color,
          }}
        >
          <i className={`fa ${stage.icon}`} />
        </div>
        <div className="stage-card-info">
          <div className="stage-card-name">{stage.name}</div>
          <div className="stage-card-description">{stage.description}</div>
        </div>
        <div className="stage-card-status">
          {stageStatus === 'completed' && (
            <span className="status-badge completed">
              <i className="fa fa-check" />
              Complete
            </span>
          )}
          {stageStatus === 'in-progress' && (
            <span className="status-badge in-progress">In Progress</span>
          )}
          {stageStatus === 'locked' && (
            <span className="status-badge locked">
              <i className="fa fa-lock" />
              Locked
            </span>
          )}
        </div>
      </div>

      {/* Stage Progress Bar */}
      {!isLocked && (
        <div className="stage-progress-bar">
          <div className="stage-progress-fill" style={{ width: `${progress.progress}%`, backgroundColor: stage.color }} />
          <span className="stage-progress-text">{progress.progress}% Complete</span>
        </div>
      )}

      {/* Expanded Stage Content */}
      {expanded && !isLocked && (
        <div className="stage-card-body">
          {/* Stage Stats */}
          <div className="stage-stats">
            <div className="stage-stat">
              <i className="fa fa-clock" />
              <span>{Math.floor(progress.timeSpentMinutes / 60)}h spent</span>
            </div>
            <div className="stage-stat">
              <i className="fa fa-book" />
              <span>{completedModules.length} modules complete</span>
            </div>
            <div className="stage-stat">
              <i className="fa fa-star" />
              <span>{progress.totalXP} XP earned</span>
            </div>
          </div>

          {/* Prerequisites */}
          {stage.prerequisites.length > 0 && (
            <div className="stage-prerequisites">
              <span className="prereq-label">Requires:</span>
              {stage.prerequisites.map((prereq) => (
                <span key={prereq} className="prereq-tag">
                  {LEARNING_STAGES[prereq].name}
                </span>
              ))}
            </div>
          )}

          {/* Completion Threshold */}
          <div className="stage-threshold">
            <i className="fa fa-flag-checkered" />
            <span>
              Complete {stage.completionThreshold}% of this stage to unlock the next
            </span>
          </div>

          {/* Modules List */}
          <div className="stage-modules">
            <h4>Modules</h4>
            {modules.map((module) => (
              <ModuleCard
                key={module.id}
                module={module}
                progress={
                  module.lessons.filter((l) => completedModules.includes(l.id)).length /
                  module.lessons.length
                }
                completedLessons={completedModules}
                expanded={expandedModule === module.id}
                onToggle={() =>
                  setExpandedModule(expandedModule === module.id ? null : module.id)
                }
                onLessonClick={(lessonId) => console.log('Start lesson:', lessonId)}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Stage Journey Path Component
// ============================================================================

interface StageJourneyProps {
  stageProgress: StageProgress[];
  currentStage: LearningStageId;
  onStageSelect: (stageId: LearningStageId) => void;
}

const StageJourney: React.FC<StageJourneyProps> = ({ stageProgress, currentStage, onStageSelect }) => {
  const stages = Object.keys(LEARNING_STAGES) as LearningStageId[];

  const getStageProgress = (stageId: LearningStageId): StageProgress => {
    return (
      stageProgress.find((sp) => sp.stageId === stageId) || {
        stageId,
        progress: 0,
        completedModules: [],
        totalXP: 0,
        timeSpentMinutes: 0,
      }
    );
  };

  const isStageLocked = (stageId: LearningStageId): boolean => {
    const stage = LEARNING_STAGES[stageId];
    if (stage.prerequisites.length === 0) return false;

    return stage.prerequisites.some((prereq) => {
      const prereqProgress = getStageProgress(prereq);
      return prereqProgress.progress < stage.completionThreshold;
    });
  };

  return (
    <div className="stage-journey">
      <div className="journey-path">
        {stages.map((stageId, index) => {
          const progress = getStageProgress(stageId);
          const isLocked = isStageLocked(stageId);
          const isCompleted = progress.progress >= 100;
          const isCurrent = stageId === currentStage;

          const stage = LEARNING_STAGES[stageId];

          return (
            <React.Fragment key={stageId}>
              <div
                className={`journey-node ${isLocked ? 'locked' : ''} ${isCompleted ? 'completed' : ''} ${
                  isCurrent ? 'current' : ''
                }`}
                onClick={() => !isLocked && onStageSelect(stageId)}
              >
                <div
                  className="journey-node-icon"
                  style={{
                    backgroundColor: isLocked ? '#6b7280' : stage.color,
                    borderColor: isCurrent ? stage.color : undefined,
                  }}
                >
                  {isCompleted ? (
                    <i className="fa fa-check" />
                  ) : isLocked ? (
                    <i className="fa fa-lock" />
                  ) : (
                    <i className={`fa ${stage.icon}`} />
                  )}
                </div>
                <div className="journey-node-label">{stage.name}</div>
                {isCurrent && (
                  <div className="journey-node-progress">{Math.round(progress.progress)}%</div>
                )}
              </div>

              {index < stages.length - 1 && (
                <div
                  className={`journey-connector ${
                    isCompleted || !isStageLocked(stages[index + 1]) ? 'unlocked' : ''
                  }`}
                >
                  <div className="connector-line" />
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};

// ============================================================================
// Main Stage Progress Component
// ============================================================================

export const StageProgressView: React.FC<StageProgressProps> = ({
  stageProgress,
  currentStage,
  onModuleSelect,
  onLessonStart,
}) => {
  const [selectedStage, setSelectedStage] = React.useState<LearningStageId>(currentStage);
  const [viewMode, setViewMode] = React.useState<'journey' | 'list'>('journey');

  const getStageProgress = (stageId: LearningStageId): StageProgress => {
    return (
      stageProgress.find((sp) => sp.stageId === stageId) || {
        stageId,
        progress: 0,
        completedModules: [],
        totalXP: 0,
        timeSpentMinutes: 0,
      }
    );
  };

  const isStageLocked = (stageId: LearningStageId): boolean => {
    const stage = LEARNING_STAGES[stageId];
    if (stage.prerequisites.length === 0) return false;

    return stage.prerequisites.some((prereq) => {
      const prereqProgress = getStageProgress(prereq);
      return prereqProgress.progress < stage.completionThreshold;
    });
  };

  return (
    <div className="stage-progress-view">
      {/* Header */}
      <div className="stage-view-header">
        <div className="header-left">
          <h2>Learning Stages</h2>
          <p>Track your progress through the StudyLoG.AI learning journey</p>
        </div>
        <div className="header-controls">
          <div className="view-mode-toggle">
            <button
              className={`mode-btn ${viewMode === 'journey' ? 'active' : ''}`}
              onClick={() => setViewMode('journey')}
            >
              <i className="fa fa-map" />
              Journey
            </button>
            <button
              className={`mode-btn ${viewMode === 'list' ? 'active' : ''}`}
              onClick={() => setViewMode('list')}
            >
              <i className="fa fa-list" />
              List
            </button>
          </div>
        </div>
      </div>

      {/* Journey Path */}
      <StageJourney
        stageProgress={stageProgress}
        currentStage={currentStage}
        onStageSelect={setSelectedStage}
      />

      {/* Stage Cards */}
      <div className="stages-container">
        {(Object.keys(LEARNING_STAGES) as LearningStageId[]).map((stageId) => {
          const progress = getStageProgress(stageId);
          const isLocked = isStageLocked(stageId);
          const isCurrent = stageId === selectedStage;

          return viewMode === 'journey' && !isCurrent && isLocked ? null : (
            <StageCard
              key={stageId}
              stageId={stageId}
              progress={progress}
              isCurrent={isCurrent}
              isLocked={isLocked}
              onClick={() => setSelectedStage(stageId)}
              expanded={viewMode === 'list' || isCurrent}
            />
          );
        })}
      </div>

      {/* Overall Progress */}
      <div className="overall-progress-card">
        <div className="overall-progress-header">
          <h3>Overall Learning Progress</h3>
          <span className="overall-percentage">
            {Math.round(
              stageProgress.reduce((acc, sp) => acc + sp.progress, 0) /
                (stageProgress.length || 1)
            )}
            %
          </span>
        </div>
        <div className="overall-progress-bar">
          {stageProgress.map((sp) => {
            const stage = LEARNING_STAGES[sp.stageId];
            return (
              <div
                key={sp.stageId}
                className="overall-segment"
                style={{
                  width: `${100 / (stageProgress.length || 1)}%`,
                  backgroundColor: sp.progress >= 100 ? stage.color : `${stage.color}40`,
                }}
                title={`${stage.name}: ${sp.progress}%`}
              />
            );
          })}
        </div>
        <div className="overall-progress-legend">
          {stageProgress.map((sp) => {
            const stage = LEARNING_STAGES[sp.stageId];
            return (
              <div key={sp.stageId} className="legend-item">
                <div
                  className="legend-color"
                  style={{ backgroundColor: sp.progress >= 100 ? stage.color : `${stage.color}40` }}
                />
                <span className="legend-label">{stage.name}</span>
                <span className="legend-value">{sp.progress}%</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default StageProgressView;
