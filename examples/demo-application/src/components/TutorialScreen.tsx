import React, { useState, useEffect } from 'react';
import { useStore } from '../store/useStore';
import { tutorialSteps, quizQuestions } from '../data/tutorial';
import { tokiCharacter } from '../data/character';
import { TokenFlowVisualization } from './TokenFlowVisualization';
import { AttentionVisualization } from './AttentionVisualization';
import { NeuralNetworkVisualization } from './NeuralNetworkVisualization';
import { WorkflowVisualization } from './WorkflowVisualization';
import clsx from 'clsx';

export const TutorialScreen: React.FC = () => {
  const currentView = useStore((state) => state.currentView);
  const session = useStore((state) => state.session);
  const updateProgress = useStore((state) => state.updateProgress);
  const addXP = useStore((state) => state.addXP);
  const addOutcome = useStore((state) => state.addOutcome);
  const addMemory = useStore((state) => state.addMemory);
  const addMessage = useStore((state) => state.addMessage);
  const quizAnswers = useStore((state) => state.quizAnswers);
  const setQuizAnswer = useStore((state) => state.setQuizAnswer);
  const quizScore = useStore((state) => state.quizScore);
  const setQuizScore = useStore((state) => state.setQuizScore);
  const setCurrentView = useStore((state) => state.setCurrentView);
  const completeDemo = useStore((state) => state.completeDemo);

  const [currentStep, setCurrentStep] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [showExplanation, setShowExplanation] = useState(false);
  const [showQuiz, setShowQuiz] = useState(false);

  const step = tutorialSteps[currentStep];
  const isLastStep = currentStep === tutorialSteps.length - 1;

  useEffect(() => {
    addMessage({
      agent: 'toki',
      content: step.tokiMessage,
      type: 'info',
    });
  }, [currentStep, step.tokiMessage, addMessage]);

  const handleNext = () => {
    if (showQuiz) {
      // Handle quiz completion
      calculateQuizScore();
      return;
    }

    if (isLastStep) {
      setShowQuiz(true);
      addOutcome({ domain: 'knowledge', value: 10, description: 'Completed tutorial' });
      return;
    }

    const nextStep = currentStep + 1;
    setCurrentStep(nextStep);
    updateProgress(nextStep);
    addXP(10);

    // Add memory based on phase
    if (step.phase === 'learning') {
      addMemory({
        tier: 'semantic',
        content: `Learned about: ${step.title}`,
        importance: 0.7,
      });
    }
  };

  const handlePrevious = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleQuizAnswer = (questionId: string, answerIndex: number) => {
    setSelectedAnswer(answerIndex);
    setQuizAnswer(questionId, answerIndex);
    setShowExplanation(true);

    const question = quizQuestions.find((q) => q.id === questionId);
    if (question && answerIndex === question.correctAnswer) {
      addXP(20);
      addOutcome({
        domain: 'knowledge',
        value: 20,
        description: `Correct answer: ${question.question}`,
      });
    }
  };

  const calculateQuizScore = () => {
    let correct = 0;
    quizQuestions.forEach((q) => {
      if (quizAnswers.get(q.id) === q.correctAnswer) {
        correct++;
      }
    });
    const score = Math.round((correct / quizQuestions.length) * 100);
    setQuizScore(score);

    addMemory({
      tier: 'episodic',
      content: `Completed Cognitive Mill tutorial with ${score}% score`,
      importance: 0.9,
    });

    if (score >= 60) {
      completeDemo();
    } else {
      setCurrentView('assessment');
    }
  };

  const formatContent = (content: string) => {
    return content.split('\n').map((line, i) => {
      if (line.startsWith('# ')) {
        return <h2 key={i} className="text-2xl font-bold text-superinstance-200 mt-6 mb-3">{line.slice(2)}</h2>;
      }
      if (line.startsWith('## ')) {
        return <h3 key={i} className="text-xl font-semibold text-superinstance-300 mt-4 mb-2">{line.slice(3)}</h3>;
      }
      if (line.startsWith('### ')) {
        return <h4 key={i} className="text-lg font-medium text-superinstance-400 mt-3 mb-2">{line.slice(4)}</h4>;
      }
      if (line.match(/^\| .* \|$/)) {
        const cells = line.split('|').filter((c) => c.trim());
        return (
          <tr key={i}>
            {cells.map((cell, j) => (
              <td key={j} className="px-4 py-2 border border-superinstance-700 text-superinstance-300">
                {cell.trim()}
              </td>
            ))}
          </tr>
        );
      }
      if (line.startsWith('```')) {
        return null;
      }
      if (line.match(/^- .*$/) || line.match(/^\d+\. .*$/)) {
        return <li key={i} className="ml-6 text-superinstance-300">{line.replace(/^[-\d.] /, '')}</li>;
      }
      if (line.startsWith('> ')) {
        return <blockquote key={i} className="border-l-4 border-studymill-500 pl-4 py-2 my-2 text-superinstance-200 bg-superinstance-900/30 italic">{line.slice(2)}</blockquote>;
      }
      if (line.startsWith('**') && line.endsWith('**')) {
        return <p key={i} className="text-studymill-300 font-semibold my-2">{line.slice(2, -2)}</p>;
      }
      if (line.trim() === '') {
        return <br key={i} />;
      }
      return <p key={i} className="text-superinstance-300 my-2 leading-relaxed">{line}</p>;
    });
  };

  if (showQuiz) {
    return (
      <div className="min-h-screen bg-superinstance-950 flex items-center justify-center p-4">
        <div className="max-w-3xl w-full">
          <div className="bg-superinstance-900/50 backdrop-blur border border-superinstance-700 rounded-2xl p-8">
            <h2 className="text-3xl font-bold text-superinstance-200 mb-6 flex items-center gap-3">
              <span>🎓</span>
              Knowledge Check
            </h2>
            <p className="text-superinstance-400 mb-8">
              Test your understanding of the Cognitive Mill concepts!
            </p>

            <div className="space-y-8">
              {quizQuestions.map((question, qIndex) => {
                const userAnswer = quizAnswers.get(question.id);
                const hasAnswered = userAnswer !== undefined;
                const isCorrect = userAnswer === question.correctAnswer;

                return (
                  <div key={question.id} className="bg-superinstance-800/50 rounded-xl p-6">
                    <p className="text-lg font-medium text-superinstance-200 mb-4">
                      {qIndex + 1}. {question.question}
                    </p>
                    <div className="space-y-2">
                      {question.options.map((option, oIndex) => {
                        const isSelected = userAnswer === oIndex;
                        const isCorrectOption = oIndex === question.correctAnswer;

                        return (
                          <button
                            key={oIndex}
                            onClick={() => !hasAnswered && handleQuizAnswer(question.id, oIndex)}
                            disabled={hasAnswered}
                            className={clsx(
                              'w-full text-left px-4 py-3 rounded-lg transition-all',
                              !hasAnswered && 'hover:bg-superinstance-700 bg-superinstance-900/50 text-superinstance-300',
                              hasAnswered && isSelected && isCorrect && 'bg-green-900/50 border border-green-600 text-green-200',
                              hasAnswered && isSelected && !isCorrect && 'bg-red-900/50 border border-red-600 text-red-200',
                              hasAnswered && !isSelected && isCorrectOption && 'bg-green-900/30 border border-green-800 text-green-300',
                              hasAnswered && !isSelected && !isCorrectOption && 'bg-superinstance-900/30 text-superinstance-500 opacity-50'
                            )}
                          >
                            <span className="flex items-center gap-3">
                              {hasAnswered && isSelected && isCorrect && <span>✅</span>}
                              {hasAnswered && isSelected && !isCorrect && <span>❌</span>}
                              {hasAnswered && !isSelected && isCorrectOption && <span>✓</span>}
                              {option}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    {hasAnswered && (
                      <div className={clsx(
                        'mt-4 p-3 rounded-lg text-sm',
                        isCorrect ? 'bg-green-900/20 text-green-300' : 'bg-red-900/20 text-red-300'
                      )}>
                        {question.explanation}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {quizAnswers.size === quizQuestions.length && (
              <div className="mt-8 text-center">
                <button
                  onClick={handleNext}
                  className="px-8 py-3 bg-gradient-to-r from-superinstance-600 to-superinstance-500 hover:from-superinstance-500 hover:to-superinstance-400 text-white font-bold rounded-full"
                >
                  Complete Demo
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-superinstance-950 flex flex-col">
      {/* Header */}
      <header className="bg-superinstance-900/80 backdrop-blur border-b border-superinstance-700 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <span className="text-2xl">🏭</span>
            <div>
              <h1 className="font-bold text-superinstance-200">Cognitive Mill</h1>
              <p className="text-sm text-superinstance-400">{step.phase} phase</p>
            </div>
          </div>
          <div className="flex items-center gap-6">
            <div className="text-right">
              <p className="text-xs text-superinstance-500">Progress</p>
              <p className="text-sm font-semibold text-superinstance-300">
                {Math.round(((currentStep + 1) / tutorialSteps.length) * 100)}%
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-superinstance-500">XP Earned</p>
              <p className="text-sm font-semibold text-studymill-300">{session?.xp || 0}</p>
            </div>
          </div>
        </div>
      </header>

      {/* Progress Bar */}
      <div className="bg-superinstance-900/50 h-1">
        <div
          className="h-full bg-gradient-to-r from-superinstance-500 to-studymill-500 transition-all duration-500"
          style={{ width: `${((currentStep + 1) / tutorialSteps.length) * 100}%` }}
        />
      </div>

      {/* Main Content */}
      <main className="flex-1 flex">
        {/* Left Panel - Tutorial Content */}
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-3xl mx-auto p-6">
            <div className="bg-superinstance-900/30 backdrop-blur border border-superinstance-700 rounded-2xl p-8">
              <h1 className="text-3xl font-bold text-superinstance-200 mb-6">{step.title}</h1>
              <div className="prose prose-invert max-w-none">
                {formatContent(step.content)}
              </div>

              {/* Navigation */}
              <div className="flex justify-between items-center mt-8 pt-6 border-t border-superinstance-700">
                <button
                  onClick={handlePrevious}
                  disabled={currentStep === 0}
                  className={clsx(
                    'px-6 py-2 rounded-lg transition-colors',
                    currentStep === 0
                      ? 'text-superinstance-600 cursor-not-allowed'
                      : 'text-superinstance-300 hover:bg-superinstance-800'
                  )}
                >
                  Previous
                </button>
                <button
                  onClick={handleNext}
                  className="px-8 py-3 bg-gradient-to-r from-superinstance-600 to-superinstance-500 hover:from-superinstance-500 hover:to-superinstance-400 text-white font-semibold rounded-lg transition-all transform hover:scale-105"
                >
                  {isLastStep ? 'Take Quiz' : 'Continue'}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Panel - Visualization & Toki */}
        <div className="w-96 bg-superinstance-900/50 border-l border-superinstance-700 flex flex-col">
          {/* Visualization Panel */}
          {step.visualization && (
            <div className="flex-1 p-4 border-b border-superinstance-700">
              <h3 className="text-sm font-semibold text-superinstance-400 mb-3 flex items-center gap-2">
                <span className="w-2 h-2 bg-studymill-400 rounded-full animate-pulse" />
                Live Visualization
              </h3>
              {step.visualization === 'token-flow' && <TokenFlowVisualization />}
              {step.visualization === 'attention' && <AttentionVisualization />}
              {step.visualization === 'neural-net' && <NeuralNetworkVisualization />}
            </div>
          )}

          {/* Workflow Panel */}
          {step.id === 'workflow-coordination' && (
            <div className="flex-1 p-4 border-b border-superinstance-700">
              <h3 className="text-sm font-semibold text-superinstance-400 mb-3">Multi-Agent Workflow</h3>
              <WorkflowVisualization />
            </div>
          )}

          {/* Toki's Message */}
          <div className="p-4 bg-gradient-to-br from-studymill-900/20 to-superinstance-900/20">
            <div className="flex items-start gap-3">
              <div className="text-3xl animate-bounce">{tokiCharacter.avatar}</div>
              <div className="flex-1">
                <p className="text-xs text-superinstance-500 mb-1">Toki says:</p>
                <p className="text-sm text-studymill-100 italic leading-relaxed">{step.tokiMessage}</p>
              </div>
            </div>
          </div>

          {/* Phase Indicator */}
          <div className="p-4 border-t border-superinstance-700">
            <div className="flex justify-between text-xs text-superinstance-500 mb-2">
              <span>Phase Progress</span>
              <span>{step.phase}</span>
            </div>
            <div className="flex gap-1">
              {['exploration', 'learning', 'practice', 'assessment'].map((phase) => (
                <div
                  key={phase}
                  className={clsx(
                    'flex-1 h-1 rounded-full',
                    phase === step.phase ? 'bg-studymill-400' : 'bg-superinstance-800'
                  )}
                />
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
