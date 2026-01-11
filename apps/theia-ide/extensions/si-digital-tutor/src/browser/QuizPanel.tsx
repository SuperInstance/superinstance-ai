/**
 * StudyLoG.AI - Quiz Panel Component
 *
 * Interactive quiz component with multiple choice questions,
 * immediate feedback, and progress tracking.
 */

import * as React from 'react';
import {
  TutorWidgetState,
  Quiz,
  QuizQuestion,
  QuizOption,
  GenerateQuizRequest,
} from '../../common/TutorTypes';
import { DigitalTutorFrontendService } from './digital-tutor-frontend-service';

// ============================================================================
// Props Interface
// ============================================================================

interface QuizPanelProps {
  service: DigitalTutorFrontendService;
  state: TutorWidgetState;
  setState: (update: Partial<TutorWidgetState>) => void;
}

// ============================================================================
// Quiz Option Button Component
// ============================================================================

interface QuizOptionButtonProps {
  option: QuizOption;
  index: number;
  selected: boolean;
  revealed: boolean;
  onSelect: () => void;
}

const QuizOptionButton: React.FC<QuizOptionButtonProps> = ({
  option,
  index,
  selected,
  revealed,
  onSelect,
}) => {
  const getOptionClass = () => {
    if (!revealed) {
      return selected ? 'selected' : '';
    }
    if (option.isCorrect) {
      return 'correct';
    }
    if (selected && !option.isCorrect) {
      return 'incorrect';
    }
    return '';
  };

  const getIcon = () => {
    if (!revealed) {
      return selected ? 'fa-check-circle' : 'fa-circle';
    }
    if (option.isCorrect) {
      return 'fa-check-circle';
    }
    if (selected && !option.isCorrect) {
      return 'fa-times-circle';
    }
    return 'fa-circle';
  };

  return (
    <button
      className={`quiz-option-btn ${getOptionClass()}`}
      onClick={onSelect}
      disabled={revealed}
    >
      <i className={`fas ${getIcon()}`} />
      <span className="option-letter">{String.fromCharCode(65 + index)}</span>
      <span className="option-text">{option.text}</span>
      {revealed && option.isCorrect && (
        <span className="correct-badge">Correct</span>
      )}
    </button>
  );
};

// ============================================================================
// Question Card Component
// ============================================================================

interface QuestionCardProps {
  question: QuizQuestion;
  current: number;
  total: number;
  selectedAnswer: number | null;
  revealed: boolean;
  showHint: boolean;
  onSelectAnswer: (index: number) => void;
  onReveal: () => void;
  onNext: () => void;
  onPrevious: () => void;
  onToggleHint: () => void;
}

