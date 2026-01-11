/**
 * StudyLoG.AI - Tutorial View Component
 *
 * Displays step-by-step tutorials with exercises, code examples,
 * and progress tracking.
 */

import * as React from 'react';
import {
  TutorWidgetState,
  Tutorial,
  TutorialStep,
  RecommendTutorialRequest,
} from '../../common/TutorTypes';
import { DigitalTutorFrontendService } from './digital-tutor-frontend-service';

// ============================================================================
// Props Interface
// ============================================================================

interface TutorialViewProps {
  service: DigitalTutorFrontendService;
  state: TutorWidgetState;
  setState: (update: Partial<TutorWidgetState>) => void;
}

// ============================================================================
// Tutorial Card Component
// ============================================================================

interface TutorialCardProps {
  tutorial: Tutorial;
  inProgress?: boolean;
  completed?: boolean;
  onStart: () => void;
  onContinue: () => void;
}

const TutorialCard: React.FC<TutorialCardProps> = ({
  tutorial,
  inProgress,
  completed,
  onStart,
  onContinue,
}) => {
  return (
    <div className={`tutorial-card ${completed ? 'completed' : ''} ${inProgress ? 'in-progress' : ''}`}>
      <div className="tutorial-thumbnail">
        <div className="thumbnail-placeholder">
          <i className="fas fa-book-open" />
        </div>
        {completed && (
          <div className="completion-badge">
            <i className="fas fa-check" />
          </div>
        )}
      </div>

      <div className="tutorial-info">
        <h3 className="tutorial-title">{tutorial.title}</h3>
        <p className="tutorial-description">{tutorial.description}</p>

        <div className="tutorial-meta">
          <span className={`meta-item difficulty-${tutorial.difficulty}`}>
            {tutorial.difficulty}
          </span>
          <span className="meta-item">
            <i className="fas fa-clock" />
            {tutorial.estimatedTime} min
          </span>
          <span className="meta-item">
            <i className="fas fa-star" />
            {tutorial.rating}
          </span>
        </div>

        <div className="tutorial-tags">
          {tutorial.tags.slice(0, 3).map((tag) => (
            <span key={tag} className="tag">
              {tag}
            </span>
          ))}
        </div>
      </div>

      <div className="tutorial-actions">
        {completed ? (
          <button className="review-btn" onClick={onContinue}>
            <i className="fas fa-redo" />
            Review
          </button>
        ) : inProgress ? (
          <button className="continue-btn" onClick={onContinue}>
            <i className="fas fa-play" />
            Continue
          </button>
        ) : (
          <button className="start-btn" onClick={onStart}>
            <i className="fas fa-play" />
            Start
          </button>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// Tutorial Step Component
// ============================================================================

interface TutorialStepViewProps {
  step: TutorialStep;
  stepNumber: number;
  totalSteps: number;
  completed: boolean;
  onComplete: () => void;
  onNext: () => void;
  onPrevious: () => void;
}

const TutorialStepView: React.FC<TutorialStepViewProps> = ({
  step,
  stepNumber,
  totalSteps,
  completed,
  onComplete,
  onNext,
  onPrevious,
}) => {
  const [exerciseSolution, setExerciseSolution] = React.useState('');
  const [showSolution, setShowSolution] = React.useState(false);

  const getTypeIcon = () => {
    switch (step.type) {
      case 'reading': return 'fa-book';
      case 'exercise': return 'fa-code';
      case 'quiz': return 'fa-question-circle';
      case 'video': return 'fa-video';
      case 'code-along': return 'fa-laptop-code';
      case 'challenge': return 'fa-trophy';
      default: return 'fa-circle';
    }
  };

  return (
    <div className="tutorial-step-view">
      {/* Step Header */}
      <div className="step-header">
        <div className="step-number">{stepNumber + 1}</div>
        <div className="step-info">
          <span className="step-type">
            <i className={`fas ${getTypeIcon()}`} />
            {step.type}
          </span>
          <h2 className="step-title">{step.title}</h2>
        </div>
        <div className="step-progress">
          <span>{stepNumber + 1} of {totalSteps}</span>
          <div className="progress-bar">
            <div
              className="progress-fill"
              style={{ width: `${((stepNumber + 1) / totalSteps) * 100}%` }}
            />
          </div>
        </div>
      </div>

      {/* Step Content */}
      <div className="step-content">
        <div className="step-text">
          <p>{step.content}</p>
        </div>

        {/* Code Example */}
        {step.codeExample && (
          <div className="step-code-example">
            <h4>
              <i className="fas fa-code" />
              Example
            </h4>
            <pre className="code-block">
              <code>{step.codeExample.code}</code>
            </pre>
          </div>
        )}

        {/* Exercise */}
        {step.exercise && (
          <div className="step-exercise">
            <h4>
              <i className="fas fa-pen" />
              Exercise
            </h4>
            <p className="exercise-prompt">{step.exercise.prompt}</p>

            {step.exercise.starterCode && (
              <textarea
                className="exercise-editor"
                defaultValue={step.exercise.starterCode}
                onChange={(e) => setExerciseSolution(e.target.value)}
                spellCheck={false}
              />
            )}

            {step.exercise.hints && step.exercise.hints.length > 0 && (
              <div className="exercise-hints">
                <button
                  className="hint-toggle"
                  onClick={() => setShowSolution(!showSolution)}
                >
                  <i className="fas fa-lightbulb" />
                  {showSolution ? 'Hide' : 'Show'} Solution
                </button>
                {showSolution && step.exercise && (
                  <div className="hint-content">
                    <p><strong>Hint:</strong> {step.exercise.hints[0]}</p>
                    {step.exercise.solution && (
                      <>
                        <p><strong>Solution:</strong></p>
                        <pre>{step.exercise.solution}</pre>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Estimated Time */}
        {step.estimatedTime > 0 && (
          <div className="step-time">
            <i className="fas fa-clock" />
            Estimated time: {step.estimatedTime} minutes
          </div>
        )}
      </div>

      {/* Step Navigation */}
      <div className="step-navigation">
        <button
          className="nav-btn prev-btn"
          onClick={onPrevious}
          disabled={stepNumber === 0}
        >
          <i className="fas fa-arrow-left" />
          Previous
        </button>

        <button
          className={`nav-btn complete-btn ${completed ? 'completed' : ''}`}
          onClick={onComplete}
        >
          <i className={`fas ${completed ? 'fa-check' : 'fa-circle'}`} />
          {completed ? 'Completed!' : 'Mark Complete'}
        </button>

        <button
          className="nav-btn next-btn"
          onClick={onNext}
          disabled={stepNumber === totalSteps - 1}
        >
          Next
          <i className="fas fa-arrow-right" />
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// Main Tutorial View Component
// ============================================================================

export const TutorialView: React.FC<TutorialViewProps> = ({
  service,
  state,
  setState,
}) => {
  const [tutorials, setTutorials] = React.useState<Tutorial[]>([]);
  const [selectedTutorial, setSelectedTutorial] = React.useState<Tutorial | null>(
    state.tutorialState?.tutorial || null
  );
  const [currentStep, setCurrentStep] = React.useState(0);
  const [completedSteps, setCompletedSteps] = React.useState<Set<number>>(new Set());
  const [loading, setLoading] = React.useState(true);
  const [filter, setFilter] = React.useState<'all' | 'in-progress' | 'completed'>('all');
  const [domainFilter, setDomainFilter] = React.useState<string>('all');

  React.useEffect(() => {
    loadTutorials();
  }, []);

  const loadTutorials = async () => {
    setLoading(true);
    try {
      const allTutorials = await service.getAllTutorials();
      setTutorials(allTutorials);
    } catch (error) {
      setState({ error: 'Failed to load tutorials' });
    } finally {
      setLoading(false);
    }
  };

  const handleStartTutorial = (tutorial: Tutorial) => {
    setSelectedTutorial(tutorial);
    setCurrentStep(0);
    setCompletedSteps(new Set());
    setState({
      tutorialState: {
        tutorial,
        currentStep: 0,
        completedSteps: new Set(),
        solutions: new Map(),
        startTime: Date.now(),
      },
    });
  };

  const handleCompleteStep = async () => {
    const newCompleted = new Set(completedSteps).add(currentStep);
    setCompletedSteps(newCompleted);

    // Check if tutorial is complete
    if (newCompleted.size === selectedTutorial!.steps.length) {
      try {
        await service.trackProgress({
          userId: state.userId,
          activity: 'tutorial-completed',
          contentId: selectedTutorial!.id,
          timeSpent: selectedTutorial!.estimatedTime * 60,
        });

        const updatedProgress = await service.getProgress(state.userId);
        setState({ progress: updatedProgress });
      } catch (error) {
        console.error('Error tracking progress:', error);
      }
    }
  };

  const handleNextStep = () => {
    if (currentStep < selectedTutorial!.steps.length - 1) {
      setCurrentStep((prev) => prev + 1);
    }
  };

  const handlePreviousStep = () => {
    if (currentStep > 0) {
      setCurrentStep((prev) => prev - 1);
    }
  };

  const handleBackToList = async () => {
    setSelectedTutorial(null);
    setCurrentStep(0);
    setCompletedSteps(new Set());
    await loadTutorials(); // Refresh to show updated progress
  };

  // Filter tutorials
  const filteredTutorials = tutorials.filter((tutorial) => {
    const progress = state.progress;
    const isCompleted = progress?.completedTutorials.includes(tutorial.id);
    const isInProgress = !isCompleted;

    if (filter === 'completed' && !isCompleted) return false;
    if (filter === 'in-progress' && isCompleted) return false;

    if (domainFilter !== 'all' && tutorial.domain !== domainFilter) return false;

    return true;
  });

  // If a tutorial is selected, show it
  if (selectedTutorial) {
    const step = selectedTutorial.steps[currentStep];

    return (
      <div className="tutorial-view">
        <div className="tutorial-view-header">
          <button className="back-btn" onClick={handleBackToList}>
            <i className="fas fa-arrow-left" />
            Back to Tutorials
          </button>
          <h2>{selectedTutorial.title}</h2>
        </div>

        <TutorialStepView
          key={currentStep}
          step={step}
          stepNumber={currentStep}
          totalSteps={selectedTutorial.steps.length}
          completed={completedSteps.has(currentStep)}
          onComplete={handleCompleteStep}
          onNext={handleNextStep}
          onPrevious={handlePreviousStep}
        />
      </div>
    );
  }

  // Show tutorial list
  return (
    <div className="tutorial-list-view">
      <div className="list-header">
        <h2>Browse Tutorials</h2>
        <p>Step-by-step lessons to help you learn</p>
      </div>

      {/* Filters */}
      <div className="tutorial-filters">
        <div className="filter-group">
          <label>Status:</label>
          <select value={filter} onChange={(e) => setFilter(e.target.value as any)}>
            <option value="all">All</option>
            <option value="in-progress">In Progress</option>
            <option value="completed">Completed</option>
          </select>
        </div>

        <div className="filter-group">
          <label>Domain:</label>
          <select value={domainFilter} onChange={(e) => setDomainFilter(e.target.value)}>
            <option value="all">All</option>
            <option value="programming">Programming</option>
            <option value="ai-ml">AI/ML</option>
            <option value="godot">Game Dev</option>
            <option value="web-dev">Web Dev</option>
          </select>
        </div>
      </div>

      {/* Tutorial List */}
      {loading ? (
        <div className="loading-state">
          <i className="fas fa-spinner fa-spin" />
          <p>Loading tutorials...</p>
        </div>
      ) : (
        <div className="tutorials-grid">
          {filteredTutorials.map((tutorial) => {
            const completed = state.progress?.completedTutorials.includes(tutorial.id);
            const inProgress = !completed;

            return (
              <TutorialCard
                key={tutorial.id}
                tutorial={tutorial}
                completed={completed}
                inProgress={inProgress}
                onStart={() => handleStartTutorial(tutorial)}
                onContinue={() => handleStartTutorial(tutorial)}
              />
            );
          })}
        </div>
      )}

      {filteredTutorials.length === 0 && !loading && (
        <div className="empty-state">
          <i className="fas fa-book" />
          <p>No tutorials found matching your filters.</p>
        </div>
      )}
    </div>
  );
};