const QuestionCard: React.FC<QuestionCardProps> = ({
  question,
  current,
  total,
  selectedAnswer,
  revealed,
  showHint,
  onSelectAnswer,
  onReveal,
  onNext,
  onPrevious,
  onToggleHint,
}) => {
  const progress = ((current + 1) / total) * 100;

  return (
    <div className="question-card">
      {/* Progress Bar */}
      <div className="quiz-progress">
        <div className="progress-bar">
          <div className="progress-fill" style={{ width: `${progress}%` }} />
        </div>
        <span className="progress-text">
          Question {current + 1} of {total}
        </span>
      </div>

      {/* Question */}
      <div className="question-content">
        {question.codeSnippet && (
          <div className="question-code">
            <pre>{question.codeSnippet.code}</pre>
          </div>
        )}
        <h3 className="question-text">{question.question}</h3>

        {/* Difficulty Badge */}
        <span className={`difficulty-badge ${question.difficulty}`}>
          {question.difficulty}
        </span>

        {/* Points */}
        <span className="points-badge">
          <i className="fas fa-star" />
          {question.points} points
        </span>
      </div>

      {/* Options */}
      <div className="question-options">
        {question.options.map((option, idx) => (
          <QuizOptionButton
            key={option.id}
            option={option}
            index={idx}
            selected={selectedAnswer === idx}
            revealed={revealed}
            onSelect={() => onSelectAnswer(idx)}
          />
        ))}
      </div>

      {/* Hint */}
      {question.hints && question.hints.length > 0 && (
        <div className="hint-section">
          {showHint ? (
            <div className="hint-content">
              <i className="fas fa-lightbulb" />
              <span>{question.hints[0]}</span>
              <button className="hide-hint-btn" onClick={onToggleHint}>
                <i className="fas fa-times" />
              </button>
            </div>
          ) : (
            <button className="show-hint-btn" onClick={onToggleHint}>
              <i className="fas fa-lightbulb" />
              Show Hint
            </button>
          )}
        </div>
      )}

      {/* Explanation (revealed) */}
      {revealed && (
        <div className="explanation-content">
          <h4>
            <i className="fas fa-info-circle" />
            Explanation
          </h4>
          <p>{question.explanation}</p>
        </div>
      )}

      {/* Navigation */}
      <div className="question-nav">
        <button
          className="nav-btn prev-btn"
          onClick={onPrevious}
          disabled={current === 0}
        >
          <i className="fas fa-arrow-left" />
          Previous
        </button>

        {!revealed ? (
          <button
            className="nav-btn submit-btn"
            onClick={onReveal}
            disabled={selectedAnswer === null}
          >
            <i className="fas fa-check" />
            Submit Answer
          </button>
        ) : (
          <button
            className="nav-btn next-btn"
            onClick={onNext}
          >
            {current < total - 1 ? (
              <>
                Next
                <i className="fas fa-arrow-right" />
              </>
            ) : (
              <>
                Finish
                <i className="fas fa-flag-checkered" />
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// Results Card Component
// ============================================================================

interface ResultsCardProps {
  quiz: Quiz;
  score: number;
  correct: number;
  total: number;
  onRestart: () => void;
  onNewQuiz: () => void;
}

const ResultsCard: React.FC<ResultsCardProps> = ({
  quiz,
  score,
  correct,
  total,
  onRestart,
  onNewQuiz,
}) => {
  const percentage = Math.round((score / quiz.totalPoints) * 100);
  const passed = percentage >= 70;

  return (
    <div className="results-card">
      <div className={`results-icon ${passed ? 'passed' : 'failed'}`}>
        <i className={`fas ${passed ? 'fa-trophy' : 'fa-redo'}`} />
      </div>

      <h2 className="results-title">
        {passed ? 'Congratulations!' : 'Keep Trying!'}
      </h2>

      <p className="results-message">
        {passed
          ? `Great job! You scored ${percentage}% on this quiz.`
          : `You scored ${percentage}%. Review the material and try again!`}
      </p>

      <div className="score-display">
        <div className="score-circle">
          <svg viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="45" fill="none" className="score-bg" />
            <circle
              cx="50"
              cy="50"
              r="45"
              fill="none"
              className="score-fill"
              strokeDasharray={`${percentage * 2.83} 283`}
              transform="rotate(-90 50 50)"
            />
          </svg>
          <div className="score-text">
            <span className="score-percentage">{percentage}%</span>
            <span className="score-label">Score</span>
          </div>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat">
          <span className="stat-value">{correct}</span>
          <span className="stat-label">Correct</span>
        </div>
        <div className="stat">
          <span className="stat-value">{total - correct}</span>
          <span className="stat-label">Incorrect</span>
        </div>
        <div className="stat">
          <span className="stat-value">{score}</span>
          <span className="stat-label">Points</span>
        </div>
        <div className="stat">
          <span className="stat-value">{quiz.totalPoints}</span>
          <span className="stat-label">Total Points</span>
        </div>
      </div>

      <div className="results-actions">
        <button className="retry-btn" onClick={onRestart}>
          <i className="fas fa-redo" />
          Retry Quiz
        </button>
        <button className="new-quiz-btn" onClick={onNewQuiz}>
          <i className="fas fa-plus" />
          New Quiz
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// Quiz Setup Form Component
// ============================================================================

interface QuizSetupProps {
  onStart: (request: GenerateQuizRequest) => void;
  isGenerating: boolean;
}

const QuizSetup: React.FC<QuizSetupProps> = ({ onStart, isGenerating }) => {
  const [topic, setTopic] = React.useState('javascript');
  const [questionCount, setQuestionCount] = React.useState(5);
  const [difficulty, setDifficulty] = React.useState<'beginner' | 'intermediate' | 'advanced'>('beginner');

  const suggestedTopics = [
    { id: 'javascript', label: 'JavaScript', icon: 'fa-js' },
    { id: 'async', label: 'Async/Await', icon: 'fa-bolt' },
    { id: 'arrays', label: 'Arrays', icon: 'fa-list' },
    { id: 'functions', label: 'Functions', icon: 'fa-code' },
    { id: 'godot', label: 'Godot', icon: 'fa-gamepad' },
    { id: 'python', label: 'Python', icon: 'fa-python' },
  ];

  const handleStart = () => {
    onStart({
      topic,
      questionCount,
      difficulty,
      domain: 'programming',
    });
  };

  return (
    <div className="quiz-setup">
      <div className="setup-header">
        <i className="fas fa-graduation-cap" />
        <h2>Start a Quiz</h2>
        <p>Test your knowledge with an interactive quiz</p>
      </div>

      <div className="setup-section">
        <label className="setup-label">Select a Topic</label>
        <div className="topic-grid">
          {suggestedTopics.map((t) => (
            <button
              key={t.id}
              className={`topic-card ${topic === t.id ? 'selected' : ''}`}
              onClick={() => setTopic(t.id)}
            >
              <i className={`fab ${t.icon} fas ${t.icon}`} />
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        <div className="topic-input">
          <label>Or enter a custom topic:</label>
          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g., React hooks, CSS Grid..."
          />
        </div>
      </div>

      <div className="setup-section">
        <label className="setup-label">Difficulty</label>
        <div className="difficulty-options">
          {(['beginner', 'intermediate', 'advanced'] as const).map((level) => (
            <button
              key={level}
              className={`difficulty-option ${difficulty === level ? 'selected' : ''}`}
              onClick={() => setDifficulty(level)}
            >
              {level}
            </button>
          ))}
        </div>
      </div>

      <div className="setup-section">
        <label className="setup-label">Number of Questions</label>
        <div className="question-count-options">
          {[3, 5, 10, 15].map((count) => (
            <button
              key={count}
              className={`count-option ${questionCount === count ? 'selected' : ''}`}
              onClick={() => setQuestionCount(count)}
            >
              {count}
            </button>
          ))}
        </div>
      </div>

      <button
        className="start-quiz-btn"
        onClick={handleStart}
        disabled={isGenerating || !topic.trim()}
      >
        {isGenerating ? (
          <>
            <i className="fas fa-spinner fa-spin" />
            Generating...
          </>
        ) : (
          <>
            <i className="fas fa-play" />
            Start Quiz
          </>
        )}
      </button>
    </div>
  );
};

// ============================================================================
// Main Quiz Panel Component
// ============================================================================

export const QuizPanel: React.FC<QuizPanelProps> = ({
  service,
  state,
  setState,
}) => {
  const [quiz, setQuiz] = React.useState<Quiz | null>(state.quizAttempt?.quiz || null);
  const [currentQuestion, setCurrentQuestion] = React.useState(0);
  const [selectedAnswers, setSelectedAnswers] = React.useState<Map<number, number>>(new Map());
  const [revealed, setRevealed] = React.useState(false);
  const [showHint, setShowHint] = React.useState(false);
  const [showResults, setShowResults] = React.useState(false);
  const [isGenerating, setIsGenerating] = React.useState(false);

  const currentQuizQuestion = quiz?.questions[currentQuestion];
  const selectedAnswer = selectedAnswers.get(currentQuestion);

  const handleGenerateQuiz = async (request: GenerateQuizRequest) => {
    setIsGenerating(true);
    setState({ isProcessing: true });

    try {
      const newQuiz = await service.generateQuiz(request);
      setQuiz(newQuiz);
      setCurrentQuestion(0);
      setSelectedAnswers(new Map());
      setRevealed(false);
      setShowResults(false);
      setState({
        quizAttempt: {
          quiz: newQuiz,
          currentQuestion: 0,
          answers: new Map(),
          hintsUsed: new Set(),
          startTime: Date.now(),
          elapsedTime: 0,
        },
      });
    } catch (error) {
      setState({ error: 'Failed to generate quiz. Please try again.' });
    } finally {
      setIsGenerating(false);
      setState({ isProcessing: false });
    }
  };

  const handleSelectAnswer = (index: number) => {
    if (revealed) return;
    setSelectedAnswers((prev) => new Map(prev).set(currentQuestion, index));
    setRevealed(true);
  };

  const handleReveal = () => {
    if (selectedAnswer === null) return;

    // Track progress
    const question = quiz!.questions[currentQuestion];
    const correct = selectedAnswer === question.correctAnswer;

    setRevealed(true);
  };

  const handleNext = () => {
    if (currentQuestion < quiz!.questions.length - 1) {
      setCurrentQuestion((prev) => prev + 1);
      setRevealed(false);
      setShowHint(false);
    } else {
      handleFinishQuiz();
    }
  };

  const handlePrevious = () => {
    if (currentQuestion > 0) {
      setCurrentQuestion((prev) => prev - 1);
      setRevealed(selectedAnswers.has(currentQuestion - 1));
      setShowHint(false);
    }
  };

  const handleFinishQuiz = async () => {
    // Calculate score
    let score = 0;
    let correct = 0;

    quiz!.questions.forEach((q, idx) => {
      const answer = selectedAnswers.get(idx);
      if (answer === q.correctAnswer) {
        score += q.points;
        correct++;
      }
    });

    setShowResults(true);

    // Track progress
    try {
      await service.trackProgress({
        userId: state.userId,
        activity: 'quiz-completed',
        contentId: quiz!.id,
        score: Math.round((score / quiz!.totalPoints) * 100),
        timeSpent: 300, // 5 minutes default
      });

      // Refresh progress
      const updatedProgress = await service.getProgress(state.userId);
      setState({ progress: updatedProgress });
    } catch (error) {
      console.error('Error tracking progress:', error);
    }
  };

  const handleRestart = () => {
    setCurrentQuestion(0);
    setSelectedAnswers(new Map());
    setRevealed(false);
    setShowResults(false);
    setShowHint(false);
  };

  const handleNewQuiz = () => {
    setQuiz(null);
    setCurrentQuestion(0);
    setSelectedAnswers(new Map());
    setRevealed(false);
    setShowResults(false);
  };

  // Show setup form if no quiz is loaded
  if (!quiz) {
    return (
      <div className="quiz-panel">
        <QuizSetup onStart={handleGenerateQuiz} isGenerating={isGenerating} />
      </div>
    );
  }

  // Show results if quiz is finished
  if (showResults) {
    let score = 0;
    let correct = 0;

    quiz.questions.forEach((q, idx) => {
      const answer = selectedAnswers.get(idx);
      if (answer === q.correctAnswer) {
        score += q.points;
        correct++;
      }
    });

    return (
      <div className="quiz-panel">
        <ResultsCard
          quiz={quiz}
          score={score}
          correct={correct}
          total={quiz.questions.length}
          onRestart={handleRestart}
          onNewQuiz={handleNewQuiz}
        />
      </div>
    );
  }

  // Show current question
  return (
    <div className="quiz-panel">
      {currentQuizQuestion && (
        <QuestionCard
          question={currentQuizQuestion}
          current={currentQuestion}
          total={quiz.questions.length}
          selectedAnswer={selectedAnswer ?? null}
          revealed={revealed}
          showHint={showHint}
          onSelectAnswer={handleSelectAnswer}
          onReveal={handleReveal}
          onNext={handleNext}
          onPrevious={handlePrevious}
          onToggleHint={() => setShowHint((prev) => !prev)}
        />
      )}
    </div>
  );
};
